import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Mesh,Raycaster,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {animalPackFiles,animalSpecies,makeAnimalMotion,makeSurface} from '../src/index.js'
import {insectLibrary} from '../src/catalog.js'
import {addHarness,disposeHarness,harnessKeys,harnessSets} from '../src/harness.js'

const read=async file=>{
  const b=await readFile(new URL('../assets/'+file,import.meta.url))
  return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
}
const models=new Map()
for(const pack of ['equines','paddock']) {
  const {near,far}=animalPackFiles(pack)
  for(const [key,model] of insectLibrary(await read(near),await read(far))) models.set(key,model)
}
const dressed=new Map(harnessKeys.map(key=>[key,addHarness(models.get(key))]))
const levels=model=>[model,model.distant]
/** Positions of the straps in a pose. */
function posed(model,bare,pose) {
  const {position,skinIndex,skinWeight}=model.parts[0].geo.attributes,out=[]
  for(let i=bare.parts[0].geo.attributes.position.count;i<position.count;i++) {
    const p=new Vector3().fromBufferAttribute(position,i),q=new Vector3(),v=new Vector3()
    for(let k=0;k<4;k++) q.addScaledVector(v.copy(p).applyMatrix4(pose.skin[skinIndex.getComponent(i,k)]),skinWeight.getComponent(i,k))
    out.push([p,q])
  }
  return out
}

test('every listed equid wears the full harness in one draw at both distances',()=>{
  for(const key of harnessKeys) {
    const bare=models.get(key),model=dressed.get(key)
    assert.equal(animalSpecies[key].motion,'hoof')
    for(const [i,lod] of levels(model).entries()) {
      const before=levels(bare)[i],{geo,mat,triangles}=lod.parts[0],a=geo.attributes,count=a.position.count
      assert.equal(lod.parts.length,before.parts.length)
      assert.equal(mat,before.parts[0].mat)
      assert.equal(triangles,geo.index.count/3)
      assert.ok(triangles>before.parts[0].triangles&&triangles-before.parts[0].triangles<(i?2400:7200),key+' '+triangles)
      assert.ok(count<65536)
      assert.ok(geo.index.array.every(k=>k<count))
      for(const {array} of Object.values(a)) assert.ok(array.every(Number.isFinite),key)
      for(let k=before.parts[0].geo.attributes.position.count;k<count;k++) {
        const w=[0,1,2,3].map(j=>a.skinWeight.getComponent(k,j))
        assert.ok(Math.abs(w.reduce((s,x)=>s+x)-1)<1e-5,key+' weights')
        assert.ok([0,1,2,3].every(j=>a.skinIndex.getComponent(k,j)<model.anchors.skin))
        assert.ok(Math.abs(Math.hypot(a.normal.getX(k),a.normal.getY(k),a.normal.getZ(k))-1)<1e-4,key+' normals')
      }
    }
  }
})

test('the bare model stays as it was',()=>{
  const bare=models.get('pony'),geo=bare.parts[0].geo,count=geo.attributes.position.count
  const copy=addHarness(bare,{set:'halter'})
  assert.notEqual(copy,bare)
  assert.equal(bare.parts[0].geo,geo)
  assert.equal(geo.attributes.position.count,count)
  let released=0
  geo.addEventListener('dispose',()=>released++)
  disposeHarness(copy)
  assert.equal(released,0)
})

test('left and right tack match and the straps lie close to the coat',()=>{
  const {position}=dressed.get('horse').parts[0].geo.attributes,bare=models.get('horse').parts[0].geo.attributes.position
  let left=0,right=0
  for(let i=bare.count;i<position.count;i++) {left=Math.min(left,position.getZ(i));right=Math.max(right,position.getZ(i))}
  assert.ok(Math.abs(left+right)<.02)
  // A girth alone, against the nearest point of the body.
  const girth=addHarness(models.get('horse'),{set:['girth']}).parts[0].geo.attributes.position
  for(let i=bare.count;i<girth.count;i+=7) {
    let d=Infinity
    for(let k=0;k<bare.count;k++) d=Math.min(d,Math.hypot(girth.getX(i)-bare.getX(k),girth.getY(i)-bare.getY(k),girth.getZ(i)-bare.getZ(k)))
    assert.ok(d<.06,'gap '+d)
  }
})

test('reins to a low hold lie over the croup',()=>{
  for(const key of ['horse','draft-horse']) {
    const bare=models.get(key),geo=bare.parts[0].geo,body=new Mesh(geo),{position}=addHarness(bare,{set:['reins'],reinEnd:[-2.2,.2,.1]}).parts[0].geo.attributes
    const down=new Raycaster(),from=new Vector3(),to=new Vector3(0,-1,0)
    let checked=0
    for(let i=geo.attributes.position.count;i<position.count;i++) {
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
      if(x>-.1||x<-.75) continue
      down.set(from.set(x,3,z),to)
      const [hit]=down.intersectObject(body)
      if(hit) {checked++;assert.ok(y>hit.point.y-.001,`${key}: rein ${((hit.point.y-y)*1000).toFixed(1)} mm below the coat at ${x.toFixed(2)}`)}
    }
    assert.ok(checked>20,key)
  }
})
test('straps keep their width through every gait',()=>{
  const ground=makeSurface()
  for(const key of ['horse','pony','mule']) for(const activity of ['idle','walk','trot','gallop']) {
    const bare=models.get(key),model=dressed.get(key),H=model.anchors.height,sample=makeAnimalMotion({model,ground,activity})
    for(const seconds of [.2,.9,1.7]) for(const [i,lod] of levels(model).entries()) {
      const points=posed(lod,levels(bare)[i],sample({seconds}))
      // Neighbours on a strap: the two sides of each row.
      for(let k=0;k+1<points.length;k+=2) {
        const rest=points[k][0].distanceTo(points[k+1][0]),now=points[k][1].distanceTo(points[k+1][1])
        assert.ok(now-rest<.05*H,key+' '+activity+' stretched by '+(now-rest))
      }
    }
  }
})

test('sets, single parts and ends are checked',()=>{
  const bare=models.get('horse'),count=set=>addHarness(bare,{set}).parts[0].triangles
  assert.ok(count('halter')<count('bridle')&&count('bridle')<count('pole')&&count('pole')<count('shafts'))
  assert.equal(count(harnessSets.pole),count('pole'))
  const long=addHarness(bare,{set:['reins'],reinEnd:[-3,1,.1]}).parts[0].geo.attributes.position
  let rear=0
  for(let i=0;i<long.count;i++) rear=Math.min(rear,long.getX(i))
  assert.ok(Math.abs(rear+3)<.02)
  assert.throws(()=>addHarness(bare,{set:'cart'}),RangeError)
  assert.throws(()=>addHarness(bare,{set:['wings']}),RangeError)
  assert.throws(()=>addHarness(bare,{reinEnd:[1,2]}),RangeError)
  assert.throws(()=>addHarness(models.get('foal')),TypeError)
  assert.throws(()=>addHarness(null),TypeError)
})

test('a horse beside a pole pulls at uneven points',()=>{
  const bare=models.get('horse'),count=p=>p.parts[0].triangles,base={set:'pole'},left=[-1.4,.74,-.16],right=[-1.4,.74,.42],tip=[.6,.96,.45]
  const near=(model,q)=>{
    const p=model.parts[0].geo.attributes.position
    let d=Infinity
    for(let i=0;i<p.count;i++) d=Math.min(d,Math.hypot(p.getX(i)-q[0],p.getY(i)-q[1],p.getZ(i)-q[2]))
    return d
  }
  const plain=addHarness(bare,{...base,traceEnd:[left,right]}),full=addHarness(bare,{...base,traceEnd:[left,right],reinEnd:[[-1.8,1.7,.3],[-1.8,1.7,.4]],poleEnd:tip,swingletree:true})
  for(const model of [plain,full]) for(const q of [left,right]) assert.ok(near(model,q)<.03)
  for(const q of [[-1.8,1.7,.3],[-1.8,1.7,.4]]) assert.ok(near(full,q)<.02)
  // Only the swingletree reaches the middle between the hooks, only the strap reaches the pole.
  const middle=left.map((x,i)=>(x+right[i])/2)
  for(const q of [middle,tip]) assert.ok(near(full,q)<.05&&near(plain,q)>.1)
  assert.ok(near(full.distant,middle)<.08&&near(full.distant,tip)<.08)
  assert.ok(count(full)>count(plain))
  const w=full.parts[0].geo.attributes.skinWeight
  for(let i=0;i<w.count;i++) assert.ok(Math.abs(w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i)-1)<1e-4)
  assert.throws(()=>addHarness(bare,{traceEnd:[left,right,left]}),RangeError)
  assert.throws(()=>addHarness(bare,{poleEnd:[1,2]}),RangeError)
  assert.throws(()=>addHarness(bare,{set:'halter',poleEnd:tip}),RangeError)
  assert.throws(()=>addHarness(bare,{...base,swingletree:true}),RangeError)
})
