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
const orbit = new OrbitControls(camera, renderer.domElement), view = makeAnimalView({ maxDistance: 60 }), ground = makeSurface()
camera.position.set(2.8, 1.9, 4.2)
orbit.target.set(0.1, 0.95, 0)
orbit.maxPolarAngle = 1.5
for (const [id, list] of [['key', harnessKeys], ['set', Object.keys(harnessSets)], ['activity', ['idle', 'walk', 'trot', 'canter', 'gallop', 'graze']]]) {
  for (const value of list) $(id).add(new Option(value, value))
}
$('set').value = 'shafts'
let model, group, motion, seconds = 0, previous = 0, running = !matchMedia('(prefers-reduced-motion: reduce)').matches
function dress() {
  if (group) {
    group.dispose()
    disposeHarness(model)
  }
  model = addHarness(models.get($('key').value), { set: $('set').value })
  group = makeAnimalGroup(scene, model, 1)
  for (const part of group.parts) part.mesh.castShadow = true
  move()
}
// Stay on the spot: the animal walks on a moving chart, the camera goes with it.
function move() { motion = makeAnimalMotion({ model, ground, activity: $('activity').value }) }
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
  const pose = motion({ seconds })
  step.copy(pose.position).setY(0).sub(last)
  last.add(step)
  for (const p of [camera.position, orbit.target, sun.position, sun.target.position]) p.add(step)
  sun.target.updateMatrixWorld()
  floor.position.copy(last)
  orbit.update()
  group.reset(view.update(camera))
  group.place(pose)
  group.finish()
  renderer.render(scene, camera)
})
