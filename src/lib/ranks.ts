/**
 * Ranks for the leaderboard (score over the last 30 days: check-ins + 2 × active days).
 * A user with one daily habit done every day scores 90; four such habits — 180.
 */
export const RANKS = [
  { key: "newcomer", min: 0, text: "text-muted-foreground", dot: "bg-habit-slate" },
  { key: "apprentice", min: 20, text: "text-habit-emerald-ink", dot: "bg-habit-emerald" },
  { key: "practitioner", min: 50, text: "text-habit-sky-ink", dot: "bg-habit-sky" },
  { key: "expert", min: 90, text: "text-habit-violet-ink", dot: "bg-habit-violet" },
  { key: "master", min: 140, text: "text-habit-amber-ink", dot: "bg-habit-amber" },
  { key: "grandmaster", min: 200, text: "text-habit-rose-ink", dot: "bg-habit-rose" },
  { key: "legend", min: 280, text: "text-foreground", dot: "bg-foreground" },
] as const

export type Rank = (typeof RANKS)[number]
export type RankKey = Rank["key"]

export function rankFor(score: number): Rank {
  let rank: Rank = RANKS[0]
  for (const r of RANKS) if (score >= r.min) rank = r
  return rank
}

/** The next rank and how many points are missing (null at the top). */
export function nextRank(score: number): { rank: Rank; missing: number } | null {
  const next = RANKS.find((r) => r.min > score)
  return next ? { rank: next, missing: next.min - score } : null
}
