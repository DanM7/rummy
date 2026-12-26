"""Swap the kitchen back wall for the family Christmas living-room wall.

Reads apps/game-ui/public/sprites/kitchen/bg-plate.png (the kitchen plate from
build-kitchen-assets.py, which stays untouched), scripts/source/christmas-wall.jpg,
and scripts/source/family-rug.jpg, then writes bg-plate-christmas.png. The table
and chairs stay on hardwood. The wall is zoomed so the chimney and right shelves
fill the frame, with only the right edge of the left shelves showing. A rug lies
flat on the floor behind the grandparents, in front of the fireplace.
"""

from __future__ import annotations

import os

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KITCHEN = os.path.join(ROOT, "apps", "game-ui", "public", "sprites", "kitchen")
WALL_SRC = os.path.join(ROOT, "scripts", "source", "christmas-wall.jpg")
RUG_SRC = os.path.join(ROOT, "scripts", "source", "family-rug.jpg")

# Plate row where the kitchen floor starts (bottom of its baseboard).
PLATE_FLOOR_Y = 278
# Far edge of the table; the rug stays on the floor behind the grandparents.
TABLE_FAR_Y = 404
# Kitchen stove and counter run down the left edge.
LEFT_STOVE_X = 92
# Zoom the wall so most of the left shelves leave the frame.
WALL_CROP_X0 = 378


def oak_fraction(row: np.ndarray) -> float:
    r, g, b = row[:, 0].astype(np.int16), row[:, 1].astype(np.int16), row[:, 2].astype(np.int16)
    oak = (r > 140) & (g > 90) & (b < 120) & (r > b + 40)
    return float(oak.mean())


def find_wall_floor_y(wall_arr: np.ndarray) -> int:
    for y in range(wall_arr.shape[0]):
        if oak_fraction(wall_arr[y]) > 0.55:
            return y
    raise RuntimeError("could not find the floor line in christmas-wall.jpg")


def protect_mask(scene: np.ndarray, y0: int, y1: int) -> np.ndarray:
    """Hearth stone and tree stay in front of the rug."""
    band = scene[y0:y1]
    r = band[:, :, 0].astype(np.int16)
    g = band[:, :, 1].astype(np.int16)
    b = band[:, :, 2].astype(np.int16)
    stone = (np.abs(r - g) < 22) & (np.abs(g - b) < 22) & (r > 40) & (r < 190)
    tree = (g > r + 6) & (g > b + 2)
    return stone | tree


def floor_rug(width: int, height: int) -> np.ndarray:
    """Full rug with all four borders. Rotated so the long borders run along the hearth and table."""
    rug = Image.open(RUG_SRC).convert("RGB").rotate(90, expand=True)
    return np.asarray(rug.resize((width, height), Image.Resampling.LANCZOS))


def stove_mask(plate: np.ndarray) -> np.ndarray:
    r = plate[:, :, 0].astype(np.int16)
    g = plate[:, :, 1].astype(np.int16)
    b = plate[:, :, 2].astype(np.int16)
    grey = (np.abs(r - g) < 22) & (np.abs(g - b) < 22) & (r > 35) & (r < 200)
    dark = (r < 90) & (g < 90) & (b < 90)
    mask = grey | dark
    mask[:, LEFT_STOVE_X:] = False
    mask[:268] = False
    mask[PLATE_FLOOR_Y:470, :40] = True
    return mask


def hardwood_fill(plate: np.ndarray, mask: np.ndarray) -> None:
    """Cover leftover stove pixels with hardwood copied from the open floor."""
    h, w = plate.shape[:2]
    ys, xs = np.nonzero(mask)
    for y, x in zip(ys, xs):
        src_x = min(w - 1, x + 220)
        plate[y, x] = plate[y, src_x]


def main() -> None:
    plate_img = Image.open(os.path.join(KITCHEN, "bg-plate.png")).convert("RGB")
    w, h = plate_img.size
    plate = np.asarray(plate_img).copy()

    wall = Image.open(WALL_SRC).convert("RGB")
    wall = wall.crop((WALL_CROP_X0, 0, wall.width, wall.height))
    wall = wall.resize((w, round(wall.height * w / wall.width)), Image.Resampling.LANCZOS)
    wall_arr = np.asarray(wall)
    wall_floor_y = find_wall_floor_y(wall_arr)
    offset = max(0, wall_floor_y - PLATE_FLOOR_Y)

    out = plate.copy()
    wall_slice = wall_arr[offset : offset + PLATE_FLOOR_Y]
    if wall_slice.shape[0] < PLATE_FLOOR_Y:
        pad = PLATE_FLOOR_Y - wall_slice.shape[0]
        wall_slice = np.concatenate([np.repeat(wall_slice[:1], pad, axis=0), wall_slice], axis=0)
    out[:PLATE_FLOOR_Y] = wall_slice

    stove = stove_mask(plate)
    hardwood_fill(out, stove)

    # Rug on the floor in front of the fireplace, behind the grandparents.
    # Hardwood stays under the table. Rectangle matches the top-down floor boards.
    rug_top = 236
    inset = 28
    rug_w = w - 2 * inset
    rug_h = TABLE_FAR_Y - rug_top
    rug = floor_rug(rug_w, rug_h)
    protect = protect_mask(out, rug_top, TABLE_FAR_Y)
    paint = np.ones((rug_h, rug_w), dtype=bool) & ~protect[:, inset : inset + rug_w]
    ys, xs = np.nonzero(paint)
    out[ys + rug_top, xs + inset] = rug[ys, xs]

    result = Image.fromarray(out)
    preview_dir = os.path.join(ROOT, ".sprite-preview")
    os.makedirs(preview_dir, exist_ok=True)
    result.save(os.path.join(KITCHEN, "bg-plate-christmas.png"))
    result.crop((0, 0, w, 480)).save(os.path.join(preview_dir, "christmas-top.png"))
    print(
        "wrote bg-plate-christmas.png",
        result.size,
        "offset",
        offset,
        "wall_floor_y",
        wall_floor_y,
        "crop_x0",
        WALL_CROP_X0,
    )


if __name__ == "__main__":
    main()
