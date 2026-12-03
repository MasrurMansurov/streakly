import { describe, expect, it } from "vitest"

import { addDays, type ISODate } from "./dates"
import { ALL_PROTOCOLS, analyze, anyProtocol, assignment, blocks, conditionOn, isRolling, labLine, pairs, PHONE_NIGHT, revealOpen, ROLLING_PROTOCOLS, seasonFor } from "./lab"
import { seededRandom } from "./stats"

const P = PHONE_NIGHT
type Ratings = Map<ISODate, { mood: number | null; energy: number | null }>

/** A simulated season: energy on the morning after each night = base + effect on B nights + weekday + noise, rounded to 1–5. */
function season(seed: string, effect: number, opts: { missing?: number; joinedOn?: ISODate; world?: string } = {}): Ratings {
  const conditions = assignment(P, seed)
  const random = seededRandom(`world:${opts.world ?? seed}`)
  const ratings: Ratings = new Map()
  conditions.forEach((c, night) => {
    const morning = addDays(P.start, night + 1)
    if (random() < (opts.missing ?? 0)) return
    // a weekend lift, so the calendar is not neutral
    const weekend = [6, 0].includes(new Date(`${morning}T00:00:00Z`).getUTCDay()) ? 0.4 : 0
    const noise = (random() + random() + random() - 1.5) * 1.6
    const v = Math.round(3 + weekend + (c === "B" ? effect : 0) + noise)
    ratings.set(morning, { mood: null, energy: Math.min(5, Math.max(1, v)) })
  })
  return ratings
}

const AFTER = "2027-02-02" as ISODate

describe("assignment", () => {
  it("31 nights in 16 blocks of two (the last is one night), balanced 8/8, blocks kept together", () => {
    const bs = blocks(P)
    expect(bs).toHaveLength(16)
    expect(bs.at(-1)).toEqual([30])
    for (const seed of ["a", "b", "c", "d"]) {
      const nights = assignment(P, seed)
      expect(nights).toHaveLength(31)
      const perBlock = bs.map((b) => nights[b[0]])
      expect(bs.every((b) => b.every((n) => nights[n] === nights[b[0]]))).toBe(true)
      expect(perBlock.filter((c) => c === "B")).toHaveLength(8)
    }
  })

  it("is deterministic per seed and differs between seeds", () => {
    expect(assignment(P, "x")).toEqual(assignment(P, "x"))
    const layouts = new Set(["s1", "s2", "s3", "s4", "s5"].map((s) => assignment(P, s).join("")))
    expect(layouts.size).toBeGreaterThan(1)
  })

  it("tonight's condition: only inside the season and from the join day", () => {
    expect(conditionOn(P, "x", "2026-12-20", "2026-12-31")).toBeNull()
    expect(conditionOn(P, "x", "2026-12-20", "2027-01-01")).toMatchObject({ night: 1, total: 31 })
    expect(conditionOn(P, "x", "2027-01-05", "2027-01-03")).toBeNull()
    expect(conditionOn(P, "x", "2026-12-20", "2027-02-01")).toBeNull()
  })
})

describe("pairing", () => {
  it("a night is read on the next morning; unrated mornings and the future drop out", () => {
    const ratings: Ratings = new Map([
      ["2027-01-02", { mood: null, energy: 4 }],
      ["2027-01-04", { mood: 5, energy: null }], // energy not rated
    ])
    const ps = pairs(P, "x", "2026-12-20", ratings, "2027-01-10")
    expect(ps).toHaveLength(1)
    expect(ps[0]).toMatchObject({ night: 0, value: 4, condition: assignment(P, "x")[0] })
  })

  it("nights before joining are not part of the experiment", () => {
    const ratings = season("late", 0)
    const all = pairs(P, "late", "2026-12-20", ratings, AFTER)
    const late = pairs(P, "late", "2027-01-08", ratings, AFTER)
    expect(all.length - late.length).toBe(7)
    expect(late.every((x) => x.night >= 7)).toBe(true)
  })
})

describe("analysis — honesty", () => {
  it("no effect: a 'clear' verdict for at most ~10% of people (the nominal rate)", () => {
    let clear = 0
    const N = 200
    for (let i = 0; i < N; i++) {
      const seed = `null-${i}`
      const r = analyze(P, seed, pairs(P, seed, "2026-12-20", season(seed, 0), AFTER), { rounds: 399 })
      if (r.level === "clear") clear++
    }
    expect(clear / N).toBeLessThanOrEqual(0.14)
  }, 60_000)

  it("a real +1 point of energy is usually found, in the right direction", () => {
    let found = 0
    const N = 60
    for (let i = 0; i < N; i++) {
      const seed = `real-${i}`
      const r = analyze(P, seed, pairs(P, seed, "2026-12-20", season(seed, 1), AFTER), { rounds: 399 })
      if (r.level === "clear" && r.diff > 0) found++
    }
    expect(found / N).toBeGreaterThanOrEqual(0.7)
  }, 60_000)

  it("the interval contains the estimate and is honest about its width", () => {
    const r = analyze(P, "w", pairs(P, "w", "2026-12-20", season("w", 1), AFTER), { rounds: 399 })
    if (r.level === "notEnough") throw new Error("expected data")
    expect(r.interval[0]).toBeLessThanOrEqual(r.diff)
    expect(r.interval[1]).toBeGreaterThanOrEqual(r.diff)
    expect(r.interval[1] - r.interval[0]).toBeGreaterThan(0.3) // a month can't be precise
  })

  it("few rated mornings → not enough; many missing → still valid, just wider", () => {
    const sparse = analyze(P, "m", pairs(P, "m", "2026-12-20", season("m", 0, { missing: 0.8 }), AFTER))
    expect(sparse.level).toBe("notEnough")
    const holes = analyze(P, "h", pairs(P, "h", "2026-12-20", season("h", 0, { missing: 0.3 }), AFTER), { rounds: 399 })
    expect(["early", "same", "unclear", "clear"]).toContain(holes.level)
  })

  it("is deterministic: the same data gives the same result", () => {
    const data = pairs(P, "d", "2026-12-20", season("d", 0.5), AFTER)
    expect(analyze(P, "d", data, { rounds: 299 })).toEqual(analyze(P, "d", data, { rounds: 299 }))
  })
})

describe("the sealed envelope", () => {
  it("opens on 2 February, or on 1 February once that morning is rated", () => {
    const none: Ratings = new Map()
    const rated: Ratings = new Map([["2027-02-01", { mood: null, energy: 3 }]])
    expect(revealOpen(P, none, "2027-01-31")).toBe(false)
    expect(revealOpen(P, none, "2027-02-01")).toBe(false)
    expect(revealOpen(P, rated, "2027-02-01")).toBe(true)
    expect(revealOpen(P, none, "2027-02-02")).toBe(true)
  })
})

describe("the Today line", () => {
  const me = (over: Partial<{ followed: Map<ISODate, boolean>; ratings: Ratings }> = {}) => ({
    seed: "line",
    joinedOn: "2026-12-10" as ISODate,
    followed: over.followed ?? new Map<ISODate, boolean>(),
    ratings: over.ratings ?? new Map(),
  })

  it("invites from a month before the start until joining closes; nothing after", () => {
    expect(labLine(P, "2026-11-30", null)).toBeNull()
    expect(labLine(P, "2026-12-02", null)).toEqual({ kind: "invite", slug: "phone-night" })
    expect(labLine(P, "2027-01-10", null)?.kind).toBe("invite")
    expect(labLine(P, "2027-01-11", null)).toBeNull()
  })

  it("before the start: days to go", () => {
    expect(labLine(P, "2026-12-30", me())).toEqual({ kind: "upcoming", slug: "phone-night", daysTo: 2 })
  })

  it("in the season: tonight's condition, a reminder to rate the morning, and last night's question", () => {
    const line = labLine(P, "2027-01-05", me())
    expect(line).toMatchObject({ kind: "night", night: 5, total: 31, tonight: assignment(P, "line")[4], rateMorning: true })
    const rated = labLine(P, "2027-01-05", me({ ratings: new Map([["2027-01-05", { mood: null, energy: 4 }]]) }))
    expect(rated).toMatchObject({ rateMorning: false })
    const lastB = assignment(P, "line")[3] === "B"
    expect(line?.kind === "night" && line.lastNightB !== null).toBe(lastB)
  })

  it("after the last night: waiting for the morning, then the result (for two weeks)", () => {
    expect(labLine(P, "2027-02-01", me())).toEqual({ kind: "waiting", slug: "phone-night" })
    expect(labLine(P, "2027-02-02", me())).toEqual({ kind: "result", slug: "phone-night" })
    expect(labLine(P, "2027-02-20", me())).toBeNull()
  })
})

describe("rolling protocols (28 nights from the day you join)", () => {
  it("a season of 28 nights, 14 blocks, balanced 7/7, from the join day", () => {
    for (const r of ROLLING_PROTOCOLS) {
      const season = seasonFor(r, "2027-03-10")
      expect(season.start).toBe("2027-03-10")
      expect(season.end).toBe("2027-04-06")
      expect(blocks(season)).toHaveLength(14)
      const nights = assignment(season, "s")
      expect(nights).toHaveLength(28)
      expect(nights.filter((c) => c === "B")).toHaveLength(14)
    }
  })

  it("honest on 28 nights: no effect → 'clear' rarely; +1 point → usually found", () => {
    const r = ROLLING_PROTOCOLS[0]
    const p = seasonFor(r, "2027-02-01")
    let falseClear = 0
    let found = 0
    const N = 120
    for (let i = 0; i < N; i++) {
      for (const [effect, count] of [
        [0, () => falseClear++],
        [1, () => found++],
      ] as const) {
        const seed = `roll-${effect}-${i}`
        const random = seededRandom(`w:${seed}`)
        const ratings: Ratings = new Map()
        assignment(p, seed).forEach((c, n) => {
          const v = Math.round(3 + (c === "B" ? effect : 0) + (random() + random() + random() - 1.5) * 1.6)
          ratings.set(addDays(p.start, n + 1), { mood: null, energy: Math.min(5, Math.max(1, v)) })
        })
        const res = analyze(p, seed, pairs(p, seed, p.start, ratings, addDays(p.end, 2)), { rounds: 299 })
        if (res.level === "clear" && (effect === 0 || res.diff > 0)) count()
      }
    }
    expect(falseClear / N).toBeLessThanOrEqual(0.12)
    expect(found / N).toBeGreaterThanOrEqual(0.7)
  }, 120_000)

  it("every slug is known once, and none collides with a fixed protocol", () => {
    const slugs = ALL_PROTOCOLS.map((p) => p.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    expect(anyProtocol("three-lines")).toMatchObject({ outcome: "mood", seasonDays: 28 })
    expect(isRolling(anyProtocol("phone-night")!)).toBe(false)
  })
})
