import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Color} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {animalPackFiles} from '../src/index.js'
import {insectLibrary} from '../src/catalog.js'
import {coatKeys,coatTones,disposeCoat,repaintCoat} from '../src/coat.js'

const read=async file=>{
  const b=await readFile(new URL('../assets/'+file,import.meta.url))
  return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
}
const models=new Map()
for(const pack of ['cattle','dairy']) {
  const {near,far}=animalPackFiles(pack)
  for(const [key,model] of insectLibrary(await read(near),await read(far))) models.set(key,model)
}
const levels=model=>[model,model.distant]
/** Vertices whose heaviest joint is the given one. */
function carriedBy(geo,joint) {
  const {skinIndex,skinWeight}=geo.attributes,out=[]
  for(let i=0;i<skinIndex.count;i++) {
    let best=0
    for(let k=1;k<4;k++) if(skinWeight.getComponent(i,k)>skinWeight.getComponent(i,best)) best=k
    if(skinIndex.getComponent(i,best)===joint) out.push(i)
  }
  return out
}
const rgb=(a,i)=>[a.getX(i),a.getY(i),a.getZ(i)]

test('every listed bovine takes every coat at both distances without touching the original',()=>{
  for(const key of coatKeys) {
    const bare=models.get(key),before=levels(bare).map(m=>m.parts[0].geo.attributes.color.array.slice())
    for(const name of Object.keys(coatTones)) {
      const model=repaintCoat(bare,name)
      for(const [i,lod] of levels(model).entries()) {
        const source=levels(bare)[i].parts[0],{geo,mat,triangles}=lod.parts[0],a=geo.attributes.color
        assert.notEqual(geo,source.geo)
        assert.equal(mat,source.mat)
        assert.equal(triangles,source.triangles)
        assert.equal(a.count,source.geo.attributes.color.count)
        assert.ok(a.array.every(x=>Number.isFinite(x)&&x>=0&&x<=1),key+' '+name)
      }
      disposeCoat(model)
    }
    levels(bare).forEach((m,i)=>assert.deepEqual(m.parts[0].geo.attributes.color.array,before[i]))
  }
})

test('horns and eyes keep their colour while the body takes the main tone',()=>{
  const bare=models.get('brown-swiss'),model=repaintCoat(bare,'red-hill'),want=new Color(coatTones['red-hill'].main)
  for(const [i,lod] of levels(model).entries()) {
    const old=levels(bare)[i].parts[0].geo.attributes.color,geo=lod.parts[0].geo,now=geo.attributes.color
    const horns=carriedBy(geo,12)
    assert.ok(horns.length>30)
    for(const v of horns) rgb(now,v).forEach((x,k)=>assert.ok(Math.abs(x-rgb(old,v)[k])<1e-5))
    const body=[0,1,2,3].flatMap(j=>carriedBy(geo,j)),mean=k=>body.reduce((s,v)=>s+rgb(now,v)[k],0)/body.length
    assert.ok(body.length>50)
    want.toArray().forEach((x,k)=>assert.ok(Math.abs(mean(k)-x)<.06,'channel '+k+': '+mean(k)+' '+x))
  }
  disposeCoat(model)
})

test('a pied breed keeps its white patches, own tones work and wrong input is refused',()=>{
  const pied=repaintCoat(models.get('simmental-cow'),'red-pied'),a=pied.parts[0].geo.attributes.color
  let white=0,red=0
  for(let i=0;i<a.count;i++) {
    const [r,g]=rgb(a,i)
    if(g>.6) white++
    else if(r>3*g) red++
  }
  assert.ok(white>.1*a.count&&red>.1*a.count,white+' '+red)
  disposeCoat(pied)
  disposeCoat(repaintCoat(models.get('jersey'),{main:0x808080}))
  assert.throws(()=>repaintCoat(models.get('cow'),'tartan'),RangeError)
  assert.throws(()=>repaintCoat(models.get('cow'),{dark:0}),RangeError)
  assert.throws(()=>repaintCoat({key:'horse',parts:[]}),TypeError)
})
