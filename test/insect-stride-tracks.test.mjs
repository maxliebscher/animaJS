import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makeSurface} from '../src/frame.js'
import {fieldWalk} from '../src/field-walk.js'
import {insectStrideProfile,sampleInsectStrideTrack} from '../src/insect-stride-tracks.js'

const close=(a,b,epsilon=1e-8)=>assert.ok(Math.abs(a-b)<=epsilon,`${a} differs from ${b}`)

test('ant and cockroach profiles preserve measured six-foot timing and reusable samples',()=>{
  const ant=insectStrideProfile('ant')
  assert.equal(ant,insectStrideProfile('garden-ant'))
  assert.equal(ant.cycleSeconds,.10991)
  close(ant.meanDuty,.62681)
  assert.deepEqual(ant.duty,[.524,.524,.627,.627,.542,.542])
  assert.deepEqual(ant.phaseOffsets,[0,.5,.5,0,0,.5])
  close(ant.strideBodyLengths,.99,.02)
  close(ant.stanceSweepBodyLengths[2],.648,.002)
  const antSwing={}
  sampleInsectStrideTrack('ant',ant.duty[0]+(1-ant.duty[0])*.5,0,antSwing)
  close(antSwing.swing,.316,.01)
  close(antSwing.lift,.301,.02)

  const roach=insectStrideProfile('cockroach')
  close(roach.cycleSeconds,.334,.002)
  assert.deepEqual(roach.phaseOffsets,[0,.42,.53,0,.13,.54])
  assert.ok(Math.min(...roach.duty)>=.49&&Math.max(...roach.duty)<=.62)
  assert.equal(insectStrideProfile('beetle'),null)

  const sample={}
  assert.equal(sampleInsectStrideTrack('cockroach',0,2,sample),sample)
  assert.ok(sample.planted)
  close(sample.phase,.47)
  for(const [leg,at] of roach.phaseOffsets.entries()){
    assert.equal(sampleInsectStrideTrack('cockroach',at-.001,leg,sample).planted,false)
    assert.equal(sampleInsectStrideTrack('cockroach',at+.001,leg,sample).planted,true)
  }
  const duty=roach.duty[0],midSwing=duty+(1-duty)*.5
  sampleInsectStrideTrack('cockroach',midSwing,0,sample)
  assert.equal(sample.planted,false)
  close(sample.swing,.5)
  close(sample.lift,1)
  sampleInsectStrideTrack('cockroach',midSwing+1,0,sample)
  close(sample.phase,midSwing)
  assert.equal(sampleInsectStrideTrack('cockroach',0,6,sample),null)
  assert.equal(sampleInsectStrideTrack('unknown',0,0,sample),null)
})

test('measured ant and cockroach routes keep support planted through swing, pause and loop motion',()=>{
  for(const [key,motion,span] of [
    ['garden-ant','trail',.00618634],
    ['cockroach','scurry',.02595947],
  ]) {
    const model={
      key,motion,span,foot:-span*.09,
      feet:[
        [span*.08,-span*.09,-span*.10],[span*.08,-span*.09,span*.10],
        [0,-span*.09,-span*.13],[0,-span*.09,span*.13],
        [-span*.08,-span*.09,-span*.10],[-span*.08,-span*.09,span*.10],
      ],
      joints:[{row:0},{row:0},{row:1},{row:1},{row:2},{row:2}],
    }
    const walk=fieldWalk({model,ground:makeSurface(),phase:0})
    const profile=insectStrideProfile(key)
    const steps=key==='garden-ant'?9:36
    const rest=key==='garden-ant' ? .094 : .28
    const routeSeconds=profile.cycleSeconds*steps/(1-rest)
    const start=walk({seconds:0}).position.clone()
    const wrap=walk({seconds:routeSeconds})
    assert.ok(start.distanceTo(wrap.position)<1e-7,key+' route closes cleanly')
    const lastFeet=model.feet.map(()=>null)
    let lastBody=null,pauses=0,minSupport=6
    const duration=key==='garden-ant'?3:18
    const dt=1/240
    for(let seconds=0;seconds<=duration;seconds+=dt) {
      const pose=walk({seconds})
      assert.ok(pose.position.toArray().every(Number.isFinite),key+' finite body')
      const support=pose.feet.reduce((n,foot)=>n+Number(foot.planted),0)
      minSupport=Math.min(minSupport,support)
      assert.ok(support>=3,key+' keeps ground support')
      if(pose.action==='Pausing') {
        pauses++
        assert.equal(support,6,key+' pauses with every foot planted')
      }
      if(lastBody)assert.ok(pose.position.distanceTo(lastBody)<span*.16,key+' body path remains continuous')
      lastBody=pose.position.clone()
      for(let i=0;i<pose.feet.length;i++) {
        const foot=pose.feet[i]
        assert.ok(Number.isFinite(foot.position.y)&&foot.position.y>=-1e-8,key+' foot does not clip below support')
        if(foot.planted&&lastFeet[i])assert.ok(foot.position.distanceTo(lastFeet[i])<1e-7,key+' keeps stance foot fixed')
        lastFeet[i]=foot.planted?foot.position.clone():null
      }
    }
    assert.ok(pauses>=3,key+' reaches route pauses')
    assert.ok(minSupport>=3,key+' stays supported throughout the route')
  }
})
