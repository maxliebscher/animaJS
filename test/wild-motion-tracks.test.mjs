import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Quaternion} from 'three'
import {buildFrog} from '../tools/frogs.mjs'
import {buildLitter} from '../tools/litter.mjs'
import {makeLitter} from '../src/litter.js'
import {advance,peristalsis} from '../src/litter-tracks.js'
import {buildGastropod} from '../tools/gastropods.mjs'
import {makeGastropod} from '../src/gastropods.js'
import {buildSalamander} from '../tools/salamanders.mjs'
import {buildTwilight} from '../tools/twilight.mjs'
import {makeFrog} from '../src/frogs.js'
import {makeSalamander} from '../src/salamanders.js'
import {makeTwilight} from '../src/twilight.js'
import {makeFrame,orient,offset,makeSurface} from '../src/frame.js'

const point=a=>new Vector3().fromArray(a)
function rigid(build,key){
  const m=build(key,true)
  return {...m,key,parts:m.root.children.map(g=>({part:g.name,pivot:g.position.clone()}))}
}
function worldPoint(p,joint,local=new Vector3()){
  const frame=orient(makeFrame(),p.up,p.forward,p.bank,p.pitch)
  frame.position.copy(p.position)
  const {x,y,z}=local.applyMatrix4(p.transforms[joint])
  return offset(new Vector3(),frame,x,y,z)
}

test('the frog pushes off the hind toes and catches the landing on articulated palms',()=>{
  for(const key of ['common-frog','tree-frog','marsh-frog']){
    const model=rigid(buildFrog,key),pose=makeFrog({model,ground:makeSurface()})
    const size=model.span/.084
    for(const side of ['left','right']){
      const hand='palm-'+side,foot='hindfoot-'+side
      const tip=new Vector3(.03687,-.00325,side==='left'?-.00693:.00693).multiplyScalar(size)
      let previous=null,launch=null,catchAt=0
      for(let i=0;i<=200;i++){
        const p=pose({seconds:0,hopPhase:i/200})
        for(const [a,b] of [['fore-','radius-'],['radius-','palm-'],['hind-','shank-'],['shank-','hindfoot-']]){
          const local=point(model.anchors[b+side]).sub(point(model.anchors[a+side]))
          assert.ok(worldPoint(p,a+side,local).distanceTo(worldPoint(p,b+side))<1e-8)
        }
        const rot=new Quaternion().setFromRotationMatrix(p.transforms[foot])
        if(previous)assert.ok(previous.angleTo(rot)<.18,key+' foot flipped at '+i)
        previous=rot
        const toe=worldPoint(p,foot,tip.clone())
        launch??=toe
        if(i<21)assert.ok(toe.distanceTo(launch)<.00015*size,key+' sliding launch')
        if(i===109)assert.ok(toe.y>.009*size,key+' toe in air')
        if(i>145&&!catchAt&&worldPoint(p,hand).y<.0026*size){
          catchAt=i
          assert.ok(toe.y>.0023*size,key+' landed on hind limbs first')
        }
      }
      assert.ok(catchAt>170&&catchAt<200)
    }
  }
})

test('the salamander keeps support on curved ground and lets the tail follow the trunk',()=>{
  for(const key of ['fire-salamander','alpine-salamander']){
    const model=rigid(buildSalamander,key),a=model.anchors
    const ground=makeSurface({height:(x,z)=>.0014*Math.cos(44*x+23*z)})
    const fn=makeSalamander({model,ground})
    const last={},period=key==='fire-salamander'?5.7:6.4
    let level=0,reverse=0,planted=false,contacts=0
    for(let i=0;i<600;i++){
      const p=fn({seconds:i*period/600})
      const {head,tail,tip}=p.transforms
      assert.ok(point(a.tip).sub(point(a.tail)).applyMatrix4(tail).distanceTo(new Vector3().setFromMatrixPosition(tip))<1e-8)
      if(head.elements[2]*tail.elements[2]<0)reverse++
      for(const id of ['foreRight','foreLeft','hindLeft','hindRight']){
        const toe=worldPoint(p,id,point(a[id+'Toe']).sub(point(a[id])))
        const rest=last[id]&&toe.distanceTo(last[id])<1e-10
        if(rest)level++
        if(id==='foreRight'){
          if(rest&&!planted)contacts++
          planted=rest
        }
        last[id]=toe
      }
    }
    assert.ok(reverse>250&&level>1490&&contacts===4)
  }
})

test('the bat opens on the power stroke and shortens its span on recovery at both LODs',()=>{
  const key='common-pipistrelle'
  for(const far of [false,true]){
    const model={...buildTwilight(key,far),key},sample=makeTwilight({model})
    let open=0,fold=1,high=0,low=0,last
    for(let i=0;i<75;i++){
      const {skin}=sample({seconds:i/540,bank:0,pitch:0})
      const tips=[]
      for(let j=0;j<2;j++){
        const start=j?9:4
        for(let n=1;n<4;n++){
          const joint=point(model.anchors.arms[j][n])
          const a=joint.clone().applyMatrix4(skin[start+n])
          assert.ok(a.distanceTo(joint.applyMatrix4(skin[start+n-1]))<1e-8)
        }
        tips.push(new Vector3(.0011,0,j?.112:-.112).applyMatrix4(skin[start+3]))
      }
      const span=tips[1].z-tips[0].z
      if(i<32)open=Math.max(open,span)
      if(i>31&&i<61)fold=Math.min(fold,span)
      high=Math.max(high,tips[0].y)
      low=Math.min(low,tips[0].y)
      assert.ok(Math.abs(tips[0].y-tips[1].y)<1e-7)
      if(last)assert.ok(last.distanceTo(tips[0])<.012)
      last=tips[0]
    }
    assert.ok(open>.207&&fold/open<.71&&high>.045&&low<-.028)
  }
})

test('snail eyestalks emerge separately, slug widens after shortening and the spine stays ordered',()=>{
  for(const key of ['roman-snail','red-slug']){
    const model={...buildGastropod(key,true),key},a=model.anchors
    const f=makeGastropod({model}),n=a.spine.length
    const stalks=alarm=>f({seconds:0,alarm}).skin.slice(n+1).map(m=>Math.cbrt(m.determinant()))
    if(key==='roman-snail'){
      const early=stalks(.75),late=stalks(.54)
      assert.ok(early[0]>.62&&early[1]<.127&&early[2]<.127)
      assert.ok(late[0]>late[1]&&late[1]>late[2]&&late[2]>late[3])
    }
    const size=[]
    for(let i=0;i<=200;i++){
      const p=f({seconds:0,alarm:i/200})
      const positions=a.spine.map((x,j)=>new Vector3(x,0,0).applyMatrix4(p.skin[j]).x)
      assert.ok(positions.every((x,j)=>!j||x>positions[j-1]),key+' rings stay in order')
      size.push([positions.at(-1)-positions[0],p.skin[7].elements[10]])
      for(const m of p.skin)assert.ok(Number.isFinite(m.determinant())&&m.determinant()>0)
    }
    if(key==='red-slug'){
      assert.ok(size[200][0]<.825*size[0][0]&&size[200][1]>1.21*size[0][1])
      assert.ok(size[142][0]<.846*size[0][0]&&size[142][1]<size[200][1]-.06)
    }
  }
})

test('the peristaltic wave reaches the tail after the head and thickens each resting section',()=>{
  const keys=new Float64Array(7),along=new Float64Array(25),body=[],speeds=[[],[]]
  const last=[0,0]
  for(let i=0;i<=320;i++){
    const u=i/320
    peristalsis(u,keys,along)
    for(let n=0;n<24;n++){
      const length=along[n+1]-along[n]
      assert.ok(length>.026&&length<.051,'local stretch '+24*length)
    }
    for(const j of [0,1]){
      const x=advance*u+along[24*j]
      if(i)speeds[j].push((x-last[j])*320)
      last[j]=x
    }
    body.push(along[24]-along[0])
  }
  assert.ok(Math.max(...body)-Math.min(...body)>.08)
  const [tail,head]=speeds
  assert.ok(Math.max(...tail.slice(76,190))>.4&&Math.max(...tail.slice(4,51))<.041)
  assert.ok(Math.max(...head.slice(173,291))>.31&&Math.min(...head.slice(88,146))<.064)
  assert.ok(Math.abs(body[0]-body.at(-1))<1e-8)
})

test('the glow-worm finishes each pass without reversing, opening the plates or losing the antennae',()=>{
  const key='glow-worm',m=buildLitter(key,true)
  const parts=m.root.children.map(g=>({part:g.name,pivot:g.position.clone(),copies:g.userData.copies??1}))
  const sample=makeLitter({model:{...m,key,parts},ground:makeSurface()})
  const v=new Vector3(),w=new Vector3()
  for(let lap=-1;lap<8;lap++){
    const a=sample({seconds:15.8*lap-1e-6}),x=a.position.clone(),e=a.forward.clone()
    const b=sample({seconds:15.8*lap+1e-6})
    assert.ok(x.distanceTo(b.position)<1e-7&&e.dot(b.forward)>.99999)
  }
  const u=new Vector3(),prev=new Vector3()
  for(let i=0;i<960;i++){
    const p=sample({seconds:i/60}),a=p.transforms
    if(i)assert.ok(prev.distanceTo(p.position)<.00025)
    prev.copy(p.position)
    for(let n=1;n<9;n++){
      u.set(-.00104,0,0).applyMatrix4(a.rings[n-1])
      w.set(.00104,0,0).applyMatrix4(a.rings[n])
      assert.ok(u.distanceTo(w)<1e-8)
    }
    for(let j=0;j<2;j++){
      v.setFromMatrixPosition(a.antennae[j])
      w.fromArray(m.anchors['antenna'+j]).sub(parts.find(q=>q.part==='head').pivot).applyMatrix4(a.head)
      assert.ok(v.distanceTo(w)<1e-8)
    }
  }
})
