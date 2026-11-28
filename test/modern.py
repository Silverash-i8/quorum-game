"""Browser checks for Classic/Modern continuity and the Modern HUD.

Run against a local experimental server (default http://127.0.0.1:3190).
"""
import os
import re
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

base = os.environ.get('QUORUM_UI_TEST_URL', 'http://127.0.0.1:3190')
shots = Path(__file__).with_name('shots')
shots.mkdir(exist_ok=True)


def apply_interface(page, target):
    page.get_by_role('button', name='Interface settings').click()
    page.get_by_role('button', name=target, exact=True).click()


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    errors = []
    host = browser.new_page(viewport={'width': 1440, 'height': 900})
    host.on('pageerror', lambda error: errors.append(str(error)))
    host.goto(base + '/host?ui=modern')
    expect(host.locator('.joincard .code')).to_be_visible()
    code = host.locator('.joincard .code').inner_text()
    room = '/api/rooms/' + code
    host_key = host.evaluate("JSON.parse(localStorage.getItem('kit.host.quorum')).key")

    def request(path, data=None):
        response = host.request.post(base + path, data=data) if data is not None else host.request.get(base + path)
        assert response.ok, (path.split('?')[0], response.status)
        return response.json()

    def command(cmd, **extra):
        return request(room + '/host', dict(cmd=cmd, key=host_key, **extra))

    def state():
        return request(room + '/host?key=' + host_key + '&v=0')['state']

    player = browser.new_page(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    player.on('pageerror', lambda error: errors.append(str(error)))
    player.goto(f'{base}/play?room={code}&ui=modern')
    player.locator('#k-name').fill('First-time player')
    player.get_by_role('button', name='Join the game').click()
    expect(player.get_by_role('heading', name='You are in')).to_be_visible()
    seats = [player.evaluate("JSON.parse(localStorage.getItem('kit.seat.' + location.search.slice(6)))")]
    for name in ['Ellis', 'Noor', 'Casey', 'Taylor', 'Sam']:
        seats.append(request(room + '/join', {'name': name}))
    command('timer', sec=0)
    host.get_by_role('button', name='Start the game').click()
    expect(player.locator('#m-stage-heading')).to_be_visible()
    expect(host.locator('.m-side .m-director')).to_have_count(6)
    expect(player.locator('.m-role')).to_contain_text('Your role')
    expect(player.locator('.m-learn')).to_contain_text('Everyone chooses whether to share')
    expect(player.locator('#m-hud-revenue strong')).to_have_text('—')
    expect(player.locator('#m-hud-cash strong')).to_have_text('£12m')
    expect(player.locator('[data-submit]')).to_be_disabled()
    player.screenshot(path=shots / 'modern-first-phone.png')

    player.get_by_role('button', name='Interface settings').click()
    player.locator('#m-guide-toggle').click()
    expect(player.locator('#m-guide-toggle')).to_have_attribute('aria-pressed', 'false')
    player.get_by_role('button', name='Close settings').click()
    expect(player.get_by_text('Good to know', exact=True)).to_have_count(0)
    player.locator('#m-report-share').click()
    expect(player.locator('[data-submit]')).to_be_enabled()
    player.locator('#m-hud-cash').click()
    expect(player.locator('#m-inspect-heading')).to_have_text('Available cash')
    expect(player.locator('.m-hud')).to_be_in_viewport()
    player.keyboard.press('Escape')
    expect(player.locator('#m-report-share')).to_have_attribute('aria-pressed', 'true')
    player.locator('[data-submit]').click()
    expect(player.get_by_text('Report choice submitted')).to_be_visible()
    for seat in seats[1:]:
        request(room + '/act', {'pid': seat['pid'], 'token': seat['token'], 'sub': {'table': True}})

    expect(player.locator('#m-vote-A')).to_be_visible()
    expect(player.locator('#m-budget-safety')).to_have_count(0)
    expect(player.get_by_role('button', name='Next: choose budget')).to_be_disabled()
    player.locator('#m-vote-A').click()
    player.get_by_role('button', name='Next: choose budget').click()
    expect(player.locator('#m-stage-heading')).to_have_text('Allocate £1m')
    expect(player.locator('[data-submit]')).to_be_disabled()
    player.locator('#m-budget-safety').click()
    apply_interface(player, 'Classic UI')
    expect(player.locator('.p-main .choice[data-set="vote"][aria-pressed="true"]')).to_have_count(1)
    expect(player.locator('.p-main .choice[data-set="chip"][aria-pressed="true"]')).to_have_count(1)
    apply_interface(player, 'Modern UI (Experimental)')
    player.get_by_role('button', name='Change vote').click()
    expect(player.locator('#m-vote-A')).to_have_attribute('aria-pressed', 'true')
    player.get_by_role('button', name='Next: choose budget').click()
    expect(player.locator('#m-budget-safety')).to_have_attribute('aria-pressed', 'true')
    player.locator('[data-submit]').click()
    expect(player.get_by_text('Vote received')).to_be_visible()

    def board_vote(current):
        title = current['item']['title']
        if current['item']['kind'] == 'crisis' or any(word in title for word in ('test rig', 'Pay small suppliers', 'Staffing', 'carbon reduction')):
            return 'A'
        return 'B'

    chips = ['safety', 'supply', 'data', 'conduct', 'reserve', 'reserve']
    vote = board_vote(state())
    for i, seat in enumerate(seats[1:], 1):
        request(room + '/act', {'pid': seat['pid'], 'token': seat['token'], 'sub': {'vote': vote, 'chip': chips[i]}})

    for _ in range(15):
        current = state()
        if current['phase'] == 'final' or len(current['history']) >= 5:
            break
        if current['phase'] != 'vote':
            command('continue')
            continue
        vote = board_vote(current)
        for i, seat in enumerate(seats):
            request(room + '/act', {'pid': seat['pid'], 'token': seat['token'], 'sub': {'vote': vote, 'chip': chips[i]}})
        after_vote = state()
        if 'Pay small suppliers' in after_vote['item']['title']:
            alerts = host.locator('.m-status-tools [data-modern="notifications"]')
            expect(alerts).to_be_visible()
            alerts.click()
            host.locator('#modern-inspector').get_by_role('button', name='£3m supplier bill', exact=True).click()
            expect(host.get_by_text('Supplier bill due next quarter', exact=True)).to_be_visible()
            expect(host.locator('.m-data')).to_contain_text('£3m')
            host.locator('#modern-inspector [data-modern="back"]').click()
            host.locator('#modern-inspector [data-modern="back"]').click()

    current = state()
    assert len(current['history']) >= 4, current['history']
    previous = current['history'][-1]['ledger']
    expect(host.locator('.m-direction')).to_contain_text(re.compile(r'\bcash\b', re.I))
    expect(host.locator('#m-hud-profit .m-trend')).to_contain_text('Q' + str(len(current['history'])))
    if current['phase'] == 'result':
        expect(host.get_by_text('Pre-vote estimate', exact=True)).to_be_visible()
        expect(host.get_by_role('button', name=re.compile(r'^Quarterly cash change'))).to_be_visible()
    host.locator('#m-hud-revenue').click()
    expect(host.locator('#m-inspect-heading')).to_have_text('Revenue')
    expect(host.get_by_text('Pack sales', exact=True)).to_be_visible()
    expect(host.locator('.m-metric-feature strong')).to_have_text(f"£{previous['sales'] + previous['service']}m")
    host.locator('#m-chart-1').click()
    expect(host.locator('#m-chart-1')).to_have_attribute('aria-pressed', 'true')
    expect(host.locator('.m-hud')).to_be_in_viewport()
    host.screenshot(path=shots / 'modern-established-host.png')
    host.locator('#m-hud-value').click()
    expect(host.locator('.m-metric-feature strong')).to_have_text(f"£{current['co']['value']}m")
    expect(host.get_by_text('Test rig book value', exact=True)).to_be_visible()

    host.keyboard.press('/')
    expect(host.locator('#m-search')).to_be_focused()
    host.locator('#m-search').fill('expenses')
    host.get_by_role('button', name='Expenses Company metric').click()
    host.get_by_role('button', name='Pin to HUD').click()
    expect(host.locator('#m-hud-expenses')).to_be_visible()
    host.get_by_role('button', name='Decision history').click()
    host.locator('#m-history-order').select_option('oldest')
    expect(host.locator('.m-table tbody tr').first.locator('td').first).to_have_text('Q1')
    host.reload()
    expect(host.locator('#m-hud-expenses')).to_be_visible()
    host.locator('.m-side').get_by_role('button', name='Company activity').click()
    expect(host.locator('#m-history-order')).to_have_value('oldest')

    player.set_viewport_size({'width': 320, 'height': 700})
    player.locator('#m-hud-value').click()
    expect(player.locator('#m-inspect-heading')).to_have_text('Company valuation')
    player.evaluate("document.querySelector('.m-player-workspace').scrollTop = 10000")
    expect(player.locator('.m-hud')).to_be_in_viewport()
    assert player.evaluate('document.documentElement.scrollWidth <= innerWidth')
    player.keyboard.press('Escape')
    expect(player.locator('#m-stage-heading')).to_be_visible()
    expect(player.get_by_text('Good to know', exact=True)).to_have_count(0)
    if not state()['final']:
        command('end')
    expect(player.get_by_role('heading', name='Final scores')).to_be_visible()
    host.locator('#modern-inspector [data-modern="back"]').click()
    expect(host.get_by_role('link', name='Download the game report')).to_be_visible()
    assert not errors, errors
    browser.close()
    print('Modern browser checks passed')
