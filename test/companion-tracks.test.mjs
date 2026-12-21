import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {buildCarnivore} from '../tools/carnivores.mjs'
import {makeCarnivore} from '../src/carnivores.js'
import {companionLookDown,foxHeadDip} from '../src/companion-tracks.js'

const make=key=>({...buildCarnivore(key),key})

test('video-guided approach cues are bounded and enter / hold the observed low pose',()=>{
  const cat=make('domestic-cat'),collie=make('border-collie')
  assert.equal(companionLookDown('domestic-cat','stalk',0),.215)
  assert.ok(companionLookDown('domestic-cat','stalk',1.3)>.75)
  assert.ok(companionLookDown('border-collie','herd',1.7)>.84)
  assert.equal(companionLookDown('labrador','herd',1.7),0)
  assert.equal(companionLookDown('puppy','walk',1.7),0)

  const headY=(model,pose)=>new Vector3().fromArray(model.anchors.head)
    .applyMatrix4(pose.skin[4]).y+pose.position.y
  for(const [model,gait] of [[cat,'stalk'],[collie,'herd']]) {
    const sample=makeCarnivore({model})
    const beforeY=headY(model,sample({seconds:0,actionTime:0,gait}))
    const lowY=headY(model,sample({seconds:1.5,actionTime:1.5,gait}))
    assert.ok(lowY<beforeY,model.key+' lowers head into trace pose')
    let minPad=Infinity,minNose=Infinity
    for(let i=0;i<=180;i++) {
      const pose=sample({seconds:i/60,actionTime:i/60,gait})
      assert.ok(pose.skin.every(m=>m.elements.every(Number.isFinite)),model.key+' finite rig')
      if(model.key==='border-collie') {
        const nose=new Vector3().fromArray(model.anchors.nose).applyMatrix4(pose.skin[4])
        minNose=Math.min(minNose,nose.y+pose.position.y)
      }
      for(const foot of pose.paws) {
        assert.ok(foot.position.toArray().every(Number.isFinite),model.key+' finite paw')
        minPad=Math.min(minPad,foot.position.y)
      }
    }
    assert.ok(minPad>-0.018,model.key+' pads do not clip the floor: '+minPad)
    if(model.key==='border-collie')assert.ok(minNose>0,'collie muzzle stays above the floor: '+minNose)
  }
})

test('bark, pounce, puppy sniff, and grooming use the timed reference cues',()=>{
  const dog=make('farm-dog'),cat=make('domestic-cat'),puppy=make('puppy')
  const bark=makeCarnivore({model:dog})
  const jaw=actionTime=>{
    const pose=bark({seconds:8.2,stridePhase:.7,actionTime,gait:'bark'})
    return pose.skin[4].clone().invert().multiply(pose.skin[9]).elements[1]
  }
  assert.ok(jaw(.2072)<jaw(0)-.3)
  assert.ok(jaw(.6384)<jaw(.4)-.25)

  const leap=makeCarnivore({model:cat})
  // A skin matrix translation alone includes the effect of wrist roll.
  // Read the pad on the posed animal at the projected reach maximum.
  const forward=(jumpPhase,actionStyle)=>{
    const p=leap({seconds:1.1,gait:'jump',jumpPhase,actionStyle})
    return p.paws[0].position.clone().sub(p.position).dot(p.forward)
  }
  // A hunting strike opens both wrists near mid-flight and then
  // retracts them. The gap jump keeps reaching into the landing.
  for(const phase of [.46,.5,.53]){
    const strike=forward(phase,'pounce')
    assert.ok(strike>.31&&strike<.33,'tabby strike reaches the tracked target')
    assert.ok(strike>forward(phase),'paw leads the gap jumper at peak reach')
  }
  assert.ok(forward(.5,'pounce')-forward(.9,'pounce')>.1,'draws paws under the face')
  assert.ok(forward(.9)-forward(.9,'pounce')>.065,'longer reach into first support')
  let minPouncePad=Infinity,maxPounceStep=0,previousPaws=null
  for(let i=0;i<=60;i++) {
    const u=i/60,pose=leap({seconds:u,gait:'jump',jumpPhase:u,actionStyle:'pounce'})
    for(let j=0;j<pose.paws.length;j++) {
      minPouncePad=Math.min(minPouncePad,pose.paws[j].position.y)
      if(previousPaws)maxPounceStep=Math.max(maxPounceStep,pose.paws[j].position.distanceTo(previousPaws[j]))
    }
    previousPaws=pose.paws.map(p=>p.position.clone())
  }
  assert.ok(minPouncePad>-.002,'pounce keeps solved paws on or above the floor: '+minPouncePad)
  assert.ok(maxPounceStep<.12,'pounce paw targets stay continuous at 60 Hz: '+maxPounceStep)

  const sniff=makeCarnivore({model:puppy})
  const normalY=new Vector3().fromArray(puppy.anchors.nose)
    .applyMatrix4(sniff({seconds:.8,gait:'walk',stridePhase:.3}).skin[4]).y
  const sniffY=new Vector3().fromArray(puppy.anchors.nose)
    .applyMatrix4(sniff({seconds:.8,gait:'walk',stridePhase:.3,sniff:1,actionTime:.8}).skin[4]).y
  assert.ok(sniffY<normalY-.025,'sniff cue lowers the nose without changing gait')
  let minSniffNose=Infinity
  for(let i=0;i<=180;i++) {
    const t=i/60,pose=sniff({seconds:t,actionTime:t,gait:'walk',sniff:1})
    const nose=new Vector3().fromArray(puppy.anchors.nose).applyMatrix4(pose.skin[4])
    minSniffNose=Math.min(minSniffNose,nose.y+pose.position.y)
  }
  assert.ok(minSniffNose>0,'puppy sniff nose stays above the floor: '+minSniffNose)

  const groom=makeCarnivore({model:cat})
  const lick=groom({seconds:1,gait:'groom',actionTime:1}).skin[4].elements.slice()
  const face=groom({seconds:6.4,gait:'groom',actionTime:6.4}).skin[4].elements
  assert.ok(lick.some((x,i)=>x!==face[i]),
    'the observed grooming cycle moves the head target')
})

test('fox approach head angle follows tracked nose-to-neck offset without forcing a body crouch',()=>{
  const model=make('red-fox'),sample=makeCarnivore({model})
  assert.ok(foxHeadDip('red-fox','stalk',0)>.46)
  assert.ok(foxHeadDip('red-fox','stalk',2.5)<0)
  const bodyLength=Math.abs(model.anchors.tail[0]-model.anchors.neck[0])
  const neckOffset=actionTime=>{
    const pose=sample({seconds:actionTime,actionTime,gait:'stalk'})
    const nose=new Vector3().fromArray(model.anchors.nose).applyMatrix4(pose.skin[4])
    const neck=new Vector3().fromArray(model.anchors.neck).applyMatrix4(pose.skin[3])
    return (nose.y-neck.y)/bodyLength
  }
  const trace=[[0,.261],[.5,.249],[1,.186],[1.5,.115],[2,.046],[2.5,-.012],[3,-.042],[3.5,-.025]]
  for(const [t,drop] of trace) {
    const residual=neckOffset(t)+drop
    assert.ok(Math.abs(residual)<.035,`fox muzzle ratio at ${t}s fits trace within .035 body lengths (${residual.toFixed(3)})`)
  }
  assert.ok(neckOffset(0)<neckOffset(2.5),'muzzle rises relative to the neck as the fox pauses')
  let minPad=Infinity,maxFrameStep=0,previous=null
  for(let i=0;i<=240;i++) {
    const t=i/60,pose=sample({seconds:t,actionTime:t,gait:'stalk'})
    assert.ok(pose.skin.every(m=>m.elements.every(Number.isFinite)),'fox rig stays finite')
    for(let j=0;j<pose.paws.length;j++) {
      const pad=pose.paws[j].position
      assert.ok(pad.toArray().every(Number.isFinite),'fox paw stays finite')
      minPad=Math.min(minPad,pad.y)
      if(previous)maxFrameStep=Math.max(maxFrameStep,pad.distanceTo(previous[j]))
    }
    previous=pose.paws.map(p=>p.position.clone())
  }
  assert.ok(minPad>-.018,'fox pads stay above the floor: '+minPad)
  assert.ok(maxFrameStep<.12,'fox gait paw motion stays continuous at 60 Hz: '+maxFrameStep)
})
