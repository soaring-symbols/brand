// Renders every PNG in exports/ from the SVGs in marks/: the icons each
// integration ships and the store images of each plugin.
//   npm run render
// Fonts come from Google Fonts on the first run and are cached in
// node_modules/.cache/brand: Overpass, the brand typeface, and Inter for the
// mock Figma plugin panel, as Figma draws its UI in it, and Overpass Mono for
// code. The airline marks come from the soaring-symbols package in
// node_modules.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { Resvg } from '@resvg/resvg-js'
import { svgLabel } from './counts.js'
import { ECOSYSTEM, badge } from './ecosystem.js'
import { ROOT, googleFont } from './fonts.js'

const AIRLINES = `${ROOT}/node_modules/soaring-symbols/dist/airlines`

const FONTS = [
    ...(await googleFont('Overpass', [400, 700, 800])),
    ...(await googleFont('Inter', [400, 700])),
    // Penpot draws its UI in Work Sans
    ...(await googleFont('Work Sans', [400, 500, 600, 700])),
    // The code in the Product Hunt gallery
    ...(await googleFont('Overpass+Mono', [400])),
]

const render = (svg, width) =>
    new Resvg(svg, {
        fitTo: { mode: 'width', value: width },
        font: {
            fontFiles: FONTS,
            loadSystemFonts: false,
            defaultFontFamily: 'Overpass',
        },
    })
        .render()
        .asPng()

const write = (path, png) => {
    mkdirSync(dirname(`${ROOT}/exports/${path}`), { recursive: true })
    writeFileSync(`${ROOT}/exports/${path}`, png)
    console.log(`exports/${path}`)
}

const markSvg = (name) => readFileSync(`${ROOT}/marks/${name}.svg`, 'utf8')

// Icons. The flap fills the frame, so one file serves every place that rounds or
// crops the corners itself, to a circle too. A place that shows the file as it
// is (`asIs`) gets the rounded mark, with its own corners and margin.
const writeIcon = (path, size, { variant = 'signal', asIs = false } = {}) => {
    const shape = asIs ? 'rounded' : 'square'
    write(`${path}.png`, render(markSvg(`${shape}-${variant}`), size))
}

for (const variant of ['signal', 'board']) {
    writeIcon(`github/avatar-${variant}`, 512, { variant })
    writeIcon(`raycast/icon-${variant}`, 512, { variant, asIs: true })
    // Social profiles crop avatars to a circle
    writeIcon(`social/avatar-${variant}`, 512, { variant })
}
// Figma Community crops plugin icons to a circle
writeIcon('figma/icon', 128)
// The app icon in the Webflow app's settings, which asks for 256×256
writeIcon('webflow/icon', 256)
// The Sketch plugin's icon (the manifest's icon), shown as it is in Sketch's
// Plugins settings beside macOS-style icons, at 256 for Retina screens
writeIcon('sketch/icon', 256, { asIs: true })

// Web icons for the website: the square mark for iOS home screens and the
// manifest's "any" icons, and a maskable one for Android, which masks icons
// to shapes as small as a circle 80% of the icon wide. The flap fills the
// frame whatever the mask, so the maskable mark only shrinks the letter about
// the center, to leave it room inside that circle.
const MASKABLE_SCALE = 0.8

const maskable = (svg) => {
    const letter = svg.match(/<path d="([^"]+)"[^>]*\/>/)
    if (!letter) throw new Error('No letter found in the square mark')

    // The letter's reach from the center, as the corner of the box around it
    const numbers = letter[1].match(/-?[\d.]+/g).map(Number)
    const reach = Math.hypot(
        Math.max(...numbers.filter((_, i) => i % 2 === 0)) - 256,
        Math.max(...numbers.filter((_, i) => i % 2 === 1)) - 256,
    )
    if (reach * MASKABLE_SCALE > 0.4 * 512) {
        throw new Error('The maskable mark leaves the 80% safe zone')
    }

    return svg.replace(
        letter[0],
        `<g transform="translate(256 256) scale(${MASKABLE_SCALE}) translate(-256 -256)">${letter[0]}</g>`,
    )
}

const webMark = markSvg('square-signal')
write('web/apple-touch-icon.png', render(webMark, 180))
for (const width of [192, 512]) {
    write(`web/icon-${width}.png`, render(webMark, width))
    write(`web/icon-maskable-${width}.png`, render(maskable(webMark), width))
}

const mark = markSvg('square-signal')
const asset = (slug, file) =>
    readFileSync(`${AIRLINES}/${slug}/${file}.svg`, 'utf8')
const uri = (svg) =>
    `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
const img = (svg, x, y, w, h = w) =>
    `<image href="${uri(svg)}" x="${x}" y="${y}" width="${w}" height="${h}"/>`

const DARK = '#1f242b',
    LIGHT = '#ecebe4',
    YELLOW = '#ffc20e'

// The name on a dark image is always the dark lockup, as on the website's Brand
// page, never the yellow app icon with the name set beside it: the yellow is
// only for an icon or avatar. A plugin window's title bar keeps it, since the
// app itself draws the plugin's icon there.
const lockup = markSvg('logo-dark')
const [, , lockupW, lockupH] = lockup
    .match(/viewBox="([\d.\s]+)"/)[1]
    .split(/\s+/)
    .map(Number)
// The lockup h tall, its left edge at x and its middle at y
const brandLockup = (x, y, h) =>
    lockup.replace(
        '<svg ',
        `<svg x="${x}" y="${y - h / 2}" width="${(h * lockupW) / lockupH}" height="${h}" `,
    )

// The background of every plugin's store images: the brand's dark board, or its
// paper, under a dot grid like a design tool's canvas. The grid is 24 apart in
// an image about 1280 wide; `scale` keeps it looking the same in larger ones.
const canvas = (w, h, { fill = DARK, scale = 1 } = {}) => {
    const step = 24 * scale

    return `<defs><pattern id="canvas-dots" width="${step}" height="${step}" patternUnits="userSpaceOnUse"><circle cx="${step / 2}" cy="${step / 2}" r="${1.2 * scale}" fill="${fill === DARK ? LIGHT : DARK}" fill-opacity="0.12"/></pattern></defs>
<rect width="${w}" height="${h}" fill="${fill}"/>
<rect width="${w}" height="${h}" fill="url(#canvas-dots)"/>`
}

// A tile being dragged out of the panel, with the pointer on it
const TX = 760,
    TY = 640,
    TS = 220
const drag = `
<g transform="rotate(-6 ${TX + TS / 2} ${TY + TS / 2})">
  <rect x="${TX}" y="${TY}" width="${TS}" height="${TS}" rx="18" fill="#ffffff" stroke="#0d99ff" stroke-width="4"/>
  ${img(asset('vietnam-airlines', 'icon'), TX + 30, TY + 30, TS - 60)}
</g>
<path d="M ${TX + 170} ${TY + 160} l 0 66 l 16 -15 l 12 28 l 12 -5 l -12 -27 l 22 -1 Z" fill="#1e1e1e" stroke="#ffffff" stroke-width="4" stroke-linejoin="round"/>`

// Marks already placed on the "canvas" behind the text
const placed = [
    ['qatar-airways', 'logo', 120, 760, 180],
    ['turkish-airlines', 'logo-dark', 340, 760, 180],
    ['japan-airlines', 'logo-stacked', 560, 760, 180],
]
    .map(
        ([
            slug,
            file,
            x,
            y,
            s,
        ]) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="16" fill="#2b3139"/>
<rect x="${x + 12}" y="${y + 12}" width="${s - 24}" height="${s - 24}" rx="10" fill="${file.endsWith('-dark') ? '#1e1e1e' : '#ffffff'}"/>${img(asset(slug, file), x + 18, y + 18, s - 36)}`,
    )
    .join('\n')

// Text is set by its baseline: a line beside a mark or in a bar goes half its
// cap height (0.7em in Overpass, 0.727em in Inter) below the middle

// The Framer Marketplace images: the plugin's panel drawn as Framer shows
// it, in CSS pixels (a 360 × 560 iframe under Framer's window title bar)
// and scaled up, in Framer's light and dark themes. Framer asks for images
// that show the plugin itself with little text, so the screenshots are the
// panel alone and the thumbnail adds only the name and a headline.
const FRAMER_THEMES = {
    light: {
        bg: '#ffffff',
        tertiary: '#f3f3f3',
        divider: '#eeeeee',
        text: '#000000',
        secondary: '#666666',
        tertiaryText: '#999999',
        shadow: 0.18,
    },
    dark: {
        dark: true,
        bg: '#111111',
        tertiary: '#2b2b2b',
        divider: '#2b2b2b',
        text: '#ffffff',
        secondary: '#bbbbbb',
        tertiaryText: '#888888',
        shadow: 0.5,
    },
}
const FW = 360,
    FBAR = 40,
    FH = 560 + FBAR

// Framer's plugin window: the plugin's icon and name, and a close button
const framerWindow = (t, body) => `
<defs>
  <filter id="window-shadow" x="-20%" y="-20%" width="140%" height="140%">
    <feDropShadow dx="0" dy="10" stdDeviation="16" flood-color="#000000" flood-opacity="${t.shadow}"/>
  </filter>
  <clipPath id="window"><rect width="${FW}" height="${FH}" rx="14"/></clipPath>
</defs>
<rect width="${FW}" height="${FH}" rx="14" fill="${t.bg}" filter="url(#window-shadow)"/>
<g clip-path="url(#window)" font-family="Inter">
  <svg x="14" y="12" width="16" height="16" viewBox="0 0 512 512"><clipPath id="fr-icon"><rect width="512" height="512" rx="102"/></clipPath><g clip-path="url(#fr-icon)">${mark.replace(/<\/?svg[^>]*>/g, '')}</g></svg>
  <text x="38" y="24.4" font-size="12" font-weight="700" fill="${t.text}">Soaring Symbols</text>
  <path d="M ${FW - 26} 15 l 10 10 M ${FW - 16} 15 l -10 10" stroke="${t.tertiaryText}" stroke-width="1.5" stroke-linecap="round"/>
  <g transform="translate(0 ${FBAR})">${body}</g>
</g>`

// The previews' checkerboard, light in both themes as in the plugin
const checker = (
    id,
) => `<pattern id="${id}" width="12" height="12" patternUnits="userSpaceOnUse">
  <rect width="12" height="12" fill="#ffffff"/>
  <path d="M0 0h6v6H0zM6 6h6v6H6z" fill="#f5f5f5"/>
</pattern>`

// A line icon from the plugin, drawn from its 16 × 16 path data; `filled`
// parts are painted instead of stroked, as `.filled` in src/styles.css
const panelIcon = (paths, x, y, size, color) =>
    `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${paths.replaceAll('class="filled"', `fill="${color}" stroke="none"`)}</svg>`

const PANEL_ICONS = {
    search: '<circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 3 3"/>',
    back: '<path d="M10 3.5 5.5 8l4.5 4.5"/>',
    chevron: '<path d="m5 6.5 3 3 3-3"/>',
    color: '<path d="M8 1.75a6.25 6.25 0 0 0 0 12.5c.9 0 1.25-.6 1.25-1.2 0-.9-.75-1.1-.75-1.8 0-.6.5-1 1.1-1h1.4a3.25 3.25 0 0 0 3.25-3.25c0-2.9-2.8-5.25-6.25-5.25Z"/><circle cx="4.75" cy="7.5" r=".9" class="filled"/><circle cx="6.75" cy="4.75" r=".9" class="filled"/><circle cx="10" cy="4.75" r=".9" class="filled"/>',
    mono: '<circle cx="8" cy="8" r="6.25"/><path d="M8 1.75v12.5a6.25 6.25 0 0 0 0-12.5Z" class="filled"/>',
    dark: '<path d="M13.5 9.6A5.75 5.75 0 1 1 6.4 2.5a4.5 4.5 0 0 0 7.1 7.1Z"/>',
    click: '<path d="M6 1.5V3M2.4 2.9l1.1 1.1M1.5 6.5H3"/><path d="m6 6 7.5 2.75-3.25 1.25-1.25 3.25z" class="filled"/>',
    drag: '<path d="M6.5 1.5h-1m-2 0a1 1 0 0 0-1 1m0 2v1m0 2v1m0 2a1 1 0 0 0 1 1m2 0h1M8.5 1.5h1m2 0a1 1 0 0 1 1 1v1"/><path d="m8 7 7 2.5-3 1-1 3z" class="filled"/>',
}

// The footer: one dashed line with a tip for the view (an example search in
// the list, how to use a mark in the detail view) and the website
const PANEL_TIPS = {
    list: [PANEL_ICONS.search, 'Try VN, HVN or Vietnam'],
    detail: [PANEL_ICONS.drag, 'Click or drag to insert'],
}
const panelFooter = (t, view) => {
    const [tipIcon, tip] = (t.tips ?? PANEL_TIPS)[view]

    return `<rect x="12.5" y="516.5" width="${FW - 25}" height="33" rx="10" fill="none" stroke="${t.tertiaryText}" stroke-opacity="0.45" stroke-dasharray="3 3"/>
${panelIcon(tipIcon, 25, 525, 16, t.tertiaryText)}
<text x="49" y="537.4" font-size="12" fill="${t.tertiaryText}">${tip}</text>
<text x="${FW - 25}" y="537.4" font-size="12" text-anchor="end" fill="${t.tertiaryText}">soaringsymbols.org</text>`
}

// The detail view of an airline, as src/main.ts and src/styles.css lay it
// out: the column names as pills, the size and mono color on the same three
// columns under them, then a row per mark type
const panelDetail = (t, slug, title, meta, mono, primary) => {
    const colW = (FW - 24 - 16) / 3
    const colX = (i) => 12 + i * (colW + 8)
    const checkerId = `checker-${t.bg.slice(1)}`
    // The marks a little larger than the plugin's 60px, so they read at
    // Marketplace sizes; a logo's square box is mostly empty above and below
    const markSize = { logo: 92, 'logo-stacked': 70, icon: 56 }
    const tileCell = (file, i, y, dark, size, tint) => {
        let svg = asset(slug, file)
        if (tint) svg = svg.replaceAll(/currentColor/gi, tint)
        const x = colX(i)

        // A frame around the preview, as in the plugin: the tile's ring,
        // a 5px gap, then the preview, its checker over white so the
        // pattern's seams never let the panel show through
        return `<rect x="${x + 0.5}" y="${y + 0.5}" width="${colW - 1}" height="79" rx="11.5" fill="none" stroke="${t.divider}"/>
<rect x="${x + 5}" y="${y + 5}" width="${colW - 10}" height="70" rx="7" fill="${dark ? '#262626' : '#ffffff'}"/>
${dark ? '' : `<rect x="${x + 5}" y="${y + 5}" width="${colW - 10}" height="70" rx="7" fill="url(#${checkerId})"/>`}
${img(svg, x + (colW - size) / 2, y + 40 - size / 2, size)}`
    }
    const rows = [
        ['Logo', 'logo', 'Mark and name, side by side'],
        ['Stacked logo', 'logo-stacked', 'Name under the mark'],
        ['Icon', 'icon', 'The mark on its own'],
    ]
        .map(([label, type, hint], r) => {
            const y = 133 + r * 114
            const size = markSize[type]

            return `<text x="12" y="${y + 24.4}" font-size="12" font-weight="600" fill="${t.text}">${label}</text>
<text x="${FW - 12}" y="${y + 24}" font-size="11" text-anchor="end" fill="${t.tertiaryText}">${hint}</text>
${tileCell(type, 0, y + 34, false, size)}
${tileCell(`${type}-mono`, 1, y + 34, false, size, mono)}
${tileCell(`${type}-dark`, 2, y + 34, true, size)}`
        })
        .join('\n')
    // A column name: its icon and title, centered in an outlined pill
    const pill = (i, icon, label, textW) => {
        const x = colX(i)
        const left = x + (colW - (14 + 6 + textW)) / 2

        return `<rect x="${x + 0.5}" y="54.5" width="${colW - 1}" height="29" rx="8.5" fill="none" stroke="${t.divider}"/>
${panelIcon(icon, left, 62, 14, t.secondary)}
<text x="${left + 20}" y="73.4" font-size="12" font-weight="500" fill="${t.text}">${label}</text>`
    }
    const field = (
        i,
        body,
        chevron = true,
    ) => `<rect x="${colX(i)}" y="92" width="${colW}" height="30" rx="9" fill="${t.tertiary}"/>
${body}
${chevron ? panelIcon(PANEL_ICONS.chevron, colX(i) + colW - 22, 99, 16, t.tertiaryText) : ''}`
    const swatch = (cx, color) =>
        `<circle cx="${cx}" cy="107" r="7" fill="${color}"/><circle cx="${cx}" cy="107" r="6.5" fill="none" stroke="${t.text}" stroke-opacity="0.2"/>`

    return `<defs>${checker(checkerId)}</defs>
<rect width="${FW}" height="560" fill="${t.bg}"/>
${panelIcon(PANEL_ICONS.back, 15, 17, 16, t.secondary)}
<text x="44" y="21.6" font-size="13" font-weight="700" fill="${t.text}">${title}</text>
<text x="44" y="38.4" font-size="12" fill="${t.tertiaryText}">${meta}</text>
${pill(0, PANEL_ICONS.color, 'Color', 32)}
${pill(1, PANEL_ICONS.mono, 'Mono', 32)}
${pill(2, PANEL_ICONS.dark, 'Dark', 28)}
${field(0, `<text x="${colX(0) + 10}" y="111.4" font-size="12" fill="${t.tertiaryText}">Size</text><text x="${colX(0) + 40}" y="111.4" font-size="12" font-weight="500" fill="${t.text}">${t.size ?? '64 px'}</text>`)}
${field(1, `${swatch(colX(1) + 17, mono)}<text x="${colX(1) + 30}" y="111.4" font-size="12" font-weight="500" fill="${t.text}">${mono.toUpperCase()}</text>`)}
${field(2, `${swatch(colX(2) + colW / 2 - 25, primary)}<text x="${colX(2) + colW / 2 - 12}" y="111.4" font-size="12" font-weight="600" fill="${t.text}">Primary</text>`, false)}
<rect x="12" y="132" width="${FW - 24}" height="1" fill="${t.divider}"/>
${rows}
${panelFooter(t, 'detail')}`
}

const { listAirlines, listAlliances } = await import('soaring-symbols')

// The list view: the search field, then the alliances with marks and the
// airlines, in the order the plugin lists them for an empty search
const panelList = async (t) => {
    const hasMarks = (owner) => Object.values(owner.assets).some(Boolean)
    // A row's mark: on a dark theme (t.dark) its version for dark
    // backgrounds when it has one, else its color one, which Webflow puts on
    // a light chip there (t.chip) so a dark mark still shows
    const thumb = (root, owner) => {
        const type = ['icon', 'logo', 'tail'].find((k) => owner.assets[k])
        const info = owner.assets[type]
        const dark = t.dark && info.dark
        const file = dark ? `${type}-dark` : info.color ? type : `${type}-mono`

        return {
            svg: readFileSync(
                `${ROOT}/node_modules/soaring-symbols/dist/${root}/${owner.slug}/${file}.svg`,
                'utf8',
            ),
            chip: t.dark && t.chip && !dark,
        }
    }
    const alliances = listAlliances().filter(hasMarks)
    const airlines = listAirlines().filter((a) => !a.defunct)
    let y = 46
    const parts = []
    const heading = (label) => {
        parts.push(
            `<text x="12" y="${y + 24.4}" font-size="12" font-weight="600" fill="${t.secondary}">${label}</text>`,
        )
        y += 28
    }
    const row = ({ svg, chip }, name, meta) => {
        parts.push(`${chip ? `<rect x="12" y="${y + 8}" width="28" height="28" rx="6" fill="#ffffff"/>${img(svg, 14, y + 10, 24)}` : img(svg, 12, y + 8, 28)}
<text x="50" y="${y + 20.4}" font-size="12" font-weight="600" fill="${t.text}">${name}</text>
<text x="50" y="${y + 36.4}" font-size="12" fill="${t.tertiaryText}">${meta}</text>`)
        y += 44
    }
    heading('Alliances')
    for (const alliance of alliances) {
        row(
            thumb('alliances', alliance),
            alliance.name,
            `Airline alliance · ${alliance.founded}`,
        )
    }
    heading('Airlines')
    for (const airline of airlines) {
        if (y > 500) break
        row(
            thumb('airlines', airline),
            airline.name,
            [airline.iata, airline.icao, airline.country].join(' · '),
        )
    }

    return `<rect width="${FW}" height="560" fill="${t.bg}"/>
<rect x="8" y="8" width="${FW - 16}" height="30" rx="8" fill="${t.tertiary}"/>
${panelIcon(PANEL_ICONS.search, 17, 16, 14, t.tertiaryText)}
<text x="37" y="27.4" font-size="12" fill="${t.tertiaryText}">Search airlines and alliances</text>
<clipPath id="list"><rect y="46" width="${FW}" height="466"/></clipPath>
<g clip-path="url(#list)">${parts.join('\n')}</g>
<rect y="512" width="${FW}" height="48" fill="${t.bg}"/>
${panelFooter(t, 'list')}`
}

const VN = ['vietnam-airlines', 'Vietnam Airlines', 'VN · HVN · SkyTeam']
const VN_PRIMARY = '#d99e09'

// The Figma Community thumbnail (1920 × 1080): the name, a headline and a
// line beside the plugin's panel, which src/ui.html in soaring-symbols/figma
// lays out as the Framer plugin's (drawn by panelDetail in Figma's light
// theme colors, 1.6x and without a window title bar), with a tile being
// dragged out of it onto marks placed on the canvas
const FIGMA_LIGHT = {
    bg: '#ffffff',
    tertiary: '#f5f5f5',
    divider: '#e6e6e6',
    text: '#1e1e1e',
    secondary: '#757575',
    tertiaryText: '#b3b3b3',
}
const FIGMA_SCALE = 1.6
const figmaPanel = `<defs>
  <filter id="figma-shadow" x="-20%" y="-20%" width="140%" height="140%">
    <feDropShadow dx="0" dy="10" stdDeviation="16" flood-color="#000000" flood-opacity="0.3"/>
  </filter>
  <clipPath id="figma-panel"><rect width="${FW}" height="560" rx="12"/></clipPath>
</defs>
<g transform="translate(${1920 - 120 - FW * FIGMA_SCALE} ${(1080 - 560 * FIGMA_SCALE) / 2}) scale(${FIGMA_SCALE})">
  <rect width="${FW}" height="560" rx="12" fill="${FIGMA_LIGHT.bg}" filter="url(#figma-shadow)"/>
  <g clip-path="url(#figma-panel)" font-family="Inter">${panelDetail(FIGMA_LIGHT, ...VN, '#000000', VN_PRIMARY)}</g>
</g>`

const thumb = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080" font-family="Overpass">
${canvas(1920, 1080, { scale: 1.5 })}
${brandLockup(120, 138, 52)}
<text font-size="92" font-weight="800" fill="${LIGHT}">
  <tspan x="120" y="370">Airline logos,</tspan>
  <tspan x="120" y="476">right in Figma.</tspan>
</text>
<text font-size="34" fill="${LIGHT}" fill-opacity="0.72">
  <tspan x="120" y="572">Search by name or code, then drag a logo, icon</tspan>
  <tspan x="120" y="620">or tail in color, mono or for dark backgrounds.</tspan>
</text>
<rect x="120" y="680" width="160" height="12" rx="6" fill="${YELLOW}"/>
${placed}
${figmaPanel}
<g transform="translate(260 0)">${drag}</g>
</svg>`

write('figma/thumbnail.png', render(thumb, 1920))

// A screenshot: the plugin window alone, 1.8x, on the brand's dark board or
// on paper for the dark theme, so the window stands off its background
const screenshot = (t, body, background) => {
    const scale = 1.8
    const x = (1600 - FW * scale) / 2,
        y = (1200 - FH * scale) / 2

    return `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200" viewBox="0 0 1600 1200">
${canvas(1600, 1200, { fill: background, scale: 1.25 })}
<g transform="translate(${x} ${y}) scale(${scale})">${framerWindow(t, body)}</g>
</svg>`
}

const { light, dark } = FRAMER_THEMES
writeIcon('framer/icon', 128)
write(
    'framer/screenshot-marks-light.png',
    render(
        screenshot(
            light,
            panelDetail(light, ...VN, '#000000', VN_PRIMARY),
            DARK,
        ),
        1600,
    ),
)
write(
    'framer/screenshot-marks-dark.png',
    render(
        screenshot(
            dark,
            panelDetail(dark, ...VN, VN_PRIMARY, VN_PRIMARY),
            LIGHT,
        ),
        1600,
    ),
)
write(
    'framer/screenshot-search-light.png',
    render(screenshot(light, await panelList(light), DARK), 1600),
)

// The thumbnail, at the 1600 × 1200 Framer recommends for a plugin's media:
// the name and a headline beside the plugin window, and a tile being dragged
// out of it onto marks already placed on the canvas (both moved down a
// little from the Figma thumbnail's places, for the taller frame)
const framerThumb = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200" viewBox="0 0 1600 1200" font-family="Overpass">
${canvas(1600, 1200, { scale: 1.25 })}
${brandLockup(120, 138, 52)}
<text font-size="84" font-weight="800" fill="${LIGHT}">
  <tspan x="120" y="420">Airline logos,</tspan>
  <tspan x="120" y="520">right in Framer.</tspan>
</text>
<rect x="120" y="600" width="160" height="12" rx="6" fill="${YELLOW}"/>
<g transform="translate(0 80)">${placed}</g>
<g transform="translate(960 ${(1200 - FH * 1.6) / 2}) scale(1.6)">${framerWindow(light, panelDetail(light, ...VN, '#000000', VN_PRIMARY))}</g>
<g transform="translate(0 80)">${drag.replaceAll('#0d99ff', '#0099ff')}</g>
</svg>`

write('framer/thumbnail.png', render(framerThumb, 1600))

// The poster on the Framer creator profile (2400 × 400): the dark lockup in
// the middle between airline icons on tiles, as on the thumbnails' canvas.
// Everything sits in the middle band, clear of the corners a profile page
// may cover with the avatar or crop on narrow screens.
const LOCKUP_H = 90,
    LOCKUP_W = (LOCKUP_H * lockupW) / lockupH
const lockupX = (2400 - LOCKUP_W) / 2
const POSTER_TILE = 150,
    POSTER_GAP = 28,
    POSTER_MARGIN = 90
const posterTile = (slug, x) => {
    const y = (400 - POSTER_TILE) / 2

    return `<rect x="${x}" y="${y}" width="${POSTER_TILE}" height="${POSTER_TILE}" rx="16" fill="#2b3139"/>
<rect x="${x + 10}" y="${y + 10}" width="${POSTER_TILE - 20}" height="${POSTER_TILE - 20}" rx="10" fill="#ffffff"/>
${img(asset(slug, 'icon'), x + 28, y + 28, POSTER_TILE - 56)}`
}
const groupW = 3 * POSTER_TILE + 2 * POSTER_GAP
const posterGroup = (slugs, left) =>
    slugs
        .map((slug, i) =>
            posterTile(slug, left + i * (POSTER_TILE + POSTER_GAP)),
        )
        .join('\n')

const poster = `<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="400" viewBox="0 0 2400 400">
${canvas(2400, 400, { scale: 1.25 })}
${posterGroup(['qantas', 'lufthansa', 'singapore-airlines'], lockupX - POSTER_MARGIN - groupW)}
${lockup.replace('<svg ', `<svg x="${lockupX}" y="${(400 - LOCKUP_H) / 2}" width="${LOCKUP_W}" height="${LOCKUP_H}" `)}
${posterGroup(['vietnam-airlines', 'air-france', 'cathay-pacific'], lockupX + LOCKUP_W + POSTER_MARGIN)}
</svg>`

write('framer/poster.png', render(poster, 2400))

// The Webflow Marketplace images: a 900 × 900 logo (a logomark, at most
// 50 KB) and screenshots at 1280 × 846. The screenshots draw the extension's
// panel as soaring-symbols/webflow lays it out in src/index.html (CSS
// pixels, in the Designer's dark panel colors, under the Designer's
// extension title bar), beside a headline, and one shows a page with a mark
// just inserted into the selected element.
writeIcon('webflow/logo', 900)

// The panel's colors in the Designer's dark and light appearances, as
// src/index.html in soaring-symbols/webflow sets them
// panelDetail and panelList draw its panel, which is laid out as the
// Framer plugin's, with Webflow's own tips (no dragging: a mark goes into
// the selected element); on the dark panel the list shows marks for dark
// backgrounds, and a light chip under a mark that has none
const WF = {
    bg: '#2b2b2b',
    bar: '#1e1e1e',
    divider: '#444444',
    tertiary: '#363636',
    text: '#f5f5f5',
    secondary: '#a3a3a3',
    tertiaryText: '#7c7c7c',
    blue: '#146ef5',
    dark: true,
    chip: true,
    tips: {
        list: PANEL_TIPS.list,
        detail: [PANEL_ICONS.click, 'Select, then click a mark'],
    },
}
const WF_LIGHT = {
    ...WF,
    bg: '#ffffff',
    bar: '#f5f5f5',
    divider: '#dedede',
    tertiary: '#ebebeb',
    text: '#1e1e1e',
    secondary: '#6b6b6b',
    tertiaryText: '#9a9a9a',
    dark: false,
}
const WW = 360,
    WBAR = 36,
    WH = 560 + WBAR

// The Designer's extension window: the app's icon and name, and a close
// button, then the panel
const webflowWindow = (t, body) => `
<defs>
  <filter id="wf-shadow" x="-20%" y="-20%" width="140%" height="140%">
    <feDropShadow dx="0" dy="12" stdDeviation="18" flood-color="#000000" flood-opacity="0.45"/>
  </filter>
  <clipPath id="wf-window"><rect width="${WW}" height="${WH}" rx="6"/></clipPath>
</defs>
<rect width="${WW}" height="${WH}" rx="6" fill="${t.bg}" filter="url(#wf-shadow)"/>
<g clip-path="url(#wf-window)" font-family="Inter">
  <rect width="${WW}" height="${WBAR}" fill="${t.bar}"/>
  <svg x="12" y="10" width="16" height="16" viewBox="0 0 512 512">${mark.replace(/<\/?svg[^>]*>/g, '')}</svg>
  <text x="36" y="22.2" font-size="12" font-weight="700" fill="${t.text}">Soaring Symbols</text>
  <path d="M ${WW - 24} 13 l 10 10 M ${WW - 14} 13 l -10 10" stroke="${t.secondary}" stroke-width="1.5" stroke-linecap="round"/>
  <rect y="${WBAR - 1}" width="${WW}" height="1" fill="${t.divider}"/>
  <g transform="translate(0 ${WBAR})">${body}</g>
</g>`

// Pages in the Designer's canvas, each with a mark just inserted into the
// selected element, outlined in the Designer's blue

// An airline's partner strip
const webflowPartnerPage = (w, h) => {
    const tiles = [
        'vietnam-airlines',
        'singapore-airlines',
        'japan-airlines',
        'qatar-airways',
        'turkish-airlines',
        'emirates',
    ]
    const tileW = (w - 2 * 48 - 2 * 20) / 3,
        tileH = 110
    const cells = tiles
        .map((slug, i) => {
            const x = 48 + (i % 3) * (tileW + 20)
            const y = 196 + Math.floor(i / 3) * (tileH + 20)
            const selected = i === 0

            return `<rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="10" fill="#f4f4f2"/>
${img(asset(slug, 'logo'), x + (tileW - 120) / 2, y + (tileH - 120) / 2, 120)}
${
    selected
        ? `<rect x="${x - 1}" y="${y - 1}" width="${tileW + 2}" height="${tileH + 2}" fill="none" stroke="${WF.blue}" stroke-width="2"/>
<rect x="${x - 2}" y="${y - 22}" width="164" height="20" fill="${WF.blue}"/>
<text x="${x + 6}" y="${y - 8}" font-family="Inter" font-size="11" font-weight="600" fill="#ffffff">Image · soaring-symbols-64</text>`
        : ''
}`
        })
        .join('\n')

    return `<defs><clipPath id="wf-page"><rect width="${w}" height="${h}" rx="8"/></clipPath></defs>
<rect width="${w}" height="${h}" rx="8" fill="#ffffff" filter="url(#wf-shadow)"/>
<g clip-path="url(#wf-page)">
  <rect width="${w}" height="64" fill="#ffffff"/>
  <rect y="64" width="${w}" height="1" fill="#e6e6e6"/>
  <text x="48" y="40" font-size="20" font-weight="800" fill="${DARK}">Skyward</text>
  <g font-family="Inter" font-size="13" fill="#555555" text-anchor="end">
    <text x="${w - 48}" y="39">Contact</text>
    <text x="${w - 118}" y="39">Deals</text>
    <text x="${w - 178}" y="39">Destinations</text>
  </g>
  <text x="48" y="130" font-size="34" font-weight="800" fill="${DARK}">Fly with our partners</text>
  <text x="48" y="164" font-family="Inter" font-size="14" fill="#666666">Airlines that take you further, with one booking.</text>
  ${cells}
</g>`
}

// The hero of the demo site (soaring-symbols.webflow.io), with its row of
// marks for dark backgrounds, the first one just inserted
const webflowDemoPage = (w, h) => {
    const cx = w / 2
    const marks = [
        asset('vietnam-airlines', 'icon-dark'),
        asset('singapore-airlines', 'icon-dark'),
        asset('qatar-airways', 'icon-dark'),
        asset('emirates', 'icon-dark'),
        readFileSync(`${AIRLINES}/../alliances/skyteam/icon-dark.svg`, 'utf8'),
        readFileSync(
            `${AIRLINES}/../alliances/star-alliance/icon-dark.svg`,
            'utf8',
        ),
    ]
    const size = 44,
        gap = 30,
        rowX = cx - (marks.length * size + (marks.length - 1) * gap) / 2,
        rowY = 416
    const row = marks
        .map((svg, i) => img(svg, rowX + i * (size + gap), rowY, size))
        .join('\n')
    const logoH = 30,
        logoW = (logoH * lockupW) / lockupH
    const primaryW = 178,
        secondaryW = 166,
        buttonsX = cx - (primaryW + 10 + secondaryW) / 2

    return `<defs><clipPath id="wf-page"><rect width="${w}" height="${h}" rx="8"/></clipPath></defs>
<rect width="${w}" height="${h}" rx="8" fill="${DARK}" filter="url(#wf-shadow)"/>
<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="7.5" fill="none" stroke="${LIGHT}" stroke-opacity="0.14"/>
<g clip-path="url(#wf-page)">
<g transform="translate(0 ${Math.round((h - (rowY + size - 52)) / 2 - 52)})" text-anchor="middle">
  ${lockup.replace('<svg ', `<svg x="${cx - logoW / 2}" y="52" width="${logoW}" height="${logoH}" `)}
  <rect x="${cx - 46}" y="98" width="92" height="24" rx="12" fill="none" stroke="${YELLOW}" stroke-opacity="0.45"/>
  <text x="${cx}" y="114.5" font-size="11" font-weight="700" fill="${YELLOW}">for Webflow</text>
  <text font-size="38" font-weight="800" fill="${LIGHT}">
    <tspan x="${cx}" y="180">Every airline logo,</tspan>
    <tspan x="${cx}" y="224">ready for your site</tspan>
  </text>
  <text font-size="14" fill="#b5b6b0">
    <tspan x="${cx}" y="264">Search airlines and their alliances by name or code,</tspan>
    <tspan x="${cx}" y="286">then drop their logos onto your page as crisp SVG images.</tspan>
  </text>
  <rect x="${buttonsX}" y="314" width="${primaryW}" height="40" rx="20" fill="${YELLOW}"/>
  <text x="${buttonsX + primaryW / 2}" y="339" font-size="14" font-weight="700" fill="${DARK}">Explore the collection</text>
  <rect x="${buttonsX + primaryW + 10.5}" y="314.5" width="${secondaryW - 1}" height="39" rx="19.5" fill="none" stroke="${LIGHT}" stroke-opacity="0.35"/>
  <text x="${buttonsX + primaryW + 10 + secondaryW / 2}" y="339" font-size="14" font-weight="700" fill="${LIGHT}">Get the Webflow app</text>
  ${row}
  <rect x="${rowX - 4}" y="${rowY - 4}" width="${size + 8}" height="${size + 8}" fill="none" stroke="${WF.blue}" stroke-width="2"/>
  <rect x="${rowX - 5}" y="${rowY - 25}" width="164" height="20" fill="${WF.blue}"/>
  <text x="${rowX + 1}" y="${rowY - 11}" text-anchor="start" font-family="Inter" font-size="11" font-weight="600" fill="#ffffff">Image · soaring-symbols-64</text>
</g>
</g>`
}

const SW = 1280,
    SH = 846
const airlineCount = Math.floor(listAirlines().length / 10) * 10

// A screenshot: a headline over the brand's dark board, or its paper for
// the light panel, and the panel (and, for the insert and demo ones, a page)
// beside it
const webflowShot = ({ title, lines, body, page, theme = WF }) => {
    const light = theme === WF_LIGHT
    const ink = light ? DARK : LIGHT
    const scale = 1.25
    const wx = SW - 64 - WW * scale,
        wy = (SH - WH * scale) / 2
    const text = (x, y, width) => `
<text x="${x}" y="${y}" font-size="44" font-weight="800" fill="${ink}">${title}</text>
<text font-size="22" fill="${ink}" fill-opacity="0.75">${lines
        .map(
            (line, i) =>
                `<tspan x="${x}" y="${y + 52 + i * 32}">${line}</tspan>`,
        )
        .join('')}</text>
<rect x="${x}" y="${y - 82}" width="${width}" height="0" fill="none"/>`
    const left = page
        ? `${text(64, 116, 640)}<g transform="translate(64 ${116 + 52 + lines.length * 32 + 10})">${page(wx - 64 - 48, SH - (116 + 52 + lines.length * 32 + 10) - 56)}</g>`
        : text(80, 330, 600)

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${SW}" height="${SH}" viewBox="0 0 ${SW} ${SH}" font-family="Overpass">
${canvas(SW, SH, { fill: light ? LIGHT : DARK })}
${left}
<g transform="translate(${wx} ${wy}) scale(${scale})">${webflowWindow(theme, body)}</g>
</svg>`
}

write(
    'webflow/screenshot-demo.png',
    render(
        webflowShot({
            title: 'Ready for dark sections',
            lines: [
                'Marks for dark backgrounds fit a dark hero, as on',
                'the demo site, soaring-symbols.webflow.io.',
            ],
            body: panelDetail(WF, ...VN, '#000000', VN_PRIMARY),
            page: webflowDemoPage,
        }),
        SW,
    ),
)
write(
    'webflow/screenshot-insert.png',
    render(
        webflowShot({
            title: 'Airline logos, one click away',
            lines: [
                'Select an element, click a mark: it lands as an image,',
                'added to your assets with alt text.',
            ],
            body: panelDetail(WF, ...VN, '#000000', VN_PRIMARY),
            page: webflowPartnerPage,
        }),
        SW,
    ),
)
write(
    'webflow/screenshot-search.png',
    render(
        webflowShot({
            title: 'Search airlines and alliances',
            lines: [
                'By name, IATA or ICAO code, callsign or',
                'slug, plus oneworld, SkyTeam and',
                'Star Alliance.',
            ],
            body: await panelList(WF),
        }),
        SW,
    ),
)
write(
    'webflow/screenshot-versions.png',
    render(
        webflowShot({
            title: 'Every version of a mark',
            lines: [
                'Color, monochrome in any color, and',
                'the version for dark backgrounds, for',
                'each logo, stacked logo, icon and tail.',
            ],
            body: panelDetail(WF, ...VN, VN_PRIMARY, VN_PRIMARY),
        }),
        SW,
    ),
)
write(
    'webflow/screenshot-light.png',
    render(
        webflowShot({
            title: 'Matches your Designer',
            lines: [
                'Light or dark, the panel follows the',
                'Designer’s appearance, and paints mono',
                'marks in any color or the airline’s own.',
            ],
            body: panelDetail(
                WF_LIGHT,
                'japan-airlines',
                'Japan Airlines',
                'JL · JAL · oneworld',
                '#cc0000',
                '#cc0000',
            ),
            theme: WF_LIGHT,
        }),
        SW,
    ),
)

// The Miro Marketplace screenshots: at most 1258 × 706, full bleed, on no
// white or light gray background, with a line or two of text at most. The
// app's panel, as soaring-symbols/miro lays it out in src/panel.html (the
// Webflow panel's light colors, which it always uses, with its own tip),
// docks left of a board in Miro's dark theme, beside Miro's toolbar
const MIRO = {
    ...WF_LIGHT,
    blue: '#4262ff',
    // Its default width on the board, which has no pixels
    size: '256',
    tips: {
        list: PANEL_TIPS.list,
        detail: [PANEL_ICONS.drag, 'Click or drag a mark'],
    },
}
const MSW = 1258,
    MSH = 706
const MW = 360,
    MBAR = 48,
    MH = 560 + MBAR
const MX = 88,
    MY = (MSH - MH) / 2

// Miro's dark board, with the shadow and clip path of what sits on it
const miroBoard = `<defs>
  <filter id="mr-shadow" x="-20%" y="-20%" width="140%" height="140%">
    <feDropShadow dx="0" dy="8" stdDeviation="14" flood-color="#000000" flood-opacity="0.5"/>
  </filter>
  <clipPath id="mr-panel"><rect width="${MW}" height="${MH}" rx="12"/></clipPath>
</defs>
${canvas(MSW, MSH)}`

// Miro's toolbar: a column of tools, the app's icon last and selected, in
// the one-color version the toolbar shows
const miroToolbar = () => {
    const x = 24,
        w = 48,
        tools = 6
    const h = 16 + tools * 40 + 48
    const y = MY

    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="#ffffff" filter="url(#mr-shadow)"/>
${Array.from(
    { length: tools },
    (_, i) =>
        `<rect x="${x + 14}" y="${y + 20 + i * 40}" width="20" height="20" rx="5" fill="none" stroke="#8a8c94" stroke-width="1.6"/>`,
).join('\n')}
<rect x="${x + 6}" y="${y + 12 + tools * 40}" width="36" height="36" rx="8" fill="${MIRO.blue}" fill-opacity="0.12"/>
${img(markSvg('square-outline'), x + 12, y + 18 + tools * 40, 24)}`
}

// The app's panel: its name and a close button over the panel itself
const miroPanel = (body) => `
<g transform="translate(${MX} ${MY})">
<rect width="${MW}" height="${MH}" rx="12" fill="${MIRO.bg}" filter="url(#mr-shadow)"/>
<g clip-path="url(#mr-panel)" font-family="Inter">
  <text x="20" y="30" font-size="15" font-weight="700" fill="${MIRO.text}">Soaring Symbols</text>
  <path d="M ${MW - 30} 19 l 10 10 M ${MW - 20} 19 l -10 10" stroke="${MIRO.secondary}" stroke-width="1.5" stroke-linecap="round"/>
  <g transform="translate(0 ${MBAR})">${body}</g>
</g>
</g>`

// The headline right of the panel: a title and at most one line under it
const RX = MX + MW + 64,
    RW = MSW - RX - 56
const miroText = (title, line, y) => `
<text x="${RX}" y="${y}" font-size="36" font-weight="800" fill="${LIGHT}">${title}</text>
${line ? `<text x="${RX}" y="${y + 38}" font-size="20" fill="${LIGHT}" fill-opacity="0.75">${line}</text>` : ''}`

const miroShot = (body, right) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${MSW}" height="${MSH}" viewBox="0 0 ${MSW} ${MSH}" font-family="Overpass">
${miroBoard}
${miroToolbar()}
${miroPanel(body)}
${right}
</svg>`

// A frame on the board holding airline logos, the first one just dropped
// there and selected in the app's selection color, with the pointer that
// dropped it
const logoFrame = (x, y, w, h, color) => {
    const slugs = [
        'vietnam-airlines',
        'singapore-airlines',
        'japan-airlines',
        'qatar-airways',
        'turkish-airlines',
        'emirates',
    ]
    const pad = 36,
        gap = 20,
        cw = (w - 2 * pad - 2 * gap) / 3,
        ch = (h - 2 * pad - gap) / 2,
        size = Math.min(cw, ch) - 16
    const cells = slugs
        .map((slug, i) => {
            const cx = x + pad + (i % 3) * (cw + gap) + cw / 2
            const cy = y + pad + Math.floor(i / 3) * (ch + gap) + ch / 2

            return img(asset(slug, 'logo'), cx - size / 2, cy - size / 2, size)
        })
        .join('\n')
    // The selected logo's box: the drawn part of a 64 × 64 logo, which is
    // wider than tall
    const sx = x + pad + (cw - size) / 2,
        sy = y + pad + (ch - size) / 2 + size * 0.3,
        sw = size,
        sh = size * 0.4
    const handle = (hx, hy) =>
        `<circle cx="${hx}" cy="${hy}" r="5" fill="#ffffff" stroke="${color}" stroke-width="2"/>`

    return `<text x="${x}" y="${y - 10}" font-family="Inter" font-size="13" fill="${LIGHT}" fill-opacity="0.6">Partner airlines</text>
<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#ffffff"/>
${cells}
<rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" fill="none" stroke="${color}" stroke-width="2"/>
${handle(sx, sy)}${handle(sx + sw, sy)}${handle(sx, sy + sh)}${handle(sx + sw, sy + sh)}
<path d="M ${sx + sw - 18} ${sy + sh - 4} l 0 30 l 8 -7 l 6 13 l 6 -2.5 l -6 -12.5 l 11 -0.5 Z" fill="#1e1e1e" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/>`
}

write(
    'miro/screenshot-1.png',
    render(
        miroShot(
            panelDetail(MIRO, ...VN, '#000000', VN_PRIMARY),
            `${miroText('Airline logos on your board', 'Click a mark, or drag it where it goes.', 104)}
${logoFrame(RX, 196, RW, MSH - 196 - 52, MIRO.blue)}`,
        ),
        MSW,
    ),
)
write(
    'miro/screenshot-2.png',
    render(
        miroShot(
            await panelList(MIRO),
            miroText(
                'Search airlines and alliances',
                'By name, IATA or ICAO code.',
                MSH / 2 - 10,
            ),
        ),
        MSW,
    ),
)
write(
    'miro/screenshot-3.png',
    render(
        miroShot(
            panelDetail(MIRO, ...VN, VN_PRIMARY, VN_PRIMARY),
            miroText(
                'Every version of a mark',
                'Color, mono in any color, and for dark boards.',
                MSH / 2 - 10,
            ),
        ),
        MSW,
    ),
)

// The Penpot Hub images: the plugin's icon (400 × 400, as the submission
// form recommends), a cover (1390 × 724) and three screenshots at the same
// size. The plugin's panel is drawn in Penpot's own colors (from
// @penpot/plugin-styles, as src/index.html in soaring-symbols/penpot uses
// them) inside Penpot's plugin modal: the plugin's name, a close button and
// a rule over the panel, which Penpot frames with a 20px margin of its own
writeIcon('penpot/icon', 400)

const PENPOT_TIPS = {
    list: PANEL_TIPS.list,
    detail: [PANEL_ICONS.click, 'Click a mark to insert it'],
}
const PENPOT_LIGHT = {
    bg: '#ffffff',
    tertiary: '#eef0f2',
    divider: '#e8eaee',
    text: '#000000',
    secondary: '#495e74',
    tertiaryText: '#8f9da3',
    accent: '#6911d4',
    shadow: 0.25,
    tips: PENPOT_TIPS,
}
const PENPOT_DARK = {
    dark: true,
    chip: true,
    bg: '#18181a',
    tertiary: '#2e3434',
    divider: '#2e3434',
    text: '#ffffff',
    secondary: '#8f9da3',
    tertiaryText: '#64737a',
    accent: '#7efff5',
    shadow: 0.55,
    tips: PENPOT_TIPS,
}
const PSW = 1390,
    PSH = 724
// The modal: 20px around the panel's frame, which already keeps about 10px
// of its own at the sides, and the title bar above it
const PM = 10,
    PBAR = 56,
    PMW = FW + 2 * PM,
    PMH = 560 + PBAR + PM

const penpotModal = (t, body, x, y, id) => `
<defs>
  <filter id="${id}-shadow" x="-20%" y="-20%" width="140%" height="140%">
    <feDropShadow dx="0" dy="8" stdDeviation="14" flood-color="#000000" flood-opacity="${t.shadow}"/>
  </filter>
  <clipPath id="${id}"><rect width="${PMW}" height="${PMH}" rx="12"/></clipPath>
</defs>
<g transform="translate(${x} ${y})">
<rect width="${PMW}" height="${PMH}" rx="12" fill="${t.bg}" filter="url(#${id}-shadow)"/>
<g clip-path="url(#${id})" font-family="Work Sans">
  <text x="20" y="32" font-size="14" font-weight="500" fill="${t.secondary}">Soaring Symbols</text>
  <path d="M ${PMW - 30} 21 l 10 10 M ${PMW - 20} 21 l -10 10" stroke="${t.secondary}" stroke-width="1.5" stroke-linecap="round"/>
  <rect x="20" y="${PBAR - 8}" width="${PMW - 40}" height="1" fill="${t.divider}"/>
  <g transform="translate(${PM} ${PBAR})">${body}</g>
</g>
</g>`

// The modal a little smaller than life, so it fits the image's height with
// room above and below
const PSCALE = (PSH - 64) / PMH
const PX = 96,
    PY = (PSH - PMH * PSCALE) / 2
const penpotShot = (t, body, right) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${PSW}" height="${PSH}" viewBox="0 0 ${PSW} ${PSH}" font-family="Overpass">
${canvas(PSW, PSH)}
<g transform="translate(${PX} ${PY}) scale(${PSCALE})">${penpotModal(t, body, 0, 0, 'pp-modal')}</g>
${right}
</svg>`

// The headline right of the modal: a title and at most one line under it
const PRX = PX + PMW * PSCALE + 72,
    PRW = PSW - PRX - 72
const penpotText = (title, line, y) => `
<text x="${PRX}" y="${y}" font-size="40" font-weight="800" fill="${LIGHT}">${title}</text>
${line ? `<text x="${PRX}" y="${y + 42}" font-size="22" fill="${LIGHT}" fill-opacity="0.75">${line}</text>` : ''}`

// The cover: the brand, a headline and a line, beside the panel in
// Penpot's light theme with marks placed on a board below the text
const penpotCover = `<svg xmlns="http://www.w3.org/2000/svg" width="${PSW}" height="${PSH}" viewBox="0 0 ${PSW} ${PSH}" font-family="Overpass">
${canvas(PSW, PSH)}
${brandLockup(96, 104, 44)}
<text font-size="76" font-weight="800" fill="${LIGHT}">
  <tspan x="96" y="260">Airline logos,</tspan>
  <tspan x="96" y="348">right in Penpot.</tspan>
</text>
<text font-size="28" fill="${LIGHT}" fill-opacity="0.72">
  <tspan x="96" y="428">Search airlines by name or code, then insert</tspan>
  <tspan x="96" y="468">a logo, icon or tail as vector layers.</tspan>
</text>
<rect x="96" y="520" width="136" height="10" rx="5" fill="${YELLOW}"/>
<g transform="translate(${PSW - 96 - PMW * PSCALE} ${PY}) scale(${PSCALE})">${penpotModal(PENPOT_LIGHT, panelDetail(PENPOT_LIGHT, ...VN, '#000000', VN_PRIMARY), 0, 0, 'pc-modal')}</g>
</svg>`
write('penpot/cover.png', render(penpotCover, PSW))

write(
    'penpot/screenshot-1.png',
    render(
        penpotShot(
            PENPOT_LIGHT,
            panelDetail(PENPOT_LIGHT, ...VN, '#000000', VN_PRIMARY),
            `${penpotText('Airline logos in your designs', 'Click a mark to insert it as vector layers.', 112)}
${logoFrame(PRX, 210, PRW, PSH - 210 - 64, PENPOT_LIGHT.accent)}`,
        ),
        PSW,
    ),
)
write(
    'penpot/screenshot-2.png',
    render(
        penpotShot(
            PENPOT_DARK,
            await panelList(PENPOT_DARK),
            penpotText(
                'Search airlines and alliances',
                'By name, IATA or ICAO code.',
                PSH / 2 - 10,
            ),
        ),
        PSW,
    ),
)
write(
    'penpot/screenshot-3.png',
    render(
        penpotShot(
            PENPOT_DARK,
            panelDetail(PENPOT_DARK, ...VN, VN_PRIMARY, VN_PRIMARY),
            penpotText(
                'Every version of a mark',
                'Color, mono in any color, and for dark backgrounds.',
                PSH / 2 - 10,
            ),
        ),
        PSW,
    ),
)

// The Product Hunt launch: a 240 × 240 thumbnail and gallery images at the
// 1270 × 760 Product Hunt asks for, rendered at 2x so they stay sharp when
// opened. Each image says one thing about the collection, on the brand's
// dark board with the name in the corner, and draws airline marks as they
// are in the package, never altered.
writeIcon('producthunt/thumbnail', 240)

const PH_W = 1270,
    PH_H = 760,
    PH_X = 64,
    PH_R = PH_W - 64
const CARD = '#2a3038',
    LINE = '#38404b',
    MUTED = '#a9aca5',
    DIM = '#767b82'
const esc = (s) =>
    s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
// Overpass Mono joins ff, fi and fl, which resvg can't turn off: a zero-width
// non-joiner keeps code letter for letter
const unjoin = (s) => s.replaceAll(/f(?=[fil])/g, 'f\u200c')
const alliance = (slug, file) =>
    readFileSync(
        `${ROOT}/node_modules/soaring-symbols/dist/alliances/${slug}/${file}.svg`,
        'utf8',
    )
const paint = (svg, color) => svg.replaceAll(/currentColor/gi, color)
// A rounded card, white unless told otherwise, with a mark centered in it
const phCard = (svg, x, y, w, h, size, fill = '#ffffff') =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(w, h) * 0.16}" fill="${fill}"${fill === '#ffffff' ? '' : ` stroke="${LINE}" stroke-width="2"`}/>
${img(svg, x + (w - size) / 2, y + (h - size) / 2, size)}`
// A label over a section; Overpass sets its capitals 0.7em tall
const phLabel = (label, x, y) =>
    `<text x="${x}" y="${y}" font-size="15" font-weight="700" letter-spacing="1.5" fill="${MUTED}">${label.toUpperCase()}</text>`
const phShot = (
    title,
    line,
    body,
) => `<svg xmlns="http://www.w3.org/2000/svg" width="${PH_W}" height="${PH_H}" viewBox="0 0 ${PH_W} ${PH_H}" font-family="Overpass">
<rect width="${PH_W}" height="${PH_H}" fill="${DARK}"/>
${brandLockup(PH_X, 64, 32)}
<text x="${PH_X}" y="152" font-size="46" font-weight="800" fill="${LIGHT}">${esc(title)}</text>
<text x="${PH_X}" y="194" font-size="22" fill="${LIGHT}" fill-opacity="0.72">${esc(line)}</text>
${body}
</svg>`
const phWrite = (name, svg) =>
    write(`producthunt/${name}.png`, render(svg, PH_W * 2))

const countries = new Set(listAirlines().map((a) => a.country)).size

// 1. The collection at a glance: a wall of airline icons fading into the
// lockup and the tagline
let phSeed = 11
const phRand = () => (phSeed = (phSeed * 16807) % 2147483647) / 2147483647
const wall = listAirlines().filter(
    (a) => !a.defunct && !a.marks && a.assets.icon?.color,
)
for (let i = wall.length - 1; i > 0; i--) {
    const j = Math.floor(phRand() * (i + 1))
    ;[wall[i], wall[j]] = [wall[j], wall[i]]
}
const WALL_K = 84,
    WALL_GAP = 20,
    WALL_COLS = 12
const wallX = (PH_W - WALL_COLS * WALL_K - (WALL_COLS - 1) * WALL_GAP) / 2
const wallTiles = wall
    .slice(0, WALL_COLS * 3)
    .map((a, i) => {
        const x = wallX + (i % WALL_COLS) * (WALL_K + WALL_GAP)
        const y = 36 + Math.floor(i / WALL_COLS) * (WALL_K + WALL_GAP)

        return phCard(asset(a.slug, 'icon'), x, y, WALL_K, WALL_K, WALL_K * 0.7)
    })
    .join('\n')
const HERO_LOCKUP_H = 64,
    HERO_LOCKUP_W = (HERO_LOCKUP_H * lockupW) / lockupH
phWrite(
    'gallery-1',
    `<svg xmlns="http://www.w3.org/2000/svg" width="${PH_W}" height="${PH_H}" viewBox="0 0 ${PH_W} ${PH_H}" font-family="Overpass">
<defs>
  <linearGradient id="wall-fade" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${DARK}" stop-opacity="0"/>
    <stop offset="1" stop-color="${DARK}"/>
  </linearGradient>
</defs>
<rect width="${PH_W}" height="${PH_H}" fill="${DARK}"/>
${wallTiles}
<rect y="${36 + 2 * (WALL_K + WALL_GAP) - 10}" width="${PH_W}" height="${WALL_K + 11}" fill="url(#wall-fade)"/>
${lockup.replace('<svg ', `<svg x="${(PH_W - HERO_LOCKUP_W) / 2}" y="440" width="${HERO_LOCKUP_W}" height="${HERO_LOCKUP_H}" `)}
<text x="${PH_W / 2}" y="600" font-size="40" font-weight="800" text-anchor="middle" fill="${LIGHT}">Airline logos, icons and tails in clean SVG</text>
<text x="${PH_W / 2}" y="652" font-size="24" text-anchor="middle" fill="${LIGHT}" fill-opacity="0.72">${svgLabel(listAirlines())} SVGs of ${airlineCount}+ airlines from ${countries} countries, free and open source</text>
<rect x="${PH_W / 2 - 60}" y="696" width="120" height="8" rx="4" fill="${YELLOW}"/>
</svg>`,
)

// 2. Every version of one airline's marks: a row per type, a column per
// background
const VAR_LABEL_W = 170,
    VAR_GAP = 16,
    VAR_TOP = 258,
    VAR_ROW = 136
const varColW = (PH_R - PH_X - VAR_LABEL_W - 2 * VAR_GAP) / 3
const varColX = (i) => PH_X + VAR_LABEL_W + i * (varColW + VAR_GAP)
const VAR_COLUMNS = [
    ['Color', '', '#ffffff'],
    ['Mono, any color', '-mono', LIGHT],
    ['Dark backgrounds', '-dark', '#1e1e1e'],
]
const varRows = [
    ['Logo', 'logo', 210],
    ['Stacked logo', 'logo-stacked', 124],
    ['Icon', 'icon', 80],
]
    .map(([label, type, size], r) => {
        const y = VAR_TOP + 22 + r * (VAR_ROW + 14)

        return `<text x="${PH_X}" y="${y + VAR_ROW / 2 + 0.35 * 22}" font-size="22" font-weight="700" fill="${LIGHT}">${label}</text>
${VAR_COLUMNS.map(([, suffix, fill], i) => phCard(paint(asset('vietnam-airlines', `${type}${suffix}`), DARK), varColX(i), y, varColW, VAR_ROW, size, fill)).join('\n')}`
    })
    .join('\n')
phWrite(
    'gallery-2',
    phShot(
        'Every mark, for every background',
        'Logo, stacked logo and icon, in color, in one color and for dark backgrounds.',
        `${VAR_COLUMNS.map(([label], i) => phLabel(label, varColX(i), VAR_TOP)).join('\n')}
${varRows}`,
    ),
)

// 3. Tails, the alliances and a logo's history
// Six tails spread across the width, and the alliances' gap below them
const TAIL_K = 140,
    TAIL_STEP = (PH_R - PH_X - TAIL_K) / 5,
    TAIL_GAP = 18
// The tails shown: each fin in a solid color up to its edges, as white ones get
// lost on their card
const PH_TAILS = [
    'china-southern-airlines',
    'saudia',
    'icelandair',
    'virgin-atlantic',
    'thai-airways-international',
    'tarom',
]
const tailRow = PH_TAILS.map((slug, i) =>
    phCard(
        asset(slug, 'tail'),
        PH_X + i * TAIL_STEP,
        282,
        TAIL_K,
        TAIL_K,
        TAIL_K * 0.72,
    ),
).join('\n')
const ALLY_K = 118
const allyRow = ['star-alliance', 'oneworld', 'skyteam']
    .map((slug, i) =>
        phCard(
            alliance(slug, 'icon'),
            PH_X + i * (ALLY_K + TAIL_GAP),
            496,
            ALLY_K,
            ALLY_K,
            ALLY_K * 0.68,
        ),
    )
    .join('\n')
// Korean Air's 1984 logo and the one it took in 2025, each clipped to its
// card, as a logo's square box is mostly empty above and below
const HIST_X = PH_X + 3 * ALLY_K + 2 * TAIL_GAP + 72,
    HIST_W = 300,
    HIST_ARROW = 64
const histCard = (
    svg,
    x,
    caption,
    id,
) => `<clipPath id="${id}"><rect x="${x}" y="496" width="${HIST_W}" height="${ALLY_K}" rx="19"/></clipPath>
<rect x="${x}" y="496" width="${HIST_W}" height="${ALLY_K}" rx="19" fill="#ffffff"/>
<g clip-path="url(#${id})">${img(svg, x + (HIST_W - 230) / 2, 496 + (ALLY_K - 230) / 2, 230)}</g>
<text x="${x + HIST_W / 2}" y="${496 + ALLY_K + 36}" font-size="20" font-weight="700" text-anchor="middle" fill="${MUTED}">${caption}</text>`
const korean = listAirlines().find((a) => a.slug === 'korean-air')
const oldKorean = readFileSync(
    `${AIRLINES}/korean-air/history/${korean.history[0].since}/logo.svg`,
    'utf8',
)
phWrite(
    'gallery-3',
    phShot(
        'Tails, alliances and logo history',
        'Liveries, the alliance marks, and earlier logos by the year each came in.',
        `${phLabel('Tails', PH_X, 262)}
${tailRow}
${phLabel('Alliances', PH_X, 476)}
${allyRow}
${phLabel('Logo history', HIST_X, 476)}
${histCard(oldKorean, HIST_X, korean.history[0].since, 'hist-old')}
<path d="M ${HIST_X + HIST_W + 16} ${496 + ALLY_K / 2} h ${HIST_ARROW - 32} m -10 -10 l 10 10 l -10 10" fill="none" stroke="${YELLOW}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
${histCard(asset('korean-air', 'logo'), HIST_X + HIST_W + HIST_ARROW, `Since ${korean.branding.since}`, 'hist-new')}`,
    ),
)

// 4. The npm package and the framework components: code beside what it
// renders. A line is [text, color] parts.
const P = LIGHT,
    S = '#a5d6a7',
    K = YELLOW
const codeCard = (x, y, w, h, lines, size = 17) => {
    const body = lines
        .map(
            (parts, i) =>
                `<text x="${x + 28}" y="${y + 52 + i * size * 1.75}" font-family="Overpass Mono" font-size="${size}" xml:space="preserve">${parts.map(([t, c]) => `<tspan fill="${c}">${esc(unjoin(t))}</tspan>`).join('')}</text>`,
        )
        .join('\n')

    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="20" fill="#171b21" stroke="${CARD}" stroke-width="2"/>
${body}`
}
const CODE_W = (PH_R - PH_X - 24) / 2
const npmLines = [
    [
        ['$ ', DIM],
        ['npm install soaring-symbols', P],
    ],
    [],
    [
        ['import', K],
        [' { getAirline } ', P],
        ['from', K],
        [" 'soaring-symbols'", S],
    ],
    [],
    [
        ['getAirline', P],
        ['(', P],
        ["'VN'", S],
        [')', P],
    ],
    [['// {', DIM]],
    [["//   name: 'Vietnam Airlines',", DIM]],
    [["//   iata: 'VN', icao: 'HVN',", DIM]],
    [["//   alliance: 'SkyTeam',", DIM]],
    [["//   hubs: ['HAN', 'SGN'],", DIM]],
    [["//   branding: { primary_color: '#d99e09' },", DIM]],
    [['//   assets: { icon, logo, logo-stacked }', DIM]],
    [['// }', DIM]],
]
const reactLines = [
    [
        ['import', K],
        [' { AirlineLogo } ', P],
        ['from', K],
    ],
    [["  '@soaring-symbols/react'", S]],
    [],
    [
        ['<AirlineLogo ', P],
        ['airline', K],
        ['=', P],
        ['"VN"', S],
        [' type', K],
        ['=', P],
        ['"logo"', S],
        [' />', P],
    ],
    [
        ['<AirlineLogo ', P],
        ['airline', K],
        ['=', P],
        ['"SQ"', S],
        [' variant', K],
        ['=', P],
        ['"dark"', S],
        [' />', P],
    ],
]
const CODE_Y = 236,
    CODE_H = 476
const reactX = PH_X + CODE_W + 24
// What the components render, under their code
const PREVIEW_Y = CODE_Y + 230,
    PREVIEW_H = CODE_H - 230 - 28,
    PREVIEW_W = (CODE_W - 56 - 16) / 2
phWrite(
    'gallery-4',
    phShot(
        'A tiny API, and components for your framework',
        'Look airlines up by code or name, in Node or the browser, with React, Vue or Svelte.',
        `${codeCard(PH_X, CODE_Y, CODE_W, CODE_H, npmLines)}
${codeCard(reactX, CODE_Y, CODE_W, CODE_H, reactLines)}
${phCard(asset('vietnam-airlines', 'logo'), reactX + 28, PREVIEW_Y, PREVIEW_W, PREVIEW_H, 150)}
${phCard(asset('singapore-airlines', 'icon-dark'), reactX + 28 + PREVIEW_W + 16, PREVIEW_Y, PREVIEW_W, PREVIEW_H, 110, '#1e1e1e')}`,
    ),
)

// 5. The apps and plugins, as the website's ecosystem page lists them
const ECO_COLS = 4,
    ECO_GAP = 16,
    ECO_H = 96,
    ECO_ROW_GAP = 14
const ecoW = (PH_R - PH_X - (ECO_COLS - 1) * ECO_GAP) / ECO_COLS
const ecoCards = ECOSYSTEM.map(([name, kind, slug], i) => {
    const x = PH_X + (i % ECO_COLS) * (ecoW + ECO_GAP)
    const y = 236 + Math.floor(i / ECO_COLS) * (ECO_H + ECO_ROW_GAP)

    return `<rect x="${x}" y="${y}" width="${ecoW}" height="${ECO_H}" rx="18" fill="${CARD}" stroke="${LINE}" stroke-width="2"/>
${badge(slug, x + 20, y + (ECO_H - 56) / 2, 56, DARK)}
<text x="${x + 92}" y="${y + 42}" font-size="21" font-weight="700" fill="${LIGHT}">${esc(name)}</text>
<text x="${x + 92}" y="${y + 70}" font-size="16" fill="${MUTED}">${esc(kind)}</text>`
}).join('\n')
phWrite(
    'gallery-5',
    phShot(
        'Right where you design and build',
        'npm, a CDN, an image API, and apps and plugins for the tools you already use.',
        ecoCards,
    ),
)

// 6. The image API: one URL, and the same mark in any color, then marks
// found by any code
const API_COLORS = ['ffc20e', 'ecebe4', 'd99e09', '0a84ff', 'ff5f57', '34c759']
const API_K = (PH_R - PH_X - 5 * 16) / 6
const apiColors = API_COLORS.map((hex, i) => {
    const x = PH_X + i * (API_K + 16)

    return `${phCard(paint(asset('vietnam-airlines', 'icon-mono'), `#${hex}`), x, 336, API_K, 120, 80, '#171b21')}
<text x="${x + API_K / 2}" y="486" font-family="Overpass Mono" font-size="15" text-anchor="middle" fill="${MUTED}">${unjoin(`color=${hex}`)}</text>`
}).join('\n')
const API_CODES = [
    ['SQ', 'singapore-airlines'],
    ['QFA', 'qantas'],
    ['LH', 'lufthansa'],
    ['EK', 'emirates'],
    ['cathay-pacific', 'cathay-pacific'],
    ['AF', 'air-france'],
]
const apiCodes = API_CODES.map(([code, slug], i) => {
    const x = PH_X + i * (API_K + 16)

    return `${phCard(asset(slug, 'icon'), x, 556, API_K, 120, 80)}
<text x="${x + API_K / 2}" y="706" font-family="Overpass Mono" font-size="15" text-anchor="middle" fill="${MUTED}">${unjoin(`/${code}/icon.png`)}</text>`
}).join('\n')
phWrite(
    'gallery-6',
    phShot(
        'A free image API, no key needed',
        'Any mark as SVG or PNG, at any size, with one-color marks in any color.',
        `<rect x="${PH_X}" y="232" width="${PH_R - PH_X}" height="52" rx="14" fill="#171b21" stroke="${CARD}" stroke-width="2"/>
<text x="${PH_X + 24}" y="${258 + 0.35 * 19}" font-family="Overpass Mono" font-size="19" xml:space="preserve"><tspan fill="${YELLOW}">GET  </tspan><tspan fill="${LIGHT}">soaringsymbols.org/api/airlines/VN/icon-mono.png</tspan><tspan fill="${S}">${unjoin('?color=ffc20e')}&amp;size=256</tspan></text>
${phLabel('Any color', PH_X, 322)}
${apiColors}
${phLabel('By IATA or ICAO code, slug or name', PH_X, 542)}
${apiCodes}`,
    ),
)

// The banner at the top of the npm package's README (1280 × 440, at 2x): the
// lockup, what the package is, how to install it and the apps it comes to,
// beside a wall of icons and tails running off the edge. npm shows it about 700 wide, so the text
// stays large; it names no airline count, which would go stale. The rounded
// corners are cut out, for GitHub's light and dark themes alike.
const BW = 1280,
    BH = 440,
    BX = 72
const BANNER_LOCKUP_H = 64,
    BANNER_LOCKUP_W = (BANNER_LOCKUP_H * lockupW) / lockupH
const BANNER_K = 112,
    BANNER_GAP = 16,
    BANNER_WALL_X = 808
// One list per column, top to bottom; every other column sits half a tile up
const BANNER_WALL = [
    ['qantas/icon', 'lufthansa/tail', 'singapore-airlines/icon'],
    [
        'air-canada/icon',
        'vietnam-airlines/icon',
        'thai-airways-international/tail',
        'turkish-airlines/icon',
    ],
    ['korean-air/tail', 'cathay-pacific/icon', 'air-france/icon'],
    [
        'ethiopian-airlines/icon',
        'air-new-zealand/icon',
        'aer-lingus/tail',
        'hawaiian-airlines/icon',
    ],
]
const bannerWall = BANNER_WALL.flatMap((column, c) =>
    column.map((file, r) => {
        const pitch = BANNER_K + BANNER_GAP
        const top = (BH - column.length * pitch + BANNER_GAP) / 2

        return phCard(
            asset(...file.split('/')),
            BANNER_WALL_X + c * pitch,
            top + r * pitch,
            BANNER_K,
            BANNER_K,
            BANNER_K * 0.7,
        )
    }),
).join('\n')
// The wall fades into the board at the edges it runs off: a white tile cut by
// the edge would blend into a white page and leave a notch in the banner
const bannerFade = (id, x1, y1, x2, y2) =>
    `<linearGradient id="banner-${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${DARK}"/><stop offset="1" stop-color="${DARK}" stop-opacity="0"/></linearGradient>`
// The apps, plugins and components, small under the install command; npm is
// named there already, and the CDN and API have no app of their own
const BANNER_BADGE = 34
const bannerApps = ECOSYSTEM.filter(
    ([name]) => !['npm', 'CDN', 'API'].includes(name),
)
    .map(([, , slug], i) =>
        badge(slug, BX + i * (BANNER_BADGE + 12), 336, BANNER_BADGE, DARK),
    )
    .join('\n')
const banner = `<svg xmlns="http://www.w3.org/2000/svg" width="${BW}" height="${BH}" viewBox="0 0 ${BW} ${BH}" font-family="Overpass">
<defs><clipPath id="banner-clip"><rect width="${BW}" height="${BH}" rx="24"/></clipPath>
${bannerFade('top', 0, 0, 0, 1)}
${bannerFade('bottom', 0, 1, 0, 0)}
${bannerFade('right', 1, 0, 0, 0)}
</defs>
<g clip-path="url(#banner-clip)">
${canvas(BW, BH)}
${bannerWall}
<rect x="${BANNER_WALL_X}" width="${BW - BANNER_WALL_X}" height="72" fill="url(#banner-top)"/>
<rect x="${BANNER_WALL_X}" y="${BH - 72}" width="${BW - BANNER_WALL_X}" height="72" fill="url(#banner-bottom)"/>
<rect x="${BW - 96}" width="96" height="${BH}" fill="url(#banner-right)"/>
${lockup.replace('<svg ', `<svg x="${BX}" y="68" width="${BANNER_LOCKUP_W}" height="${BANNER_LOCKUP_H}" `)}
<text x="${BX}" y="194" font-size="29" font-weight="700" fill="${LIGHT}">Airline logos, icons and tails in SVG</text>
<rect x="${BX}" y="236" width="436" height="56" rx="14" fill="#171b21" stroke="${LINE}" stroke-width="2"/>
<text x="${BX + 22}" y="${264 + 0.35 * 22}" font-family="Overpass Mono" font-size="22" xml:space="preserve"><tspan fill="${YELLOW}">$ </tspan><tspan fill="${LIGHT}">npm install soaring-symbols</tspan></text>
${bannerApps}
</g>
</svg>`

write('npm/banner.png', render(banner, BW * 2))

// Images shown where a link is shared (1280 × 640, at 2x): the stacked lockup
// and a line under it on the dark board, with marks floating around them, clear
// of the outer 40 that some sites crop.
const SOCIAL_W = 1280,
    SOCIAL_H = 640
// Where the marks go: [center x, center y, size]. The last two, above and
// under the lockup, stay empty when there are fewer marks.
const SOCIAL_PLACES = [
    [118, 130, 92],
    [292, 92, 76],
    [470, 122, 88],
    [838, 126, 88],
    [1010, 88, 76],
    [1164, 148, 92],
    [232, 262, 84],
    [1040, 268, 84],
    [104, 366, 92],
    [1176, 366, 84],
    [250, 454, 92],
    [1026, 456, 92],
    [112, 546, 76],
    [408, 552, 88],
    [866, 548, 84],
    [1166, 548, 84],
    [652, 84, 68],
    [640, 566, 68],
]
const stacked = markSvg('logo-stacked-dark')
const [, , stackedW, stackedH] = stacked
    .match(/viewBox="([^"]+)"/)[1]
    .split(' ')
    .map(Number)
const SOCIAL_LOCKUP_H = 176
const socialLockupW = (SOCIAL_LOCKUP_H * stackedW) / stackedH

// `marks` draw one each, given its left, top and size
const socialImage = (line, marks) => {
    if (marks.length > SOCIAL_PLACES.length) {
        throw new Error(`No place for ${marks.length} marks: add some`)
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${SOCIAL_W}" height="${SOCIAL_H}" viewBox="0 0 ${SOCIAL_W} ${SOCIAL_H}" font-family="Overpass">
${canvas(SOCIAL_W, SOCIAL_H)}
${marks
    .map((draw, i) => {
        const [x, y, k] = SOCIAL_PLACES[i]

        return draw(x - k / 2, y - k / 2, k)
    })
    .join('\n')}
${img(stacked, (SOCIAL_W - socialLockupW) / 2, 212, socialLockupW, SOCIAL_LOCKUP_H)}
<text x="${SOCIAL_W / 2}" y="446" text-anchor="middle" font-size="30" font-weight="700" fill="${LIGHT}">${line}</text>
</svg>`
}

// The social preview of the project's GitHub repository, where GitHub takes at
// most 1 MB: airlines' marks, bare and upright, as their airlines draw them, in
// the version for dark backgrounds where there is one
const darkAsset = (slug, file) =>
    asset(
        slug,
        existsSync(`${AIRLINES}/${slug}/${file}-dark.svg`)
            ? `${file}-dark`
            : file,
    )
const SOCIAL_AIRLINES = [
    'aer-lingus/icon',
    'air-france/icon',
    'korean-air/tail',
    'air-canada/icon',
    'jetstar/icon',
    'thai-airways-international/icon',
    'singapore-airlines/icon',
    'cathay-pacific/icon',
    'vietnam-airlines/icon',
    'ethiopian-airlines/icon',
    'airbaltic/tail',
    'volaris/icon',
    'air-new-zealand/icon',
    'japan-airlines/icon',
    'turkish-airlines/icon',
    'qatar-airways/icon',
    'iberia/icon',
    'qantas/icon',
]
write(
    'github/social-preview.png',
    render(
        socialImage(
            'Airline logos, icons and tails in SVG',
            SOCIAL_AIRLINES.map(
                (file) => (x, y, k) =>
                    img(darkAsset(...file.split('/')), x, y, k),
            ),
        ),
        SOCIAL_W * 2,
    ),
)

// The same for the ecosystem: the apps and plugins, as app icons a little
// smaller than a bare mark, whose artwork fills less of its square
write(
    'social/ecosystem.png',
    render(
        socialImage(
            'Right where you design and build',
            ECOSYSTEM.map(([, , slug]) => (x, y, k) => {
                const size = k * 0.86
                const inset = (k - size) / 2

                return badge(slug, x + inset, y + inset, size, DARK)
            }),
        ),
        SOCIAL_W * 2,
    ),
)

// The cover of the Open Collective page (1368 × 325). The page lays the file
// down pixel for pixel from its top right corner, so it is not drawn at 2x,
// and cuts it along a curve from the top left to the bottom right: the marks
// keep to what stays visible, and to the right edge, all a phone shows. No
// name on it, as the page sets it right below, beside the avatar.
const OC_W = 1368,
    OC_H = 325,
    OC_K = 68,
    OC_PITCH = 112
// Rows of marks from the right edge: [center x of the last one, center y, how
// many fit before the curve]
const OC_ROWS = [
    [1310, 62, 9],
    [1254, 162, 6],
    [1310, 262, 4],
]
const ocPlaces = OC_ROWS.flatMap(([right, y, n]) =>
    Array.from({ length: n }, (_, i) => [right - i * OC_PITCH, y]),
)
const OC_AIRLINES = [...SOCIAL_AIRLINES, 'lufthansa/icon']
if (OC_AIRLINES.length !== ocPlaces.length) {
    throw new Error(`The Open Collective cover takes ${ocPlaces.length} marks`)
}
write(
    'opencollective/cover.png',
    render(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${OC_W}" height="${OC_H}" viewBox="0 0 ${OC_W} ${OC_H}">
${canvas(OC_W, OC_H)}
${OC_AIRLINES.map((file, i) => {
    const [x, y] = ocPlaces[i]

    return img(darkAsset(...file.split('/')), x - OC_K / 2, y - OC_K / 2, OC_K)
}).join('\n')}
</svg>`,
        OC_W,
    ),
)
