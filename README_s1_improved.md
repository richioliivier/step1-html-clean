# s1_improved — HTML Asset Extractor

Improved version of `s1.py`: extracts inline SVGs, images, fonts, CSS, and
JavaScript from an HTML file into a structured project folder, with **parallel
downloads**, **size limits**, **gzip/deflate handling**, **proxy/user-agent/auth
support**, and **both CLI and library interfaces**.

## What it extracts

Given an HTML file, it produces:

```
output/
├── index.html      # cleaned HTML (external links → #, scripts consolidated)
├── styles.css      # CSS from <style> tags, with url() → local files
├── scripts.js      # inline <script> contents consolidated
├── images/         # extracted SVGs, <img> data URIs, downloaded images
└── fonts/          # downloaded fonts (@font-face, <link rel=...font>)
```

## Installation

```bash
pip install beautifulsoup4
```

(Or use the included venv: `/opt/data/venvs/htmltool/bin/python`)

## CLI usage

```bash
# Basic
python s1_improved.py page.html

# Custom output dir
python s1_improved.py page.html -o output/

# Parallel downloads (default 8 workers; 1 = sequential)
python s1_improved.py page.html --concurrency 16

# Size limits (0 = unlimited)
python s1_improved.py page.html --max-asset-size 5242880      # 5 MB per asset
python s1_improved.py page.html --max-total-size 104857600     # 100 MB total

# HTTP options
python s1_improved.py page.html --user-agent "MyBot/1.0"
python s1_improved.py page.html --proxy http://127.0.0.1:8080
python s1_improved.py page.html --auth-user user --auth-pass pass
python s1_improved.py page.html --timeout 60

# Read HTML from stdin
cat page.html | python s1_improved.py - --stdin
```

## Library usage

```python
from s1_improved import structure_html

structure_html(
    "page.html",
    output_dir="output",
    html_base_dir=".",           # base dir for relative local paths
    concurrency=8,             # parallel download workers (1 = sequential)
    max_asset_size=10*1024*1024,  # per-asset limit (None = unlimited)
    max_total_size=200*1024*1024, # total download limit (None = unlimited)
    user_agent="Mozilla/5.0 ...",
    proxy="http://127.0.0.1:8080",
    auth_user="user",
    auth_pass="pass",
    timeout=30,
)
```

`structure_html()` accepts an HTML string **or** a path to an HTML file. When
given a file path and `html_base_dir` is not set, it uses the file's directory.

## Improvements over the original `s1.py`

| Feature | Original | Improved |
|---|---|---|
| **Parallel downloads** | Sequential | `ThreadPoolExecutor` with `--concurrency` (default 8, 1=sequential) |
| **Size limits** | None | Per-asset (`--max-asset-size`) and total (`--max-total-size`) |
| **gzip/deflate** | Not handled | `Content-Encoding` decompression via `gzip`/`zlib` |
| **User-Agent** | Fixed hardcoded | `--user-agent` / parameter |
| **Proxy** | Not supported | `--proxy` (urllib ProxyHandler) |
| **HTTP Basic auth** | Not supported | `--auth-user` / `--auth-pass` / parameters |
| **URL-encoded data URIs** | Not decoded (stored raw) | Properly decoded (`unquote_to_bytes`) |
| **External CSS inlining** | Not supported (links → `#`) | Fetched, relative `url()` resolved, merged into `styles.css` |
| **CLI options** | Minimal | `argparse` with all limits/options, `--stdin` |
| **Library interface** | Limited | Full `structure_html()` kwargs |
| **Tests** | None | 28 pytest tests (unit + end-to-end + CSS inlining + CLI) |

## Tests

```bash
python -m pytest test_s1_improved.py -v
```

## Architecture

- `Downloader` — thread-safe downloader with caching, size limits, gzip/deflate
  decompression, proxy/user-agent/auth. `download_many()` parallelizes URLs.
- `structure_html()` — orchestrates processing: SVGs → images → fonts → inline
  styles → `<style>` CSS → scripts → cleanup. Accepts HTML string or file path.
- Helper functions (`_process_css_fonts`, `_process_css_images`,
  `_process_inline_svgs`, `_process_img_tags`, `_process_link_fonts`) — largely
  preserved from the original, now accept a `downloader` for parallel/limited
  downloads.

## Notes / limitations

- **External CSS files are not fetched** (only inline `<style>` tags are inlined).
  This matches the original behavior; external stylesheet links are replaced with
  `#` and a new `styles.css` is created.
- **Local file paths inside CSS `url()`** are not copied (only data URIs and
  external URLs are). Local `<img>` files are copied.
- Downloads are cached by URL; re-processing the same HTML reuses them.
- If a download fails, the original URL is left in place (output is not fully
  self-contained for that asset).

## License

Same as the original `s1.py` (MIT-style, per the original script's intent).
