# Focused Modern UI revision

Developed on `experimental-modern-ux-focus` and released as opt-in Modern UI. The deployed host was the visual reference for the cobalt palette, white panels and condensed headings. Both interfaces use the same game engine and save format.

## Run the preview

Open [the local Modern host](http://localhost:3180/host?ui=modern). Use **Interface settings** to compare Classic and Modern in the same room. If the local server is stopped, run these commands from the experimental worktree.

```powershell
$env:PORT = '3180'
$env:DATA_DIR = Join-Path $PWD 'data/experimental'
npm start
```

## Verification

The focused browser test pins the deck and seat roles in a temporary local server. It sends all report, vote and budget actions through the game’s normal UI and uses the actual accounting engine. Each browser size gets a fresh two-player room.

- Compared Classic and Modern at effective viewports of 1366 × 900, 390 × 844 and 320 × 844. Checked horizontal overflow, reaching the share controls without footer obstruction, and opening accounts at each width. The Classic footer can appear over lower content at 390 px until the player scrolls.
- Reproduced Q1’s recall and Q2’s patent. The Q2 outcome shows £7m from trading minus £3m for the patent, £4m more cash and an £18m closing balance. Also checked a deferred supplier bill, its later payment, and a rig purchase.
- Opened the Q1 cash-flow and Q2 valuation details before advancing the host. Verified one prompt for each new quarter, that the detail stayed open, and that **Go to brief** reached the right decision and cleared the prompt. The Q2 status links directly to the upcoming incident check.
- Joined as Chief Engineer and Sales Director with different reports and bonuses. Shared one report and withheld the other. Verified the host and both seats receive the shared report, while the withheld report appears only for its owner. Published the 1–1 tally with the deciding chair and checked the pre-vote explanation of what it can reveal.
- Switched Classic and Modern during the vote and checked the selected vote and budget, room, seat and outcome. Exercised the separate vote and budget steps, the option to change the vote, and the waiting message after submission.

Run `npm test`, `python test/e2e.py`, `python test/modern.py` against a running local server on port 3190, and `python test/modern-focus.py`. The latter starts its own test server and writes screenshots to `test/shots`.

| Comparable captures | 1366 px | 390 px | 320 px |
| --- | --- | --- | --- |
| Modern brief | [Desktop](test/shots/focus-1366-modern-brief.png) | [Phone](test/shots/focus-390-modern-brief.png) | [Narrow](test/shots/focus-320-modern-brief.png) |
| Classic brief | [Desktop](test/shots/focus-1366-classic-brief.png) | [Phone](test/shots/focus-390-classic-brief.png) | [Narrow](test/shots/focus-320-classic-brief.png) |
| Modern budget | [Desktop](test/shots/focus-1366-modern-budget.png) | [Phone](test/shots/focus-390-modern-budget.png) | [Narrow](test/shots/focus-320-modern-budget.png) |
| Classic vote and budget | [Desktop](test/shots/focus-1366-classic-vote-budget.png) | [Phone](test/shots/focus-390-classic-vote-budget.png) | [Narrow](test/shots/focus-320-classic-vote-budget.png) |
| Modern Q1 outcome | [Desktop](test/shots/focus-1366-modern-outcome.png) | [Phone](test/shots/focus-390-modern-outcome.png) | [Narrow](test/shots/focus-320-modern-outcome.png) |
| Classic Q1 outcome | [Desktop](test/shots/focus-1366-classic-outcome.png) | [Phone](test/shots/focus-390-classic-outcome.png) | [Narrow](test/shots/focus-320-classic-outcome.png) |
| Modern next-quarter prompt | [Desktop](test/shots/focus-1366-modern-next-quarter.png) | [Phone](test/shots/focus-390-modern-next-quarter.png) | [Narrow](test/shots/focus-320-modern-next-quarter.png) |

## Human follow-up

Show a first-time player the Q2 outcome on their phone. Ask them to identify the cash available, the company valuation and why cash rose after the patent decision. Start timing when the screen appears. Record their exact answer and elapsed time for each question, and whether they opened a detail or needed help. In the test scenario the expected answers are £18m, £32m, and £7m from trading less the £3m patent. Use five seconds as the target and record slower answers rather than stopping the participant.

No new human or physical-phone session was available. The timer transition is covered by the server suite. The focused browser reproduction checks Q1 and Q2 outcomes, navigation into Q3, and extra cash movements in Q3 and Q4. A complete eight-quarter human play remains open.
