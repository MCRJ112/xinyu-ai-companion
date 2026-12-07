"""Generate the Xinyu app icon (PNG + multi-size ICO)."""

from __future__ import annotations

import math
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

SIZE = 2048
RADIUS = 460
OUT = Path(__file__).resolve().parent.parent / "build"


def lerp(a: int, b: int, t: float) -> int:
    return round(a + (b - a) * t)


def gradient_background(size: int) -> Image.Image:
    top = (61, 101, 87)
    bottom = (27, 57, 48)
    image = Image.new("RGBA", (size, size))
    draw = ImageDraw.Draw(image)
    for y in range(size):
        t = y / max(1, size - 1)
        color = tuple(lerp(top[i], bottom[i], t) for i in range(3)) + (255,)
        draw.line([(0, y), (size, y)], fill=color)
    return image


def rounded_mask(size: int, radius: int) -> Image.Image:
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=255)
    return mask


def crescent(size: int) -> Image.Image:
    moon = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(moon)
    draw.ellipse((505, 170, 835, 500), fill=255)
    cut = Image.new("L", (size, size), 0)
    ImageDraw.Draw(cut).ellipse((570, 125, 900, 455), fill=255)
    return ImageChops.subtract(moon, cut)


def wavy_line(
    draw: ImageDraw.ImageDraw,
    y: int,
    amplitude: int,
    phase: float,
    width: int,
    fill: tuple[int, int, int, int],
) -> None:
    """Draw a smooth wave as a filled ribbon to avoid polyline seams."""
    start, end = 300, 1748
    centerline: list[tuple[float, float]] = []
    for x in range(start, end + 1, 2):
        t = (x - start) / (end - start)
        py = y + math.sin(t * math.tau * 1.15 + phase) * amplitude
        centerline.append((x, py))

    half = width / 2
    polygon = [(x, py - half) for x, py in centerline]
    polygon += [(x, py + half) for x, py in reversed(centerline)]
    draw.polygon(polygon, fill=fill)

    for point in (centerline[0], centerline[-1]):
        draw.ellipse(
            (point[0] - half, point[1] - half, point[0] + half, point[1] + half),
            fill=fill,
        )


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    base = gradient_background(SIZE)

    glow = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    glow_draw = ImageDraw.Draw(glow)
    glow_draw.ellipse((-500, -650, 1250, 1050), fill=(216, 166, 120, 40))
    glow = glow.filter(ImageFilter.GaussianBlur(260))
    base.alpha_composite(glow)

    circle_glow = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    ImageDraw.Draw(circle_glow).ellipse(
        (350, 300, 1750, 1700), fill=(147, 195, 169, 18)
    )
    circle_glow = circle_glow.filter(ImageFilter.GaussianBlur(300))
    base.alpha_composite(circle_glow)

    moon_mask = crescent(SIZE)
    moon = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    moon.paste((244, 232, 211, 255), (0, 0), moon_mask)
    base.alpha_composite(moon)

    draw = ImageDraw.Draw(base)
    draw.ellipse((625, 285, 685, 345), fill=(216, 161, 125, 255))

    wavy_line(draw, 1285, 70, 0.2, 48, (244, 232, 211, 235))
    wavy_line(draw, 1515, 58, 0.75, 34, (244, 232, 211, 105))

    # Soft inner edge and a restrained top-left highlight.
    edge = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    ImageDraw.Draw(edge).rounded_rectangle(
        (22, 22, SIZE - 23, SIZE - 23),
        radius=RADIUS - 18,
        outline=(244, 232, 211, 34),
        width=7,
    )
    base.alpha_composite(edge)

    shine = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    ImageDraw.Draw(shine).ellipse((-300, -350, 1200, 700), fill=(255, 255, 255, 12))
    shine = shine.filter(ImageFilter.GaussianBlur(200))
    base.alpha_composite(shine)

    base.putalpha(rounded_mask(SIZE, RADIUS))

    icon_1024 = base.resize((1024, 1024), Image.LANCZOS)
    icon_1024.save(OUT / "icon.png", optimize=True)

    base.resize((512, 512), Image.LANCZOS).save(
        OUT / "icon.ico",
        format="ICO",
        sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )

    print(f"Wrote {OUT / 'icon.png'} and {OUT / 'icon.ico'}")


if __name__ == "__main__":
    main()
