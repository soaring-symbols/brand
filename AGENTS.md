# AGENTS.md

Instructions for AI coding agents working in this repository. Human-facing docs live in `README.md`.

## Project

The Soaring Symbols project's own brand mark (not airline logos, which live in [soaring-symbols/soaring-symbols](https://github.com/soaring-symbols/soaring-symbols)), and the images rendered from it for each integration.

- `marks/` — the source SVGs. The app icons: `square-*` fill the frame, for places that round the corners or crop to a circle themselves, and `rounded-*` have their own corners and margin; each is one flap with a single "S", `signal` a yellow flap with a dark letter, `board` a dark flap with a yellow one, `square-mono` is the flap alone in one color, with its own rounded corners, and `square-outline` its edge as a line around the letter, for toolbars. The `icon*` marks (light, `dark` and `mono`) and the lockups (`logo*`: horizontal and `stacked`, each in a light, `dark` and `mono` version; the name is Overpass ExtraBold outlined, tracked -0.025em) keep the tiles of `icon.svg` at the same coordinates and crop with their `viewBox`. `scripts/marks.js` writes all of them from `icon.svg`, so never edit the others by hand: change the tiles in `icon.svg`, or the sizes and spacing at the top of the script (the app icon's letter, hinge and colors are there too), then run `npm run marks`.
- `scripts/marks.js` — writes the `icon*.svg` marks and the `logo*.svg` lockups, copying the tiles of `icon.svg` and outlining the name with `fontkitten`, and draws the app icons (`square-*`, `rounded-*`) as one flap with the same letter.
- `scripts/fonts.js` — downloads Google Fonts into `node_modules/.cache/brand`, for both scripts.
- `scripts/render.js` — renders `exports/` with `@resvg/resvg-js`: the icons from the marks and each plugin's store images (the table below; a comment above each set in the script says what its store asks for), drawn in the script itself (the plugins' panels share one layout, so `panelDetail` and `panelList` draw all of them, each in its app's colors) with airline SVGs from the `soaring-symbols` package and fonts (Overpass, plus Inter for the mock plugin panels and Work Sans for Penpot's) fetched from Google Fonts into `node_modules/.cache/brand`.
- `scripts/ecosystem.js` — the apps and plugins (`ECOSYSTEM`, each with its logo from the `simple-icons` package) and `badge`, which draws one as an app icon, for the intro video, the Product Hunt gallery, the npm banner and the ecosystem cover: keep the list in step with the website's `app/data/ecosystem.ts`.
- `scripts/counts.js` — how many SVGs the collection has (`svgLabel`), for the intro video and the Product Hunt gallery; the numbers in `producthunt/LISTING.md` are written by hand.
- `scripts/video/` — the intro video for social posts (`index.js`): scenes drawn as SVG and rendered with `@resvg/resvg-js`, airline marks and counts from the installed `soaring-symbols` package, music synthesized by `music.js` (one function per track in `TRACKS`, each on the same 120 BPM grid so scene changes land on a beat), then `encode.swift` (frames to H.264) and `mux.swift` (adds the music) with AVFoundation, so macOS only. The video is not committed.
- `exports/` — the rendered PNGs, committed. Never edit them by hand; run `npm run render`.

## Who uses what

Each place has its icon under its own folder. The integrations keep a copy of their file; after changing a mark or the thumbnail, render, then copy the new file into each repo that uses it:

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
| `npm/banner.png` | `docs/banner.png` in soaring-symbols/soaring-symbols, for its README |
| `framer/poster.png` | Uploaded by hand as the poster of the Framer creator profile |
| `producthunt/*.png` | Uploaded by hand to the Product Hunt post, whose text is in `producthunt/LISTING.md` |
| `github/avatar-signal.png` | Uploaded by hand as the GitHub organization avatar |
| `github/social-preview.png` | Uploaded by hand as the social preview of soaring-symbols/soaring-symbols, in its settings; `public/social-preview.png` in soaring-symbols/website, for its homepage |
| `social/avatar-signal.png` | Uploaded by hand as the avatar of social profiles that crop it to a circle |
| `social/ecosystem.png` | `public/ecosystem.png` in soaring-symbols/website, for its Ecosystem page |
| `opencollective/cover.png` | Uploaded by hand as the cover of the Open Collective page |
| `web/*.png` | `public/` in soaring-symbols/website, under the same names |
| `marks/icon*.svg`, `marks/logo*.svg`, `marks/square-{signal,board}.svg` | `public/brand/` in soaring-symbols/website, under the same names, for its Brand page |
| `marks/square-signal.svg` | `public/favicon.svg` in soaring-symbols/website and `public/icon.svg` in soaring-symbols/framer, clipped to a rect with `rx="102"`; the website's `public/favicon.ico` is that favicon at 16, 32 and 48 |
| `marks/rounded-signal.svg` | `store/icon-colored.svg` in soaring-symbols/miro, without `role="img"` |
| `marks/square-outline.svg` | `store/icon-outline.svg` in soaring-symbols/miro, without `role="img"` |

The store images show the plugins' UI, so update them when a plugin's look or features change, and keep their text in step with `store/LISTING.md` in that plugin's repository. The Webflow panel follows `src/index.html` there, in CSS pixels. The Miro panel follows `src/panel.html` in soaring-symbols/miro, always in its light colors. The Framer panel follows `src/styles.css` there, in CSS pixels. The Penpot panel follows `src/index.html` in soaring-symbols/penpot, in Penpot's colors from `@penpot/plugin-styles`.

## Commands

| Command | What it does |
| :--- | :--- |
| `npm run marks` | Write every mark in `marks/` from `icon.svg`. |
| `npm run render` | Render every file in `exports/`. |
| `npm run video` | Render the intro video (macOS); `-- <out.mp4>` picks where, `--music=drive` or `--music=calm` another track. |
| `npm run lint` | ESLint, then oxfmt in check mode. |
| `npm run format` | oxfmt. |

Dependencies are tracked in both `package-lock.json` and `bun.lock`; update both together.

## Conventions

- oxfmt (`.oxfmtrc.json`: 4 spaces, single quotes, no semicolons, trailing commas except in `.jsonc`, width 80) and ESLint, including a blank line before `return`, as in the other Soaring Symbols repos. Markdown is left to markdownlint: `*.md` is in its `ignorePatterns`, since oxfmt pads tables to line up their columns and has no option to stop it, so tables stay compact (`| a | b |`).
- Commits follow Conventional Commits, e.g. `feat: add a Raycast store screenshot`, `fix: align the hinge line`.
