import { describe, expect, it } from "vitest"

import { getDictionary } from "../i18n"

import { ALL_PROTOCOLS, ROLLING_PROTOCOLS } from "./lab"
import { labCopy } from "./lab-copy"

describe("every protocol has its words in both languages", () => {
  for (const locale of ["en", "ru"] as const) {
    it(`${locale}: titles, conditions and result sentences for all ${ALL_PROTOCOLS.length} protocols`, () => {
      const t = getDictionary(locale)
      for (const p of ALL_PROTOCOLS) {
        const c = labCopy(t, p)
        expect(c.title.endsWith("?")).toBe(true) // a question, never a promise
        expect(c.tonight.B.length).toBeGreaterThan(5)
        expect(c.how).toHaveLength(3)
        expect(c.result.clear("4.2", "3.1", true)).toContain("4.2")
        expect(c.adherence(3, 14)).toContain("14")
      }
    })
  }

  it("every rolling protocol in code has dictionary entries (and no stray ones)", () => {
    for (const locale of ["en", "ru"] as const) {
      const keys = Object.keys(getDictionary(locale).lab.protocols).sort()
      expect(keys).toEqual(ROLLING_PROTOCOLS.map((p) => p.slug).sort())
    }
  })
})
