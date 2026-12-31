import * as T from 'three/webgpu'
import {color,cos,fwidth,mix,normalView,positionViewDirection,positionWorld,sin,smoothstep,uniform,vec2,vec3} from 'three/tsl'
import {makeSurface,smooth,TAU} from '../src/frame.js'
import {drinkingDuration,makeRedStag} from '../src/stag.js'

const waterHeight=-.035
const shore=(x,z)=>x+.055*Math.sin(z*3.1)+.022*Math.sin(z*8.6)
  +1.94*smooth(-3.2,-9,z)-1.51*smooth(5.5,11,z)
function bank(x,z) {
  const edge=shore(x,z),channel=smooth(.812,1.084,edge)*smooth(4.53,3.54,edge)
  return .011*Math.sin(5.1*x+.7*z)+.009*Math.cos(3.43*z-1.42*x)+.0031*Math.sin(9*x+7*z)
    -.198*channel+.075*Math.max(0,-x-1.3,edge-4.1)+.18*(1-channel)*smooth(4,8,Math.abs(z))
}

function river(scene,paws) {
  const terrain=new T.PlaneGeometry(2,2,160,174).rotateX(-Math.PI/2)
  const p=terrain.attributes.position,colors=new T.Float32BufferAttribute(new Float32Array(p.count*3),3)
  const c=new T.Color(),soil=new T.Color(0x70624d),gravel=new T.Color(0x424845)
  let seed=18059
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<p.count;i++){
    const u=p.getX(i),v=p.getZ(i),x=1+u*(2.5+17*u*u),z=1.5+v*(5+19*v*v)
    const y=bank(x,z),edge=shore(x,z)
    p.setXYZ(i,x,y,z)
    c.set(0x656135).lerp(soil,smooth(-1.04,.47,edge)*smooth(5.2,3.96,edge))
      .lerp(gravel,smooth(.41,.926,edge)*smooth(4.5,3.92,edge))
      .multiplyScalar(.69+.44*random()+.21*Math.sin(4*x-1.12*z))
    colors.setXYZ(i,c.r,c.g,c.b)
  }
  terrain.setAttribute('color',colors)
  terrain.computeVertexNormals()
  const ground=new T.MeshStandardNodeMaterial({vertexColors:true,roughness:.945})
  const grain=new Uint8Array(4*128*128)
  for(let i=0;i<grain.length;i+=4){
    const level=171+83*random()
    grain[i]=grain[i+1]=grain[i+2]=level
    grain[i+3]=255
  }
  const grit=new T.DataTexture(grain,128,128)
  grit.wrapS=grit.wrapT=T.RepeatWrapping
  grit.repeat.set(32,46)
  grit.generateMipmaps=true
  grit.minFilter=T.LinearMipmapLinearFilter
  grit.magFilter=T.LinearFilter
  grit.needsUpdate=true
  ground.map=grit
  ground.addEventListener('dispose',()=>grit.dispose())
  for(const paw of paws){
    const gap=positionWorld.sub(uniform(paw.position)).mul(vec3(11,24,15))
    const contact=gap.dot(gap).negate().exp().mul(-.69).add(1)
    ground.aoNode=ground.aoNode?ground.aoNode.mul(contact):contact
  }
  const soilMesh=new T.Mesh(terrain,ground)
  soilMesh.receiveShadow=true
  scene.add(soilMesh)

  const clock=uniform(0),drink=uniform(1)
  const water=new T.MeshStandardNodeMaterial({roughness:.224})
  const xy=positionWorld.xz,wave=xy.y.mul(14).add(clock.mul(2.34))
  const bend=cos(xy.y.mul(3.7).add(xy.x.mul(14))).add(sin(xy.x.mul(8.7).sub(clock)))
  const fine=smoothstep(.011,.072,fwidth(xy).length()).oneMinus()
  const current=sin(xy.x.mul(41).add(wave).add(cos(wave.mul(.6))).add(bend.mul(3))).mul(.34)
    .add(cos(wave.mul(.77).sub(xy.x.mul(27)).add(bend.mul(2))).mul(.28))
    .add(sin(wave.mul(2.16).add(xy.x.mul(78)).sub(bend.mul(3))).mul(.27).mul(fine))
    .mul(fine.mul(.76).add(.24)).add(bend.mul(.095))
  const delta=xy.sub(vec2(.98,0)),r=delta.length()
  const ring=cos(r.mul(91).sub(clock.mul(9.7))).mul(smoothstep(.03,.11,r))
    .mul(smoothstep(.14,.46,r).oneMinus()).mul(drink)
  const crest=current.add(ring.mul(.79))
  const haze=normalView.dot(positionViewDirection).abs().oneMinus().pow(5)
  const contact=smoothstep(.015,.132,r).oneMinus().mul(drink)
  water.colorNode=mix(color(0x1d3d3c),color(0xa6b7b2),crest.mul(.077).add(haze.mul(.61)).add(.147))
    .mul(contact.mul(-.61).add(1))
  water.normalNode=normalView.add(vec3(crest.mul(.064),0,current.mul(.026))).normalize()
  const stream=new T.Mesh(new T.PlaneGeometry(8,49).rotateX(-Math.PI/2),water)
  stream.name='River'
  stream.position.set(2.51,waterHeight,0)
  stream.receiveShadow=true
  scene.add(stream)

  // A shallow shingle margin. Leave the line of hoof prints free.
  const rock=new T.IcosahedronGeometry(1,1)
  const stones=new T.InstancedMesh(rock,new T.MeshStandardNodeMaterial({roughness:.73}),415)
  const object=new T.Object3D()
  for(let i=0;i<stones.count;i++){
    const z=random()*15-6,base=i<262?.64+.68*random():3.63+.91*random()
    const size=.018+.143*random()**3
    const x=z>-.6&&z<5.4?Math.max(base,.687+1.48*size):base
    object.position.set(x,bank(x,z)-size*.14,z)
    object.scale.set(size,.33*size+.027*random(),size*(.6+.78*random()))
    object.rotation.set(.21*random(),TAU*random(),.23*random())
    if(Math.abs(z)<.38)object.scale.multiplyScalar(.18)
    object.updateMatrix()
    stones.setMatrixAt(i,object.matrix)
    stones.setColorAt(i,c.set(i%4?0x686457:0x867c6a).multiplyScalar(.49+random()*.83))
  }
  stones.castShadow=stones.receiveShadow=true
  scene.add(stones)

  const blades=[],dyes=[]
  for(let i=0;i<485;i++){
    const x=i<352?-1.06-4*random():4.5+2.6*random(),z=-6+14*random()
    for(let j=0;j<10;j++){
      const a=TAU*random(),dx=.079*Math.cos(a),dz=.079*Math.sin(a)
      const u=x+dx,v=z+dz,y=bank(u,v)-.012,h=.039+.206*random()
      blades.push(u,y,v,u-.14*dz,y,v+.14*dx,u+dx,y+h,v+dz)
      c.set(0x85793c).multiplyScalar(.51+.74*random())
      for(let k=0;k<3;k++){
        const w=k===2?1.67:.48
        dyes.push(c.r*w,c.g*w,c.b*w)
      }
    }
  }
  const grass=new T.BufferGeometry()
  grass.setAttribute('position',new T.Float32BufferAttribute(blades,3))
  grass.setAttribute('color',new T.Float32BufferAttribute(dyes,3))
  grass.computeVertexNormals()
  const rushes=new T.Mesh(grass,new T.MeshStandardNodeMaterial({vertexColors:true,side:T.DoubleSide}))
  rushes.receiveShadow=true
  scene.add(rushes)

  // Two distant silhouettes. Keep radius constant down each curtain.
  // Mist depends on elevation, so changing the outline never stretches
  // a depth gradient down the triangles under a peak.
  const air=uniform(scene.background)
  for(let k=0;k<2;k++){
    const ridge=new T.PlaneGeometry(1,1,1184,1),p=ridge.attributes.position
    const radius=15.4+5.9*k
    for(let i=0;i<p.count;i++){
      const a=p.getX(i)*TAU
      const u=a+.042*Math.sin(6*a+2*k)+.009*Math.cos(21*a)
      const peak=2.63+2.36*k+.7*Math.sin(5*u+1.93*k)+.45*Math.cos(9*u+3*k)
        +.142*Math.cos(23*u)+.106*Math.sin(44*u)+.076*Math.cos(77*u)
        +.051*Math.sin(139*u)+.03*Math.sin(228*u)+.013*Math.cos(367*u)
      p.setXYZ(i,Math.sin(a)*radius,p.getY(i)>0?peak:-1,Math.cos(a)*radius)
    }
    const mist=new T.MeshBasicNodeMaterial({side:T.BackSide,fog:false})
    const amount=smoothstep(-.32,3.83+k,positionWorld.y).mul(k?.158:.322).add(k?.086:.184)
    mist.colorNode=mix(air,color(k?0x687881:0x4a605d),amount)
    const hill=new T.Mesh(ridge,mist)
    hill.name=k?'High ridge':'Foothills'
    scene.add(hill)
  }
  return seconds=>{
    clock.value=seconds
    drink.value=smooth(3.9,3.12,seconds)
  }
}

const presets={
  morning:{sky:0xf5dfbe,sun:0xffd5a2,power:3.37,fill:1.55,direction:[4.6,3.41,2.38]},
  overcast:{sky:0xc9d2d3,sun:0xf5f6ff,power:1.27,fill:2.34,direction:[1.28,6.1,2.63]},
  back:{sky:0xf3d3ab,sun:0xffdfb8,power:4.71,fill:1.89,direction:[-3,2.9,-4.76]}
}

export function makeShot() {
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.032,53)
  const stag=makeRedStag({ground:makeSurface({height:bank}),waterHeight})
  scene.background=new T.Color()
  const stage=river(scene,stag.pose.paws)
  const sky=new T.HemisphereLight(0xdce9fa,0xb0977e),sun=new T.DirectionalLight()
  sun.castShadow=true
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.normalBias=.0025
  sun.shadow.bias=-.00013
  Object.assign(sun.shadow.camera,{left:-3.6,right:3.6,bottom:-3.6,top:3.6,near:.25,far:16})
  sun.shadow.camera.updateProjectionMatrix()
  sun.target.position.set(.13,.74,1.13)
  scene.add(sky,sun,sun.target,stag.root)
  scene.fog=new T.Fog(0xffffff,7.83,25)
  function lighting(key) {
    const light=presets[key]
    scene.background.set(light.sky)
    scene.fog.color.copy(scene.background)
    sun.color.set(light.sun)
    sun.position.fromArray(light.direction).add(sun.target.position)
    sun.intensity=light.power
    sky.intensity=light.fill
  }
  let gate=0
  function resize(w,h) {
    camera.aspect=w/h
    gate=0
  }
  function lens(distance) {
    // Keep the 50 mm lens. Open the gate for the full-body shot, with
    // headroom for the rack and enough width during the forward reach.
    const aspect=camera.aspect
    const size=distance<4?Math.max(36,20.8*aspect):Math.max(36,31.8*aspect,30/Math.min(1,aspect))
    if(size===gate)return
    gate=camera.filmGauge=size
    camera.setFocalLength(50)
  }
  const aim=new T.Vector3(),offset=new T.Vector3()
  function frame(seconds,distance,angle) {
    lens(distance)
    const pose=stag.drinking(seconds)
    stag.setLevel(distance<4?0:distance<7?1:2)
    stage(seconds)
    if(distance<4){
      aim.lerpVectors(pose.head,pose.muzzle,.39)
      aim.y+=.171-.079*pose.lift
    }else{
      const arc=Math.sin(Math.PI*pose.lift)
      aim.set(.175+.121*(1-pose.lift)+.129*arc,.806+.412*pose.lift+(angle<0?-.061:.023),0).applyMatrix4(pose.matrix)
    }
    const a=angle*Math.PI/180
    const elevation=(distance<4?.066:.032)+.113*(1-pose.lift)
    offset.copy(pose.forward).multiplyScalar(Math.sin(a)).addScaledVector(pose.across,Math.cos(a))
    offset.y=Math.tan(elevation)
    camera.position.copy(offset.setLength(distance)).add(aim)
    camera.lookAt(aim)
    camera.updateMatrixWorld()
  }
  function dispose() {
    stag.dispose()
    scene.traverse(object=>{
      if(object.isInstancedMesh||object.isLight)object.dispose?.()
      object.geometry?.dispose()
      object.material?.dispose()
    })
    scene.clear()
  }
  lighting('morning')
  return {scene,camera,stag,resize,frame,lighting,dispose}
}

export async function start() {
  const canvas=document.querySelector('canvas'),time=document.querySelector('#time')
  const play=document.querySelector('#play'),output=document.querySelector('output')
  const angle=document.querySelector('#angle'),light=document.querySelector('#light'),distance=document.querySelector('#distance')
  const renderer=new T.WebGPURenderer({canvas,antialias:true})
  await renderer.init()
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.toneMapping=T.AgXToneMapping
  renderer.toneMappingExposure=1.19
  const shot=makeShot()
  const labels=Array.from({length:drinkingDuration*100+1},(_,i)=>(i/100).toFixed(2)+' / '+drinkingDuration.toFixed(2))
  time.max=drinkingDuration
  let playing=false,request=0,previous=0,seconds=0,view=42,metres=5
  function draw() {
    shot.frame(seconds,metres,view)
    renderer.render(shot.scene,shot.camera)
    output.textContent=labels[Math.round(seconds*100)]
    time.valueAsNumber=seconds
  }
  function pause() {
    playing=false
    cancelAnimationFrame(request)
    play.textContent=seconds>=drinkingDuration?'Replay':'Play'
  }
  function tick(now) {
    const elapsed=now-previous
    if(elapsed>=1000/60-.3){
      seconds=Math.min(drinkingDuration,seconds+elapsed/1000)
      previous=now
      draw()
      if(seconds===drinkingDuration)pause()
    }
    if(playing)request=requestAnimationFrame(tick)
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    renderer.setPixelRatio(Math.min(1.65,devicePixelRatio))
    renderer.setSize(w,h,false)
    shot.resize(w,h)
    draw()
  }
  play.onclick=()=>{
    if(playing)return pause()
    if(seconds===drinkingDuration)seconds=0
    playing=true
    play.textContent='Pause'
    previous=performance.now()
    request=requestAnimationFrame(tick)
  }
  time.oninput=()=>{seconds=time.valueAsNumber;pause();draw()}
  distance.onchange=()=>{metres=Number(distance.value);draw()}
  angle.onchange=()=>{view=Number(angle.value);draw()}
  light.onchange=()=>{shot.lighting(light.value);draw()}
  const hide=()=>{if(document.hidden)pause()}
  document.addEventListener('visibilitychange',hide)
  window.addEventListener('resize',resize)
  window.addEventListener('pagehide',event=>{
    pause()
    if(event.persisted)return
    document.removeEventListener('visibilitychange',hide)
    window.removeEventListener('resize',resize)
    shot.dispose()
    renderer.dispose()
  })
  resize()
}
