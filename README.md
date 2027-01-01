<h1 align="center">animaJS</h1>
<p align="center">Wildlife for <strong>Three.js</strong> · WebGPU &amp; WebGL&nbsp;2</p>

<p align="center">
  <a href="https://github.com/maxliebscher/animaJS/stargazers"><img src="https://img.shields.io/github/stars/maxliebscher/animaJS?style=flat-square&amp;labelColor=1e2433&amp;color=d9ae74" alt="GitHub stars"></a>
  <a href="https://github.com/maxliebscher/animaJS/releases"><img src="https://img.shields.io/github/package-json/v/maxliebscher/animaJS?style=flat-square&amp;labelColor=1e2433&amp;color=434b63&amp;label=version" alt="Version"></a>
  <a href="https://github.com/maxliebscher/animaJS/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-434b63?style=flat-square&amp;labelColor=1e2433" alt="License MIT"></a>
  <a href="https://github.com/maxliebscher/animaJS/actions/workflows/pages.yml"><img src="https://img.shields.io/github/actions/workflow/status/maxliebscher/animaJS/pages.yml?style=flat-square&amp;labelColor=1e2433&amp;branch=main&amp;label=build" alt="Build status"></a>
  <a href="https://threejs.org"><img src="https://img.shields.io/badge/three.js-r185%E2%80%93r188-434b63?style=flat-square&amp;labelColor=1e2433&amp;logo=threedotjs" alt="three.js r185 to r188"></a>
  <a href="https://maxliebscher.github.io/animaJS/"><img src="https://img.shields.io/badge/WebGL%202%20%2B%20WebGPU-434b63?style=flat-square&amp;labelColor=1e2433" alt="WebGL 2 and WebGPU"></a>
  <a href="https://maxliebscher.github.io/animaJS/"><img src="https://img.shields.io/badge/live-demo-434b63?style=flat-square&amp;labelColor=1e2433" alt="Live demo"></a>
  <a href="https://github.com/sponsors/maxliebscher"><img src="https://img.shields.io/badge/%E2%99%A5-sponsor-d9ae74?style=flat-square&amp;labelColor=1e2433" alt="Sponsor"></a>
</p>

<p align="center">
  <a href="https://maxliebscher.github.io/animaJS/"><img src="docs/media/open-lab.svg" width="328" alt="Launch live demo"></a>
</p>

<p align="center">
  <a href="https://github.com/maxliebscher/animaJS/releases/download/v0.7.0/animaJS-0.7.0-Launch.mp4"><img src="docs/media/animaJS-315.webp" width="100%" alt="Watch the 0.7 launch trailer. Its final shot shows all 315 animated models across 52 packs."></a>
</p>

<p align="center">
  <a href="https://maxliebscher.github.io/animaJS/?catalog&amp;pause">329 models</a> ·
  <a href="https://maxliebscher.github.io/animaJS/?catalog=sculpts&amp;pause">12 optional sculpts</a> ·
  <a href="docs/WILDLIFE.md#try-the-encounters">37 live encounters</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="docs/API.md">API</a> ·
  <a href="https://maxliebscher.github.io/animaJS/example.html">Minimal scene</a> ·
  <a href="LICENSE">MIT</a>
</p>

A foal catches up with its mother. A kestrel dives for a vole. At dusk, small green lights cross the hedge. [Explore the live lab](https://maxliebscher.github.io/animaJS/).

animaJS brings wildlife to Three.js. Place a single animal on your terrain, or give a population food, cover and somewhere to sleep. The same rigs work on flat ground, moving surfaces and spherical worlds.

## European farm life · [0.7.0](https://github.com/maxliebscher/animaJS/releases/tag/v0.7.0)

**[Watch the launch trailer](https://github.com/maxliebscher/animaJS/releases/download/v0.7.0/animaJS-0.7.0-Launch.mp4)** · **[Download 289 interactive motion studies](https://github.com/maxliebscher/animaJS/releases/download/v0.7.1/animaJS-0.7.1-Motion-Studies.html)** · [Behind the motion](docs/MOTION.md)

Open the downloaded HTML file (133 MB) in a WebGL 2 browser. It works offline. Press **←** and **→** to switch animals, **S** to reveal the rig and **Space** to pause. Drag to orbit, zoom into a paw and scrub at one eighth speed.

**New in [0.7.1](https://github.com/maxliebscher/animaJS/releases/tag/v0.7.1):** pigs, deer and horses lie down and get up in their own order. Songbirds hop, and woodpeckers climb trunks.

A Border Collie swings wide to gather six sheep. A calf finds its mother's flank. Four ducklings follow the trail of an Indian runner duck, switching from footfalls to paddle strokes as they leave the bank.

[![A collie driving a flock, a feeding calf and a family of ducks at the water's edge](docs/media/farm-life.webp)](docs/WILDLIFE.md#farm-life)

**52 new models** across ten packs bring the farm collection to **95 entries**. The count includes breeds, adults, young and small visitors to the yard. All 52 have near and distant geometry.

Watch a [fox fold its wrists in mid-air](https://maxliebscher.github.io/animaJS/?species=red-fox&activity=pounce) or [change the outcome of a hunt](https://maxliebscher.github.io/animaJS/?living=fox) by giving the vole cover. The [motion notes](docs/MOTION.md) distinguish measured 3D trajectories, video landmarks, timing borrowed from related animals and the joint constraints that keep paws on uneven ground.

| Try it in the 0.7 lab | What to watch |
| --- | --- |
| [Drive the flock](https://maxliebscher.github.io/animaJS/?living=sheepdog) | Select **Reverse drive**. The dog changes sides before the sheep turn back. |
| [Feed the calf](https://maxliebscher.github.io/animaJS/?living=milktime) | Select the Fleckvieh calf and watch it reach the udder. Approach to interrupt the pair. |
| [Roll in the dust](https://maxliebscher.github.io/animaJS/?living=rolling) | Watch a Haflinger fold its legs and roll. Bring on rain while the horse is down. |
| [Courtship display](https://maxliebscher.github.io/animaJS/?living=train) | Orbit the pair as the peacock raises and fans its train. |

[Browse all 13 farm studies](docs/WILDLIFE.md#farm-life) · [Drive a flock in code](docs/WILDLIFE.md#drive-a-flock) · [Explore the ten packs](docs/REGIONS.md#farm-and-yard) · [Run the lab locally](#run-the-lab-locally)

## Motion study · [0.6.0](https://github.com/maxliebscher/animaJS/releases/tag/v0.6.0)

<p align="center">
  <a href="https://maxliebscher.github.io/animaJS/?species=norwegian-forest-cat&amp;activity=sit&amp;sculpt=1&amp;detail=close&amp;yaw=1.2&amp;elevation=0.06"><img src="docs/media/forest-cat-portrait.webp" width="49%" alt="A Norwegian Forest Cat turns its head, with fine whiskers against the dark background"></a>
  <a href="docs/WILDLIFE.md#climbing-refuges"><img src="docs/media/red-squirrel-climb.webp" width="49%" alt="A red squirrel grips a leaning tree trunk with its forepaws and hind feet"></a>
</p>

Watch the [Norwegian Forest Cat](https://maxliebscher.github.io/animaJS/?species=norwegian-forest-cat&activity=sit&sculpt=1&detail=close&yaw=1.2&elevation=0.06) catch a sound. One ear turns, the head follows and the neck settles into the turn. All five textured cats have finer whiskers and reshaped eyelids. [Hares](https://maxliebscher.github.io/animaJS/?species=brown-hare&activity=alert&detail=close), rabbits and squirrels shift their weight as they listen.

A red squirrel runs to the tree, climbs, changes its grip and comes down head first. A raised patch gives it a vertical route. Supply [`climbAt`](docs/WILDLIFE.md#climbing-refuges) for a leaning trunk or a moving branch. Cats and foxes also keep better footing as they slow to a stop.

**[Download the interactive comparison](https://github.com/maxliebscher/animaJS/releases/download/v0.6.0/animaJS-Motion-Study.html)** (38 MB, offline) · [Watch the motion study](https://github.com/maxliebscher/animaJS/releases/download/v0.6.0/animaJS-Motion-Study.mp4) (20 s, 25 MB)

Open the downloaded HTML in a browser. Use **←** and **→** to switch scenes, **Space** to pause and **C** to compare the first seven scenes with 0.5.1. Scene eight follows the squirrel up and down the tree.

## Animals in motion

<p align="center">
  <a href="https://maxliebscher.github.io/animaJS/?species=horse&amp;activity=walk&amp;sculpt=1&amp;detail=close"><img src="docs/media/animal-motion.webp" width="100%" alt="A motion study recorded in the lab, from a bay horse in stride to a lesser glow-worm in flight"></a>
</p>

<p align="center">
  <a href="https://maxliebscher.github.io/animaJS/?species=horse&amp;activity=trot&amp;sculpt=1&amp;detail=close&amp;t=0.222&amp;yaw=0.354&amp;elevation=0.047&amp;zoom=1.056"><img src="docs/media/bay-horse.webp" width="49%" alt="A bay horse in mid-trot"></a>
  <a href="https://maxliebscher.github.io/animaJS/?species=cow&amp;activity=graze&amp;sculpt=1&amp;detail=close&amp;t=0.72&amp;yaw=0.229&amp;elevation=0.053&amp;zoom=0.967"><img src="docs/media/holstein.webp" width="49%" alt="A Holstein cow grazing with its neck lowered"></a>
</p>

Watch the horse change from [walk](https://maxliebscher.github.io/animaJS/?species=horse&activity=walk&sculpt=1) to [trot](https://maxliebscher.github.io/animaJS/?species=horse&activity=trot&sculpt=1), [canter](https://maxliebscher.github.io/animaJS/?species=horse&activity=canter&sculpt=1) and [gallop](https://maxliebscher.github.io/animaJS/?species=horse&activity=gallop&sculpt=1). Press **↑** or **↓** to change the gait without losing the camera angle. Turn on [contact markers](https://maxliebscher.github.io/animaJS/?species=horse&activity=walk&sculpt=1&contacts=1) to follow each hoof through the stride.

<p align="center">
  <a href="https://maxliebscher.github.io/animaJS/?species=roe-fawn&amp;activity=walk&amp;sculpt=1&amp;detail=close&amp;t=0.62&amp;yaw=0.532&amp;elevation=0.053&amp;zoom=1.094"><img src="docs/media/roe-fawn.webp" width="49%" alt="The spotted summer coat of a roe deer fawn"></a>
  <a href="https://maxliebscher.github.io/animaJS/?species=domestic-cat&amp;activity=jump&amp;sculpt=1&amp;detail=close&amp;t=1.332&amp;yaw=0.079&amp;elevation=0.04&amp;zoom=0.961"><img src="docs/media/running-cat.webp" width="49%" alt="A tabby reaching forward to land"></a>
</p>

The [motion guide](docs/MOTION.md) shows how measured stride curves, joint constraints and terrain samples work together. Animation runs in code. The optional [textured sculpts](https://github.com/maxliebscher/animaJS/tree/main/extras/sculpts) add detailed surfaces to twelve existing animals. Each file includes its own distant mesh. Press **M** on a supported animal to compare both versions.

<p align="center">
  <a href="https://maxliebscher.github.io/animaJS/?species=norwegian-forest-cat&amp;activity=walk&amp;sculpt=1&amp;detail=close&amp;t=0.21&amp;yaw=0.38&amp;elevation=0.023&amp;zoom=0.82"><img src="docs/media/norwegian-forest-cat.webp" width="49%" alt="A Norwegian Forest Cat crossing the grass"></a>
  <a href="https://maxliebscher.github.io/animaJS/?species=persian-cat&amp;activity=groom&amp;sculpt=1&amp;detail=close&amp;t=1.806&amp;yaw=0.315&amp;elevation=0.029&amp;zoom=0.815"><img src="docs/media/persian-cat.webp" width="49%" alt="A blue Persian rests between strokes while cleaning a raised paw"></a>
</p>

Compare a [Persian](https://maxliebscher.github.io/animaJS/?species=persian-cat&activity=groom&sculpt=1), a [Norwegian Forest Cat](https://maxliebscher.github.io/animaJS/?species=norwegian-forest-cat&activity=groom&sculpt=1) and a [Siamese](https://maxliebscher.github.io/animaJS/?species=siamese-cat&activity=groom&sculpt=1) at their morning wash. Each follows its own paw with its muzzle. The [pedigree cats](https://maxliebscher.github.io/animaJS/?catalog=cats&pause) include a kitten for each breed.

## Living habitats

<p align="center">
  <a href="https://maxliebscher.github.io/animaJS/?living=stable&amp;t=.73&amp;sculpt=1"><img src="docs/media/mare-and-foal.webp" width="49%" alt="A foal follows its mother past a grey horse"></a>
  <a href="https://maxliebscher.github.io/animaJS/?living=kittens&amp;t=1.34&amp;sculpt=1"><img src="docs/media/barn-cats.webp" width="49%" alt="Two kittens following a tabby towards a bowl"></a>
</p>

Follow the [mare and foal](https://maxliebscher.github.io/animaJS/?living=stable&sculpt=1) or the [barn cats](https://maxliebscher.github.io/animaJS/?living=kittens&sculpt=1). Change the animal in focus and approach the family. Watch how the young keep space beside an adult as it turns or stops.

<p align="center">
  <a href="https://maxliebscher.github.io/animaJS/?living=yard&amp;t=1.256"><img src="docs/media/hen-and-chicks.webp" width="49%" alt="A hen leads two chicks across the yard"></a>
  <a href="https://maxliebscher.github.io/animaJS/?living=lodge&amp;t=.84"><img src="docs/media/willow-bank.webp" width="49%" alt="A beaver swims past the reeds on the riverbank"></a>
</p>

Walk through the [farmyard](https://maxliebscher.github.io/animaJS/?living=yard), then head for [the riverbank](https://maxliebscher.github.io/animaJS/?living=lodge). Use **Follow** to change the animal in focus. Waterbirds and swimming mammals leave a wake.

<p align="center">
  <a href="https://maxliebscher.github.io/animaJS/?living=rain&amp;t=1.45"><img src="docs/media/after-rain.webp" width="49%" alt="A blackbird looking for earthworms in a wet garden"></a>
  <a href="https://maxliebscher.github.io/animaJS/?living=frog&amp;t=1.5"><img src="docs/media/at-the-pond.webp" width="49%" alt="A common frog watching a fly at the water’s edge"></a>
</p>

In [After the rain](https://maxliebscher.github.io/animaJS/?living=rain), press **A** to approach, then step back. At [the pond](https://maxliebscher.github.io/animaJS/?living=frog), slow down the action to see the frog land before its tongue reaches for the fly. Open the animal count to see what each animal has noticed.

<p align="center">
  <a href="https://maxliebscher.github.io/animaJS/?living=cat&amp;t=1.689&amp;sculpt=1"><img src="docs/media/vole-pounce.webp" width="49%" alt="A tabby stalking a common vole in the grass"></a>
  <a href="https://maxliebscher.github.io/animaJS/?living=fox&amp;t=2.5"><img src="docs/media/through-the-grass.webp" width="49%" alt="A red fox hunting along a hedgerow"></a>
</p>

Watch the [cat](https://maxliebscher.github.io/animaJS/?living=cat) lower its shoulders and creep closer. Raise the grass to give the vole a chance to escape. Compare the [fox’s leap](https://maxliebscher.github.io/animaJS/?living=fox) with the [kestrel’s dive](https://maxliebscher.github.io/animaJS/?living=kestrel). Press **R** to replay the same starting conditions.

<p align="center">
  <a href="https://maxliebscher.github.io/animaJS/?living=night&amp;t=1.59"><img src="docs/media/under-the-hedge.webp" width="49%" alt="A hedgehog forages among glow-worms"></a>
  <a href="https://maxliebscher.github.io/animaJS/?living=stream&amp;t=1.89"><img src="docs/media/school.webp" width="49%" alt="Roach swimming in a school below the surface"></a>
</p>

Switch the lights on [under the hedge](https://maxliebscher.github.io/animaJS/?living=night), or move an observer through a [school of fish](https://maxliebscher.github.io/animaJS/?living=stream). Watch [the habitat reel](docs/media/living-habitats.webp), explore [all 37 encounters](docs/WILDLIFE.md#try-the-encounters) and [connect your own game world](docs/WILDLIFE.md#simulate-a-tile). The simulation runs independently of Three.js and updates distant animals less often.

## Animal library

**329 models · 55 packs · 276 European habitat profiles**

Browse [94 invertebrates](https://maxliebscher.github.io/animaJS/?catalog=invertebrates&pause), [82 birds](https://maxliebscher.github.io/animaJS/?catalog=birds&pause), [133 mammals](https://maxliebscher.github.io/animaJS/?catalog=all-mammals&pause), [six reptiles](https://maxliebscher.github.io/animaJS/?catalog=reptiles&pause), [five amphibians](https://maxliebscher.github.io/animaJS/?catalog=amphibians&pause) and [nine fish](https://maxliebscher.github.io/animaJS/?catalog=fish&pause). The counts include breeds, life stages and sex variants. The [regional guide](docs/REGIONS.md) covers wild and managed populations.

**←** and **→** cycle through your selection. Press **/** to search, drag to orbit, scroll to zoom and press **Space** to pause. On a phone, flick sideways to change animals.

### River and sea

[Brown trout](https://maxliebscher.github.io/animaJS/?species=brown-trout&t=2.7&pause) face the current and dart from a holding station. [Atlantic herring](https://maxliebscher.github.io/animaJS/?species=atlantic-herring&activity=school) and [mackerel](https://maxliebscher.github.io/animaJS/?species=atlantic-mackerel&activity=school) turn together, part around a passing cod and regroup. Choose **Single** for a close view of the fins and scales.

The [marine pack](https://maxliebscher.github.io/animaJS/?catalog=marine&pause) also includes European sea bass and a common stingray. The [coastal animals](https://maxliebscher.github.io/animaJS/?catalog=coast&pause) include a moon jellyfish, shore crab, common starfish and harbour seal. The European eel shares the freshwater pack with trout, roach and stickleback. See [school placement](docs/API.md#fish-schools), [motion measurements](docs/MOTION.md#river-and-sea) and [geometry costs](docs/VALIDATION.md#river-and-sea).

### At the woodland edge

<p align="center">
  <a href="https://maxliebscher.github.io/animaJS/?species=red-deer&amp;activity=roar&amp;detail=close&amp;t=0.883&amp;yaw=0.269&amp;elevation=0.017&amp;zoom=1.065"><img src="docs/media/red-deer.webp" width="49%" alt="A red deer stag lifting his head to roar"></a>
  <a href="https://maxliebscher.github.io/animaJS/?species=wild-boar&amp;activity=root&amp;detail=close&amp;t=0.62&amp;yaw=0.169&amp;elevation=0.031&amp;zoom=0.962"><img src="docs/media/wild-boar.webp" width="49%" alt="A wild boar rooting in the soil"></a>
</p>

Visit [a hind and calf](https://maxliebscher.github.io/animaJS/?living=deer) or [a sow and her striped piglets](https://maxliebscher.github.io/animaJS/?living=boar). Higher up, [ibex](https://maxliebscher.github.io/animaJS/?living=ridge) pick their way across the slope. Watch a [badger emerge from a sett](https://maxliebscher.github.io/animaJS/?living=sett) after dark.

### A closer look

<p align="center">
  <a href="https://maxliebscher.github.io/animaJS/?species=domestic-cat&amp;activity=walk&amp;detail=close&amp;t=0.229&amp;yaw=0.385&amp;elevation=0.024&amp;zoom=0.809"><img src="docs/media/domestic-cat.webp" width="49%" alt="A tabby walking with its tail out behind it"></a>
  <a href="https://maxliebscher.github.io/animaJS/?species=red-fox&amp;activity=trot&amp;detail=close&amp;t=0.309&amp;yaw=0.27&amp;elevation=0.078&amp;zoom=1.019"><img src="docs/media/red-fox.webp" width="49%" alt="A red fox trotting at the edge of the woods"></a>
</p>

Try a [slow walk](https://maxliebscher.github.io/animaJS/?species=domestic-cat&activity=walk), a [jump](https://maxliebscher.github.io/animaJS/?species=domestic-cat&activity=jump) or a [grooming break](https://maxliebscher.github.io/animaJS/?species=domestic-cat&activity=groom). The cat and fox each have nine actions. Cycle through the detail settings to compare their coats and silhouettes.

<p align="center">
  <a href="https://maxliebscher.github.io/animaJS/?species=sand-lizard&amp;t=0.315&amp;yaw=0.295&amp;elevation=0.052&amp;zoom=0.295"><img src="docs/media/sand-lizard.webp" width="49%" alt="The patterned green flank of a male sand lizard"></a>
  <a href="https://maxliebscher.github.io/animaJS/?species=grass-snake&amp;t=0.315&amp;yaw=0.295&amp;elevation=0.051&amp;zoom=0.191"><img src="docs/media/grass-snake.webp" width="49%" alt="A grass snake showing its pale collar"></a>
</p>

Follow a wave of movement from head to tail. Compare the [sand lizard](https://maxliebscher.github.io/animaJS/?species=sand-lizard) with a [slow worm](https://maxliebscher.github.io/animaJS/?species=slow-worm), a legless lizard, and look for the collar behind the head of the [grass snake](https://maxliebscher.github.io/animaJS/?species=grass-snake).

### On the wing

<p align="center">
  <a href="https://maxliebscher.github.io/animaJS/?species=common-blue&amp;t=3.62&amp;yaw=0.04&amp;elevation=0.015&amp;zoom=0.838"><img src="docs/media/common-blue.webp" width="49%" alt="A common blue on a flower with the spotted undersides of its wings facing the camera"></a>
  <a href="https://maxliebscher.github.io/animaJS/?species=robin&amp;t=2.3&amp;yaw=-0.17&amp;elevation=0.022&amp;zoom=0.842"><img src="docs/media/robin.webp" width="49%" alt="A European robin resting on a branch"></a>
</p>

Watch the orange spots disappear as the [common blue](https://maxliebscher.github.io/animaJS/?species=common-blue&t=3.62&zoom=0.86) opens its wings. The [robin](https://maxliebscher.github.io/animaJS/?species=robin) turns its head while both feet stay on the branch. Switch to **Flight** and slow the movement to follow the wrist and the outer feathers.

<p align="center">
  <a href="https://maxliebscher.github.io/animaJS/?species=mute-swan&amp;t=3.51&amp;yaw=-0.588&amp;elevation=-0.057&amp;zoom=0.836"><img src="docs/media/mute-swan.webp" width="49%" alt="Mute swan lifting its folded wings above the water"></a>
  <a href="https://maxliebscher.github.io/animaJS/?species=red-kite&amp;activity=flight&amp;t=2.41&amp;yaw=0.26&amp;elevation=0.49&amp;zoom=0.87"><img src="docs/media/red-kite.webp" width="49%" alt="A red kite banking with its forked tail spread"></a>
</p>

Compare the [mute swan on water](https://maxliebscher.github.io/animaJS/?species=mute-swan&t=3.5&yaw=-0.59&zoom=0.84) with its [outstretched flight pose](https://maxliebscher.github.io/animaJS/?species=mute-swan&activity=flight&t=0.28&yaw=-0.49&elevation=0.26&zoom=0.91). Look for the forked tail of the [red kite](https://maxliebscher.github.io/animaJS/?species=red-kite&activity=flight) as it banks.

<p align="center">
  <a href="https://maxliebscher.github.io/animaJS/?species=starling&amp;activity=flock&amp;hour=19&amp;t=2.16&amp;yaw=-0.16&amp;elevation=0.045&amp;zoom=1.015"><img src="docs/media/starling.webp" width="49%" alt="A flock of starlings changing direction"></a>
  <a href="https://maxliebscher.github.io/animaJS/?species=barn-owl&amp;hour=19&amp;t=1.45&amp;yaw=0.132&amp;elevation=0.026&amp;zoom=0.87"><img src="docs/media/barn-owl.webp" width="49%" alt="Barn owl looking across its perch at dusk"></a>
</p>

Follow [18 starlings](https://maxliebscher.github.io/animaJS/?species=starling&activity=flock) across the frame or visit a [barn owl at dusk](https://maxliebscher.github.io/animaJS/?species=barn-owl&hour=19). The bird packs also include [a flushing pheasant](https://maxliebscher.github.io/animaJS/?living=flush) and [a chicken hatchling](https://maxliebscher.github.io/animaJS/?species=chick&activity=walk) that stays on foot. See the [original field reel](docs/media/wildlife-loop.gif) for more examples.

## Field studies

### The kestrel and the vole

<p align="center">
  <a href="https://maxliebscher.github.io/animaJS/?species=common-vole&amp;t=3.97&amp;yaw=0.335&amp;elevation=-0.08&amp;zoom=0.82"><img src="docs/media/common-vole.webp" width="49%" alt="A common vole running along a path in the grass"></a>
  <a href="https://maxliebscher.github.io/animaJS/?species=kestrel&amp;activity=hunt&amp;biome=meadow&amp;cover=0.25&amp;t=7.05&amp;yaw=0.047&amp;elevation=0.021&amp;zoom=0.862"><img src="docs/media/kestrel.webp" width="49%" alt="A kestrel taking off with the same vole in its feet"></a>
</p>

Run the same approach over [short grass](https://maxliebscher.github.io/animaJS/?species=kestrel&activity=hunt&biome=meadow&cover=0.25&t=3.7) and [dense cover](https://maxliebscher.github.io/animaJS/?species=kestrel&activity=hunt&biome=meadow&cover=0.88&t=3.7). The kestrel commits to its dive before the vole makes its last turn. At six seconds, the distance between the feet and the vole decides the outcome. On a catch, watch the feet draw up under the breast as the bird gains speed and banks away. A [buzzard](https://maxliebscher.github.io/animaJS/?species=buzzard&activity=hunt&biome=meadow&t=3.1) glides in. A [barn owl](https://maxliebscher.github.io/animaJS/?species=barn-owl&activity=hunt&biome=meadow&hour=19&t=3.1) approaches in the evening.

### After rain

<p align="center">
  <a href="https://maxliebscher.github.io/animaJS/?species=tree-frog&amp;biome=pond&amp;weather=rain&amp;t=1.72&amp;yaw=-0.15&amp;elevation=0.18&amp;zoom=1.008"><img src="docs/media/tree-frog.webp" width="49%" alt="European tree frog extending its hind legs in mid-leap"></a>
  <a href="https://maxliebscher.github.io/animaJS/?species=fire-salamander&amp;biome=woodland&amp;weather=rain&amp;t=1.07&amp;yaw=-0.32&amp;elevation=0.08&amp;zoom=0.801"><img src="docs/media/fire-salamander.webp" width="49%" alt="Yellow markings along the back of a fire salamander"></a>
</p>

Step through the [tree frog’s jump](https://maxliebscher.github.io/animaJS/?species=tree-frog&biome=pond&weather=rain&t=1.72&pause). Watch the legs unfold, then follow a [fire salamander](https://maxliebscher.github.io/animaJS/?species=fire-salamander&biome=woodland&weather=rain&panel) across the woodland floor. Under **Environment**, change the soil moisture or move the frog to a [wet meadow](https://maxliebscher.github.io/animaJS/?species=tree-frog&biome=meadow&nearWater=1&weather=rain&panel) and remove nearby water.

<p align="center">
  <a href="https://maxliebscher.github.io/animaJS/?species=european-mole&amp;t=3.43&amp;yaw=0.2&amp;elevation=-0.01&amp;zoom=0.851"><img src="docs/media/european-mole.webp" width="49%" alt="European mole extending its digging paws"></a>
  <a href="https://maxliebscher.github.io/animaJS/?species=earthworm&amp;biome=garden&amp;weather=rain&amp;t=1.42&amp;yaw=0.09&amp;elevation=0.19&amp;zoom=0.858"><img src="docs/media/earthworm.webp" width="49%" alt="Contraction travelling along the body of an earthworm"></a>
</p>

Watch the mole turn its broad forefeet outward as it digs. The earthworm moves by stretching and contracting 24 linked sections. Set the [garden soil](https://maxliebscher.github.io/animaJS/?species=earthworm&biome=garden&moisture=0.8&weather=cloud&panel) to **Dry**, then change the weather to **Rain**.

<p align="center">
  <a href="https://maxliebscher.github.io/animaJS/?species=roman-snail&amp;t=1.27&amp;yaw=-0.262&amp;elevation=0.093&amp;zoom=0.88"><img src="docs/media/roman-snail.webp" width="49%" alt="A Roman snail with the last whorl of its shell curling over the mantle"></a>
  <a href="https://maxliebscher.github.io/animaJS/?species=red-slug&amp;t=0.46&amp;yaw=-0.16&amp;elevation=0.104&amp;zoom=0.863"><img src="docs/media/red-slug.webp" width="49%" alt="A red slug with an open breathing pore on its right side"></a>
</p>

Look for the breathing pore beneath the pale rim of the [Roman snail’s shell](https://maxliebscher.github.io/animaJS/?species=roman-snail). On the [red slug](https://maxliebscher.github.io/animaJS/?species=red-slug), the opening is easy to see on the right side of the mantle.

### After dark

<p align="center">
  <a href="https://maxliebscher.github.io/animaJS/?species=glow-worm&amp;detail=close&amp;hour=23&amp;t=1.67&amp;yaw=-0.29&amp;elevation=0.1&amp;zoom=0.79"><img src="docs/media/glow-worm.webp" width="49%" alt="A wingless common glow-worm raising the lit end of her abdomen"></a>
  <a href="https://maxliebscher.github.io/animaJS/?species=lesser-glow-worm&amp;hour=23&amp;t=0.061&amp;yaw=0&amp;elevation=0&amp;zoom=1.04"><img src="docs/media/lesser-glow-worm.webp" width="49%" alt="A male lesser glow-worm in flight with its wing covers raised"></a>
</p>

Two beetles light up the [same hedge](https://maxliebscher.github.io/animaJS/?living=night&t=1.59). The female [common glow-worm](https://maxliebscher.github.io/animaJS/?species=glow-worm&hour=23) raises her abdomen from the ground. The male [lesser glow-worm](https://maxliebscher.github.io/animaJS/?species=lesser-glow-worm&hour=23) carries his light in flight. They belong to [different species](docs/REGIONS.md). Switch on **Artificial light** to see how the display changes.

At the edge of the wood, the [edible dormouse](https://maxliebscher.github.io/animaJS/?species=edible-dormouse&hour=19) balances its bushy tail as it moves. Look for [the pipistrelle](https://maxliebscher.github.io/animaJS/?living=dusk) hunting over the water.

The optional [ecology module](docs/API.md#choose-a-site) filters the [regional selection](docs/REGIONS.md) before loading a model. Its ten biomes use the season, hour, moisture, weather, cover, water, flowers and artificial light. Use its results to place animals yourself or pass your site to the [population simulator](docs/WILDLIFE.md).

### Small contacts

<p align="center">
  <a href="https://maxliebscher.github.io/animaJS/?species=dragonfly&amp;t=2.46&amp;yaw=0.01&amp;elevation=0.355&amp;zoom=0.847"><img src="docs/media/dragonfly.webp" width="49%" alt="A dragonfly over water with its two pairs of wings"></a>
  <a href="https://maxliebscher.github.io/animaJS/?species=bumblebee&amp;t=3.25&amp;yaw=0.04&amp;elevation=-0.071&amp;zoom=0.876"><img src="docs/media/bumblebee.webp" width="49%" alt="A bumblebee at rest on a windblown flower"></a>
</p>

A [dragonfly](https://maxliebscher.github.io/animaJS/?species=dragonfly&contacts=1) controls each pair of wings independently. Pick the [bumblebee’s flower](https://maxliebscher.github.io/animaJS/?species=bumblebee&panel) during its visit and restore it to watch the return.

<p align="center">
  <a href="https://maxliebscher.github.io/animaJS/?species=ground-beetle&amp;t=2.32&amp;yaw=-0.32&amp;elevation=0.17&amp;zoom=0.883"><img src="docs/media/ground-beetle.webp" width="49%" alt="A ground beetle walking on uneven soil"></a>
  <a href="https://maxliebscher.github.io/animaJS/?species=pond-skater&amp;t=2.34&amp;yaw=-0.6&amp;elevation=0.37&amp;zoom=0.802"><img src="docs/media/pond-skater.webp" width="49%" alt="A pond skater rowing across the water surface"></a>
</p>

Inspect the [ground beetle’s planted feet](https://maxliebscher.github.io/animaJS/?species=ground-beetle&world=globe&tilt=-110&contacts=1) on an inverted slope. The [pond skater](https://maxliebscher.github.io/animaJS/?species=pond-skater) rows with two legs and leaves four contact marks on the water. In the [three-animal overview](https://maxliebscher.github.io/animaJS/?camera=wide&world=globe&panel), use **View far side** to check that hidden animals submit zero draws.

## Quick start

Install animaJS 0.7.1 with Three.js r185, or [run the lab locally](#run-the-lab-locally).

```sh
npm install three@0.185.1 https://github.com/maxliebscher/animaJS/archive/refs/tags/v0.7.1.tar.gz
```

Copy `animals-waterbirds.glb` and `animals-waterbirds-far.glb` from `node_modules/animajs/assets/` into `public/animals/`. The following Node.js script does this for any pack by name.

```js
import { mkdirSync, copyFileSync } from 'node:fs'
import { animalPackFiles } from 'animajs'

mkdirSync('public/animals', { recursive: true })
for (const file of Object.values(animalPackFiles('waterbirds'))) {
  copyFileSync('node_modules/animajs/assets/' + file, 'public/animals/' + file)
}
```

Serve `public/` at the site root. Add a mallard to a lit scene with water at `y = 0`. Aim your camera near the origin. Pass elapsed seconds from your existing render loop.

```js
import {
  makeSurface, makeAnimalMotion, makeAnimalView,
  makeAnimalGroup, disposeAnimalLibrary
} from 'animajs'
import { loadAnimalPack } from 'animajs/loader'

const models = await loadAnimalPack('/animals', 'waterbirds')
const model = models.get('mallard')
const swim = makeAnimalMotion({ model, activity: 'swim', water: makeSurface() })
const ducks = makeAnimalGroup(scene, model, 1)
const view = makeAnimalView({ nearSpans: 6, maxDistance: 60 })

function draw(seconds) {
  ducks.reset(view.update(camera))
  ducks.place(swim({ seconds }))
  ducks.finish()
  renderer.render(scene, camera)
}

function dispose() {
  ducks.dispose()
  disposeAnimalLibrary(models)
}
```

See the [complete minimal scene](example/minimal.js) for lights, camera, timing, a moving flower and ground contact. The [API guide](docs/API.md) covers surface sampling, TypeScript, [predator and prey](docs/API.md#pair-a-predator-and-prey) and cleanup.

### Rendering at a distance

Load one pack at a time. For a distant flock, [use just the small GLB](docs/API.md#load-just-the-distant-models). The eight farmland birds share a 398 KB distant file. In the [batching test](docs/VALIDATION.md#distant-draws), enabling `batchFar` reduced 18 flying starlings from ten draws to two, with identical pixels on both renderers. The host can skip whole patches before sampling poses.

For brief close encounters, opt into [extra fur and feathers](docs/API.md#optional-close-detail) on birds and mammals. The standard domestic cat takes one draw at each level, with 1,848 triangles in the distance, 42,023 at standard detail and 53,563 up close. See [measurements for a mixed population](docs/VALIDATION.md#living-habitats) before choosing your own budget.

## Run the lab locally

Use Node.js 24 and npm. From an existing checkout, start at `npm ci`.

```sh
git clone https://github.com/maxliebscher/animaJS.git
cd animaJS
npm ci
npm run dev
```

Open the URL printed by the server. Use **Environment** to switch between WebGL 2 and native WebGPU. The specimen viewer defaults to 60 fps and living habitats to [30 fps](https://maxliebscher.github.io/animaJS/?living=rain&fps=30). Both stop rendering while paused and idle.

Open [the red stag study](https://maxliebscher.github.io/animaJS/stag.html) or visit `/example/stag.html` on the local server. Six views follow the stag as he drinks and turns away from the brook. Choose a picture, use the arrow keys or swipe to stay with a view. Open **Light & time** to change the light, pause or scrub the 18-second take. [WeedsJS](https://github.com/maxliebscher/WeedsJS/tree/e77e1dfe76c0d726bd64e31d4befcfbeb12228b7) and [AllWeatherJS](https://github.com/maxliebscher/AllWeatherJS/tree/4cdd9a40fd5213f17d17a15e8ab302f883368a52) supply the demo's vegetation and daylight. Both are pinned development dependencies. The library has no additional runtime dependency.

Use `/example/stag.html?photo=1` through `?photo=9` to open a paused reference view. Each link keeps its original camera, light and time. For captures, wait for `body[data-ready="1"]` after the detailed trees, water drops and all three film levels have drawn. `canvas[data-preview="1"]` marks the first picture.

| Photo | Time (s) | Distance (m) | View | Light |
| --- | ---: | ---: | --- | --- |
| 1 | 5.60 | 5 | Three-quarter | Overcast |
| 2 | 2.20 | 8 | Side | Back light |
| 3 | 14.00 | 8 | Rear quarter | Back light |
| 4 | 4.80 | 5 | Three-quarter | Back light |
| 5 | 4.70 | 2.5 | Side | Morning |
| 6 | 8.20 | 8 | Rear quarter | Morning |
| 7 | 5.60 | 5 | Side | Morning |
| 8 | 2.20 | 5 | Side | Back light |
| 9 | 2.20 | 2.5 | Three-quarter | Morning |

The demo ships with [prepared beeches](example/stag-beech.bin) and [leaf and bark textures](example/stag-shoots.bin). To rebuild them, run `node --max-old-space-size=2500 tools/prepare-stag.mjs <path-to-WeedsJS-checkout>` with the pinned checkout. The builder reads the stand from the checkout’s `lab` directory. The [change log](CHANGELOG.md) covers the study.

| Command | Result |
| --- | --- |
| `npm test` | Checks models, joints, terrain contact, hunting, activity, culling and TypeScript imports. |
| `node tools/school-bench.mjs` | Measures steering and submission for 500, 2,000 and 5,000 herring and mackerel. |
| `node tools/sea-check.mjs` | Captures river and sea views on WebGL 2 and native WebGPU. |
| `npm run build` | Writes the self-contained standard lab and minimal scene to `dist/index.html` and `dist/example.html`. The optional sculpts stay separate. |
| `npm run build:pages` | Builds a static site in `dist/pages/` that fetches packs on demand. |
| `npm run check:pages` | Checks the staged site under its project path on both renderers. |
| `npm run qa` | Tests the offline build, camera, controls, layouts, transparency and 64 specimen views. |
| `npm run collection` | Compares every model against a hidden control on a plane and a globe with both renderers. |
| `npm run regional` · `npm run ecology` | Tests detailed contacts and the weather, habitat and hunting controls. |
| `npm run wildlife` | Tests all 37 encounters on both renderers and a selection offline after `npm run build`. |
| `npm run measure:wildlife` | Measures simulation, poses and drawing for 256 animals. Add [`-- --farm`](docs/VALIDATION.md#mixed-population) for the 98 farm models and a working sheepdog. Use `-- --herd` and `-- --sculpts` in separate runs to compare the two sets of mammal meshes. |
| `npm run measure` · `npm run motion` · `npm run batch` | Measures scene cost, motion at two metres and distant batching. |
| `npm run gallery` · `npm run reel` | Renders the thumbnail atlas and a 1080p60 wildlife film. |
| `npm run reel -- --habitats` | Renders the 1080p60 living habitats film using the same rigs and simulation as the lab. |
| `npm run gallery -- --sculpts` · `npm run reel -- --sculpts` | Renders the optional atlas and the motion film. Add `--preview` to the reel command to check framing. |

Browser checks use Chrome with hardware WebGPU support. Contact sheets and film exports use FFmpeg. The film check also uses ffprobe. See [measurements and test conditions](docs/VALIDATION.md).

## Credits

[MIT license](LICENSE) · © 2026 maxliebscher. animaJS includes 266 original models and 63 adaptations of [Insect World](https://github.com/xr843/insect-world/tree/f140a541239c16ac70fe774d077d4d1d8083a9dd) geometry by xr843, © 2026, [MIT](assets/credits/InsectWorld.txt). The twelve optional replacements use geometry and base colours generated with [Tripo Studio](https://www.tripo3d.ai/). See [scope and attribution](THIRD_PARTY.md#optional-sculpted-animals). The lab uses [Three.js](assets/credits/Three.txt). Retain the accompanying [notices](THIRD_PARTY.md) when sharing the library or individual models.
