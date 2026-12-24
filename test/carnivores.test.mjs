import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {BufferAttribute,DataTexture,LinearMipmapLinearFilter,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {disposeInsectLibrary,insectLibrary} from '../src/catalog.js'
import {animalSpecies} from '../src/animals.js'
import {addCloseDetail} from '../src/detail.js'
import {makeSurface,offset} from '../src/frame.js'
import {carnivoreGaits,makeCarnivore} from '../src/carnivores.js'
import {raccoonTravel,bearTravel,canidKey,canidTravel,felineKey,felineTrotTravel,walk} from '../src/wildlife-gaits.js'

async function read(name){
  const buf=await readFile(new URL('../assets/animals-'+name+'.glb',import.meta.url))
  return new GLTFLoader().parseAsync(new Uint8Array(buf).buffer,'')
}
const models=new Map()
for(const pack of ['companions','carnivores','predators','cats','workingDogs','barnCats','heritageDogs']) {
  for(const [key,model] of insectLibrary(await read(pack),await read(pack+'-far')))models.set(key,model)
}
const flat=makeSurface(),slope=makeSurface({up:new Vector3(0,-1,0),radius:21,
  origin:new Vector3(0,-21,0),height:(x,z)=>.054*x-.039*z+.027*Math.sin(1.73*x+z*1.14)})

test('a moving shoulder cannot pull a sheet of belly skin to the lower foreleg',()=>{
  assert.equal(models.size,30)
  assert.deepEqual([...models.keys()].sort(),Object.keys(animalSpecies).filter(k=>animalSpecies[k].motion==='stride').sort())
  for(const model of models.values())for(const lod of [model,model.distant]){
    const {key,anchors,parts}=lod
    const tongue=/cat$|kitten$/.test(key)||key==='lynx'||carnivoreGaits(key).includes('pant')
    assert.equal(anchors.skin,tongue?39:38)
    assert.equal(!!anchors.tongue,tongue,key+' tongue guide')
    assert.equal(parts.length,1)
    const {skinIndex:j,skinWeight:w}=parts[0].geo.attributes
    const sliding=new Set()
    for(let i=0;i<j.count;i++){
      let torso=0,distal=0
      for(let k=0;k<4;k++){
        const id=j.getComponent(i,k),weight=w.getComponent(i,k)
        if(id<=2)torso+=weight
        if(id>=18&&id<34&&(id-18)%4>0)distal+=weight
        if(id>=34&&id<38&&weight>.22)sliding.add(id)
      }
      assert.ok(torso<.04||distal<.04,key+' skin bridge')
    }
    assert.equal(sliding.size,4,key+' missing muscle')
  }
})

test('pads and toe tips hold the terrain on bends, with support in walk and suspension in gallop',()=>{
  for(const model of models.values())for(const ground of [flat,slope]){
    for(const gait of ['walk','trot','run']){
      const id=model.key+' '+gait,H=-model.foot
      const sample=makeCarnivore({model,ground,activity:gait,phase:.32})
      const prev=Array.from({length:4},()=>({planted:false,pad:new Vector3(),toe:new Vector3(),n:0}))
      let air=0,alone=0
      for(let i=0;i<=300;i++){
        const pose=sample({seconds:i/144})
        let support=0
        for(let l=0;l<4;l++){
          const {position,up,toe,planted,toeDown}=pose.paws[l],last=prev[l]
          if(toeDown&&!planted)support++
          if(planted){
            support++
            assert.ok(Math.abs(up.length()-1)<1e-6)
            if(last.planted){
              assert.ok(position.distanceTo(last.pad)<H*1e-6,id+' moving pad')
              assert.ok(toe.distanceTo(last.toe)<H*1e-6,id+' moving toe')
            }else last.n++
          }
          if(ground===flat)assert.ok(toe.y>=-H*.006,id+' buried toe')
          if(i)assert.ok(position.distanceTo(last.pad)<.241*H,id+' pad jump')
          last.planted=planted
          last.pad.copy(position);last.toe.copy(toe)
        }
        if(!support)air++
        if(support===1)alone++
      }
      assert.ok(prev.every(row=>row.n>=1),id+' unused limb')
      if(gait==='walk')assert.equal(air+alone,0,id)
      if(model.key==='brown-bear')assert.equal(air,0,id+' missing support')
      else if(gait==='run')assert.ok(air>0,id+' missing suspension')
    }
  }
})

test('raccoons leave the heel before the toe and keep four distinct beats in a fast walk',()=>{
  const raccoon=models.get('raccoon')
  for(const [gait,period,beat,duty] of [
    ['walk',.882,[0,.5,6/7,5/14],[.632,.632,5/7,5/7]],
    ['stalk',1.123,[0,.5,6/7,5/14],[.632,.632,5/7,5/7]],
    ['trot',.596,[0,.5,.816,.316],[.557,.557,.577,.577]],
    ['run',.431,[0,.208,.557,.741],[.284,.286,.247,.251]]
  ])for(const model of [raccoon,raccoon.distant])for(const ground of [flat,slope]){
    const H=-model.foot,length=raccoonTravel(gait)
    const sample=makeCarnivore({model,ground,activity:gait,path:(t,out)=>out.set(length*t/period,0)})
    const old=[null,null,null,null],roll=[0,0,0,0],hip=new Vector3(),rib=new Vector3()
    let air=0,lo=Infinity,hi=-Infinity
    for(let i=0;i<720;i++){
      const phase=i/360,p=sample({seconds:phase*period,strideSeconds:period,stridePhase:phase})
      if(!p.paws.some(a=>a.toeDown))air++
      hip.fromArray(model.anchors.hips).applyMatrix4(p.skin[0])
      rib.fromArray(model.anchors.chest).applyMatrix4(p.skin[2])
      const reach=(rib.x-hip.x)/H
      lo=Math.min(lo,reach);hi=Math.max(hi,reach)
      for(let j=0;j<4;j++){
        const a=p.paws[j],u=(phase+1-beat[j])%1
        if(u>.00001&&u<.99999&&Math.abs(u-duty[j])>.00001)assert.equal(a.toeDown,u<duty[j])
        if(a.toeDown&&old[j])assert.ok(a.toe.distanceTo(old[j])<.00002*H,gait+' sliding toe '+j)
        if(a.toeDown&&!a.planted)roll[j]=Math.max(roll[j],a.position.clone().sub(a.toe).dot(a.up)/H)
        old[j]=a.toeDown?a.toe.clone():null
      }
    }
    assert.ok(roll.every(r=>r>.048),gait+' missing roll '+roll)
    if(gait==='run'){
      assert.ok(air>36&&air<63)
      assert.ok(hi-lo>.2,'no compression')
    }else assert.equal(air,0)
  }
})

test('the bear rolls onto a fixed toe, keeping all three forearm links and the last ground support',()=>{
  const bear=models.get('brown-bear')
  for(const [gait,period,beat,duty] of [
    ['walk',1.27,[0,.5,.825,.325],[.646,.646,.63,.63]],
    ['trot',.725,[0,.5,.802,.302],[.455,.455,.455,.455]],
    ['run',.584,[0,.333,.668,0],[.397,.397,.397,.397]]
  ]){
    const length=bearTravel(gait)
    for(const lod of [bear,bear.distant]){
      const rig=makeCarnivore({model:lod,activity:gait,path:(t,out)=>out.set(length*t/period,0)})
      const H=-lod.foot
      let heel=0
      const old=lod.anchors.legs.map(()=>({down:false,p:new Vector3()}))
      const A=new Vector3(),B=new Vector3(),C=new Vector3()
      for(let f=0;f<=480;f++){
        const phase=f/480,p=rig({seconds:phase*period,stridePhase:phase,strideSeconds:period})
        assert.ok(p.paws.some(a=>a.toeDown))
        for(let i=0;i<4;i++){
          const a=p.paws[i],prev=old[i],u=(phase-beat[i]+1)%1
          if(u>.00001&&u<.99999&&Math.abs(u-duty[i])>.00001)assert.equal(a.toeDown,u<duty[i])
          if(a.toeDown&&prev.down)assert.ok(a.toe.distanceTo(prev.p)<1e-6*H,gait+' sliding toe '+i)
          if(a.toeDown&&!a.planted)heel=Math.max(heel,a.position.y/H)
          prev.p.copy(a.toe)
          prev.down=a.toeDown
          if(i>=2)continue
          const row=lod.anchors.legs[i],id=18+i*4
          for(let j=0;j<3;j++){
            A.fromArray(row[j]).applyMatrix4(p.skin[id+j])
            B.fromArray(row[j+1]).applyMatrix4(p.skin[id+j+1])
            C.fromArray(row[j+1]).applyMatrix4(p.skin[id+j])
            assert.ok(B.distanceTo(C)<.00001*H,gait+' open wrist')
            const span=new Vector3(...row[j]).distanceTo(new Vector3(...row[j+1]))
            assert.ok(Math.abs(A.distanceTo(B)-span)<.0001*H,gait+' stretched link')
          }
        }
      }
      assert.ok(heel>.24,gait+' missing roll')
    }
  }
})

test('grooming cats keep the elbow below the shoulder as the muzzle follows the wrist',()=>{
  let checked=0
  for(const [key,model] of models) {
    if(!key.endsWith('kitten')&&!key.endsWith('cat')&&key!=='lynx')continue
    checked++
    const sample=makeCarnivore({model,activity:'groom'})
    const ref=model.anchors.legs[1].map(p=>new Vector3().fromArray(p))
    const [arm,elbow,wrist,pad]=ref.map(p=>p.clone())
    const prev=new Vector3(),nose=new Vector3(),H=-model.foot
    let close=Infinity,far=0
    for(let i=0;i<270;i++) {
      const pose=sample({seconds:i/120})
      assert.deepEqual(pose.paws.map(p=>p.planted),[true,false,true,true])
      if(i)prev.copy(elbow)
      const joints=[arm,elbow,wrist,pad]
      for(const [j,p] of joints.entries()) {
        p.copy(ref[j]).applyMatrix4(pose.skin[22+j])
        if(j)assert.ok(Math.abs(joints[j-1].distanceTo(p)-ref[j-1].distanceTo(ref[j]))<1e-6,key)
      }
      assert.ok(arm.y-elbow.y>H*.27&&wrist.x-elbow.x>H*.14&&wrist.y>pad.y,key)
      if(i)assert.ok(prev.distanceTo(elbow)<.012*H,key+' elbow snap')
      const d=nose.fromArray(model.anchors.nose).applyMatrix4(pose.skin[4]).distanceTo(wrist)/H
      close=Math.min(close,d)
      far=Math.max(far,d)
    }
    assert.ok(close<.21&&far>close+.064,key+' muzzle travel')
  }
  assert.equal(checked,13)
})

test('timed washes, hunting leaps and low approaches respect each build',()=>{
  const joint=(p,anchor,index)=>new Vector3(...anchor).applyMatrix4(p.skin[index])
  const shift=new Vector3()
  let cats=0,dogs=0
  for(const [key,model] of models){
    const cat=/cat$|kitten$/.test(key)||key==='lynx'
    const dog=carnivoreGaits(key).includes('bark')
    if(!cat&&!dog)continue
    const a=model.anchors,H=-model.foot,sample=makeCarnivore({model})
    const rest=new Vector3(...a.chest).distanceTo(new Vector3(...a.head))
    const {skinIndex:ids,skinWeight:weights}=model.parts[0].geo.attributes
    let tips=0
    for(let i=0;i<ids.count;i++)if(ids.getY(i)===38&&weights.getY(i)>.7)tips++
    assert.ok(tips>=10,key+' flexible tongue geometry')
    if(cat){
      cats++
      let last=null,licks=0,active=false
      for(let i=0;i<=384;i++){
        const t=i/60
        const p=sample({gait:'groom',seconds:8+t,actionTime:t})
        const head=joint(p,a.head,4),chest=joint(p,a.chest,2)
        const wrist=joint(p,a.legs[1][2],24),pad=joint(p,a.legs[1][3],25)
        const tip=joint(p,a.tongue,38),base=joint(p,a.tongue,9)
        const reach=head.distanceTo(chest)/rest
        assert.ok(reach>=.8899&&reach<=1.1001,key+' neck '+reach)
        assert.ok(head.x>chest.x&&head.y>chest.y-.044*H,key+' head clear of back')
        if(last){
          assert.ok(last.head.distanceTo(head)<H*.044,key+' muzzle discontinuity')
          assert.ok(last.pad.distanceTo(pad)<H*.042,key+' paw discontinuity')
        }
        if(!active&&tip.distanceTo(base)>H*.044){
          active=true
          licks++
        }
        if(tip.distanceTo(base)<H*.02)active=false
        if(tip.distanceTo(base)>H*.117)assert.ok(tip.distanceTo(wrist)<H*.17,key+' tongue reach')
        last={head,pad}
      }
      assert.ok(licks>=6,key+' alternating stroke and lick')
      for(let i=-21;i<=75;i++){
        const f=i/60
        const p=sample({seconds:32,gait:'jump',actionStyle:'pounce',jumpPhase:f})
        for(const j of [0,1]){
          const shoulder=joint(p,a.legs[j][0],18+4*j),rib=joint(p,a.chest,2)
          const gap=shift.subVectors(shoulder,rib).length()/H
          assert.ok(gap<.546,key+' shoulder detached '+gap+' at '+f)
        }
        if(f===1)assert.deepEqual(p.paws.slice(0,2).map(p=>p.planted),[true,false])
      }
    }else dogs++
    for(const gait of cat?['stalk']:key==='border-collie'?['herd','walk']:['walk']){
      const n=gait==='herd'?480:240
      for(let i=0;i<=n;i++){
        const t=i/60
        const p=sample({seconds:t,actionTime:t,gait,sniff:Number(dog&&gait==='walk')})
        const d=joint(p,a.chest,2).distanceTo(joint(p,a.head,4))
        assert.ok(Math.abs(d-rest)<1e-6,key+' shortened neck at '+t)
        assert.ok(joint(p,a.nose,4).y+p.position.y>.105*H,key+' muzzle too low')
      }
    }
  }
  assert.equal(cats,13)
  assert.equal(dogs,11)
})

test('the leg chain stays connected, resists knee snaps and is independent of playback rate',()=>{
  const joint=new Vector3(),other=new Vector3(),timeSteps=360
  for(const model of models.values()){
    const H=-model.foot,sample=makeCarnivore({model})
    for(const gait of carnivoreGaits(model.key)){
      const message=model.key+' '+gait
      const last=Array.from({length:16},()=>new Vector3())
      const speed=last.map(()=>new Vector3())
      const delta=new Vector3()
      const pose=sample({seconds:.326,gait}),expected=pose.skin.flatMap(m=>m.toArray())
      const stop=gait==='pounce'?2.16:gait==='jump'?1.91:gait==='rear'?1.63:1.45
      const hz=['walk','trot','run','jump','pounce'].includes(gait)?timeSteps:60
      for(let i=0;i<hz*stop;i++){
        const p=sample({seconds:i/hz,gait})
        for(const [leg,row] of model.anchors.legs.entries())for(let j=0;j<4;j++){
          const k=4*leg+j,b=18+k
          joint.fromArray(row[j]).applyMatrix4(p.skin[b])
          if(j){
            other.fromArray(row[j]).applyMatrix4(p.skin[b-1])
            assert.ok(joint.distanceTo(other)<H*.00002,message+' open joint '+b)
          }
          joint.y+=p.position.y
          if(i&&hz===timeSteps){
            delta.subVectors(joint,last[k]).multiplyScalar(hz/H)
            if(i>1)assert.ok(delta.distanceTo(speed[k])<(gait==='jump'?15:9),message+' snap '+b+' at '+i)
            speed[k].copy(delta)
          }
          last[k].copy(joint)
        }
      }
      assert.deepEqual(sample({seconds:.326,gait}).skin.flatMap(m=>m.toArray()),expected)
    }
  }
})

// Test deformed skin, including the innermost contact vertices. Reading
// pad targets alone would miss the original buried toes on the kitten.
test('sitting soles and folded hocks remain visible in the actual mesh',()=>{
  const v=new Vector3(),world=new Vector3()
  for(const model of models.values())for(const lod of [model,model.distant]){
    const H=-lod.foot,{position:p,skinIndex:j,skinWeight:w}=lod.parts[0].geo.attributes
    const sample=makeCarnivore({model:lod,activity:'sit'})
    for(const t of [.09,.65,1.42]){
      const pose=sample({seconds:t}),soles=[Infinity,Infinity,Infinity,Infinity]
      let low=Infinity
      for(let i=0;i<p.count;i++){
        let h=pose.position.y
        for(let k=0;k<4;k++){
          const weight=w.getComponent(i,k)
          if(weight<=0)continue
          v.fromBufferAttribute(p,i).applyMatrix4(pose.skin[j.getComponent(i,k)])
          h+=weight*v.y
        }
        low=Math.min(low,h/H)
        const leg=(j.getX(i)-21)/4
        if(Number.isInteger(leg)&&leg>=0&&leg<4)soles[leg]=Math.min(soles[leg],h/H)
      }
      for(const foot of pose.paws)assert.ok(foot.planted)
      assert.ok(low>-.041,lod.key+' floor '+low)
      assert.ok(soles.every(y=>y>-.019&&y<.036),lod.key+' soles '+soles)
      const row=lod.anchors.legs[3]
      v.fromArray(row[2]).applyMatrix4(pose.skin[32])
      offset(world,pose,v.x,v.y,v.z)
      assert.ok(world.y>.025*H,lod.key+' hock')
    }
  }
})

test('retrievers and cats keep distinct camera-side contacts and swing patterns',()=>{
  const tracks=[
    ['labrador','walk',[0,.497,.878,.366],[.594,.611,.576,.582]],
    ['labrador','trot',[0,.504,.551,.063],[.455,.445,.425,.434]],
    ['labrador','run',[0,.156,.744,.613],[.238,.279,.226,.264]],
    ['domestic-cat','trot',[0,.486,.406,.902],[.35,.355,.417,.403]]
  ]
  for(const [key,gait,land,duty] of tracks){
    const model=models.get(key),sample=makeCarnivore({model,activity:gait})
    for(let i=0;i<4;i++)for(const d of [-.001,.001,duty[i]-.001,duty[i]+.001]){
      const pose=sample({seconds:0,stridePhase:land[i]+d})
      assert.equal(pose.paws[i].planted,d>0&&d<duty[i],key+' '+gait+' limb '+i)
    }
  }
  const model=models.get('domestic-cat'),H=-model.foot
  const path=(t,out)=>out.set(t*felineTrotTravel(model.key)/.39,0)
  const sample=makeCarnivore({model,path,activity:'trot'})
  const angles=[],a=new Vector3(),b=new Vector3(),c=new Vector3()
  let high=0,apex=0
  for(let i=0;i<160;i++){
    const u=i/160,pose=sample({seconds:u*.39,strideSeconds:.39,stridePhase:u})
    const row=model.anchors.legs[2]
    a.fromArray(row[0]).applyMatrix4(pose.skin[26])
    b.fromArray(row[1]).applyMatrix4(pose.skin[27])
    c.fromArray(row[2]).applyMatrix4(pose.skin[28])
    angles.push(a.sub(b).angleTo(c.sub(b))*180/Math.PI)
    if(pose.paws[0].toe.y>high){high=pose.paws[0].toe.y;apex=u}
  }
  assert.ok(Math.min(...angles)>65&&Math.min(...angles)<90)
  assert.ok(Math.max(...angles)>126&&Math.max(...angles)<148)
  assert.ok(apex>.76&&apex<.9&&high>.2*H&&high<.321*H,'late forepaw reach')
})

test('the returning hind pad clears the forepaw on a straight path and in a turn',()=>{
  const a=new Vector3(),b=new Vector3()
  for(const [key,model] of models){
    if(!canidKey(key)&&!felineKey(key))continue
    for(const gait of ['trot','run']){
      const length=canidKey(key)?canidTravel(key,gait):gait==='trot'?felineTrotTravel(key):walk[key]*2.174
      for(const path of [null,(t,out)=>out.set(t*length/.45,0)]){
        const sample=makeCarnivore({model,path,activity:gait})
        for(let i=0;i<=200;i++){
          const seconds=i/250
          const {paws}=sample(path?{seconds,stridePhase:seconds/.45,strideSeconds:.45}:{seconds})
          for(let j=0;j<2;j++){
            const f=paws[j],h=paws[j+2]
            a.copy(f.position).lerp(f.toe,.4)
            b.copy(h.position).lerp(h.toe,.4)
            assert.ok(a.distanceTo(b)>-model.foot*(gait==='trot'?.211:.145),key+' '+gait+' overlap at '+seconds)
          }
        }
      }
    }
  }
})

test('a calibrated walk rolls the pelvis without an exaggerated hip hike or collapsed stifle',()=>{
  const model=models.get('domestic-cat')
  const sample=makeCarnivore({model,activity:'walk',path:(t,out)=>out.set(.416*t/.589,0)})
  const {hips,legs}=model.anchors
  const heights=[],angles=[],roll=[]
  const a=new Vector3(),b=new Vector3(),c=new Vector3()
  for(let i=0;i<320;i++){
    const pose=sample({seconds:i/320*.589,stridePhase:i/320,strideSeconds:.589,heading:0})
    const {skin}=pose
    heights.push(a.fromArray(hips).applyMatrix4(skin[0]).y+pose.position.y)
    roll.push(-Math.asin(skin[0].elements[9])*180/Math.PI)
    a.fromArray(legs[2][0]).applyMatrix4(skin[26])
    b.fromArray(legs[2][1]).applyMatrix4(skin[27])
    c.fromArray(legs[2][2]).applyMatrix4(skin[28])
    angles.push(a.sub(b).angleTo(c.sub(b))*180/Math.PI)
  }
  const span=a=>Math.max(...a)-Math.min(...a)
  assert.ok(span(heights)>.010&&span(heights)<.019,'pelvic excursion '+span(heights))
  assert.ok(span(roll)>8&&span(roll)<14)
  assert.ok(Math.min(...angles)>100&&Math.min(...angles)<110,'minimum stifle angle '+Math.min(...angles))
  assert.ok(Math.max(...angles)>134&&Math.max(...angles)<146,'maximum stifle angle '+Math.max(...angles))
})

test('an authored coat survives grooming, follows strands and is released once',()=>{
  const base=models.get('domestic-cat'),part=base.parts[0]
  const geo=part.geo.clone(),mat=part.mat.clone()
  const uv=new BufferAttribute(new Float32Array(2*geo.attributes.position.count),2)
  const p=geo.attributes.position
  for(let i=0;i<uv.count;i++)uv.setXY(i,.48+.41*p.getX(i),.52+.39*p.getY(i))
  geo.setAttribute('uv',uv)
  const texture=new DataTexture(new Uint8Array([128,77,51,255]),1,1)
  mat.map=texture
  const model={...base,distant:undefined,parts:[{...part,geo,mat}]}
  addCloseDetail(model,{density:.15})
  assert.equal(model.close.parts.length,1)
  const close=model.close.parts[0]
  const a=close.geo.attributes
  assert.equal(close.mat.map,texture)
  assert.equal(close.mat.normalMap.channel,2)
  assert.equal(close.mat.roughnessMap.channel,1)
  assert.equal(a.uv2.count,a.position.count)
  assert.equal(a.uv.count,a.position.count)
  assert.ok(a.uv2.array.every(Number.isFinite))
  assert.deepEqual(a.uv.array.subarray(0,uv.count*2),uv.array)
  const last=close.geo.index.array.length
  for(let j=last-90;j<last;j+=3){
    const [i,k,l]=close.geo.index.array.subarray(j,j+3)
    assert.equal(a.uv.getX(i),a.uv.getX(k))
    assert.equal(a.uv.getY(i),a.uv.getY(l))
    assert.ok(a.uv.getX(i)>.1&&a.uv.getY(i)>.1)
  }
  assert.equal(geo.hasAttribute('uv2'),false)
  let maps=0,tiles=0
  texture.addEventListener('dispose',()=>maps++)
  close.mat.normalMap.addEventListener('dispose',()=>tiles++)
  disposeInsectLibrary(new Map([[base.key,model]]))
  assert.equal(maps,1)
  assert.equal(tiles,1)
})

test('the hurdle pass transfers staggered contacts, counter-rotation and fixed prints to short and long canids',()=>{
  let dogs=0
  for(const [key,model] of models)if(canidKey(key)){
    dogs++
    for(const lod of [model,model.distant])for(const ground of [flat,slope]){
      const rig=makeCarnivore({model:lod,ground,activity:'jump'}),H=-lod.foot
      const old=lod.anchors.legs.map(()=>({down:false,pad:new Vector3(),toe:new Vector3()}))
      const A=new Vector3(),B=new Vector3(),C=new Vector3()
      for(let f=-21;f<=59;f++){
        const p=rig({seconds:0,jumpPhase:f/36})
        const at=key+' frame '+f
        const rise=4.905*(.09*H/.54)*Math.max(0,f*(36-f)/1296)
        assert.ok(Math.abs(p.rise-rise)<1e-8,at+' parabola')
        if(f===0||f===18||f===36){
          A.fromArray(lod.anchors.hips).applyMatrix4(p.skin[0])
          B.fromArray(lod.anchors.chest).applyMatrix4(p.skin[2])
          C.fromArray(lod.anchors.head).applyMatrix4(p.skin[4])
          const pitch=Math.atan2(B.y-A.y,B.x-A.x)
          if(f===18)assert.ok(Math.abs(pitch)<.032,at+' back apex')
          else{
            assert.ok((f===0?1:-1)*pitch>.17,at+' rotating back')
            const angle=Math.atan2(C.y-B.y,C.x-B.x)
            assert.ok((angle-.33)*pitch<0,at+' head recovers against the back')
          }
        }
        for(const [i,paw] of p.paws.entries()){
          const prev=old[i],down=f<=[-11,-17,0,-3][i]||f>=[36,39,50,53][i]
          assert.equal(paw.planted,down,at+' contact '+i)
          if(prev.down&&down){
            assert.ok(paw.position.distanceTo(prev.pad)<H*1e-6,at+' moving pad '+i)
            assert.ok(paw.toe.distanceTo(prev.toe)<H*1e-6,at+' moving toes '+i)
          }
          if(ground===flat&&f>=2&&f<=34)assert.ok(Math.min(paw.position.y,paw.toe.y)>H*.002,at+' trapped toe '+i)
          prev.down=down
          prev.pad.copy(paw.position);prev.toe.copy(paw.toe)
        }
      }
    }
  }
  assert.equal(dogs,15)
})

test('gap jumps load the wrists before the hind feet recover, even on a bank',()=>{
  let cats=0
  for(const [key,model] of models)if(felineKey(key)){
    cats++
    for(const lod of [model,model.distant])for(const ground of [flat,slope]){
      const rig=makeCarnivore({model:lod,ground,activity:'jump'}),H=-lod.foot
      const {hips,chest,head}=lod.anchors
      const neck=new Vector3(...head).distanceTo(new Vector3(...chest))
      const A=new Vector3(),B=new Vector3(),C=new Vector3()
      const prev=lod.anchors.legs.map(()=>({down:false,pad:new Vector3(),toe:new Vector3()}))
      for(let j=-64;j<=119;j++){
        const f=j/65,p=rig({seconds:32,jumpPhase:f})
        const at=key+' gap '+j
        assert.ok(Math.abs(p.rise/H-.936*Math.max(0,f*(1-f)))<1e-7,at+' arc')
        A.fromArray(hips).applyMatrix4(p.skin[0])
        B.fromArray(chest).applyMatrix4(p.skin[2])
        C.fromArray(head).applyMatrix4(p.skin[4])
        const back=Math.atan2(B.y-A.y,B.x-A.x)
        if(j===0)assert.ok(back>.243&&back<.312,at+' take-off pitch')
        if(j===65)assert.ok(back<-.294&&back>-.461,at+' landing pitch')
        if(j>=0&&j<=65)assert.ok(Math.abs(B.distanceTo(C)-neck)<1e-7,at+' neck')
        for(const [i,paw] of p.paws.entries()){
          const q=prev[i],down=j<=[-52,-47,-3,0][i]||j>=[68,65,98,105][i]
          assert.equal(paw.planted,down,at+' contact '+i)
          if(q.down&&down){
            assert.ok(paw.position.distanceTo(q.pad)<H*1e-6,at+' sliding pad '+i)
            assert.ok(paw.toe.distanceTo(q.toe)<H*1e-6,at+' sliding toe '+i)
          }
          if(ground===flat&&j>=4&&j<=61)assert.ok(Math.min(paw.position.y,paw.toe.y)>H*.001,at+' low toe '+i)
          q.down=down
          q.pad.copy(paw.position)
          q.toe.copy(paw.toe)
        }
      }
      const custom=rig({seconds:0,jumpPhase:.5,jumpSeconds:.276})
      assert.ok(Math.abs(custom.rise-4.905*.138**2)<1e-7,key+' host flight time')
    }
  }
  assert.equal(cats,13)
})

test('a folded wrist stays below the throat in hurdle and gap jumps',()=>{
  const point=new Vector3(),v=new Vector3(),bind=new Vector3()
  for(const [key,model] of models)if(canidKey(key)||felineKey(key)){
    const rig=makeCarnivore({model,activity:'jump'}),H=-model.foot
    const {position,skinWeight,skinIndex}=model.parts[0].geo.attributes
    const neck=[],limbs=[]
    for(let i=0;i<position.count;i++){
      let throat=0,arm=0
      for(let j=0;j<4;j++){
        const id=skinIndex.getComponent(i,j),w=skinWeight.getComponent(i,j)
        if(id>=3&&id<=9||id===38)throat+=w
        if(id>=19&&id<=25&&id!==22)arm+=w
      }
      if(throat>.46)neck.push(i)
      else if(arm>.57)limbs.push(i)
    }
    assert.ok(neck.length&&limbs.length)
    const grid=new Map()
    for(let f=felineKey(key)?-24:-10;f<=(felineKey(key)?58:20);f+=2){
      const {skin}=rig({seconds:0,jumpPhase:f/36})
      // Lower envelope of the actual head and neck on a grid in the
      // horizontal plane. Compare only columns occupied by both parts.
      const cell=i=>{
        bind.fromBufferAttribute(position,i)
        point.set(0,0,0)
        for(let j=0;j<4;j++){
          const w=skinWeight.getComponent(i,j)
          if(w)point.addScaledVector(v.copy(bind).applyMatrix4(skin[skinIndex.getComponent(i,j)]),w)
        }
        return Math.floor(point.x*24/H)*4096+Math.floor(point.z*24/H)
      }
      grid.clear()
      for(const i of neck){
        const id=cell(i)
        grid.set(id,Math.min(point.y,grid.get(id)??Infinity))
      }
      for(const i of limbs){
        const y=grid.get(cell(i))
        if(y!=null)assert.ok(point.y<y-.009*H,key+' wrist in throat at '+f)
      }
    }
  }
})

test('sitting and rising transfer the load in order without moving any planted pad',()=>{
  let count=0
  for(const [key,model] of models)if(carnivoreGaits(key).includes('rise')){
    count++
    for(const lod of [model,model.distant]){
      const rig=makeCarnivore({model:lod,activity:'rise',ground:slope})
      const H=-lod.foot,old=lod.anchors.legs.map(()=>({down:false,pos:new Vector3()}))
      const A=new Vector3(),B=new Vector3()
      let low=Infinity,high=-Infinity
      const lifted=new Set()
      for(let f=0;f<=960;f++){
        const p=rig({seconds:f/60})
        const at=key+' frame '+f
        const base=slope.point(p.uv.x,p.uv.y,p.seconds,new Vector3())
        const y=A.subVectors(p.position,base).dot(p.up)
        low=Math.min(low,y)
        high=Math.max(high,y)
        for(let i=0;i<4;i++){
          const pad=p.paws[i],row=lod.anchors.legs[i],j=i*4+18
          const last=old[i]
          if(!pad.planted)lifted.add(i)
          if(pad.planted&&last.down)assert.ok(last.pos.distanceTo(pad.toe)<1e-6*H,at+' sliding '+i)
          for(let k=1;k<=3;k++){
            A.fromArray(row[k]).applyMatrix4(p.skin[j+k-1])
            B.fromArray(row[k]).applyMatrix4(p.skin[j+k])
            assert.ok(A.distanceTo(B)<.00002*H,at+' open joint '+i+'/'+k)
          }
          last.pos.copy(pad.toe)
          last.down=pad.planted
        }
        assert.ok(p.paws.filter(paw=>paw.planted).length>=2,at+' no support')
      }
      assert.equal(lifted.size,4,key+' missing change of stance')
      assert.ok(high-low>.25*H,key+' incomplete rise')
      if(canidKey(key)){
        assert.equal(rig({seconds:7.54}).state,'sit')
        assert.equal(rig({seconds:8.45}).state,'sleep')
        const foot=rig({seconds:14.11}).paws[1].position.clone()
        const out=rig({seconds:15.349})
        assert.equal(out.state,'rising')
        assert.ok(out.paws[1].position.distanceTo(foot)<.00001*H,key+' lost fore support')
      }
      const first=rig({seconds:3.98}).skin.flatMap(m=>m.toArray())
      rig({seconds:.843})
      assert.deepEqual(rig({seconds:3.98}).skin.flatMap(m=>m.toArray()),first)
    }
  }
  assert.equal(count,28)
})

test('the sleeping cat tucks its wrists, reaches in sequence and leads the rise with its pelvis',()=>{
  let count=0
  for(const [key,model] of models)if(felineKey(key)){
    count++
    for(const lod of [model,model.distant]){
      const H=-lod.foot,{legs,chest,head,hips}=lod.anchors
      const rig=makeCarnivore({model:lod,activity:'rise'})
      const height=(t,p,i)=>{
        const pose=rig({seconds:t})
        return (pose.position.y+new Vector3(...p).applyMatrix4(pose.skin[i]).y)/H
      }
      const low=height(10.73,head,4),sternum=height(10.73,chest,2)
      assert.ok(height(13.9,head,4)-low>.21,key+' missing look up')
      assert.ok(Math.abs(height(13.9,chest,2)-sternum)<.05,key+' premature shoulder lift')
      assert.ok(height(14.98,hips,0)-height(13.9,hips,0)>.114,key+' no rear push')
      assert.ok(height(14.98,chest,2)-sternum<.105,key+' no support gap')
      for(let j=0;j<2;j++){
        const elbow=height(10.73,legs[j][1],19+4*j)
        assert.ok(elbow>.077&&elbow<.229,key+' folded elbow '+elbow)
      }
      const sleep=makeCarnivore({model:lod,activity:'sleep',ground:slope})
      const prev=[null,null],ext=[0,0],old=[],A=new Vector3()
      for(let j=0;j<=840;j++){
        const p=sleep({seconds:j/60})
        for(let i=0;i<2;i++){
          const pad=p.paws[i]
          if(prev[i]&&pad.planted)assert.ok(prev[i].distanceTo(pad.toe)<.00001*H,key+' stretch slips')
          prev[i]=pad.planted?pad.toe.clone():null
          A.fromArray(legs[i][1]).applyMatrix4(p.skin[19+4*i])
          if(old[i])assert.ok(A.distanceTo(old[i])<.153*H,key+' abrupt elbow '+j)
          old[i]=A.clone()
          const reach=A.fromArray(legs[i][3]).applyMatrix4(p.skin[21+4*i]).x-legs[i][3][0]
          if(reach>H*.529&&!ext[i])ext[i]=j
          assert.ok(A.z*(i?1:-1)>H*.096,key+' paw crosses midline')
        }
      }
      assert.ok(ext[1]>280&&ext[0]-ext[1]>42,key+' missing separate stretches '+ext)
    }
  }
  assert.equal(count,13)
})

test('the actual resting coats have chest support without burying the thighs',()=>{
  for(const [key,model] of models)if(carnivoreGaits(key).includes('rise')){
    for(const lod of [model,model.distant]){
      const H=-lod.foot,{position:p,skinIndex:j,skinWeight:w}=lod.parts[0].geo.attributes
      const sample=makeCarnivore({model:lod,activity:'sleep'})
      for(const seconds of [.19,1.98,2.87]){
        const pose=sample({seconds})
        let low=Infinity,brisket=Infinity
        for(let i=0;i<p.count;i++){
          let h=pose.position.y
          for(let k=0;k<4;k++){
            const weight=w.getComponent(i,k)
            if(!weight)continue
            const m=pose.skin[j.getComponent(i,k)].elements
            h+=weight*(p.getX(i)*m[1]+p.getY(i)*m[5]+p.getZ(i)*m[9]+m[13])
          }
          low=Math.min(low,h/H)
          if(j.getX(i)===2)brisket=Math.min(brisket,h/H)
        }
        assert.ok(low>-.042,key+' resting floor '+low)
        assert.ok(brisket<.118,key+' chest above floor '+brisket)
      }
    }
  }
})

test('fox mousing folds both wrists, strikes nose first and recovers on each rear pad',()=>{
  const fox=models.get('red-fox')
  for(const ground of [flat,slope])for(const model of [fox,fox.distant]){
    const rig=makeCarnivore({model,ground,activity:'pounce'})
    const H=-model.foot,a=model.anchors
    const point=(p,b,k)=>new Vector3(...a[k]).applyMatrix4(p.skin[b])
    const marks=[null,null,null,null],landing=[]
    let flight=0,clear=0
    for(let i=-48;i<=137;i++){
      const f=i/72,p=rig({seconds:0,jumpPhase:f})
      const chest=point(p,2,'chest'),hip=point(p,0,'hips')
      const nose=point(p,4,'nose')
      if(i===-8)assert.ok(chest.y-hip.y>.448*H&&p.paws.slice(2).every(t=>t.planted))
      if(i===36)assert.ok(Math.abs(p.rise-4.905*.244**2)<1e-5)
      if(i===72){
        assert.ok(hip.y-chest.y>.44*H)
        if(ground===flat)assert.ok(p.position.y+nose.y>.075*H&&p.position.y+nose.y<.139*H)
      }
      if(i>0&&i<72){
        assert.ok(p.paws.every(t=>!t.planted))
        if(ground===flat&&i>1&&i<71)assert.ok(p.paws.every(t=>Math.min(t.toe.y,t.position.y)>0))
        flight++
      }
      for(const [leg,t] of p.paws.entries()){
        if(t.planted&&marks[leg])assert.ok(marks[leg].distanceTo(t.toe)<1e-6,'moving support')
        if(t.planted&&!marks[leg]&&i>0)landing.push([leg,i])
        marks[leg]=t.planted?t.toe.clone():null
        if(leg<2&&i>=38&&i<=72){
          const wrist=new Vector3(...a.legs[leg][2]).applyMatrix4(p.skin[20+4*leg])
          assert.ok(wrist.x<nose.x-.103*H,'wrist crossing the muzzle')
          clear++
        }
      }
    }
    assert.ok(flight>70&&clear===70)
    assert.deepEqual(landing.map(t=>t[0]),[0,1,2,3])
    assert.ok(landing[2][1]-landing[1][1]>22)
  }
})

test('close-only coat tiles share ownership, mipmaps and one draw across breeds',()=>{
  const a=models.get('shepherd-dog'),b=models.get('domestic-cat')
  assert.throws(()=>addCloseDetail(a,{normalStrength:Infinity}),RangeError)
  assert.throws(()=>addCloseDetail(b,{tileSize:0}),RangeError)
  const owners=[]
  for(const model of [a,b]){
    assert.equal(addCloseDetail(model.distant).close,undefined)
    assert.equal(model.close,undefined)
    assert.equal(model.parts[0].mat.map,null)
    addCloseDetail(model,{normalStrength:.4})
    assert.equal(model.close.parts.length,1)
    const {mat,geo}=model.close.parts[0]
    owners.push(mat)
    assert.ok(geo.attributes.uv.array.every(Number.isFinite))
    assert.equal(geo.attributes.position.count,geo.attributes.uv1.count)
    assert.equal(mat.normalScale.x,.4)
    assert.equal(mat.roughnessMap.channel,1)
    assert.equal(mat.normalMap.minFilter,LinearMipmapLinearFilter)
    assert.equal(mat.map.generateMipmaps,true)
    assert.equal(mat.map.image.width,256)
    assert.equal(model.distant.parts[0].geo.attributes.uv,undefined)
    assert.equal(model.parts[0].geo.attributes.uv,undefined)
  }
  let released=0
  for(const kind of ['map','normalMap','roughnessMap']){
    assert.equal(owners[0][kind],owners[1][kind])
    owners[0][kind].addEventListener('dispose',()=>released++)
  }
  disposeInsectLibrary(new Map([[a.key,a]]))
  assert.equal(released,0)
  disposeInsectLibrary(models)
  assert.equal(released,3)
})
