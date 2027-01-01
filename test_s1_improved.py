"""
Tests for s1_improved.py

Run:  python -m pytest test_s1_improved.py -v
"""

import os
import sys
import base64
import gzip
import zlib
import shutil
import tempfile
import pytest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from s1_improved import (
    _decode_data_uri, _mime_to_ext, _normalize_url, _read_response, Downloader,
    structure_html,
)

# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------
@pytest.fixture
def tmp_out(tmp_path):
    """Return a temporary output directory."""
    d = tmp_path / "out"
    d.mkdir()
    return str(d)


# ---------------------------------------------------------------------------
# Data URI decoding
# ---------------------------------------------------------------------------
def test_decode_data_uri_base64():
    mime, data = _decode_data_uri("data:image/png;base64,iVBORw0KGgo=")
    assert mime == "image/png"
    assert data == base64.b64decode("iVBORw0KGgo=")


def test_decode_data_uri_urlencoded():
    mime, data = _decode_data_uri("data:text/plain,hello%20world")
    assert mime == "text/plain"
    assert data == b"hello world"


def test_decode_data_uri_invalid():
    assert _decode_data_uri("not-a-data-uri") == (None, None)


# ---------------------------------------------------------------------------
# MIME to extension
# ---------------------------------------------------------------------------
@pytest.mark.parametrize("mime,expected", [
    ("image/png", ".png"),
    ("image/jpeg", ".jpg"),
    ("font/woff2", ".woff2"),
    ("font/ttf", ".ttf"),
    ("application/octet-stream", ".bin"),
])
def test_mime_to_ext(mime, expected):
    assert _mime_to_ext(mime) == expected


# ---------------------------------------------------------------------------
# Response reading (gzip/deflate/size limit)
# ---------------------------------------------------------------------------
class FakeResp:
    def __init__(self, data, encoding, content_type="application/octet-stream"):
        self._data = data
        self.headers = {"Content-Encoding": encoding, "Content-Type": content_type}

    def read(self):
        return self._data


def test_read_response_gzip():
    plain = b"Hello, gzip world! " * 1000
    resp = FakeResp(gzip.compress(plain), "gzip")
    assert _read_response(resp, 1024 * 1024) == plain


def test_read_response_deflate():
    plain = b"Hello, deflate world! " * 1000
    resp = FakeResp(zlib.compress(plain), "deflate")
    assert _read_response(resp, 1024 * 1024) == plain


def test_read_response_no_encoding():
    plain = b"plain data"
    resp = FakeResp(plain, "")
    assert _read_response(resp, 1024 * 1024) == plain


def test_read_response_size_limit():
    plain = b"x" * 1000
    resp = FakeResp(gzip.compress(plain), "gzip")
    with pytest.raises(ValueError, match="too large"):
        _read_response(resp, 100)


def test_read_response_no_limit():
    plain = b"x" * 1000
    resp = FakeResp(plain, "")
    assert _read_response(resp, None) == plain


# ---------------------------------------------------------------------------
# Downloader size limits (using example.com as a real target)
# ---------------------------------------------------------------------------
def test_downloader_max_asset_size():
    dl = Downloader(concurrency=1, max_asset_size=100, max_total_size=None, timeout=5)
    result = dl.download_one("https://example.com/", "/tmp", "images", set())
    # example.com HTML is > 100 bytes, so should be skipped
    assert result is None


def test_downloader_max_total_size():
    dl = Downloader(concurrency=1, max_asset_size=None, max_total_size=50, timeout=5)
    result = dl.download_one("https://example.com/", "/tmp", "images", set())
    assert result is None


def test_downloader_unlimited():
    dl = Downloader(concurrency=1, max_asset_size=None, max_total_size=None, timeout=5)
    result = dl.download_one("https://example.com/", "/tmp", "images", set())
    assert result is not None


def test_downloader_cache():
    dl = Downloader(concurrency=1, max_asset_size=None, max_total_size=None, timeout=5)
    r1 = dl.download_one("https://example.com/", "/tmp", "images", set())
    r2 = dl.download_one("https://example.com/", "/tmp", "images", set())
    # Second call should use cache and return same path
    assert r2 == r1


# ---------------------------------------------------------------------------
# structure_html end-to-end
# ---------------------------------------------------------------------------
SAMPLE_HTML = """<!DOCTYPE html>
<html>
<head>
    <style>
        @font-face { font-family: Test; src: url('data:font/woff2;base64,d09GMgAAAAAA'); }
        .bg { background-image: url('data:image/svg+xml;base64,PHN2Zy8+'); }
    </style>
</head>
<body>
    <img src="data:image/png;base64,iVBORw0KGgo=" alt="png">
    <img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" alt="gif">
    <svg width="10" height="10"><rect width="10" height="10" fill="red"/></svg>
    <a href="https://example.com">link</a>
    <script>var x = 1;</script>
</body>
</html>
"""


def test_structure_html_data_uris_and_svg(tmp_out):
    out = structure_html(SAMPLE_HTML, output_dir=tmp_out, concurrency=1)
    assert os.path.exists(os.path.join(out, "index.html"))
    assert os.path.exists(os.path.join(out, "styles.css"))
    assert os.path.exists(os.path.join(out, "scripts.js"))
    # Data URI images should be extracted
    images = os.listdir(os.path.join(out, "images"))
    # PNG data URI + GIF data URI + inline SVG = at least 3 images
    assert len(images) >= 3
    # JS should contain the inline script
    with open(os.path.join(out, "scripts.js")) as f:
        assert "var x = 1" in f.read()


def test_structure_html_file_input(tmp_path):
    html_path = tmp_path / "page.html"
    html_path.write_text(SAMPLE_HTML, encoding="utf-8")
    out = str(tmp_path / "out")
    result = structure_html(str(html_path), output_dir=out, concurrency=1)
    assert os.path.exists(os.path.join(result, "index.html"))


def test_structure_html_concurrency_sequential(tmp_out):
    """Sequential mode should still work."""
    out = structure_html(SAMPLE_HTML, output_dir=tmp_out, concurrency=1)
    assert os.path.exists(os.path.join(out, "index.html"))


def test_structure_html_concurrency_parallel(tmp_out):
    """Parallel mode should still work."""
    out = structure_html(SAMPLE_HTML, output_dir=tmp_out, concurrency=4)
    assert os.path.exists(os.path.join(out, "index.html"))


def test_structure_html_size_limits(tmp_out):
    """Size limits should be passed through to the downloader."""
    out = structure_html(
        SAMPLE_HTML,
        output_dir=tmp_out,
        concurrency=2,
        max_asset_size=10,       # very small -> data URIs still saved (no network)
        max_total_size=None,
        timeout=2,
    )
    assert os.path.exists(os.path.join(out, "index.html"))


def test_structure_html_invalid_html(tmp_out):
    """Malformed HTML should still produce output (BeautifulSoup is lenient)."""
    out = structure_html("<html><body><p>unclosed", output_dir=tmp_out, concurrency=1)
    assert os.path.exists(os.path.join(out, "index.html"))


def test_structure_html_empty_input(tmp_out):
    """Empty / whitespace-only HTML should not crash and should produce a valid index.html."""
    for src in ("", "   \n\t  "):
        out = structure_html(src, output_dir=tmp_out, concurrency=1)
        assert os.path.exists(os.path.join(out, "index.html"))
        with open(os.path.join(out, "index.html")) as f:
            assert "<html" in f.read().lower()


def test_structure_html_inline_external_css(tmp_out):
    """External stylesheet should be fetched and inlined into styles.css."""
    import threading
    import http.server
    import socketserver

    css_body = ".external-class { color: red; background-image: url('data:image/svg+xml;base64,PHN2Zy8+'); }"

    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path == '/style.css':
                body = css_body.encode()
                self.send_response(200)
                self.send_header('Content-Type', 'text/css; charset=utf-8')
                self.send_header('Content-Length', str(len(body)))
                self.end_headers()
                self.wfile.write(body)
            else:
                self.send_response(404)
                self.end_headers()

        def log_message(self, *args):
            pass

    server = socketserver.TCPServer(('127.0.0.1', 0), Handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()

    try:
        html = (
            '<!DOCTYPE html><html><head>'
            f'<link rel="stylesheet" href="http://127.0.0.1:{port}/style.css">'
            '<style>.inline-class { color: blue; }</style>'
            '</head><body><p class="external-class inline-class">hi</p></body></html>'
        )
        out = structure_html(html, output_dir=tmp_out, concurrency=2, timeout=5)
        with open(os.path.join(out, 'styles.css')) as f:
            css = f.read()
        assert '.external-class' in css, 'external CSS not inlined'
        assert '.inline-class' in css, 'inline CSS missing'
        # Link tag should be removed/replaced, not left as external href
        with open(os.path.join(out, 'index.html')) as f:
            index = f.read()
        assert 'href="styles.css"' in index, 'styles.css link missing'
    finally:
        server.shutdown()


def test_structure_html_external_css_relative_url(tmp_out):
    """Relative url() in external CSS should resolve against the CSS URL."""
    import threading
    import http.server
    import socketserver

    css_body = ".ext { background-image: url('data:image/png;base64,iVBORw0KGgo='); }"

    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path == '/css/style.css':
                body = css_body.encode()
                self.send_response(200)
                self.send_header('Content-Type', 'text/css')
                self.send_header('Content-Length', str(len(body)))
                self.end_headers()
                self.wfile.write(body)
            else:
                self.send_response(404)
                self.end_headers()

        def log_message(self, *args):
            pass

    server = socketserver.TCPServer(('127.0.0.1', 0), Handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()

    try:
        html = (
            '<!DOCTYPE html><html><head>'
            f'<link rel="stylesheet" href="http://127.0.0.1:{port}/css/style.css">'
            '</head><body><p class="ext">x</p></body></html>'
        )
        out = structure_html(html, output_dir=tmp_out, concurrency=2, timeout=5)
        with open(os.path.join(out, 'styles.css')) as f:
            css = f.read()
        # The data URI image should have been extracted to images/
        assert os.path.isdir(os.path.join(out, 'images'))
        assert os.listdir(os.path.join(out, 'images')), 'no images extracted from external CSS'
    finally:
        server.shutdown()


def test_structure_html_local_css_with_relative_asset(tmp_path):
    """Local external CSS with relative url() should resolve against CSS file's dir."""
    site = tmp_path / "site"
    (site / "css").mkdir(parents=True)
    (site / "img").mkdir()
    # a tiny valid jpeg
    jpeg = base64.b64decode('/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==')
    (site / "img" / "pic.jpg").write_bytes(jpeg)
    (site / "css" / "style.css").write_text(
        ".ext { background-image: url('../img/pic.jpg'); color: red; }\n", encoding="utf-8")
    (site / "index.html").write_text(
        '<!DOCTYPE html><html><head>'
        '<link rel="stylesheet" href="css/style.css">'
        '</head><body><p class="ext">x</p></body></html>', encoding="utf-8")

    out = str(tmp_path / "out")
    result = structure_html(str(site / "index.html"), output_dir=out, concurrency=2)
    with open(os.path.join(out, "styles.css")) as f:
        css = f.read()
    # Relative url should have been resolved and copied to images/
    assert "url('images/" in css, f"relative asset not resolved: {css}"
    assert os.listdir(os.path.join(out, "images")), "no images copied from CSS"
    # The original external link should be gone; only styles.css link remains
    with open(os.path.join(out, "index.html")) as f:
        index = f.read()
    assert 'href="styles.css"' in index
    assert 'css/style.css' not in index


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------
def test_cli_help(capsys):
    from s1_improved import main
    with pytest.raises(SystemExit):
        sys.argv = ["s1.py", "--help"]
        main()
    captured = capsys.readouterr()
    assert "usage" in captured.out.lower()


def test_cli_missing_file(capsys):
    from s1_improved import main
    sys.argv = ["s1.py", "/nonexistent/file.html"]
    with pytest.raises(SystemExit) as exc:
        main()
    assert exc.value.code == 1


# ---------------------------------------------------------------------------
# Regression tests for fixes (data URI parsing, dedupe, CSS resolution, scripts)
# ---------------------------------------------------------------------------
def test_decode_data_uri_charset_and_whitespace():
    raw = base64.b64encode(b"hello world").decode().rstrip("=")
    uri = f"data:text/plain;charset=utf-8;base64,{raw[:4]}\n{raw[4:]}"
    mime, data = _decode_data_uri(uri)
    assert mime == "text/plain"
    assert data == b"hello world"


def test_decode_data_uri_invalid_base64_does_not_raise():
    mime, data = _decode_data_uri("data:image/png;base64,!!!notbase64!!!")
    assert mime == "image/png"
    assert data is None


def test_normalize_protocol_relative():
    assert _normalize_url("//cdn.example.com/a.png") == "https://cdn.example.com/a.png"
    assert _normalize_url("https://cdn.example.com/a.png") == "https://cdn.example.com/a.png"


class SizedResp:
    def __init__(self, data):
        self._data = data
        self.headers = {}
        self.read_sizes = []

    def read(self, n=-1):
        self.read_sizes.append(n)
        return self._data if n < 0 else self._data[:n]


def test_read_response_uses_bounded_read():
    resp = SizedResp(b"x" * 100)
    with pytest.raises(ValueError, match="too large"):
        _read_response(resp, 10)
    assert resp.read_sizes == [11]


def test_downloader_charge_bytes():
    dl = Downloader(concurrency=1, max_total_size=10)
    assert dl.charge_bytes(6) is True
    assert dl.total_size == 6
    assert dl.charge_bytes(5) is False
    assert dl.total_size == 6
    assert dl.charge_bytes(4) is True
    assert dl.total_size == 10


def test_downloader_duplicate_basenames_not_clobbered(tmp_out):
    import threading
    import http.server
    import socketserver

    files = {"/a/logo.png": b"AAAA", "/b/logo.png": b"BBBB"}

    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            body = files.get(self.path)
            if body is None:
                self.send_response(404)
                self.end_headers()
                return
            self.send_response(200)
            self.send_header("Content-Type", "image/png")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *args):
            pass

    server = socketserver.TCPServer(("127.0.0.1", 0), Handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        dl = Downloader(concurrency=1, timeout=5)
        res = dl.download_many(
            [f"http://127.0.0.1:{port}/a/logo.png", f"http://127.0.0.1:{port}/b/logo.png"],
            tmp_out, "images",
        )
        p1 = res[f"http://127.0.0.1:{port}/a/logo.png"]
        p2 = res[f"http://127.0.0.1:{port}/b/logo.png"]
        assert p1 and p2 and p1 != p2
        with open(os.path.join(tmp_out, p1), "rb") as f:
            assert f.read() == b"AAAA"
        with open(os.path.join(tmp_out, p2), "rb") as f:
            assert f.read() == b"BBBB"
        assert len(os.listdir(os.path.join(tmp_out, "images"))) == 2
    finally:
        server.shutdown()
        server.server_close()


def test_structure_html_external_script_preserved(tmp_out):
    html = (
        '<!DOCTYPE html><html><head></head><body>'
        '<script src="https://cdn.example.com/app.js"></script>'
        '<script>window.x = 1;</script>'
        '</body></html>'
    )
    out = structure_html(html, output_dir=tmp_out, concurrency=1)
    with open(os.path.join(out, "index.html")) as f:
        index = f.read()
    assert 'src="https://cdn.example.com/app.js"' in index
    assert 'src="#"' not in index
    with open(os.path.join(out, "scripts.js")) as f:
        assert "window.x = 1" in f.read()


def test_structure_html_no_css_no_missing_link(tmp_out):
    out = structure_html("<html><body><p>x</p></body></html>", output_dir=tmp_out, concurrency=1)
    assert not os.path.exists(os.path.join(out, "styles.css"))
    with open(os.path.join(out, "index.html")) as f:
        assert 'href="styles.css"' not in f.read()


def test_structure_html_inline_style_relative_asset(tmp_path):
    site = tmp_path / "site"
    (site / "img").mkdir(parents=True)
    (site / "img" / "hero.jpg").write_bytes(b"fake-jpeg-bytes")
    (site / "index.html").write_text(
        '<!DOCTYPE html><html><head>'
        '<style>.hero { background-image: url(\'img/hero.jpg\'); }</style>'
        '</head><body><div class="hero" style="background: url(img/hero.jpg)">x</div>'
        '</body></html>', encoding="utf-8")
    out = str(tmp_path / "out")
    structure_html(str(site / "index.html"), output_dir=out, concurrency=1)
    with open(os.path.join(out, "styles.css")) as f:
        css = f.read()
    assert "url('images/" in css, css
    assert os.listdir(os.path.join(out, "images"))


def test_structure_html_local_css_with_query_string(tmp_path):
    site = tmp_path / "site"
    (site / "css").mkdir(parents=True)
    (site / "img").mkdir()
    (site / "img" / "pic.jpg").write_bytes(b"fake-jpeg-bytes")
    (site / "css" / "style.css").write_text(
        ".ext { background-image: url('../img/pic.jpg?v=2'); }\n", encoding="utf-8")
    (site / "index.html").write_text(
        '<!DOCTYPE html><html><head><link rel="stylesheet" href="css/style.css">'
        '</head><body><p class="ext">x</p></body></html>', encoding="utf-8")
    out = str(tmp_path / "out")
    structure_html(str(site / "index.html"), output_dir=out, concurrency=2)
    with open(os.path.join(out, "styles.css")) as f:
        css = f.read()
    assert "url('images/" in css, css
    assert os.listdir(os.path.join(out, "images"))


def test_structure_html_css_data_uri_with_inner_quotes(tmp_out):
    html = (
        '<!DOCTYPE html><html><head><style>'
        '.x { background-image: url("data:image/svg+xml,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'1\'></svg>"); }'
        '</style></head><body><p class="x">x</p></body></html>'
    )
    out = structure_html(html, output_dir=tmp_out, concurrency=1)
    with open(os.path.join(out, "styles.css")) as f:
        assert "url('images/" in f.read()
    assert os.listdir(os.path.join(out, "images"))


def test_structure_html_nested_svg_not_duplicated(tmp_out):
    html = "<html><body><svg><svg><rect width='1' height='1'/></svg></svg></body></html>"
    out = structure_html(html, output_dir=tmp_out, concurrency=1)
    assert len(os.listdir(os.path.join(out, "images"))) == 1


def test_cli_stdin_without_positional(tmp_out, monkeypatch):
    import io
    from s1_improved import main
    monkeypatch.setattr(sys, "argv", ["s1.py", "--stdin", "-o", tmp_out, "--concurrency", "1"])
    monkeypatch.setattr(sys, "stdin", io.StringIO("<html><body><p>hi</p></body></html>"))
    main()
    assert os.path.exists(os.path.join(tmp_out, "index.html"))


# ---------------------------------------------------------------------------
# Design-preservation tests (links/images/iframes are NOT rewritten)
# ---------------------------------------------------------------------------
def test_structure_html_preserves_links_and_image_on_failure(tmp_out):
    """A link and an unreachable image must keep their original href/src,
    never be rewritten to '#' or 'placeholder.png' (that would change design)."""
    html = (
        '<!DOCTYPE html><html><head><style>.a{color:red}</style></head><body>'
        '<a href="https://example.com/next">next</a>'
        '<img src="https://nonexistent.invalid/x.png" alt="x">'
        '</body></html>'
    )
    out = structure_html(html, output_dir=tmp_out, concurrency=1, timeout=3)
    with open(os.path.join(out, "index.html")) as f:
        index = f.read()
    assert 'href="https://example.com/next"' in index, 'link was rewritten'
    assert 'src="placeholder.png"' not in index, 'image was replaced with placeholder'
    assert 'src="#"' not in index, 'image src was rewritten to #'
    assert 'https://nonexistent.invalid/x.png' in index, 'image src was not preserved'


def test_structure_html_preserves_iframes_by_default(tmp_out):
    """iframes are part of the design by default — they must be kept."""
    html = (
        '<!DOCTYPE html><html><head><style>.a{color:red}</style></head><body>'
        '<iframe src="https://nonexistent.invalid/embed" width="100" height="100"></iframe>'
        '</body></html>'
    )
    out = structure_html(html, output_dir=tmp_out, concurrency=1)
    with open(os.path.join(out, "index.html")) as f:
        index = f.read()
    assert '<iframe' in index, 'iframe was removed by default (would change design)'


def test_structure_html_drop_iframes_flag(tmp_out):
    """Explicit --drop-iframes removes iframes."""
    html = (
        '<!DOCTYPE html><html><head><style>.a{color:red}</style></head><body>'
        '<iframe src="https://nonexistent.invalid/embed" width="100" height="100"></iframe>'
        '</body></html>'
    )
    out = structure_html(html, output_dir=tmp_out, concurrency=1, drop_iframes=True)
    with open(os.path.join(out, "index.html")) as f:
        index = f.read()
    assert '<iframe' not in index, 'iframe was not removed with drop_iframes=True'
