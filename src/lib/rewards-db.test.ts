import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { ACCENTS, BANNERS, pickable, REWARD_ITEMS } from "./profile-style"

// The database checks the banner / accent keys and the reward items. A key the
// app offers but the check doesn't know makes "save profile" fail (as the
// badge showcase once did), so the lists must agree.
const dir = join(process.cwd(), "supabase/migrations")
const latest = (pattern: RegExp) => {
  const file = readdirSync(dir)
    .filter((f) => f.endsWith(".sql") && pattern.test(readFileSync(join(dir, f), "utf8")))
    .sort()
    .at(-1)
  expect(file).toBeDefined()
  return readFileSync(join(dir, file!), "utf8")
}
const quoted = (s: string) => [...s.matchAll(/'([a-z:_]+)'/g)].map((m) => m[1]).sort()

describe("profile presets and rewards in the database", () => {
  it("banners", () => {
    const sql = latest(/add constraint profiles_banner_check/i)
    const list = /add constraint profiles_banner_check check \(banner in \(([^)]*)\)/i.exec(sql)![1]
    expect(quoted(list)).toEqual(Object.keys(BANNERS).sort())
  })

  it("accents", () => {
    const sql = latest(/add constraint profiles_accent_check/i)
    const list = /add constraint profiles_accent_check check \(accent in \(([^)]*)\)/i.exec(sql)![1]
    expect(quoted(list)).toEqual(Object.keys(ACCENTS).sort())
  })

  it("reward items", () => {
    const sql = latest(/create table public\.profile_rewards/i)
    const list = /item\s+text not null check \(item in \(([^)]*)\)/i.exec(sql)![1]
    expect(quoted(list)).toEqual([...REWARD_ITEMS].sort())
  })
})

describe("pickable", () => {
  it("free presets always, rewards only once someone has them", () => {
    const banners = Object.keys(BANNERS)
    expect(pickable(banners, "banner", [])).not.toContain("harbor")
    expect(pickable(banners, "banner", ["banner:harbor"])).toContain("harbor")
    expect(pickable(banners, "banner", ["accent:lime"])).toHaveLength(8)
    expect(pickable(Object.keys(ACCENTS), "accent", ["accent:lime"])).toContain("lime")
  })
})
