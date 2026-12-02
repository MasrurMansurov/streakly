"use server"

import { refresh } from "next/cache"

import { track } from "@/app/actions/analytics"
import { getActionT } from "@/i18n/server"
import { dbFailure } from "@/lib/action-error"
import { getCurrentUser, getToday } from "@/lib/data"
import { isISODate } from "@/lib/dates"
import { guestBlocked } from "@/lib/guest"
import { labProtocol } from "@/lib/lab"
import { createClient } from "@/lib/supabase/server"
import type { ActionResult } from "@/lib/validation"

async function setup() {
  const [{ t }, user, supabase] = await Promise.all([getActionT(), getCurrentUser(), createClient()])
  return { t, user, supabase }
}

/**
 * Join an experiment. The database makes the seed (nobody chooses their own
 * layout of nights) and checks the join window and that it's really you.
 */
export async function joinExperiment(slug: string): Promise<ActionResult> {
  const blocked = await guestBlocked()
  if (blocked) return blocked
  const { t, user, supabase } = await setup()
  if (!user) return { ok: false, error: t.validation.notSignedIn }
  const p = labProtocol(slug)
  if (!p) return { ok: false, error: t.validation.invalidInput }
  const { today } = await getToday()
  if (today > p.joinUntil) return { ok: false, error: t.lab.closed }

  const { error } = await supabase.from("experiments").insert({ protocol: p.slug, joined_on: today })
  if (error) {
    if (error.code === "23505") return { ok: true, message: t.lab.joined } // already in (another tab)
    return { ok: false, error: error.code === "42501" ? t.lab.closed : dbFailure(t, error) }
  }
  await track("experiment_joined", { slug: p.slug })
  refresh()
  return { ok: true, message: t.lab.joined }
}

/** Leave: the experiment and its night marks go; mood ratings stay (they're the person's own). */
export async function leaveExperiment(slug: string): Promise<ActionResult> {
  const { t, user, supabase } = await setup()
  if (!user) return { ok: false, error: t.validation.notSignedIn }
  if (!labProtocol(slug)) return { ok: false, error: t.validation.invalidInput }
  const { error } = await supabase.from("experiments").delete().eq("protocol", slug).eq("user_id", user.id)
  if (error) return { ok: false, error: dbFailure(t, error) }
  refresh()
  return { ok: true, message: t.lab.left }
}

/** "Did it happen?" for one night (optional; shown beside the result, never used to filter it). */
export async function markNight(slug: string, night: string, followed: boolean | null): Promise<ActionResult> {
  const { t, user, supabase } = await setup()
  if (!user) return { ok: false, error: t.validation.notSignedIn }
  if (!labProtocol(slug) || !isISODate(night)) return { ok: false, error: t.validation.invalidInput }
  const { data: e } = await supabase.from("experiments").select("id").eq("protocol", slug).eq("user_id", user.id).maybeSingle()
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

/** Counted once, when the result is first shown. */
export async function revealedExperiment(slug: string): Promise<void> {
  if (labProtocol(slug)) await track("experiment_revealed", { slug })
}
