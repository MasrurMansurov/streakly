import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { JoinExperimentButton, LeaveExperimentButton, NightTap, RevealSeen } from "@/components/lab/lab-client"
import { Link } from "@/components/link"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { intlLocale, type Locale } from "@/i18n"
import { getT } from "@/i18n/server"
import { getLab, type LabView } from "@/lib/data"
import { addDays, diffDays, type ISODate } from "@/lib/dates"
import { analyze, assignment, conditionOn, LAB_PROTOCOLS, labProtocol, pairs, revealOpen, type LabProtocol, type Season } from "@/lib/lab"
import { OPEN_CHALLENGE } from "@/lib/open-challenge"
import { indexableMetadata } from "@/lib/seo"
import { typo } from "@/lib/typography"
import { cn } from "@/lib/utils"

type Props = { params: Promise<{ locale: string; slug: string }> }
type T = Awaited<ReturnType<typeof getT>>

/** Known at build time: the page shell is static, the personal part streams in. */
export function generateStaticParams() {
  return LAB_PROTOCOLS.map((p) => ({ slug: p.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, locale } = await params
  if (!labProtocol(slug)) return {}
  const { t } = await getT()
  return {
    title: t.lab.title,
    description: t.lab.metaDescription,
    ...indexableMetadata(locale as Locale, `/lab/${slug}`, `/${locale}/lab/${slug}/opengraph-image`),
  }
}

/**
 * A Streakly Lab experiment: the question, how it works, an honest note on what
 * a month can tell you, and — for a participant — tonight, the nights so far
 * and, after the season, the result. The analysis is pre-registered in lib/lab.ts.
 */
export default async function LabPage({ params }: Props) {
  const { slug } = await params
  const p = labProtocol(slug)
  if (!p) notFound()
  const { t, locale } = await getT()
  const l = t.lab
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto grid w-full max-w-2xl flex-1 content-start gap-10 px-4 py-10 sm:py-14">
        <header className="grid gap-3">
          <h1 className="font-brand text-3xl leading-tight font-semibold text-balance sm:text-4xl">{l.title}</h1>
          <p className="text-sm text-muted-foreground tabular-nums">
            {l.dates}
            <Suspense fallback={null}>
              <Members slug={p.slug} t={t} />
            </Suspense>
          </p>
          <p className="max-w-prose text-pretty">{typo(locale, l.lead)}</p>
        </header>

        <section aria-labelledby="how" className="grid gap-3">
          <h2 id="how" className="text-lg font-semibold">
            {l.howTitle}
          </h2>
          <ol className="grid max-w-prose gap-2 text-sm">
            {l.how.map((step, i) => (
              <li key={i} className="flex gap-3">
                <span className="w-4 shrink-0 text-muted-foreground tabular-nums">{i + 1}</span>
                <span>{typo(locale, step)}</span>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="nights" className="grid gap-3">
          <h2 id="nights" className="text-lg font-semibold">
            {l.nightsTitle}
          </h2>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            {(["A", "B"] as const).map((c) => (
              <div key={c} className="flex gap-3 rounded-xl border bg-card p-4">
                <NightCell condition={c} className="mt-0.5 size-5" />
                <div className="grid content-start gap-0.5">
                  <dt className="font-medium">{c === "A" ? l.nightA : l.nightB}</dt>
                  <dd className="text-muted-foreground">{typo(locale, c === "A" ? l.nightAText : l.nightBText)}</dd>
                </div>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="honest" className="grid gap-2">
          <h2 id="honest" className="text-lg font-semibold">
            {l.honestTitle}
          </h2>
          <p className="max-w-prose text-sm text-muted-foreground">{typo(locale, l.honest)}</p>
        </section>

        <section aria-label={l.join} className="grid gap-4 rounded-xl border bg-card p-5 shadow-xs">
          <Suspense fallback={<Skeleton className="h-24 rounded-lg" />}>
            <Participation p={p} t={t} locale={locale} />
          </Suspense>
        </section>

        <p className="text-sm">
          <Link href={`/c/${OPEN_CHALLENGE}`} className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            {l.alsoChallenge}
          </Link>
        </p>
      </main>
      <SiteFooter />
    </>
  )
}

async function Members({ slug, t }: { slug: string; t: T["t"] }) {
  const view = await getLab(slug)
  return <> · {t.lab.members(view?.members ?? 0)}</>
}

/** "As usual" is a plain cell, "phone outside" the same cell hatched — texture, not a second color. */
function NightCell({ condition, className, faint }: { condition: "A" | "B"; className?: string; faint?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-block shrink-0 rounded-[3px]",
        condition === "A" ? "bg-heat-2" : "cell-hatch bg-done-soft text-done",
        faint && "opacity-35",
        className
      )}
    />
  )
}

async function Participation({ p, t, locale }: { p: LabProtocol; t: T["t"]; locale: Locale }) {
  const l = t.lab
  const view = await getLab(p.slug)
  if (!view) notFound()
  const { viewer, today } = view

  if (!viewer) {
    return (
      <div className="grid gap-3">
        <p className="text-sm text-muted-foreground">{typo(locale, l.consent)}</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button size="lg" className="h-11" render={<Link href="/login?signup=1" />}>
            {l.signUp}
          </Button>
          <Link href="/login" className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            {l.haveAccount}
          </Link>
        </div>
      </div>
    )
  }
  if (viewer.isGuest) {
    return (
      <div className="grid gap-3">
        <p className="text-sm">{typo(locale, l.guest)}</p>
        <Button size="lg" className="h-11 w-fit" render={<Link href="/login?signup=1" />}>
          {l.signUp}
        </Button>
      </div>
    )
  }
  if (!viewer.me) {
    if (today > p.joinUntil) return <p className="text-sm text-muted-foreground">{l.closed}</p>
    return (
      <div className="grid gap-3">
        <p className="text-sm text-muted-foreground">{typo(locale, l.consent)}</p>
        <JoinExperimentButton slug={p.slug} />
      </div>
    )
  }
  // my own season, as stored when I joined (the analysis is computed on it)
  return <MySeason p={viewer.me.season} view={view} me={viewer.me} t={t} locale={locale} />
}

function MySeason({ p, view, me, t, locale }: { p: Season; view: LabView; me: NonNullable<NonNullable<LabView["viewer"]>["me"]>; t: T["t"]; locale: Locale }) {
  const l = t.lab
  const { today } = view
  const tonight = conditionOn(p, me.seed, me.joinedOn, today)
  const lastNight = conditionOn(p, me.seed, me.joinedOn, addDays(today, -1))
  const data = pairs(p, me.seed, me.joinedOn, me.ratings, today)
  // my nights whose morning has come: from the start (or the day I joined) to the last night with a morning by now
  const first = me.joinedOn > p.start ? me.joinedOn : p.start
  const lastWithMorning = addDays(today, -p.outcomeLag) < p.end ? addDays(today, -p.outcomeLag) : p.end
  const elapsed = Math.max(0, diffDays(first, lastWithMorning) + 1)
  const open = revealOpen(p, me.ratings, today)

  return (
    <div className="grid gap-4">
      <div className="grid gap-1">
        <p className="font-medium">
          {today < p.start ? l.joined : tonight ? `${l.night(tonight.night, tonight.total)} · ${l.tonight[tonight.condition]}` : l.seasonOver}
        </p>
        {today < p.start && <p className="text-sm text-muted-foreground">{typo(locale, l.startsOn)}</p>}
        {!open && today >= p.start && <p className="text-sm text-muted-foreground">{l.rated(data.length, elapsed)}</p>}
      </div>

      {!me.remindersOn && !open && (
        <p className="text-sm">
          {l.remindersOff}{" "}
          <Link href="/settings#notifications" className="underline underline-offset-4">
            {l.remindersLink}
          </Link>
        </p>
      )}

      {lastNight?.condition === "B" && !open && (
        <NightTap slug={p.slug} night={addDays(today, -1)} value={me.followed.get(addDays(today, -1)) ?? null} />
      )}

      {today >= p.start && <Strip p={p} me={me} today={today} t={t} />}

      {open ? <Result p={p} me={me} data={data} t={t} locale={locale} /> : today >= p.start && <p className="text-xs text-muted-foreground">{l.sealedUntil}</p>}

      {!open && <LeaveExperimentButton slug={p.slug} />}
    </div>
  )
}

/** The nights so far: plain = as usual, hatched = phone outside; faint until the morning is rated. Future nights aren't shown. */
function Strip({ p, me, today, t }: { p: Season; me: NonNullable<NonNullable<LabView["viewer"]>["me"]>; today: ISODate; t: T["t"] }) {
  const l = t.lab
  const conditions = assignment(p, me.seed)
  const nights = conditions
    .map((condition, i) => ({ day: addDays(p.start, i), condition }))
    .filter((n) => n.day >= me.joinedOn && n.day < today)
  if (nights.length === 0) return null
  return (
    <figure className="grid gap-2">
      <figcaption className="text-sm">{l.yourNights}</figcaption>
      <div aria-hidden className="grid grid-cols-[repeat(16,minmax(0,1fr))] gap-1 sm:grid-cols-[repeat(31,minmax(0,1fr))]">
        {nights.map((n) => (
          <NightCell
            key={n.day}
            condition={n.condition}
            faint={me.ratings.get(addDays(n.day, p.outcomeLag))?.[p.outcome] == null}
            className="aspect-square w-full"
          />
        ))}
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <NightCell condition="A" className="size-3" /> {l.legendA}
        </span>
        <span className="flex items-center gap-1.5">
          <NightCell condition="B" className="size-3" /> {l.legendB}
        </span>
        <span className="flex items-center gap-1.5">
          <NightCell condition="A" faint className="size-3" /> {l.legendUnrated}
        </span>
      </p>
    </figure>
  )
}

function Result({ p, me, data, t, locale }: { p: Season; me: NonNullable<NonNullable<LabView["viewer"]>["me"]>; data: ReturnType<typeof pairs>; t: T["t"]; locale: Locale }) {
  const l = t.lab
  const r = analyze(p, me.seed, data)
  const one = new Intl.NumberFormat(intlLocale[locale], { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  const signedFormat = new Intl.NumberFormat(intlLocale[locale], { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: "exceptZero" })
  // a real minus sign, not a hyphen
  const signed = { format: (x: number) => signedFormat.format(x).replace("-", "−") }
  // "did it happen?" counts only on phone-outside nights of my season
  const myB = assignment(p, me.seed)
    .map((c, i) => ({ c, day: addDays(p.start, i) }))
    .filter((n) => n.c === "B" && n.day >= me.joinedOn)
  const bNights = myB.length
  const done = myB.filter((n) => me.followed.get(n.day) === true).length
  return (
    <section aria-labelledby="result" className="grid gap-2 border-t pt-4">
      <RevealSeen slug={p.slug} />
      <h2 id="result" className="font-medium">
        {l.resultTitle}
      </h2>
      {r.level === "notEnough" ? (
        <p className="text-sm">{typo(locale, l.result.notEnough(r.nA, r.nB))}</p>
      ) : (
        <>
          <p className="text-sm">
            {typo(
              locale,
              r.level === "clear"
                ? l.result.clear(one.format(r.meanB), one.format(r.meanA), r.diff > 0)
                : r.level === "same"
                  ? l.result.same
                  : r.level === "unclear"
                    ? l.result.unclear(one.format(r.meanB), one.format(r.meanA))
                    : l.result.early
            )}
          </p>
          <p className="text-sm text-muted-foreground tabular-nums">{l.range(signed.format(r.interval[0]), signed.format(r.interval[1]))}</p>
        </>
      )}
      <p className="text-sm text-muted-foreground">{l.adherence(done, bNights)}</p>
      <p className="text-sm">{l.next}</p>
    </section>
  )
}
