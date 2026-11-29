"""Build the portfolio image derivatives and the gallery manifest.

Usage:
    python build_gallery.py

Source images and project metadata live in projects.json. Every image is
resized into three web-friendly sizes and the results are written to
assets/img plus assets/js/gallery-data.js.
"""

from __future__ import annotations

import json
import shutil
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent
CONFIG = ROOT / "projects.json"
IMG_DIR = ROOT / "assets" / "img"
JS_DIR = ROOT / "assets" / "js"
FILES_DIR = ROOT / "assets" / "files"

SIZES = {
    "full": 1800,
    "card": 1200,
    "thumb": 520,
}


def source_path(value: str) -> Path:
    path = Path(value)
    if not path.is_absolute():
        path = (ROOT / path).resolve()
    return path


def open_rgb(path: Path) -> Image.Image:
    with Image.open(path) as raw:
        image = ImageOps.exif_transpose(raw)
        if image.mode in ("RGBA", "LA") or "transparency" in image.info:
            image = image.convert("RGBA")
            background = Image.new("RGB", image.size, "#0b0d0e")
            background.paste(image, mask=image.getchannel("A"))
            return background
        return image.convert("RGB")


def save_resized(image: Image.Image, destination: Path, max_width: int, quality: int) -> tuple[int, int]:
    out = image.copy()
    if out.width > max_width:
        height = round(out.height * (max_width / out.width))
        out = out.resize((max_width, height), Image.Resampling.LANCZOS)
    destination.parent.mkdir(parents=True, exist_ok=True)
    out.save(destination, "JPEG", quality=quality, optimize=True, progressive=True)
    return out.width, out.height


def build_image(src: Path, slug: str, index: int, quality: int = 86) -> dict:
    image = open_rgb(src)
    stem = f"{slug}-{index:02d}"
    variants: dict[str, str] = {}
    dimensions = {}
    for label, width in SIZES.items():
        name = f"{stem}-{label}.jpg"
        destination = IMG_DIR / slug / name
        w, h = save_resized(image, destination, width, quality)
        variants[label] = f"assets/img/{slug}/{name}"
        dimensions[label] = {"w": w, "h": h}
    return {
        "full": variants["full"],
        "card": variants["card"],
        "thumb": variants["thumb"],
        "w": dimensions["full"]["w"],
        "h": dimensions["full"]["h"],
    }


def main() -> None:
    config = json.loads(CONFIG.read_text(encoding="utf-8"))
    IMG_DIR.mkdir(parents=True, exist_ok=True)
    JS_DIR.mkdir(parents=True, exist_ok=True)
    FILES_DIR.mkdir(parents=True, exist_ok=True)

    # Hero
    hero_src = source_path(config["hero"]["src"])
    hero = open_rgb(hero_src)
    hero_name = "hero.jpg"
    save_resized(hero, IMG_DIR / hero_name, 2400, 84)

    # Social sharing crop, 1200x630, centre crop.
    og = ImageOps.fit(hero, (1200, 630), method=Image.Resampling.LANCZOS, centering=(0.55, 0.45))
    og.save(IMG_DIR / "og-image.jpg", "JPEG", quality=86, optimize=True, progressive=True)

    # Portrait
    portrait_src = source_path(config["portrait"]["src"])
    portrait = open_rgb(portrait_src)
    save_resized(portrait, IMG_DIR / "portrait.jpg", 1200, 88)

    # Resume
    resume_src = source_path(config["site"]["resume"])
    resume_name = "2026-JohnLiu_Resume.pdf"
    shutil.copy2(resume_src, FILES_DIR / resume_name)

    projects = []
    for project in config["projects"]:
        images = []
        is_material = "materials" in [tag.lower() for tag in project.get("tags", [])]
        quality = 92 if is_material else 86
        for i, item in enumerate(project["images"], start=1):
            src = source_path(item["src"])
            if not src.exists():
                raise FileNotFoundError(f"Missing source image: {src}")
            variants = build_image(src, project["slug"], i, quality=quality)
            images.append(
                {
                    **variants,
                    "alt": item["alt"],
                    "caption": item.get("caption", ""),
                }
            )
        if not images:
            raise ValueError(f"Project {project['slug']} has no images")
        projects.append(
            {
                "slug": project["slug"],
                "title": project["title"],
                "subtitle": project.get("subtitle", ""),
                "meta": project.get("meta", ""),
                "tags": project.get("tags", []),
                "description": project.get("description", ""),
                "cover": images[0]["card"],
                "coverFull": images[0]["full"],
                "images": images,
            }
        )

    data = {
        "site": {
            "name": config["site"]["name"],
            "role": config["site"]["role"],
            "location": config["site"]["location"],
            "email": config["site"]["email"],
            "artstation": config["site"]["artstation"],
            "resume": f"assets/files/{resume_name}",
        },
        "hero": {
            "src": f"assets/img/{hero_name}",
            "alt": config["hero"]["alt"],
        },
        "portrait": {
            "src": "assets/img/portrait.jpg",
            "alt": config["portrait"]["alt"],
        },
        "projects": projects,
    }

    js = "window.GALLERY = " + json.dumps(data, indent=2, ensure_ascii=False) + ";\n"
    (JS_DIR / "gallery-data.js").write_text(js, encoding="utf-8")

    total = sum(len(p["images"]) for p in projects)
    print(f"Built {len(projects)} projects and {total} images.")
    print(f"Manifest: {JS_DIR / 'gallery-data.js'}")


if __name__ == "__main__":
    main()
