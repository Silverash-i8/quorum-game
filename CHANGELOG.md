# QUORUM experimental interface

## Baseline

The stable release is QUORUM 2.2 at `bfe1cc1`, tagged `stable-before-experimental-ui-v2`.
The redesign is on `experimental-ui-v2`. Classic remains the default and the production host continues to run the stable release.

## Modern UI (Experimental)

- The host and phone share a persistent company HUD with cash, valuation, revenue, profit or loss, cash flow, the quarter, the decision timer and current alerts.
- Tap a figure to see how it is calculated. Select a quarter in the chart to inspect that period’s underlying ledger. A director’s score opens its available breakdown.
- The quarter layout follows the board brief, vote and outcome. The player sees the report and personal incentive when deciding whether to share. The vote shows the published evidence and the estimated effects of each option. Results show the votes, spending, bonuses, any changes in risk, incidents and board reviews.
- Alerts link to the relevant cash figure, risk gauge or quarter. Search covers actual game metrics, directors, risks, decisions and rules. Use `/` for search, `?` for help and `Esc` to go back. Activity filters, sort order, the optional pinned HUD metric and onboarding dismissal are remembered locally.
- Forecasts and charts use information already available to that player. The valuation follows the game’s scoring formula. Revenue and costs come from completed quarter ledgers. The game has no employee management, external companies or bulk management actions, so the interface does not add placeholders for them.
- Both interfaces use the same game API, score rules, room keys and save format. The only server-facing addition is the opening cash and order values in the display payload for the comparison charts.

## Compare or revert

Choose **Classic UI** in **Interface settings** at any time, including during a vote. The same browser can return
to Modern later. For a complete code rollback, run `main` or the stable tag. The preview uses a separate local
data directory, and the stable production deployment has no dependency on the experimental branch.

## Verify the experiment

Run `npm test` and the existing `python test/e2e.py` Classic flow. With a preview server running on port 3190,
run `python test/modern.py` using Python Playwright and Chromium. Set `QUORUM_UI_TEST_URL` to use a different
local port. The browser script checks opening balances, six occupied seats, mid-vote interface switching,
charts and ledger breakdowns, alert navigation, preference persistence, the 320 px HUD and final results.
