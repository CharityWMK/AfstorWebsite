"""Build the static Afstor site.

Pages live in src/pages/*.html. Each page starts with a metadata comment:

    <!--
    title: Page title                      (60 characters or fewer)
    description: Meta description          (160 characters or fewer)
    nav: home | solutions | serve | impact | about | news | contact | none
    whatsapp: Prefilled WhatsApp message for this page
    robots: noindex          (optional; noindex pages are left out of sitemap.xml)
    image: share image path  (optional; must exist; default images/share/afstor-share-1200x630.jpg)
    og_type: article         (optional; "article" also adds Article structured data)
    modified: 2026-12-04     (optional, articles: dateModified; defaults to the <time datetime> date)
    product: Product name    (optional; adds Product structured data, using description + image)
    product_image: path      (optional; image for the Product structured data)
    product_price: 96000 KES (optional; adds an Offer. Only use a price that is shown publicly on the site)
    product_offer_page: households.html  (optional; page where that price is shown; default this page)
    canonical: none          (optional; for pages that must not have one, such as 404.html)
    root_paths: yes          (optional; rewrites relative links to /... so the page works at any URL)
    -->

The build wraps every page with src/partials/{head,header,footer}.html and writes
the finished file to the site root (one level above src/), which is what cPanel deploys.
It also writes sitemap.xml (every indexable page, with the date its source last changed).

Template tokens:
    {{title}} {{description}} {{whatsapp}} {{robots}} {{page}}  - page metadata
    {{seo}}             - canonical, Open Graph, Twitter and JSON-LD tags (built here)
    {{current:<nav>}}   - adds aria-current="page" to the active nav item
    {{i:<name>}}        - inline icon from the sprite in partials/icons.svg
    <!-- @include name -->  - pulls in src/partials/<name>.html

Run:  python src/build.py
"""
from __future__ import annotations

import base64
import datetime as dt
import hashlib
import html as htmllib
import json
import re
import struct
import subprocess
import sys
from pathlib import Path
from urllib.parse import quote

SRC = Path(__file__).resolve().parent
ROOT = SRC.parent
PAGES = SRC / "pages"
PARTIALS = SRC / "partials"

SITE_URL = "https://www.afstor.co.ke/"
DEFAULT_IMAGE = "images/share/afstor-share-1200x630.jpg"
TITLE_MAX = 60
DESCRIPTION_MAX = 160

ORGANIZATION = {
    "@type": "Organization",
    "@id": SITE_URL + "#organization",
    "name": "Afstor Energy",
    "legalName": "Afstor Energy Limited",
    "url": SITE_URL,
    "logo": {"@type": "ImageObject", "url": SITE_URL + "images/hero/logo.jpeg", "width": 634, "height": 515},
    "email": "office.ke@afstor.com",
    "telephone": "+254 181 100 200",
    "address": {
        "@type": "PostalAddress",
        "streetAddress": "38988 Infinity Industrial Park",
        "addressLocality": "Nairobi",
        "addressCountry": "KE",
    },
    "sameAs": ["https://www.linkedin.com/company/afstor-energy-limited-kenya/"],
}

META_RE = re.compile(r"\A\s*<!--(.*?)-->\s*", re.S)
INCLUDE_RE = re.compile(r"<!--\s*@include\s+([\w-]+)\s*-->")
ICON_RE = re.compile(r"\{\{i:([\w-]+)\}\}")
CURRENT_RE = re.compile(r"\{\{current:([\w-]+)\}\}")
BREADCRUMB_RE = re.compile(r'<nav class="breadcrumb"[^>]*>(.*?)</nav>', re.S)


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def parse_meta(text: str) -> tuple[dict[str, str], str]:
    match = META_RE.match(text)
    if not match:
        raise ValueError("page is missing its metadata comment")
    meta = {}
    for line in match.group(1).strip().splitlines():
        if ":" in line:
            key, value = line.split(":", 1)
            meta[key.strip()] = value.strip()
    return meta, text[match.end():]


def expand_includes(text: str, depth: int = 0) -> str:
    if depth > 5:
        raise RecursionError("include depth exceeded")

    def repl(m: re.Match) -> str:
        return expand_includes(read(PARTIALS / f"{m.group(1)}.html"), depth + 1)

    return INCLUDE_RE.sub(repl, text)


def icon(name: str) -> str:
    return f'<svg class="icon" aria-hidden="true" focusable="false"><use href="#i-{name}"></use></svg>'


def page_url(name: str) -> str:
    return SITE_URL if name == "index.html" else SITE_URL + name


def jpeg_size(path: Path) -> tuple[int, int]:
    """Width and height of a JPEG, read from its SOF marker (no imaging library needed)."""
    data = path.read_bytes()
    i = 2
    while i < len(data):
        if data[i] != 0xFF:
            i += 1
            continue
        marker = data[i + 1]
        if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
            height, width = struct.unpack(">HH", data[i + 5:i + 9])
            return width, height
        i += 2 + struct.unpack(">H", data[i + 2:i + 4])[0]
    raise ValueError(f"{path}: no JPEG size found")


def plain(fragment: str) -> str:
    return htmllib.unescape(re.sub(r"<[^>]+>", "", fragment)).strip()


def breadcrumbs(name: str, body: str) -> list[dict]:
    """BreadcrumbList items mirroring the visible breadcrumb (crumbs without a link are skipped)."""
    match = BREADCRUMB_RE.search(body)
    if not match:
        return []
    items = []
    for href, label in re.findall(r'<a href="([^"]+)">(.*?)</a>', match.group(1)):
        target = "index.html" if href in ("/", "index.html") else href
        items.append({"name": plain(label), "item": page_url(target)})
    current = re.search(r'<span aria-current="page">(.*?)</span>', match.group(1), re.S)
    if current:
        items.append({"name": plain(current.group(1)), "item": page_url(name)})
    return [{"@type": "ListItem", "position": n, **item} for n, item in enumerate(items, 1)]


def structured_data(name: str, meta: dict[str, str], body: str, image_url: str) -> str:
    graph: list[dict] = [ORGANIZATION]
    url = page_url(name)
    if name == "index.html":
        graph.append({
            "@type": "WebSite", "@id": SITE_URL + "#website", "url": SITE_URL, "name": "Afstor Energy",
            "inLanguage": "en-KE", "publisher": {"@id": ORGANIZATION["@id"]},
        })
    crumbs = breadcrumbs(name, body)
    if len(crumbs) > 1:
        graph.append({"@type": "BreadcrumbList", "@id": url + "#breadcrumb", "itemListElement": crumbs})
    if meta.get("product"):
        product_image = SITE_URL + meta.get("product_image", meta.get("image", DEFAULT_IMAGE))
        product = {
            "@type": "Product", "@id": url + "#product", "name": meta["product"],
            "description": meta["description"], "image": product_image,
            "brand": {"@type": "Brand", "name": "Afstor Energy"},
            "manufacturer": {"@id": ORGANIZATION["@id"]},
        }
        if meta.get("product_price"):
            price, currency = meta["product_price"].split()
            product["offers"] = {
                "@type": "Offer", "price": price, "priceCurrency": currency,
                "url": SITE_URL + meta.get("product_offer_page", name),
                "itemCondition": "https://schema.org/NewCondition",
                "seller": {"@id": ORGANIZATION["@id"]},
            }
        graph.append(product)
    if meta.get("og_type") == "article":
        h1 = re.search(r"<h1[^>]*>(.*?)</h1>", body, re.S)
        published = re.search(r'<time datetime="(\d{4}-\d{2}-\d{2})', body)
        if not (h1 and published):
            raise ValueError(f"{name}: an article needs an <h1> and a <time datetime> date")
        graph.append({
            "@type": "Article", "@id": url + "#article", "mainEntityOfPage": url,
            "headline": plain(h1.group(1))[:110], "description": meta["description"], "image": [image_url],
            "datePublished": published.group(1), "dateModified": meta.get("modified", published.group(1)),
            "author": {"@id": ORGANIZATION["@id"]}, "publisher": {"@id": ORGANIZATION["@id"]},
            "inLanguage": "en-KE",
        })
    data = json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False, separators=(",", ":"))
    return data.replace("</", "<\\/")


def seo_block(name: str, meta: dict[str, str], body: str) -> str:
    image = meta.get("image", DEFAULT_IMAGE)
    image_path = ROOT / image
    if not image_path.exists():
        raise ValueError(f"{name}: share image {image} not found")
    width, height = jpeg_size(image_path)
    image_url = SITE_URL + image
    url = page_url(name)
    esc = lambda s: htmllib.escape(s, quote=True)  # noqa: E731
    lines = []
    if meta.get("canonical") != "none":
        lines.append(f'<link rel="canonical" href="{url}">')
        lines.append(f'<meta property="og:url" content="{url}">')
    lines += [
        f'<meta property="og:type" content="{esc(meta.get("og_type", "website"))}">',
        '<meta property="og:site_name" content="Afstor Energy">',
        '<meta property="og:locale" content="en_KE">',
        f'<meta property="og:title" content="{esc(meta["title"])}">',
        f'<meta property="og:description" content="{esc(meta["description"])}">',
        f'<meta property="og:image" content="{image_url}">',
        f'<meta property="og:image:width" content="{width}">',
        f'<meta property="og:image:height" content="{height}">',
        '<meta name="twitter:card" content="summary_large_image">',
        f'<meta name="twitter:title" content="{esc(meta["title"])}">',
        f'<meta name="twitter:description" content="{esc(meta["description"])}">',
        f'<meta name="twitter:image" content="{image_url}">',
        f'<script type="application/ld+json">{structured_data(name, meta, body, image_url)}</script>',
    ]
    return "\n  ".join(lines)


ROOT_PATH_RE = re.compile(r'\b(href|src)="(?![a-z][a-z0-9+.-]*:|/|#|\{\{)([^"]*)"', re.I)


def build_page(path: Path, sprite_ids: set[str]) -> tuple[str, dict[str, str]]:
    meta, body = parse_meta(read(path))
    for key in ("title", "description", "nav"):
        if key not in meta:
            raise ValueError(f"{path.name}: missing '{key}' in metadata")

    html = "\n".join([
        read(PARTIALS / "head.html"),
        read(PARTIALS / "icons.svg"),
        read(PARTIALS / "header.html"),
        body.rstrip(),
        read(PARTIALS / "footer.html"),
    ])
    html = expand_includes(html)

    whatsapp = meta.get("whatsapp", "Hi Afstor, I'd like to know more about your clean cooking solutions.")
    robots = meta.get("robots", "index, follow")
    replacements = {
        "{{seo}}": seo_block(path.name, meta, body),
        "{{title}}": htmllib.escape(meta["title"], quote=True),
        "{{description}}": htmllib.escape(meta["description"], quote=True),
        "{{whatsapp}}": quote(whatsapp),
        "{{robots}}": robots,
        "{{page}}": path.name,
    }
    for token, value in replacements.items():
        html = html.replace(token, value)

    html = CURRENT_RE.sub(lambda m: ' aria-current="page"' if m.group(1) == meta["nav"] else "", html)

    missing = sorted({n for n in ICON_RE.findall(html) if n not in sprite_ids})
    if missing:
        raise ValueError(f"{path.name}: unknown icons {missing}")
    html = ICON_RE.sub(lambda m: icon(m.group(1)), html)

    leftover = re.findall(r"\{\{[^}]+\}\}", html)
    if leftover:
        raise ValueError(f"{path.name}: unresolved tokens {sorted(set(leftover))}")
    if meta.get("root_paths") == "yes":
        # The 404 page is served at whatever URL was missing, so its links must start at the site root.
        html = ROOT_PATH_RE.sub(lambda m: f'{m.group(1)}="/{m.group(2)}"', html)
    return html, meta


def last_changed(page: Path) -> str:
    """Date the page source last changed: today if it has uncommitted edits, else its last commit."""
    today = dt.date.today().isoformat()
    try:
        rel = page.relative_to(ROOT).as_posix()
        dirty = subprocess.run(["git", "status", "--porcelain", "--", rel], cwd=ROOT, capture_output=True, text=True, check=True).stdout.strip()
        if dirty:
            return today
        date = subprocess.run(["git", "log", "-1", "--format=%cs", "--", rel], cwd=ROOT, capture_output=True, text=True, check=True).stdout.strip()
        return date or today
    except (OSError, subprocess.CalledProcessError):
        return today


def write_sitemap(entries: list[tuple[str, str]]) -> None:
    rows = "\n".join(f"  <url>\n    <loc>{page_url(n)}</loc>\n    <lastmod>{d}</lastmod>\n  </url>" for n, d in entries)
    xml = f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{rows}\n</urlset>\n'
    (ROOT / "sitemap.xml").write_text(xml, encoding="utf-8", newline="\n")
    print(f"built sitemap.xml ({len(entries)} URLs)")


def main() -> int:
    sprite_ids = set(re.findall(r'<symbol id="i-([\w-]+)"', read(PARTIALS / "icons.svg")))
    pages = sorted(PAGES.glob("*.html"))
    if not pages:
        print("No pages found in", PAGES)
        return 1
    htaccess_path = ROOT / ".htaccess"
    htaccess = htaccess_path.read_text(encoding="utf-8") if htaccess_path.exists() else ""
    sitemap: list[tuple[str, str]] = []
    warnings = []
    for page in pages:
        html, meta = build_page(page, sprite_ids)
        check_csp(page.name, html, htaccess)
        out = ROOT / page.name
        out.write_text(html, encoding="utf-8", newline="\n")
        print(f"built {out.relative_to(ROOT)}")
        if len(meta["title"]) > TITLE_MAX:
            warnings.append(f"{page.name}: title is {len(meta['title'])} characters (aim for {TITLE_MAX} or fewer)")
        if len(meta["description"]) > DESCRIPTION_MAX:
            warnings.append(f"{page.name}: description is {len(meta['description'])} characters (aim for {DESCRIPTION_MAX} or fewer)")
        if "noindex" not in meta.get("robots", ""):
            sitemap.append((page.name, last_changed(page)))
    sitemap.sort(key=lambda e: (e[0] != "index.html", e[0]))
    write_sitemap(sitemap)
    for w in warnings:
        print("WARNING", w)
    return 0


def check_csp(name: str, html: str, htaccess: str) -> None:
    """Stop the build if a page would break the Content-Security-Policy in .htaccess:
    inline style attributes, inline event handlers, or an inline script whose hash isn't allowed.
    JSON-LD blocks (type="application/ld+json") are data, never executed, so the CSP ignores them."""
    if re.search(r"<[^>]+\sstyle\s*=", html):
        raise ValueError(f"{name}: inline style attribute found; use a CSS class (the CSP blocks inline styles)")
    if re.search(r"<[^>]+\son[a-z]+\s*=", html, re.I):
        raise ValueError(f"{name}: inline event handler (e.g. onclick=) found; attach it in script.js instead")
    for attrs, body in re.findall(r"<script(?![^>]*\bsrc=)([^>]*)>(.*?)</script>", html, re.S):
        if 'type="application/ld+json"' in attrs:
            continue
        digest = "sha256-" + base64.b64encode(hashlib.sha256(body.encode("utf-8")).digest()).decode()
        if htaccess and f"'{digest}'" not in htaccess:
            raise ValueError(f"{name}: inline script changed; add '{digest}' to script-src in .htaccess")


if __name__ == "__main__":
    sys.exit(main())
