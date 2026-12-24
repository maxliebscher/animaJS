import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {animalPackFiles} from '../src/index.js'
import {insectLibrary} from '../src/catalog.js'
import {breedPresets,deriveBreed,disposeBreed,hornShapes} from '../src/breeds.js'

const read=async file=>{
  const b=await readFile(new URL('../assets/'+file,import.meta.url))
  return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
}
const {near,far}=animalPackFiles('dairy'),models=insectLibrary(await read(near),await read(far)),base=models.get('limousin')
const span=(geo,from)=>{
  const p=geo.attributes.position,out={x:[9,-9],y:[9,-9],z:[9,-9]}
  for(let i=from;i<p.count;i++) for(const [k,v] of [['x',p.getX(i)],['y',p.getY(i)],['z',p.getZ(i)]]) out[k]=[Math.min(out[k][0],v),Math.max(out[k][1],v)]
  return out
}

test('every preset is finite, mirrored and stays one draw at both distances',()=>{
  for(const name of Object.keys(breedPresets)) {
    const breed=deriveBreed(base,name)
    for(const [lod,before] of [[breed,base],[breed.distant,base.distant]]) {
      const {geo,mat,triangles}=lod.parts[0],a=geo.attributes,old=before.parts[0].geo.attributes.position.count
      assert.equal(lod.parts.length,before.parts.length);assert.equal(mat,before.parts[0].mat);assert.equal(triangles,geo.index.count/3)
      for(const {array} of Object.values(a)) assert.ok(array.every(Number.isFinite),name)
      assert.ok(geo.index.array.every(i=>i<a.position.count))
      const {z,y}=span(geo,old),length=breedPresets[name].horns.length
      assert.ok(Math.abs(z[0]+z[1])<1e-5);assert.ok(z[1]-z[0]>length*.8&&z[1]-z[0]<length*1.6+.3)
      assert.ok(y[1]>lod.anchors.head[1]);assert.ok(lod.radius>=before.radius)
    }
    disposeBreed(breed)
  }
})

test('horn faces point outwards',()=>{
  const {geo}=deriveBreed(base,'steppe').parts[0],p=geo.attributes.position,n=geo.attributes.normal,old=base.parts[0].geo.attributes.position.count
  let good=0,all=0
  for(let i=0;i<geo.index.count;i+=3) {
    const [a,b,c]=[0,1,2].map(k=>geo.index.getX(i+k))
    if(a<old) continue
    const e=[0,1,2].map(k=>p.getComponent(b,k)-p.getComponent(a,k)),f=[0,1,2].map(k=>p.getComponent(c,k)-p.getComponent(a,k))
    const m=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]]
    all++;good+=m[0]*n.getX(a)+m[1]*n.getY(a)+m[2]*n.getZ(a)>0
  }
  assert.ok(good>all*.97,good+' of '+all)
})

test('the coat changes, dark skin and the original do not',()=>{
  const before=Float32Array.from(base.parts[0].geo.attributes.color.array),breed=deriveBreed(base,{coat:0x3355ff}),now=breed.parts[0].geo.attributes.color.array
  assert.deepEqual(base.parts[0].geo.attributes.color.array,before)
  assert.equal(now.length,before.length)
  let dyed=0,kept=0
  for(let i=0;i<now.length;i+=3) {
    if(now[i+2]>now[i]) dyed++
    if(before[i]<.01) {assert.ok(Math.abs(now[i]-before[i])<1e-6);kept++}
  }
  assert.ok(dyed>now.length/3*.7);assert.ok(kept>0)
})

test('rejects unknown breeds, horns and models',()=>{
  assert.throws(()=>deriveBreed(base,'unicorn'),RangeError)
  assert.throws(()=>deriveBreed(base,{horns:{shape:'corkscrew'}}),RangeError)
  assert.throws(()=>deriveBreed(base,{horns:{length:9}}),RangeError)
  assert.throws(()=>deriveBreed({parts:[]}),TypeError)
  assert.equal(Object.keys(hornShapes).length,3)
})
