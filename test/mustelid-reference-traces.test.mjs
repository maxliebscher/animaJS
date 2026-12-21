import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {buildMustelid} from '../tools/mustelids.mjs'
import {makeMustelid} from '../src/mustelids.js'

const weaselKey='least-weasel'
const model={...buildMustelid(weaselKey),key:weaselKey}
const anchors=model.anchors
const bodyLength=new Vector3(...anchors.nose).distanceTo(new Vector3(...anchors.tail))

function weaselSample(){return makeMustelid({model,phase:0})}
function ratio(pose){
  const nose=new Vector3(...anchors.nose).applyMatrix4(pose.skin[4])
  const hips=new Vector3(...anchors.hips).applyMatrix4(pose.skin[0])
  return (nose.y-hips.y)/bodyLength
}

test('least-weasel alert follows the traced rear, holds on hind feet, and returns smoothly',()=>{
  const resting=weaselSample()({seconds:0,actionTime:0,gait:'alert'})
  const raised=weaselSample()({seconds:18,actionTime:.8,gait:'alert'})
  const released=weaselSample()({seconds:18.25,actionTime:2.25,gait:'alert'})
  const restingRatio=ratio(resting),raisedRatio=ratio(raised),releasedRatio=ratio(released)
  assert.ok(raisedRatio>.70&&raisedRatio<.84,'the torso and muzzle reach the source upright profile')
  assert.ok(raisedRatio-restingRatio>.48,'alert rearing visibly extends the torso')
  assert.ok(Math.abs(releasedRatio-restingRatio)<.025,'the sampled lowering returns to the ordinary alert pose')
  assert.equal(raised.paws[0].planted,false,'raised forepaw leaves the ground')
  assert.equal(raised.paws[1].planted,false,'raised forepaw leaves the ground')
  assert.ok(raised.paws[0].position.y>.045&&raised.paws[1].position.y>.045,'both forepaws fold clear of the ground')
  assert.equal(raised.paws[2].planted,true,'left hind paw supports the rear')
  assert.equal(raised.paws[3].planted,true,'right hind paw supports the rear')
  assert.ok(raised.skin.every(matrix=>matrix.elements.every(Number.isFinite)&&matrix.determinant()>0),
    'all posed joints remain finite and non-reflected')
})

test('the traced alert transfer respects local action time and stays continuous at 30 Hz',()=>{
  const sample=weaselSample()
  assert.ok(ratio(sample({seconds:31,actionTime:.5,gait:'alert'}))>.70,
    'local action time places the rear independently of world time')
  let previousRatio=null,previousForepaw=null,maxRatioStep=0,maxForepawStep=0
  for(let i=0;i<=Math.ceil(2.25*240);i++){
    const pose=sample({seconds:i/240,actionTime:i/240,gait:'alert'})
    const currentRatio=ratio(pose)
    if(previousRatio!=null){
      maxRatioStep=Math.max(maxRatioStep,Math.abs(currentRatio-previousRatio))
      maxForepawStep=Math.max(maxForepawStep,pose.paws[0].position.distanceTo(previousForepaw))
    }
    previousRatio=currentRatio
    previousForepaw=pose.paws[0].position.clone()
  }
  assert.ok(maxRatioStep<.02,'torso rise and fold have no pose pop at sampled frame rate')
  assert.ok(maxForepawStep<.006,'the lifted forepaw path remains smooth')
})

test('stoat uses a restrained same-genus alert rear without changing its walk',()=>{
  const stoat={...buildMustelid('stoat'),key:'stoat'}
  const sample=makeMustelid({model:stoat,phase:0})
  const upright=sample({seconds:.8,actionTime:.8,gait:'alert'})
  const ordinary=makeMustelid({model:stoat,phase:0})({seconds:.8,actionTime:.8,gait:'walk',strideWeight:0})
  const near=new Vector3(...stoat.anchors.nose).applyMatrix4(upright.skin[4])
  const hip=new Vector3(...stoat.anchors.hips).applyMatrix4(upright.skin[0])
  const span=new Vector3(...stoat.anchors.nose).distanceTo(new Vector3(...stoat.anchors.tail))
  assert.ok((near.y-hip.y)/span>.38,'the qualitative stoat upright alert is deliberately shallower')
  assert.ok(upright.paws[0].position.y>.02&&!upright.paws[0].planted,'stoat forepaws lift modestly')
  assert.ok(ordinary.paws.every(paw=>paw.planted),'the alert cue does not alter the regular walk solver')
})

test('weasel and stoat rotate the spine over the hips without stretching the shoulder sleeve',()=>{
  for(const key of [weaselKey,'stoat']){
    const m=key===weaselKey?model:{key,...buildMustelid(key,true)}
    const a=m.anchors,pose=makeMustelid({model:m,activity:'alert'})
    const ref=new Vector3(...a.chest).distanceTo(new Vector3(...a.hips))
    const neck=new Vector3(...a.head).distanceTo(new Vector3(...a.chest))
    const point=new Vector3(),tip=new Vector3()
    for(let i=0;i<292;i++){
      const t=i/120,{skin}=pose({seconds:t,actionTime:t})
      point.fromArray(a.chest).applyMatrix4(skin[2])
      tip.fromArray(a.hips).applyMatrix4(skin[0])
      assert.ok(Math.abs(point.distanceTo(tip)/ref-1)<.021,key+' extended spine')
      tip.fromArray(a.head).applyMatrix4(skin[4])
      assert.ok(Math.abs(point.distanceTo(tip)/neck-1)<.01,key+' extended neck')
      for(let j=0;j<2;j++){
        point.fromArray(a.legs[j][0]).applyMatrix4(skin[2])
        tip.fromArray(a.legs[j][0]).applyMatrix4(skin[18+4*j])
        assert.ok(point.distanceTo(tip)<-m.foot*.114,key+' detached shoulder')
      }
    }
  }
})
