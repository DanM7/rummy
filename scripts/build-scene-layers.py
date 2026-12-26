"""Build the swappable scene layers from the painted sources in scripts/source/scenes/.

Every layer is a full 756x1344 canvas, so layers stack without any offsets:
  sprites/scenes/background-<id>.png   whole room in one opaque image; Christmas already includes the table
  sprites/scenes/table-<id>.png        table and chairs, transparent
Characters are separate sprites drawn on top by the UI (lib/scene-art.ts).
"""

from __future__ import annotations

import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "scripts", "source", "scenes")
OUT = os.path.join(ROOT, "apps", "game-ui", "public", "sprites", "scenes")
W, H = 756, 1344

# Christmas room, in canvas pixels.
SEAM_Y = 262  # below the hearth and tree, above the painted rug
FLOOR_TOP = 236  # where the rebuilt floor starts, hidden under the seam feather
CLEAN_FLOOR_Y = 500  # first source row with bare planks below the painted rug
FLOOR_BOTTOM_CROP = 0.78  # sample a narrower bottom edge so the planks fan out more
# Painted rug corners including fringe (tl, tr, br, bl).
RUG_SRC = [(80, 262), (676, 262), (756, 498), (0, 498)]
# The table's far edge is at 404; ending above it keeps the near border in view.
RUG_FAR_Y, RUG_NEAR_Y, RUG_NEAR_HALF = 272, 397, 338


def load(name: str) -> Image.Image:
    return Image.open(os.path.join(SRC, name)).convert("RGB").resize((W, H), Image.Resampling.LANCZOS)


def warp(img: Image.Image, src: list, dst: list) -> Image.Image:
    """Projective map taking the src quad to the dst quad, on a full canvas."""
    rows, rhs = [], []
    for (sx, sy), (dx, dy) in zip(src, dst):
        rows.append([dx, dy, 1, 0, 0, 0, -sx * dx, -sx * dy])
        rows.append([0, 0, 0, dx, dy, 1, -sy * dx, -sy * dy])
        rhs += [sx, sy]
    coeffs = np.linalg.solve(np.array(rows, float), np.array(rhs, float))
    return img.transform((W, H), Image.Transform.PERSPECTIVE, coeffs.tolist(), Image.Resampling.BICUBIC)


def quad_mask(quad: list) -> Image.Image:
    mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask).polygon(quad, fill=255)
    return mask


def christmas_room() -> Image.Image:
    room = load("room-christmas.jpg")
    crop = W * (1 - FLOOR_BOTTOM_CROP) / 2
    floor = warp(
        room,
        [(0, CLEAN_FLOOR_Y), (W, CLEAN_FLOOR_Y), (W - crop, H - 1), (crop, H - 1)],
        [(0, FLOOR_TOP), (W, FLOOR_TOP), (W, H), (0, H)],
    )
    feather = np.clip((np.arange(H) - (SEAM_Y - 6)) / 12, 0, 1) * 255
    seam = Image.fromarray(np.repeat(feather[:, None], W, axis=1).astype(np.uint8))
    room_out = Image.composite(floor, room, seam)

    # The planks meet at this row, so the rug's sides must aim there to lie flat.
    vanish_y = -260
    far_half = RUG_NEAR_HALF * (RUG_FAR_Y - vanish_y) / (RUG_NEAR_Y - vanish_y)
    cx = W / 2
    quad = [
        (cx - far_half, RUG_FAR_Y),
        (cx + far_half, RUG_FAR_Y),
        (cx + RUG_NEAR_HALF, RUG_NEAR_Y),
        (cx - RUG_NEAR_HALF, RUG_NEAR_Y),
    ]
    shadow = quad_mask([(x, y + 3) for x, y in quad]).filter(ImageFilter.GaussianBlur(3))
    room_out = Image.composite(Image.new("RGB", (W, H), (45, 24, 12)), room_out, shadow.point(lambda v: v * 0.5))
    return Image.composite(warp(room, RUG_SRC, quad), room_out, quad_mask(quad))


def key_magenta(img: Image.Image) -> Image.Image:
    rgb = np.asarray(img).astype(np.float32)
    spill = np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1]
    alpha = np.clip((95 - spill) / 75, 0, 1)
    # Partly keyed edge pixels lose their magenta cast.
    limit = rgb[..., 1] + 12
    tinted = spill > 12
    for c in (0, 2):
        rgb[..., c] = np.where(tinted, np.minimum(rgb[..., c], limit), rgb[..., c])
    return Image.fromarray(np.dstack([rgb, alpha * 255]).astype(np.uint8), "RGBA")


def table_sprite(name: str) -> Image.Image:
    sprite = key_magenta(load(name))
    shade = Image.new("L", (W, H), 0)
    draw = ImageDraw.Draw(shade)
    draw.polygon([(100, 1040), (656, 1040), (640, 1190), (116, 1190)], fill=60)
    for x, y, rx in [(104, 1220, 34), (652, 1220, 34), (52, 794, 24), (706, 794, 24)]:
        draw.ellipse([x - rx, y - 9, x + rx, y + 9], fill=120)
    shadow = Image.new("RGBA", (W, H), (40, 20, 8, 0))
    shadow.putalpha(shade.filter(ImageFilter.GaussianBlur(9)))
    return Image.alpha_composite(shadow, sprite)


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    layers = {
        "background-christmas.png": load("room-christmas-table.jpg"),
        "background-kitchen.png": load("room-kitchen.jpg"),
        "table-farmhouse.png": table_sprite("table-farmhouse.jpg"),
    }
    for name, img in layers.items():
        img.save(os.path.join(OUT, name), optimize=True)
        print("wrote", name, img.size, img.mode)

    preview_dir = os.path.join(ROOT, ".sprite-preview")
    os.makedirs(preview_dir, exist_ok=True)
    sheet = Image.new("RGB", (W * 3, H), (0, 200, 200))
    sheet.paste(layers["background-christmas.png"], (0, 0))
    sheet.paste(layers["table-farmhouse.png"], (W, 0), layers["table-farmhouse.png"])
    sheet.paste(layers["background-christmas.png"], (W * 2, 0))
    sheet.paste(layers["table-farmhouse.png"], (W * 2, 0), layers["table-farmhouse.png"])
    sheet.save(os.path.join(preview_dir, "scene-layers.png"))


if __name__ == "__main__":
    main()
