// The tunes on the drum. All four are original, written for this box.
// The comb has 24 teeth, tuned to a D major scale from D3 up to F#6.
const NAMES = ['D', 'E', 'F#', 'G', 'A', 'B', 'C#'], SEMI = [0, 2, 4, 5, 7, 9, 11];
export const TEETH = 24, BAR = 6;                       // six steps (eighth notes) in every bar
export const midiOf = t => 50 + 12 * Math.floor(t / 7) + SEMI[t % 7];
export const hz = m => 440 * 2 ** ((m - 69) / 12);
export function tooth(name) {                           // 'F#5' -> tooth number
  const [, n, o] = /^([A-G]#?)(\d)$/.exec(name), i = NAMES.indexOf(n), oct = +o - (n === 'C#' ? 1 : 0);
  return (oct - 3) * 7 + i;
}
const ROOT = { D: 0, Em: 1, 'F#m': 2, G: 3, A: 4, Bm: 5 };
export const CHORDS = Object.keys(ROOT);
export const triad = c => { const r = ROOT[c]; return [r, r + 2, r + 4]; };  // as teeth, lowest octave

// Left hand patterns: [step, which chord note (0 root, 1 third, 2 fifth), octaves up]
const HANDS = {
  waltz: [[0, 0, 0], [2, 1, 1], [2, 2, 0], [4, 1, 1], [4, 2, 0]],
  ripple: [[0, 0, 0], [1, 2, 0], [2, 0, 1], [3, 1, 1], [4, 0, 1], [5, 2, 0]],
  jig: [[0, 0, 0], [2, 2, 0], [3, 1, 1], [5, 2, 0]],
  grand: [[0, 0, 0], [0, 2, 0], [2, 0, 1], [3, 1, 1], [4, 2, 1]],
};
const AIRS = [
  { name: 'Lamplight', bpm: 100, hand: 'waltz', chords: 'D Bm G A D Bm Em A G A F#m Bm Em A D D', tune: `
    A5:4 F#5:2 | B5:3 A5:1 F#5:2 | G5:4 D5:2 | E5:6 | F#5:4 D5:2 | D5:2 C#5:2 B4:2 | G5:3 F#5:1 E5:2 | A5:6 |
    B5:2 A5:2 G5:2 | C#6:2 B5:2 A5:2 | A5:2 F#5:2 C#5:2 | D5:4 F#5:2 | G5:2 F#5:2 E5:2 | C#5:4 E5:2 | D5:6 | D6:2 A5:2 F#5:2` },
  { name: 'The Lid', bpm: 106, hand: 'ripple', chords: 'G D Em Bm G D Em A G A Bm F#m G D Em A', tune: `
    D5:4 B4:2 | A4:6 | G4:2 B4:2 E5:2 | F#5:6 | G5:4 F#5:2 | D5:4 A4:2 | B4:2 E5:2 G5:2 | A5:6 |
    B5:4 G5:2 | A5:4 E5:2 | F#5:2 B5:2 D6:2 | C#6:6 | B5:3 A5:1 G5:2 | F#5:4 A5:2 | G5:2 E5:2 B4:2 | C#5:6` },
  { name: 'Toys', bpm: 152, hand: 'jig', chords: 'Bm A G F#m Bm A G Bm D A Em Bm G D Em Bm', tune: `
    B5:2 F#5:1 D5:2 F#5:1 | E5:2 C#5:1 A4:2 C#5:1 | D5:1 E5:1 D5:1 B4:2 D5:1 | C#5:3 F#5:3 | B5:2 F#5:1 D5:2 F#5:1 | E5:1 F#5:1 E5:1 C#5:2 A4:1 | B4:1 D5:1 G5:1 E5:1 D5:1 A4:1 | B4:3 F#5:3 |
    A5:2 F#5:1 D5:2 F#5:1 | A5:1 B5:1 A5:1 E5:3 | G5:2 E5:1 B4:2 E5:1 | F#5:1 G5:1 F#5:1 D5:3 | D6:2 B5:1 G5:2 B5:1 | A5:2 F#5:1 D5:2 A5:1 | G5:1 F#5:1 E5:1 G5:1 E5:1 C#5:1 | B4:3 B5:3` },
  { name: 'Midnight', bpm: 92, hand: 'grand', chords: 'D A Bm G D G Em A Bm F#m G D G A D D', tune: `
    F#5:4 A5:2 | E5:4 A5:2 | D5:2 F#5:2 B5:2 | A5:2 G5:4 | F#5:4 D6:2 | B5:4 G5:2 | E5:2 G5:2 B5:2 | A5:6 |
    D6:4 C#6:2 | C#6:2 A5:2 F#5:2 | B5:4 G5:2 | A5:2 F#5:2 D5:2 | G5:2 B5:2 D6:2 | E6:4 C#6:2 | D6:6 | F#6:6` },
];
export const GAP = 6;                                    // the bare strip of the drum, where it slides across
function read(a) {
  const chords = a.chords.split(' '), pins = [], seen = new Set();
  const put = (s, t, lead) => { const k = s * 100 + t; if (!seen.has(k)) { seen.add(k); pins.push({ s, t, lead }); } };
  let at = 0;
  a.tune.split('|').forEach((bar, b) => {
    if (at !== b * BAR) throw new Error(`${a.name}: bar ${b} is the wrong length`);
    for (const w of bar.trim().split(/\s+/)) { const [n, len] = w.split(':'); put(at, tooth(n), true); at += +len; }
  });
  chords.forEach((c, b) => { for (const [s, k, up] of HANDS[a.hand]) put(b * BAR + s, triad(c)[k] + 7 * up, false); });
  if (at !== chords.length * BAR) throw new Error(`${a.name}: tune and chords differ`);
  return { ...a, chords, pins: pins.sort((x, y) => x.s - y.s), steps: at, rev: at + GAP };
}
export const airs = AIRS.map(read);

// ---------- your own drum: eight bars ----------
export const FREE = { name: 'Yours', bpm: 100, steps: 48, rev: 48 };
export const starter = () => [[0, 14], [6, 16], [12, 18], [24, 17], [30, 15], [36, 13]].map(([s, t]) => ({ s, t, lead: true }));
const HOME = ['D', 'Bm', 'G', 'A', 'D', 'Em', 'A', 'D'];
/** Picks the chord that best fits the pins in one bar, so whatever you place is harmonised. */
export function harmonise(pins, bar) {
  const here = pins.filter(p => Math.floor(p.s / BAR) === bar); let best = HOME[bar], top = -1;
  for (const c of CHORDS) { const set = triad(c).map(t => t % 7); let v = c === HOME[bar] ? .6 : 0; for (const p of here) v += set.includes(p.t % 7) ? (p.s % BAR === 0 ? 2 : 1) : 0; if (v > top) { top = v; best = c; } }
  return best;
}
export const pack = pins => pins.map(p => (p.s * TEETH + p.t).toString(36).padStart(2, '0')).join('');
export const unpack = str => (/^([0-9a-z]{2})*$/.test(str) ? str.match(/../g) || [] : []).map(x => parseInt(x, 36)).filter(n => n < FREE.steps * TEETH).map(n => ({ s: Math.floor(n / TEETH), t: n % TEETH, lead: true }));
