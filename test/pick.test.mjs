import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { animalLibrary, makeAnimalMotion, makeSurface } from '../src/index.js'
import { pickAnimals, readGlb } from '../tools/pick.mjs'

const assets = fileURLToPath(new URL('../assets', import.meta.url))
const parse = (bytes) => new GLTFLoader().parseAsync(bytes.buffer, '')

test('picked animals keep their geometry and move', async () => {
  const keys = ['horse', 'hen', 'feral-pigeon']
  const { near, far } = await pickAnimals(assets, keys)
  const library = animalLibrary(await parse(near), await parse(far))
  assert.deepEqual([...library.keys()].sort(), [...keys].sort())
  const file = await readFile(assets + '/animals-equines.glb')
  const whole = animalLibrary(await parse(new Uint8Array(file)))
  assert.deepEqual(library.get('horse').parts[0].geo.attributes.position.array, whole.get('horse').parts[0].geo.attributes.position.array)
  assert.ok(library.get('horse').distant)
  const pose = makeAnimalMotion({ model: library.get('horse'), ground: makeSurface(), activity: 'walk', path: (t, out) => out.set(t, 0) })({ seconds: 1 })
  assert.ok(Number.isFinite(pose.position.x))
})

test('files stay aligned and unknown animals are refused', async () => {
  const { far } = await pickAnimals(assets, ['swift'])
  const { json, bin } = readGlb(far)
  assert.equal(far.length % 4, 0)
  assert.equal(json.buffers[0].byteLength, bin.length)
  assert.ok(json.bufferViews.every((v) => v.byteOffset % 4 === 0 && v.byteOffset + v.byteLength <= bin.length))
  await assert.rejects(pickAnimals(assets, ['unicorn']), /No animal unicorn/)
  await assert.rejects(pickAnimals(assets, ['swift', 'swift']), /distinct/)
})
