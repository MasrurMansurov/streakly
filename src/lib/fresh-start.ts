import { addDays, weekdayMon0, type ISODate } from "./dates"

/**
 * "A new chapter starts today": on a temporal landmark, offer to bring back the
 * habits that went quiet. People start things after landmarks (Dai, Milkman &
 * Riis 2014), and they also put things off *until* one ("I'll start on
 * Monday", Koo et al. 2020) — so this only ever speaks on the day itself,
 * in the present tense, and never says "start on Monday".
 *
 * Landmarks (the user's logical today): 1 January, the 1st of a month, the day
 * after a break (vacation / sick / rest) ended, a Monday. Mondays come every
 * week and would turn into wallpaper, so a Monday speaks only if nothing was
 * shown in the last two weeks.
 *
 * Quiet: an active habit at least a week old with no check-in in its last 7
 * (daily) or 14 (weekly) non-paused days. Nothing quiet → nothing shown.
 */

export type Landmark = "year" | "month" | "break" | "week"

export type FreshHabit = {
  id: string
  createdOn: ISODate
  /** daily = 7 */
  targetPerWeek: number
  graduated: boolean
}

export type QuietHabit = { id: string; quietDays: number }

const MAX_SHOWN = 3
/** Today loads about half a year of check-ins: beyond that, "months" instead of a made-up number */
export const QUIET_CAP = 180
const WEEK_COOLDOWN = 14

export function landmarkOf(today: ISODate, pauses: readonly { start_date: string; end_date: string }[]): Landmark | null {
  if (today.endsWith("-01-01")) return "year"
  if (today.endsWith("-01")) return "month"
  const yesterday = addDays(today, -1)
  const onBreak = pauses.some((p) => p.start_date <= today && p.end_date >= today)
  if (!onBreak && pauses.some((p) => p.end_date === yesterday)) return "break"
  if (weekdayMon0(today) === 0) return "week"
  return null
}

/** Days since the last check-in, counting only days that weren't paused; null if not quiet. */
export function quietDays(habit: FreshHabit, done: ReadonlySet<ISODate>, paused: ReadonlySet<ISODate>, today: ISODate): number | null {
  if (habit.graduated) return null
  const need = habit.targetPerWeek >= 7 ? 7 : 14
  if (addDays(today, -need) < habit.createdOn) return null // too new to call quiet
  let quiet = 0
  for (let i = 0; i < QUIET_CAP; i++) {
    const day = addDays(today, -i)
    if (done.has(day)) break
    if (day < habit.createdOn) break
    if (!paused.has(day)) quiet++
  }
  return quiet >= need ? quiet : null
}

export type FreshStart = { landmark: Landmark; quiet: QuietHabit[] }

export function freshStart(input: {
  today: ISODate
  habits: readonly FreshHabit[]
  done: ReadonlyMap<string, ReadonlySet<ISODate>>
  paused: ReadonlySet<ISODate>
  pauses: readonly { start_date: string; end_date: string }[]
  /** the last day the card was shown (on this device), if ever */
  lastShown: ISODate | null
}): FreshStart | null {
  const { today, habits, done, paused, pauses, lastShown } = input
  if (paused.has(today)) return null // on a break: not the moment
  const landmark = landmarkOf(today, pauses)
  if (!landmark) return null
  if (landmark === "week" && lastShown && lastShown !== today && lastShown > addDays(today, -WEEK_COOLDOWN)) return null
  const quiet = habits
    .map((h) => ({ id: h.id, quietDays: quietDays(h, done.get(h.id) ?? new Set(), paused, today) }))
    .filter((q): q is QuietHabit => q.quietDays !== null)
    // the most recently quiet first: the easiest to bring back
    .sort((a, b) => a.quietDays - b.quietDays)
    .slice(0, MAX_SHOWN)
  return quiet.length ? { landmark, quiet } : null
}
