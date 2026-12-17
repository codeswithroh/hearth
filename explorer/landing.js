(() => {
const H = window.HEARTH, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const G = (r, m, v = 'as-shipped') => H.groups.find(g => g.r === r && g.m.includes(m) && g.v === v);
const APP = location.protocol === 'https:' ? 'explorer' : 'explorer.html';
$$('a[href^="explorer.html"]').forEach(a => a.setAttribute('href', a.getAttribute('href').replace('explorer.html', APP)));
const usd = v => '$' + v.toFixed(v < .01 ? 4 : 3);
const rate = g => g.calls ? (g.bad + g.lost) / g.calls * 100 : 100;
const onFrame = [];

/* ---------- scrolling ---------- */
let lenis = null;
if (!calm && window.Lenis) lenis = new Lenis({lerp: .1, wheelMultiplier: 1, allowNestedScroll: true, anchors: false});
const scrollTo = (t, o = {}) => lenis ? lenis.scrollTo(t, {duration: 1.5, easing: x => x < .5 ? 8 * x ** 4 : 1 - (-2 * x + 2) ** 4 / 2, ...o})
  : (typeof t === 'number' ? window.scrollTo(0, t) : t.scrollIntoView());
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const t = $(a.getAttribute('href')); if (!t) return;
  e.preventDefault(); scrollTo(t.id === 'hero' ? 0 : t);
  if (a.classList.contains('skip')) { t.tabIndex = -1; t.focus({preventScroll: true}); }
});

/* ---------- the light ---------- */
const light = {heat: .5, power: calm ? 1 : 0, flare: 0, jolt: 0, tHeat: .5, tPower: 1, mx: .5, my: .6, tmx: .5, tmy: .6, lab: null};
(() => {
  const cv = $('#light'), gl = cv.getContext('webgl', {antialias: false, alpha: false, powerPreference: 'low-power'});
  if (!gl) { onFrame.push(() => { cv.style.opacity = (.12 + light.power * .88).toFixed(3); }); return; }
  const fs = `precision highp float;uniform vec2 R,M;uniform float T,H,P,F,J,S;
  float h(float n){return fract(sin(n*127.1)*43758.5453);}
  float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h(i),h(i+1.),f);}
  vec3 ramp(float c){
    vec3 a=vec3(.20,.045,.0),b=vec3(.98,.38,.05),d=vec3(1.,.72,.55),e=vec3(.16,.36,1.),f=vec3(.02,.06,.30);
    vec3 o=mix(a,b,smoothstep(-.15,.26,c));o=mix(o,d,smoothstep(.28,.47,c));o=mix(o,e,smoothstep(.49,.68,c));return mix(o,f,smoothstep(.76,1.15,c));}
  void main(){
    vec2 u=gl_FragCoord.xy/R;float asp=R.x/R.y;vec2 q=u-M;q.x*=asp;
    float near=exp(-dot(q,q)*5.);
    float x=(u.x-.5)*min(asp,2.1)+.5;
    x+=sin(u.y*2.1+T*.13)*.045+(M.x-u.x)*near*.16+S*.12;
    x+=J*sin(u.y*40.+T*30.)*.006;
    float w1=n1(x*2.6+T*.05),w2=n1(x*8.5-T*.07+3.),w3=n1(x*27.+T*.04+9.);
    float beam=pow(w1*.5+w2*.34+w3*.16,1.7)*1.75;
    float fall=smoothstep(-.12,.75,u.y+(w1-.5)*.5);
    float c=u.x+(w1-.5)*.22+(H-.5)*1.25;
    vec3 col=ramp(c)*beam*mix(.30,1.,fall);
    col+=ramp(c+.04)*near*.26*(.4+w2);
    float core=exp(-pow((c-.46)*5.,2.));col+=vec3(1.,.8,.68)*core*beam*.16*fall;
    float mid=exp(-pow((u.x-.5)*2.3,2.)-pow((u.y-.60)*2.8,2.));col*=1.-.42*mid*(1.-F);
    col=col*P*(1.+J*.5)+F*ramp(c)*(beam+.5)*1.3;
    col=col/(1.+col*.28);
    col+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))+T)*43758.5)-.5)*.016;
    gl_FragColor=vec4(col,1.);}`;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return;
  gl.useProgram(p); cv.classList.add('gl');
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'a'), 2, gl.FLOAT, false, 0, 0);
  const U = {}; for (const k of ['R','M','T','H','P','F','J','S']) U[k] = gl.getUniformLocation(p, k);
  let scale = .6, slow = 0, last = 0;
  const size = () => { cv.width = Math.max(2, innerWidth * scale); cv.height = Math.max(2, innerHeight * scale); gl.viewport(0, 0, cv.width, cv.height); };
  size(); addEventListener('resize', size);
  onFrame.push(t => {
    if (last && t - last > 30) { if (++slow === 40 && scale > .3) { scale *= .6; slow = 0; size(); } } last = t;   // step resolution down on slow GPUs
    gl.uniform2f(U.R, cv.width, cv.height); gl.uniform2f(U.M, light.mx, 1 - light.my); gl.uniform1f(U.T, calm ? 8 : t / 1000 + 8);
    gl.uniform1f(U.H, light.heat); gl.uniform1f(U.P, light.power); gl.uniform1f(U.F, light.flare); gl.uniform1f(U.J, light.jolt); gl.uniform1f(U.S, calm ? 0 : scrollY / innerHeight * .12);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  });
})();
const lit = $$('[data-light]').map(el => ({el, v: el.dataset.light.split(',').map(Number), lab: el.dataset.heat === 'lab'}));
function aim(){
  const y = innerHeight * .55; let a = lit[0];
  for (const s of lit) if (s.el.getBoundingClientRect().top <= y) a = s;
  light.tPower = a.v[0]; light.tHeat = a.lab && light.lab !== null ? light.lab : a.v[1];
}
if (fine) addEventListener('pointermove', e => { light.tmx = e.clientX / innerWidth; light.tmy = e.clientY / innerHeight; }, {passive: true});

/* ---------- pointer feel ---------- */
if (fine && !calm) {
  $$('.btn').forEach(b => {
    b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); b.style.setProperty('--bx', (e.clientX - r.left - r.width / 2) * .2 + 'px'); b.style.setProperty('--by', (e.clientY - r.top - r.height / 2) * .3 + 'px'); });
    b.addEventListener('pointerleave', () => { b.style.setProperty('--bx', '0px'); b.style.setProperty('--by', '0px'); });
  });
  $$('.glass').forEach(g => g.addEventListener('pointermove', e => { const r = g.getBoundingClientRect(); g.style.setProperty('--mx', (e.clientX - r.left) / r.width * 100 + '%'); g.style.setProperty('--my', (e.clientY - r.top) / r.height * 100 + '%'); }));
}
const glide = box => {   // slide the pill behind whichever item is active
  const i = $('i', box), on = $('[aria-pressed=true],.on', box);
  if (!on) { i.style.opacity = 0; return; }
  i.style.opacity = 1; i.style.width = on.offsetWidth + 'px'; i.style.transform = `translateX(${on.offsetLeft}px)`;
};
const nav = $('header nav'), navA = $$('a', nav), navS = navA.map(a => $(a.getAttribute('href')));
navA.forEach(a => { a.addEventListener('pointerenter', () => { const i = $('i', nav); i.style.opacity = 1; i.style.width = a.offsetWidth + 'px'; i.style.transform = `translateX(${a.offsetLeft}px)`; }); });
nav.addEventListener('pointerleave', () => glide(nav));

/* ---------- text that decodes ---------- */
const GL = '{}[]":,nulcoe01';
function decode(el, to, ms = 700){
  clearInterval(el._t); if (calm) { el.textContent = to; return; }
  const from = el.textContent, n = Math.max(from.length, to.length), t0 = performance.now();
  el._t = setInterval(() => {
    const k = clamp((performance.now() - t0) / ms), cut = Math.floor(k * n); let s = to.slice(0, cut);
    for (let i = cut; i < Math.min(n, lerp(from.length, to.length, k)); i++) s += (to[i] || from[i]) === ' ' ? ' ' : GL[Math.random() * GL.length | 0];
    el.textContent = k === 1 ? to : s; if (k === 1) clearInterval(el._t);
  }, 33);
}
const counters = new Map();
function count(el, to, fmt){
  const from = counters.get(el) ?? to; counters.set(el, to); const id = el._c = (el._c || 0) + 1, t0 = performance.now();
  if (calm || from === to) { el.textContent = fmt(to); return; }
  const f = t => { if (el._c !== id) return; const k = clamp((t - t0) / 900), e = 1 - (1 - k) ** 4; el.textContent = fmt(lerp(from, to, e)); if (k < 1) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}
if (!calm) { const n = $('#h-null'); n.textContent = 'cool'; setTimeout(() => decode(n, 'null', 900), 1100); }

/* ---------- live panel ---------- */
const P = {v: 'as-shipped', k: null};
const ring = $('#p-ring'); ring.innerHTML = Array.from({length: 60}, (_, i) => { const a = i / 60 * Math.PI * 2 - Math.PI / 2, c = Math.cos(a), s = Math.sin(a); return `<line x1="${100 + c * 78}" y1="${100 + s * 78}" x2="${100 + c * 94}" y2="${100 + s * 94}"/>`; }).join('');
const shortModel = m => m.includes('glm') ? 'GLM-5.3' : m.includes('qwen') ? 'Qwen3.8' : 'DeepSeek V4.1';
const rows = () => H.groups.filter(g => g.v === P.v && (P.v === 'fixed' || g.r !== 'default')).sort((a, b) => rate(b) - rate(a)).slice(0, 7);
function panelHosts(){
  const R = rows(); if (!R.find(g => g.r + g.m === P.k)) P.k = (R.find(g => g.host === 'Z.AI') || R[0]).r + (R.find(g => g.host === 'Z.AI') || R[0]).m;
  $('#p-hosts').innerHTML = R.map(g => `<button class="p-row" data-k="${esc(g.r + g.m)}" aria-pressed="${g.r + g.m === P.k}"><span>${esc(g.host)}<small>${shortModel(g.m)}</small></span><div class="bar"><i></i></div><em>${g.calls ? rate(g).toFixed(1) + '%' : 'all'}</em></button>`).join('');
  requestAnimationFrame(() => requestAnimationFrame(() => $$('.p-row .bar i').forEach((b, i) => b.style.setProperty('--w', R[i] ? rate(R[i]) / 100 : 0))));
  panelFocus();
}
function panelFocus(){
  const g = rows().find(x => x.r + x.m === P.k), r = rate(g);
  $$('.p-row').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === P.k));
  $$('line', ring).forEach((l, i) => { l.classList.toggle('b', i < Math.round(r * .6)); l.style.transitionDelay = i * 7 + 'ms'; });
  count($('#p-rate'), r, v => v.toFixed(1) + '%'); $('#p-host').textContent = g.calls ? `broken on ${g.host}` : 'every request refused';
  $('#p-pass').textContent = `${g.pass} of ${g.cells.length}`; $('#p-calls').textContent = g.calls; $('#p-cost').textContent = g.cost ? usd(g.cost) : 'not billed';
  const cells = $('#p-cells'), same = cells.children.length === g.cells.length;
  if (!same) cells.innerHTML = g.cells.map((_, i) => `<a data-enter style="--i:${i}"></a>`).join('');
  g.cells.forEach(([id, s, n], i) => { const c = cells.children[i]; c.className = s; c.href = `${APP}#/run/${n}`; const w = {p: 'Done', r: 'Done after a repair', f: 'Failed', l: 'Failed, the host dropped a value', x: 'Refused by the host'}[s]; c.dataset.say = `${w}: “${H.prompts[id]}”`; c.setAttribute('aria-label', c.dataset.say); });
}
$('#p-hosts').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { P.k = b.dataset.k; panelFocus(); } });
if (fine) $('#p-hosts').addEventListener('pointerover', e => { const b = e.target.closest('button'); if (b && b.dataset.k !== P.k) { P.k = b.dataset.k; panelFocus(); } });
for (const ev of ['pointerover', 'focusin']) $('#p-cells').addEventListener(ev, e => { if (e.target.dataset.say) $('#p-say').textContent = e.target.dataset.say; });
$$('[data-v]').forEach(b => b.addEventListener('click', () => { P.v = b.dataset.v; $$('[data-v]').forEach(x => x.setAttribute('aria-pressed', x === b)); glide(b.parentNode); panelHosts(); }));
panelHosts();

/* ---------- host names ---------- */
const NAMES = ['Decart','Z.AI','Wafer','Cloudflare','Inceptron','Doubleword','CoreWeave','Friendli','BaseTen','ModelRun','Cohere','Makora','InferenceNet','Pearl Research','Relace','Fireworks','Reka','Together','DeepInfra','SiliconFlow','AkashML','Mistral'];
const belt = $('#belt'); belt.innerHTML = [0, 1].map(k => NAMES.map(n => `<span${k ? ' aria-hidden="true"' : ''}>${n}</span>`).join('')).join('');
let beltX = 0, beltV = 0, beltW = 0;

/* ---------- premise ---------- */
const litEl = $('#lit'); const words = litEl.textContent.split(' '); litEl.innerHTML = words.map(w => `<span>${w}</span>`).join(' ');
const litW = $$('span', litEl), premise = $('#premise'), orb = $('#orb');
const ORBS = [['Cloudflare','cloudflare'],['Wafer','wafer/us'],['Decart','decart/fp4'],['Z.AI','z-ai/fp8']].map(([n, r]) => ({n, g: G(r, 'glm')}));
let orbI = -1;
function setOrb(i){
  if (i === orbI) return; orbI = i; const {n, g} = ORBS[i], bad = g.bad / g.calls * 100;
  orb.classList.add('swap');
  setTimeout(() => { $('strong', orb).textContent = n; $('span', orb).textContent = bad ? `${bad.toFixed(1)}% of calls rejected` : '0 calls rejected'; orb.style.setProperty('--c1', bad > 30 ? '#ff4a26' : bad ? '#ff8a3c' : '#4a7bff'); orb.style.setProperty('--c2', bad > 30 ? '#6b1004' : bad ? '#6b2c04' : '#0b1f66'); orb.classList.remove('swap'); }, calm ? 0 : 260);
}

/* ---------- replay ---------- */
const REQ = [['office_72f_cool','Cool the office down to 72 F'],['kitchen_off','Turn off the kitchen lights'],['office_eco','Put the office in eco mode']];
const WHO = [['cloudflare','Cloudflare'],['wafer/us','Wafer'],['z-ai/fp8','Z.AI'],['decart/fp4','Decart']];
const L = {req: 'office_72f_cool', who: 'decart/fp4', run: 0};
const opts = (name, list, cur) => list.map(([v, t]) => `<label class="opt"><input type="radio" name="${name}" value="${v}"${v === cur ? ' checked' : ''}><span>${t}</span></label>`).join('');
$('#reqs').insertAdjacentHTML('beforeend', opts('req', REQ, L.req)); $('#whos').insertAdjacentHTML('beforeend', opts('who', WHO, L.who));
$('#ticks').innerHTML = Array.from({length: 72}, (_, i) => { const a = i / 72 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), r = i % 9 ? 146 : 140; return `<line x1="${200 + c * r}" y1="${200 + s * r}" x2="${200 + c * 152}" y2="${200 + s * 152}"/>`; }).join('');
$('#turns').innerHTML = Array.from({length: 8}, (_, i) => { const a0 = (i * 45 - 90 + 5) * Math.PI / 180, a1 = (i * 45 - 90 + 40) * Math.PI / 180, r = 182; return `<path d="M${200 + Math.cos(a0) * r} ${200 + Math.sin(a0) * r}A${r} ${r} 0 0 1 ${200 + Math.cos(a1) * r} ${200 + Math.sin(a1) * r}"/>`; }).join('');
const turns = $$('#turns path'), dial = $('.dial'), log = $('#log');
const mark = (args, f) => esc(args).replace(new RegExp(`(&quot;${f}&quot;:\\s*)(&quot;(?:\\\\&quot;|[^&,}])*(?:\\\\&quot;)?&quot;|null)`), '$1<mark>$2</mark>');
const fieldVal = (args, f) => { const m = args.match(new RegExp(`"${f}":\\s*("(?:\\\\.|[^"\\\\])*"|null|[\\d.]+)`)); return m ? m[1] : null; };
const wait = (ms, id) => new Promise((ok, no) => setTimeout(() => id === L.run ? ok() : no('stopped'), calm ? Math.min(ms, 60) : ms));
async function replay(){
  const id = ++L.run, T = H.lab[L.req + '|' + L.who], f = H.fields[L.req], who = WHO.find(w => w[0] === L.who)[1];
  log.innerHTML = ''; log.scrollTop = 0; turns.forEach(p => p.setAttribute('class', ''));
  $('#c-title').textContent = who; $('#c-state').textContent = 'Running'; $('#c-end').textContent = ''; $('#d-field').textContent = f; decode($('#d-val'), '…', 200); $('#d-turn').textContent = '0 of 8 model calls';
  const n = G(L.who, 'glm').cells.find(c => c[0] === L.req)[2]; $('#c-open').href = `${APP}#/run/${n}`;
  light.lab = .04;
  const add = (c, h) => { log.insertAdjacentHTML('beforeend', `<li class="${c}">${h}</li>`); log.scrollTo({top: log.scrollHeight, behavior: calm ? 'auto' : 'smooth'}); };
  let turn = 0;
  try {
    for (const s of T.steps) {
      if (s.k === 'think') {
        if (turn) { const p = turns[turn - 1]; if (p.classList.contains('now')) p.setAttribute('class', 'good'); }
        turns[turn].setAttribute('class', 'now'); turn++; $('#d-turn').textContent = `${turn} of 8 model calls`;
        await wait(s.s * 500, id); if (s.text) { add('think', esc(s.text)); await wait(320, id); }
      } else {
        const bad = s.st !== 'ok', v = fieldVal(s.args, f);
        add('call' + (bad ? ' bad' : ''), `<code>${esc(s.name)} ${mark(s.args, f)}</code>`);
        if (v !== null && !s.name.startsWith('get')) decode($('#d-val'), v, 320);
        turns[turn - 1].setAttribute('class', bad ? 'bad' : 'good');
        if (bad) { light.jolt = 1; dial.classList.remove('hit'); void dial.offsetWidth; dial.classList.add('hit'); }
        await wait(260, id);
      }
    }
    turns.forEach(p => p.classList.contains('now') && p.setAttribute('class', T.pass ? 'good' : 'bad'));
    if (T.reply) add('think', esc(T.reply));
    $('#c-state').textContent = T.pass ? 'Done' : 'Gave up'; $('#c-end').textContent = `${T.calls} model calls, ${T.seconds.toFixed(1)} s`;
    if (T.pass) light.lab = .96;
  } catch (e) { if (e !== 'stopped') throw e; }
}
document.addEventListener('change', e => { if (e.target.name === 'req' || e.target.name === 'who') { L[e.target.name] = e.target.value; replay(); } });
$('#run').addEventListener('click', replay);
new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); replay(); } }, {threshold: .55}).observe($('.lab .dial'));
$('#c-title').textContent = 'Decart';

/* ---------- failures ---------- */
const FAILS = [
  ['Z.AI', '56 of 125 calls', '"color": null', '"color": "null"', 'An empty value arrives as the word "null". The tool asks for a colour or nothing, so it rejects the call. Z.AI is the company that makes this model.'],
  ['DeepInfra', '21 of 72 calls', '"color": null', '"color": "None"', 'This is how Python prints an empty value. The host turned the model\'s output into Python and back, and left its fingerprint.'],
  ['Decart', '22 of 64 calls', '"mode": "cool"', '"mode": null', 'The model decides on "cool" and the argument arrives empty. The call still succeeds, so nothing reports an error. No repair can bring the value back.'],
  ['Wafer', '10 of 48 calls', '"domain": "climate"', '"domain": "\\"climate\\""', 'Plain text gets wrapped in a second set of quotes, so it no longer matches anything the tool knows. This only happened with DeepSeek on Wafer. GLM-5.3 ran clean there.'],
  ['CoreWeave', 'every request', 'a tool with an optional field', '400 Invalid request', 'It refuses any request that has a strict tool with an optional field. The model never runs.'],
];
$('#f-list').innerHTML = FAILS.map((f, i) => `<li><button data-i="${i}"><span>${f[0]}</span><small>${f[1]}</small></button></li>`).join('');
const fSec = $('#failures'), fLi = $$('#f-list li'), fCard = $('#f-card'); let fI = -1;
const pinned = () => getComputedStyle($('.pin', fSec)).position === 'sticky';
function setFail(i){
  if (i === fI) return; fI = i; const f = FAILS[i];
  fLi.forEach((l, k) => { l.classList.toggle('on', k === i); $('button', l).setAttribute('aria-pressed', k === i); });
  decode($('#f-want'), f[2], 350); $('#f-got').textContent = f[2]; setTimeout(() => fI === i && decode($('#f-got'), f[3], 600), calm ? 0 : 380);
  $('#f-why').textContent = f[4]; fCard.classList.remove('fire'); void fCard.offsetWidth; fCard.classList.add('fire');
}
$('#f-list').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i;
  if (pinned()) scrollTo(fSec.offsetTop + (fSec.offsetHeight - innerHeight) * (i + .5) / 5, {duration: .9}); else setFail(i);
});
setFail(0);

/* ---------- trace comparison ---------- */
const run = H.lab['kitchen_off|z-ai/fp8']; let at = 0; const spans = [], tot = run.steps.reduce((a, s) => a + (s.s || .25), 0);
for (const s of run.steps) { const d = s.s || .25; spans.push({...s, l: at / tot * 100, d: d / tot * 100}); at += d; }
const some = spans.slice(0, 9);
const wave = after => some.map(s => `<div class="sp ${s.k === 'think' ? 'chat' : s.st === 'bad' ? 'err' : 'tool'}"><span>${s.k === 'think' ? 'chat glm-5.3' : s.name}</span><div class="tl" style="--l:${s.l};--d:${s.d}"><i></i></div><span class="own">${after ? 'Z.AI' : s.k === 'think' ? 'openai' : 'not recorded'}</span><em>${s.s ? s.s.toFixed(2) + ' s' : s.st === 'bad' ? 'rejected' : 'ok'}</em></div>`).join('');
const kv = o => Object.entries(o).map(([k, v]) => `<div class="sp kv"><span>${k}</span><b>${esc(v)}</b></div>`).join('');
$('#w-after').innerHTML = wave(1) + kv({'Who served it': 'Z.AI', 'What this host billed': '4.2 times Sentry\'s estimate', 'What the model was thinking': run.steps.find(s => s.text && s.text.includes('null color'))?.text || 'recorded'});
$('#w-before').innerHTML = wave(0) + kv({'Who served it': 'openai', 'What this host billed': 'estimated from the list price', 'What the model was thinking': 'not recorded'});
const wipe = $('#wipe'), wr = $('#w-range'); let wT = 100, wX = 100, wTouched = false;
wr.addEventListener('input', () => { wT = +wr.value; wTouched = true; });

/* ---------- repair ---------- */
const FX = {a: G('z-ai/fp8', 'glm'), b: G('z-ai/fp8', 'glm', 'fixed')};
$('#r-cells').innerHTML = FX.a.cells.map((c, i) => `<i style="--i:${i}" title="${esc(H.prompts[c[0]])}"></i>`).join('');
function setFix(v){
  const g = v === 'fixed' ? FX.b : FX.a;
  $$('[data-fix]').forEach(x => x.setAttribute('aria-pressed', x.dataset.fix === v)); glide($('#repair .toggle'));
  g.cells.forEach((c, i) => $('#r-cells').children[i].className = c[1]);
  count($('#r-pass'), g.pass, x => Math.round(x)); count($('#r-bad'), g.bad, x => Math.round(x)); count($('#r-cost'), g.cost, x => '$' + x.toFixed(4)); $('#r-of').textContent = `of ${g.calls}`;
}
let fixTouched = false; $$('[data-fix]').forEach(b => b.addEventListener('click', () => { fixTouched = true; setFix(b.dataset.fix); }));
setFix('as-shipped');
new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); setTimeout(() => fixTouched || setFix('fixed'), 1100); } }, {threshold: .6}).observe($('#r-cells'));

/* ---------- wordmark ---------- */
const letters = $$('#word span').map((el, i) => { el.style.setProperty('--n', i); return {el, v: 0, t: 0}; });
if (fine) $('#word').addEventListener('pointermove', e => letters.forEach(l => { const r = l.el.getBoundingClientRect(); l.t = Math.exp(-(((e.clientX - r.left - r.width / 2) / innerWidth * 6) ** 2)); }));
$('#word').addEventListener('pointerleave', () => letters.forEach(l => l.t = 0));

/* ---------- one loop ---------- */
const panel = $('#panel'), stage = $('.stage'), copy = $('.hero-copy'), header = $('header');
let lastY = 0, px = 0, py = 0, tick = 0, seen = null;
const measure = () => { beltW = belt.scrollWidth / 2; $$('.toggle').forEach(glide); glide(nav); };
addEventListener('resize', measure); (document.fonts?.ready || Promise.resolve()).then(measure); measure();
function frame(t){
  lenis?.raf(t); const y = scrollY, vh = innerHeight, dy = y - lastY; lastY = y;
  if (++tick % 6 === 1) { aim(); let cur = null; navS.forEach((s, i) => { const r = s.getBoundingClientRect(); if (r.top < vh * .5 && r.bottom > vh * .4) cur = navA[i]; }); if (cur !== seen) { seen = cur; navA.forEach(a => a.classList.toggle('on', a === cur)); if (!nav.matches(':hover')) glide(nav); } }
  const e = calm ? 1 : .045; light.heat = lerp(light.heat, light.tHeat, e); light.power = lerp(light.power, light.tPower, e); light.mx = lerp(light.mx, light.tmx, .06); light.my = lerp(light.my, light.tmy, .06); light.jolt *= .9;
  if (leaving) light.flare = lerp(light.flare, 1, .07);
  if (!calm) {
    const k = clamp((vh - stage.getBoundingClientRect().top) / (vh * .75)); px = lerp(px, (light.tmx - .5) * 5, .06); py = lerp(py, (light.tmy - .5) * -3, .06);
    if (y < vh * 2) { panel.style.transform = `rotateX(${lerp(24, 0, k) + py * k}deg) rotateY(${px * k}deg) scale(${lerp(.92, 1, k)})`; const g = clamp(y / (vh * .7)); copy.style.transform = `translateY(${g * 90}px)`; copy.style.opacity = 1 - g; }
    beltV = lerp(beltV, .7 + Math.min(Math.abs(dy), 60) * .35, .08); beltX -= belt.matches(':hover') ? beltV * .25 : beltV; if (beltX < -beltW) beltX += beltW; belt.style.transform = `translate3d(${beltX}px,0,0)`;
    for (const l of letters) { l.v = lerp(l.v, l.t, .1); l.el.style.setProperty('--lift', l.v.toFixed(3)); }
  }
  const pr = premise.getBoundingClientRect(); if (pr.top < vh && pr.bottom > 0) {
    const k = clamp((vh * .35 - pr.top) / (pr.height - vh * .85)); litW.forEach((w, i) => w.style.setProperty('--o', calm ? 1 : clamp(k * (litW.length + 5) - i, 0, 5) / 5)); setOrb(Math.min(3, Math.floor(k * 4)));
    if (!calm) orb.style.transform = `translate(${px * 4}px,${py * -5 + Math.sin(t / 1400) * 8}px)`;
  }
  const fr = fSec.getBoundingClientRect(); if (fr.top < vh && fr.bottom > 0 && pinned()) setFail(Math.min(4, Math.floor(clamp(-fr.top / (fr.height - vh)) * 5)));
  if (!wTouched) { const r = wipe.getBoundingClientRect(); wT = lerp(0, 62, clamp((vh * .8 - r.top) / (vh * .6))); if (calm) wT = 50; }
  wX = calm ? wT : lerp(wX, wT, .14); wipe.style.setProperty('--x', wX.toFixed(2) + '%'); if (!wTouched) wr.value = wX;
  for (const f of onFrame) f(t);
  requestAnimationFrame(frame);
}

/* ---------- leaving for the dashboard ---------- */
let leaving = false;
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-enter]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button || calm) return;
  e.preventDefault(); if (leaving) return; leaving = true; lenis?.stop();
  document.documentElement.classList.add('leaving'); setTimeout(() => location.href = a.href, 520);
});
addEventListener('pageshow', e => { if (e.persisted) { leaving = false; light.flare = 0; lenis?.start(); document.documentElement.classList.remove('leaving'); } });
requestAnimationFrame(frame);
})();
