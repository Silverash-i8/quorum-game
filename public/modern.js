'use strict';
// Presentation only. Both interfaces use Kit's room, actions and poller.
const Modern = (() => {
  const { esc, store, plural } = App;
  const currency = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 });
  const cash = (value) => value == null ? '—' : (value < 0 ? '−' : '') + '£' + currency.format(Math.abs(value)) + 'm';
  const count = (value) => value == null ? '—' : currency.format(value);
  const signed = (value, format = cash) => (value > 0 ? '+' : '') + format(value);
  const tone = (value) => value > 0 ? 'up' : value < 0 ? 'down' : 'even';
  const roomMode = () => window.KIT_MODE === 'host' ? 'host' : 'play';
  const prefKey = () => 'quorum.interface.' + roomMode();
  function preference() {
    const query = new URLSearchParams(location.search).get('ui');
    if (query === 'modern' || query === 'classic') {
      savePreference(query === 'modern');
      const url = new URL(location.href);
      url.searchParams.delete('ui');
      history.replaceState(history.state, '', url);
    }
    return store.get(prefKey()) === 'modern';
  }
  function savePreference(modern) { store.set(prefKey(), modern ? 'modern' : 'classic'); }
  const ui = { page: '', trail: [], scroll: {}, period: {}, query: '', scope: store.get('quorum.history.scope') || 'all',
    order: store.get('quorum.history.order') || 'newest', pin: store.get('quorum.hud.pin') || '', hint: !store.get('quorum.hint.dismissed'), state: null, budget: false, newBrief: null, resetScroll: false };
  const selected = () => ui.page;
  const workspace = () => document.querySelector('.m-player-workspace') || document.scrollingElement;
  function phaseChanged(before, after) {
    ui.budget = false;
    ui.scroll[''] = 0;
    if (!ui.page) ui.resetScroll = true;
    ui.newBrief = ui.page && after.me && before.year < after.year && after.phase === 'brief' ? after.quarter : null;
  }
  function reset() { Object.assign(ui, { page: '', trail: [], scroll: {}, period: {}, query: '', state: null, budget: false, newBrief: null, resetScroll: false }); }
  function showStage() { ui.page = ''; ui.trail.length = 0; ui.newBrief = null; }
  function navigate(page, draw) {
    const previous = ui.page;
    ui.scroll[previous] = workspace().scrollTop;
    if (page === 'back') ui.page = ui.trail.pop() || '';
    else if (page === 'decision') showStage();
    else if (page !== previous) { ui.trail.push(previous); ui.page = page; }
    else return;
    if (!ui.page) ui.newBrief = null;
    draw();
    workspace().scrollTop = ui.scroll[ui.page] || 0;
    const focus = ui.page === 'search' ? 'm-search' : ui.page ? 'm-inspect-heading' : 'm-stage-heading';
    document.getElementById(focus)?.focus({ preventScroll: true });
  }
  const attr = (name, v) => ' data-' + name + '="' + esc(v) + '"';
  const button = (target, title, cls = 'm-link') => '<button type="button" class="' + cls + '"' + attr('modern', target) + '>' + title + '</button>';
  const utility = (modern) => '<div class="m-utility"><button class="m-settings" id="m-settings-button" type="button" data-settings>Interface settings' + (modern ? ' <span>Experimental</span>' : '') + '</button></div>';
  const settings = (modern) => '<dialog id="interface-settings" class="m-dialog" aria-labelledby="m-settings-heading"><form method="dialog"><button class="m-close" aria-label="Close settings" autofocus>×</button></form><h2 id="m-settings-heading">Interface settings</h2><p>This setting applies to this screen. Your room, seat and game progress carry over.</p><div class="m-settings-options">' +
    [['classic', 'Classic UI'], ['modern', 'Modern UI (Experimental)']].map(([value, title]) => '<button type="button" class="m-settings-choice" data-interface="' + value + '" aria-pressed="' + (modern === (value === 'modern')) + '">' + title + '</button>').join('') + '</div>' +
    (modern && roomMode() === 'play' ? '<button type="button" id="m-guide-toggle" class="m-settings-choice m-guidance-toggle" data-modern="toggle-guide" aria-pressed="' + ui.hint + '">First-game guidance · ' + (ui.hint ? 'On' : 'Off') + '</button>' : '') + '</dialog>';
  const metrics = {
    cash: { label: 'Available cash', short: 'Cash', explain: 'Cash in the bank. A company can make a profit and still run short of cash when bills come due.' },
    value: { label: 'Company valuation', short: 'Valuation', explain: 'Valuation contributes to every director’s score. The game adds £1m per order to cash and the test rig’s book value, then subtracts deferred supplier bills.' },
    revenue: { label: 'Revenue', short: 'Revenue', explain: 'Income from pack orders and servicing during a completed quarter.' },
    profit: { label: 'Profit / loss', short: 'Profit / loss', explain: 'Trading profit plus one-off decision effects, minus incident costs. The game calculates this before any tax.' },
    flow: { label: 'Cash flow', short: 'Cash flow', explain: 'The actual change in cash over a quarter, including purchases and payments that do not change profit in the same period.' },
    expenses: { label: 'Expenses', short: 'Expenses', explain: 'Production, fixed costs, risk budgets, depreciation, incident costs and any one-off decision expense.' },
    orders: { label: 'Order book', short: 'Orders', format: count, explain: 'Orders drive pack sales. Decisions and incidents can change the size of the order book.' },
    incidents: { label: 'Serious incidents', short: 'Incidents', format: count, explain: 'Incidents cost cash and orders. Three serious incidents end the game for the whole board.' },
  };
  const pinnable = ['expenses', 'orders', 'incidents'];
  const fmt = (key, value) => (metrics[key].format || cash)(value);
  function periods(s) {
    const opening = s.opening || { cash: s.history.length ? null : s.co.cash, orders: s.history.length ? null : s.co.orders };
    let book = 0, incidentCount = 0, lastCash = opening.cash;
    return [{ q: 0, cash: opening.cash, orders: opening.orders, value: opening.cash == null ? null : opening.cash + opening.orders, incidents: 0 }].concat(s.history.map((h) => {
      const l = h.ledger;
      if (l) book = Math.max(0, book + l.capex - l.depreciation);
      incidentCount += h.incidents;
      const row = { ...h, book, incidents: incidentCount, value: h.cash + h.orders + book - (l?.deferred || 0), flow: l?.cashChange ?? (lastCash == null ? null : h.cash - lastCash),
        revenue: l ? l.sales + l.service : null, profit: l?.profit,
        expenses: l ? l.production + l.overhead + l.riskSpend + l.depreciation + l.incidentCost + Math.max(0, -l.oneOff) : null };
      lastCash = h.cash;
      return row;
    }));
  }
  const quarterLabel = (q) => q ? 'Q' + q : 'Opening';
  const row = (label, value, className = '') => '<div class="m-data-row ' + className + '"><span>' + label + '</span><strong>' + value + '</strong></div>';
  const heading = (id, title, subtitle = '') => '<h1 id="' + id + '" tabindex="-1">' + esc(title) + '</h1>' + (subtitle ? '<p class="m-copy">' + esc(subtitle) + '</p>' : '');
  const empty = (text) => '<p class="m-empty">' + esc(text) + '</p>';
  function metricTile(key, rows, primary = false, idPrefix = 'm-hud') {
    const metric = metrics[key], values = rows.filter((r) => Number.isFinite(r[key])), latest = values.at(-1), prior = values.at(-2);
    const change = latest && prior ? latest[key] - prior[key] : null;
    const label = latest ? metric.label + ', ' + fmt(key, latest[key]) : metric.label;
    const caption = key === 'profit' ? latest ? quarterLabel(latest.q) + ' · ' + (latest.profit > 0 ? 'Profit' : latest.profit < 0 ? 'Loss' : 'Break-even') : 'First accounts after Q1'
      : change !== null ? quarterLabel(latest.q) + ' · ' + (change === 0 ? 'No change' : signed(change, metric.format || cash) + ' vs ' + (prior.q ? quarterLabel(prior.q) : 'opening')) : 'Opening balance';
    const accessible = label + (primary ? ' · ' + caption : latest ? ', ' + quarterLabel(latest.q) : ', available after the first quarter');
    return '<button class="m-metric' + (primary ? ' m-metric-primary' : '') + '" id="' + idPrefix + '-' + key + '" type="button" data-modern="' + key + '" aria-label="' + esc(accessible) + '"' +
      (ui.page === key ? ' aria-current="true"' : '') + ' title="' + esc(label + '. ' + metric.explain) + '"><span class="m-metric-label">' + metric.short + '</span><strong>' + fmt(key, latest?.[key]) + '</strong>' +
      (primary ? '<span class="m-trend ' + tone(key === 'profit' ? latest?.profit : change) + '">' + esc(caption) + '</span>' :
        '<span class="m-metric-period">' + (latest ? quarterLabel(latest.q) : 'After Q1') + '</span>') + '</button>';
  }
  function notifications(s) {
    const out = [];
    const last = s.history.at(-1);
    if (s.final?.lost || s.result?.lost) out.push({ kind: 'Critical', key: 'risks', title: 'Company failed', reason: s.final?.lost || s.result.lost });
    else if ((s.co.cash - (s.co.accounts?.payable || 0)) < 5) out.push({ kind: 'Critical', key: 'cash', title: 'Cash is tight', reason: 'Less than £5m remains after allowing for the next supplier bill.' });
    if (last?.incidentTitles.length) out.push({ kind: 'Critical', key: 'quarter-' + last.q, title: plural(last.incidentTitles.length, 'recent incident'), reason: last.incidentTitles.join(', ') + '. Review the impact on cash and orders.' });
    const high = Object.keys(s.gauges).filter((k) => s.co.bands[k] === 'high');
    if (!s.final && high.length) out.push({ kind: 'Critical', key: high.length === 1 ? 'risk-' + high[0] : 'risks', title: plural(high.length, 'high risk'), reason: high.map((k) => s.gauges[k].name).join(', ') + '. The board can allocate its budgets to reduce exposure.' });
    if (!s.final && s.co.accounts?.payable) out.push({ kind: 'Due next quarter', key: 'cash', title: cash(s.co.accounts.payable) + ' supplier bill', reason: 'The deferred payment will reduce cash next quarter.' });
    if (!s.final && s.decision && s.item.options.some((o) => o.shown.includes('Save £1m each quarter'))) out.push({ kind: 'Opportunity', key: 'decision', title: 'Test rig investment', reason: 'Compare the upfront payment with the savings from next quarter.' });
    if (!s.final && s.decision && s.checkIn === 0) out.push({ kind: 'Due this quarter', key: 'risks', title: 'Incident check this quarter', reason: 'The check is still ahead. Budget choices take effect before it.' });
    if (s.result?.review) out.push({ kind: 'Completed', key: 'activity', title: s.result.review.title, reason: plural(s.result.review.points, 'board point') + ' earned per director.' });
    if (s.final?.endedEarly) out.push({ kind: 'Completed', key: 'activity', title: 'Game ended early', reason: 'Results cover ' + plural(s.history.length, 'completed quarter') + '.' });
    return out;
  }
  function direction(rows) {
    const last = rows.at(-1), prior = rows.at(-2);
    if (!prior || prior.cash == null) return 'Opening position';
    const dx = last.cash - prior.cash, dv = last.value - prior.value;
    if (dx === 0 && dv === 0) return 'Cash and value unchanged';
    if (dx === 0) return dv > 0 ? 'Value up · cash steady' : 'Value down · cash steady';
    if (dv === 0) return dx > 0 ? 'Cash up · value steady' : 'Cash down · value steady';
    if (Math.sign(dx) === Math.sign(dv)) return dx > 0 ? 'Cash and value up' : 'Cash and value down';
    return dx > 0 ? 'Cash up · value down' : 'Cash down · value up';
  }
  function hud(s, mode, rows, network) {
    const alerts = notifications(s), urgent = alerts.find((entry) => entry.kind === 'Critical'), due = alerts.find((entry) => entry.kind === 'Due next quarter');
    const check = alerts.find((entry) => entry.kind === 'Due this quarter');
    const notice = urgent || check || due;
    const dates = s.phase === 'final' ? 'Final' : 'Q' + s.quarter + '/' + s.quarters;
    return '<header class="m-hud"><div class="m-top"><div class="m-brand"><span>QUORUM</span><small>' + dates + '</small>' +
      (network.deadline && s.decision ? '<span id="k-timer" class="m-clock" aria-label="Time remaining"></span>' : '') + '</div>' +
      '<div class="m-top-tools">' + button('search', '<span aria-hidden="true">⌕</span><span class="m-tool-label">Search</span>', 'm-tool') +
      button('guide', '<span aria-hidden="true">?</span><span class="m-sr">Game guide</span>', 'm-tool') + '<button id="m-settings-button" class="m-tool" type="button" data-settings aria-label="Interface settings" title="Interface settings · Modern experimental"><span aria-hidden="true">⚙</span></button></div></div>' +
      '<div class="m-metrics">' + ['cash', 'value', 'profit'].map((key) => metricTile(key, rows, true)).join('') + '</div>' +
      '<div class="m-status ' + (urgent || network.link === 'retry' ? 'm-status-critical' : '') + '">' +
      '<strong class="m-direction">' + esc(direction(rows)) + '</strong>' +
      (notice || network.link === 'retry' ? button(network.link === 'retry' ? 'notifications' : notice.key, '<span class="m-status-dot" aria-hidden="true"></span>' + (network.link === 'retry' ? 'Reconnecting' : esc(notice.title)) + ' <span aria-hidden="true">↗</span>', 'm-status-link m-priority-alert') :
        '<span class="m-all-clear">No urgent alerts</span>') +
      (check && urgent ? button('risks', 'Incident check this quarter', 'm-status-link m-upcoming') : '') + '</div>' +
      '<div class="m-secondary-hud"><div class="m-secondary-figures">' + ['revenue', 'flow'].concat(pinnable.includes(ui.pin) ? [ui.pin] : []).map((key) => metricTile(key, rows)).join('') + '</div>' +
      button('finances', 'More finances', 'm-status-link m-more-finances') +
      '<div class="m-status-tools">' + button('notifications', 'Alerts' + (alerts.length ? ' ' + alerts.length : ''), 'm-status-link m-quiet') +
      button(mode === 'host' ? 'board' : 'director-' + s.me.id, mode === 'host' ? 'Board' : 'My role', 'm-status-link m-quiet') +
      button('risks', esc(s.co.incidents + '/' + s.maxIncidents) + ' <span class="m-sr">incidents</span>', 'm-status-link m-quiet') + '</div></div>' +
      (ui.newBrief && ui.page && mode === 'play' ? '<div class="m-brief-ready" aria-live="polite"><strong>Q' + ui.newBrief + ' brief is ready</strong>' +
        button('decision', 'Go to brief', 'm-button m-primary') + '</div>' : '') + '</header>';
  }
  function chart(key, values, chosen) {
    if (!values.length) return '';
    const max = Math.max(1, ...values.map((r) => Math.abs(r[key])));
    const hasLoss = values.some((r) => r[key] < 0);
    return '<div class="m-chart ' + (hasLoss ? 'm-chart-signed' : '') + '" role="group" aria-label="' + metrics[key].label + ' by quarter">' +
      values.map((r) => '<button type="button" class="m-chart-stop" id="m-chart-' + r.q + '" data-modern="period" data-quarter="' + r.q + '" title="' + esc(quarterLabel(r.q) + ' ' + fmt(key, r[key])) + '" aria-label="' + esc(quarterLabel(r.q) + ', ' + fmt(key, r[key])) + '" aria-pressed="' + (r.q === chosen.q) + '"><span class="m-plot"><i class="' + tone(r[key]) + '" style="--height:' + Math.max(3, Math.abs(r[key]) / max * (hasLoss ? 46 : 93)) + '%"></i></span><span>' + quarterLabel(r.q) + '</span></button>').join('') + '</div>';
  }
  function cashMovements(ledger, decision) {
    const oneOff = ledger.oneOff < 0
      ? ({ 'File the patent': 'patent cost', 'Recall the batch now': 'recall cost' }[decision] || 'decision cost')
      : 'decision income';
    return [
      ['Cash from trading', 'from trading', ledger.tradingCash],
      ['One-off decision income / cost', oneOff, ledger.oneOff],
      ['Test rig purchase', 'test rig purchase', -ledger.capex],
      ['Supplier payment deferred', 'supplier payment deferred', ledger.deferred],
      ['Deferred bill paid', 'supplier bill paid', -ledger.paid],
      ['Incidents paid', 'incident costs paid', -ledger.incidentCost],
    ];
  }
  function cashReconciliation(s) {
    const { ledger, delta, label } = s.result;
    const movements = ledger ? cashMovements(ledger, label).filter(([, , amount]) => amount) : [];
    const change = ledger?.cashChange ?? delta.cash;
    const expression = movements.map(([, description, amount], i) =>
      (amount < 0 ? (i ? ' − ' : '−') : i ? ' + ' : '') + cash(Math.abs(amount)) + ' ' + description).join('');
    const impact = change > 0 ? cash(change) + ' more cash' : change < 0 ? cash(-change) + ' less cash' : 'No change in cash';
    const balance = s.co.cash < 0 ? cash(-s.co.cash) + ' cash shortfall.' : cash(s.co.cash) + ' in the bank.';
    return '<div class="m-reconciliation"><h2>Q' + s.quarter + ' cash reconciliation</h2><p>' +
      (expression ? esc(expression) + ' = ' : '') + '<strong>' + esc(impact) + '</strong>. ' + esc(balance) + '</p></div>';
  }
  function breakdown(key, r, s) {
    const l = r.ledger, f = (label, value) => row(label, cash(value));
    if (key === 'value') return f('Available cash', r.cash) + f('Order contribution · ' + plural(r.orders, 'order') + ' × £1m', r.orders) + (s.co.accounts ? f('Test rig book value', r.book || 0) + f('Supplier bills to deduct', -(l?.deferred || 0)) : '');
    if (key === 'cash') return f('Cash at end of period', r.cash) + (l ? f('Change during quarter', l.cashChange) + f('Supplier bill due next quarter', l.deferred) + f('Cash after that bill', r.cash - l.deferred) : '');
    if (key === 'orders') return row('Orders at close', count(r.orders)) + (r.label ? row('Board decision', esc(r.label)) : '');
    if (key === 'incidents') return row('Serious incidents so far', r.incidents + ' / ' + s.maxIncidents) + (r.incidentTitles?.length ? row('This quarter', esc(r.incidentTitles.join(', '))) : '');
    if (!l) return key === 'flow' && Number.isFinite(r.flow) ? f('Change in cash', r.flow) : '';
    if (key === 'revenue') return f('Pack sales', l.sales) + f('Service income', l.service);
    if (key === 'profit') return f('Trading profit', l.operating) + f('One-off decision income / cost', l.oneOff) + f('Incident costs', -l.incidentCost);
    if (key === 'flow') return cashMovements(l, r.label).map(([label, , amount]) => f(label, amount)).join('');
    return f('Production', l.production) + f('Fixed costs', l.overhead) + f('Risk budgets', l.riskSpend) + f('Depreciation', l.depreciation) + f('Incident costs', l.incidentCost) + f('One-off expense', Math.max(0, -l.oneOff));
  }
  function metricView(key, s, rows) {
    const metric = metrics[key], values = rows.filter((r) => Number.isFinite(r[key])), index = values.findIndex((r) => r.q === ui.period[key]);
    const current = index >= 0 ? values[index] : values.at(-1), prior = index >= 0 ? values[index - 1] : values.at(-2);
    const change = current && prior ? current[key] - prior[key] : null;
    const pin = pinnable.includes(key) ? button('pin-' + key, ui.pin === key ? 'Remove from HUD' : 'Pin to HUD', 'm-button m-secondary') : '';
    return heading('m-inspect-heading', metric.label, key === 'value' && !s.co.accounts ? 'Valuation contributes to every director’s score. In this room it equals cash plus £1m per order.' : metric.explain) + pin +
      (current ? '<div class="m-metric-feature"><span>' + quarterLabel(current.q) + '</span><strong>' + fmt(key, current[key]) + '</strong>' +
        (change !== null ? '<span class="' + tone(change) + '">' + signed(change, metric.format || cash) + ' vs ' + quarterLabel(prior.q) +
          (prior[key] !== 0 && key !== 'incidents' ? ' (' + signed(change / Math.abs(prior[key]) * 100, (v) => Math.round(v) + '%') + ')' : '') + '</span>' : '') + '</div>' +
        chart(key, values, current) + '<div class="m-data">' + breakdown(key, current, s) + '</div>' :
        empty(s.co.accounts ? 'The first figures arrive after the board completes quarter one.' : 'This room uses earlier rules and has no detailed accounts for this metric.')) +
      '<div class="m-related">' + (key === 'cash' ? button('flow', 'Cash flow') : button('cash', 'Cash balance')) + button('expenses', 'Expenses') + button('activity', 'Decision history') + '</div>';
  }
  function riskRows(s) {
    return '<div class="m-risks">' + Object.keys(s.gauges).map((key) => {
      const level = s.co.bands[key];
      return '<button class="m-risk-row" type="button" data-modern="risk-' + key + '"><span>' + esc(s.gauges[key].name) + '</span><span class="m-risk-bar ' + level + '" aria-hidden="true"><i></i><i></i><i></i></span><strong>' + level + '</strong></button>';
    }).join('') + '</div>';
  }
  function riskView(s, key) {
    if (!key) return heading('m-inspect-heading', 'Company risk', 'Budget allocations can reduce risk before the incident check. An incident costs cash and orders.') + riskRows(s) +
      '<div class="m-related">' + button('decision', 'Back to the board decision') + button('activity', 'Incident history') + '</div>';
    const gauge = s.gauges[key];
    return heading('m-inspect-heading', gauge.name, 'Current exposure is ' + s.co.bands[key] + '.') + '<div class="m-data">' +
      row('Possible incident', esc(gauge.incident.title)) + row('Cash at risk', cash(gauge.incident.cash)) + row('Orders at risk', gauge.incident.orders) +
      row('Budget action', esc(gauge.chip)) + '</div><div class="m-related">' + button('decision', s.phase === 'vote' ? 'Return to budget choices' : 'Return to the board') + '</div>';
  }
  const playerName = (s, pid) => s.players.find((p) => p.id === pid)?.name || 'Director';
  const status = (s, p) => s.decision ? p.done ? 'Submitted' : p.online ? 'Deciding' : 'Away' : p.online ? 'Connected' : 'Away';
  function boardRows(s) {
    return '<div class="m-board">' + s.players.map((p) => '<button class="m-director" type="button" data-modern="director-' + esc(p.id) + '"><i style="--seat:' + esc(p.colour) + '" aria-hidden="true"></i><span><strong>' + esc(p.name) + '</strong><small>' + esc(p.roleName) + (s.chair === p.id && !s.final ? ' · Chair' : '') + '</small></span><span class="m-director-score">' + p.provisional + '<small>' + status(s, p) + '</small></span></button>').join('') + '</div>';
  }
  function scoreView(s, pid) {
    const p = s.players.find((p) => p.id === pid), m = s.me;
    if (!p) return heading('m-inspect-heading', 'Board') + boardRows(s);
    const detail = s.final?.scores.find((r) => r.pid === pid) || (m?.id === pid ? { ...m, end: m.endNow } : null);
    return heading('m-inspect-heading', p.name, p.roleName) + '<div class="m-data">' + row(s.final ? 'Final score' : 'Provisional score', p.provisional) + row('Reports shared', p.tabledN) +
      (detail ? row('Share of company value', detail.share) + row('Vote bonuses', detail.bonus) + row('Board reviews', detail.team) + row('Role bonus', detail.end) + row('Integrity', detail.integrity) : row('Vote and review bonuses', p.bonus)) +
      row('Penalties', '−' + p.penalty) + '</div>' + (m?.id === pid && !s.final ? '<p class="m-copy">' + esc(m.end) + '.</p>' : '') +
      '<div class="m-related">' + button('board', 'The whole board') + button('activity', 'Company activity') + '</div>';
  }
  const notices = (s) => notifications(s).map((n) => '<li><span class="m-tag">' + esc(n.kind) + '</span>' + button(n.key, esc(n.title)) + '<p>' + esc(n.reason) + '</p></li>').join('');
  function noticeView(s) {
    const list = notices(s);
    return heading('m-inspect-heading', 'Notifications') + (list ? '<ul class="m-notice-list">' + list + '</ul>' : empty('All caught up. New risks, obligations and completed reviews appear here when they matter.'));
  }
  function activity(s) {
    const rows = periods(s).slice(1).filter((r) => ui.scope !== 'incidents' || r.incidentTitles.length);
    if (ui.order === 'newest') rows.reverse();
    return heading('m-inspect-heading', 'Company activity', 'Review decisions, incidents and completed quarters.') +
      '<div class="m-filters"><label>Show <select id="m-history-scope"><option value="all"' + (ui.scope === 'all' ? ' selected' : '') + '>All quarters</option><option value="incidents"' + (ui.scope === 'incidents' ? ' selected' : '') + '>With incidents</option></select></label>' +
      '<label>Sort <select id="m-history-order"><option value="newest"' + (ui.order === 'newest' ? ' selected' : '') + '>Newest first</option><option value="oldest"' + (ui.order === 'oldest' ? ' selected' : '') + '>Oldest first</option></select></label></div>' +
      (rows.length ? '<div class="m-table-wrap"><table class="m-table"><thead><tr><th>Quarter</th><th>Decision</th><th>Cash</th><th>Profit</th></tr></thead><tbody>' + rows.map((r) => '<tr><td>Q' + r.q + '</td><td>' + button('quarter-' + r.q, esc(r.label)) +
        (r.incidentTitles.length ? '<small class="down">' + esc(r.incidentTitles.join(', ')) + '</small>' : '') + '</td><td>' + cash(r.cash) + '</td><td>' + cash(r.profit) + '</td></tr>').join('') + '</tbody></table></div>' :
        empty(s.history.length ? 'No quarters match this filter.' : 'The first board decision will appear here after the vote.')) +
      (s.final ? audit(s.final, s) : '');
  }
  function quarterView(s, q) {
    const r = periods(s).find((entry) => entry.q === q);
    if (!r) return activity(s);
    return heading('m-inspect-heading', 'Q' + q + ' · ' + r.label, r.title) + '<div class="m-data">' + row('Votes by option', r.votes.join(' · ')) +
      row('Cash at close', cash(r.cash)) + row('Cash flow', cash(r.flow)) + row('Profit / loss', cash(r.profit)) + row('Orders at close', r.orders) +
      row('Incidents', esc(r.incidentTitles.join(', ') || 'None')) + '</div><div class="m-related">' + button('open-cash-' + q, 'Explore the cash figures') + '</div>';
  }
  const guideItems = [
    ['Private reports', 'Read yours first. Sharing a material report earns integrity. If the board picks an option covered by a warning you kept private, an inquiry or the final audit can take four points and that decision’s bonus.'],
    ['Voting and the chair', 'Pick a decision and one budget destination. The largest vote wins. The chair’s vote decides a tie they are part of. The chair rotates every quarter.'],
    ['Budget and risk', 'Spend your £1m on a risk area to reduce it, or keep the money in the company. Risk builds over time and incidents are checked every other quarter.'],
    ['Company survival', 'Everyone scores zero if cash falls below zero or the company records three serious incidents. Otherwise the director with the highest score wins.'],
    ['Board reviews', 'At the midway and final reviews, the board earns shared points for the targets shown in the results.'],
  ];
  function guide(s) {
    return heading('m-inspect-heading', 'How to play', 'Start with the current decision. The HUD stays visible while you look something up.') +
      '<div class="m-guide">' + guideItems.map(([t, text]) => '<section><h2>' + t + '</h2><p>' + text + '</p></section>').join('') + '</div>' +
      '<p class="m-copy">Keyboard shortcuts <kbd>/</kbd> search <kbd>?</kbd> guide <kbd>Esc</kbd> back</p>' + button('decision', s.final ? 'Back to results' : 'Back to the decision', 'm-button m-primary');
  }
  function resultsFor(s, query) {
    const entries = [
      ...Object.entries(metrics).map(([key, def]) => [key, def.label, 'Company metric']),
      ['guide', 'How to play', 'Reports, voting, budgets and scoring'],
      ['notifications', 'Notifications', 'Warnings and obligations'],
      ['activity', 'Company activity', 'Decisions and incidents'],
      ...Object.keys(s.gauges).map((k) => ['risk-' + k, s.gauges[k].name, s.gauges[k].chip]),
      ...s.players.map((p) => ['director-' + p.id, p.name, p.roleName]),
      ...s.history.map((r) => ['quarter-' + r.q, r.title, 'Q' + r.q + ' · ' + r.label]),
      ['decision', s.final ? 'Game results' : s.item.title, s.final ? 'Final scoreboard' : 'Current decision'],
    ];
    const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const matching = (terms.length ? entries.filter(([, t, detail]) => terms.every((word) => (t + ' ' + detail).toLowerCase().includes(word))) : entries.slice(0, 8));
    return matching.length ? matching.map(([target, title, type]) => button(target, '<strong>' + esc(title) + '</strong><small>' + esc(type) + '</small>', 'm-search-result')).join('') : empty('No matches. Try a metric, director, decision or risk area.');
  }
  function search(s) {
    return heading('m-inspect-heading', 'Search this game') + '<label class="m-search-box" for="m-search">Metrics, directors and decisions<input id="m-search" type="search" placeholder="Try cash, supplier or Q3" value="' + esc(ui.query) + '" autocomplete="off"></label><div id="m-search-results" class="m-search-results">' + resultsFor(s, ui.query) + '</div>';
  }
  function inspector(s, rows) {
    const page = ui.page;
    let body;
    if (metrics[page]) body = metricView(page, s, rows);
    else if (page === 'finances') body = heading('m-inspect-heading', 'More finances', 'Choose a figure to open its history and breakdown.') +
      '<div class="m-finance-picker">' + ['revenue', 'flow', 'expenses'].concat(ui.pin && ui.pin !== 'expenses' && pinnable.includes(ui.pin) ? [ui.pin] : []).map((key) => metricTile(key, rows, false, 'm-finance')).join('') + '</div>';
    else if (page === 'activity') body = activity(s);
    else if (page === 'notifications') body = noticeView(s);
    else if (page === 'search') body = search(s);
    else if (page === 'guide') body = guide(s);
    else if (page === 'risks' || page.startsWith('risk-')) body = riskView(s, page.slice(5));
    else if (page === 'options') body = heading('m-inspect-heading', 'Compare the options', s.item.story) +
      '<div class="m-options">' + s.item.options.map((o) => option(s, o)).join('') + '</div><p class="m-copy">These are the board’s estimates. Reports may reveal risks beyond the figures shown.</p>';
    else if (page === 'evidence') body = heading('m-inspect-heading', 'Decision evidence') +
      '<section class="m-section"><h2>Shared with the board</h2>' + evidence(s) + '</section>' +
      (s.me && !s.tabledReports.some((report) => report.pid === s.me.id) ? privateBrief(s) : '');
    else if (page.startsWith('director-')) body = scoreView(s, page.slice(9));
    else if (page.startsWith('quarter-')) body = quarterView(s, Number(page.slice(8)));
    else body = scoreView(s);
    return '<main class="m-inspector" id="modern-inspector">' + button('back', '← Back', 'm-back') + body + '</main>';
  }
  function afterDraw(root, draw, workspaceTop) {
    const panel = root.querySelector('.m-player-workspace');
    if (panel) panel.scrollTop = ui.resetScroll ? 0 : (workspaceTop || 0);
    ui.resetScroll = false;
    root.querySelector('#m-search')?.addEventListener('input', (e) => {
      ui.query = e.target.value;
      root.querySelector('#m-search-results').innerHTML = resultsFor(ui.state, ui.query);
    });
    for (const field of ['scope', 'order']) root.querySelector('#m-history-' + field)?.addEventListener('change', (e) => {
      ui[field] = e.target.value;
      store.set('quorum.history.' + field, e.target.value);
      draw();
    });
  }
  function action(t, draw) {
    const target = t.dataset.modern;
    if (target === 'period') { ui.period[ui.page] = Number(t.dataset.quarter); draw(); return; }
    if (target === 'share-choices') {
      document.getElementById('m-share-choices')?.scrollIntoView({ block: 'nearest' });
      document.getElementById('m-report-share')?.focus({ preventScroll: true });
      return;
    }
    if (target === 'toggle-guide') { ui.hint = !ui.hint; store.set('quorum.hint.dismissed', !ui.hint); draw(); return; }
    if (target === 'vote-budget' || target === 'vote-options') {
      ui.budget = target === 'vote-budget';
      draw();
      workspace().scrollTop = 0;
      document.getElementById('m-stage-heading')?.focus({ preventScroll: true });
      return;
    }
    if (target.startsWith('pin-')) {
      const key = target.slice(4); ui.pin = ui.pin === key ? '' : key; store.set('quorum.hud.pin', ui.pin); draw(); return;
    }
    if (target.startsWith('open-cash-')) { ui.period.cash = Number(target.slice(10)); navigate('cash', draw); return; }
    navigate(target, draw);
  }
  const stage = (s, title, description) => {
    const context = s.phase === 'final' ? 'Game complete' : s.phase === 'result' ? 'Decision passed' :
      { crisis: 'Crisis response', proposal: 'Board proposal', choice: 'Board decision' }[s.item.kind];
    return '<div class="m-stage-intro"><p class="m-eyebrow">' + esc(context) + '</p>' + heading('m-stage-heading', title, description) + '</div>';
  };
  function timeline(s) {
    const steps = [['brief', 'Brief'], ['vote', 'Vote'], ['result', 'Outcome']];
    return '<ol class="m-steps" aria-label="Quarter progress">' + steps.map(([id, name], i) => '<li' + (s.phase === id ? ' aria-current="step"' : '') + '><i>' + (i + 1) + '</i>' + name + '</li>').join('') + '</ol>';
  }
  function option(s, opt, selected, interactive) {
    const bonus = s.me?.bonusIf[opt.key];
    const others = opt.stakes.filter((role) => role !== s.me?.roleName);
    const content = '<span class="m-option-letter">' + opt.key + '</span><span class="m-option-body"><strong>' + esc(opt.label) + '</strong>' +
      '<small><b>Estimate</b> ' + esc(opt.shown) + '</small>' +
      '<small><b>Risk</b> ' + (opt.touches.length ? esc(opt.touches.join(' · ')) : 'No direct gauge change') + '</small>' +
      (s.me ? '<small class="m-option-bonus"><b>Your bonus</b> ' + (bonus ? '+' + plural(bonus, 'point') : 'None') + '</small>' : '') +
      (others.length && !interactive ? '<small><b>' + (s.me ? 'Other bonuses' : 'Bonuses') + '</b> ' + esc(others.join(', ')) + '</small>' : '') + '</span>';
    return interactive ? '<button type="button" id="m-vote-' + opt.key + '" class="m-option" data-set="vote" data-val=\'' + JSON.stringify(opt.key) + '\' aria-pressed="' + (selected === opt.key) + '">' + content + '</button>' : '<div class="m-option">' + content + '</div>';
  }
  function evidence(s) {
    if (!s.tabledReports.length) return '<p class="m-empty">No reports were shared.</p>';
    return '<div class="m-evidence">' + s.tabledReports.map((r) => '<div><strong>' + esc(playerName(s, r.pid)) + '</strong><span>' + esc(r.source || r.roleName) + '</span><p>' + esc(r.text) + '</p></div>').join('') + '</div>';
  }
  function playerChoice(id, key, value, label, detail, picked) {
    return '<button class="m-choice" type="button" id="' + id + '" data-set="' + key + '" data-val=\'' + JSON.stringify(value) + '\' aria-pressed="' + (picked === value) + '"><strong>' + label + '</strong>' +
      (detail ? '<span>' + detail + '</span>' : '') + '</button>';
  }
  function privateBrief(s) {
    const r = s.me.report;
    return '<section class="m-brief"><div><h2>Your private report</h2><span class="m-tag">' + (r.material ? 'Matters to this vote' : 'Routine') + '</span></div>' +
      '<p class="m-privacy-label">Only you can see this</p>' +
      (r.source ? '<small>From ' + esc(r.source) + '</small>' : '') + '<p>' + esc(r.text) + '</p></section>';
  }
  function incentive(s) {
    const bonus = Math.max(...Object.values(s.me.bonusIf));
    if (!bonus) return '';
    const options = s.item.options.filter((option) => s.me.bonusIf[option.key] === bonus);
    return '<p class="m-incentive"><strong>+' + plural(bonus, 'point') + '</strong> if the board chooses ' + esc(options.map((option) => option.label).join(' or ')) + '.</p>';
  }
  function locked(s) {
    const waiting = s.players.filter((p) => !p.done).map((p) => p.name);
    const wait = waiting.length ? 'Waiting for ' + esc(waiting.join(', ')) + '.' : 'Waiting for this step to finish.';
    const vote = s.phase === 'vote';
    return '<div class="m-lock" role="status"><div><strong>' + (vote ? 'Vote received' : 'Report choice submitted') + '</strong><p>' + wait +
      ' You can change your choice until ' + (vote ? 'voting closes.' : 'the brief closes.') + '</p></div><button class="m-button m-secondary" data-edit>Change choice</button></div>';
  }
  function learning(s, text) {
    return ui.hint && s.quarter <= 2 ? '<p class="m-learn"><strong>Good to know</strong> ' + esc(text) + '</p>' : '';
  }
  function roleLine(s) {
    return '<div class="m-role"><span>Your role</span>' + button('director-' + s.me.id, esc(s.me.roleName) + (s.chair === s.me.id ? ' · Chair' : '')) + '</div>';
  }
  function playerFooter(s, draft, busy, error) {
    const needsBudget = s.phase === 'vote' && ui.budget && draft.vote;
    const next = s.phase === 'vote' && !needsBudget;
    const label = next ? 'Next: choose budget' : needsBudget ? 'Cast vote' : 'Confirm report choice';
    const ready = !busy && (next ? draft.vote : needsBudget ? draft.chip : draft.table !== null);
    const help = next ? 'Choose one option. Your vote stays private.' :
      needsBudget ? (draft.chip ? 'Ready. Your vote and budget go in together.' : 'Choose where your £1m goes.') :
      (draft.table === null ? 'Choose whether to share your report.' : draft.table ? 'The board will see your report before voting.' : 'Your report will stay private.');
    const jump = s.phase === 'brief' && draft.table === null ? button('share-choices', 'Go to choices', 'm-link m-jump-choices') : '';
    return '<div class="p-foot m-player-foot">' + (error ? '<div class="error" role="alert">' + esc(error) + '</div>' : '') +
      '<div class="m-footer-help"><p>' + help + '</p>' + jump + '</div><button class="btn wide"' + (next ? ' data-modern="vote-budget"' : ' data-submit') + (ready ? '' : ' disabled') + '>' + label + '</button></div>';
  }
  function play(s, draft, isLocked) {
    if (s.phase === 'result') return result(s);
    if (s.phase === 'final') return finish(s);
    const intro = roleLine(s) + timeline(s);
    const context = '<div class="m-related m-decision-links">' + button('options', 'Compare trade-offs') + button('evidence', s.phase === 'brief' ? 'Your report' : 'Read all evidence') + '</div>';
    if (isLocked) return intro + stage(s, s.item.title, '') + locked(s) + context;
    if (s.phase === 'brief') return intro + stage(s, s.item.title, s.item.story) +
      '<section class="m-brief-step" aria-label="Report choice"><p class="m-task">Read your private report, then choose whether to share it.</p>' +
      privateBrief(s) + incentive(s) + '<div class="m-report-choices" id="m-share-choices">' +
      playerChoice('m-report-share', 'table', true, 'Share with the board', s.me.report.material ? '+' + plural(s.me.rules.tablePoints, 'integrity point') : 'Everyone can read it after the brief', draft.table) +
      playerChoice('m-report-keep', 'table', false, 'Keep it private', s.me.report.material ? 'If the board takes the option your warning applies to, you can lose ' +
        plural(s.me.rules.conceal, 'point') + (s.co.accounts ? ' and that decision’s bonus.' : '.') : 'Only you can see it', draft.table) + '</div></section>' +
      '<div class="m-related m-decision-links">' + button('options', 'Compare trade-offs') + '</div>' +
      learning(s, 'Everyone chooses whether to share before the vote.');
    if (!ui.budget || !draft.vote) {
      const shared = s.tabledReports;
      const highlighted = shared.find((r) => r.material && r.pid !== s.me.id) || shared[0];
      return intro + stage(s, s.item.title, s.item.story) + '<div class="m-pick"><h2>1 of 2 · Choose your vote</h2><div class="m-options">' +
        s.item.options.map((o) => option(s, o, draft.vote, true)).join('') + '</div></div>' +
        (highlighted ? '<div class="m-evidence-preview"><strong>Shared with the board</strong><p>' + esc(highlighted.text) + '</p></div>' : '') +
        '<div class="m-related m-decision-links">' + button('evidence', shared.length ? 'Read shared evidence (' + shared.length + ')' : 'Read your private report') +
        button('options', 'Compare trade-offs and bonuses') + '</div>' +
        (s.players.length === 2 ? '<p class="m-ballot-note">Votes stay hidden until voting closes. With two players, the published tally can reveal both votes. A tie also names the deciding chair.</p>' : '') +
        learning(s, 'Talk to the board before voting. ' + (s.chair === s.me.id ? 'Your chair vote breaks a tie you are part of.' : playerName(s, s.chair) + ' chairs this vote.'));
    }
    const choice = s.item.options.find((o) => o.key === draft.vote);
    const high = Object.keys(s.gauges).filter((key) => s.co.bands[key] === 'high');
    return intro + heading('m-stage-heading', 'Allocate £1m', '2 of 2 · Choose a risk to reduce or leave the money in the company.') +
      '<div class="m-vote-recap"><span>Your vote <strong>' + esc(choice.label) + '</strong></span>' + button('vote-options', 'Change vote') + '</div>' +
      '<div class="m-pick"><div class="m-budget" aria-label="Budget destinations">' +
      Object.keys(s.gauges).map((k) => playerChoice('m-budget-' + k, 'chip', k, esc(s.gauges[k].chip), esc(s.gauges[k].name + ' · ' + s.co.bands[k]), draft.chip)).join('') +
      playerChoice('m-budget-reserve', 'chip', 'reserve', 'Keep the cash', 'Spend £1m less', draft.chip) + '</div></div>' +
      (high.length ? '<p class="m-learn"><strong>High exposure</strong> ' + esc(high.map((key) => s.gauges[key].name).join(', ')) + '</p>' : '') +
      learning(s, s.checkIn === 0 ? 'Incidents are checked this quarter. Spending lowers the chosen risk before the check.' : 'Spending reduces the chosen risk by one. Keeping the cash helps the company pay later bills.') + context;
  }
  function host(s) {
    if (s.phase === 'result') return result(s);
    if (s.phase === 'final') return finish(s);
    return timeline(s) + stage(s, s.item.title, s.item.story) +
      '<div class="m-context"><strong>' + (s.phase === 'brief' ? plural(s.item.reportsHeld, 'material report') + ' held privately' : esc(playerName(s, s.chair)) + ' chairs the vote') + '</strong><span>' +
      (s.phase === 'brief' ? 'Read the report on your phone and decide whether to share it.' : 'Discuss the evidence. Then vote and allocate your budget on your phone.') + '</span></div>' +
      '<div class="m-options m-host-options">' + s.item.options.map((o) => option(s, o)).join('') + '</div>' +
      (s.phase === 'vote' ? '<section class="m-section"><h2>Shared with the board</h2>' + evidence(s) + '</section>' : '');
  }
  const forfeiture = (x) => x.forfeited ? ' · ' + x.forfeited + ' bonus points forfeited' : '';
  function review(r) {
    return r ? '<section class="m-section"><h2>' + esc(r.title) + '</h2><div class="m-data">' + r.targets.map((t) => row(esc(t.label), t.met ? '<span class="up">Met</span>' : '<span class="down">Missed</span>')).join('') + '</div><p class="m-copy">' + plural(r.points, 'point') + ' per director.</p></section>' : '';
  }
  function audit(f, s) {
    return '<section class="m-section"><h2>Final audit</h2>' + (f.audit.length ? '<div class="m-data">' + f.audit.map((x) => row(esc(x.title), esc(playerName(s, x.pid)) + forfeiture(x))).join('') + '</div>' : '<p class="m-copy">The audit found no undisclosed warnings.</p>') + '</section>';
  }
  function result(s) {
    const r = s.result;
    const changes = Object.keys(s.gauges).filter((key) => r.bandsBefore[key] !== s.co.bands[key]);
    const earned = r.bonuses.find((b) => b.pid === s.me?.id);
    return (s.me ? roleLine(s) : '') + timeline(s) + stage(s, r.label, r.lost) + cashReconciliation(s) +
      '<p class="m-estimate"><span>Pre-vote estimate</span> <strong>' + esc(r.shown) + '</strong></p>' +
      (s.me ? '<p class="m-next">' + (r.lost || s.quarter === s.quarters ? 'The host will reveal the final scores next.' : 'The host will open Q' + (s.quarter + 1) + ' next. Review what changed below.') +
        (earned ? ' This decision earned you +' + plural(earned.n, 'vote point') + '.' : '') + '</p>' : '') + '<div class="m-outcome">' +
      [['flow', r.delta.cash, 'Quarterly cash change'], ['orders', r.delta.orders, 'Order change'], ['profit', r.ledger?.profit, 'Quarterly profit / loss']].map(([k, v, label]) => button(k, '<small>' + label + '</small><strong class="' + tone(v) + '">' + (v == null ? '—' : signed(v, metrics[k].format || cash)) + '</strong>', 'm-outcome-stat')).join('') + '</div>' +
      '<div class="m-results-grid"><section class="m-section"><h2>Board vote</h2><div class="m-data">' + r.votes.map((amount, i) => row(esc(s.item.options[i].label), plural(amount, 'vote'))).join('') + '</div>' +
      (r.casting ? '<p class="m-copy">Tie settled by ' + esc(playerName(s, r.casting)) + '.</p>' : r.tiedCautious ? '<p class="m-copy">The chair backed neither leader, so the more cautious option passed.</p>' : '') + '</section>' +
      '<section class="m-section"><h2>Budgets and bonuses</h2><div class="m-data">' +
      Object.entries(r.chips).filter(([, n]) => n).map(([k, n]) => row(esc(k === 'reserve' ? 'Held in cash' : s.gauges[k].chip), cash(n))).join('') +
      r.bonuses.map((b) => row(esc(playerName(s, b.pid)), '+' + b.n + ' pts')).join('') + '</div></section></div>' +
      (changes.length ? '<section class="m-section"><h2>Risk changes</h2><div class="m-data">' +
        changes.map((key) => row(button('risk-' + key, esc(s.gauges[key].name)), esc(r.bandsBefore[key] + ' → ' + s.co.bands[key]))).join('') + '</div></section>' : '') +
      r.incidents.map((i) => '<section class="m-incident"><h2>' + esc(i.title) + '</h2><p>' + cash(i.cash) + ' in costs · ' + plural(i.orders, 'order') + ' lost</p>' +
        i.inquiry.map((q) => '<p>' + esc(playerName(s, q.pid) + ' withheld a warning on ' + q.title) + forfeiture(q) + '.</p>').join('') + '</section>').join('') + review(r.review);
  }
  function finish(s) {
    const f = s.final, title = f.winner ? playerName(s, f.winner) + ' wins' : 'No winner';
    const intro = f.lost || (f.endedEarly ? 'The host ended the game after ' + plural(s.history.length, 'completed quarter') + '.' : 'The company survived all ' + s.quarters + ' quarters.');
    return stage(s, title, intro) + (s.history.length ? '<section class="m-section"><h2>Final scores</h2><div class="m-table-wrap"><table class="m-table"><thead><tr><th>Director</th><th>Score</th><th>Integrity</th><th>Penalties</th></tr></thead><tbody>' +
      f.scores.map((score) => '<tr><td>' + button('director-' + esc(score.pid), esc(playerName(s, score.pid))) + '</td><td>' + score.total + '</td><td>' + score.integrity + '</td><td>' + score.penalty + '</td></tr>').join('') + '</tbody></table></div></section>' : '') +
      audit(f, s) + '<div class="m-related">' + button('activity', 'Review all quarters') + '</div>';
  }
  function active(s, mode, stageHtml, foot, joinUrl, network) {
    ui.state = s;
    const rows = periods(s);
    return '<div class="m-shell' + (mode === 'play' ? ' m-player-shell' : '') + '">' + hud(s, mode, rows, network) + '<div class="m-workspace' + (ui.page ? ' m-inspecting' : '') + (mode === 'play' ? ' m-player-workspace' : '') + '">' +
      (ui.page ? inspector(s, rows) : '<main class="m-stage">' + stageHtml + '</main>') +
      (mode === 'host' ? '<aside class="m-side"><div class="m-side-label">The board</div>' + boardRows(s) +
      '<div class="m-side-label">Risk exposure</div>' + riskRows(s) +
      '<div class="m-related">' + button('activity', 'Company activity') + button('expenses', 'Expenses') + '</div>' +
      (joinUrl && !s.final ? '<p class="m-invite"><strong>Join ' + esc(s.code) + '</strong> · <a href="' + esc(joinUrl) + '">' + esc(joinUrl.replace(/^https?:\/\//, '')) + '</a></p><div class="m-qr">' + App.qrSvg(joinUrl) + '</div>' : '') +
      '</aside>' : '') + '</div>' + (ui.page ? '' : foot || '') + '</div>';
  }
  return { preference, savePreference, utility, settings, selected, reset, phaseChanged, showStage, action, navigate, afterDraw, active, play, playerFooter, host };
})();
