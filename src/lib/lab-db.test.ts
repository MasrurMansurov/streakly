import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { LAB_PROTOCOLS, ROLLING_PROTOCOLS } from "./lab"

// The pre-registered protocol lives twice: in lib/lab.ts (the analysis) and in
// the protocols table (what the database lets people join, and when). They
// must describe the same experiment.
describe("lab protocols in the database", () => {
  it("match the pre-registered ones in code", () => {
    const dir = join(process.cwd(), "supabase/migrations")
    const sql = readdirSync(dir)
      .filter((f) => f.endsWith(".sql"))
      .sort()
      .map((f) => readFileSync(join(dir, f), "utf8"))
      .join("\n")
    for (const p of LAB_PROTOCOLS) {
      const row = new RegExp(
        `values \\('${p.slug}', '${p.outcome}', ${p.outcomeLag}, ${p.blockDays}, '${p.start}', '${p.end}', '${p.joinUntil}'\\)`
      )
      expect(sql).toMatch(row)
    }
  })

  it("rolling protocols match too (slug, outcome, lag, blocks, 28-night seasons)", () => {
    const dir = join(process.cwd(), "supabase/migrations")
    const sql = readdirSync(dir)
      .filter((f) => f.endsWith(".sql"))
      .sort()
      .map((f) => readFileSync(join(dir, f), "utf8"))
      .join("\n")
    for (const p of ROLLING_PROTOCOLS) {
      expect(sql).toMatch(new RegExp(`\\('${p.slug}', '${p.outcome}', ${p.outcomeLag}, ${p.blockDays}, 'rolling', ${p.seasonDays}\\)`))
    }
  })
})
