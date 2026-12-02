import { describe, expect, it } from "vitest"

import { assignment as pushAssignment, tonight } from "../../supabase/functions/send-reminders/lab"
import { addDays } from "./dates"
import { assignment, conditionOn, LAB_PROTOCOLS } from "./lab"

// The reminders function carries its own copy of the night layout (it is
// deployed on its own). If the copy drifted, the evening push would tell people
// the opposite of what the app and the analysis think tonight is.
describe("the push and the app agree on every night", () => {
  for (const p of LAB_PROTOCOLS) {
    const dates = { slug: p.slug, start: p.start, end: p.end, blockDays: p.blockDays }
    it(`${p.slug}: the same layout for 500 seeds`, () => {
      for (let i = 0; i < 500; i++) {
        const seed = Math.random().toString(16).slice(2) + i
        expect(pushAssignment(dates, seed)).toEqual(assignment(p, seed))
      }
    })
    it(`${p.slug}: the same "tonight", including before joining and outside the season`, () => {
      const joinedOn = addDays(p.start, 3)
      for (let d = -2; d <= 33; d++) {
        const day = addDays(p.start, d)
        expect(tonight(dates, "s", joinedOn, day)).toEqual(conditionOn(p, "s", joinedOn, day))
      }
    })
  }
})
