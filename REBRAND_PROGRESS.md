# Rebrand progress

A new session continues from this file and `git log`. Status marks: `[x]` done, `[ ]` to do, `[~]` in progress.

## Phases

- [x] Phase 1: explore (read-only), "before" screenshots
- [x] Phase 2: name, brand strategy, visual direction
- [x] **Checkpoint:** founder chose **Daylab, option B** (calm brand + small cell character) on 2026-12-04
- [x] Phase 3: design system on branch `rebrand` (tokens, contrast, type, brand constant, logo and icons, hard-coded colors)
- [x] Phase 4: screens
- [x] Phase 5: QA (typecheck, lint, build, "after" screenshots, flows, metadata, old-name sweep, cleanup)

## Phase 1 findings

### Stack (from the code)
- Next.js 16.4.6 (App Router, `src/app/[locale]/…`, Cache Components), React 19.3, TypeScript.
- Tailwind CSS 4.3 (CSS-first, no tailwind.config; tokens in `src/app/globals.css`, OKLCH).
- shadcn/ui, style `base-nova`, components in `src/components/ui` (avatar, badge, button, card, dialog, dropdown-menu, input, label, separator, skeleton, sonner, switch, tabs, textarea, tooltip). Icons: lucide-react. Toasts: sonner.
- Fonts: `next/font/google` in `src/app/[locale]/layout.tsx`: Onest → `--font-sans`, Unbounded 600 → `--font-unbounded` (logo/display). Local font files in `src/assets/fonts` (OG images).
- Theme: next-themes, `attribute="class"`, `defaultTheme="system"`, default storage key `theme`. Dark mode exists.
- Supabase via `@supabase/ssr` (server client `src/lib/supabase/server.ts`, session refresh in `src/proxy.ts`, OAuth/email callback `src/app/auth/callback`). Default cookie names (`sb-<ref>-auth-token`), no brand in them.
- i18n: EN/RU dictionaries `src/i18n/dictionaries/{en,ru}.ts`.
- Existing design rules: `docs/design/PRINCIPLES.md`, `docs/design/VOICE.md`, `npm run lint:design` (scripts/lint-design.mjs).
- Brand mark today: `src/components/logo.tsx`, `src/app/icon.svg`, `src/app/apple-icon.png`, `public/brand/mark*.svg`, `public/icons/{icon-192,icon-512,maskable-512}.png`, OG images in `src/app/[locale]/**/opengraph-image.tsx` + `src/lib/og`.
- No single brand constant yet: "Streakly" is written inline in layout metadata, manifest, seo.ts, logo, OG images, dictionaries.

### Commands (package.json)
- typecheck: `npm run typecheck` (`next typegen && tsc --noEmit`)
- lint: `npm run lint` (eslint) and `npm run lint:design`
- unit: `npm test` (vitest) · e2e: `npm run e2e` (Playwright, port 3100)
- build: `npm run build` · start: `npm start` · dev: `npm run dev`

### Routes and screens
Public: `/` landing (EN/RU), `/login` (sign in, sign up, reset), `/demo`, `/templates`, `/templates/[slug]`, `/habit-tracker-printable`, `/year-in-pixels`, `/lab`, `/lab/[slug]`, `/c/[slug]` (challenge), `/i/[code]` (invite), `/u/[username]` (profile), `/leaderboard`, `/privacy`, `/terms`, 404 (`not-found.tsx`, `[...rest]`).
App (signed in): `/dashboard` (Today), `/progress`, `/friends`, `/me`, `/settings`, `/archive`, `/habits/[id]`, `/wrapped`.
Not present as separate routes: a dedicated habit create/edit page (create/edit is a dialog on Today), a separate calendar route (heatmap/calendar live on the habit page and Progress), separate sign-up and reset pages (all on `/login`), `error.tsx` boundaries.

### Old-brand occurrences (~390 lines)
(a) Display text, metadata, assets → change:
- metadata: `src/app/[locale]/layout.tsx` (title template, applicationName, appleWebApp, openGraph.siteName), `src/app/manifest.ts` (name, short_name), `src/lib/seo.ts` (siteName, OG alt), OG images (`u/`, `i/`, root), `src/lib/og`.
- UI: `src/components/logo.tsx`, `site-header`, `site-footer`, `invite-dialog`, landing components, dictionaries EN/RU (≈20 strings: recap banner, share texts, maker line, meta descriptions), `src/content/legal.ts` (privacy, terms), `src/content/habit-guides.ts` (meta descriptions), `src/lib/letter.ts`, `src/lib/pwned.ts` (User-Agent), push texts in `supabase/functions/send-reminders` (deploy needed — see freeze below).
- Docs: README, AGENTS.md, docs/*.md, `social/*`.
- Download file names `streakly-YYYY-MM-DD.csv/json`, `streakly-<period>.png` (display; e2e asserts them → update tests).
(b) Identifiers and stored keys → keep:
- localStorage/sessionStorage keys `streakly:*` (offline queue, invite prompt, fresh start, pixels, tz, push, chunk reload, lab reveal, reminder sound, attribution).
- Service-worker cache name `streakly-v3` (`public/sw.js`) — a rename only re-downloads the cache; keep unless the SW changes anyway.
- Export format id `streakly.checkins/v0` (documented open format; files already exported carry it).
- DB setting `streakly.source` in SQL functions; migration comments.
- Test accounts `demo@streakly.dev`, `tester@streakly.dev` and passwords `streakly-demo/-tester` (live auth users).
- Package name `streakly` (package.json) — may change (display only, private package); repo slug stays.
(c) Outside the repo (founder changes by hand):
- Vercel project `streakly`, domain `streakly-pied-six.vercel.app` (also in `.github/workflows/indexnow.yml`, `SITE_URL` in send-reminders, NEXT_PUBLIC_SITE_URL).
- GitHub repo `MasrurMansurov/streakly` (clone URL in README).
- Supabase: Auth email templates (subject/body text), Site URL and redirect URLs (only if the domain changes).
- Google OAuth consent screen app name and logo.
- Web Push VAPID subject = site URL.

### Constraints carried in
- January pilot freeze: from ~22 Dec 2026 to 2 Feb 2027 nothing that touches the phone-night path or `send-reminders` is deployed. Brand text in push messages must be deployed before ~22 Dec or after 2 Feb.
- `docs/design/PRINCIPLES.md` + `VOICE.md` + `lint:design` stay the house rules; they will be updated to the new identity.

### Screenshots
- `rebrand/screenshots/before/`: 120 PNG — 13 public + 7 signed-in routes (demo account) × 375/768/1440 × light/dark, full page, reduced motion. Note: in full-page shots the fixed bottom nav appears mid-page (capture artifact, not a bug).

## Phase 2 — brand
Full report: `reports/Новое имя и бренд Streakly.md` (61 candidates, shortlist of 10, preliminary screen — not legal clearance; no USPTO/WIPO/Rospatent search could be run).
- Proposed: **Daylab** (daylab.day $14.99 and getdaylab.com $12.03 free per Vercel registrar on 2026-12-04). Backups: **Proba** (proba.day), **Stint** (stint.day).
- Tagline: "Habits, honestly." / «Честно о привычках.»
- Symbol: 2×2 cell grid, three filled, one outlined, single color. Flame retired.
- Type: Onest (UI) + Martian Mono (numbers, dates, Lab data); Unbounded only in the wordmark or dropped.
- Color: warm near-neutral paper/ink (hue 85), accent "moss" oklch(0.50 0.10 148) light / oklch(0.76 0.11 148) dark; clay oklch(0.50 0.12 38) only for Lab "change" nights.
- Status: **waiting for the founder's decision** (name and direction).

## Contrast table (phase 3)
WCAG 2.x ratios computed from the OKLCH tokens in `src/app/globals.css` (every color inside sRGB). Text needs 4.5:1; focus ring, input border and meaningful icons/cells 3:1.

| Theme | Kind | Pair | Ratio | Result |
|---|---|---|---|---|
| light | text | foreground on background | 16.58 | AA |
| light | text | foreground on card | 17.31 | AA |
| light | text | muted-foreground on background | 5.75 | AA |
| light | text | muted-foreground on card | 6.00 | AA |
| light | text | muted-foreground on muted | 5.26 | AA |
| light | text | primary-foreground on primary | 5.49 | AA |
| light | text | primary on background | 5.49 | AA |
| light | text | primary on card | 5.73 | AA |
| light | text | destructive on card | 6.48 | AA |
| light | text | change on card | 5.81 | AA |
| light | text | info on card | 6.45 | AA |
| light | text | warning on card | 5.67 | AA |
| light | text | done on done-soft | 5.00 | AA |
| light | text | foreground on done-soft | 15.12 | AA |
| light | text | streak on card | 13.64 | AA |
| light | text | warning on muted | 4.97 | AA |
| light | text | info on muted | 5.66 | AA |
| light | ui | input on card | 3.36 | ok |
| light | ui | ring on background | 5.49 | ok |
| light | ui | ring on card | 5.73 | ok |
| light | ui | done on card | 5.73 | ok |
| light | ui | heat-4 on card | 5.73 | ok |
| light | ui | heat-3 on card | 3.49 | ok |
| light | ui | heat-2 on card | 2.16 | <3 |
| light | ui | heat-1 on card | 1.50 | <3 |
| light | ui | missed on card | 1.53 | <3 |
| light | ui | border on card | 1.35 | <3 |
| light | ui | change on card | 5.81 | ok |
| light | ui | pause on card | 4.04 | ok |
| light | ui | freeze on card | 5.92 | ok |
| dark | text | foreground on background | 16.77 | AA |
| dark | text | foreground on card | 15.54 | AA |
| dark | text | muted-foreground on background | 7.71 | AA |
| dark | text | muted-foreground on card | 7.14 | AA |
| dark | text | muted-foreground on muted | 6.36 | AA |
| dark | text | primary-foreground on primary | 9.26 | AA |
| dark | text | primary on background | 9.29 | AA |
| dark | text | primary on card | 8.61 | AA |
| dark | text | destructive on card | 6.15 | AA |
| dark | text | change on card | 7.42 | AA |
| dark | text | info on card | 8.38 | AA |
| dark | text | warning on card | 9.38 | AA |
| dark | text | done on done-soft | 6.76 | AA |
| dark | text | foreground on done-soft | 12.20 | AA |
| dark | text | streak on card | 13.15 | AA |
| dark | text | warning on muted | 8.35 | AA |
| dark | text | info on muted | 7.46 | AA |
| dark | ui | input on card | 3.12 | ok |
| dark | ui | ring on background | 9.29 | ok |
| dark | ui | ring on card | 8.61 | ok |
| dark | ui | done on card | 8.61 | ok |
| dark | ui | heat-4 on card | 8.61 | ok |
| dark | ui | heat-3 on card | 4.88 | ok |
| dark | ui | heat-2 on card | 2.69 | <3 |
| dark | ui | heat-1 on card | 1.60 | <3 |
| dark | ui | missed on card | 1.40 | <3 |
| dark | ui | border on card | 1.33 | <3 |
| dark | ui | change on card | 7.42 | ok |
| dark | ui | pause on card | 9.38 | ok |
| dark | ui | freeze on card | 8.38 | ok |

Known exceptions (by design, not text):
- `border` (hairlines between rows) is decorative; form fields use `input` (≥ 3.1:1).
- `heat-1`/`heat-2` (the lighter heatmap steps) and `missed` are below 3:1. The count is always also given in text (tooltip/label), so color is never the only carrier (WCAG 1.4.1).
- Habit colors: dot ≥ 3.8:1 (light) / 7.3:1 (dark), ink text ≥ 6.5:1.
- The check mark on a filled check-in cell (habit color): white on the light dot ≥ 3.78:1; in dark mode the mark is the paper color (#110f0c) on the dot, ≥ 7.9:1 (white there was 2.2:1 — fixed).

## Screens checklist (phase 4)
- [x] 1 shared components: button, input, card, dialog, dropdown, tabs, toasts, header, bottom nav, footer
- [x] 2 Today (dashboard), daily progress, summary strip
- [x] 3 habit card, check-in, streak, heatmap
- [x] 4 habit create/edit dialog, templates
- [x] 5 progress, habit page (calendar/heatmap/stats), year in pixels, wrapped
- [x] 6 me/profile, public profile, settings, archive, friends, leaderboard
- [x] 7 login (sign in/up/reset), landing, lab, challenge, invite, legal, 404
- [x] 8 empty/loading/error states everywhere
- [x] brand text and metadata, README, manifest

## Phase 3 notes
- Tokens: `src/app/globals.css` (values changed, names kept; new: `change`, `habit-*`, `font-data`, `shadow-soft`, `duration-*`).
- Brand constant: `src/lib/brand.ts` (+ `BRAND_NAME` copy in `supabase/functions/send-reminders/lab.ts`, kept equal by `src/lib/brand.test.ts`).
- Fonts: Onest (UI), Martian Mono (`font-data`), Unbounded only for the wordmark (Cyrillic subset kept until phase 4 moves the remaining `font-brand` headings to Onest).
- Symbol and icons: `scripts/brand-assets.mjs` draws `src/app/icon.svg`, `src/app/favicon.ico` (16/32/48), `src/app/apple-icon.png` (180, opaque), `public/icons/{icon-192,icon-512,maskable-512}.png`, `public/brand/{mark,mark-full-bleed}.svg`. Same paths as before. Rasterized with sharp.
- Hard-coded colors moved to the palette: OG/share/wrapped images (dark paper + moss), confetti, activity chart, habit colors, ranks, profile banners/accents (keys unchanged). Still raw, by design: Google button colors (`oauth-buttons.tsx`), print sheets; landing demo and year-in-pixels are restyled in phase 4.


## Phase 4–5 log
Commits on `rebrand`: c0abb20 (phase 3), 93a8509 (name, shared, Today, check-in), 38163b5 (companion, Lab colors, error page, rest), d1e57d9 (docs), b4445cf (previews, offline page), 13e5690 (hints).
- Companion (option B): `src/components/day-character.tsx`; places: empty Today, finished day, Lab season, Lab result, 404. Off switch: Settings → "The little cell" (`streakly:character`, device-local).
- Not present as separate screens (nothing built): habit create/edit page (it's a dialog), calendar page (heatmaps live on the habit page and Progress), separate sign-up/reset pages (tabs on /login), loading.tsx (pages stream with Suspense skeletons). Added: `src/app/[locale]/error.tsx` (no error boundary existed).

## QA evidence (2026-12-04)
- `npm run typecheck` → "Types generated successfully", exit 0.
- `npx eslint src e2e rebrand scripts` → no output (clean). (`npm run lint` on the whole tree also lints Playwright trace artifacts in test-results/ when a run left them — not source.)
- `npm run lint:design` → clean. `npx vitest run` → 203 passed.
- `npm run build` → success (routes incl. /favicon.ico, /icon.svg, /apple-icon.png, /manifest.webmanifest).
- `npx playwright test` (full e2e, production build) → see the final run below (121 tests incl. the new `e2e/companion.spec.ts`).
- Built HTML: title "… — Daylab", application-name, apple-mobile-web-app-title, og:site_name, og:image (+ alt), twitter:* all Daylab; theme-color #fbfaf7 / #110f0c; icon links favicon.ico (48), icon.svg, apple-touch-icon 180. Manifest name "Daylab — habits, honestly", colors paper. OG images render (dark paper, moss, clay Lab nights).
- Screenshots: `rebrand/screenshots/before/` and `rebrand/screenshots/after/` — 120 each (13 public + 7 app routes × 375/768/1440 × light/dark). Local only (git-ignored, ~40 MB).

## Old name kept on purpose
- Browser storage keys `streakly:*` (incl. the new `streakly:character`), SW cache `streakly-v3`, notification tag `streakly`.
- Export format id `streakly.checkins/v0`; DB setting `streakly.source`; SQL migration comments.
- Test accounts `demo@streakly.dev`, `tester@streakly.dev`, passwords `streakly-demo/-tester`.
- URLs: `streakly-pied-six.vercel.app` (SITE_URL, README links, IndexNow workflow, push VAPID subject), GitHub `MasrurMansurov/streakly`.
- History: report file names (`reports/… Streakly.md`), `social/posts.md`, `docs/directories.md`, growth-plan history, README "Formerly Streakly".
- `supabase/functions/send-reminders`: brand constant changed on the branch, **not deployed** (pilot freeze window: deploy before ~22 Dec or after 2 Feb, on the founder's word).

## Final fixes after review (2026-12-07)
- Martian Mono loaded as the variable font (weights 100–800): bold numbers were faux-bold with only 400/500.
- The check on a filled check-in cell is paper-colored in dark mode (white was 2.2:1 on the light dark-mode dot).
- The companion switch: a client fallback (`components/character-pref.tsx`) — client-rendered pages (the 404 shell) never ran the pre-paint script. Caught by the new e2e test.
- The new switch has an accessible name (it had none).
- Checked on screen with test data (removed after): the January pilot mid-season (three night states distinguishable in both themes), the share card and the year recap image.
- "After" screenshots were taken before these four fixes; they don't change layout.
- Final full e2e at e05a4ae: **121 passed** (2026-12-07). One earlier run at the same commit had 17 timeouts ("browser has been closed"); `--last-failed` passed 17/17 and the clean rerun passed all — an environment hiccup, not the code.
