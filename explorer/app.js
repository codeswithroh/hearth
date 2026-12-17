(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {get(k, d){ try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }, raw(k, v){ try { localStorage.setItem(k, v); } catch {} }, del(k){ try { localStorage.removeItem(k); } catch {} }};
const tab = v => { try { return v === undefined ? sessionStorage.getItem('hearth-tab') : v ? sessionStorage.setItem('hearth-tab', '1') : sessionStorage.removeItem('hearth-tab'); } catch {} }; // a shared run link opens the benchmark unless this tab already showed imported runs
const num = n => Number(n).toLocaleString('en-US');
const pct = v => (v * 100).toFixed(v && v < .1 ? 1 : v === 1 || !v ? 0 : 1) + '%';
const usd = v => v == null || isNaN(v) ? 'n/a' : v === 0 ? '$0' : '$' + (v >= 1000 ? num(Math.round(v)) : v >= 1 ? v.toFixed(2) : v >= .01 ? v.toFixed(3) : v.toFixed(5));
const sec = v => v == null ? 'n/a' : v.toFixed(v < 10 ? 2 : 1) + ' s';
const quant = (a, p) => a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : 0;
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------- icons ---------- */
const P = {
  home:'M3 11 12 4l9 7M5.5 9.5V20h13V9.5', runs:'M4 6h16M4 12h16M4 18h10', host:'M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01', bug:'M12 8v5M12 16.5h.01M10.3 3.9 2.4 17.6A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-2.9L13.7 3.9a2 2 0 0 0-3.4 0z',
  compare:'M8 4v16M16 4v16M3 9l5-5 5 5M21 15l-5 5-5-5', cost:'M12 3v18M16.5 7.5C16 6 14.300 5.500 12 5.500c-2.500 0-4.500 1-4.500 3.200 0 4.600 9.300 2 9.300 6.700 0 2.200-2 3.200-4.800 3.200-2.600 0-4.500-.8-5-2.600', check:'M9 12l2.200 2.200L15.500 9.500M12 3l7.500 3v5.500c0 4.600-3.200 8-7.500 9.500-4.300-1.500-7.500-4.900-7.500-9.500V6z',
  route:'M6 19a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM18 10a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM8.500 16.500H15a3.500 3.500 0 0 0 3.500-3.500v-3', up:'M12 16V4M7 9l5-5 5 5M4 16v4h16v-4', down:'M12 4v12M7 11l5 5 5-5M4 20h16', search:'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20.500 20.500 16 16',
  side:'M4 4h16v16H4zM9.500 4v16', sun:'M12 16.500a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.400 1.400M17.600 17.600 19 19M5 19l1.400-1.400M17.600 6.400 19 5', help:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.500 9.500a2.500 2.500 0 1 1 3.600 2.200c-.8.4-1.100.9-1.100 1.800M12 16.500h.01',
  arrow:'M7 17 17 7M8 7h9v9', right:'M9 6l6 6-6 6', left:'M15 6l-6 6 6 6', tick:'M5 12.500l4.500 4.500L19 7.500', x:'M6 6l12 12M18 6 6 18', dot:'M12 7v6M12 16.500h.01', wrench:'M14.500 6.500a4 4 0 0 0-5.300 5L3.500 17.200l3.300 3.300 5.700-5.700a4 4 0 0 0 5-5.300L15 12l-3-3z', spark:'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.500 2.500M15.500 15.500 18 18M6 18l2.500-2.500M15.500 8.500 18 6',
  star:'M12 4l2.400 5 5.600.8-4 3.900 1 5.500-5-2.700-5 2.700 1-5.500-4-3.900 5.600-.8z', copy:'M9 9h11v11H9zM5 15H4V4h11v1', play:'M7 4.500v15l12-7.500z', stop:'M7 7h10v10H7z', link:'M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.700 5.700l1-1', grid:'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', list:'M4 5h16v14H4zM4 10h16M4 15h16', swap:'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4', sort:'M7 10l5 5 5-5', menu:'M4 7h16M4 12h16M4 17h16', trash:'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', git:'M9 19c-4 1.300-4-2-6-2.500M15 21v-3.500c0-1 .1-1.400-.5-2 2.800-.3 5.500-1.400 5.500-6A4.600 4.600 0 0 0 18.700 6c.1-.3.5-1.600-.2-3.200 0 0-1-.3-3.500 1.300a12 12 0 0 0-6 0C6.500 2.500 5.500 2.800 5.500 2.800 4.800 4.400 5.200 5.700 5.300 6A4.600 4.600 0 0 0 4 9.500c0 4.600 2.700 5.700 5.500 6-.6.6-.6 1.200-.5 2V21', updown:'M8 10l4-4 4 4M8 14l4 4 4-4', house:'M3 11 12 4l9 7M5.500 9.500V20h13V9.500M10 20v-6h4v6',
};
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
const LOGO = '<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="lg"><stop stop-color="#ff7a29"/><stop offset="1" stop-color="#4a7bff"/></linearGradient></defs><path d="M4 14 16 4l12 10v14H20v-6a4 4 0 0 0-8 0v6H4z" fill="url(#lg)"/></svg>';

/* ---------- reading runs ---------- */
const ST = {done:['Done','ok'], repaired:['Done after repair','rep'], lost:['Value lost','lost'], failed:['Failed','bad'], refused:['Refused','ref']};
const MODES = {
  null:['Empty sent as "null"','bad','The tool accepts a value or nothing. The host sent the word "null", so validation rejected it.','"color": null','"color": "null"'],
  none:['Empty sent as "None"','bad','Python prints an empty value as None. The host turned the output into Python and back, and left that behind.','"color": null','"color": "None"'],
  double:['Text quoted twice','bad','Plain text arrived wrapped in a second set of quotes, so it matched nothing the tool knows.','"mode": "eco"','"mode": "\\"eco\\""'],
  lost:['Value dropped','lost','The request names a mode, and the argument arrived empty. The call succeeds, so nothing reports an error. There is nothing left to repair.','"mode": "cool"','"mode": null'],
  refused:['Request refused','ref','The host rejected the whole request because one tool has an optional field. The model never ran.','strict tool, optional field','400 Invalid request'],
  other:['Other rejection','bad','The tool rejected these arguments for another reason.','valid arguments','rejected'],
};
const COL = {ok:'var(--ok)', rep:'var(--rep)', lost:'var(--lost)', bad:'var(--bad)', ref:'var(--ref)'};
const MCOL = {null:'var(--bad)', none:'#ff9470', double:'#b8350f', lost:'var(--lost)', refused:'var(--ref)', other:'#c98a78'};
const MODE_WORD = /\b(cool|heat|eco)\b/i;
const toolState = (s, prompt) => !s.ok ? 'bad' : s.repaired ? 'rep' : s.name === 'set_climate' && MODE_WORD.test(prompt) && /"mode"\s*:\s*null/.test(s.args || '') ? 'lost' : 'ok';
const modeOf = s => s.st === 'lost' ? 'lost' : /:\s*"None"/.test(s.args) ? 'none' : /:\s*"null"/.test(s.args) ? 'null' : /\\"/.test(s.args) ? 'double' : 'other';
const MODEL = m => ({'z-ai/glm-5.3':'GLM-5.3','qwen/qwen3.8-27b':'Qwen3.8-27B','deepseek/deepseek-v4.1-flash':'DeepSeek-V4.1-Flash'}[m] || String(m || 'Unknown model').split('/').pop());
const AV = {'Z.AI':'#e04a22','Decart':'#b4680a','DeepInfra':'#8d4fd0','Wafer':'#0f7f8c','CoreWeave':'#4b5263','Cloudflare':'#2f62e8','Baidu':'#2a7a50','ModelRun':'#a03a78','Default routing':'#15171c'};
const hue = h => AV[h] || `hsl(${[...h].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7)} 48% 42%)`;
const ava = (h, c = '') => `<span class="ava ${c}" style="--c:${hue(h)}" aria-hidden="true">${esc(h === 'Default routing' ? 'D' : h.slice(0, 2))}</span>`;

function prepare(runs){
  runs.forEach((r, i) => {
    r.n = i + 1; r.tools = r.steps.filter(s => s.t === 'tool'); r.chats = r.steps.filter(s => s.t === 'chat');
    r.tools.forEach(s => { s.args = s.args || ''; s.st = toolState(s, r.prompt || ''); });
    const has = k => r.tools.some(s => s.st === k);
    r.status = !r.passed && /BadRequestError|Error code: 400/.test(r.reason || '') ? 'refused' : r.passed ? (has('rep') ? 'repaired' : 'done') : has('lost') ? 'lost' : 'failed';
    r.host = r.route === 'default' ? 'Default routing' : (r.hosts || [])[0] || r.route; r.key = r.route + '|' + r.model;
    r.broken = r.tools.filter(s => s.st === 'bad' || s.st === 'lost').length;
  });
  const names = {}; for (const r of runs) if (r.route !== 'default' && (r.hosts || [])[0]) names[r.route] = names[r.route] || r.hosts[0];
  return runs;
}
const BUILT = {id:'built', name:'Hearth benchmark', runs:null};
let ds = BUILT, ver = store.get('hearth-ver', 'as-shipped'), cache = new Map();
const pool = () => ds.mine ? ds.runs : ds.runs.filter(r => r.variant === ver);
function hosts(v = ds.mine ? 'mine' : ver){
  const id = ds.id + v; if (cache.has(id)) return cache.get(id);
  const m = new Map(); for (const r of ds.mine ? ds.runs : ds.runs.filter(r => r.variant === v)) { if (!m.has(r.key)) m.set(r.key, []); m.get(r.key).push(r); }
  const out = [...m].map(([key, runs]) => {
    const c = {ok:0, rep:0, lost:0, bad:0}; runs.forEach(r => r.tools.forEach(s => c[s.st]++));
    const tools = c.ok + c.rep + c.lost + c.bad, refused = runs.every(r => r.status === 'refused'), lat = runs.flatMap(r => r.chats.map(s => s.s)).filter(x => x != null).sort((a, b) => a - b);
    const costs = runs.map(r => r.cost).filter(x => x != null);
    return {key, runs, host:runs[0].host, model:runs[0].model, route:runs[0].route, c, tools, refused, broken:c.bad + c.lost, rate:refused ? 1 : tools ? (c.bad + c.lost) / tools : 0,
      pass:runs.filter(r => r.passed).length, n:runs.length, cost:costs.length && !refused ? costs.reduce((a, b) => a + b, 0) / runs.length : null, p50:quant(lat, .5), p95:quant(lat, .95), lat};
  }).sort((a, b) => b.rate - a.rate || a.host.localeCompare(b.host));
  cache.set(id, out); return out;
}
const hostBy = k => hosts().find(h => h.key === k) || hosts('as-shipped').find(h => h.key === k);
const href = { run:n => '#/run/' + n, host:(k, t) => '#/host/' + encodeURIComponent(k) + (t ? '/' + t : '') };
let pins = store.get('hearth-pins', ['z-ai/fp8|z-ai/glm-5.3', 'decart/fp4|z-ai/glm-5.3', 'cloudflare|z-ai/glm-5.3']);
const R = {q:'', status:'', host:'', model:'', tool:'', sort:'broken', dir:-1, page:0, view:'table', sel:new Set()};
const resetR = o => Object.assign(R, {q:'', status:'', host:'', model:'', tool:'', page:0, view:'table'}, o);

/* ---------- small pieces ---------- */
const chip = st => `<span class="chip ${st}">${ST[st][0]}</span>`;
const hostCell = (h, small) => `<span class="hc">${ava(h.host)}<span><b>${esc(h.host)}</b><small>${esc(small ?? MODEL(h.model))}</small></span></span>`;
const rateText = h => h.refused ? 'All refused' : pct(h.rate);
const meter = h => { const t = h.refused ? 1 : h.tools || 1; return `<div class="meter" data-tip="${h.refused ? 'Every request was refused' : `${h.c.ok} fine, ${h.c.rep} repaired, ${h.c.lost} lost a value, ${h.c.bad} rejected`}">${h.refused ? `<i style="width:100%;background:${COL.ref}"></i>` : ['bad','lost','rep','ok'].filter(k => h.c[k]).map(k => `<i style="width:${h.c[k] / t * 100}%;background:${COL[k]}"></i>`).join('')}</div>`; };
const segs = (act, list, cur, label) => `<div class="seg" role="group" aria-label="${label}"><i></i>${list.map(([v, t, tip]) => `<button data-act="${act}" data-v="${v}" aria-pressed="${v === cur}"${tip ? ` data-tip="${esc(tip)}"` : ''}>${t}</button>`).join('')}</div>`;
const legend = ks => `<div class="lg">${ks.map(k => `<span><i style="background:${COL[k]}"></i>${{ok:'Fine', rep:'Repaired', lost:'Value lost', bad:'Rejected', ref:'Refused'}[k]}</span>`).join('')}</div>`;
const dots = (vals, col, tips) => { const m = Math.max(...vals, 1e-9); return `<span class="dots" aria-hidden="true" style="--dc:${col}">${vals.map((v, i) => `<i style="--h:${Math.max(v ? .15 : 0, v / m)};--i:${i}" data-tip="${esc(tips[i])}"></i>`).join('')}</span>`; };
const markArgs = (args, st, good) => { const e = esc(args); if (good) return e.replace(/(&quot;mode&quot;|&quot;color&quot;)(:\s*)(&quot;[^&]*&quot;|null)/g, '$1$2<mark class="good">$3</mark>'); const cls = st === 'lost' ? 'lost' : st === 'rep' ? 'rep' : ''; if (st === 'lost') return e.replace(/(&quot;mode&quot;:\s*)null/, '$1<mark class="lost">null</mark>'); return st === 'ok' ? e : e.replace(/(&quot;\\&quot;.*?\\&quot;&quot;|:\s*)(&quot;(?:null|None)&quot;)?/g, (m, a, b) => b ? a + `<mark class="${cls}">${b}</mark>` : a.startsWith('&quot;\\') ? `<mark class="${cls}">${a}</mark>` : m); };
const head = (t, p, right = '') => `<div class="ph"><div class="grow"><h1>${t}</h1>${p ? `<p>${p}</p>` : ''}</div>${right}</div>`;
const empty = (t, p, b = '') => `<div class="empty"><h3>${t}</h3><p>${p}</p>${b}</div>`;

/* ---------- pages ---------- */
const V = {};
let wafMode = 'calls', failMode = '', latHover = null;

V.overview = () => {
  const H = hosts(), runs = pool(), bad = H.reduce((a, h) => a + h.broken, 0), tools = H.reduce((a, h) => a + h.tools, 0), pass = runs.filter(r => r.passed).length;
  const worst = H.filter(h => !h.refused && h.broken)[0], waste = runs.filter(r => !r.passed).reduce((a, r) => a + (r.cost || 0), 0), total = runs.reduce((a, r) => a + (r.cost || 0), 0);
  const lat = H.flatMap(h => h.lat).sort((a, b) => a - b), say = worst ? `${esc(worst.host)} broke ${pct(worst.rate)} of its ${MODEL(worst.model)} tool calls, the most of any host here.` : 'No host broke a tool call here.';
  const K = (go, t, v, s, d) => `<a class="card kpi" href="${go}"><span>${t}${ic('arrow')}</span><div class="v"><strong data-n>${v}</strong>${d}</div><small>${s}</small></a>`;
  const tip = f => H.map(h => `${h.host}, ${MODEL(h.model)}\n${f(h)}`);
  const look = [...runs].filter(r => !r.passed && r.status !== 'refused').sort((a, b) => b.broken - a.broken || b.seconds - a.seconds).slice(0, 6);
  return head('Overview', say + ' Every dot below is a real call you can open.', `<div class="row wrap"><button class="btn" data-act="csv" data-tip="Download every run in this view as a spreadsheet">${ic('down')}Export CSV</button><a class="btn p" href="#/runs" data-act="worst" data-tip="Opens the failed run with the most broken calls">${ic('play')}Open the worst run</a></div>`) +
  `<div class="kpis">
    ${K('#/runs', ds.mine ? 'Clean runs' : 'Runs done as asked', `${pass}<span class="mut" style="font-size:.55em;letter-spacing:0"> of ${runs.length}</span>`, `${pct(pass / runs.length)} finished correctly`, dots(H.map(h => h.pass / h.n), 'var(--ok)', tip(h => `${h.pass} of ${h.n} runs done`)))}
    ${K('#/failures', 'Broken tool calls', num(bad), `of ${num(tools)}${H.some(h => h.refused) ? `, plus ${runs.filter(r => r.status === 'refused').length} refused requests` : ' calls'}`, dots(H.map(h => h.rate), 'var(--bad)', tip(h => h.refused ? 'Refused every request' : pct(h.rate) + ' broken')))}
    ${K('#/cost', 'Spent on failed runs', usd(waste), total ? `${pct(waste / total)} of the ${usd(total)} billed` : 'No cost in this data', dots(H.map(h => h.cost || 0), 'var(--lost)', tip(h => usd(h.cost) + ' per run')))}
    ${K('#/cost', 'Slowest model calls', lat.length ? sec(quant(lat, .95)) : 'n/a', lat.length ? `1 in 20 is slower. Typical: ${sec(quant(lat, .5))}` : 'No timings in this data', dots(H.map(h => h.p95), 'var(--rep)', tip(h => `95th percentile ${sec(h.p95)}`)))}
  </div>
  <div class="two">
    <section class="card"><div class="ch"><h2>Every call, by host</h2><div class="end">${segs('waf', [['calls','Tool calls','One dot per tool call'],['runs','Runs','One dot per run']], wafMode, 'What each dot shows')}</div></div><div class="cb"><div id="waf">${waffle()}</div><div style="margin-top:18px">${legend(ds.mine ? ['ok','bad'] : ver === 'fixed' ? ['ok','rep','lost','bad'] : ['ok','lost','bad','ref'])}</div></div></section>
    <section class="card"><div class="ch"><h2>How they broke</h2></div><div class="cb">${donut()}</div></section>
  </div>
  <section class="card"><div class="ch"><h2>Runs that need a look</h2><a class="btn sm end" href="#/runs" data-act="failed">See all failed</a></div><div class="tw">${look.length ? runTable(look, false) : empty('Nothing failed', 'Every run in this view finished as asked.')}</div></section>`;
};
function waffle(){
  const H = hosts(), tot = H.reduce((a, h) => a + (wafMode === 'calls' ? h.tools : h.n), 0), unit = Math.max(1, Math.ceil(tot / 900)), ord = {bad:0, fail:0, lost:1, ref:1, rep:2, ok:3}; let i = 0;
  const tall = Math.min(25, Math.max(6, ...H.map(h => Math.ceil((wafMode === 'calls' ? h.tools || h.n : h.n) / unit))));
  return `<div class="waf" style="--r:${tall}">${H.map(h => {
    let D = wafMode === 'calls' ? h.runs.flatMap(r => r.tools.map(s => [s.st, r, s.name])) : h.runs.map(r => [{done:'ok', repaired:'rep', lost:'lost', failed:'bad', refused:'ref'}[r.status], r, '']);
    if (wafMode === 'calls' && h.refused) D = h.runs.map(r => ['ref', r, 'Request refused']);
    D.sort((a, b) => ord[a[0]] - ord[b[0]]); D = D.filter((_, k) => k % unit === 0);
    return `<a href="${href.host(h.key)}" aria-label="${esc(h.host)}, ${rateText(h)} broken"><div class="wg">${D.map(([s, r, n]) => `<i class="${s}" style="--i:${Math.min(i++, 260)}" data-run="${r.n}" data-tip="${esc((n ? n + '\n' : '') + '“' + r.prompt + '”')}"></i>`).join('')}</div><span><b>${esc(h.host.replace('Default routing', 'Default'))}</b><small>${esc(MODEL(h.model).replace(/-(27B|V4.1-Flash)/, ''))}</small><small>${rateText(h)}</small></span></a>`;
  }).join('')}</div>${unit > 1 ? `<p class="mut">Each dot is ${unit} ${wafMode === 'calls' ? 'calls' : 'runs'}.</p>` : ''}`;
}
function breaks(){
  const out = []; for (const r of pool()) { if (r.status === 'refused') out.push({m:'refused', r, s:null}); r.tools.forEach(s => (s.st === 'bad' || s.st === 'lost') && out.push({m:modeOf(s), r, s})); } return out;
}
function donut(){
  const B = breaks(), c = {}; B.forEach(b => c[b.m] = (c[b.m] || 0) + 1); const L = Object.entries(c).sort((a, b) => b[1] - a[1]); if (!L.length) return empty('Nothing broke', 'Every tool call in this view was accepted.');
  const C = 2 * Math.PI * 76; let at = 0;
  return `<div class="donut" data-total="${B.length}"><div class="d"><svg viewBox="0 0 180 180" width="180" height="180" style="transform:rotate(-90deg)">${L.map(([m, n]) => { const d = n / B.length * C, o = `<circle data-m="${m}" data-n="${n}" data-act="mode" cx="90" cy="90" r="76" stroke="${MCOL[m]}" stroke-dasharray="${Math.max(1, d - 3)} ${C}" stroke-dashoffset="${-at}"/>`; at += d; return o; }).join('')}</svg><div class="mid"><b>${B.length}</b><span>failures in total</span></div></div><div class="ml">${L.map(([m, n]) => `<a href="#/failures" data-act="mode" data-m="${m}" data-n="${n}"><i class="sq" style="background:${MCOL[m]}"></i>${MODES[m][0]}<b class="n">${n}</b></a>`).join('')}</div></div>`;
}

/* runs */
const COLS = [['n','Run'],['prompt','Request'],['host','Served by'],['status','Result'],['broken','Tool calls'],['chatsN','Turns'],['seconds','Time'],['cost','Cost']];
const runVal = (r, k) => k === 'chatsN' ? r.chats.length : k === 'cost' || k === 'seconds' ? r[k] ?? -1 : r[k];
function runTable(list, full = true){
  const th = ([k, t]) => full ? `<th${['chatsN','seconds','cost'].includes(k) ? ' class="r"' : ''}${R.sort === k ? ` aria-sort="${R.dir > 0 ? 'ascending' : 'descending'}"` : ''}><button data-act="sort" data-k="${k}" data-tip="Sort by ${t.toLowerCase()}">${t}${ic('sort')}</button></th>` : `<th${['chatsN','seconds','cost'].includes(k) ? ' class="r"' : ''}>${t}</th>`;
  return `<table><thead><tr>${full ? `<th style="width:34px"><input type="checkbox" data-act="all" aria-label="Select every run on this page"${list.length && list.every(r => R.sel.has(r.n)) ? ' checked' : ''}></th>` : ''}${COLS.map(th).join('')}</tr></thead><tbody>${list.map(r => `<tr data-go="${href.run(r.n)}" class="${full && R.sel.has(r.n) ? 'sel' : ''}">${full ? `<td><input type="checkbox" data-act="pick" data-n="${r.n}" aria-label="Select run ${r.n}"${R.sel.has(r.n) ? ' checked' : ''}></td>` : ''}<td class="n mut">${r.n}</td><td><a href="${href.run(r.n)}" class="cut" style="display:block;max-width:230px;font-weight:500">${esc(r.prompt)}</a></td><td>${hostCell(r)}</td><td>${chip(r.status)}</td><td><span class="strip" data-tip="${r.tools.length ? `${r.tools.length} tool calls, ${r.broken} broken` : 'No tool calls'}">${r.tools.slice(0, 10).map(s => `<i class="${s.st}"></i>`).join('') || '<span class="mut">None</span>'}${r.tools.length > 10 ? `<span class="mut n">+${r.tools.length - 10}</span>` : ''}</span></td><td class="r n">${r.chats.length}</td><td class="r n">${sec(r.seconds)}</td><td class="r n">${usd(r.cost)}</td></tr>`).join('')}</tbody></table>`;
}
function filtered(){
  const q = R.q.toLowerCase();
  return pool().filter(r => (!R.status || (R.status === 'bad' ? !r.passed : R.status === 'good' ? r.passed : r.status === R.status)) && (!R.host || r.key === R.host) && (!R.model || r.model === R.model) && (!R.tool || r.tools.some(s => s.name === R.tool)) && (!q || [r.prompt, r.host, r.id, r.reply, MODEL(r.model), '#' + r.n, r.n, ...r.tools.map(s => s.name + s.args)].join(' ').toLowerCase().includes(q)))
    .sort((a, b) => { const x = runVal(a, R.sort), y = runVal(b, R.sort); return (x > y ? 1 : x < y ? -1 : a.n - b.n) * R.dir; });
}
const SIZE = 20;
V.runs = () => {
  const toolNames = [...new Set(pool().flatMap(r => r.tools.map(s => s.name)))].sort(), H = hosts(), models = [...new Set(H.map(h => h.model))];
  if (R.host && !H.find(h => h.key === R.host)) R.host = '';
  const opt = (v, t, c) => `<option value="${esc(v)}"${v === c ? ' selected' : ''}>${esc(t)}</option>`;
  return head('Runs', 'One row per spoken request. Open a run to see what the model was thinking and what the host sent back.', `<div class="row">${segs('rview', [['table', 'Table', 'One row per run'], ['matrix', 'Matrix', 'Every request against every host']], R.view, 'Layout')}<button class="btn" data-act="csv" data-tip="Download the runs matching your filters">${ic('down')}Export CSV</button></div>`) +
  `<section class="card"><div class="tools"><label class="inp grow" style="min-width:220px">${ic('search')}<input id="rq" type="search" placeholder="Search requests, hosts or arguments" aria-label="Search runs" value="${esc(R.q)}"></label>
    ${segs('rstatus', [['','All'],['good', ds.mine ? 'Clean' : 'Done'],['bad','Failed']], ['','good','bad'].includes(R.status) ? R.status : '', 'Result')}
    <select data-f="host" aria-label="Host">${opt('', 'Any host', R.host)}${H.map(h => opt(h.key, `${h.host}, ${MODEL(h.model)}`, R.host)).join('')}</select>
    ${models.length > 1 ? `<select data-f="model" aria-label="Model">${opt('', 'Any model', R.model)}${models.map(m => opt(m, MODEL(m), R.model)).join('')}</select>` : ''}
    <select data-f="tool" aria-label="Tool">${opt('', 'Any tool', R.tool)}${toolNames.map(t => opt(t, t, R.tool)).join('')}</select></div><div id="rlist">${runList()}</div></section><div id="rbulk">${bulk()}</div>`;
};
function runList(){
  const L = filtered(); if (!L.length) return empty('No runs match', 'Try fewer filters or a different word.', '<button class="btn" data-act="clear">Clear filters</button>');
  if (R.view === 'matrix') return matrix(L);
  const pages = Math.ceil(L.length / SIZE); R.page = Math.min(R.page, pages - 1); const a = R.page * SIZE, on = R.q || R.status || R.host || R.model || R.tool;
  return `<div class="tw">${runTable(L.slice(a, a + SIZE))}</div><div class="foot"><span class="grow n">${a + 1} to ${Math.min(a + SIZE, L.length)} of ${L.length} runs${on ? ' <button class="btn sm" style="margin-left:8px" data-act="clear">Clear filters</button>' : ''}</span><button class="btn sm ic" data-act="page" data-d="-1"${R.page ? '' : ' disabled'} aria-label="Previous page" data-tip="Previous page">${ic('left')}</button><span class="n">${R.page + 1} of ${pages}</span><button class="btn sm ic" data-act="page" data-d="1"${R.page < pages - 1 ? '' : ' disabled'} aria-label="Next page" data-tip="Next page">${ic('right')}</button></div>`;
}
function matrix(L){
  const ids = [...new Set(L.map(r => r.id))], keys = hosts().map(h => h.key).filter(k => L.some(r => r.key === k)); if (ids.length > 60) return empty('Too many different requests for a matrix', 'Narrow the list with a filter, or use the table.');
  const at = {}; L.forEach(r => at[r.key + r.id] = at[r.key + r.id] || r);
  return `<div class="tw"><div class="mx" style="grid-template-columns:190px repeat(${ids.length},minmax(18px,1fr))">${keys.map(k => { const h = hostBy(k); return `<a class="rh" href="${href.host(k)}" data-tip="${esc(h.host + ', ' + MODEL(h.model))}">${ava(h.host, 's')}<span>${esc(h.host)} <span class="mut">${h.pass}/${h.n}</span></span></a>` + ids.map(id => { const r = at[k + id]; return r ? `<a class="q ${r.status}" href="${href.run(r.n)}" aria-label="${esc(h.host + ', ' + r.prompt + ', ' + ST[r.status][0])}" data-tip="${esc(`“${r.prompt}”\n${h.host}: ${ST[r.status][0]}`)}"></a>` : '<span></span>'; }).join(''); }).join('')}</div></div><div class="foot"><div class="lg">${Object.entries(ST).filter(([k]) => L.some(r => r.status === k)).map(([, [t, c]]) => `<span><i style="background:${COL[c]}"></i>${t}</span>`).join('')}</div></div>`;
}
const bulk = () => R.sel.size ? `<div class="bulk"><span class="n">${R.sel.size} selected</span>${R.sel.size === 2 ? `<button class="btn sm" data-act="cmpsel">${ic('compare')}Compare hosts</button>` : ''}<button class="btn sm" data-act="csvsel">${ic('down')}Export</button><button class="btn sm ic" data-act="unsel" aria-label="Clear selection" data-tip="Clear selection">${ic('x')}</button></div>` : '';

/* run detail */
const ACTION = {set_light:'Changed the lights', set_climate:'Set the thermostat', set_lock:'Moved a lock', set_cover:'Moved a blind or door', get_state:'Looked around the house', add_to_list:'Added to a list', start_timer:'Started a timer'};
const WHY = {null:'Rejected. An empty value arrived as the word "null".', none:'Rejected. An empty value arrived as the word "None".', double:'Rejected. The text arrived quoted twice.', other:'Rejected by the tool.', lost:'Accepted, but the mode arrived empty.'};
V.run = n => {
  const r = ds.runs[+n - 1]; if (!r) return empty('No such run', `There is no run ${esc(n)} in this data.`, '<a class="btn" href="#/runs">All runs</a>');
  const same = ds.runs.filter(x => x.id === r.id && x.variant === r.variant && x.model === r.model && x.n !== r.n).slice(0, 8), good = same.find(x => x.passed && x.route !== 'default') || same[0];
  const list = pool(), i = list.indexOf(r), rounds = []; let cur; r.steps.forEach((s, k) => { if (s.t === 'chat' || !cur) rounds.push(cur = {t:s.s, st:'ok', k}); if (s.t === 'tool' && s.st !== 'ok' && cur.st !== 'bad') cur.st = s.st; });
  if (r.status === 'refused') rounds[0].st = 'ref'; let clock = 0;
  const prev = i > 0 ? list[i - 1] : null, next = i >= 0 ? list[i + 1] : null;
  return `<div class="ph"><div class="row" style="gap:15px">${ava(r.host, 'l')}</div><div class="grow"><div class="row wrap"><h1>${esc(r.prompt)}</h1>${chip(r.status)}</div><p>${esc(r.host)} serving ${esc(MODEL(r.model))}${ds.mine ? '' : r.variant === 'fixed' ? ', with the fix' : ', as shipped'}</p></div>
    <div class="row wrap">${prev ? `<a class="btn ic" href="${href.run(prev.n)}" aria-label="Previous run" data-tip="Previous run" data-kbd="J">${ic('left')}</a>` : ''}${next ? `<a class="btn ic" href="${href.run(next.n)}" aria-label="Next run" data-tip="Next run" data-kbd="K">${ic('right')}</a>` : ''}<button class="btn ic" data-act="share" aria-label="Copy link" data-tip="Copy a link to this run">${ic('link')}</button>${good ? `<a class="btn" href="#/compare/${encodeURIComponent(r.key)}/${encodeURIComponent(good.key)}/${encodeURIComponent(r.id)}" data-tip="See it beside ${esc(good.host)}">${ic('compare')}Compare</a>` : ''}<button class="btn p" data-act="play" data-tip="Watch the run unfold at double speed" data-kbd="P">${ic('play')}Play</button></div></div>
  <section class="card" style="margin-bottom:14px"><div class="stepper">${rounds.map((x, k) => `<button class="st go" data-act="jump" data-k="${x.k}" style="--sc:${COL[x.st]}" data-tip="Jump to model call ${k + 1}"><em>${x.st === 'ok' || x.st === 'rep' ? ic('tick') : ic('x')}</em><b>Call ${k + 1}</b><small>${x.t != null ? sec(x.t) : ''}</small></button>`).join('')}<div class="st go" style="--sc:${r.passed ? COL.ok : COL.bad}"><em>${ic(r.passed ? 'tick' : 'x')}</em><b>${r.passed ? 'Finished' : 'Gave up'}</b><small>${sec(r.seconds)}</small></div></div></section>
  <div class="two"><section class="card"><div class="ch"><h2>What happened</h2></div><div class="cb"><ol class="tl" id="tl">${r.steps.map((s, k) => {
      if (s.t === 'chat') { const at = clock; clock += s.s || 0; return `<li data-k="${k}" data-s="${s.s || .4}"><span class="ti">${ic('spark')}</span><div><h3>${s.think ? 'The model thought' : r.status === 'refused' ? 'The host refused the request' : k === r.steps.length - 1 ? 'The model replied' : 'The model decided'}<small class="n">${esc(s.host || r.host)}, ${at.toFixed(1)} s in</small></h3><p>${esc(s.think || (k === r.steps.length - 1 ? r.reply || (r.status === 'refused' ? r.reason : '') : 'No reasoning was recorded for this call.'))}</p></div></li>`; }
      return `<li data-k="${k}" data-s=".5" class="${s.st}"><span class="ti">${ic({ok:'tick', rep:'wrench', lost:'dot', bad:'x'}[s.st])}</span><div><h3>${s.st === 'ok' || s.st === 'rep' ? esc(ACTION[s.name] || s.name) : s.st === 'lost' ? 'Lost a value on the way' : 'The tool rejected the call'}<small class="mono">${esc(s.name)}</small></h3><div class="code">${markArgs(s.args, s.st)}</div><div class="res">${s.st === 'rep' ? 'Repaired before the tool ran, and marked on the trace.' : s.st === 'ok' ? '' : WHY[modeOf(s)]} ${s.st === 'bad' ? `<a href="#/checker" data-act="tocheck" data-n="${r.n}" data-k="${k}" style="text-decoration:underline;text-underline-offset:3px">See the repair</a>` : ''}</div></div></li>`; }).join('')}</ol>
      <div class="verd ${r.passed ? '' : 'f'}" style="margin-top:20px">${ic(r.passed ? 'tick' : 'x')}<div><b>${r.passed ? (ds.mine ? 'Every call was clean' : 'Done exactly as asked') : r.status === 'refused' ? 'The model never ran' : /max_turns/.test(r.reason) ? 'Gave up after 8 model calls' : ds.mine ? 'At least one call was broken' : 'The house ended up wrong'}</b>${!r.passed && !/max_turns|BadRequest/.test(r.reason || '') && r.reason ? `<div>${esc(r.reason)}</div>` : ''}</div></div></div></section>
    <div class="stack"><section class="card"><div class="ch"><h2>Details</h2></div><div class="cb">${[['Run', r.n], ['Served by', `<a href="${href.host(r.key)}" style="text-decoration:underline;text-underline-offset:3px">${esc(r.host)}</a>`], ['Route', `<span class="mono" style="font-size:13px">${esc(r.route)}</span>`], ['Model', esc(MODEL(r.model))], ['Model calls', r.chats.length], ['Tool calls', `${r.tools.length}${r.broken ? `, ${r.broken} broken` : ''}`], ['Tokens', r.tin != null ? `${num(r.tin)} in, ${num(r.tout)} out` : 'n/a'], ['Billed', usd(r.cost)]].map(([k, v]) => `<div class="kv"><span>${k}</span><b class="n">${v}</b></div>`).join('')}</div></section>
    ${ds.mine ? '' : `<section class="card"><div class="ch"><h2>What changed in the house</h2></div><div class="cb">${(r.changes || []).length ? r.changes.map(c => { const [k, v] = c.split(/: (.*)/s); return `<div class="kv"><span>${esc(cap((k.split('.').slice(1).join(' ') || k).replaceAll('_', ' ').replace(/ c$/, '')))}</span><b>${esc(v).replaceAll('_', ' ').replace('→', 'to')}${/_c$/.test(k) ? ' °C' : ''}</b></div>`; }).join('') : `<p class="mut">Nothing changed${r.passed ? ', which is what this request needed.' : '.'}</p>`}</div></section>`}
    ${same.length ? `<section class="card"><div class="ch"><h2>Same request, other hosts</h2></div><div class="cb">${same.map(x => `<a class="lk" href="${href.run(x.n)}">${ava(x.host, 's')}<span class="cut">${esc(x.host)}</span>${chip(x.status)}</a>`).join('')}</div></section>` : ''}</div></div>`;
};

/* hosts */
const HS = {k:'rate', d:-1};
V.hosts = () => {
  const L = [...hosts()].sort((a, b) => { const g = h => HS.k === 'pass' ? h.pass / h.n : HS.k === 'cost' ? h.cost ?? 1e9 : h[HS.k]; const x = g(a), y = g(b); return (x > y ? 1 : x < y ? -1 : 0) * HS.d; });
  const th = (k, t, r) => `<th${r ? ' class="r"' : ''}${HS.k === k ? ` aria-sort="${HS.d > 0 ? 'ascending' : 'descending'}"` : ''}><button data-act="hsort" data-k="${k}" data-tip="Sort by ${t.toLowerCase()}">${t}${ic('sort')}</button></th>`;
  return head('Hosts', 'A host is the company running the model. The weights are the same, so differences here come from how each one serves them.', `<a class="btn p" href="#/routing" data-tip="Turn these results into a routing rule">${ic('route')}Build a routing rule</a>`) +
  `<section class="card tw"><table><thead><tr><th style="width:40px"><span class="skip">Pin</span></th>${th('host', 'Host')}${th('rate', 'Broken calls')}<th></th>${th('pass', ds.mine ? 'Clean runs' : 'Runs done', 1)}${th('p50', 'Typical call', 1)}${th('p95', 'Slow call', 1)}${th('cost', 'Cost per run', 1)}</tr></thead><tbody>${L.map(h => `<tr data-go="${href.host(h.key)}"><td>${pinBtn(h.key)}</td><td><a href="${href.host(h.key)}">${hostCell(h)}</a></td><td class="n" style="font-weight:550">${rateText(h)}</td><td style="min-width:150px">${meter(h)}</td><td class="r n">${h.pass} of ${h.n}</td><td class="r n">${h.refused || !h.lat.length ? 'n/a' : sec(h.p50)}</td><td class="r n">${h.refused || !h.lat.length ? 'n/a' : sec(h.p95)}</td><td class="r n">${usd(h.cost)}</td></tr>`).join('')}</tbody></table></section>`;
};
const pinBtn = (k, big) => { const on = pins.includes(k); return `<button class="btn ${big ? '' : 'sm'} ic ${on ? 'on' : ''}" ${big ? '' : 'style="border-color:transparent;background:none"'} data-act="pin" data-k="${esc(k)}" aria-pressed="${on}" aria-label="${on ? 'Unpin' : 'Pin'} host" data-tip="${on ? 'Remove from the sidebar' : 'Pin to the sidebar'}">${ic('star')}</button>`; };
V.host = (key, tab = 'overview') => {
  const h = hostBy(key); if (!h) return empty('No such host', 'It may belong to a different set of runs.', '<a class="btn" href="#/hosts">All hosts</a>');
  const brk = h.runs.flatMap(r => r.tools.filter(s => s.st === 'bad' || s.st === 'lost').map(s => ({r, s, m:modeOf(s)}))), tools = {};
  h.runs.forEach(r => r.tools.forEach(s => { const t = tools[s.name] = tools[s.name] || {n:0, b:0}; t.n++; if (s.st === 'bad' || s.st === 'lost') t.b++; }));
  const T = Object.entries(tools).sort((a, b) => b[1].n - a[1].n), H = hosts(), rank = [...H].filter(x => x.model === h.model).sort((a, b) => a.rate - b.rate || b.pass - a.pass).findIndex(x => x.key === h.key) + 1, peers = H.filter(x => x.model === h.model).length;
  const tabs = [['overview','Overview'],['runs','Runs',h.n],['tools','Tools',T.length],['broken','Broken calls',h.broken]];
  const toolRows = `<div class="tw"><table><thead><tr><th>Tool</th><th class="r">Calls</th><th class="r">Broken</th><th>Accepted</th><th></th></tr></thead><tbody>${T.map(([n, t]) => `<tr><td><b style="font-weight:550">${esc(ACTION[n] || n)}</b><div class="mono mut" style="font-size:13px">${esc(n)}</div></td><td class="r n">${t.n}</td><td class="r n">${t.b}</td><td style="min-width:130px"><div class="meter"><i style="width:${(1 - t.b / t.n) * 100}%;background:${COL.ok}"></i><i style="width:${t.b / t.n * 100}%;background:${COL.bad}"></i></div></td><td class="n">${pct(1 - t.b / t.n)}</td></tr>`).join('')}</tbody></table></div>`;
  const body = tab === 'runs' ? `<section class="card tw">${runTable(h.runs, false)}</section>` : tab === 'tools' ? `<section class="card">${T.length ? toolRows : empty('No tool calls', 'The host refused every request before the model could call a tool.')}</section>` : tab === 'broken' ? `<section class="card">${brokenTable(brk, false)}</section>` :
  `<div class="card strip4"><div><span>Broken calls</span><strong>${h.refused ? 'All' : pct(h.rate)}</strong><span>${h.refused ? 'refused' : `${h.broken} of ${h.tools}`}</span></div><div><span>${ds.mine ? 'Clean runs' : 'Runs done'}</span><strong>${h.pass} of ${h.n}</strong><span>${pct(h.pass / h.n)}</span></div><div><span>Typical model call</span><strong>${h.lat.length ? sec(h.p50) : 'n/a'}</strong><span>${h.lat.length ? `1 in 20 takes over ${sec(h.p95)}` : ''}</span></div><div><span>Billed per run</span><strong>${usd(h.cost)}</strong><span>${peers > 1 ? `Reliability rank ${rank} of ${peers}` : ''}</span></div></div>
  <div class="two"><div class="stack"><section class="card"><div class="ch"><h2>How long each model call took</h2></div><div class="cb">${h.lat.length > 1 ? latency(h) : empty('No timings', 'This data has no call durations.')}</div></section><section class="card"><div class="ch"><h2>Success by tool</h2></div>${T.length ? toolRows : empty('No tool calls', 'The host refused every request before the model could call a tool.')}</section></div>
  <div class="stack"><section class="card"><div class="ch"><h2>Setup</h2></div><div class="cb">${[['Model', esc(MODEL(h.model))], ['Route', `<span class="mono" style="font-size:13px">${esc(h.route)}</span>`], ...(ds.mine ? [] : [['Temperature', 0], ['Most model calls per run', 8], ['Tools offered', 7], ['Version', ver === 'fixed' ? 'With the fix' : 'As shipped']])].map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`).join('')}</div></section>
  <section class="card"><div class="ch"><h2>How it broke</h2></div><div class="cb">${h.refused ? `<p class="mut">${MODES.refused[2]}</p>` : brk.length ? Object.entries(brk.reduce((a, b) => (a[b.m] = (a[b.m] || 0) + 1, a), {})).sort((a, b) => b[1] - a[1]).map(([m, n]) => `<a class="lk" href="${href.host(h.key, 'broken')}"><i class="sq" style="background:${MCOL[m]}"></i>${MODES[m][0]}<b class="n" style="margin-left:auto">${n}</b></a>`).join('') : '<p class="mut">It didn\'t. Every call was accepted.</p>'}</div></section></div></div>`;
  return `<div class="ph">${ava(h.host, 'l')}<div class="grow"><h1>${esc(h.host)}</h1><p>Serving ${esc(MODEL(h.model))}</p></div><div class="row wrap">${pinBtn(h.key, true)}<button class="btn" data-act="hcmp" data-k="${esc(h.key)}" data-tip="Put it beside another host">${ic('compare')}Compare</button><button class="btn" data-act="copyroute" data-k="${esc(h.key)}" data-tip="Copy the OpenRouter setting that uses only this host">${ic('copy')}Copy route</button></div></div>
  <nav class="tabs" aria-label="Host sections"><i></i>${tabs.map(([k, t, n]) => `<a href="${href.host(h.key, k === 'overview' ? '' : k)}"${k === tab ? ' aria-current="page"' : ''}>${t}${n != null ? `<small>${n}</small>` : ''}</a>`).join('')}</nav><div class="${tab === 'overview' ? '' : 'enter'}">${body}</div>`;
};
function latency(h){
  const pts = h.runs.flatMap(r => r.chats.filter(s => s.s != null).map(s => ({s:s.s, r}))), W = 760, Ht = 230, top = Math.max(...pts.map(p => p.s)), step = [.5, 1, 2, 5, 10, 20, 50].find(s => top / s <= 5) || 100, max = Math.ceil(top / step) * step, x = i => 36 + i / (pts.length - 1) * (W - 44), y = v => 8 + (1 - v / max) * (Ht - 36);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.s).toFixed(1)}`).join('');
  setTimeout(() => { const el = $('#lat'); if (el) el._p = {pts, W, Ht, x, y, h}; });
  return `<div class="plot" id="lat"><svg viewBox="0 0 ${W} ${Ht}" role="img" aria-label="Model call times for ${esc(h.host)}">${Array.from({length: Math.round(max / step) + 1}, (_, i) => `<line class="gl" x1="36" x2="${W - 8}" y1="${y(i * step)}" y2="${y(i * step)}"/><text x="28" y="${y(i * step) + 4}" text-anchor="end">${+(i * step).toFixed(1)}s</text>`).join('')}<path d="${line}L${x(pts.length - 1)} ${y(0)}L36 ${y(0)}Z" fill="${COL.ok}" opacity=".1"/><path d="${line}" fill="none" stroke="${COL.ok}" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke" pathLength="1" stroke-dasharray="1" style="animation:draw 1s var(--out)"/><line x1="36" x2="${W - 8}" y1="${y(h.p95)}" y2="${y(h.p95)}" stroke="${COL.bad}" stroke-dasharray="3 5" stroke-width="1.5"/><text x="${W - 8}" y="${y(h.p95) - 7}" text-anchor="end">Slowest 1 in 20</text><text x="36" y="${Ht - 4}">First call</text><text x="${W - 8}" y="${Ht - 4}" text-anchor="end">Call ${pts.length}</text></svg><div class="cur"></div></div>`;
}

/* failures */
const brokenTable = (L, withHost = true, lim = 40) => L.length ? `<div class="tw"><table><thead><tr>${withHost ? '<th>Served by</th>' : ''}<th>Request</th><th>What the host sent</th><th>Problem</th></tr></thead><tbody>${L.slice(0, lim).map(b => `<tr data-go="${href.run(b.r.n)}">${withHost ? `<td>${hostCell(b.r)}</td>` : ''}<td style="max-width:240px"><a href="${href.run(b.r.n)}">${esc(b.r.prompt)}</a></td><td style="min-width:280px"><div class="code">${b.s ? markArgs(b.s.args, b.s.st) : esc(b.r.reason)}</div></td><td><span class="chip ${b.m === 'lost' ? 'lost' : b.m === 'refused' ? '' : 'bad'}">${MODES[b.m][0]}</span></td></tr>`).join('')}</tbody></table></div>${L.length > lim ? `<div class="foot">Showing the first ${lim} of ${L.length}. Pick a problem above, or open a host, to narrow it down.</div>` : ''}` : empty('Nothing broke here', 'Every tool call was accepted.');
V.failures = () => {
  const B = breaks(), c = {}; B.forEach(b => (c[b.m] = c[b.m] || []).push(b)); if (failMode && !c[failMode]) failMode = '';
  return head('Failures', B.length ? `${[B.length - (c.refused || []).length && `${B.length - (c.refused || []).length} broken calls`, c.refused && `${c.refused.length} refused requests`].filter(Boolean).join(' and ')}. Pick a problem to see every example.` : 'Nothing broke in this view.', `<button class="btn" data-act="alert" data-tip="Copy a Sentry search that finds repaired calls, to use as an alert">${ic('copy')}Copy Sentry alert query</button>`) +
  Object.entries(c).sort((a, b) => b[1].length - a[1].length).map(([m, L]) => `<button class="mode" data-act="fmode" data-m="${m}" aria-pressed="${m === failMode}"><div><h3><i class="sq" style="background:${MCOL[m]}"></i>${MODES[m][0]}</h3><p>${MODES[m][2]}</p><p style="margin-top:4px;color:var(--text)">${[...new Set(L.map(b => b.r.host))].map(esc).join(', ')}</p></div><div><div class="code">Meant <mark class="good">${esc(MODES[m][3])}</mark></div><div class="code">Sent&nbsp; <mark class="${m === 'lost' ? 'lost' : ''}">${esc(MODES[m][4])}</mark></div></div><strong class="n">${L.length}</strong></button>`).join('') +
  `<section class="card" id="flist" style="margin-top:18px"><div class="ch"><h2>${failMode ? MODES[failMode][0] : 'Every broken call'}</h2>${failMode ? '<button class="btn sm end" data-act="fmode" data-m="">Show all</button>' : ''}</div>${brokenTable(failMode ? c[failMode] : B)}</section>`;
};

/* compare */
V.compare = (a, b, id) => {
  const H = hosts('as-shipped').length && !ds.mine ? hosts() : hosts(); if (H.length < 2) return empty('You need two hosts to compare', 'This set of runs has only one.', '<a class="btn" href="#/import">Import more runs</a>');
  const A = H.find(h => h.key === a) || H.find(h => h.host === 'Decart') || H[0], Bx = H.find(h => h.key === b && h.key !== A.key) || H.find(h => h.key !== A.key && h.model === A.model && !h.rate) || H.find(h => h.key !== A.key);
  const ids = [...new Set(A.runs.map(r => r.id))].filter(i => Bx.runs.some(r => r.id === i)), ti = ids.includes(id) ? id : ids.includes('office_72f_cool') ? 'office_72f_cool' : ids[0];
  const opt = (c, not) => H.filter(h => h.key !== not).map(h => `<option value="${esc(h.key)}"${h.key === c ? ' selected' : ''}>${esc(h.host)}, ${esc(MODEL(h.model))}</option>`).join('');
  const duel = (t, x, y, f, low) => { const m = Math.max(x, y) || 1, w = x === y ? 0 : (x < y) === low ? 1 : 2; return `<div class="duel"><b class="r">${f(x)}</b><div><i class="${w === 1 ? 'w' : ''}" style="width:${x / m * 100}%"></i></div><span>${t}</span><div><i class="${w === 2 ? 'w' : ''}" style="width:${y / m * 100}%"></i></div><b>${f(y)}</b></div>`; };
  const col = h => { const r = h.runs.find(x => x.id === ti); return r ? `<section class="card"><div class="ch">${hostCell(h)}<span class="end">${chip(r.status)}</span></div><div class="cb"><ol class="tl">${r.steps.map((s, k) => s.t === 'chat' ? (s.think ? `<li><span class="ti">${ic('spark')}</span><div><p>${esc(s.think.length > 230 ? s.think.slice(0, 230) + '…' : s.think)}</p></div></li>` : '') : `<li class="${s.st}"><span class="ti">${ic({ok:'tick', rep:'wrench', lost:'dot', bad:'x'}[s.st])}</span><div><div class="code">${esc(s.name)} ${markArgs(s.args, s.st, s.st === 'ok')}</div></div></li>`).join('')}</ol><div class="foot" style="margin:16px -18px -18px"><span class="grow">${r.chats.length} model calls, ${sec(r.seconds)}, ${usd(r.cost)}</span><a class="btn sm" href="${href.run(r.n)}">Open run</a></div></div></section>` : `<section class="card">${empty('No matching run', '')}</section>`; };
  return head('Compare', 'Two hosts, the same request, side by side.') +
  `<div class="vs"><select data-cmp="a" aria-label="First host">${opt(A.key, Bx.key)}</select><button class="btn ic" data-act="swap" aria-label="Swap sides" data-tip="Swap sides">${ic('swap')}</button><select data-cmp="b" aria-label="Second host">${opt(Bx.key, A.key)}</select></div>
  <section class="card" style="margin-bottom:14px"><div class="cb">${duel('Broken calls', A.rate, Bx.rate, pct, true)}${duel(ds.mine ? 'Clean runs' : 'Runs done', A.pass / A.n, Bx.pass / Bx.n, pct, false)}${A.lat.length && Bx.lat.length ? duel('Typical model call', A.p50, Bx.p50, sec, true) : ''}${A.cost && Bx.cost ? duel('Cost per run', A.cost, Bx.cost, usd, true) : ''}</div></section>
  ${ids.length ? `<div class="ask"><label for="cmpt" class="mut">Request</label><select id="cmpt" data-cmp="t">${ids.map(i => `<option value="${esc(i)}"${i === ti ? ' selected' : ''}>${esc(A.runs.find(r => r.id === i).prompt)}</option>`).join('')}</select></div><div class="two even" style="align-items:start">${col(A)}${col(Bx)}</div>` : `<section class="card">${empty('They share no requests', 'The totals above still compare. To see runs side by side, give both hosts the same task name.')}</section>`}`;
};

/* cost */
const SENTRY = [['Z.AI','GLM-5.3',.0386,.1603],['Decart','GLM-5.3',.0248,.0390],['Cloudflare','GLM-5.3',.0132,.0210],['Wafer','GLM-5.3',.0212,.0222],['ModelRun','Qwen3.8-27B',.0265,.0203],['DeepInfra','Qwen3.8-27B',.0608,.0309],['Wafer','DeepSeek-V4.1-Flash',.0020,.0052]];
let volume = store.get('hearth-vol', 50);
const vol = () => Math.round(10 ** (2 + volume / 100 * 4) / 100) * 100;
function bill(){ const L = hosts().filter(h => h.cost).sort((a, b) => a.cost - b.cost), m = Math.max(...L.map(h => h.cost)); return L.map(h => `<a class="hb" href="${href.host(h.key)}"><span class="cut">${esc(h.host)} <span class="mut">${esc(MODEL(h.model).split('-')[0])}</span></span><span class="t"><i style="width:${h.cost / m * 100}%;background:${h.rate > .05 ? COL.bad : COL.ok}"></i></span><b class="r n" style="font-weight:550">${usd(h.cost * vol())}</b></a>`).join(''); }
V.cost = () => {
  const H = hosts(), L = H.filter(h => h.cost); if (!L.length) return head('Cost and speed', '') + `<section class="card">${empty('No cost in this data', 'Add a cost to each row when you import, and the comparison shows up here.', '<a class="btn" href="#/import">Import runs</a>')}</section>`;
  const W = 620, Ht = 470, mx = Math.max(...L.map(h => h.cost)) * 1.15, my = Math.max(.1, ...L.map(h => h.rate)) * 1.18, x = v => 46 + v / mx * (W - 70), y = v => 14 + (1 - v / my) * (Ht - 62);
  const pr = L.map(h => ({h, x:x(h.cost), y:y(h.rate)})).sort((a, b) => a.x - b.x), near = [];
  pr.forEach(p => { const g = near.find(g => g.some(q => Math.abs(q.y - p.y) < 12 && Math.abs(q.x - p.x) < 60)); g ? g.push(p) : near.push([p]); });
  return head('Cost and speed', 'Cheap and reliable is bottom left. Broken calls cost extra, because every retry carries the whole conversation.') +
  `<div class="two even"><section class="card"><div class="ch"><h2>Price against broken calls</h2></div><div class="cb plot scat"><svg viewBox="0 0 ${W} ${Ht}" role="group" aria-label="Cost per run against share of broken calls">${[0, .25, .5, .75, 1].map(k => `<line class="gl" x1="46" x2="${W - 10}" y1="${y(my * k)}" y2="${y(my * k)}"/><text x="38" y="${y(my * k) + 4}" text-anchor="end">${Math.round(my * k * 100)}%</text>`).join('')}${[0, .5, 1].map(k => `<text x="${x(mx * k * .95)}" y="${Ht - 26}" text-anchor="${k ? 'middle' : 'start'}">${usd(+(mx * k * .95).toPrecision(2))}</text>`).join('')}<text x="${W / 2}" y="${Ht - 4}" text-anchor="middle">Cost per run</text>${pr.map(p => `<a href="${href.host(p.h.key)}" aria-label="${esc(p.h.host)}" data-tip="${esc(`${p.h.host}, ${MODEL(p.h.model)}\n${usd(p.h.cost)} per run, ${pct(p.h.rate)} broken`)}"><circle cx="${p.x}" cy="${p.y}" r="9" fill="${p.h.rate > .05 ? COL.bad : COL.ok}"/></a>`).join('')}${near.map(g => { const a = Math.min(...g.map(p => p.x)), b = Math.max(...g.map(p => p.x)), left = b > W - 130, names = [...new Set(g.sort((m, n) => m.x - n.x).map(p => p.h.host))], long = g.length > 1; return `<text x="${long ? a - 6 : left ? a - 16 : b + 16}" y="${g[0].y + (long ? -17 : 4)}" text-anchor="${left && !long ? 'end' : 'start'}" style="fill:var(--text)">${esc(names.length > 4 ? names.slice(0, 4).join(', ') + ` and ${names.length - 4} more` : names.join(', '))}</text>`; }).join('')}</svg></div></section>
  <section class="card"><div class="ch"><h2>What it would cost you</h2></div><div class="cb"><div class="sl"><div><label for="vol">Agent runs per month</label><output id="volo">${num(vol())}</output></div><input type="range" id="vol" min="0" max="100" value="${volume}" style="--p:${volume}%"></div><div id="bill">${bill()}</div></div></section></div>
  <div class="two even">${ds.mine ? '' : `<section class="card"><div class="ch"><h2>Sentry's estimate against the real bill</h2><p style="margin-top:0">Sentry prices every host from one list price. As shipped, across each host's 24 runs.</p></div><div class="cb">${SENTRY.map(([h, m, e, b]) => `<div class="hb" data-tip="${esc(`${h}, ${m}\nEstimated ${usd(e)}, billed ${usd(b)}`)}"><span class="cut">${h} <span class="mut">${m.split('-')[0]}</span></span><span class="t"><i class="e" style="width:${e / .1603 * 100}%"></i><i style="width:${b / .1603 * 100}%;background:${b / e > 1.1 ? COL.bad : COL.ok}"></i></span><b class="r n" style="font-weight:550">${(b / e).toFixed(2)}×</b></div>`).join('')}<div class="lg" style="margin-top:12px"><span><i style="background:#a3a8b5"></i>Estimated</span><span><i style="background:${COL.bad}"></i>Billed above it</span><span><i style="background:${COL.ok}"></i>Billed near or below</span></div></div></section>`}
  <section class="card"><div class="ch"><h2>Model call times</h2><p style="margin-top:0">From a typical call to the slowest 1 in 20.</p></div><div class="cb">${(() => { const S = H.filter(h => h.lat.length && !h.refused).sort((a, b) => a.p95 - b.p95), m = Math.max(...S.map(h => h.p95), .1); return S.map(h => `<a class="hb" href="${href.host(h.key)}" data-tip="Typical ${sec(h.p50)}\nSlow ${sec(h.p95)}"><span class="cut">${esc(h.host)} <span class="mut">${esc(MODEL(h.model).split('-')[0])}</span></span><span class="t"><i style="margin-left:${h.p50 / m * 100}%;width:${Math.max(1, (h.p95 - h.p50) / m * 100)}%;background:linear-gradient(90deg,${COL.ok},${COL.rep})"></i></span><b class="r n" style="font-weight:550">${sec(h.p95)}</b></a>`).join('') || empty('No timings', 'This data has no call durations.'); })()}</div></section></div>`;
};

/* checker */
const N = t => ({anyOf:[t, {type:'null'}]}), E = (...e) => ({type:'string', enum:e}), S = {type:'string'}, I = {type:'number'};
const AREA = E('living_room','kitchen','bedroom','bathroom','hallway','office','garage','patio','downstairs','upstairs');
const SCHEMAS = {
  set_light:{type:'object', properties:{on:{type:'boolean'}, area:N(S), lights:N({type:'array'}), brightness:N(I), color:N(E('warm_white','daylight','red','orange','yellow','green','blue','purple','pink'))}, required:['on','area','lights','brightness','color']},
  set_climate:{type:'object', properties:{area:E('living_room','bedroom','office'), temperature_c:N(I), mode:N(E('off','heat','cool','auto','eco'))}, required:['area','temperature_c','mode']},
};
const SAMPLES = [['Empty as "null"','{"area": "kitchen", "brightness": 0, "color": "null", "lights": null, "on": false}','set_light'],['Python\'s None',"{'on': False, 'area': 'kitchen', 'lights': None, 'brightness': None, 'color': 'None'}",'set_light'],['Quoted twice','{"area":"office","temperature_c":21,"mode":"\\"eco\\""}','set_climate'],['Clean call','{"area": "office", "temperature_c": 22.2, "mode": "cool"}','set_climate']];
const CK = {args:SAMPLES[0][1], schema:JSON.stringify(SCHEMAS.set_light, null, 2)};
function check(raw, schemaText){
  let args, schema = null, out = []; raw = raw.trim(); if (!raw) return {blank:true};
  if (schemaText.trim()) { try { schema = JSON.parse(schemaText); schema = schema.function?.parameters || schema.parameters || schema.input_schema || schema; } catch { return {error:'The schema isn\'t valid JSON, so only the arguments were read.', where:'schema'}; } }
  try { args = JSON.parse(raw); } catch {
    let o = '', q = null; for (let i = 0; i < raw.length; i++) { const c = raw[i]; if (q) { if (c === '\\') { o += raw[++i] === "'" ? "'" : c + raw[i]; } else if (c === q) { o += '"'; q = null; } else o += c === '"' ? '\\"' : c; } else if (c === '"' || c === "'") { q = c; o += '"'; } else { const m = /^(True|False|None)\b/.exec(raw.slice(i)); if (m) { o += {True:'true', False:'false', None:'null'}[m[0]]; i += m[0].length - 1; } else o += c; } }
    try { args = JSON.parse(o); out.push({f:'all', from:'Python text', to:'JSON', why:'This was printed from Python instead of sent as JSON.', fix:true}); } catch (e) { return {error:'This isn\'t valid JSON. Check for a missing quote, comma or bracket.', where:'args'}; }
  }
  if (typeof args === 'string') { try { args = JSON.parse(args); out.push({f:'all', from:'a string', to:'an object', why:'The whole set of arguments was quoted as text.', fix:true}); } catch {} }
  if (!args || typeof args !== 'object' || Array.isArray(args)) return {error:'Tool arguments should be an object, like {"area": "kitchen"}.', where:'args'};
  const props = schema?.properties, vs = p => p.anyOf || p.oneOf || (Array.isArray(p.type) ? p.type.map(t => ({...p, type:t})) : [p]), nullable = p => vs(p).some(v => v.type === 'null') || p.nullable || (p.enum || []).includes(null);
  const fixed = {...args};
  for (const [k, v] of Object.entries(args)) {
    const p = props?.[k]; let x = v;
    if (props && !p && schema.additionalProperties !== true) out.push({f:k, from:v, why:'The tool has no field with this name.'});
    if (typeof x === 'string' && x.length > 1 && x[0] === '"' && x.at(-1) === '"') { try { const i = JSON.parse(x); if (typeof i === 'string') { out.push({f:k, from:v, to:i, why:'The text was quoted twice.', fix:true}); x = i; } } catch {} }
    if ((x === 'null' || x === 'None') && (!p || nullable(p))) { out.push({f:k, from:v, to:null, why:x === 'null' ? 'An empty value arrived as the word "null".' : 'An empty value arrived as Python\'s "None".', fix:true}); x = null; }
    fixed[k] = x;
    if (p) {
      const V = vs(p).filter(v => v.type !== 'null'), en = V.flatMap(v => v.enum || []), T = V.map(v => v.type).filter(Boolean), ty = Array.isArray(x) ? 'array' : typeof x;
      if (x === null) { if (!nullable(p)) out.push({f:k, from:null, why:`This field can't be empty.${en.length ? ` It takes ${en.join(', ')}.` : ''} If the model named a value, the host dropped it.`}); }
      else if (T.length && !T.includes(ty) && !(ty === 'number' && T.includes('integer') && Number.isInteger(x))) {
        if (ty === 'string' && (T.includes('number') || T.includes('integer')) && x.trim() && !isNaN(x)) { fixed[k] = +x; out.push({f:k, from:x, to:+x, why:'A number arrived as text.', fix:true}); } else if (ty === 'string' && T.includes('boolean') && /^(true|false)$/i.test(x)) { fixed[k] = /^true$/i.test(x); out.push({f:k, from:x, to:fixed[k], why:'True or false arrived as text.', fix:true}); } else out.push({f:k, from:x, why:`This should be ${T.join(' or ')}, not ${ty}.`});
      } else if (en.length && !en.includes(x)) { const near = en.find(e => String(e).toLowerCase() === String(x).toLowerCase().trim().replace(/[\s-]+/g, '_')); if (near) { fixed[k] = near; out.push({f:k, from:x, to:near, why:'Right value, written differently.', fix:true}); } else out.push({f:k, from:x, why:`Not one of the allowed values: ${en.join(', ')}.`}); }
    }
  }
  (schema?.required || []).filter(k => !(k in args)).forEach(k => { const p = props?.[k]; if (p && nullable(p)) { fixed[k] = null; out.push({f:k, from:undefined, to:null, why:'A required field was left out. It may be empty, so it is now.', fix:true}); } else out.push({f:k, from:undefined, why:'A required field is missing.'}); });
  return {out, fixed};
}
const show = v => v === undefined ? 'nothing' : typeof v === 'string' && ['Python text','a string','JSON','an object'].includes(v) ? v : JSON.stringify(v);
function checkOut(){
  const c = check(CK.args, CK.schema); if (c.blank) return empty('Paste some arguments', 'The result appears here as you type.'); if (c.error) return `<div class="verd f">${ic('x')}<div><b>Can't read the ${c.where === 'schema' ? 'schema' : 'arguments'}</b><div>${c.error}</div></div></div>`;
  const fix = c.out.filter(o => o.fix).length, left = c.out.length - fix, json = JSON.stringify(c.fixed, null, 2);
  return `<div class="verd ${left ? 'f' : ''}">${ic(left ? 'x' : c.out.length ? 'wrench' : 'tick')}<div><b>${!c.out.length ? 'These arguments are clean' : left ? `${left} ${left === 1 ? 'problem needs' : 'problems need'} a person` : `${fix} ${fix === 1 ? 'problem' : 'problems'}, all repairable`}</b><div>${!c.out.length ? 'The tool would accept them as they are.' : fix && left ? `Another ${fix} can be repaired safely.` : left ? 'There is no safe value to fill in automatically.' : 'No meaning was lost, so your agent can fix this and carry on.'}</div></div></div>
  ${c.out.length ? `<div style="margin:20px 0">${c.out.map(o => `<div class="iss"><code>${esc(o.f)}</code><div class="row wrap"><code class="code" style="margin:0"><mark>${esc(show(o.from))}</mark></code>${o.fix ? `<span class="mut">becomes</span><code class="code" style="margin:0"><mark class="good">${esc(show(o.to))}</mark></code>` : ''}</div><p>${esc(o.why)}</p></div>`).join('')}</div>` : '<div style="height:20px"></div>'}
  <div class="row" style="margin-bottom:8px"><label class="f grow" style="margin:0">${left ? 'Repaired as far as possible' : 'Ready to run'}</label><button class="btn sm" data-act="copy" data-t="${esc(json)}">${ic('copy')}Copy JSON</button></div><pre class="code">${esc(json)}</pre>`;
}
V.checker = () => head('Argument checker', 'Paste the arguments your agent received. It finds the damage hosts do to tool calls and repairs what can be repaired safely. Nothing leaves your browser.', `<a class="btn" href="https://github.com/codeswithroh/hearth/blob/main/hearth/agent.py" target="_blank" rel="noopener" data-tip="The same repair in Python, as Hearth runs it">${ic('git')}Get the Python version</a>`) +
  `<div class="two even" style="align-items:start"><section class="card"><div class="cb"><label class="f" for="ck-a">Arguments</label><div class="samples">${SAMPLES.map((s, i) => `<button class="btn sm" data-act="sample" data-i="${i}">${s[0]}</button>`).join('')}</div><textarea id="ck-a" spellcheck="false" style="min-height:130px">${esc(CK.args)}</textarea><label class="f" for="ck-s" style="margin-top:18px">Tool schema <span class="mut" style="font-weight:400">(optional, finds more)</span></label><textarea id="ck-s" spellcheck="false" placeholder="Paste the JSON schema of your tool">${esc(CK.schema)}</textarea></div></section><section class="card"><div class="cb" id="ck-o" aria-live="polite">${checkOut()}</div></section></div>`;

/* routing */
const RT = Object.assign({broken:5, cost:100, slow:100, model:'', how:'order', lang:'json'}, store.get('hearth-rt', {}));
const rtLists = () => { const M = [...new Set(hosts().map(h => h.model))]; if (!M.includes(RT.model)) RT.model = M.includes('z-ai/glm-5.3') ? 'z-ai/glm-5.3' : M[0]; const all = hosts().filter(h => h.model === RT.model && h.route !== 'default'), mc = Math.max(...all.map(h => h.cost || 0)), ms = Math.max(...all.filter(h => !h.refused).map(h => h.p95 || 0), 0), maxC = mc * RT.cost / 100, maxS = ms * RT.slow / 100; return {M, maxC, maxS, L:all.map(h => ({h, why:h.refused ? 'refuses every request' : h.rate * 100 > RT.broken + 1e-9 ? `${pct(h.rate)} broken` : (h.cost || 0) > maxC * 1.0001 ? 'too expensive' : h.p95 > maxS * 1.0001 ? 'too slow' : ''})).sort((a, b) => !!a.why - !!b.why || a.h.rate - b.h.rate || (a.h.cost || 0) - (b.h.cost || 0))}; };
function rtSnippet(x){
  const prov = RT.how === 'order' ? {order:x.L.filter(l => !l.why).map(l => l.h.route), allow_fallbacks:false} : {ignore:[...new Set(x.L.filter(l => l.why).map(l => l.h.route.split('/')[0]))]}, body = {model:RT.model, provider:prov};
  return RT.lang === 'json' ? JSON.stringify(body, null, 2) : RT.lang === 'python' ? `client.chat.completions.create(\n    model="${RT.model}",\n    messages=messages,\n    tools=tools,\n    extra_body={"provider": ${JSON.stringify(prov).replace('false', 'False').replaceAll(',"', ', "').replaceAll('":', '": ')}},\n)` : `curl https://openrouter.ai/api/v1/chat/completions \\\n  -H "Authorization: Bearer $OPENROUTER_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '${JSON.stringify({...body, messages:[{role:'user', content:'Hello'}]})}'`;
}
function rtOut(){
  const x = rtLists(), keep = x.L.filter(l => !l.why), code = rtSnippet(x);
  return `<section class="card"><div class="ch"><h2>${keep.length} of ${x.L.length} hosts fit</h2></div><div class="cb">${x.L.map(({h, why}) => `<div class="pick ${why ? 'no' : ''}">${hostCell(h, `${usd(h.cost)} per run, ${h.lat.length ? sec(h.p95) + ' when slow' : 'no timings'}`)}<span class="chip ${why ? 'bad' : 'done'}">${why || 'Use it'}</span></div>`).join('')}</div></section>
  <section class="card"><div class="ch"><h2>Your rule</h2><div class="end row wrap">${segs('rtlang', [['json','JSON'],['python','Python'],['curl','curl']], RT.lang, 'Format')}<button class="btn sm p" data-act="copy" data-t="${esc(code)}"${keep.length || RT.how !== 'order' ? '' : ' disabled'}>${ic('copy')}Copy</button></div></div><div class="cb">${keep.length || RT.how !== 'order' ? `<pre class="code">${esc(code)}</pre>` : empty('No host fits', 'Loosen a limit to get a rule.')}<p class="mut" style="margin-top:10px">${RT.how === 'order' ? 'Uses only these hosts, in this order.' : 'OpenRouter may still use hosts nobody here has tested.'}</p></div></section>`;
}
const rtSlide = () => { const x = rtLists(); return [['broken','Broken calls allowed', RT.broken + '%', 0, 50, RT.broken / 50 * 100], ['cost','Most you\'ll pay per run', x.maxC ? usd(x.maxC) : 'no cost data', 5, 100, (RT.cost - 5) / 95 * 100], ['slow','Slowest call you\'ll accept', x.maxS ? sec(x.maxS) : 'no timings', 5, 100, (RT.slow - 5) / 95 * 100]]; };
V.routing = () => { const x = rtLists(); return head('Routing builder', 'Set your limits. It picks the hosts that stayed inside them in these runs and writes the OpenRouter rule for you.') +
  `<div class="two narrow"><section class="card"><div class="cb" style="padding-top:20px">${x.M.length > 1 ? `<label class="f" for="rt-m">Model</label><select id="rt-m" style="width:100%;margin-bottom:24px">${x.M.map(m => `<option value="${esc(m)}"${m === RT.model ? ' selected' : ''}>${esc(MODEL(m))}</option>`).join('')}</select>` : ''}${rtSlide().map(([k, t, v, a, b, p]) => `<div class="sl"><div><label for="rt-${k}">${t}</label><output id="rto-${k}">${v}</output></div><input type="range" id="rt-${k}" data-rt="${k}" min="${a}" max="${b}" value="${RT[k]}" style="--p:${p}%"></div>`).join('')}<label class="f">What the rule does</label>${segs('rthow', [['order','Use only these','Lists the good hosts and turns fallbacks off'],['ignore','Block the rest','Lists the bad hosts and allows everything else']], RT.how, 'What the rule does')}</div></section><div class="stack" id="rt-o">${rtOut()}</div></div>`; };

/* import */
const EXAMPLE = ['{"run":"a1","task":"Refund order 4821","host":"Host A","model":"my-model","tool":"issue_refund","arguments":{"order":4821,"reason":"null"},"cost":0.0021,"seconds":1.9}','{"run":"a1","task":"Refund order 4821","host":"Host A","model":"my-model","tool":"issue_refund","arguments":{"order":4821,"reason":null},"cost":0.0024,"seconds":1.7}','{"run":"b1","task":"Refund order 4821","host":"Host B","model":"my-model","tool":"issue_refund","arguments":{"order":4821,"reason":null},"cost":0.0016,"seconds":1.1}','{"run":"a2","task":"Find the shipping address","host":"Host A","model":"my-model","tool":"get_customer","arguments":{"email":"\\"sam@example.com\\""},"cost":0.0018,"seconds":1.4}','{"run":"b2","task":"Find the shipping address","host":"Host B","model":"my-model","tool":"get_customer","arguments":{"email":"sam@example.com"},"cost":0.0012,"seconds":0.9}'].join('\n');
V.import = () => head('Import your runs', 'Use the whole dashboard on your own agent. The file is read in your browser and never uploaded.') +
  `<div class="two even" style="align-items:start"><section class="card"><div class="cb" style="padding-top:18px"><label class="drop" id="drop" tabindex="0"><input type="file" id="file" accept=".json,.jsonl,.ndjson,.txt" hidden>${ic('up')}<b>Drop a JSON or JSONL file</b><span>or click to choose one</span></label><label class="f" for="paste" style="margin-top:20px">Or paste it</label><textarea id="paste" spellcheck="false" style="min-height:150px" placeholder='{"host": "Host A", "tool": "issue_refund", "arguments": {...}}'></textarea><div class="row wrap" style="margin-top:12px"><button class="btn p" data-act="load">Open these runs</button><button class="btn" data-act="example" data-tip="Opens five made-up calls from two hosts">Try the example</button></div></div></section>
  <div class="stack"><section class="card"><div class="ch"><h2>What it can read</h2></div><div class="cb"><p><b style="font-weight:550">One row per tool call.</b> Only <code>tool</code> and <code>arguments</code> are needed. Add a <code>host</code> to compare companies.</p><pre class="code" style="margin:10px 0 18px">${esc(EXAMPLE.split('\n')[0].replace(/,"/g, ',\n "'))}</pre><p><b style="font-weight:550">Saved OpenRouter or OpenAI responses.</b> Chat completion objects work as they are. The host, cost and reasoning are picked up when present.</p></div></section>
  <section class="card"><div class="ch"><h2>How it judges your calls</h2></div><div class="cb mut"><p>If a row has <code>ok</code> or <code>error</code>, that decides. Without one, a call counts as broken when it carries the damage this benchmark found: "null", "None" or double quotes where a plain value belongs.</p></div></section></div></div>`;
function parseRuns(text){
  text = text.trim(); if (!text) throw Error('There is nothing to read yet.'); let rows;
  try { const j = JSON.parse(text); rows = Array.isArray(j) ? j : j.runs || j.data || [j]; } catch { rows = text.split(/\r?\n/).filter(l => l.trim()).map((l, i) => { try { return JSON.parse(l); } catch { throw Error(`Line ${i + 1} isn't valid JSON.`); } }); }
  if (!Array.isArray(rows) || !rows.length) throw Error('No rows found in that file.');
  const runs = new Map(), str = a => typeof a === 'string' ? a : JSON.stringify(a ?? {}), dmg = a => /:\s*"(null|None)"/.test(a) || /"\\".*?\\""/.test(a); let made = 0;
  const get = (id, o) => { if (!runs.has(id)) runs.set(id, {id:o.task, prompt:o.task, model:o.model, variant:'as-shipped', route:o.route, hosts:[o.host], passed:true, reason:'', reply:'', cost:null, seconds:null, tin:null, tout:null, changes:[], steps:[]}); return runs.get(id); };
  rows.forEach((w, i) => {
    if (!w || typeof w !== 'object') return; w = w.response?.choices ? w.response : w;
    const host = String(w.host || w.provider || w.provider_name || 'Unknown host'), model = String(w.model || 'Unknown model'), route = String(w.route || host.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
    const add = (r, c, s) => { if (c != null && !isNaN(c)) r.cost = (r.cost || 0) + +c; if (s != null && !isNaN(s)) r.seconds = (r.seconds || 0) + +s; };
    if (w.choices) {
      const m = w.choices[0]?.message || {}, r = get(w.run || w.conversation_id || w.id || 'row' + i, {task:String(w.task || w.prompt || m.content || `Response ${i + 1}`).slice(0, 160), host, model, route}); add(r, w.usage?.cost, w.seconds);
      r.tin = (r.tin || 0) + (w.usage?.prompt_tokens || 0); r.tout = (r.tout || 0) + (w.usage?.completion_tokens || 0); r.steps.push({t:'chat', host, s:w.seconds ?? null, cost:w.usage?.cost ?? null, think:String(m.reasoning || m.reasoning_content || '').slice(0, 900)});
      for (const t of m.tool_calls || []) { const a = str(t.function?.arguments), ok = !dmg(a); r.steps.push({t:'tool', name:t.function?.name || 'tool', args:a, ok, host}); if (!ok) r.passed = false; made++; } if (m.content) r.reply = String(m.content).slice(0, 400);
    } else {
      const name = w.tool || w.name || w.tool_name, raw = w.arguments ?? w.args ?? w.input; if (!name && raw == null) return;
      const task = String(w.task || w.prompt || w.request || name), r = get((w.run ?? w.trace_id ?? w.conversation_id ?? 'row' + i) + '|' + route + '|' + model, {task, host, model, route}), a = str(raw), ok = w.ok != null ? !!w.ok : w.error != null ? !w.error : !dmg(a); add(r, w.cost, w.seconds ?? (w.duration_ms != null ? w.duration_ms / 1000 : null));
      r.steps.push({t:'chat', host, s:w.seconds ?? (w.duration_ms != null ? w.duration_ms / 1000 : null), cost:w.cost ?? null, think:String(w.reasoning || '').slice(0, 900)}, {t:'tool', name:String(name || 'tool'), args:a, ok, host}); if (!ok) r.passed = false; if (w.passed != null) r.passed = !!w.passed; made++;
    }
  });
  if (!runs.size || !made) throw Error('Couldn\'t find any tool calls. Each row needs a tool and its arguments.'); return [...runs.values()];
}
async function openRuns(text, name){
  view.innerHTML = `<div class="page"><div class="sk" style="width:260px;height:34px;margin-bottom:12px"></div><p class="mut" style="margin-bottom:26px">Reading ${esc(name)}</p><div class="kpis">${'<div class="card sk-card"></div>'.repeat(4)}</div><div class="card sk-card" style="height:340px"></div></div>`;
  await new Promise(r => requestAnimationFrame(() => setTimeout(r)));
  try { const runs = parseRuns(text); ds = {id:'mine' + Date.now(), name, mine:true, runs:prepare(runs)}; cache.clear(); resetR({}); R.sel.clear(); failMode = ''; store.raw('hearth-seen', '1'); tab(1); const saved = text.length < 3e6 && store.set('hearth-mine', {name, text}); toast(`${runs.length} ${runs.length === 1 ? 'run' : 'runs'} opened${saved ? '' : '. Too large to remember, so it goes when you close this tab'}`); location.hash === '#/overview' ? render() : location.hash = '#/overview'; }
  catch (e) { render(); const p = $('#paste'); if (p) p.value = text.slice(0, 20000); toast(e.message, 'x'); }
}

/* ---------- frame: sidebar and top bar ---------- */
const side = $('#side'), bar = $('#bar'), view = $('#view'), layer = $('#layer');
const NAV = [['overview','home','Overview'],['runs','runs','Runs'],['hosts','host','Hosts'],['failures','bug','Failures'],['compare','compare','Compare'],['cost','cost','Cost and speed']], TOOLS = [['checker','check','Argument checker'],['routing','route','Routing builder'],['import','up','Import your runs']];
let path = [], page = '';
function drawSide(){
  const B = breaks().length, ct = {runs:pool().length, hosts:hosts().length, failures:B}, min = document.documentElement.classList.contains('side-min');
  const nv = ([k, i, t]) => `<a class="nv" href="#/${k}" data-k="${k}"${min ? ` data-tip="${t}"` : ''} aria-label="${t}">${ic(i)}<span class="lbl">${t}</span>${ct[k] != null ? `<span class="ct">${ct[k]}</span>` : ''}</a>`;
  const pinned = pins.map(k => hosts().find(h => h.key === k)).filter(Boolean);
  side.innerHTML = `<button class="sw" data-act="sets" aria-haspopup="menu" data-tip="Switch between the benchmark and your own runs">${LOGO}<span class="grow lbl"><b class="cut" style="max-width:140px">${esc(ds.name)}</b><small>${ds.runs.length} ${ds.runs.length === 1 ? 'run' : 'runs'}</small></span>${ic('updown')}</button>
  <button class="find" data-act="cmd" aria-label="Search" data-tip="Find any run, host or page" data-kbd="⌘K">${ic('search')}<span class="lbl">Search</span><kbd>${/Mac|iP/.test(navigator.platform) ? '⌘' : 'Ctrl '}K</kbd></button>
  <nav class="navs" aria-label="Main"><i class="puck"></i>${NAV.map(nv).join('')}<div class="gap"></div><h3>Use it yourself</h3>${TOOLS.map(nv).join('')}${pinned.length ? `<div class="gap"></div><h3>Pinned hosts</h3>${pinned.map(h => `<a class="nv" href="${href.host(h.key)}" data-k="host:${esc(h.key)}" aria-label="${esc(h.host)}"${min ? ` data-tip="${esc(h.host)}, ${rateText(h)} broken"` : ''}>${ava(h.host, 's')}<span class="lbl cut">${esc(h.host)}</span><span class="ct" data-tip="Share of tool calls that broke">${h.refused ? 'refused' : pct(h.rate)}</span></a>`).join('')}` : ''}</nav>
  <div class="side-b"><button class="nv" style="border:0;background:none;width:100%" data-act="help"${min ? ' data-tip="Help and shortcuts"' : ''} aria-label="Help and shortcuts">${ic('help')}<span class="lbl">Help and shortcuts</span></button><a class="nv" href="./"${min ? ' data-tip="Hearth home page"' : ''} aria-label="Hearth home page">${ic('house')}<span class="lbl">Hearth home page</span></a></div>`;
  puck(true);
}
function puck(now){
  const k = page === 'host' ? 'host:' + path[1] : page === 'run' ? 'runs' : page; $$('.nv[data-k]', side).forEach(a => a.removeAttribute('aria-current'));
  const a = $$('.nv[data-k]', side).find(x => x.dataset.k === k) || (page === 'host' && $('.nv[data-k=hosts]', side)), p = $('.puck', side); if (!p) return; if (!a) { p.style.opacity = 0; return; }
  a.setAttribute('aria-current', 'page'); p.style.opacity = 1; if (now) p.style.transition = 'none'; p.style.transform = `translateY(${a.offsetTop}px)`; if (now) { void p.offsetWidth; p.style.transition = ''; }
}
function drawBar(){
  const T = Object.fromEntries([...NAV, ...TOOLS].map(n => [n[0], n[2]])), c = page === 'run' ? [['#/runs','Runs'],['', 'Run ' + path[1]]] : page === 'host' ? [['#/hosts','Hosts'],['', hostBy(path[1])?.host || 'Host']] : [['', T[page]]];
  document.title = c.at(-1)[1] + ' | Hearth';
  bar.innerHTML = `<button class="btn ic sm burger" data-act="burger" aria-label="Open menu">${ic('menu')}</button><button class="btn ic sm side-btn" data-act="side" aria-label="Collapse the sidebar" data-tip="Collapse or expand the sidebar" data-kbd="[">${ic('side')}</button><nav class="crumb" aria-label="Breadcrumb">${c.map(([h, t]) => h ? `<a href="${h}">${t}</a>${ic('right')}` : `<b class="cut">${esc(t)}</b>`).join('')}</nav>
  ${ds.mine ? `<button class="btn sm" data-act="built">Back to the benchmark</button>` : ['checker','import','run'].includes(page) ? '' : segs('ver', [['as-shipped','As shipped','Runs before the repair was added'],['fixed','With the fix','The same runs on three GLM-5.3 routes, with arguments repaired']], ver, 'Agent version')}
  <button class="btn ic sm" data-act="theme" aria-label="Switch between light and dark" data-tip="Light or dark" data-kbd="D">${ic('sun')}</button>`;
}
const slide = () => $$('.seg,.tabs').forEach(b => { const i = $(':scope>i', b), on = $('[aria-pressed=true],[aria-current]', b); if (i && on) { i.style.width = on.offsetWidth + 'px'; i.style.transform = `translateX(${on.offsetLeft}px)`; } });

let last = '', playing = 0;
function parse(){ const h = location.hash; if (!h.startsWith('#/')) return legacy(h); return h.slice(2).split('/').map(decodeURIComponent); }
function legacy(h){ // links from the first version of the explorer
  const q = new URLSearchParams(h.slice(1)), to = {overview:'overview', hosts:'hosts', matrix:'runs', traces:'runs', cost:'cost', fix:'overview'}; if (q.get('h') && q.get('t') && BUILT.runs) { const r = BUILT.runs.find(r => r.key === q.get('h') && r.id === q.get('t') && r.variant === (q.get('v') || 'as-shipped')); if (r) return ['run', String(r.n)]; } return [to[q.get('go') || h.slice(1)] || 'overview'];
}
function render(soft){
  playing++; path = parse(); page = V[path[0]] ? path[0] : 'overview'; document.documentElement.classList.remove('nav-open'); hideTip();
  const id = path.slice(0, 2).join('/') + ds.id; let html;
  try { html = V[page](...path.slice(1)); } catch (e) { console.error(e); html = `<section class="card">${empty('This page didn\'t load', 'Something in this data confused it. The other pages still work.', '<a class="btn" href="#/overview">Go to the overview</a>')}</section>`; }
  const y = view.scrollTop, same = soft || id === last; last = id;
  view.innerHTML = `<div class="page${same ? '' : ' enter'}">${html}</div>`; view.removeAttribute('aria-busy'); view.scrollTop = same ? y : 0;
  drawBar(); puck(); slide(); bindPage();
}
function bindPage(){
  const lat = $('#lat'); if (lat) lat.addEventListener('pointermove', e => { const p = lat._p; if (!p) return; const r = $('svg', lat).getBoundingClientRect(), fx = (e.clientX - r.left) / r.width * p.W, i = Math.max(0, Math.min(p.pts.length - 1, Math.round((fx - 36) / (p.W - 44) * (p.pts.length - 1)))), q = p.pts[i], c = $('.cur', lat); c.style.opacity = 1; c.style.left = p.x(i) / p.W * 100 + '%'; c.style.setProperty('--y', p.y(q.s) / p.Ht * r.height + 'px'); lat._n = q.r.n; tipAt(`${sec(q.s)}\n“${q.r.prompt}”`, e.clientX, e.clientY - 12); }), lat.addEventListener('pointerleave', () => { $('.cur', lat).style.opacity = 0; hideTip(); }), lat.addEventListener('click', () => lat._n && (location.hash = href.run(lat._n))), lat.style.cursor = 'pointer';
  const d = $('#drop'); if (d) { for (const ev of ['dragover','dragleave','drop']) d.addEventListener(ev, e => { e.preventDefault(); d.classList.toggle('over', ev === 'dragover'); if (ev === 'drop' && e.dataTransfer.files[0]) readFile(e.dataTransfer.files[0]); }); d.addEventListener('keydown', e => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), $('#file').click())); }
  if (page === 'overview' && !calm && last !== bindPage.seen) { bindPage.seen = last; $$('.kpi strong').forEach(el => { const t = [...el.childNodes].find(n => n.nodeType === 3), m = t && /^([^\d]*)([\d.,]+)(.*)$/.exec(t.data); if (!m) return; const to = +m[2].replace(/,/g, ''), dec = (m[2].split('.')[1] || '').length, t0 = performance.now(), f = now => { const k = Math.min(1, (now - t0) / 700); t.data = k === 1 ? m[0] : m[1] + (to * (1 - (1 - k) ** 4)).toFixed(dec) + m[3]; if (k < 1 && el.isConnected) requestAnimationFrame(f); }; requestAnimationFrame(f); }); }
}
const readFile = async f => f.size > 60e6 ? toast('That file is over 60 MB. Split it and try again.', 'x') : openRuns(await f.text(), f.name.replace(/\.\w+$/, ''));

/* ---------- tooltips ---------- */
const tipEl = $('#tip'); let tipT, tipWarm = 0;
function tipAt(text, x, y, kbd){ tipEl.textContent = text; if (kbd) { const k = document.createElement('kbd'); k.textContent = kbd; k.style.cssText = 'margin-left:8px;background:none;color:inherit;border-color:currentColor;opacity:.65'; tipEl.append(k); } const w = tipEl.offsetWidth, h = tipEl.offsetHeight; tipEl.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + 'px'; tipEl.style.top = (y - h - 8 < 4 ? y + 30 : y - h - 8) + 'px'; tipEl.classList.add('on'); }
function hideTip(){ clearTimeout(tipT); if (tipEl.classList.contains('on')) tipWarm = Date.now(); tipEl.classList.remove('on'); }
const tipFor = el => { const r = el.getBoundingClientRect(), inSide = el.closest('.side-min aside') && innerWidth > 860; if (inSide) { tipAt(el.dataset.tip, 0, 200, el.dataset.kbd); tipEl.style.left = r.right + 10 + 'px'; tipEl.style.top = r.top + r.height / 2 - tipEl.offsetHeight / 2 + 'px'; } else { tipAt(el.dataset.tip, r.left + r.width / 2, r.top, el.dataset.kbd); if (r.top - tipEl.offsetHeight - 8 < 4) tipEl.style.top = r.bottom + 8 + 'px'; } };
document.addEventListener('pointerover', e => { if (e.pointerType === 'touch') return; const el = e.target.closest?.('[data-tip]'); if (!el) return; clearTimeout(tipT); tipT = setTimeout(() => el.isConnected && tipFor(el), Date.now() - tipWarm < 300 || el.matches('i,.q,circle') ? 0 : 350); });
document.addEventListener('pointerout', e => { if (e.target.closest?.('[data-tip]') && !e.relatedTarget?.closest?.('#lat')) hideTip(); });
document.addEventListener('focusin', e => { if (e.target.matches?.('[data-tip]:focus-visible')) tipFor(e.target); }); document.addEventListener('focusout', hideTip); view.addEventListener('scroll', hideTip, {passive:true});
document.addEventListener('pointerover', e => { const c = e.target.closest?.('.donut [data-m]'), d = $('.donut'); if (!d) return; $$('circle,.ml a', d).forEach(x => x.classList.toggle('on', !!c && x.dataset.m === c.dataset.m)); $('.mid', d).innerHTML = c ? `<b>${c.dataset.n}</b><span>${esc(MODES[c.dataset.m][0])}</span>` : `<b>${d.dataset.total}</b><span>failures in total</span>`; });

/* ---------- toasts, menus, dialogs ---------- */
function toast(t, i = 'tick'){ const el = document.createElement('div'); el.className = 'toast'; el.innerHTML = ic(i) + `<span>${esc(t)}</span>`; $('#toasts').append(el); setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, 3200); }
async function copy(t, msg = 'Copied'){ try { await navigator.clipboard.writeText(t); } catch { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); } toast(msg); }
let back = null;
const close = () => { if (!layer.innerHTML) return; layer.innerHTML = ''; $('.sw')?.removeAttribute('aria-expanded'); back?.isConnected && back.focus({preventScroll:true}); back = null; };
function dialog(html, label){ back = document.activeElement; hideTip(); layer.innerHTML = `<div class="scrim"><div class="dlg" role="dialog" aria-modal="true" aria-label="${label}">${html}</div></div>`; }
function sets(btn){
  back = btn; hideTip(); btn.setAttribute('aria-expanded', 'true'); const r = btn.getBoundingClientRect(), m = store.get('hearth-mine');
  layer.innerHTML = `<div class="scrim" style="background:none;animation:none"></div><div class="menu" role="menu" style="left:${r.left}px;top:${r.bottom + 6}px"><button role="menuitem" data-act="built">${ic('house')}<span class="grow">Hearth benchmark<small>312 runs, 10 routes, 3 models</small></span>${ds.mine ? '' : ic('tick')}</button>${m || ds.mine ? `<button role="menuitem" data-act="mine">${ic('up')}<span class="grow cut">${esc(ds.mine ? ds.name : m.name)}<small>Your runs, only in this browser</small></span>${ds.mine ? ic('tick') : ''}</button>` : ''}<hr><button role="menuitem" data-act="goimport">${ic('up')}Import runs</button>${m || ds.mine ? `<button role="menuitem" data-act="forget">${ic('trash')}Remove my runs</button>` : ''}</div>`; $('.menu button').focus();
}
let cmdI = 0, cmdL = [];
function command(){ dialog(`<div class="cmd">${ic('search')}<input id="cq" placeholder="Find a run, host or page" aria-label="Find a run, host or page" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="cl"><kbd>Esc</kbd></div><div class="cmdl" id="cl" role="listbox"></div>`, 'Search'); $('#cq').focus(); cmdFill(''); }
function cmdFill(q){
  q = q.toLowerCase().trim(); const hit = s => q.split(/\s+/).every(w => s.toLowerCase().includes(w)), G = [];
  const pages = [...NAV, ...TOOLS].filter(n => hit(n[2])).map(n => ({i:ic(n[1]), t:n[2], go:'#/' + n[0]})); if (pages.length) G.push(['Pages', pages]);
  const hs = hosts().filter(h => hit(h.host + ' ' + MODEL(h.model) + ' host')).slice(0, q ? 8 : 4).map(h => ({i:ava(h.host, 's'), t:`${esc(h.host)} <span class="mut">${esc(MODEL(h.model))}</span>`, x:`<small>${rateText(h)}${h.refused ? '' : ' broken'}</small>`, go:href.host(h.key)})); if (hs.length) G.push(['Hosts', hs]);
  if (q) { const rs = pool().filter(r => hit(`${r.prompt} ${r.host} ${ST[r.status][0]} ${MODEL(r.model)} run ${r.n}`)).slice(0, 12).map(r => ({i:ic('runs'), t:`<span class="cut">${esc(r.prompt)} <span class="mut">${esc(r.host)}</span></span>`, x:chip(r.status), go:href.run(r.n)})); if (rs.length) G.push(['Runs', rs]); }
  const ac = [['Switch between light and dark','theme','sun'],['Export these runs as CSV','csv','down'],['Open the worst run','worst','play'],['Help and shortcuts','help','help']].filter(a => hit(a[0])).map(a => ({i:ic(a[2]), t:a[0], act:a[1]})); if (ac.length) G.push(['Actions', ac]);
  cmdL = G.flatMap(g => g[1]); cmdI = 0; let k = 0;
  $('#cl').innerHTML = G.map(([t, L]) => `<h3>${t}</h3>${L.map(o => `<button role="option" data-ci="${k}" class="${k++ ? '' : 'on'}">${o.i}${o.t}${o.x || ''}</button>`).join('')}`).join('') || empty('Nothing found', 'Try a host name or part of a request.');
}
function cmdGo(i){ const o = cmdL[i]; if (!o) return; layer.innerHTML = ''; back = null; o.go ? location.hash = o.go : act[o.act]?.({}); }
const csv = L => { const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`, rows = [['run','request','host','route','model','version','result','model_calls','tool_calls','broken_calls','seconds','cost_usd'], ...L.map(r => [r.n, r.prompt, r.host, r.route, r.model, r.variant, ST[r.status][0], r.chats.length, r.tools.length, r.broken, r.seconds, r.cost])]; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map(r => r.map(q).join(',')).join('\r\n')], {type:'text/csv'})); a.download = 'hearth-runs.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2e3); toast(`${L.length} runs exported`); };

/* ---------- actions ---------- */
const relist = () => { $('#rlist').innerHTML = runList(); $('#rbulk').innerHTML = bulk(); slide(); };
async function play(btn){
  const id = ++playing, L = $$('#tl>li'), V = $('.verd'), T = $$('.stepper .st'); if (btn.dataset.on) { btn.dataset.on = ''; render(true); return; }
  btn.dataset.on = 1; btn.innerHTML = ic('stop') + 'Stop'; L.forEach(l => { l.classList.remove('new'); l.classList.add('hide'); }); V.style.visibility = 'hidden'; T.forEach(t => t.classList.remove('go')); let ti = -1; view.scrollTo({top:0, behavior:'smooth'});
  for (const l of L) { const k = T.findIndex(t => t.dataset.k === l.dataset.k); if (k >= 0) { if (ti >= 0) T[ti].classList.add('go'); ti = k; T[k].style.setProperty('--sd', l.dataset.s / 2 + 's'); } await new Promise(r => setTimeout(r, calm ? 30 : l.dataset.s * 500)); if (id !== playing || !l.isConnected) return; if (k >= 0) T[k].classList.add('go'); l.classList.remove('hide'); l.classList.add('new'); l.scrollIntoView({block:'nearest', behavior:'smooth'}); }
  T.forEach(t => t.classList.add('go')); V.style.visibility = ''; V.scrollIntoView({block:'nearest', behavior:'smooth'}); btn.dataset.on = ''; btn.innerHTML = ic('play') + 'Play again';
}
const act = {
  ver(b){ ver = b.dataset.v; store.set('hearth-ver', ver); cache.clear(); R.sel.clear(); R.page = 0; drawSide(); $$('[data-act=ver]').forEach(x => x.setAttribute('aria-pressed', x === b)); slide(); setTimeout(() => { const y = view.scrollTop; view.innerHTML = `<div class="page">${V[page](...path.slice(1))}</div>`; view.scrollTop = y; slide(); bindPage(); }, 0); },
  waf(b){ wafMode = b.dataset.v; $('#waf').innerHTML = waffle(); $$('[data-act=waf]').forEach(x => x.setAttribute('aria-pressed', x === b)); slide(); },
  theme(){ const r = document.documentElement, go = () => { r.dataset.theme = r.dataset.theme === 'dark' ? 'light' : 'dark'; store.raw('hearth-theme', r.dataset.theme); }; document.startViewTransition && !calm ? document.startViewTransition(go) : go(); },
  side(){ const on = document.documentElement.classList.toggle('side-min'); store.raw('hearth-side', on ? 'min' : ''); drawSide(); hideTip(); setTimeout(slide, 460); }, burger(){ document.documentElement.classList.toggle('nav-open'); },
  sets, cmd:command, csv(){ csv(page === 'runs' ? filtered() : pool()); }, csvsel(){ csv(ds.runs.filter(r => R.sel.has(r.n))); },
  worst(){ const w = pool().filter(r => !r.passed).sort((a, b) => (b.status !== 'refused') - (a.status !== 'refused') || b.broken - a.broken || b.seconds - a.seconds)[0]; w ? location.hash = href.run(w.n) : toast('Nothing failed in this view'); }, failed(){ resetR({status:'bad'}); location.hash = '#/runs'; },
  mode(b){ failMode = b.dataset.m; location.hash = '#/failures'; }, fmode(b){ failMode = b.dataset.m; render(true); if (failMode) $('#flist').scrollIntoView({behavior:calm ? 'auto' : 'smooth', block:'start'}); },
  rview(b){ R.view = b.dataset.v; $$('[data-act=rview]').forEach(x => x.setAttribute('aria-pressed', x === b)); relist(); }, rstatus(b){ R.status = b.dataset.v; R.page = 0; $$('[data-act=rstatus]').forEach(x => x.setAttribute('aria-pressed', x === b)); relist(); },
  sort(b){ const k = b.dataset.k; R.dir = R.sort === k ? -R.dir : ['broken','chatsN','seconds','cost'].includes(k) ? -1 : 1; R.sort = k; R.page = 0; relist(); }, hsort(b){ const k = b.dataset.k; HS.d = HS.k === k ? -HS.d : k === 'rate' ? -1 : 1; HS.k = k; render(true); },
  page(b){ R.page += +b.dataset.d; relist(); view.scrollTo({top:0, behavior:'smooth'}); }, clear(){ resetR({view:R.view}); render(true); },
  pick(b){ const n = +b.dataset.n; R.sel.has(n) ? R.sel.delete(n) : R.sel.add(n); b.closest('tr').classList.toggle('sel', R.sel.has(n)); $('#rbulk').innerHTML = bulk(); }, all(b){ filtered().slice(R.page * SIZE, (R.page + 1) * SIZE).forEach(r => b.checked ? R.sel.add(r.n) : R.sel.delete(r.n)); relist(); }, unsel(){ R.sel.clear(); relist(); },
  cmpsel(){ const [a, b] = [...R.sel].map(n => ds.runs[n - 1]); if (a.key === b.key) return toast('Those two runs are from the same host', 'x'); location.hash = `#/compare/${encodeURIComponent(a.key)}/${encodeURIComponent(b.key)}/${encodeURIComponent(a.id)}`; },
  pin(b){ const k = b.dataset.k; pins = pins.includes(k) ? pins.filter(x => x !== k) : [...pins, k]; store.set('hearth-pins', pins); const on = pins.includes(k); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.dataset.tip = on ? 'Remove from the sidebar' : 'Pin to the sidebar'; drawSide(); },
  hcmp(b){ location.hash = '#/compare/' + encodeURIComponent(b.dataset.k); }, copyroute(b){ const h = hostBy(b.dataset.k); copy(JSON.stringify({model:h.model, provider:h.route === 'default' ? {} : {order:[h.route], allow_fallbacks:false}}, null, 2), 'Route copied'); },
  alert(){ copy('span.op:gen_ai.execute_tool has:hearth.args_repaired', 'Query copied. Group it by openrouter.provider in Sentry'); }, share(){ copy(location.href, ds.mine ? 'Link copied. It only works in this browser' : 'Link copied'); }, play,
  jump(b){ const l = $(`#tl>li[data-k="${b.dataset.k}"]`); l.classList.remove('flash'); void l.offsetWidth; l.classList.add('flash'); l.scrollIntoView({block:'center', behavior:calm ? 'auto' : 'smooth'}); },
  tocheck(b){ const s = ds.runs[b.dataset.n - 1].steps[b.dataset.k]; CK.args = s.args; CK.schema = SCHEMAS[s.name] ? JSON.stringify(SCHEMAS[s.name], null, 2) : ''; location.hash = '#/checker'; },
  sample(b){ const s = SAMPLES[b.dataset.i]; CK.args = $('#ck-a').value = s[1]; CK.schema = $('#ck-s').value = JSON.stringify(SCHEMAS[s[2]], null, 2); $('#ck-o').innerHTML = checkOut(); }, copy(b){ copy(b.dataset.t); },
  rtlang(b){ RT.lang = b.dataset.v; store.set('hearth-rt', RT); $('#rt-o').innerHTML = rtOut(); slide(); }, rthow(b){ RT.how = b.dataset.v; store.set('hearth-rt', RT); $$('[data-act=rthow]').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#rt-o').innerHTML = rtOut(); slide(); },
  swap(){ const a = $('[data-cmp=a]').value, b = $('[data-cmp=b]').value, t = $('[data-cmp=t]')?.value || ''; location.hash = `#/compare/${encodeURIComponent(b)}/${encodeURIComponent(a)}/${encodeURIComponent(t)}`; },
  load(){ openRuns($('#paste').value, 'Pasted runs'); }, example(){ openRuns(EXAMPLE, 'Example runs'); }, goimport(){ close(); location.hash = '#/import'; },
  built(){ close(); if (!ds.mine) return; ds = BUILT; cache.clear(); resetR({}); R.sel.clear(); failMode = ''; store.del('hearth-seen'); tab(0); drawSide(); location.hash === '#/overview' ? render() : location.hash = '#/overview'; }, mine(){ close(); if (ds.mine) return; const m = store.get('hearth-mine'); openRuns(m.text, m.name); }, forget(){ store.del('hearth-mine'); const was = ds.mine; close(); if (was) act.built(); toast('Your runs were removed from this browser'); },
  help(){ dialog(`<div class="help"><h2 style="font-size:22px">How this works</h2><p>Hearth is an agent that runs a house from plain speech. It was given 24 requests on each host, with the same model, prompt and tools. After every run, the house was checked: what was asked had to change, and nothing else. All 312 runs were recorded in Sentry, and this dashboard replays those traces.</p><p>The last group in the sidebar is for your own agent. Check one call, build a routing rule, or import runs and use every page on them.</p><dl>${[['⌘ K','Search everything'],['1 to 9','Jump to a page'],['[','Collapse the sidebar'],['D','Light or dark'],['J and K','Previous and next run'],['P','Play a run'],['?','This window']].map(([k, t]) => `<dt><kbd>${k}</kbd></dt><dd>${t}</dd>`).join('')}</dl><div class="row" style="margin-top:24px"><button class="btn p" data-act="close">Got it</button><a class="btn" href="https://github.com/codeswithroh/hearth" target="_blank" rel="noopener">${ic('git')}Read the code</a></div></div>`, 'Help'); $('.dlg .btn').focus(); }, close,
};
document.addEventListener('click', e => {
  if (e.target.classList?.contains('scrim')) return close(); const ci = e.target.closest('[data-ci]'); if (ci) return cmdGo(+ci.dataset.ci);
  const dot = e.target.closest('.wg i'); if (dot) { e.preventDefault(); location.hash = href.run(dot.dataset.run); return; }
  const b = e.target.closest('[data-act]'); if (b && act[b.dataset.act]) { if (b.tagName === 'A') e.preventDefault(); act[b.dataset.act](b); return; }
  if (document.documentElement.classList.contains('nav-open') && !e.target.closest('aside')) document.documentElement.classList.remove('nav-open');
  const tr = e.target.closest('tr[data-go]'); if (tr && !e.target.closest('a,button,input') && !String(getSelection())) location.hash = tr.dataset.go;
});
document.addEventListener('input', e => {
  const t = e.target; if (t.id === 'rq') { R.q = t.value; R.page = 0; relist(); } else if (t.id === 'cq') cmdFill(t.value); else if (t.id === 'ck-a' || t.id === 'ck-s') { CK[t.id === 'ck-a' ? 'args' : 'schema'] = t.value; $('#ck-o').innerHTML = checkOut(); }
  else if (t.id === 'vol') { volume = +t.value; store.set('hearth-vol', volume); t.style.setProperty('--p', volume + '%'); $('#volo').textContent = num(vol()); const v = vol(), L = hosts().filter(h => h.cost).sort((a, b) => a.cost - b.cost); $$('#bill b').forEach((b, i) => b.textContent = usd(L[i].cost * v)); }
  else if (t.dataset.rt) { RT[t.dataset.rt] = +t.value; store.set('hearth-rt', RT); rtSlide().forEach(([k, , v, , , p]) => { $('#rto-' + k).textContent = v; $('#rt-' + k).style.setProperty('--p', p + '%'); }); $('#rt-o').innerHTML = rtOut(); slide(); }
});
document.addEventListener('change', e => {
  const t = e.target; if (t.dataset.f) { R[t.dataset.f] = t.value; R.page = 0; relist(); } else if (t.id === 'file' && t.files[0]) readFile(t.files[0]); else if (t.id === 'rt-m') { RT.model = t.value; store.set('hearth-rt', RT); render(true); }
  else if (t.dataset.cmp) location.hash = `#/compare/${encodeURIComponent($('[data-cmp=a]').value)}/${encodeURIComponent($('[data-cmp=b]').value)}/${encodeURIComponent($('[data-cmp=t]')?.value || '')}`;
});
document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); return layer.innerHTML ? close() : command(); } if (e.key === 'Escape') { hideTip(); return close(); }
  const dlg = $('.dlg,.menu', layer);
  if (dlg) { if ($('#cq')) { const n = cmdL.length; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cmdI = (cmdI + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; $$('[data-ci]').forEach((b, i) => { b.classList.toggle('on', i === cmdI); if (i === cmdI) b.scrollIntoView({block:'nearest'}); }); } else if (e.key === 'Enter') { e.preventDefault(); cmdGo(cmdI); } }
    if (e.key === 'Tab') { const F = $$('button,a,input', dlg); if (!F.length) return; if (e.shiftKey && document.activeElement === F[0]) { e.preventDefault(); F.at(-1).focus(); } else if (!e.shiftKey && document.activeElement === F.at(-1)) { e.preventDefault(); F[0].focus(); } } if (dlg.classList.contains('menu') && /Arrow(Up|Down)/.test(e.key)) { e.preventDefault(); const F = $$('button', dlg), i = F.indexOf(document.activeElement); F[(i + (e.key === 'ArrowDown' ? 1 : F.length - 1)) % F.length].focus(); } return; }
  if (e.target.closest('input,textarea,select') || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.toLowerCase(), all = [...NAV, ...TOOLS];
  if (/^[1-9]$/.test(k) && all[k - 1]) location.hash = '#/' + all[k - 1][0]; else if (k === '[') act.side(); else if (k === 'd') act.theme(); else if (k === '?') act.help(); else if (page === 'run') { if (k === 'p') $('[data-act=play]')?.click(); if (k === 'j') $('[aria-label="Previous run"]')?.click(); if (k === 'k') $('[aria-label="Next run"]')?.click(); }
});
addEventListener('hashchange', () => { if (layer.innerHTML) { layer.innerHTML = ''; back = null; } const was = side.dataset.ds; if (was !== ds.id) { side.dataset.ds = ds.id; drawSide(); } render(); }); addEventListener('resize', slide);

/* ---------- start ---------- */
if (!window.HEARTH_RUNS) { view.innerHTML = `<div class="page">${empty('The runs didn\'t load', 'Check your connection, then try again.', '<button class="btn p" onclick="location.reload()">Try again</button>')}</div>`; return; }
BUILT.runs = prepare(window.HEARTH_RUNS);
const mine = store.get('hearth-mine'); let keep = false; try { keep = localStorage.getItem('hearth-seen') === '1'; } catch {}
if (mine && keep && (tab() || !/^#\/run\//.test(location.hash))) { try { ds = {id:'mine', name:mine.name, mine:true, runs:prepare(parseRuns(mine.text))}; tab(1); } catch {} }
side.dataset.ds = ds.id; drawSide(); render(); (document.fonts?.ready || Promise.resolve()).then(() => { slide(); puck(true); });
})();
