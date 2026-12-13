#!/usr/bin/env python3
"""Static integrity checks for the Painter Plus multi-page site."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
import json
import posixpath
import sys

ROOT = Path(__file__).resolve().parents[1]
PAGES = sorted(ROOT.glob("*.html"))
ERRORS = []
CHECKED_REFS = 0
CHECKED_IMAGES = 0


class PageParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.ids = []
        self.refs = []
        self.images_without_alt = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get("id"):
            self.ids.append(attrs["id"])
        if tag == "img":
            global CHECKED_IMAGES
            CHECKED_IMAGES += 1
            if "alt" not in attrs:
                self.images_without_alt.append(attrs.get("src", "(src missing)"))
        for attr in ("href", "src", "poster", "action"):
            value = attrs.get(attr)
            if value:
                self.refs.append((tag, attr, value))


def local_target(page, value):
    parts = urlsplit(value.strip())
    if parts.scheme or parts.netloc or value.strip().startswith("//"):
        return None
    raw = unquote(parts.path)
    if not raw:
        return page, parts.fragment
    if raw.startswith("/"):
        rel = raw.lstrip("/")
    else:
        rel = posixpath.join(page.parent.as_posix(), raw)
    rel = posixpath.normpath(rel)
    if rel in ("", "."):
        rel = "index.html"
    target = ROOT / rel
    if target.is_dir():
        target = target / "index.html"
    return target, parts.fragment


def main():
    global CHECKED_REFS
    if not PAGES:
        print("FAIL: no root HTML pages found")
        return 1

    parsed = {}
    for page in PAGES:
        parser = PageParser()
        parser.feed(page.read_text(encoding="utf-8"))
        parsed[page] = parser
        duplicates = sorted({item for item in parser.ids if parser.ids.count(item) > 1})
        for item in duplicates:
            ERRORS.append(f"{page.relative_to(ROOT)}: duplicate id '{item}'")
        for src in parser.images_without_alt:
            ERRORS.append(f"{page.relative_to(ROOT)}: img missing alt ({src})")

    for page, parser in parsed.items():
        for tag, attr, value in parser.refs:
            target_info = local_target(page, value)
            if target_info is None:
                continue
            target, fragment = target_info
            CHECKED_REFS += 1
            if not target.exists():
                ERRORS.append(f"{page.relative_to(ROOT)}: broken {tag} {attr}='{value}'")
                continue
            if fragment and target.suffix.lower() == ".html":
                target_parser = parsed.get(target)
                if target_parser is None:
                    target_parser = PageParser()
                    try:
                        target_parser.feed(target.read_text(encoding="utf-8"))
                    except (OSError, UnicodeError):
                        ERRORS.append(f"{page.relative_to(ROOT)}: cannot read anchor target {target}")
                        continue
                if fragment not in target_parser.ids:
                    ERRORS.append(f"{page.relative_to(ROOT)}: missing anchor '{value}'")

    manifest_path = ROOT / "manifest.json"
    if manifest_path.exists():
        try:
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            for icon in manifest.get("icons", []):
                src = icon.get("src", "")
                target_info = local_target(manifest_path, src)
                if target_info and not target_info[0].exists():
                    ERRORS.append(f"manifest.json: missing icon '{src}'")
        except (OSError, json.JSONDecodeError) as exc:
            ERRORS.append(f"manifest.json: invalid JSON ({exc})")

    sw_path = ROOT / "sw.js"
    if sw_path.exists():
        sw_text = sw_path.read_text(encoding="utf-8")
        cache_line = next((line for line in sw_text.splitlines() if "const CACHE_NAME" in line), "")
        version = cache_line.split("painter-plus-v", 1)[1].split("'", 1)[0] if "painter-plus-v" in cache_line else ""
        if not version.isdigit() or int(version) < 43:
            ERRORS.append("sw.js: source cache version must be a numeric version >= 43")
        for line in sw_text.splitlines():
            line = line.strip()
            if line.startswith("`${BASE_PATH}") and line.endswith("`,"):
                rel = line[len("`${BASE_PATH}"): -2]
                if rel and not (ROOT / rel).exists():
                    ERRORS.append(f"sw.js: precache asset does not exist ('{rel}')")
    else:
        ERRORS.append("sw.js: service worker file is missing")

    workflow_path = ROOT / ".github" / "workflows" / "static.yml"
    if workflow_path.exists():
        workflow_text = workflow_path.read_text(encoding="utf-8")
        if "Stamp service-worker cache with the deployed commit" not in workflow_text or "painter-plus-${GITHUB_SHA}" not in workflow_text:
            ERRORS.append("static.yml: deployment must stamp the service-worker cache with GITHUB_SHA")

    print(f"Pages checked: {len(PAGES)}")
    print(f"Local references checked: {CHECKED_REFS}")
    print(f"Images checked for alt text: {CHECKED_IMAGES}")
    if ERRORS:
        for error in ERRORS:
            print("FAIL:", error)
        print(f"RESULT: {len(ERRORS)} issue(s) found")
        return 1
    print("RESULT: all static site integrity checks passed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
