import * as T from 'three/webgpu'
import {attribute,cameraPosition,mix,normalWorldGeometry,positionWorld,smoothstep,texture,uniform,varying,vec3} from 'three/tsl'
import {createGrounds} from 'groundsjs/height'
import {airToWater,computeShoreWetness} from 'wateryjs'
import {compile,heightAt,stream,surfaceData} from 'geolojs'
import {stoneMaterial,surfaceMaps,weatherTexture} from 'geolojs/webgpu'
import {mesh as stoneMesh} from 'geolojs/three'
import {smooth,TAU} from '../src/frame.js'
import {soilMaterial} from './stag-floor.js'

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

// Snell's law limits the path in water even at a grazing air angle.
export function waterCosine(incident) {
  return incident.mul(incident).sub(1).mul(airToWater*airToWater).add(1).sqrt()
}

// Absorb on the way down and back up through the water column. The
// underlying clear-water coefficients come from WateryJS. Dissolved
// organic matter adds more loss at the blue end (wavelengths in nm).
function bedTransmission(sun) {
  const absorption=(nm,clear)=>clear+4.75*Math.exp(-.015*(nm-440))
  const loss=vec3(absorption(625,.32),absorption(545,.064),absorption(460,.035))
  const out=waterCosine(cameraPosition.sub(positionWorld).normalize().y).reciprocal()
  const incoming=waterCosine(uniform(sun).y).reciprocal()
  const length=varying(out.add(mix(incoming,1,.24)))
  return loss.mul(positionWorld.y.sub(waterHeight).min(0)).mul(length).exp()
}

export function makeBank(maps,paws,sun=new T.Vector3(0,1,0)) {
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
  const transmission=bedTransmission(sun)
  const mesh=new T.Mesh(geometry,soilMaterial(maps,paws,transmission,waterHeight))
  mesh.name='Forest bank'
  mesh.receiveShadow=true
  // Use exactly the drawn faces, including their diagonals, for rooting
  // plants, solving stone contacts and surveying the stream.
  const terrain={positions:p.array,indices:geometry.index.array}
  function darken(x,z,radius,amount,minimum=-Infinity) {
    for(let j=0;j<zs.length;j++){
      if(Math.abs(zs[j]-z)>radius)continue
      for(let i=0;i<xs.length;i++){
        if(Math.abs(xs[i]-x)>radius)continue
        const k=i+j*xs.length
        if(p.getY(k)<minimum)continue
        const r=Math.hypot(xs[i]-x,zs[j]-z)
        layer.setZ(k,Math.max(.163,layer.getZ(k)*(1-amount*smooth(radius,0,r))))
      }
    }
  }
  return {mesh,terrain,transmission,at:(x,z)=>heightAt(terrain,x,z),shade:darken}
}

function riverStone(transmission) {
  const surface=surfaceMaps(surfaceData('feldspar',{size:128,seed:42}))
  const material=stoneMaterial('granite',{surface,tile:.38,strength:.56})
  const weather=weatherTexture(128,811)
  const p=positionWorld,above=p.y.sub(waterHeight)
  const stain=texture(weather,p.xz.mul(1.63).add(p.y.mul(.57)))
  const fleck=texture(weather,p.zx.mul(6.94).sub(p.y.mul(2.07)))
  // Keep the splash line horizontal even on rolled rocks. Capillary
  // wetting varies over a few centimetres around the common water gauge.
  const level=above.add(stain.r.sub(.5).mul(.052)).add(fleck.g.sub(.5).mul(.011))
  const patina=attribute('patina','vec4')
  const wet=smoothstep(.001,.037,level).oneMinus()
  const top=smoothstep(.23,.82,normalWorldGeometry.y).mul(smoothstep(.064,.142,level))
  const moss=top.mul(smoothstep(.37,.59,stain.r.mul(.68).add(fleck.g.mul(.32))))
  const growth=mix(vec3(.019,.028,.008),vec3(.096,.126,.026),fleck.g)
    .mul(fleck.b.mul(.67).add(.63))
  const crystal=material.colorNode
  const grey=crystal.dot(vec3(.29,.57,.14))
  const mineral=mix(crystal,vec3(grey),.71).mul(patina.rgb).mul(stain.g.mul(.6).add(.67))
  material.colorNode=mix(mineral,growth,moss).mul(wet.mul(-.72).add(1)).mul(transmission)
  const dry=mix(material.roughnessNode,patina.a,.68)
  material.roughnessNode=mix(mix(dry,.95,moss),patina.a.mul(.47),wet)
  material.addEventListener('dispose',()=>{
    surface.map.dispose()
    surface.normalRoughness.dispose()
    weather.dispose()
  })
  return material
}

// Gravel collects in short bars, with isolated larger stones at the
// outside of a bend. Exclude the swept radius before solving contacts.
export function makeShingle(bank) {
  const rand=stream(284,'left and right banks','shingle'),pieces=[],occupied=[]
  function clear(x,z,radius) {
    return !occupied.some(o=>Math.max(o.x-x,0,x-o.x-o.apron)**2+(z-o.z)**2<(radius+o.radius)**2)
  }
  function place(edge,z,width,margin=.52,apron=0) {
    const x=edge+bend(z),size=[width,width*(.37+.34*rand()),width*(.58+.36*rand())]
    const radius=.51*Math.hypot(...size)
    if(trail(x,z)<.31+radius||Math.hypot(x-1.22,z)<margin+radius||
      !clear(x,z,radius))return
    const [nx,ny,nz]=grounds.normal(x,z),yaw=rand()*TAU
    if(ny<.83&&width>.12)return
    const c=Math.cos(yaw),s=Math.sin(yaw)
    // Flatten the large water-worn stones within their original clearance.
    if(width>.38)size[1]*=.79
    pieces.push({id:'stone'+pieces.length,kind:width>.38?'boulder':'pebble',x,z,yaw,size,
      tilt:-Math.atan2(nx*c+nz*s,ny),roll:Math.atan2(nz*c-nx*s,ny),
      transport:width>.38?.74+.25*rand():.51+.46*rand(),detailCap:width>.22?'near':width>.076?'mid':'far'})
    occupied.push({x,z,radius,apron})
  }
  // Keep the strip up to the old bank seat bare behind the large stone.
  place(3.85,-2.3,.77,.52,.28)
  for(const [x,z,d] of [[3.52,-2.7,.52],[4.3,1.31,.45],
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
  const grain=stream(313,'bank','mineral')
  for(const piece of pieces){
    const pebble=piece.kind==='pebble'
    if(pebble){
      const scale=.58+.42*grain()**.56
      piece.size=piece.size.map(d=>d*scale)
    }
    piece.embed=piece.size[1]*(pebble?.19+.25*grain():.09)
  }
  const rocks=compile({pieces,seed:313,rock:'granite',terrain:bank.terrain})
  const material=riverStone(bank.transmission)
  const mesh=stoneMesh(rocks.cells[0],material)
  const p=mesh.geometry.attributes.position
  const patina=new T.Float32BufferAttribute(new Float32Array(4*p.count),4)
  for(const [i,{vertex,vertices}] of mesh.userData.ranges.entries()){
    const tone=grain(),light=.78+.54*grain(),rough=.62+.36*grain()
    const [r,g,b]=tone<.29?[.91,.478,.183]:tone<.73?[.69,.558,.438]:[.32,.288,.267]
    let bottom=Infinity
    for(let j=vertex;j<vertex+vertices;j++){
      // Flatten the embedded underside against the actual drawn soil.
      // Retain the worn normals above it and stain the contact edge.
      const h=bank.at(p.getX(j),p.getZ(j)),dy=Math.max(0,p.getY(j)-h)
      p.setY(j,h+dy)
      bottom=Math.min(bottom,h+dy)
      const value=light*(.38+.62*smooth(0,pieces[i].size[1]*.28,dy))
      patina.setXYZW(j,r*value,g*value,b*value,rough)
    }
    rocks.objects[i].bottom=bottom
  }
  mesh.geometry.setAttribute('patina',patina)
  mesh.geometry.computeBoundingBox()
  mesh.geometry.computeBoundingSphere()
  mesh.name='Washed granite'
  mesh.castShadow=mesh.receiveShadow=true
  return {mesh,occupied,clear,contacts:rocks.objects}
}
