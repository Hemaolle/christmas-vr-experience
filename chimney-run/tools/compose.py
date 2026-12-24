"""Composes and renders the music and the church bell for "The Chimney Run".
Usage: python3 compose.py OUT_DIR  -> NAME_low.wav and NAME_high.wav for each tune, bell.wav, tower.wav, score.json
The tunes are public domain: Jingle Bells (Pierpont, 1857), Ding Dong Merrily on High (Arbeau, 1589), Deck the Halls
and Shchedryk (Leontovych, 1916). Every tune has two layers of the same length: the low one always plays, the
high one comes in while you keep delivering. The instruments are the ones from Christmas Eve by the Fire."""
import pathlib
here = pathlib.Path(__file__).resolve().parent
exec((here / '../../christmas-eve/tools/compose.py').read_text().split('# ---------- 1. by the fire')[0])
CH.update({'Eb': (3, 7, 10), 'D': (2, 6, 9), 'Cm': (0, 3, 7)})
score = {}
def both(name, n, build):
    a, b = Track(n), Track(n); build(a, b)
    score[name] = {'length': round(n, 4), 'chords': [[t, v] for t, k, v in sorted(a.ev, key=lambda e: e[0]) if k == 'chord'], 'pulse': sorted({t for t, k, v in a.ev if k == 'pulse'})}
    a.render(name + '_low', .8); b.render(name + '_high', .8)

def jingle_bells(a, b, u=.25):
    v = 64 * u
    a.beat(0, u, 128, 2, .5); a.bass(hJING, 0, u, .5, 2, bass); a.melody(pizz, JING, 0, u, .55, 0, -.2, .35); a.melody(box, JING, 0, u, .40, 12, .2, .45); a.pad(strings, hJING, 0, u, .09, 60)
    b.melody(horn, JING, 0, u, .34, 0, -.25, .4, True); b.melody(bell, JING, 0, u, .34, 12, .25, .5); b.arp(hJING, 0, u, 1, .2); b.pad(choir, hJING, 0, u, .16, 64); b.beat(0, u, 128, 4, .3)
    b.melody(strings, JING[NV:], v, u, .30, 12, 0, .5, True)
    for k in range(0, 128, 8): b.put(timp(41 if k % 16 == 0 else 36), k * u, .4, 0, .35)
both('jingle', 128 * .25, jingle_bells)

DV = [(65,1),(65,1),(67,.5),(65,.5),(64,.5),(62,.5), (60,3),(60,1), (62,1),(65,1),(65,1),(64,1), (65,2),(65,2)]
DG = [(72,1.5),(70,.5),(69,.5),(70,.5),(72,.5),(69,.5), (70,1.5),(69,.5),(67,.5),(69,.5),(70,.5),(67,.5), (69,1.5),(67,.5),(65,.5),(67,.5),(69,.5),(65,.5), (67,1.5),(65,.5),(64,.5),(65,.5),(67,.5),(64,.5),
      (65,1.5),(64,.5),(62,.5),(64,.5),(65,.5),(62,.5), (64,1.5),(62,.5),(60,1),(60,1), (62,1),(65,1),(65,1),(64,1), (65,2),(65,2)]
hDV = [('F',4),('F',4),('Bb',1),('F',1),('C',2),('F',4)]; hDG = [('F',4),('Gm',4),('Dm',4),('C',4),('Bb',4),('C',4),('Bb',1),('F',1),('C',2),('F',4)]
DING, hDING = DV * 2 + DG * 2, hDV * 2 + hDG * 2; check('ding', DING, hDING, 96)
def ding_dong(a, b, u=.35):
    a.bass(hDING, 0, u, .5, 1, bass); a.melody(harp, DING, 0, u, .55, 0, -.2, .4); a.melody(box, DING, 0, u, .42, 12, .2, .45); a.beat(0, u, 96, 2, .4); a.pad(strings, hDING, 0, u, .10, 60)
    b.melody(bell, DING, 0, u, .42, 12, .2, .55); b.melody(strings, DING, 0, u, .28, 0, -.2, .5, True); b.melody(choir, DG * 2, 32 * u, u, .30, 0, 0, .6, True); b.pad(choir, hDING, 0, u, .18, 64); b.arp(hDING, 0, u, .5, .2)
    for k in range(0, 96, 4): b.put(tower(65 if k % 8 == 0 else 60), k * u, .14, .3 if k % 8 else -.3, .5); b.put(timp(41 if k % 8 == 0 else 36), k * u, .32, 0, .3)
both('ding', 96 * .35, ding_dong)

def deck(a, b, u=.37):
    a.bass(hDECK, 0, u, .5, 1, bass); a.melody(pizz, DECK, 0, u, .6, 0, -.2, .35); a.melody(box, DECK, 0, u, .42, 12, .2, .45); a.beat(0, u, 64, 2, .42); a.arp(hDECK, 0, u, .5, .16)
    b.melody(horn, DECK, 0, u, .36, 0, -.25, .4, True); b.melody(bell, DECK, 0, u, .36, 12, .25, .5); b.pad(strings, hDECK, 0, u, .20, 62); b.pad(choir, hDECK, 0, u, .16, 64); b.beat(0, u, 64, 4, .3)
    for k in range(0, 64, 4): b.put(timp(41), k * u, .4, 0, .3); b.put(pizz(77), (k + 3.5) * u, .2, .4)
both('deck', 64 * .37, deck)

hS = [('Gm',3),('F',3),('Eb',3),('D',3)] * 4 + [('Gm',3),('Gm',3),('Cm',3),('Cm',3),('D',3),('D',3),('Gm',3),('Gm',3)] + [('Eb',3),('Bb',3),('Cm',3),('D',3)] * 2
def shchedryk(a, b, u=.33):
    n = 32; ost = [(70,1),(69,.5),(70,.5),(67,1)]
    a.bass(hS, 0, u, .5, 3, bass); a.beat(0, u, 96, 3, .36)
    for k in range(n):
        up = 0 if k < 8 or k >= 28 else 12 if k % 8 < 4 else 0
        a.melody(box, ost, k * 3 * u, u, .5, 12, .2, .45); a.melody(pizz, ost, k * 3 * u, u, .5, 0, -.2, .35); a.put(timp(43 if k % 2 == 0 else 38), k * 3 * u, .34, 0, .3)
        b.melody(bell, ost, k * 3 * u, u, .36, 12 + up, .25, .5); b.melody(strings, ost, k * 3 * u, u, .16, up, -.25, .4, True)
    line = [(74,3),(72,3),(70,3),(69,3)] * 2 + [(79,3),(77,3),(75,3),(74,3)] * 2 + [(82,3),(79,3),(75,3),(72,3),(74,3),(78,3),(79,6)] + [(79,3),(77,3),(75,3),(74,3)] * 2
    a.pad(strings, hS, 0, u, .10, 60); b.melody(choir, line, 0, u, .42, -12, 0, .6, True); b.melody(horn, line[8:], 24 * u, u, .26, -12, -.2, .5, True); b.pad(choir, hS, 0, u, .16, 62)
    for k in range(0, n, 4): b.put(tower(67), k * 3 * u, .2, 0, .5)
both('shche', 96 * .33, shchedryk)

for name, y in (('bell', bell(72)), ('tower', tower(60) + .8 * np.pad(tower(48), (0, 0)))): wavfile.write(f'{out}/{name}.wav', SR, (y / np.abs(y).max() * .75 * 32767).astype(np.int16))
json.dump(score, open(f'{out}/score.json', 'w'), separators=(',', ':'))
