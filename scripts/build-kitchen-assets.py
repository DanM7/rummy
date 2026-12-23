"""Build the kitchen playfield assets from the Gemini wireframe.

Produces in apps/game-ui/public/sprites/kitchen/:
  sprite-shirley.png / sprite-jim.png   transparent grandparent cutouts
  sprite-me.png                         young-me with the held card backs cut out
  bg-plate.png                          reference scene with characters, cards, buttons
                                        and bubbles painted out, darker table, blue base
and apps/game-ui/lib/kitchen-layout.json with each sprite's box (source pixels) plus
young-me's grip points, so the UI can put the real hand into his hands.

Grandparents use rembg (ISNet matting). Young-me sits in front of busy cards, which
confuses matting, so he uses GrabCut inside a hand-traced silhouette envelope.
"""

from __future__ import annotations

import json
import os

import cv2
import numpy as np
from PIL import Image
from rembg import new_session, remove

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = r"C:\Users\danma\Downloads\Gemini_Generated_Image_7xnumc7xnumc7xnu.jpeg"
OUT = os.path.join(ROOT, "apps", "game-ui", "public", "sprites", "kitchen")
PREVIEW = os.path.join(ROOT, ".sprite-preview")
LAYOUT_JSON = os.path.join(ROOT, "apps", "game-ui", "lib", "kitchen-layout.json")

GRANDPARENT_BOXES = {
    "shirley": (110, 175, 375, 425),
    "jim": (385, 165, 665, 425),
}
ME_BOX = (250, 1100, 510, 1344)

# Held card backs in the reference (source px), traced from a 3x zoom.
ME_CARDS_LEFT = [(290, 1192), (309, 1186), (309, 1181), (331, 1178), (332, 1218), (328, 1223), (313, 1227), (303, 1231)]
ME_CARDS_RIGHT = [(426, 1189), (443, 1186), (457, 1185), (475, 1197), (463, 1240), (447, 1237), (433, 1232), (427, 1223)]
# Where the mini cards emerge from each fist, and their lean (degrees).
ME_GRIPS = {"left": [327, 1232, -16], "right": [439, 1238, 20]}

# Reference UI chrome to paint out of the plate (x0, y0, x1, y1 in source px).
PLATE_HOLES = [
    (24, 112, 228, 260),  # Shirley bubble
    (540, 112, 736, 260),  # Jim bubble
    (626, 410, 726, 466),  # VIEW TABLE
    (600, 484, 654, 518),  # RUN tag
    (604, 550, 654, 586),  # SET tag
    (146, 426, 356, 610),  # Shirley's melds
    (414, 426, 600, 610),  # Jim's melds
    (192, 624, 598, 730),  # draw / discard row
    (256, 736, 556, 1004),  # current table melds
    (150, 1030, 616, 1100),  # action buttons
    (96, 1088, 664, 1296),  # hand fan
    (280, 1140, 490, 1344),  # player
    (10, 1286, 200, 1340),  # RULES / HAND
    (670, 1258, 736, 1318),  # sparkle
]
HUD_HEIGHT = 76

# Table geometry, measured from the reference (straight slanted sides).
TABLE_FAR = 404
TABLE_FRONT = 1042  # bottom of the tabletop's front face
CORNER_RADIUS = 14


def table_left_x(y: float) -> float:
    return 145 + (y - 403) * (47 - 145) / (1011 - 403)


def table_right_x(y: float) -> float:
    return 626 + (y - 502) * (687 - 626) / (884 - 502)


# Near legs and the rail under the front edge.
LEG_LEFT = [(72, 1040), (125, 1040), (113, 1221), (92, 1221)]
LEG_RIGHT = [(631, 1040), (685, 1040), (664, 1221), (646, 1221)]
RAIL = [(112, 1040), (640, 1040), (640, 1065), (112, 1065)]
BASE_BLUE_BGR = np.array([110, 38, 9], np.float32)  # #09266E
BASE_OUTLINE_BGR = (40, 14, 3)
TABLE_DARKEN = 0.78
RIGHT_CHAIR = (634, 470, 756, 800)


def largest_component(mask: np.ndarray) -> np.ndarray:
    n, labels, stats, _ = cv2.connectedComponentsWithStats(mask, connectivity=8)
    if n <= 1:
        return mask
    idx = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    return np.where(labels == idx, 255, 0).astype(np.uint8)


def fill_holes(mask: np.ndarray) -> np.ndarray:
    h, w = mask.shape
    flood = mask.copy()
    cv2.floodFill(flood, np.zeros((h + 2, w + 2), np.uint8), (0, 0), 255)
    return cv2.bitwise_or(mask, cv2.bitwise_not(flood))


def clean_mask(mask: np.ndarray) -> np.ndarray:
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    mask = largest_component(mask)
    mask = fill_holes(mask)
    return cv2.morphologyEx(mask, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))


def poly_mask(shape: tuple[int, int], pts, offset=(0, 0)) -> np.ndarray:
    m = np.zeros(shape, np.uint8)
    arr = np.array([(x - offset[0], y - offset[1]) for x, y in pts], np.int32)
    cv2.fillPoly(m, [arr], 255)
    return m


def skin_mask(rgb: np.ndarray) -> np.ndarray:
    r, g, b = (rgb[:, :, i].astype(int) for i in range(3))
    return (r > 150) & (r - b > 45) & (g > r * 0.58) & (g < r * 0.85) & (b < r * 0.72)


def matte_grandparent(rgb: np.ndarray, box, session) -> np.ndarray:
    x0, y0, x1, y1 = box
    crop = Image.fromarray(rgb[y0:y1, x0:x1])
    alpha = np.array(remove(crop, session=session, post_process_mask=True).getchannel("A"))
    return clean_mask((alpha > 110).astype(np.uint8) * 255)


def matte_me(bgr: np.ndarray, box) -> np.ndarray:
    """Young-me silhouette (head, shirt, arms, chair top) including the held-card areas."""
    x0, y0, x1, y1 = box
    crop = bgr[y0:y1, x0:x1].copy()
    h, w = crop.shape[:2]
    envelope = np.zeros((h, w), np.uint8)
    cv2.ellipse(envelope, (378 - x0, 1203 - y0), (52, 57), 0, 0, 360, 255, -1)
    envelope[1214 - y0 :, 286 - x0 : 470 - x0] = 255
    envelope |= poly_mask((h, w), ME_CARDS_LEFT, (x0, y0))
    envelope |= poly_mask((h, w), ME_CARDS_RIGHT, (x0, y0))
    envelope = cv2.dilate(envelope, np.ones((5, 5), np.uint8))

    mask = np.where(envelope > 0, cv2.GC_PR_FGD, cv2.GC_BGD).astype(np.uint8)
    cv2.ellipse(mask, (378 - x0, 1200 - y0), (38, 42), 0, 0, 360, cv2.GC_FGD, -1)
    mask[1262 - y0 : 1300 - y0, 320 - x0 : 440 - x0] = cv2.GC_FGD
    bgd = np.zeros((1, 65), np.float64)
    fgd = np.zeros((1, 65), np.float64)
    cv2.grabCut(crop, mask, None, bgd, fgd, 8, cv2.GC_INIT_WITH_MASK)
    fg = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
    fg &= envelope
    return clean_mask(fg)


def export_rgba(rgba: np.ndarray, origin, name: str) -> list[int]:
    """Save trimmed RGBA sprite; return its box in source coordinates."""
    img = Image.fromarray(rgba, "RGBA")
    bbox = img.getchannel("A").getbbox()
    if bbox is None:
        raise RuntimeError(f"empty sprite mask for {name}")
    bx0, by0, bx1, by1 = bbox
    sprite = img.crop(bbox)
    sprite.save(os.path.join(OUT, f"sprite-{name}.png"))

    bg = Image.new("RGBA", sprite.size, (255, 0, 255, 255))
    bg.alpha_composite(sprite)
    bg.convert("RGB").resize((sprite.width * 3, sprite.height * 3), Image.Resampling.NEAREST).save(
        os.path.join(PREVIEW, f"sprite-{name}.png")
    )
    print(f"sprite-{name}.png", sprite.size)
    return [origin[0] + bx0, origin[1] + by0, origin[0] + bx1, origin[1] + by1]


def export_me(rgb: np.ndarray, mask: np.ndarray) -> list[int]:
    """Young-me with the held card backs cut out; his fists stay so the UI's mini
    cards (drawn just behind him) look gripped."""
    x0, y0, x1, y1 = ME_BOX
    crop = rgb[y0:y1, x0:x1]
    h, w = crop.shape[:2]
    cards = poly_mask((h, w), ME_CARDS_LEFT, (x0, y0)) | poly_mask((h, w), ME_CARDS_RIGHT, (x0, y0))
    cards = cv2.dilate(cards, np.ones((3, 3), np.uint8)) > 0

    # Fingers wrapped over the card backs: solid skin blobs, not pattern speckle.
    skin = skin_mask(crop) & (crop[:, :, 2].astype(int) < crop[:, :, 0].astype(int) * 0.62)
    n, labels, stats, _ = cv2.connectedComponentsWithStats((skin & cards).astype(np.uint8), connectivity=4)
    fingers = np.zeros((h, w), bool)
    for i in range(1, n):
        if stats[i, cv2.CC_STAT_AREA] >= 14:
            fingers |= labels == i

    # Scraps of the big reference hand that leaked into the matte.
    r, g, b = (crop[:, :, i].astype(int) for i in range(3))
    card_white = (r > 185) & (g > 185) & (b > 185) & (np.abs(r - b) < 28)
    body = ((mask > 0) & ~cards & ~card_white) | (fingers & (mask > 0))
    body = clean_mask(body.astype(np.uint8) * 255) > 0
    # clean_mask fills enclosed gaps, which re-adds the scraps between head and arm.
    body &= ~cv2.dilate(card_white.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool)
    return export_rgba(np.dstack([crop, body.astype(np.uint8) * 255]), (x0, y0), "me")


def shiftmap_fill(img: np.ndarray, hole: np.ndarray, known: np.ndarray, box) -> np.ndarray:
    """Patch-based fill of ``hole`` inside ``box`` using only ``known`` pixels as source.

    Shift-map inpainting copies whole patches, so wood grain and plank seams stay
    crisp instead of smearing like diffusion inpainting.
    """
    out = img.copy()
    todo = np.zeros_like(hole)
    todo[box[1] : box[3], box[0] : box[2]] = hole[box[1] : box[3], box[0] : box[2]]
    known = known & ~hole
    x0, y0, x1, y1 = box
    for _ in range(4):
        if not todo.any():
            break
        crop = out[y0:y1, x0:x1].copy()
        dst = np.zeros_like(crop)
        cv2.xphoto.inpaint(crop, known[y0:y1, x0:x1].astype(np.uint8) * 255, dst, cv2.xphoto.INPAINT_SHIFTMAP)
        sel = todo[y0:y1, x0:x1]
        # Shift-map leaves some pixels unassigned (black); retry those with what's filled.
        got = sel & dst.any(axis=2)
        out[y0:y1, x0:x1][got] = dst[got]
        known[y0:y1, x0:x1] |= got
        todo[y0:y1, x0:x1] &= ~got
        ys, xs = np.nonzero(todo)
        if len(ys):
            y0, y1 = max(box[1], ys.min() - 80), min(box[3], ys.max() + 81)
            x0, x1 = max(box[0], xs.min() - 80), min(box[2], xs.max() + 81)
    if todo.any():
        out = cv2.inpaint(out, todo.astype(np.uint8) * 255, 5, cv2.INPAINT_TELEA)
    return out


def cycle_fill(img: np.ndarray, hole: np.ndarray, valid: np.ndarray) -> np.ndarray:
    """Fill hole pixels per column by cycling that column's valid pixels.

    Planks run vertically, so every column keeps its own plank colour and seams.
    """
    out = img.copy()
    for x in range(img.shape[1]):
        idx = np.nonzero(hole[:, x])[0]
        if len(idx) == 0:
            continue
        src = img[valid[:, x], x]
        if len(src) < 12:
            continue
        out[idx, x] = src[idx % len(src)]
    return out


def table_mask(h: int, w: int) -> np.ndarray:
    """Tabletop + front face, following the reference's straight sides and rounded far corners."""
    m = np.zeros((h, w), np.uint8)
    pts = []
    for y in range(TABLE_FAR, TABLE_FRONT + 1):
        pts.append((round(table_left_x(y)) - 1, y))
    for y in range(TABLE_FRONT, TABLE_FAR - 1, -1):
        pts.append((round(table_right_x(y)) + 1, y))
    cv2.fillPoly(m, [np.array(pts, np.int32)], 255)
    # Round the far corners.
    for cx_fn, sign in ((table_left_x, 1), (table_right_x, -1)):
        cx = round(cx_fn(TABLE_FAR)) + sign * CORNER_RADIUS
        cy = TABLE_FAR + CORNER_RADIUS
        corner = np.zeros_like(m)
        x_lo, x_hi = (cx - CORNER_RADIUS, cx) if sign == 1 else (cx, cx + CORNER_RADIUS)
        corner[TABLE_FAR:cy, x_lo - 1 : x_hi + 2] = 255
        keep = np.zeros_like(m)
        cv2.circle(keep, (cx, cy), CORNER_RADIUS, 255, -1)
        m[(corner > 0) & (keep == 0)] = 0
    return m


def paint_base(out: np.ndarray, original: np.ndarray, hole: np.ndarray) -> None:
    """Recolour the near legs + rail #09266E, keeping the reference shading where visible."""
    h, w = out.shape[:2]
    base = poly_mask((h, w), LEG_LEFT) | poly_mask((h, w), LEG_RIGHT) | poly_mask((h, w), RAIL)
    base_px = base > 0
    lum = cv2.cvtColor(original, cv2.COLOR_BGR2GRAY).astype(np.float32)
    visible = base_px & (hole == 0)
    ref_l = float(np.median(lum[visible])) if visible.any() else 110.0
    # Occluded base pixels borrow luminance from the nearest visible base row segment.
    filled_l = lum.copy()
    occluded = base_px & ~visible
    filled_l[occluded] = ref_l
    shade = np.clip(filled_l / ref_l, 0.25, 1.6)
    out[base_px] = np.clip(BASE_BLUE_BGR[None, :] * shade[base_px][:, None], 0, 255).astype(np.uint8)

    # Outline only where the reference outline was hidden behind cards/buttons.
    outline = np.zeros((h, w), np.uint8)
    for pts in (LEG_LEFT, LEG_RIGHT, RAIL):
        cv2.polylines(outline, [np.array(pts, np.int32)], True, 255, 2)
    draw = (outline > 0) & (hole > 0)
    out[draw] = BASE_OUTLINE_BGR


def build_plate(bgr: np.ndarray, sprite_masks: list[tuple[tuple, np.ndarray]]) -> np.ndarray:
    h, w = bgr.shape[:2]
    hole = np.zeros((h, w), np.uint8)
    for x0, y0, x1, y1 in PLATE_HOLES:
        hole[y0:y1, x0:x1] = 255
    hole = cv2.dilate(hole, np.ones((5, 5), np.uint8))
    for (x0, y0, x1, y1), m in sprite_masks:
        hole[y0:y1, x0:x1] = np.maximum(hole[y0:y1, x0:x1], cv2.dilate(m, np.ones((3, 3), np.uint8)))
    hole[:HUD_HEIGHT] = 0

    table = table_mask(h, w) > 0
    rows = np.arange(h)[:, None]
    base = (
        poly_mask((h, w), LEG_LEFT) | poly_mask((h, w), LEG_RIGHT) | poly_mask((h, w), RAIL)
    ) > 0
    holes = hole > 0
    near_hole = cv2.dilate(hole, np.ones((11, 11), np.uint8)) > 0

    filled = bgr.copy()
    edge_guard = cv2.dilate(table.astype(np.uint8), np.ones((7, 7), np.uint8)) > 0
    # Reference cards/buttons cast soft shadows a few pixels past their boxes.
    clean = ~cv2.dilate(hole, np.ones((13, 13), np.uint8)).astype(bool)

    # Tabletop: patch-fill from clean tabletop only (never floor, chairs or the front face).
    inner = cv2.erode(table.astype(np.uint8), np.ones((7, 7), np.uint8)) > 0
    face_rows = (rows >= TABLE_FRONT - 28) & (rows <= TABLE_FRONT)
    top_hole = holes & table & ~face_rows
    filled = shiftmap_fill(filled, top_hole, inner & ~face_rows & clean, (30, TABLE_FAR - 4, 730, TABLE_FRONT - 20))
    # Front face of the tabletop: cycle sideways along its own band.
    face_hole = holes & table & face_rows
    sideways = cycle_fill(filled.transpose(1, 0, 2).copy(), face_hole.T, (table & face_rows & clean).T)
    filled[face_hole] = sideways.transpose(1, 0, 2)[face_hole]

    # Floor beside the table (VIEW TABLE / RUN / SET) and under its front edge.
    floor_known = ~edge_guard & ~base & clean
    side_hole = holes & ~table & (rows >= TABLE_FAR) & (rows <= TABLE_FRONT)
    no_chair = np.ones((h, w), bool)
    no_chair[RIGHT_CHAIR[1] : RIGHT_CHAIR[3], RIGHT_CHAIR[0] : RIGHT_CHAIR[2]] = False
    filled = shiftmap_fill(filled, side_hole, floor_known & no_chair, (540, 330, 756, 640))
    under_hole = holes & ~table & ~base & (rows > TABLE_FRONT)
    filled = shiftmap_fill(filled, under_hole, floor_known & (rows > TABLE_FRONT), (0, TABLE_FRONT + 1, 756, 1344))

    # Kitchen backdrop (behind the grandparents and speech bubbles): diffusion inpaint.
    rest = holes & ~table & (rows < TABLE_FAR)
    inpainted = cv2.inpaint(filled, rest.astype(np.uint8) * 255, 7, cv2.INPAINT_TELEA)
    filled[rest] = inpainted[rest]

    # Slightly darker tabletop. The mask follows the reference outline exactly,
    # so there is no second edge.
    dark = filled.astype(np.float32)
    dark[table] *= TABLE_DARKEN
    filled = np.clip(dark, 0, 255).astype(np.uint8)

    paint_base(filled, bgr, hole)
    # The score banner is drawn by the UI. Stretch the first kitchen row upward
    # so the hood, cabinets, and fridge continue off the top of the screen.
    seam = HUD_HEIGHT + 10
    filled[0:seam] = filled[seam]
    return filled


def main() -> None:
    os.makedirs(PREVIEW, exist_ok=True)
    bgr = cv2.imread(SRC)
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    h, w = rgb.shape[:2]

    session = new_session("isnet-general-use")
    layout: dict[str, object] = {"sourceWidth": w, "sourceHeight": h, "sprites": {}}
    sprite_masks = []
    for name, box in GRANDPARENT_BOXES.items():
        m = matte_grandparent(rgb, box, session)
        x0, y0, _, _ = box
        crop = rgb[box[1] : box[3], box[0] : box[2]]
        layout["sprites"][name] = export_rgba(np.dstack([crop, m]), (x0, y0), name)
        sprite_masks.append((box, m))

    m = matte_me(bgr, ME_BOX)
    layout["sprites"]["me"] = export_me(rgb, m)
    layout["meGrips"] = ME_GRIPS
    sprite_masks.append((ME_BOX, m))

    plate = build_plate(bgr, sprite_masks)
    cv2.imwrite(os.path.join(OUT, "bg-plate.png"), plate)
    cv2.imwrite(os.path.join(PREVIEW, "bg-plate-small.png"), cv2.resize(plate, (w // 2, h // 2)))

    with open(LAYOUT_JSON, "w", encoding="utf-8") as f:
        json.dump(layout, f, indent=2)
    print("layout", layout["sprites"], layout["meGrips"])


if __name__ == "__main__":
    main()
