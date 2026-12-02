import { describe, expect, it } from "vitest"

import { addDays, type ISODate } from "./dates"
import { analyze, assignment, pairs, PHONE_NIGHT as P } from "./lab"

// The January pilot is pre-registered (commit e1675c2). People who join in
// December are told which night is which, the evening push repeats it, and the
// result in February must be computed exactly as promised. These values were
// recorded from the pre-registered code before Lab was generalised (stage 2):
// any refactor that changes a single night or a single digit fails here.
// Never update them to make a test pass — fix the code instead.
describe("the January pilot is frozen", () => {
  it("the same layout of nights for the same seeds", () => {
    expect(assignment(P, "golden-1").join("")).toBe("BBAABBBBBBAABBAABBAAAABBAAAABBA")
    expect(assignment(P, "golden-2").join("")).toBe("BBBBAABBBBAAAABBAABBBBAAAAAAAAB")
    expect(assignment(P, "golden-3").join("")).toBe("BBAABBBBBBAAAABBBBAAAAAAAAAABBB")
    expect(assignment(P, "f00dbabe7c3e4a1b9d2e6f8a0b1c2d3e").join("")).toBe("BBBBBBBBAAAABBAABBBBAAAAAABBAAA")
  })

  it("the same result for the same data", () => {
    const seed = "golden-analysis"
    const ratings = new Map<ISODate, { mood: number | null; energy: number | null }>()
    assignment(P, seed).forEach((c, n) => {
      if (n % 7 === 3) return // a few unrated mornings
      const v = Math.min(5, ((n * 5 + 3) % 4) + 2 + (c === "B" ? 1 : 0))
      ratings.set(addDays(P.start, n + 1), { mood: null, energy: v })
    })
    expect(analyze(P, seed, pairs(P, seed, "2026-12-20", ratings, "2027-02-02"))).toEqual({
      level: "clear",
      nA: 14,
      nB: 13,
      meanA: 3.36,
      meanB: 4.31,
      diff: 0.95,
      interval: [0.7, 1.25],
      p: 0.0005,
    })
  })

  it("the protocol itself", () => {
    expect(P).toEqual({
      slug: "phone-night",
      outcome: "energy",
      outcomeLag: 1,
      blockDays: 2,
      start: "2027-01-01",
      end: "2027-01-31",
      joinUntil: "2027-01-10",
    })
  })
})
