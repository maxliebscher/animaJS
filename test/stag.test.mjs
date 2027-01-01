import test,{after,before,describe} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {isDeepStrictEqual} from 'node:util'
import {Group,Material,Matrix4,PerspectiveCamera,Ray,Triangle,Vector2,Vector3} from 'three'
import {positionWorld,screenCoordinate} from 'three/tsl'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {animalLibrary,disposeAnimalLibrary,makeSurface} from '../src/index.js'
import {makeRedStag,makeStagMotion,drinkingDuration,redStag} from '../src/stag.js'
import {buildBody} from '../src/stag-body.js'
import {buildHead,eyeRadius,glandLine,mouth} from '../src/stag-head.js'
import {antlers,rack} from '../src/stag-rack.js'
import {Skin} from '../src/stag-shape.js'
import {HEAD,EAR,EYE,IRIS,LID,LEG,NAPE,legs,neck,skull,face,ear,eye,eyeFrame} from '../src/stag-skeleton.js'
import {makeShot,photos,rehearse} from '../example/stag.js'
import {unpack,unpackWood} from '../example/stag-beech.js'
import {trail,waterHeight} from '../example/stag-bank.js'
import {sipImpacts} from '../example/stag-water.js'
import {closing,compose,frames,sample as filmAt} from '../example/stag-film.js'
import {hoofMarks} from '../example/stag-floor.js'
import {heightAt} from 'geolojs'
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
    if(tuft.getZ(i))continue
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

test('antlers stay matt from the pearled base to the pale tips',()=>{
  const p=new Vector3(),q=new Vector3()
  for(const [level,{mesh}] of subject().levels.slice(0,3).entries()){
    const g=new Skin(level)
    buildBody(g)
    buildHead(g)
    const {color,coat,position}=mesh.geometry.attributes
    let light=0,dark=0,tips=0,bases=0
    for(let i=0;i<g.antler.length;i++){
      if(!g.antler[i])continue
      assert.ok(coat.getX(i)>.77)
      const t=g.antler[i][0]
      if(t===1){light+=color.getY(i);tips++}
      if(t<.36){dark+=color.getY(i);bases++}
    }
    assert.ok(tips>=12&&bases>0&&light/tips>5*dark/bases)
    if(level===2)continue
    const burrs=[0,0],beams=[0,0]
    for(const [anchor,first,tip] of g.pearls){
      p.fromBufferAttribute(position,anchor)
      const side=Number(p.z>0)
      if(g.antler[anchor]){
        assert.ok(g.antler[anchor][0]<.57)
        beams[side]++
      }else burrs[side]++
      assert.ok(first>anchor&&p.distanceTo(q.fromBufferAttribute(position,tip))<.008)
    }
    assert.ok(burrs.every(n=>n>=16)&&beams.every(n=>n>10))
  }
})

test('only the solid skin casts shadows and every free strip receives them',()=>{
  for(const {mesh} of subject().levels.slice(0,3)){
    const {tuft}=mesh.geometry.attributes,index=mesh.geometry.index.array
    assert.ok(mesh.castShadow&&mesh.receiveShadow&&mesh.material.castShadowPositionNode?.isNode)
    assert.equal(typeof mesh.material.receivedShadowNode,'function')
    let strips=0,solid=0
    for(let i=0;i<index.length;i+=3){
      // Collapsing just part of a triangle would throw a spike across the map.
      const strip=tuft.getZ(index[i])>0
      for(let j=i;j<i+3;j++){
        const k=index[j]
        assert.equal(tuft.getZ(k)>0,strip)
        if(!strip)assert.equal(tuft.getW(k),0)
      }
      if(strip)strips++
      else solid++
    }
    assert.ok(strips>0&&solid>0)
  }
})

test('guard hairs inherit back light and transmission stays inside the ear',()=>{
  for(const {mesh} of subject().levels.slice(0,3)){
    const {position,tuft,coat,skinIndex}=mesh.geometry.attributes
    let rim=0,membrane=0,lining=0
    for(let i=0;i<position.count;i++){
      const strip=tuft.getZ(i)>0
      const scatter=strip?coat.getZ(i):tuft.getX(i)
      const thin=strip?coat.getW(i):tuft.getY(i)
      const bone=skinIndex.getX(i)
      if(thin>0){
        assert.ok(bone===EAR||bone===EAR+1)
        if(strip)lining++
        else membrane++
      }
      if(strip&&scatter>.72&&position.getY(i)>1.1)rim++
      if(!strip&&coat.getW(i)===1)assert.equal(scatter,0,'bare surface scattering')
    }
    assert.ok(rim>0&&membrane>0&&lining>0)
  }
})

test('long hanging locks and short, wet jaw tufts are present at each distance',t=>{
  for(const {mesh} of subject().levels.slice(0,3)){
    const {position,tuft,coat}=mesh.geometry.attributes
    const a=new Vector3(),b=new Vector3(),p=new Vector3()
    const lengths=[]
    let jaw=0
    for(let i=2;i<position.count;i++){
      if(!tuft.getZ(i)||tuft.getY(i)!==1)continue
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

test('hanging tips break up the lower chest across all three levels',()=>{
  const stag=subject(),p=new Vector3()
  for(let level=0;level<3;level++){
    stag.setLevel(level)
    const pose=stag.drinking(4.8),{mesh}=stag.levels[level]
    const {position,tuft}=mesh.geometry.attributes
    // Five adjacent 55 mm spans of the alert profile. At full lift
    // the free-end displacement is purely lateral.
    const low=Array(5).fill(Infinity)
    for(let i=0;i<position.count;i++){
      if(!tuft.getZ(i)||tuft.getY(i)<.85)continue
      mesh.applyBoneTransform(i,p.fromBufferAttribute(position,i)).applyMatrix4(pose.matrix)
      const k=Math.floor((p.x-.56)/.055)
      if(k>=0&&k<5&&Math.abs(p.z)<.18&&p.y>.5)low[k]=Math.min(low[k],p.y)
    }
    assert.ok(low.every(y=>y<.65),'uncovered brisket at level '+level)
    between(Math.max(...low)-Math.min(...low),.028,.105,'lower outline')
  }
  stag.setLevel(0)
})

test('the longer points of the brisket hang back and taper into short chest hair',()=>{
  const stag=subject(),p=new Vector3(),q=new Vector3(),v=new Vector3()
  for(let level=0;level<3;level++){
    const {mesh}=stag.levels[level],{tuft,position}=mesh.geometry.attributes
    stag.setLevel(level)
    const fringe=[]
    for(const seconds of [4.8,2.2]){
      const {lift}=stag.drinking(seconds)
      const fall=new Vector3(.023*(1-lift),-.197*(1-lift)**3,.007*Math.sin(5.36*seconds))
      const posed=(i,x)=>mesh.applyBoneTransform(i,x.fromBufferAttribute(position,i)).addScaledVector(fall,tuft.getW(i))
      // Pick the visible ends along the sternum once, then follow the
      // same vertices through the bend at the water.
      if(lift===1)for(let i=2;i<position.count;i++){
        if(!tuft.getZ(i)||tuft.getY(i)!==1)continue
        let j=i-1
        while(j>0&&tuft.getY(j)>0)j--
        posed(j,p).lerp(posed(j-1,q),.5)
        if(p.x>.405&&p.x<.806&&p.y>.59&&p.y<.721&&Math.abs(p.z)<.094&&posed(i,v).y<.641)fringe.push([j,i])
      }
      let back=0,short=0,long=0,fine=0
      for(const [j,i] of fringe){
        posed(j,p)
        posed(j-1,q)
        const width=p.distanceTo(q)
        posed(i,v).sub(p.lerp(q,.5))
        const length=v.length()
        if(v.x<-.14*length)back++
        if(length<.048)short++
        if(length>.068){
          long++
          if(width<.14*length&&v.y<-.3*length)fine++
        }
      }
      assert.ok(short>=4&&long>=7&&fine>.66*long&&back>.76*fringe.length,'level '+level+' at '+seconds)
    }
  }
  stag.setLevel(0)
})

test('close throat locks taper into two free tips of unequal length',()=>{
  const {geometry}=subject().levels[0].mesh
  const {position,tuft}=geometry.attributes
  const uses=new Uint8Array(position.count),bands=[0,0,0]
  for(const i of geometry.index.array)uses[i]++
  const a=new Vector3(),b=new Vector3(),root=new Vector3(),tip=new Vector3()
  for(let i=0;i<position.count-8;i++){
    if(!tuft.getZ(i)||tuft.getY(i)!==0||tuft.getY(i+1)!==0)continue
    // Both sides continue past the notch, with no triangle spanning the gap.
    const left=tuft.getY(i+7),right=tuft.getY(i+8)
    if(Math.min(left,right)<.85)continue
    assert.equal(Math.max(left,right),1)
    assert.notEqual(left,right)
    assert.equal(uses[i+6],3)
    assert.equal(uses[i+7],1)
    assert.equal(uses[i+8],1)
    const width=a.fromBufferAttribute(position,i).distanceTo(b.fromBufferAttribute(position,i+1))
    root.lerpVectors(a,b,.5)
    const fork=a.fromBufferAttribute(position,i+4).distanceTo(b.fromBufferAttribute(position,i+5))
    between(fork/width,.3,.38,'taper at fork')
    tip.fromBufferAttribute(position,left>right?i+7:i+8)
    const spread=width/root.distanceTo(tip)
    bands[spread<.08?0:spread<.12?1:2]++
  }
  assert.ok(bands.every(n=>n>170),'narrow, medium and wide locks')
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
    assert.equal(edges.size,g.collar.length,'only the loop at the collar is open')
    // The cheek continues from that loop, so head and trunk are one skin.
    buildHead(g)
    const end=g.regions.find(part=>part.name==='gland').start,tail=g.regions.find(part=>part.name==='tail')
    const from=g.regions[g.regions.indexOf(tail)+1].start
    edges.clear()
    for(let i=0;i<indices.length;i+=3){
      if(indices[i]>=tail.start&&indices[i]<from||indices[i]>=end)continue
      for(let k=0;k<3;k++){
        const a=indices[i+k],b=indices[i+(k+1)%3]
        if(!edges.delete(b*end+a))edges.add(a*end+b)
      }
    }
    assert.equal(edges.size,0,'open edge at the cheek')
  }
})

test('the coat softens the haunch and shoulder without moving the skin or smoothing the legs',()=>{
  const p=new Vector3(),a=new Vector3(),b=new Vector3()
  for(let level=0;level<3;level++){
    const g=new Skin(level)
    buildBody(g)
    const bare=g.finish(),skin=bare.attributes
    const {position,normal,color}=subject().levels[level].mesh.geometry.attributes
    assert.ok(skin.position.array.every((x,i)=>position.array[i]===x))
    for(let i=0;i<skin.position.count;i++)if(position.getY(i)<.65){
      assert.ok(a.fromBufferAttribute(normal,i).equals(b.fromBufferAttribute(skin.normal,i)))
    }
    // Measure the sharp folds on the original mesh edges. The broad
    // turn of the muscle dominates the mean at the coarsest level.
    const turn=(attr,j,k)=>a.fromBufferAttribute(attr,j).angleTo(b.fromBufferAttribute(attr,k))
    const p90=angles=>angles.sort((x,y)=>x-y)[Math.floor(.9*(angles.length-1))]
    const tone=j=>Math.sqrt(.21*color.getX(j)+.72*color.getY(j)+.07*color.getZ(j))
    const across=[]
    for(const [lo,hi] of [[-.552,-.383],[.19,.368]]){
      const raw=[],coated=[]
      for(let i=0;i<g.indices.length;i+=3)for(let k=0;k<3;k++){
        const j=g.indices[i+k],l=g.indices[i+(k+1)%3]
        p.fromBufferAttribute(position,j)
        if(p.x<lo||p.x>hi||p.y<.82||p.y>1.085||Math.abs(p.z)<.129)continue
        raw.push(turn(skin.normal,j,l))
        coated.push(turn(normal,j,l))
        // Compare neighbouring roots across the shoulder at the same height.
        if(p.x>.22&&p.x<.32&&p.y>.91&&Math.abs(p.z)>.168&&
          Math.abs(p.x-position.getX(l))>.003&&Math.abs(p.y-position.getY(l))<.016)
          across.push(Math.abs(tone(j)-tone(l)))
      }
      assert.ok(p90(coated)<.75*p90(raw),'sharp fold at level '+level+' near '+lo)
    }
    if(level<2)assert.ok(across.length>10&&p90(across)<.016,'shoulder pigment step')
    bare.dispose()
  }
})

// Ewa T. Mystkowska, Acta Theriologica 11 (5), 1966, table 4: means for
// males of 8 to 11 years. Skin, fur and lips add the stated margins.
test('the head has the proportions of measured skulls',t=>{
  const g=new Skin(0),p=new Vector3()
  buildHead(g)
  const end=g.regions.find(part=>part.name==='gland').start,rows=[]
  for(let i=0;i<end;i++)if(!((g.nape[i]??0)>.02))rows.push(p.fromArray(g.pos,3*i).applyMatrix4(local).clone())
  const near=(x,d=.006)=>rows.filter(q=>Math.abs(q.x-x)<d)
  const wide=(x,lo=-1,hi=1)=>2000*Math.max(...near(x).filter(q=>q.y>lo&&q.y<hi).map(q=>Math.abs(q.z)))
  const high=x=>1000*Math.max(...near(x).map(q=>q.y))
  const low=x=>1000*Math.min(...near(x).map(q=>q.y))
  const size={orbits:wide(.149),tubers:wide(.245),premaxilla:wide(.355),
    rostrum:high(.29)-1000*mouth(.29),chin:1000*mouth(.34)-low(.34),jaw:high(.1)-low(.1)}
  t.diagnostic(Object.entries(size).map(([k,v])=>k+' '+v.toFixed(0)).join(', ')+' mm')
  between(size.orbits,179.3+4,179.3+18,'breadth over the orbits')
  between(size.tubers,131.2+2,131.2+18,'breadth over the facial tubers')
  between(size.premaxilla,68.5+20,68.5+48,'breadth of the muzzle')
  between(size.rostrum,62.8+20,62.8+50,'height of the rostrum above the mouth')
  between(size.chin,26,58,'lower jaw and lip at the chin')
  // The ramus stands 154.3 mm high below the frontal bone.
  between(size.jaw,154.3+40,154.3+110,'depth at the angle of the jaw')
  // A blunt end: two centimetres behind the tip the muzzle keeps most of
  // the depth that it has at the corner of the chin.
  assert.ok(high(.405)-low(.405)>.7*(high(.35)-low(.35)),'pointed muzzle')
  // The line of the nose stays straight and lifts over the nostrils.
  const line=(high(.37)-high(.19))/180,sag=[.22,.25,.28,.31,.34].map(x=>high(x)-high(.19)-line*(1000*x-190))
  assert.ok(Math.max(...sag.map(Math.abs))<6,'nose line '+sag.map(v=>v.toFixed(1)))
})

test('coat and light cross from the cheek to the neck without a step',()=>{
  const sample=makeStagMotion({ground}),{geometry}=subject().levels[0].mesh
  const {position,normal,color,tuft,skinIndex,skinWeight}=geometry.attributes,index=geometry.index.array
  const p=new Vector3(),v=new Vector3(),sum=new Vector3()
  const zone=new Set(),collar=new Vector3(),key=i=>[0,1,2].map(k=>position.getComponent(i,k).toFixed(6)).join()
  const g=new Skin(0)
  buildBody(g)
  buildHead(g)
  const own=g.pos.length/3,range=name=>{
    const k=g.regions.findIndex(part=>part.name===name)
    return [g.regions[k].start,g.regions[k+1].start]
  }
  const neckSkin=range('neck'),faceSkin=range('face')
  for(let i=0;i<position.count;i++){
    if(tuft.getZ(i)||i<own&&!(i>=neckSkin[0]&&i<neckSkin[1]||i>=faceSkin[0]&&i<faceSkin[1]))continue
    p.fromBufferAttribute(position,i)
    collar.copy(p).applyMatrix4(local)
    // From behind the pale ring of the eye over the fold to 15 cm down the neck.
    if(p.x>.6&&p.y>1.33&&collar.x<.07)zone.add(i)
  }
  assert.ok(zone.size>1200,'zone '+zone.size)
  const turned=(i,skin,out)=>{
    out.setScalar(0)
    for(let k=0;k<4;k++)if(skinWeight.getComponent(i,k))
      out.addScaledVector(v.fromBufferAttribute(normal,i).transformDirection(skin[skinIndex.getComponent(i,k)]),skinWeight.getComponent(i,k))
    return out.normalize()
  }
  const luma=i=>Math.sqrt(.21*color.getX(i)+.72*color.getY(i)+.07*color.getZ(i))
  const copies=new Map()
  for(const time of [2.2,4.8,5.6]){
    const {skin}=sample(time),a=new Vector3(),b=new Vector3()
    let edges=0
    for(let i=0;i<index.length&&!tuft.getZ(index[i]);i+=3)for(let k=0;k<3;k++){
      const j=index[i+k],l=index[i+(k+1)%3]
      if(!zone.has(j)||!zone.has(l))continue
      const bone=skinIndex.getX(j)
      if(bone===EAR||bone===EAR+1||skinIndex.getX(l)===EAR||skinIndex.getX(l)===EAR+1)continue
      if(time===4.8){
        assert.ok(Math.abs(luma(j)-luma(l))<.13,'colour step '+[luma(j),luma(l),...p.fromBufferAttribute(position,j).applyMatrix4(local).toArray()].map(v=>v.toFixed(3)))
        assert.ok(turned(j,skin,a).dot(turned(l,skin,b))>.65,'crease '+[a.dot(b),skinIndex.getX(j),...p.fromBufferAttribute(position,j).applyMatrix4(local).toArray()].map(v=>v.toFixed(3)))
        // The chart is cut at the collar. Both copies light alike.
        for(const id of [j,l]){
          const first=copies.get(key(id))
          if(first==null)copies.set(key(id),id)
          else for(const attr of [normal,color])for(let d=0;d<3;d++)
            assert.ok(Math.abs(attr.getComponent(first,d)-attr.getComponent(id,d))<1e-6,'seam '+[first,id,attr.getComponent(first,d),attr.getComponent(id,d),skinIndex.getX(id)])
        }
      }
      edges++
    }
    assert.ok(edges>2000,'edges '+edges)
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

test('both nostrils turn into one closed face with consistent normals',()=>{
  const p=new Vector3(),u=new Vector3(),v=new Vector3(),n=new Vector3()
  const {skin}=makeStagMotion()(4.8),sum=new Vector3()
  for(let level=0;level<3;level++){
    const g=new Skin(level)
    buildHead(g)
    const end=g.regions.find(part=>part.name==='gland').start
    // The throat is folded in bind space and opens as the head rises.
    for(let i=0;i<end;i++){
      p.fromArray(g.pos,3*i)
      sum.setScalar(0)
      for(let k=0;k<4;k++)if(g.weights[4*i+k])sum.addScaledVector(v.copy(p).applyMatrix4(skin[g.bones[4*i+k]]),g.weights[4*i+k])
      sum.toArray(g.pos,3*i)
    }
    const geo=g.finish(),{position,normal}=geo.attributes
    const edges=new Set(),{indices}=g
    let count=0
    for(let i=0;i<indices.length&&indices[i]<end;i+=3){
      p.fromBufferAttribute(position,indices[i])
      u.fromBufferAttribute(position,indices[i+1]).sub(p)
      v.fromBufferAttribute(position,indices[i+2]).sub(p)
      n.crossVectors(u,v)
      for(let j=0;j<3;j++){
        const a=indices[i+j],b=indices[i+(j+1)%3]
        // The plug at the collar is only there while the head is alone.
        if(!(g.nape[a]>=g.nape[0]-1e-9))assert.ok(n.dot(p.fromBufferAttribute(normal,a))>0,'fold on face at '+a+', level '+level)
        if(!edges.delete(b*end+a)){
          assert.ok(!edges.has(a*end+b))
          edges.add(a*end+b)
        }
      }
      count++
    }
    assert.equal(edges.size,0)
    assert.equal(count,2*end-4)
    assert.equal(g.regions.filter(r=>r.name==='nostril').length,2)
    geo.dispose()
  }
})

test('the rump and lower jaw stay cream without a near-white band at any distance',()=>{
  const p=new Vector3()
  for(const {mesh} of subject().levels.slice(0,3)){
    const {position,tuft,skinIndex,color}=mesh.geometry.attributes
    const rump=[],chin=[]
    for(let i=0;i<position.count;i++){
      if(tuft.getZ(i))continue
      p.fromBufferAttribute(position,i)
      const light=.2126*color.getX(i)+.7152*color.getY(i)+.0722*color.getZ(i)
      if(p.x<-.628&&p.y>.819&&p.y<1.148&&Math.abs(p.z)<.146)rump.push(light)
      if(skinIndex.getX(i)!==HEAD)continue
      p.applyMatrix4(local)
      if(p.x>.3&&p.x<.4&&p.y<-.062)chin.push(light)
    }
    const p90=a=>a.sort((x,y)=>x-y)[Math.floor(.9*(a.length-1))]
    between(p90(rump),.29,.47,'rump')
    between(p90(chin),.42,.65,'chin')
  }
})

test('the nose pad is moist above and wet at the lower edge',()=>{
  const {mesh}=subject().levels[0],{position,skinIndex,coat,tuft}=mesh.geometry.attributes
  const p=new Vector3()
  let dry=0,wet=0
  for(let i=0;i<position.count;i++){
    if(tuft.getZ(i)||skinIndex.getX(i)!==HEAD||coat.getW(i)<.49)continue
    p.fromBufferAttribute(position,i).applyMatrix4(local)
    if(p.x<.39)continue
    if(p.y>.012&&coat.getZ(i)>.5){
      assert.ok(coat.getX(i)>.4&&coat.getX(i)<.6&&coat.getY(i)<.02,coat.getX(i)+' '+coat.getY(i))
      dry++
    }
    if(p.y<-.02&&coat.getY(i)>.28&&coat.getX(i)<.28)wet++
  }
  assert.ok(dry>40&&wet>40)
})

test('bare skin stops above the wings and the nasal walls turn inward into shadow',()=>{
  const q=new Vector3()
  for(const [level,{mesh}] of subject().levels.slice(0,3).entries()){
    const {position,coat,color}=mesh.geometry.attributes
    const g=new Skin(level)
    buildBody(g)
    buildHead(g)
    const first=g.regions.find(r=>r.name==='face').start
    const last=g.regions.find(r=>r.name==='gland').start
    let high=-1,centre=-1,pale=0
    for(let i=first;i<last;i++){
      q.fromBufferAttribute(position,i).applyMatrix4(local)
      if(q.x<.35)continue
      if(coat.getW(i)>.49){
        high=Math.max(high,q.y)
        if(Math.abs(q.z)<.006)centre=Math.max(centre,q.y)
      }
      if(q.x>.367&&q.y<-.062&&color.getX(i)>.42)pale++
    }
    between(high,.016,.034,'top of pad')
    if(level===0)between(high-centre,.003,.016,'dip above the nasal cleft')
    assert.ok(pale>0)
    for(const [j,region] of g.regions.entries())if(region.name==='nostril'){
      const end=g.regions[j+1].start
      let outer=0,light=0
      for(let i=region.start;i<end;i++){
        q.fromBufferAttribute(position,i).applyMatrix4(local)
        outer=Math.max(outer,Math.abs(q.z))
        light=Math.max(light,color.getX(i))
      }
      assert.ok(outer-Math.abs(q.z)>.009,'lateral recess')
      assert.ok(light>2*color.getX(end-1),'nasal wall and floor')
    }
  }
})

test('facial guard hairs turn at the forehead and rise above the bridge',()=>{
  const {geometry}=subject().levels[0].mesh
  const {position,normal,tuft,skinIndex}=geometry.attributes,index=geometry.index.array
  const p=new Vector3(),v=new Vector3(),n=new Vector3()
  let forehead=0,turn=0,brow=0,cheek=0,bridge=0,back=0,raised=0,short=0,long=0
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2]
    if(!tuft.getZ(a)||tuft.getY(a)||tuft.getY(b)||tuft.getY(c)!==1||skinIndex.getX(a)!==HEAD)continue
    p.fromBufferAttribute(position,a).lerp(v.fromBufferAttribute(position,b),.5).applyMatrix4(local)
    if(p.x<.04||p.y<-.073||p.x>.36||p.y>.106)continue
    v.fromBufferAttribute(position,c).applyMatrix4(local).sub(p)
    if(p.x>.209&&p.y>.027&&Math.abs(p.z)<.043){
      bridge++
      if(v.x<0)back++
      if(v.dot(n.fromBufferAttribute(normal,a).transformDirection(local))>.002)raised++
      if(v.length()<.009)short++
      if(v.length()>.012)long++
    }else if(p.y>.064&&p.x<.179&&Math.abs(p.z)<.05){
      forehead++
      if((p.x-.108)*v.z-(p.z+.005)*v.x>0)turn++
    }else if(eyeRadius(p)<1.9&&p.y>.023)brow++
    else if(p.y<-.008&&p.x<.208)cheek++
  }
  assert.ok(bridge>950&&forehead>650&&brow>600&&cheek>500)
  assert.ok(back>.94*bridge&&raised>.46*bridge&&turn>.64*forehead)
  assert.ok(short>.14*bridge&&long>.14*bridge)
})

test('the forehead and antler bases share a coat across their intersection',()=>{
  const g=new Skin(0)
  buildBody(g)
  buildHead(g)
  const {position,normal,uv,color}=subject().levels[0].mesh.geometry.attributes
  const face=[],stalk=[],hit=new Vector3(),ray=new Ray()
  // Keep the side of the poll visible above each eye in the close shot.
  for(const [k,{name,start}] of g.regions.entries()){
    if(name!=='face'&&name!=='pedicle')continue
    for(let i=0;i<g.indices.length;i+=3){
      const a=g.indices[i]
      if(a<start||a>=g.regions[k+1].start)continue
      const ids=g.indices.slice(i,i+3)
      const points=ids.map(j=>new Vector3().fromBufferAttribute(position,j).applyMatrix4(local))
      if(points.every(p=>p.x>.12||p.y<.008||Math.abs(p.z)<.035))continue
      const tri=new Triangle(...points)
      const sample=attr=>Triangle.getInterpolatedAttribute(attr,...ids,tri.getBarycoord(hit,new Vector3()),
        attr===uv?new Vector2():new Vector3())
      if(name==='face')face.push({tri,sample})
      else stalk.push({points,sample})
    }
  }
  const joins=[0,0]
  for(const {points,sample} of stalk)for(let i=0;i<3;i++){
    ray.origin.copy(points[i])
    ray.direction.subVectors(points[(i+1)%3],ray.origin)
    const length=ray.direction.length()
    ray.direction.normalize()
    for(const cheek of face){
      const {a,b,c}=cheek.tri
      if(!ray.intersectTriangle(a,b,c,false,hit)||hit.distanceTo(ray.origin)>length)continue
      if(hit.x<.05||hit.y<.025||Math.abs(hit.z)<.055)continue
      joins[hit.z>0?1:0]++
      assert.ok(sample(uv).distanceTo(cheek.sample(uv))<.003,'coat pattern breaks at stalk')
      assert.ok(sample(normal).normalize().dot(cheek.sample(normal).normalize())>.997,'stalk crease')
      assert.ok(sample(color).distanceTo(cheek.sample(color))<.025,'stalk pigment')
    }
  }
  assert.ok(joins.every(n=>n>10),'both antler bases sampled')
})

test('the preorbital groove is recessed into both cheeks and crossed by hair',()=>{
  const {geometry}=subject().levels[0].mesh
  const {position,tuft,skinIndex}=geometry.attributes,index=geometry.index.array
  const point=(v,i)=>v.fromBufferAttribute(position,i).applyMatrix4(local)
  const p=new Vector3(),u=new Vector3(),v=new Vector3()
  const g=new Skin(0),recess=[0,0],hairs=[0,0]
  buildBody(g)
  buildHead(g)
  const first=g.regions.find(r=>r.name==='face').start,end=g.regions.find(r=>r.name==='wing').start
  for(let i=first;i<end;i++){
    point(p,i)
    if(p.x<.19||p.x>.209||Math.abs(p.y-glandLine(p.x))>.00005)continue
    // The points above and below belong to the same facial section.
    point(u,i-1);point(v,i+1)
    const depth=Math.abs((u.z+v.z)/2)-Math.abs(p.z)
    between(depth,.0008,.0028,'fold depth')
    recess[Number(p.z>0)]++
  }
  for(let k=0;k<index.length;k+=3){
    const a=index[k],b=index[k+1],c=index[k+2]
    if(!tuft.getZ(a)||tuft.getY(a)||tuft.getY(b)||tuft.getY(c)!==1||skinIndex.getX(a)!==HEAD)continue
    point(p,a).lerp(point(u,b),.5)
    if(p.x<.183||p.x>.221||Math.abs(p.y-glandLine(p.x))>.008)continue
    point(v,c)
    if((p.y-glandLine(p.x))*(v.y-glandLine(v.x))<0)hairs[Number(p.z>0)]++
  }
  assert.ok(recess.every(n=>n>=3)&&hairs.every(n=>n>=6),'sections '+recess+', hairs '+hairs)
})

test('pupils stay level through the sip and turn, with a small glint in each eye',()=>{
  const g=new Skin(0)
  buildHead(g)
  const sample=makeStagMotion({ground}),axis=new Vector3(),p=new Vector3()
  let pupils=0,glints=0
  for(let i=0;i<g.regions.length;i++){
    const {name,start}=g.regions[i]
    if(name!=='pupil'&&name!=='glint')continue
    // Measure the longest chord on the actual mesh.
    const count=g.regions[i+1].start-start
    const ring=Array.from({length:count},(_,j)=>new Vector3().fromArray(g.pos,3*(start+j)))
    axis.setScalar(0)
    for(const a of ring)for(const b of ring)if(a.distanceToSquared(b)>axis.lengthSq())axis.subVectors(a,b)
    if(name==='glint'){
      assert.ok(axis.length()<.019/12)
      glints++
      continue
    }
    pupils++
    assert.ok(axis.length()>.019)
    const bone=g.bones[4*start]
    for(const t of [0,2.2,3.8,4.7,4.8,5.6,7.27,12.41]){
      const {matrix,skin}=sample(t,{gazePitch:.095,gazeYaw:-.082})
      p.copy(axis).transformDirection(skin[bone]).transformDirection(matrix)
      assert.ok(Math.abs(p.y)<.00001)
      const ys=ring.map(v=>p.copy(v).applyMatrix4(skin[bone]).applyMatrix4(matrix).y)
      assert.ok(axis.length()>2.8*(Math.max(...ys)-Math.min(...ys)))
    }
  }
  assert.equal(pupils,2)
  assert.equal(glints,2)
})

test('both corneas rise smoothly and the lids meet beyond the edge of each globe',()=>{
  const p=new Vector3(),slope=new Vector3(),v=new Vector3()
  for(const [level,{mesh}] of subject().levels.slice(0,3).entries()){
    const {position,normal,skinIndex,skinWeight,uv,coat,tuft}=mesh.geometry.attributes
    const g=new Skin(level)
    buildBody(g)
    buildHead(g)
    // Each lower lid follows the pupil. The upper lid follows the lower fold.
    const rims=g.regions.filter(({name},j)=>name==='rim'&&['pupil','lid'].includes(g.regions[j-1].name))
    assert.ok(rims.length===4)
    for(let i=0;i<2;i++){
      const side=i?1:-1,c=eye(side),frame=eyeFrame(side)
      const corner=rims.slice(2*i,2*i+2).map(({start})=>{
        assert.ok(skinIndex.getX(start)===HEAD&&skinWeight.getX(start)===1,'corner moves during blink')
        assert.ok(coat.getX(start)>.9,'reflective lid corner')
        if(level===0){
          // Pinning the entire first span traps a sliver of sky under the lashes.
          const lid=skinIndex.getX(start+1)-LID-2*i
          assert.ok((lid===0||lid===1)&&skinWeight.getX(start+1)>0,'rigid lid fold')
        }
        return new Vector3().fromBufferAttribute(position,start).sub(c)
      })
      let apex=0,edge=0,wet=0
      for(let j=0;j<position.count;j++){
        if(tuft.getZ(j))continue
        const bone=skinIndex.getX(j)
        if(bone===LID+2*i+1&&coat.getX(j)<.2){
          // A reflective end to the closed fold reads as a spike.
          assert.ok(p.fromBufferAttribute(position,j).sub(c).dot(frame.u)>-.0236,'wet corner')
          wet++
        }
        if(bone!==IRIS+i)continue
        p.fromBufferAttribute(position,j).sub(c)
        const x=p.dot(frame.u),y=p.dot(frame.v),z=p.dot(frame.n)
        assert.ok(Math.hypot(x-.019*uv.getX(j),y-.019*uv.getY(j))<1e-6)
        const r=Math.hypot(x,y)
        if(r<.0001)apex=z
        if(r>.019)edge=Math.max(edge,p.length())
        // The dome normal is never pinched along either pupil axis.
        slope.fromBufferAttribute(normal,j)
        v.copy(p).addScaledVector(frame.n,-z)
        assert.ok(slope.dot(frame.n)>0&&slope.dot(v)>-1e-7)
        assert.ok(Math.abs(slope.dot(frame.u)*y-slope.dot(frame.v)*x)<1e-6)
      }
      between(apex-edge,.00035,.00073,'corneal rise')
      assert.ok(corner[0].distanceTo(corner[1])<1e-6,'open lid corner')
      between(-corner[0].dot(frame.u)-edge,.0004,.0012,'lid overlap')
      if(level<2)assert.ok(wet>24)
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

test('raised neck carries the poll forward over a deep brisket',t=>{
  const stag=subject(),{mesh}=stag.levels[0]
  stag.setLevel(0)
  const {position,tuft,skinIndex}=mesh.geometry.attributes
  const a=new Vector3(),p=new Vector3(),base=new Vector3(),tip=new Vector3(),crest=new Vector3()
  const [x0,y0,x1,y1]=neck[0]
  let withers=0,nose=0,front=0
  const keel=[]
  for(let i=0;i<position.count;i++){
    if(tuft.getZ(i))continue
    p.fromBufferAttribute(position,i)
    if(p.x>.23&&p.x<.445&&Math.abs(p.z)<.024&&p.y>position.getY(withers))withers=i
    if(p.x>.54&&p.y<1.04&&Math.abs(p.z)<.001)keel.push(i)
    if(skinIndex.getX(i)===HEAD&&p.applyMatrix4(local).x>front){
      front=p.x
      nose=i
    }
  }
  for(const time of [4.8,5.6,6.1,7.27]){
    const pose=stag.drinking(time)
    const point=(v,i)=>mesh.applyBoneTransform(i,v.fromBufferAttribute(position,i)).applyMatrix4(pose.matrix)
    point(crest,withers)
    point(tip,nose)
    base.set((x0+x1)/2,(y0+y1)/2,0).applyMatrix4(pose.skin[0]).applyMatrix4(pose.matrix)
    a.subVectors(pose.head,base)
    const degrees=Math.atan2(a.y,Math.hypot(a.x,a.z))*180/Math.PI
    between(degrees,40,50,'base to poll')
    between(a.length(),.665,.72,'neck axis')
    between(crest.y,1.30,1.33,'standing height')
    between(tip.distanceTo(crest),.94,1.03,'pad to withers')
    if(time===4.8){
      let brisket=0
      for(const i of keel)if(point(p,i).y<.7)brisket=Math.max(brisket,p.x)
      between(brisket,.836,.895,'anterior edge at elbow height')
      t.diagnostic('Neck '+degrees.toFixed(1)+' degrees, withers '+crest.y.toFixed(3)+
        ' m, nose to withers '+tip.distanceTo(crest).toFixed(3)+' m')
    }
  }
})

test('the skin passes over the withers without a notch as the neck turns',()=>{
  const stag=subject(),p=new Vector3()
  for(let level=0;level<3;level++){
    const g=new Skin(level),{mesh}=stag.levels[level]
    buildBody(g)
    const {position}=mesh.geometry.attributes,crest=[]
    const end=g.regions.find(row=>row.name==='tail').start
    for(let i=0;i<end;i++){
      p.fromBufferAttribute(position,i)
      if(p.x>.186&&p.x<.562&&p.y>1.17&&Math.abs(p.z)<.007)crest.push(i)
    }
    assert.ok(crest.length>=7)
    stag.setLevel(level)
    for(const seconds of [2.2,3.8,4.03,4.13,4.8,5.6,14]){
      stag.drinking(seconds)
      const ys=crest.map(i=>mesh.applyBoneTransform(i,p.fromBufferAttribute(position,i)).y)
      // Depth below the lower of the crests on either side. A single
      // round shoulder may slope in either direction during the lift.
      for(let i=1;i<ys.length-1;i++){
        const saddle=Math.min(Math.max(...ys.slice(0,i)),Math.max(...ys.slice(i+1)))-ys[i]
        assert.ok(saddle<(seconds>=4.8?.003:.006),'level '+level+' at '+seconds)
      }
    }
  }
  stag.setLevel(0)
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
    assert.ok(stag.drinking(t,controls)===pose)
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
  assert.ok(isDeepStrictEqual(state(5.4),flight))
  assert.ok(isDeepStrictEqual(state(4.14),first))
  assert.ok(state(6.55)[3]>.99)
  assert.equal(state(11.13)[4],0)
  for(const key of [0,5.116,15.5,2.1,10.063,1.48])state(key)
  assert.ok(isDeepStrictEqual(state(4.14),first))
  const rest=state(5)
  const ear=state(5,{leftEar:.21}),look=state(5,{gazePitch:-.11,gazeYaw:.084})
  assert.notDeepEqual(ear[1][EAR],rest[1][EAR])
  assert.deepEqual(ear[1][EAR+1],rest[1][EAR+1])
  assert.deepEqual(look[1][HEAD],rest[1][HEAD])
  assert.notDeepEqual(look[1][EYE],rest[1][EYE])
  assert.notDeepEqual(state(5,{headYaw:-.31})[1][HEAD],rest[1][HEAD])
  assert.ok(isDeepStrictEqual(state(-1),state(0)))
  assert.ok(isDeepStrictEqual(state(90),state(drinkingDuration)))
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
  assert.ok(stag.levels[0].triangles+peak*water.geometry.index.count/3<130000)
})

test('three bounded skins, filtered coat and unchanged herd fallback',t=>{
  const budget=[[55000,129600,11800000],[18000,22500,1620000],[5200,6700,400000]]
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
      assert.ok(mesh.geometry===far.parts[0].geo)
      assert.ok(mesh.material!==far.parts[0].mat)
      continue
    }
    assert.ok(mesh.material===material)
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

describe('forest stream',()=>{
  let shot,stand
  before(()=>{
    const raw=gunzipSync(readFileSync(new URL('../example/stag-beech.bin',import.meta.url)))
    stand=unpackWood(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))
    shot=makeShot()
  })
  after(()=>shot?.dispose())

  test('mist fades at the waterline and both air gradients use screen coordinates',()=>{
    const {scene}=shot
    const layer=scene.children.find(o=>o.name.includes('mist')).material
    assert.ok(layer.transparent&&layer.depthTest&&!layer.depthWrite)
    let feather=0
    layer.opacityNode.traverse(n=>{
      if(n.method==='smoothstep'&&n.cNode===positionWorld.y&&n.aNode.value===waterHeight)
        feather=n.bNode.value-waterHeight
    })
    between(feather,.08,.2,'mist fade in metres')
    for(const gradient of [scene.backgroundNode,scene.fogNode]){
      let screen=false
      gradient.traverse(n=>{if(n===screenCoordinate)screen=true})
      assert.ok(screen,'missing screen-space dither')
    }
  })

  test('the water follows the bank and the track stays clear',()=>{
    const {scene,stag}=shot
    const bank=scene.getObjectByName('Forest bank').geometry
    const terrain={positions:bank.attributes.position.array,indices:bank.index.array}
    const at=(x,z)=>heightAt(terrain,x,z)
    const {position,current}=scene.getObjectByName('River').geometry.attributes
    let fastest=0,wake=0
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),z=position.getZ(i)
      assert.ok(Math.abs(position.getY(i)-waterHeight)<1e-6)
      assert.ok(current.getZ(i)>=0&&Math.abs(at(x,z)+current.getZ(i)-waterHeight)<.00001)
      fastest=Math.max(fastest,current.getY(i))
      wake=Math.max(wake,current.getW(i))
    }
    assert.ok(fastest>.1&&wake>0,'flow splits around exposed stones')
    assert.ok(scene.backgroundNode&&scene.fogNode&&scene.children.some(o=>o.name.includes('mist')&&o.count>0))
    const m=new Matrix4(),v=new Vector3()
    function checkRoot(x,y,z) {
      const h=at(x,z)
      assert.ok(y<=h+.00001&&y>h-.05,'root at the bank')
      assert.ok(trail(x,z)>.31,'open track')
    }
    const plants=scene.getObjectByName('Grasses and reeds')
    assert.ok(plants.children.length)
    for(const plant of plants.children){
      assert.ok(plant.isInstancedMesh&&plant.count>0)
      for(let i=0;i<plant.count;i++){
        plant.getMatrixAt(i,m)
        v.setFromMatrixPosition(m)
        checkRoot(v.x,v.y,v.z)
      }
    }
    for(const {tree,at:root,turn,scale,tall} of shot.sites){
      checkRoot(...root)
      const {packets:p,count}=stand.models[tree]
      assert.ok(stand.models[tree].kind==='beech'&&count>0)
      m.makeRotationY(turn).scale(v.set(scale,scale*tall,scale)).setPosition(...root)
      for(let i=0;i<count;i++){
        if(p[12*i+1]*scale*tall>2)continue
        v.fromArray(p,12*i).applyMatrix4(m)
        assert.ok(v.y>at(v.x,v.z),'shoots clear the bank')
      }
    }
    const rocks=scene.getObjectByName('Washed granite').geometry.attributes.position
    for(let i=0;i<rocks.count;i++){
      const x=rocks.getX(i),z=rocks.getZ(i)
      assert.ok(trail(x,z)>.31&&rocks.getY(i)>=at(x,z)-.00001,'stone clear of hooves and soil')
    }
    const t=stag.drinking(4.1).seconds,ring=sipImpacts(stag)
    assert.ok(stag.pose.seconds===t&&ring.count>6)
    let drops=0,sips=0
    for(let i=0;i<ring.count;i++){
      const j=i*4,x=ring.data[j],z=ring.data[j+1],time=ring.data[j+2]
      assert.ok(at(x,z)<waterHeight)
      if(time<0)continue
      if(time>3.25){drops++;continue}
      const lip=stag.drinking(time).muzzle
      assert.ok(lip.y<=waterHeight+.00001&&Math.hypot(lip.x-x,lip.z-z)<.0001)
      sips++
    }
    assert.ok(sips>=4&&drops===6,'sip waves and six drops survive a seek')
  })

  test('both tree passes share the same beech forms and shoot variants',()=>{
    const raw=gunzipSync(readFileSync(new URL('../example/stag-shoots.bin',import.meta.url)))
    const {pictures,bark,cork}=unpack(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))
    const {chart,models}=stand
    assert.ok(new Set(shot.sites.map(s=>s.tree)).size===models.length&&models.length===10)
    assert.ok(pictures.width>chart.width&&pictures.frames.length===chart.frames.length)
    for(const a of [pictures,chart]){
      assert.ok(a.cover.length===a.width*a.height*4)
      assert.ok(a.frames.every(Number.isFinite)&&a.skew.every(Number.isFinite))
    }
    assert.ok(pictures.normal.length===pictures.cover.length)
    for(const a of [bark,cork])assert.ok(a.surface.length===a.colour.length&&a.colour.length>0)
    for(const t of models){
      assert.ok(t.packets.length===12*t.count&&t.sky.length===t.count)
      assert.ok(t.shoots.data===models[0].shoots.data&&t.volume.data.length>0)
      for(const w of new Set(t.wood.slice(2))){
        const n=w.position.length/3
        assert.ok(w.index.every(i=>i<n)&&w.index.length%3===0)
        assert.ok(w.uv.length===2*n&&w.normal.length===3*n&&w.graft.length===3*n&&w.bough.length===4*n)
      }
    }
  })

  test('the opening rehearses all film levels with the chin drops present',()=>{
    let levels=0
    const drops=shot.scene.getObjectByName('Muzzle drops')
    rehearse(shot,{render(scene,camera){
      assert.ok(scene===shot.scene&&camera===shot.camera)
      assert.ok(drops.visible&&drops.count>0)
      levels|=1<<shot.stag.level
    }})
    assert.ok(levels===7)
  })

  test('the film keeps the eye, the muzzle and the antler base in every frame',()=>{
    const camera=new PerspectiveCamera(30,16/9,.03,50),p=new Vector3()
    const marks=[eye(1),face(.42,-.02),face(.05,.1,.05)]
    for(let i=0;i<frames;i+=10){
      const {x,y,z,tx,ty,tz,fov,seconds}=filmAt(i),pose=shot.stag.drinking(seconds)
      camera.position.set(x,y,z)
      camera.fov=fov
      camera.updateProjectionMatrix()
      camera.lookAt(tx,ty,tz)
      camera.updateMatrixWorld()
      for(const mark of marks){
        p.copy(mark).applyMatrix4(pose.skin[HEAD]).applyMatrix4(pose.matrix).project(camera)
        assert.ok(Math.abs(p.x)<.9&&Math.abs(p.y)<.94,'mark leaves frame '+i)
      }
      const distance=Math.hypot(x-tx,y-ty,z-tz)
      assert.ok(2*distance*Math.tan(fov*Math.PI/360)>.6,'too close at '+i)
    }
  })

  test('the last film frame leads into the first without a step in the pose',()=>{
    const bones=i=>{
      compose(shot,i)
      return shot.stag.levels[0].mesh.skeleton.bones.map(bone=>bone.matrixWorld.toArray())
    }
    const end=bones(frames-1),start=bones(0)
    assert.ok(closing(frames/2).share===0&&closing(frames-1).share>.999)
    assert.ok(Math.abs(closing(frames).seconds-filmAt(0).seconds)<1e-9)
    assert.ok(end.every((m,j)=>m.every((v,k)=>Math.abs(v-start[j][k])<.0005)))
  })

  test('the nine reference views have clear lines from the camera to the stag',()=>{
    shot.resize(2560,1344,1440)
    assert.ok(photos.length===9)
    for(const [seconds,metres,angle,light] of photos){
      shot.lighting(light)
      shot.frame(seconds,metres,angle)
      const eye=shot.camera.position,{muzzle,head,paws}=shot.stag.pose
      assert.ok(shot.stag.pose.seconds===seconds)
      for(const {tree,at:[x,,z],scale} of shot.sites){
        const radius=.7*stand.models[tree].diameter*scale
        for(const target of [muzzle,head,...paws.map(p=>p.position)]){
          const dx=target.x-eye.x,dz=target.z-eye.z
          const t=((x-eye.x)*dx+(z-eye.z)*dz)/(dx*dx+dz*dz)
          if(t>0&&t<1)assert.ok(Math.hypot(x-eye.x-dx*t,z-eye.z-dz*t)>radius+.3)
        }
      }
    }
  })

  test('the drinking patch records both toes at each planted hoof and fades at the edges',()=>{
    const {paws}=shot.stag.drinking(0)
    const map=hoofMarks(paws),{width:w,height:h,data}=map.image
    for(const {position:{x,z}} of paws){
      const u=Math.floor((x/3.2+.5)*w)
      const depth=d=>128-data[4*(u+w*Math.floor(((z+d)/1.6+.5)*h))+1]
      assert.ok(Math.min(depth(-.017),depth(.017))>depth(0),'two impressions with a ridge between')
    }
    for(let i=0;i<w;i++)assert.ok(!data[4*i]&&!data[4*(i+w*(h-1))])
    for(let j=0;j<h;j++)assert.ok(!data[4*j*w]&&!data[4*((j+1)*w-1)])
    map.dispose()
  })

  test('the full set of coarse tree instances and the bank vegetation fit their budgets',()=>{
    let grass=0,wood=0
    for(const mesh of shot.scene.getObjectByName('Grasses and reeds').children){
      const {index,attributes}=mesh.geometry
      grass+=(index??attributes.position).count/3*mesh.instanceMatrix.count
    }
    for(const {tree} of shot.sites){
      const t=stand.models[tree]
      // Count all slots, including padding to the next WeedsJS batch.
      const keep=Math.min(t.count,Math.max(40,t.count/8))
      const batch=[16,40,80,160,213,320,400,640,922,1280].find(n=>n>=keep)
      wood+=t.wood[3].index.length/3+2*batch
    }
    between(grass,1,88940,'grass and reeds')
    between(wood,1,105884,'coarse beeches')
  })

  test('the river study holds the muzzle at 2.5 m and the whole rack at 5 and 8 m',()=>{
    const v=new Vector3()
    const tips=[...rack(-1),...rack(1)].map(line=>new Vector3().fromArray(line.at(-1)))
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
  })

  test('scrubbing restores the visible grass without losing shadow casters',()=>{
    const items=shot.scene.getObjectByName('Grasses and reeds').children
    shot.resize(1920,1080)
    shot.frame(2.2,2.5,42)
    let culled=0
    const samples=items.map(o=>{
      if(o.castShadow)assert.ok(o.count===o.instanceMatrix.count)
      culled+=(o.instanceMatrix.count-o.count)*(o.geometry.index??o.geometry.attributes.position).count/3
      return {count:o.count,transforms:o.instanceMatrix.array.slice(0,16*o.count),
        colors:o.instanceColor.array.slice(0,3*o.count)}
    })
    assert.ok(culled>0)
    shot.frame(14,8,-46)
    assert.ok(items.some((o,i)=>o.count!==samples[i].count))
    shot.frame(2.2,2.5,42)
    items.forEach((o,i)=>{
      const a=samples[i]
      assert.ok(o.count===a.count)
      assert.ok(a.transforms.every((v,k)=>v===o.instanceMatrix.array[k]))
      assert.ok(a.colors.every((v,k)=>v===o.instanceColor.array[k]))
    })
  })
})
