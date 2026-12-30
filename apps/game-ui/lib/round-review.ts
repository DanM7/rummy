import { deserializeCard } from "@rummy/card-engine";
import {
  deadwoodCardPoints,
  meldCardPoints,
  orderMeldKeysForDisplay,
  type RoundState,
  type RulesConfig,
  type ValidMeld,
} from "@rummy/rummy-rules";

export type SeatRoundReview = {
  seat: number;
  playsLine: string;
  mathLine: string;
  total: number;
};

/**
 * The match ends once anyone reaches the winning total.
 * If several players cross it in the same hand, the highest score wins.
 */
export function matchWinnerSeat(scores: number[], winningScore: number): number | undefined {
  if (!scores.some((score) => score >= winningScore)) return undefined;
  let winner = 0;
  for (let seat = 1; seat < scores.length; seat++) {
    if ((scores[seat] ?? Number.NEGATIVE_INFINITY) > (scores[winner] ?? Number.NEGATIVE_INFINITY)) {
      winner = seat;
    }
  }
  return winner;
}

function rankOf(cardKey: string): string {
  return deserializeCard(cardKey).rank;
}

function suitLetter(cardKey: string): string {
  return cardKey.slice(-1);
}

function pluralRank(rank: string, count: number): string {
  if (rank === "A") return `${count} As`;
  return `${count} ${rank}s`;
}

function formatRun(keys: string[], rules: RulesConfig): string {
  const ordered = orderMeldKeysForDisplay(keys, rules);
  return `${ordered.map(rankOf).join("")}${suitLetter(ordered[0] ?? "")}`;
}

function formatOwnedPlay(owned: string[], fullMeld: string[], meta: ValidMeld | undefined, rules: RulesConfig): string {
  if (owned.length === fullMeld.length && meta) {
    if (meta.kind === "set") return pluralRank(rankOf(owned[0] ?? ""), owned.length);
    return formatRun(owned, rules);
  }
  if (owned.length >= 3 && meta) {
    if (meta.kind === "set" && owned.every((key) => rankOf(key) === rankOf(owned[0] ?? ""))) {
      return pluralRank(rankOf(owned[0] ?? ""), owned.length);
    }
  }
  return owned.join(" ");
}

function compressPointTerms(points: number[]): string {
  if (points.length === 0) return "0";
  const terms: string[] = [];
  let i = 0;
  while (i < points.length) {
    const value = points[i]!;
    let count = 1;
    while (i + count < points.length && points[i + count] === value) count += 1;
    terms.push(count > 1 ? `${count}x${value}` : `${value}`);
    i += count;
  }
  return terms.join(" + ");
}

function compressPenaltyTerms(points: number[]): string {
  if (points.length === 0) return "";
  const grouped = compressPointTerms(points).replaceAll(" + ", " - ");
  return ` - ${grouped}`;
}

function ownedCardsForSeat(
  round: RoundState,
  seat: number,
  rules: RulesConfig,
): { keys: string[]; full: string[]; meta?: ValidMeld }[] {
  const plays: { keys: string[]; full: string[]; meta?: ValidMeld }[] = [];
  for (const seatKey of Object.keys(round.melds)) {
    const meldSeat = Number(seatKey);
    const groups = round.melds[meldSeat] ?? [];
    const metas = round.meldMetas[meldSeat] ?? [];
    const owners = round.meldOwners?.[meldSeat];
    for (let i = 0; i < groups.length; i++) {
      const raw = groups[i] ?? [];
      const meta = metas[i];
      const full = meta ? orderMeldKeysForDisplay(raw, rules) : raw;
      const cardOwners = owners?.[i];
      const ownerByKey = new Map(raw.map((key, j) => [key, cardOwners?.[j] ?? meldSeat]));
      const keys = full.filter((key) => ownerByKey.get(key) === seat);
      if (keys.length === 0) continue;
      plays.push({ keys, full, meta });
    }
  }
  return plays;
}

export function buildSeatRoundReview(
  round: RoundState,
  seat: number,
  rules: RulesConfig,
): SeatRoundReview {
  const plays = ownedCardsForSeat(round, seat, rules);
  const playLabels: string[] = [];
  const meldPointGroups: number[][] = [];

  for (const play of plays) {
    playLabels.push(formatOwnedPlay(play.keys, play.full, play.meta, rules));
    const meta = play.meta;
    meldPointGroups.push(
      play.keys.map((key) => (meta ? meldCardPoints(key, meta, rules) : deadwoodCardPoints(key, rules))),
    );
  }

  const deadwood = round.hands[seat] ?? [];
  const deadwoodPoints = deadwood.map((key) => deadwoodCardPoints(key, rules));
  const earned = meldPointGroups.flat().reduce((sum, n) => sum + n, 0);
  const penalty = deadwoodPoints.reduce((sum, n) => sum + n, 0);
  const total = earned - penalty;

  const playsLine =
    playLabels.length === 0 && deadwood.length === 0
      ? "no plays"
      : [
          playLabels.join(" + ") || "no melds",
          deadwood.length > 0 ? `held ${deadwood.join(" ")}` : null,
        ]
          .filter(Boolean)
          .join(" · ");

  const meldMath = meldPointGroups.map(compressPointTerms).filter((term) => term !== "0");
  const positive = meldMath.length > 0 ? meldMath.join(" + ") : "0";
  const mathLine = `${positive}${compressPenaltyTerms(deadwoodPoints)} = ${total}`;

  return { seat, playsLine, mathLine, total };
}

export function buildRoundReview(
  round: RoundState,
  rules: RulesConfig,
  seatCount: number,
): SeatRoundReview[] {
  return Array.from({ length: seatCount }, (_, seat) => buildSeatRoundReview(round, seat, rules));
}

/** Split a math line so the final total can be bolded in the modal. */
export function splitMathTotal(mathLine: string): { expression: string; total: string } {
  const ix = mathLine.lastIndexOf(" = ");
  if (ix === -1) return { expression: mathLine, total: "" };
  return { expression: mathLine.slice(0, ix + 3), total: mathLine.slice(ix + 3) };
}

export type PadTabLine = {
  text: string;
  ruled: boolean;
};

/** Running pad: first score, then each later round added under the new total. */
export function padRunningTab(roundScores: number[]): PadTabLine[] {
  if (roundScores.length === 0) return [];
  const lines: PadTabLine[] = [{ text: String(roundScores[0]), ruled: false }];
  let running = roundScores[0] ?? 0;
  for (let i = 1; i < roundScores.length; i++) {
    const add = roundScores[i] ?? 0;
    running += add;
    lines.push({ text: add < 0 ? String(add) : `+${add}`, ruled: false });
    lines.push({ text: String(running), ruled: true });
  }
  return lines;
}

const ROUND_SCORED = /^Round scored:\s*(.+)$/;

/** Every finished round's score by seat, oldest first, from the match log. */
export function roundScoresFromLog(log: string[], seatCount: number): number[][] {
  const rounds: number[][] = [];
  for (const line of log) {
    const match = ROUND_SCORED.exec(line);
    if (!match) continue;
    const scores = match[1].split(",").map((part) => Number(part.trim()));
    if (scores.length !== seatCount || scores.some((score) => !Number.isFinite(score))) continue;
    rounds.push(scores);
  }
  return rounds;
}

/** Use the match log when it has round scores, otherwise rebuild a short tab from the current review. */
export function roundScoreHistory(
  log: string[],
  seats: SeatRoundReview[],
  totals: number[],
): number[][] {
  const fromLog = roundScoresFromLog(log, totals.length);
  if (fromLog.length > 0) return fromLog;
  if (seats.length === 0) return [];
  const thisRound = totals.map((_, seat) => seats.find((row) => row.seat === seat)?.total ?? 0);
  const previous = totals.map((total, seat) => total - (thisRound[seat] ?? 0));
  if (previous.every((score) => score === 0)) return [thisRound];
  return [previous, thisRound];
}

/** Column header letter, such as D, S, or J. */
export function padColumnHeader(name: string): string {
  const letter = name.trim().charAt(0);
  return letter ? letter.toUpperCase() : "?";
}
