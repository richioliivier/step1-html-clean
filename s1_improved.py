"""
s1.py — Improved HTML structure extractor.

Extracts inline SVGs, images, fonts, CSS, and JavaScript from an HTML file
into a structured project folder (index.html, styles.css, scripts.js,
images/, fonts/), with optional parallel downloads, size limits, gzip/deflate
handling, proxy/user-agent/auth support, and both CLI and library interfaces.

Usage (CLI):
    python s1.py path/to/page.html [options]
    python s1.py --help

Usage (library):
    from s1 import structure_html
    structure_html("page.html", "output", html_base_dir=".", concurrency=8)
"""

import argparse
import base64
import hashlib
import mimetypes
import os
import re
import sys
import threading
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from urllib.parse import urlparse

try:
    from bs4 import BeautifulSoup
except ImportError:
    sys.exit("BeautifulSoup4 is required: pip install beautifulsoup4")

# ---------------------------------------------------------------------------
# Constants (same as original)
# ---------------------------------------------------------------------------
FONT_FACE_RE = re.compile(r'@font-face\s*\{[^}]*\}', re.IGNORECASE | re.DOTALL)
# Match quoted (either quote style) or bare url() values. Quoted URLs may contain
# the other quote character (common in inline SVG data URIs).
URL_RE = re.compile(
    r'''url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*\)''',
    re.IGNORECASE | re.DOTALL,
)
IMAGE_EXTS = {'.jpg', '.jpeg', '.png', '.gif', '.svg', '.webp', '.ico', '.bmp', '.tiff', '.tif'}
FONT_EXTS = {'.woff', '.woff2', '.ttf', '.otf', '.eot'}
MIME_EXT_MAP = {
    'image/jpeg': '.jpg', 'image/png': '.png', 'image/gif': '.gif',
    'image/svg+xml': '.svg', 'image/webp': '.webp', 'image/bmp': '.bmp',
    'image/x-icon': '.ico', 'image/tiff': '.tiff',
    'font/woff': '.woff', 'font/woff2': '.woff2', 'font/ttf': '.ttf',
    'font/otf': '.otf', 'font/eot': '.eot',
    'application/x-font-woff': '.woff', 'application/x-font-ttf': '.ttf',
    'application/x-font-otf': '.otf', 'application/vnd.ms-fontobject': '.eot',
}

DEFAULT_USER_AGENT = (
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) '
    'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
)

# Defaults
DEFAULT_CONCURRENCY = 8
DEFAULT_TIMEOUT = 30
DEFAULT_MAX_ASSET_SIZE = 10 * 1024 * 1024  # 10 MB per asset
DEFAULT_MAX_TOTAL_SIZE = 200 * 1024 * 1024  # 200 MB total downloads

# Threading lock for seen-sets and total-size accounting
_lock = threading.Lock()


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def _mime_to_ext(mime):
    return MIME_EXT_MAP.get(mime, '.bin')


def _normalize_url(url):
    """Turn protocol-relative URLs into https:// so cache keys are stable."""
    if isinstance(url, str) and url.startswith('//'):
        return 'https:' + url
    return url


def _parse_content_length(value):
    """Parse a Content-Length header safely; return None if absent/malformed."""
    if value is None:
        return None
    try:
        n = int(str(value).strip())
    except (TypeError, ValueError):
        return None
    return n if n >= 0 else None


def _css_url_value(match):
    """Return the URL captured by the first matching group of URL_RE."""
    for i in (1, 2, 3):
        value = match.group(i)
        if value is not None:
            return value.strip()
    return ''


def _decode_data_uri(uri):
    """Decode a data: URI into (mime, bytes). Returns (None, None) if not a data URI."""
    if not isinstance(uri, str) or not uri.lower().startswith('data:'):
        return None, None
    m = re.match(r'^data:([^,]*),(.*)$', uri, re.DOTALL | re.IGNORECASE)
    if not m:
        return None, None
    meta, payload = m.group(1), m.group(2)
    parts = meta.split(';')
    mime = parts[0].strip().lower() or 'text/plain'
    is_base64 = any(p.strip().lower() == 'base64' for p in parts[1:])
    try:
        if is_base64:
            # Base64 payloads may be wrapped across lines and may omit padding.
            cleaned = re.sub(r'\s+', '', payload)
            cleaned += '=' * (-len(cleaned) % 4)
            data = base64.b64decode(cleaned, validate=False)
        else:
            # URL-decode percent-encoded data (non-base64)
            from urllib.parse import unquote_to_bytes
            data = unquote_to_bytes(payload)
    except Exception:
        return mime, None
    return mime, data


def _save_file(data, output_dir, subdir, filename):
    d = os.path.join(output_dir, subdir)
    os.makedirs(d, exist_ok=True)
    p = os.path.join(d, filename)
    with open(p, 'wb') as f:
        f.write(data)
    return os.path.join(subdir, filename).replace('\\', '/')


def _build_headers(user_agent, proxy, auth_user, auth_pass):
    """Build request headers and opener for urllib."""
    headers = {'User-Agent': user_agent, 'Accept': '*/*'}
    if auth_user and auth_pass:
        import base64 as _b64
        creds = _b64.b64encode(f'{auth_user}:{auth_pass}'.encode()).decode()
        headers['Authorization'] = f'Basic {creds}'
    return headers


def _make_opener(proxy):
    """Create an opener that respects proxy settings (or None for direct)."""
    if proxy:
        return urllib.request.build_opener(urllib.request.ProxyHandler({'http': proxy, 'https': proxy}))
    return urllib.request.build_opener(urllib.request.ProxyHandler({}))


def _read_response(resp, max_size):
    """Read response body, handling gzip/deflate and enforcing size limit."""
    if max_size is not None:
        # Bound the read so an oversized/never-ending response cannot exhaust
        # memory before the limit check. Fall back for test doubles whose
        # read() takes no size argument.
        try:
            data = resp.read(max_size + 1)
        except TypeError:
            data = resp.read()
        if len(data) > max_size:
            raise ValueError(f'Response too large: >{max_size} bytes (limit {max_size})')
    else:
        data = resp.read()
    encoding = (resp.headers.get('Content-Encoding') or '').lower()
    if encoding == 'gzip':
        import gzip
        data = gzip.decompress(data)
    elif encoding == 'deflate':
        import zlib
        try:
            data = zlib.decompress(data)
        except zlib.error:
            data = zlib.decompress(data, -zlib.MAX_WBITS)
    if max_size is not None and len(data) > max_size:
        raise ValueError(f'Response too large: {len(data)} bytes (limit {max_size})')
    return data


# ---------------------------------------------------------------------------
# Downloader (with optional concurrency)
# ---------------------------------------------------------------------------
class Downloader:
    """Thread-safe downloader with size limits and caching."""

    def __init__(self, concurrency=DEFAULT_CONCURRENCY, max_asset_size=DEFAULT_MAX_ASSET_SIZE,
                 max_total_size=DEFAULT_MAX_TOTAL_SIZE, user_agent=DEFAULT_USER_AGENT,
                 proxy=None, auth_user=None, auth_pass=None, timeout=DEFAULT_TIMEOUT):
        self.concurrency = max(1, concurrency)
        self.max_asset_size = max_asset_size
        self.max_total_size = max_total_size
        self.user_agent = user_agent
        self.proxy = proxy
        self.auth_user = auth_user
        self.auth_pass = auth_pass
        self.timeout = timeout
        self.opener = _make_opener(proxy)
        self.total_size = 0
        self.cache = {}  # url -> local_path (or None if failed/skipped)
        self._lock = threading.Lock()

    def get_cached(self, url):
        """Return the local path already saved for url, or None."""
        with self._lock:
            return self.cache.get(_normalize_url(url))

    def charge_bytes(self, size):
        """Account for bytes fetched outside _download_one (e.g. CSS files).
        Returns False (without charging) when the total limit would be exceeded."""
        with self._lock:
            if self.max_total_size and self.total_size + size > self.max_total_size:
                return False
            self.total_size += size
            return True

    def _download_one(self, url, output_dir, subdir, seen):
        """Download a single URL and save it. Returns local path or None."""
        try:
            url = _normalize_url(url)
            cached = self.get_cached(url)
            if cached is not None:
                return cached
            headers = _build_headers(self.user_agent, self.proxy, self.auth_user, self.auth_pass)
            req = urllib.request.Request(url, headers=headers)
            with self.opener.open(req, timeout=self.timeout) as resp:
                # Early Content-Length check (compressed size may differ, so also check after)
                cl = _parse_content_length(resp.headers.get('Content-Length'))
                if self.max_asset_size and cl is not None and cl > self.max_asset_size:
                    print(f'  Skip (too large): {url}')
                    return None
                data = _read_response(resp, self.max_asset_size)
                ct = resp.headers.get('Content-Type', '')
            parsed = urlparse(url)
            orig = os.path.basename(parsed.path) if parsed.path else ''
            if orig and '.' in orig:
                name = orig
            else:
                ext = _mime_to_ext(ct.split(';')[0].strip().lower())
                h = hashlib.md5(data).hexdigest()[:12]
                name = f"{h}{ext}"
            with self._lock:
                # Another thread may have finished this URL while we downloaded.
                if url in self.cache:
                    return self.cache[url]
                if name in seen:
                    # A different URL already claimed this filename. Disambiguate
                    # with a content hash so distinct assets do not overwrite each
                    # other (and content-identical duplicates reuse one file).
                    stem, ext = os.path.splitext(name)
                    candidate = f"{stem}-{hashlib.md5(data).hexdigest()[:8]}{ext}"
                    if candidate in seen:
                        rel = os.path.join(subdir, candidate).replace('\\', '/')
                        self.cache[url] = rel
                        return rel
                    name = candidate
                if self.max_total_size and self.total_size + len(data) > self.max_total_size:
                    print(f'  Skip (total limit): {url}')
                    return None
                rel = os.path.join(subdir, name).replace('\\', '/')
                # Save before recording success so a failed write is not cached.
                _save_file(data, output_dir, subdir, name)
                self.total_size += len(data)
                seen.add(name)
                self.cache[url] = rel
                return rel
        except Exception as e:
            print(f'  Warning: download failed for {url}: {e}')
            return None

    def download_one(self, url, output_dir, subdir, seen=None):
        """Public single-download method used by processing functions."""
        if seen is None:
            seen = set()
        return self._download_one(url, output_dir, subdir, seen)

    def download_many(self, urls, output_dir, subdir, seen=None):
        """Download multiple URLs in parallel. Returns dict url -> local_path/None."""
        if seen is None:
            seen = set()
        if not urls:
            return {}
        # Deduplicate while preserving order; normalize protocol-relative URLs
        # so //host/a and https://host/a are fetched once.
        wanted = list(dict.fromkeys(urls))
        unique = list(dict.fromkeys(_normalize_url(u) for u in wanted))
        results = {}
        if self.concurrency <= 1:
            for url in unique:
                results[url] = self._download_one(url, output_dir, subdir, seen)
        else:
            with ThreadPoolExecutor(max_workers=self.concurrency) as executor:
                futures = {executor.submit(self._download_one, url, output_dir, subdir, seen): url
                           for url in unique}
                for future in as_completed(futures):
                    url = futures[future]
                    results[url] = future.result()
        return {u: results.get(_normalize_url(u)) for u in wanted}


# ---------------------------------------------------------------------------
# Processing functions (improved)
# ---------------------------------------------------------------------------
def _process_data_uri(uri, output_dir, subdir, seen, downloader=None):
    mime, data = _decode_data_uri(uri)
    if not mime or not data:
        return None
    ext = _mime_to_ext(mime)
    if ext == '.bin' and 'font' in mime:
        ext = '.woff2'
    elif ext == '.bin' and 'image' in mime:
        ext = '.png'
    h = hashlib.md5(data).hexdigest()[:12]
    name = f"{h}{ext}"
    if name not in seen:
        seen.add(name)
        _save_file(data, output_dir, subdir, name)
    return os.path.join(subdir, name).replace('\\', '/')


def _resolve_css_url(url, base_url):
    """Resolve a possibly-relative CSS url() against a base URL (absolute or path)."""
    url = url.strip().strip('"').strip("'")
    if not url:
        return url
    low = url.lower()
    if low.startswith(('data:', '#', 'javascript:', 'mailto:')):
        return url
    if low.startswith(('http://', 'https://', '//')):
        return _normalize_url(url)
    # Relative URL: resolve against base_url
    if base_url:
        from urllib.parse import urljoin, unquote
        # If base_url is a full URL, join; if it's a local path, treat as file dir
        if re.match(r'^[a-zA-Z][a-zA-Z0-9+.-]*://', base_url) or base_url.startswith('//'):
            return urljoin(_normalize_url(base_url), url)
        # Local path: strip query/fragment and percent-decode before filesystem join
        local = unquote(url.split('#', 1)[0].split('?', 1)[0])
        return os.path.normpath(os.path.join(os.path.dirname(base_url), local))
    return url


def _copy_local_asset(src_path, output_dir, subdir, seen):
    """Copy a local file into output_dir/subdir with a content-hash name.
    Returns the relative path (e.g. 'images/xxx.jpg') or None."""
    try:
        with open(src_path, 'rb') as f:
            data = f.read()
    except OSError:
        return None
    ext = os.path.splitext(src_path)[1].lower()
    h = hashlib.md5(data).hexdigest()[:12]
    name = f"{h}{ext}"
    if name not in seen:
        seen.add(name)
        _save_file(data, output_dir, subdir, name)
    return os.path.join(subdir, name).replace('\\', '/')


def _process_css_asset_url(url, output_dir, subdir, seen, downloader=None):
    """Resolve and process one CSS asset URL (data/http/local) to a local path."""
    low = url.lower()
    if low.startswith('data:'):
        return _process_data_uri(url, output_dir, subdir, seen)
    if low.startswith(('http://', 'https://', '//')):
        if downloader:
            return downloader.download_one(url, output_dir, subdir, seen)
        return None
    # Already rewritten to an output-relative path on an earlier processing pass.
    if url.startswith(('images/', 'fonts/')):
        candidate = os.path.join(output_dir, url.replace('/', os.sep))
        if os.path.isfile(candidate):
            return url.replace('\\', '/')
    # Local file path (resolved from a relative url)
    if os.path.isfile(url):
        return _copy_local_asset(url, output_dir, subdir, seen)
    return None


def _process_css_fonts(css_text, output_dir, seen_fonts, downloader=None, base_url=None):
    """Replace font URLs in @font-face blocks with local paths."""
    def _replace_font_url(m):
        url = _resolve_css_url(_css_url_value(m), base_url)
        lp = _process_css_asset_url(url, output_dir, 'fonts', seen_fonts, downloader)
        if lp:
            return f"url('{lp}')"
        return m.group(0)

    def _replace_ff(m):
        block = m.group(0)
        block = URL_RE.sub(_replace_font_url, block)
        return block

    return FONT_FACE_RE.sub(_replace_ff, css_text)


def _process_css_images(css_text, output_dir, seen_imgs, downloader=None, base_url=None):
    """Replace image URLs in CSS (outside @font-face blocks) with local paths."""
    ff_spans = [(m.start(), m.end()) for m in FONT_FACE_RE.finditer(css_text)]

    def _in_ff(pos):
        return any(s <= pos < e for s, e in ff_spans)

    def _replace_img_url(m):
        if _in_ff(m.start()):
            return m.group(0)
        url = _resolve_css_url(_css_url_value(m), base_url)
        low = url.lower()
        if low.startswith(('#', 'javascript:', 'mailto:')):
            return m.group(0)

        is_img = False
        if low.startswith('data:'):
            mime, _ = _decode_data_uri(url)
            if mime and 'image' in mime:
                is_img = True
        else:
            ext = os.path.splitext(url.split('?', 1)[0].split('#', 1)[0])[1].lower()
            if ext in IMAGE_EXTS:
                is_img = True

        if not is_img:
            return m.group(0)

        lp = _process_css_asset_url(url, output_dir, 'images', seen_imgs, downloader)
        if lp:
            return f"url('{lp}')"
        return m.group(0)

    return URL_RE.sub(_replace_img_url, css_text)


def _fetch_css_text(url, downloader, output_dir, seen_imgs, seen_fonts, base_url=None, base_dir=None):
    """Fetch an external stylesheet (http(s) or local file), resolve its relative
    url() assets, and return the processed CSS text (or None on failure).

    base_url: absolute URL used to resolve relative url() in the CSS.
    base_dir: local directory used to resolve relative hrefs/files (for file input).
    """
    # Determine the actual CSS source URL/path
    css_url = url
    if base_dir and not re.match(r'^[a-zA-Z][a-zA-Z0-9+.-]*://', url) and not url.startswith('//'):
        # Relative local path: resolve against base_dir (ignore query/fragment)
        from urllib.parse import unquote
        local_rel = unquote(url.split('#', 1)[0].split('?', 1)[0])
        css_url = os.path.normpath(os.path.join(base_dir, local_rel))
        if not os.path.isfile(css_url):
            print(f'  Warning: local CSS not found: {css_url}')
            return None
        try:
            with open(css_url, 'r', encoding='utf-8-sig', errors='replace') as f:
                css_text = f.read()
            # base for resolving relative url() inside the CSS
            base_url = css_url
        except Exception as e:
            print(f'  Warning: CSS read failed for {css_url}: {e}')
            return None
    else:
        css_url = _normalize_url(css_url)
        try:
            headers = _build_headers(downloader.user_agent, downloader.proxy,
                                   downloader.auth_user, downloader.auth_pass)
            req = urllib.request.Request(css_url, headers=headers)
            with downloader.opener.open(req, timeout=downloader.timeout) as resp:
                cl = _parse_content_length(resp.headers.get('Content-Length'))
                if downloader.max_asset_size and cl is not None and cl > downloader.max_asset_size:
                    print(f'  Skip CSS (too large): {css_url}')
                    return None
                css_bytes = _read_response(resp, downloader.max_asset_size)
                charset = resp.headers.get_content_charset() or 'utf-8'
            if not downloader.charge_bytes(len(css_bytes)):
                print(f'  Skip CSS (total limit): {css_url}')
                return None
            css_text = css_bytes.decode(charset, errors='replace')
        except Exception as e:
            print(f'  Warning: CSS download failed for {css_url}: {e}')
            return None

    if base_url is None:
        base_url = css_url if re.match(r'^[a-zA-Z][a-zA-Z0-9+.-]*://', css_url) or css_url.startswith('//') else css_url
    css_text = _process_css_fonts(css_text, output_dir, seen_fonts, downloader, base_url=base_url)
    css_text = _process_css_images(css_text, output_dir, seen_imgs, downloader, base_url=base_url)
    return css_text


def _in_template(tag):
    return bool(tag.find_parent('template'))


def _read_text_file(path):
    """Read a UTF-8 text file, tolerating a BOM and invalid byte sequences."""
    with open(path, 'r', encoding='utf-8-sig', errors='replace') as f:
        return f.read()


def _process_inline_svgs(soup, output_dir, seen_imgs):
    """Extract inline SVGs to images/ as .svg files, replace with <img>."""
    for svg in soup.find_all('svg'):
        if _in_template(svg) or svg.find_parent('symbol') or svg.find_parent('svg'):
            continue
        has_local_use = any(
            (tag.get('xlink:href') or tag.get('href', '')).startswith('#')
            for tag in svg.find_all('use')
        )
        if svg.find_all('symbol') or has_local_use:
            continue

        svg_str = str(svg)
        h = hashlib.md5(svg_str.encode()).hexdigest()[:12]
        name = f"{h}.svg"
        dst = 'images/' + name
        if name not in seen_imgs:
            seen_imgs.add(name)
            d = os.path.join(output_dir, 'images')
            os.makedirs(d, exist_ok=True)
            with open(os.path.join(d, name), 'w', encoding='utf-8') as f:
                f.write(svg_str)
        img = soup.new_tag('img', src=dst, alt='SVG')
        svg.replace_with(img)


def _link_rels(link):
    """Return lowercase rel tokens for a <link> tag."""
    rel = link.get('rel') or []
    if isinstance(rel, str):
        rel = rel.split()
    return [str(r).lower() for r in rel]


def _is_font_link(link):
    href = link.get('href', '')
    ext = os.path.splitext(href.split('?', 1)[0].split('#', 1)[0])[1].lower()
    as_tokens = str(link.get('as', '')).lower().split()
    return ext in FONT_EXTS or 'font' in as_tokens or 'font' in _link_rels(link)


def _collect_img_urls(soup, html_base_dir):
    """Collect all external img src URLs (not data:, not local)."""
    urls = []
    for img in soup.find_all('img'):
        if _in_template(img):
            continue
        src = img.get('src', '')
        if not src or src in ('placeholder.png', '#') or src.startswith('images/'):
            continue
        if src.lower().startswith('data:'):
            continue  # handled separately
        if src.startswith(('http://', 'https://', '//')):
            urls.append(src)
    return urls


def _process_img_tags(soup, output_dir, seen_imgs, html_base_dir, downloader=None):
    """Process <img> tags: download external, copy local, extract data URIs."""
    # Collect external URLs for parallel download
    external_urls = _collect_img_urls(soup, html_base_dir)
    if downloader and external_urls:
        downloader.download_many(external_urls, output_dir, 'images', seen_imgs)

    for img in soup.find_all('img'):
        if _in_template(img):
            continue
        src = img.get('src', '')
        if not src or src in ('placeholder.png', '#') or src.startswith('images/'):
            continue
        lp = None
        if src.lower().startswith('data:'):
            lp = _process_data_uri(src, output_dir, 'images', seen_imgs)
        elif src.startswith(('http://', 'https://', '//')):
            # Check if already downloaded
            lp = downloader.get_cached(src) if downloader else None
            if lp is None and downloader:
                lp = downloader.download_one(src, output_dir, 'images', seen_imgs)
        else:
            src_clean = src.split('#', 1)[0].split('?', 1)[0]
            local = os.path.join(html_base_dir, src_clean) if html_base_dir else src_clean
            if os.path.isfile(local):
                # Content-hash the copy so same-named files from different
                # directories don't clobber each other.
                lp = _copy_local_asset(local, output_dir, 'images', seen_imgs)
        if lp:
            img['src'] = lp
            img['alt'] = img.get('alt', 'Image')
        # On failure keep the original src so the page keeps its design
        # (never substitute a placeholder — that changes the look).

def _collect_font_urls(soup):
    """Collect external font URLs from <link> tags."""
    urls = []
    for link in soup.find_all('link'):
        if _in_template(link):
            continue
        href = link.get('href', '')
        if not href or href == '#':
            continue
        if _is_font_link(link) and href.startswith(('http://', 'https://', '//')):
            urls.append(href)
    return urls


def _process_link_fonts(soup, output_dir, seen_fonts, downloader=None):
    """Process <link> tags for fonts: download external fonts."""
    external_urls = _collect_font_urls(soup)
    if downloader and external_urls:
        downloader.download_many(external_urls, output_dir, 'fonts', seen_fonts)

    for link in soup.find_all('link'):
        if _in_template(link):
            continue
        href = link.get('href', '')
        if not href or href == '#':
            continue
        if not _is_font_link(link):
            continue
        if href.startswith(('http://', 'https://', '//')):
            lp = downloader.get_cached(href) if downloader else None
            if lp is None and downloader:
                lp = downloader.download_one(href, output_dir, 'fonts', seen_fonts)
            if lp:
                link['href'] = lp


def structure_html(input_html, output_dir="output", html_base_dir=None, *,
                  concurrency=DEFAULT_CONCURRENCY,
                  max_asset_size=DEFAULT_MAX_ASSET_SIZE,
                  max_total_size=DEFAULT_MAX_TOTAL_SIZE,
                  user_agent=DEFAULT_USER_AGENT,
                  proxy=None, auth_user=None, auth_pass=None, timeout=DEFAULT_TIMEOUT,
                  drop_iframes=False):
    """Process HTML and extract assets into a structured project folder.

    Args:
        input_html: HTML content string or path to HTML file.
        output_dir: Output directory (default "output").
        html_base_dir: Base directory for relative local file paths.
        concurrency: Number of parallel download workers (1 = sequential).
        max_asset_size: Max bytes per downloaded asset (None = unlimited).
        max_total_size: Max total bytes for all downloads (None = unlimited).
        user_agent: HTTP User-Agent header value.
        proxy: Proxy URL (http://host:port) or None.
        auth_user / auth_pass: HTTP Basic auth credentials.
        timeout: Request timeout in seconds.

    Returns:
        Path to the output directory.
    """
    # Handle input_html being a file path (str or pathlib.Path)
    if isinstance(input_html, os.PathLike):
        input_html = os.fspath(input_html)
    input_path = None
    if isinstance(input_html, str) and os.path.isfile(input_html):
        input_path = os.path.abspath(input_html)
        input_html = _read_text_file(input_path)
        if html_base_dir is None:
            html_base_dir = os.path.dirname(input_path)

    # Base directory for resolving local CSS hrefs / url() (when input is a file)
    css_base_dir = os.path.dirname(input_path) if input_path else html_base_dir
    # Base used for relative url() inside inline <style> blocks / style="..."
    if input_path:
        inline_css_base = input_path
    elif html_base_dir:
        inline_css_base = os.path.join(html_base_dir, '__inline__.html')
    else:
        inline_css_base = None

    os.makedirs(output_dir, exist_ok=True)

    try:
        soup = BeautifulSoup(input_html, 'html.parser')
    except Exception as e:
        print(f"Error parsing HTML: {e}")
        return output_dir

    if soup.html is None:
        soup.html = soup.new_tag("html")
        soup.insert(0, soup.html)
    if not soup.head:
        head_tag = soup.new_tag("head")
        soup.html.insert(0, head_tag)

    if not soup.body:
        body_tag = soup.new_tag("body")
        soup.html.append(body_tag)

    seen_imgs = set()
    seen_fonts = set()

    # Create downloader (if concurrency > 1 or always, to support cache)
    downloader = Downloader(
        concurrency=concurrency,
        max_asset_size=max_asset_size,
        max_total_size=max_total_size,
        user_agent=user_agent,
        proxy=proxy,
        auth_user=auth_user,
        auth_pass=auth_pass,
        timeout=timeout,
    )

    print("Processing inline SVGs...")
    _process_inline_svgs(soup, output_dir, seen_imgs)

    print("Processing images...")
    _process_img_tags(soup, output_dir, seen_imgs, html_base_dir, downloader)

    print("Processing font links...")
    _process_link_fonts(soup, output_dir, seen_fonts, downloader)

    # Process data URIs in inline style attributes
    print("Processing inline styles...")
    for elem in soup.find_all(lambda t: t.get('style')):
        if _in_template(elem):
            continue
        style = elem.get('style', '')
        if 'url(' not in style:
            continue
        new_style = style
        new_style = _process_css_fonts(new_style, output_dir, seen_fonts, downloader,
                                       base_url=inline_css_base)
        new_style = _process_css_images(new_style, output_dir, seen_imgs, downloader,
                                        base_url=inline_css_base)
        if new_style != style:
            elem['style'] = new_style

    # Collect and process CSS from <style> tags AND external stylesheet links
    style_tags = [t for t in soup.find_all('style') if not _in_template(t)]
    css_parts = []
    for tag in style_tags:
        text = tag.string if tag.string is not None else tag.get_text()
        if not text:
            continue
        text = _process_css_fonts(text, output_dir, seen_fonts, downloader,
                                  base_url=inline_css_base)
        text = _process_css_images(text, output_dir, seen_imgs, downloader,
                                   base_url=inline_css_base)
        css_parts.append(text)

    # Inline external stylesheets (fetch, process relative urls, append)
    print("Processing external stylesheets...")
    ext_style_links = [t for t in soup.find_all('link')
                      if not _in_template(t) and 'stylesheet' in _link_rels(t)]
    for link in ext_style_links:
        href = link.get('href', '')
        if not href or href.startswith('#'):
            link.decompose()
            continue
        # Remote CSS, or any relative path that looks like a local file
        if href.startswith(('http://', 'https://', '//')) or (css_base_dir and not re.match(r'^[a-zA-Z][a-zA-Z0-9+.-]*://', href) and not href.startswith('//')):
            css_text = _fetch_css_text(href, downloader, output_dir, seen_imgs, seen_fonts,
                                       base_dir=css_base_dir)
            if css_text:
                css_parts.append(css_text)
        # Remove the link tag once inlined (or attempted)
        link.decompose()

    css_content = "\n".join(p for p in css_parts if p)
    css_written = False

    if css_content:
        css_file_path = os.path.join(output_dir, "styles.css")
        with open(css_file_path, "w", encoding="utf-8") as css_file:
            css_file.write(css_content)
        css_written = True
        print(f"CSS extracted and saved to {css_file_path}")

    # Remove remaining <style> tags (any not already handled)
    for tag in soup.find_all('style'):
        if not _in_template(tag):
            tag.decompose()

    # NOTE: links/images are NOT rewritten to "#" — that would break the page's
    # design (navigation links, images). Only stylesheet links are consumed above.

    # Add <link> only when a stylesheet was actually written
    if css_written:
        link_tag = soup.new_tag("link", rel="stylesheet", href="styles.css")
        soup.head.append(link_tag)

    # Extract and save JavaScript
    script_tags = [t for t in soup.find_all('script') if not _in_template(t)]
    js_parts = []
    external_scripts = []

    for tag in script_tags:
        if tag.get("src"):
            # Preserve external script tags as-is (previously the cleanup loop
            # rewrote src to "#", making these placeholders useless).
            external_scripts.append(str(tag))
        else:
            text = tag.string if tag.string is not None else tag.get_text()
            if text:
                js_parts.append(text)
        tag.decompose()

    if js_parts:
        js_content = "".join(part + "\n" for part in js_parts)
        js_file_path = os.path.join(output_dir, "scripts.js")
        with open(js_file_path, "w", encoding="utf-8") as js_file:
            js_file.write(js_content)
        print(f"JavaScript extracted and saved to {js_file_path}")
        script_tag = soup.new_tag("script", src="scripts.js")
        soup.body.append(script_tag)

    for ext_script in external_scripts:
        parsed = BeautifulSoup(ext_script, 'html.parser')
        node = parsed.find('script')
        if node is not None:
            soup.body.append(node)

    # iframes are PRESERVED by default (they may be part of the page's design).
    # A --drop-iframes flag removes them when explicitly requested.
    if drop_iframes:
        for tag in soup.find_all(['frame', 'frameset', 'iframe']):
            tag.decompose()

    cleaned_html = soup.prettify()
    html_file_path = os.path.join(output_dir, "index.html")
    with open(html_file_path, "w", encoding="utf-8") as html_file:
        html_file.write(cleaned_html)
    print(f"Cleaned HTML saved to {html_file_path}")

    # Summary
    img_count = len(seen_imgs)
    font_count = len(seen_fonts)
    print(f"\nDone. Output: {output_dir}")
    print(f"  Images: {img_count}, Fonts: {font_count}")
    print(f"  Total downloaded bytes: {downloader.total_size}")
    return output_dir


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------
def main():
    parser = argparse.ArgumentParser(
        description="Extract HTML assets into a structured project folder.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""Examples:
  python s1.py page.html
  python s1.py page.html -o output --concurrency 16 --max-asset-size 5242880
  python s1.py page.html --proxy http://127.0.0.1:8080 --user-agent "Custom/1.0"
  python s1.py page.html --auth-user user --auth-pass pass
""",
    )
    parser.add_argument("input", nargs="?", default=None,
                        help="Path to HTML file (or '-' for stdin)")
    parser.add_argument("-o", "--output", default="output", help="Output directory (default: output)")
    parser.add_argument("--concurrency", type=int, default=DEFAULT_CONCURRENCY,
                        help=f"Parallel download workers (default: {DEFAULT_CONCURRENCY}, 1=sequential)")
    parser.add_argument("--max-asset-size", type=int, default=DEFAULT_MAX_ASSET_SIZE,
                        help=f"Max bytes per asset (default: {DEFAULT_MAX_ASSET_SIZE} = 10MB, 0=unlimited)")
    parser.add_argument("--max-total-size", type=int, default=DEFAULT_MAX_TOTAL_SIZE,
                        help=f"Max total download bytes (default: {DEFAULT_MAX_TOTAL_SIZE} = 200MB, 0=unlimited)")
    parser.add_argument("--user-agent", default=DEFAULT_USER_AGENT, help="HTTP User-Agent")
    parser.add_argument("--proxy", default=None, help="Proxy URL (e.g. http://127.0.0.1:8080)")
    parser.add_argument("--auth-user", default=None, help="HTTP Basic auth username")
    parser.add_argument("--auth-pass", default=None, help="HTTP Basic auth password")
    parser.add_argument("--timeout", type=int, default=DEFAULT_TIMEOUT, help=f"Request timeout seconds (default: {DEFAULT_TIMEOUT})")
    parser.add_argument("--drop-iframes", action="store_true", help="Remove iframes/frames from the output (default: keep them, they may be part of the design)")
    parser.add_argument("--stdin", action="store_true", help="Read HTML from stdin (ignore input file)")
    args = parser.parse_args()

    # Resolve input
    if args.stdin or args.input == "-":
        input_html = sys.stdin.read()
        html_base_dir = None
    elif args.input is None:
        parser.error("the following arguments are required: input (or use --stdin)")
    else:
        if not os.path.isfile(args.input):
            print(f"Error: The file '{args.input}' does not exist.")
            sys.exit(1)
        try:
            input_html = _read_text_file(args.input)
        except OSError as e:
            print(f"Error reading '{args.input}': {e}", file=sys.stderr)
            sys.exit(1)
        html_base_dir = os.path.dirname(os.path.abspath(args.input))

    max_asset = args.max_asset_size if args.max_asset_size > 0 else None
    max_total = args.max_total_size if args.max_total_size > 0 else None

    try:
        structure_html(
            input_html,
            output_dir=args.output,
            html_base_dir=html_base_dir,
            concurrency=args.concurrency,
            max_asset_size=max_asset,
            max_total_size=max_total,
            user_agent=args.user_agent,
            proxy=args.proxy,
            auth_user=args.auth_user,
            auth_pass=args.auth_pass,
            timeout=args.timeout,
            drop_iframes=args.drop_iframes,
        )
    except Exception as e:
        print(f"Error: {e}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
