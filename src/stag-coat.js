import {BufferAttribute,Color} from 'three'
import {MeshStandardNodeMaterial} from 'three/webgpu'
import {attribute,float,fwidth,mix as blend,normalMap,smoothstep,texture,uniform,uv,vec2,vec3} from 'three/tsl'
import {clamp,smooth} from './frame.js'
import {coatTiles} from './groom.js'
import {vec,bell,mix} from './stag-shape.js'
import {skull,JOINTS} from './stag-skeleton.js'
import {blendFace,mouth} from './stag-head.js'

const {abs,sin,cos,min,max,sqrt,hypot,PI}=Math
const toFace=skull.clone().invert()
const tint=new Color()
const charcoal=0x211c1b,cream=0xd6b88a,umber=0x50372b,ink=0x100e10

// All three levels use the same material graph and the same two pairs of
// small, mip-filtered tiles. Pigment and normal strength both die away at
// the corneal edge. The wet mask is in bind space, so it travels with the lip.
export function stagMaterial() {
  const mat=new MeshStandardNodeMaterial({vertexColors:true,name:'Stag coat'})
  const hair=coatTiles('fur',mat),bone=coatTiles('antler',mat)
  const field=attribute('coat','vec4'),wet=uniform(0)
  // Fade micro-contrast when a pixel covers several fibres. The pigment
  // and normal maps are mipmapped as well, including on grazing surfaces.
  const footprint=fwidth(uv()).length()
  const damp=wet.mul(field.g),amount=field.b.mul(smoothstep(.011,.049,footprint).mul(-.63).add(1))
  const pigment=blend(texture(hair.map).rgb,texture(bone.map).rgb,field.a)
  const relief=blend(texture(hair.normal).rgb,texture(bone.normal).rgb,field.a)
  mat.colorNode=blend(vec3(1),pigment.mul(255/211),amount).mul(damp.mul(-.43).add(1))
  mat.normalNode=normalMap(relief,vec2(amount.mul(.48).mul(damp.mul(-.48).add(1))))
  mat.roughnessNode=blend(field.r,float(.26),damp)
  return {mat,wet}
}

function trunk(c,p,n,region) {
  const {x,y,z}=p,l=abs(z)
  const ventral=smooth(.849,.652,y)*smooth(.195,.072,l)
  const dark=smooth(1.012,1.261,y)*(.46+.54*smooth(.115,.023,l))
  const cape=smooth(.168,.548,x+.37*(y-.95)+.012*sin(39*y+18*z))
  const breast=smooth(.322,.724,x)*smooth(.18,.048,l)
  const neck=region==='neck'
  const haunch=bell((x+.514)/.232,(y-.924)/.298)
  c.set(0x8e5032).lerp(tint.set(0x70442f),.58*haunch)
    .lerp(tint.set(0x493122),dark*.91)
    .lerp(tint.set(0xb68253),.43*bell((x+.097)/.343,(y-.784)/.112))
    .lerp(tint.set(0xb89c73),.81*ventral)
    .lerp(tint.set(0x503327),cape)
    .lerp(tint.set(0x35241e),breast*.86)
  const blade=x-.456+.64*(y-.941)
  c.multiplyScalar(1-.23*bell((blade+.143)/.056,(y-1.026)/.161)+.16*bell(blade/.082,(y-1.078)/.136)
    -.24*bell((x+.236)/.058,(y-.884)/.152)+.118*bell((x+.479)/.136,(y-.86)/.204))
  if(neck){
    const upper=smooth(1.159,1.58,y)
    c.lerp(tint.set(0x74503a),.75*upper*smooth(.02,.086,l))
      .lerp(tint.set(0x362620),.34*smooth(.13,.01,l))
  }
  if(region==='leg'||region==='body'){
    const leg=smooth(.85,.519,y)*smooth(.163,.342,abs(x))
    const inner=smooth(.121,.065,l)
    c.lerp(tint.set(0xb28b60),leg*(.37+.63*inner))
      .lerp(tint.set(0x573a2b),smooth(.649,.224,y)*(.93-.55*inner))
      .lerp(tint.set(0x362622),smooth(.47,.153,y)*(.27+.67*smooth(-.41,.7,n.x)))
      .lerp(tint.set(0x251c19),smooth(.134,.049,y))
    const patch=hypot((x+.745+.004*sin(21*y+z*7))/.224,(y-.995)/.305,l/.218)
    c.lerp(tint.set(0x483027),.83*smooth(1.35,1.03,patch))
      .lerp(tint.set(0xd4b07a),smooth(1.161,.84,patch))
      .lerp(tint.set(0xe4cfa6),.74*inner*smooth(-.514,-.68,x)*smooth(1.02,.826,y))
      .multiplyScalar(1-.48*bell(l/.037,(y-.913)/.135)*smooth(-.544,-.696,x))
  }
  if(region==='tail')c.set(0x986842).lerp(tint.set(0xd8b981),.79*smooth(.966,1.123,y))
    .lerp(tint.set(0xf1d8ae),.68*smooth(.02,.04,l))
}

function mask(c,p) {
  const {x,y,z}=p,l=abs(z)
  const eye=hypot((x-.15)/.034,(y-.021)/.023)
  const pit=bell((x-.194)/.027,(y-.008+.57*(x-.194))/.009)
  const lip=mouth(x),chin=smooth(-.035,-.077,y)*smooth(.145,.31,x)
  const white=bell((x-.345)/.057,(y+.024)/.026)
  const nose=smooth(.369,.39,x+.24*y-.072*l)*smooth(lip-.003,lip+.012,y)
  const seal=smooth(.006,.001,abs(y-lip))*smooth(.254,.289,x)
  c.set(0x684431).lerp(tint.set(0x39271f),.65*smooth(.072,.009,l)*smooth(-.03,.024,y))
    .lerp(tint.set(0x39241c),.46*bell((x-.093)/.086,l/.048)*smooth(.038,.082,y))
    .lerp(tint.set(0x936e4d),bell((x-.113)/.067,(y+.08)/.05))
    .lerp(tint.set(0xb89469),.59*bell((x-.279)/.125,(y+.022)/.027))
    .lerp(tint.set(cream),.55*white+.76*chin)
    .lerp(tint.set(0xa78862),.56*smooth(2.5,1.26,eye))
    .lerp(tint.set(0xc2a683),.42*bell((x-.14)/.042,(y-.061)/.012))
    .lerp(tint.set(0x291e1a),.94*smooth(1.45,.78,eye))
    .lerp(tint.set(0x36231c),.97*pit)
    .lerp(tint.set(0x2a211e),smooth(.33,.406,x)*.67)
    .lerp(tint.set(0xd6c09f),.95*smooth(-.047,-.071,y)*smooth(.235,.35,x))
    .lerp(tint.set(0x241e1e),nose)
    .lerp(tint.set(0x180f10),seal)
  return max(nose,seal)
}

// A chart follows the growth direction of each tract. The two sides
// meet at the spine and keel. The antler chart is measured along a beam.
function paint(g,geo) {
  const {position,normal}=geo.attributes,count=position.count
  const color=new BufferAttribute(new Uint16Array(count*4),4,true)
  const coat=new BufferAttribute(new Uint8Array(count*4),4,true)
  const uv=new BufferAttribute(new Float32Array(count*2),2)
  const c=new Color(),p=vec(),n=vec(),q=vec()
  const areas=new Array(count)
  let region=0
  for(let i=0;i<count;i++){
    while(region+1<g.regions.length&&i>=g.regions[region+1].start)region++
    const part=areas[i]=g.regions[region].name
    p.fromBufferAttribute(position,i)
    n.fromBufferAttribute(normal,i)
    q.copy(p).applyMatrix4(toFace)
    const {x,y,z}=p
    let u=x*5+1.6*y,v=5.1*y-1.62*x+.076*sin(x*11+y*3)
    let rough=.818-.051*n.y,wet=0,grain=1,bone=0
    switch(part){
      case 'body':case 'neck':case 'leg':case 'tail': {
        trunk(c,p,n,part)
        // Rotate the chart gradually across the shoulder and the sockets.
        // A whole-tile jump would form a bald stripe when mip filtering.
        const collar=smooth(.341,.683,x+.19*(y-.923))
        u=mix(u,.701+1.46*x+2.83*y,collar)
        v=mix(v+.81*(y-.98)*abs(z),4.09-5.88*x+2.84*y-.29*sin(y*5+x),collar)
        const f=smooth(.914,.556,y)*smooth(.14,.28,abs(x)),cx=x>0?.375:-.448
        u=mix(u,5*cx+1.28+(y-.8)*6.92,f)
        v=mix(v,4.08-1.62*cx-(x-cx-.061*(y-.8)+.24*abs(z))*6.43,f)
        if(part==='tail'){u=6.4*y;v=z*8-2.6*x}
        break
      }
      case 'face':case 'pedicle':case 'lid': {
        const bare=mask(c,q)
        const pad=smooth(.358,.411,q.x)
        u=mix(8.24*q.x,3.37+q.z*17,pad)
        v=mix(.886*Math.atan2(-q.z,q.y+.02)+.054*sin(q.x*41+z*28),q.y*17,pad)
        if(part==='pedicle'){
          u=8.24*q.y
          v=8.24*q.x+z*2
          c.lerp(tint.set(umber),.54)
        }
        rough=mix(.762,.306,bare)
        wet=smooth(.301,.395,q.x)*smooth(.042,-.011,q.y)*(1-.69*bare)
        bone=bare
        grain=1-.34*bare
        break
      }
      case 'ear':case 'earInside': {
        const [along,front,across]=g.ear[i]??[0,0,0]
        const soft=smooth(.04,.44,front)
        c.set(0x624535).lerp(tint.set(0xb59879),soft)
          .lerp(tint.set(0x261e1b),smooth(.68,.083,along)*.96)
          .lerp(tint.set(0x443329),.71*bell(across/.45,(along-.42)/.24)*soft)
          .lerp(tint.set(0x42322b),smooth(.886,.982,abs(across))*.78)
          .lerp(tint.set(0xdbc69e),.39*bell((abs(across)-.71)/.22,(along-.68)/.34)*soft)
        u=along*1.63
        v=across*.42+.11*sin(along*6.2)
        break
      }
      case 'tine':case 'beam':case 'burr':case 'pearl': {
        const [t,a,r]=g.antler[i]??[0,0,.03],main=part==='beam'
        const wear=smooth(main?.798:.608,1,t)
        c.set(part==='pearl'?0x826647:part==='burr'?0x57412f:0x654b35)
          .lerp(tint.set(0x9e7d54),.24+.17*cos(7*a+.7*sin(13*t))+.24*t)
          .lerp(tint.set(0xecdcb8),wear)
        if(g.antler[i]){
          u=t*(main?9.5:2.55)
          v=abs(PI-a)*r*13.9
        }else{u=x*15+y*6;v=z*14+y*9}
        rough=.761-.3*wear
        grain=.99-.72*wear
        bone=1
        break
      }
      case 'hoof':
        c.set(0x312824).lerp(tint.set(0x655541),smooth(.01,.062,y))
        rough=.479
        u=y*9;v=(x+z)*11;bone=1;grain=.39
        break
      case 'wing':case 'nostril':
        c.set(part==='wing'?0x231e1f:0x090708)
        rough=part==='wing'?.222:.47
        u=q.x*29;v=q.y*31;grain=.29;bone=1
        break
      case 'whisker':
        c.set(i%7?0x57463c:0x9d8265)
        grain=0
        break
      case 'gland':case 'rim':case 'lash':case 'glint':case 'iris':case 'pupil':case 'sclera': {
        const iris=part==='iris'
        c.set(iris?0x392316:part==='glint'?0xfff9df:part==='gland'?charcoal:
          part==='sclera'?0x140f0f:part==='pupil'?0x060607:ink)
        if(iris)c.multiplyScalar(.98+.41*cos(x*3264+y*2119))
        rough=part==='gland'?.43:part==='lash'?.65:.147
        grain=0
        u=q.x*11;v=q.y*11
        break
      }
      default:throw new Error('Unpainted region '+part)
    }
    const variation=.072*sin(54*x+37*y+.8*sin(41*z))+.047*cos(91*z+29*x-64*y)+.058*sin(438*x+274*y+23*z)
    c.multiplyScalar(1+grain*variation)
    color.setXYZW(i,clamp(c.r),clamp(c.g),clamp(c.b),1)
    uv.setXY(i,u+.038*sin(5*v),v+.026*cos(3*u+v))
    coat.setXYZW(i,rough,wet,grain,bone)
  }
  geo.setAttribute('color',color).setAttribute('uv',uv).setAttribute('coat',coat)
  return areas
}

function strands(geo,areas,amount,level) {
  const attrs=geo.attributes,source=geo.index.array
  const count=attrs.position.count,total=count+amount*3
  const index=new (total<65535?Uint16Array:Uint32Array)(source.length+amount*3)
  index.set(source)
  for(const [key,attr] of Object.entries(attrs)){
    const array=new attr.array.constructor(total*attr.itemSize)
    array.set(attr.array)
    geo.setAttribute(key,new BufferAttribute(array,attr.itemSize,attr.normalized))
  }
  const {position,normal,color,uv,coat,skinWeight,skinIndex}=attrs
  const p=vec(),n=vec(),dir=vec(),side=vec(),a=vec(),b=vec(),c=vec(),tmp=vec()
  const density={neck:3.4,body:.81,tail:4,leg:.72,face:1.85,earInside:16,ear:2.5,pedicle:3}
  const area=new Float64Array(source.length/3)
  let sum=0,seed=42337
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<source.length;i+=3){
    const j=source[i],part=areas[j]
    const weight=density[part]
    if(weight){
      a.fromBufferAttribute(position,j)
      b.fromBufferAttribute(position,source[i+1])
      c.fromBufferAttribute(position,source[i+2])
      const face=part==='face',q=tmp.copy(a).applyMatrix4(toFace)
      const bare=face&&(q.x>.345||hypot(q.x-.154,q.y-.022)<.056||abs(q.y-mouth(q.x))<.021&&q.x>.224)
      if(!bare)sum+=weight*b.sub(a).cross(c.sub(a)).length()
    }
    area[i/3]=sum
  }
  const weights=new Float32Array(JOINTS)
  const sample=(attr,j)=>attr.getComponent(i0,j)*w0+attr.getComponent(i1,j)*w1+attr.getComponent(i2,j)*w2
  let i0,i1,i2,w0,w1,w2,tr=0
  for(let i=0;i<amount;i++){
    const pick=sum*(i+random())/amount
    while(area[tr]<=pick)tr++
    i0=source[3*tr];i1=source[3*tr+1];i2=source[3*tr+2]
    const t=sqrt(random())
    w0=1-t;w1=random()*t;w2=t-w1
    const part=areas[i0],ear=part==='earInside',neck=part==='neck'
    const limb=part==='leg',short=part==='face'||part==='ear'||part==='pedicle'
    p.set(sample(position,0),sample(position,1),sample(position,2))
    n.set(sample(normal,0),sample(normal,1),sample(normal,2)).normalize()
    const throat=neck?smooth(.14,.02,abs(p.z))*smooth(1.587,1.286,p.y):0
    const length=(ear?.016:neck?.033+.05*throat:short?.006:limb?.009:part==='tail'?.023:.015)
      *(.43+.83*random())*(level===2?.73:1)
    const width=length*(neck?.022:ear?.022:.046)*(1+.39*level)
    const curl=.33*(random()-.5)+.086*cos(41*p.x+31*p.y)
    if(neck||limb||part==='tail')dir.set(neck?-.453+.35*throat+curl:-.119,-1,curl)
    else if(ear)dir.set(-.37+curl,.52+curl,Math.sign(p.z)*.78)
    else dir.set(-1,short?.386+curl:-.345+curl,.061*curl)
    dir.projectOnPlane(n).normalize()
    side.crossVectors(dir,n).normalize()
    dir.addScaledVector(n,ear?.35:neck?.271:.205).multiplyScalar(length)
    const first=count+3*i,o=source.length+3*i
    const gain=(1+(.61*random()-.29)/(1+.63*level))*(ear?1.37:1)
    for(let k=0;k<3;k++){
      const j=first+k
      const light=gain*(k===2?1.21:k===0?.85:.95)
      tmp.copy(p)
      if(k===2)tmp.add(dir)
      else tmp.addScaledVector(side,k?width:-width).addScaledVector(n,-.00028)
      position.setXYZ(j,tmp.x,tmp.y,tmp.z)
      tmp.copy(n).addScaledVector(side,(k-1)*.067).normalize()
      normal.setXYZ(j,tmp.x,tmp.y,tmp.z)
      color.setXYZW(j,min(1,sample(color,0)*light),min(1,sample(color,1)*light),min(1,sample(color,2)*light),1)
      coat.setXYZW(j,.872,0,.19,0)
      uv.setXY(j,sample(uv,0)+(k===2?.061:0),sample(uv,1)+.004*k)
      index[o+k]=j
    }
    // Interpolate the actual three bindings at the root. Keep the four
    // strongest influences on all three corners, including the free tip.
    weights.fill(0)
    for(let k=0;k<4;k++){
      weights[skinIndex.getComponent(i0,k)]+=w0*skinWeight.getComponent(i0,k)
      weights[skinIndex.getComponent(i1,k)]+=w1*skinWeight.getComponent(i1,k)
      weights[skinIndex.getComponent(i2,k)]+=w2*skinWeight.getComponent(i2,k)
    }
    let mass=0
    for(let k=0;k<4;k++){
      let best=0
      for(let j=1;j<JOINTS;j++)if(weights[j]>weights[best])best=j
      mass+=weights[best]
      for(let j=first;j<first+3;j++){
        skinIndex.setComponent(j,k,best)
        skinWeight.setComponent(j,k,weights[best])
      }
      weights[best]=0
    }
    for(let j=first;j<first+3;j++)for(let k=0;k<4;k++)skinWeight.setComponent(j,k,skinWeight.getComponent(j,k)/mass)
  }
  geo.setIndex(new BufferAttribute(index,1))
  geo.computeBoundingSphere()
}

export function coatStag(g) {
  const geo=g.finish()
  const regions=paint(g,geo)
  blendFace(g,geo)
  strands(geo,regions,g.count(13500,3410,590),g.level)
  return geo
}
