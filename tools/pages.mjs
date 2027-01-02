// Static site for a project subdirectory. The offline build lives in build.mjs.
import { build } from 'esbuild'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { strict as assert } from 'node:assert'
import { createRequire } from 'node:module'
import { basename, dirname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { animalPacks, animalPackFiles } from '../src/animals.js'
import { sculptKeys } from '../src/loader.js'
import { views } from '../example/stag-views.js'

const dir = 'dist/pages'
const read = file => readFile(file, 'utf8')
const license = await read('LICENSE')
const original = await read('assets/credits/InsectWorld.txt')
const three = await read('assets/credits/Three.txt')
assert.ok(three === await read('node_modules/three/LICENSE'), 'Three.js licence changed')
const notices = 'animaJS\n' + license + '\nInsect World geometry\n' + original + '\nThree.js\n' + three
const sculptCredit = '\nOptional models\nGeometry and base colour generated in Tripo Studio HD 3.1.\nAdapted and rigged for animaJS. MIT to the extent of rights held.\nhttps://github.com/maxliebscher/animaJS/tree/main/extras/sculpts\n'
const core = JSON.parse(await read('assets/insects.json'))
const records = [core, core.distant]
for (const name of ['extended','animals']) {
  const { packs } = JSON.parse(await read('assets/' + name + '.json'))
  for (const { near, far } of Object.values(packs)) records.push(near, far)
}
const files = Object.keys(animalPacks).flatMap(k => Object.values(animalPackFiles(k)))
assert.ok(isDeepStrictEqual(records.map(a => a.file).sort(), files.sort()), 'Pack list mismatch')
await mkdir(dir + '/assets', { recursive: true })
await mkdir(dir + '/example', { recursive: true })
for (const { file, bytes, sha256 } of records) {
  const data = await readFile('assets/' + file)
  assert.equal(data.length, bytes)
  assert.equal(createHash('sha256').update(data).digest('hex'), sha256)
  await writeFile(dir + '/assets/' + file, data)
}
await mkdir(dir + '/extras/sculpts', { recursive: true })
for (const name of [...sculptKeys.map(key => key + '.glb'), 'atlas.webp']) {
  const file = 'extras/sculpts/' + name
  await copyFile(file, dir + '/' + file)
}
for (const file of ['example/study.css','example/atlas.webp','example/aquatic.webp','example/share.jpg']) await copyFile(file, dir + '/' + file)

// Each module lives exactly one level below the site so import.meta.url
// resolves the same relative assets as in the source checkout.
const options = {
  outdir: dir + '/scripts', entryNames: '[name]-[hash]', chunkNames: 'part-[hash]',
  format: 'esm', target: 'es2022', bundle: true, minify: true,
  legalComments: 'inline', metafile: true,
}
const { metafile } = await build({
  ...options, entryPoints: ['example/main.js', 'example/minimal.js'], splitting: true,
})

// Keep the lab's shared chunks independent of the forest and its renderer.
// The study's inline module owns startup, error reporting and data-ready.
const stag = await read('example/stag.html')
const startup = stag.match(/<script type="module">([\s\S]*?)<\/script>/)
assert.ok(startup, 'Missing stag startup module')
const resolvePackage = createRequire(import.meta.url).resolve
const canopy = dirname(resolvePackage('weedsjs/canopy')) + sep
const stagImports = {
  name: 'stag-imports',
  setup(context) {
    context.onLoad({ filter: /stag\.html$/ }, () => ({ contents: startup[1], loader: 'js' }))
    // Match the source import map's scope. The shim itself needs the real TSL entry.
    context.onResolve({ filter: /^three\/tsl$/ }, ({ importer }) => {
      if (importer.startsWith(canopy)) return { path: resolve('example/stag-tsl.js') }
    })
    // These two source modules are not package exports.
    context.onResolve({ filter: /^weedsjs\/canopy\/(forest|habits)$/ }, ({ path }) =>
      ({ path: canopy + basename(path) + '.js' }))
    // Both Three.js entries must share the same ESM core, including for nested peers.
    context.onResolve({ filter: /^three(\/|$)/ }, ({ path }) => ({ path: fileURLToPath(import.meta.resolve(path)) }))
    context.onResolve({ filter: /^(allweatherjs|geolojs|groundsjs|wateryjs|weedsjs)(\/|$)/ },
      ({ path }) => ({ path: resolvePackage(path) }))
  },
}
const { metafile: study } = await build({
  ...options, entryPoints: ['example/stag.html'], plugins: [stagImports],
})
for (const { inputs } of [metafile, study]) {
  const cores = Object.keys(inputs).filter(file => /\/three\/build\/three\.(core\.js|cjs)$/.test(file))
  assert.equal(cores.length, 1, 'Expected one Three.js core per build')
}
const outputs = { ...metafile.outputs, ...study.outputs }

// The five pinned demo packages expose their entry points under src/.
const packageFile = (name, file) => resolve(dirname(resolvePackage(name)), '..', file)
for (const name of ['stag-beech.bin', 'stag-shoots.bin']) {
  await copyFile('example/' + name, dir + '/scripts/' + name)
}
await mkdir(dir + '/stag-views', { recursive: true })
for (const { key } of views) {
  const file = 'stag-views/' + key + '.webp'
  const bytes = await readFile('example/' + file)
  assert.ok(bytes.length <= 15000, file + ' exceeds 15 KB')
  await writeFile(dir + '/' + file, bytes)
}
await mkdir(dir + '/textures', { recursive: true })
for (const name of ['gravel.webp', 'gravel-normal.webp', 'lawn.webp']) {
  await copyFile(packageFile('groundsjs', 'textures/' + name), dir + '/textures/' + name)
}
let stagCredits = ''
for (const name of ['allweatherjs', 'geolojs', 'groundsjs', 'wateryjs', 'weedsjs']) {
  stagCredits += '\n' + name + '\n' + await read(packageFile(name, 'LICENSE'))
  if (name === 'groundsjs' || name === 'weedsjs') stagCredits += '\n' + await read(packageFile(name, 'NOTICE'))
}
for (const [file, page, entry] of [
  ['index.html','index.html','example/main.js'],
  ['example/minimal.html','example.html','example/minimal.js'],
  ['example/stag.html','stag.html','example/stag.html'],
]) {
  const script = Object.keys(outputs).find(k => outputs[k].entryPoint === entry)
  assert.ok(script, entry)
  const src = './scripts/' + basename(script)
  const moduleTag = '<script type="module" src="' + src + '"></script>'
  let html = (page === 'stag.html' ? stag : await read(file))
    .replace(/<script type="importmap">[\s\S]*?<\/script>/, '')
    .replace(page === 'stag.html' ? startup[0] : /<script type="module" src="[^"]+"><\/script>/, moduleTag)
  if (page === 'stag.html') {
    // The dynamic imports share one bundle. Preload only its final URL.
    html = html.replace('href="../"', 'href="./"')
      .replace('href="./stag.js"', 'href="' + src + '"')
      .replace(/<link rel="modulepreload" href="\.\/stag-canopy\.js">/, '')
      .replace('href="./stag-beech.bin"', 'href="./scripts/stag-beech.bin"')
  }
  if (page === 'index.html') {
    html = html.replace('href="./example/stag.html"', 'href="./stag.html"')
      .replace(/^ +</gm, '<')
      .replace('href="./assets/credits/InsectWorld.txt" target="_blank" rel="noopener"',
        'href="#credits" onclick="event.preventDefault();document.getElementById(\'credits\').showModal()"')
      .replace('</body>', () => '<dialog id="credits" aria-label="Licenses"><form method="dialog"><button>Close</button></form><pre>' +
        notices + sculptCredit + '</pre></dialog></body>')
  } else html += '\n<!-- ' + notices + (page === 'stag.html' ? stagCredits : '') + ' -->\n'
  assert.ok(html.includes('src="' + src + '"') && !/importmap|node_modules\/|data:model\/gltf-binary/.test(html), page)
  await writeFile(dir + '/' + page, html)
}
await writeFile(dir + '/.nojekyll', '')
console.log('Pages build ready with', records.length, 'base GLBs,', sculptKeys.length, 'optional sculpts and', Object.keys(outputs).length, 'scripts.')
