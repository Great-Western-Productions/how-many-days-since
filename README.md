# How Many Days Since Michigan Beat Ohio State?

This is a proudly Buckeye-forward Astro site that keeps track of the number of days since Michigan last beat Ohio State. It celebrates scarlet and gray supremacy with rotating celebratory imagery, Columbus time updates, and the same vintage styling the original site used to rub salt in Michigan's wounds.

## Requirements

- Node.js 24.14.0 LTS (`.nvmrc` is committed — run `nvm use` to switch automatically)
- npm 9+ (bundled with current Node releases)

## Getting Started

```bash
npm install
```

Astro will install locally in `node_modules` along with TypeScript and other build-time dependencies.

## Local Development

Start an interactive dev server with hot reloading:

```bash
npm run dev
```

The site will be served at the URL printed in the terminal (typically http://localhost:4321). You can edit the `src/pages/index.astro` page or the styles under `public/` and immediately see those changes reflected.

## Building for Production

```bash
npm run build
```

Astro emits a Node server application into `dist/`. The Count and Record pages render from bundled historical data. Rivalry Lab calls server routes for matchup calculation, seeded simulation, and local Chalk Talk.

Run the production server locally:

```bash
HOST=0.0.0.0 PORT=4310 node ./dist/server/entry.mjs
```

## Deployment

Deploy this repository to a Node-capable host or container runtime. A static-only host cannot serve the Rivalry Lab API routes.

```bash
docker build --build-arg GA_MEASUREMENT_ID=G-XXXXXXXXXX -t how-many-days-since:local .
docker run --rm -p 4310:4310 -e GA_MEASUREMENT_ID=G-XXXXXXXXXX how-many-days-since:local
```

The container listens on port `4310`. Verify `/api/health`, `/api/matchup`, `/api/simulate`, and `/rivalry-lab` after deployment.

### GA_MEASUREMENT_ID

`SiteShell.astro` omits the gtag snippet when the variable is unset, so the host
has to supply it **twice**:

- as a **build** argument, because `/record/[year]` and `/teams/[team]/[season]`
  set `prerender = true` and bake their HTML during `npm run build`;
- as a **runtime** variable, for the pages that render per request.

Setting only one of the two leaves half the site untagged, and the half that
keeps working makes the gap easy to miss. `/record/1950/` is the page to check
after a deploy.

## Two hostnames, one build

The container answers on the long domain and on therivalrylab.com. On the long domain The Game is the root of the site. On therivalrylab.com The Game lives under `/thegame/`, and the root is reserved for the platform.

- `src/middleware.ts` reads the request host (`X-Forwarded-Host`, then `Host`). On therivalrylab.com it rewrites `/thegame/...` to the shared route and sets `Astro.locals.gameBase` to `/thegame`. Elsewhere `gameBase` is empty. The logic is in `src/lib/host.ts`.
- Internal page links are written `${base}/record/`, with `base = Astro.locals.gameBase`. The record and team-season pages render per request for that reason, and `astro.config.mjs` lists them for the sitemap.
- Assets (`/style.css`, images) and the `/api/` and `/og/` endpoints keep their root paths on both hosts.
- Every canonical points at the long domain, whichever host served the page (`src/lib/canonical.ts` drops the `/thegame` prefix).
- `src/data/redirect-map.json` holds the long-domain-to-therivalrylab.com map for the later flip. Nothing reads it yet.

Both hostnames must reach the container with the original host forwarded (`Host` or `X-Forwarded-Host`).

## Rivalry Lab snapshot refresh

The public site consumes a reduced, derived snapshot from the private historical-model workspace. It never imports the warehouse, CFBD credentials, or purchased data packages.

```sh
# In ~/src/cfb/cfb_simulator, after the starter-pack import and ratings refresh:
npm run derive:season-inputs
npm run report:coverage
npm run harness:run-count     # records the repeated-game run count the exporter requires
npm run product:generate
npm run product:export-public

# In this repository:
npm run sync:lab-snapshot -- ../cfb/cfb_simulator/exports/rivalry-lab-snapshot.json
```

The sync script accepts only the `rivalry-lab-public-snapshot-v2` schema, requires the harness-selected `model.simulationRunCount`, and rejects files carrying private warehouse keys. The server runs that many repeated games per Simulate action; `SIMULATION_RUN_COUNT` overrides it for operations work.

Review and commit the resulting `src/data/rivalry-lab-snapshot.json` with the public-site change. This explicit release step prevents an unreviewed model refresh from changing production behavior.

## Game preview refresh

`/preview/` reads `src/data/rivalry-preview.json`, a derived file exported from the same private workspace. Refresh it after each weekend of games:

```sh
# In ~/src/cfb/cfb_simulator:
npm run import:cfbd:season -- 2026
npm run product:export-preview

# In this repository:
npm run sync:preview -- ../cfb_simulator/exports/rivalry-preview.json
```

The sync script accepts only the `rivalry-preview-v1` schema, requires each of the seven tape bands once, and rejects files carrying private warehouse keys. Review and commit the resulting JSON with the public-site change.

The page takes its kickoff, site and records from that file alone. It keeps describing the game the file was built for after `src/lib/next-rivalry-game.ts` moves to the following season.

## Tests

Unit tests cover the core date-calculation and time-formatting utilities in `src/lib/days.ts`:

```bash
npm test           # single run
npm run test:watch # watch mode
```

## Type Checking

Run TypeScript type checking:

```bash
npm run check
```

## After The Game

The counters, the meta description, the Open Graph card, and the FAQ answers all read their dates from one file: `src/data/rivalry-games.json`. `src/lib/rivalry-anchors.ts` derives the last Michigan win and the last Ohio State win from that record, so no template carries a date.

The Game is played on the last Saturday of November. Once it has been played, the unit suite fails until the record holds the result, and the deploy runs that suite (`RUN npm test` in the Dockerfile, `npm test` in the GitHub Actions workflow), so a stale record cannot reach production. To update after a game:

1. Prepend the new game to `src/data/rivalry-games.json`, with the next `id`, the `year`, the `date` in `Mon D` form (`Nov 28`), `winner`, `loser`, `wScore`, `lScore`, `location`, and the two AP ranks (`null` where unranked).
2. Move `src/lib/next-rivalry-game.ts` to the next season's kickoff and site. The suite fails while it points at a game already in the record.
3. Run `npm test`. The drift guard in `src/lib/__tests__/rivalry-anchors.test.ts` passes once the record is current.
4. Commit and open a pull request. Merging to `master` deploys.

The record page and the per-game pages read the same file, so one edit carries everywhere.

## Project Structure

- `src/lib/days.ts` – Pure utility functions: `calcDaysSince`, `columbusCalendarDay`, and `formatEasternTime`. Tested by Vitest.
- `src/lib/rivalry-anchors.ts` – Reads the last win for each side out of `src/data/rivalry-games.json`, and computes the most recent scheduled playing of The Game for the drift guard.
- `src/lib/share-graphic.ts` – Pure helpers for the shareable graphic: caption and filename builders, the X intent URL, and the text-layout math (`wrapText`, `fitFontSize`). Text measurement is injected, so the layout is tested in Node without a canvas.
- `src/components/ShareGraphic.astro` – The corner Share badge: draws the 1200x630 card on a hidden `<canvas>` and routes the badge to the share sheet, clipboard, download, or X.
- `src/pages/index.astro` – The home page: both counters (days since Michigan beat Ohio State, and the subordinate days since Ohio State beat Michigan), the two-sided title and description, and the FAQPage structured data.
- `public/` – Static assets including the Block O favicon, fonts, CSS, and triumphant Buckeye imagery.
- `public/images/` – Rotating collection of celebratory images displayed on the page.
- `astro.config.mjs` – Astro configuration including the site URL.
- `tsconfig.json` – TypeScript configuration extending Astro's strict preset.

## Features

- **Real-time Counters**: Days since Michigan last beat Ohio State, and below it days since Ohio State last beat Michigan, both updating every minute
- **Dynamic Time Display**: Shows current time in Columbus (America/New_York timezone)
- **Random Image Rotation**: Randomly selects from celebratory images on each page load
- **Shareable Graphic**: A 1200x630 PNG drawn in the browser with the current count, offered through the native share sheet, the clipboard, a download, or an X post intent
- **Responsive Design**: Works on all device sizes
- **SVG Favicon**: Block O icon in scarlet and white

## Share Graphic

A scarlet **Share** badge sits in the top-right corner: a diagonal corner ribbon on wide viewports, and a pill below 905px, where the 640px body column reaches the corner and a ribbon would land on the `h1`. The badge is the whole interface. The card never renders on the page, since a preview would only repeat what the visitor is already looking at.

`ShareGraphic.astro` paints the card on a hidden `<canvas>` at load and again every minute, so the count holds up on a tab left open past midnight. It renders client-side, so no rebuild is needed to keep it current.

The card is the homepage scaled to 1200x630, reusing the stylesheet's own values: the `h1` in Impact and `#BE2137` over its `#8F3642` shadow, the count in Arial with its `#808080` drop shadow and the small `days.` tail on the same baseline, then the Columbus line in bold. The count auto-shrinks from 210px if the digits ever outgrow the frame.

Tapping the badge does whatever the browser supports:

| Path | Available when | Result |
| --- | --- | --- |
| Native share sheet | `navigator.canShare` accepts files (mobile Safari, Android Chrome) | One tap: the sheet opens with the PNG attached |
| Copy image | `ClipboardItem` and `navigator.clipboard.write` exist | PNG on the clipboard, ready to paste into a post |
| Download PNG | Always | Saves `days-since-michigan-beat-ohio-state-<count>.png` |
| Post on X | Always | Opens the X composer with the caption and site URL |

Where the share sheet takes files the badge fires it directly. Everywhere else the badge opens a small menu with the other three, dismissed by Escape or a click outside.

Note: the `og:image` meta tags still point at the static PNGs in `public/`. Those preview cards do not carry the day count, since a build-time image would go stale between deploys.

## Buckeye Pride

We are unabashedly pro-Buckeye here. The copy, imagery, and counter all exist to remind the college football world that Ohio State runs this rivalry. If you are looking for sympathy for Michigan, you will not find it in this repository. Go Bucks!
