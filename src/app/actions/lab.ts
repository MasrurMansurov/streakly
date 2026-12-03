"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { track } from "@/app/actions/analytics"
import { formatDay } from "@/i18n"
import { getActionT } from "@/i18n/server"
import { dbFailure } from "@/lib/action-error"
import { getCurrentUser, getToday } from "@/lib/data"
import { isISODate, type ISODate } from "@/lib/dates"
import { guestBlocked } from "@/lib/guest"
import { anyProtocol, isRolling } from "@/lib/lab"
import { createClient } from "@/lib/supabase/server"
import type { ActionResult } from "@/lib/validation"

async function setup() {
  const [{ t, locale }, user, supabase] = await Promise.all([getActionT(), getCurrentUser(), createClient()])
  return { t, locale, user, supabase }
}

/**
 * Join an experiment. The database makes the seed (nobody chooses their own
 * layout of nights) and the season (a fixed protocol's dates, or 28 nights from
 * tonight), checks the join window, and keeps it to one experiment at a time.
 */
export async function joinExperiment(slug: string): Promise<ActionResult> {
  const blocked = await guestBlocked()
  if (blocked) return blocked
  const { t, user, supabase } = await setup()
  if (!user) return { ok: false, error: t.validation.notSignedIn }
  const p = anyProtocol(slug)
  if (!p) return { ok: false, error: t.validation.invalidInput }
  const { today } = await getToday()
  if (!isRolling(p) && today > p.joinUntil) return { ok: false, error: t.lab.closed }

  const { error } = await supabase.from("experiments").insert({ protocol: p.slug, joined_on: today })
  if (error) {
    // 23P01: the seasons would overlap — already in this one (another tab) or in another experiment
    if (error.code === "23P01") return { ok: false, error: t.lab.oneAtATime }
    return { ok: false, error: error.code === "42501" ? t.lab.closed : dbFailure(t, error) }
  }
  await track("experiment_joined", { slug: p.slug })
  refresh()
  return { ok: true, message: t.lab.joined }
}

/** My current run of a protocol (the latest one), if any. */
async function latestRun(supabase: Awaited<ReturnType<typeof createClient>>, userId: string, slug: string) {
  const { data } = await supabase
    .from("experiments")
    .select("id, season_start, season_end, decision")
    .eq("protocol", slug)
    .eq("user_id", userId)
    .order("season_start", { ascending: false })
    .limit(1)
  return data?.[0] ?? null
}

/** Leave the current run: it and its night marks go; past runs and mood ratings stay. */
export async function leaveExperiment(slug: string): Promise<ActionResult> {
  const { t, user, supabase } = await setup()
  if (!user) return { ok: false, error: t.validation.notSignedIn }
  if (!anyProtocol(slug)) return { ok: false, error: t.validation.invalidInput }
  const run = await latestRun(supabase, user.id, slug)
  if (!run) return { ok: true, message: t.lab.left }
  const { error } = await supabase.from("experiments").delete().eq("id", run.id)
  if (error) return { ok: false, error: dbFailure(t, error) }
  refresh()
  return { ok: true, message: t.lab.left }
}

/** "Did it happen?" for one night of the run whose season holds it (shown beside the result, never filtering it). */
export async function markNight(slug: string, night: string, followed: boolean | null): Promise<ActionResult> {
  const { t, user, supabase } = await setup()
  if (!user) return { ok: false, error: t.validation.notSignedIn }
  if (!anyProtocol(slug) || !isISODate(night)) return { ok: false, error: t.validation.invalidInput }
  const { data: runs } = await supabase
    .from("experiments")
    .select("id")
    .eq("protocol", slug)
    .eq("user_id", user.id)
    .lte("season_start", night)
    .gte("season_end", night)
    .limit(1)
  const e = runs?.[0]
  if (!e) return { ok: false, error: t.validation.invalidInput }
  const { error } =
    followed === null
      ? await supabase.from("experiment_nights").delete().eq("experiment_id", e.id).eq("night", night)
      : await supabase
          .from("experiment_nights")
          .upsert({ experiment_id: e.id, night, followed, updated_at: new Date().toISOString() }, { onConflict: "experiment_id,night" })
  if (error) return { ok: false, error: dbFailure(t, error) }
  refresh()
  return { ok: true }
}

const decision = z.enum(["keep", "drop", "repeat"])

/**
 * After the reveal: keep it, drop it, or run it again. The database allows the
 * decision only once the season is over; "repeat" starts a new season tonight
 * (rolling protocols — the January pilot can't be repeated).
 */
export async function decideExperiment(slug: string, choice: string): Promise<ActionResult> {
  const blocked = await guestBlocked()
  if (blocked) return blocked
  const { t, locale, user, supabase } = await setup()
  if (!user) return { ok: false, error: t.validation.notSignedIn }
  const p = anyProtocol(slug)
  const parsed = decision.safeParse(choice)
  if (!p || !parsed.success || (parsed.data === "repeat" && !isRolling(p))) return { ok: false, error: t.validation.invalidInput }
  const run = await latestRun(supabase, user.id, slug)
  if (!run) return { ok: false, error: t.validation.invalidInput }

  if (parsed.data === "repeat") {
    // the new run and the decision together, or neither; the new season starts
    // on the first night the old one no longer holds (tonight, or tomorrow on reveal day)
    const { today } = await getToday()
    const { data: starts, error } = await supabase.rpc("repeat_experiment", { p_slug: slug, p_today: today })
    if (error || !starts) {
      if (error?.code === "42501") return { ok: false, error: t.lab.notOverYet }
      if (error?.code === "23P01") return { ok: false, error: t.lab.oneAtATime }
      return { ok: false, error: error ? dbFailure(t, error) : t.common.somethingWrong }
    }
    await Promise.all([track("experiment_decided", { slug, decision: "repeat" }), track("experiment_joined", { slug, repeat: true })])
    refresh()
    return { ok: true, message: t.lab.repeatStarts(formatDay(locale, starts as ISODate, { day: "numeric", month: "long" })) }
  }

  const { data, error } = await supabase
    .from("experiments")
    .update({ decision: parsed.data, decided_at: new Date().toISOString() })
    .eq("id", run.id)
    .select("id")
  if (error) return { ok: false, error: dbFailure(t, error) }
  if (!data?.length) return { ok: false, error: t.lab.notOverYet } // RLS: only after the season
  await track("experiment_decided", { slug, decision: parsed.data })
  refresh()
  return { ok: true, message: t.lab.decided[parsed.data] }
}

/** Counted once, when the result is first shown. */
export async function revealedExperiment(slug: string): Promise<void> {
  if (anyProtocol(slug)) await track("experiment_revealed", { slug })
}
