import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Vector3} from 'three'
import {makeSurface,offset} from '../src/frame.js'
import {hoofGaits,makeUngulate} from '../src/ungulates.js'
import {animalSpecies} from '../src/animals.js'
import {strideLength} from '../src/wildlife-gaits.js'

const models=new Map()
for(const name of ['deer','highlands','boars','equines','cattle','flock','farmyard','dairy','pasture','paddock','smallholding']){
  const data=readFileSync(new URL('../assets/animals-'+name+'.glb',import.meta.url))
  const doc=JSON.parse(data.toString('utf8',20,20+data.readUint32LE(12)))
  for(const s of doc.scenes)if(s.extras.motion==='hoof')models.set(s.name,s.extras)
}
const flat=makeSurface(),slope=makeSurface({up:new Vector3(0,-1,0),radius:42,
  origin:new Vector3(0,-42,0),height:(x,z)=>.074*x-.047*z+.026*Math.sin(x*3.1+z*.87)})

test('each hoof follows its skin palette and keeps a fixed support point in walk, trot and gallop',()=>{
  assert.equal(models.size,66)
  assert.deepEqual([...models.keys()].sort(),Object.keys(animalSpecies).filter(k=>animalSpecies[k].motion==='hoof').sort())
  const tip=new Vector3(),world=tip.clone(),diff=tip.clone()
  for(const model of models.values())for(const ground of [flat,slope]) {
    const {feet,skin,height:h}=model.anchors
    const chain=['equines','cattle','paddock','dairy'].includes(animalSpecies[model.key].pack)
    assert.equal(skin,chain?38:34)
    if(chain)assert.equal(model.anchors.tailChain.length,5)
    for(const gait of hoofGaits(model.key).filter(g=>['walk','trot','canter','gallop'].includes(g))){
      const fn=makeUngulate({model,ground,activity:gait,phase:.39})
      const prev=feet.map(()=>({stance:false,last:new Vector3(),count:0}))
      let noSupport=0
      for(let f=0;f<=240;f++){
        const p=fn({seconds:f/120})
        if(p.paws.every(c=>!c.planted)) noSupport++
        for(let i=0;i<4;i++){
          const {position,up,planted}=p.paws[i],save=prev[i]
          tip.fromArray(feet[i]).applyMatrix4(p.skin[21+i*4])
          offset(world,p,tip.x,tip.y,tip.z)
          assert.ok(world.distanceTo(position)<1e-7)
          assert.ok(Math.abs(up.length()-1)<1e-7)
          if(planted){
            if(save.stance)assert.ok(diff.subVectors(position,save.last).length()<h*1e-6,model.key+' '+gait+' slip')
            else save.count++
          }
          if(f>0)assert.ok(position.distanceTo(save.last)<.19*h,model.key+' '+gait+' teleport')
          save.stance=planted
          save.last.copy(position)
        }
      }
      assert.ok(prev.every(row=>row.count>=1))
      if(gait==='gallop'||gait==='canter')assert.ok(noSupport>0)
      if(gait==='walk')assert.equal(noSupport,0)
    }
  }
})

test('jump clears four feet, lands on the forefeet, transfers load and turns without snapping',()=>{
  const joint=new Vector3()
  for(const model of models.values()){
    const fn=makeUngulate({model,activity:'jump'}),h=model.anchors.height
    const prev=model.anchors.feet.map(()=>({last:new Vector3(),k:new Vector3(),planted:false}))
    let apex=0,air=false,fore=false,hind=false
    const first=fn({seconds:0}).position.clone()
    for(let n=0;n<=4*120+5;n++){
      const pose=fn({seconds:n/120})
      apex=Math.max(apex,pose.rise)
      if(pose.paws.every(c=>!c.planted))air=true
      if(air&&pose.paws[0].planted)fore=true
      if(air&&pose.paws[2].planted){assert.ok(fore);hind=true}
      for(let i=0;i<4;i++){
        const {planted,position}=pose.paws[i],saved=prev[i]
        joint.fromArray(model.anchors.legs[i][1]).applyMatrix4(pose.skin[18+i*4])
        assert.ok(position.y>=-1e-6)
        if(planted)assert.ok(Math.abs(position.y)<1e-6)
        if(saved.planted&&planted)assert.ok(position.distanceTo(saved.last)<1e-6,model.key+' planted foot '+n)
        if(n>0){
          assert.ok(position.distanceTo(saved.last)<.129*h,model.key+' paw '+n)
          assert.ok(joint.distanceTo(saved.k)<.139*h,model.key+' knee '+n)
        }
        saved.last.copy(position)
        saved.k.copy(joint)
        saved.planted=planted
      }
    }
    assert.ok(air&&fore&&hind)
    assert.ok(apex>.2*h&&apex<.65*h)
    assert.ok(fn({seconds:16}).position.distanceTo(first)<1e-7)
  }
})

test('species-specific feeding, display and stiff-legged bounds stay seekable',()=>{
  for(const model of models.values()){
    const fn=makeUngulate({model}),nose=new Vector3(),h=model.anchors.height
    const list=hoofGaits(model.key)
    let low=Infinity
    for(const gait of list){
      const pose=fn({seconds:1.04,gait})
      const previous=pose.skin.flatMap(m=>m.toArray())
      assert.ok(previous.every(Number.isFinite))
      if(gait==='graze'||gait==='root'){
        for(let i=0;i<120;i++){
          const p=fn({seconds:i/30,gait})
          nose.fromArray(model.anchors.nose).applyMatrix4(p.skin[13])
          low=Math.min(low,(p.position.y+nose.y)/h)
        }
      }
      fn({seconds:-.38,gait:'jump'})
      assert.deepEqual(fn({seconds:1.04,gait}).skin.flatMap(m=>m.toArray()),previous)
    }
    assert.ok(low>.015&&low<.093,model.key+' muzzle to soil '+low)
    assert.equal(list.includes('pronk'),model.key.startsWith('fallow-'))
    assert.equal(list.includes('roar'),model.key==='red-deer')
    assert.equal(list.includes('root'),['boars','farmyard'].includes(animalSpecies[model.key].pack)||['mangalica','vietnamese-pig','miniature-pig'].includes(model.key))
  }
})

test('late support rolls over a stationary toe, including on a curved trail',()=>{
  const trail=(t,out)=>out.set(4.3*Math.sin(.356*t),-4.3*Math.cos(.356*t))
  const edge=new Vector3(),world=new Vector3(),last=new Vector3()
  for(const key of ['horse','cow','pony','red-deer','fallow-deer','pig','goat','alpine-ibex']){
    const model=models.get(key),{toe,height:H,feet}=model.anchors
    assert.ok(toe>.012*H&&toe<.104*H)
    for(const gait of hoofGaits(model.key).filter(g=>['walk','trot','canter','gallop'].includes(g))){
      const fn=makeUngulate({model,path:trail,activity:gait})
      let before=false,rolls=0
      for(let i=0;i<720;i++){
        const pose=fn({seconds:i/240}),foot=pose.paws[0]
        const down=foot.toeDown&&!foot.planted
        if(down) {
          edge.fromArray(feet[0]);edge.x+=toe
          edge.applyMatrix4(pose.skin[21])
          offset(world,pose,edge.x,edge.y,edge.z)
          assert.ok(world.distanceTo(foot.toe)<1e-6)
          assert.ok(foot.position.y>-.000001&&Math.abs(world.y)<1e-6)
          if(before)assert.ok(last.distanceTo(world)<1e-6,key+' '+gait+' toe drift')
          else rolls++
          last.copy(world)
        }
        before=down
      }
      assert.ok(rolls>=2,key+' '+gait+' missing roll')
    }
  }
})

test('the tail follows the croup with delayed flexion instead of a fixed downward pose',()=>{
  const tip=new Vector3(),control=new Vector3()
  for(const model of models.values()) {
    const {tailChain:chain,height}=model.anchors
    if(!chain)continue
    const pose=makeUngulate({model,activity:'gallop',phase:.31})({seconds:.14})
    for(let i=0;i<4;i++){
      tip.fromArray(chain[i+1]).applyMatrix4(pose.skin[i===0?10:33+i])
      control.fromArray(chain[i+1]).applyMatrix4(pose.skin[34+i])
      assert.ok(tip.distanceTo(control)<.000001,model.key+' open tail chain')
    }
    assert.ok(tip.x<chain[4][0]-height*.19,model.key+' tail trails')
    assert.ok(pose.skin[14].determinant()>.99)
    assert.notDeepEqual(pose.skin[14].elements,pose.skin[15].elements)
  }
})

test('equines canter in three beats with a diagonal pair, never a slowed four-beat gallop',()=>{
  let found=0
  for(const [key,model] of models){
    const riding=['equines','paddock'].includes(animalSpecies[key].pack)
    assert.equal(hoofGaits(key).includes('canter'),riding)
    if(!riding)continue
    found++
    const sample=makeUngulate({model,activity:'canter'})
    const events=[],held=[true,true,true,true]
    let air=0
    for(let i=-1;i<1000;i++){
      const pose=sample({seconds:(i+2)/1000,stridePhase:i/1000})
      assert.equal(pose.state,'cantering')
      const contacts=[]
      for(let j=0;j<4;j++){
        const touch=pose.paws[j].toeDown
        if(touch&&!held[j])contacts.push(j)
        held[j]=touch
      }
      if(contacts.length)events.push(contacts)
      if(!held.some(Boolean)&&i>=0)air++
    }
    assert.deepEqual(events,[[2],[0,3],[1]],key)
    assert.ok(air>155&&air<251,key+' suspension '+air)
  }
  assert.equal(found,11)
})

test('leading hooves in gallop follow separate contacts, recovery height and toe release',()=>{
  const model=models.get('horse'),H=model.anchors.height
  const path=(t,out)=>out.set(t*model.anchors.run*1.365/.465,0)
  const pose=makeUngulate({model,path,activity:'gallop'})
  const hit=[],lift=[],up=[0,0,0,0],prior=[false,false,false,false]
  let air=0
  for(let i=0;i<1000;i++){
    const u=(i+.5)/1000,p=pose({seconds:u*.465,stridePhase:u,strideSeconds:.465})
    if(p.flight)air++
    for(const [j,f] of p.paws.entries()){
      if(f.toeDown&&!prior[j])hit[j]=i
      if(!f.toeDown&&prior[j])lift[j]=i
      prior[j]=f.toeDown
      up[j]=Math.max(up[j],f.position.y/H)
    }
  }
  assert.deepEqual(hit,[299,499,0,174])
  assert.deepEqual(lift,[525,777,256,404])
  assert.ok(air>214&&air<224)
  assert.ok(up[1]-up[0]>.051&&up[1]<.465,'leading foreleg recovery')
})

test('a short back still leaves room for the returning hind shoe on a bend',()=>{
  const c=new Vector3(),d=new Vector3()
  for(const [key,model] of models){
    if(!hoofGaits(key).includes('canter'))continue
    const {feet,toe}=model.anchors
    for(const activity of ['walk','trot','canter','gallop']){
      const pose=makeUngulate({model,activity})
      for(let i=0;i<=320;i++){
        const {skin}=pose({seconds:i/240})
        for(let l=0;l<2;l++){
          c.fromArray(feet[l]);c.y+=.49*toe;c.applyMatrix4(skin[21+l*4])
          d.fromArray(feet[l+2]);d.y+=.49*toe;d.applyMatrix4(skin[29+l*4])
          assert.ok(c.distanceTo(d)>1.87*toe,key+' '+activity+' shoe interference at '+i)
        }
      }
    }
  }
})

test('farm animals have distinct duty factors and cattle transfer weight between shoulders and pelvis',()=>{
  const joint=new Vector3()
  for(const [key,fore,hind] of [['cow',.68,.631],['sheep',.639,.622],['pig',.628,.608],['goat',.621,.598]]) {
    const model=models.get(key),sample=makeUngulate({model,activity:'walk'})
    const loaded=[0,0,0,0],h=[],r=[]
    for(let i=0;i<1000;i++){
      const pose=sample({seconds:i/1000,stridePhase:i/1000})
      for(let j=0;j<4;j++) if(pose.paws[j].toeDown)loaded[j]++
      h.push(joint.fromArray(model.anchors.hips).applyMatrix4(pose.skin[0]).y+pose.position.y)
      r.push(joint.fromArray(model.anchors.chest).applyMatrix4(pose.skin[2]).y+pose.position.y)
    }
    loaded.forEach((value,i)=>assert.ok(Math.abs(value/1000-(i<2?fore:hind))<.002,key+' '+i))
    if(key==='cow'){
      assert.ok(h[250]>h[0]+.02&&h[750]>h[500]+.02)
      assert.ok(r[0]>r[250]+.02&&r[500]>r[750]+.02)
    }
  }
})

test('Warmblood spine and cannon travel stay close to the fitted walk and trot',()=>{
  const model=models.get('horse'),m=model.anchors
  const H=m.height,point=new Vector3()
  const range=a=>Math.max(...a)-Math.min(...a)
  for(const activity of ['walk','trot']){
    const walk=activity==='walk'
    const duration=walk?m.period:.688,distance=walk?m.stride:2.638
    const sample=makeUngulate({model,activity,path:(t,out)=>out.set(distance*t/duration,0)})
    const tops=[],sacra=[],rolls=[],front=[],hind=[]
    for(let i=0;i<320;i++){
      const u=i/320
      const pose=sample({seconds:u*duration,stridePhase:u,strideSeconds:duration,heading:0})
      const {skin,position}=pose
      tops.push(point.set(m.chest[0]-.08*H,H+model.foot,0).applyMatrix4(skin[2]).y+position.y)
      sacra.push(point.set(m.hips[0]+.024*H,H+model.foot,0).applyMatrix4(skin[0]).y+position.y)
      rolls.push(-Math.asin(skin[0].elements[9])*180/Math.PI)
      for(const j of [0,2]){
        const mid=skin[20+4*j],row=m.legs[j]
        const up=new Vector3().fromArray(row[2]).applyMatrix4(mid)
        point.fromArray(row[3]).applyMatrix4(mid).sub(up)
        ;(j===0?front:hind).push(Math.atan2(point.x,-point.y)*180/Math.PI)
      }
    }
    const crest=range(tops)
    if(walk){
      assert.ok(crest>.036&&crest<.056,'walk wither excursion '+crest)
      assert.ok(range(sacra)>.047&&range(sacra)<.077)
      assert.ok(tops[20]>tops[100]&&sacra[20]<sacra[100])
      assert.ok(Math.min(...front)<-31&&Math.max(...front)>21)
      assert.ok(Math.min(...hind)<-21&&Math.max(...hind)>22)
    }else{
      assert.ok(crest>.096&&crest<.125,'trot wither excursion '+crest)
      assert.ok(range(rolls)>7.8&&range(rolls)<9,'trot roll '+range(rolls))
      assert.ok(rolls[96]>3.6&&rolls[256]<-3.6)
      assert.ok(rolls[32]<rolls[0]&&rolls[32]<rolls[80])
    }
  }
})

test('equine hurdle transfers load one hoof at a time and clears the rail when seeking',()=>{
  const keys=['horse','grey-horse','draft-horse','pony','foal','donkey','haflinger','friesian','mule','donkey-foal','pony-foal']
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),d=new Vector3()
  for(const key of keys){
    const model=models.get(key),{height:H,legs}=model.anchors
    const sample=makeUngulate({model,activity:'jump'})
    const duration=Math.sqrt(8*H*.293/9.81)
    const printed=[false,false,false,false]
    const prev=legs.map(()=>new Vector3())
    const crossed=new Set(),release=[],land=[]
    for(let i=-100;i<=165;i++){
      const phase=i/100
      // The host can seek to an unrelated clock time, including the
      // automatic preview turn. Only jumpPhase controls the stations.
      const p=sample({seconds:7.31+phase*duration,jumpPhase:phase,jumpSeconds:duration})
      for(let j=0;j<4;j++){
        const {position,planted,toe}=p.paws[j]
        if(Math.abs(position.x)<H*.046){
          assert.ok(Math.min(position.y,toe.y)>H*.51,key+' rail clearance')
          crossed.add(j)
        }
        if(i>-100){
          if(planted&&printed[j])assert.ok(position.distanceTo(prev[j])<1e-7,key+' print moved')
          if(!planted&&printed[j])release.push(j)
          if(planted&&!printed[j])land.push(j)
        }
        const k=18+j*4
        for(let l=0;l<3;l++){
          a.fromArray(legs[j][l])
          b.fromArray(legs[j][l+1])
          c.copy(a).applyMatrix4(p.skin[k+l])
          d.copy(b).applyMatrix4(p.skin[k+l])
          assert.ok(Math.abs(c.distanceTo(d)/a.distanceTo(b)-1)<.009,key+' segment length')
        }
        printed[j]=planted
        prev[j].copy(position)
      }
    }
    assert.equal(crossed.size,4)
    assert.deepEqual(release,[0,1,2,3],key)
    assert.deepEqual(land,[0,1,2,3],key)
  }
})

test('livestock retain the measured diagonal support windows and camelids keep a lateral walk',()=>{
  for(const [key,fore,hind,lag] of [
    ['cow',.561,.585,.082],['calf',.561,.585,.082],['pig',.56,.56,.081],
    ['goat',.508,.492,.057],['sheep',.482,.461,.023],
    ['alpaca',.559,.549,.127],['llama',.559,.549,.084],
  ]){
    const sample=makeUngulate({model:models.get(key),activity:'trot'})
    const counts=[0,0,0,0],walk=key==='alpaca'||key==='llama'
    const times=walk?[lag,lag+.5,0,.5]:[.5,0,lag,lag+.5]
    for(let i=0;i<1000;i++){
      const p=sample({seconds:i/1000,stridePhase:(i+.5)/1000})
      if(walk)assert.equal(p.action,'Fast walk')
      p.paws.forEach((v,j)=>{
        const phase=((i+.5)/1000+1-times[j])%1
        assert.equal(v.toeDown,phase<(j<2?fore:hind),key+' '+j+' '+i)
        if(v.toeDown)counts[j]++
      })
    }
    assert.deepEqual(counts,[fore,fore,hind,hind].map(v=>Math.round(v*1000)))
  }
})

test('the bovine gallop leaves room below the chest for the carpus and the stifle',()=>{
  const a=new Vector3(),b=new Vector3()
  for(const key of ['cow','calf','bull','jersey','water-buffalo','highland-calf']){
    const model=models.get(key),sample=makeUngulate({model,activity:'gallop'})
    for(let i=0;i<240;i++){
      const {skin}=sample({seconds:i/240,stridePhase:i/240})
      model.anchors.legs.forEach((leg,j)=>{
        const k=j<2?1:0
        a.fromArray(leg[k]).applyMatrix4(skin[18+4*j+k])
        b.fromArray(leg[k+1]).applyMatrix4(skin[19+4*j+k])
        const swing=Math.atan2(b.x-a.x,a.y-b.y)
        assert.ok(swing<(j<2?1.563:1.216),key+' '+i+' '+j+' '+swing)
      })
    }
  }
})

test('a fallow stot straightens every leg in flight, with one compression between flights',()=>{
  for(const key of ['fallow-deer','fallow-doe']){
    const model=models.get(key),{legs,height,chest,nose}=model.anchors
    const sample=makeUngulate({model,activity:'pronk'})
    const changes=[]
    let before=true,low=Infinity,high=-Infinity
    for(let i=0;i<320;i++){
      const p=sample({seconds:i/480,stridePhase:(i+.5)/320,lookYaw:0})
      const pin=(v,k)=>new Vector3(...v).applyMatrix4(p.skin[k])
      const support=p.paws.some(v=>v.toeDown)
      if(support!==before)changes.push(i)
      before=support
      const lift=(pin(nose,13).y-pin(chest,2).y)/height
      low=Math.min(low,lift)
      high=Math.max(high,lift)
      for(let j=0;j<4;j++){
        assert.ok(p.paws[j].position.y>=-1e-6)
        if(i<166||i>232)continue
        const a=legs[j].slice(0,4).map((v,n)=>pin(v,18+j*4+Math.min(n,2)))
        const L=a[0].distanceTo(a[1])+a[1].distanceTo(a[2])+a[2].distanceTo(a[3])
        assert.ok(a[0].distanceTo(a[3])>L*.938,key+' '+i+' '+j)
      }
    }
    assert.ok(high-low>.15)
    assert.equal(changes.length,1)
  }
})

test('the bison gallop holds its prints, closes its loop and rounds the back at any stride',()=>{
  const model=models.get('european-bison'),{feet,toe,height:H}=model.anchors
  const angle=m=>Math.atan2(m.elements[1],m.elements[0]),N=800,at=new Vector3(),world=new Vector3()
  const hill=makeSurface({height:(x,z)=>.074*x-.047*z+.026*Math.sin(x*1.9+z*.87)})
  // Metres per second and seconds per stride, from a slow lope to flat out.
  for(const [speed,time] of [[7.24,.55],[4.8,.62],[4.8,.487],[8.1,.53]])for(const ground of [flat,hill]){
    const sample=makeUngulate({model,ground,activity:'gallop',path:(t,out)=>out.set(speed*t,0)})
    // The sole is pinned. On a rolling surface the toe turns with the normal.
    const near=ground===flat?1e-6:.001
    const shot=n=>{
      const p=sample({seconds:n/N*time,stridePhase:n/N,strideSeconds:time,lookYaw:0})
      return {down:p.paws.map(f=>f.toeDown),flat:p.paws.map(f=>f.planted),toe:p.paws.map(f=>f.toe.clone()),
        sole:p.paws.map(f=>f.position.clone()),
        pelvis:angle(p.skin[0]),chest:angle(p.skin[2]),face:angle(p.skin[4]),skin:p.skin.map(m=>m.clone()),pose:p}
    }
    const hit=[],lift=[]
    let last=shot(0),air=0,tuck=[9,-9],face=[9,-9]
    for(let n=1;n<=N;n++){
      const now=shot(n)
      if(now.down.every(v=>!v))air++
      tuck=[Math.min(tuck[0],now.pelvis-now.chest),Math.max(tuck[1],now.pelvis-now.chest)]
      face=[Math.min(face[0],now.face),Math.max(face[1],now.face)]
      for(let i=0;i<4;i++){
        if(now.down[i]&&last.down[i])assert.ok(now.toe[i].distanceTo(last.toe[i])<near,'slip '+i+' at '+n)
        if(now.flat[i]&&last.flat[i])assert.ok(now.sole[i].distanceTo(last.sole[i])<1e-6,'sole '+i+' at '+n)
        if(now.down[i]&&!last.down[i])hit[i]=n%N
        if(!now.down[i]&&last.down[i])lift[i]=n%N
        for(const x of [0,toe]){
          at.fromArray(feet[i]).setX(feet[i][0]+x).applyMatrix4(now.skin[21+4*i])
          offset(world,now.pose,at.x,at.y,at.z)
          const depth=world.y-ground.point(world.x,world.z,0,at).y
          assert.ok(depth>-near,'hoof '+i+' below ground at '+n+': '+depth)
        }
      }
      // No joint may jump between two neighbouring samples.
      for(let i=0;i<now.skin.length;i++)for(const k of [0,1,4,5,12,13])
        assert.ok(Math.abs(now.skin[i].elements[k]-last.skin[i].elements[k])<.05,'joint '+i+' at '+n)
      last=now
    }
    assert.deepEqual(hit.map(n=>Math.round(n/N*100)),[33,56,0,26])
    assert.deepEqual(lift.map(n=>Math.round(n/N*100)),[67,92,44,62])
    assert.ok(air/N>.075&&air/N<.087,'suspension '+air/N)
    assert.ok(tuck[1]-tuck[0]>.4,'the pelvis tucks and opens')
    assert.ok(face[1]-face[0]>.28,'the head nods')
  }
  // The preview clip repeats without a seam.
  const loop=makeUngulate({model,activity:'gallop'}),read=t=>loop({seconds:t,lookYaw:0}).skin.map(m=>m.clone())
  const a=read(0),b=read(16)
  a.forEach((m,i)=>m.elements.forEach((v,k)=>assert.ok(Math.abs(v-b[i].elements[k])<1e-6,'seam '+i)))
  // Slower animals shorten the stride instead of running in slow motion.
  const travel=v=>strideLength('european-bison',{speed:.934},'flee',v)
  assert.ok(Math.abs(travel(7.24)-3.98)<1e-9)
  assert.ok(travel(5.1)<3.2&&travel(5.1)/5.1<.63)
})

test('the pig jump loads each foreleg without folding the carpus up through the brisket',()=>{
  for(const key of ['piglet','pig','miniature-pig','vietnamese-pig','wild-boar']){
    const model=models.get(key),jump=makeUngulate({model,activity:'jump'})
    const landing=Array(4)
    for(let i=0;i<320;i++){
      const t=.65+i/300,p=jump({seconds:t,lookYaw:0})
      for(let j=0;j<4;j++){
        if(t>1&&p.paws[j].toeDown)landing[j]??=t
        if(j>=2)continue
        const leg=model.anchors.legs[j]
        const a=new Vector3(...leg[1]).applyMatrix4(p.skin[19+4*j])
        const b=new Vector3(...leg[2]).applyMatrix4(p.skin[20+4*j])
        assert.ok(a.y>b.y,key+' inverted forearm at '+t)
      }
    }
    assert.ok(landing[0]<landing[1]&&landing[1]+.09<landing[2]&&landing[2]<landing[3],key)
  }
})
