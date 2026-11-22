# KHAOTIC — online and local multiplayer

The 21-screen reconstruction includes **online multiplayer for 3–8 players**, plus local same-network play. The server owns each lobby, submissions, votes, deadlines, and scores. Everyone plays on their own phone. The original offline screen preview remains available.

**[Play KHAOTIC online](https://khaotic-drinking-game.vercel.app/)** — host a room and share its code with friends.

## Online deployment on Vercel

The repository now includes a Vercel-compatible backend. Vercel serves the existing mobile screens and `/api/*` functions; Supabase stores durable room documents. Online clients refresh shared state every 1.5 seconds, while their countdown renders continuously from the shared deadline. The local server still uses SSE and SQLite.

The hosted API creates a fresh room engine per request and uses revision-checked database updates. Concurrent joins, submissions, and votes retry conflicting writes; duplicate votes and score awards retain their existing protections. No shared game state depends on a Vercel function staying alive or retaining local files.

Configure these **server-side** environment variables in Vercel:

- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `KHAOTIC_STORE_KEY`

The additional store key is required by database RLS. Its SHA-256 hash is installed through `server/cloud-schema.js`; the original key stays in Vercel environment storage. The publishable Supabase key alone cannot read or write room data. There is no service-role key in browser code, and no privileged `SECURITY DEFINER` database function.

A dedicated **Khaotic** Supabase project was prepared on a quoted $0/month project plan. No unrelated project is used. The live Vercel URL is https://khaotic-drinking-game.vercel.app/. The project uses `vercel.json`, Node 24, `dist` for assets, and `api/game.js` for requests. `npm run build:vercel` validates the deployable source. See `docs/DEPLOYMENT.md` for verification and operational details.

Once hosted, players can join from different locations by opening the shared Vercel URL. They do not need Node, the source ZIP, or the same Wi-Fi. The original game-rule limitations below still apply.

## Start a game locally with friends

1. Install **Node.js 24 LTS** on one computer. No other packages, accounts, keys, database setup, or `npm install` are needed.
2. Unzip `KHAOTIC-multiplayer.zip` and open its `khaotic` folder.
3. On Windows, open `start-khaotic.cmd`. On macOS/Linux, run `sh start-khaotic.sh`, or run `npm start` from this folder.
4. Keep that computer and every phone on the **same Wi-Fi**. The terminal prints a line like `Same-network players: http://192.168.1.20:3000`. Open the actual address it prints on the computer and the phones. `localhost` only works on the computer running the server.
5. One person taps **Host**, enters their name, and shares the six-character code. Everyone else taps **Player**, enters a name and that code, then taps **I’m ready**.
6. With at least three ready players, the host starts the game. Keep the server running throughout play.

If a phone cannot connect, verify the printed network address, that everyone is on the same network, and that the computer allows incoming connections to TCP port 3000. Guest Wi-Fi can isolate devices from each other. This does not require router port forwarding.

The downloaded offline HTML remains a single-device screen demo; opening separate HTML copies does not create a shared server. For local play, run the Node server above. For online play, use the deployed Vercel URL after the hosted environment is configured.

## Shared game flow

- **Lobby:** real players, unique names, ready state, host role, and join code. No fixture players join a real room. Names are limited to 12 characters and rooms to eight players.
- **Writing:** ten prompts share one server-owned **2:00 total timer**. Each phone moves through its own writing fields independently. Drafts autosave after a short typing pause, and `Done` saves immediately. After the tenth prompt, the player waits for the group. All players finishing, the shared clock expiring, or the host ending writing starts play. Incomplete text submissions are skipped. Sliders and rankings are stored as that player’s own data.
- **Playing:** ballots are built from the room’s actual submissions, not from the artwork’s sample options. Everyone sees the same current ballot, an individual eligible choice list, vote counts, and shared scores. A vote locks once. Writers sit out their own Confessions, Group or Dare, Never Have I Ever, and Two Truths ballots. Creative-answer and rating ballots exclude a player’s own entry.
- **Host controls:** on desktop these appear beside the phone; on mobile use the small menu button. The host can pause/resume the shared clock, end writing, close a vote, advance to the next prompt, and adjust scores. The playing clock defaults to 42 seconds per ballot. At zero, voting closes and waits for the host. The host may close early, counting votes already received.
- **Results:** once all eligible votes arrive or the timer ends, the host sees the closed ballot’s tallies. Where useful, the host can see the author or actual lie at that point to facilitate scoring. Those reveals are not sent to other players or exposed during writing/open voting. The game ends with shared standings.
- **Placement Punishment:** the host can open the separate dark writing screen after standings. It is outside the ten games, uses no inferred timer, and saves each punishment privately. Assignment/execution is left to the group; it is not an invented punishment engine.

The multiplayer flow adds the lobby and operational controls required for shared play. The original fixtures, their exact example states, and their 21-screen viewer are preserved under **Try the screen demo** or `?mode=preview`.

## Scoring and intentionally unresolved rules

The handoff did not define every scoring formula. This build makes scores real and synchronized while keeping unspecified awards **host-controlled**.

| Game | Automatic scoring when the host closes the ballot |
| --- | --- |
| Never Have I Ever | Each `I have` voter gets +1; the writer gets +1 for each admission |
| Two Truths And A Lie | Correct guess +1; writer +1 for each fooled voter |
| Group or Dare | An `I’m in` voter gets +1; group/solo completion bonuses remain host-awarded |
| Would You Rather? | With a complete, untied ballot, the author of the least-picked option gets +1; tied/incomplete ballots remain host-controlled |
| Other games | Host awards the points; no speculative formulas |

Adjustments and automatic awards are protected against duplicate application. Correct answers are derived from the submitted data, never from the screenshot’s highlighted example.

For **Most Likely To**, all live players rank the same supplied completion, `get arrested at a funeral`. That completion is read-only in live mode so the group averages genuinely compare the same question. The play view computes real group averages and displays the viewer’s own submitted ranks. The source did not define position awards, so those cells show `—`; the host adjusts the shared scoreboard separately. The screen demo retains its original editable completion and exact pictured `+1/+0/+2/+2` comparison.

For **What Is The Question?, Finish The Punchline, and Boast And Roast**, the handoff explicitly left the complete top-three interaction unresolved. This build synchronizes the pictured single-choice ballot; it does not claim to implement a full top-three ranking system. The host awards those points. Boasts and roasts are separate consecutive shared ballots using actual room submissions, with the active segment indicated on every phone. All players receive the same boast and roast targets during writing.

For **On A Scale Of 100**, live ratings come from participants and stay read-only during play. The player being rated is the second room member; their self-rating is omitted, and each voter’s own number is excluded from their ballot. The original screen demo preserves the supplied 70/90/40 and two-choice example.

Full top-three ranking, additional scoring algorithms, tiebreakers, game selection, wheel games, Mystery Round, tomatoes, and punishment assignment are not part of this multiplayer extension. See `docs/OPEN_QUESTIONS.md`.

## Reconnection and storage

Each player has a random, unguessable room token, kept in that browser tab’s `sessionStorage`. Refreshing or reconnecting the same tab restores the same player, drafts, locked votes, and scores. New tabs/devices do not automatically become that player. Keep the original tab open to retain its identity.

The server stores rooms atomically in SQLite at `.data/rooms.sqlite`, using Node’s built-in SQLite support. Server restarts restore rooms and player tokens; no in-memory-only claim of persistence. Session tokens are hashed on disk. Private room data and `.env` files are excluded from downloads and source ZIPs. Idle rooms expire after 12 hours.

A missing connection leaves the player in the roster so a brief Wi-Fi interruption does not erase work. If the host is offline for over 60 seconds, hosting moves to a connected participant. An explicit **Leave room** ends that tab’s membership; after the game starts, that seat cannot be joined as a new player. Departed players’ scores remain in the standings. The frozen game roster prevents late joins from changing rankings or ballot eligibility mid-round.

## Test commands

```sh
npm run check
npm test
npm run bundle
```

The suite includes an actual HTTP/SSE integration test with three independent authenticated clients, alongside room authorization, private submissions, self-vote and stale-vote rejection, timer continuity, pause/expiry, shared scoring, idempotency, persistence, host transfer, live rendering of every game, and all original screen-fixture checks.

The deployed site was checked in three independent browser tabs: host/join, ready state, private writing, shared voting, score updates, and refresh/reconnection passed. The writing screen was also checked for horizontal overflow and CTA overlap in the browser. Physical-phone testing, the remaining individual layouts, and exact PDF correspondence remain unverified. The referenced PDFs were not attached; the supplied written inventory and original logos were the available visual sources.

## Architecture

The frontend stays plain HTML/CSS/JavaScript with shared game components. Vercel functions use the same room engine through a durable-store adapter. No framework migration or third-party runtime dependency was introduced.

| File | Responsibility |
| --- | --- |
| `server/rooms.js` | Authoritative room state, permissions, submission validation, ballots, timers, and scoring |
| `server/http.js` | Same-origin JSON API, authenticated SSE, request limits, and static serving |
| `server/store.js` | Atomic SQLite persistence |
| `server/index.js` | Local server entry point and network address instructions |
| `server/cloud-*.js`, `api/game.js` | Hosted persistence, concurrency control, RLS schema, and Vercel request handling |
| `dist/multiplayer.js` | Host/join interactions, real room connection, autosaving, reconnection, and live controls |
| `dist/live-views.js` | Room screens and adapter from real room data to the existing game shell |
| `dist/fixtures.js`, `state.js`, `components.js`, `app.js` | Original ten-game data, local preview, and shared screen components |
| `dist/styles.css`, `assets/` | Comic visual system, original logos, local fonts/licenses, and SVG art |
| `tests/` | Original checks and multiplayer/integration coverage |
| `scripts/package_preview.py` | Offline HTML and full source/multiplayer ZIP generation |

Optional environment settings: `PORT` (default 3000), `KHAOTIC_HOST` (default `0.0.0.0`), `KHAOTIC_DATA_FILE` (SQLite filename), and `KHAOTIC_ALLOWED_ORIGINS` (explicit comma-separated reverse-proxy origins, if hosting later). Do not put a room database in the public `dist` directory. One server process owns a database; horizontal deployment and distributed room ownership would need a separate design.

The `.openai/hosting.json` static directory is retained for the original screen assets. A static-only deployment cannot serve the multiplayer API. The current task explicitly authorizes GitHub and Vercel deployment. A dedicated Supabase project supports the hosted backend; unrelated projects remain untouched.

## Offline screen preview

`artifacts/KHAOTIC-preview.html` opens directly in a browser without a server. It still provides the original 21 locally interactive screen examples, edits, selection, sample scores, and manually run clocks. It intentionally does not pretend to connect multiple phones. Use the server build for multiplayer.
