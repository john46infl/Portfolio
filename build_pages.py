"""Scan pages/ and generate the shared page manifest.

Every page lives in its own folder:

    pages/portfolio/index.html
    pages/portfolio/page.json   (optional, but recommended)

A folder without page.json still works: the folder name becomes the title.
Folders starting with "_" or "." are ignored, so pages/_starter is a safe
template to copy.

Run after adding/removing a page:
    python build_pages.py
"""

from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PAGES = ROOT / "pages"
SITE = ROOT / "site.json"
OUT = ROOT / "assets" / "js" / "pages-data.js"


def label_from_slug(slug: str) -> str:
    return " ".join(part.capitalize() for part in re.split(r"[-_]+", slug) if part)


def main() -> None:
    site = json.loads(SITE.read_text(encoding="utf-8"))
    pages = []

    for folder in sorted(PAGES.iterdir()):
        if not folder.is_dir() or folder.name.startswith(("_", ".")):
            continue
        index = folder / "index.html"
        if not index.exists():
            continue

        meta_path = folder / "page.json"
        meta = {}
        if meta_path.exists():
            meta = json.loads(meta_path.read_text(encoding="utf-8"))

        slug = folder.name
        title = meta.get("title") or label_from_slug(slug)
        description = meta.get("description", "")
        pages.append(
            {
                "slug": slug,
                "title": title,
                "navLabel": meta.get("navLabel") or title,
                "description": description,
                "order": meta.get("order", 999),
                "button": meta.get("button", True),
                "nav": meta.get("nav", True),
                "path": f"pages/{slug}/index.html",
            }
        )

    pages.sort(key=lambda page: (page["order"], page["title"].lower()))

    OUT.parent.mkdir(parents=True, exist_ok=True)
    data = {"site": site, "pages": pages}
    OUT.write_text(
        "window.SITE = " + json.dumps(data, indent=2, ensure_ascii=False) + ";\n",
        encoding="utf-8",
    )

    print(f"Built {len(pages)} page(s):")
    for page in pages:
        print(f"  {page['path']}  {page['title']}")


if __name__ == "__main__":
    main()
