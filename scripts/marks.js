// Writes the marks in marks/ from the tiles of icon.svg:
//   npm run marks
// The other icons and the lockups copy those tiles as they are, at the same
// coordinates, and crop with their viewBox, so a change to the tiles goes to
// icon.svg first and reaches these files on the next run. The app icons
// (square-*, rounded-*, circle-*) draw their own larger boards around the same
// letter, sized below. The name is Overpass ExtraBold outlined, from Google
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
// hinge stay as they are; signal yellow is kept for the app icons'
// background (the *-signal.svg files)
const DARK = {
    '#2b3139': '#38404b', // flap top
    '#262b32': '#313842', // flap bottom
}

// The app icons, in a 512 frame: two boards a gap apart, with the letters the
// same size in the square and the circle. The square's boards keep the frame's
// color around them; the circle's are the two halves of a disc, in a ring as
// wide as the gap, for avatars cropped to a circle.
const FRAME = 512
const APP = { letter: 200, gap: 16, hinge: 7 }
const SQUARE = { w: 204, h: 344, r: 20 }
// The letters' distance from the middle of the frame: between the square's (110),
// where they sit too far in for the disc's boards, and the even space on both
// sides of each (122), where they drift apart
const CIRCLE = { ring: APP.gap, r: 16, offset: 116 }
// The space around the square's boards in its one-color version, which has no
// background to stand on
const SQUARE_MONO = { margin: 26 }
// The rounded app icon: the square one shrunk into its own margin
const ROUNDED = { size: 464, r: 104 }

const SIGNAL = '#ffc20e'
const FLAPS = { top: '#2b3139', bottom: '#262b32' }
const HINGE = '#13161a'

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

// One board: its shape as a clip path, over the two flaps, letter and hinge
const board = (id, shape, { x, y, w, h }, letterX, scale = 1) => {
    const hinge = APP.hinge * scale
    const rect = (top, height, fill) =>
        `      <rect x="${trim(x)}" y="${trim(top)}" width="${trim(w)}" height="${trim(height)}" fill="${fill}"/>`

    return `    <clipPath id="${id}">${shape}</clipPath>
    <g clip-path="url(#${id})">
${rect(y, h / 2, FLAPS.top)}
${rect(half, h / 2, FLAPS.bottom)}
      <path d="${letterAt(letterX, scale)}" fill="${PAPER}"/>
${rect(half - hinge / 2, hinge, HINGE)}
    </g>`
}

const squareBoards = (scale = 1) => {
    const [w, h, r, gap] = [SQUARE.w, SQUARE.h, SQUARE.r, APP.gap].map(
        (n) => n * scale,
    )

    return [half - gap / 2 - w, half + gap / 2]
        .map((x, i) => {
            const y = half - h / 2

            return board(
                `f${i}`,
                `<rect x="${trim(x)}" y="${trim(y)}" width="${trim(w)}" height="${trim(h)}" rx="${trim(r)}"/>`,
                { x, y, w, h },
                x + w / 2,
                scale,
            )
        })
        .join('\n')
}

// Half a disc on either side of the gap, its two corners rounded by arcs that
// touch the straight edge and the disc's
const circleBoards = () => {
    const R = half - CIRCLE.ring
    const { r } = CIRCLE
    const edge = APP.gap / 2
    const cy = Math.sqrt((R - r) ** 2 - (edge + r) ** 2)
    const k = R / (R - r)

    return [-1, 1]
        .map((side, i) => {
            const at = (x, y) => `${trim(half + side * x)} ${trim(half + y)}`
            const sweep = side > 0 ? 1 : 0
            const arc = (radius, x, y) =>
                `A${radius} ${radius} 0 0 ${sweep} ${at(x, y)}`
            const d = `M${at(edge, -cy)}${arc(r, (edge + r) * k, -cy * k)}${arc(R, (edge + r) * k, cy * k)}${arc(r, edge, cy)}Z`

            return board(
                `f${i}`,
                `<path d="${d}"/>`,
                {
                    x: side > 0 ? half + edge : half - R,
                    y: half - R,
                    w: R - edge,
                    h: 2 * R,
                },
                half + side * CIRCLE.offset,
            )
        })
        .join('\n')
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

// The app icons, on signal yellow and on departure-board dark
const frame = `<rect width="${FRAME}" height="${FRAME}" fill="${SIGNAL}"/>`
const margin = (FRAME - ROUNDED.size) / 2
const roundedFrame = `<rect x="${margin}" y="${margin}" width="${ROUNDED.size}" height="${ROUNDED.size}" rx="${ROUNDED.r}" fill="${SIGNAL}"/>`
for (const [shape, background, boards] of [
    ['square', frame, squareBoards()],
    ['rounded', roundedFrame, squareBoards(ROUNDED.size / FRAME)],
    ['circle', frame, circleBoards()],
]) {
    startBox(0, 0, FRAME, FRAME)
    write(`${shape}-signal.svg`, `  ${background}`, boards)
    startBox(0, 0, FRAME, FRAME)
    write(
        `${shape}-board.svg`,
        `  ${background.replace(SIGNAL, BOARD)}`,
        onDark(boards),
    )
}

// The square's boards alone in one color, as icon-mono.svg is made, cropped to
// a square around them
const [left, top] = [half - APP.gap / 2 - SQUARE.w, half - SQUARE.h / 2]
const edge = left - SQUARE_MONO.margin
startBox(edge, edge, FRAME - edge, FRAME - edge)
write(
    'square-mono.svg',
    mono(
        [left, half + APP.gap / 2]
            .map(
                (x) =>
                    roundedRect(x, top, SQUARE.w, SQUARE.h, SQUARE.r) +
                    letterAt(x + SQUARE.w / 2, 1),
            )
            .join(''),
    ),
)
