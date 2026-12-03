"use client"

import { ChevronRightIcon } from "lucide-react"

import { NightTap } from "@/components/lab/lab-client"
import { Link } from "@/components/link"
import { useI18n } from "@/i18n/client"
import { anyProtocol, type LabLine as Line } from "@/lib/lab"
import { labCopy } from "@/lib/lab-copy"
import { cn } from "@/lib/utils"

/**
 * The experiment on Today. Before and after the season: one quiet link row,
 * like the Progress teaser. During it: tonight's condition as a line of type,
 * a nudge to rate the morning (that rating *is* last night's result), and the
 * optional "did it happen?" after a phone-outside night.
 */
export function LabLine({ line }: { line: Line }) {
  const { t } = useI18n()
  const l = t.lab
  const protocol = anyProtocol(line.slug)
  if (!protocol) return null
  const c = labCopy(t, protocol)
  const href = `/lab/${line.slug}`

  if (line.kind !== "night") {
    const text = line.kind === "invite" ? l.dashJoin : line.kind === "upcoming" ? l.dashIn(c.short, line.daysTo) : line.kind === "waiting" ? l.dashWaiting : l.dashResult
    return (
      <Link href={href} className="group flex items-center gap-3 rounded-xl border bg-card px-4 py-3 text-sm transition-colors hover:bg-muted/50">
        <span className="min-w-0 flex-1 truncate">{text}</span>
        <ChevronRightIcon className="size-4 text-muted-foreground transition group-hover:translate-x-0.5" />
      </Link>
    )
  }

  return (
    <section aria-label={c.short} className="grid gap-2.5 rounded-xl border bg-card px-4 py-3 text-sm">
      <Link href={href} className="group flex items-center gap-3">
        <span
          aria-hidden
          className={cn("size-3.5 shrink-0 rounded-[3px]", line.tonight === "A" ? "bg-muted-foreground/45" : "cell-hatch bg-change/15 text-change")}
        />
        <span className="min-w-0 flex-1">
          <span className="text-muted-foreground tabular-nums">{l.night(line.night, line.total)} · </span>
          <span className="font-medium">{c.tonight[line.tonight]}</span>
        </span>
        <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5" />
      </Link>
      {line.rateMorning && <p className="text-muted-foreground">{c.rateMorning}</p>}
      {line.lastNightB && <NightTap slug={line.slug} night={line.lastNightB.day} value={line.lastNightB.followed} />}
    </section>
  )
}
