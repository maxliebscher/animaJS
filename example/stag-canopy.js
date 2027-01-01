import * as T from 'three/webgpu'
import {attribute,diffuseColor,dot,Fn,instanceIndex,int,ivec2,mix,normalView,positionViewDirection,
  positionWorld,shadow,smoothstep,texture,textureLoad,transformNormalToView,uniform,uv,varying,vec2,vec3,vec4} from 'three/tsl'
import {weatherTexture} from 'geolojs/webgpu'
import {treeLight} from 'weedsjs/canopy'
import {canopySteps} from 'weedsjs/canopy/forest'
import {foliage} from 'weedsjs/canopy/habits'
import {flareStems} from './stag-beech.js'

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

// The hemisphere supplies the sky and ground. Add the part of the beam
// scattered around the bole by the mist and reflected by the forest floor.
class BeechLighting extends T.PhysicalLightingModel {
  constructor(height){
    super()
    this.height=height
  }
  direct(input,builder){
    super.direct(input,builder)
    const {lightDirection,lightColor,reflectedLight}=input
    const incidence=normalView.dot(lightDirection)
    const edge=normalView.dot(positionViewDirection).abs().clamp().oneMinus().pow(3)
    const behind=smoothstep(.15,.94,lightDirection.dot(positionViewDirection).negate())
    const wrap=smoothstep(-.86,.42,incidence).mul(.17)
    const rim=smoothstep(-.46,.17,incidence).mul(edge).mul(behind).mul(.36)
    const ground=vec3(.109,.098,.061).mul(this.height.max(0).mul(-.91).exp())
    const fill=ground.add(wrap).add(rim).mul(lightColor).div(Math.PI)
    reflectedLight.indirectDiffuse.addAssign(diffuseColor.rgb.mul(fill))
  }
}

// Use the stand's visible rows, including in the reflected view. The close
// relief shader can skip its tangent calculation at forest distances. Start
// with the rotated smooth normal at every distance, even before charts load.
function beechBark(places,floor,charts){
  const m=new T.MeshStandardNodeMaterial({name:'Beech bark'})
  const first=uniform(0,'int').onObjectUpdate(({object})=>object.userData.first??0)
  const row=int(instanceIndex).add(first)
  const root=textureLoad(places,ivec2(0,row)),pose=textureLoad(places,ivec2(1,row))
  const p=attribute('position','vec3'),n0=attribute('normal','vec3')
  const turn=v=>vec3(v.x.mul(pose.x).add(v.z.mul(pose.y)),v.y,v.z.mul(pose.x).sub(v.x.mul(pose.y)))
  const placed=turn(p).mul(vec3(1,pose.z,1)).mul(root.w).add(root.xyz)
  const axis=varying(vec3(),'stemNormal'),site=varying(vec4(),'stemSite')
  m.castShadowPositionNode=placed
  m.positionNode=Fn(()=>{
    axis.assign(turn(vec3(n0.x,n0.y.div(pose.z),n0.z)).normalize())
    const world=placed.toVar()
    site.assign(root)
    if(floor){
      const ground=texture(floor,world.xz.div(40).add(.5)).level(0).r.mul(2.55).sub(.25)
      const foot=smoothstep(.03,.61,p.y).oneMinus()
      const rise=ground.sub(root.y).mul(foot)
      site.y.addAssign(rise)
      world.y.addAssign(rise.sub(foot.mul(.018)))
    }
    return world
  })()

  const height=positionWorld.y.sub(site.y),n=axis.normalize()
  const weather=weatherTexture(128,613)
  const coord=vec2(positionWorld.x.add(positionWorld.z.mul(.69)),positionWorld.y)
  const stain=texture(weather,coord.mul(vec2(.73,.41)))
  const pores=texture(weather,coord.mul(vec2(1.63,1.14)).add(stain.r.mul(.031)))
  const low=height.add(stain.r.sub(.5).mul(.46)).add(pores.r.sub(.5).mul(.17))
  const damp=smoothstep(.015,.66,low).oneMinus()
  const shelter=n.x.mul(-.17).add(n.z.mul(.13)).add(n.y.max(0).mul(.36))
  const moss=smoothstep(.36,.67,pores.g.add(shelter).sub(low.mul(.58)))
  const marks=smoothstep(.54,.84,pores.a).mul(smoothstep(.32,.68,stain.g))
  const silver=vec3(.237,.228,.208)
  let paint=silver.mul(smoothstep(.19,.85,site.w).mul(.43).add(.51)),normal=n,roughness=.88
  if(charts){
    const at=uv().add(site.xz.mul(vec2(.37,.59)))
    const tone=texture(charts.colour,at),surface=texture(charts.surface,at)
    const age=smoothstep(.016,.16,attribute('bough','vec4').z.mul(site.w))
    paint=silver.mul(tone.rgb.mul(tone.rgb).mul(2)).mul(age.mul(.48).add(.52))
    // Project the chart slopes around and along the upright stem. Both
    // contributions fade on a level root, with no division by a zero axis.
    const slope=surface.rg.mul(2).sub(1).mul(age.mul(.51).add(.18))
    normal=n.add(vec3(n.z.negate(),0,n.x).mul(slope.x)).add(vec3(0,slope.y,0))
    roughness=surface.a
  }
  const grain=paint.mul(stain.r.mul(.49).add(.76)).mul(marks.mul(-.38).add(1))
  const green=mix(vec3(.035,.049,.015),vec3(.128,.152,.047),pores.r)
  const bark=mix(grain.mul(damp.mul(-.51).add(1)),green,moss)
  const skin=mix(vec3(.016,.015,.006),bark,smoothstep(-.016,.138,low).mul(smoothstep(-.03,.099,height)))
  m.colorNode=Fn(builder=>builder.material.isShadowPassMaterial?vec3(1):skin)()
  m.normalNode=transformNormalToView(normal).normalize()
  m.roughnessNode=mix(mix(roughness,.67,damp),.97,moss)
  m.setupLightingModel=()=>new BeechLighting(height)
  m.addEventListener('dispose',()=>weather.dispose())
  return m
}

// Opening leaves adapted from WeedsJS lab/opening.js (MIT).
// Use the same positions, projections, camera culling and level selection as
// the detailed stand. A single light sample per shoot replaces volume marches.
function materials(floor){
  const sun=uniform(new T.Vector3()),direct=uniform(new T.Color()),sky=uniform(new T.Color())
  const f=foliage.beech,face=vec3(...f.face)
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
  return {leaves,stem:tables=>beechBark(tables.places,floor),light({sun:source,sky:ambient}){
    sun.value.subVectors(source.position,source.target.position).normalize()
    direct.value.copy(source.color).multiplyScalar(source.intensity/Math.PI)
    sky.value.copy(ambient.color).multiplyScalar(ambient.intensity/Math.PI)
  }}
}

// Y follows the shoot and Z faces the sky. Pitch and roll at the twig,
// keeping neighbouring sprays related and leaving breaks in each tier.
function youngCrown(tree,index){
  const packets=tree.packets.slice(),phase=(5+index)*3.527
  const turn=new T.Quaternion(),offset=new T.Quaternion(),angles=new T.Euler()
  for(let i=0;i<tree.count;i++){
    const k=12*i,x=packets[k],y=packets[k+1],z=packets[k+2]
    const fan=Math.cos(x*1.35+z*.74+phase)*Math.sin(y*1.64-z*.83)
    const pitch=.38*fan+.31*Math.sin(i*37.199+x)+.14*Math.sin(z*1.56)
    const roll=.45*Math.cos(y*2.35-z*1.27)+.24*Math.sin(i*54.2)
    offset.setFromEuler(angles.set(pitch,roll,0))
    turn.fromArray(packets,k+4).multiply(offset).normalize().toArray(packets,k+4)
    const gap=Math.sin(x*2.62+z*2.11-phase)*Math.cos(y*1.47+phase)
    packets[k+3]*=(.55+.45*T.MathUtils.smoothstep(gap,-.82,-.06))*(.96+.12*Math.sin(i*18.7+z))
  }
  return {...tree,packets}
}

function standOf(trees,sites,bark,floor,quick){
  // Keep the original shadow projections and overlap tests. Only camera
  // shoots use the extra four packet sets, with the same roots and charts.
  const forms=trees.concat(trees.slice(5,9).map(youngCrown))
  const build=canopySteps(forms,sites,{...options,bark:{beech:bark}},quick)
  // The pinned builder yields the placement texture, bark charts and stem
  // material before assembling its batches. Borrow both sets of textures
  // so the stand still owns their upload, filtering and disposal.
  let places,maps,original,step=build.next()
  while(!step.done){
    const item=step.value
    if(item?.isDataTexture)places=item
    if(item?.colour?.isDataTexture)maps=item
    if(item?.isMaterial)original=item
    step=build.next()
  }
  const stand=flareStems(step.value)
  if(!quick){
    const bark=beechBark(places,floor,maps)
    bark.castShadowPositionNode=original.castShadowPositionNode
    for(const mesh of stand.group.children)if(mesh.material===original)mesh.material=bark
    original.dispose()
  }
  // Each camera row holds three RGBA texels. The final component of the
  // second texel selects the form for both projected and detailed leaves.
  const cards=stand.group.children.filter(m=>m.userData.per&&!m.castShadow)
  const rows=places.image.data,update=stand.update
  let version=-1
  stand.update=(...args)=>{
    const info=update(...args)
    if(places.version===version)return info
    version=places.version
    for(const mesh of cards)if(mesh.visible){
      const {first,per}=mesh.userData,count=mesh.geometry.instanceCount/per
      for(let j=0;j<count;j++){
        const key=12*(first+j)+7,tree=rows[key]
        if(tree>=5&&tree<9)rows[key]=trees.length+tree-5
      }
    }
    return info
  }
  return stand
}

export function firstWood({models,chart},sites,light) {
  const quick=materials(light.floor)
  quick.light(light)
  const trees=models.map(tree=>{
    const packets=tree.packets.slice()
    for(let i=0;i<tree.count;i++)packets[12*i+11]=1+tree.sky[i]
    return {...tree,packets}
  })
  return standOf(trees,sites,{pictures:chart},light.floor,quick)
}

export function fullWood({models},sites,charts,{floor}={}) {
  return standOf(models,sites,charts,floor)
}
