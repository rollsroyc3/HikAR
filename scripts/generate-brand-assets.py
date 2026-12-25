#!/usr/bin/env python3
"""Generate Android/iOS brand assets from the approved HikAR masters."""

from __future__ import annotations

import json
import shutil
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
BRAND = ROOT / "assets" / "brand"
ICON_MASTER = BRAND / "app-icon.png"
SPLASH_MASTER = BRAND / "splash.png"

ANDROID_RES = ROOT / "android" / "app" / "src" / "main" / "res"
IOS_ICONSET = ROOT / "ios" / "HikAR" / "Images.xcassets" / "AppIcon.appiconset"
IOS_SPLASHSET = ROOT / "ios" / "HikAR" / "Images.xcassets" / "SplashLogo.imageset"

MIPMAP_SIZES = {
    "mdpi": 48,
    "hdpi": 72,
    "xhdpi": 96,
    "xxhdpi": 144,
    "xxxhdpi": 192,
}
ADAPTIVE_SIZES = {
    "mdpi": 108,
    "hdpi": 162,
    "xhdpi": 216,
    "xxhdpi": 324,
    "xxxhdpi": 432,
}
IOS_ICONS = [
    ("iphone", "20x20", "2x", 40),
    ("iphone", "20x20", "3x", 60),
    ("iphone", "29x29", "2x", 58),
    ("iphone", "29x29", "3x", 87),
    ("iphone", "40x40", "2x", 80),
    ("iphone", "40x40", "3x", 120),
    ("iphone", "60x60", "2x", 120),
    ("iphone", "60x60", "3x", 180),
    ("ios-marketing", "1024x1024", "1x", 1024),
]


def save_rgb(image: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    image.convert("RGB").save(path, format="PNG", optimize=True)


def save_rgba(image: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    image.convert("RGBA").save(path, format="PNG", optimize=True)


def resize(image: Image.Image, size: int) -> Image.Image:
    return image.resize((size, size), Image.Resampling.LANCZOS)


def extract_mark(image: Image.Image, threshold: int = 38) -> Image.Image:
    rgba = image.convert("RGBA")
    pixels = rgba.load()
    width, height = rgba.size
    for y in range(height):
        for x in range(width):
            r, g, b, _a = pixels[x, y]
            if r < threshold and g < threshold + 6 and b < threshold:
                pixels[x, y] = (r, g, b, 0)
    return rgba


def crop_opaque(image: Image.Image, pad: int = 12) -> Image.Image:
    bbox = image.getbbox()
    if not bbox:
        return image
    left, top, right, bottom = bbox
    left = max(0, left - pad)
    top = max(0, top - pad)
    right = min(image.width, right + pad)
    bottom = min(image.height, bottom + pad)
    return image.crop((left, top, right, bottom))


def pad_on_canvas(mark: Image.Image, canvas: int, content_ratio: float) -> Image.Image:
    target = int(canvas * content_ratio)
    fitted = mark.copy()
    fitted.thumbnail((target, target), Image.Resampling.LANCZOS)
    out = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    out.paste(fitted, ((canvas - fitted.width) // 2, (canvas - fitted.height) // 2), fitted)
    return out


def gradient_background(size: int) -> Image.Image:
    image = Image.new("RGB", (size, size))
    pixels = image.load()
    top = (27, 38, 24)  # #1b2618
    bottom = (16, 20, 15)  # #10140f
    for y in range(size):
        t = y / max(size - 1, 1)
        color = tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3))
        for x in range(size):
            pixels[x, y] = color
    return image


def make_round_icon(square: Image.Image) -> Image.Image:
    size = square.size[0]
    mask = Image.new("L", (size, size), 0)
    from PIL import ImageDraw

    draw = ImageDraw.Draw(mask)
    draw.ellipse((0, 0, size - 1, size - 1), fill=255)
    rounded = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    rounded.paste(square.convert("RGBA"), (0, 0))
    rounded.putalpha(mask)
    # Keep a dark fill so the round preview never flashes white.
    bg = Image.new("RGBA", (size, size), (16, 20, 15, 255))
    bg.paste(rounded, (0, 0), rounded)
    return bg.convert("RGB")


def main() -> None:
    icon = Image.open(ICON_MASTER).convert("RGB")
    splash = Image.open(SPLASH_MASTER).convert("RGB")

    emblem = crop_opaque(extract_mark(icon))
    splash_mark = crop_opaque(extract_mark(splash), pad=16)
    save_rgba(emblem, BRAND / "emblem.png")
    save_rgba(splash_mark, BRAND / "splash-logo.png")

    for density, size in MIPMAP_SIZES.items():
        folder = ANDROID_RES / f"mipmap-{density}"
        square = resize(icon, size)
        save_rgb(square, folder / "ic_launcher.png")
        save_rgb(make_round_icon(square), folder / "ic_launcher_round.png")

    for density, size in ADAPTIVE_SIZES.items():
        folder = ANDROID_RES / f"mipmap-{density}"
        save_rgba(pad_on_canvas(emblem, size, 0.62), folder / "ic_launcher_foreground.png")
        save_rgb(gradient_background(size), folder / "ic_launcher_background.png")

    splash_icon = pad_on_canvas(splash_mark, 432, 0.58)
    save_rgba(splash_icon, ANDROID_RES / "drawable-xxxhdpi" / "splash_icon.png")
    save_rgba(pad_on_canvas(splash_mark, 288, 0.58), ANDROID_RES / "drawable-xxhdpi" / "splash_icon.png")
    save_rgba(pad_on_canvas(splash_mark, 216, 0.58), ANDROID_RES / "drawable-xhdpi" / "splash_icon.png")
    save_rgba(pad_on_canvas(splash_mark, 162, 0.58), ANDROID_RES / "drawable-hdpi" / "splash_icon.png")
    save_rgba(pad_on_canvas(splash_mark, 108, 0.58), ANDROID_RES / "drawable-mdpi" / "splash_icon.png")

    ios_images = []
    for idiom, size_name, scale, pixels in IOS_ICONS:
        filename = f"icon-{pixels}.png"
        save_rgb(resize(icon, pixels), IOS_ICONSET / filename)
        ios_images.append(
            {
                "filename": filename,
                "idiom": idiom,
                "scale": scale,
                "size": size_name,
            }
        )
    (IOS_ICONSET / "Contents.json").write_text(
        json.dumps({"images": ios_images, "info": {"author": "xcode", "version": 1}}, indent=2)
        + "\n"
    )

    IOS_SPLASHSET.mkdir(parents=True, exist_ok=True)
    splash_images = []
    for scale, width in (("1x", 180), ("2x", 360), ("3x", 540)):
        filename = f"splash-logo@{scale}.png"
        fitted = splash_mark.copy()
        fitted.thumbnail((width, width), Image.Resampling.LANCZOS)
        canvas = Image.new("RGBA", (width, int(width * 1.15)), (0, 0, 0, 0))
        canvas.paste(
            fitted,
            ((canvas.width - fitted.width) // 2, (canvas.height - fitted.height) // 2),
            fitted,
        )
        save_rgba(canvas, IOS_SPLASHSET / filename)
        splash_images.append({"filename": filename, "idiom": "universal", "scale": scale})
    (IOS_SPLASHSET / "Contents.json").write_text(
        json.dumps({"images": splash_images, "info": {"author": "xcode", "version": 1}}, indent=2)
        + "\n"
    )

    print("Generated HikAR brand assets")


if __name__ == "__main__":
    main()
