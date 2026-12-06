"use client"

import { useLayoutEffect } from "react"

/**
 * Applies the companion switch (Settings → "The little cell", key
 * `streakly:character`) to <html>. The inline script in the root layout does
 * this before the first paint on server-rendered pages; pages rendered on the
 * client (the 404 shell) never run that script, so this repeats it on mount.
 */
export function CharacterPref() {
  useLayoutEffect(() => {
    try {
      if (localStorage.getItem("streakly:character") === "off") document.documentElement.dataset.character = "off"
    } catch {}
  }, [])
  return null
}
