import type { MetadataRoute } from "next"

import { BRAND_COLORS, BRAND_NAME } from "@/lib/brand"

/** Makes Daylab installable ("Add to Home Screen") and open full-screen like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${BRAND_NAME} — habits, honestly`,
    short_name: BRAND_NAME,
    description: "A calm habit tracker that forgives a missed day, and small honest experiments on yourself.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: BRAND_COLORS.paper, // matches --background (splash screen of the installed app)
    theme_color: BRAND_COLORS.paper,
    categories: ["productivity", "lifestyle", "health"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [{ name: "Today", url: "/dashboard", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] }],
  }
}
