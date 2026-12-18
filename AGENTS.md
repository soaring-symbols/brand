# AGENTS.md

Instructions for AI coding agents working in this repository. Human-facing docs live in `README.md`.

## Project

The Soaring Symbols project's own brand mark (not airline logos, which live in [soaring-symbols/soaring-symbols](https://github.com/soaring-symbols/soaring-symbols)), and the images rendered from it for each integration.

- `marks/` — the source SVGs: `square-*` fill the frame, `rounded-*` are app icons with their own corners and margin; `signal` is on yellow, `board` on dark. The `icon*` marks (light, `dark` and `mono`) and the lockups (`logo*`: horizontal and `stacked`, each in a light, `dark` and `mono` version; the name is Overpass ExtraBold outlined, tracked -0.025em) keep the `square-*` tiles at the same coordinates and crop with their `viewBox`. `scripts/marks.js` writes those nine from `square-signal.svg`, so never edit them by hand: change the tiles in the four icons (they share the tile geometry), or the sizes and spacing at the top of the script, then run `npm run marks`.
- `scripts/marks.js` — writes the `icon*.svg` marks and the `logo*.svg` lockups, copying the tiles of `square-signal.svg` and outlining the name with `fontkitten`.
- `scripts/fonts.js` — downloads Google Fonts into `node_modules/.cache/brand`, for both scripts.
- `scripts/render.js` — renders `exports/` with `@resvg/resvg-js`: the icons from the marks and each plugin's store images (the table below; a comment above each set in the script says what its store asks for), drawn in the script itself (the plugins' panels share one layout, so `panelDetail` and `panelList` draw all of them, each in its app's colors) with airline SVGs from the `soaring-symbols` package and fonts (Overpass, plus Inter for the mock plugin panels and Work Sans for Penpot's) fetched from Google Fonts into `node_modules/.cache/brand`.
- `scripts/ecosystem.js` — the apps and plugins (`ECOSYSTEM`, each with its logo from the `simple-icons` package) and `badge`, which draws one as an app icon, for the intro video and the Product Hunt gallery: keep the list in step with the website's `app/data/ecosystem.ts`.
- `scripts/video/` — the intro video for social posts (`index.js`): scenes drawn as SVG and rendered with `@resvg/resvg-js`, airline marks and counts from the installed `soaring-symbols` package, music synthesized by `music.js` (one function per track in `TRACKS`, each on the same 120 BPM grid so scene changes land on a beat), then `encode.swift` (frames to H.264) and `mux.swift` (adds the music) with AVFoundation, so macOS only. The video is not committed.
- `exports/` — the rendered PNGs, committed. Never edit them by hand; run `npm run render`.

## Who uses what

The integrations keep a copy of their file; after changing a mark or the thumbnail, render, then copy the new file into each repo that uses it:

| Export | Copied to |
| :--- | :--- |
| `raycast/icon-signal.png` | `assets/extension-icon.png` in soaring-symbols/raycast |
| `figma/icon.png` | `store/icon.png` in soaring-symbols/figma |
| `figma/thumbnail.png` | `store/thumbnail.png` in soaring-symbols/figma |
| `framer/*.png` (but `poster.png`) | `store/` in soaring-symbols/framer, under the same names |
| `webflow/*.png` | `store/` in soaring-symbols/webflow, under the same names |
| `miro/*.png` | `store/` in soaring-symbols/miro, under the same names |
| `penpot/icon.png` | `src/icon.png` (the manifest's icon) in soaring-symbols/penpot |
| `penpot/*.png` (but `icon.png`) | `store/` in soaring-symbols/penpot, under the same names |
| `sketch/icon.png` | `store/icon.png` (the manifest's icon) in soaring-symbols/sketch |
| `framer/poster.png` | Uploaded by hand as the poster of the Framer creator profile |
| `producthunt/*.png` | Uploaded by hand to the Product Hunt post, whose text is in `producthunt/LISTING.md` |
| `github/avatar-signal.png` | Uploaded by hand as the GitHub organization avatar |
| `web/*.png` | `public/` in soaring-symbols/website, under the same names |
| `marks/icon*.svg`, `marks/logo*.svg` | `public/brand/` in soaring-symbols/website, under the same names, for its Brand page |

The store images show the plugins' UI, so update them when a plugin's look or features change, and keep their text in step with `store/LISTING.md` in that plugin's repository. The Webflow panel follows `src/index.html` there, in CSS pixels. The Miro panel follows `src/panel.html` in soaring-symbols/miro, always in its light colors. The Framer panel follows `src/styles.css` there, in CSS pixels. The Penpot panel follows `src/index.html` in soaring-symbols/penpot, in Penpot's colors from `@penpot/plugin-styles`.

## Commands

| Command | What it does |
| :--- | :--- |
| `npm run marks` | Write the `icon*.svg` marks and the `logo*.svg` lockups in `marks/`. |
| `npm run render` | Render every file in `exports/`. |
| `npm run video` | Render the intro video (macOS); `-- <out.mp4>` picks where, `--music=drive` the other track. |
| `npm run lint` | ESLint, then Prettier in check mode. |
| `npm run format` | Prettier. |

Dependencies are tracked in both `package-lock.json` and `bun.lock`; update both together.

## Conventions

- Prettier (4 spaces, single quotes, no semicolons, trailing commas, width 80) and ESLint, including a blank line before `return`, as in the other Soaring Symbols repos. Markdown is left to markdownlint: `*.md` is in `.prettierignore`, since Prettier pads tables to line up their columns and has no option to stop it, so tables stay compact (`| a | b |`).
- Commits follow Conventional Commits, e.g. `feat: add a Raycast store screenshot`, `fix: align the hinge line`.
