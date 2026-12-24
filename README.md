# Christmas VR Experience

Seven experiences for Meta Quest 2, phone and computer, and one party game without a headset:

- **The Star and the Silent Forest**, at `/`
- **Small Hours**, at `/small-hours/` ([notes](small-hours/README.md))
- **The Valley in the Glass**, at `/snow-globe/` ([notes](snow-globe/README.md))
- **Christmas Eve by the Fire**, at `/christmas-eve/` ([notes](christmas-eve/README.md))
- **Bay Nine**, at `/space-station/` ([notes](space-station/README.md))
- **The Chimney Run**, a game, at `/chimney-run/` ([notes](chimney-run/README.md))
- **The Gingerbread Kitchen**, at `/gingerbread/` ([notes](gingerbread/README.md))
- **All Around the Tree**, a game for everyone in the room, at `/around-the-tree/` ([notes](around-the-tree/README.md))

## The Star and the Silent Forest

You stand in a snowy clearing at night. Touch the small star in front of you and it climbs the great Christmas tree, lighting it as it goes, while old carols play. Aurora, a flying sleigh, a forest full of lights and paper lanterns follow. It lasts a little over three minutes.

Target headset: Meta Quest 2, in its built-in browser (WebXR). It also runs on a phone or computer without a headset.
Engine: three.js r186, included in `vendor/`. There is no build step.

## Controls

| | Headset | Phone or computer |
|---|---|---|
| Start | Touch the star, or pull the trigger | Begin |
| Glass bells | Touch them | Tap them |
| Throw a snow crystal | Pull and release the trigger, or pinch | Tap anywhere else |
| Move | Left stick walks anywhere in the clearing and the edge of the forest, right stick turns | Drag to look, WASD to walk |

## Run it

Serve the folder with any static web server, for example `python3 -m http.server`, and open it. VR needs an `https://` address (or `localhost`).

## Music

`tools/compose.py` synthesises the whole soundtrack and writes `score.json`, the note times that the lights follow. The tunes are public domain: Silent Night, the Shchedryk bell motif and O Tannenbaum. Needs numpy and scipy; convert its WAV output to MP3 with ffmpeg.
