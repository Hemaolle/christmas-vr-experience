# Bay Nine

You stand on a small open platform on the back of a space station ten kilometres wide. Pull the lever and it takes you down through a shaft into a hangar 720 metres long, where the lights come on row by row. Open the doors, raise two light wands, and a ship 580 metres long answers your signal. The station turns and she does not, so she arrives rolling: a docking ring in the entrance catches her bow, the two come to rest together, and she locks in. Raise the wands again and she slides in over your head. Cross the wands to stop her, watch the docking arms close, then ride down and walk about underneath.

It takes five to six minutes. The sky turns outside the entrance, but the hangar around you never moves, and there is no turning sky while you stand outside. The station, the ship and the music are original.

## Controls

| | Headset | Phone or computer |
|---|---|---|
| Pull the lever | Hold the trigger or grip at the lever and pull, or pinch it | Button |
| Bring the ship in, and draw her in once she is locked | Raise a wand | Button |
| Stop her | Cross your wands | Button |
| Get an answer from her | Wave a raised wand | |
| Walk | Left stick, right stick turns. The platform's side gates open on the floor | WASD, drag to look |
| Start again | Green button on the console | Start again |

Everything you touch is within an arm's length of where you start. If you wait, the ship still creeps in and docks by herself.

## How it works

- `js/light.js`: the shader for every surface, the mirror floor, the sky, lamps, steam and the shape builder.
- `js/ship.js`: the Long Winter.
- `js/hangar.js`: the hangar, doors, docking arms, people, small craft and your platform.
- `js/outside.js`: the station's back, the shaft and the piers.
- `js/sound.js`: places sounds around your head. Far ones arrive late and dull, and the ship is silent until her bow is in the air.
- `js/main.js`: the story, your hands and the frame loop.

Metal mirrors the ceiling lights, the floor and the open mouth by tracing a few planes in the shader. If a headset cannot keep up for several seconds, only those reflections on the walls and hull are switched off.

All shapes and textures are made in code. three.js is shared from `../vendor/`. When a script changes, raise `?v=` and the version number in `index.html`. Add `?test` to the address to step the world by hand from the console (`app.run(seconds)`).

## Sound

`tools/sounds.py` synthesises every sound and the three layers of the score; `tools/encode.sh` turns them into MP3 files. The biggest sounds are too low for a headset's small speakers, so `speak()` adds the overtones that let you hear them anyway. They need numpy, scipy and ffmpeg.

    python3 tools/sounds.py /tmp/wav && sh tools/encode.sh /tmp/wav
