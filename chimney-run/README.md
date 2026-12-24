# The Chimney Run

A game. You stand in a sleigh above the rooftops of an old town and throw presents down the chimneys that glow. The first street is calm and takes any present. Then come colours, snowmen with snowballs, chimneys that cough sparks, and houses set far back, each street faster than the last. Every present left behind costs one of five stars, and when they are gone it is Christmas morning. On the first street you always keep at least three.

A run lasts about one and a half to four minutes, longer as you get better. Your best score and rank are kept in the browser.

## Controls

| | Headset | Phone or computer |
|---|---|---|
| Take a present | Hold the trigger, grip or pinch at a basket | Red, Green, Blue, or keys 1 to 3 |
| Throw | Let go as you swing; a small flick is enough | Tap the chimney |
| Swat a snowball | Hit it with a hand | Tap it |
| Start, and fly again | Throw a present down the chimney with the golden star | Tap that chimney |
| Move | Left stick shuffles you inside the sleigh, right stick turns | Drag to look |

If you sit down, you are lifted to standing height.

## Points

- A delivery gives 100, plus 10 for every metre beyond five.
- Every fourth delivery in a row raises the multiplier, up to 8. A missed chimney resets it. A wrong colour or a snowball in the face halves the chain.
- The church bell at the end of each street gives 500 and up to two stars back. Ten in a row also brings a star back.
- A snowman gives 200, a swatted snowball 50.

## How it works

- `js/game.js`: the rules, the streets and the throwing. Throws that are nearly right are bent towards their target (`aim`); the help shrinks from street to street (`help`).
- `js/town.js`: houses, chimneys, church tower, arches, the street and the snowmen.
- `js/sleigh.js`: sleigh, reindeer, presents, mittens, the slate and the notices.
- `js/light.js`: the shader, the sky of each street, snow and halos.
- `js/sound.js`: music in two layers and the sound effects.
- `js/main.js`: hands, screen controls, effects and the frame loop.

The sleigh never moves; the town comes towards it at a steady pace, which is easier on the stomach. three.js is shared from `../vendor/`, and the shape builders from `../js/kit.js`. There is no build step. When a script changes, raise `?v=` and the version number in `index.html`. `?test` in the address gives `window.app` for stepping through the game.

## Music

`tools/compose.py` renders Jingle Bells, Ding Dong Merrily on High, Deck the Halls and Shchedryk, all public domain. The second layer comes in while your chain grows. It needs numpy and scipy, and uses the instruments in `../christmas-eve/tools/compose.py`; convert its WAV files to MP3 with ffmpeg.
