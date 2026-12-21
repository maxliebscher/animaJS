import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {buildCarnivore} from '../tools/carnivores.mjs'
import {carnivoreGaits,makeCarnivore} from '../src/carnivores.js'

const keys=['bernese-mountain-dog','farm-dog','farm-terrier','labrador','puppy','black-cat','white-cat','calico-cat']
const built=new Map(keys.map(key=>[key,{...buildCarnivore(key),key}]))

test('farm companion silhouettes have finite bounds, distinct scale, and usable near/far geometry',()=>{
  for(const key of keys){
    const near=built.get(key),far={...buildCarnivore(key,true),key}
    assert.ok(near.geometry.attributes.position.count>1000,key+' close silhouette')
    assert.ok(far.geometry.attributes.position.count<near.geometry.attributes.position.count,key+' LOD')
    near.geometry.computeBoundingBox()
    assert.ok(near.geometry.boundingBox.min.toArray().every(Number.isFinite),key+' bounds')
    assert.ok(near.anchors.ears.length===2&&near.anchors.legs.length===4,key+' anchors')
    assert.ok(near.span>0&&near.foot<0,key+' scale')
    near.geometry.dispose();far.geometry.dispose()
  }
  assert.ok(built.get('bernese-mountain-dog').foot < built.get('farm-terrier').foot*.72,'breed scale separation')
  assert.ok(Math.abs(built.get('puppy').foot/built.get('bernese-mountain-dog').foot-.43)<.1,'puppy growth scale')
})

test('dogs expose bark, the collie exposes a crouched herd gait, and barking opens the jaw in two pulses',()=>{
  for(const key of keys.slice(0,5))assert.ok(carnivoreGaits(key).includes('bark'),key+' bark action')
  assert.ok(carnivoreGaits('border-collie').includes('herd'))
  assert.ok(!carnivoreGaits('black-cat').includes('bark'))
  const model=built.get('farm-dog'),sample=makeCarnivore({model})
  const closed=sample({seconds:.02,gait:'bark'}).skin[9].elements.slice()
  const first=sample({seconds:.185,gait:'bark'}).skin[9].elements.slice()
  const second=sample({seconds:.565,gait:'bark'}).skin[9].elements.slice()
  assert.notDeepEqual(first,closed,'first bark jaw pulse')
  assert.notDeepEqual(second,closed,'second bark jaw pulse')
  assert.equal(sample({seconds:.185,gait:'bark'}).action,'Barking')
  // Isolate jaw rotation from head movement at a fixed stride phase.
  const mandible=actionTime=>{
    const p=sample({seconds:712.15,stridePhase:.772,actionTime,gait:'bark'})
    return p.skin[4].clone().invert().multiply(p.skin[9]).elements[1]
  }
  assert.ok(mandible(.185*1.12)<mandible(0)-.31)
  assert.ok(mandible(.57*1.12)<mandible(.4*1.12)-.26)
  assert.ok(Math.abs(mandible(.95)-mandible(0))<1e-6)
})

test('the collie herd stance lowers the head and keeps a slow, four-paw contact pattern',()=>{
  const model={...built.get('farm-dog'),key:'border-collie'}
  const sample=makeCarnivore({model})
  const head=new Vector3().fromArray(model.anchors.head)
  const y=pose=>head.clone().applyMatrix4(pose.skin[4]).y+pose.position.y
  const walkY=y(sample({seconds:.2,gait:'walk'}))
  const herd=sample({seconds:.2,gait:'herd'})
  assert.ok(y(herd)<walkY,'working head lowered into herding posture')
  assert.ok(herd.paws.some(p=>p.planted))
  assert.equal(herd.action,'Herding')
})

test('barn cat coat palettes remain individually authored',()=>{
  const palette=keys.slice(5).map(key=>built.get(key).geometry.attributes.color.array.slice(0,12))
  assert.notDeepEqual(palette[0],palette[1])
  assert.notDeepEqual(palette[1],palette[2])
  assert.notDeepEqual(palette[0],palette[2])
})
