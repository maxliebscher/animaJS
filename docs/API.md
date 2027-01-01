# animaJS API

[Open the lab](https://maxliebscher.github.io/animaJS/) · [Living habitats](WILDLIFE.md) · [All animals](https://maxliebscher.github.io/animaJS/?catalog&pause) · [Minimal scene](https://maxliebscher.github.io/animaJS/example.html)

[![A dragonfly, a bumblebee and a ground beetle](media/field.webp)](https://maxliebscher.github.io/animaJS/?camera=ride)

The [declarations](../src/index.d.ts) describe the core. It imports Three.js and has no dependency on the DOM, a renderer, a clock, a game or an asset server. [The optional loader](../src/loader.js) imports the Three.js [GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html). Use the host's own Three.js instance.

## Animal catalogue

`animalSpecies` contains 329 immutable records with `key`, `kind`, `name`, `latin`, `pack` and `motion`. `animalPacks` gives 55 display labels, `animalPackFiles(pack)` returns the near and far filenames, and `birdKeys` selects the 82 bird entries. `farmAnimalKeys` selects all 98 farm and companion entries, including the small mammals that frequent barns. Bird records also give `length`, `span` in metres, `beat` in display cycles per second, `profile`, `habitat` and the default `activity`. The 84-key `insectSpecies` table is retained for existing hosts. Use the animal table to include both glow-worms, the house mosquito and the plumed midge.

`animalLibrary(nearGltf, farGltf?)` and `loadAnimalWorld(nearUrl, farUrl?, manager?)` use the same validated format as the insect entry points below. `loadAnimalPack(baseFolder, pack, manager?)` resolves the pair for any of the 55 packs. Load one map per required pack and share its models. The 44 [additional packs](../assets/animals.json) cover these groups.

| Pack | Count | Motion |
| --- | ---: | --- |
| `litter` | 2 | A wingless female glow-worm raises its abdomen. An earthworm alternates extension and contraction along 24 sections. |
| `mammals` | 5 | European mole, common vole, common shrew, wood mouse and edible dormouse, with foot targets, pauses, head and tail motion |
| `amphibians` | 5 | Three leaping frogs with solved hind legs and two walking salamanders with flexible tails |
| `hedges`, `farmland`, `treetops`, `streets` | 32 | Garden, field, woodland and town birds |
| `raptors`, `riverside`, `waterbirds` | 24 | Raptors and owls, river birds and swimmers |
| `carnivores` | 2 | Domestic cat and red fox with articulated paws, spine, head, ears, jaw and tail |
| `woodlandEdge` | 4 | Squirrel, hedgehog, hare and rabbit with separate bounding and walking cycles |
| `reptiles` | 6 | Two walking lizards, the legless slow worm and three snakes with travelling bends |
| `freshwater` | 4 | Roach, three-spined stickleback, brown trout and European eel |
| `marine` | 5 | Atlantic herring and mackerel, Atlantic cod, European sea bass and common stingray |
| `coast` | 4 | Moon jellyfish, shore crab, common starfish and harbour seal |
| `gastropods` | 2 | Roman snail and red slug with rhythmic foot contraction and retractable feelers |
| `twilight` | 4 | Common house mosquito, plumed midge, male lesser glow-worm and common pipistrelle |
| `deer`, `boars`, `highlands` | 18 | Four-beat walks, grazing or rooting, trots, gallops and species-specific displays |
| `mustelids`, `predators` | 14 | Long-bodied bounds, pursuit, digging, pouncing and the bear's upright stance |
| `burrows`, `riverbank` | 10 | Hops, short steps and surface swimming |
| `gamebirds`, `poultry` | 14 | Walking, feeding, flushing and flock flight, with separate actions for chicks and waterfowl |
| `equines`, `cattle`, `flock` | 20 | Hoof contacts, body roll and family groups, including the mare and foal |
| `farmyard`, `companions`, `cats` | 15 | Pigs, rabbits, dogs, kittens and adult cat breeds |
| `paddock`, `dairy`, `pasture`, `smallholding` | 25 | Riding and working horses, cattle, sheep, goats, pigs and young stock |
| `workingDogs`, `barnCats` | 8 | Dogs, a puppy and three barn cat coats |
| `heritageDogs` | 3 | Airedale terrier, chow chow and Pomeranian in the type of about 1910 |
| `rabbitry`, `farmSmall` | 7 | Rabbits, mice, rats and a guinea pig |
| `farmWater`, `farmBirds` | 12 | Waterfowl, poultry, pigeon, quail and peafowl |

### Sample an animal

`makeAnimalMotion({ model, phase?, ...providers })` dispatches to the appropriate motion factory. Pass an elapsed time in seconds and optional world wind to the resulting function. Supply a separate sampler for each independent animal. Returned vectors, matrices and poses are reused. Pass the intact pose to `makeAnimalGroup(...).place(pose)`, including the `transforms` map. An array in that map places repeated parts. A null transform hides the part. Keep the same sampler when changing lenses or renderer.

| Model or activity | Required provider | Notes |
| --- | --- | --- |
| Original 84 | See [motion factories](#motion-factories) | The named insect factories are still available. |
| `litter`, `mammals`, `amphibians` | `ground` | A local surface with metre coordinates. A mammal can also follow `path(seconds, outVector2)`. |
| `carnivores`, `woodlandEdge`, `reptiles`, `gastropods` | `ground` | Use a continuous `path(seconds, outVector2)` for host-directed movement. |
| Managed mammals | `ground` | Choose a gait for the individual model. Use [the farm simulation](WILDLIFE.md#farm-life) to coordinate actors. |
| `freshwater`, `marine`, harbour seal | `water` | Coordinates follow the chart. The animals swim below it. |
| Moon jellyfish | `water` | The bell lifts on contraction and drifts during refill. |
| Shore crab, common starfish | `ground` | The crab plants eight walking legs. The starfish samples the host surface along five arms. |
| `twilight` | `ground` or `water` | The height reference and optional path follow the local surface. |
| Bird `flight` | `ground` | A smooth height reference, optional `path(seconds, outVector2)` and wind. The hand rotates about the moving wrist. |
| Bird `perch` | `perch(frame)` | A socket under the feet. An unavailable branch returns a null pose. |
| Bird `ground` | `ground` | The two feet follow local grade independently and keep the animated step height. |
| Bird `swim` | `water` | A moving surface. `pose.uv` gives chart coordinates for a host wake. |
| Bird `wade` | `water` | Add `bed` for shallow water with a known bottom. The body and feet then follow the bed independently of waves. |

Supply `bed` as a surface using the same metre coordinates as `water`, for example `makeAnimalMotion({ model: heron, activity: 'wade', water, bed })`. Without it, waders retain their water-relative depth even when `ground` is also present. The host chooses a walking patch with a smooth bed and appropriate depth. Foot support samples the terrain under each toe and adjusts leg reach. It does not choose routes or prevent sliding along the surface.

Adult birds support `flight` and the activity named by their `habitat`. The magpie and the starling also walk with `ground`. Chicks, turkey poults and guineafowl keets stay on foot. Ducklings and goslings walk and swim. The five hatchlings cannot fly. Omit `activity` for the default. The lab's **Flock** places 18 independent flight samplers under a shared heading. A game can supply its own flock paths. Swimming and flying are separate poses. The swan has a continuous flight profile and a curved display neck with a shared breast ring in water. These activity selectors do not interpolate take-off and landing. An adult sampler on the ground, a perch or the water accepts `gait: 'flight'` or a gamebird's `gait: 'flush'` for a single frame. A bird without a `ground` or `water` surface stays where it is. The lab's ripples, perches, glowing halo and close-up lighting are optional host effects.

`makeAnimalView` and `makeAnimalGroup` follow the [camera pass](#submit-a-camera-pass) below. Use a longer `maxDistance` and fewer `nearSpans` for birds than for insects. The lab uses 120 m and six spans for birds. The host can cull whole cells before evaluating poses. Keep population updates independent of the camera.

### River and sea motion

For `brown-trout`, `european-eel`, the five `marine` species and `harbour-seal`, `current: {x, z}` is the velocity of the water in chart metres per second. The animal faces its direction of travel relative to that flow. A trout without a path holds its station, darts upstream and returns. Its default current travels towards negative X at 2.36 body lengths per second. The other swimmers default to still water and a curved route.

```js
const trout = makeAnimalMotion({
  model: freshwater.get('brown-trout'), water, bed,
  current: { x: -0.75, z: 0 }, depth: 0.4,
})
const pose = trout({ seconds: 2.7 })
```

`depth` specifies the centre's nominal distance below the water chart. The sampler reserves 0.55 body lengths above the centre and, with `bed`, below it. It returns `null` at a station too shallow for that margin. Both charts share a coordinate system. Choose a continuous route with clearance for the whole animal between samples. A `path(seconds, outVector2)` overrides the default route. Supply positions on both sides of each sample time, including before zero. The same path convention directs the jellyfish, crab and starfish. For a crab following a curved path, pass cumulative travel in metres as `frame.pathDistance`. Its heading faces across the path. On a rock, give the starfish a continuous local `ground` chart.

The normal animal group uses the full joint pose. For many copies of these eleven species, `makeAnimalGroup(parent, model, capacity, { instanced: true })` samples the rig once at setup. `place` uses each pose's `cycle`, amplitude and root orientation. This gives one draw per occupied resolution with a limit of 8,192 copies. Use the full joint pose for individual blinks, turn-dependent bends and exact contact with uneven ground. Translucent copies in an instanced draw share submission order.

### Fish schools

`makeFishSchool` accepts `atlantic-herring` or `atlantic-mackerel`. The host supplies a scene parent, one loaded model, a water volume and any moving obstacles. Positions and radii are world metres. Y is up. A heading of zero points along +X and a positive quarter turn points along +Z.

```js
import { makeAnimalView, makeFishSchool, disposeAnimalLibrary } from 'animajs'
import { loadAnimalPack } from 'animajs/loader'

const marine = await loadAnimalPack('./assets/', 'marine')
const school = makeFishSchool(scene, marine.get('atlantic-herring'), {
  count: 2000, seed: 73, tick: 1 / 30,
  bounds: { minX: -20, maxX: 20, minY: -12, maxY: 0, minZ: -12, maxZ: 12 },
  origin: { x: -4, y: -6, z: 0 },
  groundAt: (x, z, radius) => -10 + 0.05 * (x + radius),
  surfaceAt: () => 0,
})
const view = makeAnimalView({ maxDistance: 90, nearSpans: 5 })
const environment = {
  obstacles: [{ x: 2, y: -6, z: -1, radius: 0.64 }],
  predator: { x: 0, y: -6, z: -3, radius: 0.47 },
}
function update(deltaSeconds, predatorZ) {
  environment.predator.z = predatorZ
  school.step(deltaSeconds, environment)
  view.update(camera)
  return school.submit(view)
}
function release() {
  school.dispose()
  disposeAnimalLibrary(marine)
}
```

- `bounds` stays fixed. `origin` defaults to its centre. Optional `groundAt(x, z, radius, seconds)` and `surfaceAt(x, z, radius, seconds)` return the highest bed and lowest surface over the entire requested disk. They must return finite heights. For a heightfield, include every intersecting cell. The example uses the uphill edge of a plane.
- The solver reserves 0.56 lengths around each fish and queries a disk covering the move from one tick to the next. A wider disk, with a radius of 2.42 lengths, lets fish anticipate ledges. At a boundary, sample only the part inside the volume. Supply conservative extrema over the tick interval for moving surfaces. A fully blocked station is omitted until it can be occupied again. Initial placement throws if the requested population cannot be seeded with clearance.
- `count` is an integer from 1 to 8,192. The default integer seed is 1. The default tick is 1/30 s and the maximum is 1/20 s. `step` takes elapsed time, carries the fractional remainder and returns the number of ticks advanced. For repeatable motion, supply the same seed, tick and inputs at every tick. Values passed in a single call apply to all its ticks. Reuse the environment record. Set `predator` to `null` to clear it. An optional `heading` steers the group.
- `submit(view)` updates the visible instances and returns reused counts, including `near`, `far`, `triangles` and `calls`. With no view it selects the distant mesh when available. A [far-only model](#load-just-the-distant-models) skips near-mesh setup. Simulation continues independently of the camera. `center`, `state` and `stats` are borrowed values. Treat them as read-only and use `state.valid` to test occupancy.
- Dispose the school before releasing its library. See [measurements](VALIDATION.md#river-and-sea) and [motion sources](MOTION.md#river-and-sea).

### Glow-worms

The `litter` pack contains `glow-worm`, the wingless female of the common glow-worm. The `twilight` pack contains `lesser-glow-worm`, the flying male of a different species. Supply `hour`, `sunset`, `sunrise`, `artificialLight` and `weather` in the motion frame to control their signals. With no hour, both samplers show a display by default. A host can read `pose.glow` from 0 to 1 and attach a halo to `pose.transforms.lantern` in model space. The male also accepts `wingOpen` from 0 to 1. Its wingbeats are slowed in the lab.

### Cat and fox motion

The `carnivores` pack supports `walk`, `stalk`, `trot`, `run`, `jump`, `pounce`, `sit`, `groom`, `sleep`, `rise` and `idle`. Pass the activity when creating the sampler or supply `gait` per sample. The four moving cycles have different phase offsets, support intervals and paw clearance. A joint chain follows the shoulders and hips. The jump includes a crouch, push, ballistic flight, front paw contact and hind paw recovery. See the [movement references](../THIRD_PARTY.md#motion-references).

```js
import { makeAnimalMotion, makeSurface } from 'animajs'
import { loadAnimalPack } from 'animajs/loader'

const pair = await loadAnimalPack('/animals', 'carnivores')
const walk = makeAnimalMotion({
  model: pair.get('domestic-cat'), ground: makeSurface(), activity: 'walk',
  path: (seconds, out) => out.set(0.53 * seconds, 0)
})
const pose = walk({ seconds: 0.45 })
```

Use local metres in the two coordinates of `path`. The sampler reads neighbouring timestamps, including before zero, to place the feet. Use `pounce` or `gait: 'jump', actionStyle: 'pounce'` for a [fox mouse dive](https://maxliebscher.github.io/animaJS/?species=red-fox&activity=pounce) or feline hunting spring. The default `jump` clears a gap or hurdle. A host that already integrates a pounce can pass `jumpPhase` (0 at takeoff, 1 at landing) and a positive `jumpSeconds` for the airborne interval. The sampler supplies the vertical arc. The [simulation adapter](WILDLIFE.md#render-a-tile) handles this integration and blends changes of gait. See [the jump](https://maxliebscher.github.io/animaJS/?species=domestic-cat&activity=jump&t=0.52) or [a live stalk](https://maxliebscher.github.io/animaJS/?living=cat).

### Herds and hoof motion

Load `equines` for `horse` and `foal` or `cattle` for `cow` and `calf`. Use the same sampler with `activity: 'walk'`, `'trot'`, `'gallop'`, `'jump'`, `'graze'`, `'alert'`, `'idle'` or `'rest'`. Riding horses can also canter. The [lab action lists](https://github.com/maxliebscher/animaJS/blob/main/example/activities.js) and [motion notes](MOTION.md) describe the choices for other animals. In the lab, append `&contacts=1` to inspect toe planting and the moving skeleton.

The [wildlife layer](WILDLIFE.md#render-a-tile) coordinates family movement, scales the contact frame as young grow and blends transitions between gaits. Direct samplers are seekable. A host that needs smooth switches can use the layer or provide its own transition policy.

### Red stag at the water

The optional `animajs/stag` entry builds one adult `red-stag` in metres. Run `npm run dev` and open [the river study](../example/stag.html) to scrub the shot. Use `WebGPURenderer` for both WebGPU and its WebGL 2 fallback. The coat, wet hair and drops share the same TSL implementation on both backends.

```js
import { makeSurface } from 'animajs'
import { makeRedStag, drinkingDuration } from 'animajs/stag'

const ground = makeSurface({ height: (x, z) => 0.012 * Math.sin(4 * x + z) })
const stag = makeRedStag({ ground, waterHeight: -0.035 })
scene.add(stag.root)
const controls = { headYaw: 0.08, leftEar: -0.16, gazePitch: 0.03 }

function frame(seconds, distance) {
  stag.setLevel(distance < 4 ? 0 : distance < 7 ? 1 : 2)
  const pose = stag.drinking(Math.min(seconds, drinkingDuration), controls)
  return pose.muzzle
}

// After the shot
stag.dispose()
```

`drinking(seconds, controls?)` samples absolute time, clamped to 0–18 seconds. The stag drinks for three seconds, raises its head, looks up, steps back at 7.5 seconds and turns along the bank. Use `makeStagMotion(options)` for the same sampler without meshes. Each call overwrites the borrowed pose. Copy vectors you need to keep. Optional offsets `headYaw`, `headPitch`, `leftEar`, `rightEar`, `gazeYaw` and `gazePitch` are in radians. Positive yaw turns towards local +Z.

The static ground starts at the centre of the stance. The stag faces local +X, drinks near (0.98, 0) in the XZ plane and leaves along +Z. Set the horizontal water plane close to hoof height. The neck compensates for up to 11 cm of height difference. The host supplies the river and bank. The stag owns the falling water. The returned `paws` list gives contact positions and normals in world coordinates, ordered left fore, right fore, left hind and right hind.

Levels 0, 1 and 2 share a skeleton and material. Each level reports `triangles` and `bytes` for its indexed geometry. Pass `far: models.get('red-deer')` from the paired deer pack or its far-only file for level 3. That level borrows the existing geometry. Release the catalogue after the stag. Existing `red-deer` herds use their usual motion and materials.

| Level | Study distance | Triangles with hair | Vertex and index bytes |
| --- | --- | ---: | ---: |
| 0 | 2.5 m | 119,589 | 10,515,288 |
| 1 | 5 m | 21,443 | 1,442,778 |
| 2 | 8 m | 6,388 | 375,768 |
| 3 | Distant herd | 2,154 | 87,144 borrowed |

With flat ground and default controls at 4.8 s, the withers stand 1.313 m high. The straight line from the nose pad to the withers measures 1.004 m. The neck rises 48.7° from the centre of its base to the poll. The last two matrices in the 64-matrix skin palette turn the irises around their gaze axes to keep the pupils level as the head dips.

The autumn coat combines directional, mip-filtered fibres with short guard hairs and longer locks. Use antialiasing for coverage at the split ends. A directional light behind the stag brings out the warm hairline and shines through the thin parts of the ears. The free hairs receive shadows from the solid mesh and the scene. They are excluded from the shadow map so that adjacent locks cannot stamp opaque shadows on each other.

The three skins stay resident while the stag is in use. The table excludes the shared coat textures, joint palette and a separate instanced draw for drops. Six beads run along the lower jaw at irregular intervals. Each one leaves with the velocity of its contact point. The clip reconstructs this velocity when you seek, with up to three drops visible at a time in the study. The wet hair gradually dries as the animal turns.

The [adult male measurements in tables 2–4](https://flore.unifi.it/retrieve/handle/2158/1045266/176776/Body%20measurements%20from%20selective%20hunting%20biometric%20features%20of%20red%20deer%20Cervus%20elaphus%20from%20Northern%20Apennine%20Italy.pdf#page=6) informed the body, head and antler proportions. The [forefoot dimensions](https://bds.org.uk/information-advice/about-deer/deer-species/red-deer/) informed the cloven hoof. The pose uses the library's cervid walk timing and a procedural four-leg solve.

### Farm actions

Use `roll` for equines, `wallow` for domestic pigs and `ruminate` for ruminants. Hoofed livestock, equines, pigs, wild boar and deer also support `rise`, a 16 second study of lying down and getting up. The Border Collie supports the low `herd` stance. A [drive order](WILDLIFE.md#drive-a-flock) controls where the dog actually runs. Dogs can also `bark`. Try `dust-bathe` on a hen and `display` on `indian-peacock`. Farm waterfowl accept `walk` on a ground surface and `swim` on a water surface.

The motion frame can include `actionTime` in seconds from the start of a gesture. Use it when several animals share one world clock. Baths last 16 seconds for hoofed animals and 12 seconds for poultry. A display cycle lasts 12 seconds. The wildlife layer supplies local timing, early exits and the transition between walking and swimming. It also coordinates nursing, which requires a pair of actors.

### Optional textured models

`animajs/loader` exports `sculptKeys` and `loadAnimalSculpt(baseFolder, key, manager?)`. The [twelve replacements](https://github.com/maxliebscher/animaJS/tree/main/extras/sculpts) live separately from `assets/`. Host the desired GLBs in your own public folder. One request returns a one-entry library with both levels. The high-resolution material uses the embedded base colour. The distant surface uses vertex colours.

```js
import { loadAnimalSculpt } from 'animajs/loader'
import { addCloseDetail } from 'animajs/detail'

const library = await loadAnimalSculpt('/sculpts', 'horse')
const horse = addCloseDetail(library.get('horse'))
```

Pass `horse` to `makeAnimalMotion` and `makeAnimalGroup` as usual. The [lab comparison](https://maxliebscher.github.io/animaJS/?species=horse&activity=walk&sculpt=1&detail=close) switches with **M**. Keep the two original libraries alive when combining models from different owners. Dispose the groups before disposing the source libraries.

### Optional close detail

```js
import { addCloseDetail } from 'animajs/detail'
import { makeAnimalGroup, makeAnimalView } from 'animajs'

const cat = addCloseDetail(pair.get('domestic-cat'), { density: 1 })
const cats = makeAnimalGroup(scene, cat, 4, { batchFar: true })
const view = makeAnimalView({ closeSpans: 3.65, nearSpans: 19, maxDistance: 60 })
```

Call `addCloseDetail` once **before** creating any groups for that model. It returns the model, with a generated close level on supported bird and mammal rigs. Repeating the call reuses it. A distant-only model or a model of another kind is unchanged. Density is a multiplier in (0, 2]. The fibre and feather triangles share their base geometry's draw, including joint weights where needed. Generate this level only for animals likely to approach the camera. Release it with the original library.

With paired files, the view switches to the far level beyond `nearSpans × model.span`. Inside `closeSpans × model.span` it uses the optional close level if present. Set `closeSpans: 0` to disable it. `stats.close` is part of `stats.near`, so `near + far === visible`. The base domestic cat uses 1,848 triangles at distance, 42,023 at standard detail or 53,563 with the full coat. Its optional sculpt uses 2,260, 32,758 and 44,298 respectively. Each uses one draw for an individual. Compare [automatic](https://maxliebscher.github.io/animaJS/?species=domestic-cat&activity=walk&panel), [standard](https://maxliebscher.github.io/animaJS/?species=domestic-cat&activity=walk&detail=standard&panel) and [far](https://maxliebscher.github.io/animaJS/?species=domestic-cat&activity=walk&detail=far&panel) in the lab.

### Harness for horses and donkeys

```js
import { addHarness, disposeHarness } from 'animajs/harness'

const cabHorse = addHarness(models.get('horse'), { set: 'shafts', reinEnd: [-1.6, 0.9, 0.12] })
const horses = makeAnimalGroup(scene, cabHorse, 6)
```

`addHarness` returns a copy of the model that wears tack. The original stays bare, so one herd can hold both. Every strap is fitted to the slices of the coat it lies on. The same recipe suits all keys in `harnessKeys`: `horse`, `grey-horse`, `draft-horse`, `pony`, `donkey`, `haflinger`, `friesian` and `mule`. The straps join the coat geometry and follow its joints through every activity, without another draw.

| `set` | Parts |
| --- | --- |
| `halter` | Headcollar |
| `bridle` | Bridle with bit rings and blinkers |
| `shafts` | Bridle, collar with hames, saddle with shaft loops, breeching, traces and reins for a single horse |
| `pole` | Bridle, collar, girth, traces and reins for a pair at a pole |

Pass a list such as `['bridle', 'collar']` for another combination. `traceEnd` and `reinEnd` say where the traces and reins stop, as forward, up and half their distance in metres of model space. There the ground lies at `model.foot`, below the origin. Two points instead of one set each side by itself, first −Z, then +Z. `leather`, `metal`, `pad` and `wood` take colours, `blinkers: false` leaves out the plates beside the eyes. Fitting takes about half a second for a full set, so prepare a model once while loading. If you want close detail too, call `addCloseDetail` first. Dispose the groups, then `disposeHarness(cabHorse)`, then the library. The textured horse sculpt cannot wear a harness yet. The collar is stiff, so a deeply lowered neck can pass through it.

A pair stands left and right of the pole, so each horse needs its own copy. Take the hooks, the seat and the tip of the pole from the vehicle and subtract the place of the horse:

```js
const horse = models.get('horse')
const beside = side => ([forward, up, across]) => [forward - 3.4, up + horse.foot, across - side * 0.45]
const [left, right] = [-1, 1].map(side => {
  const from = beside(side)
  return addHarness(horse, {
    set: 'pole', swingletree: true, poleEnd: from([3.96, 0.96, 0]),
    traceEnd: [from([1.98, 0.74, side < 0 ? -0.66 : 0.08]), from([1.98, 0.74, side < 0 ? -0.08 : 0.66])],
    reinEnd: [from([1.7, 1.75, side * 0.1 - 0.04]), from([1.7, 1.75, side * 0.1 + 0.04])],
  })
})
```

`swingletree` joins the ends of the traces with a bar. Leave it out if they hook straight on the vehicle. `poleEnd` draws the strap from the collar to the pole.

Run `npm run dev` and open `/example/harness.html` to walk through the breeds, sets and gaits. The set `pair` shows two horses at a pole.

### Other coats for cattle

```js
import { repaintCoat, disposeCoat } from 'animajs/coat'

const redHill = repaintCoat(models.get('brown-swiss'), 'red-hill')
const herd = makeAnimalGroup(scene, redHill, 12)
```

Many regional and historic breeds differ from a modelled breed in little more than the coat. `repaintCoat` returns a copy in other colours and leaves the original alone. Horns, eyes and claws keep their colour, and the light and dark parts of the coat stay where they are, including the patches of pied breeds. It suits all keys in `coatKeys`. The ready-made coats in `coatTones` are `red-hill`, `red-pied`, `yellow`, `dun-grey`, `steppe-grey` and `black`. They are colour sketches, not breed standards. Pass `{ main, dark, light, muzzle, quarters }` for your own, where only `main` is required. `quarters` darkens neck, shoulders and thighs. Choose the base for its build and horns: `brown-swiss` has short horns, `limousin` has none.

The copy shares the material and joints of the original and adds no draw. If you want close detail too, call `addCloseDetail` first. Dispose the groups, then `disposeCoat(redHill)`, then the library. The textured sculpts cannot be repainted yet.

Run `npm run dev` and open `/example/coat.html` to compare breeds and coats.

### Horns for polled cattle

```js
import { addHorns, disposeHorns } from 'animajs/horns'

const steppe = repaintCoat(models.get('limousin'), 'steppe-grey')
const greyCow = addHorns(steppe, { shape: 'lyre', length: 0.72 })
```

`addHorns` returns a copy of polled cattle with horns of the given `length` in metres. Shapes are `lyre`, `crescent` and `short`, or your own points per metre of horn: forward, up, outward. `radius`, `colour` and `tip` are optional. It suits all keys in `hornKeys`: `cow`, `angus`, `galloway` and `limousin`. The horns join the coat geometry and follow the head, without another draw. Repaint the coat first or afterwards, the horns keep their colour. Each step makes its own copy of the geometry, so release the steppe coat with `disposeCoat` once the horned copy exists, and that one with `disposeHorns` after its groups.

`/example/horns.html` shows a small herd.

### Load just the distant models

For a flock that stays in the distance, request only the file returned by `animalPackFiles(pack).far`. The farmland file is 398,196 bytes. The paired files are 7,952,872 bytes. The GLB records its own level. Loading it alone skips the high-detail slots, uses the distant legs where applicable and reports each submission in `stats.far`, even when the camera is close.

```js
import { animalPackFiles, makeAnimalGroup, makeAnimalMotion } from 'animajs'
import { loadAnimalWorld } from 'animajs/loader'

const distant = await loadAnimalWorld('./assets/' + animalPackFiles('farmland').far)
const model = distant.get('starling')
const flock = makeAnimalGroup(scene, model, 18, { batchFar: true })
// Provide one surface per path or a common surface and a path per bird.
const fly = paths.map((path, i) => makeAnimalMotion({
  model, activity: 'flight', ground, path, phase: i * 0.47,
}))

function placeFlock(seconds, view) {
  flock.reset(view)
  for (const sample of fly) flock.place(sample({ seconds }))
  return flock.finish()
}
```

Here `paths` contains 18 functions with the [bird path signature](#sample-an-animal). A host can also pass its single preloaded GLTF to `animalLibrary`. A single level stays fixed. Use both files from the start for animals the camera will approach, or replace the group with a paired one at a tile change. Dispose the old group before releasing its library.

### Pack your own selection

A town or a farmyard rarely needs a whole pack. `tools/pick.mjs` copies chosen animals from any packs into one near and one far file, unchanged.

```sh
node tools/pick.mjs ./public town horse farm-dog hen feral-pigeon
```

```js
const town = await loadAnimalWorld('/town.glb', '/town-far.glb')
```

### Reduce distant draws

`makeAnimalGroup(parent, model, capacity, { batchFar: true })` optionally combines compatible distant opaque parts with the same standard material. Each slot is a rigid bone using the original placement matrix. Its index range follows the active part counts. Close meshes, transparent parts, the swan's display neck and mantle, and folding webbed feet keep their instanced draws. A combined mesh needs additional storage proportional to the requested capacity. Groups fall back to instancing above 65,534 vertices or 240 joints per material, and for materials with fewer than three eligible parts. Keep the default for dense single-species colonies until measured. See [WebGPU measurements](VALIDATION.md#distant-draws).

Distant weighted skins can also share a draw. The group allocates a block on demand, with up to 16 animals, 240 joints and 65,534 vertices per block. Each animal still has its own pose. A partial block draws only its occupied indices. The close and standard skins each use one draw per visible animal.

## Choose a site

The [optional ecology module](../src/ecology.js) imports no renderer or GLB loader. Query it when streaming a tile, when conditions change or at scheduled activity boundaries. The 276 keys in `regionalAnimalKeys` have explicit presets in `habitatRules`. Other keys stay available in the manual catalogue.

```js
import { animalSpecies } from 'animajs'
import { animalActivity, selectAnimals } from 'animajs/ecology'

const site = {
  biome: 'meadow', month: 7, hour: 22.5, sunrise: 5.5, sunset: 21,
  weather: 'cloud', moisture: 0.8, cover: 0.55,
  flowers: true, nearWater: true, artificialLight: false,
}
const candidates = selectAnimals(site)
const packs = new Set(candidates.map(key => animalSpecies[key].pack))
const { active, reason, layer } = animalActivity('glow-worm', site)
```

`biomes` includes `meadow`, `garden`, `hedgerow`, `farmland`, `woodland`, `pond`, `river`, `town`, `alpine` and `sea`. The site needs a biome. Local time defaults to 14 h, sunrise to 6 h and sunset to 19 h. A month from 1 to 12 overrides `season`. The presets use representative months 5, 7, 9 and 1 for spring, summer, autumn and winter. Weather accepts `sun`, `cloud` or `rain`. The defaults are summer and sun.

Normalized soil moisture and plant cover range from 0 to 1. Omitted values follow weather and biome. Water defaults to present for pond, river and sea sites. Set `nearWater` explicitly for a meadow with a ditch or a temporarily dry bank. Flower patches default to available and artificial light defaults to off. `flowers` describes a whole patch. Harvesting one bloom is handled by the individual socket below.

Use the returned `layer` to find a surface or socket. For example, give an earthworm a soil patch, a dormouse a branch and a swallow a clear air corridor. The host chooses coordinates, density, occupancy and local distribution. An inactive result gives a short English `reason`. The [regional notes](REGIONS.md) explain the seasonal and geographic assumptions.

For a live population, use [`createWildlife` and `makeWildlifeLayer`](WILDLIFE.md). They handle target selection, cover, interruptions, breeding, movement and the visible poses. The sampler below is useful for a fixed, seekable comparison.

## Pair a predator and prey

`makeVoleHunt` samples one encounter independently of the renderer. It supports `kestrel`, `buzzard` and `barn-owl`. Keep the same vole in the same group throughout. The host owns prey selection, reservation, consequences and any later respawn.

```js
import { makeSurface } from 'animajs'
import { loadAnimalPack } from 'animajs/loader'
import { makeVoleHunt } from 'animajs/hunt'

const [birds, mammals] = await Promise.all([
  loadAnimalPack('./assets', 'raptors'),
  loadAnimalPack('./assets', 'mammals'),
])
const hunt = makeVoleHunt({
  predator: birds.get('kestrel'),
  vole: mammals.get('common-vole'),
  ground: makeSurface(),
  site: { biome: 'meadow', month: 7, hour: 14, cover: 0.25 },
})
const encounter = hunt({ seconds: 6.4 })
// After resetting both groups, place encounter.predator and encounter.prey.
```

The result contains `state`, `caught`, `strikeTime`, `grip`, `contact`, `missDistance` and both poses. The predator brakes into the catch, compresses its legs, starts the downstroke and accelerates into a banked turn. The local study starts with a patrol. A sighting at 2.2 s can lead to hovering or gliding, a dive, a reach and either a carry or a miss. The aim locks at 5.64 s. The actual position is checked at 6 s within a 0.027 m reach. A successful strike binds the vole's back to the midpoint between the feet. High cover causes the default trail to turn late. A custom `preyPath(seconds, outVector2)` writes ground coordinates in metres. `available(seconds)` controls whether the host permits a sighting and catch.

Make the path, availability and ground sampler deterministic and defined around the requested time. The sampler revisits earlier instants and estimates velocities with adjacent samples. When replaying or skipping frames, handle a catch once per encounter in the host. A site is evaluated at construction. Create a new encounter if the site changes. Only the lab loops it after 16 seconds. `makeKestrelHunt({ kestrel, ... })` is a convenience wrapper.

## Load a catalogue

```js
import { insectLibrary, makeInsectView, makeInsectGroup } from 'animajs'

const models = insectLibrary(nearGltf, farGltf)
const dragonflies = makeInsectGroup(scene, models.get('dragonfly'), 8)
const view = makeInsectView({ nearSpans: 19, maxDistance: 12 })
```

Pass complete GLTF results. `insectLibrary(gltf, distant?)` reads every entry of `gltf.scenes`. It returns a `Map<string, InsectModel>`. Each scene needs its exported `key`, `span`, `foot` and direct child meshes with named `part` metadata. Positions are local hinge origins. Wing sides must be ±1. The optional second file must match the keys, scales, foot heights, part names, sides, roles, rows and pivots. Mismatches throw. When loading one GLB, the scene keeps its baked level at every distance.

`loadInsectWorld(url, distantUrl?, manager?)` returns a promise for the same map. It accepts a string or URL for each GLB and an optional Three.js loading manager. Use `null` for the second argument when passing a manager and a single file. Copy both files and [their full notice](../assets/credits/InsectWorld.txt) to the host's static asset directory. Point the loader at the resulting URLs.

The [installation guide](../README.md#quick-start) uses the package exports `animajs`, `animajs/loader`, `animajs/ecology`, `animajs/hunt` and `animajs/assets/*`. Serve the model files from a public asset folder. In a source checkout, use the corresponding relative paths under `src/`.

### Select a pack

`insectSpecies` is a read-only table indexed by model key. Each record contains `key`, `name`, `latin`, `pack` and `motion`. The table can be read without loading any meshes. `insectPacks` maps each pack key to its display name. `packFiles(pack)` returns `{ near, far }` filenames and rejects unknown keys. `loadInsectPack(baseFolder, pack, manager?)` loads both GLBs. Pass a folder URL without query parameters. For signed URLs or other layouts pass two explicit URLs to `loadInsectWorld`.

| Pack | Count | Examples |
| --- | ---: | --- |
| `core` | 8 | Dragonfly, bumblebee, ground beetle, damselfly, hoverfly, hawk-moth, whirligig and caddisfly |
| `meadow` | 8 | Honey bee, seven-spot ladybird, monarch |
| `grass` | 8 | Locust, mantis, treehopper |
| `pond` | 8 | Water strider, diving beetle, crane fly |
| `woodland` | 8 | Stag beetle, cicada, ichneumon wasp |
| `floor` | 8 | Carpenter ant, tiger beetle, mole cricket |
| `garden` | 8 | Firefly, weevil, click beetle |
| `tropics` | 4 | Hercules beetle, orchid mantis |
| `shelter` | 3 | Termite soldier, house fly, German cockroach |
| `butterflies` | 12 | European peacock, red admiral, Old World swallowtail |
| `lowlands` | 9 | European stag beetle, firebug, pond skater |

These are units of loading. The frozen array `centralEuropeanKeys` lists the 31 [regional candidates](REGIONS.md) without importing any geometry. Choose the habitat and season in the host. Cache one map per loaded pack and share its models across groups. An application can prefetch the next pack before switching areas.

## Submit a camera pass

```js
function renderPass(camera, visibleActors, seconds, wind) {
  view.update(camera)
  dragonflies.reset(view)
  for (const actor of visibleActors) {
    dragonflies.place(actor.motion({ seconds, wind }))
  }
  const stats = dragonflies.finish()
  renderer.render(scene, camera)
  return { ...stats }
}
```

1. Set the camera's projection and transform first. For native WebGPU set `camera.coordinateSystem` to `WebGPUCoordinateSystem` before the first visibility update and refresh its projection.
2. Call `view.update(camera)` once per camera pass. Set `view.planet = { center, radius }` for an opaque sphere. Choose a radius that stays inside all visible relief. Use `null` on a flat map. The test uses a camera-to-bound segment, the view frustum and the range limit. The group inflates the bound by the contact offset.
3. Call `group.reset(view)` once per species, even if a species was active last frame and is now inactive. `reset()` without a view delegates all culling to the caller and uses near meshes.
4. Call `place(pose)` for each candidate. A missing pose or `visible: false` skips the candidate. A culled pose consumes no capacity. Visible overflow throws. The return value is the current body origin or `null`. Copy the vector if needed after the next placement.
5. Call `finish()` once, then render. Read `visible`, `near`, `far`, `culled`, `triangles` and `calls`. The statistics object is reused. Counts describe submitted instances after library culling and before the depth test. Shadows, the lab's water wake, overlays and host passes are separate. No populated mesh means zero draws.

Each occupied part and detail level uses one [InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html). `nearSpans` is a distance in multiples of the model's exported reference span. At 19 spans a 25 mm bee switches detail beyond 475 mm. Both levels have the same physical size and use the same wing phase. A parent near the active patch preserves local float precision in large worlds. Update it before `reset`. Instances use the inverse parent transform and reject mirrored or singular parents.

For large maps, call `view.visible(patchCentre, patchRadius)` before evaluating the motions in each patch. Include the longest excursion and the model radius in that bound. After culling, finish each previously active batch with zero placements to clear its instances. Keep elapsed time in the host clock so reappearing actors resume at the correct phase. Preload the relevant packs and warm the visible materials before timing a populated scene.

## Coordinate system and direct placement

All distances are metres, times are simulation seconds, angles are radians and wind is a world-space velocity in metres per second. Local +X is forward, +Y is up and +Z is forward crossed with up. Supply a nonzero normal. The basis projects the intended heading onto its tangent plane. A parallel heading gets a stable fallback axis.

| Pose field | Meaning |
| --- | --- |
| `position`, `up`, `forward` | World vectors. Position is the body origin unless a contact is supplied. |
| `contact` | Optional body-local point that must land at `position` after pitch and bank. |
| `seconds`, `phase` | Absolute time and per-animal phase offset. Both default to zero. |
| `flight` | Wing opening and stroke weight from 0 to 1. Defaults to 1. |
| `pitch`, `bank` | Applied around the local side and then the forward axis. |
| `stride` | Travel in metres for the exported leg rows. Articulated beetle feet override the rows. |
| `feet` | World targets with normals. The core ground beetle expects front, middle, rear order, −Z then +Z. Field models follow the order of `model.feet`. |
| `probe` | Optional near mouthpart extension. Zero folds it under the head and one reaches the flower plane. |
| `action` | Optional English label for the detailed movement. Use `state` for the general motion phase. |
| `visible` | Optional host visibility decision. |

The positional form remains available for a host that already computes movement.

```js
group.place(position, up, forward, seconds, phase, flight, stride, bank, pitch, contact)
```

A sampler returns a reused pose. Consume it before the next call or clone the vectors you need. Use one sampler per animal, including when several animals share one instanced group. For multiple cameras, sample once and submit the same poses in each pass.

## Surface and socket providers

`makeFrame()` allocates a world-space frame with `position`, `up`, `forward` and `across`. `makeSurface(options)` constructs a tangent chart. It accepts `origin`, `up`, `forward`, `radius`, `height(x, z, seconds)` and a finite-difference step `epsilon`, default 0.00015 m. The default plane is y = 0. With a finite radius, the origin is a point on the base sphere. Its centre is `origin − up × radius` with a unit up vector. Local x and z are tangent-plane coordinates. They are projected radially, so use multiple local patches over long distances.

```js
import { makeSurface, makeGroundBeetle, makeBumblebee } from 'animajs'

const ground = makeSurface({
  origin: bankPosition, up: bankNormal, forward: bankHeading,
  height: (x, z, seconds) => 0.001 * Math.sin(95 * x + 24 * z + seconds),
})
const walk = makeGroundBeetle({ ground })
const home = ground.sample(0.1, 0, 0)
const visit = makeBumblebee({
  model: models.get('bumblebee'), home,
  flower: frame => plant.harvested ? null : plant.socket,
})
```

`surface.point(x, z, seconds, out)` writes a world position. `surface.sample(x, z, seconds, out?)` writes and returns a frame. A custom terrain or water adapter only needs `sample(x, z, seconds, out)`. Fill all four vectors of `out`. Keep a consistent tangent direction between frames. Use the same height or struck render triangle for both the terrain and the contacts.

Update a flower or reed before sampling its visitor. The socket origin is the contact surface, with a unit normal and two orthogonal unit tangents. The bee needs a supporting patch about 12.4 mm across. Its six static pads share one plane. On a curved flower provide a small tangent patch. The lab's moving flower uses its rendered head transform. Return `null` after harvest. A visitor leaves from the last world pose and approaches again after restoration. Call `visit.reset()` on a discontinuous forward seek if event history must be discarded. A backwards time jump also clears this history.

## Motion factories

Call each returned function with `{ seconds, wind?, hour?, season?, weather? }`. The clock comes from the host. A pause can simply stop time and skip rendering until something else changes. Every factory accepts an optional `phase`. Path callbacks fill the supplied `Vector2` in local chart coordinates and must support samples just before and after the current time, including negative values at start.

| Factory | Required inputs | Defaults and behaviour |
| --- | --- | --- |
| `makeDragonfly` | `water` | Mean water chart, 0.94 × 0.32 m patrol, 0.16 m clearance, 5.6 s period. Override `length`, `width`, `clearance`, `period` or `path(t, out)`. Smoothed water normals keep short ripples out of the roll calculation. |
| `makeBumblebee` | `model, flower, home` | 8 s `period`. Approach, touchdown, wing braking, restart and lift. `landed` reports physical contact. |
| `makeGroundBeetle` | `ground` | `frequency` 3.45 cycles/s, `duty` 0.61, `lift` 2.25 mm, `height` 10.5 mm. Supply `path(t, out)` for another route. Each foot locks to a chart point during stance. The hip, knee and ankle solve to the sampled toe position. Extreme slopes may stretch the segments to maintain contact. |
| `makeDamselfly` | `model, perch` | Short excursion and longitudinal rest. Default `period` 7.6 s. A missing perch returns `null`. |
| `makeCaddisfly` | `model, perch` | Independent wing roof at rest. Same inputs as the damselfly. The lab chooses a 6.6 s period and evening light. |
| `makeHoverfly` | `model, flower, home` | 6.8 s `period`. Holds above the target with brief lateral darts. |
| `makeHawkMoth` | `model, flower, home` | 6.8 s `period`. Docks the local proboscis tip and rotates the body around it. |
| `makeWhirligig` | `model, water` | Use the instantaneous water chart. `radius` 0.049 m and `period` 3.25 s. `uv` gives chart coordinates for a host wake. |

### Field motions

The 76 additional templates use `makeFieldInsect({ model, phase?, ...providers })`. Read `insectSpecies[key].motion` to determine the providers. Each field sampler uses the same host clock, poses and group lifecycle as the original eight. The factory selects a regional profile for 26 keys and a shared movement family for the other 50. Use matching code and assets when upgrading. The 0.2 models supply the new joint coordinates and mouthpart anchors.

| Field motion | Required providers | Behaviour |
| --- | --- | --- |
| `flutter`, `forage` | `home`, `flower` | Approach, settle and leave. A missing flower starts an escape. The butterfly wings can slowly open at rest. |
| `sally`, `lace`, `silk` | `home`, `perch` | Flights from a perch. The visitor can retreat to its home frame. |
| `search`, `patrol`, `dart`, `drift` | `home`, optional `perch` | Airborne paths about a supplied frame. |
| `leaf`, `sway`, `stalk`, `roost` | `perch` | Local motion on a supporting tangent patch. A missing perch returns `null`. |
| `skate`, `dive` | `water` | Surface stroke with feet on the instantaneous chart or a submerged route with a varying depth. |
| `walk`, `trail`, `scurry`, `tucked`, `jump`, `leap`, `spring`, `glow` | `ground` | Crawling, running, a tucked posture, jumping or a pulsing lantern. |

```js
import { loadInsectPack } from 'animajs/loader'
import { makeFieldInsect, makeInsectGroup, disposeInsectLibrary } from 'animajs'

const pack = await loadInsectPack('./assets', 'lowlands')
const model = pack.get('pond-skater')
const batch = makeInsectGroup(scene, model, 2)
const actors = [0, Math.PI].map(phase => makeFieldInsect({ model, water, phase }))

function placeSkaters(frame, view) {
  batch.reset(view)
  for (const actor of actors) batch.place(actor(frame))
  return batch.finish()
}

function releaseSkaters() {
  batch.dispose()
  disposeInsectLibrary(pack)
}
```

The ten field models with `model.joints` have six legs with individual hip, knee, ankle and toe positions. The solver uses the source lengths and bend directions, rolls the ankle near full extension and allows stretch if the target is otherwise unreachable. All 18 segments share one draw per occupied detail level. Each planted walking foot stays at fixed chart coordinates, including during a pause. The skater's feet slide across the instantaneous water surface. The lab uses `pose.feet[i].uv` for six small depressions in a separate near-only effect. A game can omit the effect.

For `ladybird` and `rose-chafer`, pass `perchSurface: { sample(x, z, seconds, out) { … } }` alongside `perch` to follow the visible leaf. The coordinates are metres from the socket, including the full width of a turn. Return the target frame in world space. A tangent plane is enough for a flat support. Returning `null` from `perch` hides the animal until the support returns.

Other walking templates use single hip-to-toe transforms. Some retain specialised limbs in the body mesh. Flight poses can carry `stroke` (visual cycles/s, amplitude, hindwing delay and rest sweep), `wingAngle`, `wingSweep`, `wingRoll` and `probe`. The two bees and twelve butterflies extend their mouthparts under the head after landing. Their pads move with the body on a local support plane. Pass the pose object intact to `group.place`.

Species keys and their biological templates appear in the [catalogue](../src/species.js). Motion frequencies and amplitudes are visual approximations. The optional site filter assists with placement. Check the [regional notes](REGIONS.md) before populating a world.

## Resource ownership

`group.dispose()` detaches the group and releases its instance buffers, temporary one-pass material copies and procedural leg mesh and optional combined geometry and skeleton. Other groups can keep using the catalogue. Once the last consumer has finished, its owner calls `disposeAnimalLibrary(models)` or `disposeInsectLibrary(models)` to dispose catalogue geometry and materials and clear the map. Some resources are shared with the input GLTF. Coordinate ownership with any external cache. A caller supplying its own textures retains ownership of them. The supplied insect GLBs use vertex colours and no images.

## Reproducible views

Use `?catalog=fish&pause` for all nine fish. In `?species=atlantic-herring&activity=school&t=6.3&pause` a cod crosses the school. Select **Single** or pass `activity=single` to inspect either schooling species on its own.

Use `?catalog&pause` to open all 329 models or `?catalog=regional&pause` to start with the regional selection. Pass a pack key such as `?catalog=butterflies&pause` for one pack. Use `?catalog=birds&pause` for all 82 birds and `?catalog=farm&pause` for the farm and companion collection. Use `?catalog=sculpts&pause` to see the optional collection. Left and right change animal within the selection. Up and down change motion. Press **/** to search, use a short horizontal swipe to browse or drag to orbit. Use `?species=indian-peacock&activity=display&t=4.8&pause` for the bird with its train open, or `?species=peacock&t=3.2&pause` for the butterfly.

Use `?living=cat`, `?living=rain` or another [encounter key](WILDLIFE.md#try-the-encounters) for the live simulation. A specimen accepts `?species=domestic-cat&activity=stalk&detail=close`. The detail choices are `auto`, `close`, `standard` and `far`.

Choose `?species=mute-swan&activity=rest`, `?species=red-kite&activity=flight` or `?species=starling&activity=flock`. Use `?species=kestrel&activity=hunt&biome=meadow&cover=0.88&panel` for dense cover. For the other conditions, try `?species=tree-frog&biome=meadow&nearWater=1&weather=rain&panel` and `?species=glow-worm&hour=23&biome=meadow&panel`.

The lab supports `?pause&species=dragonfly&world=globe&camera=macro&t=1.6&tilt=-90&seed=1982`. Choose `camera=macro|two|wide|ride|back`, `world=plane|globe` and `backend=gl|gpu`. `back` requires a globe. Add `&clean` to hide the interface, `&contacts=1` to inspect anchors or `&studio=1` to remove the habitat. `&fps=30` caps interactive drawing at 30 instead of 60. The offline motion checks use fixed sample times up to 120 Hz independently of the display refresh rate.
