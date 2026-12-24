// What a guest looks like, and the things guests draw. Used on the phones and on the shared screen.
export const WOOL = ['#c8382f', '#e8913a', '#f0c24a', '#5f9c56', '#2f6f6a', '#5b8fc4', '#34467e', '#8a5a9e', '#dd8fa0', '#f2eadb', '#7a5138', '#3a3a42'];
export const SKIN = ['#fbd9bf', '#eab98f', '#c98d5f', '#8f5a3a', '#5d3a28'];
export const EXTRAS = ['Just me', 'Beard', 'Braids', 'Glasses', 'Moustache', 'Scarf'];
export const COLS = 9, ROWS = 8;
export const PATTERNS = {
  Heart: '000000000|011000110|111101111|111111111|011111110|001111100|000111000|000010000',
  Star: '000010000|000010000|000111000|111111111|011111110|001111100|011101110|010000010',
  Tree: '000010000|000111000|001111100|000111000|001111100|011111110|111111111|000010000',
  Snowflake: '100010001|010010010|001010100|000111000|111111111|000111000|001010100|010010010',
  Reindeer: '100000100|101001010|011100011|001110110|000111100|000111110|000011100|000001000',
  Stripes: '111111111|000000000|010101010|101010101|010101010|000000000|111111111|000000000',
};
export const bits = s => s.replace(/\|/g, '');
const pick = (v, n) => Number.isInteger(v) && v >= 0 && v < n ? v : 0;
export const cleanName = s => String(s ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').trim().slice(0, 12);
export function cleanLook(l) { l = l && typeof l === 'object' ? l : {}; return { base: pick(l.base, WOOL.length), ink: pick(l.ink, WOOL.length), skin: pick(l.skin, SKIN.length), extra: pick(l.extra, EXTRAS.length), m: /^[01]{72}$/.test(l.m) ? l.m : bits(PATTERNS.Heart) }; }
export function randomLook() { const r = n => Math.random() * n | 0, base = r(WOOL.length); let ink = r(WOOL.length); while (contrast(WOOL[base], WOOL[ink]) < 90) ink = r(WOOL.length); const p = Object.values(PATTERNS); return { base, ink, skin: r(SKIN.length), extra: r(EXTRAS.length), m: bits(p[r(p.length)]) }; }
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export function contrast(a, b) { const l = h => { const [r, g, b] = rgb(h); return .3 * r + .59 * g + .11 * b; }, x = rgb(a), y = rgb(b); return Math.abs(l(a) - l(b)) + .25 * x.reduce((s, v, i) => s + Math.abs(v - y[i]), 0); }
export function shade(h, k) { return '#' + rgb(h).map(v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))).toString(16).padStart(2, '0')).join(''); }

/** One knitted stitch: two leaning ovals that make a V. */
export function stitch(g, x, y, s, color) {
  g.fillStyle = shade(color, -.34); g.fillRect(x, y, s + .5, s + .5);
  for (const k of [-1, 1]) { g.save(); g.translate(x + s * (.5 + k * .235), y + s * .5); g.rotate(k * -.42); g.fillStyle = color; g.beginPath(); g.ellipse(0, 0, s * .235, s * .60, 0, 0, 7); g.fill(); g.fillStyle = shade(color, .16); g.beginPath(); g.ellipse(-s * .05, -s * .05, s * .09, s * .42, 0, 0, 7); g.fill(); g.restore(); }
}
/** The sweater unrolled: the motif sits in the middle and goes round the body `turns` times. */
export function paintSweater(canvas, look, { s = 16, turns = 3, hem = 2, collar = 2 } = {}) {
  const W = (COLS + 1) * turns, H = ROWS + hem + collar; canvas.width = W * s; canvas.height = H * s; const g = canvas.getContext('2d'), a = WOOL[look.base], b = WOOL[look.ink];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = x % (COLS + 1), r = y - collar; const on = r >= 0 && r < ROWS ? c < COLS && look.m[r * COLS + c] === '1' : r >= ROWS ? r === ROWS : false; stitch(g, x * s, y * s, s, on ? b : a); }
  return canvas;
}

// ---- ornaments ----
export const INKS = ['#fff6e0', '#e2382f', '#f39a2e', '#ffd64a', '#58b05a', '#3fa7c9', '#3a55b0', '#a05cc0', '#f08fb0', '#7b4a2b', '#1d1a20'];
export const DISCS = ['#b3262a', '#1f6b4a', '#27468c', '#e9dfc8', '#caa04a', '#5c3a78'];
export const BRUSH = [7, 14, 26];
export function cleanDrawing(d) {
  d = d && typeof d === 'object' ? d : {}; const out = { bg: pick(d.bg, DISCS.length), s: [] }; let left = 3000;
  for (const s of Array.isArray(d.s) ? d.s.slice(0, 200) : []) { if (!s || !Array.isArray(s.p) || left <= 0) continue; const p = s.p.slice(0, Math.min(1200, left)).map(v => Math.max(0, Math.min(200, Math.round(Number(v) || 0)))); if (p.length & 1) p.pop(); if (!p.length) continue; left -= p.length; out.s.push({ c: pick(s.c, INKS.length), w: pick(s.w, BRUSH.length), p }); }
  return out;
}
export function paintDrawing(g, d, size, rim = true) {
  const k = size / 200; g.save(); g.clearRect(0, 0, size, size); g.beginPath(); g.arc(size / 2, size / 2, size / 2 - 1, 0, 7); g.clip(); const c = DISCS[d.bg], f = g.createRadialGradient(size * .38, size * .3, size * .05, size / 2, size / 2, size * .55); f.addColorStop(0, shade(c, .22)); f.addColorStop(.6, c); f.addColorStop(1, shade(c, -.25)); g.fillStyle = f; g.fillRect(0, 0, size, size);
  g.lineCap = g.lineJoin = 'round'; for (const s of d.s) stroke(g, s, k);
  if (rim) { g.lineWidth = size * .07; g.strokeStyle = '#d9a648'; g.beginPath(); g.arc(size / 2, size / 2, size * .47, 0, 7); g.stroke(); g.lineWidth = size * .018; g.strokeStyle = '#ffe9ad'; g.beginPath(); g.arc(size / 2, size / 2, size * .475, 0, 7); g.stroke(); }
  g.restore();
}
export function stroke(g, s, k) {
  const p = s.p; g.strokeStyle = g.fillStyle = INKS[s.c]; g.lineWidth = BRUSH[s.w] * k;
  if (p.length < 4 || (p.length === 4 && p[0] === p[2] && p[1] === p[3])) { g.beginPath(); g.arc(p[0] * k, p[1] * k, BRUSH[s.w] * k / 2, 0, 7); g.fill(); return; }
  g.beginPath(); g.moveTo(p[0] * k, p[1] * k); for (let i = 2; i < p.length - 2; i += 2) g.quadraticCurveTo(p[i] * k, p[i + 1] * k, (p[i] + p[i + 2]) * k / 2, (p[i + 1] + p[i + 3]) * k / 2); g.lineTo(p[p.length - 2] * k, p[p.length - 1] * k); g.stroke();
}
/** For anyone who sends an empty disc, and for the keyboard player. */
export function readyMade() {
  const o = { bg: Math.random() * DISCS.length | 0, s: [] }, ink = o.bg === 3 ? 1 : [0, 3][Math.random() * 2 | 0], n = 5 + (Math.random() * 3 | 0), at = (a, r) => [Math.round(100 + Math.cos(a) * r), Math.round(100 + Math.sin(a) * r)];
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 - Math.PI / 2; o.s.push({ c: ink, w: 0, p: [100, 100, ...at(a, 62)] }); o.s.push({ c: ink, w: 0, p: [...at(a - .3, 58), ...at(a, 40), ...at(a, 40), ...at(a + .3, 58)] }); o.s.push({ c: ink, w: 1, p: at(a + Math.PI / n, 48) }); } return o;
}
