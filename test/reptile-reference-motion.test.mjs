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

// Lizard gait. Distances in snout-vent lengths (SVL), feet measured on the
// posed skeleton at the toe that rolls off last.
const stride=.72
function runner(key,terrain=ground,travel,radius=Infinity,phase=0) {
  const built=buildReptile(key),{anchors}=built
  const svl=anchors.snout[0]-anchors.tailBase[0]
  const model={key,span:built.span,foot:built.foot,anchors}
  const path=(t,out)=>{
    const s=travel(t)
    return radius===Infinity?out.set(s,0):out.set(radius*Math.sin(s/radius),radius*(1-Math.cos(s/radius)))
  }
  const update=makeReptile({model,ground:terrain,path,phase})
  const at=t=>update({seconds:t,pathDistance:travel(t),heading:radius===Infinity?0:travel(t)/radius})
  return {anchors,svl,at,beat:(t,l)=>{const c=travel(t)/(stride*svl)+l.phase;return c-Math.floor(c)}}
}
function toe(pose,l) {
  const lead=l.toes.reduce((a,b)=>b[0]>a[0]?b:a)
  const p=new Vector3(...lead).applyMatrix4(pose.skin[l.bones[2]])
  return pose.position.clone().addScaledVector(pose.forward,p.x)
    .addScaledVector(pose.up,p.y).addScaledVector(pose.across,p.z)
}
function reach(pose,l) {
  return Math.max(...[0,1].map(i=>{
    const [a,b]=[l.rest[i],l.rest[i+1]].map(p=>new Vector3(...p))
    const rest=a.distanceTo(b),m=pose.skin[l.bones[i]]
    return a.applyMatrix4(m).distanceTo(b.applyMatrix4(m))/rest
  }))
}
// Van Damme et al. 1998, table 3, P. h. hispanica.
const duty=v=>10**-.05*Math.min(12.75,Math.max(2,v))**-.25

test('lizard contact time follows the measured duty factor as speed changes',()=>{
  for(const key of ['wall-lizard','sand-lizard']) for(const v of [.5,2,5,9,12.75]) {
    const probe=runner(key,ground,t=>0),speed=v*probe.svl
    const f=runner(key,ground,t=>speed*t),period=stride/v,N=200
    assert.deepEqual(f.anchors.limbs.map(l=>l.phase),[0,.5,.5,0],'diagonal pairs')
    for(const l of f.anchors.limbs) {
      let planted=0,clear=0,last
      for(let i=0;i<=N;i++) {
        const pose=f.at(1+period*i/N),p=toe(pose,l)
        if(last&&p.distanceTo(last)<1e-5*f.svl)planted++
        clear=Math.max(clear,p.y);last=p
        assert.ok(reach(pose,l)<1.13,`${key}/${l.name} stays within reach at ${v} SVL/s`)
      }
      assert.ok(Math.abs(planted/N-duty(v))<.03,`${key}/${l.name} duty ${planted/N} at ${v} SVL/s`)
      assert.ok(clear>.04*f.svl&&clear<.12*f.svl,`${key}/${l.name} swing clearance ${clear/f.svl} SVL`)
    }
  }
})

test('planted lizard toes hold through a start, a dash, a stop and a bend on uneven ground',()=>{
  // Speeds in m/s at each time, joined by constant acceleration.
  const keys=[[0,0],[.5,0],[.8,.15],[1.3,.15],[1.5,.7],[1.8,.7],[2.1,0],[3,0]]
  const travel=t=>{
    let s=0
    for(let i=1;i<keys.length;i++) {
      const [a,u]=keys[i-1],[b,w]=keys[i]
      if(t<=a)break
      const d=Math.min(t,b)-a
      s+=d*(u+.5*(w-u)*d/(b-a))
    }
    return s
  }
  const uneven=makeSurface({height:(x,z)=>.3*x+.003*Math.sin(31*x+19*z)})
  for(const key of ['wall-lizard','sand-lizard']) for(const [terrain,radius] of [[ground,Infinity],[uneven,Infinity],[uneven,.3]]) {
    const f=runner(key,terrain,travel,radius,1.7)
    for(const l of f.anchors.limbs) {
      let last,before,slip=0,jump=0
      for(let i=0;i<=500;i++) {
        const t=i/200,p=toe(f.at(t),l),beat=f.beat(t,l)
        const v=(travel(t+.001)-travel(t-.001))/.002/f.svl
        if(last) {
          jump=Math.max(jump,p.distanceTo(last))
          if(before<beat&&beat<duty(v)-.02)slip=Math.max(slip,p.distanceTo(last))
        }
        last=p;before=beat
      }
      assert.ok(slip<.0006,`${key}/${l.name} slips ${slip} m in 5 ms`)
      assert.ok(jump<.022,`${key}/${l.name} jumps ${jump} m in 5 ms`)
    }
  }
})

test('lizard gait seeks to the same pose in any order',()=>{
  const f=runner('wall-lizard',ground,t=>.05*t*t,.3,.8)
  const copy=t=>f.at(t).skin.flatMap(m=>m.elements.slice())
  const forward=[.4,1.1,2.3,3.7].map(copy)
  const back=[3.7,2.3,1.1,.4].map(copy).reverse()
  assert.deepEqual(back,forward)
})
