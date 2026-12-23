/** Baseline “house” scores on seat name cards; engine cumulative scores are added. */
export const OPPONENT_SCORE_DISPLAY_BASE: Record<number, number> = {
  0: 160,
  1: 185,
  2: 205,
  3: 172,
};

export function opponentScoreForDisplay(seat: number, engineScore: number): number {
  const base = OPPONENT_SCORE_DISPLAY_BASE[seat] ?? 0;
  return base + engineScore;
}
