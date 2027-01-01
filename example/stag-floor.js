import * as T from 'three/webgpu'
import {attribute,mix,normalLocal,positionWorld,smoothstep,texture,transformNormalToView,uniform,vec2,vec3} from 'three/tsl'
import {random} from 'weedsjs/grass'
import {weatherTexture} from 'geolojs/webgpu'
import {smooth,TAU} from '../src/frame.js'

// The first two channels are paint. Pack signed slopes in the other
// two so distant marks filter with their colour. Heights are in metres.
function reliefMap(map,height,step) {
  const {data,width:w,height:h}=map.image
  for(let z=0;z<h;z++)for(let x=0;x<w;x++){
    const i=z*w+x
    const dx=height[z*w+(x+w-1)%w]-height[z*w+(x+1)%w]
    const dz=height[(i+w*h-w)%(w*h)]-height[(i+w)%(w*h)]
    data[4*i+2]=128+Math.round(127*T.MathUtils.clamp(dx/(2*step),-1,1))
    data[4*i+3]=128+Math.round(127*T.MathUtils.clamp(dz/(2*step),-1,1))
  }
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.anisotropy=4
  map.needsUpdate=true
  return map
}

// Record the drinking stance once. Earlier, softer prints break up the
// churned silt. Nothing moves with the feet as the animal turns away.
export function hoofMarks(paws) {
  const w=512,h=256,step=3.2/w,rand=random(371)
  const data=new Uint8Array(w*h*4),height=new Float32Array(w*h)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=(i+.5-w/2)*step,z=(j+.5-h/2)*step
    const bank=smooth(-1.48,-.17,x)*smooth(.91,.67,x)
    const edge=Math.abs(z+.053*Math.sin(x*5))+.06*Math.cos(z*16+x*8)+.025*Math.sin(z*45-x*29)
    const trodden=bank*smooth(.65,.12,edge)
    const k=j*w+i
    data[4*k]=Math.round(255*trodden)
    data[4*k+1]=128
    height[k]=trodden*(.0017*Math.cos(x*38+z*19)+.0012*Math.sin(z*53-9*x)+.0013*(rand()-.5))
  }
  // Twin soles follow the 88 mm long, tapering hoof in stag-body.js.
  function press(x,z,angle,depth) {
    const c=Math.cos(angle),s=Math.sin(angle)
    const u=x/step+w/2,v=z/step+h/2
    for(let j=Math.max(0,Math.floor(v)-11);j<h&&j<=v+11;j++)for(let i=Math.max(0,Math.floor(u)-11);i<w&&i<=u+11;i++){
      const dx=(i+.5-u)*step,dz=(j+.5-v)*step
      const t=(dx*c+dz*s)/.044
      const lateral=(Math.abs(dz*c-dx*s)-.017-.0035*t)/(.016*(1-.26*t))
      const q=t*t+lateral*lateral
      if(q>2.65)continue
      const sole=smooth(1.13,.46,q),lip=smooth(.8,1.3,q)*smooth(2.65,1.3,q)
      const k=j*w+i,cut=depth*(sole-.27*lip)*(.78+.36*rand())
      height[k]-=.009*cut
      data[4*k+1]=Math.round(128-104*cut)
    }
  }
  for(let i=0;i<24;i++)press(.69-1.83*rand(),(rand()-.5)*.84,1.6*rand()-.62,.23+.49*rand())
  for(const {position} of paws)press(position.x,position.z,0,1)
  return reliefMap(new T.DataTexture(data,w,h),height,step)
}

// Use one periodic field for the soft moss and the more sharply defined
// litter. A second, larger sample breaks up repeated groups along the path.
const tileSize=2.56
export function litterTile() {
  const size=512,step=tileSize/size,rand=random(201)
  const map=weatherTexture(size,927),{data}=map.image
  const height=new Float32Array(size*size)
  for(let k=0;k<data.length;k+=4){
    height[k/4]=.0046*(data[k]/255-.5)+.0018*(data[k+1]/255-.5)+.00085*(data[k+2]/255-.5)
    data[k+1]=data[k]
    data[k]=128
  }
  // Draw over the wrap seam. Dark stems and contact shade go below
  // neutral red. Ochre blades with a raised midrib go above it.
  function drop(x,z,stick) {
    const angle=TAU*rand(),c=Math.cos(angle),s=Math.sin(angle)
    const length=stick?.085+.16*rand():.052+.042*rand()
    const width=stick?.003+.003*rand():length*(.23+.13*rand())
    const tone=stick?56+32*rand():165+65*rand()
    const r=Math.ceil((length*.5+width)/step+1)
    for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
      const t=2*(i*c+j*s)*step/length
      if(Math.abs(t)>1)continue
      const d=(j*c-i*s)*step/width+(stick?1.9*t*t-.47*Math.sin(t*5):.17*t*t)
      const edge=stick?.92-.38*t:(1-t*t)**.69*(1-.18*t+.044*Math.sin(t*23))
      const k=(z+j+size)%size*size+(x+i+size)%size
      if(Math.abs(d)<edge){
        const ridge=1-Math.abs(d)/edge
        height[k]+=(stick?.004:.002)+.002*ridge
        data[4*k]=Math.round(tone+(d>0?0:-14)+10*ridge)
      }else if(Math.abs(d)<edge+.34&&data[4*k]===128)data[4*k]=102
    }
  }
  for(let i=0;i<42;i++){
    const x=rand()*size,z=rand()*size,n=3+Math.floor(rand()*10)
    for(let j=0;j<n;j++){
      const radius=rand()**1.4*.56/step,a=rand()*TAU
      drop(Math.round(x+radius*Math.cos(a)),Math.round(z+radius*Math.sin(a)),rand()<.113)
    }
  }
  return reliefMap(map,height,step)
}

export function soilMaterial(maps,paws,transmission,waterHeight) {
  const material=new T.MeshStandardNodeMaterial()
  const layer=attribute('bankCover','vec3'),wet=layer.y
  const level=positionWorld.y.sub(waterHeight)
  let rim=level
  const shore=wet.mul(smoothstep(-.015,0,level))
  let colour=mix(vec3(.18,.139,.088),vec3(.081,.095,.028),layer.x)
  let roughness=mix(.93,.51,shore)
  if(maps){
    // World metres keep the grains round on the coarser outer grid.
    const uv=positionWorld.xz.mul(.86),stone=texture(maps.gravel,uv)
    const lawn=texture(maps.lawn,positionWorld.zx.mul(.71))
    const grain=texture(maps.gravelNormal,uv).rg.sub(.5)
    const tracks=hoofMarks(paws),litter=litterTile()
    const print=texture(tracks,positionWorld.xz.mul(vec2(1/3.2,1/1.6)).add(.5))
    const fall=texture(litter,positionWorld.xz.mul(1/tileSize))
    const drift=texture(litter,positionWorld.zx.mul(.153)).g
    const patch=mix(fall.g,drift,.46),variation=patch.sub(.5)
    // Capillary rise follows the coarse soil and individual grains,
    // not a straight isoline on the triangulated bank.
    rim=level.add(fall.g.sub(.5).mul(.025)).add(stone.r.sub(.5).mul(.012))
    const land=smoothstep(.002,.023,rim)
    const grass=smoothstep(.04,.96,layer.x.add(lawn.g.sub(.064).mul(1.55))
      .sub(stone.r.sub(.52).mul(.36)).add(variation.mul(.84))).mul(land)
    const cut=print.g.mul(-2).add(1)
    const churn=smoothstep(.04,.83,print.r.mul(stone.g.mul(.83).add(.71).add(variation.mul(1.49))))
      .mul(grass.oneMinus()).mul(land)
    const earth=stone.rgb.mul(mix(vec3(.32,.3,.28),vec3(.236,.186,.141),land))
    const silt=vec3(.089,.055,.032).mul(stone.r.mul(.71).add(.66)).mul(cut.mul(-.53).add(1))
    const turf=lawn.rgb.mul(vec3(1.74,1.34,1.5))
    const moss=smoothstep(.39,.65,patch.add(lawn.g.sub(.067))).mul(grass)
    const cushion=mix(vec3(.032,.052,.012),vec3(.121,.15,.035),fall.g)
    const soil=mix(mix(earth,silt,churn),turf,grass)
    const base=mix(soil,cushion,moss).mul(variation.mul(.81).mul(land).add(1))

    const cover=land.mul(grass.mul(.44).add(.56)).mul(smoothstep(.22,.62,drift)).mul(churn.mul(-.84).add(1))
    const dye=fall.r.sub(128/255)
    const ochre=mix(vec3(.065,.027,.009),vec3(.28,.158,.051),dye.mul(1.96))
    colour=mix(base,ochre,smoothstep(.025,.16,dye).mul(cover)).mul(dye.min(0).mul(2.15).mul(cover).add(1))
    const ruts=print.ba.sub(128/255).mul(churn.mul(1.8))
    const humus=fall.ba.sub(128/255).mul(cover.add(moss).mul(1.25).add(.24).mul(land))
    const relief=grain.mul(vec2(1,-1)).mul(mix(.68,.16,grass.max(churn))).add(ruts).add(humus)
    material.normalNode=transformNormalToView(normalLocal.add(vec3(relief.x,0,relief.y)))
    roughness=mix(mix(roughness,grass.mul(.106).add(.852),land),cut.mul(-.25).add(.76),churn)
    material.addEventListener('dispose',()=>{tracks.dispose();litter.dispose()})
  }
  const band=smoothstep(-.035,-.005,rim).mul(smoothstep(.002,.022,rim).oneMinus())
  let light=layer.z.mul(wet.mul(-.53).add(1)).mul(band.mul(-.44).add(1))
  for(const paw of paws){
    const gap=positionWorld.sub(uniform(paw.position)).mul(vec3(11,24,15))
    light=light.mul(gap.dot(gap).negate().exp().mul(-.69).add(1))
  }
  material.colorNode=colour.mul(light).mul(transmission)
  material.roughnessNode=roughness
  return material
}
