/** A strip of day cells for link previews (next/og): the heatmap motif of the app. */
export const OG_DONE = "#7fc489"
export const OG_EMPTY = "#23211d"

export function CellStrip({ cells, size = 26, gap = 7 }: { cells: ("done" | "empty" | "hatched")[]; size?: number; gap?: number }) {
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
              ? { backgroundColor: "#28422c", backgroundImage: `repeating-linear-gradient(135deg, ${OG_DONE} 0px, ${OG_DONE} 3px, transparent 3px, transparent 8px)` }
              : { backgroundColor: c === "done" ? OG_DONE : OG_EMPTY }),
          }}
        />
      ))}
    </div>
  )
}
