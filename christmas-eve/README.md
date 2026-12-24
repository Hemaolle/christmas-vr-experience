# Christmas Eve by the Fire

A log cabin on Christmas Eve. Throw a log on the embers and the room wakes up. Hang the ornaments on the tree wherever you like, put the star on top, and listen: somebody is on his way. There is a present, a bell, and a finale under the open sky. Afterwards the fire keeps burning and the carols go round for as long as you want to stay.

It takes about five minutes, and you set the pace of the first half.

## Controls

| | Headset | Phone or computer |
|---|---|---|
| Pick up and let go | Trigger, grip or pinch | Tap |
| Hang an ornament | Let go of it at the tree | Tap it in the tray |
| Eat a gingerbread | Bring it to your mouth | Tap it |
| Open the present | Hold it and touch the bow with your other hand | Tap it |
| Ring the bell | Touch it, or hold it and shake | Tap it |
| Move | Left stick walks, right stick turns | Drag to look, WASD to walk |

Everything you need is within arm's reach of where you start. If you sit down, the floor is lowered to match.

## How it works

- `js/light.js`: the one shader that lights the room, the fire's shadows, sparks and snow.
- `js/room.js`: the cabin, the hearth, the furniture and the night outside.
- `js/tree.js`: the tree, ornaments and star.
- `js/santa.js`: Santa, the present, the bell, the sleigh and the train.
- `js/sound.js`: music and sound effects. Ornaments chime in the harmony that is playing.
- `js/main.js`: the story, your hands and the frame loop.

three.js is shared from `../vendor/`, and the shape builders from `../js/kit.js`. There is no build step. When a script changes, raise `?v=` and the version number in `index.html`.

## Music

`tools/compose.py` synthesises the carols and Santa's laugh. The tunes are public domain: Deck the Halls, Good King Wenceslas, Jingle Bells, We Wish You a Merry Christmas and Joy to the World. It needs numpy and scipy; convert its WAV files to MP3 with ffmpeg.

## Credits

The rocking chair, table, basket, lantern, plate, clock and the wood and stone textures are from [Poly Haven](https://polyhaven.com) (CC0). Everything else is modelled in code.
