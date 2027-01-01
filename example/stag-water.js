import * as T from 'three/webgpu'
import {Fn,If,attribute,cameraViewMatrix,fwidth,mix,positionViewDirection,positionWorld,
  reflector,sin,smoothstep,texture,uniform,vec2,vec3,vec4} from 'three/tsl'
import {bakeReach,createImpactRing,stoneSection,waterIndex} from 'wateryjs'
import {rippleSlopes} from 'wateryjs/still'
import {bend,waterCosine,waterHeight} from './stag-bank.js'

const midline=z=>2.55+bend(z)

function survey(bank,stones) {
  const {positions:p}=bank.terrain
  const sections=[]
  for(let i=2;i<p.length;i+=3){
    const s=p[i]
    if(s!==sections.at(-1)?.s)sections.push({s,halfWidth:2.55,depth:.17})
  }
  // In reach coordinates s runs downstream and y crosses the channel.
  const obstacles=[],identity=new T.Matrix4(),g=stones.mesh.geometry
  for(const [i,range] of stones.mesh.userData.ranges.entries()){
    const rock=stones.contacts[i]
    if(rock.bottom>=waterHeight||rock.top<=waterHeight||stones.occupied[i].radius<=.076)continue
    // Follow the outline where the rock actually meets the water.
    const {start,count,vertex,vertices}=range
    const points=g.attributes.position.array.subarray(3*vertex,3*(vertex+vertices))
    const indices=g.index.array.subarray(start,start+count).map(j=>j-vertex)
    const slice=stoneSection(points,indices,identity.elements,waterHeight)
    if(slice)obstacles.push({contours:slice.contours.map(loop=>loop.map(([z,x])=>[z,x-midline(z)]))})
  }
  const reach=bakeReach({sections,obstacles,columns:53,speed:.23,
    depthAt:(s,y)=>waterHeight-bank.at(midline(s)+y,s)})
  return {reach,sections}
}

// Clip each terrain face at the gauge, reusing its submerged vertices.
// This leaves no water triangles on dry land, including inside the bends.
export function streamGeometry(bank,stones) {
  const {positions:p,indices:faces}=bank.terrain
  const {reach,sections}=survey(bank,stones)
  const {columns,first,along,across,foam}=reach
  const xyz=[],flow=[],index=[],ids=new Int32Array(p.length/3).fill(-1)
  let row=-1
  for(let i=0;i<ids.length;i++){
    const x=p[3*i],z=p[3*i+2],d=waterHeight-p[3*i+1]
    if(z!==sections[row]?.s)row++
    if(d<=0)continue
    const u=((x-midline(z))/5.1+.5)*columns-.5
    const k=first[row]*columns+Math.max(0,Math.min(columns-1,Math.round(u)))
    const slope=bend(z+.5)-bend(z-.5)
    ids[i]=xyz.length/3
    xyz.push(x,waterHeight,z)
    flow.push(across[k]+slope*along[k],along[k],d,foam[k])
  }
  for(let i=0;i<faces.length;i+=3){
    const a=faces[i],b=faces[i+1],c=faces[i+2]
    if(ids[a]<0&&ids[b]<0&&ids[c]<0)continue
    const polygon=[]
    for(const [u,v] of [[a,b],[b,c],[c,a]]){
      if(ids[u]>=0)polygon.push(ids[u])
      if((ids[u]<0)===(ids[v]<0))continue
      const t=(waterHeight-p[3*u+1])/(p[3*v+1]-p[3*u+1])
      polygon.push(xyz.length/3)
      xyz.push(p[3*u]*(1-t)+p[3*v]*t,waterHeight,p[3*u+2]*(1-t)+p[3*v+2]*t)
      flow.push(0,0,0,0)
    }
    for(let j=2;j<polygon.length;j++)index.push(polygon[0],polygon[j-1],polygon[j])
  }
  const surface=new T.BufferGeometry()
  surface.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  surface.setAttribute('current',new T.Float32BufferAttribute(flow,4))
  surface.setIndex(index)
  surface.computeVertexNormals()
  return surface
}

// Index the actual lip in clip time. Two earlier sips are still spreading
// on the first frame. The final wave leaves the lip as it clears the water.
export function sipImpacts(stag) {
  const saved=stag.pose.seconds,ring=createImpactRing()
  for(let i=-2;i<5;i++){
    const t=.748*i
    const lip=stag.drinking(Math.max(0,t)).muzzle
    if(lip.y<=waterHeight)ring.addImpact(lip.x,lip.z,t,.104)
  }
  let lo=3,hi=4
  for(let i=0;i<14;i++){
    const t=(lo+hi)*.5
    if(stag.drinking(t).muzzle.y<=waterHeight)lo=t
    else hi=t
  }
  const last=stag.drinking(lo).muzzle
  ring.addImpact(last.x,last.z,lo,.077)
  // A falling bead is removed from the front of the packed instance
  // buffer at the waterline. Recover its crossing from the last two
  // ballistic samples, without another set of release times or a solver
  // that depends on the frame rate.
  const drops=stag.root.getObjectByName('Muzzle drops')
  const p=new T.Vector3(),v=new T.Vector3(),previous=new T.Vector3()
  let count=0
  const dt=1/40
  for(let i=128;i<=240;i++){
    const t=i*dt
    stag.drinking(t)
    if(drops.count<count){
      v.subVectors(p,previous).multiplyScalar(1/dt)
      v.y-=4.905*dt
      const hit=(v.y+Math.sqrt(v.y*v.y+19.62*(p.y-waterHeight)))/9.81
      ring.addImpact(p.x+hit*v.x,p.z+hit*v.z,t-dt+hit,.047)
    }
    previous.copy(p)
    p.fromArray(drops.instanceMatrix.array,12)
    count=drops.count
  }
  stag.drinking(saved)
  return ring
}

// A seek just selects waves in the impact history. Evaluate the radial
// gradients only in the small patch below the lip.
function impactSlopes(xz,waves) {
  return Fn(()=>{
    const slope=vec3(0).toVar()
    If(xz.sub(vec2(1.3,0)).length().lessThan(1.24),()=>{
      for(const hit of waves){
        const delta=xz.sub(hit.xy),radius=delta.length().max(.001)
        const d=radius.sub(hit.z)
        // A sharp leading wave and a train of shorter waves behind it.
        const envelope=d.max(0).mul(-48).add(d.min(0).mul(8.7)).exp()
        const wave=sin(d.mul(96)).mul(envelope).mul(hit.w).mul(smoothstep(.021,.06,radius))
        slope.addAssign(vec3(delta.div(radius),1).mul(wave))
      }
    })
    return slope
  })()
}

export function makeWater(bank,stones,stag,reflectionScale=.5) {
  const ring=sipImpacts(stag)
  const clock=uniform(0),waves=Array.from({length:4},()=>uniform(new T.Vector4(0,0,0,0)))
  const {data,size}=rippleSlopes({size:128,waves:27,seed:193})
  const slopes=new T.DataTexture(data,size,size)
  slopes.wrapS=slopes.wrapT=T.RepeatWrapping
  slopes.generateMipmaps=true
  slopes.minFilter=T.LinearMipmapLinearFilter
  slopes.magFilter=T.LinearFilter
  slopes.needsUpdate=true

  // Two overlapping advections reset out of phase. A stationary sample
  // in the lee of each rock breaks up the reflected trees.
  const flow=attribute('current','vec4'),xz=positionWorld.xz
  const phase=clock.mul(.48).fract(),other=phase.add(.5).fract()
  const ride=t=>texture(slopes,xz.sub(flow.xy.mul(t).mul(1.92)).mul(.72)).rg.sub(.5)
  const small=texture(slopes,xz.yx.mul(1.93).add(clock.mul(.034))).rg.sub(.5)
  const fine=smoothstep(.011,.074,fwidth(xz).length()).oneMinus()
  const drift=mix(ride(phase),ride(other),phase.mul(2).sub(1).abs())
  const swell=drift.mul(.197).add(small.mul(flow.w.mul(.24).add(.07)).mul(fine))
  const pulse=impactSlopes(xz,waves).mul(fine)
  const slope=swell.add(pulse.xy)
  const normal=vec3(slope.x.negate(),1,slope.y.negate()).normalize()
  const viewNormal=cameraViewMatrix.mul(vec4(normal,0)).xyz
  const cosine=positionViewDirection.dot(viewNormal).saturate()
  const below=waterCosine(cosine)
  function polarized(a,b) {
    const r=a.sub(b).div(a.add(b))
    return r.mul(r)
  }
  const fresnel=polarized(cosine,below.mul(waterIndex))
    .add(polarized(cosine.mul(waterIndex),below)).mul(.5)
  const scatter=flow.z.div(below).mul(-.48).exp().oneMinus()

  // The bank, legs and head cut hard dark edges against the reflected
  // sky. Resolve them with coverage samples before the waves stretch them.
  const mirror=reflector({resolutionScale:reflectionScale,samples:4,bounces:false})
  mirror.target.position.y=waterHeight
  mirror.target.rotation.x=-Math.PI/2
  const tilt=cameraViewMatrix.mul(vec4(slope.x,0,slope.y,0)).xyz
  const gap=positionWorld.sub(uniform(stag.pose.muzzle)),distance2=gap.dot(gap)
  // The clipped mirror has sky just beyond both contact contours. Don't
  // pull those texels under the lip, even during the strongest pulse.
  const free=smoothstep(.052**2,.074**2,distance2)
  const open=smoothstep(.012,.153,flow.xy.length()).mul(free)
  mirror.uvNode=mirror.uvNode.add(tilt.xz.mul(vec2(-.147,.29)).mul(open)).clamp(.002,.998)
  const material=new T.MeshLambertNodeMaterial({transparent:true,depthWrite:true})
  const contact=distance2.mul(-135).exp().mul(-.69).add(1).mul(free.mul(.54).add(.46))
  // Split the non-reflected light between the visible bed and weak
  // in-scattering. Unpremultiply only the two surface terms for blending.
  const scattered=fresnel.oneMinus().mul(scatter)
  const opacity=fresnel.add(scattered).mul(contact).add(contact.oneMinus())
  const weight=contact.div(opacity.max(.001))
  material.normalNode=viewNormal
  material.colorNode=vec3(.023,.021,.011).add(flow.w.mul(.072)).mul(scattered).mul(weight)
  const crest=mirror.rgb.mul(pulse.z.mul(2.56).add(1)).add(pulse.z.max(0).mul(.69))
  material.emissiveNode=crest.mul(fresnel).mul(weight).mul(open.mul(.62).add(free.mul(.22)).add(.16))
  // Zero flow stops distortion, not Fresnel reflection. Fade the whole
  // surface into the wet bed over the first centimetres of water depth.
  material.opacityNode=opacity.mul(smoothstep(.002,.021,flow.z))
  material.addEventListener('dispose',()=>{slopes.dispose();mirror.dispose()})
  const mesh=new T.Mesh(streamGeometry(bank,stones),material)
  mesh.name='River'
  mesh.receiveShadow=true
  mesh.add(mirror.target)

  function update(seconds) {
    clock.value=seconds
    let j=0
    for(let i=ring.count-1;i>=0&&j<waves.length;i--){
      const k=i*4,age=seconds-ring.data[k+2]
      if(age<0||age>1.82)continue
      const strength=ring.data[k+3]*2.05*Math.exp(-.96*age)*Math.min(1,age*31,(1.82-age)*4)
      waves[j++].value.set(ring.data[k],ring.data[k+1],.051+age*.305,strength)
    }
    while(j<waves.length)waves[j++].value.w=0
  }
  return {mesh,update}
}
