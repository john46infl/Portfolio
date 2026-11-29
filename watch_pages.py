"""Watch pages/ and refresh the page manifest when folders change.

Run this once while adding pages:
    python watch_pages.py

Then copy or drag a page folder into pages/. The home page and navigation
will pick it up after a browser refresh (the watcher rewrites pages-data.js).
"""

from __future__ import annotations

import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PAGES = ROOT / "pages"
SITE = ROOT / "site.json"
BUILD = ROOT / "build_pages.py"


def fingerprint() -> tuple:
    items = []
    if SITE.exists():
        stat = SITE.stat()
        items.append(("site.json", stat.st_mtime_ns, stat.st_size))
    if PAGES.exists():
        for path in sorted(PAGES.rglob("*")):
            if path.name.startswith("."):
                continue
            if path.is_file():
                stat = path.stat()
                items.append((str(path.relative_to(ROOT)), stat.st_mtime_ns, stat.st_size))
    return tuple(items)


def build() -> None:
    subprocess.run([sys.executable, str(BUILD)], cwd=ROOT, check=True)


def main() -> None:
    build()
    last = fingerprint()
    print("Watching pages/ — add a folder, then refresh the browser. Ctrl+C to stop.")
    try:
        while True:
            time.sleep(2)
            current = fingerprint()
            if current != last:
                last = current
                print("Change detected. Rebuilding page index…")
                build()
    except KeyboardInterrupt:
        print("\nStopped.")


if __name__ == "__main__":
    main()
