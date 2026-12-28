export type PlacedMeldGroup = {
  keys: string[];
  x: number;
  y: number;
  width: number;
};

/**
 * Fill order for a row: center, then left, then right, then farther left/right.
 * Matches 1, 2, 3, 4, 5… as groups are laid.
 */
export function centerOutSlotOrder(count: number): number[] {
  if (count <= 0) return [];
  const order = [0];
  for (let step = 1; order.length < count; step++) {
    order.push(-step);
    if (order.length < count) order.push(step);
  }
  return order;
}

function rowWidth(widths: number[], gap: number): number {
  if (widths.length === 0) return 0;
  return widths.reduce((sum, width) => sum + width, 0) + gap * (widths.length - 1);
}

/** Sets keep enough of each card visible to read the suit. */
export const SET_MELD_STEP = 0.52;
/** Runs show only the top-left rank and suit of each covered card. */
export const RUN_MELD_STEP = 0.38;

export function isRankSet(keys: string[]): boolean {
  if (keys.length === 0) return false;
  const rank = keys[0]!.slice(0, -1);
  return keys.every((key) => key.slice(0, -1) === rank);
}

export function meldOverlapRatio(keys: string[]): number {
  return isRankSet(keys) ? SET_MELD_STEP : RUN_MELD_STEP;
}

/** Width of one overlapping meld row, tightened to `maxWidth` when needed. */
export function meldRowWidth(keys: string[], cardWidth: number, maxWidth: number): number {
  const cardCount = keys.length;
  if (cardCount <= 1) return cardWidth;
  const preferred = cardWidth * meldOverlapRatio(keys);
  const step = Math.min(preferred, Math.max(0, (maxWidth - cardWidth) / (cardCount - 1)));
  return cardWidth + step * (cardCount - 1);
}

/**
 * Place meld groups on the row closest to the player first.
 * The first group sits centered; later groups alternate left, then right.
 * A second row is used only when the near row cannot fit another group.
 */
export function placePlayerMeldGroups(
  groups: { keys: string[]; width: number }[],
  areaWidth: number,
  areaHeight: number,
  cardHeight: number,
  gap = 14,
): PlacedMeldGroup[] {
  if (groups.length === 0) return [];

  const rows: { keys: string[]; width: number }[][] = [[]];
  for (const group of groups) {
    const current = rows[rows.length - 1]!;
    const nextWidth = rowWidth(
      [...current.map((item) => item.width), group.width],
      gap,
    );
    if (current.length > 0 && nextWidth > areaWidth && rows.length < 2) {
      rows.push([group]);
    } else {
      current.push(group);
    }
  }

  const placed: PlacedMeldGroup[] = [];
  const rowCount = rows.length;
  rows.forEach((row, rowIndex) => {
    const slots = centerOutSlotOrder(row.length);
    const bySlot = new Map<number, { keys: string[]; width: number }>();
    row.forEach((group, i) => {
      bySlot.set(slots[i]!, group);
    });
    const orderedSlots = [...bySlot.keys()].sort((a, b) => a - b);
    const widths = orderedSlots.map((slot) => bySlot.get(slot)!.width);
    const total = rowWidth(widths, gap);
    let x = (areaWidth - total) / 2;
    const y =
      rowCount === 1
        ? areaHeight - cardHeight
        : rowIndex === 0
          ? areaHeight - cardHeight
          : 0;
    for (const slot of orderedSlots) {
      const group = bySlot.get(slot)!;
      placed.push({ keys: group.keys, x, y, width: group.width });
      x += group.width + gap;
    }
  });

  return placed;
}

export type SeatMeldGrow = "left" | "right";

/**
 * Opponent melds fill two columns before wrapping to the next row.
 * Shirley grows left off the table; Jim grows right off the table.
 */
export function packSeatMeldColumns(
  groups: { keys: string[]; width: number }[],
  cardHeight: number,
  grow: SeatMeldGrow,
  gap = 10,
  columns = 2,
): PlacedMeldGroup[] {
  return groups.map((group, index) => {
    const col = index % columns;
    const row = Math.floor(index / columns);
    const y = row * (cardHeight + gap);
    if (grow === "right") {
      const x =
        col === 0
          ? 0
          : groups
              .filter((_, i) => i < index && Math.floor(i / columns) === row)
              .reduce((sum, item) => sum + item.width + gap, 0);
      return { keys: group.keys, x, y, width: group.width };
    }
    if (col === 0) {
      return { keys: group.keys, x: 0, y, width: group.width };
    }
    return { keys: group.keys, x: -(group.width + gap), y, width: group.width };
  });
}
