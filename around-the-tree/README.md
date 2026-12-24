# All Around the Tree

A cozy game for everyone in the room. The computer shows a snowy yard, and each person joins from the browser of their own phone. No app, no accounts, no headset. 1 to 16 players, about ten minutes, and nobody can lose.

You knit your own sweater on the phone, then walk out into the yard. Together you wake the fire, roll a snowman, draw ornaments and hang them, catch falling stars, and hold hands to light the tree. It ends with a photo of everyone. You can throw snowballs the whole time, and there is a fox.

## Play

1. Open `/around-the-tree/` on the computer, and turn the sound on.
2. Everyone scans the code on the screen with their phone, or opens the same address and types the five letters.
3. Press Start on the computer, or on any phone.

People can join late, lock their phone or reload the page. Their character falls asleep and wakes up when they come back. Someone without a phone can use the computer's arrow keys and space.

`?screen` forces the shared screen on a touch device.

## How the phones reach the computer

The site is static, so there is no server of our own (`js/net.js`):

- Phones and computer first find each other through three public MQTT relays: `broker.emqx.io`, `broker.hivemq.com` and `test.mosquitto.org`. One is enough.
- Each phone then opens a direct WebRTC line to the computer. If the network doesn't allow that, the game continues through the relays, a little less smoothly.
- The relays are free, public test services with no promises. Everything sent through them is encrypted with a key made from the room code, which keeps out passers-by but is not strong protection. Only names, sweaters, drawings and button presses go there. The photo travels only over a direct line.

If phones can't join, try another network, for example a phone's hotspot. Guest networks and company networks sometimes block both ways.

## Files

- `js/host.js`: the shared screen, name tags, photo and frame loop.
- `js/game.js`: the evening, part by part. Goals grow with the number of players; they are set in `go()`.
- `js/world.js`, `js/people.js`: the yard, and everyone in it.
- `js/phone.js`: everything on the phone.
- `js/look.js`: sweaters and ornaments, shared by both.
- `js/sound.js`: adds to the sound of `../christmas-eve/`, whose music files this game plays.

three.js comes from `../vendor/` and the shape builders from `../js/kit.js`. When a file changes, raise its `?v=` in `index.html`.

On `localhost`, `?relay=ws://localhost:9001` uses a relay of your own for testing.

## Credits

The QR code is drawn with [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase (MIT). The carols are public domain.
