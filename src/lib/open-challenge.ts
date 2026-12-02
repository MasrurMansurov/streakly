import { diffDays, type ISODate } from "./dates"

/**
 * Open challenges: one public link, anyone with an account joins with one of
 * their own daily habits. Made by a migration, owned by nobody (see
 * supabase/migrations/20261201000000_public_challenge.sql).
 *
 * The rule is the product's own: a missed day happens — missing two in a row
 * is what the challenge is about. Days are counted, the board is ranked by them.
 */

/** The one running now. Its title and rules live in the dictionary under this slug. */
export const OPEN_CHALLENGE = "january-2027"
export const OPEN_CHALLENGES = [OPEN_CHALLENGE] as const
export type OpenChallengeSlug = (typeof OPEN_CHALLENGES)[number]
export const isOpenChallenge = (slug: string): slug is OpenChallengeSlug => (OPEN_CHALLENGES as readonly string[]).includes(slug)

/** People hear about it from a month before the start until it ends. */
const ANNOUNCE_DAYS = 31

export type BoardRow = {
  place: number
  /** public profiles only; null → "a member" */
  name: string | null
  days: number
  missedTwice: boolean
  isMe: boolean
}

export type OpenBoard = {
  start: ISODate
  end: ISODate
  members: number
  /** top 20, plus my own row if I'm further down */
  board: BoardRow[]
  me: BoardRow | null
  phase: "upcoming" | "active" | "finished"
  /** upcoming: days until the start; active: days left including today */
  daysTo: number
  totalDays: number
}

type RawRow = { place: number; name: string | null; days: number; missed_twice: boolean; is_me: boolean }
type Raw = { start_date: string; end_date: string; members: number; board: RawRow[] } | null

export function parseBoard(raw: unknown, today: ISODate): OpenBoard | null {
  const r = raw as Raw
  if (!r || typeof r !== "object" || !Array.isArray(r.board)) return null
  const start = r.start_date as ISODate
  const end = r.end_date as ISODate
  const board = r.board.map((x) => ({ place: x.place, name: x.name, days: x.days, missedTwice: x.missed_twice, isMe: x.is_me }))
  return { members: r.members, board, me: board.find((x) => x.isMe) ?? null, ...timing(start, end, today) }
}

/** Where today is relative to the dates. */
export function timing(start: ISODate, end: ISODate, today: ISODate): Pick<OpenBoard, "start" | "end" | "phase" | "daysTo" | "totalDays"> {
  const phase = today < start ? "upcoming" : today > end ? "finished" : "active"
  return {
    start,
    end,
    phase,
    daysTo: phase === "upcoming" ? diffDays(today, start) : phase === "active" ? diffDays(today, end) + 1 : 0,
    totalDays: diffDays(start, end) + 1,
  }
}

/** The dashboard line: dates and my own count only (the ranked board is the challenge page's job). */
export type OpenLine = ReturnType<typeof timing> & { joined: boolean; days: number }

/** Is it worth a line on the dashboard today? A month before the start until the end. */
export function isAnnounced(board: Pick<OpenBoard, "start" | "end">, today: ISODate): boolean {
  return diffDays(today, board.start) <= ANNOUNCE_DAYS && today <= board.end
}
