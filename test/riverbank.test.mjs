import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3 } from 'three'
import { buildBankMammal, bankMammalKeys } from '../tools/riverbank.mjs'
import { makeBankMammal, bankGaits } from '../src/riverbank.js'
import { makeSurface } from '../src/frame.js'
import {ratArm} from '../src/rodent-tracks.js'
import {bankMeasures} from '../src/wildlife-gaits.js'

const keys = [
  'eurasian-beaver', 'coypu', 'muskrat', 'water-vole',
  'alpine-marmot', 'european-hamster', 'european-ground-squirrel',
  'house-mouse','brown-rat','black-rat','guinea-pig',
]
const swimmers = new Set(keys.slice(0, 4))
const cache = new Map()

function modelFor(key, far = false) {
  const id = key + '/' + far
  if (!cache.has(id)) cache.set(id, buildBankMammal(key, far))
  return cache.get(id)
}

test('riverbank and barn builders return eleven distinct weighted rigs with matching LOD anchors', () => {
  assert.deepEqual(bankMammalKeys, keys)
  const spans = new Map()
  for (const key of keys) {
    const near = modelFor(key), far = modelFor(key, true)
    assert.ok(near.span > 0 && near.fit > 0 && near.foot < 0, key)
    assert.equal(near.anchors.skin, 34, key)
    assert.equal(near.anchors.legs.length, 4, key)
    assert.ok(near.anchors.legs.every(row => row.length === 5), key)
    assert.ok(near.anchors.nose.every(Number.isFinite), key)
    assert.equal(near.triangles, near.geometry.index.count / 3, key)
    assert.ok(near.triangles <= 39500, `${key} near: ${near.triangles}`)
    assert.ok(far.triangles <= 1800, `${key} far: ${far.triangles}`)
    assert.deepEqual(near.anchors, far.anchors, `${key} near/far anchors`)
    assert.equal(near.span, far.span, `${key} span`)
    assert.equal(near.fit, far.fit, `${key} fit`)
    assert.equal(near.foot, far.foot, `${key} foot`)
    for (const model of [near, far]) {
      const { geometry } = model, attributes = geometry.attributes
      assert.equal(attributes._blend.count, attributes.position.count, key)
      assert.equal(attributes._bones.count, attributes.position.count, key)
      assert.ok(attributes.position.array.every(Number.isFinite), key)
      assert.ok(attributes.normal.array.every(Number.isFinite), key)
      assert.ok(attributes.color.array.every(Number.isFinite), key)
      assert.ok(attributes._bones.array.every(bone => bone < 34), key)
      for (let i = 0; i < attributes._blend.array.length; i += 4) {
        assert.equal(attributes._blend.array[i] + attributes._blend.array[i + 1] +
          attributes._blend.array[i + 2] + attributes._blend.array[i + 3], 255, key)
      }
    }
    const bounds = new Box3().setFromBufferAttribute(near.geometry.attributes.position)
    assert.ok(!bounds.isEmpty(), key)
    assert.ok(bounds.max.x - bounds.min.x > near.span * 0.90, `${key} length`)
    assert.ok(bounds.max.y - bounds.min.y > Math.abs(near.foot) * 1.15, `${key} height`)
    spans.set(key, near.span)
  }
  assert.ok(spans.get('eurasian-beaver') > spans.get('coypu'))
  assert.ok(spans.get('coypu') > spans.get('muskrat'))
  assert.ok(spans.get('muskrat') > spans.get('water-vole'))
  assert.ok(spans.get('alpine-marmot') > spans.get('european-hamster'))
  assert.ok(modelFor('eurasian-beaver').anchors.tailWidth > modelFor('coypu').anchors.tailWidth * 4)
})

test('riverbank actions are species-specific, deterministic and cover the pose contract', () => {
  assert.deepEqual(bankGaits('eurasian-beaver'), ['swim', 'walk', 'forage', 'idle', 'alert'])
  assert.deepEqual(bankGaits('european-ground-squirrel'), ['walk', 'forage', 'alert', 'run', 'idle'])
  assert.throws(() => bankGaits('badger'), RangeError)
  for (const key of keys) {
    const model = modelFor(key)
    const sample = makeBankMammal({ model, phase: 0.31 })
    const gaits = bankGaits(key)
    assert.equal(sample({ seconds: 1.2 }).state, swimmers.has(key) ? 'swimming' : 'walking', key)
    const snapshots = new Map()
    for (const gait of gaits) {
      const pose = sample({ seconds: 1.35, gait, strideWeight: 0.83, stridePhase: 0.23,
        lookDown: 0.4, lookYaw: 0.17 })
      assert.equal(pose.skin.length, 34, key + '/' + gait)
      assert.ok(pose.skin.every(matrix => matrix.elements.every(Number.isFinite) && matrix.determinant() > 0),
        key + '/' + gait)
      assert.ok(pose.position.toArray().every(Number.isFinite), key + '/' + gait)
      assert.ok(pose.paws.every(paw => paw.position.toArray().every(Number.isFinite)), key + '/' + gait)
      snapshots.set(gait, pose.skin.map(matrix => matrix.toArray()))
      const repeat = sample({ seconds: 1.35, gait, strideWeight: 0.83, stridePhase: 0.23,
        lookDown: 0.4, lookYaw: 0.17 })
      assert.deepEqual(repeat.skin.map(matrix => matrix.toArray()), snapshots.get(gait), key + '/' + gait)
      if (gait === 'swim') {
        assert.equal(pose.state, 'swimming', key)
        assert.ok(pose.paws.every(paw => !paw.planted), key + ' paddles in water')
      }
      if (gait === 'run') assert.equal(pose.state, 'running', key)
    }
    const moved = sample({ seconds: 0.7, gait: gaits.includes('run') ? 'run' : 'walk' })
      .skin.map(matrix => matrix.toArray())
    const resting = sample({ seconds: 0.7, gait: 'idle' }).skin.map(matrix => matrix.toArray())
    assert.ok(moved.some((matrix, i) => matrix.some((value, j) => value !== resting[i][j])), key)
    const controls = makeBankMammal({
      model, phase: 0.31, path: (t, out) => out.set(0.18 * t, 0.006 * Math.sin(t)),
    })
    const neutral = controls({ seconds: 0.84, gait: 'walk', stridePhase: 0.04, lookYaw: 0, lookDown: 0 })
    const neutralSkin = neutral.skin.map(matrix => matrix.toArray())
    const shifted = controls({ seconds: 0.84, gait: 'walk', stridePhase: 0.29, lookYaw: 0.28, lookDown: 0.5 })
    const shiftedSkin = shifted.skin.map(matrix => matrix.toArray())
    assert.equal(controls({ seconds: 0.84, gait: 'walk', heading: 1.12 }).heading, 1.12, key + ' heading override')
    assert.ok(shiftedSkin.some((matrix, i) => matrix.some((value, j) => value !== neutralSkin[i][j])),
      key + ' stride/look controls')
    if (swimmers.has(key)) {
      const override = sample({ seconds: 0.7, gait: 'walk' })
      assert.equal(override.state, 'walking', key + ' frame gait override')
    }
  }
})

test('walking paws hold on curved moving paths, and idle poses follow inverted ground', () => {
  const curved = makeSurface({
    height: (x, z, t) => 0.004 * Math.sin(8 * x + 0.3 * t) + 0.0025 * Math.cos(11 * z - 0.2 * t),
  })
  const inverted = makeSurface({
    up: new Vector3(0, -1, 0), height: (x, z, t) => 0.003 * Math.sin(7 * x + 0.15 * t),
  })
  const path = (t, out) => out.set(0.048 * t, 0.014 * Math.sin(1.7 * t))
  const stopped = (_t, out) => out.set(0.012, -0.004)
  for (const key of keys) {
    const model = modelFor(key)
    const sample = makeBankMammal({ model, ground: curved, path, phase: 0.28 })
    const previous = Array.from({ length: 4 }, () => new Vector3())
    const held = [false, false, false, false]
    let contacts = 0
    for (let i = 0; i < 480; i++) {
      const pose = sample({ seconds: i / 120, gait: 'walk', strideWeight: 0.94 })
      for (let j = 0; j < pose.paws.length; j++) {
        const paw = pose.paws[j]
        if (paw.planted) {
          if (held[j]) assert.ok(previous[j].distanceTo(paw.position) < 1e-6, `${key} paw ${j} slid`)
          previous[j].copy(paw.position)
          contacts++
        }
        held[j] = paw.planted
      }
    }
    assert.ok(contacts > 350, key + ' has stance support')
    const upsideDown = makeBankMammal({ model, ground: inverted, path: stopped, phase: 0.52 })
    const pose = upsideDown({ seconds: 1.4, gait: 'idle' })
    assert.ok(pose.up.dot(new Vector3(0, -1, 0)) > 0.999, key + ' follows inverted ground')
    assert.ok(pose.paws.every(paw => paw.position.toArray().every(Number.isFinite)), key)
  }
})

test('feeding transfers support to the haunches or alternates the forefeet',()=>{
  for(const key of keys){
    const sample=makeBankMammal({model:modelFor(key),activity:'forage'})
    const counts=[0,0]
    for(let i=0;i<180;i++) {
      const pose=sample({seconds:i/90}),[left,right]=pose.paws
      if(!left.toeDown)counts[0]++
      if(!right.toeDown)counts[1]++
      assert.ok(pose.paws[2].planted&&pose.paws[3].planted,key)
      if(['alpine-marmot','european-ground-squirrel'].includes(key)&&i>18)
        assert.ok(!left.toeDown&&!right.toeDown,key+' holds both measured feeding paws at the mouth')
      else if(!['alpine-marmot','european-ground-squirrel'].includes(key))assert.ok(left.toeDown||right.toeDown,key)
    }
    assert.ok(counts.every(n=>n>20),key)
  }
})
test('overground rat shoulders and elbows follow the XROMM angles with the toes fixed',()=>{
  for(const key of ['brown-rat','black-rat'])for(const far of [false,true]){
    const model=modelFor(key,far),[step,time]=bankMeasures[key]
    const path=(t,out)=>out.set(step*t/time,0)
    const walk=makeBankMammal({model,path,activity:'walk'})
    const rows=model.anchors.legs[0].map(x=>new Vector3(...x))
    const [a,b,c]=rows,tip=new Vector3()
    let pitch=0,opening=0
    for(let i=0;i<20;i++){
      const q=i/20,pose=walk({seconds:q*time,stridePhase:q,strideSeconds:time})
      const A=a.clone().applyMatrix4(pose.skin[18])
      const B=b.clone().applyMatrix4(pose.skin[19])
      const C=c.clone().applyMatrix4(pose.skin[20])
      const angle=Math.atan2(B.y-A.y,A.x-B.x)
      const elbow=A.sub(B).angleTo(C.sub(B))
      pitch+=(angle-ratArm(q,2))**2
      opening+=(elbow-ratArm(q,3))**2
      assert.equal(pose.paws[0].toeDown,q<.64,key)
      if(!i)tip.copy(pose.paws[0].toe)
      if(q<.64)assert.ok(tip.distanceTo(pose.paws[0].toe)<1e-8,key+' print moved')
    }
    const limit=(key==='brown-rat'?3:4.5)*Math.PI/180
    assert.ok(Math.sqrt(pitch/20)<limit,key+' shoulder pitch error')
    assert.ok(Math.sqrt(opening/20)<limit,key+' elbow error')
  }
})

test('the house mouse changes from overlapping diagonal prints to a paired full bound',()=>{
  const model=modelFor('house-mouse'),sample=makeBankMammal({model})
  const contact=(gait,q)=>sample({seconds:q*.095,stridePhase:q,gait}).paws.map(p=>Number(p.toeDown)).join('')
  assert.deepEqual([.19,.67].map(q=>contact('walk',q)),['1001','0110'])
  assert.deepEqual([.19,.47,.68,.85].map(q=>contact('run',q)),['1100','0011','0011','0000'])
  const airborne=sample({seconds:.081,stridePhase:.85,gait:'run'})
  assert.ok(airborne.rise>0&&airborne.flight>.95)
})

test('running hamsters and ground squirrels keep the hock clear of the hip',()=>{
  for(const key of keys.slice(4)){
    const model=modelFor(key)
    const sample=makeBankMammal({model,activity:'run'})
    for(const leg of [2,3]){
      const [a,b,c]=model.anchors.legs[leg].map(pt=>new Vector3(...pt))
      const A=new Vector3(),B=new Vector3(),C=new Vector3()
      for(let f=0;f<=360;f++){
        const skin=sample({seconds:f/360}).skin,id=18+leg*4
        A.copy(a).applyMatrix4(skin[id])
        B.copy(b).applyMatrix4(skin[id+1])
        C.copy(c).applyMatrix4(skin[id+2])
        assert.ok(A.distanceTo(C)>Math.abs(a.distanceTo(b)-b.distanceTo(c))+.001,key+' folded through')
        assert.ok(B.y<A.y+.003,key+' reversed its knee')
      }
    }
  }
})

test('muskrat tail motion stays independent of hind-foot beats and follows surface speed',()=>{
  const model=modelFor('muskrat'),a=model.anchors
  const head=v=>new Vector3(...v)
  for(const speed of [.25,.5,.75]){
    const sample=makeBankMammal({model,activity:'swim',path:(t,out)=>out.set(speed*t,0)})
    const amplitude=.1219*speed-.0066
    let peak=0,crossings=0,last=0,previous=0,kicks=0
    for(let i=0;i<600;i++){
      const p=sample({seconds:i/150}),s=p.skin
      const end=head(a.tailPoints[8]).applyMatrix4(s[17]).sub(head(a.tail).applyMatrix4(s[0]))
      if(last<0&&end.z>=0)crossings++
      last=end.z
      peak=Math.max(peak,Math.abs(end.z))
      const dx=head(a.legs[2][3]).applyMatrix4(s[29]).x-head(a.legs[3][3]).applyMatrix4(s[33]).x
      if(previous<0&&dx>=0) kicks++
      previous=dx
    }
    assert.equal(kicks,10)
    assert.equal(crossings,9)
    assert.ok(Math.abs(peak-amplitude)<.0017,'tip amplitude at '+speed+' m/s: '+peak)
  }
})

test('the beaver sways once in two alternating hind strokes while the wrists remain tucked',()=>{
  for(const key of swimmers){
    const model=modelFor(key),a=model.anchors,H=-model.foot
    const sample=makeBankMammal({model,activity:'swim'})
    const duration=key==='eurasian-beaver'?1/.44:1
    let low=Infinity,high=-Infinity
    for(let i=0;i<120;i++){
      const p=sample({seconds:duration*i/120}),s=p.skin
      assert.ok(p.paws.every(f=>!f.planted&&!f.toeDown))
      let dx=0
      for(let leg=0;leg<4;leg++){
        const k=18+leg*4,chain=a.legs[leg]
        const joint=(j,bone=k+j)=>new Vector3(...chain[j]).applyMatrix4(s[bone])
        for(let j=1;j<=3;j++){
          assert.ok(Math.abs(s[k+j-1].determinant()-1)<1e-5)
          assert.ok(joint(j).distanceTo(joint(j,k+j-1))<1e-7)
        }
        if(leg<2)assert.ok(joint(3).y>joint(0).y-.45*H)
        else dx+=(leg===2?1:-1)*(joint(3).x-joint(0).x)
      }
      low=Math.min(low,dx/H);high=Math.max(high,dx/H)
      if(key==='eurasian-beaver'&&i%60===0)assert.ok((i?-1:1)*dx>H)
    }
    assert.ok(high>1&&low< -1)
  }
})

test('upright feeding sweeps the fingers around the chest without a one-frame jump',()=>{
  for(const key of ['alpine-marmot','european-ground-squirrel']){
    const model=modelFor(key),a=model.anchors
    const span=a.chest[0]-a.hips[0],sample=makeBankMammal({model,activity:'forage',phase:.51})
    const last=[new Vector3(),new Vector3()],p=new Vector3()
    for(let i=0;i<=162;i++){
      const t=i/120,{skin,paws}=sample({seconds:t,actionTime:t})
      assert.ok(paws[2].planted&&paws[3].planted,key+' lost rear support')
      for(let j=0;j<2;j++){
        const hand=paws[j].toe,side=j?1:-1
        if(i)assert.ok(last[j].distanceTo(hand)<span*.106,key+' skipped part of the reach at '+t)
        last[j].copy(hand)
        if(t===0)assert.ok(paws[j].planted)
        if(t<.34)continue
        const elbow=p.fromArray(a.legs[j][1]).applyMatrix4(skin[19+j*4])
        assert.ok(side*elbow.z>span*.201,key+' folded inside the ribcage')
        assert.ok(!paws[j].toeDown&&hand.y>span)
      }
    }
  }
})
