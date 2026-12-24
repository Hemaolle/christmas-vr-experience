# The Gingerbread Kitchen

A Christmas kitchen that only does what your hands do. There is no story, no order and no score. Whatever you decorate wakes up.

- **Cut**: press one of the four cutters into the dough. The rolling pin closes the holes again.
- **Bake**: lay the cookie on the stone in the oven. It is golden after about eight seconds, and slowly gets dark if it stays.
- **Decorate**: pipe icing, press on candy, shake sugar over things. It all works on cookies and on the house.
- **Then**: gingerbread people walk about, dance to the radio, visit the house and wave back. Stars float where you let go of them and give light. Trees stand up and light their lamps. A reindeer carries a rider, and flies if it is given a red nose.
- **Also**: turn the house, wipe the frost off the window, change the radio, pull the lamp cord, draw in the sugar, eat a cookie.

| | Headset | Phone or computer |
|---|---|---|
| Pick up | Trigger or grip | Drag, or tap to take and tap to put down |
| Pipe icing | Trigger while holding a bag | Press and draw |
| Put a bag back | Grip | Tap the shelf |
| Move | Left stick walks, right stick turns | Drag the wall or floor to look |

`js/main.js` has the hands and everything that can be picked up, `js/folk.js` what woken cookies decide to do, `js/shapes.js` the cookies, icing, tools and house, `js/kitchen.js` the room and the dough, `js/light.js` the lighting. It uses `../js/kit.js`, and the radio plays music files of the other experiences.

`?test` in the address gives `window.app` for stepping it from a script. When a script changes, raise `?v=` and the version number in `index.html`.

Models and textures: [Poly Haven](https://polyhaven.com) (CC0), packed with `tools/pack-models.mjs`. Sound effects are made in code.
