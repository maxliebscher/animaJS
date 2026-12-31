import {BufferAttribute,Color,DoubleSide} from 'three'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'
import {attribute,faceDirection,float,fwidth,mix as blend,normalMap,positionLocal,smoothstep,texture,uniform,uv,vec2,vec3} from 'three/tsl'
import {clamp,smooth} from './frame.js'
import {coatTiles} from './groom.js'
import {vec,bell,mix} from './stag-shape.js'
import {growHair,mottling,combTrunk} from './stag-hair.js'
import {skull} from './stag-skeleton.js'
import {blendFace,mouth} from './stag-head.js'

const {abs,sin,cos,max,hypot,PI}=Math
const toFace=skull.clone().invert()
const tint=new Color()
const charcoal=0x211c1b,cream=0xd6b88a,umber=0x50372b,ink=0x100e10

// All three levels use the same material graph and the same two pairs of
// small, mip-filtered tiles. Pigment and normal strength both die away at
// the corneal edge. The wet mask is in bind space, so it travels with the lip.
export function stagMaterial() {
  // The cut hair tips can be seen from behind in the rear quarter shot.
  const mat=new MeshPhysicalNodeMaterial({vertexColors:true,side:DoubleSide,name:'Stag coat'})
  const hair=coatTiles('guard',mat),bone=coatTiles('antler',mat)
  const field=attribute('coat','vec4'),wet=uniform(0),fall=uniform(vec())
  const lock=attribute('tuft','vec4'),fibre=texture(hair.map)
  // Skin first, then let the free lengths hang as the throat turns
  // through the drink. The fourth channel is zero at every follicle.
  mat.positionNode=positionLocal.add(fall.mul(lock.w))
  const margin=lock.x.sub(.5).abs().mul(.89)
  const tips=smoothstep(.15,1,lock.y).mul(.79)
  const roots=smoothstep(0,.27,lock.y).oneMinus().mul(.48)
  mat.opacityNode=blend(float(1),fibre.a.mul(1.12).add(.63).sub(margin).sub(tips).sub(roots),lock.z)
  mat.alphaTest=.411
  mat.alphaToCoverage=true
  // Fade micro-contrast when a pixel covers several fibres. The pigment
  // and normal maps are mipmapped as well, including on grazing surfaces.
  const footprint=fwidth(uv()).length()
  const damp=wet.mul(field.g),amount=field.b.mul(smoothstep(.011,.049,footprint).mul(-.63).add(1))
  const hard=texture(bone.map),ridges=texture(bone.normal)
  // The antler pair also carries the nose pad in spare channels.
  // Its low roughness distinguishes the pad from dry bone and hoof.
  const pad=field.a.mul(smoothstep(.327,.444,field.r).oneMinus())
  const pigment=blend(blend(fibre.rgb,hard.ggg,field.a),hard.rrr,pad)
  const relief=blend(blend(texture(hair.normal).rgb,ridges.rgb,field.a),
    vec3(hard.a,ridges.a,1),pad)
  mat.colorNode=blend(vec3(1),pigment.mul(255/211),amount).mul(damp.mul(-.689).add(1))
  // A guard hair keeps its follicle normal when seen from the reverse
  // side. Undo the usual back-face flip on the two-sided strips.
  mat.normalNode=normalMap(relief,vec2(amount.mul(.48).mul(damp.mul(-.48).add(1)))).mul(faceDirection)
  mat.roughnessNode=blend(field.r,float(.26),damp)
  mat.sheenNode=vec3(.078,.059,.041).mul(field.a.oneMinus()).mul(field.b).mul(damp.oneMinus())
  mat.sheenRoughnessNode=float(.72)
  return {mat,wet,fall}
}

function trunk(c,p,n,region,level) {
  const {x,y,z}=p,l=abs(z)
  const patches=mottling(p,5.1),down=mottling(p,13.7),tufts=mottling(p,44.3)
  const ventral=smooth(.849,.652,y)*smooth(.195,.072,l)
  const dark=smooth(.974,1.24,y)*(.53+.47*smooth(.14,.021,l))
  const spine=smooth(1.085,1.212,y)*smooth(.065,.007,l+.012*down+.012*tufts)
  // Use one field across the sewn root of the neck. The dark lower
  // mane runs back over the point of the shoulder in uneven tongues.
  const sweep=x+.31*(y-.95)+.024*sin(39*y+18*z)+.011*cos(67*z+16*x)
  const cape=smooth(.083,.661,sweep+.041*patches+.029*down)
  const breast=smooth(.361,.735,x-.25*(y-1))*smooth(.231,.057,l)
  const haunch=bell((x+.514)/.232,(y-.924)/.298)
  c.set(0x805939).lerp(tint.set(0x7b6b5b),clamp(.414+.395*patches+.16*down+.17*haunch))
    .lerp(tint.set(0x47372c),dark*.83)
    .lerp(tint.set(0xb78e60),.32*bell((x+.097)/.343,(y-.784)/.112))
    .lerp(tint.set(0xcbb594),.845*ventral)
    .lerp(tint.set(0x47372d),cape)
    .lerp(tint.set(0x271f1a),breast*.91)
  const blade=x-.456+.64*(y-.941)
  c.multiplyScalar(1-.23*bell((blade+.143)/.056,(y-1.026)/.161)+.16*bell(blade/.082,(y-1.078)/.136)
    -.24*bell((x+.236)/.058,(y-.884)/.152)+.118*bell((x+.479)/.136,(y-.86)/.204))
  c.lerp(tint.set(0x685441),.64*smooth(1.154,1.598,y)*smooth(.025,.096,l)*cape)
    .lerp(tint.set(0x31271e),.57*smooth(.121,.014,l)*cape)
    .lerp(tint.set(0x2d251f),spine*(.77+.16*patches))
  if(region!=='tail'){
    const leg=smooth(.85,.519,y)*smooth(.163,.342,abs(x))*smooth(.644,.424,x)
    const inner=smooth(.121,.065,l)
    c.lerp(tint.set(0xa28661),leg*(.29+.71*inner))
      .lerp(tint.set(0x513a2c),smooth(.719,.258,y)*(.95-.63*inner))
      .lerp(tint.set(0x372b24),smooth(.537,.138,y)*(.27+.67*smooth(-.41,.7,n.x)))
      .lerp(tint.set(0x251c19),smooth(.134,.049,y))
    // At a distance the edge may fall inside a single broad hip face.
    // Filter the border over the local spacing of the skin rings.
    const filter=level*level*.045
    const edge=x+.765+(.016*down+.009*tufts)*(1-.32*level)-.05*(y-1)
    const patch=hypot(edge/.237,(y-.989)/.282,l/(.219+.064*(y-.894)))
    c.lerp(tint.set(0x32271f),.917*smooth(1.364+filter,1.094-filter,patch))
      .lerp(tint.set(0xd4b885),smooth(1.137+filter,.931-filter,patch))
      .lerp(tint.set(0xe4cfa6),.74*inner*smooth(-.514,-.68,x)*smooth(1.057,.86,y))
      .multiplyScalar(1-(.63*bell(l/.031,(y-.899)/.103)+.49*bell(l/.064,(y-1.071)/.11))*smooth(-.549,-.685,x))
  }
  if(region==='tail')c.set(0xb1946d).lerp(tint.set(0x75543b),.73*smooth(1.048,1.173,y))
    .lerp(tint.set(0xe7d2ab),.78*smooth(.014,.048,l)+.19*smooth(1.07,.999,y))
  const splash=smooth(.458,.116,y+.137*down+.113*tufts)
  const mud=smooth(.857,.686,y)*smooth(.212,.088,l)*smooth(-.423,.475,down+.63*tufts)
    *(.659+.341*smooth(.545,.669,y))
  c.lerp(tint.set(0x43382c),clamp(.81*mud+.72*splash))
    .multiplyScalar((1+.211*patches+.182*down+.153*tufts)*(1-.41*splash-.29*mud))
  return clamp(splash+.72*mud)
}

function mask(c,p) {
  const {x,y,z}=p,l=abs(z)
  const eye=hypot((x-.15)/.033,(y-.021+.087*(x-.15))/.021)
  const pit=bell((x-.194)/.027,(y-.008+.57*(x-.194))/.009)
  const lip=mouth(x),chin=smooth(-.035,-.077,y)*smooth(.145,.31,x)
  const white=bell((x-.349)/.051,(y+.032)/.019)
  const rim=bell((eye-1.337+.042*sin(152*x+81*y))/.294,0)
  const lips=bell((abs(y-lip)-.009)/.0071,(x-.346)/.061)
  const sweep=bell((x-.207)/.109,(y+.022+.192*(x-.15))/.016)
  const nose=smooth(.369,.39,x+.24*y-.072*l)*smooth(lip-.003,lip+.012,y)
  const seal=smooth(.006,.001,abs(y-lip))*smooth(.254,.289,x)
  c.set(0x654e3b).lerp(tint.set(0x3c3029),.77*smooth(.068,.01,l)*smooth(-.03,.024,y))
    .lerp(tint.set(0x302620),.67*bell((x-.082)/.083,l/.057)*smooth(.038,.082,y))
    .lerp(tint.set(0x967b5f),.78*bell((x-.092)/.061,(y+.08)/.05))
    .lerp(tint.set(0xb49b77),.48*sweep)
    .lerp(tint.set(0x43332a),.61*bell((x-.247)/.057,(y-.004)/.018))
    .lerp(tint.set(0x988264),.71*bell((x-.294)/.069,l/.035)*smooth(.025,.051,y))
    .lerp(tint.set(cream),.52*white+.77*chin)
    .lerp(tint.set(0x96795a),.64*smooth(2.28,1.25,eye))
    .lerp(tint.set(0xe2d2b5),.423*rim*(.48+.52*smooth(.184,.164,x)))
    .lerp(tint.set(0x201916),.94*smooth(1.23,.786,eye))
    .lerp(tint.set(0x36231c),.97*pit)
    .lerp(tint.set(0x2a211e),smooth(.337,.408,x)*.67)
    .lerp(tint.set(0xe8dbc4),.87*smooth(-.047,-.071,y)*smooth(.233,.35,x))
    .lerp(tint.set(0xf0dfc2),.89*lips)
    .lerp(tint.set(0x241e1e),nose)
    .lerp(tint.set(0x180f10),seal)
    .lerp(tint.set(0x47372d),.76*smooth(.088,.001,x))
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
        const mud=trunk(c,p,n,part,g.level)
        rough=mix(rough,.449,mud)
        grain=1-.434*bell((x-.273)/.091,(y-.728)/.123)-.249*mud
        // Rotate the chart gradually across the shoulder and the sockets.
        // A whole-tile jump would form a bald stripe when mip filtering.
        const collar=smooth(.237,.618,x+.19*(y-.923)),w=abs(z)+.014
        u=mix(4.44*x+1.416*y,3.37+3.12*(y-.91)+1.55*(x-.46),collar)
        v=mix(4.85+1.23*Math.atan2(.82*(y-.959),w)-1.09*x,
          4.49+1.25*Math.atan2(.526+.46*(y-.94)-x,w+.018),collar)
        const f=smooth(.928,.642,y)*smooth(.148,.28,abs(x))*smooth(.609,.445,x)
        const cx=x>0?.375:-.448
        const around=mix(cx-x,g.cannon[i]??cx-x,smooth(.646,.486,y))
        u=mix(u,4.44*cx+1.113+(y-.8)*6.25,f)
        v=mix(v,3.948-1.09*cx+around*6.49,f)+.046*mottling(p,12)+.017*mottling(p,24)
        // Continue round each haunch. Measure across the fold as well
        // as away from the keel so that the chart stays open at the hip.
        const rear=smooth(-.449,-.622,x)*smooth(.557,.696,y)
        u=mix(u,-1.593+5.25*(y-.964)-.94*(abs(z)-.101)+1.4*(x+.723),rear)
        v=mix(v,6.51-6.36*(abs(z)-.085)-5.2*(x+.688)*smooth(.047,.154,abs(z))
          -.33*(y-1)+.056*mottling(p,14),rear)
        if(part==='tail'){u=5.28*y+1.21*x;v=z*9.3-1.12*x}
        break
      }
      case 'face':case 'pedicle':case 'lid': {
        const bare=mask(c,q)
        const pad=smooth(.372,.415,q.x)
        // Continue along the upper lip to the pole of the nose. A
        // frontal projection turns the white lip hair upright.
        u=8.24*q.x+pad*(.241+8.7*(.042-hypot(q.z,q.y+.012)))
        v=.886*Math.atan2(-q.z,q.y+.02-.008*pad)+.054*sin(q.x*41+z*28)
        if(part==='pedicle'){
          u=8.24*q.y
          v=8.24*q.x+z*2
          c.lerp(tint.set(umber),.54)
        }
        rough=mix(.762,.306,bare)
        const hollow=bell((q.x-.402)/.012,(q.y-.003-.21*(q.x-.402))/.008)
        c.lerp(tint.set(0x080606),smooth(.36,.62,hollow))
        rough=mix(rough,.81,smooth(.31,.65,hollow))
        const wick=.011*mottling(q,84)+.007*mottling(q,174)
        wet=smooth(.274,.384,q.x+wick)*smooth(.042,-.018,q.y+wick)*(1-.69*bare)
        bone=bare
        grain=1-.34*bare
        break
      }
      case 'ear':case 'earInside': {
        const [along,front,across]=g.ear[i]??[0,0,0]
        const soft=smooth(.04,.44,front)
        c.set(0x574436).lerp(tint.set(0xa78f74),soft)
          .lerp(tint.set(0x221916),smooth(.68,.079,along)*.97)
          .lerp(tint.set(0x3f2a22),.78*bell(across/.51,(along-.42)/.24)*soft)
          .lerp(tint.set(0xe0cba6),.54*bell((abs(across)-.66)/.26,(along-.61)/.36)*soft)
          .lerp(tint.set(0x281f1c),smooth(.829,.984,abs(across))*.94)
          .lerp(tint.set(0x2d211b),smooth(.81,.985,along)*.91)
        u=along*1.63
        v=across*.42+.11*sin(along*6.2)
        break
      }
      case 'tine':case 'beam':case 'burr':case 'pearl': {
        const [t,a,r,relief]=g.antler[i]??[0,0,.03,0],main=part==='beam'
        const wear=smooth(main?.827:.681,.992,t+.016*sin(3*a+7*t))
        const high=.178+.115*cos(6*a+.7*sin(13*t))+.173*t+.97*relief
        c.set(part==='pearl'?0x6a5139:part==='burr'?0x39291e:0x3c2a1e)
          .lerp(tint.set(0x896544),clamp(high))
          .multiplyScalar(1+2.17*relief)
          .lerp(tint.set(0x987653),.485*smooth(.45,.853,t))
          .lerp(tint.set(0xe4d5b6),wear)
        if(g.antler[i]){
          u=t*(main?6.26:1.946)
          v=abs(PI-a)*r*8.39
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
        rough=part==='wing'?.247:.86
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

export function coatStag(g) {
  const geo=g.finish()
  const regions=paint(g,geo)
  blendFace(g,geo)
  combTrunk(geo,regions,g.count(17,8,3))
  growHair(geo,regions,g)
  return geo
}
