import "server-only"

import { updateTag } from "next/cache"

import type { createClient } from "./supabase/server"

/**
 * Public profile pages and the leaderboard are cached: drop that cache when the
 * owner changes what they show (habits, check-ins). Not a server action — call
 * it from one.
 */
export async function invalidatePublicProfile(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const { data } = await supabase.from("profiles").select("username").eq("id", userId).single()
  if (data) updateTag(`profile:${data.username}`)
  updateTag("leaderboard")
}
