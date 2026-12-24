import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Group,Vector3} from 'three'
import {makeFrame,orient} from '../src/frame.js'
import {animalSpecies,animalLibrary,animalPackFiles,disposeAnimalLibrary,regionalAnimalKeys,makeSurface} from '../src/index.js'
import {animalActivity,habitatRules} from '../src/ecology.js'
import {makeWildlifePose,makeWildlifeLayer} from '../src/wildlife-motion.js'
import {createWildlife} from '../src/wildlife.js'
import {setupFor} from '../example/encounters.js'

const models=new Map()
for(const pack of new Set(regionalAnimalKeys.map(k=>animalSpecies[k].pack))) {
  const b=await readFile(new URL('../assets/'+animalPackFiles(pack).far,import.meta.url))
  const gltf=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
  for(const [key,model] of animalLibrary(gltf))models.set(key,model)
}
after(()=>disposeAnimalLibrary(models))

test('a plain raised refuge produces a grounded approach, oriented paws and a descent',()=>{
  const tree={id:'trunk',kind:'tree',x:1.55,y:1.22,z:0,cover:.55}
  const world=createWildlife({site:{biome:'woodland'},animals:[{key:'red-squirrel',id:'s',heading:0}],patches:[tree]})
  const layer=makeWildlifeLayer({parent:new Group(),world,models})
  const model=models.get('red-squirrel')
  const bind=new Vector3(),skinned=new Vector3(),joint=new Vector3(),nose=new Vector3()
  const {position,skinIndex,skinWeight}=model.parts[0].geo.attributes
  const a=world.get('s'),stages=new Set()
  const grips=[null,null,null,null]
  let regrips=0
  let contacts=0,descended=false
  for(let i=0;i<400;i++) {
    world.step(1/60,{players:i<88?[{x:-.25,z:0}]:[]})
    layer.update()
    const pose=layer.poses.get('s')
    if(a.climb)stages.add(a.climb.stage)
    if(a.climb?.stage==='approach') {
      assert.equal(a.y,0)
      assert.ok(pose.up.y>.99)
    }
    if(pose&&a.climb?.stage!=='approach'&&a.climb) {
      nose.fromArray(model.anchors.nose).applyMatrix4(pose.skin[9])
      const height=v=>pose.position.y+pose.forward.y*v.x+pose.up.y*v.y+pose.across.y*v.z
      assert.ok(height(nose)>.001,'the muzzle clears the ground through the pivot')
      let held=0
      for(const [index,paw] of pose.paws.entries()){
        for(const v of [paw.position,paw.toe]){
          assert.ok(v.y>=-1e-5&&v.x<=tree.x+1e-5,'swing clears both planes at the base')
        }
        if(paw.planted){
          held++
          if(grips[index])assert.ok(grips[index].distanceTo(paw.position)<1e-5,'claw slid while bearing weight')
          else if(a.climb.stage==='turn')regrips++
        }
        grips[index]=paw.planted?paw.position.clone():null
      }
      assert.ok(held>=2,'another pair must be gripping while the squirrel moves a paw')
      for(let j=0;j<position.count;j++){
        const primary=skinIndex.getX(j)
        if(primary<3||primary>=18)continue
        bind.fromBufferAttribute(position,j)
        skinned.setScalar(0)
        for(let k=0;k<4;k++){
          const weight=skinWeight.getComponent(j,k)
          if(weight)skinned.addScaledVector(joint.copy(bind).applyMatrix4(pose.skin[skinIndex.getComponent(j,k)]),weight)
        }
        assert.ok(height(skinned)>-.001,'skinned head and tail clear the ground')
        const x=pose.position.x+pose.forward.x*skinned.x+pose.up.x*skinned.y+pose.across.x*skinned.z
        assert.ok(x<tree.x+.001,'skinned head and tail clear the bark')
      }
    }
    if(a.y>.47&&a.y<.89&&pose) {
      assert.ok(pose.up.x<-.99)
      assert.ok(pose.forward.y*(a.climb.stage==='descent'?-1:1)>.99)
      for(const paw of pose.paws)if(paw.planted) {
        assert.ok(Math.abs(paw.position.x-tree.x)<.004)
        assert.ok(Math.abs(paw.toe.x-tree.x)<.007)
        assert.ok(paw.up.x<-.99)
        contacts++
      }
    }
    if(!a.climb&&stages.has('descent')) {
      assert.equal(a.y,0)
      descended||=pose?.up.y>.99
    }
  }
  assert.deepEqual([...stages],['approach','ascent','perch','turn','descent'])
  assert.ok(contacts>12&&descended)
  assert.ok(regrips>=4,'the squirrel must change its grip through the turn')
  layer.dispose()
})

test('a leaning host contact supplies the root, forward direction and soles on an inverted chart',()=>{
  const ground=makeSurface({up:new Vector3(0,-1,0)})
  const x=1.3,lean=.33
  const world=createWildlife({site:{biome:'woodland'},
    animals:[{key:'red-squirrel',id:'s',heading:0}],
    patches:[{id:'trunk',kind:'cavity',x,y:1,z:0,cover:.36}],
    climbAt(id,u,t,out) {
      assert.equal(id,'trunk')
      assert.ok(u>=0&&u<=1)
      Object.assign(out.position,{x:x+lean*u,y:u,z:.048*Math.sin(t*2)})
      Object.assign(out.normal,{x:-1,y:lean,z:0})
      Object.assign(out.tangent,{x:lean,y:1,z:0})
      return out
    },
  })
  const layer=makeWildlifeLayer({parent:new Group(),world,models,ground})
  const normal=new Vector3(-1,-lean,0).normalize(),tangent=new Vector3(lean,-1,0).normalize()
  const a=world.get('s')
  let contacts=0,climbed=false,descended=false
  for(let i=0;i<200;i++) {
    world.step(1/30,{players:i<29?[{x:-.3,z:0}]:[]})
    layer.update()
    if(a.y<.45||a.y>.78)continue
    const pose=layer.poses.get('s'),down=a.climb.stage==='descent'
    assert.ok(pose.up.dot(normal)>.999)
    assert.ok(pose.forward.dot(tangent)*(down?-1:1)>.999)
    assert.ok(Math.abs(a.x-x-lean*a.y)<1e-8)
    for(const paw of pose.paws)if(paw.planted) {
      assert.ok(Math.abs(paw.position.x-x+lean*paw.position.y)<.004)
      assert.ok(paw.up.dot(normal)>.999)
      contacts++
    }
    if(down)descended=true
    else climbed=true
  }
  assert.ok(climbed&&descended&&contacts>12)
  layer.dispose()
})

test('the 265 regional motion samplers can be driven by the same world interface with far assets only',()=>{
  let count=0
  for(const key of regionalAnimalKeys) {
    const rule=habitatRules[key]
    const site={biome:rule.biomes[0],month:Math.max(rule.start,Math.min(rule.end,6)),moisture:.9,
      cover:.82,nearWater:true,hour:['night','dusk','glow','crepuscular'].includes(rule.cycle)?19:14}
    assert.ok(animalActivity(key,site).active,key)
    const world=createWildlife({site,animals:[{key,id:'subject'}]})
    const parent=new Group(),layer=makeWildlifeLayer({parent,world,models})
    for(let i=0;i<42;i++) {
      world.step(1/30,{players:i>30?[{x:0,z:0}]:[]})
      const {visible,calls,triangles,far}=layer.update()
      if(!world.get('subject').hidden) {
        assert.equal(visible,1,key)
        assert.ok(calls>0&&triangles>0&&far===1,key)
        const pose=layer.poses.get('subject')
        assert.ok(Number.isFinite(pose.position.lengthSq()+pose.up.lengthSq()),key)
        if(!i)count++
      } else assert.equal(visible,0)
    }
    layer.dispose()
    assert.equal(parent.children.length,0)
    assert.throws(()=>layer.update(),/Disposed/)
  }
  assert.equal(count,265)
})

test('a waterline separates planted bank poses from swimming, floating and feeding',()=>{
  for(const key of ['eurasian-beaver','coypu','muskrat','water-vole','otter']) {
    const world=createWildlife({site:{biome:'river',nearWater:true},animals:[{key,restFor:4}]})
    const actor=world.get(1),model=models.get(key)
    const ground=makeSurface(),water=makeSurface({origin:new Vector3(0,1.3,0)})
    const onLand=makeWildlifePose({world,actor,model,ground})
    const inWater=makeWildlifePose({world,actor,model,ground,water})
    for(const [state,mode] of [['rest','idle'],['feed','forage'],['freeze','alert']]) {
      actor.state=state
      const dry=onLand(1),wet=inWater(1)
      assert.equal(dry.gait,key==='otter'&&state==='rest'?'rest':mode,key)
      // A forager can rake with a forepaw while both hocks stay on land.
      const paws=state==='feed'?dry.paws.slice(2):dry.paws
      assert.ok(paws.every(p=>p.planted),key+' '+state)
      assert.equal(wet.gait,mode,key)
      assert.ok(wet.paws.every(p=>!p.planted),key)
      assert.ok(wet.position.y>1&&wet.position.y<1.38,key)
    }
    actor.state='wander'
    actor.vx=world.profiles[key].speed
    assert.equal(onLand(2).gait,'walk',key)
    assert.equal(inWater(2).gait,'swim',key)
  }
})

test('farm waterbirds transfer support continuously in either direction at their own draft',()=>{
  for(const key of ['runner-duck','domestic-drake','muscovy-duck','domestic-duck','domestic-goose','gosling','duckling']){
    const world=createWildlife({site:{biome:'farmland',nearWater:true},animals:[{key,heading:.39,restFor:4}]})
    const actor=world.get(1),model=models.get(key)
    const draft=(-model.foot-model.anchors.width[1]*.26)*actor.rigScale
    assert.ok(draft>0,key+' positive draft')
    const up=new Vector3(0,-1,0)
    let depth=0
    const ground=makeSurface({up}),water=makeSurface({up,height:()=>depth})
    const sample=makeWildlifePose({world,actor,model,ground,water})
    let previous,original
    for(let i=0;i<=320;i++){
      depth=(160-Math.abs(160-i))*.011*draft
      const pose=sample(1.13),m=pose.transforms
      assert.equal(pose.afloat,depth>draft,key+' correct shore')
      const row=[...pose.position,...pose.grip,...m.head.elements,...m.neck.elements,
        ...m.body.elements,...m.feet[0].elements,...m.feet[1].elements]
      assert.ok(row.every(Number.isFinite))
      if(previous){
        const peak=Math.max(...row.map((v,j)=>Math.abs(v-previous[j])))
        assert.ok(peak<.052,key+' sudden change at depth '+depth/draft+' × draft, peak '+peak)
      }else original=row
      previous=row
    }
    assert.deepEqual(previous,original,key+' returns to shore without accumulating rotation')
  }
})

test('rotating web edges clear a sloping bed while entering the water',()=>{
  const keys=['runner-duck','domestic-drake','muscovy-duck','domestic-duck','domestic-goose','gosling','duckling']
  const axes=makeFrame(),toe=new Vector3(),d=new Vector3(),bed=makeFrame()
  for(const key of keys){
    const world=createWildlife({site:{biome:'farmland',nearWater:true},animals:[{key,heading:.39,restFor:4}]})
    const actor=world.get(1),model=models.get(key)
    const draft=(-model.foot-model.anchors.width[1]*.26)*actor.rigScale
    const points=model.parts.find(o=>o.part==='feet').geo.getAttribute('position')
    let depth=0
    const up=new Vector3(.42,-.8,.311).normalize()
    const ground=makeSurface({up,height:(x,z)=>.147*(x-actor.x)-.082*(z-actor.z)})
    const water=makeSurface({up,height:()=>depth})
    const sample=makeWildlifePose({world,actor,model,ground,water})
    ground.sample(actor.x,actor.z,0,bed)
    for(let i=0;i<48;i++){
      depth=draft*(.5+i*.03)
      for(let j=0;j<12;j++){
        const p=sample(j*.051)
        orient(axes,p.up,p.forward,p.bank,p.pitch)
        const x=axes.forward.dot(bed.up),y=axes.up.dot(bed.up),z=axes.across.dot(bed.up)
        const level=d.subVectors(p.position,bed.position).dot(bed.up)/p.scale
        for(const m of p.transforms.feet){
          let gap=Infinity
          for(let k=0;k<points.count;k++){
            toe.fromBufferAttribute(points,k).applyMatrix4(m)
            gap=Math.min(gap,level+toe.x*x+toe.y*y+toe.z*z)
          }
          assert.ok(gap>=-.0001,key+' crossed the bank by '+(-gap))
        }
      }
    }
  }
})

test('the muzzle tracks the nursing socket on both flanks, independently of the visible herd',()=>{
  for(const key of ['horse','grey-horse','draft-horse','friesian','haflinger','pony','donkey',
    'cow','jersey','simmental-cow','highland-cow','water-buffalo','llama','alpaca','angus','galloway','limousin','brown-swiss',
    'sheep','heath-sheep','merino','blackhead-sheep','shorn-sheep','goat','pygmy-goat','boer-goat','alpine-goat']){
    for(const side of [-1,1]){
      const world=createWildlife({site:{biome:'farmland'}})
      const dam=world.spawn({key,heading:0,sex:'f',hunger:.25,restFor:10})
      const young=world.profiles[key].young
      const z=side*(world.profiles[key].clearance+world.profiles[young].clearance+.31)
      const actor=world.spawn({key:young,leader:dam.id,x:.2,z,age:.17,hunger:.71,heading:1.6})
      const model=models.get(young),sample=makeWildlifePose({world,actor,model})
      const tip=new Vector3(),target=new Vector3(),lip=new Vector3()
      let ticks=0,maxError=0
      for(let f=0;f<270;f++){
        world.step(1/30)
        if(f%4)continue
        const pose=sample()
        if(actor.state!=='suckle'||world.time-actor.since<.95||actor.until-world.time<.95)continue
        ticks++
        assert.equal(dam.state,'nurse')
        assert.equal(pose.action,'Suckling')
        const {x,y,z}=actor.milkPoint
        target.set(x,y,z)
        assert.equal(Math.sign(z),side)
        const m=model.anchors
        const base=new Vector3(...m.neck),poll=new Vector3(...m.head),mid=new Vector3(...m.nape)
        const span=base.distanceTo(mid)+mid.distanceTo(poll)
        const reach=base.applyMatrix4(pose.skin[2]).distanceTo(poll.applyMatrix4(pose.skin[4]))
        assert.ok(reach/span>.79&&reach/span<1.11,key+' cervical reach '+reach/span)
        tip.fromArray(model.anchors.nose).applyMatrix4(pose.skin[4])
        lip.copy(pose.position).addScaledVector(pose.forward,tip.x*actor.rigLength)
          .addScaledVector(pose.up,tip.y*actor.rigScale).addScaledVector(pose.across,tip.z*actor.rigScale)
        maxError=Math.max(maxError,lip.distanceTo(target))
      }
      assert.ok(ticks>11,key+' side '+side+' latch time')
      assert.ok(maxError<.024,key+' lip error '+maxError)
    }
  }
})

test('interactions retain ground contact and attach a carried animal to the actual grip',()=>{
  for(const [id,predator] of [['kestrel','kestrel'],['rain','blackbird'],['cat','domestic-cat']]) {
    const parent=new Group()
    const ground=makeSurface({up:new Vector3(0,-1,0),forward:new Vector3(1,0,0)})
    const world=createWildlife(setupFor(id)),layer=makeWildlifeLayer({world,parent,models,ground})
    let contact=0,held=0
    for(let i=1;i<=287;i++) {
      world.step(1/60)
      layer.update()
      const a=world.get(1),p=layer.poses.get(1)
      assert.equal(a.key,predator)
      if(!p||a.carry==null)continue
      const victim=world.get(a.carry),q=layer.poses.get(a.carry),age=world.time-a.since
      assert.ok(q)
      if(age<.06) {
        const height=q.position.dot(ground.frame.up)+models.get(victim.key).foot*q.scale
        assert.ok(height>-.001,keyFor(id,i,height))
        contact++
      }
      if(age>.42) {
        assert.ok(p.grip.distanceTo(q.position)<.02)
        held++
      }
    }
    assert.ok(contact>=2&&held>10,id)
    layer.dispose()
  }
  function keyFor(id,i,height) {return id+' grip at frame '+i+' was below ground by '+(-height)}
})

test('streamed packs, early culling, render cadence, reused IDs and release leave no ghost group',()=>{
  const parent=new Group(),library=new Map()
  const key='domestic-cat',world=createWildlife({animals:[{key,id:'pair'}]})
  let samples=0
  const ground=makeSurface({height:()=>{samples++;return 0}})
  const layer=makeWildlifeLayer({parent,world,models:library,ground})
  assert.equal(layer.update().missing,1)
  assert.ok(layer.missing.has(key))
  library.set(key,models.get(key))
  const view={eye:new Vector3(65,0,0),visible:()=>false,nearSpans:19,closeSpans:3}
  assert.equal(layer.update(view).sampled,0)
  assert.equal(samples,1,'culled ground animal must not compute the slope or sample its feet')
  view.visible=()=>true
  assert.equal(layer.update(view).sampled,1)
  world.step(1/60)
  assert.equal(layer.update(view).sampled,0)
  assert.equal(layer.stats.far,1)
  const old=layer.poses.get('pair')
  world.despawn('pair')
  assert.equal(layer.update().calls,0)
  world.spawn({key,id:'pair',x:1.04})
  assert.equal(layer.update().calls,1)
  assert.notEqual(layer.poses.get('pair'),old)
  const streamed=layer.poses.get('pair')
  library.clear()
  assert.equal(layer.update().calls,0)
  assert.equal(layer.root.children.length,0)
  library.set(key,models.get(key))
  assert.equal(layer.update().calls,1)
  assert.notEqual(layer.poses.get('pair'),streamed)
  layer.dispose()
  assert.equal(parent.children.length,0)
})

test('aerial hunters keep forward speed through interception and use the local vertical over a steep bank',()=>{
  for(const id of ['swallow','dusk']) {
    const world=createWildlife(setupFor(id)),parent=new Group()
    const ground=makeSurface({up:new Vector3(0,-1,0),height:(x,z)=>1.18*z+.036*Math.sin(x*11)})
    const layer=makeWildlifeLayer({parent,world,models,ground})
    const point=new Vector3()
    let strikes=0
    for(let i=0;i<130;i++) {
      world.step(1/30)
      layer.update()
      const a=world.get(1),display=world.interpolate(1),pose=layer.poses.get(1)
      if(i>8) assert.ok(Math.hypot(a.vx,a.vz)>1.21,id+' lost speed at '+world.time)
      if(a.state==='snatch')strikes++
      ground.point(display.x,display.z,world.time,point)
      assert.ok(Math.hypot(point.x-pose.position.x,point.z-pose.position.z)<1e-6,id)
      assert.ok(pose.up.dot(ground.frame.up)>.999,id)
      assert.ok(Math.abs(a.bank)<=.473&&Math.abs(a.pitch)<=.647)
    }
    assert.ok(strikes>0&&world.events.some(e=>e.type==='catch'&&e.actor===1))
    layer.dispose()
  }
})

test('pond fish split at an observer, stay in the water and rejoin the school',()=>{
  const world=createWildlife(setupFor('stream'))
  world.step(1.92)
  const fish=world.get(1),players=[{x:fish.x+.046,z:fish.z+.104,radius:.036}]
  world.step(.5,{players})
  const school=world.actors
  assert.ok(school.every(a=>a.state==='flee'&&a.y<-.141&&a.patch==null))
  world.step(1,{players})
  assert.ok(school.every(a=>!a.hidden&&a.y>=-.254&&a.y<-.14))
  assert.ok(new Set(school.map(a=>a.x.toFixed(2)+','+a.z.toFixed(2))).size>=8)
  world.step(8)
  assert.ok(school.every(a=>a.state==='group'&&!a.hidden))
  assert.ok(world.events.some(e=>e.type==='return'))
})

test('a frog completes its hop before extending the tongue, then retracts it after the catch',()=>{
  const world=createWildlife(setupFor('frog')),layer=makeWildlifeLayer({world,parent:new Group(),models})
  let lifted=false,extended=false
  for(let i=0;i<162;i++) {
    world.step(1/60)
    layer.update()
    const a=world.get(1)
    if(a.hop&&a.y>.009)lifted=true
    const tongue=layer.root.getObjectByName('Frog tongues')
    if(tongue?.visible&&tongue.count) {
      assert.ok(lifted&&a.y===0&&!a.hop)
      extended=true
    }
  }
  assert.ok(lifted&&extended)
  assert.equal(layer.root.getObjectByName('Frog tongues').visible,false)
  layer.dispose()
})

test('a change of gait transfers support without planting a lifted paw',()=>{
  const sole=new Vector3()
  for(const key of ['red-fox','domestic-cat']){
    const world=createWildlife({site:{biome:'hedgerow'},animals:[{key,id:'subject'}]})
    const layer=makeWildlifeLayer({parent:new Group(),world,models})
    let previous='',stopped=false,loaded=0
    try {
      for(let i=0;i<240;i++){
        world.step(1/60,{players:i>=30?[{x:.02,z:.05}]:[]})
        layer.update()
        const pose=layer.poses.get('subject')
        if(!pose)continue
        if(previous==='run'&&pose.gait==='idle')stopped=true
        previous=pose.gait
        let contact=false
        for(const [j,paw] of pose.paws.entries())if(paw.planted){
          sole.copy(paw.bindSole).applyMatrix4(pose.skin[21+4*j])
          const height=pose.position.y+sole.y*pose.scale
          assert.ok(Math.abs(height)<.002&&Math.abs(height-paw.position.y)<1e-6,
            key+' paw '+j+' at frame '+i+' supported '+height+' m above the floor')
          contact=true
        }
        if(contact)loaded++
      }
      assert.ok(stopped&&loaded>180,key+' must brake and regain stance')
    } finally { layer.dispose() }
  }
})

test('a suspended stride lands promptly when an animal brakes in flight',()=>{
  for(const [key,seed] of [['domestic-cat',7],['red-fox',48]]){
    const world=createWildlife({seed,site:{biome:'hedgerow'},animals:[{key,id:'subject',heading:0}]})
    const layer=makeWildlifeLayer({parent:new Group(),world,models})
    let previous,stopped=-1,landed=false
    try{
      for(let f=0;f<180;f++){
        world.step(1/60,{players:f>=30?[{x:.02,z:.05}]:[]})
        layer.update()
        const pose=layer.poses.get('subject')
        if(!pose)continue
        if(previous==='run'&&pose.gait==='idle')stopped=f
        if(stopped>=0&&pose.paws.some(p=>p.planted&&Math.abs(p.position.y)<.001)){
          assert.ok(f-stopped<=3,key+' did not catch its weight within 50 ms')
          landed=true
          break
        }
        previous=pose.gait
      }
      assert.ok(landed,key+' must brake and land')
    }finally{layer.dispose()}
  }
})

test('a reused pose carries all four paws with its root',()=>{
  const world=createWildlife({site:{biome:'hedgerow'},animals:[{key:'brown-hare',id:'hare'}]})
  const layer=makeWildlifeLayer({parent:new Group(),world,models})
  const view={eye:new Vector3(30,0,0),nearSpans:14,closeSpans:4,visible:()=>true}
  let local,reused=0
  try{
    for(let i=0;i<120;i++){
      world.step(1/60)
      const {sampled}=layer.update(view)
      const pose=layer.poses.get('hare')
      if(!pose)continue
      const offsets=pose.paws.flatMap(p=>[p.position,p.toe]).map(v=>v.clone().sub(pose.position))
      if(sampled)local=offsets
      else{
        reused++
        for(const [j,v] of offsets.entries())assert.ok(v.distanceTo(local[j])<1e-8)
      }
    }
    assert.ok(reused>0)
  }finally{layer.dispose()}
})

test('foals, deer and kittens keep their facing and support through family turns',()=>{
  const ground=makeSurface(),joint=new Vector3()
  for(const name of ['stable','pasture','kittens','wolf','deer','boar']){
    const world=createWildlife(setupFor(name)),layer=makeWildlifeLayer({parent:new Group(),world,ground,models})
    const first=name==='wolf'?world.actors[2]:world.actors[0]
    const x=first.x,z=first.z,c=Math.cos(first.heading),s=Math.sin(first.heading)
    const previous=new Map(),residual=[]
    for(let i=0;i<286;i++){
      const d=6-5.85*Math.min(1,i/192)
      world.step(1/60,{players:[{x:x+d*c,z:z+d*s}]})
      layer.update()
      for(const [id,pose] of layer.poses){
        const actor=world.get(id),model=models.get(actor.key)
        if(!pose.paws?.[0].bindToe||actor.captor!=null)continue
        const H=-model.foot*pose.scale
        const last=previous.get(id)
        if(last&&last.i===i-1){
          assert.ok(last.forward.dot(pose.forward)>.946,actor.key+' flips at '+i)
          for(const [index,paw] of pose.paws.entries()){
            const prev=last.feet[index]
            if(!prev.down||!(paw.planted||paw.toeDown))continue
            // Evaluate the terminal joint, including the actual blend.
            joint.copy(paw.bindToe).applyMatrix4(pose.skin[21+4*index])
            joint.x*=pose.aspect??1
            joint.multiplyScalar(pose.scale)
            const real=pose.position.clone().addScaledVector(pose.forward,joint.x)
              .addScaledVector(pose.up,joint.y).addScaledVector(pose.across,joint.z)
            assert.ok(real.distanceTo(paw.toe)<H*.0001,actor.key+' toe differs from skin')
            residual.push(real.distanceTo(prev.toe)/H)
          }
        }
        previous.set(id,{i,forward:pose.forward.clone(),feet:pose.paws.map(p=>({down:p.planted||p.toeDown,toe:p.toe.clone()}))})
        const parent=actor.leader!=null&&layer.poses.get(actor.leader)
        if(parent){
          const q=world.get(actor.leader),p=world.profiles[actor.key],adult=world.profiles[q.key]
          const room=(p.clearance*actor.rigLength+adult.clearance*q.rigLength)*.395
          assert.ok(Math.hypot(parent.position.x-pose.position.x,parent.position.z-pose.position.z)>room,actor.key+' crossed parent at '+i)
        }
      }
    }
    residual.sort((a,b)=>a-b)
    const p99=residual[Math.floor(.99*residual.length)]
    assert.ok(residual.length>60&&p99<.044,name+' 99th percentile toe displacement '+p99)
    layer.dispose()
  }
})

test('maturing changes the rig without teleporting the animal or losing the ground',()=>{
  for(const key of ['roe-fawn','red-deer-calf','foal','calf','lamb','goat-kid','piglet','boar-piglet',
    'kitten','persian-kitten','norwegian-forest-kitten','siamese-kitten']){
    const rule=habitatRules[key]
    const world=createWildlife({site:{biome:rule.biomes[0],hour:14,month:7},
      animals:[{key,x:0,z:0,heading:0,age:.9999,sex:'f',restFor:1}]})
    const a=world.actors[0],ground=makeSurface({height:(x,z)=>.054*x+.043*z})
    const layer=makeWildlifeLayer({parent:new Group(),world,ground,models})
    layer.update()
    const old=layer.poses.get(a.id),before=old.position.clone(),height=-models.get(key).foot*old.scale
    world.step(1/30)
    layer.update()
    const next=layer.poses.get(a.id)
    assert.equal(a.grewFrom,key)
    assert.notEqual(a.key,key)
    assert.ok(Math.abs(-models.get(a.key).foot*next.scale-height)<height*.025,key+' hip height')
    assert.ok(before.distanceTo(next.position)<height*.116,key+' moved at maturity')
    for(const pose of [old,next])for(const pad of pose.paws)if(pad.toeDown||pad.planted){
      assert.ok(Math.abs(pad.toe.y-.054*pad.toe.x-.043*pad.toe.z)<height*.008,key+' lost ground')
    }
    layer.dispose()
  }
})

test('the feeding target lands on each near mesh on both sides, including the mares',async()=>{
  for(const pack of ['equines','paddock','cattle','dairy','flock','pasture']){
    const b=await readFile(new URL('../assets/'+animalPackFiles(pack).near,import.meta.url))
    const gltf=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
    const near=animalLibrary(gltf)
    try{
      for(const [key,model] of near){
        const world=createWildlife({site:{biome:'farmland'}})
        const young=world.profiles[key].young
        if(!young||world.profiles[key].sex==='m')continue
        const dam=world.spawn({key,heading:0,sex:'f',hunger:.25,restFor:10})
        const child=world.spawn({key:young,leader:dam.id,z:.95,age:.17,hunger:.71})
        world.step(4.5)
        assert.ok(child.milkPoint,key+' missing target')
        const {x,y,z}=child.milkPoint
        const {position,skinWeight,skinIndex}=model.parts[0].geo.attributes
        const v=new Vector3()
        for(const side of [-1,1]){
          const aim=new Vector3(x-dam.x,y+model.foot,(z-dam.z)*side)
          let d=Infinity
          for(let i=0;i<position.count;i++){
            if(skinIndex.getX(i)!==0||skinWeight.getX(i)<.9)continue
            d=Math.min(d,v.fromBufferAttribute(position,i).distanceToSquared(aim))
          }
          assert.ok(Math.sqrt(d)<.009*model.anchors.height,key+' socket gap '+Math.sqrt(d))
        }
      }
    }finally{disposeAnimalLibrary(near)}
  }
})

test('a change in local weather can interrupt a roll without snapping the body upright',()=>{
  for(const time of [1.71,4.24,6.42,8.48]){
    let rain=false
    const world=createWildlife({...setupFor('rolling'),environmentAt:x=>x<0&&rain?{weather:'rain'}:null})
    const actor=world.get(1),model=models.get(actor.key)
    const sample=makeWildlifePose({world,actor,model})
    const centre=new Vector3(),torso=new Vector3(...model.anchors.chest)
    world.step(time)
    assert.equal(actor.state,'roll')
    const planned=actor.until
    let previous
    for(let i=0;i<30*5;i++){
      const pose=sample()
      centre.copy(torso).applyMatrix4(pose.skin[2])
      const y=pose.position.y+centre.y
      const angle=Math.atan2(pose.skin[1].elements[6],pose.skin[1].elements[5])
      if(previous){
        const d=angle-previous.angle
        assert.ok(Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))<.244,'sudden roll '+time+' '+i)
        assert.ok(Math.abs(y-previous.y)<.107*model.anchors.height,'change in support '+time+' '+i)
      }
      previous={angle,y}
      rain=true
      world.step(1/30)
      if(i===7){
        assert.ok(actor.until<planned,'rain advances the end')
        assert.equal(world.site.weather,'sun','rain stays local')
      }
    }
    assert.notEqual(actor.state,'roll')
    assert.ok(Math.abs(previous.angle)<.19)
  }
})

test('flower visits restore landing contacts after flight while the two hover feeders keep beating',()=>{
  const site={biome:'meadow',weather:'sun',temperature:22,month:7,hour:12,flowers:true}
  for(const key of ['hawk-moth','hoverfly','bumblebee','honeybee','common-blue']){
    const model=models.get(key),target={id:'bloom',kind:'flower',x:0,z:0,y:.135}
    const world=createWildlife({seed:11,site,animals:[{key,id:'insect',x:-.23,y:.15,z:0,hunger:.72}],patches:[target]})
    const a=world.get('insect'),run=makeWildlifePose({world,actor:a,model})
    let contacts=0,departure=false,rise=0
    const normal=new Vector3(0,1,0),expected=new Vector3()
    for(let i=0;i<240;i++){
      world.step(1/60)
      const p=run(world.time)
      if(i===0)assert.equal(p.contact,null)
      if(a.state==='feed'&&world.time-a.since>.2){
        contacts++
        const hover=key==='hoverfly',probe=key==='hawk-moth'
        assert.equal(p.flight,Number(hover||probe),key)
        if(hover){
          assert.ok(Math.abs(p.position.y-.158)<.001)
        }else{
          expected.fromArray(probe?model.anchors.proboscis:model.anchors.landing)
          assert.ok(p.contact.distanceTo(expected)<1e-8,key+' has its own attachment')
          assert.ok(p.position.distanceTo(normal.clone().multiplyScalar(.135))<1e-7)
        }
      }else if(contacts&&a.state!=='feed'){
        rise=Math.max(rise,p.pitch)
        if(world.time-a.since>.36){
          assert.equal(p.contact,null)
          departure=true
        }
      }
    }
    assert.ok(contacts>48&&departure,key+' leaves after feeding')
    if(key==='honeybee'||key==='bumblebee')assert.ok(rise>.35&&rise<.7,key+' takeoff pitch')
  }
})

test('a carried vole releases all four prints at capture, even between widely spaced draws',()=>{
  const ground=makeSurface({up:new Vector3(0,-1,0),forward:new Vector3(1,0,0)})
  const owner=new Group(),tip=new Vector3()
  for(const skip of [1,4,13]){
    const world=createWildlife(setupFor('kestrel'))
    const layer=makeWildlifeLayer({world,parent:owner,models,ground})
    let samples=0
    for(let i=1;i<=388;i++){
      world.step(1/60)
      if(i%skip)continue
      layer.update()
      const a=world.get(1),q=layer.poses.get(a.carry)
      if(!q)continue
      const victim=world.get(a.carry),model=models.get(victim.key)
      const reach=.65*model.span*victim.rigScale
      // Checking just the grip misses a stretched paw on an otherwise
      // correctly attached animal. Check the actual foot bones as well.
      for(let j=0;j<4;j++){
        const pad=q.paws[j]
        assert.ok(!pad.planted&&!pad.toeDown)
        assert.ok(pad.position.distanceTo(q.position)<reach)
        assert.ok(pad.toe.distanceTo(q.position)<reach)
        const bone=q.skin[21+4*j]
        tip.fromArray(model.anchors.legs[j][4]).applyMatrix4(bone)
        assert.ok(tip.length()<.65*model.span)
        for(let k=0;k<4;k++){
          const stretch=q.skin[18+j*4+k].determinant()
          assert.ok(stretch>0&&stretch<2.8,'stale ground contact, leg '+j+' at '+world.time)
        }
      }
      samples++
    }
    assert.ok(samples>190/skip)
    layer.dispose()
  }
})

test('an otter follows the fish below the surface and carries it up from the bite point',()=>{
  for(const x of [.67,1.3,1.9,2.4,2.78]){
    const world=createWildlife({site:{biome:'river',nearWater:true,hour:19},needRate:0,
      animals:[{key:'otter',x:0,z:0,heading:0,energy:.93,hunger:.85},{key:'roach',x,z:0,y:-.18,heading:0}]})
    const ground=makeSurface({height:()=>-1}),water=makeSurface()
    const layer=makeWildlifeLayer({parent:new Group(),world,models,ground,water})
    const c=models.get('otter').anchors
    let strike=0,lift=0,held=0,touch=Infinity,pause=0,contact=0,swallow=0
    for(let i=0;i<326;i++){
      world.step(1/60)
      layer.update()
      const a=world.get(1),p=layer.poses.get(1),fish=layer.poses.get(2)
      if(!fish)continue
      const gap=p.grip.distanceTo(fish.position)
      if(a.state==='bite'){
        assert.ok(p.afloat&&p.grip.y<-.071)
        strike++
      }
      if(a.carry!=null){
        const age=world.time-a.since
        if(!held)touch=gap
        if(age>.37&&a.y>=-.01)lift++
        assert.ok(gap<.09,x+' fish released the jaw at '+age)
        assert.ok(p.meal)
        const jaw=new Vector3(...c.lip).applyMatrix4(p.skin[4])
          .lerp(new Vector3(...c.lip).applyMatrix4(p.skin[9]),.5)
        const separation=jaw.distanceTo(p.meal.grip)
        if(age>.59&&age<2.34){
          // The same mesh must stay between both forepaws while the muzzle
          // moves independently. Check the actuated pads, not an IK target.
          assert.ok(gap<.004&&fish.scale>.999)
          for(let j=0;j<2;j++){
            const foot=new Vector3(...c.legs[j][4]).applyMatrix4(p.skin[21+4*j])
            assert.ok(foot.distanceTo(p.meal.grip)<.039)
            assert.ok((foot.z-p.meal.grip.z)*(j?1:-1)>.014)
            assert.equal(p.paws[j].planted,false)
          }
          if(age>.92&&age<1.6){
            assert.ok(separation>.065&&jaw.y>p.meal.grip.y)
            pause++
          }
          if(age>2.214){
            assert.ok(separation<.016)
            contact++
          }
        }
        if(age>2.81&&fish.scale<.3)swallow++
        held++
      }
    }
    assert.ok(strike&&held&&lift&&pause&&contact&&swallow)
    assert.equal(layer.poses.get(1).meal,null)
    assert.ok(touch<.058,'fish jumped to the jaw at '+x+' m: '+touch)
    assert.ok(world.events.some(e=>e.type==='eat'&&e.key==='otter'))
    layer.dispose()
  }
})

test('the otter takes small fish directly and drops a live catch when despawned',()=>{
  for(const key of ['roach','stickleback']){
    const world=createWildlife({site:{biome:'river',nearWater:true,hour:19},needRate:0,
      animals:[{key:'otter',x:0,z:0,heading:0,energy:.93,hunger:.85},{key,x:1.3,z:0,y:-.18,heading:0}]})
    const ground=makeSurface({height:()=>-1}),water=makeSurface()
    const layer=makeWildlifeLayer({parent:new Group(),world,models,ground,water})
    let shown=0
    for(let i=0;i<148;i++){
      world.step(1/60)
      layer.update()
      const a=world.get(1)
      if(!a?.carry)continue
      const p=layer.poses.get(1)
      if(key==='stickleback'){
        assert.equal(p.meal,null)
        assert.ok(a.consumeAt-a.since<.81)
        shown++
      }else if(world.time-a.since>1.1){
        assert.equal(p.meal.transfer,1)
        world.despawn(1)
        layer.update()
        assert.equal(world.get(2).captor,null)
        assert.equal(world.get(2).state,'idle')
        assert.ok(layer.poses.get(2).position.y<0)
        assert.equal(layer.poses.get(2).scale,1)
        shown++
      }
    }
    assert.ok(shown)
    assert.equal(world.events.some(e=>e.type==='eat'),key==='stickleback')
    layer.dispose()
  }
})

test('waders aim before committing, hold both feet and reach the moving fish with the bill',()=>{
  for(const key of ['grey-heron','great-egret','white-stork','crane']){
    const model=models.get(key)
    const ankle=new Vector3(...model.anchors.ball)
    const neck=model.parts.find(p=>p.part==='neck').pivot
    const end=new Vector3(...model.anchors.head).sub(neck)
    const world=createWildlife({site:{biome:'river',nearWater:true,hour:15},needRate:0,
      animals:[{key,x:0,z:0,heading:0,energy:.93,hunger:.85},{key:'roach',x:.64,z:0,y:-.168,heading:0}]})
    const ground=makeSurface({height:()=>-.16}),water=makeSurface()
    const sample=makeWildlifePose({world,actor:world.get(1),model,ground,water})
    const layer=makeWildlifeLayer({parent:new Group(),world,models,ground,water})
    const a=world.get(1),feet=[]
    let held=0,toes=0,uncoil=0,enter=-1,previous
    for(let i=0;i<216;i++){
      world.step(1/60)
      layer.update()
      const pose=sample(),s=a.attack??a.recentStrike
      if(!s||!(a.state==='peck'||a.state==='eat'))continue
      const t=world.time-s.start
      if(t<.055||t>.628)continue
      assert.equal(pose.neckSkin.length,11)
      const skull=new Vector3().setFromMatrixPosition(pose.transforms.head)
      assert.ok(skull.distanceTo(end.clone().applyMatrix4(pose.neckSkin.at(-1)))<1e-6)
      for(let j=0;j<2;j++){
        const toe=ankle.clone().applyMatrix4(pose.transforms.feet[j])
        if(!feet[j])feet[j]=toe.clone()
        else assert.ok(feet[j].distanceTo(toe)<.001)
      }
      toes++
      if(t>=.234&&t<=.4){
        if(previous)assert.ok(pose.grip.y<=previous.y+.004)
        if(enter<0&&pose.grip.y<=0)enter=t
        previous=pose.grip.clone()
        uncoil++
      }
      if(a.carry!=null){
        if(!held) {
          const aim=new Vector3(a.x+s.reach*Math.cos(s.angle),s.billY,a.z+s.reach*Math.sin(s.angle))
          assert.ok(pose.grip.distanceTo(aim)<.002,key+' missed the locked depth')
        }
        const fish=layer.poses.get(2)
        // The layer interpolates one simulation tick behind the world.
        // On the first tick of 'eat' the visible tip is still descending.
        const bird=layer.poses.get(1)
        if(bird.seconds+1e-8>=s.start+s.duration)assert.ok(fish.position.distanceTo(bird.grip)<.018)
        held++
      }
    }
    assert.ok(toes>22&&uncoil>5&&held>8,key+' full stroke')
    assert.ok(enter>=.263&&enter<=.375,key+' surface contact '+enter)
    assert.equal(layer.poses.get(1).neckSkin,null)
    assert.ok(world.events.some(e=>e.type==='eat'&&e.key===key))
    layer.dispose()
  }
})

test('a late change of direction can defeat a committed heron strike',()=>{
  const world=createWildlife({site:{biome:'river',nearWater:true,hour:15},needRate:0,
    animals:[{key:'grey-heron',x:0,z:0,heading:0,energy:.93,hunger:.85},
      {key:'roach',x:.64,z:0,y:-.168,heading:0}]})
  const a=world.get(1),fish=world.get(2)
  const pose=makeWildlifePose({world,actor:a,model:models.get(a.key)})
  let aim,missed=false
  for(let n=0;n<68;n++){
    world.step(1/30)
    const p=pose(),s=a.attack
    if(s&&world.time-s.start>s.windup&&!aim){
      aim=[s.angle,s.reach,s.billY]
      fish.z+=.41
    }
    if(s&&aim)assert.deepEqual([s.angle,s.reach,s.billY],aim)
    if(a.state==='recover'){
      missed=true
      assert.ok(!a.carry&&!fish.captor)
      assert.equal(p.flight,0)
      if(world.time-a.since>.68)assert.equal(p.neckSkin,null)
    }
  }
  assert.ok(aim&&missed&&world.events.some(e=>e.type==='miss'))
})

test('scheduled feline and canine rests include a rise before the next gait',()=>{
  for(const [key,lying] of [['domestic-cat',false],['kitten',false],['border-collie',true],['labrador',true]]){
    const world=createWildlife({site:{hour:9,biome:'farmland'},needRate:0})
    const actor=world.spawn({key,energy:.93,hunger:.21,restFor:4.7})
    if(lying)actor.state='sleep'
    const model=models.get(key),sample=makeWildlifePose({world,actor,model})
    let low=Infinity,previous=0,rise=0
    const observed=new Set()
    for(let i=0;i<298;i++){
      const pose=sample(),h=pose.position.y/(-model.foot*pose.scale)
      if(i)assert.ok(Math.abs(h-previous)<.07,key+' body jump at '+i)
      previous=h
      if(i<278)observed.add(pose.action)
      if(pose.action==='Getting up')rise=h
      low=Math.min(low,h)
      world.step(1/60)
    }
    assert.ok(observed.has(lying?'Lying down':'Sitting down'),key)
    assert.ok(observed.has(lying?'Sleeping':'Sitting'),key)
    assert.ok(rise>.93&&rise-low>.28,key+' missing recovery')
  }
})

test('a sleeping cat finishes lowering before it looks up and takes weight again',()=>{
  for(const key of ['domestic-cat','siamese-kitten','norwegian-forest-cat','persian-cat']){
    const world=createWildlife({site:{hour:10,biome:'farmland'},needRate:0})
    const actor=world.spawn({key,energy:.93,hunger:.21,restFor:12.11})
    const model=models.get(key),sample=makeWildlifePose({world,actor,model})
    actor.state='sleep'
    const seen=new Set()
    let last
    for(let i=0;i<=725;i++){
      const p=sample(),h=p.position.y/(-model.foot*p.scale)
      if(i)assert.ok(Math.abs(h-last)<.085,key+' jump in height '+i)
      seen.add(p.action)
      last=h
      world.step(1/60)
    }
    for(const action of ['Sitting down','Lying down','Sleeping','Waking up','Getting up'])
      assert.ok(seen.has(action),key+' missing '+action+' in '+[...seen])
    assert.ok(last>.93,key+' incomplete recovery')
  }
})

test('a scheduled pasture sleep includes both kneeling and getting up without disrupting a standing rest',()=>{
  for(const key of ['cow','highland-cow','calf','water-buffalo','sheep','goat-kid','alpaca','llama-cria','pig','piglet','wild-boar',
    'red-deer','roe-fawn','eurasian-elk','reindeer','horse','foal','donkey']){
    const biome=/boar|deer|roe|elk/.test(key)?'woodland':'farmland'
    const world=createWildlife({site:{hour:10,biome},needRate:0})
    const actor=world.spawn({key,energy:.93,hunger:.21,restFor:12.11})
    const model=models.get(key),sample=makeWildlifePose({world,actor,model})
    const hip=new Vector3()
    const height=p=>hip.fromArray(model.anchors.hips).applyMatrix4(p.skin[0]).y/model.anchors.height
    const high=height(sample())
    actor.state='sleep'
    let low=Infinity,h=high
    const observed=new Set()
    for(let f=0;f<=725;f++){
      const p=sample(),y=height(p)
      observed.add(p.action)
      assert.ok(Math.abs(y-h)<.048,key+' jump in hip height')
      low=Math.min(low,y)
      h=y
      world.step(1/60)
    }
    for(const action of ['Lying down','Resting','Getting up'])assert.ok(observed.has(action),key+' '+action)
    assert.ok(high-low>.16&&Math.abs(high-h)<.014,key+' unfinished rise')
  }
})

test('livestock finish a half-completed descent when the pasture becomes active again',()=>{
  for(const key of ['cow','sheep','goat','alpaca','llama-cria','pig','horse','foal']){
    const world=createWildlife({site:{hour:10,biome:'farmland'}})
    const actor=world.spawn({key,energy:.092,hunger:.21})
    const model=models.get(key),sample=makeWildlifePose({world,actor,model})
    const {chest,height}=model.anchors
    const stages=[]
    const pt=new Vector3()
    let last,low=1,high=0
    for(let i=0;i<351;i++){
      world.step(1/30,{site:{biome:i<63?'woodland':'farmland'}})
      const p=sample(),y=pt.fromArray(chest).applyMatrix4(p.skin[2]).y/height
      if(i===0)high=y
      if(i===62)assert.equal(actor.active,false,key+' should be inactive')
      if(i>=63&&p.action!==stages.at(-1))stages.push(p.action)
      if(i>0)assert.ok(Math.abs(y-last)<.062,key+' shoulder discontinuity at '+i)
      low=Math.min(low,y)
      last=y
    }
    assert.deepEqual(stages.slice(0,3),['Lying down','Resting','Getting up'],key)
    assert.ok(high-low>.24&&Math.abs(high-last)<.05,key+' shoulder failed to return')
  }
})

test('the fox commits from a stalk and plants its muzzle on the vole, but cover defeats the same leap',()=>{
  for(const sheltered of [false,true]){
    const world=createWildlife(setupFor('fox'))
    const layer=makeWildlifeLayer({parent:new Group(),world,models})
    let strike,lock,braced=0,pickedUp=0,stalk=false,low=false
    try{
      for(let i=0;i<293;i++){
        world.step(1/60)
        const fox=world.get(1)
        if(fox.state==='stalk')stalk=true
        if(fox.attack&&!strike){
          assert.ok(stalk)
          strike=fox.attack
          assert.ok(strike.effort>.48&&strike.effort<.5)
          lock=[strike.tx,strike.tz]
          if(sheltered)world.addPatch({kind:'grass',x:strike.tx+.28,z:strike.tz,cover:.96,radius:.73})
        }
        if(!strike)continue
        assert.deepEqual([strike.tx,strike.tz],lock)
        layer.update()
        const pose=layer.poses.get(1)
        const dt=pose.seconds-strike.start-strike.duration
        if(dt>=0&&dt<.05){
          assert.ok(pose.grip.y>=.019&&pose.grip.y<.048)
          low=true
        }
        if(dt>.062&&dt<.159&&pose.paws.slice(0,2).every(t=>t.planted)&&pose.paws.slice(2).every(t=>!t.planted))braced++
        if(fox.carry&&dt>.374){
          const q=layer.poses.get(fox.carry)
          assert.ok(q.position.distanceTo(pose.grip)<.021)
          pickedUp++
        }
        if(dt>.602)break
      }
      assert.ok(strike&&low&&braced>2)
      assert.equal(pickedUp>2,!sheltered)
      assert.ok(world.events.some(e=>e.type===(sheltered?'miss':'catch')))
    }finally{layer.dispose()}
  }
})

// Draw one bird at 240 Hz. Toe and hallux tips are read back in the world.
function watchBird(key,seconds,prepare,visit,patches=[],during) {
  const world=createWildlife({site:{biome:'garden',hour:11},patches,animals:[{key,id:'b',x:0,z:0,heading:0,hunger:.05,energy:1}]})
  const layer=makeWildlifeLayer({parent:new Group(),world,models})
  const actor=world.get('b'),{anchors,foot}=models.get(key)
  const frame=makeFrame(),body=new Group(),toe=anchors.digit[0]
  const sole=foot-anchors.feet[1]
  try{
    actor.nextThink=actor.until=1e9
    prepare(actor)
    for(let i=0;i<seconds*240;i++) {
      during?.(actor,i/240)
      world.step(1/240)
      layer.update()
      const pose=layer.poses.get('b')
      if(!pose)continue
      orient(frame,pose.up,pose.forward,pose.bank,pose.pitch)
      body.matrix.makeBasis(frame.forward,frame.up,frame.across).setPosition(pose.position)
      const feet=pose.transforms.feet.map(m=>[toe,-.61*toe].map(x=>new Vector3(x,sole,0).applyMatrix4(m).applyMatrix4(body.matrix)))
      visit(pose,feet,actor,world.elapsed-1/30)
    }
  }finally{layer.dispose()}
}

test('robins hop on fixed prints while crows keep walking',()=>{
  for(const key of ['robin','carrion-crow']) {
    let last,air=0,single=0,slip=0,hops=0,hop=null
    watchBird(key,1.6,a=>{a.state='wander';a.gx=9},(pose,feet,a)=>{
      if(a.hop&&a.hop!==hop){hop=a.hop;hops++}
      const down=feet.map((f,j)=>f.map((q,k)=>{
        assert.ok(q.y>-.0005,key+' toe below ground')
        const held=q.y<.0002&&last&&last[j][k].y<.0002
        return held?q.distanceTo(last[j][k]):null
      }))
      const loaded=down.map(d=>d.some(v=>v!==null))
      for(const d of down)if(d.some(v=>v!==null))slip=Math.max(slip,Math.min(...d.map(v=>v??9)))
      if(last&&!loaded[0]&&!loaded[1])air++
      if(loaded[0]!==loaded[1])single++
      last=feet
    })
    assert.ok(slip<.0003,key+' slipped '+slip)
    if(key==='robin')assert.ok(hops>3&&air>40&&single<air,[hops,air,single].join())
    else assert.equal(hops,0)
  }
})

test('a launching robin keeps both prints until toe-off and then moves on without a jump',()=>{
  let start,previous,velocity,at
  watchBird('robin',1,a=>{a.state='forage';a.gx=3;a.gy=1.5;a.patch='twig'},(pose,feet,a,t)=>{
    if(a.launch&&at===undefined)at=a.launch.at
    if(at===undefined||t<at-.002)for(let j=0;j<2;j++) {
      start??=feet.map(f=>f[0].clone())
      assert.ok(feet[j][0].distanceTo(start[j])<.0003,'toe moved before toe-off')
    }
    const p=pose.position.clone()
    if(previous) {
      const v=p.clone().sub(previous).multiplyScalar(240)
      if(velocity&&t<at+.2)assert.ok(v.distanceTo(velocity)<.6,'body velocity jump at '+t)
      velocity=v
    }
    previous=p
  },[{id:'twig',kind:'branch',x:3,y:1.5,z:0,radius:.1}])
  assert.ok(at>0&&previous.y>.2)
})

test('a woodpecker hitches with planted feet and the nuthatch leaves its tail free',()=>{
  for(const key of ['great-spotted-woodpecker','nuthatch']) {
    let last,slip=0,hitch=null,hitches=0
    watchBird(key,4,a=>{a.nextThink=0;a.until=0;a.state='settle';a.energy=.2;a.hunger=.1},(pose,feet,a,t)=>{
      const route=a.climb
      if(!route?.trunk||!(t>route.attached+.2)){last=null;return}
      if(route.hitch&&route.hitch!==hitch){hitch=route.hitch;hitches++}
      assert.ok(pose.up.x<-.7,key+' turned off the bark')
      feet.forEach((f,j)=>{
        assert.ok(f[0].x<.7005&&f[1].x<.7005,key+' foot in the wood')
        if(last&&f[0].x>.6998&&last[j][0].x>.6998)slip=Math.max(slip,f[0].distanceTo(last[j][0]))
      })
      last=feet
    },[{id:'t',kind:'tree',x:.7,y:1.1,z:0,cover:.1}])
    assert.ok(hitches>3,key+' hitches '+hitches)
    assert.ok(slip<.0004,key+' slipped '+slip)
  }
})
