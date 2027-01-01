import * as T from 'three/webgpu'
import {cameraPosition,fog,interleavedGradientNoise,materialOpacity,mix,positionView,positionWorld,
  positionWorldDirection,screenCoordinate,smoothstep,uniform,uv,vec3} from 'three/tsl'
import {airProfile,createMistBanks,createWeather,presets,transmission} from 'allweatherjs'
import {loadTextures} from 'groundsjs'
import {makeSurface} from '../src/frame.js'
import {drinkingDuration,makeRedStag} from '../src/stag.js'
import {grounds,makeBank,makeShingle,trail,waterHeight} from './stag-bank.js'
import {makeReeds,plantVisibility} from './stag-wood.js'
import {rootHeights,streamTrees} from './stag-trees.js'
import {loadCharts,loadWood} from './stag-beech.js'
import {makeWater} from './stag-water.js'
import {mountTour} from './stag-views.js'

// Sheet order. Each row is time in seconds, distance, angle and light.
export const photos=[
  [5.6,5,42,'overcast'],[2.2,8,0,'back'],[14,8,-46,'back'],
  [4.8,5,42,'back'],[4.7,2.5,0,'morning'],[8.2,8,-46,'morning'],
  [5.6,5,0,'morning'],[2.2,5,0,'back'],[2.2,2.5,42,'morning']
]

const lights={
  morning:{hour:7.57,north:-132,preset:'fair',fog:.385,power:6.62,fill:3.34},
  overcast:{hour:10,north:-126,preset:'cloudy',fog:.35,power:3.22,fill:4.39},
  back:{hour:7.06,north:-145,preset:'clear',fog:.33,power:7.57,fill:3.42}
}

function morning(scene,bank,sun,sky,direction) {
  // AllWeatherJS solar and atmospheric state, evaluated once per light
  // change. Use the same horizon for sky, reflected sky and ground haze.
  const horizon=uniform(scene.background),ray=uniform(direction)
  const beam=uniform(new T.Color()),thickness=uniform(0),distance=uniform(5)
  // One fixed screen pattern for sky and distant haze. Compensate for
  // the AgX highlight roll-off to spread rounding over one 8-bit step.
  const dither=interleavedGradientNoise(screenCoordinate.xy).sub(.5)
  function air(view) {
    const facing=view.dot(ray).max(0),altitude=smoothstep(.02,.84,view.y)
    const blue=mix(horizon,vec3(.265,.47,.68),altitude)
    const colour=blue.add(beam.mul(facing.pow(10).mul(.8).add(facing.pow(82).mul(1.34)).add(facing.pow(1750).mul(9))))
    return colour.mul(colour.min(6.7).mul(.0124).add(.0175).mul(dither).add(1))
  }
  const view=positionWorldDirection
  const disk=smoothstep(.999973,.999996,view.dot(ray))
  scene.backgroundNode=air(view).add(beam.mul(disk.mul(12)))
  const depth=positionView.z.negate().sub(distance).sub(1.42).max(0)
  const low=smoothstep(.3,5.6,positionWorld.y).mul(-.49).add(1)
  const sight=positionWorld.sub(cameraPosition).normalize()
  const forward=smoothstep(.71,.99,sight.dot(ray))
  const path=depth.mul(thickness).mul(low).mul(mix(.59,1.14,forward))
  const distant=smoothstep(7.7,16.1,depth)
  const opacity=mix(path.mul(path).negate().exp().oneMinus(),1,distant)
  const haze=mix(vec3(.048,.092,.093),air(sight),smoothstep(.04,.94,opacity).max(forward.mul(.86)))
  scene.fogNode=fog(haze,opacity)
  const mist=createMistBanks({scene,origin:{x:-2,z:-4},radius:21,count:146,seed:639,
    groundAt(x,z){
      if(trail(x,z)<4.2||(x<4&&z>-4.7||z>2.5)&&trail(x,z)<9.7)return NaN
      return Math.max(waterHeight,bank.at(x,z))
    }})
  // Wisps drift through the water plane. Lose density just above the
  // surface, before the water's depth test can cut across a bright wisp.
  const source=mist.mesh.material
  const wisp=new T.MeshBasicNodeMaterial({map:source.map,side:source.side,forceSinglePass:true,
    transparent:true,depthWrite:false,fog:false})
  wisp.color=source.color
  const shore=smoothstep(waterHeight,waterHeight+.13,positionWorld.y)
  const edge=smoothstep(0,.09,uv().y.min(uv().y.oneMinus()))
  wisp.opacityNode=materialOpacity.mul(shore).mul(edge)
  mist.mesh.material=wisp
  let state
  function lighting(key) {
    const light=lights[key]
    const weather=createWeather({preset:{...presets[light.preset],fog:light.fog,speed:1.2},
      seed:319,latitude:49,day:269,hour:light.hour,north:light.north,timeScale:0})
    const s=state=weather.state
    direction.copy(s.sun)
    sun.color.copy(s.tint)
    sun.position.copy(sun.target.position).addScaledVector(direction,30)
    sun.intensity=light.power*s.sunlight
    sky.intensity=light.fill*s.ambient
    const warmth=s.sunset*.59
    scene.background.copy(s.horizon).lerp(s.tint,warmth).multiplyScalar(1.55)
    beam.value.copy(s.tint).multiplyScalar(s.sunlight*(.34+2.31*s.sunset))
    // Compress the visibility range to the depth of this small set.
    thickness.value=.52*(1-transmission(airProfile(s),100,1,1))
  }
  function update(camera,seconds,metres) {
    state.time=seconds
    distance.value=metres
    mist.update(camera,state,.81)
    wisp.opacity=source.opacity
  }
  return {lighting,update,dispose(){wisp.dispose();mist.dispose()}}
}

export function makeShot(maps,{sun=new T.DirectionalLight(),canopyShadow,disposeLight,reflectionScale}={}) {
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.032,53)
  const stag=makeRedStag({ground:makeSurface({height:grounds.at}),waterHeight})
  scene.background=new T.Color()
  const sky=new T.HemisphereLight(0xdce9fa,0xb0977e)
  sun.castShadow=true
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.normalBias=.0025
  sun.shadow.bias=-.000065
  sun.shadow.radius=1.42
  Object.assign(sun.shadow.camera,{left:-3.6,right:3.6,bottom:-3.6,top:3.6,near:.25,far:43})
  sun.shadow.camera.updateProjectionMatrix()
  if(canopyShadow){
    canopyShadow.camera.copy(sun.shadow.camera)
    canopyShadow.camera.layers.set(1)
  }
  sun.target.position.set(.13,.74,1.96)
  const direction=new T.Vector3(),bank=makeBank(maps,stag.pose.paws,direction)
  const rocks=makeShingle(bank),sites=streamTrees(bank),floor=rootHeights(bank,sites)
  const plants=makeReeds(bank,rocks,sites,direction)
  const cullPlants=plantVisibility(plants)
  const stream=makeWater(bank,rocks,stag,reflectionScale)
  const air=morning(scene,bank,sun,sky,direction)
  scene.add(sky,sun,sun.target,bank.mesh,rocks.mesh,plants,stream.mesh,stag.root)
  const wind={x:0,z:0},view=new T.PerspectiveCamera()
  let gate=0,pixels=1080,wood
  function lighting(key) {
    air.lighting(key)
    sun.updateMatrixWorld()
    sun.target.updateMatrixWorld()
    sun.shadow.updateMatrices(sun)
    if(canopyShadow){
      canopyShadow.updateMatrices(sun)
      canopyShadow.needsUpdate=true
    }
  }
  function setWood(next) {
    wood?.dispose()
    wood=next
    if(wood.group.parent!==scene)scene.add(wood.group)
    if(canopyShadow)canopyShadow.needsUpdate=true
  }
  function resize(w,h,bufferHeight=h) {
    pixels=bufferHeight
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
  function frame(seconds,distance,angle,world=false) {
    lens(distance)
    const pose=stag.drinking(seconds)
    stag.setLevel(distance<4?0:distance<7?1:2)
    if(distance<4){
      aim.lerpVectors(pose.head,pose.muzzle,.39)
      aim.y+=.171-.079*pose.lift
    }else{
      const arc=Math.sin(Math.PI*pose.lift)
      aim.set(.175+.121*(1-pose.lift)+.129*arc,.806+.412*pose.lift+(angle<0?-.061:.023),0).applyMatrix4(pose.matrix)
    }
    const a=angle*Math.PI/180
    const elevation=(distance<4?.066:.032)+.113*(1-pose.lift)
    // The tour tracks the stag without orbiting him as he turns. Reference
    // photos keep their original angles relative to the body.
    if(world)offset.set(Math.sin(a),0,Math.cos(a))
    else offset.copy(pose.forward).multiplyScalar(Math.sin(a)).addScaledVector(pose.across,Math.cos(a))
    offset.y=Math.tan(elevation)
    camera.position.copy(offset.setLength(distance)).add(aim)
    camera.lookAt(aim)
    expose(seconds,distance,elevation)
  }
  function expose(seconds,distance,elevation) {
    camera.updateMatrixWorld()
    cullPlants(camera)
    if(wood){
      // A low reflected eye can see shoots above the direct frame.
      // Widen just the culling projection. Do not move the film camera.
      view.copy(camera,false)
      view.far=distance+18
      view.updateProjectionMatrix()
      const m=view.projectionMatrix.elements,pad=Math.tan(2*elevation)*m[5]
      m[5]/=1+pad*.5
      m[9]=pad/(2+pad)
      wood.update(view,seconds,wind,pixels,canopyShadow??sun.shadow)
    }
    stream.update(seconds)
    air.update(camera,seconds,distance)
  }
  function dispose() {
    wood?.dispose()
    floor.dispose()
    disposeLight?.()
    air.dispose()
    stag.dispose()
    maps?.dispose()
    const materials=new Set()
    scene.traverse(object=>{
      if(object.isInstancedMesh||object.isLight)object.dispose?.()
      object.geometry?.dispose()
      if(object.material)materials.add(object.material)
    })
    for(const material of materials)material.dispose()
    scene.clear()
  }
  lighting('morning')
  return {scene,camera,stag,sites,sun,sky,floor,setWood,resize,frame,expose,lighting,dispose}
}

// Use the real shadow, reflection and colour targets. Each distance picks
// a different skin. At 3.54 s there are also moving drops under the chin.
// Present the requested frame in the same task, before the next paint.
export function rehearse(shot,renderer) {
  for(const [distance,angle] of [[2.5,42],[5,0],[8,-46]]){
    shot.frame(3.54,distance,angle)
    renderer.render(shot.scene,shot.camera)
  }
}

export async function start() {
  const output=document.querySelector('canvas')
  const params=new URLSearchParams(location.search),backend=params.get('backend')
  const film=params.has('film')?await import('./stag-film.js'):null
  const canvas=film?document.createElement('canvas'):output
  const renderer=new T.WebGPURenderer({canvas,antialias:true,forceWebGL:backend==='gl'})
  let shaderError
  async function init(){
    try{
      await renderer.init()
    }catch(cause){
      const api=backend==='gl'?'WebGL 2':backend==='gpu'?'WebGPU':'WebGPU or WebGL 2'
      throw new Error('This device could not start '+api+' for the red stag study.',{cause})
    }
    // Keep automatic fallback for normal visits. An explicit GPU check must run natively.
    if(backend==='gpu'&&!renderer.backend.isWebGPUBackend){
      renderer.dispose()
      throw new Error('WebGPU is unavailable. Open the study with WebGL 2 instead.')
    }
    output.dataset.backend=renderer.backend.isWebGPUBackend?'gpu':'gl'
    if(renderer.backend.isWebGLBackend){
      // Shader linking can fail asynchronously during the detailed forest warm-up.
      renderer.debug.onShaderError=(gl,program)=>{
        shaderError=new Error('WebGL 2 cannot draw the red stag study on this device. Try WebGPU.',
          {cause:gl.getProgramInfoLog(program)})
      }
    }
  }
  const [maps,stock,forest]=await Promise.all([
    loadTextures(undefined,4),loadWood(),import('./stag-canopy.js'),init()
  ])
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.toneMapping=T.AgXToneMapping
  renderer.toneMappingExposure=1.19
  // The film is not drawn in real time and can afford a full-size mirror.
  const shot=makeShot(maps,{...forest.forestSun(),reflectionScale:film?1:undefined})
  const photo=photos[Number(params.get('photo'))-1]
  if(film)shot.lighting('back')
  else if(photo)shot.lighting(photo[3])
  shot.setWood(forest.firstWood(stock,shot.sites,shot))
  function render() {
    renderer.render(shot.scene,shot.camera)
    if(shaderError)throw shaderError
  }
  const tour=film?null:mountTour(shot,canvas,render,drinkingDuration,photo)
  const take=film?.makeFilm(shot,canvas,output,render)
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    renderer.setPixelRatio(Math.min(1.65,devicePixelRatio,Math.sqrt(2560*1440/(w*h))))
    renderer.setSize(w,h,false)
    shot.resize(w,h,canvas.height)
    tour.draw()
  }
  window.addEventListener('pagehide',event=>{
    tour?.stop()
    if(event.persisted)return
    tour?.dispose()
    if(take)delete window.film
    window.removeEventListener('resize',resize)
    shot.dispose()
    renderer.dispose()
  })
  if(film){
    renderer.setPixelRatio(1)
    renderer.setSize(film.width,film.height,false)
    shot.resize(film.width,film.height)
    await take.frame(0)
  }else{
    window.addEventListener('resize',resize)
    resize()
  }
  document.querySelector('#error').hidden=true
  output.dataset.preview='1'
  const [charts]=await Promise.all([
    loadCharts(),new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  ])
  const stand=forest.fullWood(stock,shot.sites,charts,shot)
  shot.scene.add(stand.group)
  try{
    await stand.warm(renderer,shot.scene,shot.camera)
  }catch(error){
    stand.dispose()
    throw error
  }
  shot.setWood(stand)
  rehearse(shot,renderer)
  if(take){
    await take.frame(0)
    window.film=take
  }else{
    tour.draw()
    tour.start()
  }
}
