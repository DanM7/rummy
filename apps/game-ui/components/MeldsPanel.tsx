import type { RulesConfig } from "@rummy/rummy-rules";
import { compareRanks, deserializeCard } from "@rummy/card-engine";
import type { MeldDisplayRow } from "@/lib/table-meld-mock";
import { meldCanonical } from "@/lib/table-meld-mock";
import { MeldCardGroup } from "@/components/MeldCardGroup";

type Props = {
  rows: MeldDisplayRow[];
  rules: RulesConfig;
};

const SEAT_FRAME: Record<number, string> = {
  0: "border-emerald-600 bg-emerald-50/95",
  1: "border-blue-600 bg-blue-50/95",
  2: "border-red-600 bg-red-50/95",
  3: "border-amber-600 bg-amber-50/95",
};

const SUIT_ORDER: Record<string, number> = {
  clubs: 0,
  diamonds: 1,
  hearts: 2,
  spades: 3,
};

/** Rank-major compare (2 lowest, K highest); suits clubs → spades as tiebreak. */
function compareRankMajor(a: string, b: string): number {
  const ca = deserializeCard(a);
  const cb = deserializeCard(b);
  const rd = compareRanks(ca.rank, cb.rank);
  if (rd !== 0) return rd;
  return SUIT_ORDER[ca.suit] - SUIT_ORDER[cb.suit];
}

/** Lowest card in the group: minimum by rank, then suit. */
function lowestCardInGroup(keys: string[]): string {
  let best = keys[0] ?? "";
  for (const k of keys) {
    if (compareRankMajor(k, best) < 0) best = k;
  }
  return best;
}

type MeldPart = { seat: number; keys: string[] };

function buildChainUnits(rows: MeldDisplayRow[]): MeldPart[][] {
  const byAttach = new Map<string, MeldDisplayRow[]>();
  const roots: MeldDisplayRow[] = [];

  for (const row of rows) {
    if (row.attachToCanonical) {
      const list = byAttach.get(row.attachToCanonical) ?? [];
      list.push(row);
      byAttach.set(row.attachToCanonical, list);
    } else {
      roots.push(row);
    }
  }

  const units: MeldPart[][] = [];

  for (const root of roots) {
    const sig = meldCanonical(root.keys);
    const attached = byAttach.get(sig) ?? [];
    const parts: MeldPart[] = [{ seat: root.seat, keys: root.keys }];
    const sortedAttach = [...attached].sort((a, b) =>
      compareRankMajor(lowestCardInGroup(a.keys), lowestCardInGroup(b.keys)),
    );
    for (const row of sortedAttach) {
      parts.push({ seat: row.seat, keys: row.keys });
    }
    units.push(parts);
    byAttach.delete(sig);
  }

  for (const list of byAttach.values()) {
    for (const row of list) {
      units.push([{ seat: row.seat, keys: row.keys }]);
    }
  }

  units.sort((a, b) => {
    const ka = lowestAcrossParts(a);
    const kb = lowestAcrossParts(b);
    return compareRankMajor(ka, kb);
  });

  return units;
}

function lowestAcrossParts(parts: MeldPart[]): string {
  let best = lowestCardInGroup(parts[0].keys);
  for (let i = 1; i < parts.length; i++) {
    const k = lowestCardInGroup(parts[i].keys);
    if (compareRankMajor(k, best) < 0) best = k;
  }
  return best;
}

export function MeldsPanel({ rows, rules }: Props) {
  const units = buildChainUnits(rows);
  const fragmentCount = units.reduce((n, u) => n + u.length, 0);

  return (
    <div className="shrink-0 rounded-2xl border-2 border-blue-200/90 bg-white/95 shadow-inner shadow-blue-100/60">
      <div className="flex shrink-0 items-center justify-between border-b border-blue-100 px-2.5 py-1.5">
        <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-blue-800">Melds</p>
        <span className="text-[10px] text-blue-600">{fragmentCount} group{fragmentCount === 1 ? "" : "s"}</span>
      </div>
      <div className="flex flex-wrap content-end items-end gap-x-1 gap-y-1 p-1">
        {fragmentCount === 0 ? (
          <p className="w-full py-3 text-center text-xs text-blue-600">No melds on the table yet.</p>
        ) : (
          units.map((parts, ui) => (
            <div key={`unit-${ui}-${parts.map((p) => p.keys.join()).join("+")}`} className="inline-flex max-w-full items-end gap-px">
              {parts.map((part, pi) => (
                <div
                  key={`${part.seat}-${ui}-${pi}-${part.keys.join("|")}`}
                  className={[
                    "inline-flex shrink-0 rounded-md border-2 p-px",
                    SEAT_FRAME[part.seat] ?? "border-slate-400 bg-slate-50",
                  ].join(" ")}
                >
                  <MeldCardGroup keys={part.keys} rules={rules} compact />
                </div>
              ))}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
