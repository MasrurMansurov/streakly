/**
 * Habit color palette. The keys are stored in the database (habits.color) and
 * never change; the shades are Daylab tokens (globals.css, --habit-*): muted,
 * one lightness, dot ≥ 3.8:1 and ink text ≥ 6.5:1 in both themes.
 * Class names are written out in full so Tailwind can detect them at build time.
 * `hex` is the light-theme dot, for places that can't read CSS variables (OG cards, canvas).
 */
export const HABIT_COLORS = {
  emerald: { hex: "#54915d", dot: "bg-habit-emerald", soft: "bg-habit-emerald/15", ring: "ring-habit-emerald", text: "text-habit-emerald-ink" },
  sky: { hex: "#5188a7", dot: "bg-habit-sky", soft: "bg-habit-sky/15", ring: "ring-habit-sky", text: "text-habit-sky-ink" },
  violet: { hex: "#94719f", dot: "bg-habit-violet", soft: "bg-habit-violet/15", ring: "ring-habit-violet", text: "text-habit-violet-ink" },
  rose: { hex: "#b96462", dot: "bg-habit-rose", soft: "bg-habit-rose/15", ring: "ring-habit-rose", text: "text-habit-rose-ink" },
  amber: { hex: "#a8742a", dot: "bg-habit-amber", soft: "bg-habit-amber/15", ring: "ring-habit-amber", text: "text-habit-amber-ink" },
  slate: { hex: "#838078", dot: "bg-habit-slate", soft: "bg-habit-slate/15", ring: "ring-habit-slate", text: "text-habit-slate-ink" },
} as const

export type HabitColor = keyof typeof HABIT_COLORS

export const HABIT_COLOR_NAMES = Object.keys(HABIT_COLORS) as [HabitColor, ...HabitColor[]]

export function habitColor(color: string) {
  return HABIT_COLORS[(color in HABIT_COLORS ? color : "emerald") as HabitColor]
}
