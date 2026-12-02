import { describe, expect, it } from "vitest"

import { addDays, type ISODate } from "./dates"
import { freshStart, landmarkOf, quietDays, type FreshHabit } from "./fresh-start"

const MONDAY = "2026-12-07" as ISODate
const daily = (id: string, createdOn = "2026-09-01"): FreshHabit => ({ id, createdOn, targetPerWeek: 7, graduated: false })
const days = (from: ISODate, n: number) => new Set(Array.from({ length: n }, (_, i) => addDays(from, i)))
const none = new Set<ISODate>()

describe("landmarks", () => {
  it("year, month, Monday — the most specific wins", () => {
    expect(landmarkOf("2027-01-01", [])).toBe("year")
    expect(landmarkOf("2027-02-01", [])).toBe("month") // also a Monday
    expect(landmarkOf(MONDAY, [])).toBe("week")
    expect(landmarkOf("2026-12-08", [])).toBeNull()
  })

  it("the day after a break ends, not during it", () => {
    const pauses = [{ start_date: "2026-12-01", end_date: "2026-12-08" }]
    expect(landmarkOf("2026-12-09", pauses)).toBe("break")
    expect(landmarkOf("2026-12-08", pauses)).toBeNull()
  })
})

describe("quiet habits", () => {
  it("a daily habit is quiet after 7 days without a check-in", () => {
    const h = daily("a")
    expect(quietDays(h, new Set([addDays(MONDAY, -7)]), none, MONDAY)).toBe(7)
    expect(quietDays(h, new Set([addDays(MONDAY, -6)]), none, MONDAY)).toBeNull()
    expect(quietDays(h, new Set([MONDAY]), none, MONDAY)).toBeNull() // already back today
  })

  it("paused days don't make a habit quiet", () => {
    const h = daily("a")
    const done = new Set([addDays(MONDAY, -10)])
    expect(quietDays(h, done, days(addDays(MONDAY, -9), 5), MONDAY)).toBeNull() // 10 days, 5 of them a break
    expect(quietDays(h, done, none, MONDAY)).toBe(10)
  })

  it("weekly habits get two weeks; new and autopilot habits are left alone", () => {
    expect(quietDays({ ...daily("w"), targetPerWeek: 3 }, new Set([addDays(MONDAY, -10)]), none, MONDAY)).toBeNull()
    expect(quietDays(daily("n", addDays(MONDAY, -3)), none, none, MONDAY)).toBeNull()
    expect(quietDays({ ...daily("g"), graduated: true }, none, none, MONDAY)).toBeNull()
  })
})

describe("freshStart", () => {
  const habits = [daily("recent"), daily("long"), daily("fine")]
  const done = new Map([
    ["recent", new Set([addDays(MONDAY, -8)])],
    ["long", new Set([addDays(MONDAY, -40)])],
    ["fine", new Set([addDays(MONDAY, -1)])],
  ])
  const base = { today: MONDAY, habits, done, paused: none, pauses: [], lastShown: null }

  it("lists quiet habits, the most recently quiet first", () => {
    expect(freshStart(base)).toEqual({
      landmark: "week",
      quiet: [
        { id: "recent", quietDays: 8 },
        { id: "long", quietDays: 40 },
      ],
    })
  })

  it("nothing quiet → nothing to say", () => {
    expect(freshStart({ ...base, habits: [daily("fine")] })).toBeNull()
  })

  it("Mondays at most every two weeks; the same day keeps showing; months always", () => {
    expect(freshStart({ ...base, lastShown: addDays(MONDAY, -7) })).toBeNull()
    expect(freshStart({ ...base, lastShown: addDays(MONDAY, -14) })).not.toBeNull()
    expect(freshStart({ ...base, lastShown: MONDAY })).not.toBeNull()
    expect(freshStart({ ...base, today: "2027-01-01", lastShown: "2026-12-28" })?.landmark).toBe("year")
  })

  it("never on a break", () => {
    expect(freshStart({ ...base, paused: new Set([MONDAY]) })).toBeNull()
  })
})

describe("long silence", () => {
  it("stops counting at the edge of the loaded history", () => {
    expect(quietDays(daily("old", "2025-01-01"), none, none, MONDAY)).toBe(180)
  })
})
