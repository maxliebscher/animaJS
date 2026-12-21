import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { animalSpecies } from '../src/animals.js'
import { buildPoultry } from '../tools/poultry.mjs'
import { farmBirdKeys,waterFarmBirds } from '../tools/farm-birds.mjs'
import { makeBird } from '../src/birds.js'
import { youngBirdKeys } from '../src/gamebirds.js'
import { makeSurface } from '../src/frame.js'

const cache=new Map(),ground=makeSurface(),water=makeSurface()
function specimen(key,far=false) {
  const id=key+'/'+far
  if(cache.has(id))return cache.get(id)
  const built=buildPoultry(key,far)
  const parts=built.root.children.map(joint=>{
    joint.updateWorldMatrix(true,true)
    const inv=joint.matrixWorld.clone().invert(),geometries=[]
    joint.traverse(object=>{
      if(!object.isMesh)return
      const geo=object.geometry.clone()
      for(const name of Object.keys(geo.attributes))if(name!=='position')geo.deleteAttribute(name)
      geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,object.matrixWorld))
      geometries.push(geo)
    })
    return {part:joint.name,pivot:joint.position.clone(),copies:joint.userData.copies??1,geo:mergeGeometries(geometries)}
  })
  const model={...built,key,parts}
  cache.set(id,model)
  return model
}
function triangles(model) {
  return model.parts.reduce((n,p)=>n+(p.geo.index?.count??p.geo.attributes.position.count)/3*p.copies,0)
}
function finite(pose) {
  assert.ok(pose.position.toArray().every(Number.isFinite))
  for(const [name,value] of Object.entries(pose.transforms))for(const m of Array.isArray(value)?value:[value]) {
    if(m==null)continue
    assert.ok(m.elements.every(Number.isFinite),name)
    assert.ok(m.determinant()>0,name+' nondegenerate')
  }
}
function matrixSnapshot(pose) {
  return Object.fromEntries(Object.entries(pose.transforms).map(([k,v])=>[k,v==null?null:
    Array.isArray(v)?v.map(m=>m.toArray()):v.toArray()]))
}

test('farm birds retain recognisable proportions and matching LOD rigs within budgets',()=>{
  assert.equal(farmBirdKeys.length,12)
  const signatures=new Set()
  for(const key of farmBirdKeys) {
    const near=specimen(key),far=specimen(key,true),entry=animalSpecies[key]
    assert.equal(entry.kind,'bird',key)
    assert.deepEqual(near.anchors,far.anchors,key+' stable anchors')
    assert.deepEqual(near.parts.map(p=>[p.part,p.pivot.toArray(),p.copies]),
      far.parts.map(p=>[p.part,p.pivot.toArray(),p.copies]),key+' stable parts')
    assert.equal(Boolean(near.anchors.webbed),waterFarmBirds.has(key),key+' foot type')
    assert.ok(triangles(near)<=(key==='indian-peacock'?46000:42000),key+' near budget '+triangles(near))
    assert.ok(triangles(far)<=2400,key+' far budget '+triangles(far))
    const shape=near.anchors.width.map(v=>Math.round(v/entry.length*1000)).join('/')
    signatures.add(shape)
    for(const part of near.parts) {
      for(const a of Object.values(part.geo.attributes))for(const n of a.array)assert.ok(Number.isFinite(n),key+'/'+part.part)
      assert.ok(part.geo.index?.count>0,key+'/'+part.part)
    }
  }
  assert.equal(signatures.size,12,'distinct torso forms')
  const runner=specimen('runner-duck'),duck=specimen('domestic-drake')
  assert.ok(runner.anchors.head[1]/animalSpecies['runner-duck'].length>2*duck.anchors.head[1]/animalSpecies['domestic-drake'].length)
  const parts=specimen('indian-peacock').parts.filter(p=>p.part.startsWith('train'))
  assert.deepEqual(parts.map(p=>p.copies),[5,4,4,4],'17 sectors in four instanced draws')
  assert.equal(specimen('peahen').parts.filter(p=>p.part.startsWith('train')).length,0)
  const peacock=specimen('indian-peacock'),tail=peacock.parts.find(p=>p.part==='tail')
  tail.geo.computeBoundingBox()
  assert.ok(tail.geo.boundingBox.getSize(new T.Vector3()).x<animalSpecies['indian-peacock'].length*.24,
    'ordinary rectrices stay short and separate from the long train')
})

test('new ground birds walk, forage and stand on flat and curved terrain',()=>{
  const curved=makeSurface({radius:5,height:(x,z)=>.018*Math.sin(x*5)*Math.cos(z*4)})
  for(const key of farmBirdKeys)for(const surface of [ground,curved])for(const activity of ['walk','forage','alert']) {
    const model=specimen(key),sample=makeBird({model,ground:surface,activity,phase:.37})
    for(const t of [0,.31,1.1,2.4,6.7,11.3]) {
      const pose=sample({seconds:t})
      finite(pose)
      assert.equal(pose.flight,0,key+'/'+activity)
      assert.ok(pose.support.some(Boolean),key+' support foot')
      if(surface===ground) {
        const positions=model.parts.find(p=>p.part==='feet').geo.attributes.position,toe=new T.Vector3()
        for(const m of pose.transforms.feet)for(let i=0;i<positions.count;i++) {
          toe.fromBufferAttribute(positions,i).applyMatrix4(m)
          assert.ok(toe.y+pose.position.y>=-1e-5,key+'/'+activity+' foot clears soil')
        }
      }
    }
  }
})

test('downy babies never fly even when approach and flush controls are raised',()=>{
  for(const key of youngBirdKeys) {
    const model=specimen(key),wingControl={approach:0,flush:0}
    assert.throws(()=>makeBird({model,ground,water,activity:'flight'}),/cannot fly/)
    assert.throws(()=>makeBird({model,ground,water,activity:'flush'}),/cannot fly|Unsupported/)
    const walk=makeBird({model,ground,activity:'walk',wingControl})
    walk({seconds:0});wingControl.approach=1;wingControl.flush=1
    for(const t of [.1,1.5,8])assert.equal(walk({seconds:t}).flight,0,key)
  }
})

test('five farm waterbirds paddle bilaterally and honour swimming paths',()=>{
  for(const key of waterFarmBirds) {
    const model=specimen(key),path=(t,out)=>out.set(.11*t,.035*t)
    const sample=makeBird({model,ground,water,activity:'swim',path,phase:.31})
    for(const t of [0,.4,1.4,3.8]) {
      const pose=sample({seconds:t})
      finite(pose)
      assert.ok(Math.abs(pose.uv.x-.11*t)<1e-12,key+' follows path')
      assert.equal(pose.transforms.feet.length,2,key+' bilateral paddle')
      assert.notDeepEqual(pose.transforms.feet[0].toArray(),pose.transforms.feet[1].toArray(),key+' alternate feet')
      assert.equal(pose.transforms.armL,null,key+' folded wings')
      if(youngBirdKeys.has(key))assert.equal(pose.action,'Swimming',key+' no adult dabbling')
      if(key==='runner-duck') {
        const headAt=new T.Vector3().setFromMatrixPosition(pose.transforms.head)
        assert.ok(headAt.y+pose.position.y>model.anchors.width[1]*.6,'runner skull stays above water')
        const hip=new T.Vector3().fromArray(model.anchors.feet).applyMatrix4(pose.transforms.body)
        for(const m of pose.transforms.tibia)assert.ok(Math.abs(m.elements[12]-hip.x)+Math.abs(m.elements[13]-hip.y)<1e-12,
          'runner paddles start at the transformed hip')
      }
    }
  }
})

test('peacock train opens and folds through its own rigid sectors deterministically',()=>{
  const model=specimen('indian-peacock'),sample=makeBird({model,ground,activity:'display',phase:0})
  const folded=sample({seconds:0}),closed=new T.Vector3(0,1,0).transformDirection(folded.transforms.train00[0])
  const atZero=matrixSnapshot(folded),displayed=sample({seconds:4.7})
  finite(displayed)
  const open=new T.Vector3(0,1,0).transformDirection(displayed.transforms.train00[0])
  const other=new T.Vector3(0,1,0).transformDirection(displayed.transforms.train00[4])
  const plumeMatrices=model.parts.filter(p=>p.part.startsWith('train')).flatMap(p=>displayed.transforms[p.part])
  assert.equal(new Set(plumeMatrices).size,17,'independent shafts')
  assert.equal(new Set(plumeMatrices.map(m=>m.elements[6].toFixed(5))).size,17,'separate opening angles')
  assert.ok(displayed.display>.99)
  assert.ok(Math.abs(open.z-other.z)>1.5,'broad open fan')
  assert.ok(closed.x<-.8,'folded train trails behind')
  assert.ok(open.y>.3,'display raises train above back')
  const end=sample({seconds:11.9})
  assert.ok(end.display<.01)
  assert.deepEqual(matrixSnapshot(sample({seconds:0})),atZero,'seeking has no stale pose')
})

test('dust bathing settles, rolls, rakes and shakes without a flight state',()=>{
  for(const key of ['hen','domestic-quail','turkey-hen','peahen']) {
    const model=specimen(key),sample=makeBird({model,ground,activity:'dust-bathe',phase:0})
    const initial=sample({seconds:0}).position.y
    for(const t of [0,.7,1.6,3.5,6.7,9.7,11.9]) {
      const pose=sample({seconds:t})
      finite(pose)
      assert.equal(pose.flight,0,key)
      assert.equal(pose.state,'dust-bathe',key)
      const positions=model.parts.find(p=>p.part==='feet').geo.attributes.position,toe=new T.Vector3()
      for(const m of pose.transforms.feet)for(let i=0;i<positions.count;i++) {
        toe.fromBufferAttribute(positions,i).applyMatrix4(m)
        assert.ok(toe.y+pose.position.y>=-1e-5,key+' scratch foot clears soil')
      }
      if(t===3.5) {
        assert.ok(pose.position.y<initial,key+' crouches to substrate')
        assert.ok(Math.abs(pose.transforms.body.elements[6])>.5,key+' side rub')
        assert.ok(pose.transforms.armR,key+' litter-tossing wing')
      }
    }
  }
  assert.throws(()=>makeBird({model:specimen('domestic-pigeon'),ground,activity:'dust-bathe'}),/does not dust-bathe/)
})

test('living scenes can enter a gesture at local actionTime without waiting for global phase',()=>{
  const hen=makeBird({model:specimen('hen'),ground,activity:'walk',phase:1.9})
  const dust=hen({seconds:832.1,gait:'dust-bathe',actionTime:3.5})
  assert.equal(dust.state,'dust-bathe')
  assert.equal(dust.action,'Dust-bathing')
  assert.ok(Math.abs(dust.transforms.body.elements[6])>.5)
  const stand=hen({seconds:833,gait:'alert'})
  assert.equal(stand.state,'alert')
  assert.equal(stand.transforms.armL,null)
  const peacock=makeBird({model:specimen('indian-peacock'),ground,activity:'walk',phase:.7})
  assert.ok(peacock({seconds:913,gait:'display',actionTime:5}).display>.99)
  assert.ok(peacock({seconds:913.1,gait:'display',actionTime:0}).display<.01)
  assert.throws(()=>peacock({seconds:914,actionTime:NaN}),/actionTime/)
})

test('farm bird hocks connect both rigid sections to the moving toe socket',()=>{
  const keys=['hen','rooster','chick','turkey','guinea-fowl','domestic-duck','domestic-goose',...farmBirdKeys]
  const x=new T.Vector3(),y=new T.Vector3(),pivot=new T.Vector3(),ankle=new T.Vector3()
  for(const key of keys){
    const model=specimen(key,true),a=model.anchors
    const bouts=['walk','forage']
    if(a.webbed)bouts.push('swim')
    if(!a.young)bouts.push('flight')
    if(['hen','turkey-hen','rooster','guinea-fowl','domestic-quail','peahen'].includes(key))bouts.push('dust-bathe')
    for(const activity of bouts){
      const step=makeBird({model,ground,water,activity})
      for(let j=0;j<288;j++){
        const p=step({seconds:j/24}),m=p.transforms
        for(let i=0;i<2;i++){
          pivot.fromArray(a.hock).applyMatrix4(m.tibia[i])
          ankle.setFromMatrixPosition(m.shank[i])
          assert.ok(pivot.distanceTo(ankle)<1e-8,key+' ankle at '+j)
          x.fromArray(a.ball).sub(y.fromArray(a.hock)).applyMatrix4(m.shank[i])
          y.fromArray(a.ball).applyMatrix4(m.feet[i])
          assert.ok(x.distanceTo(y)<1e-8,key+' toes at '+j)
          assert.ok(Math.abs(m.shank[i].determinant()-1)<1e-7&&Math.abs(m.tibia[i].determinant()-1)<1e-7)
          if(activity!=='swim')assert.ok(ankle.y+p.position.y>-.025*model.foot,key+' hock above soil')
        }
      }
    }
  }
})

test('the hen steadies its head between thrusts and returns to a second patch of grain',()=>{
  const model=specimen('hen'),a=model.anchors
  const p=makeBird({model,ground,activity:'walk'})
  const eye=t=>new T.Vector3().setFromMatrixPosition(p({seconds:t}).transforms.head).x
  assert.ok(eye(.206)-eye(.067)>.021)
  const search=makeBird({model,ground,activity:'forage'})
  const gap=t=>{
    const f=search({seconds:t})
    return f.position.y+new T.Vector3(...a.beak).sub(new T.Vector3(...a.head)).applyMatrix4(f.transforms.head).y
  }
  assert.ok(gap(.51)<.009&&gap(.744)>.043&&gap(1.014)<.009&&gap(1.22)<.009)
})

test('the tom spreads separate rectrices and the folded peacock train clears the soil',()=>{
  const v=new T.Vector3(),axis=m=>new T.Vector3(0,1,0).transformDirection(m)
  for(const key of ['turkey','indian-peacock'])for(const far of [false,true]){
    const model=specimen(key,far),sample=makeBird({model,ground,activity:'display'})
    const parts=model.parts.filter(p=>/^(train|fan|hand|mantle)/.test(p.part))
    if(key==='turkey'){
      const pose=sample({seconds:91,actionTime:4.7}),x=pose.transforms
      assert.equal(x.fan.length,18)
      assert.ok(axis(x.fan[0]).angleTo(axis(x.fan[17]))>2.65)
      assert.ok(x.mantle&&!x.handR&&!x.handL)
      assert.ok(axis(x.mantle).angleTo(axis(x.body))>.695)
      assert.ok(x.fan.every(m=>Math.abs(m.determinant()-1)<1e-8))
      assert.ok(sample({seconds:92,actionTime:11.83}).transforms.mantle)
    }
    for(const gait of ['walk','forage','display'])for(let i=0;i<120;i++){
      const seconds=(gait==='display'?.1:.027)*i
      const pose=sample({seconds,gait,actionTime:seconds})
      let low=Infinity
      for(const {part,geo} of parts) {
        const transform=pose.transforms[part],a=geo.attributes.position
        if(!transform)continue
        for(const m of Array.isArray(transform)?transform:[transform])for(let j=0;j<a.count;j++){
          low=Math.min(low,v.fromBufferAttribute(a,j).applyMatrix4(m).y+pose.position.y)
        }
      }
      assert.ok(low>=-.0001,key+' '+gait+' '+seconds+' '+low)
    }
  }
})
