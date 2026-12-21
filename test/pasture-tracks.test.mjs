import test from 'node:test'
import assert from 'node:assert/strict'
import {pastureWalk,readPasture,PASTURE_BODY,PASTURE_LIMB} from '../src/pasture-tracks.js'

test('supported pasture walk curves carry finite measured timing and twelve normalized samples',()=>{
  for(const key of ['sheep','adultGoat','goat','wildBoar','pig','camelid','donkey','calf']){
    const gait=pastureWalk[key]
    assert.ok(gait.period>0,key+' has a positive measured period')
    assert.ok(gait.foreTD>=0&&gait.foreTD<1,key+' keeps fore touchdown within one cycle')
    assert.ok(gait.confidence&&gait.frontConfidence&&gait.hindConfidence&&gait.foreConfidence,key+' gates the measured limbs')
    for(const curve of [gait.body,gait.front,gait.hind]){
      assert.equal(curve.length,12,key+' stores twelve equal phase samples')
      for(const row of curve){
        assert.equal(row.length,4,key+' stores the documented four lanes')
        assert.ok(row.every(Number.isFinite),key+' samples remain finite')
      }
    }
  }
  const pig=pastureWalk.pig
  assert.equal(pig.period,(24-3)/30)
  assert.equal(pig.foreTD,(24-18)/21)
  assert.ok(pig.front[8][0]<-.22&&pig.front[0][0]>.2,'porcine stance moves back relative to the shoulder')
  assert.ok(pig.hind[10][1]>pig.hind[5][1]+.045,'the hind toe lifts after breakover')
  assert.equal(PASTURE_BODY.pitch,0)
  assert.equal(PASTURE_LIMB.reach,0)
})

test('pasture phase sampling wraps cyclically and handles unsupported inputs',()=>{
  const curve=pastureWalk.sheep.front
  for(let lane=0;lane<4;lane++){
    assert.equal(readPasture(curve,0,lane),readPasture(curve,1,lane))
    assert.equal(readPasture(curve,-.25,lane),readPasture(curve,.75,lane))
    assert.ok(Number.isFinite(readPasture(curve,.137,lane)))
  }
  assert.equal(readPasture(null,0,0),0)
  assert.equal(readPasture(curve,NaN,0),0)
  assert.equal(readPasture(curve,0,4),0)
  assert.equal(readPasture(curve,0,.5),0)
})
