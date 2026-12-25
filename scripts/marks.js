// Writes the marks in marks/ from the tiles of icon.svg:
//   npm run marks
// The other icons and the lockups copy those tiles as they are, at the same
// coordinates, and crop with their viewBox, so a change to the tiles goes to
// icon.svg first and reaches these files on the next run. The app icons
// (square-*, rounded-*, circle-*) are one flap that fills the frame, with that
// letter alone, sized below. The name is Overpass ExtraBold outlined, from Google
// Fonts (see fonts.js), so the files need no font. Change the sizes and
// spacing below, then run it again.
import { readFileSync, writeFileSync } from 'node:fs'
import { create } from 'fontkitten'
import { ROOT, googleFont } from './fonts.js'

const MARKS = `${ROOT}/marks`
const NAME = 'Soaring Symbols'

const BOARD = '#1f242b'
const PAPER = '#ecebe4'
const MONO = '#000000'

// The tiles in icon.svg
const TILES = { x0: 65, x1: 447, y0: 127, y1: 385, w: 184, h: 258, r: 18 }

// On dark, the flaps a step lighter so they stand off the background, as the
// website's in dark mode: #38404b, and 12% darker below. The letters and the
// hinge stay as they are; signal yellow is kept for the app icons, as the
// flap (*-signal.svg) or the letter (*-board.svg)
const DARK = {
    '#2b3139': '#38404b', // flap top
    '#262b32': '#313842', // flap bottom
}

// The app icons, in a 512 frame: the icon is one flap, which fills the frame
// with no board around it, so the corners its place rounds, or the circle it
// crops, are the flap's own. One letter, 66% of the frame high, holds at 16px,
// where the two tiles of icon.svg blur. The hinge is thin, as a line any
// thicker reads as the letter struck through.
const FRAME = 512
const APP = { letter: 338, hinge: 5 }
// The rounded app icon: the square one shrunk into its own margin
const ROUNDED = { size: 464, r: 104 }
// The corners of the one-color version, which no place rounds for it
const SQUARE_MONO = { r: 112 }
// The outline icon: the rounded icon's shape as a line, about 1.6px wide at the
// 24px of an app's toolbar, and a smaller letter that clears it
const OUTLINE = { line: 34, letter: 270 }

const SIGNAL = '#ffc20e'
const FLAPS = { top: '#2b3139', bottom: '#262b32' }
const HINGE = '#13161a'
// The app icon's two colorways, each the other's negative: the lower flap a
// step darker than the upper, and on signal the hinge darker again
const APP_COLORS = {
    signal: { top: SIGNAL, bottom: '#f0b60d', hinge: '#c7970b', letter: BOARD },
    board: { ...FLAPS, hinge: HINGE, letter: SIGNAL },
}

// The name: caps 150 high beside the tiles, centred on them and 110 after
// them; 120 high under them, 100 below and centred
const WIDE = { cap: 150, gap: 110 }
const STACKED = { cap: 120, gap: 100 }
// Overpass's cap height, in units of 2000 to the em, and tracking-tight as
// in the website's header
const CAP_HEIGHT = 1400
const TRACKING = -0.025

const [overpass] = await googleFont('Overpass', [800])
const font = create(readFileSync(overpass))

const source = readFileSync(`${MARKS}/icon.svg`, 'utf8').split('\n')
const tiles = source
    .slice(
        source.findIndex((line) => line.includes('<clipPath')),
        source.findIndex((line) => line.startsWith('</svg>')),
    )
    .join('\n')
const letters = [...tiles.matchAll(/<path d="([^"]+)"/g)].map((m) => m[1])

// The first letter's middle and height, from the ends of its curves
const LETTER = (() => {
    const numbers = letters[0].match(/-?[\d.]+/g).map(Number)
    const xs = numbers.filter((_, i) => i % 2 === 0)
    const ys = numbers.filter((_, i) => i % 2 === 1)
    const [x0, x1] = [Math.min(...xs), Math.max(...xs)]
    const [y0, y1] = [Math.min(...ys), Math.max(...ys)]

    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, h: y1 - y0 }
})()

const fixed = (n) => n.toFixed(2)
const trim = (n) => String(Math.round(n * 100) / 100)

// The box each file's viewBox crops to, grown by every point drawn
let box
const startBox = (x0, y0, x1, y1) => (box = { x0, y0, x1, y1 })
const grow = (x, y) => {
    box.x0 = Math.min(box.x0, x)
    box.y0 = Math.min(box.y0, y)
    box.x1 = Math.max(box.x1, x)
    box.y1 = Math.max(box.y1, y)
}

const COMMANDS = {
    moveTo: 'M',
    lineTo: 'L',
    quadraticCurveTo: 'Q',
    bezierCurveTo: 'C',
    closePath: 'Z',
}

// The name as one path, caps capHeight high on the baseline, from x or,
// centred, around it
const outline = (capHeight, x, baseline, centred = false) => {
    const glyphs = font.glyphsForString(NAME)
    const scale = capHeight / CAP_HEIGHT
    const track = TRACKING * font.unitsPerEm
    const width =
        glyphs.reduce((w, g) => w + (g.advanceWidth + track) * scale, 0) -
        track * scale
    let pen = centred ? x - width / 2 : x
    let d = ''
    for (const glyph of glyphs) {
        for (const { command, args } of glyph.path.commands) {
            const points = []
            for (let i = 0; i < args.length; i += 2) {
                const px = pen + args[i] * scale
                const py = baseline - args[i + 1] * scale
                grow(px, py)
                points.push(`${fixed(px)} ${fixed(py)}`)
            }
            d += COMMANDS[command] + points.join(' ')
        }
        pen += (glyph.advanceWidth + track) * scale
    }

    return d
}

const roundedRect = (x, y, w, h, r) =>
    `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`

// The simple mark: the tiles alone in one color with their letters cut out
// and no hinge, so it holds at 16px
const monoTiles = [TILES.x0, TILES.x1 - TILES.w]
    .map(
        (x, i) =>
            roundedRect(x, TILES.y0, TILES.w, TILES.h, TILES.r) + letters[i],
    )
    .join('')

const onDark = (svg) =>
    svg.replace(
        /fill="(#[0-9a-f]{6})"/g,
        (_, hex) => `fill="${DARK[hex] ?? hex}"`,
    )
const darkTiles = onDark(tiles)
const name = (d, fill) => `  <path d="${d}" fill="${fill}"/>`
const mono = (d) => `  <path d="${d}" fill="${MONO}" fill-rule="evenodd"/>`

const write = (file, ...lines) => {
    const viewBox = [box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0]
        .map(trim)
        .join(' ')
    writeFileSync(
        `${MARKS}/${file}`,
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img">
  <title>Soaring Symbols</title>
${lines.join('\n')}
</svg>
`,
    )
    console.log(`marks/${file}`)
}

// The app icons. Every number is worked out here rather than left to a
// transform, so the files stay plain.
const half = FRAME / 2

// The letter, centred on x and the middle of the frame, for icons drawn at
// `scale`
const letterAt = (x, scale) => {
    const k = (APP.letter * scale) / LETTER.h
    let isX = false

    return letters[0].replace(/-?[\d.]+/g, (n) => {
        isX = !isX

        return fixed(isX ? x + (n - LETTER.x) * k : half + (n - LETTER.y) * k)
    })
}

// The flap: its two halves, the letter and the hinge over it, filling the
// frame, or at `scale` and clipped to its own rounded corners
const flap = ({ top, bottom, hinge, letter }, scale = 1, r = 0) => {
    const size = FRAME * scale
    const edge = (FRAME - size) / 2
    const line = APP.hinge * scale
    const rect = (y, height, fill) =>
        `<rect${edge ? ` x="${trim(edge)}"` : ''}${y ? ` y="${trim(y)}"` : ''} width="${trim(size)}" height="${trim(height)}" fill="${fill}"/>`
    const parts = [
        rect(edge, size / 2, top),
        rect(half, size / 2, bottom),
        `<path d="${letterAt(half, scale)}" fill="${letter}"/>`,
        rect(half - line / 2, line, hinge),
    ]
    if (!r) return parts.map((part) => `  ${part}`).join('\n')

    return `  <clipPath id="f0"><rect x="${trim(edge)}" y="${trim(edge)}" width="${trim(size)}" height="${trim(size)}" rx="${trim(r)}"/></clipPath>
  <g clip-path="url(#f0)">
${parts.map((part) => `    ${part}`).join('\n')}
  </g>`
}

const onTiles = () => startBox(TILES.x0, TILES.y0, TILES.x1, TILES.y1)
const middle = (TILES.y0 + TILES.y1) / 2
const centre = (TILES.x0 + TILES.x1) / 2
const wideBaseline = middle + WIDE.cap / 2

// The icon: the tiles alone, as in the website's header, and recolored for
// dark backgrounds
onTiles()
write('icon.svg', tiles)
onTiles()
write('icon-dark.svg', darkTiles)
onTiles()
write('icon-mono.svg', mono(monoTiles))

// Horizontal: the name beside the tiles, in board on light and paper on dark
onTiles()
write(
    'logo.svg',
    tiles,
    name(outline(WIDE.cap, TILES.x1 + WIDE.gap, wideBaseline), BOARD),
)
onTiles()
write(
    'logo-dark.svg',
    darkTiles,
    name(outline(WIDE.cap, TILES.x1 + WIDE.gap, wideBaseline), PAPER),
)
onTiles()
write(
    'logo-mono.svg',
    mono(monoTiles + outline(WIDE.cap, TILES.x1 + WIDE.gap, wideBaseline)),
)

// Stacked: the name on one line under the mark
const under = (bottom) => bottom + STACKED.gap + STACKED.cap
onTiles()
write(
    'logo-stacked.svg',
    tiles,
    name(outline(STACKED.cap, centre, under(TILES.y1), true), BOARD),
)
onTiles()
write(
    'logo-stacked-dark.svg',
    darkTiles,
    name(outline(STACKED.cap, centre, under(TILES.y1), true), PAPER),
)
onTiles()
write(
    'logo-stacked-mono.svg',
    mono(monoTiles + outline(STACKED.cap, centre, under(TILES.y1), true)),
)

// The app icons, on signal yellow and on departure-board dark. The square and
// the circle are the same drawing, since the place that shows one does the
// cropping; each keeps its file, so a place takes the one named for its shape.
for (const [variant, colors] of Object.entries(APP_COLORS)) {
    for (const shape of ['square', 'circle']) {
        startBox(0, 0, FRAME, FRAME)
        write(`${shape}-${variant}.svg`, flap(colors))
    }
    startBox(0, 0, FRAME, FRAME)
    write(
        `rounded-${variant}.svg`,
        flap(colors, ROUNDED.size / FRAME, ROUNDED.r),
    )
}

// The flap alone in one color, as icon-mono.svg is made: its own rounded
// corners, the letter cut out and no hinge, so it holds at 16px
startBox(0, 0, FRAME, FRAME)
write(
    'square-mono.svg',
    mono(roundedRect(0, 0, FRAME, FRAME, SQUARE_MONO.r) + letterAt(half, 1)),
)

// The outline: the rounded icon's edge as a ring, with the letter inside, for
// toolbars whose other icons are lines
const margin = (FRAME - ROUNDED.size) / 2
const inner = margin + OUTLINE.line
startBox(0, 0, FRAME, FRAME)
write(
    'square-outline.svg',
    mono(
        roundedRect(margin, margin, ROUNDED.size, ROUNDED.size, ROUNDED.r) +
            roundedRect(
                inner,
                inner,
                FRAME - 2 * inner,
                FRAME - 2 * inner,
                ROUNDED.r - OUTLINE.line,
            ) +
            letterAt(half, OUTLINE.letter / APP.letter),
    ),
)
