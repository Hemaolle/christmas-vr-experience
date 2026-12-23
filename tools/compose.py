"""Composes and renders the soundtrack. Everything is synthesised here from sine waves and noise.
Tunes are public domain: Silent Night (Gruber, 1818), Shchedryk / Carol of the Bells motif
(traditional Ukrainian), O Tannenbaum (traditional German). Arrangement written for this project.
Usage: python3 compose.py OUT_DIR   -> journey.wav, chime.wav, score.json"""
import sys, json, zlib, numpy as np
from scipy.signal import fftconvolve, butter, sosfilt
from scipy.io import wavfile
SR = 44100
rng = np.random.default_rng(24)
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

# ---------- mixer ----------
LEN = 215
dry = np.zeros((LEN * SR, 2)); wet = np.zeros((LEN * SR, 2))
events = []
def put(y, t, g=1, pan=0, rev=.35):
    i = int(t * SR); y = y[:max(0, dry.shape[0] - i)]
    L, R = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    for c, k in ((0, L), (1, R)):
        dry[i:i + y.size, c] += y * g * k; wet[i:i + y.size, c] += y * g * k * rev
def ev(t, kind, m=0, v=1): events.append([round(t, 3), kind, m, round(v, 2)])
def chord(t, ch, tr=0): events.append([round(t, 3), 'chord', [(p + tr) % 12 for p in CH[ch]], 1])
hum = lambda: rng.normal(0, .006)

def melody(voice, notes, t0, unit, g, tr=0, pan=0, rev=.4, sus=False, kind=None):
    t = t0
    for m, n in notes:
        if m is not None:
            y = voice(m + tr, n * unit * .97) if sus else voice(m + tr)
            put(y, max(0, t + hum()), g * rng.uniform(.9, 1.06), pan + (0 if sus else rng.uniform(-.12, .12)), rev)
            if kind: ev(t, kind, m + tr, g)
        t += n * unit
    return t
CH = {'C': (0, 4, 7), 'F': (5, 9, 0), 'G': (7, 11, 2), 'G7': (7, 11, 2, 5), 'Am': (9, 0, 4), 'Dm': (2, 5, 9), 'Gm': (7, 10, 2), 'Eb': (3, 7, 10),
      'Bb': (10, 2, 5), 'Cm': (0, 3, 7), 'D7': (2, 6, 9, 0), 'D': (2, 6, 9), 'C7': (0, 4, 7, 10), 'F/A': (5, 9, 0), 'Em': (4, 7, 11), 'Gm7': (7, 10, 2, 5)}
def voicing(ch, centre=62, n=4):
    pcs = CH[ch]; c = [m for m in range(centre - 9, centre + 10) if m % 12 in pcs]
    c.sort(key=lambda m: abs(m - centre)); return sorted(c[:n])
def pad(voice, seq, t0, unit, g, centre=62, tr=0, n=4, rev=.6):
    t = t0
    for ch, u in seq:
        for k, m in enumerate(voicing(ch, centre, n)):
            put(voice(m + tr, u * unit), t, g, (k / (n - 1) - .5) * 1.1, rev)
        t += u * unit
def basses(seq, t0, unit, g, tr=0, voice=bass, pc=None):
    t = t0
    for i, (ch, u) in enumerate(seq):
        chord(t, ch, tr)
        r = CH[ch][0]; m = 36 + r if r < 8 else 24 + r
        put(voice(m + tr, u * unit * .98), t, g, 0, .15); t += u * unit
def arp(seq, t0, unit, step, g, tr=0, voice=harp, lo=48, pattern=(0, 1, 2, 3, 2, 1)):
    t = t0
    for ch, u in seq:
        r = CH[ch]; notes = [m for m in range(lo, lo + 30) if m % 12 in r[:3]]
        s = next(i for i, m in enumerate(notes) if m % 12 == r[0]); notes = notes[s:]
        for k in range(int(round(u / step))):
            put(voice(notes[pattern[k % len(pattern)]] + tr), max(0, t + k * step * unit + hum()), g * (1.15 if k % len(pattern) == 0 else .85), -.35 + .1 * (k % 6), .4)
        t += u * unit

# ---------- tunes ----------
C4, D4, E4, F4, G4, A4, Bb4, B4, C5, D5, E5, F5 = 60, 62, 64, 65, 67, 69, 70, 71, 72, 74, 76, 77
SN = [(G4,3),(A4,1),(G4,2),(E4,6)]*2 + [(D5,4),(D5,2),(B4,6), (C5,4),(C5,2),(G4,6)] + \
     [(A4,4),(A4,2),(C5,3),(B4,1),(A4,2), (G4,3),(A4,1),(G4,2),(E4,6)]*2 + \
     [(D5,4),(D5,2),(F5,3),(D5,1),(B4,2), (C5,6),(E5,6), (C5,3),(G4,1),(E4,2),(G4,3),(F4,1),(D4,2), (C4,12)]
SNH = [('C',12),('C',12),('G',12),('C',12),('F',12),('C',12),('F',12),('C',12),('G7',12),('C',6),('Am',6),('C',6),('G7',6),('C',12)]
TA = [(C4,1),(F4,.75),(F4,.25),(F4,1.5),(G4,.5),(A4,.75),(A4,.25),(A4,1.5),(A4,.5),(G4,.5),(A4,.5),(Bb4,1),(E4,1),(G4,1),(F4,1)]
TB = [(None,.5),(C5,.5),(C5,.5),(A4,.5),(D5,1.5),(C5,.5),(C5,.5),(Bb4,.5),(Bb4,1.5),(Bb4,.5),(Bb4,.5),(G4,.5),(C5,1.5),(Bb4,.5),(Bb4,.5),(A4,.5),(A4,1)]
TAN = TA + TA + TB + TA
# pickup beat, then 16 bars of three (last bar two beats)
HA = [('F',3),('F',3),('Gm',1),('C7',2),('F',3)]; HB = [('F',1),('Bb',2),('Gm',1),('C7',2),('C7',3),('F',3)]
TH = HA + HA + HB + HA

# ---------- 0. the star wakes ----------
t = 0; ev(t, 'wake')
for i, m in enumerate([60, 64, 67, 72, 76, 79, 84, 88, 91, 96]):
    put(harp(m - 12), .15 * i, .30, -.5 + i * .1, .7); put(bell(m), .15 * i + .07, .12, .5 - i * .1, .8)
pad(choir, [('C', 1)], .3, 4, .10, 64)
# ---------- 1. Silent Night, music box ----------
t = 4.6; u = .285; ev(t, 'silent'); s1 = t
for i, c in enumerate(['C', 'C', 'G', 'C']): chord(t + i * 12 * u, c)
end = melody(box, SN, t, u, .62, 12, .05, .5, kind='note')
melody(box, SN, t, u, .16, 24, .3, .6)
arp(SNH[4:], t + 48 * u, u, 2, .20)
pad(strings, SNH[4:], t + 48 * u, u, .10, 60)
basses(SNH[4:], t + 48 * u, u, .20)
pad(choir, SNH[8:], t + 96 * u, u, .15, 65)
t = end - .2
# bridge: the wind turns
ev(t, 'bridge'); put(wind(0, 6), t - .5, .5, 0, .5); put(swell(0, 3.0), t + .8, .22, 0, .5)
pad(strings, [('Cm', 2), ('D7', 2)], t, 1.0, .15, 60); basses([('Cm', 2), ('D7', 2)], t, 1.0, .3)
for k in range(16): put(timp(38), t + 2 + k * .12, .05 + .017 * k, 0, .4)
t += 4.0
# ---------- 2. Bells ----------
b = .355; bar = 3 * b; ev(t, 'bells'); s2 = t
OST = [(Bb4, 1), (A4, .5), (Bb4, .5), (G4, 1)]; UP = [(D5, 1), (C5, .5), (D5, .5), (Bb4, 1)]
LINE = [55, 53, 51, 50]             # G F Eb D
HC = ['Gm', 'Gm7', 'Eb', 'D7']
COUNTER = [(74,3),(72,3),(70,3),(69,2),(67,1),(67,3),(69,3),(70,3),(74,3),(79,3),(77,3),(75,3),(74,2),(72,1),(70,3),(72,3),(74,3),(78,3)]
for i in range(40):
    T = t + i * bar; up = 24 <= i < 32
    lvl = [.42, .46, .5, .52, .6, .66][min(5, i // 7)]
    melody(box if i < 8 else bell, UP if up else OST, T, b, lvl, 12, .1, .45, kind='tick')
    if i >= 16: melody(box, UP if up else OST, T, b, .30, 24 if i % 2 else 12, -.4, .5)
    c = HC[i % 4]; chord(T, c)
    if i >= 4:
        put(pizz(LINE[i % 4] - 12), T, .5, -.2, .3); put(pizz(LINE[i % 4]), T + b * 2, .28, .2, .3)
    if i >= 8: pad(strings, [(c, 3)], T, b, .085 + .002 * i, 60 + (4 if up else 0))
    if i >= 16:
        basses([(c, 3)], T, b, .30); put(timp(43 if c != 'D7' else 38), T, .26 + .008 * i, 0, .35)
        for k in range(6): put(jingle(), T + k * b / 2, .5 if k % 2 == 0 else .25, .35, .25)
    if i >= 24: pad(choir, [(c, 3)], T, b, .22, 66)
    if i % 4 == 0: ev(T, 'pulse', 0, i / 40); 
    if i % 4 == 0 and i >= 16: put(tower(67 if i < 32 else 55), T, .3, 0, .6); ev(T, 'tower')
melody(strings, COUNTER, t + 8 * bar, b, .32, 0, -.25, .5, True)
melody(horn, COUNTER, t + 24 * bar, b, .40, -12, .3, .5, True); melody(strings, COUNTER, t + 24 * bar, b, .24, 12, -.3, .5, True)
t += 40 * bar
pad(strings, [('Gm', 1.2), ('C7', 2.4)], t, 1, .20, 62); pad(choir, [('Gm', 1.2), ('C7', 2.4)], t, 1, .22, 66)
basses([('Gm', 1.2), ('C7', 2.4)], t, 1, .36); put(swell(0, 2.9), t + .7, .34, 0, .5)
for k in range(24): put(timp(36), t + 1.2 + k * .1, .05 + .016 * k, 0, .4)
melody(bell, [(m, 1) for m in (60, 64, 67, 70, 72, 76, 79, 82, 84, 88, 91, 94)], t + 1.2, .2, .22, 0, 0, .6)
t += 3.6
# ---------- 3. O Tannenbaum ----------
q = .60
for rep, tr in ((0, 0), (1, 2)):
    ev(t, 'tree' if rep == 0 else 'glory'); 
    p = t - q                       # pickup lands before the bar line
    big = rep == 1; body = [(('F' if h == 'F' else h), n) for h, n in TH]
    melody(horn, TAN, p, q, .50 if big else .42, tr, -.15, .45, True)
    melody(box, TAN, p, q, .40, tr + 12, .25, .5, kind='note')
    melody(strings, TAN, p, q, .34 if big else .2, tr + 12, .2, .5, True)
    pad(choir, body, t, q, .34 if big else .18, 64, tr); pad(strings, body, t, q, .16, 58, tr)
    basses(body, t, q, .40 if big else .32, tr); arp(body, t, q, .5, .20, tr)
    if big: melody(choir, TAN, p, q, .42, tr + 12, 0, .6, True)
    for k in range(48):
        T = t + k * q
        if k == 47 and rep == 0: break
        put(jingle(), T, .42 if k % 3 == 0 else .26, .4, .2); put(jingle(), T + q / 2, .14, -.4, .2)
        if k % 3 == 0: ev(T, 'pulse', 0, .6 + .4 * rep)
        if big and k % 6 == 0: put(timp(41 + tr if k % 12 == 0 else 36 + tr), T, .5, 0, .35)
        if big and k % 12 == 0: put(tower(53 + tr), T, .42, 0, .6); ev(T, 'tower'); put(swell(0, .05), T, .3, .2, .4)
    if big:                         # descant bells
        for i in range(16):
            T = t + i * 3 * q; hs = [77, 81, 84, 89, 84, 81]
            for k, m in enumerate(hs):
                if i == 8: m = [77, 81, 82, 86, 82, 77][k]
                if i in (2, 6, 9, 10, 14): m = [79, 82, 84, 88, 84, 79][k]
                put(bell(m + tr), T + k * q / 2, .13, -.5 + .2 * k, .6)
    t += 48 * q
ev(t, 'hush'); 
pad(choir, [('F', 2.2), ('G', 2.2)], t, 1.0, .22, 64); pad(strings, [('F', 2.2), ('G', 2.2)], t, 1.0, .12, 60); basses([('F', 2.2), ('G', 2.2)], t, 1, .28)
melody(bell, [(m, 1) for m in (89, 84, 81, 77, 72, 74, 79, 83)], t, .5, .2, 0, 0, .7)
t += 4.5
# ---------- 4. Silent Night, choir ----------
u = .31; ev(t, 'peace')
def cut(seq, a, z):
    o, x = [], 0
    for m, n in seq:
        if a <= x < z: o.append((m, n))
        x += n
    return o
NOTES = cut(SN, 0, 48) + cut(SN, 96, 144); H = cut(SNH, 0, 48) + cut(SNH, 96, 144)
melody(choir, NOTES, t, u, .60, 0, 0, .7, True); melody(choir, NOTES, t, u, .22, 12, .2, .8, True)
pad(choir, H, t, u, .22, 58); pad(strings, H, t, u, .08, 55); basses(H, t, u, .24); arp(H, t, u, 2, .15)
e = melody(box, NOTES, t, u, .26, 24, .3, .7, kind='note')
for i, m in enumerate([72, 76, 79, 84, 88, 91, 96]): put(bell(m), e - 2.4 + i * .3, .14, -.4 + i * .13, .9)
put(tower(60), e - 3.6, .16, 0, .9)
ev(e, 'end'); stop = e + 5
print('length', stop, [x for x in events if x[1] not in ('note', 'tick', 'pulse', 'chord', 'tower')])

# ---------- room and master ----------
n = int(stop * SR); dry, wet = dry[:n], wet[:n]
L = int(3.6 * SR); tl = np.arange(L) / SR; res = np.zeros_like(dry)
for c in range(2):
    ir = rng.normal(size=L) * np.exp(-tl / .75); lp = sosfilt(butter(1, 3800, fs=SR, output='sos'), ir)
    ir = (lp * np.minimum(1, tl / .02)); ir = np.concatenate([np.zeros(int(.022 * SR)), ir]); ir /= np.sqrt((ir ** 2).sum())
    res[:, c] = fftconvolve(wet[:, c], ir)[:n]
mix = dry + res * .9
mix += .7 * sosfilt(butter(1, 2800, 'high', fs=SR, output='sos'), mix, axis=0)   # air
sec = {k: x for x, k, *_ in events if k in ('silent', 'bridge', 'bells', 'tree', 'glory', 'hush', 'peace')}
kt = [0, sec['bridge'], sec['bells'], sec['bells'] + 17, sec['tree'] - 3, sec['tree'], sec['glory'] - 1, sec['glory'], sec['hush'], sec['peace'], stop]
mix *= np.interp(np.arange(n) / SR, kt, [1, 1, .8, .62, .66, .95, 1.0, 1.3, 1.2, 1.1, 1.1])[:, None]   # the arc
mix = sosfilt(butter(2, 32, 'high', fs=SR, output='sos'), mix, axis=0)
# slow glue compression, then soft limit
env = np.sqrt(fftconvolve((mix ** 2).mean(1), np.ones(SR // 2) / (SR // 2), mode='same').clip(1e-9))
g = (np.maximum(env, .02) / .16) ** -.18; mix *= g[:, None]
mix *= .8 / np.percentile(np.abs(mix), 100); mix = np.tanh(mix * .95) / np.tanh(.95) * .86
fade = np.minimum(1, (n - np.arange(n)) / (4 * SR)); mix *= fade[:, None]
wavfile.write(f'{out}/journey.wav', SR, (mix * 32767).astype(np.int16))
ch = bell(72) / np.abs(bell(72)).max() * .7; wavfile.write(f'{out}/chime.wav', SR, (ch * 32767).astype(np.int16))
events.sort(key=lambda e: e[0]); json.dump({'length': round(stop, 2), 'events': events}, open(f'{out}/score.json', 'w'), separators=(',', ':'))
