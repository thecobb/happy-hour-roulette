# Happy Hour Roulette

A portable, installable NYC happy-hour decision game. Choose the day and time,
filter by one or several neighborhoods (or your current location), trim the
contender list, and spin the animated wheel.

## What works

- Animated, unbiased roulette with sound, haptics, confetti, and a winner card
- Full public 5PM NYC catalog: 2,639 venues across 99 neighborhoods
- Live catalog refresh with a bundled, self-hosting-safe snapshot fallback
- NYC-time filtering for “right now,” “today,” or “any time”
- Multi-neighborhood selection and on-device geolocation radius filtering
- Add, edit, remove, paste, search, and temporarily exclude spots
- Google Maps handoff and native result sharing
- Last-five-winners history
- On-device persistence with `localStorage`; no account or database
- Responsive desktop/mobile layout and reduced-motion support
- Installable web-app manifest

Catalog schedules and deals come from 5PM NYC and can change frequently.
Confirm the current deal before leaving. Happy Hour Roulette is not affiliated
with 5PM NYC.

## Local development

Requirements: Node.js 22.13 or newer and npm.

```bash
npm ci
npm run dev
```

Refresh the bundled dataset intentionally:

```bash
npm run refresh:catalog
npm test
```

Production check and server:

```bash
npm run build
npm run start -- --hostname 127.0.0.1 --port 3000
```

Open `http://127.0.0.1:3000`.

## Quality checks

```bash
npm run lint
npm test
```

## Mac mini + Cloudflare

Follow [HANDOFF_MAC_MINI.md](HANDOFF_MAC_MINI.md). The app should bind only to
`127.0.0.1`; Cloudflare Tunnel supplies the public HTTPS address needed for
reliable browser geolocation.

## Data and privacy

Custom venue edits, excluded options, neighborhood choices, and spin history
stay in the current browser's local storage. Geolocation is requested only
after the user taps **Near me**, is used client-side, and is not sent to this
app's server. Clearing browser site data resets those choices, not the bundled
catalog.

## Catalog behavior

The browser requests `/api/catalog`, which fetches and caches the public
`https://5pm.nyc/bars.json` file. If that route cannot reach the source, the
browser loads `public/data/5pm-bars.json`. Large eligible pools are represented
by at most 72 visual slices for animation performance, while winner selection
still samples uniformly from every eligible venue.
