import {
  meldRowWidth,
  packSeatMeldColumns,
  placePlayerMeldGroups,
  type PlacedMeldGroup,
  type SeatMeldGrow,
} from "./meld-placement";

export type SourceBox = readonly [x0: number, y0: number, x1: number, y1: number];

export const SCREEN_PAD = 8;
export const SEAT_MELD_CARD = 61;
export const TABLE_MELD_CARD = 64;
export const HAND_CARD_WIDTH = 100;
export const HAND_CARD_HEIGHT = HAND_CARD_WIDTH * 1.4;
export const HAND_SELECT_LIFT = 34;
export const ACTION_BTN_HEIGHT = 58;
export const ACTION_BTN_HAND_GAP = 8;
export const TABLE_BTN_GAP = 12;
export const DRAW_ROW_GAP = 8;

export function shiftBoxY(box: SourceBox, dy: number): SourceBox {
  return [box[0], box[1] + dy, box[2], box[3] + dy];
}

/** Highest point a selected hand card reaches after it lifts. */
export function selectedHandTop(handTop: number): number {
  return handTop - HAND_SELECT_LIFT;
}

/** Drop the action buttons until they sit just above a selected hand card. */
export function actionButtonTop(handTop: number): number {
  return selectedHandTop(handTop) - ACTION_BTN_HAND_GAP - ACTION_BTN_HEIGHT;
}

export function layoutSeatMelds(
  melds: string[][],
  box: SourceBox,
  grow: SeatMeldGrow,
  sourceWidth: number,
): { cardWidth: number; placed: PlacedMeldGroup[]; bottom: number } {
  let cardWidth = SEAT_MELD_CARD;
  const layout = (width: number) =>
    packSeatMeldColumns(
      melds.map((keys) => ({ keys, width: meldRowWidth(keys, width, sourceWidth) })),
      width * 1.4,
      grow,
    );
  let placed = layout(cardWidth);
  const onScreen = () =>
    placed.every((group) => {
      const left = box[0] + group.x;
      const right = left + group.width;
      return left >= SCREEN_PAD && right <= sourceWidth - SCREEN_PAD;
    });
  while (!onScreen() && cardWidth > 28) {
    cardWidth -= 2;
    placed = layout(cardWidth);
  }
  const cardHeight = cardWidth * 1.4;
  const bottom =
    placed.length === 0 ? box[1] : box[1] + Math.max(...placed.map((group) => group.y + cardHeight));
  return { cardWidth, placed, bottom };
}

export function layoutPlayerMelds(
  melds: string[][],
  area: SourceBox,
): { cardWidth: number; placed: PlacedMeldGroup[]; top: number; bottom: number } {
  const areaWidth = area[2] - area[0];
  const areaHeight = area[3] - area[1];
  let cardWidth = TABLE_MELD_CARD;
  const layout = (width: number) =>
    placePlayerMeldGroups(
      melds.map((keys) => ({ keys, width: meldRowWidth(keys, width, areaWidth) })),
      areaWidth,
      areaHeight,
      width * 1.4,
    );
  let placed = layout(cardWidth);
  const usedRows = () => new Set(placed.map((group) => group.y)).size;
  const overflows = () => {
    const rows = usedRows();
    const cardHeight = cardWidth * 1.4;
    return (
      rows > 2 ||
      rows * cardHeight > areaHeight ||
      placed.some((group) => group.x < 0 || group.x + group.width > areaWidth)
    );
  };
  while (overflows() && cardWidth > 28) {
    cardWidth -= 2;
    placed = layout(cardWidth);
  }
  const cardHeight = cardWidth * 1.4;
  if (placed.length === 0) {
    return { cardWidth, placed, top: area[3], bottom: area[3] };
  }
  return {
    cardWidth,
    placed,
    top: area[1] + Math.min(...placed.map((group) => group.y)),
    bottom: area[1] + Math.max(...placed.map((group) => group.y + cardHeight)),
  };
}

/**
 * Slide the DRAW / discard / VIEW TABLE row down when opponent melds cover it
 * and the player still has open table below.
 */
export function computeDrawRowShift({
  opponentBottom,
  discardTop,
  discardBottom,
  playerTop,
  gap = DRAW_ROW_GAP,
}: {
  opponentBottom: number;
  discardTop: number;
  discardBottom: number;
  playerTop: number;
  gap?: number;
}): number {
  const overlap = opponentBottom + gap - discardTop;
  if (overlap <= 0) return 0;
  const room = playerTop - gap - discardBottom;
  if (room <= 0) return 0;
  return Math.min(overlap, room);
}
