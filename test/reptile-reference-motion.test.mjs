import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { buildReptile } from '../tools/reptiles.mjs'
import { makeSurface } from '../src/frame.js'
import { makeReptile } from '../src/reptiles.js'

const ground=makeSurface()
function make(key,phase=0) {
  const built=buildReptile(key)
  const model={key,span:built.span,foot:built.foot,anchors:built.anchors}
  const path=(t,out)=>out.set(0,0)
  return {model,sample:makeReptile({model,ground,path,phase})}
}
function matrixGap(a,b) {
  return a.reduce((sum,v,i)=>sum+Math.abs(v-b[i]),0)
}

test('wall-lizard head scan follows the measured side/front loop and settles under alarm',()=>{
  const wall=make('wall-lizard'),sand=make('sand-lizard')
  const left=wall.sample({seconds:0}).headLook
  const front=wall.sample({seconds:1})
  const frontLook=front.headLook,frontHead=front.skin[wall.model.anchors.headBone].elements.slice()
  const otherSide=wall.sample({seconds:4}).headLook
  assert.ok(left<-.2,'the observed side pose starts away from camera')
  assert.ok(frontLook>.3,'the observed front-facing hold reaches the centre')
  assert.ok(otherSide<-.28,'the following scan turns to the other side')
  assert.ok(Math.abs(wall.sample({seconds:8}).headLook-left)<1e-10,'the traced loop closes')
  assert.ok(Math.abs(sand.sample({seconds:1}).headLook/frontLook-.72)<1e-10,
    'the same lacertid scan transfers to sand lizard at reduced amplitude')
  const alarm=wall.sample({seconds:1,alarm:1})
  assert.ok(Math.abs(alarm.headLook)<Math.abs(frontLook)*.11,'alarm stills the scanning head')
  assert.ok(matrixGap(alarm.skin[wall.model.anchors.headBone].elements,
    frontHead)>.05,'alert raises and braces the head rig')
})

test('slow-worm raises its head through the observed pause and lowers it again',()=>{
  const worm=make('slow-worm')
  const id=worm.model.anchors.headBone
  const low=worm.sample({seconds:0}).skin[id].elements.slice()
  const raised=worm.sample({seconds:12}).skin[id].elements.slice()
  const lowered=worm.sample({seconds:18}).skin[id].elements.slice()
  assert.ok(raised[1]-low[1]>.12,'head/neck rises during the filmed pause')
  assert.ok(raised[1]-lowered[1]>.1,'head lowers after the filmed pause')
})

test('breathing proxy stays centred and deliberately slower than the old pulse',()=>{
  const lizard=make('wall-lizard')
  const base=lizard.sample({seconds:0}).breath
  const inhale=lizard.sample({seconds:1/(4*.17)}).breath
  const nextCycle=lizard.sample({seconds:1/.17}).breath
  assert.equal(base,.5)
  assert.ok(inhale>.999,'respiration rises smoothly to the inhale peak')
  assert.ok(Math.abs(nextCycle-base)<1e-10,'respiration repeats after one 5.88 s cycle')
})

test('adder wave stays within the measured overhead midline envelope',()=>{
  const built=buildReptile('adder')
  const model={key:'adder',span:built.span,foot:built.foot,anchors:built.anchors}
  const path=(t,out)=>out.set(.128*t,0)
  const update=makeReptile({model,ground,path})
  let total=0,count=0,maxOffset=0
  for(let frame=0;frame<=60;frame++) {
    const pose=update({seconds:.5+frame*.1})
    const points=Array.from({length:built.anchors.spineCount},(_,i)=>
      new Vector3(...built.anchors.skinPoints[i]).applyMatrix4(pose.skin[i]))
    const head=points.at(-1),tail=points[0]
    const dx=tail.x-head.x,dz=tail.z-head.z
    const length=Math.hypot(dx,dz),nx=-dz/length,nz=dx/length
    for(const point of points) {
      const offset=((point.x-head.x)*nx+(point.z-head.z)*nz)/length
      total+=Math.abs(offset);count++
      maxOffset=Math.max(maxOffset,Math.abs(offset))
    }
  }
  const meanOffset=total/count
  assert.ok(meanOffset>.022&&meanOffset<.034,`mean ${meanOffset.toFixed(3)} body lengths matches the measured .026`)
  assert.ok(maxOffset>.08&&maxOffset<.11,`peak ${maxOffset.toFixed(3)} body lengths matches the measured .095 envelope`)
})
