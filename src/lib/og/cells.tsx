/** A strip of day cells for link previews (next/og): the heatmap motif of the app. */
export const OG_DONE = "#7fc489"
export const OG_EMPTY = "#23211d"
/** a Lab "as usual" night: neutral (dark theme) */
export const OG_USUAL = "#6f6b63"
/** a Lab "change" night: clay (dark theme) */
export const OG_CHANGE = "#e19678"

export function CellStrip({ cells, size = 26, gap = 7 }: { cells: ("done" | "empty" | "hatched" | "usual")[]; size?: number; gap?: number }) {
  return (
    <div style={{ display: "flex", gap }}>
      {cells.map((c, i) => (
        <div
          key={i}
          style={{
            width: size,
            height: size,
            borderRadius: 6,
            // the renderer can't take an undefined style value: the hatching goes only where it's used
            ...(c === "hatched"
              ? { backgroundColor: "#3b2a23", backgroundImage: `repeating-linear-gradient(135deg, ${OG_CHANGE} 0px, ${OG_CHANGE} 3px, transparent 3px, transparent 8px)` }
              : { backgroundColor: c === "done" ? OG_DONE : c === "usual" ? OG_USUAL : OG_EMPTY }),
          }}
        />
      ))}
    </div>
  )
}
