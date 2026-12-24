// The shared screen: draws the yard, seats the guests and keeps every phone up to date.
import * as THREE from 'three';
import qrcode from '../vendor/qrcode.mjs';
import { HostNet, makeCode, cleanCode, CODE_LENGTH } from './net.js';
import { World } from './world.js';
import { Game, PARTS } from './game.js';
import { YardSound } from './sound.js';
import { WOOL, cleanLook, cleanName, randomLook, paintDrawing } from './look.js';

const MAX = 16, q = new URLSearchParams(location.search), app = document.getElementById('app'), $ = id => document.getElementById(id);
const store = { get: k => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* private window */ } } };
let code = cleanCode(store.get('att-room')); if (code.length !== CODE_LENGTH) { code = makeCode(); store.set('att-room', code); }
const here = new URL('.', location.href), link = new URL(here); link.searchParams.set('r', code); if (q.has('relay')) link.searchParams.set('relay', q.get('relay'));

app.innerHTML = `<div id="stage"></div><div id="tags"></div><div id="top"><h2></h2><p></p><div id="bulbs" role="progressbar"></div></div>
<div id="corner" hidden><div>Join: scan again or enter <b></b></div><button class="plain" id="show">Show code</button><button class="plain" id="mute">Sound off</button><button class="plain" id="full">Full screen</button></div>
<section id="join"><h1>All Around the Tree</h1><p>Scan with your phone to join</p><canvas id="qr" role="img"></canvas><p id="code"></p><p id="net" role="status">Getting ready…</p><button class="gold" id="start" disabled>Waiting for guests</button><button class="plain" id="keys">Join with this keyboard too</button></section>
<div id="big" aria-live="polite"></div><div id="flash"></div><div id="album" hidden></div>`;
$('code').textContent = code; $('corner').querySelector('b').textContent = code; $('qr').setAttribute('aria-label', 'QR code for ' + link.href);
{ const r = qrcode(0, 'M'); r.addData(link.href); r.make(); const n = r.getModuleCount(), s = 8, m = 2, c = $('qr'); c.width = c.height = (n + m * 2) * s; const g = c.getContext('2d'); g.fillStyle = '#fffaf0'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#2b1512'; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (r.isDark(y, x)) g.fillRect((x + m) * s, (y + m) * s, s, s); }

let renderer; try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch (e) { app.innerHTML = '<div id="small"><h1>All Around the Tree</h1><p>This browser can\'t draw 3D pictures. Please try Chrome or Edge on the computer.</p></div>'; throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; $('stage').append(renderer.domElement);
const world = new World(renderer), sound = new YardSound(), loaded = sound.load(() => {}).catch(e => console.warn(e)); let ratio = Math.min(devicePixelRatio, 1.75);
const size = () => { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight); world.resize(innerWidth, innerHeight, ratio); }; addEventListener('resize', size); size();

// ---- guests and their phones ----
const phones = new Map(); let photo = null, relaysUp = 0;
const net = new HostNet(code, { message: hear, status: n => { relaysUp = n; tellNet(); } });
function tellNet() { $('net').textContent = relaysUp ? (phones.size ? '' : 'Ready. Phones can join now.') : 'Connecting to the internet…'; }
setTimeout(() => { if (!relaysUp) $('net').textContent = "Phones can't join yet: this network seems to block the connection. Try another network, such as a phone's hotspot."; }, 14000);

function hear(id, m) {
  if (m.t === 'hi') {
    let ph = phones.get(id); const name = cleanName(m.name) || 'Guest', look = cleanLook(m.look);
    if (!ph) { if (phones.size >= MAX) { net.send(id, { t: 'full' }); return; } ph = { seq: -1, press: null, sent: '' }; phones.set(id, ph); }
    ph.last = performance.now(); let p = game.players.get(id); if (!p) { p = game.add(id, name, look); ph.press = null; } else { p.name = name; if (JSON.stringify(p.look) !== JSON.stringify(look)) { p.look = look; p.person.wear(look); } game.sleep(p, false); }
    ph.sent = ''; tellNet(); people(); net.send(id, { t: 'ok' }); tellPhone(id, true); if (photo && game.part === 'end') sendPhoto(id); return;
  }
  const ph = phones.get(id), p = game.players.get(id); if (!ph || !p) return; ph.last = performance.now(); if (m.t !== 'bye') game.sleep(p, false);
  if (m.t === 'i') {
    if (!(m.n > ph.seq) && ph.seq - m.n < 5000) return; ph.seq = m.n; let x = Number(m.x) || 0, y = Number(m.y) || 0; const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } p.sx = x; p.sy = y; p.down = !!m.b;
    const k = m.k | 0; if (ph.press !== null && k > ph.press) game.press(p); ph.press = k;
  } else if (m.t === 'draw') game.drawn(p, m.d);
  else if (m.t === 'start') game.begin();
  else if (m.t === 'bye') { game.sleep(p, true); ph.last = performance.now() - 9000; }
}
/** What a phone should be showing. Sent when it changes, and every two seconds in case a message was lost. */
function tellPhone(id, always) {
  const ph = phones.get(id), p = game.players.get(id); if (!ph || !p) return; const o = p.can || {}, P = PARTS[game.part];
  const s = { t: 's', part: game.part, m: p.drawing ? 'draw' : 'play', title: P.title, h: o.h || P.text, l: o.l || '', hot: !!o.hot, go: game.part === 'lobby', award: game.part === 'end' ? p.award : null }; const j = JSON.stringify(s); if (always || j !== ph.sent) { ph.sent = j; net.send(id, s); }
}
setInterval(() => { const now = performance.now(); for (const [id, ph] of phones) { const p = game.players.get(id); if (now - ph.last > 7000 && p) game.sleep(p, true); if (now - ph.last > 240000) { phones.delete(id); net.drop(id); game.remove(id); people(); tellNet(); continue; } tellPhone(id, true); } }, 2000);
setInterval(() => { for (const id of phones.keys()) tellPhone(id); }, 150);

// ---- what the game says ----
let bigTimer; const big = (text, ms, words) => { clearTimeout(bigTimer); const b = $('big'); b.textContent = text || b.textContent; b.classList.toggle('words', !!words); b.classList.toggle('on', !!text); if (text && ms) bigTimer = setTimeout(() => b.classList.remove('on'), ms); };
const game = new Game(world, sound, {
  part: part => { const P = PARTS[part]; $('top').querySelector('h2').textContent = part === 'lobby' || part === 'glow' || part === 'end' ? '' : P.title; $('top').querySelector('p').textContent = P.text; $('join').classList.toggle('away', part !== 'lobby'); $('corner').hidden = part === 'lobby'; $('album').hidden = true; bulbs(); if (part === 'glow') setTimeout(() => big('Merry Christmas', 9000, true), 4200); else if (part !== 'light') big(''); if (part === 'lobby') { photo = null; $('start').hidden = false; people(); } },
  progress: bulbs, people, finish: () => { $('top').querySelector('p').textContent = { fire: 'Now it is warm.', snowman: 'What a fine fellow.', dress: 'He is awake!', draw: 'What a beautiful tree.', stars: 'The star is shining.' }[game.part] || ''; },
  count: n => big(n ? String(n) : '', 0), buzz: (p, ms) => { if (phones.has(p.id)) net.send(p.id, { t: 'buzz', ms }, true); },
  paint: (c, d) => { c.width = c.height = 256; paintDrawing(c.getContext('2d'), d, 256); }, photo: takePhoto,
});
const COLORS = ['#ffcf5a', '#ff6b55', '#7fd4ff', '#8fe08a', '#ff9fc0'];
function bulbs() { const b = $('bulbs'), n = game?.goal || 0; while (b.children.length > n) b.lastChild.remove(); while (b.children.length < n) { const i = document.createElement('i'); i.style.setProperty('--c', COLORS[b.children.length % 5]); b.append(i); } [...b.children].forEach((c, i) => c.classList.toggle('on', i < game.done)); b.setAttribute('aria-valuemax', n); b.setAttribute('aria-valuenow', game?.done || 0); }
function people() { const n = game?.players.size || 0; $('start').disabled = !n; $('start').textContent = n ? (n === 1 ? 'Start with 1 guest' : `Start with ${n} guests`) : 'Waiting for guests'; }

// ---- the photo ----
function takePhoto() {
  tags.forEach(t => t.el.hidden = true); renderer.render(world.scene, world.camera); const src = renderer.domElement, c = document.createElement('canvas'), W = 1500, H = 940; c.width = W; c.height = H; const g = c.getContext('2d'), k = Math.max(W / src.width, H / src.height), w = W / k, h = H / k; g.drawImage(src, (src.width - w) / 2, (src.height - h) * .55, w, h, 0, 0, W, H); const v = g.createRadialGradient(W / 2, H / 2, H * .45, W / 2, H / 2, W * .66); v.addColorStop(0, 'rgba(20,8,0,0)'); v.addColorStop(1, 'rgba(20,8,0,.5)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
  const f = $('flash'); f.style.transition = 'none'; f.style.opacity = 1; requestAnimationFrame(() => requestAnimationFrame(() => { f.style.transition = 'opacity 1.2s'; f.style.opacity = 0; }));
  const names = [...game.players.values()].map(p => p.name), who = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names.at(-1) : names[0] || '', out = document.createElement('canvas'); out.width = W + 90; out.height = H + 190; const o = out.getContext('2d'); o.fillStyle = '#fffaf0'; o.fillRect(0, 0, out.width, out.height); o.drawImage(c, 45, 45); o.fillStyle = '#33201a'; o.textAlign = 'center'; let fs = 52; do { o.font = `italic ${fs}px Georgia, serif`; fs -= 2; } while (o.measureText(who).width > W && fs > 16); o.fillText(who, out.width / 2, H + 112); o.font = 'italic 30px Georgia, serif'; o.fillStyle = '#7a5a48'; o.fillText('Christmas ' + new Date(Date.now() - 864e6).getFullYear(), out.width / 2, H + 160);
  photo = { full: out.toDataURL('image/jpeg', .92), view: c.toDataURL('image/jpeg', .85), who }; const s = document.createElement('canvas'); s.width = 900; s.height = Math.round(900 * out.height / out.width); s.getContext('2d').drawImage(out, 0, 0, s.width, s.height); photo.small = s.toDataURL('image/jpeg', .72); setTimeout(album, 1500);
}
function album() {
  if (game.part !== 'end') return; const a = $('album'); a.hidden = false; a.innerHTML = '<figure><img alt="Everyone in the yard by the lit tree"><figcaption></figcaption></figure><section><h2>Thank you for this evening</h2><ul></ul><div class="row"><button class="gold" id="again">Play again</button><button class="plain" id="save">Save the photo</button><button class="plain" id="stay">Back to the yard</button></div></section>';
  a.querySelector('img').src = photo.view; a.querySelector('figcaption').textContent = photo.who; for (const p of game.players.values()) { const li = document.createElement('li'), b = document.createElement('b'); b.textContent = p.name; li.append(b, p.award || ''); a.querySelector('ul').append(li); }
  $('again').onclick = () => { a.hidden = true; game.reset(); sound.play('eve'); }; $('save').onclick = () => { const l = document.createElement('a'); l.href = photo.full; l.download = 'all-around-the-tree.jpg'; l.click(); }; $('stay').onclick = () => { a.hidden = true; }; for (const id of phones.keys()) sendPhoto(id);
}
/** The photo travels only over a direct line. It is too big, and too personal, for the relays. */
function sendPhoto(id) { if (!net.isDirect(id) || !photo) return; const s = photo.small, n = Math.ceil(s.length / 12000), key = Date.now(); for (let i = 0; i < n; i++) net.send(id, { t: 'pic', key, i, n, s: s.slice(i * 12000, (i + 1) * 12000) }); }

// ---- buttons and the keyboard player ----
let muted = false;
const wake = () => { if (muted) return; sound.unlock()?.then(() => { if (!sound.now) sound.play(['glow', 'photo', 'end'].includes(game.part) ? 'joy' : 'eve'); }); };
addEventListener('pointerdown', () => loaded.then(wake)); addEventListener('keydown', () => loaded.then(wake));
$('start').onclick = () => { loaded.then(wake); game.begin(); }; $('show').onclick = () => { $('join').classList.toggle('away'); $('start').hidden = true; $('keys').hidden = game.players.has('keys'); }; $('full').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); };
$('mute').onclick = () => { muted = !muted; sound.suspend(muted); $('mute').textContent = muted ? 'Sound on' : 'Sound off'; };
addEventListener('click', e => { if (e.detail) document.activeElement?.blur(); }); // so that space stays the keyboard player's button
const down = new Set(); $('keys').onclick = e => { if (!game.players.has('keys')) { const p = game.add('keys', 'Keyboard', randomLook()); p.robot = true; } $('keys').hidden = true; $('net').textContent = 'Keyboard: arrow keys to walk, space for the button.'; e.currentTarget.blur(); if (game.part !== 'lobby') $('join').classList.add('away'); };
addEventListener('keydown', e => { const p = game.players.get('keys'); if (!p || e.target.closest?.('button') && e.code !== 'Space' && !e.code.startsWith('Arrow')) return; if (e.code === 'Space' || e.code.startsWith('Arrow')) { if (e.code === 'Space' && e.target.closest?.('button')) return; e.preventDefault(); } if (e.repeat) return; down.add(e.code); if (e.code === 'Space') game.press(p); });
addEventListener('keyup', e => down.delete(e.code)); addEventListener('blur', () => down.clear());
const has = (...k) => k.some(c => down.has(c)) ? 1 : 0;

// ---- name tags ----
const tags = new Map(), v = new THREE.Vector3();
function tag(key, text, x, y, z, color, call) { let t = tags.get(key); if (!t) { const el = document.createElement('div'); $('tags').append(el); tags.set(key, t = { el }); } const full = text + color + call; if (t.full !== full) { t.full = full; t.el.className = 'tag' + (call ? ' call' : ''); t.el.textContent = ''; if (color) { const i = document.createElement('i'); i.style.background = color; t.el.append(i); } t.el.append(text); } t.seen = frame; v.set(x, y, z).project(world.camera); const sx = (v.x * .5 + .5) * innerWidth, sy = (-v.y * .5 + .5) * innerHeight; t.el.hidden = v.z > 1; t.el.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) translate(-50%,-100%)`; }
function tagAll() {
  if (game.part === 'photo' && game.count < 1.2) { for (const t of tags.values()) t.el.hidden = true; return; } for (const p of game.players.values()) tag(p.id, p.name + (p.sleep ? ' (asleep)' : p.drawing ? ' is drawing' : ''), p.x, p.y + (p.disc || p.item?.team ? 2.35 : 1.92), p.z, WOOL[p.look.base], false);
  for (const i of game.items) if (i.team && i.team.length < 2) tag('big', i.team.length ? 'One more, please!' : 'This one takes two', i.x, i.y + .75, i.z, '', true); for (const [i, s] of game.stars.entries()) if (s.need && s.down) tag('star' + i, `Needs ${s.need} of you: ${Math.min(s.here, s.need)}/${s.need}`, s.x, 1.9, s.z, '', true); game.balls.forEach((b, i) => { if (b.small > 0) tag('ball' + i, 'Roll it bigger first', b.x, b.r * 2 + .4, b.z, '', true); });
  for (const [k, t] of tags) if (t.seen !== frame) { t.el.remove(); tags.delete(k); }
}

// ---- frame loop ----
const EYE = { lobby: [2.7, 6.3, 16.6, 2.5, 2.55], play: [0, 6.5, 16.2, 0, 2.35], light: [0, 5.4, 14.6, 0, 2.9], glow: [0, 3.4, 16.4, 0, 4.3], photo: [0, 3.7, 14.4, 0, 2.95], end: [0, 3.9, 16.2, 0, 3.5] }; let eye = [...EYE.lobby], frame = 0, last = 0, beat = 0, slow = 0, grade = 0;
export function step(dt) {
  frame++; const keys = game.players.get('keys'); if (keys) { keys.sx = has('ArrowRight', 'KeyD') - has('ArrowLeft', 'KeyA'); keys.sy = has('ArrowDown', 'KeyS') - has('ArrowUp', 'KeyW'); const n = Math.hypot(keys.sx, keys.sy); if (n > 1) { keys.sx /= n; keys.sy /= n; } keys.down = down.has('Space'); }
  beat = Math.max(0, beat - dt * 3); sound.follow(world.level * 1.1, 0, k => { if (k === 'pulse') beat = 1; }); game.update(dt, beat); const to = EYE[game.part] || EYE.play, k = 1 - Math.exp(-dt * (game.part === 'glow' ? .7 : 1.3)); eye = eye.map((x, i) => x + (to[i] - x) * k); const t = game.t, sway = game.part === 'glow' ? Math.sin(t * .16) * 2.2 : Math.sin(t * .11) * .25; world.camera.position.set(eye[0] + sway, eye[1], eye[2]); world.camera.lookAt(eye[3], eye[4], -1); world.camera.updateMatrixWorld(); tagAll();
}
export const draw = () => renderer.render(world.scene, world.camera);
function loop(now) {
  const raw = (now - last) / 1000; last = now; const dt = Math.min(.05, raw); step(dt); draw();
  if (raw < .5) slow += (raw > .027 ? 1 : -1.5) * raw; slow = Math.max(0, slow); if (slow > 3 && grade < 4) { slow = 0; grade++; if (grade === 1) ratio = Math.min(ratio, 1.25); if (grade === 2) { world.fire.castShadow = false; } if (grade === 3) ratio = Math.min(ratio, 1); if (grade === 4) { ratio *= .75; } size(); }
}
renderer.compile(world.scene, world.camera); people(); if (!q.has('still')) renderer.setAnimationLoop(loop);
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.app = { game, world, sound, step, draw, renderer, net, phones, size: r => { ratio = r; size(); } };
document.addEventListener('visibilitychange', () => { last = performance.now(); if (!document.hidden) hold(); }); async function hold() { try { await navigator.wakeLock?.request('screen'); } catch { /* the screen may dim */ } } hold();
addEventListener('beforeunload', e => { if (phones.size && game.part !== 'lobby' && game.part !== 'end') e.preventDefault(); });
