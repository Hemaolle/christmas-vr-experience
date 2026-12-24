"""Synthesises every sound and the score of Bay Nine into WAV files. Needs numpy and scipy.
Usage: python3 sounds.py OUTDIR   (then convert the WAV files to MP3 with ffmpeg, see ../README.md)
The Quest 2's own speakers cannot play deep bass, so every deep sound also gets overtones that they can."""
import sys, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile
SR = 44100; rng = np.random.default_rng(9); OUT = sys.argv[1]
t_ = lambda d: np.arange(int(d * SR)) / SR
def filt(x, kind, f, order=2): return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)
noise = lambda d: rng.standard_normal(int(d * SR))
def brown(d): x = filt(noise(d), 'low', 90, 1); return x / np.abs(x).max()
def env(d, a, r, hold=0.): t = t_(d); return np.clip(t / a, 0, 1) * np.exp(-np.maximum(0, t - a - hold) / r)
def put(x, y, at, g=1.):
    i = int(at * SR); n = min(len(y), len(x) - i)
    if n > 0: x[i:i + n] += y[:n] * g
def sweep(f0, f1, d, curve=1.): t = t_(d); f = f0 + (f1 - f0) * (t / d) ** curve; return np.sin(2 * np.pi * np.cumsum(f) / SR)
def drive(x, k): return np.tanh(x * k) / np.tanh(k)
def hall(d=6., bright=3200, seed=0):
    """A steel room 700 metres long: sparse early echoes, then a dark tail."""
    r = np.random.default_rng(seed); t = t_(d); x = r.standard_normal(len(t)) * np.exp(-t / (d * .21)); lo = filt(x, 'low', 420); hi = filt(x, 'low', bright) * np.exp(-t / (d * .12)); x = lo * 1.3 + hi * .5; x *= np.clip(t / .05, 0, 1)
    for at, g in [(.11, .8), (.19, .6), (.34, .7), (.52, .5), (.83, .45), (1.25, .33), (1.9, .2)]: put(x, filt(r.standard_normal(500) * np.hanning(500), 'low', 1800), at + r.random() * .02, g * 7)
    return x / np.sqrt((x ** 2).sum())
HL, HR = hall(seed=1), hall(seed=2)
def wet(x, amt=.5, tail=4., stereo=False):
    x = np.concatenate([x, np.zeros(int(tail * SR))]); L = fftconvolve(x, HL)[:len(x)]
    if not stereo: return x * (1 - amt * .4) + L * amt * 1.5
    R = fftconvolve(x, HR)[:len(x)]; return np.stack([x * (1 - amt * .4) + L * amt * 1.5, x * (1 - amt * .4) + R * amt * 1.5], 1)
def speak(x):
    """Small headset speakers cannot play a 25 Hz thud. Its overtones between 70 and 320 Hz make the ear hear it anyway."""
    lo = filt(x, 'low', 85, 3); k = np.sqrt(filt(lo ** 2, 'low', 4, 1).clip(1e-9)); q = lo / (k + .04 * k.max()); h = filt(np.tanh(q * 2.2) + .7 * np.abs(q), 'band', [70, 320]) * k; y = filt(x, 'high', 24) * .55 + h * 1.5
    y = y / np.abs(y).max(); return np.tanh(y * 2.2)
def save(name, x, peak=.92, fade=.3):
    x = np.asarray(x); n = int(fade * SR)
    if n: w = np.linspace(1, 0, n); x[-n:] = (x[-n:].T * w).T
    x = x - x.mean(0); x = x / np.abs(x).max() * peak; wavfile.write(f'{OUT}/{name}.wav', SR, (x * 32767).astype(np.int16)); print(name, round(len(x) / SR, 2), 'rms', round(float(np.sqrt((x ** 2).mean())), 3))
def metal(d, base, n=26, spread=9., decay=1.6, seed=3):
    """A struck steel structure: many inharmonic partials, the high ones dying first."""
    r = np.random.default_rng(seed); t = t_(d); x = np.zeros(len(t))
    for _ in range(n): f = base * (1 + spread * r.random() ** 1.7); x += np.sin(2 * np.pi * f * t + r.random() * 6.28) * np.exp(-t * (1 / decay) * (f / base) ** .55) * r.random() / (f / base) ** .35
    return x / np.abs(x).max()
def boom(d=4., f0=110, f1=27, hard=2.6):
    t = t_(d); x = np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t * 9)) / SR) * np.exp(-t * 1.25); body = filt(noise(d), 'low', 210) * np.exp(-t * 4.2); return drive(x + body * 1.6, hard)
def groan(d, f, seed, wob=.06):
    """Steel under load: a stick-slip saw through moving resonances."""
    r = np.random.default_rng(seed); t = t_(d); drift = np.interp(t, np.linspace(0, d, 9), 1 + wob * r.uniform(-1, 1, 9) * 3); ph = np.cumsum(f * drift * (1 + .012 * filt(r.standard_normal(len(t)), 'low', 14) * 25)) / SR
    s = 2 * (ph % 1) - 1; y = np.zeros(len(t))
    for q in (3.1, 5.7, 9.2, 14.8): lo = f * q; y += filt(s, 'band', [lo * .9, lo * 1.1]) * (1.2 / q ** .35)
    y += filt(s, 'low', 160) * .7; a = np.interp(t, np.linspace(0, d, 13), np.r_[0, r.uniform(.25, 1, 11), 0]); return y * a / np.abs(y).max()

# ---- machines ----
def loopify(make, d, x=1.5):
    y = make(d + x); n = int(x * SR); w = np.sqrt(np.linspace(0, 1, n)); y = (y.T).T; head = (y[:n].T * w).T + (y[int(d * SR):int(d * SR) + n].T * w[::-1]).T; return np.concatenate([head, y[n:int(d * SR)]])
PAD = .25
def loop(name, y, peak):  # the file carries a little of the loop before and after itself, so that MP3 padding never clicks
    n = int(PAD * SR); save(name, np.concatenate([y[-n:], y, y[:n]]), peak, 0)
def engine(d):
    t = t_(d); ch = []
    for k in (0, 1):
        lfo = 1 + .22 * np.sin(2 * np.pi * .25 * t + k) + .12 * np.sin(2 * np.pi * .6 * t); x = np.zeros(len(t))
        for f, g in [(20.625, 1.), (30.9375, .9), (41.25 + k * .25, 1.), (61.875, .75), (82.5, .5), (123.75 + k * .5, .30)]: x += g * np.sin(2 * np.pi * f * t + 1.3 * np.sin(2 * np.pi * f * .5 * t) + k)
        x = drive(x * .42 * lfo + filt(noise(d), 'low', 95) * 1.9, 2.5); throb = .72 + .28 * np.abs(np.sin(2 * np.pi * .625 * t)) ** 3; air = filt(noise(d), 'band', [130, 620]) * .20 * (.7 + .3 * np.sin(2 * np.pi * .25 * t + 1)); whine = .02 * np.sin(2 * np.pi * 247.5 * t + 3 * np.sin(2 * np.pi * .5 * t)) + .012 * np.sin(2 * np.pi * 371.25 * t); ch.append(x * throb + air + whine)
    return np.stack(ch, 1)
e = loopify(engine, 16); loop('engine', e.mean(1), .9)
def air(d):
    t = t_(d); ch = []
    for k in (0, 1): x = filt(noise(d), 'low', 170) * .9 + filt(noise(d), 'band', [300, 900]) * .10; x += .035 * np.sin(2 * np.pi * 49 * t) + .03 * np.sin(2 * np.pi * 98.5 * t + k); ch.append(x * (.8 + .2 * np.sin(2 * np.pi * t / 8 + k)))
    x = np.stack(ch, 1)
    for i, at in enumerate((2.6, 6.9, 11.4, 14.2)): m = metal(1.2, 260 + 90 * i, 14, 6, .3, 30 + i) * .5; w = wet(m, .95, 2.4, True); j = int(at * SR); n = min(len(w), len(x) - j); x[j:j + n] += w[:n] * [.10 + .05 * (i % 2), .15 - .05 * (i % 2)]
    return x
loop('air', loopify(air, 18), .5)
def hum(d): t = t_(d); return drive(sum(g * np.sin(2 * np.pi * f * t) for f, g in [(55, 1), (110, .7), (165, .35), (220.6, .25), (441, .1)]) * .6 * (1 + .1 * np.sin(2 * np.pi * 8 * t)), 1.5) + filt(noise(d), 'band', [500, 1600]) * .12
loop('hum', loopify(hum, 6), .7)

# ---- one-offs ----
x = np.zeros(int(1.6 * SR)); put(x, boom(1.5, 110, 30, 3.4), 0, 1.1); put(x, metal(1.4, 120, 30, 12, .35, 5), .004, .8); put(x, filt(noise(.05), 'high', 1500) * env(.05, .001, .012), 0, .3); t = t_(1.5); put(x, drive(sum(np.sin(2 * np.pi * 100 * k * t) / k for k in (1, 2, 3, 5)), 2) * env(1.5, .03, .5) * .10, .05); save('bank', wet(x, .75, 3.6))
x = np.zeros(int(.6 * SR)); put(x, metal(.5, 420, 16, 8, .10, 6), 0, .7); put(x, metal(.5, 240, 16, 8, .12, 7), .11, 1.); put(x, boom(.5, 190, 60, 2), .11, .8); save('lever', x)
D = 6.2; t = t_(D); x = np.zeros(len(t))
for k in range(3): n = 1.25; q = np.zeros(int(n * SR)); f = np.r_[np.full(int(.62 * SR), 155.6), np.full(len(q) - int(.62 * SR), 116.5)]; p = np.cumsum(f) / SR; q = drive((2 * (p % 1) - 1) + .7 * (2 * ((p * .5) % 1) - 1) + .5 * np.sin(2 * np.pi * p * 2), 2.5) * np.clip(t_(n) / .02, 0, 1) * np.clip((n - t_(n)) / .06, 0, 1); put(x, filt(q, 'low', 1000), k * 1.95, .9)
save('siren', wet(x, .8, 3.2))
D = 15.5; t = t_(D); x = np.zeros(int((D + .5) * SR)); put(x, boom(4, 90, 19, 3.8), .05, 1.3); put(x, metal(4, 48, 40, 14, 1.8, 8), .05, .8); put(x, metal(3, 62, 34, 14, 1.2, 9), .75, .8); put(x, boom(3, 80, 21, 3.4), .75, 1.)
g = np.clip((t - 1.2) / 1.2, 0, 1) * np.clip((14.2 - t) / .4, 0, 1); grind = drive(brown(D) * 2.2 + filt(noise(D), 'band', [45, 170]) * 1.1, 2) * (.7 + .3 * np.sign(np.sin(2 * np.pi * 5.5 * t)) * np.exp(-((t * 5.5) % 1) * 4)); put(x, grind * g, 0, .62); put(x, drive(sum(np.sin(2 * np.pi * f * t) for f in (24.5, 36.7, 49, 73.6)), 1.6) * g, 0, .30)
for a, d, f, s in [(1.6, 3.6, 31, 11), (4.6, 3.2, 26, 12), (7.6, 4., 35, 13), (10.9, 3., 28, 14)]: put(x, groan(d, f, s), a, .62)
put(x, boom(1.3, 95, 18, 4), 14.2, 1.5); put(x, metal(1.3, 42, 40, 16, 1.8, 15), 14.2, 1.); save('doors', speak(wet(x, .62, 5.)), .95)
D = 9.; t = t_(D); x = np.zeros(len(t))
for f, g in [(29.14, 1), (43.65, .9), (58.27, 1.), (87.3, .8), (116.5, .55), (138.6, .22), (174.6, .2)]:
    for c in (-.35, .2, .5): p = np.cumsum(f * 2 ** ((c * .12 + .25 * (np.exp(-t * 5) * -1)) / 12) * np.ones(len(t))) / SR; x += g * (2 * ((p + rng.random()) % 1) - 1)
a = np.clip(t / .5, 0, 1) ** 1.5 * np.clip((7.4 - t) / 1.2, 0, 1); x = filt(x, 'low', 250) * 1. + filt(x, 'band', [250, 1000]) * .28; x = drive(x / np.abs(x).max() * 2.4 * (1 + .1 * filt(noise(D), 'low', 30) * 4), 1.8) * a; save('horn', speak(wet(x, .75, 5.)), .97)
def blip(f, d): t = t_(d); p = sum(g * (2 * ((np.cumsum(np.full(len(t), f * m)) / SR) % 1) - 1) for m, g in [(1, 1), (1.5, .7), (2, .6), (3, .3)]); return drive(filt(p, 'low', 900), 2) * np.clip(t / .04, 0, 1) * np.clip((d - t) / .1, 0, 1)
x = np.zeros(int(1.4 * SR)); put(x, blip(58.27, .5), 0); put(x, blip(58.27, .85), .62); save('reply', wet(x, .75, 3.6), .9)
D = 5.; t = t_(D); x = drive(sweep(22, 50, D, .5) * 1.4 + .9 * sweep(44, 100, D, .5) + .5 * sweep(88, 200, D, .5), 2.4) * env(D, 1.1, 1.3); cr = np.zeros(len(t)); 
for a in np.sort(rng.random(170) ** .7 * 3.8): put(cr, filt(noise(.02), 'high', 1800) * env(.02, .0008, .004), a, rng.random())
x += cr * .5 + filt(noise(D), 'band', [500, 2600]) * env(D, 1.1, .9) * .13; save('veil', wet(x, .6, 3.))
D = 8.; t = t_(D); f = np.exp(-t * .33); x = drive(sum(g * np.sin(2 * np.pi * np.cumsum(b * (.22 + .78 * f)) / SR) for b, g in [(48, 1), (72, .9), (97, .7), (195, .4), (390, .16), (780, .05)]), 1.8) * np.clip(t / .3, 0, 1) * np.exp(-t * .22); x += filt(noise(D), 'low', 420) * np.exp(-((t - 1.8) / 1.4) ** 2) * 1.1 + filt(noise(D), 'band', [600, 2800]) * np.exp(-((t - 1.8) / 1.1) ** 2) * .3; save('brake', speak(wet(x, .55, 3.5)))
for k, (b, s) in enumerate([(37, 21), (43, 22)]):
    x = np.zeros(int(4.5 * SR)); put(x, boom(4.4, 120, 19, 4.4), 0, 1.6); put(x, metal(4.4, b, 46, 18, 2.4, s), .005, 1.1); put(x, metal(3, b * 3.1, 24, 8, .7, s + 5), .01, .5); put(x, filt(noise(.3), 'band', [300, 5000]) * env(.3, .001, .04), 0, 1.); put(x, boom(2.5, 80, 24, 3.6), .42, .9); put(x, metal(2.5, b * 1.6, 30, 12, .9, s + 9), .34, .6); save(f'clamp{k + 1}', speak(wet(drive(x, 1.3), .6, 4.5)), .98)
D = 4.; x = (filt(noise(D), 'high', 1500) * .7 + filt(noise(D), 'band', [250, 900]) * .5) * env(D, .03, .8, .5); save('steam', wet(x, .45, 2.))
for k, (d, f, s) in enumerate([(5.6, 29, 31), (6.4, 23, 32), (4.8, 37, 33)]): save(f'groan{k + 1}', speak(wet(groan(d, f, s, .09) + filt(groan(d, f * .5, s + 4), 'low', 120) * .8, .85, 4.)), .9)
D = 7.; t = t_(D); x = np.zeros(len(t)); put(x, boom(3, 90, 21, 3.6), 0, 1.2); put(x, metal(3, 56, 30, 12, 1.2, 41), 0, .7); g = np.clip((t - .5) / .5, 0, 1) * np.clip((5.6 - t) / .5, 0, 1); put(x, drive(brown(D) * 2 + filt(noise(D), 'band', [90, 420]) * .5, 2) * g, 0, .5); put(x, drive(sweep(32, 64, D) + .7 * sweep(64, 128, D), 1.6) * g, 0, .3); put(x, boom(1.4, 95, 21, 3.6), 5.6, 1.3); put(x, metal(1.4, 70, 30, 14, 1.2, 42), 5.6, .8); save('bay', speak(wet(x, .6, 3.6)))
# the docking ring: jaws closing, the long turn, and the lock, which is the biggest sound of all
D = 5.; t = t_(D); x = np.zeros(int((D + .3) * SR)); g = np.clip(t / .5, 0, 1) * np.clip((4.3 - t) / .25, 0, 1); put(x, drive(sweep(26, 40, D) + .8 * sweep(52, 80, D) + .4 * sweep(104, 160, D), 2.4) * g, 0, .5); put(x, filt(brown(D) * 3 + noise(D) * .1, 'band', [40, 260]) * g, 0, .6); put(x, groan(3.6, 33, 51, .08), .5, .4); put(x, metal(1., 52, 30, 14, 1., 52), 4.3, .7); put(x, boom(1., 90, 24, 3.6), 4.3, 1.); save('jaws', speak(wet(x, .6, 4.)))
D = 19.; t = t_(D); a = np.clip(t / 2.5, 0, 1) * np.clip((D - t) / 6, 0, 1); f = .55 + .45 * np.clip((D - t) / 14, 0, 1); ph = np.cumsum(f) / SR; x = drive(sum(g * np.sin(2 * np.pi * b * ph) for b, g in [(27.5, 1), (41.2, .8), (55, .8), (82.4, .5), (110, .3)]) * (.8 + .2 * np.sin(2 * np.pi * 1.5 * ph)), 2.2) * a * .6 + filt(noise(D), 'low', 110) * a * .9; x = np.r_[x, np.zeros(SR)]
for at, d, q, s in [(1.5, 5.5, 27, 61), (6.5, 6., 22, 62), (12., 6., 25, 63)]: put(x, groan(d, q, s, .07), at, .75)
save('turn', speak(wet(x, .75, 5.)))
x = np.zeros(int(8. * SR)); put(x, metal(.6, 90, 26, 10, .35, 71), 0, .55); put(x, boom(.6, 110, 34, 3), 0, .5); put(x, boom(7.4, 105, 16.5, 5.5), .5, 2.); put(x, boom(6., 62, 23, 4.5), .54, 1.2); put(x, metal(7., 29, 60, 22, 3.4, 72), .5, 1.3); put(x, metal(5., 71, 40, 12, 1.5, 73), .51, .7); put(x, filt(noise(.5), 'band', [120, 3200]) * env(.5, .001, .07), .5, 1.2); put(x, boom(4., 75, 21, 4), 1.15, 1.); put(x, metal(4., 47, 36, 14, 1.6, 74), 1.15, .7); put(x, groan(4.6, 24, 75, .05), 2.2, .35); save('lock', speak(wet(drive(x, 1.6), .7, 6.)), .98)
D = 1.8; t = t_(D); f = 1 - .38 / (1 + np.exp(-(t - .8) * 9)); x = drive(sum(g * np.sin(2 * np.pi * np.cumsum(b * f) / SR) for b, g in [(196, 1), (294.5, .7), (393, .5), (787, .2)]), 1.6) * .6 + filt(noise(D), 'band', [400, 2600]) * .5; x *= np.exp(-((t - .8) / .34) ** 2); save('flyby', x, .85, .1)

# ---- the score: 24 bars of slow four in D minor, 60 to the minute, in three layers of equal length ----
L = 64; N = L * SR; hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def wrap(bus, y, at, g=1., pan=0.):
    i = int(at * SR) % N; k = np.arange(len(y)); l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4); np.add.at(bus[:, 0], (i + k) % N, y * g * l); np.add.at(bus[:, 1], (i + k) % N, y * g * r)
def strings(m, d, a=1.6, r=2.2, cut=1200, n=5):
    t = t_(d + r); x = np.zeros(len(t))
    for i in range(n): p = np.cumsum(hz(m) * 2 ** ((rng.uniform(-.09, .09) + .05 * np.sin(2 * np.pi * (4.6 + .5 * i) * t + i)) / 12)) / SR; x += 2 * ((p + rng.random()) % 1) - 1
    return filt(x / n, 'low', min(cut, hz(m) * 6)) * np.clip(t / a, 0, 1) ** 1.3 * np.clip((d + r - t) / r, 0, 1) ** 1.6
def brass(m, d, a=.14, r=.7, bright=1.):
    t = t_(d + r); e = np.clip(t / a, 0, 1) * np.clip((d + r - t) / r, 0, 1) ** 1.4 * (.82 + .18 * np.clip(t / d, 0, 1)); x = np.zeros(len(t)); f0 = hz(m)
    for i in range(3): p = np.cumsum(f0 * 2 ** ((.05 * (i - 1) + .04 * np.sin(2 * np.pi * 5 * t) * np.clip(t - .5, 0, 1)) / 12)) / SR; x += sum(np.sin(2 * np.pi * p * h) * h ** -(1.05 + .9 * (1 - e * bright)) for h in range(1, 13) if f0 * h < 9000)
    return x / 3 * e
def choir(m, d, a=1.2, r=2.):
    t = t_(d + r); x = np.zeros(len(t))
    for i in range(6): p = np.cumsum(hz(m) * 2 ** ((rng.uniform(-.12, .12) + .14 * np.sin(2 * np.pi * (5 + .3 * i) * t + i * 2)) / 12)) / SR; x += 2 * ((p + rng.random()) % 1) - 1
    y = sum(filt(x, 'band', [f * .88, f * 1.12]) * g for f, g in [(420, 1), (760, .8), (1150, .35), (2700, .12)]); return y / 6 * np.clip(t / a, 0, 1) * np.clip((d + r - t) / r, 0, 1) ** 1.5
CH = [(26, [50, 57, 62, 65]), (22, [50, 58, 62, 65]), (31, [50, 55, 62, 67]), (33, [49, 57, 61, 64]), (26, [53, 57, 62, 69]), (29, [53, 60, 65, 69]), (24, [52, 60, 64, 67]), (33, [52, 57, 61, 69])]
low, mid, high = (np.zeros((N, 2)) for _ in range(3)); B = 8.
for i, (bass, ch) in enumerate(CH):
    at = i * B; wrap(low, strings(bass + 12, B, .8, 2.5, 500, 6), at, .9); wrap(low, drive(np.sin(2 * np.pi * hz(bass + 12) * t_(B + 1)) * 1.3, 2) * np.clip(t_(B + 1) / .6, 0, 1) * np.clip((B + 1 - t_(B + 1)) / 1., 0, 1), at, .30)
    for q in range(16): m = [0, 0, 12, 0, 7, 0, 12, 0][q % 8]; wrap(low, brass(bass + 24 + m, .16, .02, .16, .3), at + q * .5, .20 + .08 * (q % 4 == 0), -.3 + .6 * (q % 2))
    for q, g in [(0, 1.), (3.5, .5), (4, .8)]: wrap(low, boom(2.6, 100, 36, 2.2), at + q, .50 * g)
    for j, m in enumerate(ch): wrap(mid, strings(m, B, 1.4, 2.6, 1700), at, .40, [-.7, -.25, .25, .7][j]); wrap(mid, choir(m + (12 if j < 2 else 0), B, 1.6, 2.4), at, 1.0, [.5, -.5, .8, -.8][j])
    for j, m in enumerate(ch): wrap(high, strings(m + 12, B, .5, 1.6, 3200), at, .26, [-.6, .6, -.2, .2][j]); wrap(high, choir(m + 12, B, .5, 2), at, .9, [.6, -.6, .3, -.3][j])
    for q in (0, 1, 1.5, 2, 3, 4, 5, 5.5, 6, 6.5, 7, 7.25, 7.5): wrap(high, boom(1.1, 160, 58, 1.8) * .7, at + q, .34 + .25 * (q % 4 == 0), -.2)
TUNE = [(0, 3, 62), (3, 1, 65), (4, 3, 69), (7, 1, 67), (8, 3, 65), (11, 1, 62), (12, 4, 58), (16, 3, 67), (19, 1, 70), (20, 3, 74), (23, 1, 70), (24, 6, 69), (30, 2, 64), (32, 3, 69), (35, 1, 74), (36, 4, 77), (40, 3, 76), (43, 1, 72), (44, 4, 69), (48, 3, 72), (51, 1, 76), (52, 3, 79), (55, 1, 76), (56, 4, 73), (60, 4, 69)]
for at, d, m in TUNE:
    for k, g, p in [(0, 1., -.3), (-12, .8, .3)]: wrap(high, brass(m + k, d * .94, .10, .6, 1.), at, .42 * g, p)
def room(x, amt):
    out = x.copy()
    for c, h in ((0, HL), (1, HR)): out[:, c] = x[:, c] * (1 - amt * .3) + np.real(np.fft.ifft(np.fft.fft(x[:, c]) * np.fft.fft(np.pad(h, (0, N - len(h)))))) * amt * 1.3
    return out
for name, x, p in (('score_low', low, .8), ('score_mid', mid, .8), ('score_high', high, .9)): x = room(x, .55); x = np.stack([filt(np.r_[x[:, c], x[:, c]], 'high', 30)[N:] for c in (0, 1)], 1); x /= np.sqrt((x ** 2).mean()) * 6; loop(name, np.tanh(x), p)
