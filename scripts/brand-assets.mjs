// Draws Daylab's symbol and app icons from one geometry and writes every file
// that browsers, phones and link previews ask for. Run after changing the mark:
//
//   node scripts/brand-assets.mjs
//
// The symbol: a 2×2 fragment of the day grid. Three cells are filled (days
// marked), the fourth is only outlined (today, still open — or, in the Lab, the
// one night that's different). Few shapes and no thin strokes, so it holds at 16 px
// and in one color. src/components/logo.tsx draws the same rects in JSX.
import { writeFileSync } from "node:fs"
import sharp from "sharp"

const MOSS = "#367341"
const PAPER = "#fbfaf7"

/** The symbol in a 64×64 box: cells 21, gap 6, 8 from the edge. `s` = outline stroke. */
export function symbol(color, s = 4.5) {
  const h = s / 2
  return [
    `<rect x="8" y="8" width="21" height="21" rx="5" fill="${color}"/>`,
    `<rect x="35" y="8" width="21" height="21" rx="5" fill="${color}"/>`,
    `<rect x="8" y="35" width="21" height="21" rx="5" fill="${color}"/>`,
    `<rect x="${35 + h}" y="${35 + h}" width="${21 - s}" height="${21 - s}" rx="${5 - h}" fill="none" stroke="${color}" stroke-width="${s}"/>`,
  ].join("")
}

const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${body}</svg>\n`
/** The symbol scaled about the center. */
const scaled = (k, color, s) => `<g transform="translate(${32 - 32 * k} ${32 - 32 * k}) scale(${k})">${symbol(color, s)}</g>`

// the plain symbol (moss on transparent) — README, docs, link previews
const mark = svg(symbol(MOSS))
// a rounded moss tile — browser tab, "any" install icons. Thicker outline: it's drawn at 16 px
const tile = svg(`<rect width="64" height="64" rx="14" fill="${MOSS}"/>${scaled(0.7, PAPER, 6)}`)
// full bleed — iOS home screen and Android's maskable icon (the symbol stays inside the central 80% circle)
const bleed = svg(`<rect width="64" height="64" fill="${MOSS}"/>${scaled(0.56, PAPER, 5)}`)

writeFileSync("public/brand/mark.svg", mark)
writeFileSync("public/brand/mark-full-bleed.svg", bleed)
writeFileSync("src/app/icon.svg", tile)

const png = (src, size) => sharp(Buffer.from(src), { density: 72 * (size / 64) * 4 }).resize(size, size).png().toBuffer()

writeFileSync("public/icons/icon-192.png", await png(tile, 192))
writeFileSync("public/icons/icon-512.png", await png(tile, 512))
writeFileSync("public/icons/maskable-512.png", await png(bleed, 512))
// apple-icon: opaque, full square (iOS rounds the corners itself)
writeFileSync("src/app/apple-icon.png", await sharp(await png(bleed, 180)).flatten({ background: MOSS }).png().toBuffer())

// favicon.ico: PNG entries (16, 32, 48) in an ICO container
const sizes = [16, 32, 48]
const images = await Promise.all(sizes.map((n) => png(tile, n)))
const header = Buffer.alloc(6 + 16 * sizes.length)
header.writeUInt16LE(0, 0)
header.writeUInt16LE(1, 2)
header.writeUInt16LE(sizes.length, 4)
let offset = header.length
sizes.forEach((n, i) => {
  const e = 6 + 16 * i
  header.writeUInt8(n, e)
  header.writeUInt8(n, e + 1)
  header.writeUInt16LE(1, e + 4) // planes
  header.writeUInt16LE(32, e + 6) // bits per pixel
  header.writeUInt32LE(images[i].length, e + 8)
  header.writeUInt32LE(offset, e + 12)
  offset += images[i].length
})
writeFileSync("src/app/favicon.ico", Buffer.concat([header, ...images]))

console.log("brand assets written")
