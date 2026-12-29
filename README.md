# Soaring Symbols brand

The Soaring Symbols project's own brand mark, and the icons and store images rendered from it. This is the project's identity, not airline branding: the airline logos live in [soaring-symbols/soaring-symbols](https://github.com/soaring-symbols/soaring-symbols).

## The mark

Two split-flap tiles reading "SS", like a departure board. The app icon is one flap of that board, filling its frame with a single "S", in two colorways, each the other's negative:

- **Signal**: a wayfinding-yellow flap with the letter in board dark, for app icons and avatars. The only place the yellow goes behind the mark.
- **Board**: a departure-board dark flap with the letter in signal yellow, for light backgrounds only, as it sinks into a dark one.

| Color | Hex | Use |
| :--- | :--- | :--- |
| Signal | `#ffc20e` | The one accent: the app icon's flap, or its letter on dark |
| Signal flap bottom | `#f0b60d` | Lower half of the app icon's yellow flap |
| Signal hinge | `#c7970b` | The line across the app icon's yellow flap |
| Board | `#1f242b` | Dark background |
| Flap top | `#2b3139` | Upper half of a tile |
| Flap bottom | `#262b32` | Lower half of a tile |
| Dark flap top | `#38404b` | Upper half of a tile on dark |
| Dark flap bottom | `#313842` | Lower half of a tile on dark |
| Hinge | `#13161a` | The line across a tile |
| Paper | `#ecebe4` | Letters and text on dark |

The typeface is [Overpass](https://fonts.google.com/specimen/Overpass), which descends from Highway Gothic, the lettering of road and airport signs.

## Files

`marks/` holds the sources. The icons are 512×512 SVGs:

- `square-signal.svg`, `square-board.svg`: fill the frame, for places that round the corners or crop to a circle themselves.
- `rounded-signal.svg`, `rounded-board.svg`: an app icon with its own rounded corners and margin.
- `square-mono.svg`: the flap alone in one color, with its own rounded corners, the letter cut out and no hinge, for places that take a one-color icon.
- `square-outline.svg`: the rounded icon as a line with the letter inside, in one color, for toolbars whose other icons are lines, such as Miro's.

These app icons are one flap with one letter, 66% of the frame high, so they hold at 16px, where the two tiles of `icon.svg` blur.

- `icon.svg`, `icon-dark.svg`: the tiles alone, on light backgrounds as in the website's header, and on dark with the flaps a step lighter, so they stand off the background.
- `icon-mono.svg`: the simple mark, the tiles alone in one color with the letters cut out and no hinge, so it holds at 16px.

The lockups pair the mark with the name in Overpass ExtraBold, outlined, cropped to their content:

- `logo.svg`, `logo-stacked.svg`: the name beside the tiles, or under them, on light backgrounds, as in the website's header.
- `logo-dark.svg`, `logo-stacked-dark.svg`: the dark tiles of `icon-dark.svg` and the name in paper, on dark backgrounds.
- `logo-mono.svg`, `logo-stacked-mono.svg`: the simple mark and the name in black, for one-color use.

`exports/` holds what is rendered from them, committed so each integration can copy its file.

One file serves every place that rounds or crops the corners itself, to a circle too, since the flap fills the frame. Raycast and Sketch show the file as it is, so theirs is the rounded one.

| File | Size | Used by |
| :--- | :--- | :--- |
| `github/avatar-signal.png` | 512×512 | The GitHub organization avatar (`avatar-board.png` is the dark option) |
| `github/social-preview.png` | 2560×1280 | The social preview of [soaring-symbols/soaring-symbols](https://github.com/soaring-symbols/soaring-symbols), shown where its link is shared, uploaded by hand in the repository's settings; also the share image of the [website](https://github.com/soaring-symbols/website)'s homepage |
| `social/avatar-signal.png` | 512×512 | Social profiles that crop the avatar to a circle, uploaded by hand (`avatar-board.png` is the dark option) |
| `social/ecosystem.png` | 2560×1280 | The [website](https://github.com/soaring-symbols/website)'s Ecosystem page, as the image shown where its link is shared, and posts about the apps and plugins |
| `raycast/icon-signal.png` | 512×512 | [Raycast extension](https://github.com/soaring-symbols/raycast) icon |
| `figma/icon.png` | 128×128 | [Figma plugin](https://github.com/soaring-symbols/figma) Community icon, which Figma crops to a circle |
| `figma/thumbnail.png` | 1920×1080 | Figma plugin Community thumbnail |
| `framer/icon.png` | 128×128 | [Framer plugin](https://github.com/soaring-symbols/framer) Marketplace icon |
| `framer/thumbnail.png` | 1600×1200 | Framer plugin Marketplace thumbnail |
| `framer/screenshot-*.png` | 1600×1200 | Framer plugin Marketplace screenshots: an airline's marks in the light and dark themes, and the list |
| `framer/poster.png` | 2400×400 | The Framer creator profile's poster, uploaded by hand |
| `sketch/icon.png` | 256×256 | [Sketch plugin](https://github.com/soaring-symbols/sketch) icon, in Sketch's Plugins settings |
| `npm/banner.png` | 2560×880 | The banner at the top of the [npm package](https://www.npmjs.com/package/soaring-symbols)'s README |
| `web/apple-touch-icon.png` | 180×180 | The [website](https://github.com/soaring-symbols/website)'s home screen icon on iPhone and iPad |
| `web/icon-{192,512}.png` | 192, 512 | The website's web app manifest icons, `purpose: "any"` |
| `web/icon-maskable-{192,512}.png` | 192, 512 | The same, `purpose: "maskable"`: the letter shrunk to sit inside Android's 80% safe zone |
| `producthunt/thumbnail.png` | 240×240 | The Product Hunt post's thumbnail, uploaded by hand with the text in `producthunt/LISTING.md` |
| `producthunt/gallery-*.png` | 2540×1520 | The launch's gallery, at 2x Product Hunt's 1270×760, uploaded by hand: the collection, an airline's mark variants, tails, alliances and logo history, the npm API and components, the apps and plugins, the image API |

The website's other social cards are drawn in the [website repo](https://github.com/soaring-symbols/website) itself, and its favicon is made from `square-signal.svg`; its home screen and manifest icons come from `web/`.

## Rendering

Every file in `marks/` but `icon.svg` is written by `scripts/marks.js`: the other icons and the lockups from the tiles of `icon.svg`, with the name outlined from Overpass ExtraBold, and the app icons from its letter and the sizes at the top of the script. After changing the tiles or the script's sizes and spacing:

```bash
npm install
npm run marks
```

Then render the PNGs:

```bash
npm run render
```

`scripts/render.js` renders every file in `exports/` with resvg. Fonts are downloaded from Google Fonts on the first run and cached in `node_modules/.cache/brand`. The airline marks in the Figma and Framer images come from the `soaring-symbols` package.

## Intro video

A 29.5-second intro to the project, under the 30 seconds many sites allow, 1920×1080 at 30 fps, for social posts: the stacked lockup, a wall of airline icons, one airline's mark variants, tails, alliances, the npm API, the ecosystem and the wide lockup. Its music is synthesized by the script, so it carries no third-party rights, in three tracks: `bright` (the default, a warm pad and arpeggio), `drive` (a house groove in A minor) and `calm` (a slow pad and piano, no drums), picked with `--music`. It needs macOS, since it encodes with AVFoundation through Swift and `afconvert`:

```bash
npm run video -- ~/Downloads/soaring-symbols-intro.mp4
```

```bash
npm run video -- ~/Downloads/soaring-symbols-intro-drive.mp4 --music=drive
```

Without a path it writes `node_modules/.cache/brand/video/intro.mp4`. The numbers and marks come from the installed `soaring-symbols` package, so update it first (`npm install -D soaring-symbols@latest`) to show the latest release. The video is not committed.

## License

The Soaring Symbols name and mark, and every file in `marks/` and `exports/`, are © 2026 Anh Thang, all rights reserved. They are not licensed for reuse: you may show them unchanged only to refer or link to the Soaring Symbols project and its integrations. The airline marks in the Figma and Framer images belong to their owners (see the package's [Disclaimer](https://github.com/soaring-symbols/soaring-symbols/blob/main/DISCLAIMER.md)), and Overpass is licensed under the SIL Open Font License 1.1.
