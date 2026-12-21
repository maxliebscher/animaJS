import test from 'node:test'
import assert from 'node:assert/strict'
import {
  pigeonHold,storkStep,yardBirdGait,sampleHenDustTrack,samplePeacockDisplayTrack,peacockTrainRattleHz,
} from '../src/yard-bird-tracks.js'

test('pigeon eye stabilisation and the long-legged recovery stay in phase',()=>{
  const eye=u=>u+pigeonHold((u-.337)/2)
  assert.ok(Math.abs(eye(.33)-eye(0))<.021,'eye should stay over one spot')
  assert.ok(eye(.85)-eye(.5)>.74,'quick thrust after the hold')
  assert.ok(Math.abs(eye(1)-eye(0)-1)<1e-8)
  for(const u of [0,1]) {
    assert.equal(storkStep(u,0),u)
    assert.equal(storkStep(u,1),0)
  }
  assert.ok(storkStep(.23,0)<.1&&storkStep(.23,1)>.14)
  assert.ok(storkStep(.46,1)>.18&&storkStep(.46,0)<.38)
  for(let i=1;i<=128;i++)assert.ok(storkStep(i/128,0)>=storkStep((i-1)/128,0))
})

test('yard gait traces stay finite and preserve the observed same-foot periods',()=>{
  for(const key of ['hen','runner-duck','domestic-duck','domestic-drake','duckling','gosling']) {
    const gait=yardBirdGait(key)
    assert.ok(gait,key)
    if(gait.cycleHz!=null)assert.ok(gait.cycleHz>1&&gait.cycleHz<3,key)
    if(gait.stance!=null)assert.ok(gait.stance>.4&&gait.stance<.75,key)
    assert.ok(gait.bodyBob>=0&&gait.headCounter>=0&&gait.roll>=0,key)
  }
  assert.equal(yardBirdGait('eagle'),null)
})

test('hen dust landmarks use the measured low, rubbing and chest-lift phases',()=>{
  const out={}
  assert.equal(sampleHenDustTrack(0,out),out)
  assert.ok(out.headRise>.2&&out.silhouette<.95)
  sampleHenDustTrack(2,out)
  assert.ok(out.headRise<.03&&out.silhouette>1.4)
  sampleHenDustTrack(11,out)
  assert.ok(out.motion>30&&out.silhouette>1.3)
  sampleHenDustTrack(12,out)
  assert.ok(Math.abs(out.headRise-.257)<1e-9&&Math.abs(out.silhouette-.879)<1e-9)
})

test('peacock train opens, holds and folds within the action envelope',()=>{
  const out={}
  samplePeacockDisplayTrack(0,out)
  assert.equal(out.spread,0)
  samplePeacockDisplayTrack(2.6,out)
  assert.equal(out.spread,1)
  samplePeacockDisplayTrack(8.8,out)
  assert.equal(out.spread,1)
  samplePeacockDisplayTrack(12,out)
  assert.equal(out.spread,0)
  assert.equal(peacockTrainRattleHz,25.6)
})
