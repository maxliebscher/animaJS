import * as T from 'three/webgpu'
import {attribute,dot,Fn,instanceIndex,int,mix,shadow,uniform,varying,vec3} from 'three/tsl'
import {treeLight} from 'weedsjs/canopy'
import {canopySteps,createCanopy} from 'weedsjs/canopy/forest'
import {foliage} from 'weedsjs/canopy/habits'

const options={
  far:false,shadowLayer:1,budget:19500,shootPixels:360,near:2,
  soil:0,grass:0,litter:0,moss:.7,season:1.14,autumnSpread:.46
}

export function forestSun() {
  // One light, two distances to the blockers. Keep contact shadows sharp.
  // Across 7.2 m, three 28 mm samples approximate the penumbra of leaves
  // about 9 m from the clearing. Cache that pass while the wood is still.
  const {sun}=treeLight('day',{reach:3.6})
  const canopyShadow=treeLight('day',{reach:3.6,shadow:256}).sun.shadow
  canopyShadow.autoUpdate=false
  canopyShadow.normalBias=.006
  canopyShadow.radius=1.16
  canopyShadow.intensity=.84
  const contact=shadow(sun),leaves=shadow(sun,canopyShadow)
  sun.shadow.shadowNode=contact.mul(leaves)
  return {sun,canopyShadow,disposeLight(){contact.dispose();leaves.dispose()}}
}

// Opening materials adapted from WeedsJS lab/opening.js (MIT).
// WeedsJS owns shoot projections, visibility, wind and all tree geometry.

// Use the same positions, projections, camera culling and level selection as
// the detailed stand. A single light sample per shoot replaces volume ray
// marches and the two small programs need no bark charts or leaf meshes.
function materials(){
  const sun=uniform(new T.Vector3()),direct=uniform(new T.Color()),sky=uniform(new T.Color())
  const f=foliage.beech,face=vec3(...f.face),wood=vec3(...f.bark)
  const leaves={
    material:new T.MeshBasicNodeMaterial({side:T.DoubleSide}),
    finish(m,tables,v,mask){
      const cover=mask.a.max(.004),year=tables.year
      const leaf=mask.r.div(cover)
      const edge=mask.a.fwidth().clamp(.05,.75),threshold=mix(.46,.19,edge.smoothstep(.06,.36))
      const solid=mask.a.sub(threshold).div(edge).add(.5).clamp(0,1)
      m.opacityNode=solid;m.maskNode=solid.greaterThan(.06)
      m.maskShadowNode=mask.a.greaterThan(.4)
      m.colorNode=Fn(()=>{
        const visibility=v.out.w,light=dot(v.out.xyz,sun).mul(.42).add(.54).max(.08)
        const exposure=direct.mul(light).mul(visibility).mul(1.37).add(sky.mul(visibility.mul(.88).add(.24)))
        const fall=mix(vec3(...f.rust),vec3(...f.gold),v.crown.z)
        const pigment=mix(face,fall,year.y.clamp(0,1)).mul(v.crown.w)
        const speckle=mask.g.sub(.5).div(cover).mul(.38).add(leaf.mul(.35)).add(.83)
        return pigment.mul(exposure).mul(speckle.clamp(.6,1.35))
      })()
      return m
    }
  }
  function stem(tables,{treeAt}){
    const first=uniform(0,'int').onObjectUpdate(({object})=>object.userData.first??0),row=int(instanceIndex).add(first)
    const m=new T.MeshBasicNodeMaterial(),colour=varying(vec3(),'v_stem')
    m.positionNode=Fn(()=>{
      const root=treeAt(row,0),pose=treeAt(row,1),p=attribute('position','vec3')
      const turn=v=>vec3(v.x.mul(pose.x).add(v.z.mul(pose.y)),v.y,v.z.mul(pose.x).sub(v.x.mul(pose.y)))
      const n=turn(attribute('normal','vec3')),key=dot(n,sun).max(0)
      const y=p.y.div(tables.height.element(int(pose.w))).clamp(0,1)
      colour.assign(wood.mul(sky.mul(.62).add(direct.mul(key).mul(.53))).mul(y.mul(.27).add(.61)))
      return turn(p).mul(vec3(1,pose.z,1)).mul(root.w).add(root.xyz)
    })()
    m.colorNode=colour
    return m
  }
  return {leaves,stem,light({sun:source,sky:ambient}){
    sun.value.subVectors(source.position,source.target.position).normalize()
    direct.value.copy(source.color).multiplyScalar(source.intensity/Math.PI)
    sky.value.copy(ambient.color).multiplyScalar(ambient.intensity/Math.PI)
  }}
}

export function firstWood({models,chart},sites,light) {
  const quick=materials()
  quick.light(light)
  const trees=models.map(tree=>{
    const packets=tree.packets.slice()
    for(let i=0;i<tree.count;i++)packets[12*i+11]=1+tree.sky[i]
    return {...tree,packets}
  })
  const build=canopySteps(trees,sites,{...options,bark:{beech:{pictures:chart}}},quick)
  let step=build.next()
  while(!step.done)step=build.next()
  return step.value
}

export function fullWood({models},sites,charts) {
  return createCanopy(models,sites,{...options,bark:{beech:charts}})
}
