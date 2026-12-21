import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Matrix4} from 'three'
import {buildBankMammal} from '../tools/riverbank.mjs'
import {makeBankMammal} from '../src/riverbank.js'
import {makeWoodland} from '../src/woodland.js'

import {buildWoodland} from '../tools/woodland.mjs'

// Measure the deformed skeleton. Comparing a track with the same table
// would miss, for example, a reversed retarget or a disconnected jaw.
function markers(key,activity){
  const land=key==='red-squirrel'||key==='hedgehog'||key.endsWith('rabbit')||key==='german-giant'
  const model={key,...(land?buildWoodland:buildBankMammal)(key,true)},m=model.anchors
  const pose=(land?makeWoodland:makeBankMammal)({model,activity})
  const at=(p,anchor,b)=>new Vector3(...m[anchor]).applyMatrix4(p.skin[b])
  const relative=new Matrix4()
  return (t,stridePhase=t,lookYaw=0)=>{
    const p=pose({seconds:t,actionTime:t,stridePhase,lookYaw})
    const hip=at(p,'hips',0),rib=at(p,'chest',2),head=at(p,'head',4),l=m.chest[0]-m.hips[0]
    const angle=i=>relative.copy(p.skin[4]).invert().multiply(p.skin[i]).elements[1]
    const tip=key==='red-squirrel'?new Vector3(...m.brush[8]).applyMatrix4(p.skin[17]):null
    const nose=at(p,'nose',4)
    return {tail:tip?(tip.y+p.position.y)/l:0,nose:(nose.y+p.position.y)/l,side:nose.z/l,
      back:(rib.y+p.position.y)/l,rise:(head.y-hip.y)/l,reach:(head.x-hip.x)/l,
      lift:(rib.y-hip.y)/l,length:(rib.x-hip.x)/l,ear:angle(5),mouth:-angle(9),flight:p.flight}
  }
}

test('a listening rabbit pauses partway up, retracts its head and turns the ears',()=>{
  const wild=markers('wild-rabbit','alert'),lop=markers('lop-rabbit','alert')
  const a=wild(0),b=wild(.4),c=wild(.48),d=wild(1.53)
  assert.ok(b.rise-a.rise>.15&&Math.abs(c.rise-b.rise)<.022&&d.rise-c.rise>.26)
  assert.ok(a.reach-d.reach>.33&&d.lift-b.lift>.12)
  assert.ok(a.ear-d.ear>.23&&lop(0).ear-lop(1.53).ear<.15)
})

test('the rabbit lengthens before the crest, pitches down and gathers its spine after contact',()=>{
  for(const key of ['wild-rabbit','german-giant']){
    const run=markers(key,'run'),start=run(0),crest=run(.25),reach=run(.5),tuck=run(.875)
    assert.ok(!start.flight&&crest.flight&&reach.flight&&!tuck.flight)
    // The last planted push is already lengthening the back at phase
    // zero. Compare with the fully gathered phase on the preceding stride.
    assert.ok(crest.length-tuck.length>.235&&crest.lift-reach.lift>.23)
    assert.ok(crest.length-start.length>.18&&crest.length<1.19)
    assert.ok(tuck.reach<crest.reach-.35&&tuck.length<start.length)
  }
})

test('the guinea pig jaw and torso run on different clocks, without a change at the loop seam',()=>{
  const chew=markers('guinea-pig','forage'),run=markers('guinea-pig','run')
  const open=chew(0).mouth
  assert.ok(open>.067&&chew(.32).mouth<.009&&Math.abs(open-chew(16/22).mouth)<1e-6)
  assert.ok(run(0).length-run(.2,.625).length>.045&&run(.12,.375).lift>run(.24,.75).lift+.09)
  assert.ok(Math.abs(run(.32,1).length-run(0).length)<1e-7)
})

test('the mouse launch is a single recoil, the rat carries a recurring head and back pulse',()=>{
  const launch=markers('house-mouse','run'),sniff=markers('house-mouse','alert')
  assert.ok(launch(.12,.5).rise-launch(0,.5).rise>.15)
  // The recurring bound has its own pitch. Measure recoil against
  // that same phase after the transient has expired.
  const neutral=launch(.6,.5).rise
  assert.ok(launch(.28,.5).rise<neutral-.064&&Math.abs(launch(.32,.5).rise-neutral)<.013)
  assert.ok(sniff(2.4).reach>sniff(3.8).reach+.035)
  for(const key of ['brown-rat','black-rat']){
    const walk=markers(key,'walk')
    assert.ok(walk(.25).length>walk(.625).length+.035&&walk(.375).rise>walk(.5).rise+.06)
  }
})

test('the red squirrel stretches at launch and carries the brush over a compact landing',()=>{
  const leap=markers('red-squirrel','run'),sniff=markers('red-squirrel','forage')
  const crest=leap(.08,.25),land=leap(.24,.75)
  // Apparent foreshortening is shared between rotation and flexion.
  // The back must compress, without stretching past its rig envelope.
  assert.ok(crest.length-land.length>.294&&land.tail-crest.tail>.27)
  for(let i=0;i<64;i++){
    const length=leap(.32*i/64,i/64).length
    assert.ok(length>.78&&length<1.19)
  }
  assert.ok(land.back<crest.back-.17&&leap(.16,.5).rise<0)
  assert.ok(sniff(.69).nose-sniff(0).nose>.36&&sniff(1.15).nose<.21)
})

test('hedgehog snout searches horizontally, beaver rises with the water between strokes',()=>{
  const search=markers('hedgehog','forage'),swim=markers('eurasian-beaver','swim')
  assert.ok(search(0,0,null).side-search(2,.5,null).side>.17)
  assert.ok(search(1.5).nose>.08&&search(1.5).nose<.13)
  assert.ok(swim(1,.125).nose-swim(2,.25).nose>.03&&swim(7,.875).back>swim(2,.25).back+.015)
  for(const t of [0,.5,1.1,2.1,3.8,5,7]){
    const p=swim(t)
    assert.ok(p.back<0&&p.nose>0)
  }
})
