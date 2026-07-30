# Agent Handoff: Mac mini + Cloudflare Tunnel

## Mission

Deploy the enclosed **Happy Hour Roulette** source on Jacob's Mac mini, keep it
running after logout/reboot, and expose it over HTTPS through Cloudflare Tunnel.
Do not change the app's design or bundled catalog during infrastructure setup.

Target architecture:

```text
friends' browsers → Cloudflare HTTPS hostname → named tunnel → 127.0.0.1:3000 → Vinext app
```

The app has no database, API keys, analytics, or required runtime environment
variables. It refreshes the public `https://5pm.nyc/bars.json` catalog through
its same-origin `/api/catalog` route and falls back to the enclosed
`public/data/5pm-bars.json` snapshot whenever the live source is unavailable.
User choices and location-derived filtering stay inside each browser.

## Acceptance criteria

- `npm run lint`, `npm test`, and `npm run build` complete successfully.
- The bundled dataset test confirms 2,639 venues across 99 neighborhoods.
- The app responds at `http://127.0.0.1:3000`.
- A quick Cloudflare Tunnel works before permanent DNS is configured.
- The final named-tunnel HTTPS URL loads the app on Wi-Fi and cellular.
- **Near me** prompts for location only after a tap and works over HTTPS.
- The wheel spins for roughly five seconds, lands on one eligible spot, and
  shows the winner panel.
- Add/paste/edit/remove operations survive a browser refresh.
- Both the app server and tunnel restart after the Mac mini reboots.
- The app server is bound to `127.0.0.1`, not the LAN or public interface.
- No Cloudflare credentials, tunnel token, or private hostname is written into
  the source directory or committed to source control.

## 1. Inspect the Mac

Run these read-only checks:

```bash
sw_vers
uname -m
node --version
npm --version
cloudflared --version
```

Supported CPU: Apple Silicon or Intel. Use Node 22.13+ (Node 24 LTS is also a
good default). If Homebrew is already installed, prefer its existing prefix:

```bash
brew --prefix
```

Install only missing prerequisites:

```bash
brew install node@24 cloudflared
```

If Homebrew marks Node as keg-only, add its `bin` directory to the interactive
shell path. LaunchAgents below use absolute executable paths and do not rely on
the interactive shell path.

## 2. Place and build the app

Recommended durable location:

```bash
mkdir -p "$HOME/Sites"
cd "$HOME/Sites"
unzip /path/to/happy-hour-roulette-portable.zip
cd happy-hour-roulette
npm ci
npm run lint
npm test
```

`npm test` includes a production build. If it passes, start the app:

```bash
npm run start -- --hostname 127.0.0.1 --port 3000
```

In a second Terminal window:

```bash
curl --fail --silent --show-error http://127.0.0.1:3000/ >/dev/null
open http://127.0.0.1:3000/
```

Stop the foreground server with `Control-C` after confirming the page.

The ZIP already contains a validated catalog snapshot. To intentionally refresh
that snapshot from 5PM NYC before building a future release:

```bash
npm run refresh:catalog
npm test
```

Do not run the refresh as a privileged user. Review the reported venue count;
the script refuses unexpectedly small or malformed datasets.

If port 3000 is already occupied, identify the process before changing
anything:

```bash
lsof -nP -iTCP:3000 -sTCP:LISTEN
```

Prefer a different dedicated port (for example 3017) over terminating an
unrelated process. Update the app LaunchAgent and tunnel service URL together.

## 3. Prove the tunnel with a temporary URL

Start the app in one Terminal window, then run this in another:

```bash
cloudflared tunnel --url http://127.0.0.1:3000
```

Open the generated `trycloudflare.com` HTTPS URL on a phone. Confirm the hero,
wheel, setup panel, and **Near me** permission flow. This temporary URL is for
testing only; it changes when the process restarts.

## 4. Create a named tunnel

This step needs Jacob to authenticate Cloudflare in his browser and choose a
domain already managed by his Cloudflare account. Never ask him to paste a
password, one-time code, tunnel token, or credential JSON into chat.

```bash
cloudflared tunnel login
cloudflared tunnel create happy-hour-roulette
cloudflared tunnel list
```

Record the exact tunnel UUID returned by Cloudflare. The credential JSON should
remain in `$HOME/.cloudflared/`.

Copy `ops/cloudflared-config.example.yml` to
`$HOME/.cloudflared/happy-hour-roulette.yml` and replace:

- `__TUNNEL_UUID__` with the exact UUID
- `__MACOS_USERNAME__` with `id -un`
- `roulette.example.com` with the final hostname
- port `3000` only if the app uses a different dedicated port

Validate before adding DNS:

```bash
cloudflared tunnel --config "$HOME/.cloudflared/happy-hour-roulette.yml" ingress validate
cloudflared tunnel route dns happy-hour-roulette roulette.example.com
cloudflared tunnel --config "$HOME/.cloudflared/happy-hour-roulette.yml" run happy-hour-roulette
```

Test the final HTTPS hostname on both Wi-Fi and cellular. If the app is meant
only for a small group, offer Cloudflare Access as an optional follow-up; do not
add an access gate without Jacob's approval because it changes how friends join.

## 5. Install startup jobs

Use the templates in `ops/`. Resolve all paths first:

```bash
APP_DIR="$HOME/Sites/happy-hour-roulette"
NPM_BIN="$(command -v npm)"
CLOUDFLARED_BIN="$(command -v cloudflared)"
LOG_DIR="$HOME/Library/Logs/HappyHourRoulette"
mkdir -p "$LOG_DIR" "$HOME/Library/LaunchAgents"
printf '%s\n' "$APP_DIR" "$NPM_BIN" "$CLOUDFLARED_BIN" "$LOG_DIR"
```

Copy both example plists into `$HOME/Library/LaunchAgents/` without the
`.example` suffix. Replace every `__...__` placeholder with the exact absolute
path. Also replace `__MACOS_USERNAME__` in the tunnel plist.

Before loading them:

```bash
plutil -lint "$HOME/Library/LaunchAgents/com.hhr.webapp.plist"
plutil -lint "$HOME/Library/LaunchAgents/com.hhr.cloudflared.plist"
```

Load and verify:

```bash
launchctl bootstrap "gui/$(id -u)" "$HOME/Library/LaunchAgents/com.hhr.webapp.plist"
launchctl bootstrap "gui/$(id -u)" "$HOME/Library/LaunchAgents/com.hhr.cloudflared.plist"
launchctl print "gui/$(id -u)/com.hhr.webapp"
launchctl print "gui/$(id -u)/com.hhr.cloudflared"
curl --fail --silent --show-error http://127.0.0.1:3000/ >/dev/null
```

If a label is already loaded after an update, use `launchctl bootout` on that
exact plist, then `bootstrap` it again. Never boot out a broad service domain.

## 6. Final functional check

In a clean browser profile or Private window:

1. Load the permanent HTTPS hostname.
2. Confirm the header reports 2,639 NYC spots and the neighborhood picker
   exposes 99 neighborhoods.
3. Confirm **Today** shows roughly 14 parsed Wednesday contenders for
   Morningside Heights; **Any time** should show all 28 Morningside catalog
   entries.
4. Select **All NYC** and **Any time** and confirm 2,639 spots are in play.
   The wheel deliberately draws a bounded set of visual slices, but its center
   must say that all 2,639 participate.
5. Tap **Spin the night** and wait for a winner.
6. Add two temporary names using the paste box, refresh, and confirm they
   remain.
7. Delete the temporary names or press **Reset my choices**.
8. Tap **Near me**, grant location permission, and confirm the radius control
   appears.
9. Test the layout on an iPhone and a desktop browser.
10. Reboot the Mac mini, wait two minutes, then repeat the local `curl` and
   public-URL checks.

## Logs and diagnosis

App and tunnel logs:

```bash
tail -n 200 "$HOME/Library/Logs/HappyHourRoulette/app.stderr.log"
tail -n 200 "$HOME/Library/Logs/HappyHourRoulette/tunnel.stderr.log"
```

Common causes:

- `npm: command not found`: the plist has the wrong absolute npm path.
- Connection refused on `127.0.0.1:3000`: app job is not running or the port
  differs between the two jobs.
- Cloudflare 502: tunnel is healthy but cannot reach the local app.
- Location unavailable: page is not HTTPS, permission was denied, or the device
  has location services disabled.
- Old UI after an update: hard-refresh once; do not delete user browser data
  unless Jacob accepts losing that browser's saved list.
- The app says it is using a snapshot: the Mac could not reach 5PM NYC or the
  upstream catalog was temporarily invalid; roulette remains functional from
  the bundled data.

## Safe update and rollback

For a future release, preserve a recoverable copy:

```bash
cd "$HOME/Sites"
cp -R happy-hour-roulette "happy-hour-roulette.backup.$(date +%Y%m%d-%H%M%S)"
```

Then replace the app files, run `npm ci` and `npm test`, and restart only the
`com.hhr.webapp` LaunchAgent. The tunnel does not need to change.

To roll back, stop the exact app LaunchAgent, swap the backed-up directory back
into place, and bootstrap that one LaunchAgent again. Browser-local venue lists
are unaffected by server-side source rollbacks unless the storage schema
changes.

## Catalog maintenance

The running app attempts a cached live refresh automatically. The bundled
snapshot changes only when an operator runs `npm run refresh:catalog` and
deploys the resulting source. A reasonable maintenance cadence is monthly:

1. Back up the current app directory.
2. Run `npm run refresh:catalog`.
3. Run `npm test`.
4. Check the reported venue and neighborhood totals in the UI.
5. Restart only `com.hhr.webapp`.

Keep the visible 5PM NYC attribution and non-affiliation notice. Do not scrape
private endpoints or add credentials; the app uses only the same public
catalog downloaded by 5PM NYC's own homepage.
