import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Vector3} from 'three'
import {insectLibrary,disposeInsectLibrary} from '../src/catalog.js'
import {makeSurface} from '../src/frame.js'
import {makeMammal} from '../src/mammals.js'
import {smallMeasures} from '../src/wildlife-gaits.js'
import {sampleBurrowTrack,burrowTrackInfo} from '../src/burrow-tracks.js'

async function read(level){
  const buffer=await readFile(new URL('../assets/animals-mammals'+level+'.glb',import.meta.url))
  return new GLTFLoader().parseAsync(new Uint8Array(buffer).buffer,'')
}
const models=insectLibrary(await read(''),await read('-far'))
test.after(()=>disposeInsectLibrary(models))

test('Eastern-mole proxy keeps its measured asymmetric compacting stroke and closes smoothly',()=>{
  const start=sampleBurrowTrack('european-mole','dig',0)
  const pullEnd=sampleBurrowTrack('european-mole','dig',start.period*start.powerFraction)
  const returnMid=sampleBurrowTrack('european-mole','dig',start.period*(start.powerFraction+.5*start.recoveryFraction))
  const end=sampleBurrowTrack('european-mole','dig',start.period)
  assert.equal(start.frequencyHz,1.91)
  assert.ok(Math.abs(start.period-1/1.91)<1e-12)
  assert.equal(start.powerSeconds,.36)
  assert.equal(start.recoverySeconds,.18)
  assert.ok(start.powerFraction>start.recoveryFraction)
  assert.equal(start.paw,0)
  assert.ok(pullEnd.paw>.999)
  assert.ok(pullEnd.strokeMetres<-.03)
  assert.ok(returnMid.paw>0&&returnMid.paw<1)
  assert.ok(Math.abs(end.paw)<1e-10)
  assert.ok(Math.abs(end.strokeMetres)<1e-10)
  assert.equal(sampleBurrowTrack('european-mole','dig',0,Math.PI).phase,.5)
  assert.equal(burrowTrackInfo.mole.frequencyHz,1.91)
})

test('measured forage tracks are finite, entry-smoothed and hold the final observed posture',()=>{
  const records=[
    ['common-shrew',8],['common-vole',20],['wood-mouse',13],['european-hamster',9],
    ['european-ground-squirrel',6],['alpine-marmot',5.7],
  ]
  for(const [key,duration] of records){
    const start=sampleBurrowTrack(key,'forage',0)
    const fitted=sampleBurrowTrack(key,'forage',.32)
    const held=sampleBurrowTrack(key,'forage',duration)
    const after=sampleBurrowTrack(key,'forage',duration+2)
    assert.ok(start&&fitted&&held,key)
    assert.equal(Math.abs(start.bodyPitch),0,key+' starts without a pose snap')
    assert.equal(Math.abs(start.headPitch),0,key+' starts without a head snap')
    for(const value of [fitted.bodyPitch,fitted.headPitch,held.bodyPitch,held.headPitch])
      assert.ok(Number.isFinite(value),key)
    assert.deepEqual(after,held,key+' clamps at the last measured pose')
    assert.equal(fitted.duration,duration,key)
  }
  assert.ok(sampleBurrowTrack('european-ground-squirrel','forage',.32).upright>1)
  assert.ok(sampleBurrowTrack('alpine-marmot','forage',3).upright>.5)
  assert.ok(sampleBurrowTrack('european-hamster','forage',4).headPitch<-.55)
  assert.ok(Math.abs(sampleBurrowTrack('common-vole','forage',.32).pawForward-.224*.55)<1e-12)
  assert.ok(Math.abs(sampleBurrowTrack('wood-mouse','forage',.32).pawForward-.688*.35)<1e-12)
  assert.equal(sampleBurrowTrack('edible-dormouse','forage',4),null)
  const climbing=sampleBurrowTrack('edible-dormouse','climb',5)
  assert.ok(climbing&&Number.isFinite(climbing.bodyPitch)&&Number.isFinite(climbing.headPitch))
  assert.equal(climbing.duration,16)
  assert.equal(sampleBurrowTrack('wood-mouse','walk',4),null)
})

test('dormouse trunk posture is strength-driven and leaves the walking foot solver intact',()=>{
  const model=models.get('edible-dormouse')
  const input={seconds:4,gait:'walk',strideWeight:0,actionTime:4,onTrunk:{stage:'climb'}}
  const sample=strength=>makeMammal({model,ground:makeSurface(),phase:.19})({...input,climbing:strength})
  const grounded=sample(0),leaning=sample(.5),clinging=sample(1)
  const different=(a,b)=>a.skin.some((matrix,i)=>matrix.elements.some((value,j)=>value!==b.skin[i].elements[j]))
  assert.equal(grounded.state,leaning.state)
  assert.equal(leaning.state,clinging.state)
  assert.ok(different(grounded,leaning))
  assert.ok(different(leaning,clinging))
  const from=new Vector3(),to=new Vector3()
  for(const pose of [grounded,leaning,clinging]){
    assert.ok(pose.skin.every(matrix=>matrix.elements.every(Number.isFinite)&&matrix.determinant()>0))
    assert.ok(pose.paws.every(paw=>paw.position.toArray().every(Number.isFinite)))
    for(let i=0;i<4;i++){
      const joint=18+i*4,leg=model.anchors.legs[i]
      for(let j=1;j<4;j++){
        from.fromArray(leg[j]).applyMatrix4(pose.skin[joint+j-1])
        to.fromArray(leg[j]).applyMatrix4(pose.skin[joint+j])
        assert.ok(from.distanceTo(to)<1e-8)
      }
    }
  }
})

test('running small mammals keep their limb lengths and distinct support patterns',()=>{
  for(const key of ['wood-mouse','common-shrew','common-vole','edible-dormouse','european-mole']){
    const model=models.get(key),[,,,,,stride]=smallMeasures[key],dt=.14
    const sample=makeMammal({model,activity:'run',path:(t,out)=>out.set(t*stride/dt,0)})
    const rows=model.anchors.legs.map(row=>row.map(v=>new Vector3(...v)))
    const a=new Vector3(),b=new Vector3(),last=new Array(4),v=new Vector3(),previous=[]
    let flights=0,staggered=false
    for(let i=0;i<=400;i++){
      const q=i/400,p=sample({seconds:q*dt,stridePhase:q,strideSeconds:dt})
      if(!p.paws.some(v=>v.toeDown))flights++
      if(p.paws[0].toeDown!==p.paws[1].toeDown)staggered=true
      if(key==='wood-mouse')assert.equal(p.paws[2].toeDown,p.paws[3].toeDown)
      for(let j=0;j<4;j++){
        const d=18+4*j,row=rows[j]
        for(let k=0;k<3;k++){
          a.copy(row[k]).applyMatrix4(p.skin[d+k])
          b.copy(row[k+1]).applyMatrix4(p.skin[d+k+1])
          const scale=a.distanceTo(b)/row[k].distanceTo(row[k+1])
          assert.ok(Math.abs(1-scale)<.018,key+' stretched at '+q)
          if(k===0){
            if(i)v.subVectors(b,last[j]).multiplyScalar(400/-model.foot)
            if(i>1)assert.ok(v.distanceTo(previous[j])<2.8,key+' jerk at '+q)
            last[j]??=new Vector3()
            previous[j]??=new Vector3()
            last[j].copy(b)
            previous[j].copy(v)
          }
        }
      }
    }
    if(['common-vole','common-shrew','european-mole'].includes(key))assert.equal(flights,0,key)
    if(key==='wood-mouse')assert.ok(staggered&&flights>10&&flights<45)
  }
})

test('feeding and digging forelimbs keep reach, order and floor clearance through entry and recovery',()=>{
  const keys=['european-mole','common-vole','wood-mouse','common-shrew']
  for(const key of keys){
    const model=models.get(key),a=model.anchors
    const gait=key==='european-mole'?'dig':'forage'
    const sample=makeMammal({model,activity:gait,phase:.51})
    const span=a.chest[0]-a.hips[0],last=[new Vector3(),new Vector3()]
    const start=new Vector3(),end=new Vector3()
    for(let i=0;i<422;i++){
      const t=i/120,pose=sample({seconds:t,actionTime:t})
      const nose=start.fromArray(a.nose).applyMatrix4(pose.skin[9])
      assert.ok(nose.y+pose.position.y>0,key+' buried its muzzle')
      for(let j=0;j<2;j++){
        const toe=pose.paws[j].toe
        const leg=a.legs[j]
        if(i)assert.ok(last[j].distanceTo(toe)<span*.05,key+' wrist snapped at '+t)
        last[j].copy(toe)
        for(let k=0;k<3;k++){
          start.fromArray(leg[k])
          end.fromArray(leg[k+1])
          const bind=start.distanceTo(end)
          const b=pose.skin[18+4*j+k]
          const posed=start.applyMatrix4(b).distanceTo(end.applyMatrix4(b))
          assert.ok(Math.abs(posed/bind-1)<.021,key+' stretched at '+t)
        }
        if(key==='common-vole'&&t>.35){
          assert.ok(!pose.paws[j].toeDown&&toe.y>span*.1)
          assert.ok(pose.paws[2].toeDown&&pose.paws[3].toeDown)
        }
      }
    }
  }
})
