"""Draws assets/icon.ico from the same shapes as public/favicon.svg, sharp at every size."""
from pathlib import Path
from PIL import Image, ImageDraw

KEYS = [((5, 6, 11.6, 26), "#f3f5f2"), ((12.7, 6, 19.3, 26), "#f3f5f2"), ((20.4, 6, 27, 26), "#f3f5f2"),
        ((9.6, 6, 14.2, 18), "#b23a2b"), ((17.8, 6, 22.4, 18), "#0c6e5a")]


def draw(size):
    over = 8
    s = size * over / 32
    # Snap key edges to whole pixels so small sizes stay crisp.
    snap = lambda v: round(v * size / 32) * over
    image = Image.new("RGBA", (size * over, size * over))
    pen = ImageDraw.Draw(image)
    pen.rounded_rectangle((0, 0, size * over - 1, size * over - 1), 6 * s, fill="#16211d")
    for (x0, y0, x1, y1), colour in KEYS:
        pen.rectangle((snap(x0), snap(y0), snap(x1) - 1, snap(y1) - 1), fill=colour)
    return image.resize((size, size), Image.Resampling.BOX)


sizes = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256]
images = [draw(s) for s in sizes]
out = Path(__file__).parent.parent / "assets" / "icon.ico"
images[-1].save(out, sizes=[(s, s) for s in sizes], append_images=images[:-1])
print(out)
