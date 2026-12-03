// Token Radar's dashboard. It reads window.RADAR (written beside dashboard/ by
// main.ts) and renders the ranked board, a filterable table, a per-protocol
// detail drawer with the model's own inputs and the protocol's farm plan, a
// live-token view kept apart from the board, and the method behind the numbers.
// No network: every byte it shows is in data.js.
//
// The page recomputes every row from the snapshot figures (impliedOf) and
// re-derives every farm plan (farmSteps) with the same arithmetic main.ts
// writes to board.json, so the code and the board visibly agree: the footer
// reports how many rows recompute to the board's own implied values.
(function () {
  'use strict';
  var DATA = window.RADAR;
  var app = document.getElementById('board');
  if (!DATA || !app) return;
  var MODEL = DATA.model;

  /* ---------- formatting ---------- */
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return '$' + Math.round(n);
  }
  function fmtFull(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* ---------- the model, recomputed in the page ---------- */
  function impliedOf(row) {
    var growth = Math.min(MODEL.growth_cap, Math.max(MODEL.growth_floor, row.change_7d === null || row.change_7d === undefined ? 0 : row.change_7d));
    var growthMult = 1 + (growth / 100) * MODEL.growth_weight;
    var age = row.age_days === null || row.age_days === undefined ? MODEL.unknown_age_days : row.age_days;
    var maturity = MODEL.maturity_floor + (Math.min(Math.max(age, 0), MODEL.maturity_days) / MODEL.maturity_days) * MODEL.maturity_range;
    var extra = Math.min(Math.max(row.chains.length - 1, 0), MODEL.breadth_max_chains);
    var breadth = 1 + MODEL.breadth_per_chain * extra;
    return Math.max(1, Math.round(row.tvl_usd * row.peer_multiple * growthMult * maturity * breadth));
  }
  function capitalFor(row) {
    if (row.tvl_usd >= 5000000000) return 250;
    if (row.tvl_usd >= 1000000000) return 150;
    if (row.tvl_usd >= 100000000) return 100;
    return 50;
  }
  function holdDaysFor(row) {
    var age = row.age_days;
    if (age === null || age === undefined) return 30;
    if (age < 180) return 60;
    if (age < 365) return 45;
    return 30;
  }
  function chainOf(row) { return row.chains.length > 0 ? row.chains[0] : 'its main chain'; }
  function actionFor(row, capital, chain) {
    var c = (row.category || '').toLowerCase();
    var name = row.name;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'Supply $' + capital + ' of USDC to ' + name + ' on ' + chain + ', then borrow $20 of USDC against it and repay the borrow within a week.';
    if (c.indexOf('dex') >= 0) return 'Provide $' + capital + ' of liquidity to ' + name + '\'s deepest pool on ' + chain + ' and swap $10 through the pool once a week.';
    if (c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0 || c.indexOf('farm') >= 0) return 'Deposit $' + capital + ' of USDC into ' + name + '\'s highest-yield vault on ' + chain + ' and leave the receipt in the wallet.';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'Deposit $' + capital + ' of USDC as margin on ' + name + ', open one $10 long and one $10 short, then close both within a day.';
    if (c.indexOf('prediction') >= 0) return 'Fund $' + capital + ' on ' + name + ' and place one $10 position on a market that settles within two weeks.';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0) return 'Deposit $' + capital + ' into a ' + name + ' vault on ' + chain + ' and keep the vault shares in the wallet.';
    if (c.indexOf('stable') >= 0) return 'Mint or deposit $' + capital + ' of the stable asset through ' + name + ' on ' + chain + ' and hold it in the wallet.';
    if (c.indexOf('rwa') >= 0) return 'Mint $' + capital + ' of ' + name + '\'s yield-bearing asset on ' + chain + ' and hold it in the wallet.';
    if (c.indexOf('insurance') >= 0) return 'Buy $' + capital + ' of cover from ' + name + ' on ' + chain + ' and keep the policy active.';
    if (c.indexOf('payment') >= 0) return 'Pay one real $10 invoice through ' + name + ' on ' + chain + ', then keep a $' + capital + ' balance in the app.';
    if (c.indexOf('bridge') >= 0) return 'Bridge $' + capital + ' of USDC to ' + chain + ' through ' + name + ' and use the bridged funds inside its app.';
    if (c.indexOf('restak') >= 0 || c.indexOf('staking') >= 0) return 'Stake $' + capital + ' of the chain\'s staking asset through ' + name + ' and keep the receipt token.';
    if (c.indexOf('chain') >= 0) return 'Bridge $' + capital + ' of USDC onto ' + name + '\'s chain and use it in two of the chain\'s own apps.';
    if (c.indexOf('basis') >= 0) return 'Deposit $' + capital + ' into ' + name + '\'s basis vault on ' + chain + ' and keep the position open.';
    return 'Deposit $' + capital + ' of USDC into ' + name + ' on ' + chain + ' and keep the position open.';
  }
  function secondActionFor(row, capital, chain) {
    var c = (row.category || '').toLowerCase();
    var name = row.name;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'Borrow $20 against the supply, swap it for the chain\'s gas token, then repay the borrow in full.';
    if (c.indexOf('dex') >= 0) return 'Swap $10 of USDC for the pool\'s other asset on ' + name + ', then swap $10 back the next day.';
    if (c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0 || c.indexOf('farm') >= 0 || c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0) return 'Claim the vault\'s yield once, then re-deposit the claim into the same vault.';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'Open a second $10 hedge in the opposite direction and close it before the week ends.';
    if (c.indexOf('prediction') >= 0) return 'Settle one market on ' + name + ', then place a $10 position on a second market.';
    if (c.indexOf('rwa') >= 0) return 'Check the asset\'s backing report on ' + name + ', then add $20 more to the position.';
    if (c.indexOf('insurance') >= 0) return 'File a test claim inquiry on ' + name + ' to confirm the policy is live, without filing a real claim.';
    if (c.indexOf('payment') >= 0) return 'Receive one $10 payment into ' + name + ' from another wallet you control, then spend it inside the app.';
    if (c.indexOf('chain') >= 0) return 'Use the bridged funds in a second app on the chain and leave a $10 balance there.';
    return 'Use ' + name + '\'s app once more on ' + chain + ': a swap, a vote, or a second deposit of $10.';
  }
  function stepText(step) {
    var s = step.text + ' Cost: ' + step.cost + '. Time: ' + step.time + '.';
    if (s.length > 600) s = s.slice(0, 596) + '...';
    if (s.length < 20) s = s + ' Hold the position and check the protocol\'s own page.';
    return s;
  }
  function farmSteps(row) {
    var chain = chainOf(row);
    var capital = capitalFor(row);
    var hold = holdDaysFor(row);
    var gas = capital >= 150 ? 8 : 4;
    return [
      { text: 'Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline on paper.', cost: 'under $3 of gas for the first transaction', time: '5 minutes' },
      { text: actionFor(row, capital, chain), cost: '$' + capital + ' of capital and about $' + gas + ' of gas', time: '15 minutes to set up' },
      { text: secondActionFor(row, capital, chain), cost: 'about $' + gas + ' of gas, plus the $10 to $20 moved', time: '10 minutes' },
      { text: 'Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote, and never let two weeks pass with no activity.', cost: 'about $2 of gas a week', time: '10 minutes a week' },
      { text: 'Hold the position for at least ' + hold + ' days so the activity is counted in more than one snapshot.', cost: 'the $' + capital + ' stays in the position', time: hold + ' days' },
      { text: 'Before you withdraw, open the protocol\'s own points or rewards page and claim only from the link it publishes.', cost: 'no fee to check, and never pay to claim', time: '10 minutes' },
      { text: 'Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.', cost: 'nothing but the log', time: '5 minutes' }
    ].map(stepText);
  }

  /* ---------- state ---------- */
  function parseHash() {
    var h = (location.hash || '').replace(/^#/, '');
    var out = {};
    h.split('&').forEach(function (part) {
      if (!part) return;
      var kv = part.split('=');
      out[decodeURIComponent(kv[0] || '')] = decodeURIComponent(kv[1] || '');
    });
    return out;
  }
  var H = parseHash();
  var state = {
    tab: H.tab || 'board',
    q: H.q || '',
    cat: H.cat || 'all',
    chain: H.chain || 'all',
    wl: H.wl === '1',
    sort: H.sort || 'implied',
    dir: -1,
    detail: H.detail || null,
    selftest: H.selftest === '1'
  };
  function syncHash() {
    var parts = [];
    if (state.tab !== 'board') parts.push('tab=' + encodeURIComponent(state.tab));
    if (state.q) parts.push('q=' + encodeURIComponent(state.q));
    if (state.cat !== 'all') parts.push('cat=' + encodeURIComponent(state.cat));
    if (state.chain !== 'all') parts.push('chain=' + encodeURIComponent(state.chain));
    if (state.wl) parts.push('wl=1');
    if (state.sort !== 'implied') parts.push('sort=' + encodeURIComponent(state.sort));
    if (state.detail) parts.push('detail=' + encodeURIComponent(state.detail));
    try { history.replaceState(null, '', parts.length ? '#' + parts.join('&') : '#'); } catch (e) { /* file: URLs may refuse */ }
  }
  function rowBySlug(slug) {
    for (var i = 0; i < DATA.rows.length; i++) if (DATA.rows[i].slug === slug) return DATA.rows[i];
    return null;
  }
  function distinct(key, rows) {
    var seen = {}, out = [];
    rows.forEach(function (r) {
      var vals = key === 'chains' ? r.chains : [r.category || 'Unknown'];
      vals.forEach(function (v) { if (!seen[v]) { seen[v] = true; out.push(v); } });
    });
    return out.sort();
  }
  function filteredRows() {
    var q = state.q.trim().toLowerCase();
    var rows = DATA.rows.filter(function (r) {
      if (state.wl && !r.watchlist) return false;
      if (state.cat !== 'all' && (r.category || 'Unknown') !== state.cat) return false;
      if (state.chain !== 'all' && r.chains.indexOf(state.chain) < 0) return false;
      if (q && r.name.toLowerCase().indexOf(q) < 0 && r.slug.toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var dir = state.dir;
    rows.sort(function (a, b) {
      var d = 0;
      if (state.sort === 'implied') d = a.implied_value_usd - b.implied_value_usd;
      else if (state.sort === 'tvl') d = a.tvl_usd - b.tvl_usd;
      else if (state.sort === 'change') d = (a.change_7d === null ? -1e9 : a.change_7d) - (b.change_7d === null ? -1e9 : b.change_7d);
      else if (state.sort === 'age') d = (a.age_days === null ? -1 : a.age_days) - (b.age_days === null ? -1 : b.age_days);
      else if (state.sort === 'name') d = a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
      if (d === 0) d = a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
      return state.sort === 'name' ? d : d * dir;
    });
    return rows;
  }

  /* ---------- render ---------- */
  function pctClass(n) { return n === null || n === undefined ? 'muted' : (n >= 0 ? 'up' : 'down'); }
  function boardTable(rows) {
    if (!rows.length) return '<div class="empty">No protocols match this filter. Clear the search or pick another category.</div>';
    var h = '<table><thead><tr>'
      + '<th data-sort="implied">#</th><th data-sort="name">Protocol</th><th>Category</th><th>Chains</th>'
      + '<th class="num" data-sort="tvl">TVL</th><th class="num" data-sort="change">7d</th><th class="num" data-sort="age">Age</th>'
      + '<th class="num" data-sort="implied">Implied value</th></tr></thead><tbody>';
    rows.forEach(function (r) {
      h += '<tr data-slug="' + esc(r.slug) + '"' + (state.detail === r.slug ? ' class="sel"' : '') + '>'
        + '<td class="num">' + r.rank + '</td>'
        + '<td class="name"><b>' + esc(r.name) + '</b>' + (r.watchlist ? '<span class="badge wl">WATCHLIST</span>' : '<span class="badge early">EARLY</span>') + '<br><span class="slug">' + esc(r.slug) + '</span></td>'
        + '<td>' + esc(r.category || 'Unknown') + '</td>'
        + '<td class="small">' + esc(r.chains.slice(0, 3).join(', ')) + (r.chains.length > 3 ? ' +' + (r.chains.length - 3) : '') + '</td>'
        + '<td class="num">' + fmtUsd(r.tvl_usd) + '</td>'
        + '<td class="num ' + pctClass(r.change_7d) + '">' + fmtPct(r.change_7d) + '</td>'
        + '<td class="num">' + fmtAge(r.age_days) + '</td>'
        + '<td class="num imp">' + fmtUsd(r.implied_value_usd) + '</td></tr>';
    });
    return h + '</tbody></table>';
  }
  function liveTable() {
    var h = '<div class="method"><h2>Live tokens: the market&rsquo;s own values, not a model</h2>'
      + '<p>These protocols already trade. Their market caps are the market&rsquo;s verdict, shown here so the board&rsquo;s pre-token rows are never mixed with them. The multiple each one carries (market cap / TVL) is the raw material the board&rsquo;s calibration medians are taken from.</p></div>'
      + '<table><thead><tr><th>Protocol</th><th>Category</th><th>Chains</th><th class="num">TVL</th><th class="num">Market cap</th><th class="num">Mcap / TVL</th><th class="num">7d</th></tr></thead><tbody>';
    DATA.live.forEach(function (r) {
      h += '<tr><td class="name"><b>' + esc(r.name) + '</b><br><span class="slug">' + esc(r.slug) + '</span></td>'
        + '<td>' + esc(r.category || 'Unknown') + '</td>'
        + '<td class="small">' + esc(r.chains.slice(0, 3).join(', ')) + '</td>'
        + '<td class="num">' + fmtUsd(r.tvl_usd) + '</td>'
        + '<td class="num">' + fmtUsd(r.mcap_usd) + '</td>'
        + '<td class="num">' + (r.mcap_tvl === null ? 'n/a' : r.mcap_tvl.toFixed(3)) + '</td>'
        + '<td class="num ' + pctClass(r.change_7d) + '">' + fmtPct(r.change_7d) + '</td></tr>';
    });
    return h + '</tbody></table>';
  }
  function methodTab() {
    var h = '<div class="method"><h2>How the board is scored</h2>'
      + '<p>Every row is scored by one function, from the snapshot&rsquo;s own figures only. No protocol name is ever special-cased; the same arithmetic scores rank 1 and rank 178.</p>'
      + '<h3>The formula</h3>'
      + '<p><code>implied = TVL &times; peer multiple &times; growth &times; maturity &times; breadth</code></p>'
      + '<p><b>Peer multiple.</b> The median market-cap / TVL of the token-bearing protocols in the same category (at least 3 peers; fewer, and the global median of ' + DATA.global_median + ' is used instead), clamped to 0.05&ndash;1.00. A category whose traded peers are valued richly against their TVL earns a higher multiple.</p>'
      + '<p><b>Growth.</b> <code>1 + clamp(7d change, &minus;60%, +120%) &times; 0.5</code>. A protocol growing fast is worth more than one shrinking at the same TVL.</p>'
      + '<p><b>Maturity.</b> <code>0.6 + min(age, 1095 days) / 1095 &times; 0.4</code>. Longer-running with no token means a longer track record; a protocol with no listing date is scored at 365 days.</p>'
      + '<p><b>Breadth.</b> <code>1 + 0.03 &times; min(chains &minus; 1, 5)</code>. Each extra chain, up to five, adds 3% for wider distribution.</p>'
      + '<h3>Calibration: the multiple each category earned</h3>'
      + '<table><thead><tr><th>Category</th><th class="num">Traded peers</th><th class="num">Peer median</th><th class="num">Multiple used</th></tr></thead><tbody>';
    DATA.calibration.forEach(function (c) {
      h += '<tr><td>' + esc(c.category) + (c.fallback ? ' <span class="muted small">(global fallback)</span>' : '') + '</td>'
        + '<td class="num">' + c.peers + '</td>'
        + '<td class="num">' + (c.peer_median === null ? 'n/a' : c.peer_median.toFixed(3)) + '</td>'
        + '<td class="num">' + c.multiple.toFixed(3) + '</td></tr>';
    });
    h += '</tbody></table>'
      + '<h3>Who gets on the board</h3>'
      + '<p>All 40 watchlist protocols, plus every other pre-token protocol below the $50M floor that passes the watchlist&rsquo;s own filter: it records no token, its category is not Bridge, Canonical Bridge, Liquid Staking, Liquid Restaking, Restaked BTC or CEX, its name carries no version marker and no whole word &ldquo;wrapped&rdquo;, &ldquo;staked&rdquo; or &ldquo;staking&rdquo;, and it does not begin with an exchange&rsquo;s name. That is ' + DATA.board_size + ' rows: ' + DATA.watchlist_size + ' watchlist and ' + DATA.early_size + ' early.</p>'
      + '<h3>What this board does not claim</h3>'
      + '<p>A protocol is shown as &ldquo;records no token&rdquo;, never &ldquo;has no token&rdquo;: its DefiLlama record may simply not carry one. The implied value is this entry&rsquo;s own claim about what a token would be worth if the protocol&rsquo;s record stayed as it is; it does not predict whether or when a token is issued. The snapshot carries circulating market cap only, so the multiple is a circulating-cap multiple &mdash; a launch priced on fully-diluted supply would read higher.</p>'
      + '</div>';
    return h;
  }
  function detailDrawer() {
    var r = state.detail ? rowBySlug(state.detail) : null;
    if (!r) return '';
    var steps = farmSteps(r);
    var recomputed = impliedOf(r);
    var match = recomputed === r.implied_value_usd;
    var growth = Math.min(MODEL.growth_cap, Math.max(MODEL.growth_floor, r.change_7d === null ? 0 : r.change_7d));
    var cal = null;
    DATA.calibration.forEach(function (c) { if (c.category === (r.category || 'Unknown')) cal = c; });
    var h = '<aside class="drawer" role="dialog" aria-label="Protocol detail"><button class="close" id="drawer-close">Close &times;</button>'
      + '<div class="small muted">Rank #' + r.rank + (r.watchlist ? ' &middot; <span class="badge wl">WATCHLIST</span>' : ' &middot; <span class="badge early">EARLY</span>') + '</div>'
      + '<h2>' + esc(r.name) + '</h2><div class="muted small">' + esc(r.slug) + ' &middot; ' + esc(r.category || 'Unknown') + ' &middot; ' + esc(r.chains.join(', ')) + '</div>'
      + '<div class="kv">'
      + '<div><div class="k">Implied value</div><div class="v" style="color:var(--amber)">' + fmtFull(r.implied_value_usd) + '</div></div>'
      + '<div><div class="k">TVL</div><div class="v">' + fmtFull(r.tvl_usd) + '</div></div>'
      + '<div><div class="k">7-day TVL change</div><div class="v ' + pctClass(r.change_7d) + '">' + fmtPct(r.change_7d) + '</div></div>'
      + '<div><div class="k">Running with no token</div><div class="v">' + fmtAge(r.age_days) + (r.listed_at ? ' <span class="muted small">since ' + esc(r.listed_at) + '</span>' : '') + '</div></div>'
      + '</div>'
      + '<div class="modelbox"><h3>How the number is built</h3><table><tbody>'
      + '<tr><td>TVL</td><td>' + fmtFull(r.tvl_usd) + '</td></tr>'
      + '<tr><td>&times; peer multiple (' + esc(r.category || 'Unknown') + ', ' + r.peer_count + ' traded peers' + (r.peer_fallback ? ', global fallback' : '') + ')</td><td>' + r.peer_multiple.toFixed(3) + '</td></tr>'
      + '<tr><td>&times; growth (' + fmtPct(growth) + ' over 7d)</td><td>' + r.growth_multiplier.toFixed(4) + '</td></tr>'
      + '<tr><td>&times; maturity (' + fmtAge(r.age_days) + ')</td><td>' + r.maturity_multiplier.toFixed(4) + '</td></tr>'
      + '<tr><td>&times; breadth (' + r.chains.length + ' chain' + (r.chains.length === 1 ? '' : 's') + ')</td><td>' + r.breadth_multiplier.toFixed(4) + '</td></tr>'
      + '<tr><td><b>= implied value (recomputed in this page)</b></td><td><b>' + fmtFull(recomputed) + (match ? ' &#10003;' : ' &#10007;') + '</b></td></tr>'
      + '</tbody></table>'
      + (cal ? '<p class="small muted" style="margin:8px 0 0">Peer median for ' + esc(r.category || 'Unknown') + ': ' + (cal.peer_median === null ? 'no traded peers, global median ' + DATA.global_median + ' used' : cal.peer_median.toFixed(3) + ' across ' + cal.peers + ' traded protocols') + '.</p>' : '')
      + '</div>'
      + '<div class="farm"><h3>Farm plan &mdash; 7 steps</h3><ol>';
    steps.forEach(function (s, i) { h += '<li><b>Step ' + (i + 1) + '.</b> ' + esc(s) + '</li>'; });
    h += '</ol></div>'
      + '<div class="note"><h3>Read this first</h3>'
      + '<p>This protocol <b>records</b> no token in the snapshot; that is not proof it has none. Nothing here predicts whether or when it issues one. Farming costs real money and the position can lose value; never farm with funds you cannot afford to lock for the holding period above.</p></div>'
      + '</aside>';
    return h;
  }
  function render() {
    var rows = filteredRows();
    var top = DATA.rows[0];
    var h = '<div class="wrap"><header class="hero"><h1>TOKEN RADAR <span class="tick">&#9679;</span></h1>'
      + '<p class="sub">Pre-token protocols, ranked by what their launch would be worth &mdash; from a sealed snapshot of every protocol DefiLlama tracks.</p>'
      + '<div class="chips">'
      + '<span class="chip"><b>' + DATA.board_size + '</b> protocols ranked</span>'
      + '<span class="chip hot"><b>' + DATA.watchlist_size + '</b> watchlist &middot; <b>' + DATA.early_size + '</b> early</span>'
      + '<span class="chip">Top implied value <b>' + fmtUsd(top.implied_value_usd) + '</b></span>'
      + '<span class="chip">Snapshot <b>' + esc(DATA.as_of) + '</b></span>'
      + '<span class="chip">Floor <b>$50M TVL</b></span>'
      + '<span class="chip">Model <b>' + esc(DATA.model_version) + '</b></span>'
      + '</div></header>'
      + '<div class="tabs" role="tablist">'
      + '<button class="tab" data-tab="board" aria-selected="' + (state.tab === 'board') + '">Board</button>'
      + '<button class="tab" data-tab="live" aria-selected="' + (state.tab === 'live') + '">Live tokens</button>'
      + '<button class="tab" data-tab="method" aria-selected="' + (state.tab === 'method') + '">Method</button>'
      + '</div>';
    if (state.tab === 'board') {
      var cats = distinct('category', DATA.rows);
      var chains = distinct('chains', DATA.rows);
      h += '<div class="controls">'
        + '<input type="search" id="q" placeholder="Search name or slug&hellip;" value="' + esc(state.q) + '" aria-label="Search">'
        + '<select id="cat" aria-label="Category"><option value="all">All categories</option>'
        + cats.map(function (c) { return '<option value="' + esc(c) + '"' + (state.cat === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select>'
        + '<select id="chain" aria-label="Chain"><option value="all">All chains</option>'
        + chains.map(function (c) { return '<option value="' + esc(c) + '"' + (state.chain === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select>'
        + '<select id="sort" aria-label="Sort by">'
        + '<option value="implied"' + (state.sort === 'implied' ? ' selected' : '') + '>Sort: implied value</option>'
        + '<option value="tvl"' + (state.sort === 'tvl' ? ' selected' : '') + '>Sort: TVL</option>'
        + '<option value="change"' + (state.sort === 'change' ? ' selected' : '') + '>Sort: 7-day change</option>'
        + '<option value="age"' + (state.sort === 'age' ? ' selected' : '') + '>Sort: age</option>'
        + '<option value="name"' + (state.sort === 'name' ? ' selected' : '') + '>Sort: name</option></select>'
        + '<label class="chk"><input type="checkbox" id="wl"' + (state.wl ? ' checked' : '') + '> Watchlist only</label>'
        + '<span class="count">' + rows.length + ' of ' + DATA.rows.length + ' shown</span></div>'
        + boardTable(rows);
    } else if (state.tab === 'live') {
      h += liveTable();
    } else {
      h += methodTab();
    }
    var checked = 0;
    DATA.rows.forEach(function (r) { if (impliedOf(r) === r.implied_value_usd) checked++; });
    h += '<footer>Model check: <span class="' + (checked === DATA.rows.length ? 'ok' : 'bad') + '">' + checked + '/' + DATA.rows.length + ' rows recompute to the board&rsquo;s implied values</span> &middot; Data: DefiLlama protocols snapshot, as of ' + esc(DATA.as_of) + '. Implied values are this entry&rsquo;s own claim, not a prediction of whether or when a token is issued.</footer>'
      + '</div>' + detailDrawer();
    if (state.selftest) {
      var dump = DATA.rows.map(function (r) { return { slug: r.slug, implied_recomputed: impliedOf(r), steps: farmSteps(r) }; });
      h += '<pre id="selftest" hidden>' + esc(JSON.stringify(dump)) + '</pre>';
    }
    app.innerHTML = h;
    app.setAttribute('aria-busy', 'false');
    bind();
  }
  function bind() {
    var tabs = app.querySelectorAll('.tab');
    for (var i = 0; i < tabs.length; i++) tabs[i].addEventListener('click', function (ev) {
      state.tab = ev.currentTarget.getAttribute('data-tab'); state.detail = null; syncHash(); render();
    });
    var q = document.getElementById('q');
    if (q) q.addEventListener('input', function (ev) { state.q = ev.target.value; syncHash(); render(); var nq = document.getElementById('q'); if (nq) { nq.focus(); nq.setSelectionRange(nq.value.length, nq.value.length); } });
    var cat = document.getElementById('cat');
    if (cat) cat.addEventListener('change', function (ev) { state.cat = ev.target.value; syncHash(); render(); });
    var chain = document.getElementById('chain');
    if (chain) chain.addEventListener('change', function (ev) { state.chain = ev.target.value; syncHash(); render(); });
    var sort = document.getElementById('sort');
    if (sort) sort.addEventListener('change', function (ev) { state.sort = ev.target.value; syncHash(); render(); });
    var wl = document.getElementById('wl');
    if (wl) wl.addEventListener('change', function (ev) { state.wl = ev.target.checked; syncHash(); render(); });
    var trs = app.querySelectorAll('tbody tr[data-slug]');
    for (var j = 0; j < trs.length; j++) trs[j].addEventListener('click', function (ev) {
      state.detail = ev.currentTarget.getAttribute('data-slug'); syncHash(); render();
    });
    var ths = app.querySelectorAll('th[data-sort]');
    for (var k = 0; k < ths.length; k++) ths[k].addEventListener('click', function (ev) {
      var s = ev.currentTarget.getAttribute('data-sort');
      if (state.sort === s && s !== 'name') state.dir = -state.dir; else { state.sort = s; state.dir = s === 'name' ? 1 : -1; }
      syncHash(); render();
    });
    var close = document.getElementById('drawer-close');
    if (close) close.addEventListener('click', function () { state.detail = null; syncHash(); render(); });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && state.detail) { state.detail = null; syncHash(); render(); }
    });
  }
  render();
})();
