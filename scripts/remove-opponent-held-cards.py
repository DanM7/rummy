"""Paint the baked-in card fans out of the opponent kitchen sprites.

The UI draws each opponent's real hand on top of these sprites, so the
reference card backs have to go. Sweater pixels are copied down over the
fan; peach hand pixels stay.
"""

from __future__ import annotations

import os
import sys

import cv2
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPRITE_DIR = os.path.join(ROOT, "apps", "game-ui", "public", "sprites", "kitchen")
PREVIEW = os.path.join(ROOT, ".sprite-preview")

# Search windows and the first row of each pair of hands, in sprite pixels.
JOBS = {
    "shirley": {"file": "sprite-shirley.png", "box": (50, 160, 125, 196), "hand_y": 194},
    "jim": {"file": "sprite-jim.png", "box": (55, 180, 140, 218), "hand_y": 216},
}


def peach_hand_mask(rgb: np.ndarray) -> np.ndarray:
    r, g, b = (rgb[:, :, i].astype(int) for i in range(3))
    return (r > 170) & (g > r * 0.70) & (b > 100) & (r - b > 35) & (g > b + 15)


def cardish_mask(rgba: np.ndarray) -> np.ndarray:
    r, g, b, a = [rgba[:, :, i].astype(int) for i in range(4)]
    opaque = a > 20
    salmon = opaque & (r > 165) & (r - g > 28) & (g > 70) & (b > 55) & (g < r * 0.76)
    pale = opaque & (r > 190) & (g > 145) & (b > 125) & (r > g + 6) & (g < r * 0.92)
    return (salmon | pale) & ~peach_hand_mask(rgba[:, :, :3])


def card_hull_mask(rgba: np.ndarray, box: tuple[int, int, int, int], hand_y: int) -> np.ndarray:
    x0, y0, x1, y1 = box
    seeds = cardish_mask(rgba)
    region = np.zeros(seeds.shape, bool)
    region[y0:y1, x0:x1] = True
    seeds &= region
    closed = cv2.morphologyEx(seeds.astype(np.uint8) * 255, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    closed = cv2.dilate(closed, np.ones((3, 3), np.uint8))
    n, labels, stats, _ = cv2.connectedComponentsWithStats(closed, connectivity=8)
    keep = np.zeros_like(closed)
    for i in range(1, n):
        if stats[i, cv2.CC_STAT_AREA] >= 20:
            keep[labels == i] = 255
    keep = cv2.morphologyEx(keep, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    contours, _ = cv2.findContours(keep, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    hull = np.zeros_like(keep)
    for cnt in contours:
        if cv2.contourArea(cnt) < 20:
            continue
        cv2.fillConvexPoly(hull, cv2.convexHull(cnt), 255)
    mask = hull > 0
    mask &= region
    mask[hand_y:, :] = False
    mask &= rgba[:, :, 3] > 20
    # Fill the whole fan, including pale lattice pixels that look a bit like skin.
    mask |= cardish_mask(rgba) & region
    mask[hand_y:, :] = False
    mask &= rgba[:, :, 3] > 20
    mask &= ~((peach_hand_mask(rgba[:, :, :3])) & (np.arange(rgba.shape[0])[:, None] >= hand_y - 2))
    return mask


def fill_from_sweater(rgba: np.ndarray, mask: np.ndarray) -> np.ndarray:
    out = rgba.copy()
    h, w = mask.shape
    peach = peach_hand_mask(rgba[:, :, :3])
    for y, x in zip(*np.where(mask)):
        filled = False
        for yy in range(y - 1, max(-1, y - 50), -1):
            if not mask[yy, x] and rgba[yy, x, 3] > 20 and not peach[yy, x]:
                out[y, x] = rgba[yy, x]
                filled = True
                break
        if filled:
            continue
        for dx in range(1, 24):
            for xx in (x - dx, x + dx):
                if 0 <= xx < w and not mask[y, xx] and rgba[y, xx, 3] > 20 and not peach[y, xx]:
                    out[y, x] = rgba[y, xx]
                    filled = True
                    break
            if filled:
                break
    return out


def scrub_leftovers(rgba: np.ndarray, box: tuple[int, int, int, int], hand_y: int) -> np.ndarray:
    """Replace any leftover coral/pale specks the hull missed."""
    x0, y0, x1, y1 = box
    r, g, b, a = [rgba[:, :, i].astype(int) for i in range(4)]
    peach = peach_hand_mask(rgba[:, :, :3])
    leftover = np.zeros(r.shape, bool)
    leftover[y0:y1, x0:x1] = True
    leftover[hand_y:, :] = False
    leftover &= a > 20
    leftover &= ~peach
    leftover &= ((r > 155) & (r > g + 12)) | ((r > 185) & (g > 140) & (r > g + 4))
    # Isolated bright/gray specks that no longer match the surrounding sweater.
    gray = np.zeros(r.shape, bool)
    gray[y0:y1, x0:x1] = True
    gray[hand_y:, :] = False
    gray &= a > 20
    gray &= ~peach
    gray &= (r > 150) & (g > 140) & (b > 140) & (np.abs(r - g) < 25)
    leftover |= gray
    # Card crumbs sitting in the gap between the thumbs.
    gap = np.zeros(r.shape, bool)
    gap[hand_y : min(rgba.shape[0], hand_y + 3), x0:x1] = True
    gap &= a > 20
    gap &= ~peach
    gap &= (r > 155) & (r > g + 8)
    leftover |= gap
    if not leftover.any():
        return rgba
    return fill_from_sweater(rgba, leftover)


def process(name: str, write: bool) -> None:
    job = JOBS[name]
    path = os.path.join(SPRITE_DIR, job["file"])
    im = Image.open(path).convert("RGBA")
    rgba = np.array(im)
    mask = card_hull_mask(rgba, job["box"], job["hand_y"])
    filled = fill_from_sweater(rgba, mask)
    filled = scrub_leftovers(filled, job["box"], job["hand_y"])
    print(name, "masked", int(mask.sum()), "remaining cardish", int(cardish_mask(filled)[job["box"][1] : job["hand_y"], job["box"][0] : job["box"][2]].sum()))
    os.makedirs(PREVIEW, exist_ok=True)
    preview = Image.new("RGBA", im.size, (255, 0, 255, 255))
    preview.alpha_composite(Image.fromarray(filled, "RGBA"))
    preview.resize((im.width * 4, im.height * 4), Image.Resampling.NEAREST).save(
        os.path.join(PREVIEW, f"filled-{job['file']}")
    )
    crop = preview.crop((0, int(im.height * 0.55), im.width, im.height))
    crop.resize((crop.width * 8, crop.height * 8), Image.Resampling.NEAREST).save(
        os.path.join(PREVIEW, f"filled-hands-{job['file']}")
    )
    if write:
        Image.fromarray(filled, "RGBA").save(path)


def main() -> None:
    write = "--write" in sys.argv
    for name in JOBS:
        process(name, write)


if __name__ == "__main__":
    main()
