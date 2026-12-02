import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

// Growth events are checked in the database (events_name_check). An event the
// app sends but the check doesn't know is silently lost (track() never throws),
// so the two lists must agree. analytics.ts is a "use server" file and can only
// export functions — the list is read from its source.
describe("growth events check", () => {
  it("the database accepts every event the app sends", () => {
    const dir = join(process.cwd(), "supabase/migrations")
    const latest = readdirSync(dir)
      .filter((f) => f.endsWith(".sql") && /add constraint events_name_check/i.test(readFileSync(join(dir, f), "utf8")))
      .sort()
      .at(-1)
    expect(latest).toBeDefined()
    const sql = readFileSync(join(dir, latest!), "utf8")
    const check = /add constraint events_name_check check \(name in \(([^)]*)\)/i.exec(sql)![1]
    const inDb = new Set([...check.matchAll(/'([a-z0-9_]+)'/g)].map((m) => m[1]))

    const source = readFileSync(join(process.cwd(), "src/app/actions/analytics.ts"), "utf8")
    const list = /const EVENTS = \[([^\]]*)\]/.exec(source)![1]
    const inApp = [...list.matchAll(/"([a-z0-9_]+)"/g)].map((m) => m[1])

    expect(inApp.length).toBeGreaterThan(5)
    expect(inApp.filter((e) => !inDb.has(e))).toEqual([])
  })
})
