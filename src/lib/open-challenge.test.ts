import { describe, expect, it } from "vitest"

import type { ISODate } from "./dates"
import { isAnnounced, isOpenChallenge, parseBoard } from "./open-challenge"

const raw = (board: unknown[] = []) => ({ start_date: "2027-01-01", end_date: "2027-01-31", members: board.length, board })
const row = (place: number, days: number, isMe = false) => ({ place, name: null, days, missed_twice: false, is_me: isMe })

describe("open challenge", () => {
  it("phases and day counts around the dates", () => {
    expect(parseBoard(raw(), "2026-12-01" as ISODate)).toMatchObject({ phase: "upcoming", daysTo: 31, totalDays: 31 })
    expect(parseBoard(raw(), "2026-12-31" as ISODate)).toMatchObject({ phase: "upcoming", daysTo: 1 })
    expect(parseBoard(raw(), "2027-01-01" as ISODate)).toMatchObject({ phase: "active", daysTo: 31 })
    expect(parseBoard(raw(), "2027-01-31" as ISODate)).toMatchObject({ phase: "active", daysTo: 1 })
    expect(parseBoard(raw(), "2027-02-01" as ISODate)).toMatchObject({ phase: "finished", daysTo: 0 })
  })

  it("finds my own row, also below the top 20", () => {
    const b = parseBoard(raw([row(1, 12), row(2, 11), row(37, 3, true)]), "2027-01-15" as ISODate)!
    expect(b.me).toMatchObject({ place: 37, days: 3, isMe: true })
    expect(parseBoard(raw([row(1, 12)]), "2027-01-15" as ISODate)!.me).toBeNull()
  })

  it("an unknown slug (null from the database) is no board", () => {
    expect(parseBoard(null, "2027-01-15" as ISODate)).toBeNull()
  })

  it("is announced on Today from a month before the start until the last day", () => {
    const dates = { start: "2027-01-01" as ISODate, end: "2027-01-31" as ISODate }
    expect(isAnnounced(dates, "2026-11-30" as ISODate)).toBe(false)
    expect(isAnnounced(dates, "2026-12-01" as ISODate)).toBe(true)
    expect(isAnnounced(dates, "2027-01-31" as ISODate)).toBe(true)
    expect(isAnnounced(dates, "2027-02-01" as ISODate)).toBe(false)
  })

  it("only known slugs", () => {
    expect(isOpenChallenge("january-2027")).toBe(true)
    expect(isOpenChallenge("../etc")).toBe(false)
  })
})
