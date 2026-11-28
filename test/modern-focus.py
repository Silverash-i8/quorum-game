"""Reproduce the playtest locally with the real engine and two browser seats.

Run with Python Playwright and Chromium: python test/modern-focus.py
"""
import os
import re
import subprocess
import tempfile
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[1]
shots = root / 'test' / 'shots'
shots.mkdir(exist_ok=True)
port = 3196
base = f'http://127.0.0.1:{port}'
# Pin the deck and seats in this test process. All actions and accounts use the live game code.
fixture = """
const { E, ITEMS, ROLES } = require('./src/quorum');
const start = E.start;
E.start = (g) => {
  const result = start(g);
  if (!result.ok) return result;
  const first = ['swollen', 'patent', 'latepay', 'rig'].map(id => ITEMS.findIndex(item => item.id === id));
  g.agenda = first.concat(g.agenda.filter(i => !first.includes(i)),
    ITEMS.map((_, i) => i).filter(i => !first.includes(i) && !g.agenda.includes(i))).slice(0, E.R.quarters);
  g.players[0].role = ROLES.findIndex(role => role.key === 'CE');
  g.players[1].role = ROLES.findIndex(role => role.key === 'SD');
  g.rng = 42;
  return result;
};
require('./src/server').create().server.listen(process.env.PORT, '127.0.0.1');
"""


def switch(page, name):
    page.get_by_role('button', name='Interface settings').click()
    page.get_by_role('button', name=name, exact=True).click()


def capture(page, name, viewport):
    actual = page.evaluate('({ width: innerWidth, height: innerHeight, scroll: document.documentElement.scrollWidth })')
    assert (actual['width'], actual['height']) == viewport, actual
    assert actual['scroll'] <= viewport[0], actual
    page.screenshot(path=shots / f'focus-{viewport[0]}-{name}.png')


def unobstructed(page, target):
    target.evaluate("(item) => item.scrollIntoView({block: 'center'})")
    assert target.evaluate("""item => {
      const rect = item.getBoundingClientRect(), footer = document.querySelector('.p-foot').getBoundingClientRect();
      const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
      return rect.bottom <= footer.top + 1 && hit && item.contains(hit);
    }""")


def choose(page, option, budget):
    page.locator('#m-vote-' + option).click()
    page.get_by_role('button', name='Next: choose budget').click()
    page.locator('#m-budget-' + budget).click()
    page.get_by_role('button', name='Cast vote').click()


def verify_room(browser, viewport):
    host = browser.new_page(viewport={'width': 1366, 'height': 900})
    host.goto(base + '/host?ui=modern')
    code = host.locator('.joincard .code').inner_text()
    host.get_by_role('button', name='No limit').click()
    players = [browser.new_page(viewport=dict(zip(('width', 'height'), viewport)),
                                is_mobile=viewport[0] < 700, has_touch=viewport[0] < 700)
               for _ in range(2)]
    a, b = players
    errors = []
    for page in [host, *players]:
        page.on('pageerror', lambda error: errors.append(str(error)))
    for page, name in zip(players, ['Alex', 'Blair']):
        page.goto(f'{base}/play?room={code}&ui=modern')
        page.locator('#k-name').fill(name)
        page.get_by_role('button', name='Join the game').click()
        expect(page.get_by_role('heading', name='Waiting for the host')).to_be_visible()
    host.get_by_role('button', name='Start the game').click()
    expect(a.locator('.m-role')).to_contain_text('Chief Engineer')
    expect(b.locator('.m-role')).to_contain_text('Sales Director')
    a_report, b_report = [p.locator('.m-brief > p').last.inner_text() for p in players]
    assert a_report != b_report
    for page, forbidden in [(host, a_report), (host, b_report), (a, b_report), (b, a_report)]:
        expect(page.get_by_text(forbidden, exact=True)).to_have_count(0)
    expect(a.locator('.m-task')).to_contain_text('Read your private report')
    expect(a.get_by_role('button', name='Confirm report choice')).to_be_disabled()
    capture(a, 'modern-brief', viewport)
    if viewport[0] == 320:
        a.get_by_role('button', name='Go to choices').click()
        expect(a.locator('#m-report-share')).to_be_focused()
    unobstructed(a, a.locator('#m-report-share'))
    unobstructed(a, a.locator('#m-report-keep'))
    switch(a, 'Classic UI')
    capture(a, 'classic-brief', viewport)
    unobstructed(a, a.locator('[data-set="table"]').first)
    switch(a, 'Modern UI (Experimental)')
    a.locator('#m-hud-value').click()
    expect(a.get_by_text('Order contribution · 12 orders × £1m', exact=True)).to_be_visible()
    expect(a.locator('.m-data-row').filter(has_text='Order contribution').locator('strong')).to_have_text('£12m')
    a.locator('.m-back').click()

    a.locator('#m-report-share').click()
    a.get_by_role('button', name='Confirm report choice').click()
    b.locator('#m-report-keep').click()
    b.get_by_role('button', name='Confirm report choice').click()
    expect(host.get_by_text(a_report, exact=True)).to_be_visible()
    expect(host.get_by_text(b_report, exact=True)).to_have_count(0)
    for page in players:
        page.get_by_role('button', name='Read shared evidence (1)', exact=True).click()
        expect(page.get_by_role('heading', name='Shared with the board')).to_be_visible()
        expect(page.get_by_text(a_report, exact=True)).to_have_count(1)
        expect(page.get_by_text(b_report, exact=True)).to_have_count(int(page == b))
        expect(page.get_by_text('Only you can see this', exact=True)).to_have_count(int(page == b))
        page.locator('.m-back').click()
    expect(a.locator('#m-vote-A .m-option-bonus')).to_have_text('Your bonus +2 points')
    expect(b.locator('#m-vote-A .m-option-bonus')).to_have_text('Your bonus +1 point')
    expect(a.locator('.m-ballot-note')).to_contain_text('can reveal both votes')
    a.locator('#m-vote-A').click()
    a.get_by_role('button', name='Next: choose budget').click()
    a.locator('#m-budget-reserve').click()
    capture(a, 'modern-budget', viewport)
    switch(a, 'Classic UI')
    expect(a.locator('[data-set="vote"][aria-pressed="true"]')).to_contain_text('Recall the batch')
    expect(a.locator('[data-set="chip"][aria-pressed="true"]')).to_contain_text('Keep the cash')
    capture(a, 'classic-vote-budget', viewport)
    switch(a, 'Modern UI (Experimental)')
    expect(a.locator('.m-vote-recap strong')).to_have_text('Recall the batch now')
    expect(a.locator('#m-budget-reserve')).to_have_attribute('aria-pressed', 'true')
    a.get_by_role('button', name='Change vote').click()
    expect(a.locator('#m-vote-A')).to_have_attribute('aria-pressed', 'true')
    a.get_by_role('button', name='Next: choose budget').click()
    a.get_by_role('button', name='Cast vote').click()
    expect(a.get_by_text('Vote received', exact=True)).to_be_visible()
    expect(a.get_by_text('Waiting for Blair. You can change your choice until voting closes.', exact=True)).to_be_visible()
    choose(b, 'B', 'safety')
    expect(a.locator('.m-reconciliation')).to_contain_text('£7m from trading − £5m recall cost = £2m more cash. £14m in the bank.')
    expect(a.get_by_text('Tie settled by Alex.', exact=True)).to_be_visible()
    expect(a.get_by_text('Pre-vote estimate', exact=True)).to_be_visible()
    capture(a, 'modern-outcome', viewport)
    switch(a, 'Classic UI')
    expect(a.get_by_role('heading', name='What changed')).to_be_visible()
    capture(a, 'classic-outcome', viewport)
    a.locator('#quarter-accounts summary').click()
    expect(a.locator('#quarter-accounts').get_by_role('heading', name='Cash flow')).to_be_visible()
    switch(a, 'Modern UI (Experimental)')
    a.get_by_role('button', name=re.compile('^Quarterly cash change')).click()
    expect(a.locator('#m-inspect-heading')).to_have_text('Cash flow')
    host.get_by_role('button', name='Next quarter').click()
    expect(a.get_by_text('Q2 brief is ready', exact=True)).to_have_count(1)
    expect(a.locator('.m-metric-feature')).to_contain_text('Q1')
    expect(a.locator('.m-priority-alert')).to_contain_text('Incident check this quarter')
    expect(a.get_by_text('No urgent alerts', exact=True)).to_have_count(0)
    capture(a, 'modern-next-quarter', viewport)
    a.get_by_role('button', name='Go to brief').click()
    expect(a.locator('#m-stage-heading')).to_have_text('Patent the balancing method')
    expect(a.locator('.m-brief-ready')).to_have_count(0)
    if viewport[0] < 700:
        expect(a.locator('#m-hud-revenue')).to_be_hidden()
        a.get_by_role('button', name='More finances').click()
        a.locator('#m-finance-revenue').click()
    else:
        a.locator('#m-hud-revenue').click()
    expect(a.locator('#m-inspect-heading')).to_have_text('Revenue')
    expect(a.locator('.m-metric-feature')).to_contain_text('Q1')
    a.locator('.m-back').click()
    if viewport[0] < 700:
        a.locator('.m-back').click()
    a.locator('.m-priority-alert').click()
    expect(a.locator('#m-inspect-heading')).to_have_text('Company risk')
    a.locator('.m-back').click()

    for page in players:
        page.locator('#m-report-share').click()
        page.get_by_role('button', name='Confirm report choice').click()
    choose(a, 'A', 'supply')
    choose(b, 'A', 'data')
    expect(a.locator('.m-reconciliation')).to_contain_text('£7m from trading − £3m patent cost = £4m more cash. £18m in the bank.')
    expect(host.locator('.m-reconciliation')).to_contain_text('£18m in the bank.')
    capture(a, 'modern-outcome-q2', viewport)
    if viewport[0] == 1366:
        capture(host, 'modern-host-outcome-q2', viewport)
    a.locator('#m-hud-value').click()
    host.get_by_role('button', name='Next quarter').click()
    expect(a.get_by_text('Q3 brief is ready', exact=True)).to_have_count(1)
    a.get_by_role('button', name='Go to brief').click()
    expect(a.locator('.m-brief-ready')).to_have_count(0)
    if viewport[0] == 1366:
        for quarter in [3, 4]:
            for page in players:
                page.locator('#m-report-share').click()
                page.get_by_role('button', name='Confirm report choice').click()
            choose(a, 'A', 'supply')
            choose(b, 'A', 'conduct')
            reconciliation = a.locator('.m-reconciliation')
            expect(reconciliation.get_by_role('heading')).to_have_text(f'Q{quarter} cash reconciliation')
            if quarter == 3:
                expect(reconciliation).to_contain_text('+ £3m supplier payment deferred')
                host.get_by_role('button', name='Next quarter').click()
            else:
                expect(reconciliation).to_contain_text('− £4m test rig purchase')
                expect(reconciliation).to_contain_text('− £3m supplier bill paid')
    assert not errors, errors
    for page in [host, *players]:
        page.context.close()
    print(f'{viewport[0]} × {viewport[1]}: two-seat privacy, draft, Q1–Q2 accounts and detail transition verified')


with tempfile.TemporaryDirectory(prefix='quorum-focus-') as data:
    server = subprocess.Popen(['node', '-e', fixture], cwd=root, env=dict(os.environ, PORT=str(port), DATA_DIR=data))
    try:
        for _ in range(40):
            try:
                with urllib.request.urlopen(base + '/api/info', timeout=1) as response:
                    assert response.status == 200
                    break
            except OSError:
                time.sleep(.1)
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            for size in [(1366, 900), (390, 844), (320, 844)]:
                verify_room(browser, size)
            browser.close()
    finally:
        server.terminate()
        server.wait()
