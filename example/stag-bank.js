import * as T from 'three/webgpu'
import {attribute,mix,normalLocal,positionWorld,smoothstep,texture,transformNormalToView,uniform,vec3} from 'three/tsl'
import {createGrounds} from 'groundsjs/height'
import {computeShoreWetness} from 'wateryjs'
import {compile,heightAt,stream,surfaceData} from 'geolojs'
import {stoneMaterial,surfaceMaps,weatherTexture} from 'geolojs/webgpu'
import {mesh as stoneMesh} from 'geolojs/three'
import {smooth,TAU} from '../src/frame.js'

export const waterHeight=-.035

// Cross-stream coordinates in metres. The reach at the lip and along the
// walk retains the original bed. The bend opens towards the morning light.
export function bend(z) {
  return -.055*Math.sin(z*3.1)-.022*Math.sin(z*8.6)
    -4.7*smooth(-.86,-9.6,z)+3.95*smooth(-9,-17,z)
    +1.51*smooth(5.5,11,z)-3*smooth(11,19,z)
}

function bank(x,z) {
  const edge=x-bend(z),channel=smooth(.812,1.084,edge)*smooth(4.53,3.54,edge)
  const rise=Math.max(0,-x-1.3,edge-4.1)
  const humus=smooth(.5,4,rise)*(.14*Math.sin(x*1.52+z*.67)+.065*Math.cos(1.43*z-x*.57))
  return .011*Math.sin(5.1*x+.7*z)+.009*Math.cos(3.43*z-1.42*x)+.0031*Math.sin(9*x+7*z)
    -.198*channel+(1-channel)*(.075*rise+.18*smooth(4,8,Math.abs(z))+humus)
}

export const grounds=createGrounds({height:bank})

// Distance to the two parts of the track. Keep the places where he turns
// and plants a hoof open even in shots looking back across the stream.
export function trail(x,z) {
  return Math.min(Math.hypot(Math.max(-.91-x,0,x-.69),z),
    Math.hypot(x-.49,Math.max(-z,0,z-5.22)))
}

export function cover(x,z) {
  const edge=x-bend(z)
  const fleck=.12*Math.sin(4.8*x+2*z)+.07*Math.sin(9.3*z-2.7*x)+.055*Math.cos(17*x+10*z)
  return smooth(.23,.94,trail(x,z)+fleck)*smooth(.03,.76,Math.max(.88-edge,edge-4.07)+fleck)
}

// Dim the forest floor out of the opening. Use the same distribution
// on grass so the transition does not stop at the roots.
export function shade(x,z) {
  const edge=x-bend(z)
  const forest=smooth(.74,4.2,Math.max(-x,edge-3.54))
  const gaps=.17*Math.cos(3.35*x-.73*z)+.15*Math.sin(2.31*z+1.6*x)+.12*Math.cos(6.7*x-2.55*z)
  return 1-forest*(.71-.39*smooth(.06,.32,gaps))
}

function axis(start,...intervals) {
  const a=[start]
  for(const [end,n] of intervals){
    for(let i=1;i<=n;i++)a.push(start+(end-start)*i/n)
    start=end
  }
  return a
}

function soilMaterial(maps,paws) {
  const material=new T.MeshStandardNodeMaterial()
  const layer=attribute('bankCover','vec3'),wet=layer.y
  let grass=layer.x,earth=vec3(.18,.139,.088),turf=vec3(.081,.095,.028)
  if(maps){
    // World metres keep the grains round on the coarser outer grid.
    const uv=positionWorld.xz.mul(.86),stone=texture(maps.gravel,uv)
    const lawn=texture(maps.lawn,positionWorld.zx.mul(.71))
    const grain=texture(maps.gravelNormal,uv).rg.sub(.5)
    grass=smoothstep(.04,.96,grass.add(lawn.g.sub(.064).mul(1.55)).sub(stone.r.sub(.52).mul(.36)))
    earth=stone.rgb.mul(vec3(.32,.3,.28))
    turf=lawn.rgb.mul(vec3(1.78,1.38,1.56))
    const relief=vec3(grain.x,0,grain.y.negate()).mul(mix(.68,.16,grass))
    material.normalNode=transformNormalToView(normalLocal.add(relief))
  }
  let light=layer.z.mul(wet.mul(-.53).add(1))
  for(const paw of paws){
    const gap=positionWorld.sub(uniform(paw.position)).mul(vec3(11,24,15))
    light=light.mul(gap.dot(gap).negate().exp().mul(-.69).add(1))
  }
  material.colorNode=mix(earth,turf,grass).mul(light)
  material.roughnessNode=mix(.93,.51,wet)
  return material
}

export function makeBank(maps,paws) {
  const xs=axis(-28,[-7,12],[-1.2,28],[1.32,54],[3.46,12],[4.67,12],[9,17],[28,10])
  const zs=axis(-27,[-9,12],[-1,46],[5.7,99],[10,19],[27,11])
  const geometry=new T.PlaneGeometry(1,1,xs.length-1,zs.length-1)
  const p=geometry.attributes.position
  for(let i=0;i<p.count;i++)p.setXYZ(i,xs[i%xs.length],0,zs[Math.floor(i/xs.length)])
  grounds.apply(geometry,{absolute:true})
  const layer=new T.Float32BufferAttribute(new Float32Array(p.count*3),3)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),wet=computeShoreWetness(p.getY(i),waterHeight,.012,.066)
    const light=.91+.115*Math.sin(2.4*x-z)*Math.cos(1.83*z+x)+.07*Math.cos(4.6*z-3.1*x)
    layer.setXYZ(i,cover(x,z),wet,light*shade(x,z))
  }
  geometry.setAttribute('bankCover',layer)
  const mesh=new T.Mesh(geometry,soilMaterial(maps,paws))
  mesh.name='Forest bank'
  mesh.receiveShadow=true
  // Use exactly the drawn faces, including their diagonals, for rooting
  // plants, solving stone contacts and surveying the stream.
  const terrain={positions:p.array,indices:geometry.index.array}
  function darken(x,z,radius,amount) {
    for(let j=0;j<zs.length;j++){
      if(Math.abs(zs[j]-z)>radius)continue
      for(let i=0;i<xs.length;i++){
        if(Math.abs(xs[i]-x)>radius)continue
        const k=i+j*xs.length,r=Math.hypot(xs[i]-x,zs[j]-z)
        layer.setZ(k,Math.max(.163,layer.getZ(k)*(1-amount*smooth(radius,0,r))))
      }
    }
  }
  return {mesh,terrain,at:(x,z)=>heightAt(terrain,x,z),shade:darken}
}

// Gravel collects in short bars, with isolated larger stones at the
// outside of a bend. Exclude the swept radius before solving contacts.
export function makeShingle(bank) {
  const rand=stream(284,'left and right banks','shingle'),pieces=[],occupied=[]
  function place(edge,z,width,margin=.52) {
    const x=edge+bend(z),size=[width,width*(.37+.34*rand()),width*(.58+.36*rand())]
    const radius=.51*Math.hypot(...size)
    if(trail(x,z)<.31+radius||Math.hypot(x-1.22,z)<margin+radius||
      occupied.some(o=>Math.hypot(x-o.x,z-o.z)<radius+o.radius))return
    const [nx,ny,nz]=grounds.normal(x,z),yaw=rand()*TAU
    if(ny<.83&&width>.12)return
    const c=Math.cos(yaw),s=Math.sin(yaw)
    pieces.push({id:'stone'+pieces.length,kind:width>.38?'field':'pebble',x,z,yaw,size,
      tilt:-Math.atan2(nx*c+nz*s,ny),roll:Math.atan2(nz*c-nx*s,ny),
      transport:.51+.46*rand(),detailCap:width>.22?'near':width>.076?'mid':'far'})
    occupied.push({x,z,radius})
  }
  for(const [x,z,d] of [[4.13,-2.3,.77],[3.52,-2.7,.52],[4.3,1.31,.45],
    [1.32,-3.3,.49],[1.04,-1.92,.31],[3.91,5.1,.64],[1.07,6.56,.37]])place(x,z,d)
  for(let i=0;i<34;i++){
    const edge=i%2?3.92+.64*rand():.63+.57*rand(),z=rand()*16-8
    for(let j=0;j<13;j++)place(edge+.64*(rand()-.5),z+1.24*(rand()-.5),
      (.026+.19*rand()**3)*(j<4?1.44:.75))
  }
  for(let i=0;i<96;i++){
    const z=(i%2?-1:1)*(.28+1.33*rand()**1.7)
    place(.717+.215*rand(),z,.015+.063*rand()**2,.216)
  }
  for(const {x,z,radius} of occupied)bank.shade(x,z,1.28*radius,.84)
  const rocks=compile({pieces,seed:313,rock:'granite',terrain:bank.terrain})
  const surface=surfaceMaps(surfaceData('gneiss',{size:128,seed:42}))
  const weather=weatherTexture(96,811)
  const material=stoneMaterial('granite',{surface,weather,tile:.65,moss:.3,waterline:waterHeight})
  material.addEventListener('dispose',()=>{
    surface.map.dispose()
    surface.normalRoughness.dispose()
    weather.dispose()
  })
  const mesh=stoneMesh(rocks.cells[0],material)
  mesh.name='Washed granite'
  mesh.castShadow=mesh.receiveShadow=true
  return {mesh,occupied,contacts:rocks.objects}
}
