import test from 'node:test'
import assert from 'node:assert/strict'
import {createWildlife, wildlifeProfiles, marginPatches} from '../src/wildlife.js'
import {regionalAnimalKeys} from '../src/animals.js'
const rainy={biome:'garden',weather:'rain',hour:14}
const animal=(key,x=0,z=0,args={})=>({key,x,z,hunger:0.14,energy:0.81,heading:0,...args})
const hunter=(key,x,y=0,args={})=>animal(key,x,0,{y,hunger:0.91,...args})
const has=(world,event)=>world.events.some(e=>e.type===event)
const population=world=>world.actors.map(({key,x,z,y,state,age,energy,hunger,heading,hidden,target})=>
  [key,x,z,y,state,age,energy,hunger,heading,hidden,target])

test('every regional animal has a food source, a refuge and reachable relatives',()=>{
  assert.deepEqual(Object.keys(wildlifeProfiles).sort(),[...regionalAnimalKeys].sort())
  for(const [key,p] of Object.entries(wildlifeProfiles)) {
    assert.ok(p.food.length+p.prey.length>0&&p.nursery.length&&p.refuge.length,key)
    assert.ok(p.speed<=p.dash&&p.vision>=p.alarm,key)
    for(const prey of p.prey) assert.ok(wildlifeProfiles[prey]&&prey!==key)
  }
  assert.throws(()=>createWildlife({animals:[{key:'__proto__'}]}),RangeError)
  assert.throws(()=>createWildlife({animals:[{key:'house-fly',y:NaN}]}),RangeError)
  assert.throws(()=>createWildlife({patches:[{kind:'tree',x:1}]}),TypeError)
})
test('hunger selects visible food and tracks changing positions, without preassigning a pair',()=>{
  const w=createWildlife({site:rainy,animals:[
    hunter('blackbird',-1,0.42),animal('earthworm',0.32),animal('earthworm',0.04),animal('earthworm',-0.18)
  ],canSee:(a,b)=>b.id!==4})
  w.step(0.06)
  assert.equal(w.actors[0].target,3)
  w.despawn(3)
  w.step(0.128)
  assert.equal(w.actors[0].target,2)
  w.step(1.7)
  assert.ok(w.events.some(e=>e.type==='catch'&&e.target===2))
  assert.equal(w.count('earthworm'),1)
  assert.ok(w.actors[0].hunger<0.3)
  assert.equal(w.get(2),undefined)
  assert.equal(w.get(4).captor,null)
})
test('the same clock yields identical encounters at 30, 60 and 120 fps, including batched ticks',()=>{
  function run(rate) {
    const w=createWildlife({seed:83,site:{biome:'meadow'},animals:[
      hunter('kestrel',-2.14,1.62),animal('common-vole'),animal('brown-hare',4.1)
    ]})
    for(let i=0;i<6*rate;i++) w.step(1/rate)
    assert.ok(has(w,'catch'))
    assert.ok(has(w,'eat'))
    return [w.time,population(w),w.events]
  }
  const base=run(1)
  for(const rate of [30,60,120]) assert.deepEqual(run(rate),base)
})
test('open encounters across the meadow, the garden and the water margin',()=>{
  for(const [predator,prey,x,y,h,biome,hour=14] of [
    ['common-frog','house-fly',-0.22,0,0.038,'garden'],
    ['barn-swallow','common-mosquito',-1.6,1.3,0.34,'pond',18],
    ['common-pipistrelle','common-midge',-1.5,1.09,0.31,'pond',20],
    ['kingfisher','stickleback',-1.56,0.99,-0.084,'river'],
    ['grass-snake','common-frog',-0.733,0,0,'pond'],
    ['sand-lizard','garden-ant',-0.461,0,0,'garden'],
    ['domestic-cat','common-vole',-1.14,0,0,'meadow'],
    ['red-fox','common-vole',-1.45,0,0,'meadow'],
    ['barn-owl','common-vole',-2.14,1.62,0,'meadow',21]
  ]) {
    const w=createWildlife({seed:1,site:{biome,hour,nearWater:true},animals:[
      hunter(predator,x,y),animal(prey,0,0,{y:h,heading:1.75,hunger:0.27})]})
    w.step(8)
    for(const type of ['spot','strike','catch','eat']) assert.ok(has(w,type),predator+' → '+prey+' '+type)
    assert.equal(w.count(prey),0)
  }
})
test('last moment concealment or removing prey can defeat a committed dive',()=>{
  for(const hide of [true,false]) {
    const w=createWildlife({site:{biome:'meadow'},animals:[
      hunter('kestrel',-2.14,1.62),animal('common-vole')]})
    for(let i=0;i<60&&!has(w,'strike');i++) w.step(1/30)
    assert.ok(has(w,'strike'))
    if(hide) w.addPatch({kind:'grass',x:0,z:0,cover:0.92,radius:0.6})
    else w.despawn(2)
    w.step(0.69)
    assert.ok(has(w,'miss'))
    assert.ok(!has(w,'catch'))
    assert.equal(w.count('common-vole'),Number(hide))
  }
})
test('despawning either side of a hunt releases the survivor without transferring an ID or a grip',()=>{
  const encounter=()=>createWildlife({animals:[hunter('kestrel',-2.14,1.62),animal('common-vole')]})
  const w=encounter()
  for(let i=0;i<60&&!has(w,'strike');i++)w.step(1/30)
  assert.ok(w.get(1).attack)
  w.despawn(2)
  w.spawn(animal('wood-mouse',0,0,{id:2,restFor:1}))
  assert.equal(w.get(1).target,null)
  w.step(.56)
  assert.ok(has(w,'miss')&&!has(w,'catch'))
  const next=encounter()
  for(let i=0;i<130&&!has(next,'catch');i++)next.step(1/30)
  next.step(.66)
  assert.ok(next.get(2).y>.1)
  next.despawn(1)
  const survivor=next.get(2)
  assert.equal(survivor.captor,null)
  assert.equal(survivor.state,'idle')
  assert.equal(next.interpolate(2).y,0)
  assert.equal(survivor.vy,0)
})
test('a shower wakes worms, recent rain persists, and lighting suppresses the glow',()=>{
  const w=createWildlife({animals:[animal('earthworm'),animal('glow-worm',1)]})
  assert.ok(w.actors.every(a=>a.hidden))
  w.step(0.53,{site:{weather:'rain'}})
  assert.ok(!w.get(1).hidden)
  w.step(1,{site:{weather:'sun'}})
  assert.ok(w.site.afterRain&&w.get(1).active)
  w.step(29)
  assert.ok(!w.get(1).active)
  w.step(0.21,{site:{hour:22}})
  assert.ok(!w.get(2).hidden)
  w.step(0.21,{site:{artificialLight:true}})
  assert.ok(w.get(2).hidden)
})
test('an approaching player interrupts, birds flush and mice find cover before returning',()=>{
  for(const [key,kind,y] of [['blackbird','branch',1],['common-vole','burrow',0],['earthworm','soil',0]]) {
    const w=createWildlife({patches:[{kind,x:-0.64,z:0,y,cover:0.81}],site:{biome:'meadow',weather:'rain'},
      animals:[animal(key,0,0,{heading:Math.PI})]})
    w.step(2,{players:[{x:0,z:0}]})
    const a=w.get(1)
    assert.ok(has(w,'alarm'))
    assert.equal(a.hidden,key!=='blackbird')
    if(key==='blackbird') assert.ok(a.y>0.95&&a.x< -0.57)
    w.step(6)
    assert.ok(has(w,'return')&&!a.hidden)
    assert.equal(a.alarm,null)
  }
})
test('individual needs, replenishing food, rest and nest choice govern young and a hard total cap',()=>{
  const w=createWildlife({limit:3,needRate:4,patches:[{kind:'burrow',x:0,z:0,cover:0.91}],
    animals:[animal('common-vole',-0.12,0,{sex:'f'}),animal('common-vole',0.12,0,{sex:'m',heading:Math.PI})]})
  w.step(7.7)
  assert.ok(has(w,'pair')&&has(w,'nest')&&has(w,'birth'))
  assert.equal(w.stats.births,1)
  assert.ok(w.get(3).scale<0.61)
  assert.equal(w.spawn(animal('wood-mouse')),null)
  w.step(32)
  assert.equal(w.actors.length,3)
  assert.ok(w.get(3).scale>0.83)
  const quiet=createWildlife({animals:[animal('common-vole',0,0,{energy:0.07})]})
  quiet.step(1)
  assert.equal(quiet.get(1).state,'sleep')
  quiet.step(8)
  assert.ok(quiet.get(1).energy>0.24)
  const lawn=createWildlife({animals:[animal('common-vole',0,0,{hunger:0.64})],
    patches:[{id:'clover',kind:'grass',x:0,z:0,capacity:1,regrowth:0.01}]})
  lawn.step(0.5)
  assert.ok(has(lawn,'feed'))
  const amount=lawn.getPatch('clover').amount
  assert.ok(amount<0.9&&lawn.get(1).hunger<0.4)
  lawn.step(5)
  assert.ok(lawn.getPatch('clover').amount>amount)
})
test('immigration respects season and a mobile population can leave its patch',()=>{
  const w=createWildlife({population:{'wall-lizard':2},site:{biome:'garden'},immigration:1})
  w.step(2)
  assert.equal(w.count('wall-lizard'),2)
  assert.equal(w.stats.arrivals,2)
  w.step(16,{site:{season:'winter'}})
  assert.ok(w.stats.departures>=2)
  assert.equal(w.count('wall-lizard'),0)
  w.step(3,{site:{season:'spring'}})
  assert.equal(w.count('wall-lizard'),2)
})
test('a departing animal counts towards the requested reduction until it reaches the edge',()=>{
  const w=createWildlife({population:{'common-vole':3},immigration:.2,needRate:0,
    animals:[0,.1,.2,.3].map(x=>animal('common-vole',x))})
  w.step(2)
  assert.equal(w.actors.filter(a=>a.state==='leave').length,1)
  w.step(6)
  assert.equal(w.stats.departures,1)
  assert.equal(w.stats.arrivals,0)
  assert.equal(w.count('common-vole'),3)
})
test('immigrants start with finite velocities, including their first tick in the air',()=>{
  const w=createWildlife({population:{'barn-swallow':4,'common-vole':3},immigration:0.31})
  for(let i=0;i<80;i++) {
    w.step(1/30)
    for(const a of w.actors) {
      assert.ok(Number.isFinite(a.vx+a.vy+a.vz+a.bank+a.pitch+a.x+a.y+a.z),a.key)
    }
  }
  assert.equal(w.stats.arrivals,7)
})
test('real root positions and flower removal use the public WeedsJS margin contract',()=>{
  const profile={sample:()=>({poppy:0.44,cornflower:0.03,chamomile:0,damp:0.72,open:0.31}),grass:{densityAt:()=>0.73}}
  const patches=marginPatches(profile,[{x:0.18,z:0,height:0.19}])
  assert.deepEqual(patches.map(p=>p.kind),['flower','grass','soil'])
  const w=createWildlife({patches,animals:[hunter('bumblebee',0,0.19)]})
  w.step(0.1)
  assert.equal(w.get(1).patch,patches[0].id)
  w.updatePatch(patches[0].id,{x:0.24})
  w.step(0.21)
  assert.equal(w.get(1).gx,0.24)
  w.removePatch(patches[0].id)
  w.step(0.45)
  assert.equal(w.get(1).patch,null)
})
test('distance tiers reduce decisions and moves, while a player wakes nearby animals',()=>{
  const w=createWildlife({bounds:{minX:-80,minZ:-10,maxX:80,maxZ:10},
    animals:[0,12,56].map(x=>animal('common-vole',x))})
  const eye={x:0,z:0}
  w.step(1,{eye})
  const stats=w.step(1,{eye})
  assert.deepEqual([stats.near,stats.middle,stats.far],[1,1,1])
  assert.equal(stats.moves,42)
  assert.ok(stats.decisions<17)
  w.step(0.3,{eye,players:[{x:56,z:0}]})
  assert.equal(w.get(3).tier,'near')
  assert.ok(w.get(3).alarm)
})

test('fractional display time fills motion between authoritative ticks without mutating the world',()=>{
  const w=createWildlife({animals:[hunter('domestic-cat',-1.6),animal('common-vole',.1)]})
  w.step(.5)
  const a=w.get(1),old={x:a.x,z:a.z,distance:a.distance},out={}
  w.step(1/30)
  const ref=population(w)
  assert.ok(a.distance>old.distance)
  assert.equal(w.interpolate(1,out),out)
  assert.deepEqual([out.x,out.z],[old.x,old.z])
  w.step(1/60)
  assert.ok(Math.abs(w.elapsed-.55)<1e-10)
  const middle=w.interpolate(1)
  for(const key of ['x','z','distance'])assert.ok(Math.abs(middle[key]-(a[key]+old[key])*.5)<1e-9)
  assert.deepEqual(ref,population(w))
  assert.equal(w.interpolate(12),undefined)
  assert.throws(()=>w.interpolate(1,out,NaN))
})

test('the loaded raptor banks inside a small tile without stopping at a clamped corner',async()=>{
  const {setupFor}=await import('../example/encounters.js')
  const options=setupFor('kestrel'),w=createWildlife(options)
  const {minX,maxX,minZ,maxZ}=options.bounds
  let distance=0,samples=0,minSpeed=Infinity
  for(let i=0;i<210;i++) {
    w.step(1/30)
    const a=w.get(1)
    if(a.state!=='carry'||w.time-a.since<.39)continue
    assert.ok(a.x>=minX&&a.x<=maxX&&a.z>=minZ&&a.z<=maxZ)
    minSpeed=Math.min(minSpeed,Math.hypot(a.vx,a.vz))
    distance+=Math.hypot(a.vx,a.vz)/30
    samples++
  }
  assert.ok(samples>100&&distance>5.85&&minSpeed>1.17,'continuous exit into turn')
})

test('sites may change on the fly, including plant removal, shelter selection and new observers',()=>{
  const w=createWildlife({animals:[hunter('blackbird',0,.56)],
    patches:[{kind:'branch',x:-.18,z:0,y:.25},{kind:'fruit',x:1,z:0}]})
  const first=w.patches[0].id
  assert.ok(w.removePatch(first))
  const next=w.addPatch({kind:'branch',x:.4,z:.13,y:.63})
  assert.notEqual(w.patches[0].id,next.id)
  w.step(2,{site:{hour:23}})
  assert.equal(w.get(1).state,'sleep')
  assert.ok(Math.abs(w.get(1).y-next.y)<.024)
  w.step(.5,{site:{hour:10}})
  assert.ok(has(w,'emerge'))
  w.step(.3,{players:[{x:0,z:0,radius:.1}]})
  assert.ok(has(w,'alarm'))
})

test('neighbours in a school separate and travel together, without breeding outside the marked nursery',()=>{
  const animals=Array.from({length:6},(_,i)=>animal('roach',.004*i,.002*i,{sex:'m',y:-.13}))
  const w=createWildlife({site:{biome:'river'},animals})
  w.step(1)
  const spread=Math.max(...w.actors.map(a=>a.z))-Math.min(...w.actors.map(a=>a.z))
  assert.ok(spread>.156)
  assert.ok(w.actors.every(a=>a.state==='group'&&a.y<0))
  assert.ok(!has(w,'pair'))
  w.step(.43,{players:[{x:0,z:0}]})
  assert.ok(has(w,'alarm'))
})

test('calm animals stand and feed between short walks, and the default stays as it was',()=>{
  const herd=(key,options)=>createWildlife({seed:5,needRate:0,bounds:{minX:-30,maxX:30,minZ:-30,maxZ:30},
    site:{biome:'farmland',month:6,hour:10},animals:Array.from({length:8},(_,i)=>animal(key,(i%4)*3-4,i>3?3:-1,{sex:'f'})),...options})
  function watch(w) {
    const last=w.actors.map(a=>[a.state,a.heading]),seen={changes:0,turn:0,feed:0,walk:0}
    for(let i=0;i<1200;i++) {
      w.step(.1)
      w.actors.forEach((a,k)=>{
        const [state,heading]=last[k]
        if(a.state!==state) seen.changes++
        seen.turn+=Math.abs(Math.atan2(Math.sin(a.heading-heading),Math.cos(a.heading-heading)))
        if(a.state==='feed') seen.feed++
        if(a.moving>.1) seen.walk++
        last[k]=[a.state,a.heading]
      })
    }
    return seen
  }
  for(const key of ['cow','sheep','hen']) {
    const restless=watch(herd(key)),calm=watch(herd(key,{calm:.8}))
    assert.ok(calm.changes<restless.changes*.6,key+' '+calm.changes+' '+restless.changes)
    assert.ok(calm.turn<restless.turn*.6,key+' '+calm.turn+' '+restless.turn)
    assert.ok(calm.feed>1200*8*.2&&calm.walk>1200*8*.02,key+' '+calm.feed+' '+calm.walk)
  }
  const plain=herd('sheep'),zero=herd('sheep',{calm:0}),only=herd('sheep',{profiles:{sheep:{calm:.8}}}),all=herd('sheep',{calm:.8})
  for(const w of [plain,zero,only,all]) for(let i=0;i<300;i++) w.step(.1)
  assert.deepEqual(population(plain),population(zero))
  assert.deepEqual(population(only),population(all))
  assert.throws(()=>herd('sheep',{calm:2}),RangeError)
  assert.throws(()=>herd('sheep',{profiles:{sheep:{calm:-1}}}),RangeError)
})

test('a spread group uses more ground, stays inside it and does not walk more',()=>{
  const free=(x,z)=>Math.hypot(x-6,z)>2.5
  const herd=(key,options)=>createWildlife({seed:11,needRate:0,limit:9,bounds:{minX:-13,maxX:13,minZ:-10,maxZ:10},walkable:free,calm:.8,
    site:{biome:'farmland',month:6,hour:10,nearWater:true},animals:Array.from({length:8},(_,i)=>animal(key,(i%4)*1.6-7,i>3?1.5:-1,{sex:'f'})),...options})
  function watch(w) {
    let near=0,walk=0,n=0
    for(let i=0;i<1800;i++) {
      w.step(.1)
      if(i<500||i%5) continue
      for(const a of w.actors) {
        near+=Math.min(...w.actors.filter(b=>b!==a).map(b=>Math.hypot(a.x-b.x,a.z-b.z)))
        if(a.moving>.05) walk++
        assert.ok(free(a.x,a.z)&&Math.abs(a.x)<=13&&Math.abs(a.z)<=10,a.key)
        n++
      }
    }
    return {near:near/n,walk:walk/n}
  }
  for(const key of ['sheep','domestic-duck','hen']) {
    const close=watch(herd(key)),wide=watch(herd(key,{spread:2.5}))
    assert.ok(wide.near>close.near*1.6,key+' '+wide.near+' '+close.near)
    assert.ok(wide.walk<close.walk*1.35,key+' '+wide.walk+' '+close.walk)
  }
  const plain=herd('sheep'),one=herd('sheep',{spread:1}),only=herd('sheep',{profiles:{sheep:{spread:2}}}),all=herd('sheep',{spread:2})
  for(const w of [plain,one,only,all]) for(let i=0;i<300;i++) w.step(.1)
  assert.deepEqual(population(plain),population(one))
  assert.deepEqual(population(only),population(all))
  assert.throws(()=>herd('sheep',{spread:.5}),RangeError)
  assert.throws(()=>herd('sheep',{profiles:{sheep:{spread:9}}}),RangeError)
})

test('two hens at one spot of grain both eat instead of blocking each other',()=>{
  const w=createWildlife({seed:3,needRate:0,site:{biome:'farmland',month:6,hour:10},
    animals:[animal('hen',-1.4,0,{sex:'f',hunger:.8}),animal('hen',1.4,.02,{sex:'f',hunger:.8,heading:Math.PI})],
    patches:[{kind:'grain',x:0,z:0,radius:.1,amount:4,capacity:4}]})
  const fed=new Set()
  for(let i=0;i<300;i++) {
    w.step(.1)
    for(const e of w.drainEvents()) if(e.type==='feed') fed.add(e.actor)
  }
  assert.equal(fed.size,2,JSON.stringify([...fed]))
  assert.ok(w.actors.every(a=>a.hunger<.8))
})
