# The Valley in the Glass

A snow globe stands on a stump in a village square, and the valley inside it is the one you are standing in. Reach in and your own giant mitten comes down from the sky. Look behind you and a giant you is leaning over the hills.

There is one rule: **what you let go of inside the glass becomes 60 times bigger, and what you pinch out of it becomes 60 times smaller.** With it you lay a twig across the river as a bridge, light seven houses with one candle, lift a reindeer off a crag, brush the snow off a pond and put a star on a tree nobody can climb. Dusk falls as you go. Then somebody else reaches in.

It takes about ten minutes, in any order, and everything stays movable afterwards. There is no music, only sound effects.

## Controls

| | Headset | Phone or computer |
|---|---|---|
| Pick up, let go | Hold and release the trigger or grip, or pinch | Drag |
| Clear the pond | Brush it with your mitten | Rub it |
| Travel | Pinch the tiny you in the square and put it down somewhere else | Drag the tiny you |
| Walk | Left stick walks, right stick turns. At the globe, the right stick takes you round it | On-screen stick or WASD, drag to look |
| Back to the globe, or a step up to it | B or Y | Back to the globe |
| Snowstorm | Hold the trigger near the globe, with nothing in your hand, and shake | Shake the globe |

## How it works

It is made for standing in one spot: at the globe, everything you touch is within an arm's length once you have gone round to its side.

Everything is drawn three times from the same geometry: 1/60 size in the globe, life size around you, and 60 times size beyond the frosted glass that stands around the valley. All three share one shader, one light and one set of positions, so they cannot drift apart.

- `js/paint.js`: the shader, the sky, dusk, glass, snow and smoke.
- `js/land.js`: the shape of the valley and where things stand.
- `js/models.js`: houses, trees, people and the things on the stump, all built in code.
- `js/sound.js`: sound effects, made live in the browser.
- `js/main.js`: the three worlds, picking up and letting go, the wishes, the ending and the controls.

three.js is shared from `../vendor/`. There are no other assets and no build step. Add `?test` to the address to step the world by hand from the console (`game.step(dt)`).
