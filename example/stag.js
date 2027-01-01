import * as T from 'three/webgpu'
import {cameraPosition,fog,mix,positionView,positionWorld,positionWorldDirection,smoothstep,uniform,vec3} from 'three/tsl'
import {airProfile,createMistBanks,createWeather,presets,transmission} from 'allweatherjs'
import {loadTextures} from 'groundsjs'
import {makeSurface} from '../src/frame.js'
import {drinkingDuration,makeRedStag} from '../src/stag.js'
import {grounds,makeBank,makeShingle,trail,waterHeight} from './stag-bank.js'
import {makeWood,makeReeds,plantVisibility} from './stag-wood.js'
import {makeWater} from './stag-water.js'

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
  function air(view) {
    const facing=view.dot(ray).max(0),altitude=smoothstep(.02,.84,view.y)
    const blue=mix(horizon,vec3(.265,.47,.68),altitude)
    return blue.add(beam.mul(facing.pow(10).mul(.8).add(facing.pow(82).mul(1.34)).add(facing.pow(1750).mul(9))))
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
  let state
  function lighting(key) {
    const light=lights[key]
    const weather=createWeather({preset:{...presets[light.preset],fog:light.fog,speed:1.2},
      seed:319,latitude:49,day:269,hour:light.hour,north:light.north,timeScale:0})
    const s=state=weather.state
    direction.copy(s.sun)
    sun.color.copy(s.tint)
    sun.position.copy(sun.target.position).addScaledVector(direction,10)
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
  }
  return {lighting,update,dispose:mist.dispose}
}

export function makeShot(maps) {
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.032,53)
  const stag=makeRedStag({ground:makeSurface({height:grounds.at}),waterHeight})
  scene.background=new T.Color()
  const sky=new T.HemisphereLight(0xdce9fa,0xb0977e),sun=new T.DirectionalLight()
  sun.castShadow=true
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.normalBias=.0025
  sun.shadow.bias=-.00013
  sun.shadow.radius=1.42
  Object.assign(sun.shadow.camera,{left:-3.6,right:3.6,bottom:-3.6,top:3.6,near:.25,far:23})
  sun.shadow.camera.updateProjectionMatrix()
  sun.target.position.set(.13,.74,1.96)
  const direction=new T.Vector3(),bank=makeBank(maps,stag.pose.paws,direction)
  const rocks=makeShingle(bank),grove=makeWood(bank,direction)
  const plants=makeReeds(bank,rocks,grove,direction)
  const cullPlants=plantVisibility(grove,plants)
  const stream=makeWater(bank,rocks,stag)
  const air=morning(scene,bank,sun,sky,direction)
  scene.add(sky,sun,sun.target,bank.mesh,rocks.mesh,grove,plants,stream.mesh,stag.root)
  const {lighting}=air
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
    cullPlants(camera)
    stream.update(seconds)
    air.update(camera,seconds,distance)
  }
  function dispose() {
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
  const shot=makeShot(await loadTextures(undefined,4))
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
    renderer.setPixelRatio(Math.min(1.65,devicePixelRatio,Math.sqrt(1920*1080/(w*h))))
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
