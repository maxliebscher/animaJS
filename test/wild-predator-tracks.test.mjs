import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Vector3} from 'three'
import {insectLibrary,disposeInsectLibrary} from '../src/catalog.js'
import {makeSurface} from '../src/frame.js'
import {makeCarnivore} from '../src/carnivores.js'
import {sampleWildPredatorTrack,wildPredatorTrackInfo} from '../src/wild-predator-tracks.js'

const models=new Map()
for(const pack of ['predators','carnivores']){
  const buffer=await readFile(new URL(`../assets/animals-${pack}.glb`,import.meta.url))
  const distant=await readFile(new URL(`../assets/animals-${pack}-far.glb`,import.meta.url))
  for(const [key,model] of insectLibrary(await new GLTFLoader().parseAsync(new Uint8Array(buffer).buffer,''),
    await new GLTFLoader().parseAsync(new Uint8Array(distant).buffer,'')))models.set(key,model)
}
test.after(()=>disposeInsectLibrary(models))

test('lynx walk period follows two measured source cycles and keeps paw contacts supported',()=>{
  const expected=1.05,model=models.get('lynx'),ground=makeSurface()
  assert.ok(model)
  assert.equal(wildPredatorTrackInfo.lynxWalkPeriod,expected)
  assert.equal(sampleWildPredatorTrack('lynx','walk').period,expected)
  const sample=makeCarnivore({model,ground,activity:'walk',phase:.19,path:(t,out)=>out.set(.8*t,0)})
  const dt=1/240,last=Array(4).fill(false),onsets=Array.from({length:4},()=>[])
  for(let i=0;i<=Math.ceil(5.5/dt);i++){
    const time=i*dt,pose=sample({seconds:time}),support=pose.paws.filter(paw=>paw.planted).length
    assert.ok(support>=2,'lynx lost support at '+time.toFixed(3))
    for(const [limb,paw] of pose.paws.entries()){
      if(paw.planted&&!last[limb]&&time>.7)onsets[limb].push(time)
      last[limb]=paw.planted
      if(paw.planted)assert.ok(paw.toe.y>=-(-model.foot)*.006,'buried lynx toe at '+time.toFixed(3))
    }
  }
  for(const limb of [0,1]){
    const intervals=onsets[limb].slice(1).map((time,i)=>time-onsets[limb][i])
    assert.ok(intervals.length>=3)
    for(const interval of intervals)assert.ok(Math.abs(interval-expected)<dt*1.1,'measured lynx return '+interval)
  }
})

test('source-forage head tracks are finite, softly retargeted and isolated from cat and dog paths',()=>{
  for(const [key,duration] of [['red-fox',8.5],['brown-bear',3],['raccoon',15]]){
    const start=sampleWildPredatorTrack(key,'forage',0)
    const middle=sampleWildPredatorTrack(key,'forage',duration*.5)
    const end=sampleWildPredatorTrack(key,'forage',duration)
    const after=sampleWildPredatorTrack(key,'forage',duration+1)
    assert.ok(start&&middle&&end,key)
    assert.equal(start.duration,duration,key)
    for(const track of [start,middle,end])assert.ok(track.headDip>0&&track.headDip<.25,key+' head dip is bounded')
    assert.deepEqual(after,end,key+' holds the final measured cue')
  }
  assert.equal(sampleWildPredatorTrack('wolf','forage',2),null)
  assert.equal(sampleWildPredatorTrack('domestic-cat','forage',2),null)
  assert.equal(sampleWildPredatorTrack('border-collie','forage',2),null)
})

test('wild-forage signals lower only the traced predator muzzles without floor clipping',()=>{
  const ground=makeSurface(),joint=new Vector3()
  for(const key of ['red-fox','brown-bear','raccoon']){
    const model=models.get(key)
    assert.ok(model,key)
    const sample=makeCarnivore({model,ground,phase:.31})
    const pose=sniff=>sample({seconds:2,gait:'walk',strideWeight:0,actionTime:2,sniff,lookDown:0})
    const anchor=new Vector3(...model.anchors.nose)
    const clear=pose(0)
    const clearNose=joint.copy(anchor).applyMatrix4(clear.skin[4]).y+clear.position.y
    const foraging=pose(1)
    const forageNose=joint.copy(anchor).applyMatrix4(foraging.skin[4]).y+foraging.position.y
    assert.ok(clearNose-forageNose>.003*model.span,
      key+' measured forage drop was too small '+clearNose.toFixed(5)+' -> '+forageNose.toFixed(5))
    assert.ok(forageNose>=-(-model.foot)*.02,key+' forage muzzle clipped the ground')
    assert.ok(foraging.skin.every(matrix=>matrix.elements.every(Number.isFinite)),key+' non-finite pose')
  }
})

test('scent reaches follow the recorded low points without collapsing the neck',()=>{
  for(const key of ['red-fox','brown-bear','raccoon']){
    const model=models.get(key),a=model.anchors
    const radius=new Vector3(...a.head).distanceTo(new Vector3(...a.chest))
    const sample=makeCarnivore({model,activity:'walk',ground:makeSurface()})
    const point=new Vector3(),tip=new Vector3()
    let low=Infinity,high=-Infinity
    for(let i=0;i<911;i++){
      const t=i/60,p=sample({seconds:t,actionTime:t,sniff:Math.min(1,t/.35)})
      point.fromArray(a.head).applyMatrix4(p.skin[4])
      tip.fromArray(a.chest).applyMatrix4(p.skin[2])
      assert.ok(Math.abs(point.distanceTo(tip)/radius-1)<.081,key+' neck radius')
      const nose=point.fromArray(a.nose).applyMatrix4(p.skin[4])
      const clearance=(nose.y+p.position.y)/-model.foot
      assert.ok(clearance>.062,key+' nose entered the ground')
      if(i>22){
        low=Math.min(low,clearance)
        high=Math.max(high,clearance)
      }
    }
    assert.ok(low<.175&&high-low>.043,key+' missing search movement')
  }
})
