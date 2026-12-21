import {test} from 'node:test'
import assert from 'node:assert/strict'
import {animalSpecies,farmAnimalKeys,regionalAnimalKeys} from '../src/index.js'
import {createWildlife,wildlifeProfiles as rules} from '../src/wildlife.js'
import {setupFor} from '../example/encounters.js'

const site={biome:'farmland',hour:12}
const pen={x:4,z:0},dog='Finn'
const flock=['merino','sheep','heath-sheep','merino','blackhead-sheep','shorn-sheep'].map((key,i)=>({
  key,x:-2-(i%2)*1.3,z:(Math.floor(i/2)-1)*1.1,id:i,heading:Math.PI*.82
}))
const order={dog,members:flock.map(f=>f.id),target:pen,radius:1.75}
function shepherd(x,z,options={}){
  return createWildlife({site,needRate:0,animals:[{id:dog,key:'border-collie',x,z,heading:0},...flock],...options})
}

test('the farm collection spans the yard, its working animals and its small visitors',()=>{
  const keys=new Set(farmAnimalKeys)
  assert.equal(keys.size,95)
  assert.equal(keys.size,farmAnimalKeys.length)
  assert.equal(farmAnimalKeys.filter(k=>rules[k].juvenile).length,23)
  for(const k of keys){
    assert.ok(animalSpecies[k]&&regionalAnimalKeys.includes(k)&&rules[k],k)
    const p=rules[k]
    if(p.juvenile){
      for(const parent of [p.mother,p.adultFemale,p.adultMale])assert.ok(keys.has(parent),k+' '+parent)
    }
    if(p.young)assert.ok(keys.has(p.young)&&rules[p.young].juvenile,k+' has a dependent')
  }
})

test('the collie collects from either flank, drives behind the flock, holds, and reverses',()=>{
  for(const [x,z] of [[-5,0],[1,.08],[-2,4.8],[5.3,-4.2]]){
    const w=shepherd(x,z)
    const status=w.herd(order),worker=w.get(dog)
    let gap=Infinity,drive=false
    for(let i=0;i<30*18;i++){
      w.step(1/30)
      if(status.phase==='drive')drive=true
      for(const id of order.members){
        const a=w.get(id)
        gap=Math.min(gap,Math.hypot(worker.x-a.x,worker.z-a.z))
      }
    }
    assert.ok(gap>.57,'dog stays out of the sheep '+gap)
    assert.ok(drive)
    assert.equal(status.phase,'hold')
    assert.equal(status.inside,6)
    assert.equal(w.events.filter(e=>e.type==='gathered').length,1)
    w.step(1,{eye:{x:50,z:0}})
    assert.equal(w.stats.far,7,'a settled flock can rest on the slow tick')
    const reverse=w.herd({...order,target:{x:-4,z:0}})
    w.step(24)
    assert.equal(reverse.phase,'hold')
    assert.equal(reverse.inside,6)
    assert.equal(w.events.filter(e=>e.type==='gathered').length,2)
    assert.ok(w.releaseHerd(dog))
    assert.ok(!w.releaseHerd(dog))
    for(const a of w.actors)assert.ok(!['herd','drive'].includes(a.state))
  }
})

test('herding rejects bad or conflicting orders atomically and never transfers to a reused ID',()=>{
  const w=shepherd(-5,0,{herds:[order]})
  w.spawn({key:'border-collie',id:'Fly',x:-6,z:0})
  w.spawn({key:'lamb',id:'young',x:1,z:0})
  for(const change of [{members:[1,1]},{members:['young']},{members:[dog]},{members:[]},
    {dog:'Fly'},{dog:0},{target:{x:9,z:0}},{radius:.4}]){
    assert.throws(()=>w.herd({...order,...change}),RangeError)
  }
  w.step(.5)
  assert.equal(w.get(dog).state,'herd')
  assert.ok(w.despawn(0))
  assert.ok(!w.releaseHerd(dog))
  w.spawn({...flock[0]})
  w.step(1)
  assert.notEqual(w.get(0).state,'drive')
  const single=w.herd({...order,dog:'Fly',members:[0],target:{x:1,z:-2}})
  w.despawn('Fly')
  w.spawn({key:'farm-dog',id:'Fly'})
  assert.equal(single.count,1)
  assert.ok(!w.releaseHerd('Fly'))
})

test('a working dog needs to be present and fit for the sheep to advance',()=>{
  const w=shepherd(-5,0)
  w.get(dog).energy=.09
  const status=w.herd(order)
  w.step(2)
  assert.equal(status.phase,'collect')
  assert.equal(status.inside,0)
  assert.ok(order.members.every(id=>!w.get(id).driveSpeed))
  w.get(dog).energy=.91
  w.step(19)
  assert.equal(status.inside,6)
})

test('offspring mature into the family variant, including shared foal, kitten and puppy rigs',()=>{
  for(const key of farmAnimalKeys){
    const p=rules[key]
    if(!p.young)continue
    for(const sex of ['f','m']){
      const young=rules[p.young],fallback=sex==='m'?young.adultMale:young.adultFemale
      const w=createWildlife({site,animals:[
        {key,id:'mother',sex:'f',restFor:3},
        {key:p.young,id:'child',leader:'mother',x:.73,age:.999,sex,hunger:.21}
      ]})
      const a=w.get('child')
      w.step(.28)
      assert.equal(a.key,!p.sex||p.sex===sex?key:fallback,key+' '+sex)
      assert.equal(a.grewFrom,p.young)
      assert.ok(w.events.some(e=>e.type==='mature'&&e.actor==='child'))
    }
  }
  const w=createWildlife({site,animals:[{key:'cow',sex:'f',x:2.4},{key:'jersey',sex:'f',x:.67},
    {key:'calf',sex:'f',age:.999,x:0}]})
  w.step(.3)
  assert.equal(w.actors[2].key,'jersey','prefer the nearest compatible dam')
  assert.equal(rules.mule.young,undefined)
})

test('nursing lowers hunger, releases both partners and recovers after interruption or removal',()=>{
  for(const mode of ['feed','alarm','depart','habitat']){
    const w=createWildlife(setupFor('milktime'))
    const dam=w.get(1),calf=w.get(2)
    w.step(3.21)
    assert.equal(dam.state,'nurse')
    assert.equal(calf.state,'suckle')
    assert.ok(calf.milkPoint)
    const hunger=calf.hunger
    if(mode==='feed'){
      w.step(6)
      assert.ok(calf.hunger<hunger-.21)
      assert.equal(w.events.filter(e=>e.type==='suckle').length,1)
    }else if(mode==='depart')w.despawn(dam.id)
    else if(mode==='habitat')w.step(.35,{site:{biome:'alpine'}})
    else w.step(.48,{players:[{x:calf.x,z:calf.z-.2}]})
    assert.equal(calf.milkPoint,null,mode)
    for(const a of [calf,dam]){
      assert.equal(a.nursing,null,mode)
      assert.ok(!['seek-milk','suckle','nurse'].includes(a.state),mode)
    }
  }
})

test('only one young animal can latch at a time and a bull cannot nurse',()=>{
  for(const key of ['bull','cow']){
    const w=createWildlife({site,animals:[{key,id:'parent',x:0,z:0,heading:0,restFor:11},
      ...[-1,1].map(z=>({key:'calf',leader:'parent',z,age:.21,hunger:.683}))]})
    for(let i=0;i<30*9;i++){
      w.step(1/30)
      assert.ok(w.actors.filter(a=>a.state==='suckle').length<=1)
    }
    const latches=w.events.filter(e=>e.type==='suckle')
    assert.equal(latches.length>0,key==='cow')
  }
})

test('rain stops a dry bath and wet weather leaves a mud wallow available',()=>{
  for(const [id,state] of [['rolling','roll'],['dust','dust-bathe'],['wallow','wallow']]){
    const w=createWildlife(setupFor(id))
    w.step(2)
    const a=w.get(1)
    assert.equal(a.state,state)
    const patch=a.patch
    const until=a.until
    w.step(.43,{site:{weather:'rain'}})
    assert.equal(a.until===until,id==='wallow')
    assert.equal(a.state,state,'finish getting up before leaving the hollow')
    if(id==='wallow'){
      w.removePatch(patch)
    }
    w.step(4.4)
    assert.notEqual(a.state,state)
    const wet=createWildlife(setupFor(id))
    wet.step(2,{site:{afterRain:true}})
    assert.equal(wet.get(1).state===state,id==='wallow')
  }
})

test('a guard dog barks at an approaching observer, then observes a cooldown',()=>{
  const w=createWildlife(setupFor('watchdog'))
  w.step(1.63)
  const dog=w.get(1)
  const near={players:[{x:dog.x+1,z:dog.z+.31}]}
  assert.ok(!w.events.some(e=>e.type==='bark'))
  w.step(.39,near)
  assert.equal(dog.state,'bark')
  assert.notEqual(w.get(2).state,'bark')
  w.step(4.2,near)
  assert.equal(w.events.filter(e=>e.type==='bark').length,1)
  w.step(1.56,near)
  assert.equal(w.events.filter(e=>e.type==='bark').length,2)
  w.step(4.8)
  assert.notEqual(dog.state,'bark')
})

test('a turkey displays to the hen, never to a poult or in rain',()=>{
  function scene(key,wet=false){
    const world=createWildlife({site:{...site,weather:wet?'rain':'sun'},needRate:0,
      animals:[{key:'turkey',id:1,x:0,z:0,heading:0,energy:.94,hunger:.12},
        {key,id:2,x:1.75,z:0,heading:Math.PI,energy:.92,hunger:.12}]})
    world.step(2)
    return world.get(1)
  }
  assert.equal(scene('turkey-hen').state,'display')
  assert.notEqual(scene('turkey-hen',true).state,'display')
  assert.notEqual(scene('turkey-poult').state,'display')
})

test('display requires a nearby peahen, rumination follows a bite, and ducklings queue independently',()=>{
  const dance=createWildlife(setupFor('train'))
  dance.step(2.1)
  assert.equal(dance.get(1).state,'display')
  const single=createWildlife(setupFor('train'))
  single.despawn(2)
  single.step(2.1)
  assert.notEqual(single.get(1).state,'display')
  const pasture=createWildlife(setupFor('grazing'))
  pasture.step(4.3)
  assert.equal(pasture.get(1).state,'ruminate')
  assert.ok(pasture.events.some(e=>e.type==='feed'&&e.actor===1))
  const pond=createWildlife(setupFor('ducklings'))
  pond.step(3.8)
  for(let i=2;i<=5;i++){
    const a=pond.get(i),front=pond.get(i-1)
    assert.equal(a.state,'group')
    assert.equal(a.leader,1)
    assert.ok(front.x>a.x&&front.z<a.z)
    assert.ok(Math.hypot(a.x-front.x,a.z-front.z)>.17)
  }
})
