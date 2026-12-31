import {
  Bone,DetachedBindMode,Group,InstancedMesh,Matrix4,Quaternion,Skeleton,SkinnedMesh,SphereGeometry
} from 'three'
import {MeshStandardNodeMaterial} from 'three/webgpu'
import {normalView,positionViewDirection,vec3} from 'three/tsl'
import {clamp,smooth} from './frame.js'
import {solver} from './joints.js'
import {animalSpecies} from './animals.js'
import {Skin,vec} from './stag-shape.js'
import {buildBody} from './stag-body.js'
import {buildHead} from './stag-head.js'
import {coatStag,stagMaterial} from './stag-coat.js'
import {makeStagMotion,drinkingDuration} from './stag-motion.js'
import {face,pitch,poll,HEAD,JAW,EAR,EYE,TAIL,LEG} from './stag-skeleton.js'

export {makeStagMotion,drinkingDuration}

export const redStag=Object.freeze({
  key:'red-stag',name:'Red deer stag',latin:animalSpecies['red-deer'].latin,kind:'mammal',
  motion:'drinking',height:1.305,duration:drinkingDuration
})

function createLevel(geometry,material,skeleton,level) {
  const mesh=new SkinnedMesh(geometry,material)
  mesh.name=redStag.key+'/'+level
  mesh.bindMode=DetachedBindMode
  mesh.bind(skeleton,new Matrix4())
  mesh.castShadow=mesh.receiveShadow=true
  mesh.frustumCulled=mesh.matrixAutoUpdate=mesh.visible=false
  const triangles=geometry.index.count/3
  const bytes=Object.values(geometry.attributes).reduce((n,a)=>n+a.array.byteLength,geometry.index.array.byteLength)
  return {mesh,triangles,bytes}
}

// Rebase the existing herd palette onto the same pose. Its shorter legs
// and two neck segments have different rest coordinates. Neither the
// catalogue geometry nor the catalogue material is changed or owned here.
function distantLevel(model,paws) {
  const a=model.anchors,material=new MeshStandardNodeMaterial({vertexColors:true,side:model.parts[0].mat.side})
  const bones=Array.from({length:a.skin},()=>new Bone())
  const skeleton=new Skeleton(bones)
  const matrices=bones.map(bone=>bone.matrixWorld),{shaft}=solver(matrices)
  const point=xyz=>vec().fromArray(xyz)
  const base=point(a.neck),nape=point(a.nape),head=point(a.head),limbs=a.legs.map(row=>row.map(point))
  const from=vec(),joint=vec(),to=vec()
  const map=new Uint8Array(a.skin),bind=bones.map(()=>new Matrix4().makeTranslation(0,-model.foot,0))
  function align(i,j,from,to,angle=0) {
    map[i]=j
    bind[i].makeRotationZ(angle)
    bind[i].setPosition(to.clone().sub(vec().fromArray(from).applyMatrix4(bind[i])))
  }
  map[1]=1
  for(const id of [4,5,6,7,8,9,12,13]){
    const target=id===5||id===6?EAR+id-5:id===7||id===8?EYE+id-7:id===9?JAW:HEAD
    align(id,target,a.head,poll,pitch-a.skullTilt)
  }
  map[10]=TAIL
  for(let i=0;i<4;i++){
    align(21+4*i,LEG+5*i+4,a.feet[i],paws[i].sole)
  }
  function apply(skin) {
    for(let i=0;i<bones.length;i++)matrices[i].multiplyMatrices(skin[map[i]],bind[i])
    from.copy(base).applyMatrix4(matrices[2])
    joint.set(.703,1.345,0).applyMatrix4(skin[5])
    to.copy(poll).applyMatrix4(skin[HEAD])
    shaft(3,base,nape,from,joint)
    shaft(11,nape,head,joint,to)
    for(let i=0;i<4;i++){
      const links=limbs[i],target=paws[i].joints,id=18+4*i
      to.copy(links[3]).applyMatrix4(matrices[id+3])
      for(let j=0;j<3;j++)shaft(id+j,links[j],links[j+1],target[j],j===2?to:target[j+1])
      matrices[14+i].copy(matrices[id])
    }
    skeleton.update()
  }
  return {level:createLevel(model.parts[0].geo,material,skeleton,3),apply,
    dispose(){skeleton.dispose();material.dispose()}}
}

// Evaluate the same elapsed-time clip at detachment. A drop retains the
// velocity of the lip at release, even on the first frame after a seek.
function droplets(options) {
  const sample=makeStagMotion(options),height=options.waterHeight??-.035
  const beads=[3.209,3.251,3.31,3.354,3.42,3.491,3.518,3.66,3.74,3.94,4.118,4.331,4.686,5.13]
    .map((time,i)=>({time,radius:.0026+.0017*(.5+.5*Math.cos(i*17)),
      start:face(i%3?.397:.416,i%3?-.065:-.028,.013*Math.sin(i*9.31))}))
  const geo=new SphereGeometry(1,7,5),mat=new MeshStandardNodeMaterial({roughness:.088})
  const fresnel=normalView.dot(positionViewDirection).abs().oneMinus().pow(3)
  mat.colorNode=vec3(.18,.278,.303).add(fresnel.mul(.52))
  mat.emissiveNode=vec3(.79,.88,.92).mul(normalView.y.max(0).pow(6).mul(.78).add(fresnel.mul(.28)))
  const mesh=new InstancedMesh(geo,mat,beads.length)
  mesh.name='Muzzle drops'
  mesh.frustumCulled=false
  const pos=vec(),vel=vec(),size=vec(),q=new Quaternion(),m=new Matrix4()
  function anchor(pose,bead,out) {
    return out.copy(bead.start).applyMatrix4(pose.skin[HEAD]).applyMatrix4(pose.matrix)
  }
  function update(pose,controls) {
    let count=0
    for(let i=0;i<beads.length;i++){
      const bead=beads[i],dt=pose.seconds-bead.time
      if(dt<-.081||dt>.83)continue
      if(dt<0)anchor(pose,bead,pos)
      else{
        anchor(sample(bead.time-.005,controls),bead,vel)
        anchor(sample(bead.time,controls),bead,pos)
        vel.subVectors(pos,vel).multiplyScalar(200)
        pos.addScaledVector(vel,dt)
        pos.y-=4.905*dt*dt
      }
      if(pos.y<height)continue
      const r=bead.radius*smooth(-.081,0,dt)
      size.set(r,r*(1.4+clamp(dt*4)),r)
      mesh.setMatrixAt(count++,m.compose(pos,q,size))
    }
    mesh.count=count
    mesh.visible=count>0
    if(count)mesh.instanceMatrix.needsUpdate=true
  }
  return {mesh,update,dispose(){mesh.dispose();geo.dispose();mat.dispose()}}
}

/** A single close subject, in the coordinates of the supplied ground. */
export function makeRedStag(options={}) {
  const far=options.far?.distant??options.far
  if(far!=null&&(far.key!=='red-deer'||far.lod!==1||far.anchors?.skin!==34))
    throw new TypeError('Expected the distant red-deer model')
  const root=new Group(),levels=[]
  root.name=redStag.key
  const sample=makeStagMotion(options),pose=sample(0)
  const skeleton=new Skeleton(pose.skin.map(()=>new Bone()))
  const {mat,wet}=stagMaterial()
  for(let i=0;i<3;i++){
    const skin=new Skin(i)
    buildBody(skin)
    buildHead(skin)
    levels.push(createLevel(coatStag(skin),mat,skeleton,i))
  }
  const distant=far?distantLevel(far,pose.paws):null
  if(distant)levels.push(distant.level)
  const drops=droplets(options)
  for(const level of levels)root.add(level.mesh)
  root.add(drops.mesh)
  let current=0,disposed=false
  function apply() {
    const mesh=levels[current].mesh
    mesh.matrix.copy(pose.matrix)
    mesh.matrixWorldNeedsUpdate=true
    mesh.visible=true
    if(current===3)distant.apply(pose.skin)
    else{
      for(let i=0;i<pose.skin.length;i++)skeleton.bones[i].matrixWorld.copy(pose.skin[i])
      skeleton.update()
    }
    drops.mesh.visible=current!==3&&drops.mesh.count>0
  }
  function setLevel(index) {
    if(disposed)throw new Error('Disposed stag')
    if(!Number.isInteger(index)||!levels[index])throw new RangeError('Unavailable stag level')
    if(current===index)return
    levels[current].mesh.visible=false
    current=index
    apply()
  }
  function drinking(seconds,controls) {
    if(disposed)throw new Error('Disposed stag')
    sample(seconds,controls)
    wet.value=pose.wet
    drops.update(pose,controls)
    apply()
    return pose
  }
  function dispose() {
    if(disposed)return
    disposed=true
    root.removeFromParent()
    root.clear()
    skeleton.dispose()
    for(let i=0;i<3;i++)levels[i].mesh.geometry.dispose()
    mat.dispose()
    distant?.dispose()
    drops.dispose()
  }
  drinking(0)
  return {key:redStag.key,root,levels,pose,drinking,setLevel,dispose,get level(){return current}}
}
