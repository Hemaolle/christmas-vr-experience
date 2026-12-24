"""Composes and renders the music and Santa's laugh for "Christmas Eve by the Fire".
Everything is synthesised here from sine waves and noise. The tunes are public domain: Deck the Halls,
Good King Wenceslas, Jingle Bells (Pierpont, 1857), We Wish You a Merry Christmas, Joy to the World.
Usage: python3 compose.py OUT_DIR  -> eve.wav, santa.wav, joy.wav, bell.wav, hoho.wav, score.json
eve and santa are loops: each file is one loop plus a second of its own beginning."""
import sys, json, numpy as np
from scipy.signal import fftconvolve, butter, sosfilt
from scipy.io import wavfile
SR = 44100
rng = np.random.default_rng(1224)
out = sys.argv[1]
f0 = lambda m: 440 * 2 ** ((m - 69) / 12)
tt = lambda d: np.arange(int(d * SR)) / SR

# ---------- voices (mono, cached) ----------
cache = {}
def memo(fn):
    def g(m=0, d=0):
        k = (fn.__name__, round(m, 2), round(d, 2))
        if k not in cache: cache[k] = fn(m, d)
        return cache[k]
    return g

def partials(m, d, ps, att=.002):
    t = tt(d); y = np.zeros_like(t)
    for r, a, dec in ps:
        f = f0(m) * r
        if f < SR * .45: y += a * np.exp(-t / dec) * np.sin(2 * np.pi * f * t)
    y *= np.minimum(1, t / att) * np.minimum(1, (d - t) / .05)
    return y

@memo
def box(m, d=0):   # music box
    k = 2 ** ((72 - m) / 36)
    y = partials(m, 3.2, [(1, 1, .95 * k), (2.0, .22, .5 * k), (3.01, .12, .3 * k), (5.4, .10, .09), (8.9, .05, .04)])
    n = rng.normal(size=int(.012 * SR)) * np.linspace(1, 0, int(.012 * SR)); y[:n.size] += n * .035
    return y * .5
@memo
def bell(m, d=0):  # glass / hand bell
    return partials(m, 4.5, [(1, 1, 1.7), (1.003, .5, 1.6), (2, .45, 1.1), (2.76, .28, .7), (4.07, .16, .4), (5.4, .13, .28), (8.1, .05, .12)]) * .33
@memo
def tower(m, d=0): # church bell
    return partials(m, 7, [(.5, .5, 4), (1, .8, 2.6), (1.19, .45, 1.9), (1.5, .3, 1.5), (2, .7, 1.4), (2.52, .25, .8), (3.01, .2, .6), (4.1, .15, .4)], .004) * .3
@memo
def harp(m, d=0):
    return partials(m, 2.6, [(n, 1 / n ** 1.5, 1.3 / (1 + .55 * n) * 2 ** ((60 - m) / 30)) for n in range(1, 11)], .003) * .5
@memo
def pizz(m, d=0):
    return partials(m, 1.1, [(n, 1 / n ** 1.3, .42 / (1 + .35 * n)) for n in range(1, 10)], .004) * .6

def sustained(m, d, amp, voices, vib, att, rel, bright=1):
    t = tt(d + rel); y = np.zeros_like(t)
    N = min(24, int(9000 / f0(m)))
    for v in range(voices):
        det = 2 ** (rng.normal(0, 6) / 1200)
        vr = 5 + rng.normal(0, .4); ph0 = rng.uniform(0, 6.28)
        onset = np.clip((t - .25) / .8, 0, 1)
        dph = 2 * np.pi * f0(m) * det * t - (vib * onset) * f0(m) / vr * np.cos(2 * np.pi * vr * t + ph0)
        for n in range(1, N + 1):
            a = amp(n * f0(m), n)
            if a > .0015: y += a * np.sin(n * dph + rng.uniform(0, 6.28))
    env = np.minimum(1, t / att) ** 1.3 * np.where(t > d, np.clip(1 - (t - d) / rel, 0, 1) ** 1.6, 1)
    return y * env / voices ** .7
def formant(f, fs): return sum(a * np.exp(-((f - c) / w) ** 2) for c, w, a in fs)
@memo
def choir(m, d):
    fm = [(420, 260, 1), (900, 260, .5), (2600, 420, .13), (3400, 500, .07)]
    return sustained(m, d, lambda f, n: (formant(f, fm) + .05) / n ** .55, 5, .008, .35, .9) * .22
@memo
def strings(m, d):
    return sustained(m, d, lambda f, n: 1 / n ** 1.15 * np.exp(-f / 3800), 4, .005, .22, .6) * .2
@memo
def horn(m, d):
    return sustained(m, d, lambda f, n: 1 / n ** .8 * np.exp(-f / 1100), 2, .002, .07, .3) * .24
@memo
def bass(m, d):
    return sustained(m, d, lambda f, n: 1 / n ** 1.3 * np.exp(-f / 700), 2, .002, .09, .35) * .42
@memo
def timp(m, d=0):
    y = partials(m, 1.8, [(1, 1, .6), (1.5, .5, .4), (1.99, .35, .3), (2.44, .2, .2)], .003)
    n = rng.normal(size=int(.03 * SR)) * np.linspace(1, 0, int(.03 * SR)) ** 2; y[:n.size] += .15 * n
    return y * .7
@memo
def jingle(m=0, d=0):
    t = tt(.4); y = np.zeros_like(t)
    for _ in range(38):
        s = rng.uniform(0, .05); f = rng.uniform(4800, 11500)
        y += np.where(t > s, np.exp(-np.maximum(t - s, 0) / rng.uniform(.03, .11)) * np.sin(2 * np.pi * f * t + rng.uniform(0, 6)), 0)
    return y / 38 * 1.6
@memo
def swell(m, d):   # cymbal swell
    t = tt(d + 2.5); n = sosfilt(butter(2, [3500, 12000], 'band', fs=SR, output='sos'), rng.normal(size=t.size))
    return n * np.where(t < d, (t / d) ** 2.5, np.exp(-(t - d) / .8)) * .3
@memo
def wind(m, d):
    t = tt(d); n = sosfilt(butter(2, [180, 700], 'band', fs=SR, output='sos'), rng.normal(size=t.size))
    return n * np.sin(np.pi * t / d) ** 2 * .3

# ---------- a track: a circle of time, so a loop's last echoes ring into its start ----------
CH = {'F': (5, 9, 0), 'C': (0, 4, 7), 'C7': (0, 4, 7, 10), 'Bb': (10, 2, 5), 'Gm': (7, 10, 2), 'Dm': (2, 5, 9), 'G': (7, 11, 2), 'G7': (7, 11, 2, 5), 'A': (9, 1, 4)}
class Track:
    def __init__(s, length):
        s.n = int(length * SR); s.len = length; s.dry = np.zeros((s.n, 2)); s.wet = np.zeros((s.n, 2)); s.ev = []
    def put(s, y, t, g=1, pan=0, rev=.35):
        i = np.arange(int(t * SR), int(t * SR) + y.size) % s.n
        for c, k in ((0, np.cos((pan + 1) * np.pi / 4)), (1, np.sin((pan + 1) * np.pi / 4))):
            np.add.at(s.dry[:, c], i, y * g * k); np.add.at(s.wet[:, c], i, y * g * k * rev)
    def melody(s, voice, notes, t, u, g, tr=0, pan=0, rev=.4, sus=False, kind=None):
        for m, n in notes:
            y = voice(m + tr, n * u * .97) if sus else voice(m + tr)
            s.put(y, max(0, t + rng.normal(0, .005)), g * rng.uniform(.9, 1.06), pan, rev)
            if kind: s.ev.append([round(t % s.len, 3), kind, 0])
            t += n * u
    def pad(s, voice, seq, t, u, g, centre=62, rev=.6):
        for ch, d in seq:
            c = sorted(sorted([m for m in range(centre - 9, centre + 10) if m % 12 in CH[ch]], key=lambda m: abs(m - centre))[:4])
            for k, m in enumerate(c): s.put(voice(m, d * u), t, g, (k / 3 - .5) * 1.1, rev)
            t += d * u
    def bass(s, seq, t, u, g, every=2, voice=None):
        """Root and fifth, walking under the tune; also writes down the harmony for the ornaments' chimes."""
        for ch, d in seq:
            s.ev.append([round(t % s.len, 3), 'chord', list(CH[ch])]); r = CH[ch][0]; m = 36 + r if r < 8 else 24 + r; k = 0
            while k < d - 1e-6:
                s.put(pizz(m if (k / every) % 2 == 0 else m + 7 - (12 if m > 40 else 0)), t + k * u, g, -.1, .2)
                if voice: s.put(voice(m, min(every, d - k) * u), t + k * u, g * .7, 0, .15)
                k += every
            t += d * u
    def arp(s, seq, t, u, step, g):
        for ch, d in seq:
            notes = [m for m in range(48, 80) if m % 12 in CH[ch][:3]]
            for k in range(int(round(d / step))): s.put(harp(notes[[0, 2, 3, 4, 3, 2][k % 6]]), t + k * step * u, g * rng.uniform(.8, 1.1), -.4 + .14 * (k % 6), .4)
            t += d * u
    def beat(s, t, u, beats, bar, g, half=True):
        for k in range(beats):
            s.put(jingle(), t + k * u, g if k % bar == 0 else g * .62, .35, .2)
            if half: s.put(jingle(), t + (k + .5) * u, g * .35, -.35, .2)
            if k % bar == 0: s.ev.append([round((t + k * u) % s.len, 3), 'pulse', 0])
    def render(s, name, gain=1, loop=True):
        L = int(2.6 * SR); tl = np.arange(L) / SR; res = np.zeros_like(s.dry)
        for c in range(2):
            ir = sosfilt(butter(1, 3600, fs=SR, output='sos'), rng.normal(size=L) * np.exp(-tl / .5)) * np.minimum(1, tl / .015); ir /= np.sqrt((ir ** 2).sum())
            res[:, c] = np.fft.irfft(np.fft.rfft(s.wet[:, c]) * np.fft.rfft(ir, s.n), s.n)
        mix = s.dry + res * .85; w = np.concatenate([mix[-SR:], mix]); hp = lambda f, x: sosfilt(butter(1, f, 'high', fs=SR, output='sos'), x, axis=0)
        w = w + .5 * hp(2800, w); w = hp(35, w)[SR:]; w *= .9 / np.abs(w).max(); w = np.tanh(w * 1.25) / np.tanh(1.25) * .86 * gain
        if loop: w = np.concatenate([w, w[:SR]])
        wavfile.write(f'{out}/{name}.wav', SR, (w * 32767).astype(np.int16)); s.ev.sort(key=lambda e: e[0]); print(name, round(s.len, 2), 'rms', round(float(np.sqrt((w ** 2).mean())), 3))
        return {'length': round(s.len, 4), 'events': s.ev}

# ---------- tunes, all in F: (midi note, beats) ----------
C4, D4, E4, F4, G4, A4, Bb4, B4, C5, D5, E5, F5 = 60, 62, 64, 65, 67, 69, 70, 71, 72, 74, 76, 77
beats = lambda x: sum(n for _, n in x)
def check(name, tune, harmony, want): assert abs(beats(tune) - want) < 1e-6 and abs(beats(harmony) - want) < 1e-6, (name, beats(tune), beats(harmony), want)
DA = [(C5,1.5),(Bb4,.5),(A4,1),(G4,1), (F4,1),(G4,1),(A4,1),(F4,1), (G4,.5),(A4,.5),(Bb4,.5),(G4,.5),(A4,1.5),(G4,.5), (F4,1),(E4,1),(F4,2)]
DB = [(G4,1.5),(A4,.5),(Bb4,1),(G4,1), (A4,1.5),(Bb4,.5),(C5,1),(G4,1), (A4,.5),(B4,.5),(C5,1),(D5,.5),(E5,.5),(F5,1), (E5,1),(D5,1),(C5,2)]
DC = [(C5,1.5),(Bb4,.5),(A4,1),(G4,1), (F4,1),(G4,1),(A4,1),(F4,1), (D5,.5),(D5,.5),(D5,.5),(D5,.5),(C5,1.5),(Bb4,.5), (A4,1),(G4,1),(F4,2)]
hA = [('F',4),('F',4),('C7',2),('F',2),('F',1),('C7',1),('F',2)]
hB = [('C7',4),('F',3),('C',1),('F',1),('C',1),('G',1),('F',1),('C',1),('G',1),('C',2)]
hC = [('F',4),('F',4),('Bb',2),('F',2),('F',1),('C7',1),('F',2)]
DECK, hDECK = DA + DA + DB + DC, hA + hA + hB + hC; check('deck', DECK, hDECK, 64)
WA = [(F4,1),(F4,1),(F4,1),(G4,1), (F4,1),(F4,1),(C4,2), (D4,1),(C4,1),(D4,1),(E4,1), (F4,2),(F4,2)]
WB = [(C5,1),(Bb4,1),(A4,1),(G4,1), (A4,1),(G4,1),(F4,2), (D4,1),(C4,1),(D4,1),(E4,1), (F4,2),(F4,2),
      (C4,1),(C4,1),(D4,1),(E4,1), (F4,1),(F4,1),(G4,2), (C5,1),(Bb4,1),(A4,1),(G4,1), (F4,2),(Bb4,2), (F4,4)]
wA = [('F',3),('C',1),('F',4),('Bb',1),('F',1),('Bb',1),('C7',1),('F',4)]
wB = [('F',3),('C',1),('F',1),('C',1),('Dm',2),('Bb',1),('F',1),('Bb',1),('C7',1),('F',4), ('F',2),('Bb',1),('C7',1),('F',2),('C',2),('F',3),('C7',1),('F',2),('Bb',2),('F',4)]
WEN, hWEN = WA + WA + WB, wA + wA + wB; check('wenceslas', WEN, hWEN, 68)
V1 = [(C4,1),(A4,1),(G4,1),(F4,1), (C4,3),(C4,.5),(C4,.5), (C4,1),(A4,1),(G4,1),(F4,1), (D4,4), (D4,1),(Bb4,1),(A4,1),(G4,1), (E4,4), (C5,1),(C5,1),(Bb4,1),(G4,1), (A4,4)]
V2 = [(C4,1),(A4,1),(G4,1),(F4,1), (C4,4), (C4,1),(A4,1),(G4,1),(F4,1), (D4,3),(D4,1), (D4,1),(Bb4,1),(A4,1),(G4,1), (C5,1),(C5,1),(C5,1),(C5,1), (D5,1),(C5,1),(Bb4,1),(G4,1), (F4,2),(C5,2)]
hV = [('F',12),('Bb',4),('Gm',4),('C7',4),('C7',4),('F',4)]; hV2 = [('F',12),('Bb',4),('Gm',4),('C7',4),('C7',4),('F',4)]
R0 = [(A4,1),(A4,1),(A4,2), (A4,1),(A4,1),(A4,2), (A4,1),(C5,1),(F4,1.5),(G4,.5), (A4,4), (Bb4,1),(Bb4,1),(Bb4,1.5),(Bb4,.5), (Bb4,1),(A4,1),(A4,1),(A4,.5),(A4,.5)]
JING = V1 + V2 + R0 + [(A4,1),(G4,1),(G4,1),(A4,1), (G4,2),(C5,2)] + R0 + [(C5,1),(C5,1),(Bb4,1),(G4,1), (F4,4)]
NV = len(V1 + V2); hJING = hV + hV2 + [('F',16),('Bb',4),('F',4),('G7',4),('C7',4),('F',16),('Bb',4),('F',4),('C7',4),('F',4)]; check('jingle', JING, hJING, 128)
JOY = [(F5,1),(E5,.75),(D5,.25), (C5,1.5),(Bb4,.5), (A4,1),(G4,1), (F4,1.5),(C5,.5), (D5,1.5),(D5,.5), (E5,1.5),(E5,.5), (F5,1.5),(F5,.5),
       (F5,.5),(E5,.5),(D5,.5),(C5,.5), (C5,.75),(Bb4,.25),(A4,.5),(F5,.5), (F5,.5),(E5,.5),(D5,.5),(C5,.5), (C5,.75),(Bb4,.25),(A4,.5),(A4,.5),
       (A4,.5),(A4,.5),(A4,.5),(A4,.25),(Bb4,.25), (C5,1.5),(Bb4,.25),(A4,.25), (G4,.5),(G4,.5),(G4,.5),(G4,.25),(A4,.25), (Bb4,1.5),(A4,.25),(G4,.25),
       (F4,.5),(F5,1),(D5,.5), (C5,.75),(Bb4,.25),(A4,.5),(Bb4,.5), (A4,1),(G4,1), (F4,2)]
hJOY = [('F',4),('F',1),('C7',1),('F',2),('Bb',2),('C7',2),('F',2),('F',12),('C7',4),('F',1),('Bb',1),('F',2),('F',1),('C7',1),('F',2)]; check('joy', JOY, hJOY, 38)
WISH = [(F4,1),(F4,.5),(G4,.5),(F4,.5),(E4,.5), (D4,1),(D4,1),(D4,1), (G4,1),(G4,.5),(A4,.5),(G4,.5),(F4,.5), (E4,1),(C4,1),(C4,1), (A4,1),(A4,.5),(Bb4,.5),(A4,.5),(G4,.5), (F4,1),(D4,1),(C4,.5),(C4,.5), (D4,1),(G4,1),(E4,1), (F4,2),(C4,1),
        (F4,1),(F4,1),(F4,1), (E4,2),(E4,1), (F4,1),(E4,1),(D4,1), (C4,2),(G4,1), (A4,1),(G4,1),(F4,1), (C5,1),(C4,1),(C4,.5),(C4,.5), (D4,1),(G4,1),(E4,1), (F4,3)]
hWISH = [('F',3),('Bb',3),('G7',3),('C',3),('A',3),('Dm',3),('Gm',1),('C7',2),('F',3),('F',3),('C',3),('G7',3),('C',3),('F',3),('C7',3),('Gm',1),('C7',2),('F',3)]; check('wish', WISH, hWISH, 48)

# ---------- 1. by the fire, trimming the tree ----------
u1, u2 = .52, .44; T = Track(64 * u1 + 68 * u2)
T.melody(box, DECK, 0, u1, .55, 12, .1, .5, kind='note'); T.melody(harp, DECK, 0, u1, .22, 0, -.2, .4)
T.arp(hDECK, 0, u1, 1, .20); T.bass(hDECK, 0, u1, .34); T.pad(strings, hDECK[7:], 16 * u1, u1, .075, 60)
t = 64 * u1; T.melody(pizz, WEN, t, u2, .5, 0, -.15, .4, kind='note'); T.melody(box, WEN, t, u2, .42, 12, .2, .5); T.melody(strings, WEN[26:], t + 32 * u2, u2, .22, 0, -.2, .5, True)
T.arp(hWEN, t, u2, 1, .16); T.bass(hWEN, t, u2, .34); T.pad(choir, hWEN, t, u2, .085, 64); T.beat(t, u2, 68, 4, .12, False)
score = {'eve': T.render('eve', .8)}
# ---------- 2. sleigh bells: he is coming ----------
u = .285; T = Track(128 * u)
T.beat(0, u, 128, 2, .5); T.bass(hJING, 0, u, .5, 2, bass)
T.melody(pizz, JING[:NV], 0, u, .55, 0, -.2, .35, kind='note'); T.melody(box, JING, 0, u, .42, 12, .2, .45); T.melody(horn, JING[NV:], 64 * u, u, .36, 0, -.2, .4, True, kind='note'); T.melody(bell, JING[NV:], 64 * u, u, .3, 12, .25, .5)
T.pad(strings, hJING, 0, u, .10, 60)
for ch, k in (('F', 64), ('F', 96)): T.put(timp(41), k * u, .5, 0, .35)
T.arp(hJING[12:], 64 * u, u, 1, .16)
assert abs(beats(JING[:NV]) - 64) < 1e-6, beats(JING[:NV]); score['santa'] = T.render('santa', .85)
# ---------- 3. the bell rings: everybody ----------
uj, uw = .54, .36; a = 1.6; b = a + 38 * uj; c = b + 48 * uw + .3; end = c + 38 * uj * 1.04; T = Track(end + 5)
for i, m in enumerate([60, 65, 69, 72, 77, 81, 84, 89]): T.put(harp(m - 5 if m % 12 == 5 else m), i * .16, .3, -.5 + .14 * i, .6)
T.put(swell(0, 1.5), .1, .3, 0, .5)
T.melody(bell, JOY, a, uj, .5, 12, .1, .5, kind='note'); T.melody(strings, JOY, a, uj, .30, 0, -.2, .5, True); T.pad(choir, hJOY, a, uj, .17, 64); T.bass(hJOY, a, uj, .42, 1, bass); T.beat(a, uj, 38, 2, .3)
T.melody(box, WISH, b, uw, .55, 12, .2, .45, kind='note'); T.melody(pizz, WISH, b, uw, .5, 0, -.2, .35); T.melody(strings, WISH, b, uw, .22, 0, 0, .5, True); T.bass(hWISH, b, uw, .42, 3, bass); T.pad(strings, hWISH, b, uw, .08, 60); T.beat(b, uw, 48, 3, .34, False)
ub = uj * 1.04; T.melody(horn, JOY, c, ub, .42, 0, -.2, .45, True, kind='note'); T.melody(choir, JOY, c, ub, .34, 0, .1, .6, True); T.melody(bell, JOY, c, ub, .42, 12, .3, .5); T.pad(choir, hJOY, c, ub, .26, 62); T.pad(strings, hJOY, c, ub, .15, 58); T.bass(hJOY, c, ub, .5, 1, bass); T.arp(hJOY, c, ub, .5, .2); T.beat(c, ub, 38, 2, .42)
for k in range(0, 38, 2): T.put(timp(41 if k % 4 == 0 else 36), c + k * ub, .4, 0, .35)
for k in (0, 6, 14, 22, 36): T.put(tower(65), c + k * ub, .34, 0, .6); T.put(swell(0, .05), c + k * ub, .22, .2, .4)
for i, m in enumerate([77, 81, 84, 89, 93]): T.put(bell(m), end - ub + i * .22, .16, -.4 + i * .2, .8)
score['joy'] = T.render('joy', .95, False)

# ---------- one glass chime, and a laugh ----------
y = bell(72); wavfile.write(f'{out}/bell.wav', SR, (y / np.abs(y).max() * .7 * 32767).astype(np.int16))
def ho(d, p0, p1, amp):
    """A breath of h, then a deep 'oh': a buzzing source through the four resonances of a big chest and mouth."""
    n = int((d + .16) * SR); t = np.arange(n) / SR; k = np.clip((t - .05) / d, 0, 1); p = p0 + (p1 - p0) * k + 7 * np.sin(np.pi * k); ph = np.cumsum(p) / SR + .004 * np.cumsum(rng.normal(size=n)) / SR * 40
    f = ph % 1; op = .62; src = np.where(f < op, np.sin(np.pi * f / op) ** 2, 0); src = np.diff(src, prepend=0) * 30
    env = np.clip((t - .045) / .05, 0, 1) * np.exp(-np.maximum(0, t - .12) * 2.2 / d) * np.clip((d + .13 - t) / .1, 0, 1)
    air = rng.normal(size=n) * (.55 * np.exp(-((t - .035) / .03) ** 2) + .05 * env); x = src * env + air * .5; y = np.zeros(n)
    for fc, bw, g in ((480, 80, 1), (820, 95, .62), (2350, 160, .10), (3100, 220, .05)):
        r = np.exp(-np.pi * bw / SR); from scipy.signal import lfilter
        y += g * lfilter([1 - r], [1, -2 * r * np.cos(2 * np.pi * fc / SR), r * r], x)
    return y / np.abs(y).max() * amp
L = np.zeros(int(2.6 * SR)); at = 0
for d, p0, p1, a in ((.30, 128, 112, .8), (.30, 124, 106, .9), (.62, 118, 82, 1)):
    y = ho(d, p0, p1, a); i = int(at * SR); L[i:i + y.size] += y; at += d + .11
ir = rng.normal(size=int(.5 * SR)) * np.exp(-tt(.5) / .09); ir = sosfilt(butter(1, 2200, fs=SR, output='sos'), ir); w = fftconvolve(L, ir)[:L.size]; L = L + w / np.abs(w).max() * .22
wavfile.write(f'{out}/hoho.wav', SR, (L / np.abs(L).max() * .8 * 32767).astype(np.int16))
json.dump(score, open(f'{out}/score.json', 'w'), separators=(',', ':'))
