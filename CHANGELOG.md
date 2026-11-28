# QUORUM experimental interface

## Second iteration

Available in production via the opt-in Modern UI. Classic remains the default.

- Restored the Classic cobalt, white and yellow colours in Modern.
- Made cash, valuation and profit or loss the primary company figures. The HUD states how cash and value moved and calls out urgent warnings or bills due.
- Added a role cue and a clearer join-to-first-report handoff. The vote and budget are two steps in the phone interface and still submit together.
- Moved full trade-offs and evidence into context views. The player sees their own report, incentive and relevant public evidence while making the decision.
- First-game guidance appears where it applies in Q1 and Q2. Turn it off or on in Interface settings.
- [First-quarter walkthrough and remaining questions](PLAYTEST-WALKTHROUGH.md)

## Baseline

The pre-redesign release is QUORUM 2.2 at `bfe1cc1`, tagged `stable-before-experimental-ui-v2`.
The redesign was developed on `experimental-ui-v2` and is now available in production as an opt-in. Classic remains the default.

## Modern UI (Experimental)

- The host and phone share a persistent company HUD with cash, valuation, revenue, profit or loss, cash flow, the quarter, the decision timer and current alerts.
- Tap a figure to see how it is calculated. Select a quarter in the chart to inspect that period’s underlying ledger. A director’s score opens its available breakdown.
- The quarter layout follows the board brief, vote and outcome. The player sees the report and personal incentive when deciding whether to share. The vote shows the published evidence and the estimated effects of each option. Results show the votes, spending, bonuses, any changes in risk, incidents and board reviews.
- Alerts link to the relevant cash figure, risk gauge or quarter. Search covers actual game metrics, directors, risks, decisions and rules. Use `/` for search, `?` for help and `Esc` to go back. Activity filters, sort order, the optional pinned HUD metric and onboarding dismissal are remembered locally.
- Forecasts and charts use information already available to that player. The valuation follows the game’s scoring formula. Revenue and costs come from completed quarter ledgers. The game has no employee management, external companies or bulk management actions, so the interface does not add placeholders for them.
- Both interfaces use the same game API, score rules, room keys and save format. The only server-facing addition is the opening cash and order values in the display payload for the comparison charts.

## Compare or revert

Choose **Classic UI** in **Interface settings** at any time, including during a vote. The same browser can return
to Modern later. For a complete code rollback, deploy the build at `stable-before-experimental-ui-v2`. Both
builds read the same production save format. The local preview has its own data directory.

## Verify the experiment

Run `npm test` and the existing `python test/e2e.py` Classic flow. With a preview server running on port 3190,
run `python test/modern.py` using Python Playwright and Chromium. Set `QUORUM_UI_TEST_URL` to use a different
local port. The browser script checks opening balances, six occupied seats, mid-vote interface switching,
charts and ledger breakdowns, alert navigation, preference persistence, the 320 px HUD and final results.
