import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {blueFold,beeLift,beePitch,mothAim,flightTrace,wingMotion} from '../src/insect-flight-tracks.js'

const circle=2*Math.PI

test('wing guides close continuously and retain separate darter reversals',()=>{
  const keys=['common-blue','dragonfly','damselfly','honeybee','hawk-moth','hoverfly','common-midge']
  for(const key of keys){
    const trace=flightTrace({key,motion:key==='common-blue'?'flutter':null})
    assert.ok(trace,key+' missing stroke')
    const fore=new Vector3(),hind=new Vector3(),last=new Vector3()
    let foreRise=0,hindRise=0,forePeak=-1,hindPeak=-1
    for(let i=0;i<=200;i++){
      const phase=i/200
      wingMotion(fore,trace,circle*phase,false)
      wingMotion(hind,trace,circle*phase,true,.35)
      assert.ok(fore.length()<1.8&&hind.length()<1.8,key+' bounded stroke')
      if(i)assert.ok(last.distanceTo(fore)<.092,key+' discontinuity at '+phase)
      if(fore.x>forePeak){forePeak=fore.x;foreRise=phase}
      if(hind.x>hindPeak){hindPeak=hind.x;hindRise=phase}
      last.copy(fore)
    }
    assert.ok(wingMotion(fore,trace,0,false).distanceTo(last)<1e-8)
    if(key==='dragonfly'||key==='damselfly'){
      assert.ok(foreRise-hindRise>.04&&foreRise-hindRise<.11)
      // The hind stroke carries its own sweep even when the host sets zero delay.
      wingMotion(fore,trace,.29*circle,false)
      wingMotion(hind,trace,.29*circle,true)
      assert.ok(hind.x-fore.x>.46&&hind.y-fore.y>.037)
    }
  }
})

test('takeoff rises through peak pitch, the blue folds on the rock and the moth tracks a flower',()=>{
  let lift=0,peak=0,at=0
  for(let i=0;i<=200;i++){
    const u=i/200,next=beeLift(u)
    assert.ok(next>=lift&&next<=1,'bee lift at '+u)
    if(beePitch(u)>peak){peak=beePitch(u);at=u}
    lift=next
    assert.ok(Math.abs(mothAim(u))<.145)
  }
  assert.equal(lift,1)
  assert.ok(peak>.86&&at>.42&&at<.54)
  assert.ok(Math.abs(beePitch(0))+Math.abs(beePitch(1))<.001)
  assert.ok(blueFold(.625)>blueFold(0)+1.16)
  assert.equal(blueFold(0),blueFold(1))
  assert.equal(mothAim(0),mothAim(1))
})
