import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Group,Material,Matrix4,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {animalLibrary,disposeAnimalLibrary,makeSurface} from '../src/index.js'
import {makeRedStag,makeStagMotion,drinkingDuration,redStag} from '../src/stag.js'
import {buildBody} from '../src/stag-body.js'
import {mouth} from '../src/stag-head.js'
import {antlers,rack} from '../src/stag-rack.js'
import {Skin} from '../src/stag-shape.js'
import {HEAD,EAR,EYE,LEG,NAPE,legs,neck,skull,ear} from '../src/stag-skeleton.js'
import {makeShot} from '../example/stag.js'
import {coatTiles} from '../src/groom.js'

const data=readFileSync(new URL('../assets/animals-deer-far.glb',import.meta.url))
const herd=animalLibrary(await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),''))
const far=herd.get('red-deer')
let fixture
const subject=()=>fixture??=makeRedStag({far})
const ground=makeSurface({height:(x,z)=>.054*x+.052*z+.034*Math.sin(5.71*x+3.1*z)+.011*Math.cos(z*11.1+x*9.22)})
const local=skull.clone().invert()
const between=(x,a,b,what)=>assert.ok(a<=x&&x<=b,what+' '+x+' outside ['+a+', '+b+']')
after(()=>{fixture?.dispose();disposeAnimalLibrary(herd)})

test('adult proportions, sockets, sole length and six tips per beam',()=>{
  const {position,skinIndex,tuft}=subject().levels[0].mesh.geometry.attributes
  let height=0,heel=Infinity,toe=-Infinity,pad=-Infinity,sternum=2,tuck=2
  const p=new Vector3(),pivots=[ear(-1),ear(1)],lengths=[0,0]
  for(let i=0;i<position.count;i++){
    if(tuft.getX(i)||tuft.getY(i)||tuft.getZ(i))continue
    p.fromBufferAttribute(position,i)
    const side=skinIndex.getX(i)-EAR
    if(side===0||side===1)lengths[side]=Math.max(lengths[side],p.distanceTo(pivots[side]))
    if(p.x>.32&&p.x<.46&&Math.abs(p.z)<.025)height=Math.max(height,p.y)
    if(p.x>.218&&p.x<.362&&Math.abs(p.z)<.033)sternum=Math.min(sternum,p.y)
    if(p.x>-.264&&p.x<-.198&&Math.abs(p.z)<.032)tuck=Math.min(tuck,p.y)
    if(skinIndex.getX(i)===LEG+4&&p.y===0){heel=Math.min(heel,p.x);toe=Math.max(toe,p.x)}
    if(skinIndex.getX(i)===HEAD)pad=Math.max(pad,p.applyMatrix4(local).x)
  }
  between(height,1.2,1.35,'withers')
  between(Math.abs(height-redStag.height),0,.005,'profile error')
  for(const length of lengths)between(length/pad,.62,.7,'ear / head')
  between(toe-heel,.08,.094,'fore hoof')
  between(pad,.416,.445,'poll to nose')
  between(height-sternum,.57,.72,'chest')
  assert.ok(tuck-sternum>.07)
  for(const s of [-1,1]){
    const beams=rack(s)
    assert.equal(beams.length,6)
    const length=beams[0].slice(1).reduce((sum,p,i)=>sum+new Vector3().fromArray(p).distanceTo(new Vector3().fromArray(beams[0][i])),0)
    between(length,.83,1.16,'beam')
  }
  assert.notEqual(rack(-1)[0].at(-1)[1],rack(1)[0].at(-1)[1])
})

test('all five branches join the beam in one closed, outward surface on either side',()=>{
  for(let level=0;level<3;level++)for(const side of [-1,1]){
    const g=new Skin(level),edges=new Set()
    antlers(g,side)
    const start=g.regions.find(r=>r.name==='beam').start
    const end=g.regions.find(r=>r.name==='pearl').start
    const vertices=new Set(),a=new Vector3(),b=new Vector3(),c=new Vector3(),normal=new Vector3()
    const geo=g.finish(),normals=geo.attributes.normal
    let faces=0
    for(let i=0;i<g.indices.length;i+=3){
      const j=g.indices[i]
      if(j<start||j>=end)continue
      faces++
      a.fromArray(g.pos,3*j)
      normal.crossVectors(b.fromArray(g.pos,3*g.indices[i+1]).sub(a),
        c.fromArray(g.pos,3*g.indices[i+2]).sub(a))
      assert.ok(normal.lengthSq()>1e-16)
      for(let k=0;k<3;k++){
        const x=g.indices[i+k],y=g.indices[i+(k+1)%3]
        assert.ok(x>=start&&x<end&&!edges.has(x*end+y))
        vertices.add(x)
        if(!edges.delete(y*end+x))edges.add(x*end+y)
        assert.ok(normal.dot(a.fromBufferAttribute(normals,x))>0,'fold in beam or tine')
      }
    }
    assert.equal(edges.size,0)
    assert.equal(vertices.size,end-start)
    assert.equal(vertices.size-faces/2,2,'branched solid with no extra caps')
    geo.dispose()
  }
})

test('long hanging locks and short, wet jaw tufts are present at each distance',t=>{
  for(const {mesh} of subject().levels.slice(0,3)){
    const {position,tuft,coat}=mesh.geometry.attributes
    const a=new Vector3(),b=new Vector3(),p=new Vector3()
    const lengths=[]
    let jaw=0
    for(let i=2;i<position.count;i++){
      if(tuft.getY(i)!==1)continue
      p.fromBufferAttribute(position,i)
      if(coat.getY(i)>.52){
        p.applyMatrix4(local)
        between(p.x,.248,.42,'wet lock position')
        assert.ok(p.y<mouth(p.x))
        jaw++
      }else if(tuft.getW(i)>.1){
        let j=i-1
        while(j>0&&tuft.getY(j)>0)j--
        a.fromBufferAttribute(position,j).lerp(b.fromBufferAttribute(position,j-1),.5)
        if(Math.abs(a.z)<.075&&a.y>.82&&a.y<1.38&&a.x>.7)lengths.push(a.distanceTo(p))
      }
    }
    assert.ok(lengths.length>48&&jaw>24)
    lengths.sort((a,b)=>a-b)
    const median=lengths[Math.floor(lengths.length/2)]
    between(median,.1,.18,'ventral mane')
    between(lengths.at(-1),.15,.2,'longest lock')
    t.diagnostic('Median below the throat '+Math.round(1000*median)+' mm')
  }
})

test('the leg sockets and lower joints have a closed consistently wound skin',()=>{
  for(let level=0;level<3;level++){
    const g=new Skin(level),edges=new Set()
    buildBody(g)
    const {indices,pos}=g,n=pos.length/3
    const {index,attributes}=subject().levels[level].mesh.geometry
    for(let i=0;i<indices.length;i+=3)for(let k=0;k<3;k++){
      const a=indices[i+k],b=indices[i+(k+1)%3]
      // A coat chart may have its own UV at a shared edge. Both copies
      // must follow the exact same skin, including after quantisation.
      const copy=index.getX(i+k)
      if(copy!==a)for(const key of ['position','normal','skinIndex','skinWeight']){
        const attr=attributes[key]
        for(let d=0;d<attr.itemSize;d++)assert.equal(attr.getComponent(copy,d),attr.getComponent(a,d))
      }
      assert.notEqual(a,b)
      if(!edges.delete(b*n+a)){
        assert.ok(!edges.has(a*n+b),'reversed face')
        edges.add(a*n+b)
      }
    }
    assert.equal(edges.size,0,'open edge')
  }
})

test('skin stays outward across the throat and inner limbs at maximum flexion',()=>{
  const tmp=new Vector3(),u=new Vector3(),v=new Vector3()
  const clips=[makeStagMotion(),makeStagMotion({ground})]
  const reference=new Vector3(),facing=new Vector3(),normal=new Vector3()
  for(let level=0;level<3;level++){
    const g=new Skin(level)
    buildBody(g)
    const {indices,bones,weights}=g
    const rest=Array.from({length:g.pos.length/3},(_,i)=>new Vector3().fromArray(g.pos,i*3))
    const posed=rest.map(()=>new Vector3())
    for(const sample of clips)for(const seconds of [.625,2.125,3.8,7.708,8.375,10.125,11.25,12.25,14.125,15.375,17.375]){
      const {skin}=sample(seconds)
      for(let i=0;i<rest.length;i++){
        posed[i].setScalar(0)
        for(let k=4*i;k<4*i+4;k++)if(weights[k])
          posed[i].addScaledVector(tmp.copy(rest[i]).applyMatrix4(skin[bones[k]]),weights[k])
      }
      for(let i=0;i<indices.length;i+=3){
        const a=indices[i],b=indices[i+1],c=indices[i+2]
        reference.crossVectors(u.subVectors(rest[b],rest[a]),v.subVectors(rest[c],rest[a]))
        normal.crossVectors(u.subVectors(posed[b],posed[a]),v.subVectors(posed[c],posed[a]))
        facing.setScalar(0)
        for(let k=4*a;k<4*a+4;k++)if(weights[k])
          facing.addScaledVector(tmp.copy(reference).transformDirection(skin[bones[k]]),weights[k])
        if(!(normal.dot(facing)>0))assert.fail('Fold at level '+level+', face '+i/3+', time '+seconds)
      }
    }
  }
})

test('the lip line is one shared edge with skin on both sides, even during a sip',()=>{
  const stag=subject(),p=new Vector3(),v=new Vector3(),pose=stag.drinking(.37)
  assert.ok(pose.jaw>.012)
  for(const {mesh} of stag.levels.slice(0,3)){
    const {position,skinIndex,skinWeight}=mesh.geometry.attributes
    const seam=new Map()
    for(let i=0;i<position.count;i++){
      if(skinIndex.getX(i)!==HEAD)continue
      p.fromBufferAttribute(position,i).applyMatrix4(local)
      if(p.x>.281&&p.x<.397&&Math.abs(p.y-mouth(p.x))<.000001){
        assert.equal(skinWeight.getX(i),1)
        seam.set(i,0)
      }
    }
    assert.ok(seam.size>=6)
    const index=mesh.geometry.index.array
    for(let i=0;i<index.length;i+=3)for(let j=0;j<3;j++){
      const a=index[i+j]
      if(!seam.has(a))continue
      v.fromBufferAttribute(position,index[i+(j+1)%3]).applyMatrix4(local)
      const dy=v.y-mouth(v.x)
      if(Math.abs(dy)>.0001)seam.set(a,seam.get(a)|(dy<0?1:2))
    }
    for(const sides of seam.values())assert.equal(sides,3)
  }
})

test('actual skinned hoof vertices stay planted through drinking, retreat and turning on a broken bank',t=>{
  for(const bank of [makeSurface(),ground]){
    const subject=makeRedStag({ground:bank}),{mesh}=subject.levels[0],attrs=mesh.geometry.attributes
    const q=new Vector3(),v=new Vector3(),bone=new Matrix4()
    const samples=legs.map((_,i)=>{
      const points=[]
      for(let j=0;j<attrs.position.count;j++){
        if(attrs.skinIndex.getX(j)===LEG+5*i+4&&attrs.position.getY(j)===0)
          points.push({p:new Vector3().fromBufferAttribute(attrs.position,j),last:new Vector3()})
      }
      assert.ok(points.length>=14)
      return {points,planted:false,contacts:0}
    })
    let still=0,walking=0,maxReach=0
    for(let f=0;f<=120*drinkingDuration;f++){
      const pose=subject.drinking(f/120)
      let count=0
      for(let i=0;i<4;i++){
        const paw=pose.paws[i],slot=samples[i]
        bone.fromArray(mesh.skeleton.boneMatrices,(LEG+i*5+4)*16)
        q.copy(paw.sole).applyMatrix4(bone).applyMatrix4(pose.matrix)
        assert.ok(q.distanceTo(paw.position)<2e-6)
        if(paw.planted){
          count++
          if(!slot.planted)slot.contacts++
          for(const row of slot.points){
            v.copy(row.p).applyMatrix4(bone).applyMatrix4(pose.matrix)
            if(slot.planted){
              const mm=v.distanceTo(row.last)*1000
              if(f<7.5*120)still=Math.max(still,mm)
              else walking=Math.max(walking,mm)
            }else row.last.copy(v) // Measure from touchdown, including cumulative drift.
          }
        }
        slot.planted=paw.planted
      }
      assert.ok(count>=2)
      if(f===0){
        assert.ok(pose.paws[0].position.distanceTo(pose.paws[1].position)>.36)
        if(bank===ground)assert.equal(new Set(pose.paws.map(p=>p.position.y)).size,4)
      }
      if(f===9*120)assert.ok(pose.position.x<-.32)
      maxReach=Math.max(maxReach,pose.position.z)
    }
    assert.ok(samples.every(p=>p.contacts>=7))
    assert.ok(maxReach>4)
    t.diagnostic((bank===ground?'uneven':'flat')+' maximum slip in mm, still '+still.toFixed(6)+', walking '+walking.toFixed(6))
    assert.ok(still<.001&&walking<.001)
    subject.dispose()
  }
})

test('fixed bone lengths, physiological flexion limits, continuous neck and water reach',()=>{
  const a=new Vector3(),b=new Vector3()
  const guide=neck.map(([x0,y0,x1,y1])=>new Vector3((x0+x1)/2,(y0+y1)/2,0))
  const centers=guide.map(v=>v.clone())
  const bounds=[[[20,86],[10,76],[0,71]],[[34,102],[44,85],[0,56]]]
  for(const bank of [makeSurface(),ground]){
    const sample=makeStagMotion({ground:bank})
    for(let f=0;f<=60*drinkingDuration;f++){
      const pose=sample(f/60)
      if(pose.seconds<=3)between(pose.muzzle.y,-.042,-.031,'drink')
      for(let i=0;i<4;i++){
        const rest=legs[i],joints=pose.paws[i].joints
        for(let k=0;k<4;k++){
          a.subVectors(joints[k+1],joints[k])
          assert.ok(Math.abs(a.length()-rest[k].distanceTo(rest[k+1]))<1e-7)
          if(!k)continue
          b.subVectors(joints[k],joints[k-1])
          const [lo,hi]=bounds[i<2?0:1][k-1]
          between(a.angleTo(b)*180/Math.PI,lo,hi,'flexion '+i+'/'+k)
        }
      }
      for(let j=0;j<guide.length;j++){
        centers[j].copy(guide[j]).applyMatrix4(pose.skin[j?j+1:0])
        if(j>1){
          a.subVectors(centers[j],centers[j-1])
          b.subVectors(centers[j-1],centers[j-2])
          between(a.angleTo(b),0,.95,'neck bend')
        }
      }
    }
  }
})

test('the nape follows the dorsal curve through the sip, lift and sideways look',()=>{
  const sample=makeStagMotion({ground})
  const rest=neck.map(([x,y])=>new Vector3(x,y,0)),posed=rest.map(p=>p.clone())
  const a=new Vector3(),b=new Vector3()
  for(let f=0;f<=120;f++){
    const {skin}=sample(f/20)
    for(let i=1;i<rest.length;i++){
      const m=skin[NAPE+i-1]
      posed[i].copy(rest[i]).applyMatrix4(m)
      assert.ok(posed[i].distanceTo(a.copy(rest[i]).applyMatrix4(skin[i+1]))<1e-6)
    }
    for(let i=2;i<rest.length-1;i++){
      a.subVectors(rest[i+1],rest[i-1]).transformDirection(skin[NAPE+i-1])
      b.subVectors(posed[i+1],posed[i-1]).normalize()
      assert.ok(a.dot(b)>.9999,'guard hairs must travel with the skin tangent')
    }
  }
})

test('the raised rack clears the back throughout the look and walk',t=>{
  const sample=makeStagMotion({ground}),p=new Vector3(),q=new Vector3()
  const {position,skinIndex,skinWeight}=subject().levels[0].mesh.geometry.attributes
  const crown=[],back=[]
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i)
    if(skinIndex.getX(i)===HEAD&&q.copy(p).applyMatrix4(local).y>.113)crown.push(p.clone())
    else if(p.x<.46&&p.y>1.12&&p.y<1.34)back.push(i)
  }
  assert.ok(crown.length>3000&&back.length>300)
  let gap=Infinity
  for(let f=144;f<=30*drinkingDuration;f++){
    const pose=sample(f/30)
    let top=-Infinity,bottom=Infinity
    for(const i of back){
      p.fromBufferAttribute(position,i)
      let y=0
      for(let k=0;k<4;k++){
        const weight=skinWeight.getComponent(i,k)
        if(weight)y+=weight*q.copy(p).applyMatrix4(pose.skin[skinIndex.getComponent(i,k)]).y
      }
      top=Math.max(top,y)
    }
    for(const v of crown)bottom=Math.min(bottom,p.copy(v).applyMatrix4(pose.skin[HEAD]).y)
    gap=Math.min(gap,bottom-top)
  }
  assert.ok(gap>.195)
  t.diagnostic('Minimum vertical separation '+gap.toFixed(3)+' m')
})

test('seeking restores the whole palette and airborne drops, controls are independent',()=>{
  const stag=subject(),water=stag.root.children.at(-1),pose=stag.pose
  function state(t,controls) {
    assert.equal(stag.drinking(t,controls),pose)
    return [pose.matrix.toArray(),pose.skin.map(m=>m.toArray()),pose.wet,pose.blink,water.count,
      Array.from(water.instanceMatrix.array.subarray(0,water.count*16))]
  }
  const first=state(4.14)
  assert.ok(first[4]>0&&first[2]>.99)
  const flight=state(5.4),offsets={headYaw:.19,headPitch:-.1}
  const turned=state(5.4,offsets)
  assert.notDeepEqual(turned[5],flight[5])
  offsets.headPitch=.02
  assert.notDeepEqual(state(5.4,offsets)[5],turned[5])
  assert.deepEqual(state(5.4),flight)
  assert.deepEqual(state(4.14),first)
  assert.ok(state(6.55)[3]>.99)
  assert.equal(state(11.13)[4],0)
  for(const key of [0,5.116,15.5,2.1,10.063,1.48])state(key)
  assert.deepEqual(state(4.14),first)
  const rest=state(5)
  const ear=state(5,{leftEar:.21}),look=state(5,{gazePitch:-.11,gazeYaw:.084})
  assert.notDeepEqual(ear[1][EAR],rest[1][EAR])
  assert.deepEqual(ear[1][EAR+1],rest[1][EAR+1])
  assert.deepEqual(look[1][HEAD],rest[1][HEAD])
  assert.notDeepEqual(look[1][EYE],rest[1][EYE])
  assert.notDeepEqual(state(5,{headYaw:-.31})[1][HEAD],rest[1][HEAD])
  assert.deepEqual(state(-1),state(0))
  assert.deepEqual(state(90),state(drinkingDuration))
  assert.throws(()=>stag.drinking(NaN),RangeError)
  assert.throws(()=>makeStagMotion({waterHeight:NaN}),RangeError)
  const path=[5.3,5.4,5.5].map(t=>{state(t);assert.equal(water.count,1);return water.instanceMatrix.array[13]})
  assert.ok(Math.abs((path[2]-2*path[1]+path[0])/.01+9.81)<.003)
})

test('drops travel down the chin, release continuously and disappear at the water',()=>{
  const stag=subject(),water=stag.root.children.at(-1),matrix=new Matrix4()
  function last(t){
    const pose=stag.drinking(t)
    assert.ok(water.count>0)
    water.getMatrixAt(water.count-1,matrix)
    return new Vector3().setFromMatrixPosition(matrix).applyMatrix4(matrix.copy(pose.matrix).invert())
      .applyMatrix4(matrix.copy(pose.skin[HEAD]).invert()).applyMatrix4(local)
  }
  const start=last(4.36),middle=last(4.46),end=last(4.57)
  assert.ok(start.x<middle.x&&middle.x<end.x&&start.z>middle.z&&middle.z>end.z)
  between(end.distanceTo(start),.037,.069,'run down chin')
  assert.ok(end.y<start.y&&last(4.7).y<end.y-.03)
  assert.ok(last(4.569).distanceTo(last(4.571))<.001)
  assert.deepEqual(last(4.46),middle)
  let peak=0
  for(let f=0;f<=360;f++){
    stag.drinking(3+f/120)
    peak=Math.max(peak,water.count)
    for(let i=0;i<water.count;i++){
      water.getMatrixAt(i,matrix)
      assert.ok(matrix.elements[13]>=-.035)
    }
  }
  assert.equal(water.count,0)
  assert.ok(peak>=2&&peak<=3)
  assert.ok(stag.levels[0].triangles+peak*water.geometry.index.count/3<=120000)
})

test('three bounded skins, filtered coat and unchanged herd fallback',t=>{
  const budget=[[55000,120000,11000000],[18000,21500,1550000],[5200,6400,390000]]
  const stag=subject(),material=stag.levels[0].mesh.material
  assert.ok(material.isMeshStandardNodeMaterial&&material.normalNode&&material.roughnessNode)
  for(let i=0;i<4;i++){
    stag.setLevel(i)
    assert.equal(stag.levels.filter(l=>l.mesh.visible).length,1)
    const {mesh,triangles,bytes}=stag.levels[i]
    assert.equal(triangles,mesh.geometry.index.count/3)
    assert.ok(mesh.visible)
    t.diagnostic('Level '+i+' = '+triangles+' triangles, '+bytes+' array bytes')
    if(i===3){
      assert.equal(mesh.geometry,far.parts[0].geo)
      assert.notEqual(mesh.material,far.parts[0].mat)
      continue
    }
    assert.equal(mesh.material,material)
    const [min,max,limit]=budget[i]
    between(triangles,min,max,'triangles')
    assert.ok(bytes<=limit)
    const a=mesh.geometry.attributes
    const index=mesh.geometry.index.array
    assert.ok(i===0?index instanceof Uint32Array:index instanceof Uint16Array)
    assert.equal(bytes,index.byteLength+Object.values(a).reduce((sum,v)=>sum+v.array.byteLength,0))
    for(const id of index)assert.ok(id<a.position.count)
    for(const attr of Object.values(a))assert.equal(attr.count,a.position.count)
    for(let k=0;k<a.position.count;k++){
      const sum=a.skinWeight.getX(k)+a.skinWeight.getY(k)+a.skinWeight.getZ(k)+a.skinWeight.getW(k)
      assert.ok(Math.abs(sum-1)<1e-5)
      assert.ok(Number.isFinite(a.normal.getZ(k)+a.uv.getY(k)+a.position.getX(k)))
    }
  }
  assert.throws(()=>stag.setLevel(4),RangeError)
  stag.setLevel(0)
})

test('disposal is idempotent and preserves the borrowed far resources',()=>{
  const parent=new Group(),actor=makeRedStag({far})
  parent.add(actor.root)
  const freed=new Set(),collect=r=>r.addEventListener('dispose',()=>{assert.ok(!freed.has(r));freed.add(r)})
  const resources=new Set()
  for(const mesh of actor.root.children){
    resources.add(mesh.geometry)
    resources.add(mesh.material)
    if(mesh.skeleton){
      if(!mesh.skeleton.boneTexture)mesh.skeleton.computeBoneTexture()
      resources.add(mesh.skeleton.boneTexture)
    }
    if(mesh.isInstancedMesh)resources.add(mesh)
  }
  resources.delete(far.parts[0].geo)
  for(const r of resources)collect(r)
  let borrowed=0
  for(const r of [far.parts[0].geo,far.parts[0].mat])r.addEventListener('dispose',()=>borrowed++)
  actor.dispose()
  actor.dispose()
  assert.equal(parent.children.length,0)
  assert.equal(freed.size,resources.size)
  assert.equal(borrowed,0)
  assert.throws(()=>actor.drinking(0),/Disposed/)
  assert.throws(()=>actor.setLevel(0),/Disposed/)
})

test('switching to the herd silhouette preserves the neck chain and world contacts',()=>{
  const stag=subject(),a=far.anchors,p=new Vector3(),q=new Vector3()
  stag.setLevel(3)
  const bones=stag.levels[3].mesh.skeleton.bones
  for(const time of [0,3.8,5.5,8,11,14,18]){
    const pose=stag.drinking(time)
    p.fromArray(a.nape).applyMatrix4(bones[3].matrixWorld)
    q.fromArray(a.nape).applyMatrix4(bones[11].matrixWorld)
    assert.ok(p.distanceTo(q)<1e-6)
    p.fromArray(a.head).applyMatrix4(bones[11].matrixWorld).applyMatrix4(pose.matrix)
    assert.ok(p.distanceTo(pose.head)<1e-6)
    for(let i=0;i<4;i++){
      p.fromArray(a.feet[i]).applyMatrix4(bones[21+i*4].matrixWorld).applyMatrix4(pose.matrix)
      assert.ok(p.distanceTo(pose.paws[i].position)<1e-6)
    }
  }
  stag.setLevel(0)
})

test('shared guard hair and antler tiles survive other owners and are released with the last stag',()=>{
  const owner=new Material(),actor=subject()
  let releases=0
  for(const kind of ['guard','antler']){
    const tiles=coatTiles(kind,owner)
    for(const tile of [tiles.map,tiles.normal,tiles.roughness]){
      tile.addEventListener('dispose',()=>releases++)
    }
    assert.ok(tiles.map.generateMipmaps&&tiles.normal.generateMipmaps)
    assert.ok(tiles.map.anisotropy>=2&&tiles.normal.anisotropy>=2)
  }
  owner.dispose()
  assert.equal(releases,0)
  actor.dispose()
  fixture=undefined
  assert.equal(releases,6)
})

test('the river study holds the muzzle at 2.5 m and the whole rack at 5 and 8 m',()=>{
  const shot=makeShot(),v=new Vector3()
  const tips=[...rack(-1),...rack(1)].map(line=>new Vector3().fromArray(line.at(-1)))
  try{
    for(const name of ['Foothills','High ridge']){
      const {geometry,material}=shot.scene.getObjectByName(name)
      const p=geometry.attributes.position
      const radius=Math.hypot(p.getX(0),p.getZ(0))
      assert.ok(material.colorNode&&!material.fog)
      for(let j=1;j<p.count;j++){
        const r=Math.hypot(p.getX(j),p.getZ(j))
        assert.ok(Math.abs(r-radius)<.00001,'radial variation would stripe the mist')
      }
    }
    for(const [w,h] of [[1440,810],[380,710]])for(const d of [2.5,5,8]){
      shot.resize(w,h)
      for(const angle of [0,42,-46])for(let i=0;i<=108;i++){
        shot.frame(i/6,d,angle)
        const {pose}=shot.stag
        assert.ok(Math.abs(shot.camera.getFocalLength()-50)<1e-6)
        const frame=p=>{
          v.copy(p).project(shot.camera)
          assert.ok(Math.abs(v.x)<1&&Math.abs(v.y)<1&&v.z<1,'framing at '+[w,h,d,angle,i/6])
        }
        frame(pose.muzzle)
        frame(pose.head)
        if(d>3){
          for(const tip of tips)frame(v.copy(tip).applyMatrix4(pose.skin[HEAD]).applyMatrix4(pose.matrix))
          for(const paw of pose.paws)frame(paw.position)
        }
      }
    }
  }finally{shot.dispose()}
})
