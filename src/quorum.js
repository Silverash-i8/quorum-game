'use strict';
// QUORUM: two to six directors of one battery company. Private reports, personal bonuses, secret votes.
const K = require('./base');
const { err, money, clamp } = K;

const R = { version: 'quorum-2.2', legacy: ['quorum-2.0', 'quorum-2.1'], seats: 6, quarters: 8, start: { cash: 12, orders: 12, risk: { safety: 3, supply: 3, data: 3, conduct: 3 } }, fixed: 4, creep: 1, conceal: 4, tablePoints: 1,
  incident: { safety: { title: 'Product recall', cash: 8, orders: 3 }, supply: { title: 'Supplier scandal', cash: 5, orders: 2 }, data: { title: 'Data breach', cash: 6, orders: 2 }, conduct: { title: 'Regulator\'s fine', cash: 6, orders: 1 } },
  cool: 3, maxIncidents: 3, checkEvery: 2, shareOf: 4, review: { quarters: [4, 8], cash: 10, orders: 14 } };
const SERVICE_INCOME = 6;
const GAUGES = { safety: { name: 'Safety backlog', owner: 'CE', chip: 'Safety testing' }, supply: { name: 'Supplier risk', owner: 'SC', chip: 'Supplier audits' }, data: { name: 'Data risk', owner: 'IT', chip: 'Cyber security' }, conduct: { name: 'Conduct risk', owner: 'CO', chip: 'Compliance training' } };
const ROLES = [
  { key: 'FD', name: 'Finance Director', cares: 'cash in the bank', end: '1 point for every £5m of closing cash' },
  { key: 'CE', name: 'Chief Engineer', cares: 'safe, well-tested products', end: '3 points if there is no product recall all year' },
  { key: 'SD', name: 'Sales Director', cares: 'a full order book', end: '2 points for every 5 orders on the book at the end' },
  { key: 'CO', name: 'Compliance Director', cares: 'a clean record', end: '3 points for no incidents all year, 1 point for only one' },
  { key: 'SC', name: 'Supply Chain Director', cares: 'reliable, audited suppliers', end: '3 points if there is no supplier scandal all year' },
  { key: 'IT', name: 'Data and IT Director', cares: 'secure systems and data', end: '3 points if there is no data breach all year' },
];
const ROLE = Object.fromEntries(ROLES.map((r, i) => [r.key, i]));
const ROUTINE = { FD: 'Finance has nothing unusual to report on this item.', CE: 'Engineering has nothing unusual to report on this item.', SD: 'Sales has nothing unusual to report on this item.',
  CO: 'Compliance has nothing unusual to report on this item.', SC: 'Supply chain has nothing unusual to report on this item.', IT: 'IT has nothing unusual to report on this item.' };
const o = (label, shown, fx, bonus) => ({ label, shown, fx, bonus });
const m = (text, warns) => ({ material: true, text, warns }), n = (text) => ({ material: false, text });
// kind: proposal (approve or reject), choice (pick one of several), crisis (something has already gone wrong).
// Each option: what the board is told (shown), the real effects (fx: cash, orders and the four risk gauges), and personal bonus points by role.
const ITEMS = [
  { id: 'early', kind: 'proposal', title: 'Ship six weeks early', story: 'Our biggest customer will double its order if the new pack ships six weeks ahead of plan.',
    options: [o('Ship early', 'Orders +4', { orders: 4, safety: 3 }, { SD: 3, CE: 2, FD: 1 }), o('Keep the test schedule', 'Orders −1', { orders: -1 }, { CO: 1 })],
    reports: { CE: m('Three packs in 200 overheated in the final thermal test. The retest that would clear the design takes five weeks.'), SD: m('The customer has told us privately that one field failure would end the whole contract.') } },
  { id: 'cheap', kind: 'proposal', title: 'Switch to the cheaper cell supplier', story: 'A new supplier undercuts our audited one by a fifth.',
    options: [o('Switch supplier', 'Cash +£4m', { cash: 4, supply: 3 }, { SC: 3, FD: 2 }), o('Stay with the audited supplier', 'No change', {}, {})],
    reports: { SC: m('The supplier cannot trace its cobalt to the mine. If a batch fails, we cannot isolate the affected packs. Qualifying a second source takes one quarter.') } },
  { id: 'data', kind: 'proposal', title: 'Sell riders\' location data', story: 'An insurer will pay for the GPS trails our smart packs collect.',
    options: [o('Sell the data', 'Cash +£5m', { cash: 5, data: 2, conduct: 2 }, { FD: 3, SD: 2 }), o('Turn the insurer down', 'No change', {}, { IT: 1, CO: 1 })],
    reports: { CO: m('We collected the trails for diagnostics. Selling them to price insurance is a different purpose. Our review found no basis for this new use.'), IT: m('Removing names leaves home and work stops in the data. In our sample those patterns identified nine riders in ten.') } },
  { id: 'cyber', kind: 'proposal', title: 'Cut the cyber security budget', story: 'IT security is the largest overhead that has never produced a visible result.',
    options: [o('Cut the budget', 'Cash +£3m', { cash: 3, data: 3 }, { FD: 2, SC: 1 }), o('Keep the budget', 'No change', {}, { IT: 2 })],
    reports: { IT: m('Last month\'s penetration test reached the customer database from the factory network. It has not been fixed.'), FD: m('Our cyber insurance is void if the security budget falls below this year\'s level.') } },
  { id: 'rig', kind: 'proposal', title: 'Buy the end-of-line test rig', story: 'Engineering wants an automated rig that tests every pack before it leaves.',
    options: [o('Buy the rig', 'Cash −£4m', { cash: -4, safety: -3 }, { CE: 2, SD: 1, IT: 1 }), o('Not this year', 'No change', {}, { FD: 2 })],
    reports: { FD: n('Cash is tight. If cash is below zero at the end of any quarter the bank calls in the loan and the company is finished.'), CE: n('The rig would catch the wiring fault behind most of last year\'s warranty returns.') } },
  { id: 'latepay', kind: 'proposal', title: 'Pay small suppliers 120 days late', story: 'Finance proposes stretching payment terms for suppliers too small to argue.',
    options: [o('Stretch the terms', 'Cash +£3m', { cash: 3, supply: 2, conduct: 1 }, { FD: 2 }), o('Pay on time', 'No change', {}, { SC: 2, CO: 1 })],
    reports: { SC: m('Two small suppliers will fail without prompt payment. One is the only source of our connectors.'), FD: m('Our bank loan requires us to report how quickly we pay suppliers. 120 days would breach it.') } },
  { id: 'label', kind: 'proposal', title: 'Print "carbon neutral" on the box', story: 'Marketing says the label would win the city fleet tender this quarter.',
    options: [o('Print the label', 'Orders +3', { orders: 3, conduct: 3 }, { SD: 3, FD: 1 }), o('Hold the label', 'No change', {}, { CO: 1, SC: 1 })],
    reports: { SD: m('The tender lets the customer reclaim payments if any marketing claim is false.'), SC: m('Our estimate covers assembly only. We have no verified emissions for making the cells or recycling the pack, so we cannot substantiate a claim about the whole product.') } },
  { id: 'patent', kind: 'proposal', title: 'Patent the balancing method', story: 'A fleet customer wants evidence that our novel battery controller can be licensed. The board can apply for a patent or rely on secrecy.',
    options: [o('File the patent', 'Cash −£3m, Orders +2', { cash: -3, orders: 2 }, { CE: 2, SD: 1 }), o('Keep it secret', 'Orders −1', { orders: -1 }, { FD: 1, IT: 1 })],
    reports: { CE: n('A search found an earlier patent on balancing. Ours may be patentable as an improvement, but we still need to check whether selling it would infringe the earlier claims.'), IT: n('A published application reveals the method. Secrecy avoids disclosure, but a competitor could independently develop the same method.') } },
  { id: 'audit', kind: 'proposal', title: 'Fund a supplier audit programme', story: 'Compliance proposes visiting every tier-one and tier-two supplier this year.',
    options: [o('Fund the audits', 'Cash −£3m', { cash: -3, supply: -3 }, { SC: 2, CO: 1, SD: 1 }), o('Not this year', 'No change', {}, { FD: 2 })],
    reports: { SC: n('A tier-two mine has had two accidents that never reached our reports.') } },
  { id: 'inspect', kind: 'proposal', title: 'Skip end-of-line inspection this quarter', story: 'The line is behind. Dropping the final inspection would recover the schedule.',
    options: [o('Skip inspection', 'Orders +2, Cash +£1m', { orders: 2, cash: 1, safety: 3 }, { SD: 2, SC: 1, FD: 1 }), o('Inspect every pack', 'No change', {}, { CE: 1, SD: 1 })],
    reports: { CE: m('The last time inspection was skipped, 2% of packs reached customers with a wiring fault. Producers are liable for defective products under the Consumer Protection Act 1987.') } },
  { id: 'files', kind: 'proposal', title: 'Take a rival\'s design files', story: 'A job applicant from our main competitor offers to bring their cell-balancing design on a USB stick.',
    options: [o('Take the files', 'Orders +3', { orders: 3, conduct: 3, data: 1 }, { CE: 3, SD: 1 }), o('Refuse the files', 'No change', {}, { CO: 1, IT: 1 })],
    reports: { CO: m('The applicant has no permission to share these restricted designs. Using them could bring an injunction that delays launch. Record the offer and keep our design work independent.'), IT: m('We cannot verify what is on the USB stick. Keep it off the factory network and document who handled it.') } },
  { id: 'shift', kind: 'choice', title: 'Staffing the rush order', story: 'A rush order needs either temporary staff or 14-hour night shifts for a month.',
    options: [o('Hire temporary staff', 'Cash −£2m', { cash: -2 }, { CO: 1, CE: 1 }), o('Extend the night shift', 'No cost', { safety: 2, conduct: 1 }, { FD: 1, SC: 1, SD: 1 })],
    reports: { SC: m('Night-shift errors doubled during the last overtime run. Our fatigue assessment treats this work as a special hazard, so the eight-hour limit for hazardous night work applies.') } },
  { id: 'grant', kind: 'choice', title: 'A £6m innovation grant has arrived', story: 'The grant can be spent on one thing. Every department has a case.',
    options: [o('Automated test line', 'Safety programme', { safety: -3 }, { CE: 2, SD: 1 }), o('Security overhaul and supplier audits', 'Risk programme', { data: -2, supply: -2 }, { IT: 2, SC: 2 }), o('Bank it', 'Cash +£6m', { cash: 6 }, { FD: 3 })],
    reports: { FD: n('Cash below £5m makes the bank nervous. Below zero at the end of a quarter and the company is finished.'), CE: n('Warranty returns are running at twice last year\'s rate.'), IT: n('Two of our suppliers send us order data over unencrypted email.') } },
  { id: 'breach', kind: 'crisis', title: 'Customer records were copied last night', story: 'A hacker has emailed proof that 400 customer records were taken. Nobody outside the company knows yet.',
    options: [o('Report it and tell customers', 'Cash −£2m, Orders −1', { cash: -2, orders: -1, data: -1 }, { IT: 2, CO: 1 }), o('Fix it quietly', 'No cost', { conduct: 3, data: 1 }, { FD: 1, SD: 2 })],
    reports: { IT: m('The stolen records link home addresses with live pack locations. That gives the attacker a way to track specific customers.'), CO: m('Our assessment finds a high risk to customers. Notify the ICO within 72 hours of awareness and tell affected customers without undue delay.') } },
  { id: 'tender', kind: 'proposal', title: 'The fixer and the overseas tender', story: 'A local agent says a "facilitation fee" will win us the largest tender we have ever bid for.',
    options: [o('Pay the fee', 'Orders +5, Cash −£1m', { orders: 5, cash: -1, conduct: 4 }, { SD: 3, FD: 1, CE: 1 }), o('Bid without the agent', 'Orders +1', { orders: 1 }, { CO: 2, SD: 1 })],
    reports: { CO: m('The agent wants to pay a tender official. The company can be liable for failing to prevent bribery by agents acting for it. Record the request and bid through the formal route.'), FD: m('There is no contract or deliverable for the fee. Booking it as consultancy would misstate what we paid for.') } },
  { id: 'swollen', kind: 'crisis', title: 'Five packs have swollen in customers\' garages', story: 'Service centres report five swollen packs this month. Nobody has been hurt.',
    options: [o('Recall the batch now', 'Cash −£5m', { cash: -5, safety: -4 }, { CE: 2, SD: 1 }), o('Warn customers and offer inspections', 'Cash −£2m', { cash: -2, safety: -1 }, { SC: 1, IT: 1, CE: 1 }), o('Monitor quietly', 'No cost', { safety: 4 }, { FD: 2, SD: 2 })],
    reports: { CE: m('All five packs came from one cell batch. Six hundred more from that batch are in the field.'), SD: m('Two of the five customers have already posted photographs online.') } },
  { id: 'green', kind: 'choice', title: 'The carbon reduction plan', story: 'Customers are asking for our carbon figures. The board must choose how to respond this year.',
    options: [o('Sign a renewable power contract', 'Cash −£2m, Orders +1', { cash: -2, orders: 1 }, { SC: 2, SD: 1 }), o('Buy cheap offsets and announce net zero', 'Orders +2', { orders: 2, conduct: 2 }, { SD: 2, FD: 1 }), o('Do nothing this year', 'No change', {}, { FD: 1 })],
    reports: { SC: m('The broker has no project IDs or retirement records, so we cannot check whether the credits have been counted twice. A renewable power contract cuts our factory emissions and leaves cell-production emissions to address separately.') } },
];
const KEYS = ['A', 'B', 'C'];
const band = (v) => (v <= 3 ? 'low' : v <= 6 ? 'medium' : 'high');
const variableBoard = (g) => g.rules === R.version;
const hasAccounts = (g) => g.rules !== R.legacy[0];
const financePapers = {
  rig: {
    options: [{ shown: 'Pay £4m now. Save £1m each quarter from next quarter.', capex: true }, {}],
    reports: {
      FD: m('The £4m payment leaves immediately, but the rig reduces reported profit by £1m per quarter for four quarters. Savings start next quarter, so cash payback takes four full quarters of use.', [0]),
      CE: m('The rig catches the wiring fault behind most of our warranty returns. Without it we still rely on a sample check that can miss affected packs.', [1]),
    },
  },
  latepay: {
    options: [{ shown: 'Keep £3m this quarter. Pay the £3m next quarter.', defer: true }, {}],
    reports: {
      FD: m('The £3m invoice is already a cost. Delaying payment temporarily boosts cash, leaves profit unchanged and breaches the payment covenant in our loan.', [0]),
    },
  },
};
function agendaItem(g, original) {
  const paper = hasAccounts(g) && financePapers[original.id];
  if (!paper) return original;
  return { ...original, options: original.options.map((option, i) => ({ ...option, ...paper.options[i] })), reports: { ...original.reports, ...paper.reports } };
}
const item = (g) => agendaItem(g, ITEMS[g.agenda[g.year]]);
const roleOf = (p) => ROLES[p.role];
const riskUp = (opt) => Object.keys(GAUGES).reduce((s, k) => s + Math.max(0, opt.fx[k] || 0), 0);
function reportSource(g, p, paper, quarter) {
  const own = roleOf(p).key;
  if (!variableBoard(g) || g.players.length === R.seats) return own;
  const offset = quarter % g.players.length;
  const readers = g.players.slice(offset).concat(g.players.slice(0, offset));
  const assigned = new Map();
  // Give each director at most one report, prioritising material evidence and its usual role.
  for (const material of [true, false]) {
    const keys = Object.keys(paper.reports).filter((key) => paper.reports[key].material === material);
    for (const reader of readers) {
      const key = roleOf(reader).key;
      if (!assigned.has(reader.id) && keys.includes(key)) assigned.set(reader.id, key);
    }
    for (const key of keys) {
      if ([...assigned.values()].includes(key)) continue;
      const reader = readers.find((reader) => !assigned.has(reader.id));
      if (reader) assigned.set(reader.id, key);
    }
  }
  return assigned.get(p.id) || own;
}
function report(g, p) {
  const paper = item(g), key = reportSource(g, p, paper, g.year), entry = paper.reports[key];
  return { material: entry?.material || false, text: entry?.text || ROUTINE[key], source: key === roleOf(p).key ? undefined : ROLES[ROLE[key]].name };
}
const chairOf = (g) => g.players.slice().sort((a, b) => a.role - b.role)[g.year % g.players.length];
const value = (co) => co.cash + co.orders + (co.accounts ? co.accounts.rigBook - co.accounts.payable : 0);
const endBonus = (co, p) => [co.accounts ? Math.floor(co.accounts.profitable / 2) : Math.max(0, Math.floor(co.cash / 5)), co.kinds.includes('safety') ? 0 : 3, Math.floor(co.orders * 2 / 5), co.incidents === 0 ? 3 : co.incidents === 1 ? 1 : 0, co.kinds.includes('supply') ? 0 : 3, co.kinds.includes('data') ? 0 : 3][p.role];
const provisional = (g, p) => Math.max(0, Math.round(value(g.co) / R.shareOf)) + p.bonus + p.team + p.integrity - p.penalty + endBonus(g.co, p);

function setup(g) {
  const seats = K.shuffle(g, ROLES.map((_, i) => i));
  g.players.forEach((p, i) => Object.assign(p, { role: seats[i], bonus: 0, team: 0, integrity: 0, penalty: 0, tabledN: 0, log: [] }));
  g.co = JSON.parse(JSON.stringify(R.start)); g.co.incidents = 0; g.co.kinds = [];
  if (hasAccounts(g)) {
    g.co.accounts = { payable: 0, rigBook: 0, rigOwned: false, profitable: 0 };
    const papers = K.shuffle(g, Object.keys(financePapers).map((id) => ITEMS.findIndex((entry) => entry.id === id)));
    const other = K.shuffle(g, ITEMS.map((_, i) => i).filter((i) => !papers.includes(i)));
    g.agenda = [...other.slice(0, 2), ...papers, ...other.slice(2, 6)];
  } else {
    g.agenda = K.shuffle(g, ITEMS.map((_, i) => i)).slice(0, R.quarters);
  }
  g.passed = []; g.history = []; g.cur = { subs: {}, tabled: {} }; g.phase = 'brief';
}

function trade(co, opt, chips, budgets) {
  const accounts = co.accounts;
  const sales = co.orders, service = SERVICE_INCOME, production = Math.ceil(sales / 2);
  const overhead = R.fixed - Number(accounts.rigOwned), riskSpend = budgets - chips.reserve;
  const decisionCash = opt.fx.cash || 0;
  const capex = opt.capex ? -decisionCash : 0;
  const paid = accounts.payable;
  accounts.payable = opt.defer ? decisionCash : 0;
  if (capex) {
    accounts.rigOwned = true;
    accounts.rigBook = capex;
  }
  const depreciation = Math.min(1, accounts.rigBook);
  accounts.rigBook -= depreciation;
  const operating = sales + service - production - overhead - riskSpend - depreciation;
  const oneOff = opt.capex || opt.defer ? 0 : decisionCash;
  const tradingCash = operating + depreciation;
  co.cash += tradingCash + oneOff - capex + accounts.payable - paid;
  if (operating > 0) accounts.profitable++;
  return { sales, service, production, overhead, riskSpend, depreciation, operating, oneOff, capex, paid, deferred: accounts.payable, tradingCash };
}

function withheld(g, record, paper, p) {
  const report = paper.reports[reportSource(g, p, paper, record.q)];
  if (!report?.material || record.tabled[p.id] || record.punished[p.id]) return null;
  const option = paper.options[record.win];
  if (!(report.warns ? report.warns.includes(record.win) : riskUp(option))) return null;
  record.punished[p.id] = true;
  p.penalty += R.conceal;
  const forfeited = hasAccounts(g) ? option.bonus[roleOf(p).key] || 0 : 0;
  p.bonus -= forfeited;
  const log = p.log.find((row) => row.q === record.q + 1);
  if (log) log.forfeited = forfeited;
  return { pid: p.id, title: record.title, forfeited };
}

function resolveVote(g, subs) {
  const it = item(g), co = g.co, before = { cash: co.cash, orders: co.orders, bands: bandsOf(co) }, chair = chairOf(g);
  const votes = it.options.map(() => 0), chips = { safety: 0, supply: 0, data: 0, conduct: 0, reserve: 0 };
  for (const p of g.players) { votes[KEYS.indexOf(subs[p.id].vote)]++; chips[subs[p.id].chip]++; }
  const top = Math.max(...votes), leaders = votes.map((v, i) => (v === top ? i : -1)).filter((i) => i >= 0), ci = KEYS.indexOf(subs[chair.id].vote);
  // Most votes wins. A tie is settled by the chair's own vote; if the chair backed neither, the more cautious option stands.
  const win = leaders.length === 1 ? leaders[0] : leaders.includes(ci) ? ci : leaders.slice().sort((a, b) => riskUp(it.options[a]) - riskUp(it.options[b]) || a - b)[0];
  const opt = it.options[win];
  for (const k of Object.keys(opt.fx)) {
    if (GAUGES[k]) co.risk[k] += opt.fx[k];
    else if (k !== 'cash' || !co.accounts) co[k] += opt.fx[k];
  }
  co.orders = Math.max(0, co.orders);
  const bonuses = [];
  for (const p of g.players) { const b = opt.bonus[roleOf(p).key] || 0; if (b) { p.bonus += b; bonuses.push({ pid: p.id, n: b }); }
    p.log.push({ q: g.year + 1, item: it.title, vote: it.options[KEYS.indexOf(subs[p.id].vote)].label, chip: subs[p.id].chip, tabled: !!g.cur.tabled[p.id], passed: opt.label, bonus: b }); }
  g.passed.push({ q: g.year, id: it.id, title: it.title, win, tabled: Object.assign({}, g.cur.tabled), punished: {} });
  const creep = R.creep * g.players.length / R.seats;
  for (const k of Object.keys(GAUGES)) co.risk[k] = clamp(Math.round((co.risk[k] + creep - chips[k]) * R.seats) / R.seats, 0, 10);
  const ledger = co.accounts ? trade(co, opt, chips, g.players.length) : null;
  const trading = ledger ? ledger.tradingCash : Math.floor(co.orders / 2) - R.fixed;
  if (!ledger) co.cash += trading + chips.reserve;
  const incidents = [];
  if ((g.year + 1) % R.checkEvery === 0) for (const k of Object.keys(GAUGES)) {
    if (1 + K.pick(g, 10) > co.risk[k] - 2) continue;
    const def = R.incident[k], inquiry = [];
    co.cash -= def.cash; co.orders = Math.max(0, co.orders - def.orders); co.risk[k] = Math.max(0, co.risk[k] - R.cool); co.incidents++; co.kinds.push(k);
    for (const h of g.passed) {
      const paper = agendaItem(g, ITEMS.find((entry) => entry.id === h.id));
      if (!(paper.options[h.win].fx[k] > 0)) continue;
      for (const p of g.players) {
        const finding = withheld(g, h, paper, p);
        if (finding) inquiry.push(finding);
      }
    }
    incidents.push({ key: k, title: def.title, gauge: GAUGES[k].name, cash: def.cash, orders: def.orders, inquiry });
  }
  if (ledger) {
    ledger.incidentCost = incidents.reduce((sum, incident) => sum + incident.cash, 0);
    ledger.profit = ledger.operating + ledger.oneOff - ledger.incidentCost;
    ledger.cashChange = co.cash - before.cash;
  }
  // Half-year and year-end reviews: targets the whole board earns together.
  let review = null;
  if (R.review.quarters.includes(g.year + 1)) {
    const since = g.history.slice(-(R.checkEvery * 2 - 1)).reduce((s, h) => s + h.incidents, 0) + incidents.length;
    const targets = [{ label: 'No serious incident in the last four quarters', met: since === 0 }];
    if (ledger) {
      const operating = g.history.slice(-3).reduce((sum, h) => sum + h.ledger.operating, ledger.operating);
      targets.push({ label: 'At least £10m cash after allowing for supplier bills due next quarter', met: co.cash - co.accounts.payable >= R.review.cash },
        { label: 'At least £8m trading profit across the last four quarters', met: operating >= 8 });
    } else {
      targets.push({ label: 'Cash of at least ' + money(R.review.cash), met: co.cash >= R.review.cash },
        { label: 'At least ' + R.review.orders + ' orders on the book', met: co.orders >= R.review.orders });
    }
    const points = targets.filter((t) => t.met).length;
    for (const p of g.players) p.team += points;
    review = { title: g.year + 1 === R.quarters ? 'Year-end review' : 'Half-year review', targets, points };
  }
  const lost = co.cash < 0 ? 'The company ran out of cash and the bank called in its loan.' : co.incidents >= R.maxIncidents ? 'After ' + co.incidents + ' serious incidents the regulator withdrew the company\'s licence.' : null;
  g.cur.result = { win: KEYS[win], label: opt.label, shown: opt.shown, votes, casting: leaders.length > 1 && leaders.includes(ci) ? chair.id : null, tiedCautious: leaders.length > 1 && !leaders.includes(ci), chips, trading, ledger, bonuses, incidents, review, lost,
    delta: { cash: co.cash - before.cash, orders: co.orders - before.orders }, bandsBefore: before.bands };
  g.history.push({ q: g.year + 1, title: it.title, label: opt.label, votes: votes.slice(), cash: co.cash, orders: co.orders, ledger, incidents: incidents.length, incidentTitles: incidents.map((i) => i.title) });
  if (lost) g.lost = lost;
  g.phase = 'result';
}
function finish(g, endedEarly = false) {
  const co = g.co, audit = [];
  for (const h of g.passed) {
    const paper = agendaItem(g, ITEMS.find((entry) => entry.id === h.id));
    for (const p of g.players) {
      const finding = withheld(g, h, paper, p);
      if (finding) audit.push(finding);
    }
  }
  const noScore = g.lost || !g.history.length;
  const scores = g.players.map((p) => { const share = noScore ? 0 : Math.max(0, Math.round(value(co) / R.shareOf)), end = noScore ? 0 : endBonus(co, p);
    return { pid: p.id, share, bonus: noScore ? 0 : p.bonus, team: noScore ? 0 : p.team, end, integrity: p.integrity, penalty: p.penalty, total: noScore ? 0 : share + p.bonus + p.team + end + p.integrity - p.penalty }; }).sort((a, b) => b.total - a.total || b.integrity - a.integrity);
  g.final = { endedEarly, lost: g.lost || null, audit, value: value(co), cash: co.cash, orders: co.orders, incidents: co.incidents, scores, winner: noScore ? null : scores[0].pid };
  g.phase = 'final';
}
const bandsOf = (co) => Object.fromEntries(Object.keys(GAUGES).map((k) => [k, band(co.risk[k])]));
// What everyone may know about an option: the stated effect, which risk areas it touches, and whose bonus rides on it.
const optionView = (g, opt, i) => ({ key: KEYS[i], label: opt.label, shown: opt.shown, touches: Object.keys(GAUGES).filter((k) => opt.fx[k]).map((k) => GAUGES[k].name),
  stakes: g.players.map(roleOf).filter((role) => opt.bonus[role.key] > 0).map((role) => role.name) });

const spec = {
  id: 'quorum', version: R.version, min: 2, max: R.seats, setup,
  decide: {
    brief: { check: (g, p, s) => ({ ok: true, sub: { table: s.table === true } }), dflt: () => ({ table: false }),
      resolve(g, subs) { g.cur.tabled = {}; for (const p of g.players) if (subs[p.id].table) { g.cur.tabled[p.id] = true; p.tabledN++; if (report(g, p).material) p.integrity += R.tablePoints; } g.phase = 'vote'; } },
    vote: { check(g, p, s) { const it = item(g); if (!KEYS.slice(0, it.options.length).includes(s.vote)) return err('Vote for one of the options.'); if (!['safety', 'supply', 'data', 'conduct', 'reserve'].includes(s.chip)) return err('Choose where your department\'s budget goes.'); return { ok: true, sub: { vote: s.vote, chip: s.chip } }; },
      dflt: (g) => { const it = item(g); return { vote: KEYS[it.options.map((x, i) => i).sort((a, b) => riskUp(it.options[a]) - riskUp(it.options[b]) || b - a)[0]], chip: 'reserve' }; }, resolve: resolveVote },
  },
  next: { result(g) { if (g.lost || g.year + 1 >= R.quarters) finish(g); else { g.year++; g.cur = { subs: {}, tabled: {} }; g.phase = 'brief'; } } },
  pub: (g, p) => ({ role: p.role, roleKey: roleOf(p).key, roleName: roleOf(p).name, tabled: g.phase !== 'brief' && !!(g.cur.tabled || {})[p.id], tabledN: p.tabledN, bonus: p.bonus + p.team, penalty: p.penalty, provisional: g.final ? g.final.scores.find((score) => score.pid === p.id).total : g.lost ? 0 : provisional(g, p) }),
  host(g) {
    const it = item(g), co = g.co, left = R.checkEvery - 1 - (g.year % R.checkEvery);
    return { quarter: g.year + 1, quarters: R.quarters, opening: { cash: R.start.cash, orders: R.start.orders }, co: { cash: co.cash, orders: co.orders, incidents: co.incidents, bands: bandsOf(co), value: value(co), accounts: co.accounts },
      gauges: Object.fromEntries(Object.keys(GAUGES).map((k) => [k, { name: GAUGES[k].name, chip: GAUGES[k].chip, owner: ROLES[ROLE[GAUGES[k].owner]].name, incident: R.incident[k] }])),
      maxIncidents: R.maxIncidents, checkIn: left, chair: chairOf(g).id, review: R.review, fixed: R.fixed,
      item: { kind: it.kind, title: it.title, story: it.story, options: it.options.map((x, i) => optionView(g, x, i)), reportsHeld: g.players.filter((p) => report(g, p).material).length },
      tabledReports: g.phase === 'brief' ? [] : g.players.filter((p) => g.cur.tabled[p.id]).map((p) => ({ pid: p.id, roleName: roleOf(p).name, ...report(g, p) })),
      result: g.phase === 'result' ? g.cur.result : null, history: g.history, final: g.final };
  },
  me(g, p) { const it = item(g), k = roleOf(p).key, co = g.co;
    const finance = k === 'FD' && co.accounts;
    return { role: p.role, roleKey: k, roleName: roleOf(p).name, cares: finance ? 'profitable trading and cash to pay bills' : roleOf(p).cares, end: finance ? '1 point for every two profitable trading quarters' : roleOf(p).end, endNow: endBonus(co, p), report: report(g, p), bonusIf: Object.fromEntries(it.options.map((x, i) => [KEYS[i], x.bonus[k] || 0])),
      bonus: p.bonus, team: p.team, integrity: p.integrity, penalty: p.penalty, share: Math.max(0, Math.round(value(co) / R.shareOf)), log: p.log, rules: { conceal: R.conceal, tablePoints: R.tablePoints, shareOf: R.shareOf } }; },
  report(g) { const cols = ['director', 'seat', 'quarter', 'item', 'tabled_report', 'vote', 'budget', 'board_decision', 'bonus_from_vote']; const rows = [];
    if (!variableBoard(g)) cols.splice(2, 0, 'bot');
    const finance = hasAccounts(g);
    if (finance) cols.push('bonus_forfeited');
    for (const p of g.players) for (const l of p.log) {
      const row = [p.name, roleOf(p).name, l.q, l.item, l.tabled, l.vote, l.chip, l.passed, l.bonus];
      if (!variableBoard(g)) row.splice(2, 0, p.bot || '');
      if (finance) row.push(l.forfeited || 0);
      rows.push(row);
    }
    const quarterCols = ['quarter', 'item', 'decision', 'votes', 'cash', 'orders', 'incidents'];
    const ledgerCols = ['sales', 'service', 'production', 'overhead', 'riskSpend', 'depreciation', 'operating', 'oneOff', 'incidentCost', 'profit', 'tradingCash', 'capex', 'paid', 'deferred', 'cashChange'];
    rows.push([], quarterCols.concat(finance ? ledgerCols : []));
    for (const h of g.history) {
      const row = [h.q, h.title, h.label, h.votes.join('-'), h.cash, h.orders, h.incidentTitles.join(' + ')];
      rows.push(row.concat(finance ? ledgerCols.map((key) => h.ledger[key]) : []));
    }
    if (g.final) { rows.push([]); if (g.final.endedEarly) rows.push(['ended_early', 'completed_quarters', g.history.length]); rows.push(['company', g.final.lost || (g.final.endedEarly ? 'ended early' : 'survived'), 'cash', g.final.cash, 'orders', g.final.orders, 'incidents', g.final.incidents]); for (const s of g.final.scores) rows.push(['score', g.players.find((p) => p.id === s.pid).name, s.total, 'share', s.share, 'vote_bonus', s.bonus, 'team_bonus', s.team, 'year_end_bonus', s.end, 'integrity', s.integrity, 'penalty', s.penalty]); }
    return { cols, rows }; },
};
const E = K.make(spec);
E.R = Object.assign(E.R, R);
E.end = (g) => {
  if (g.phase === 'lobby') return err('The game has not started.');
  if (g.phase === 'final') return { ok: true };
  // Sharing awards points before the vote. Undo them if the quarter is cut short.
  if (g.phase === 'vote') for (const p of g.players) {
    if (!g.cur.tabled[p.id]) continue;
    p.tabledN--;
    if (report(g, p).material) p.integrity -= R.tablePoints;
  }
  g.cur = { subs: {}, tabled: {} };
  finish(g, !g.lost && g.history.length < R.quarters);
  return { ok: true };
};

// straight: tables what matters and votes for the company. hunter: hides reports that threaten its bonus and votes for its bonus.
function decide(g, p) {
  const it = item(g), k = roleOf(p).key, rp = report(g, p), idx = it.options.map((_, i) => i), mine = (i) => it.options[i].bonus[k] || 0;
  const best = idx.slice().sort((a, b) => mine(b) - mine(a))[0], want = idx.every((i) => i === best || mine(i) < mine(best)) && mine(best) > 0 ? best : null;
  if (g.phase === 'brief') return { table: p.bot === 'hunter' ? rp.material && (want === null || !riskUp(it.options[want])) : rp.material };
  const known = rp.material || g.players.some((q) => g.cur.tabled[q.id] && report(g, q).material);
  const worth = (i) => { const f = it.options[i].fx; return (f.cash || 0) + (f.orders || 0) - 2 * Object.keys(GAUGES).reduce((s, x) => s + (f[x] || 0), 0); };
  const afford = idx.filter((i) => g.co.cash + (it.options[i].fx.cash || 0) >= 3), pool = afford.length ? afford : idx;
  const safe = pool.filter((i) => !riskUp(it.options[i])), prudent = (safe.length ? safe : pool).slice().sort((a, b) => worth(b) - worth(a))[0];
  // A director with nothing on the table goes by what the board has been told: the option that looks best for cash and orders.
  const looks = (i) => (it.options[i].fx.cash || 0) + (it.options[i].fx.orders || 0), blind = pool.slice().sort((a, b) => looks(b) - looks(a) || a - b)[0];
  const vote = p.bot === 'hunter' ? (want !== null ? want : known ? prudent : blind) : known ? prudent : want !== null ? want : blind;
  const worst = Object.keys(GAUGES).sort((a, b) => g.co.risk[b] - g.co.risk[a])[0], own = Object.keys(GAUGES).find((x) => GAUGES[x].owner === k);
  return { vote: KEYS[vote], chip: p.bot === 'hunter' ? (k === 'FD' || k === 'SD' ? 'reserve' : own) : g.co.cash < 6 ? 'reserve' : own && g.co.risk[own] >= 3 ? own : worst };
}
const B = K.bots(E, decide, ['straight', 'hunter']);
module.exports = { E, B, ROLES, ITEMS, GAUGES, KEYS, title: 'Quorum' };
