#!/usr/bin/env node
// Writes chosen animals from the released packs into one near and one far GLB.
//   node tools/pick.mjs <output folder> <name> <key> [<key> ...]
// Load the pair with loadAnimalWorld('name.glb', 'name-far.glb').
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export function readGlb(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (view.getUint32(0, true) !== 0x46546c67) throw new TypeError('Expected a GLB file')
  const length = view.getUint32(12, true)
  const json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + length)))
  const start = 28 + length
  return { json, bin: bytes.subarray(start, start + view.getUint32(20 + length, true)) }
}

/** sources: [{ json, bin, keys }]. Copies whole scenes, sharing equal materials. */
export function mergeScenes(sources) {
  const out = { asset: { version: '2.0', generator: 'animaJS pick' }, scene: 0, scenes: [], nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [] }
  const chunks = []
  let size = 0
  for (const { json, bin, keys } of sources) {
    if (json.extensionsUsed?.length || json.textures?.length) throw new TypeError('Only plain packs can be picked')
    const maps = { nodes: new Map(), meshes: new Map(), materials: new Map(), accessors: new Map(), bufferViews: new Map() }
    const take = (kind, index, change) => {
      const map = maps[kind]
      if (!map.has(index)) {
        const entry = change(structuredClone(json[kind][index]))
        const same = kind === 'materials' ? out.materials.findIndex((m) => JSON.stringify(m) === JSON.stringify(entry)) : -1
        map.set(index, same < 0 ? out[kind].push(entry) - 1 : same)
      }
      return map.get(index)
    }
    const view = (index) => take('bufferViews', index, (v) => {
      const from = v.byteOffset ?? 0
      chunks.push(bin.subarray(from, from + v.byteLength))
      const entry = { ...v, buffer: 0, byteOffset: size }
      const pad = (4 - (v.byteLength % 4)) % 4
      if (pad) chunks.push(new Uint8Array(pad))
      size += v.byteLength + pad
      return entry
    })
    const accessor = (index) => take('accessors', index, (a) => ({ ...a, bufferView: view(a.bufferView) }))
    const mesh = (index) => take('meshes', index, (m) => ({
      ...m,
      primitives: m.primitives.map((p) => ({
        ...p, attributes: Object.fromEntries(Object.entries(p.attributes).map(([name, i]) => [name, accessor(i)])),
        ...(p.indices == null ? {} : { indices: accessor(p.indices) }), ...(p.material == null ? {} : { material: take('materials', p.material, (m) => m) }),
      })),
    }))
    const node = (index) => take('nodes', index, (n) => ({ ...n, ...(n.mesh == null ? {} : { mesh: mesh(n.mesh) }), ...(n.children ? { children: n.children.map(node) } : {}) }))
    for (const key of keys) {
      const scene = json.scenes.find((s) => s.extras?.key === key)
      if (!scene) throw new RangeError('No animal ' + key)
      out.scenes.push({ ...scene, nodes: scene.nodes.map(node) })
    }
  }
  out.buffers = [{ byteLength: size }]
  return { json: out, chunks, size }
}

export function writeGlb({ json, chunks, size }) {
  const text = new TextEncoder().encode(JSON.stringify(json))
  const head = Math.ceil(text.length / 4) * 4
  const bytes = new Uint8Array(28 + head + size)
  const view = new DataView(bytes.buffer)
  for (const [at, value] of [[0, 0x46546c67], [4, 2], [8, bytes.length], [12, head], [16, 0x4e4f534a], [20 + head, size], [24 + head, 0x004e4942]]) view.setUint32(at, value, true)
  bytes.fill(0x20, 20, 20 + head)
  bytes.set(text, 20)
  let at = 28 + head
  for (const chunk of chunks) { bytes.set(chunk, at); at += chunk.length }
  return bytes
}

/** Both levels of the chosen animals from a folder of released packs. */
export async function pickAnimals(folder, keys) {
  if (!keys.length || new Set(keys).size !== keys.length) throw new RangeError('Expected distinct animal keys')
  const files = (await readdir(folder)).filter((f) => /^animals-\w+\.glb$/.test(f)).sort()
  const near = []
  const far = []
  const open = new Set(keys)
  for (const file of files) {
    const pack = readGlb(await readFile(join(folder, file)))
    const mine = keys.filter((key) => open.has(key) && pack.json.scenes.some((s) => s.extras?.key === key))
    if (!mine.length) continue
    for (const key of mine) open.delete(key)
    near.push({ ...pack, keys: mine })
    far.push({ ...readGlb(await readFile(join(folder, file.replace('.glb', '-far.glb')))), keys: mine })
  }
  if (open.size) throw new RangeError('No animal ' + [...open].join(', '))
  return { near: writeGlb(mergeScenes(near)), far: writeGlb(mergeScenes(far)) }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [folder, name, ...keys] = process.argv.slice(2)
  if (!folder || !name || !keys.length) throw new Error('Usage: node tools/pick.mjs <output folder> <name> <key> [<key> ...]')
  const { near, far } = await pickAnimals(fileURLToPath(new URL('../assets', import.meta.url)), keys)
  await mkdir(folder, { recursive: true })
  await writeFile(join(folder, name + '.glb'), near)
  await writeFile(join(folder, name + '-far.glb'), far)
  console.log(`${keys.length} animals: ${(near.length / 1e6).toFixed(1)} MB near, ${(far.length / 1e3).toFixed(0)} kB far`)
}
