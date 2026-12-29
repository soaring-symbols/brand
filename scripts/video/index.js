// Renders the project's intro video: frames drawn here and rendered with
// resvg, the airline marks from the `soaring-symbols` package, the music
// from music.js, then encoded and muxed with AVFoundation (macOS only).
//
//     npm run video [-- <out.mp4>] [--music=bright|drive]
//
// Without a path it writes node_modules/.cache/brand/video/intro.mp4; the
// music is `bright` unless `--music` picks another track from music.js.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Resvg } from '@resvg/resvg-js'
import { listAirlines } from 'soaring-symbols'
import { ECOSYSTEM, badge as appBadge } from '../ecosystem.js'
import { ROOT, googleFont } from '../fonts.js'
import { TRACKS, writeMusic } from './music.js'

const W = 1920
const H = 1080
const FPS = 30
// Each scene's start; the next one's start is its end.
const SCENES = {
    title: 0,
    wall: 3,
    variants: 7.5,
    tails: 11.5,
    alliances: 14.5,
    code: 17,
    ecosystem: 21,
    outro: 25.5,
}
// 29.5 s, under the 30 s many places cap a video at.
const END = 29.5

const WORK = `${ROOT}/node_modules/.cache/brand/video`
const args = process.argv.slice(2)
const OUT = resolve(
    args.find((a) => !a.startsWith('--')) ?? `${WORK}/intro.mp4`,
)
const MUSIC = args.find((a) => a.startsWith('--music='))?.slice(8) ?? 'bright'
if (!TRACKS[MUSIC]) {
    throw new Error(
        `Unknown --music=${MUSIC}: pick ${Object.keys(TRACKS).join(' or ')}`,
    )
}
const DIST = dirname(fileURLToPath(import.meta.resolve('soaring-symbols')))

// Brand palette: Board behind, Paper text, Signal yellow as the one accent.
const BG = '#1f242b'
const PAPER = '#ecebe4'
const MUTED = '#a9aca5'
const DIM = '#767b82'
const LINE = '#38404b'
const CARD = '#2a3038'
const ACCENT = '#ffc20e'
const SANS = 'Overpass'
const MONO = 'Overpass Mono'

const svgUri = (file) =>
    `data:image/svg+xml;base64,${readFileSync(file).toString('base64')}`
const mark = (slug, file) => svgUri(`${DIST}/airlines/${slug}/${file}.svg`)

const airlines = listAirlines()
// Each airline's own icon once: no defunct ones, no shared marks.
let seed = 7
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const icons = airlines
    .filter((a) => !a.defunct && !a.marks && a.assets.icon?.color)
    .map((a) => mark(a.slug, 'icon'))
for (let i = icons.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[icons[i], icons[j]] = [icons[j], icons[i]]
}
const drift = icons.slice(0, 18).map((u) => ({
    u,
    x: rand() * W,
    y: rand() * H,
    s: 50 + rand() * 60,
    v: 20 + rand() * 40,
    o: 0.05 + rand() * 0.06,
}))
// Six tails, the ones the Product Hunt gallery shows
// Two rows of tails, from every region.
const tails = [
    'singapore-airlines',
    'china-southern-airlines',
    'lufthansa',
    'air-canada',
    'eva-air',
    'turkish-airlines',
    'icelandair',
    'air-new-zealand',
    'thai-airways-international',
    'km-malta-airlines',
    'ethiopian-airlines',
    'cathay-pacific',
    'royal-air-maroc',
    'aer-lingus',
    'korean-air',
    'tarom',
].map((slug) => mark(slug, 'tail'))
// Every current SVG of the collection: logos, stacked ones too, icons and
// tails, each in color, mono and dark. An airline that borrows another's marks
// (`marks`, or only its `marks_types`) adds none. Rounded down to a hundred, and
// one sum: beside the airlines, a count per type would read as marks missing.
const borrows = (a, type) =>
    a.marks && (!a.marks_types || a.marks_types.includes(type))
const svgCount = airlines.flatMap((a) =>
    ['logo', 'logo-stacked', 'icon', 'tail']
        .filter((type) => !borrows(a, type))
        .flatMap((type) =>
            ['color', 'mono', 'dark'].filter((v) => a.assets[type]?.[v]),
        ),
).length
const marksLabel = `${(Math.floor(svgCount / 100) * 100).toLocaleString('en-US')}+ SVG logos, icons and tails`
const alliances = [
    ['star-alliance', 'Star Alliance'],
    ['oneworld', 'oneworld'],
    ['skyteam', 'SkyTeam'],
].map(([slug, name]) => ({
    name,
    u: svgUri(`${DIST}/alliances/${slug}/icon.svg`),
}))
const VARIANTS = ['icon', 'logo', 'logo-stacked', 'logo-dark', 'logo-mono']
const vn = Object.fromEntries(
    VARIANTS.map((f) => [f, mark('vietnam-airlines', f)]),
)

// The brand's dark lockups, with their viewBox's height over width.
const LOCKUPS = {
    stacked: {
        u: svgUri(`${ROOT}/marks/logo-stacked-dark.svg`),
        ratio: 514.51 / 1287.26,
    },
    wide: { u: svgUri(`${ROOT}/marks/logo-dark.svg`), ratio: 258 / 2109.21 },
}

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3)
const easeBack = (x) => {
    const c1 = 1.70158
    const p = clamp(x) - 1

    return 1 + (c1 + 1) * p ** 3 + c1 * p ** 2
}
const esc = (s) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const text = (x, y, s, options = {}) => {
    const {
        size = 48,
        weight = 700,
        fill = PAPER,
        anchor = 'middle',
        family = SANS,
        opacity = 1,
        spacing = 0,
    } = options

    return `<text x="${x}" y="${y}" font-family="${family}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" opacity="${opacity}" letter-spacing="${spacing}">${esc(s)}</text>`
}
const img = (u, x, y, w, h) =>
    `<image href="${u}" x="${x}" y="${y}" width="${w}" height="${h}"/>`
// A white rounded tile of size k centered on (cx, cy), with a mark inside.
const tile = (u, cx, cy, k, radius = 0.22) =>
    `<rect x="${cx - k / 2}" y="${cy - k / 2}" width="${k}" height="${k}" rx="${k * radius}" fill="#ffffff"/>` +
    img(u, cx - k * 0.36, cy - k * 0.36, k * 0.72, k * 0.72)
// A lockup of width w centered on cx, its top at y, scaled about its center.
const lockup = (l, cx, y, w, k = 1) => {
    const h = w * l.ratio

    return img(l.u, cx - (w * k) / 2, y + (h - h * k) / 2, w * k, h * k)
}
const title = (t, a, line) =>
    text(W / 2, 240, line, { size: 64, opacity: easeOut((t - a) / 0.6) })
const subtitle = (t, a, line, y = 310) =>
    text(W / 2, y, line, {
        size: 38,
        weight: 400,
        fill: MUTED,
        opacity: easeOut((t - a - 0.3) / 0.6),
    })

// Airline icons drifting behind every scene, fading out toward the middle.
const background = (t) => {
    const dim =
        Math.max(
            clamp((SCENES.wall - t) / 0.5),
            clamp((t - SCENES.outro + 0.5) / 0.8),
        ) *
            0.6 +
        0.4
    let s = `<rect width="${W}" height="${H}" fill="${BG}"/>`
    s += `<defs><radialGradient id="glow" cx="50%" cy="45%" r="65%"><stop offset="0" stop-color="#2f363f" stop-opacity="0.9"/><stop offset="1" stop-color="${BG}" stop-opacity="0"/></radialGradient></defs>`
    s += `<rect width="${W}" height="${H}" fill="url(#glow)"/>`
    for (const d of drift) {
        const x = ((d.x + d.v * t * 3) % (W + 200)) - 100
        const y = d.y - Math.sin((t + d.x) * 0.5) * 20
        const r = Math.hypot(
            (x + d.s / 2 - W / 2) / 760,
            (y + d.s / 2 - H / 2) / 400,
        )
        const edge = clamp((r - 0.75) / 0.45)
        if (!edge) continue
        s += `<g opacity="${d.o * dim * edge}"><rect x="${x - 8}" y="${y - 8}" width="${d.s + 16}" height="${d.s + 16}" rx="${d.s * 0.25}" fill="#ffffff"/>${img(d.u, x, y, d.s, d.s)}</g>`
    }

    return s
}

const sceneTitle = (t, a) => {
    const p = easeOut((t - a) / 1.2)
    const p2 = easeOut((t - a - 0.6) / 1)
    const y = 230 + (1 - p) * 40

    return (
        `<g opacity="${p}">${lockup(LOCKUPS.stacked, W / 2, y, 860, 0.92 + 0.08 * p)}</g>` +
        `<rect x="${W / 2 - 160 * p2}" y="${y + 400}" width="${320 * p2}" height="6" rx="3" fill="${ACCENT}"/>` +
        text(W / 2, y + 500, 'Airline logos, icons and tail designs in SVG', {
            size: 50,
            weight: 400,
            fill: MUTED,
            opacity: p2,
        })
    )
}

// A full 14 × 6 grid; the caption still counts every icon.
const sceneWall = (t, a) => {
    const cols = 14
    const rows = 6
    const cell = 112
    const gx = (W - cols * cell) / 2
    const gy = 160
    let s = ''
    icons.slice(0, cols * rows).forEach((u, i) => {
        const c = i % cols
        const r = Math.floor(i / cols)
        const p = easeBack((t - a - (c + r) * 0.06) / 0.5)
        if (p <= 0) return
        s += tile(u, gx + c * cell + cell / 2, gy + r * cell + cell / 2, 98 * p)
    })
    const p = easeOut((t - a - 1.8) / 0.8)
    const count = Math.round(airlines.length * p)
    s += text(
        W / 2,
        gy + rows * cell + 90,
        `${count} airlines • ${marksLabel}`,
        { size: 50, opacity: p },
    )
    s += text(W / 2, 100, 'A curated collection', {
        size: 44,
        weight: 400,
        fill: ACCENT,
        opacity: easeOut((t - a) / 0.6),
        spacing: 4,
    })

    return s
}

const sceneVariants = (t, a) => {
    const size = 260
    const gap = 36
    const x0 = (W - VARIANTS.length * size - (VARIANTS.length - 1) * gap) / 2
    let s = title(t, a, 'Every mark, ready for any background')
    s += subtitle(
        t,
        a,
        'Horizontal and stacked lockups, mono and dark variants, plus logo history',
    )
    VARIANTS.forEach((f, i) => {
        const p = easeOut((t - a - 0.4 - i * 0.18) / 0.7)
        const x = x0 + i * (size + gap)
        const y = 440 + (1 - p) * 60
        const pad = { icon: 64, 'logo-stacked': 44 }[f] ?? 24
        const bg = f === 'logo-dark' ? '#1e1e1e' : '#ffffff'
        s += `<g opacity="${p}"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="28" fill="${bg}" stroke="${LINE}" stroke-width="2"/>`
        s += img(vn[f], x + pad, y + pad, size - pad * 2, size - pad * 2)
        s += text(x + size / 2, y + size + 64, `${f}.svg`, {
            size: 24,
            weight: 400,
            family: MONO,
            fill: MUTED,
        })
        s += '</g>'
    })

    return s
}

const sceneTails = (t, a) => {
    const cols = 8
    const size = 160
    const gap = 28
    const x0 = (W - cols * size - (cols - 1) * gap) / 2
    let s = title(t, a, 'Logos, icons and tails')
    tails.forEach((u, i) => {
        const c = i % cols
        const r = Math.floor(i / cols)
        const p = easeOut((t - a - 0.3 - (c + r) * 0.08) / 0.7)
        const x = x0 + c * (size + gap) + (1 - p) * 160
        const y = 345 + r * (size + gap)
        const pad = size * 0.11
        s += `<g opacity="${p}"><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="30" fill="#ffffff"/>${img(u, x + pad, y + pad, size - 2 * pad, size - 2 * pad)}</g>`
    })
    s += text(
        W / 2,
        800,
        'Clean, optimized SVG: viewBox 0 0 24 24, role="img", hex colors, no transforms',
        {
            size: 34,
            weight: 400,
            family: MONO,
            fill: MUTED,
            opacity: easeOut((t - a - 1.2) / 0.8),
        },
    )

    return s
}

const sceneAlliances = (t, a) => {
    const size = 280
    const gap = 120
    const x0 = (W - 3 * size - 2 * gap) / 2
    let s = title(t, a, 'Alliances included')
    alliances.forEach(({ name, u }, i) => {
        const p = easeBack((t - a - 0.3 - i * 0.2) / 0.7)
        const cx = x0 + i * (size + gap) + size / 2
        if (p > 0) s += tile(u, cx, 520, size * p, 0.2)
        s += text(cx, 750, name, { size: 40, fill: MUTED, opacity: clamp(p) })
    })

    return s
}

const sceneCode = (t, a) => {
    // [prefix, its color, typed text, its color]
    const lines = [
        ['$ ', DIM, 'npm install soaring-symbols', PAPER],
        ['', '', '', ''],
        [
            '',
            '',
            "import { getAirline, getAssetPath } from 'soaring-symbols'",
            PAPER,
        ],
        ['', '', '', ''],
        ['', '', "const vn = getAirline('VN')", PAPER],
        ['// ', DIM, 'Vietnam Airlines · HVN · #d99e09', DIM],
        ['', '', "getAssetPath(vn, 'logo')", PAPER],
        ['// ', DIM, 'soaring-symbols/airlines/vietnam-airlines/logo.svg', DIM],
    ]
    const total = lines.reduce((n, l) => n + l[2].length, 0)
    let typed = Math.floor(clamp((t - a - 0.4) / 2.4) * total)
    const bx = 260
    const by = 230
    let s = `<rect x="${bx}" y="${by}" width="${W - 2 * bx}" height="620" rx="28" fill="#171b21" stroke="#2b3139" stroke-width="3"/>`
    s += ['#ff5f57', '#febc2e', '#28c840']
        .map(
            (c, i) =>
                `<circle cx="${bx + 40 + i * 34}" cy="${by + 38}" r="11" fill="${c}"/>`,
        )
        .join('')
    lines.forEach(([prefix, prefixColor, line, color], i) => {
        const shown = line.slice(0, Math.max(0, typed))
        typed -= line.length
        if (!shown) return
        s += `<text x="${bx + 60}" y="${by + 130 + i * 62}" font-family="${MONO}" font-size="36" xml:space="preserve"><tspan fill="${prefixColor || PAPER}">${esc(prefix)}</tspan><tspan fill="${color}">${esc(shown)}</tspan></text>`
    })
    s += text(
        W / 2,
        950,
        'Works in Node and the browser • ESM and CommonJS • TypeScript types',
        {
            size: 36,
            weight: 400,
            fill: MUTED,
            opacity: easeOut((t - a - 1) / 0.8),
        },
    )

    return s
}

// An app-icon badge, its glyph in board dark on a light brand color.
const badge = (slug, x, y, k) => appBadge(slug, x, y, k, BG)

const sceneEcosystem = (t, a) => {
    const cols = 4
    const cw = 404
    const ch = 124
    const gap = 24
    const rowGap = 18
    const x0 = (W - cols * cw - (cols - 1) * gap) / 2
    let s = text(W / 2, 170, 'Fly it anywhere', {
        size: 64,
        opacity: easeOut((t - a) / 0.6),
    })
    s += subtitle(
        t,
        a,
        'npm, CDN, an API and apps for the tools you already use',
        235,
    )
    ECOSYSTEM.forEach(([name, kind, slug], i) => {
        const c = i % cols
        const r = Math.floor(i / cols)
        const p = easeOut((t - a - 0.5 - (c + r) * 0.12) / 0.6)
        if (p <= 0) return
        const x = x0 + c * (cw + gap)
        const y = 285 + r * (ch + rowGap) + (1 - p) * 40
        s += `<g opacity="${p}"><rect x="${x}" y="${y}" width="${cw}" height="${ch}" rx="22" fill="${CARD}" stroke="${LINE}" stroke-width="2"/>`
        s += badge(slug, x + 26, y + (ch - 72) / 2, 72)
        s += text(x + 122, y + 56, name, { size: 30, anchor: 'start' })
        s += text(x + 122, y + 96, kind, {
            size: 24,
            weight: 400,
            fill: MUTED,
            anchor: 'start',
        })
        s += '</g>'
    })
    s += text(
        W / 2,
        915,
        'Setup steps for each one at soaringsymbols.org/ecosystem',
        {
            size: 34,
            weight: 400,
            fill: MUTED,
            opacity: easeOut((t - a - 1.8) / 0.8),
        },
    )

    return s
}

const sceneOutro = (t, a) => {
    const p = easeOut((t - a) / 1)
    const p2 = easeOut((t - a - 0.6) / 0.8)
    const p3 = easeOut((t - a - 1.1) / 0.8)

    return (
        `<g opacity="${p}">${lockup(LOCKUPS.wide, W / 2, 330 + (1 - p) * 30, 1100, 0.94 + 0.06 * p)}</g>` +
        text(W / 2, 620, 'soaringsymbols.org', {
            size: 56,
            fill: ACCENT,
            opacity: p2,
        }) +
        text(W / 2, 720, 'github.com/soaring-symbols/soaring-symbols', {
            size: 38,
            weight: 400,
            family: MONO,
            fill: MUTED,
            opacity: p3,
        }) +
        text(
            W / 2,
            1010,
            'Logos are trademarks of their respective airlines, shown for reference only.',
            { size: 24, weight: 400, fill: DIM, opacity: p3 },
        )
    )
}

const DRAW = {
    title: sceneTitle,
    wall: sceneWall,
    variants: sceneVariants,
    tails: sceneTails,
    alliances: sceneAlliances,
    code: sceneCode,
    ecosystem: sceneEcosystem,
    outro: sceneOutro,
}

const frame = (t) => {
    const starts = Object.entries(SCENES)
    let s = background(t)
    starts.forEach(([name, a], i) => {
        const b = starts[i + 1]?.[1] ?? Infinity
        // The title starts in full; the outro stays to the end.
        const o =
            (name === 'title' ? 1 : clamp((t - a) / 0.4)) *
            (b === Infinity ? 1 : clamp((b - t) / 0.4))
        if (o > 0 && t < b) s += `<g opacity="${o}">${DRAW[name](t, a)}</g>`
    })

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${s}</svg>`
}

const fontFiles = [
    ...(await googleFont('Overpass', [400, 700, 800])),
    ...(await googleFont('Overpass+Mono', [400])),
]
const options = {
    font: { fontFiles, loadSystemFonts: false, defaultFontFamily: SANS },
}

const frames = `${WORK}/frames`
rmSync(frames, { recursive: true, force: true })
mkdirSync(frames, { recursive: true })
const count = Math.round(END * FPS)
for (let f = 0; f < count; f++) {
    const png = new Resvg(frame(f / FPS), options).render().asPng()
    writeFileSync(`${frames}/f${String(f).padStart(4, '0')}.png`, png)
    if (f % FPS === 0) process.stdout.write(`\rframes ${f}/${count}`)
}
console.log(`\rframes ${count}/${count}`)

writeMusic(`${WORK}/music.wav`, END, SCENES.outro, SCENES.wall, MUSIC)
const run = (cmd, ...args) => execFileSync(cmd, args, { stdio: 'inherit' })
run(
    'afconvert',
    '-f',
    'm4af',
    '-d',
    'aac',
    '-b',
    '192000',
    `${WORK}/music.wav`,
    `${WORK}/music.m4a`,
)
const here = import.meta.dirname
run('swift', `${here}/encode.swift`, frames, `${WORK}/silent.mp4`, `${FPS}`)
mkdirSync(dirname(OUT), { recursive: true })
run(
    'swift',
    `${here}/mux.swift`,
    `${WORK}/silent.mp4`,
    `${WORK}/music.m4a`,
    OUT,
)
console.log(`Wrote ${OUT}`)
