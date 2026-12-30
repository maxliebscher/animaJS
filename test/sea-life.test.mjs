import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Group,Matrix4,Mesh,Raycaster,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {animalLibrary,animalPackFiles,disposeAnimalLibrary,makeAnimalGroup,makeAnimalMotion,
  makeFishSchool,makeSurface} from '../src/index.js'
import {swimRig,strokes} from '../src/swim.js'
import {rayRig,rayStroke} from '../src/ray.js'
import {makeSchoolStudy} from '../example/school.js'
import {addCloseDetail} from '../src/detail.js'

const models=new Map(),TAU=2*Math.PI
for(const pack of ['freshwater','marine','coast']){
  const files=animalPackFiles(pack)
  async function load(name){
    const b=await readFile(new URL('../assets/'+name,import.meta.url))
    return new GLTFLoader().parseAsync(new Uint8Array(b).buffer,'')
  }
  for(const [key,model] of animalLibrary(await load(files.near),await load(files.far)))
    models.set(key,model)
}
after(()=>disposeAnimalLibrary(models))
const herring=models.get('atlantic-herring')
const mackerel=models.get('atlantic-mackerel')
const bounds={minX:-8,maxX:8,minY:-6,maxY:0,minZ:-6,maxZ:6}
const near=(x,y,tol=1e-6)=>assert.ok(Math.abs(x-y)<=tol,x+' differs from '+y)

test('computed flank and fin detail stays on the near body and is shared by instanced copies',()=>{
  for(const key of Object.keys(strokes)){
    const model=models.get(key),part=model.parts[0],low=model.distant.parts[0]
    assert.ok(part.mat.transparent&&part.mat.forceSinglePass&&part.mat.depthWrite)
    assert.equal(part.geo.attributes.color.itemSize,4)
    const c=part.geo.attributes.color
    let rim=0
    for(let i=0;i<c.count;i++)if(c.getW(i)>.1&&c.getW(i)<.68)rim++
    assert.ok(rim>40,key)
    assert.equal(low.mat.transparent,false)
    if(key==='brown-trout'){
      assert.equal(low.mat.map.image.width,256)
      assert.equal(low.geo.attributes.uv.count,low.geo.attributes.position.count)
      assert.equal(low.mat.normalMap,null)
    }else{
      assert.equal(low.mat.map,null)
      assert.equal(low.geo.attributes.uv,undefined)
    }
    assert.equal(part.geo.attributes.uv.count,c.count)
    assert.ok(part.geo.attributes.uv.array.every(v=>Number.isFinite(v)&&v>=0&&v<=1))
    assert.equal(part.mat.map.image.width,part.mat.normalMap.image.width)
    assert.ok(part.mat.map.isDataTexture&&part.mat.normalMap.isDataTexture)
    assert.ok(part.mat.normalMap.image.data.some((v,i)=>i%4===0&&v>133))
    if(key==='brown-trout'){
      const {width,height,data}=part.mat.map.image
      for(const [u,v,,,red] of model.anchors.spots){
        const k=4*(Math.floor(u*width)+width*Math.floor(v*height))
        assert.ok(data[k+1]<20)
        if(red)assert.ok(data[k]>4*data[k+1])
      }
    }
  }
})

test('both distant pupils remain visible over their supporting cheek',()=>{
  const ray=new Raycaster()
  for(const key of Object.keys(strokes)){
    const {parts,span,anchors}=models.get(key).distant
    const {geo,mat}=parts[0],mesh=new Mesh(geo,mat)
    const radius=span*(key==='european-eel'?.0034:.013)
    for(const [x,y,z] of anchors.eyes){
      const side=Math.sign(z)
      ray.ray.direction.set(0,0,-side)
      ray.far=span
      // Only count hits on this side of the body. A single hit means
      // the cheek has covered the pupil or the eye extends past the head.
      for(let j=0;j<16;j++)for(const r of [.46,.81,1]){
        const a=TAU*(j+.29)/16
        ray.ray.origin.set(x+r*radius*Math.cos(a),y+r*radius*Math.sin(a),side*span)
        const hits=ray.intersectObject(mesh,false)
        assert.ok(hits.length>=2&&hits.at(-1).distance>hits[0].distance,key)
        for(const i of [hits[0].face.a,hits[0].face.b,hits[0].face.c])
          assert.ok(geo.attributes.color.getY(i)<.03,key)
      }
    }
  }
})

test('each bony fish has a travelling midline with preserved length, phase lag and a fixed pectoral socket',()=>{
  const point=new Vector3(),last=new Vector3(),socket=new Vector3(),a=new Vector3(),b=new Vector3()
  for(const [key,{tip,wave}] of Object.entries(strokes)){
    const model=models.get(key),{spine,pectoral}=model.anchors,stroke=swimRig(model)
    let maximum=0
    for(let i=0;i<80;i++){
      const phase=i/80*TAU,skin=stroke(phase)
      for(let j=0;j<spine.length;j++){
        point.set(spine[j],0,0).applyMatrix4(skin[j])
        if(j)near(last.distanceTo(point),spine[j-1]-spine[j],1e-8)
        last.copy(point)
      }
      maximum=Math.max(maximum,Math.abs(point.z))
      for(let side=0;side<2;side++){
        const at=pectoral[side]
        let j=0
        while(j+2<spine.length&&at[0]<spine[j+1])j++
        socket.fromArray(at).applyMatrix4(skin[spine.length+side])
        a.fromArray(at).applyMatrix4(skin[j]);b.fromArray(at).applyMatrix4(skin[j+1])
        a.lerp(b,Math.max(0,Math.min(1,(spine[j]-at[0])/(spine[j]-spine[j+1]))))
        near(a.distanceTo(socket),0,1e-8)
      }
    }
    near(maximum/model.span,tip,.0003)
    const j=Math.floor(spine.length*.67),lag=(spine[j]/model.span+.5)*TAU/wave
    const crossing=point.set(spine[j],0,0).applyMatrix4(stroke(-lag)[j])
    near(crossing.z,0,1e-7)
    assert.ok(point.set(spine[j],0,0).applyMatrix4(stroke(Math.PI/2-lag)[j]).z>.012*model.span)
  }
})

test('trout faces the current, holds a station, lunges, then drifts back without reversing',()=>{
  const model=models.get('brown-trout'),sample=makeAnimalMotion({model,current:{x:0,z:.6}})
  const p=sample({seconds:0}),skin=p.skin,tail=skin[13].clone()
  assert.equal(p.state,'holding-position')
  near(p.forward.z,-1)
  sample({seconds:.08})
  assert.equal(p.skin,skin)
  assert.ok(!skin[13].equals(tail))
  let extent=0,maxSpeed=0
  const states=new Set()
  for(let i=0;i<=450;i++){
    const pose=sample({seconds:i/60})
    assert.ok(pose.forward.z<-.96&&pose.position.y<-.18)
    extent=Math.max(extent,-pose.position.z);maxSpeed=Math.max(maxSpeed,pose.speed);states.add(pose.state)
  }
  assert.ok(extent>model.span&&maxSpeed>.8)
  near(p.uv.length(),0)
  assert.deepEqual([...states],['holding-position','darting','recovering'])
  const dry=makeAnimalMotion({model,water:makeSurface(),bed:makeSurface({origin:new Vector3(0,-.06,0)})})
  assert.equal(dry({seconds:.1}),null)
  for(const [speed,hz,amplitude] of [[2.36,3.06,.1175],[3.14,3.39,.1345]]){
    const hold=makeAnimalMotion({model,current:{x:-speed*model.span,z:0}})
    const quarter=hold({seconds:.25/hz})
    near(quarter.cycle,.25)
    const tail=new Vector3(-model.span/2,0,0).applyMatrix4(quarter.skin[13])
    near(tail.z/model.span,amplitude,.0001)
  }
})

test('the moon jelly contracts the margin after the crown and refills before the next pulse',()=>{
  const model=models.get('moon-jellyfish'),sample=makeAnimalMotion({model})
  assert.equal(model.anchors.gonads.length,4)
  assert.equal(model.anchors.arms.length,4)
  const p=sample({seconds:0})
  assert.equal(model.parts[0].geo.attributes.color.itemSize,4)
  assert.ok(model.parts[0].mat.transparent&&!model.parts[0].mat.depthWrite)
  const base=new Vector3(...model.anchors.bell[7])
  const width=()=>base.clone().applyMatrix4(p.skin[7]).x
  function diameter(){
    const {position,skinWeight,skinIndex}=model.parts[0].geo.attributes
    let r=0
    for(let i=0;i<position.count;i++){
      const id=skinIndex.getX(i)
      if(id>7)continue
      const scale=skinWeight.getX(i)*p.skin[id].elements[0]+skinWeight.getY(i)*p.skin[skinIndex.getY(i)].elements[0]
      r=Math.max(r,scale*Math.hypot(position.getX(i),position.getZ(i)))
    }
    return 2*r
  }
  const resting=diameter()
  const max=width()
  sample({seconds:.33/.75})
  assert.equal(p.state,'refilling')
  assert.ok(p.skin[0].elements[13]>0&&p.skin[7].elements[13]<0)
  assert.notDeepEqual(p.skin[7].elements,p.skin[10].elements)
  sample({seconds:.386/.75})
  near(width()/max,.75,.001)
  near(resting-diameter(),.0025*18.8**.9,.002)
  sample({seconds:.88/.75})
  assert.equal(p.state,'gliding')
  near(width()/max,1)
  sample({seconds:1/.75})
  near(p.pulse,0)
})

test('a stingray wave travels down the disc, with fixed centre and equal spanwise link lengths',()=>{
  const model=models.get('common-stingray'),{stations,rails}=model.anchors,stroke=rayRig(model)
  const p=new Vector3(),prev=new Vector3(),inner=new Vector3(),outer=new Vector3()
  for(let i=0;i<60;i++){
    const skin=stroke(TAU*i/60)
    assert.ok(skin[0].equals(new Matrix4()))
    for(let s=0;s<2;s++)for(let row=0;row<stations.length;row++){
      const sign=s?-1:1,base=1+s*51+row
      prev.set(stations[row],0,sign*rails[0])
      for(let j=1;j<=3;j++){
        p.set(stations[row],0,sign*rails[j]).applyMatrix4(skin[base+17*(j-1)])
        near(prev.distanceTo(p),rails[j]-rails[j-1])
        prev.copy(p)
      }
    }
  }
  const phase=TAU*rayStroke.waves*.5
  const skin=stroke(phase)
  outer.set(stations[8],0,rails[3]).applyMatrix4(skin[35+8])
  inner.set(stations[6],0,rails[2]).applyMatrix4(skin[18+6])
  near(outer.y,0)
  assert.ok(inner.y>.016)
  outer.set(stations[8],0,rails[3]).applyMatrix4(stroke(phase+Math.PI/2)[43])
  near(outer.y,rayStroke.tip)
  assert.equal(makeAnimalMotion({model})({seconds:4}).state,'gliding')
})

test('the shore crab plants the tips of the walking legs as it moves sideways in both directions',()=>{
  const model=models.get('shore-crab'),sample=makeAnimalMotion({model})
  const {legs,pincers}=model.anchors
  assert.equal(legs.length,8)
  const before=legs.map(()=>new Vector3()),planted=new Array(8).fill(false),point=new Vector3(),q=new Vector3()
  let low=1,high=-1,lift=0
  for(let t=0;t<720;t++){
    const pose=sample({seconds:t/120})
    near(pose.position.x,0)
    low=Math.min(low,pose.position.z);high=Math.max(high,pose.position.z)
    assert.ok(pose.support.filter(Boolean).length>=4)
    for(const [i,leg] of legs.entries()){
      const id=1+3*i
      for(const [k,name] of ['knee','ankle'].entries()){
        point.fromArray(leg[name]).applyMatrix4(pose.skin[id+k])
        q.fromArray(leg[name]).applyMatrix4(pose.skin[id+k+1])
        near(point.distanceTo(q),0)
      }
      point.fromArray(leg.tip).applyMatrix4(pose.skin[id+2]).add(pose.position)
      assert.ok(point.y>=-1e-7)
      lift=Math.max(lift,point.y)
      if(pose.support[i]){
        near(point.y,0,1e-7)
        if(planted[i])near(point.distanceTo(before[i]),0,1e-7)
        before[i].copy(point)
      }
      planted[i]=pose.support[i]
    }
    for(let i=0;i<2;i++){
      point.fromArray(pincers[i]);q.copy(point).applyMatrix4(pose.skin[25+i])
      near(point.distanceTo(q),0)
    }
  }
  assert.ok(high-low>.13&&lift>.004)
})

test('starfish arm supports follow host relief and the whole animal advances in millimetres',()=>{
  const model=models.get('common-starfish'),{stations}=model.anchors
  const height=(x,z)=>.56*x*x+.78*z*z
  const sample=makeAnimalMotion({model,ground:makeSurface({height})})
  const p=sample({seconds:0}),v=new Vector3()
  for(let i=0;i<5;i++){
    const a=TAU*i/5
    for(let j=1;j<=4;j++){
      const x=stations[j]*Math.cos(a),z=stations[j]*Math.sin(a)
      v.set(x,model.foot,z).applyMatrix4(p.skin[4*i+j]).add(p.position)
      assert.ok(v.y>=height(x,z)-1e-7&&v.y<=height(x,z)+.002701)
    }
  }
  near(sample({seconds:10}).uv.x,.0112)
})

test('a harbour seal sweeps its hind flippers together while the trailing web spreads and the leading web folds',()=>{
  const model=models.get('harbour-seal'),{fore,hind,tips,nose}=model.anchors
  const stroke=swimRig(model),p=new Vector3(),q=new Vector3(),scale=new Vector3()
  const edge=[new Vector3(),new Vector3()]
  let low=Infinity,high=-Infinity,head=0
  for(let i=0;i<240;i++){
    const phase=i/240*TAU,skin=stroke(phase)
    for(let j=0;j<2;j++){
      for(const [root,parent,child] of [[fore[j],2,5+j],[hind[j],0,9+j]]){
        p.fromArray(root).applyMatrix4(skin[parent]);q.fromArray(root).applyMatrix4(skin[child])
        near(p.distanceTo(q),0,1e-8)
      }
      edge[j].fromArray(tips[j]).applyMatrix4(skin[11+j])
      const pass=(j?-1:1)*Math.cos(phase-.09)
      scale.setFromMatrixScale(skin[11+j])
      if(pass>.6)assert.ok(scale.y<.42)
      if(pass<-.6)assert.ok(scale.y>.96)
    }
    assert.ok(edge[0].z-edge[1].z>.06)
    low=Math.min(low,edge[0].z);high=Math.max(high,edge[0].z)
    head=Math.max(head,Math.abs(p.fromArray(nose).applyMatrix4(skin[4]).z))
  }
  near((high-low)/2,.15,.011)
  assert.ok(head<.015)
  const sample=makeAnimalMotion({model,path:(t,out)=>out.set(1.1*t,0)})
  const swim=sample({seconds:0})
  near(swim.speed,1.1)
  const tip=p.fromArray(tips[0]).applyMatrix4(swim.skin[11])
  near(q.fromArray(tips[0]).applyMatrix4(sample({seconds:1}).skin[11]).distanceTo(tip),0)
  assert.equal(sample({seconds:4}).state,'gliding')
  assert.ok(swim.amplitude<.2)
  const group=makeAnimalGroup(new Group(),model.distant,1,{instanced:true})
  group.reset();group.place(swim);group.finish()
  const mesh=group.root.children[0],weights=mesh.morphTargetInfluences
  near(weights.at(-1),1-swim.amplitude)
  const {position,skinIndex,skinWeight}=model.distant.parts[0].geo.attributes
  const projected=new Vector3()
  let samples=0
  for(let i=0;i<position.count;i++){
    if(skinIndex.getY(i)<11||skinWeight.getY(i)<.99)continue
    p.fromBufferAttribute(position,i)
    projected.copy(p).applyMatrix4(swim.skin[skinIndex.getY(i)])
    for(let j=0;j<weights.length;j++)
      p.addScaledVector(q.fromBufferAttribute(mesh.geometry.morphAttributes.position[j],i),weights[j])
    assert.ok(p.distanceTo(projected)<.004)
    samples++
  }
  assert.ok(samples>30)
  group.dispose()
  addCloseDetail(model)
  const close=model.close.parts[0]
  assert.ok(close.triangles>model.parts[0].triangles)
  assert.equal(model.parts[0].mat.map.image.width,1536)
  assert.equal(model.distant.parts[0].mat.map.image.width,256)
  assert.equal(close.mat.map,model.parts[0].mat.map)
  assert.equal(close.mat.normalMap.channel,2)
  assert.equal(close.mat.normalScale.x,.21)
  assert.ok(close.geo.attributes.skinWeight.array.every(Number.isFinite))
})

test('all aquatic cycles can be instanced, including one copy, both levels and a far-only pack',()=>{
  for(const model of models.values())if(model.anchors.aquatic){
    for(const entry of [model,model.distant]){
      const group=makeAnimalGroup(new Group(),entry,4,{instanced:true})
      const sample=makeAnimalMotion({model:entry})
      const view={eye:new Vector3(),nearSpans:4,visible:()=>true}
      for(const count of [1,4,0,2]){
        group.reset(view)
        for(let i=0;i<count;i++){
          const pose=sample({seconds:.17*i})
          pose.position.set(i%2?20:0,0,0)
          group.place(pose)
        }
        const stats=group.finish()
        assert.equal(stats.visible,count)
        assert.equal(stats.calls,Math.min(entry.lod?1:2,count))
        const visible=group.root.children.filter(o=>o.visible)
        assert.equal(visible.length,stats.calls)
        for(const mesh of visible){
          assert.ok(mesh.isInstancedMesh&&mesh.geometry.morphTargetsRelative)
          if(mesh.material.map)assert.ok(mesh.geometry.attributes.uv)
          assert.ok(mesh.geometry.morphAttributes.normal.length>=8)
          assert.ok(mesh.morphTexture.image.data.every(Number.isFinite))
          assert.equal(mesh.morphTexture.image.data[0],1)
        }
      }
      group.dispose();group.dispose()
      assert.throws(()=>group.reset(),/Disposed/)
    }
  }
})

for(const fish of [herring,mackerel]){
test(fish.key+' both instance levels match the joints and stay within the water margin between samples',()=>{
  const school=makeFishSchool(new Group(),fish,{count:2,bounds})
  const stroke=swimRig(fish),base=new Vector3(),p=new Vector3(),q=new Vector3(),expected=new Vector3()
  for(const [i,lod] of [fish,fish.distant].entries()){
    const source=lod.parts[0],{position,skinWeight,skinIndex}=source.geo.attributes
    const mesh=school.root.children[2*i],d=mesh.geometry.morphAttributes.position
    assert.equal(mesh.material,source.mat)
    if(!i)assert.equal(mesh.geometry.attributes.uv.count,position.count)
    for(let k=0;k<d.length;k++){
      const skin=stroke(TAU*k/d.length)
      for(let j=0;j<position.count;j++){
        base.fromBufferAttribute(position,j)
        p.fromBufferAttribute(d[k],j).add(base)
        expected.set(0,0,0)
        for(let l=0;l<4;l++){
          const w=skinWeight.getComponent(j,l)
          if(w)expected.addScaledVector(q.copy(base).applyMatrix4(skin[skinIndex.getComponent(j,l)]),w)
        }
        near(p.distanceTo(expected),0,1e-6)
        // A cubic lies inside the convex hull of its Bézier controls.
        // Check both ends of each Catmull-Rom tangent, including the wrap.
        const prev=d[(k+d.length-1)%d.length],next=d[(k+1)%d.length]
        q.fromBufferAttribute(next,j).sub(expected.fromBufferAttribute(prev,j)).multiplyScalar(1/6)
        assert.ok(p.add(q).length()<.56*fish.span)
        assert.ok(p.addScaledVector(q,-2).length()<.56*fish.span)
      }
    }
  }
  school.dispose()
})

test(fish.key+' world-space velocity survives transformed parents, mixed detail and a draining column',()=>{
  const parent=new Group(),p=new Vector3(),dir=new Vector3(),matrix=new Matrix4()
  parent.position.set(1,-2,7);parent.scale.set(2,.8,1.3);parent.rotation.y=.72
  let dry=false
  const s=makeFishSchool(parent,fish,{count:16,bounds,groundAt:()=>dry?0:-6,seed:311})
  const {x,y,z,vx,vy,vz}=s.state
  s.step(.3,{heading:.73})
  const view={eye:new Vector3(x[0],y[0],z[0]),nearSpans:.5,visible:()=>true}
  const stats=s.submit(view)
  assert.equal(stats.near,1)
  assert.equal(stats.far,15)
  assert.equal(stats.calls,2)
  parent.updateMatrixWorld(true)
  const one=s.root.children.find(o=>o.visible&&o.count===1)
  one.getMatrixAt(0,matrix);matrix.premultiply(one.matrixWorld)
  near(p.setFromMatrixPosition(matrix).distanceTo(view.eye),0,2e-6)
  near(p.setFromMatrixColumn(matrix,0).distanceTo(dir.set(vx[0],vy[0],vz[0]).normalize()),0,1e-6)
  near(matrix.determinant(),1,1e-6)
  dry=true;s.step(s.tick)
  assert.equal(s.submit(view).visible,0)
  assert.equal(s.root.visible,false)
  dry=false;s.step(s.tick)
  assert.equal(s.submit().visible,16)
  s.dispose()
  assert.equal(parent.children.length,0)
})

test(fish.key+' replays at different display rates, steers collectively and reuses uploads',()=>{
  const make=seed=>makeFishSchool(new Group(),fish.distant,{count:128,bounds,seed})
  const a=make(67),b=make(67),other=make(68)
  assert.notDeepEqual(a.state.x,other.state.x)
  const env={heading:Math.PI/2}
  const matrix=a.root.children[0].instanceMatrix.array,texture=a.root.children[0].morphTexture
  for(let i=0;i<90;i++){
    a.step(1/30,env);b.step(1/60,env);b.step(1/60,env)
    a.submit()
  }
  assert.deepEqual(a.state,b.state)
  assert.equal(a.seconds,3)
  assert.ok(a.state.vz.filter(v=>v>0).length>115)
  assert.equal(matrix,a.root.children[0].instanceMatrix.array)
  assert.equal(texture,a.root.children[0].morphTexture)
  assert.equal(a.stats.calls,1)
  assert.equal(a.stats.far,128)
  assert.equal(a.stats.triangles,fish.distant.parts[0].triangles*128)
  for(const school of [a,b,other])school.dispose()
  assert.throws(()=>a.step(.2),/Disposed/)
})

test(fish.key+' water and bed bounds cover the whole animated animal, even on a shelf',()=>{
  const box={minX:-2.2,maxX:2.2,minY:-2,maxY:0,minZ:-1.6,maxZ:1.6}
  const groundAt=(x,z,r)=>x+r>.48?-.64:-1.64+.16*(z+r)
  const surfaceAt=(x,z,r)=>-.18-.037*(x+r)
  const school=makeFishSchool(new Group(),fish.distant,{count:48,seed:881,bounds:box,groundAt,surfaceAt})
  const env={heading:.2,obstacles:[{x:.22,y:-1,z:.36,radius:.26}]},q=env.obstacles[0]
  const matrix=new Matrix4(),p=new Vector3(),temp=new Vector3()
  const {x,y,z}=school.state,pad=.56*fish.span
  for(let t=0;t<270;t++){
    school.step(1/30,env)
    for(let i=0;i<x.length;i++){
      assert.ok(x[i]>=box.minX+pad&&x[i]<=box.maxX-pad)
      assert.ok(z[i]>=box.minZ+pad&&z[i]<=box.maxZ-pad)
      assert.ok(y[i]>=groundAt(x[i],z[i],pad)+pad-1e-9&&y[i]<=surfaceAt(x[i],z[i],pad)-pad+1e-9)
      assert.ok(Math.hypot(x[i]-q.x,y[i]-q.y,z[i]-q.z)>=q.radius+pad-1e-8)
    }
    if(t%30)continue
    assert.equal(school.submit().visible,48)
    const mesh=school.root.children.find(o=>o.visible),g=mesh.geometry,targets=g.morphAttributes.position
    const influence={morphTargetInfluences:new Array(targets.length)}
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);mesh.getMorphAt(i,influence)
      for(let v=0;v<g.attributes.position.count;v++){
        p.fromBufferAttribute(g.attributes.position,v)
        for(let j=0;j<targets.length;j++)p.addScaledVector(temp.fromBufferAttribute(targets[j],v),influence.morphTargetInfluences[j])
        p.applyMatrix4(matrix)
        assert.ok(p.y>=groundAt(p.x,p.z,0)&&p.y<=surfaceAt(p.x,p.z,0))
        assert.ok(p.x>=box.minX&&p.x<=box.maxX&&p.z>=box.minZ&&p.z<=box.maxZ)
      }
    }
  }
  school.dispose()
  assert.throws(()=>makeFishSchool(new Group(),fish,{count:2,bounds:box,groundAt:()=>1}),/open water/)
  assert.throws(()=>makeFishSchool(new Group(),models.get('roach'),{count:5,bounds}),/herring/)
})
}

for(const fish of [herring,mackerel])for(const kind of ['predator','obstacle']){
test(fish.key+' opens a gap around a host '+kind+', passes both sides and closes behind it',()=>{
  const f=makeFishSchool(new Group(),fish.distant,{count:256,seed:94,bounds})
  const L=fish.span,q={x:0,y:-3,z:0,radius:1.47*L},env={heading:0,predator:null,obstacles:[]}
  const {x,y,z,valid}=f.state
  let before=0,after=0,closest=Infinity
  for(let i=0;i<420;i++){
    if(i===90){
      Object.assign(q,f.center)
      if(kind==='predator')env.predator=q
      else env.obstacles.push(q)
    }
    if(i===152){env.predator=null;env.obstacles.length=0}
    f.step(1/30,env)
    let inside=0,left=0,right=0
    for(let j=0;j<x.length;j++){
      assert.equal(valid[j],1)
      if(Math.hypot(x[j]-f.center.x,y[j]-f.center.y,z[j]-f.center.z)<2.57*L)inside++
      if(i>=90&&i<152){
        assert.ok(Math.hypot(x[j]-q.x,y[j]-q.y,z[j]-q.z)>=q.radius+.56*L-1e-8)
        if(z[j]>q.z+1.73*L)right++
        if(z[j]<q.z-1.73*L)left++
      }
      if(i===419||i>=90&&i<152)for(let k=0;k<j;k++){
        const d=(x[j]-x[k])**2+(y[j]-y[k])**2+(z[j]-z[k])**2
        if(d<closest)closest=d
      }
    }
    if(i===89)before=inside
    if(i===145){assert.ok(left>48&&right>48);assert.ok(inside<before*.5)}
    if(i===419)after=inside
  }
  assert.ok(after>before*.65,'gap remained open '+[before,after])
  assert.ok(closest>(.95*L)**2,'closest pair '+Math.sqrt(closest)/L)
  f.dispose()
})
}

test('5,000 mackerel keep their places between a ledge, a moving predator and a falling surface',()=>{
  const groundAt=(x,z,r)=>x+r<1.6?-6.65+.088*(z+r):-3+.049*(z+r)
  const surfaceAt=(x,z,r,t)=>-.23-.18*Math.cos(1.3*t)-.014*(x+r)
  const obstacles=[{x:.56,y:-3.8,z:-.46,radius:.73},{x:-1.72,y:-2.3,z:.38,radius:.62}]
  const predator={x:1,y:-2,z:-4.7,radius:.55},env={predator,obstacles,heading:.24}
  const f=makeFishSchool(new Group(),mackerel.distant,{seed:93,count:5000,bounds:{...bounds,minY:-7},
    groundAt,surfaceAt,obstacles,predator})
  const {x,y,z}=f.state,L=mackerel.span,pad=.56*L,edge=new Int32Array(f.count)
  let closest=Infinity
  for(let i=1;i<=200;i++){
    const t=i/30
    env.heading=t<6?.24:1.55
    predator.z=-4.7+1.53*t;predator.x=.45-.21*t;predator.y=-2.4+.11*Math.cos(2*t)
    f.step(f.tick,env)
    const stats=f.submit()
    assert.equal(stats.visible,5000);assert.equal(stats.calls,1)
    let n=0
    for(let j=0;j<x.length;j++){
      assert.ok(y[j]>=groundAt(x[j],z[j],pad)+pad-1e-8&&y[j]<=surfaceAt(x[j],z[j],pad,t)-pad+1e-8)
      // Include both the blocked swimmers and their neighbours behind.
      if(Math.abs(x[j]+pad-1.6)>L||y[j]>-3)continue
      for(let k=0;k<n;k++){
        const q=edge[k]
        closest=Math.min(closest,(x[j]-x[q])**2+(y[j]-y[q])**2+(z[j]-z[q])**2)
      }
      edge[n++]=j
    }
  }
  assert.ok(closest>(.90*L)**2&&Number.isFinite(closest))
  f.dispose()
})

test('both specimen schools play through a cod crossing, pause, scrub and release every instance',()=>{
  for(const fish of [herring,mackerel]){
    const parent=new Group(),poses={},study=makeSchoolStudy(parent,fish,models.get('atlantic-cod'),1982)
    study.sample(6.3,poses)
    const at=poses[fish.key].position.clone()
    assert.equal(poses[fish.key].state,'avoiding')
    assert.ok(poses['atlantic-cod'].position.distanceTo(at)<1e-6)
    assert.equal(study.submit(null,true).far,500)
    const mesh=parent.children[0].children.find(o=>o.visible)
    const frame=mesh.instanceMatrix.array.slice()
    study.sample(6.3,poses);study.submit(null,true)
    assert.deepEqual(frame,mesh.instanceMatrix.array)
    assert.equal(study.submit(null,false),null)
    assert.equal(parent.children[0].visible,false)
    study.sample(14,poses)
    assert.equal(poses[fish.key].state,'schooling')
    study.sample(6.3,poses);study.submit(null,true)
    assert.deepEqual(frame,parent.children[0].children.find(o=>o.visible).instanceMatrix.array)
    study.dispose()
    assert.equal(parent.children.length,0)
  }
})
