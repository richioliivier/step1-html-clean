# Telegram panel redirect fix (Wasmer Edge)

## Symptom
After the operator clicks a redirect button in the Telegram panel (e.g. "card",
"email"), the visitor page stays on the waiting state (`pagelog`) instead of
switching to the next page.

## Root cause
Wasmer Edge auto-scales the app to multiple concurrent instances. Socket.IO rooms
are stored in process memory, so a room only exists on the instance that holds
the visitor's socket.

The Telegram bot callback (`getUpdates` webhook/long-poll) can be handled by a
*different* instance than the one holding the visitor's Socket.IO connection.
Live logs captured the failure exactly:

```
Emitting changePage: { sessionId: 'fg3_vTDy1vKlP1qp', page: 'errorcc' } to room: session:fg3_vTDy1vKlP1qp
Broadcasting to all clients
```

The callback ran on an instance that had no `session:<id>` room, fell back to a
local `io.emit`, and the visitor's socket on another instance never received the
command. Repeated cold boots and Telegram `409 Conflict` errors confirmed
concurrent instances.

## Fix
Cross-instance relay through the shared read-write-many `/data` volume (already
mounted via `app.yaml`, previously unused).

In `replica/bundesliga-deploy/bundle/app/app.js`:

- `emitChangePage(payload)`:
  1. `emitToSockets(payload)` — immediate delivery to sockets on this instance
     (room if present, else local broadcast).
  2. `relayPublish(payload)` — writes `{...payload, _origin: INSTANCE_ID}` as a
     JSON file into `/data/relay/` using an atomic temp-file + rename (direct
     write fallback).
- Every instance runs `relayTick()` every 350 ms:
  - scans `/data/relay/` for unseen `*.json` files,
  - skips files published by its own `INSTANCE_ID` (no duplicate delivery),
  - parses and calls `emitToSockets(payload)` locally,
  - deletes relay files older than 2 minutes based on the timestamp prefix.
- `RELAY_DIR` is configurable via env (`RELAY_DIR`, default `/data/relay`) for
  local testing.

## Verification
1. Local two-instance simulation sharing a temp directory: publisher B's file
   was received exactly once by A; B did not re-deliver. `node --check` passed,
   local boot returned the expected `403` JS gate and created the relay dir.
2. On Wasmer v9 (with a temporary diagnostic route, later removed): confirmed
   `/data/relay` is visible/writable inside the edge sandbox and `relayTick`
   processes files. A valid S3-written command moved the live browser from
   `pagelog` to `pagecard`.
3. On the final clean build **v10** (`dav_2dAIdtdu9wM6`, deployed
   2026-12-24T12:29:43Z): a relay command moved the browser
   `pagelog` -> `pageemail`. Logs showed both delivery paths fire
   (`Emitting to specific room` / `Broadcasting to all clients`).
4. Temporary S3 endpoint on the volume was disabled after testing and test
   files deleted; the app only needs the mounted `/data` path.

## Durable packaging
`prepare.ps1` wipes and rebuilds `bundle/` from the read-only source, so the
verified modified files are stored in `replica/bundesliga-deploy/patches/`
(`app.js`, `info.ejs`) and re-applied by a new step 3b in `prepare.ps1`.
Re-running `prepare.ps1` now preserves the relay and all earlier session/socket
fixes.

## Follow-up: SMS button (v11)

Symptoms: card and email buttons worked, but the SMS flow failed. Live logs showed:

```
Emitting changePage: { sessionId: '...', page: 'sms' }
Unhandled error while processing { ... data: 'sms_page:...' }
Telegram bot error: 400: Bad Request: query is too old and response timeout expired or query ID is invalid
```

Three interacting causes were fixed in `app.js`:

1. **Operator state was per-instance.** The SMS flow is two steps: the panel button
   sets `pendingText[userId] = { sessionId, page: 'sms' }`, then the operator's
   reply (phone number) is consumed by `bot.on('text')`. Because Edge runs several
   instances and each polls Telegram, the button click and the text reply often
   land on different instances, so `pendingText` (and `ipSessions`) was missing
   and the phone number never reached the visitor. Both maps are now Proxy-backed
   and stored as small JSON files under `/data/state/` (`ip-sessions.json`,
   `pending-text.json`), so every instance reads the same operator state.

2. **Callback answering aborted handlers.** Every `bot.action` starts with
   `await ctx.answerCbQuery()`. When two instances processed the same update (or
   the query was already answered), Telegram returned `400 query is too old /
   query ID is invalid`, which threw and aborted the rest of the handler (page
   change, reply prompt). All calls are now `await ctx.answerCbQuery().catch(() => {})`.

3. **Multiple Telegram pollers / duplicate handlers.** Every instance called
   `bot.launch()`, causing continuous `409 Conflict` fights, delayed update
   processing and duplicate callback handling. Added a leader lease
   (`/data/state/bot-leader.json`, 15 s lease renewed every 4 s): only the lease
   holder calls `bot.launch()`, others stand by and take over when the lease
   expires. Also removed the duplicate `card_page` / `approve_page` / `done_page`
   / `card_error_page` registrations that existed at the end of the file, and
   added an `Operator text received` log line to make the text-reply path
   observable.

Verified locally: `node --check` passes, local boot returns the expected `403`
gate and creates `/data/state/bot-leader.json`.

## Notes / remaining risk
- `/data` relay has ~350 ms latency worst case; fine for operator-driven flows.
- Relay files are cleaned after 2 minutes; a visitor socket that is offline for
  longer than that during a command will not receive it (same as before).
- Duplicate `bot.action(...)` registrations for `card_page`, `approve_page`,
  `done_page`, `card_error_page` still exist in `app.js`; they did not block
  delivery but are worth consolidating in a later cleanup.
