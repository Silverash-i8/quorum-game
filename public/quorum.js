'use strict';
(() => {
  const { money, chip, choice, esc, name } = Kit;
  const KIND = { proposal: 'Proposal', choice: 'Choice', crisis: 'Crisis' };
  const pill = (b) => '<span class="k-pill ' + (b === 'low' ? 'low' : b === 'medium' ? 'mid' : 'high') + '">' + b + '</span>';
  const pts = (x) => x + ' point' + (x === 1 ? '' : 's');
  const signed = (x, unit) => (x > 0 ? '<span class="k-up">+' : x < 0 ? '<span class="k-down">−' : '<span>') + (unit === '£' ? '£' + Math.abs(x) + 'm' : Math.abs(x)) + '</span>';
  const list = (a) => (a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0] || '');
  const kind = (it) => '<span class="k-kind ' + it.kind + '">' + KIND[it.kind] + '</span>';
  const checkText = (s) => (s.checkIn === 0 ? 'Incidents are checked at the end of this quarter.' : 'The next incident check is at the end of next quarter.');
  const votesText = (s, r) => s.item.options.map((o, i) => r.votes[i] + ' for "' + esc(o.label) + '"').join(', ');
  const mine = (s) => s.final ? s.final.scores.find((x) => x.pid === s.me.id).total : s.me.share + s.me.bonus + s.me.team + s.me.endNow + s.me.integrity - s.me.penalty;
  const latest = (s) => s.history.at(-1)?.ledger;
  const earlyResult = (s) => 'The host ended the game after ' + s.history.length + ' completed quarter' + (s.history.length === 1 ? '.' : 's.');
  const noResult = '<h1>Game ended</h1><p class="lede">The host ended the game before the first quarter was completed. There is no winner.</p>';
  const forfeiture = (finding) => finding.forfeited ? ' and forfeited ' + pts(finding.forfeited) + ' in vote bonuses' : '';
  const details = (id, label, body) => '<details class="card" id="' + id + '"><summary>' + label + '</summary>' + body + '</details>';

  // What everyone is allowed to know about one option.
  function facts(s, o, my) {
    const others = my === undefined ? o.stakes : o.stakes.filter((r) => r !== s.me.roleName);
    return '<div class="k-facts"><span><b>The board is told:</b> ' + esc(o.shown) + '</span>' +
      '<span><b>Risk areas it touches:</b> ' + (o.touches.length ? esc(list(o.touches)) + '. Whether it helps or harms is in the private reports.' : 'none known') + '</span>' +
      (my !== undefined ? '<span><b>Your bonus if it passes:</b> ' + (my ? '<span class="k-up">+' + my + '</span>' : 'nothing') + '</span>' : '') +
      '<span><b>' + (my !== undefined ? 'Others' : 'Directors') + ' with a bonus on it:</b> ' + (others.length ? esc(list(others)) : 'nobody' + (my !== undefined ? ' else' : '')) + '</span></div>';
  }
  const shortOption = (s, o) => esc(o.shown) + (s.me.bonusIf[o.key] ? ' · Your bonus +' + s.me.bonusIf[o.key] : '');
  function finances(s) {
    if (!s.co.accounts) return '';
    const l = latest(s);
    const lines = l ? [
      ['Pack sales and service income', l.sales + l.service],
      ['Production and fixed costs', -(l.production + l.overhead)],
      ['Risk budgets spent', -l.riskSpend],
      ['Test rig depreciation', -l.depreciation],
      ['Trading profit', l.operating],
      ['One-off decision income / cost', l.oneOff],
      ['Incident costs', -l.incidentCost],
      ['Quarterly profit', l.profit],
    ] : [];
    const cash = l ? [
      ['Cash from trading', l.tradingCash],
      ['One-off decision income / cost', l.oneOff],
      ['Test rig purchase', -l.capex],
      ['Supplier payment deferred', l.deferred],
      ['Deferred bill paid', -l.paid],
      ['Incident payments', -l.incidentCost],
      ['Change in cash', l.cashChange],
    ] : [];
    const rows = (entries) => '<div class="k-kv">' + entries.filter(([label, amount], i) => amount || label === 'Trading profit' || i === entries.length - 1).map(([label, amount]) => '<span>' + label + '</span><b>' + money(amount) + '</b>').join('') + '</div>';
    const out = l ? '<div class="k-accounts"><div><h3>Profit</h3>' + rows(lines) + '</div><div><h3>Cash flow</h3>' + rows(cash) + '</div></div>' : '<p>Quarterly accounts appear after the first vote.</p>';
    return details('quarter-accounts', l ? 'Q' + s.history.at(-1).q + ' accounts · ' + money(l.profit) + (l.profit < 0 ? ' loss' : ' profit') : 'How the company makes money',
      out + '<p class="soft k-finance-note">More orders increase sales. Production uses roughly half of pack sales and servicing brings in £6m each quarter.' +
      (s.co.accounts.payable ? ' Supplier bills due next quarter: ' + money(s.co.accounts.payable) + '.' : '') +
      (s.co.accounts.rigOwned ? ' The test rig has a book value of ' + money(s.co.accounts.rigBook) + '.' : '') + '</p>');
  }
  const optionCards = (s) => '<div class="' + (s.item.options.length > 2 ? 'grid3' : 'grid2') + '">' + s.item.options.map((o) => '<div class="card"><div class="kicker">Option ' + o.key + '</div><h3>' + esc(o.label) + '</h3>' + facts(s, o) + '</div>').join('') + '</div>';
  const tabled = (s) => '<div class="card"><h3>Reports on the table</h3>' + (s.tabledReports.length ? s.tabledReports.map((r) => '<div class="k-secret" style="margin-top:.5rem"><div class="kicker">' + esc(r.roleName) + ', ' + esc(name(s, r.pid)) + '</div>' + esc(r.text) + '</div>').join('') : '<p class="soft">No director tabled a report this quarter.</p>') +
    '<p class="soft" style="margin-top:.6rem">' + s.item.reportsHeld + ' director' + (s.item.reportsHeld === 1 ? ' holds' : 's hold') + ' a report that matters to this decision. ' + s.tabledReports.filter((r) => r.material).length + ' of them ' + (s.tabledReports.filter((r) => r.material).length === 1 ? 'is' : 'are') + ' on the table.</p></div>';
  function company(s, flat) { const c = s.co;
    return '<div class="card' + (flat ? ' flat' : '') + '"><h3>The company</h3><div class="k-row4"><div><span class="v">' + money(c.cash) + '</span><span class="l">cash</span></div><div><span class="v">' + c.orders + '</span><span class="l">orders</span></div><div><span class="v">' + c.value + '</span><span class="l">company value</span></div><div><span class="v">' + c.incidents + '/' + s.maxIncidents + '</span><span class="l">incidents</span></div></div>' +
      '<div class="k-kv" style="margin-top:.7rem">' + Object.keys(s.gauges).map((k) => '<span>' + esc(s.gauges[k].name) + ' <span class="soft">(' + esc(s.gauges[k].owner) + ')</span></span><b>' + pill(c.bands[k]) + '</b>').join('') + '</div>' +
      '<p class="soft" style="margin-top:.5rem">' + checkText(s) + ' Three incidents, or cash below zero, and everyone loses.</p></div>'; }
  function review(r) { return r ? '<div class="card"><div class="kicker">' + esc(r.title) + ': a bonus every director shares</div><h3>+' + pts(r.points) + ' each</h3>' + r.targets.map((t) => '<div class="row" style="margin-top:.3rem"><span class="tag ' + (t.met ? 'mint' : 'red') + '">' + (t.met ? 'met' : 'missed') + '</span><span>' + esc(t.label) + '</span></div>').join('') + '</div>' : ''; }
  function changes(s) { const r = s.result, c = s.co, moved = Object.keys(s.gauges).filter((k) => r.bandsBefore[k] !== c.bands[k]);
    return '<div class="card"><h3>What changed</h3><div class="k-kv"><span>Cash</span><b>' + signed(r.delta.cash, '£') + ' to ' + money(c.cash) + '</b><span>Order book</span><b>' + signed(r.delta.orders) + ' to ' + c.orders + '</b>' +
      (r.ledger ? '<span>Quarterly profit</span><b>' + money(r.ledger.profit) + '</b>' : '<span>Of which trading this quarter</span><b>' + signed(r.trading, '£') + '</b>') +
      moved.map((k) => '<span>' + esc(s.gauges[k].name) + '</span><b>' + pill(r.bandsBefore[k]) + ' → ' + pill(c.bands[k]) + '</b>').join('') + '</div>' + (moved.length ? '' : '<p class="soft" style="margin-top:.4rem">No risk gauge changed band.</p>') + '</div>'; }
  const historyTable = (s) => (s.history.length ? '<table class="k-small"><thead><tr><th>Q</th><th>Decision</th><th class="r">Cash</th><th class="r">Orders</th></tr></thead><tbody>' + s.history.map((h) => '<tr><td>' + h.q + '</td><td>' + esc(h.label) + (h.incidentTitles.length ? ' <span class="tag red">' + esc(h.incidentTitles.join(', ')) + '</span>' : '') + '</td><td class="r">' + money(h.cash) + '</td><td class="r">' + h.orders + '</td></tr>').join('') + '</tbody></table>' : '<p class="soft">Nothing decided yet.</p>');

  Kit.register({
    title: 'Quorum', tagline: 'You run a battery company together. Your reports and incentives are private.',
    how: ['Each quarter, read your private report and decide whether to share it.', 'Discuss the decision, then vote and allocate your budget on your phone.',
      'Keep the company alive for eight quarters. If it survives, the highest score wins.'],
    lobbyNote: 'Start with 2–6 players. Director roles are dealt at random.',
    progress: (s) => (s.phase === 'final' ? 'Final result' : 'Quarter ' + s.quarter + ' of ' + s.quarters), sideTitle: 'The board',
    meter: (s, p) => '<span>' + esc(p.roleName) + '</span><span>Score so far <b>' + p.provisional + '</b></span>' + (s.chair === p.id && s.phase !== 'final' ? '<span class="tag yellow">chair</span>' : '') + (p.tabled ? '<span class="tag violet">tabled a report</span>' : ''),
    side: (s) => company(s) + (s.phase === 'result' ? '' : finances(s)),
    submitLabel: (s) => s.phase === 'brief' ? 'Confirm report choice' : 'Cast vote',
    nextLabel: (s) => (s.result && s.result.lost ? 'See the result' : s.quarter >= s.quarters ? 'Reveal the result' : 'Next quarter'),
    host(s) {
      const it = s.item;
      if (s.phase === 'brief') return '<div>' + kind(it) + '</div><h1>' + esc(it.title) + '</h1><p class="lede">' + esc(it.story) + '</p>' + optionCards(s) + '<div class="card flat"><p>' + it.reportsHeld + ' director' + (it.reportsHeld === 1 ? ' holds' : 's hold') + ' a private report that matters to this decision. Everyone: read your phone and decide whether to put your report on the table.</p></div>';
      if (s.phase === 'vote') return '<div>' + kind(it) + '</div><h1>' + esc(it.title) + '</h1><p class="lede">Talk it through, then vote in secret on your phones. ' + esc(name(s, s.chair)) + ' is in the chair and settles a tie.</p>' + optionCards(s) + tabled(s);
      if (s.phase === 'result') { const r = s.result;
        return '<div class="soft">The board has decided</div><div class="k-big">' + esc(r.label) + '</div><p class="lede">' + votesText(s, r) + (r.casting ? '. Settled by the chair, ' + esc(name(s, r.casting)) : r.tiedCautious ? '. A tie the chair was not part of, so the more cautious option stands' : '') + '.</p>' +
          '<div class="grid2">' + changes(s) + '<div class="card"><h3>Bonuses earned by this decision</h3>' + (r.bonuses.length ? r.bonuses.map((b) => '<div class="row" style="margin-top:.3rem">' + chip(s, b.pid) + '<b>+' + b.n + '</b></div>').join('') : '<p class="soft">Nobody\'s bonus depended on it.</p>') +
          '<p class="soft" style="margin-top:.6rem">Budgets this quarter: ' + Object.keys(s.gauges).map((k) => r.chips[k] + ' on ' + esc(s.gauges[k].chip.toLowerCase())).join(', ') + ', ' + r.chips.reserve + ' held back as cash.</p></div></div>' + finances(s) + review(r.review) +
          r.incidents.map((i) => '<div class="card risk"><div class="kicker">Incident: ' + esc(i.gauge) + ' was too high</div><h2>' + esc(i.title) + '</h2><p>The company pays ' + money(i.cash) + ' and loses ' + i.orders + ' orders.</p>' + (i.inquiry.length ? '<p style="margin-top:.5rem"><b>The inquiry finds reports that were never tabled:</b></p>' + i.inquiry.map((q) => '<div class="row" style="margin-top:.3rem">' + chip(s, q.pid) + '<span>held back a report on "' + esc(q.title) + '"' + forfeiture(q) + '</span></div>').join('') : '<p class="soft" style="margin-top:.5rem">The inquiry finds nothing was hidden from the board.</p>') + '</div>').join('') +
          (r.lost ? '<div class="card risk"><h2>The company has failed</h2><p>' + esc(r.lost) + '</p></div>' : ''); }
      const f = s.final;
      if (f.endedEarly && !s.history.length) return noResult;
      const rows = f.scores.map((x, i) => { const p = s.players.find((q) => q.id === x.pid); return '<tr><td>' + (i + 1) + '</td><td>' + chip(s, x.pid) + '</td><td>' + esc(p.roleName) + '</td><td class="r">' + x.share + '</td><td class="r">' + x.bonus + '</td><td class="r">' + x.team + '</td><td class="r">' + x.end + '</td><td class="r">' + x.integrity + '</td><td class="r">' + (x.penalty ? '−' + x.penalty : 0) + '</td><td class="r"><b>' + x.total + '</b></td></tr>'; }).join('');
      return '<div class="soft">' + (f.lost ? 'The company failed' : f.endedEarly ? 'Best director at the close' : 'The company survived. Best director') + '</div><div class="k-big">' + (f.lost ? 'Nobody wins' : esc(name(s, f.winner))) + '</div><p class="lede">' + (f.lost ? esc(f.lost) : (f.endedEarly ? earlyResult(s) + ' ' : '') + 'The company closes with ' + money(f.cash) + ' cash, ' + f.orders + ' orders and ' + f.incidents + ' serious incident' + (f.incidents === 1 ? '' : 's') + '.') + '</p>' +
        '<div class="card"><table><thead><tr><th></th><th>Director</th><th>Seat</th><th class="r">Share of value</th><th class="r">Vote bonuses</th><th class="r">Board reviews</th><th class="r">Year-end bonus</th><th class="r">Integrity</th><th class="r">Penalties</th><th class="r">Score</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
        '<div class="grid2"><div class="card' + (f.audit.length ? ' risk' : '') + '"><h3>Year-end audit</h3>' + (f.audit.length ? f.audit.map((q) => '<div class="row" style="margin-top:.3rem">' + chip(s, q.pid) + '<span>held back a report on "' + esc(q.title) + '"' + forfeiture(q) + '</span></div>').join('') : '<p>The audit found no undisclosed warnings.</p>') + '</div><div class="card"><h3>The year in decisions</h3>' + historyTable(s) + '</div></div>';
    },
    headBig: (s) => mine(s) + ' pts',
    head: (s) => '<span>' + esc(s.me.roleName) + '</span>' + (s.chair === s.me.id && s.phase !== 'final' ? '<span><b>In the chair</b></span>' : ''),
    draft: (s) => Object.assign(s.phase === 'brief' ? { table: null } : { vote: null, chip: null }, s.me.sub || {}),
    ready: (s, d) => (s.phase === 'brief' ? (d.table !== null ? true : 'Choose what to do with your report') : d.vote && d.chip ? true : 'Choose a vote and where your budget goes'),
    sub: (s, d) => d,
    lockedText: (s) => (s.phase === 'brief' ? 'Waiting for the other directors to read their reports.' : 'Your vote is sealed. You can change it until the last director votes.'),
    playBelow(s) {
      const m = s.me, f = s.final, board = s.players.slice().sort((a, b) => b.provisional - a.provisional);
      return (f ? '' : details('company-stats', 'The company · ' + money(s.co.cash) + ' cash', company(s)) +
        details('score-breakdown', 'Your score so far · ' + mine(s) + ' pts', '<div class="lines"><div class="ln"><span>Share of company value (' + s.co.value + ' ÷ ' + m.rules.shareOf + ')</span><b>' + m.share + '</b></div><div class="ln"><span>Bonuses from votes</span><b>' + m.bonus + '</b></div><div class="ln"><span>Board review bonuses</span><b>' + m.team + '</b></div>' +
        '<div class="ln"><span>Year-end bonus if the year ended now</span><b>' + m.endNow + '</b></div><div class="ln"><span>Integrity (reports tabled that mattered)</span><b>' + m.integrity + '</b></div><div class="ln"><span>Penalties for hidden reports</span><b>' + (m.penalty ? '−' + m.penalty : 0) + '</b></div></div><p class="soft" style="margin-top:.4rem">Your year-end bonus: ' + esc(m.end) + '.</p>')) +
        (s.phase === 'result' ? '' : finances(s)) +
        details('board-table', 'The board', '<table class="k-small"><thead><tr><th>Director</th><th>Seat</th><th class="r">Tabled</th><th class="r">Score</th></tr></thead><tbody>' + board.map((p) => '<tr><td>' + (p.id === m.id ? '<b>You</b>' : esc(p.name)) + (s.chair === p.id && !f ? ' <span class="tag yellow">chair</span>' : '') + '</td><td>' + esc(p.roleName) + '</td><td class="r">' + p.tabledN + '</td><td class="r"><b>' + p.provisional + '</b></td></tr>').join('') + '</tbody></table>') +
        details('decision-history', 'Decisions so far', historyTable(s)) +
        '<details class="card" id="guide"><summary>How this game works</summary><ul class="note-list"><li><b>Each quarter:</b> read your private report, table it or keep it, talk, then vote in secret and place your department\'s budget.</li>' +
        '<li><b>Tabling</b> shows your report to everyone. If it matters to the decision you earn ' + m.rules.tablePoints + ' integrity point.</li><li><b>Hiding</b> a warning when the board takes the option it concerns costs ' + m.rules.conceal + ' points' + (s.co.accounts ? ' plus any bonus from that decision' : '') + '. An inquiry or the year-end audit finds it.</li>' +
        '<li><b>Risk gauges</b> rise every quarter and when the board takes risks. Budgets bring them down. Low is safe; high makes an incident likely.</li><li><b>Incidents</b> are checked every second quarter. Each costs the company cash and orders. Three incidents, or cash below zero, and everybody scores nothing.</li>' +
        (s.co.accounts ? '<li><b>Trading:</b> check the accounts for the difference between profit and cash flow. Investments and bill payments can move cash before or after they affect profit.</li><li><b>Board reviews:</b> after Q4 and Q8, everyone earns a point for each target met: no serious incident in four quarters, £10m cash after imminent supplier bills, and £8m trading profit over the period.</li>' :
          '<li><b>Trading:</b> each quarter the company earns half its order book in £m and pays £' + s.fixed + 'm of fixed costs.</li><li><b>Board reviews</b> after quarters ' + s.review.quarters.join(' and ') + ' pay every director 1 point for each target met: no incident in four quarters, cash of £' + s.review.cash + 'm or more, ' + s.review.orders + ' orders or more.</li>') +
        '<li><b>Your score</b> is a share of company value, plus bonuses and integrity, minus penalties. Company value combines cash and orders' + (s.co.accounts ? ', plus the rig’s book value and minus supplier bills due' : '') + '.</li></ul></details>';
    },
    play(s, d) {
      const m = s.me, it = s.item;
      const phase = '<p class="k-phase">Quarter ' + s.quarter + ' of ' + s.quarters + ' · ' + (s.phase === 'brief' ? '1. Read &amp; share' : '2. Vote &amp; budget') + '</p>';
      const secret = '<div class="k-secret"><h3>Your private report</h3>' + (m.report.source ? '<p class="soft">From the ' + esc(m.report.source) + '’s office</p>' : '') + '<p>' + esc(m.report.text) + '</p></div>';
      const optionDetails = details('option-details', 'Risks and other bonuses', it.options.map((o) => '<div class="k-opt"><b>' + o.key + '. ' + esc(o.label) + '</b>' + facts(s, o, m.bonusIf[o.key]) + '</div>').join(''));
      if (s.phase === 'brief') {
        const best = it.options.reduce((a, b) => m.bonusIf[a.key] >= m.bonusIf[b.key] ? a : b);
        return phase + '<h1>' + esc(it.title) + '</h1><p>' + esc(it.story) + '</p>' + secret +
        (m.bonusIf[best.key] ? '<p class="k-phase">You earn +' + m.bonusIf[best.key] + ' if the board picks “' + esc(best.label) + '”.</p>' : '') +
        details('brief-options', 'Options and bonuses', it.options.map((o) => '<div class="k-opt"><b>' + o.key + '. ' + esc(o.label) + '</b>' + facts(s, o, m.bonusIf[o.key]) + '</div>').join('')) +
        '<div class="card"><h3>Share your report?</h3>' + choice('table', true, 'Share with the board', m.report.material ? '+' + pts(m.rules.tablePoints) + ' for speaking up.' : 'Shows your report on the big screen.', d) +
        choice('table', false, 'Keep it private', m.report.material ? 'If the winning option ignores your warning, you lose ' + pts(m.rules.conceal) + (s.co.accounts ? ' and its bonus.' : '.') : '', d) + '</div>';
      }
      if (s.phase === 'vote') { const g = s.gauges, c = s.co, others = s.tabledReports.filter((r) => r.pid !== m.id);
        const chipChoice = (k) => choice('chip', k, esc(g[k].chip), esc(g[k].name) + ' −1 · ' + c.bands[k] + ' now', d);
        return phase + '<h1>Vote</h1><p>' + esc(it.title) + '</p>' +
          details('shared-reports', 'Board reports · ' + others.length + ' shared', others.map((r) => '<p class="k-report"><b>' + esc(r.roleName) + '</b> ' + esc(r.text) + '</p>').join('') + secret) +
          '<div class="card"><h3>Pick an option</h3>' + it.options.map((o) => choice('vote', o.key, o.key + '. ' + esc(o.label), shortOption(s, o), d)).join('') +
          '<p class="soft" style="margin-top:.5rem">' + (s.chair === m.id ? 'Your vote breaks a tie you are part of.' : esc(name(s, s.chair)) + ' chairs the vote.') + '</p></div>' +
          '<div class="card"><h3>Allocate your £1m budget</h3><p class="soft" style="margin-bottom:.5rem">' + checkText(s) + '</p>' + Object.keys(g).map(chipChoice).join('') +
          choice('chip', 'reserve', 'Keep the cash', 'Spend £1m less. No risk reduction.', d) + '</div>' + optionDetails; }
      if (s.phase === 'result') { const r = s.result, got = r.bonuses.find((b) => b.pid === m.id), hit = r.incidents.flatMap((i) => i.inquiry.filter((q) => q.pid === m.id));
        return '<h1>Decided</h1><div class="card"><h3>' + esc(r.label) + '</h3><p>' + votesText(s, r) + '.</p><div class="lines" style="margin-top:.5rem"><div class="ln"><span>Your bonus from this vote</span><b>' + (got ? '+' + got.n : 0) + '</b></div>' + (r.review ? '<div class="ln"><span>' + esc(r.review.title) + '</span><b>+' + r.review.points + '</b></div>' : '') + '</div></div>' + changes(s) + finances(s) + review(r.review) +
          r.incidents.map((i) => '<div class="card risk"><h3>' + esc(i.title) + '</h3><p>' + esc(i.gauge) + ' was too high. The company pays ' + money(i.cash) + ' and loses ' + i.orders + ' orders.</p></div>').join('') + (hit.length ? '<div class="card risk"><h3>The inquiry names you</h3>' + hit.map((q) => '<p>You held back a report on "' + esc(q.title) + '"' + forfeiture(q) + '. −' + m.rules.conceal + ' points.</p>').join('') + '</div>' : '') +
          (r.lost ? '<div class="card risk"><h3>The company has failed</h3><p>' + esc(r.lost) + '</p></div>' : ''); }
      const f = s.final;
      if (f.endedEarly && !s.history.length) return noResult;
      const x = f.scores.find((q) => q.pid === m.id), rank = f.scores.findIndex((q) => q.pid === m.id) + 1;
      return '<h1>' + (f.lost ? 'Company failed' : f.winner === m.id ? 'You win' : 'Final score') + '</h1>' + (f.endedEarly ? '<p>' + earlyResult(s) + '</p>' : '') + '<div class="card"><div class="lines"><div class="ln"><span>Your share of company value</span><b>' + x.share + '</b></div><div class="ln"><span>Bonuses from votes</span><b>' + x.bonus + '</b></div><div class="ln"><span>Board review bonuses</span><b>' + x.team + '</b></div><div class="ln"><span>Year-end bonus</span><b>' + x.end + '</b></div><div class="ln"><span>Integrity</span><b>' + x.integrity + '</b></div><div class="ln"><span>Penalties for hidden reports</span><b>' + (x.penalty ? '−' + x.penalty : 0) + '</b></div>' +
        '<div class="ln total"><span>Score, ' + rank + (['st', 'nd', 'rd'][rank - 1] || 'th') + ' of ' + f.scores.length + '</span><span>' + x.total + '</span></div></div></div>' + (f.lost ? '<div class="card flat"><p>' + esc(f.lost) + ' Nobody wins when the company fails.</p></div>' : '') +
        (f.audit.some((q) => q.pid === m.id) ? '<div class="card risk"><h3>The year-end audit names you</h3>' + f.audit.filter((q) => q.pid === m.id).map((q) => '<p>You held back a report on "' + esc(q.title) + '"' + forfeiture(q) + '.</p>').join('') + '</div>' : '');
    },
  });
})();
