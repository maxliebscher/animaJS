import test from 'node:test'
import assert from 'node:assert/strict'
import {BufferGeometry,Float32BufferAttribute,Matrix4} from 'three'
import {birdGroundTrack,birdWaterTrack,sampleBirdGroundTrack,pigeonGaze,pigeonDip,wagtailPitch} from '../src/bird-behavior-tracks.js'
import {makeBird} from '../src/birds.js'
import {makeSurface} from '../src/frame.js'
import {buildBird} from '../tools/birds.mjs'

function specimen(key) {
  const built=buildBird(key)
  const parts=built.root.children.map(joint=>({part:joint.name,pivot:joint.position.clone(),geo:new BufferGeometry()}))
  return {...built,key,parts}
}

test('pigeon Vicon turns keep separate scan, step and probe timing',()=>{
  const q={}
  assert.equal(pigeonGaze(q,.54,false),q)
  assert.ok(q.yaw>.42&&q.roll>.067)
  pigeonGaze(q,.61,false)
  assert.ok(Math.abs(q.yaw)<.07&&q.roll<-.15)
  pigeonGaze(q,2.03,false)
  assert.ok(q.roll>.45)
  pigeonGaze(q,3.82,false)
  assert.ok(q.yaw<-1.14&&q.pitch>.15)
  pigeonGaze(q,3.82,true)
  assert.ok(q.yaw>-.4)
  for(const [walk,duration] of [[false,6.53],[true,5.05]]){
    const first={...pigeonGaze(q,0,walk)}
    for(const seconds of [-duration,2*duration])
      assert.deepEqual(pigeonGaze(q,seconds,walk),first)
  }
  assert.ok(pigeonDip(.794)>.999&&pigeonDip(.574)<.3&&pigeonDip(1.184)<.31)
  for(let i=0;i<320;i++)assert.ok(pigeonDip(i/100)>=0&&pigeonDip(i/100)<=1)
})

test('the owl follows the filmed side-to-frontal turn with its feet on the same socket',()=>{
  const model=specimen('barn-owl'),ground=makeSurface(),perch=()=>ground.frame
  const pose=makeBird({model,perch,activity:'perch'})
  const read=t=>pose({seconds:t/25}).transforms
  const foot=read(0).feet.map(f=>f.clone())
  const heading=f=>Math.atan2(read(f).head.elements[8],read(f).head.elements[10])
  const side=heading(70)
  assert.ok(side< -1.27&&Math.abs(heading(90)-side)<.01)
  assert.ok(heading(99)>-.2&&heading(142)>1.11)
  for(let f=0;f<=512;f++){
    const m=read(f)
    for(let i=0;i<2;i++)assert.ok(foot[i].equals(m.feet[i]))
    assert.ok(Math.abs(m.head.determinant()-1)<1e-8)
  }
  assert.ok(read(512).head.clone().equals(read(0).head))
})

test('the white wagtail holds the tail low after the sharp lift',()=>{
  assert.ok(wagtailPitch(28/25)<-.13&&wagtailPitch(140/25)>.25)
  assert.ok(wagtailPitch(0)===wagtailPitch(315/25))
})

test('sparrow foraging trace keeps its low bill posture and brief raised scan',()=>{
  assert.ok(birdGroundTrack('house-sparrow'))
  const out={}
  sampleBirdGroundTrack('house-sparrow',2,out)
  assert.ok(out.headDip>.85)
  sampleBirdGroundTrack('house-sparrow',2.3,out)
  assert.ok(out.headDip<.35)
  assert.equal(out.action,'Foraging')
  sampleBirdGroundTrack('house-sparrow',2.5,out)
  assert.ok(out.headDip>.8)
})

test('crow bin-foraging trace lifts the head when food is retrieved',()=>{
  const out={}
  sampleBirdGroundTrack('carrion-crow',5.4,out)
  assert.ok(out.headDip>.8)
  assert.equal(out.action,'Foraging')
  sampleBirdGroundTrack('carrion-crow',5.8,out)
  assert.ok(out.headDip<.3)
  assert.equal(out.action,'Looking around')
  assert.equal(birdGroundTrack('mallard'),null)
})

test('wild duck and goose swim traces keep the above-water motion shallow',()=>{
  for(const key of ['mallard','greylag-goose']) {
    const track=birdWaterTrack(key)
    assert.ok(track,key)
    assert.ok(track.heave>=0&&track.heave<=.03,key+' heave')
    assert.ok(track.pitch>=0&&track.pitch<=.03,key+' pitch')
    assert.ok(track.dip>=0&&track.dip<=.05,key+' head dip')
    assert.ok(track.headDip>=0&&track.headDip<=.2,key+' head envelope')
  }
  assert.equal(birdWaterTrack('barn-owl'),null)
})

test('adult mallard and greylag swim tracks do not invent a dabble',()=>{
  const water=makeSurface()
  for(const key of ['mallard','greylag-goose']) {
    const sample=makeBird({model:specimen(key),water,activity:'swim'})
    for(const seconds of [0.2,1.4,2.8,4.0])assert.equal(sample({seconds}).action,'Swimming',key)
  }
})

test('magpies and starlings walk to feed, hopping birds do not',()=>{
  for(const key of ['magpie','starling']) {
    const model=specimen(key)
    for(const p of model.parts) p.geo.setAttribute('position',new Float32BufferAttribute([-.02,-.11,-.01,.015,-.13,0,.04,-.12,.01],3))
    const sample=makeBird({model,ground:makeSurface(),activity:'ground',path:(t,out)=>out.set(.3*t,0)})
    let low=Infinity,high=-Infinity,planted=0
    for(let t=0;t<3;t+=1/30) {
      const pose=sample({seconds:t})
      assert.ok(pose.transforms.mantle&&!pose.transforms.armL,'wings stay folded')
      assert.ok(Math.abs(pose.position.x-.3*t)<.05)
      const soles=pose.transforms.feet.map(m=>m.clone().premultiply(new Matrix4().makeTranslation(pose.position)).elements[13])
      low=Math.min(low,...soles);high=Math.max(high,...soles)
      if(Math.min(...soles)<low+.004)planted++
    }
    assert.ok(high-low>.004,'feet are lifted in turn')
    assert.ok(planted>60,'one foot carries the bird')
  }
  assert.throws(()=>makeBird({model:specimen('blackbird'),ground:makeSurface(),activity:'ground'}),RangeError)
})
