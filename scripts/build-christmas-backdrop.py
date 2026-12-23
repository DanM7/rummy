"""Swap the kitchen back wall for the Christmas living-room wall.

Reads apps/game-ui/public/sprites/kitchen/bg-plate.png (the kitchen plate from
build-kitchen-assets.py, which stays untouched) and scripts/source/christmas-wall.jpg,
and writes bg-plate-christmas.png. The table, chairs, and floor are kept; only the
wall above the baseboard changes.
"""

from __future__ import annotations

import os

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KITCHEN = os.path.join(ROOT, "apps", "game-ui", "public", "sprites", "kitchen")
WALL_SRC = os.path.join(ROOT, "scripts", "source", "christmas-wall.jpg")

# Plate row where the kitchen floor starts (bottom of its baseboard).
PLATE_FLOOR_Y = 278
# The kitchen counter and stove poke down the left edge; this wedge becomes a stone side wall.
LEFT_WEDGE = [(0, 268), (80, 268), (0, 466)]


def main() -> None:
    plate = Image.open(os.path.join(KITCHEN, "bg-plate.png")).convert("RGB")
    w, h = plate.size

    wall = Image.open(WALL_SRC).convert("RGB")
    wall = wall.resize((w, round(wall.height * w / wall.width)), Image.Resampling.LANCZOS)
    wall_arr = np.asarray(wall)

    # The generated wall's floor starts where its rows stop being mostly wall colours;
    # measured once at 1024 px wide (row 404) and scaled.
    wall_floor_y = round(404 * w / 1024)
    offset = wall_floor_y - PLATE_FLOOR_Y

    out = np.asarray(plate).copy()
    out[:PLATE_FLOOR_Y] = wall_arr[offset : offset + PLATE_FLOOR_Y]

    # Kitchen appliance feet peek out just under the baseboard; grey pixels there become floor.
    band = out[PLATE_FLOOR_Y : PLATE_FLOOR_Y + 12].astype(np.int16)
    grey = (band.max(axis=2) - band.min(axis=2)) < 28
    floor_row = out[PLATE_FLOOR_Y + 14]
    for dy in range(band.shape[0]):
        out[PLATE_FLOOR_Y + dy][grey[dy]] = floor_row[grey[dy]]

    # Stone side face: reuse the fireplace stone, shaded as a wall turning toward us.
    stone = wall_arr[offset + 60 : offset + 60 + 200, 0:80].astype(np.float32) * 0.78
    wedge_mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(wedge_mask).polygon(LEFT_WEDGE, fill=255)
    m = np.asarray(wedge_mask) > 0
    ys, xs = np.nonzero(m)
    out[ys, xs] = stone[(ys - 268) % stone.shape[0], xs % stone.shape[1]].astype(np.uint8)

    result = Image.fromarray(out)
    ImageDraw.Draw(result).line([LEFT_WEDGE[1], LEFT_WEDGE[2]], fill=(58, 44, 36), width=3)
    result.save(os.path.join(KITCHEN, "bg-plate-christmas.png"))
    result.crop((0, 0, w, 480)).save(os.path.join(ROOT, ".sprite-preview", "christmas-top.png"))
    print("wrote bg-plate-christmas.png", result.size, "offset", offset)


if __name__ == "__main__":
    main()
