// The apps and plugins, for the intro video, the Product Hunt gallery, the
// npm banner and the ecosystem cover: keep them in step with app/data/ecosystem.ts in soaring-symbols/website.
import * as simpleIcons from 'simple-icons'

// [name, what it is, its Simple Icons slug], as the website's
// ecosystem page lists them.
export const ECOSYSTEM = [
    ['npm', 'Package', 'Npm'],
    ['CDN', 'jsDelivr + unpkg', 'Jsdelivr'],
    ['API', 'JSON + images', 'Svg'],
    ['MCP server', 'For AI agents', 'Modelcontextprotocol'],
    ['React', 'Component', 'React'],
    ['Vue', 'Component', 'Vuedotjs'],
    ['Svelte', 'Component', 'Svelte'],
    ['Raycast', 'Extension', 'Raycast'],
    ['Figma', 'Plugin', 'Figma'],
    ['Framer', 'Plugin', 'Framer'],
    ['Webflow', 'App', 'Webflow'],
    ['Miro', 'App', 'Miro'],
    ['Penpot', 'Plugin', 'Penpot'],
    ['Sketch', 'Plugin', 'Sketch'],
    ['draw.io', 'Libraries', 'Diagramsdotnet'],
    ['Home Assistant', 'Card', 'Homeassistant'],
]
// Simple Icons gives Miro its dark navy; its app icon is on yellow.
const BADGE_COLORS = { Miro: 'ffd02f' }

const luminance = (hex) => {
    const [r, g, b] = [0, 2, 4].map((i) => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255

        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })

    return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

// An app-icon badge of size k at (x, y): the logo in white, or in `dark` on
// a light brand color.
export const badge = (slug, x, y, k, dark) => {
    const icon = simpleIcons[`si${slug}`]
    const hex = (BADGE_COLORS[slug] ?? icon.hex).toLowerCase()
    const glyph = luminance(hex) > 0.4 ? dark : '#ffffff'
    const g = k * 0.58

    return (
        `<rect x="${x}" y="${y}" width="${k}" height="${k}" rx="${k * 0.24}" fill="#${hex}"/>` +
        `<path transform="translate(${x + (k - g) / 2} ${y + (k - g) / 2}) scale(${g / 24})" d="${icon.path}" fill="${glyph}"/>`
    )
}
