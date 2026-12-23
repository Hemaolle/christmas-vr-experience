# Small Hours

You are the size of a thumb, standing inside a toymaker's music box. Wind the crank and the drum plays four tunes. The lid opens, you rise into a giant workshop, the toys dance, and midnight strikes. Then the drum is empty and yours: set pins on it to write your own tune, and the strings harmonise whatever you place.

The tunes last about two minutes. The spring runs down, so the music slows until you wind it again.

## Controls

| | Headset | Phone or computer |
|---|---|---|
| Wind | Hold the red handle (grip, trigger or pinch) and turn it, or point at the crank and hold the trigger | Hold "Hold to wind" or Space, or drag the crank |
| Play the comb | Touch the steel teeth, or point and pull the trigger | Tap a tooth |
| Set or remove a pin (last part) | Touch the drum, or point and pull the trigger | Tap the drum |
| Skip a tune | Blue button on the left | Next tune |
| Move | Left stick walks, right stick turns | Drag to look |

Your tune is kept in the browser. On a phone or computer, "Copy link to my tune" makes a link that opens with it.

## How it works

- `js/tunes.js`: the four original tunes, written as note names, and the chord picker for your own.
- `js/music.js`: all sound, made live in the browser. There are no audio files.
- `js/mechanism.js`: drum, pins, comb, gears and crank.
- `js/workshop.js`: the box, the room, the toys and the light.
- `js/main.js`: the story, hands, screen controls and the frame loop.

three.js is shared from `../vendor/`. There is no build step.

## Credits

Models and wood textures are from [Poly Haven](https://polyhaven.com) (CC0). `tools/pack-models.mjs` shrinks the models into `assets/toys.glb`.
