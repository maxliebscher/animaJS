import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Group,PerspectiveCamera,Vector2,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {animalPackFiles,animalSpecies,farmAnimalKeys,makeAnimalGroup,makeAnimalMotion,makeSurface} from '../src/index.js'
import {insectLibrary} from '../src/catalog.js'
import {addCloseDetail} from '../src/detail.js'
import {addHarness} from '../src/harness.js'
import {addHorns} from '../src/horns.js'
import {createWildlife,marginPatches} from '../src/wildlife.js'
import {makeWildlifeLayer,makeWildlifePose} from '../src/wildlife-motion.js'
import {spatialIndex} from '../src/wildlife-sites.js'

const read=async file=>{
  const b=await readFile(new URL(file,new URL('../',import.meta.url)))
  return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
}
const packs=new Map()
async function load(key) {
  const {pack}=animalSpecies[key]
  if(!packs.has(pack)) {
    const {near,far}=animalPackFiles(pack)
    packs.set(pack,insectLibrary(await read('assets/'+near),await read('assets/'+far)))
  }
  return packs.get(pack).get(key)
}
// Textures are not decoded in Node, the loader only needs a stand-in.
globalThis.self??=globalThis
const ground=makeSurface()
const sampler=async(key,options={})=>makeAnimalMotion({model:await load(key),ground,water:ground,...options})
const animal=(key,x=0,z=0,args={})=>({key,x,z,hunger:0.14,energy:0.81,heading:0,...args})

test('harness and horns keep the maps of the close coat',async()=>{
  for(const [key,wear] of [['pony',addHarness],['cow',addHorns]]) {
    const model=addCloseDetail(await load(key))
    assert.ok(model.close?.parts[0].geo.attributes.uv,key+' has a textured close level')
    const before=model.close.parts[0].geo,geo=wear(model).close.parts[0].geo
    const count=before.attributes.position.count,mass=geo.attributes.position.count
    for(const name of ['uv','uv1']) {
      const a=geo.getAttribute(name)
      assert.ok(a,key+' keeps '+name)
      assert.equal(a.count,mass)
      assert.equal(a.getX(count-1),before.attributes[name].getX(count-1))
    }
    // The added vertices read a real gloss, not the mirror end of the ramp.
    for(let i=count;i<mass;i++)assert.ok(geo.attributes.uv1.getX(i)>.2,key)
  }
})

test('horns refuse a textured base model',async()=>{
  const cow=await load('cow'),geo=cow.parts[0].geo.clone()
  geo.setAttribute('uv',geo.attributes.position.clone())
  assert.throws(()=>addHorns({...cow,parts:[{...cow.parts[0],geo},...cow.parts.slice(1)]}),TypeError)
})

test('a flush with a later start waits on the ground',async()=>{
  const pose=(await sampler('pheasant',{activity:'flush',wingControl:{flushStart:5}}))({seconds:0})
  assert.equal(pose.flight,0)
  assert.equal(pose.action,'Alert')
})

test('a triggered flush leaves from the bird and lands where it goes on walking',async()=>{
  for(const [key,activity,path] of [['pheasant','walk'],['hen','forage'],['pheasant','alert'],
    ['pheasant','walk',(t,o)=>o.set(.1*t,.3)]]) {
    const wingControl={approach:0},sample=await sampler(key,{activity,wingControl,path,phase:.37})
    let last=null,heading=null,flew=false
    for(let i=0;i<=1400;i++) {
      const t=i/60
      wingControl.approach=t>=5?1:0
      const pose=sample({seconds:t})
      flew||=pose.flight>.5
      if(last) {
        assert.ok(pose.position.distanceTo(last)<.06,`${key} ${activity} jumps at ${t}: ${pose.position.distanceTo(last)}`)
        assert.ok(pose.forward.angleTo(heading)<.6,`${key} ${activity} turns at ${t}`)
      }
      last=pose.position.clone();heading=pose.forward.clone()
    }
    assert.ok(flew,key)
  }
})

test('culling allows for the scale of a pose',async()=>{
  for(const key of ['domestic-cat','house-sparrow']) {
    const model=await load(key),group=makeAnimalGroup(new Group(),model,2)
    let radius=0
    group.reset({visible:(_,r)=>{radius=r;return false},eye:new Vector3()})
    group.place({position:new Vector3(),up:new Vector3(0,1,0),forward:new Vector3(1,0,0),scale:3,aspect:2})
    assert.ok(radius>=model.radius*6-1e-9,key+' '+radius/model.radius)
  }
})

test('a bird on a path that stands still keeps its facing',async()=>{
  for(const [key,activity] of [['mallard','swim'],['house-sparrow','flight'],['hen','flight']]) {
    const sample=await sampler(key,{activity,path:(t,o)=>o.set(1,2)})
    const first=sample({seconds:0,heading:1}).forward.clone()
    assert.ok(sample({seconds:3,heading:1}).forward.angleTo(first)<.25,key)
    assert.ok(Math.abs(Math.atan2(first.z,first.x)-1)<.25,key)
  }
})

test('crab legs and lizard feet follow the distance along a host path',async()=>{
  const path=(t,o)=>o.set(.3*Math.cos(.2*t),.3*Math.sin(.2*t))
  for(const [key,route,speed] of [['shore-crab',path,.06],['sand-lizard',(t,o)=>o.set(.3*t,0),.3]]) {
    const free=await sampler(key,{path:route}),told=await sampler(key,{path:route})
    for(const t of [1,1.4,2.1]) {
      const a=free({seconds:t}),skin=a.skin.map(m=>m.clone())
      const b=told({seconds:t,pathDistance:speed*t})
      skin.forEach((m,i)=>m.elements.forEach((v,j)=>assert.ok(Math.abs(v-b.skin[i].elements[j])<2e-3,key+' bone '+i)))
    }
  }
})

test('a mammal keeps its heading when its path stops',async()=>{
  const sample=await sampler('badger',{path:(t,o)=>o.set(0,Math.min(t,2))})
  const moving=sample({seconds:1.9}).forward.clone()
  assert.ok(sample({seconds:2.1}).forward.angleTo(moving)<.05)
})

test('a mustelid changing gait stays where it is',async()=>{
  const sample=await sampler('badger')
  const walk=sample({seconds:10,gait:'walk'}).position.clone()
  assert.ok(sample({seconds:10.03,gait:'idle'}).position.distanceTo(walk)<.05)
  const idle=sample({seconds:10.06,gait:'idle'}).position.clone()
  assert.ok(sample({seconds:10.09,gait:'run'}).position.distanceTo(idle)<.15)
})

test('batched flocks keep host shadow flags and leave uneven parts instanced',async()=>{
  for(const [key,uneven] of [['starling',false],['mallard',true]]) {
    const group=makeAnimalGroup(new Group(),await load(key),18,{batchFar:true})
    for(const p of group.parts)p.mesh.castShadow=true
    const sample=await sampler(key,{activity:'flight'})
    const view={eye:new Vector3(500,0,0),nearSpans:6,closeSpans:2,visible:()=>true}
    group.reset(view);group.place(sample({seconds:1}));group.finish()
    const skin=group.root.children.find(m=>m.name===key+'/far')
    assert.ok(skin?.visible,key)
    assert.equal(skin.castShadow,true,key+' shadow')
    const body=group.parts.find(p=>p.coarse&&p.part==='body').mesh
    assert.equal(body.visible,uneven,key+' body')
  }
})

test('a frame can send a grounded or perched bird into the air',async()=>{
  for(const [key,activity] of [['hen','walk'],['robin','perch'],['domestic-duck','walk']]) {
    const perch=()=>({position:new Vector3(0,1,0),up:new Vector3(0,1,0),forward:new Vector3(1,0,0),across:new Vector3(0,0,1)})
    const sample=await sampler(key,{activity,perch})
    assert.equal(sample({seconds:1}).flight,0,key)
    assert.equal(sample({seconds:1.1,gait:'flight'}).flight,1,key)
    assert.equal(sample({seconds:1.2}).flight,0,key)
  }
  const hen=await sampler('hen',{activity:'walk'})
  assert.equal(hen({seconds:1.6,gait:'flush'}).state,'flush')
})

test('a path may return its own vector',async()=>{
  for(const key of ['domestic-cat','cow','hen','robin','roman-snail','common-pipistrelle','dragonfly']) {
    const activity=key==='robin'?{activity:'flight'}:{}
    const own=await sampler(key,{...activity,path:t=>new Vector2(4+t*.1,3)})
    const pose=own({seconds:1})
    assert.ok(Math.hypot(pose.position.x-4.1,pose.position.z-3)<.6,key+' '+pose.position.x)
  }
})

test('the documented model counts match the catalogue',async()=>{
  const all=Object.keys(animalSpecies).length
  const adapted=Number((await readFile(new URL('../THIRD_PARTY.md',import.meta.url),'utf8')).match(/(\d+) models adapt/)[1])
  const readme=await readFile(new URL('../README.md',import.meta.url),'utf8')
  assert.ok(readme.includes(`includes ${all-adapted} original models and ${adapted} adaptations`))
  assert.ok(readme.includes(`for the ${farmAnimalKeys.length} farm models`))
})

test('immigrants from a source patch outside the bounds arrive at the edge',()=>{
  const world=createWildlife({population:{horse:1},site:{biome:'farmland'},patches:[{kind:'source',species:'horse',x:12,z:0}]})
  world.step(1/30)
  assert.equal(world.count('horse'),1)
  assert.ok(world.actors[0].x<=8)
})

test('a predator does not strike onto ground it may not walk on',()=>{
  const world=createWildlife({site:{biome:'meadow'},walkable:x=>x<=-.1,animals:[
    animal('red-fox',-.8,0,{hunger:.91}),animal('common-vole',.1)]})
  for(let i=0;i<150;i++) {
    world.step(1/30)
    assert.ok(world.get(1).x<=-.1+1e-9,'fox at '+world.get(1).x)
  }
})

test('prey resting out of reach does not hold a hunter underneath',()=>{
  const world=createWildlife({site:{biome:'meadow'},animals:[
    animal('red-fox',-.8,0,{hunger:.91}),animal('common-vole',.4,0,{y:.1})]})
  world.step(1/30)
  assert.equal(world.get(1).target,null)
})

test('a pair of climbers nests in a raised cavity',()=>{
  for(const key of ['red-squirrel','great-spotted-woodpecker']) {
    const world=createWildlife({site:{biome:'woodland',season:'spring'},
      patches:[{id:'hole',kind:'cavity',x:0,z:0,y:1.5,cover:.8}],
      animals:[animal(key,-.5,.2,{sex:'f',hunger:.1}),animal(key,.5,.2,{sex:'m',hunger:.1})]})
    for(let i=0;i<900&&!world.events.some(e=>e.type==='nest');i++)world.step(1/30)
    assert.ok(world.events.some(e=>e.type==='nest'),key+' '+world.events.map(e=>e.type))
  }
})

test('a distant bird keeps its height above its contact point when it lands',async()=>{
  const world=createWildlife({site:{biome:'garden'},animals:[animal('blackbird',0,0,{y:.3})]})
  const models=new Map([['blackbird',await load('blackbird')]])
  const layer=makeWildlifeLayer({parent:new Group(),world,models,ground,water:ground})
  const view={eye:new Vector3(65,0,0),visible:()=>true,nearSpans:19,closeSpans:3}
  world.step(1/30);world.get(1).y=1e-4
  world.interpolate=(id,out)=>Object.assign(out,{x:0,y:world.get(id).y,z:0,heading:0,distance:0,stridePhase:0,climbTravel:0,climbYaw:0,climb:null})
  layer.update(view,1)
  const before=layer.poses.get(1).position.y
  world.get(1).y=0
  layer.update(view,1.01)
  assert.ok(Math.abs(layer.poses.get(1).position.y-before)<.01,'moved '+(layer.poses.get(1).position.y-before))
})

test('an early update does not jump the displayed actor',()=>{
  const world=createWildlife({site:{biome:'farmland'},animals:[animal('cow',-6,0,{hunger:.6})],
    patches:[{kind:'grass',x:6,z:0}]})
  const eye={x:200,y:0,z:0},shown={},next={}
  for(let i=0;i<120;i++)world.step(1/30,{eye})
  // Step to shortly after a far update, then come close.
  for(let i=0;i<30&&world.get(1).lastTick!==i+120-1;i++)world.step(1/30,{eye})
  const tick=world.get(1).lastTick
  for(let i=0;i<30&&world.get(1).lastTick===tick;i++)world.step(1/30,{eye})
  world.step(1/30,{eye})
  world.interpolate(1,shown)
  world.step(1/30,{eye:{x:world.get(1).x,y:0,z:0}})
  world.interpolate(1,next)
  assert.ok(Math.hypot(next.x-shown.x,next.z-shown.z)<.1,'jumped '+Math.hypot(next.x-shown.x,next.z-shown.z))
})

test('a running clock wakes only the animals whose activity changes',()=>{
  const world=createWildlife({site:{biome:'farmland'},animals:[animal('cow')]})
  const eye={x:200,y:0,z:0}
  let hour=12
  world.step(1,{eye})
  let decisions=0
  for(let i=0;i<90;i++)decisions+=world.step(1/30,{eye,site:{hour:hour+=.0001}}).decisions
  assert.ok(decisions<=5,'decisions '+decisions)
})

test('a basking lizard walks on to its stone',()=>{
  const world=createWildlife({site:{biome:'garden',weather:'sun'},patches:[{kind:'stone',x:.6,z:0}],
    animals:[animal('sand-lizard',-.4,0,{hunger:.1})]})
  let settled=false,basked=false
  for(let i=0;i<6000&&!basked;i++) {
    world.step(1/30)
    const a=world.get(1)
    if(a.state==='settle')settled=true
    if(a.state==='bask'&&Math.hypot(a.x-.6,a.z)<.2)basked=true
    if(settled&&!basked)assert.equal(a.state,'settle')
  }
  assert.ok(settled&&basked)
})

test('rain at the animal stops basking',()=>{
  const world=createWildlife({site:{biome:'garden',weather:'sun'},environmentAt:()=>({weather:'cloud'}),
    animals:[animal('sand-lizard',0,0,{hunger:.1})]})
  for(let i=0;i<6000;i++) {world.step(1/30);assert.notEqual(world.get(1).state,'bask')}
})

test('two large animals can both rest at one refuge',()=>{
  const world=createWildlife({site:{biome:'farmland'},needRate:.001,patches:[{id:'oak',kind:'tree',x:0,z:0}],
    animals:[-1,.5].map(x=>animal('cow',x,1,{energy:.2,home:'oak'}))})
  for(let i=0;i<900;i++)world.step(1/30)
  assert.deepEqual(world.actors.map(a=>a.state),['rest','rest'])
})

test('a patch capacity can be lowered alone',()=>{
  const world=createWildlife()
  world.addPatch({id:'p',kind:'grass',x:0,z:0})
  assert.equal(world.updatePatch('p',{capacity:.5}).amount,.5)
})

test('insects do not leave the bounds to feed',()=>{
  const world=createWildlife({site:{biome:'garden'},patches:[{kind:'flower',x:8.8,z:0,y:.2}],
    animals:[animal('bumblebee',7.9,0,{hunger:.9,y:.2})]})
  for(let i=0;i<300;i++) {world.step(1/30);assert.ok(world.get(1).x<=8,'x '+world.get(1).x)}
})

test('a climbing bird moves with its tree',()=>{
  const world=createWildlife({site:{biome:'woodland'},patches:[{id:'t',kind:'tree',x:0,z:0,y:3}],
    animals:[animal('great-spotted-woodpecker',-.4,0,{energy:.2,home:'t'})]})
  for(let i=0;i<900&&!(world.get(1).climb?.stage==='ascent');i++)world.step(1/30)
  assert.equal(world.get(1).climb?.stage,'ascent')
  world.updatePatch('t',{x:5})
  world.step(.5)
  assert.ok(Math.abs(world.get(1).x-5)<.5,'x '+world.get(1).x)
})

test('falling inactive ends an alarm',()=>{
  const world=createWildlife({site:{biome:'farmland',hour:14},animals:[animal('cow')]})
  world.step(.1,{players:[{x:.5,y:0,z:0}]})
  assert.notEqual(world.get(1).alarm,null)
  world.setSite({season:'winter',biome:'river'})
  world.step(.1)
  assert.equal(world.get(1).alarm,null)
})

test('joining a neighbour drops an old following speed',()=>{
  const world=createWildlife({site:{biome:'garden'},animals:[animal('garden-ant',0,0),animal('garden-ant',.25,0)]})
  world.get(1).trailSpeed=9
  let joined=false
  for(let i=0;i<900&&!joined;i++) {world.step(1/30);joined=world.get(1).state==='group'}
  assert.ok(joined)
  assert.equal(world.get(1).trailSpeed,undefined)
})

test('a missing flower weight does not drop the flower',()=>{
  const rows=marginPatches({sample:()=>({open:.2,damp:0,cornflower:.9})},[{x:0,z:0}])
  assert.equal(rows.find(p=>p.kind==='flower')?.species,'cornflower')
})

test('the sparse grid counts every bucket against its limit',()=>{
  const grid=spatialIndex(1),sets=[]
  const set=Map.prototype.set,clear=Map.prototype.clear
  let cleared=0
  Map.prototype.clear=function(){cleared++;return clear.call(this)}
  try {
    for(let i=0;i<2100;i++) {grid.clear();grid.insert({x:0,z:i})}
    grid.clear()
  } finally {Map.prototype.clear=clear}
  assert.ok(cleared>0,'never released')
})

test('posing signalling insects does not copy the site',async()=>{
  const world=createWildlife({site:{biome:'garden',hour:23},animals:[animal('glow-worm')]})
  world.step(.1)
  const sample=makeWildlifePose({world,actor:world.get(1),model:await load('glow-worm'),ground,water:ground})
  let copies=0
  const site=Object.getOwnPropertyDescriptor(world,'site')
  Object.defineProperty(world,'site',{get(){copies++;return site.get()}})
  sample(.1)
  assert.equal(copies,0)
})

test('an otter keeps a whole stride phase while it speeds up ashore',async()=>{
  const world=createWildlife({site:{biome:'river'},animals:[animal('otter')]})
  const a=world.get(1),model=await load('otter'),walk=.357,trot=.511
  const run=(distance,speed,state)=>{
    const actor=Object.assign(Object.create(a),{distance,state,vx:speed,vz:0,moving:speed,turnRate:0})
    return {actor,sample:makeWildlifePose({world,actor,model,ground,water:ground})}
  }
  const {actor,sample}=run(50,.3,'wander')
  sample(1)
  Object.assign(actor,{distance:50.02,state:'flee',vx:2,moving:2})
  sample(1.02)
  const kept=sample(3).paws.map(p=>p.position.clone())
  // A new sampler asked for the continued phase must show the same step.
  const phase=a.phase/(2*Math.PI),continued=phase+50/a.rigLength/walk+.02/a.rigLength/trot
  const fresh=run((continued-phase)*trot*a.rigLength,2,'flee')
  fresh.sample(1.02)
  const expected=fresh.sample(3).paws.map(p=>p.position)
  // Both bodies stand at the same spot, only the stride phase is compared.
  kept.forEach((p,i)=>assert.ok(p.distanceTo(expected[i])<.005,'paw '+i+' '+p.distanceTo(expected[i])))
})
