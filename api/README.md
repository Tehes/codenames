# Codenames live rooms

GitHub Pages serves the board and both kinds of code card. Only Live opens a
WebSocket. The browser and Worker share `js/game.js` and `data/words.json`.
Local games need neither a room nor a connection to Cloudflare.

## Rooms

The Worker accepts the GitHub Pages origin and local development on port 5500.
Each room is a SQLite-backed Durable Object. The host opens `/new` and sends
`{"type":"create","mode":"competitive"}` or uses `cooperative`. The response
contains a board session and separate read-only invitations. The room code
alone grants no access. Each phone QR code carries a private invitation in its
fragment. Treat those codes as secret, including when reopening them on the board.

To reconnect, open `/<code>` and send `{"type":"join","token":"…"}`. The browser
retains the session in the current history entry. Reopening the application in
a new tab starts locally. Only the board can send `reveal` (index 0–24), `switch`,
`deal` (mode) or `end`, each with the latest revision. Every accepted move
publishes a fresh view for each role. Switching modes rotates invitations.
Closing a tab retains the room. Returning to local play while connected ends it.
Rooms expire after six hours without a game action.

## Local verification

Run from the repository root. With the global installation of cf 1.2.0, use its
bundled workerd and a temporary SQLite directory. The local configuration targets
the compatibility date supported by that runtime.

```sh
deno test api/game_test.js
workerd="$(dirname "$(command -v cf)")/../lib/node_modules/cf/node_modules/.bin/workerd"
"$workerd" serve -d storage="$(mktemp -d)" api/local.capnp
```

With the Worker running, use a second terminal.

```sh
deno run --allow-net=127.0.0.1:8787 api/smoke.js
```

The board at http://127.0.0.1:5500/ uses the local Worker on port 8787.
Local Live links use the same loopback host, so open them on that computer.
The original offline QR codes continue to point at GitHub Pages.

## Releases

The `codenames` Worker is connected to `Tehes/codenames` through Workers Builds.
Automatic production builds run on `master`, with preview builds disabled.
The root is `/`, the build command is empty and the deploy command is
`npx --yes --package=cf@1.2.0 -- sh api/deploy.sh`. Cloudflare watches these paths.

- `api/main.js`
- `api/worker.config.json`
- `api/deploy.sh`
- `js/game.js`
- `data/words.json`

Keep watched paths, staged files and manifest modules in sync. For manual
recovery only, check `cf auth whoami` and `sh api/deploy.sh --dry-run` before
running `sh api/deploy.sh`. This publishes local changes.

1. Push compatible backend changes first. Changes to the shared module or
   word list also affect the browser and need a service worker version bump.
2. Check the matching commit and success status with
   `cf builds list --worker <script-tag> --per-page 5`. Obtain the tag from
   `cf workers scripts search --name codenames`. Check the saved configuration
   with `cf builds workers get <script-tag>`.
3. Verify the deployed Worker before pushing dependent frontend changes.
   The smoke test creates and ends its own room.

   ```sh
   deno run --allow-net=codenames.tehes.workers.dev api/smoke.js https://codenames.tehes.workers.dev
   ```

4. Push the frontend separately. Test both QR modes, role isolation, a second
   round, reconnection and offline play on GitHub Pages.
