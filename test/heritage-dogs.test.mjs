import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {buildCarnivore} from '../tools/carnivores.mjs'
import {carnivoreGaits,makeCarnivore} from '../src/carnivores.js'
import {animalSpecies,farmAnimalKeys} from '../src/animals.js'

const keys=['airedale-terrier','chow-chow','pomeranian']
const built=new Map(keys.map(key=>[key,{...buildCarnivore(key),key}]))

test('the heritage dogs share one pack, the dog actions and distinct sizes',()=>{
  assert.deepEqual(Object.values(animalSpecies).filter(e=>e.pack==='heritageDogs').map(e=>e.key),keys)
  for(const key of keys){
    assert.ok(farmAnimalKeys.includes(key))
    assert.deepEqual(carnivoreGaits(key),carnivoreGaits('farm-dog'))
  }
  // Standing height to the hip joint in metres.
  const [airedale,chow,pom]=keys.map(key=>-built.get(key).foot)
  assert.ok(airedale>.45&&airedale<.49&&chow>.35&&chow<.38&&pom>.18&&pom<.22)
  // The Airedale is square. Its head is longer than that of the others.
  const face=key=>{const {nose,head}=built.get(key).anchors;return (nose[0]-head[0])/-built.get(key).foot}
  assert.ok(face('airedale-terrier')>.5&&face('airedale-terrier')>face('chow-chow'))
})

test('a spitz tail stays over the back in every action, and a docked tail stands',()=>{
  const p=new Vector3(),root=new Vector3()
  for(const [key,model] of built){
    const {tail,tailLength,hips,chest}=model.anchors,H=-model.foot,sample=makeCarnivore({model})
    for(const gait of carnivoreGaits(key))for(const seconds of [.1,.7,1.3,2.1]){
      const {skin}=sample({seconds,gait,actionTime:seconds}),at=key+' '+gait+' '+seconds
      root.fromArray(tail).applyMatrix4(skin[0])
      let from=root.clone()
      for(let i=0;i<8;i++){
        // Each link starts where the last one ended.
        p.set(tail[0]-i*tailLength/8,tail[1],tail[2]).applyMatrix4(skin[10+i])
        assert.ok(p.distanceTo(from)<1e-6*H+1e-9,at+' open tail '+i)
        from=p.set(tail[0]-(i+1)*tailLength/8,tail[1],tail[2]).applyMatrix4(skin[10+i]).clone()
      }
      if(key==='airedale-terrier'){
        if(['idle','walk','trot'].includes(gait))assert.ok(from.y-root.y>.32*H,at+' tail up')
      }else{
        // Measure along and across the line from the pelvis to the ribs.
        const hip=new Vector3(...hips).applyMatrix4(skin[0]),back=new Vector3(...chest).applyMatrix4(skin[2]).sub(hip).normalize()
        assert.ok(from.clone().sub(root).dot(back)>.1*H,at+' tip ahead of the root')
        from.sub(hip)
        assert.ok(from.y*back.x-from.x*back.y>.2*H,at+' tip clear of the back')
      }
    }
  }
})

test('the chow keeps a blue-black tongue and the airedale a black saddle over tan legs',()=>{
  const mean=(model,pick)=>{
    const {position:p,color:c,_bones:b,_blend:w}=model.geometry.attributes,sum=[0,0,0]
    let n=0
    for(let i=0;i<p.count;i++)if(pick(w.getX(i)>.5?b.getX(i):b.getY(i),p.getX(i),p.getY(i))){
      n++;sum[0]+=c.getX(i);sum[1]+=c.getY(i);sum[2]+=c.getZ(i)
    }
    assert.ok(n>20)
    return sum.map(v=>v/n)
  }
  const tongue=mean(built.get('chow-chow'),b=>b===38)
  assert.ok(tongue[2]>tongue[0]&&Math.max(...tongue)<.12,'tongue '+tongue)
  const dog=built.get('airedale-terrier'),H=-dog.foot
  const back=mean(dog,(b,x,y)=>b===1&&y>.12*H),limb=mean(dog,b=>b===19)
  assert.ok(back[0]<.06&&limb[0]>.2&&limb[0]>3*limb[2],back+' / '+limb)
})
