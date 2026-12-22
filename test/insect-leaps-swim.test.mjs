import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Group,Matrix4,Vector3} from 'three'
import {insectLibrary} from '../src/catalog.js'
import {makeSurface} from '../src/frame.js'
import {makeFieldInsect} from '../src/field.js'
import {makeInsectGroup} from '../src/group.js'
import {insectLeap,pushPitch,turnOver,cruise} from '../src/insect-leap-tracks.js'
import {dive,diveFemur,diveFold,diveSurge,skateFemur,skateStroke,skateTravel} from '../src/insect-swim-tracks.js'

const deg=180/Math.PI, near=(a,b,e)=>assert.ok(Math.abs(a-b)<=e,`${a} differs from ${b}`)
const models=new Map()
for(const pack of ['grass','garden','pond','lowlands']) {
  const b=await readFile(new URL(`../assets/insects-${pack}.glb`,import.meta.url))
  const gltf=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
  for(const [key,model] of insectLibrary(gltf))models.set(key,model)
}
const sampler=key=>{const s=makeSurface();return makeFieldInsect({model:models.get(key),ground:s,water:s})}
const hoppers=['locust','cricket','katydid','treehopper','click-beetle','great-green']

test('take-off tracks keep the published event times, pitch and flight ranges',()=>{
  const locust=insectLeap('locust')
  near(locust.push+locust.trail,.037,1e-9)
  for(const [ms,pitch] of [[0,-2.1],[14,-1],[22,6.7],[26,8.4],[30,10.5],[34,13.5],[35,14.3],[37,18.7]])
    near(deg*pushPitch(locust,ms/37),pitch,3.3)
  const click=insectLeap('click-beetle')
  assert.ok(click.time>.20&&click.time<.32&&click.height>.054&&click.height<.147)
  near(turnOver(.69),Math.PI,1e-12)
  const tree=insectLeap('treehopper')
  assert.equal(tree.push,.004)
  const slope=deg*Math.atan(4*tree.height/tree.length)
  assert.ok(slope>4&&slope<18&&deg*tree.release<18)
  assert.equal(insectLeap('ladybird'),null)
  assert.equal(cruise(0,.1),0)
  assert.equal(cruise(1,.1),1)
})

test('hoppers plant their tripods and join walk, push, flight and landing without a jump cut',()=>{
  for(const key of hoppers) {
    const move=sampler(key), model=models.get(key), group=makeInsectGroup(new Group(),model,1)
    const last=[], now=new Matrix4(), before=new Matrix4(), a=new Vector3(), b=new Vector3()
    const body=group.parts.find(p=>p.part==='body'), dt=1/2000, seen=new Set()
    for(let i=0;i<=11/dt;i++) {
      const pose=move({seconds:i*dt})
      seen.add(pose.action)
      group.reset()
      group.place(pose)
      group.finish()
      body.mesh.getMatrixAt(0,now)
      let held=0
      for(const [j,foot] of pose.feet.entries()) {
        const old=last[j]??={position:new Vector3(),planted:false}
        if(foot.planted) {
          held++
          near(foot.position.y,0,1e-10)
          if(old.planted)assert.ok(foot.position.distanceTo(old.position)<1e-9,key+' stance slip')
        }
        if(i)assert.ok(foot.position.distanceTo(old.position)<2.6*dt,key+' foot cut at '+i*dt)
        old.position.copy(foot.position)
        old.planted=foot.planted
      }
      if(pose.action==='Walking'||pose.action==='Turning')assert.ok(held>=pose.feet.length/2,key+' support')
      if(i)for(const x of [-.5,.5]) {
        a.set(x*model.span,0,0).applyMatrix4(now)
        b.set(x*model.span,0,0).applyMatrix4(before)
        assert.ok(a.distanceTo(b)<2.3*dt,key+' trunk cut at '+i*dt)
      }
      before.copy(now)
    }
    assert.ok(seen.has('Jumping')&&(seen.has('Walking')||seen.has('Turning')),key)
    group.dispose()
  }
})

test('the click beetle leaves from its back and lands upright',()=>{
  const move=sampler('click-beetle'), group=makeInsectGroup(new Group(),models.get('click-beetle'),1), m=new Matrix4()
  const dorsal=seconds=>{
    group.reset()
    group.place(move({seconds}))
    group.finish()
    group.parts.find(p=>p.part==='body').mesh.getMatrixAt(0,m)
    return m.elements[5]
  }
  for(const t of [.4,.8,1.0399,1.0401])near(dorsal(t),-1,.001)
  near(dorsal(1.7),1,1e-6)
  group.dispose()
})

test('skaters row the middle pair together through the measured femur range',()=>{
  near(deg*skateFemur(0),56.4,1e-9)
  near(deg*skateFemur(skateStroke.thrust),120.7,1e-9)
  // Mean of twelve strokes, normalized to its own range.
  const mean=[56.4,59.3,64.8,73.3,83,94.1,105.4,116.2,124.9,130.5,132.3]
  mean.forEach((v,i)=>near((deg*skateFemur(.0061*i)-56.4)/64.3,(v-56.4)/75.9,.015))
  assert.equal(skateTravel(0),0)
  near(skateTravel(skateStroke.bout),1,1e-12)
  for(const key of ['pond-skater','water-strider']) {
    const move=sampler(key), last=new Vector3()
    let peak=0
    for(let i=0;i<=6000;i++) {
      const pose=move({seconds:i/1000}), pair=pose.feet.filter(f=>f.row===1)
      const [l,r]=pair.map(f=>f.position.clone().sub(pose.position).dot(pose.forward))
      near(l,r,1e-9)
      if(i)peak=Math.max(peak,1000*last.distanceTo(pose.position))
      last.copy(pose.position)
    }
    assert.ok(peak>.12&&peak<.25,key+' peak speed '+peak)
  }
})

test('diving beetles row the hind pair while scavengers alternate diagonals',()=>{
  near(deg*diveFemur(.3),144,.01)
  near(deg*diveFemur(.47),136,1.5)
  assert.equal(diveFold(.3),0)
  assert.ok(diveFold(.79)>.98&&diveFold(.99)<.02)
  let low=9,high=0
  for(let i=0;i<200;i++) {
    const speed=1+(diveSurge((i+1)/200)-diveSurge(i/200))/(dive.cycle/200)
    low=Math.min(low,speed)
    high=Math.max(high,speed)
  }
  near(low,.651,.03)
  near(high,1.476,.03)
  const row=sampler('diving-beetle')
  for(const t of [0,.05,.11,.2]) {
    const {paddle0:a,paddle1:b}=row({seconds:t}).transforms
    assert.ok(a.determinant()>.999&&b.determinant()>.999)
    near(a.elements[8],-b.elements[8],1e-9)
    near(a.elements[12],b.elements[12],1e-9)
  }
  const pull=sampler('water-scavenger'), sweep=[0,0,0,0,0,0]
  const read=t=>{const p=pull({seconds:t});return p.feet.map(f=>f.position.clone().sub(p.position).dot(p.forward))}
  const one=read(.08), two=read(.10)
  two.forEach((x,i)=>{sweep[i]=x-one[i]})
  // Left and right alternate within a pair; each middle leg joins the opposite hind leg.
  assert.ok(sweep[2]*sweep[3]<0&&sweep[4]*sweep[5]<0&&sweep[2]*sweep[5]>0&&sweep[3]*sweep[4]>0)
  assert.ok(Math.max(Math.abs(sweep[0]),Math.abs(sweep[1]))<Math.abs(sweep[4])*.1)
})
