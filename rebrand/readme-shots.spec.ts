import { writeFileSync } from "node:fs"
import { expect, test, type Browser, type BrowserContextOptions, type Page } from "@playwright/test"

// README screenshots (docs/screenshots/), same file names and sizes as before.
// Uses the public demo account; the one check-in it makes for the GIF is undone.
// Run: npx playwright test -c rebrand/playwright.config.ts readme-shots
const OUT = "docs/screenshots"
const INVITE = process.env.INVITE_CODE ?? "ho1b2rhy"

async function demo(browser: Browser, opts: BrowserContextOptions) {
  const ctx = await browser.newContext({ reducedMotion: "reduce", ...opts })
  const p = await ctx.newPage()
  await p.goto("/en/login")
  await p.getByLabel("Email").fill("demo@streakly.dev")
  await p.getByLabel("Password").fill("streakly-demo")
  await p.getByRole("button", { name: "Sign in", exact: true }).last().click()
  await expect(p).toHaveURL(/dashboard/)
  return { ctx, p }
}
const settle = async (p: Page) => {
  await p.waitForLoadState("networkidle").catch(() => {})
  await p.waitForTimeout(400)
}

test("readme", async ({ browser }) => {
  test.setTimeout(10 * 60_000)
  for (const scheme of ["light", "dark"] as const) {
    const { ctx, p } = await demo(browser, { viewport: { width: 1280, height: 800 }, colorScheme: scheme })
    await settle(p)
    await p.screenshot({ path: `${OUT}/dashboard-${scheme}.png` })
    if (scheme === "light") {
      await p.goto("/en/progress"); await settle(p)
      await p.screenshot({ path: `${OUT}/progress.png`, fullPage: true })
      await p.goto("/en/leaderboard"); await settle(p)
      await p.screenshot({ path: `${OUT}/leaderboard.png` })
      await p.goto("/en/lab/phone-night"); await settle(p)
      await p.screenshot({ path: `${OUT}/lab.png` })
      const card = await p.request.get("/api/share-card?period=month&locale=en")
      writeFileSync(`${OUT}/share-card.png`, await card.body())
    } else {
      await p.goto("/en/u/demo"); await settle(p)
      await p.screenshot({ path: `${OUT}/public-profile.png` })
    }
    await ctx.close()
  }
  // phone: Today and the year recap (390 × 844 at 2×)
  const phone = await demo(browser, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: "dark", isMobile: true, hasTouch: true })
  await settle(phone.p)
  await phone.p.screenshot({ path: `${OUT}/mobile.png` })
  await phone.p.goto("/en/wrapped"); await settle(phone.p)
  await phone.p.screenshot({ path: `${OUT}/wrapped.png` })
  await phone.ctx.close()
  // an invite, as someone without an account sees it
  const visitor = await browser.newContext({ viewport: { width: 540, height: 560 }, colorScheme: "light", reducedMotion: "reduce" })
  const v = await visitor.newPage()
  await v.goto(`/en/i/${INVITE}`); await settle(v)
  await v.screenshot({ path: `${OUT}/invite.png` })
  await visitor.close()
})

test("checkin gif", async ({ browser }) => {
  // one check-in, before and after, joined into docs/screenshots/checkin.gif (sharp)
  const sharp = (await import("sharp")).default
  const ctx = await browser.newContext({ viewport: { width: 760, height: 520 }, deviceScaleFactor: 1, colorScheme: "light" })
  const p = await ctx.newPage()
  await p.goto("/en/login")
  await p.getByLabel("Email").fill("demo@streakly.dev")
  await p.getByLabel("Password").fill("streakly-demo")
  await p.getByRole("button", { name: "Sign in", exact: true }).last().click()
  await expect(p).toHaveURL(/dashboard/)
  // pin the card by its id: a "not done yet" filter would jump to the next card after the click
  const first = p.locator("[id^=habit-]").filter({ has: p.locator('button[aria-pressed="false"][aria-label^="Mark"]') }).first()
  const id = await first.getAttribute("id")
  const card = p.locator(`#${id}`)
  const toggle = card.locator('button[aria-pressed][aria-label^="Mark"]').first()
  await card.scrollIntoViewIfNeeded()
  await p.waitForTimeout(600)
  // a fixed region — the card's top row (the cell, the name, the streak): the card grows after the
  // check-in (a question row appears), so element shots would jump
  const box = (await card.boundingBox())!
  const clip = { x: box.x, y: box.y, width: box.width, height: 92 }
  // two states, before and after the tap: GIF has 256 colors, so the half-filled frames of the
  // real 220 ms fill came out as gray noise
  const before = await p.screenshot({ clip })
  await toggle.click()
  await expect(toggle).toHaveAttribute("aria-pressed", "true")
  await p.waitForTimeout(700)
  const after = await p.screenshot({ clip })
  const frames = [before, after]
  // undo the same toggle: the demo stays as it was
  await toggle.click()
  await expect(toggle).toHaveAttribute("aria-pressed", "false")
  await p.waitForTimeout(800)
  await ctx.close()

  const meta = await sharp(frames[0]).metadata()
  const w = meta.width!, h = meta.height!
  const raws = await Promise.all(frames.map((f) => sharp(f).resize(w, h).ensureAlpha().raw().toBuffer()))
  const gif = await sharp(Buffer.concat(raws), { raw: { width: w, height: h * raws.length, channels: 4, pageHeight: h } as never })
    .gif({ loop: 0, delay: [1400, 2200], effort: 7 })
    .toBuffer()
  writeFileSync(`${OUT}/checkin.gif`, gif)
})
