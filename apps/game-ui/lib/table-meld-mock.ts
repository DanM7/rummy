/** Prototype table melds for layout mockups; merged with live `round.melds` in the UI. */
export type MeldDisplayRow = {
  seat: number;
  keys: string[];
  /** Canonical parent meld (`[...keys].sort().join('|')`) so this group renders flush beside it. */
  attachToCanonical?: string;
};

export function meldCanonical(keys: string[]): string {
  return [...keys].sort().join("|");
}

export const STATIC_TABLE_MELD_ROWS: MeldDisplayRow[] = [
  { seat: 1, keys: ["7C", "7D", "7H"] },
  { seat: 1, keys: ["2H", "3H", "4H"] },
  { seat: 2, keys: ["10C", "10D", "10H"] },
  { seat: 2, keys: ["QC", "QD", "QH"] },
  { seat: 2, keys: ["7S"], attachToCanonical: meldCanonical(["7C", "7D", "7H"]) },
  { seat: 0, keys: ["5C", "6C", "7C"] },
  { seat: 0, keys: ["8C", "8D", "8H"] },
  { seat: 0, keys: ["JC", "JD", "JH"] },
];

export function rowsFromMeldsRecord(
  melds: Record<number, string[][]>,
  seatCount: number,
): MeldDisplayRow[] {
  const rows: MeldDisplayRow[] = [];
  const n = Math.max(1, Math.floor(seatCount));
  for (let seat = 0; seat < n; seat++) {
    for (const keys of melds[seat] ?? []) {
      if (keys.length > 0) rows.push({ seat, keys });
    }
  }
  return rows;
}
