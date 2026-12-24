// The phone: say who you are, knit a sweater, then walk, throw and draw.
import { PhoneNet, cleanCode, newId, CODE_LENGTH } from './net.js';
import { WOOL, SKIN, EXTRAS, PATTERNS, COLS, ROWS, INKS, DISCS, BRUSH, bits, stitch, stroke, paintDrawing, cleanName, cleanLook, randomLook } from './look.js';

const app = document.getElementById('app'), q = new URLSearchParams(location.search), $ = id => document.getElementById(id);
const mem = { get: k => { try { return localStorage.getItem('att-' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('att-' + k, v); } catch { /* private window */ } } };
const parse = s => { try { return JSON.parse(s); } catch { return null; } };
let id = mem.get('id'); if (!id) { id = newId(); mem.set('id', id); } if (q.has('guest')) id += q.get('guest');
let code = cleanCode(q.get('r')), name = mem.get('name') || '', look = parse(mem.get('look')); look = look ? cleanLook(look) : randomLook(); let net = null, state = { m: 'play' }, view = '';
for (const ev of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(ev, e => { if (!e.target.closest?.('#photo,input')) e.preventDefault(); });
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const pressed = (list, i) => list.forEach((b, j) => b.setAttribute('aria-pressed', j === i));

// ---- the door ----
function door(error = '') {
  view = 'door'; app.innerHTML = `<form class="phone scroll"><div class="mid"><h1>All Around the Tree</h1><p style="margin-top:8px">Look at the big screen and join the others in the yard.</p>
  <label for="c">Code on the big screen</label><input id="c" class="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="${CODE_LENGTH}"><label for="n">Your name</label><input id="n" autocomplete="given-name" maxlength="12"><p class="err" role="alert"></p><button class="gold" style="width:100%">Next: knit a sweater</button><p style="margin-top:18px;font-size:16px;opacity:.9" id="other">Nobody has a big screen open? <a href="?screen" style="color:#ffd27a">Use this device as the screen</a></p></div></form>`;
  $('c').value = code; $('n').value = name; app.querySelector('.err').textContent = error; if (code.length === CODE_LENGTH) { $('c').hidden = app.querySelector('label').hidden = !error; $('other').hidden = true; } else if (!error) $('c').focus();
  app.querySelector('form').onsubmit = e => { e.preventDefault(); code = cleanCode($('c').value); name = cleanName($('n').value); if (code.length !== CODE_LENGTH) { $('c').hidden = app.querySelector('label').hidden = false; app.querySelector('.err').textContent = `The code has ${CODE_LENGTH} letters.`; return; } if (!name) { app.querySelector('.err').textContent = 'What should we call you?'; $('n').focus(); return; } mem.set('name', name); document.activeElement?.blur(); if (net) net.close(); net = null; sweater(); };
}

// ---- the sweater ----
function sweater() {
  view = 'knit'; app.innerHTML = '<div class="phone scroll"><h1>Knit your sweater</h1><p>Draw on it with your finger.</p><canvas id="knit"></canvas><div class="chips" id="pats"></div><p class="lab">Wool</p><div class="dots" id="base"></div><p class="lab">Pattern, hat and mittens</p><div class="dots" id="ink"></div><p class="lab">Skin</p><div class="dots" id="skin"></div><p class="lab">And also</p><div class="chips" id="extra"></div><div class="done"><button class="gold" id="ok">Go out to the yard</button></div></div>';
  const c = $('knit'), s = 34, W = COLS + 4, H = ROWS + 3; c.width = W * s; c.height = H * s; const g = c.getContext('2d'); let m = [...look.m], ink = '1', mirror = true;
  const cell = (x, y) => { const cx = x - 2, cy = y - 2, on = cy >= 0 && cy < ROWS && cx >= 0 && cx < COLS ? m[cy * COLS + cx] === '1' : cy === ROWS && y === H - 1; stitch(g, x * s, y * s, s, WOOL[on ? look.ink : look.base]); }, paint = () => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) cell(x, y); };
  const at = e => { const r = c.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / r.width * W) - 2, Math.floor((e.clientY - r.top) / r.height * H) - 2]; }, put = (x, y) => { for (const px of mirror ? [x, COLS - 1 - x] : [x]) if (px >= 0 && px < COLS && y >= 0 && y < ROWS && m[y * COLS + px] !== ink) { m[y * COLS + px] = ink; cell(px + 2, y + 2); } };
  let was = null; c.onpointerdown = e => { const [x, y] = at(e); if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return; c.setPointerCapture(e.pointerId); ink = m[y * COLS + x] === '1' ? '0' : '1'; was = [x, y]; put(x, y); }; c.onpointermove = e => { if (!was) return; const [x, y] = at(e), n = Math.max(Math.abs(x - was[0]), Math.abs(y - was[1]), 1); for (let i = 1; i <= n; i++) put(Math.round(was[0] + (x - was[0]) * i / n), Math.round(was[1] + (y - was[1]) * i / n)); was = [x, y]; }; c.onpointerup = c.onpointercancel = () => { was = null; };
  const mir = el('button', { type: 'button', textContent: 'Mirror' }); mir.setAttribute('aria-pressed', true); mir.onclick = () => { mirror = !mirror; mir.setAttribute('aria-pressed', mirror); }; const clear = el('button', { type: 'button', textContent: 'Clear' }); clear.onclick = () => { m = [...'0'.repeat(COLS * ROWS)]; paint(); }; $('pats').append(mir, clear, ...Object.entries(PATTERNS).map(([k, p]) => { const b = el('button', { type: 'button', textContent: k }); b.onclick = () => { m = [...bits(p)]; paint(); }; return b; }));
  const dots = (box, list, key) => { const all = list.map((h, i) => { const b = el('button', { type: 'button', ariaLabel: 'Color ' + (i + 1) }); b.style.background = h; b.onclick = () => { look[key] = i; pressed(all, i); paint(); }; return b; }); $(box).append(...all); pressed(all, look[key]); }; dots('base', WOOL, 'base'); dots('ink', WOOL, 'ink'); dots('skin', SKIN, 'skin'); $('skin').style.gridTemplateColumns = 'repeat(5,1fr)';
  const ex = EXTRAS.map((t, i) => { const b = el('button', { type: 'button', textContent: t }); b.onclick = () => { look.extra = i; pressed(ex, i); }; return b; }); $('extra').append(...ex); pressed(ex, look.extra); paint();
  $('ok').onclick = () => { look.m = m.join(''); mem.set('look', JSON.stringify(look)); awake(); connect(); pad(); };
}

// ---- the line to the big screen ----
const input = { x: 0, y: 0, b: 0, k: 0, n: Date.now() % 1e9 }; let sentAt = 0, dirty = false, link = { here: false, relays: 0, direct: false };
function connect() { if (net) { net.greet(); return; } net = new PhoneNet(code, id, { hello: () => ({ t: 'hi', name, look }), message: hear, status: s => { link = s; lost(); } }); }
function hear(m) {
  if (m.t === 's') { const old = state; state = m; if (view === 'knit') return; if (m.m === 'draw') { if (view !== 'draw') drawing(); return; } if (view === 'draw') pad(); if (m.part === 'end' && old.part !== 'end') { goodbye(); return; } if (view === 'bye') { if (m.part !== 'end') pad(); else if (m.award !== old.award) goodbye(); return; } if (view === 'pad') show(); }
  else if (m.t === 'buzz') { try { navigator.vibrate?.(Math.min(300, m.ms | 0)); } catch { /* not allowed */ } }
  else if (m.t === 'full') { net.close(); net = null; door('The yard is full. Sixteen can play at once.'); }
  else if (m.t === 'pic') { if (pic.key !== m.key) pic = { key: m.key, s: [], got: 0 }; if (pic.s[m.i] === undefined) { pic.s[m.i] = m.s; pic.got++; } if (pic.got === m.n) { const s = pic.s.join(''); if (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s)) pic.url = s; if (view === 'bye') goodbye(); } }
}
let pic = { s: [], got: 0 };
function send(now) { if (!net || !link.here) return; const gap = link.direct ? 40 : 125, idle = link.direct ? 200 : 900, t = performance.now(); if (now || (dirty && t - sentAt > gap) || t - sentAt > idle) { sentAt = t; dirty = false; input.n++; net.send({ t: 'i', x: +input.x.toFixed(2), y: +input.y.toFixed(2), b: input.b, k: input.k, n: input.n }, true); if (now && link.direct) setTimeout(() => { input.n++; net?.send({ t: 'i', x: +input.x.toFixed(2), y: +input.y.toFixed(2), b: input.b, k: input.k, n: input.n }, true); }, 30); } }
setInterval(send, 20);
let lostT; function lost() { const l = $('lost'); clearTimeout(lostT); if (!l) return; if (link.here) { l.hidden = true; return; } l.querySelector('p').textContent = 'Looking for the big screen…'; l.hidden = false; lostT = setTimeout(() => { if (!link.here && $('lost')) { $('lost').querySelector('p').textContent = link.relays ? `No answer from room ${code}. Is the game open on the computer?` : "This phone can't reach the internet, or the network blocks the game. Try switching between Wi-Fi and mobile data."; $('recode').hidden = false; } }, 9000); }

// ---- the controls ----
function pad() {
  view = 'pad'; app.innerHTML = '<div class="phone" id="pad"><header><div class="who"><i></i><span></span></div><h2></h2><p id="hint" aria-live="polite"></p></header><nav><button class="plain" id="re">Sweater</button></nav><button class="gold" id="startit" hidden>Everyone is here, start</button><div id="stick"><b></b></div><button id="act"></button><div id="lost" hidden><h2>One moment</h2><p></p><button class="plain" id="recode" hidden>Change the code</button></div></div>';
  app.querySelector('.who i').style.background = WOOL[look.base]; app.querySelector('.who span').textContent = name; $('re').onclick = () => { stop(); sweater(); }; $('startit').onclick = () => net?.send({ t: 'start' }); $('recode').onclick = () => { net?.close(); net = null; link.here = false; door('Check the code on the big screen.'); };
  const area = $('pad'), stick = $('stick'), knob = stick.firstChild, act = $('act'); let sid = null, ox = 0, oy = 0; const R = 58, stop = () => { input.x = input.y = input.b = 0; dirty = true; send(true); };
  area.onpointerdown = e => { if (e.target.closest('button,#lost') || sid !== null) return; if (e.clientX > innerWidth * .62 && e.clientY > innerHeight * .4) return; e.preventDefault(); sid = e.pointerId; area.setPointerCapture(sid); ox = e.clientX; oy = e.clientY; stick.style.left = ox + 'px'; stick.style.top = oy + 'px'; };
  area.onpointermove = e => { if (e.pointerId !== sid) return; let x = (e.clientX - ox) / R, y = (e.clientY - oy) / R; const d = Math.hypot(x, y); if (d > 1.5) { ox += (x - x / d * 1.5) * R; oy += (y - y / d * 1.5) * R; stick.style.left = ox + 'px'; stick.style.top = oy + 'px'; } if (d > 1) { x /= d; y /= d; } knob.style.transform = `translate(${x * R}px,${y * R}px)`; const k = d < .16 ? 0 : 1; input.x = x * k; input.y = y * k; dirty = true; };
  area.onpointerup = area.onpointercancel = e => { if (e.pointerId !== sid) return; sid = null; knob.style.transform = ''; stick.style.left = stick.style.top = ''; input.x = input.y = 0; dirty = true; send(true); };
  act.onpointerdown = e => { e.preventDefault(); act.setPointerCapture(e.pointerId); act.classList.add('down'); input.b = 1; input.k++; send(true); try { navigator.vibrate?.(12); } catch { /* not allowed */ } }; act.onpointerup = act.onpointercancel = () => { act.classList.remove('down'); if (input.b) { input.b = 0; send(true); } }; act.onclick = e => { if (e.detail === 0) { input.k++; send(true); } };
  show(); lost();
}
function show() { const h = app.querySelector('#pad h2'); if (!h) return; h.textContent = state.part === 'lobby' || !state.part ? 'You are in the yard' : state.title || ''; $('hint').textContent = state.part === 'lobby' || !state.part ? 'Walk around and throw snowballs while the others join.' : state.h || ''; const a = $('act'); a.textContent = state.l || 'Snowball'; a.className = (state.hot ? 'hot' : '') + (input.b ? ' down' : ''); $('startit').hidden = !state.go; }

// ---- an ornament ----
function drawing() {
  view = 'draw'; input.x = input.y = input.b = 0; send(true); app.innerHTML = '<div class="phone scroll"><h2>Draw an ornament</h2><p>Everyone will see it on the tree.</p><canvas id="draw" width="640" height="640"></canvas><div class="dots" id="inks"></div><div class="chips" id="sizes" style="justify-content:center"></div><p class="lab">Ornament color</p><div class="dots" id="discs"></div><div class="done"><button class="gold" id="ok">Take it to the tree</button></div></div>';
  const c = $('draw'), g = c.getContext('2d'), d = { bg: Math.random() * DISCS.length | 0, s: [] }; let ink = d.bg === 3 ? 1 : 0, w = 1, cur = null; const all = () => paintDrawing(g, d, 640), at = e => { const r = c.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * 200), Math.round((e.clientY - r.top) / r.height * 200)]; };
  c.onpointerdown = e => { if (cur) return; e.preventDefault(); c.setPointerCapture(e.pointerId); cur = { c: ink, w, p: at(e), id: e.pointerId }; d.s.push(cur); all(); }; c.onpointermove = e => { if (!cur || e.pointerId !== cur.id) return; for (const x of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const [a, b] = at(x), p = cur.p; if (Math.hypot(a - p.at(-2), b - p.at(-1)) >= 3 && d.s.reduce((n, s) => n + s.p.length, 0) < 2800 && p.length < 1190) p.push(a, b); } all(); }; c.onpointerup = c.onpointercancel = () => { cur = null; };
  const dots = (box, list, now, set) => { const b = list.map((h, i) => { const x = el('button', { type: 'button', ariaLabel: 'Color ' + (i + 1) }); x.style.background = h; x.onclick = () => { set(i); pressed(b, i); }; return x; }); $(box).append(...b); pressed(b, now); }; dots('inks', INKS, ink, i => { ink = i; }); dots('discs', DISCS, d.bg, i => { d.bg = i; all(); });
  const sz = BRUSH.map((_, i) => { const b = el('button', { type: 'button', textContent: ['Thin', 'Medium', 'Thick'][i] }); b.onclick = () => { w = i; pressed(sz, i); }; return b; }); pressed(sz, w); const undo = el('button', { type: 'button', textContent: 'Undo' }); undo.onclick = () => { d.s.pop(); all(); }; $('sizes').append(...sz, undo); all();
  $('ok').onclick = () => { net?.send({ t: 'draw', d: { bg: d.bg, s: d.s.map(({ c, w, p }) => ({ c, w, p })) } }); state = { ...state, m: 'play', l: 'To the tree', h: 'Bring it to the tree' }; pad(); };
}

// ---- afterwards ----
function goodbye() {
  view = 'bye'; app.innerHTML = '<div class="phone scroll"><div class="mid"><h1>Merry Christmas</h1><p id="aw" style="font-size:21px;margin-top:10px"></p><div id="ph"></div><p id="ps" hidden>Press and hold the photo to save it.</p><button class="gold" id="back" style="width:100%;margin-top:16px">Back to the yard</button></div></div>'; $('h');
  app.querySelector('h1').textContent = 'Merry Christmas, ' + name; $('aw').textContent = state.award || ''; if (pic.url) { $('ph').append(el('img', { id: 'photo', src: pic.url, alt: 'Everyone in the yard by the lit tree' })); $('ps').hidden = false; } $('back').onclick = () => pad();
}

async function awake() { try { await navigator.wakeLock?.request('screen'); } catch { /* the screen may dim */ } }
document.addEventListener('visibilitychange', () => { if (document.hidden) { input.x = input.y = input.b = 0; send(true); net?.send({ t: 'bye' }); } else if (net) { awake(); net.wake(); net.greet(); } });
addEventListener('pagehide', () => net?.send({ t: 'bye' }));
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.phone = { get net() { return net; }, get state() { return state; }, get link() { return link; }, get view() { return view; }, input };
door();
