// One animal at a time in every set and gait. Drag to orbit.
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { makeAnimalGroup, makeAnimalMotion, makeAnimalView, makeSurface } from '../src/index.js'
import { loadAnimalPack } from '../src/loader.js'
import { addHarness, disposeHarness, harnessKeys, harnessSets } from '../src/harness.js'

const $ = id => document.getElementById(id), assets = new URL('../assets/', import.meta.url)
const models = new Map((await Promise.all(['equines', 'paddock'].map(p => loadAnimalPack(assets, p)))).flatMap(m => [...m]))
const renderer = new T.WebGLRenderer({ canvas: document.querySelector('canvas'), antialias: true })
const scene = new T.Scene(), camera = new T.PerspectiveCamera(32, 1, 0.05, 60), sun = new T.DirectionalLight(0xfff0d8, 3)
renderer.shadowMap.enabled = true
scene.background = new T.Color(0xc9d2cf)
sun.position.set(3, 6, 4)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
sun.shadow.normalBias = 0.02
Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 })
const floor = new T.Mesh(new T.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x9a9c92 }))
floor.receiveShadow = true
scene.add(sun, new T.HemisphereLight(0xe4f0ff, 0x8a7f6c, 1.7), floor)
const orbit = new OrbitControls(camera, renderer.domElement), view = makeAnimalView({ maxDistance: 60 })
camera.position.set(2.8, 1.9, 4.2)
orbit.target.set(0.1, 0.95, 0)
orbit.maxPolarAngle = 1.5
for (const [id, list] of [['key', harnessKeys], ['set', [...Object.keys(harnessSets), 'pair']], ['activity', ['idle', 'walk', 'trot', 'canter', 'gallop', 'graze']]]) {
  for (const value of list) $(id).add(new Option(value, value))
}
$('set').value = 'shafts'
// Two horses 0.45 m beside a pole. The numbers are the hooks, the rail and the tip of a carriage pole.
const pole = new T.Mesh(new T.CylinderGeometry(0.03, 0.045, 2.3, 10).rotateZ(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x6d5133 }))
const bar = new T.Mesh(new T.BoxGeometry(0.07, 0.07, 1.5), pole.material), beside = side => ([x, y, z]) => [x, y, z - side * 0.45], pair = new T.Group()
pole.position.set(-0.5, 0.86, 0)
bar.position.set(-1.6, 0.74, 0)
pole.castShadow = bar.castShadow = true
pair.add(pole, bar)
scene.add(pair)
const atPole = (side, foot) => {
  // Model space has the ground at `foot`.
  const place = beside(side), from = ([x, y, z]) => place([x, y + foot, z])
  return { set: 'pole', swingletree: true, poleEnd: from([0.6, 0.92, 0]), traceEnd: [from([-1.45, 0.74, side < 0 ? -0.66 : 0.12]), from([-1.45, 0.74, side < 0 ? -0.12 : 0.66])], reinEnd: [from([-1.7, 1.6, side * 0.1 - 0.04]), from([-1.7, 1.6, side * 0.1 + 0.04])] }
}
// A pair keeps to a straight line, in metres per second.
const speeds = { idle: 1e-4, graze: 1e-4, walk: 1.6, trot: 3.4, canter: 6, gallop: 11 }
let team = [], seconds = 0, previous = 0, running = !matchMedia('(prefers-reduced-motion: reduce)').matches
function dress() {
  for (const { group, model } of team) {
    group.dispose()
    disposeHarness(model)
  }
  const two = pair.visible = $('set').value === 'pair', bare = models.get($('key').value)
  team = (two ? [-1, 1] : [0]).map(side => {
    const model = addHarness(bare, two ? atPole(side, bare.foot) : { set: $('set').value }), group = makeAnimalGroup(scene, model, 1)
    for (const part of group.parts) part.mesh.castShadow = true
    return { model, group, ground: makeSurface({ origin: new T.Vector3(0, 0, side * 0.45) }) }
  })
  move()
}
// Stay on the spot: the animal walks on a moving chart, the camera goes with it.
function move() { for (const t of team) t.motion = makeAnimalMotion({ model: t.model, ground: t.ground, activity: $('activity').value, ...(pair.visible && { path: (t, out) => out.set(t * speeds[$('activity').value], 0) }) }) }
$('key').onchange = $('set').onchange = dress
$('activity').onchange = move
$('pause').onclick = () => { running = !running; $('pause').textContent = running ? 'Pause' : 'Play' }
$('pause').textContent = running ? 'Pause' : 'Play'
dress()
const last = new T.Vector3(), step = new T.Vector3()
renderer.setAnimationLoop(now => {
  if (running) seconds += Math.min(0.05, (now - previous) / 1000)
  previous = now
  const { clientWidth: w, clientHeight: h } = renderer.domElement
  renderer.setPixelRatio(Math.min(2, devicePixelRatio))
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  const poses = team.map(t => t.motion({ seconds }))
  step.copy(poses[0].position).setY(0)
  if (pair.visible) step.z = 0
  step.sub(last)
  last.add(step)
  for (const p of [camera.position, orbit.target, sun.position, sun.target.position]) p.add(step)
  sun.target.updateMatrixWorld()
  floor.position.copy(last)
  pair.position.copy(last)
  orbit.update()
  view.update(camera)
  team.forEach(({ group }, i) => {
    group.reset(view)
    group.place(poses[i])
    group.finish()
  })
  renderer.render(scene, camera)
})
