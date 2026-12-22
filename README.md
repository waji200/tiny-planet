# tiny-planet

**Type a name, get its planet.** The same name always gives the same little world, on every device.

[![Six little planets called Karachi, Mama, Monday, Luna, waji200 and Oslo, each with its own land, sea, trees and moons](assets/planets.png)](https://waji200.github.io/tiny-planet/)

**[Find yours](https://waji200.github.io/tiny-planet/)**

- **Send it to someone.** Copy link opens their planet with their name under it. The name stays behind the `#`, so it never reaches a server.
- **Keep it.** Save it as a picture, or as a `.glb` that opens in Blender, Unity, Godot and most 3D viewers.
- **Turn it.** Drag to look around, scroll to come closer.

There are six climates, and one planet in five or so has a ring.

## Use it in your own scene

```sh
npm install three github:waji200/tiny-planet
```

```js
import { planet, describe } from 'tiny-planet'

const { group, facts, climate } = planet('Karachi')
scene.add(group)                                  // an ordinary THREE.Group
scene.background = new THREE.Color(climate.sky)
describe(facts)                                   // "12 mountains, 452 trees and 9 houses. 54% sea. ..."
```

`planet(name, { detail: 10 })` makes a lighter one for the background. `dispose(group)` frees it again. Names make good avatars: one planet for each user, nothing to store.

## How it works

1. The name becomes a number, and the number starts a row of dice that always fall the same way.
2. The dice pick a climate and shake up a field of noise. The noise lifts and lowers the corners of a ball.
3. The sea rises until it covers exactly the share that the dice asked for, so no planet is all water or all rock.
4. Trees grow in woods where it's green and not too steep. Houses go near the beach.
5. Everything is painted per triangle, without a single texture, so a whole planet is a handful of draw calls.

It's all in [`src/planet.js`](src/planet.js), with [`src/random.js`](src/random.js) for the dice. A test pins the planet called `waji200`, because a change that moves one tree would change every link that people have shared.

## Run it here

```sh
npm start
```

No build. three.js comes from a CDN.

MIT © Wajahat Baig
