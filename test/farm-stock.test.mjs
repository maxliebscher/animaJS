import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {buildUngulate} from '../tools/ungulates.mjs'
import {breeds} from '../tools/livestock.mjs'
import {farmStockKeys,hoofBreed} from '../src/hoof-breeds.js'
import {hoofMeasures} from '../src/wildlife-gaits.js'
import {hoofGaits,makeUngulate} from '../src/ungulates.js'
import {makeSurface,offset} from '../src/frame.js'

const models=new Map(farmStockKeys.map(key=>[key,{key,...buildUngulate(key,true)}]))
const point=new Vector3(),world=new Vector3(),a=new Vector3(),b=new Vector3(),c=new Vector3()

test('all twenty-five farm additions retain finite, outward geometry and normalized weights',()=>{
  assert.equal(models.size,25)
  for(const [key,model] of models){
    const {geometry:g,anchors:m}=model,{position:p,normal:n,_bones:id,_blend:w}=g.attributes
    assert.equal(m.type,breeds[key][10])
    assert.equal(m.family,hoofBreed(m.type).family)
    assert.deepEqual([m.period,m.stride,m.run],hoofMeasures[key])
    assert.equal(m.skin,m.tailChain?38:34)
    let volume=0
    for(let i=0;i<g.index.count;i+=3){
      a.fromBufferAttribute(p,g.index.getX(i));b.fromBufferAttribute(p,g.index.getX(i+1));c.fromBufferAttribute(p,g.index.getX(i+2))
      volume+=a.dot(b.cross(c))/6
    }
    assert.ok(volume>0,key+' outward skin')
    for(let i=0;i<p.count;i++){
      assert.ok(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)),key)
      assert.ok(point.fromBufferAttribute(n,i).lengthSq()>.8,key+' normal')
      let total=0
      for(let j=0;j<4;j++){
        assert.ok(id.array[4*i+j]<m.skin,key+' palette')
        total+=w.array[4*i+j]
      }
      assert.equal(total,255,key+' skin mass')
    }
    assert.ok(g.index.count/3<2400,key+' distant budget')
  }
})

test('breed gaits keep their actual sole points fixed on uneven terrain',()=>{
  const ground=makeSurface({height:(x,z)=>.043*x-.019*z+.01*Math.sin(x*2+z)})
  for(const [key,model] of models)for(const gait of hoofGaits(key).filter(g=>['walk','trot','canter','gallop'].includes(g))){
    const fn=makeUngulate({model,ground,activity:gait,phase:.39})
    const saved=model.anchors.feet.map(()=>({stance:false,last:new Vector3(),touches:0}))
    for(let f=0;f<=240;f++){
      const pose=fn({seconds:f/120})
      for(let i=0;i<4;i++){
        const contact=pose.paws[i],last=saved[i]
        point.fromArray(model.anchors.feet[i]).applyMatrix4(pose.skin[21+4*i])
        offset(world,pose,point.x,point.y,point.z)
        assert.ok(world.distanceTo(contact.position)<1e-7,key+' sole palette')
        if(contact.planted){
          if(last.stance)assert.ok(last.last.distanceTo(contact.position)<1e-6,key+' '+gait+' planted hoof')
          else last.touches++
        }
        last.stance=contact.planted
        last.last.copy(contact.position)
      }
    }
    assert.ok(saved.every(s=>s.touches),key+' '+gait+' contact cycle')
  }
})

test('a kneeling horse can bear weight at both ends and the trailing hair clears the floor',()=>{
  for(const key of ['haflinger','friesian']){
    const model={key,...buildUngulate(key,false)},H=model.anchors.height
    const sample=makeUngulate({model,activity:'roll',phase:.31})
    const {position:p,_bones:id,_blend:mass}=model.geometry.attributes
    for(const actionTime of [.83,1.22,1.54,1.75,2.1,2.25,11.3,11.7,12.12,12.7]){
      const pose=sample({seconds:actionTime+.25,actionTime})
      let front=Infinity,rear=Infinity,tail=Infinity
      for(let i=0;i<p.count;i++){
        let y=pose.position.y,weight=-1,bone
        for(let j=0;j<4;j++){
          const w=mass.array[4*i+j],joint=id.array[4*i+j]
          if(!w)continue
          if(w>weight){weight=w;bone=joint}
          point.fromBufferAttribute(p,i).applyMatrix4(pose.skin[joint])
          y+=point.y*w/255
        }
        if(bone>=18&&bone<26)front=Math.min(front,y)
        if(bone>=26&&bone<34)rear=Math.min(rear,y)
        if(bone===10||bone>=34)tail=Math.min(tail,y)
      }
      const label=key+' at '+actionTime+' s'
      assert.ok(Math.abs(front)<H*.024,label+' front support '+front/H)
      assert.ok(Math.abs(rear)<H*.024,label+' rear support '+rear/H)
      assert.ok(tail>=-H*.016,label+' tail clearance '+tail/H)
    }
    model.geometry.dispose()
  }
})

test('rumination and dust or mud baths are anatomically restricted, continuous and seekable',()=>{
  for(const [key,model] of models){
    const {family,height:H}=model.anchors,action=family==='equine'?'roll':family==='pig'?'wallow':'ruminate'
    assert.ok(hoofGaits(key).includes(action))
    assert.equal(hoofGaits(key).includes('canter'),family==='equine')
    const fn=makeUngulate({model,activity:action,phase:.31})
    let air=false,turned=false,jawMoved=false
    const jaw=model.anchors.jaw,previous=new Vector3(),initial=fn({seconds:0}).skin[9].clone()
    for(let f=0;f<=480;f++){
      const pose=fn({seconds:f/30})
      assert.equal(pose.state,action==='roll'?'rolling':action==='wallow'?'wallowing':'ruminating')
      for(const matrix of pose.skin){
        assert.ok(matrix.elements.every(Number.isFinite),key+' finite bath palette')
        assert.ok(matrix.determinant()>.001,key+' nonsingular palette')
      }
      point.fromArray(jaw).applyMatrix4(pose.skin[9])
      offset(world,pose,point.x,point.y,point.z)
      if(f)assert.ok(world.distanceTo(previous)<H*.19,key+' continuous pose')
      previous.copy(world)
      if(pose.paws.every(p=>!p.planted))air=true
      if(pose.skin[1].elements[5]<-.2)turned=true
      if(!pose.skin[9].equals(initial))jawMoved=true
    }
    assert.ok(jawMoved,key+' mobile jaw')
    if(action==='roll')assert.ok(air&&turned,key+' folded legs and back rub')
    if(action==='wallow')assert.ok(air,key+' folded legs')
    if(action!=='ruminate'){
      // No sampled skin is duplicated in the asset extras. Verify the
      // resulting ground contact against the actual deformed mesh.
      assert.equal(model.anchors.bathSupport,undefined)
      const {position:p,_bones:id,_blend:mass}=model.geometry.attributes
      for(const actionTime of [2.91,4.14,6,9.3,11.06]){
        const pose=fn({seconds:13.12,gait:action,actionTime})
        let floor=Infinity
        for(let i=0;i<p.count;i++){
          let y=pose.position.y
          for(let j=0;j<4;j++)if(mass.array[i*4+j]){
            point.fromBufferAttribute(p,i).applyMatrix4(pose.skin[id.array[i*4+j]])
            y+=point.y*mass.array[i*4+j]/255
          }
          floor=Math.min(floor,y)
        }
        assert.ok(floor>-.024*H&&floor<.038*H,key+' bath support '+floor/H)
      }
      const start=fn({seconds:379.37,gait:action,actionTime:0})
      assert.ok(start.skin[1].elements[5]>.9,key+' action-local entry')
      const rub=fn({seconds:379.37,gait:action,actionTime:6})
      assert.ok(rub.skin[1].elements[5]<.1,key+' action-local rub')
    }
    const exact=fn({seconds:5.123}).skin.flatMap(m=>m.toArray())
    fn({seconds:-8.21,gait:'jump'})
    assert.deepEqual(fn({seconds:5.123}).skin.flatMap(m=>m.toArray()),exact,key+' arbitrary seek')
  }
})
