// Run with a local checkout of the pinned WeedsJS release. Its lab is
// excluded from the npm package. Adapted from WeedsJS scripts/bake-start.mjs (MIT).
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {gunzipSync,gzipSync} from 'node:zlib'

if(!process.argv[2])throw new Error('Supply the WeedsJS checkout path')
const source=file=>import(pathToFileURL(resolve(process.argv[2],file+'.js')).href)
const {pack,unpack}=await source('lab/packed')
const {foliage}=await source('src/canopy/habits')
const {shootPictures}=await source('src/canopy/pictures')
const {growCanopy,heightAt,woodLevels}=await source('src/canopy/tree')
const {woodMesh}=await source('src/canopy/wood')
const {barkCharts,corkCharts}=await source('src/canopy/bark')

// Keep the stem, roots and limbs. The bank already supplies ground cover.
function stem({position,normal,uv,bough,graft,index}) {
  let n=index.length,vertices=0
  while(n&&graft[index[n-1]*3+2]<-.5)n-=3
  for(let i=0;i<n;i++)vertices=Math.max(vertices,index[i]+1)
  if(vertices>65535)throw new RangeError('16-bit stem index')
  return {position:position.slice(0,3*vertices),normal:normal.slice(0,3*vertices),
    graft:graft.slice(0,3*vertices),uv:uv.slice(0,2*vertices),bough:bough.slice(0,4*vertices),
    index:Uint16Array.from(index.subarray(0,n))}
}

// Use the release's closed stand in lab/stands.js order. The fast-start
// pack has sky samples and the exact seed and growth habit for each tree.
const raw=gunzipSync(readFileSync(resolve(process.argv[2],'lab/wood.bin')))
const stand=unpack(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))
const models=new Map()
let blades
for(const [key,opening] of stand){
  if(!key.startsWith('tree '))continue
  const {kind,seed,sky}=opening
  const [,,,,tag,years]=key.split(' ',6)
  const age=tag==='age'?Number(years):1,habit=JSON.parse(key.slice(key.indexOf('{')))
  const options={seed,height:heightAt(age),age,habit}
  const tree=growCanopy(kind,{...options,later:()=>{}})
  const {count,height,size,diameter,packets,shoots,volume,wood}=tree
  if(count!==sky.length)throw new Error('Different shoot count for '+key)
  blades??=shoots.data
  // The roof is far above the camera. Spend the extra rings on low boughs.
  const shape={nodes:tree.nodes,seed,burls:age<1?age**2:habit.burls}
  const limbs=least=>stem(woodMesh(shape,{...woodLevels[3],least,loose:.04,litter:0}))
  const young=models.size>=5&&models.size<=7,edge=models.size===9
  const medium=young?limbs(.006):edge?limbs(.016):null
  const coarse=young?limbs(.013):stem(wood[3])
  models.set(key,{kind,seed,height,size,diameter,count,volume,sky,
    packets:packets.slice(0,12*count),shoots:{area:shoots.area},wood:[null,null,medium,coarse]})
}
// The first picture needs only the lab's small 48 px atlas. Load the
// higher resolution leaf shading and bark independently for the film.
function save(file,records) {
  const packed=gzipSync(pack(records,true),{level:6})
  writeFileSync(process.argv[3]?resolve(process.argv[3],file):new URL('../example/'+file,import.meta.url),packed)
  console.log(file,packed.length,'bytes')
}
save('stag-beech.bin',[...models,['blades',blades],['chart',stand.get('chart')]])
const pictures=shootPictures({data:blades},foliage.beech,{size:128})
save('stag-shoots.bin',{pictures,bark:barkCharts('beech',256),cork:corkCharts(96)})
