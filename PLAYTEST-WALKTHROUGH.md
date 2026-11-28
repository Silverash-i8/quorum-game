# First-quarter usability walkthrough

I walked through a fresh two-player room on the baseline and revised Modern interfaces. I used the host screen and both player screens to join, share or retain reports, make a choice, spend a budget and review Q1. This was an expert walkthrough using the real interface. A new human participant has yet to try the revision.

| Step | Friction observed | Change checked in the revised walkthrough |
| --- | --- | --- |
| Join and wait | The lobby gave players a list of rules before saying when they would get a role. | The join screen and waiting screen explain what to do now and when the role and report will arrive. |
| Read the company | Six similarly weighted tiles competed with menu and alert controls. The opening dashes and signed changes needed interpretation. | Cash, valuation and profit or loss have a primary row. The HUD says whether cash and value rose, fell or moved in different directions. Opening balances and the first reporting period are labelled. Clickable accounts and charts are still present. |
| Read and share | The player’s own role was in the board sidebar. Reports, incentives, all the options and generic welcome guidance competed on one screen. | The role is above the decision. The player sees their private report, incentive and share controls first. Full option comparisons are one action away. |
| Vote and budget | The vote, five budget options and several reports appeared together. The disabled submit button asked players for both decisions at once. | Players choose a vote, then choose where the £1m goes. They can change their vote or inspect the evidence without discarding their choices. The final action still sends both together. |
| Q1 outcome | The revised walkthrough exposed another ambiguity. A scenario’s £2m estimate appeared beside the company’s £5m quarterly cash increase. | The outcome now labels the scenario estimate separately from quarterly cash, orders and profit. It says when the host will open the next quarter. |

The scenarios, private reports, vote rules, accounting and scores use the existing simulation. The second iteration was developed on the experimental branch and released as opt-in Modern UI. The tag `modern-ui-first-playtest` restores the prior Modern interface.

The next human session should check whether a new player can name their role and next action without help, read cash and profitability within five seconds, and reach Q1’s result. It should also watch for hesitation when stepping from the vote into the budget.
