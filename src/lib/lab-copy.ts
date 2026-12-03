import type { Dictionary } from "@/i18n"

import { isRolling, type AnyProtocol, type Condition } from "./lab"

/**
 * Every text an experiment needs, for any protocol, in one shape. The January
 * pilot keeps its own words (already on the site and in posts); rolling
 * protocols fill shared templates with their own condition.
 */
export type LabCopy = {
  title: string
  short: string
  dates: string
  lead: string
  how: string[]
  nightB: string
  nightBText: string
  tonight: Record<Condition, string>
  legendB: string
  rateMorning: string
  startsOn: string
  sealedUntil: string
  metaDescription: string
  result: {
    notEnough: (a: number, b: number) => string
    clear: (b: string, a: string, more: boolean) => string
  }
  adherence: (n: number, total: number) => string
}

export function labCopy(t: Dictionary, p: AnyProtocol): LabCopy {
  const l = t.lab
  if (!isRolling(p)) {
    return {
      title: l.title,
      short: l.short,
      dates: l.dates,
      lead: l.lead,
      how: l.how,
      nightB: l.nightB,
      nightBText: l.nightBText,
      tonight: l.tonight,
      legendB: l.legendB,
      rateMorning: l.rateMorning,
      startsOn: l.startsOn,
      sealedUntil: l.sealedUntil,
      metaDescription: l.metaDescription,
      result: { notEnough: l.result.notEnough, clear: l.result.clear },
      adherence: l.adherence,
    }
  }
  const c = l.protocols[p.slug as keyof typeof l.protocols]
  const rate = l.outcomeWord[p.outcome]
  const name = l.outcomeName[p.outcome]
  return {
    title: c.title,
    short: c.short,
    dates: l.rollingDates,
    lead: l.rollingLead(c.condition),
    how: l.rollingHow(c.nightB, rate),
    nightB: c.nightB,
    nightBText: c.nightBText,
    tonight: { A: l.tonight.A, B: c.tonightB },
    legendB: c.legendB,
    rateMorning: l.rollingRateMorning(rate),
    startsOn: l.startsTonight,
    sealedUntil: l.rollingSealed,
    metaDescription: c.metaDescription,
    result: {
      notEnough: (a, b) => l.rollingNotEnough(c.nightB, a, b),
      clear: (b, a, more) => l.rollingClear(c.nightB, name, b, a, more),
    },
    adherence: (n, total) => l.rollingAdherence(c.nightB, n, total),
  }
}
