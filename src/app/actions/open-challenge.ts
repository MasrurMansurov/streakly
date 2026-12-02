"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { track } from "@/app/actions/analytics"
import { getActionT } from "@/i18n/server"
import { dbFailure } from "@/lib/action-error"
import { getCurrentUser } from "@/lib/data"
import { guestBlocked } from "@/lib/guest"
import { isOpenChallenge } from "@/lib/open-challenge"
import { invalidatePublicProfile } from "@/lib/profile-cache"
import { createClient } from "@/lib/supabase/server"
import type { ActionResult } from "@/lib/validation"

const joinSchema = z.union([
  z.object({ slug: z.string(), habitId: z.uuid() }),
  z.object({ slug: z.string(), newHabit: z.string().trim().min(1).max(60) }),
])
export type JoinOpenChallengeInput = z.infer<typeof joinSchema>

async function challengeId(supabase: Awaited<ReturnType<typeof createClient>>, slug: string) {
  const { data } = await supabase.from("challenges").select("id, end_date").eq("slug", slug).eq("is_public", true).maybeSingle()
  return data
}

/**
 * Join an open challenge with one of your daily habits — or a new one, made
 * here. The database checks the rest (own, active, daily, not ended, not a guest).
 */
export async function joinOpenChallenge(input: JoinOpenChallengeInput): Promise<ActionResult> {
  const blocked = await guestBlocked()
  if (blocked) return blocked
  const [{ t }, user, supabase] = await Promise.all([getActionT(), getCurrentUser(), createClient()])
  if (!user) return { ok: false, error: t.validation.notSignedIn }
  const parsed = joinSchema.safeParse(input)
  if (!parsed.success || !isOpenChallenge(parsed.data.slug)) return { ok: false, error: t.validation.invalidInput }
  const challenge = await challengeId(supabase, parsed.data.slug)
  if (!challenge) return { ok: false, error: t.challenges.notFound }

  let habitId: string
  let created = false
  if ("habitId" in parsed.data) {
    habitId = parsed.data.habitId
  } else {
    const { count } = await supabase.from("habits").select("id", { count: "exact", head: true }).eq("user_id", user.id).is("archived_at", null)
    const { data, error } = await supabase
      .from("habits")
      .insert({ name: parsed.data.newHabit, target_per_week: 7, position: count ?? 0 })
      .select("id")
      .single()
    if (error || !data) return { ok: false, error: dbFailure(t, error) }
    habitId = data.id
    created = true
  }

  const { error } = await supabase
    .from("challenge_members")
    .insert({ challenge_id: challenge.id, user_id: user.id, habit_id: habitId, status: "joined", joined_at: new Date().toISOString() })
  if (error) {
    if (created) await supabase.from("habits").delete().eq("id", habitId) // don't leave a habit made only for this
    if (error.code === "23505") return { ok: true, message: t.openChallenge.joined } // already in (another tab)
    return { ok: false, error: error.code === "42501" ? t.openChallenge.notAllowed : dbFailure(t, error) }
  }
  if (created) await invalidatePublicProfile(supabase, user.id) // a new habit shows on the public page
  await track("open_challenge_joined", { slug: parsed.data.slug, new_habit: created })
  refresh()
  return { ok: true, message: t.openChallenge.joined }
}

/** Leave. The habit and its check-ins stay; only the place on the board goes. */
export async function leaveOpenChallenge(slug: string): Promise<ActionResult> {
  const [{ t }, user, supabase] = await Promise.all([getActionT(), getCurrentUser(), createClient()])
  if (!user) return { ok: false, error: t.validation.notSignedIn }
  if (!isOpenChallenge(slug)) return { ok: false, error: t.validation.invalidInput }
  const challenge = await challengeId(supabase, slug)
  if (!challenge) return { ok: false, error: t.challenges.notFound }
  const { error } = await supabase.from("challenge_members").delete().eq("challenge_id", challenge.id).eq("user_id", user.id)
  if (error) return { ok: false, error: dbFailure(t, error) }
  refresh()
  return { ok: true, message: t.openChallenge.left }
}
