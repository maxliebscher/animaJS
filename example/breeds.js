// A small herd of breeds that all come from one polled cow. Drag to orbit, `?view=near` for the heads.
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { makeAnimalGroup, makeAnimalMotion, makeAnimalView, makeSurface } from '../src/index.js'
import { loadAnimalPack } from '../src/loader.js'
import { deriveBreed } from '../src/breeds.js'

const $ = id => document.getElementById(id), near = new URLSearchParams(location.search).get('view') === 'near'
const base = (await loadAnimalPack(new URL('../assets/', import.meta.url), 'dairy')).get('limousin')
const renderer = new T.WebGLRenderer({ canvas: document.querySelector('canvas'), antialias: true })
const scene = new T.Scene(), camera = new T.PerspectiveCamera(32, 1, 0.05, 90), sun = new T.DirectionalLight(0xfff0d8, 3)
renderer.shadowMap.enabled = true
scene.background = new T.Color(0xc9d2cf)
sun.position.set(4, 8, 6)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
sun.shadow.normalBias = 0.02
Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 })
const floor = new T.Mesh(new T.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x8f9a6c }))
floor.receiveShadow = true
scene.add(sun, new T.HemisphereLight(0xe4f0ff, 0x8a7f6c, 1.7), floor)
const orbit = new OrbitControls(camera, renderer.domElement), view = makeAnimalView({ maxDistance: 90 })
camera.position.set(...(near ? [4.6, 1.9, 3.2] : [5, 2.6, 11]))
orbit.target.set(...(near ? [1.2, 1.3, 0] : [0, 0.8, 0]))
orbit.maxPolarAngle = 1.5
const herd = [
  [base, -3.4, -1.6], [deriveBreed(base, 'steppe'), 0, 0], [deriveBreed(base, 'steppeDark'), 0.4, -3.2],
  [deriveBreed(base, 'whiteOx'), 3.6, -1.4], [deriveBreed(base, { coat: 0x7c3f22, horns: { shape: 'crescent', length: 0.4 } }), -3.6, 1.6],
].map(([model, x, z], i) => {
  const group = makeAnimalGroup(scene, model, 1)
  for (const part of group.parts) part.mesh.castShadow = true
  return { model, group, ground: makeSurface({ origin: new T.Vector3(x, 0, z) }), phase: 0.17 * i }
})
for (const value of ['idle', 'graze', 'rest']) $('activity').add(new Option(value, value))
let motions = [], seconds = 0, previous = 0, running = !matchMedia('(prefers-reduced-motion: reduce)').matches
function move() { motions = herd.map(({ model, ground, phase }) => makeAnimalMotion({ model, ground, activity: $('activity').value, phase })) }
$('activity').onchange = move
$('pause').onclick = () => { running = !running; $('pause').textContent = running ? 'Pause' : 'Play' }
$('pause').textContent = running ? 'Pause' : 'Play'
move()
renderer.setAnimationLoop(now => {
  if (running) seconds += Math.min(0.05, (now - previous) / 1000)
  previous = now
  const { clientWidth: w, clientHeight: h } = renderer.domElement
  renderer.setPixelRatio(Math.min(2, devicePixelRatio))
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  orbit.update()
  const seen = view.update(camera)
  herd.forEach(({ group }, i) => {
    group.reset(seen)
    group.place(motions[i]({ seconds, heading: 0 }))
    group.finish()
  })
  renderer.render(scene, camera)
  document.documentElement.dataset.ready = ''
})
