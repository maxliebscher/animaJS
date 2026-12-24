import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {animalPackFiles} from '../src/index.js'
import {insectLibrary} from '../src/catalog.js'
import {repaintCoat} from '../src/coat.js'
import {addHorns,disposeHorns,hornKeys,hornShapes} from '../src/horns.js'

const read=async file=>{
  const b=await readFile(new URL('../assets/'+file,import.meta.url))
  return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
}
const models=new Map()
for(const pack of ['cattle','dairy']) {
  const {near,far}=animalPackFiles(pack)
  for(const [key,model] of insectLibrary(await read(near),await read(far))) models.set(key,model)
}
const base=models.get('limousin')
const span=(geo,from)=>{
  const p=geo.attributes.position,out={x:[9,-9],y:[9,-9],z:[9,-9]}
  for(let i=from;i<p.count;i++) for(const [k,v] of [['x',p.getX(i)],['y',p.getY(i)],['z',p.getZ(i)]]) out[k]=[Math.min(out[k][0],v),Math.max(out[k][1],v)]
  return out
}

test('every shape suits every polled breed at both distances in one draw',()=>{
  for(const key of hornKeys) for(const shape of Object.keys(hornShapes)) {
    const bare=models.get(key),length=.5,model=addHorns(bare,{shape,length})
    for(const [lod,before] of [[model,bare],[model.distant,bare.distant]]) {
      const {geo,mat,triangles}=lod.parts[0],a=geo.attributes,old=before.parts[0].geo.attributes.position.count,name=key+' '+shape
      assert.equal(lod.parts.length,before.parts.length);assert.equal(mat,before.parts[0].mat);assert.equal(triangles,geo.index.count/3)
      for(const {array} of Object.values(a)) assert.ok(array.every(Number.isFinite),name)
      assert.ok(geo.index.array.every(i=>i<a.position.count))
      const {z,y}=span(geo,old)
      assert.ok(Math.abs(z[0]+z[1])<1e-5);assert.ok(z[1]-z[0]>length*.8&&z[1]-z[0]<length*1.6+.3,name)
      assert.ok(y[1]>lod.anchors.head[1]);assert.ok(lod.radius>=before.radius)
    }
    disposeHorns(model)
  }
})

test('horn faces point outwards',()=>{
  const {geo}=addHorns(base).parts[0],p=geo.attributes.position,n=geo.attributes.normal,old=base.parts[0].geo.attributes.position.count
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

test('the original stays bare and a later coat leaves the horns alone',()=>{
  const old=base.parts[0].geo.attributes.position.count,horned=addHorns(base),painted=repaintCoat(horned,'steppe-grey')
  assert.equal(base.parts[0].geo.attributes.position.count,old)
  const a=horned.parts[0].geo.attributes.color.array,b=painted.parts[0].geo.attributes.color.array
  assert.deepEqual(a.slice(3*old),b.slice(3*old));assert.notDeepEqual(a.slice(0,3*old),b.slice(0,3*old))
})

test('rejects unknown horns and models',()=>{
  assert.throws(()=>addHorns(base,{shape:'corkscrew'}),RangeError)
  assert.throws(()=>addHorns(base,{length:9}),RangeError)
  assert.throws(()=>addHorns(models.get('brown-swiss')),TypeError)
})
