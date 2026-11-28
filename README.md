# QUORUM

An engineering business game for the ELEC3030 Engineering Business Game assignment.
One laptop shows the **big screen** and two to six players join from their **phones** with a code or QR code. About 40 minutes.

Players draw from six director roles and run a battery company for eight quarters. The roles are Finance, Engineering, Sales, Compliance, Supply Chain, and Data and IT.
Each quarter one decision comes to the board. Every director gets a **private report** and a **personal bonus** that depends on the vote.
Table your report or keep it to yourself, talk, then vote in secret. If the company runs out of cash or has three serious incidents,
everyone loses. Otherwise the best score wins: a share of company value, bonuses and integrity, minus penalties for anything hidden.

## Start it

| How | When | What you do |
| --- | --- | --- |
| `start-public.bat` | Phones on any network or mobile data | Double-click. Runs in Docker with a free Cloudflare tunnel and prints a public `https://....trycloudflare.com` address (also saved in `public-address.txt`). Needs Docker Desktop running and internet. The address changes on every start. |
| `start.bat` | Everyone on the same Wi-Fi or hotspot | Double-click. Runs on Node.js at `http://localhost:3000/`. If phones cannot connect, the lobby has a box to pick another address. |
| `stop.bat` | Finished | Stops the Docker copy. For the Node.js copy, close its window. |

## Hosted on Vercel (a fixed address, no laptop needed)

**Live at https://quorum-game.vercel.app** (host a game at `/host`; phones join at `/j/CODE` or by scanning the code on the host screen).
Every push to `main` is built and published automatically.

Vercel builds the `Dockerfile` from this repository and runs it as a container. Vercel may stop the container when nobody is
using it, or run several copies, so on Vercel the games are kept in a Redis database instead of the server's memory.
The server switches to the database by itself when it finds these environment variables:

| Variable | Value |
| --- | --- |
| `PORT` | `3000` (tells Vercel which port the container listens on) |
| `KV_REST_API_URL` and `KV_REST_API_TOKEN` | Added automatically when an Upstash Redis database is connected to the project from Vercel's Storage tab. `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` work too. |

`/api/info` on the deployed site reports `"store":"redis"` when the database is in use and `"store":"memory"` when it is not.
Every push to `main` redeploys the site.

By hand: `node src/server.js` (Node 18 or newer, nothing to install), or `docker compose up --build -d`.

Open the address on the laptop, press **Host a game**, and let players scan the QR code. Start once at least two players have joined.

## How a quarter works

1. **Brief.** The big screen shows the decision and its options. Each phone shows a private report, what each option is said to do,
   which risk areas it touches, your own bonus on each option, and which other directors have a bonus riding on it.
   Each director chooses to table the report or keep it.
2. **Vote.** Tabled reports appear on the big screen. The board talks, then each director votes in secret and places one
   department budget: safety testing, supplier audits, cyber security, compliance training, or held back as cash.
3. **Result.** Most votes wins; the chair settles a tie. The screen shows what changed, who earned a bonus, and any incident.

Risk gauges rise every quarter and when the board takes risks. Incidents are checked every second quarter. After quarters 4 and 8 a
board review rewards incident-free trading, enough cash to cover upcoming supplier bills, and profitable operations. If the board
takes an option covered by a withheld warning, an inquiry or the year-end audit deducts four points and claws back that decision's bonus.

The accounts show profit and cash flow separately. Buying the test rig uses cash immediately, spreads the cost through depreciation,
and cuts fixed costs in later quarters. Delaying a supplier bill improves cash for one quarter and leaves a payment due next quarter.
Players can expand the accounts, risk gauges, score breakdown, decision history and rules on their phones.

## What is in the folder

| Path | What it is |
| --- | --- |
| `src/quorum.js` | The rules and 17 agenda items with their reports and bonuses. Numbers are in the `R` object at the top. |
| `src/base.js` | Small engine skeleton: lobby, phases, secret submissions, views. |
| `src/server.js` | Web server: rooms, joining, long-polling, timers, CSV report. No dependencies. Keeps nothing in memory between requests. |
| `src/store.js` | Where games are kept: this computer's memory and a file, or a hosted Redis database when its address is configured. |
| `public/` | Big screen (`host.html`), phone (`play.html`), shared shell `kit.js`, the game's screens `quorum.js`, styles, fonts, QR library. |
| `test/` | Unit tests, server tests, a browser end-to-end test and the balance simulation. |
| `archive/four-games/` | The earlier version with Cell Out, Chain Reaction and Patent Pending. Kept for reference; not served. |

## Checks

    npm test              # Rules, accounts, scoring, privacy, server, and hosted play across two server copies
    node test/sim.js 800  # balance: honest boards, bonus-hunting boards, mixed boards
    python3 test/e2e.py   # a full game through real browsers (needs Playwright for Python)

At the end of a game the host can download a CSV of every director's votes and the company's quarter-by-quarter figures.
That is the source for the test-play statistics the Game Overview needs.

## Experimental interface

Classic is the default. Choose **Interface settings** on the host screen or a phone to try Modern or return to Classic.
The setting is per browser and screen type. Switching keeps your room, seat and unsubmitted choices.
You can also open `/host?ui=modern` directly. Phones join the same room and can choose their own interface.

Run a separate preview on Windows from the experimental worktree. Use a fresh local data directory and port.

```powershell
$env:PORT = '3180'
$env:DATA_DIR = Join-Path $PWD 'data/experimental'
npm start
```

The stable checkpoint is tagged `stable-before-experimental-ui-v2` at `bfe1cc1`. To run that build, use the existing
`main` worktree or check out the tag in a separate directory with
`git worktree add --detach ../quorum-stable stable-before-experimental-ui-v2`. Continue using the same data directory
when switching builds on a local server. The experimental view adds no saved fields or migration.

See [the experimental changelog](CHANGELOG.md) for the design decisions and browser test instructions.

## Credits

Game design and code by the team. Fonts: Big Shoulders Display and Barlow (SIL Open Font Licence).
QR code generator by Kazuhiko Arase (MIT licence). No tracking, no accounts, no external services.
