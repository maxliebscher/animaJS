import * as T from 'three'

// Original farm-bird forms. Length is bill to tail/train, while span is
// independent; peafowl must never acquire a two-metre torso from its train.
export const farmBirdForms={
  'runner-duck':{ax:.254,ay:.109,az:.112,head:.058,headX:.212,headY:.591,neckX:.064,neckY:.101,
    bill:.091,tail:.125,tailUp:-.035,leg:.233,wing:.221,hipX:-.065,hipY:-.151,fan:.13,
    torsoTilt:.99,tailBase:[-.202,-.221],neckWidth:.05,neckRoot:1.96,neckTaper:.689,neckCurve:.021,neckSeat:.44,neckPower:2.28},
  'muscovy-duck':{ax:.321,ay:.162,az:.174,head:.066,headX:.337,headY:.201,neckX:.166,neckY:.027,
    bill:.091,tail:.192,tailUp:-.025,leg:.155,wing:.235,hipX:-.102,hipY:-.143,fan:.173,
    neckWidth:.071,neckRoot:1.95,neckTaper:.76,neckCurve:-.033},
  'domestic-drake':{ax:.292,ay:.139,az:.151,head:.069,headX:.325,headY:.244,neckX:.154,neckY:.031,
    bill:.097,tail:.155,tailUp:.034,leg:.173,wing:.235,hipX:-.091,hipY:-.126,fan:.14,
    neckWidth:.065,neckRoot:1.89,neckTaper:.77,neckCurve:-.026},
  duckling:{ax:.305,ay:.211,az:.197,head:.111,headX:.287,headY:.234,neckX:.149,neckY:.041,
    bill:.112,tail:.094,tailUp:.004,leg:.192,wing:.125,hipX:-.085,hipY:-.165,fan:.125,
    neckWidth:.097,neckRoot:1.57,neckTaper:.94,neckCurve:-.017,neckSeat:.72,neckPower:2.55},
  gosling:{ax:.301,ay:.193,az:.184,head:.091,headX:.285,headY:.369,neckX:.149,neckY:.038,
    bill:.102,tail:.104,tailUp:.021,leg:.224,wing:.132,hipX:-.071,hipY:-.161,fan:.128,
    neckWidth:.077,neckRoot:1.79,neckTaper:.78,neckCurve:.026,neckSeat:.72,neckPower:2.55},
  'turkey-hen':{ax:.304,ay:.167,az:.167,head:.052,headX:.324,headY:.344,neckX:.159,neckY:.038,
    bill:.039,tail:.291,tailUp:.037,leg:.226,wing:.278,hipX:-.058,hipY:-.128,fan:.276,
    neckWidth:.048,neckRoot:2.66,neckTaper:.77,neckCurve:-.038},
  'turkey-poult':{ax:.317,ay:.186,az:.18,head:.093,headX:.307,headY:.324,neckX:.133,neckY:.042,
    bill:.061,tail:.133,tailUp:.015,leg:.224,wing:.162,hipX:-.046,hipY:-.153,fan:.126,
    neckWidth:.067,neckRoot:2.08,neckTaper:.86,neckCurve:-.026,neckSeat:.72,neckPower:2.55},
  'guinea-keet':{ax:.309,ay:.195,az:.183,head:.095,headX:.321,headY:.236,neckX:.139,neckY:.044,
    bill:.057,tail:.104,tailUp:-.018,leg:.202,wing:.145,hipX:-.049,hipY:-.158,fan:.117,
    neckWidth:.078,neckRoot:1.76,neckTaper:.86,neckCurve:-.020,neckSeat:.72,neckPower:2.55},
  'domestic-quail':{ax:.311,ay:.189,az:.183,head:.102,headX:.358,headY:.197,neckX:.173,neckY:.028,
    bill:.061,tail:.103,tailUp:-.014,leg:.129,wing:.298,hipX:-.049,hipY:-.155,fan:.117,
    neckWidth:.105,neckRoot:1.74,neckTaper:.78,neckCurve:-.024},
  'domestic-pigeon':{ax:.281,ay:.157,az:.139,head:.087,headX:.306,headY:.278,neckX:.161,neckY:.031,
    bill:.065,tail:.303,tailUp:-.025,leg:.157,wing:.338,hipX:-.068,hipY:-.132,fan:.193,
    neckWidth:.087,neckRoot:1.602,neckTaper:.843,neckCurve:-.022,neckSeat:.477,neckPower:2.13},
  'indian-peacock':{ax:.109,ay:.071,az:.067,head:.023,headX:.151,headY:.269,neckX:.071,neckY:.034,
    bill:.02,tail:.663,tailUp:-.068,leg:.153,wing:.147,hipX:-.018,hipY:-.047,fan:.55,
    neckWidth:.027,neckRoot:2.29,neckTaper:.61,neckCurve:-.012,tailBase:[-.104,.026]},
  peahen:{ax:.269,ay:.151,az:.144,head:.048,headX:.333,headY:.371,neckX:.153,neckY:.034,
    bill:.039,tail:.272,tailUp:-.048,leg:.258,wing:.278,hipX:-.057,hipY:-.121,fan:.182,
    neckWidth:.058,neckRoot:2.19,neckTaper:.61,neckCurve:-.025},
}

function palette(body,breast,back,head,neck,wing,tail,bill,leg,light,dark,extra={}) {
  return {body,breast,back,head,neck,wing,tail,bill,leg,light,dark,eye:0x15161a,iris:0x724a2b,
    comb:head,wattle:head,skin:head,...extra}
}
export const farmBirdColours={
  'runner-duck':palette(0xb28e66,0xe7d7b6,0x927653,0xa88b63,0xe7d8b8,0xa38a65,0x75654e,
    0xb18a42,0xc8873c,0xf1e8cd,0x574738,{web:0xc78337}),
  'muscovy-duck':palette(0x243b36,0xe8e8dd,0x1e302d,0x252f2c,0x263e37,0x23413a,0x172b2a,
    0xcf9d94,0x9d715b,0xf2f0e5,0x131e22,{web:0x9a6d55,skin:0xb82e2c,wattle:0xc43a32}),
  'domestic-drake':palette(0xa6a59a,0x693d31,0x635e51,0x145240,0x1e5c46,0x6a665b,0x25312d,
    0xcbb24c,0xdb7e31,0xece9d9,0x282d2b,{web:0xde792c}),
  duckling:palette(0xdacb69,0xf2e5a0,0x8e8550,0xe9d98b,0xe4d58c,0xad9d55,0x9a8b4e,
    0x9f8050,0xb38a51,0xf7ecc2,0x4d4830,{web:0xb38a51,iris:0x252015}),
  gosling:palette(0xd2c98b,0xe4ddb2,0x9a9c6d,0xd7d395,0xd6d099,0xb5b684,0x929970,
    0x746e52,0x898363,0xede8c5,0x555c40,{web:0x87845f,iris:0x252219}),
  'turkey-hen':palette(0x645044,0x756151,0x4b4038,0x6e7477,0x797573,0x5f4b3b,0x665144,
    0xc1ac86,0xb08d72,0xc5ac84,0x302a27,{skin:0x96726e,wattle:0xa94a49,bronze:0x8c785a,band:0xc1aa83}),
  'turkey-poult':palette(0xa58a65,0xd1c4a4,0x665941,0xc3b28d,0xbcaa89,0x887654,0x7b6b51,
    0xa18d71,0xbda387,0xe2d6b8,0x49412f,{iris:0x493923}),
  'guinea-keet':palette(0xa07842,0xd8ba7a,0x60452b,0xbb9159,0xc9a66c,0x8e693d,0x795b36,
    0xb38a4a,0xc99851,0xefcf8c,0x39271e,{iris:0x3c2b19}),
  'domestic-quail':palette(0x9d8058,0xcbb28b,0x6e5a41,0xa1845f,0xb99c70,0x8b704e,0x796144,
    0x7d705a,0xb19676,0xdfc79a,0x423629,{iris:0x39271a}),
  'domestic-pigeon':palette(0x87919b,0x8c8895,0x78838d,0x606d7a,0x426e65,0x87939d,0x515e6b,
    0x5d5655,0xbd6f72,0xc4c9c9,0x303743,{iris:0xcb7739}),
  'indian-peacock':palette(0x3b6750,0x155382,0x487847,0x145e9a,0x17649c,0xa18866,0x3a6e4a,
    0xb6b0a3,0x8d8c7c,0xc6c098,0x203b39,{iris:0x3b281a}),
  peahen:palette(0x89765a,0xd5c8ac,0x77674e,0x8b846b,0x3c725d,0x887357,0x77644b,
    0xa39c85,0x9b947c,0xe1d6b7,0x3b4034,{iris:0x3d2c20}),
}

export const farmBirdKeys=Object.freeze(Object.keys(farmBirdForms))
export const waterFarmBirds=new Set(['runner-duck','muscovy-duck','domestic-drake','duckling','gosling'])
export const youngFarmBirds=new Set(['duckling','gosling','turkey-poult','guinea-keet'])
export const farmBirdFamily=key=>waterFarmBirds.has(key)?'water':
  youngFarmBirds.has(key)?'chick':key==='turkey-hen'?'turkey':key==='domestic-quail'?'quail':
  key==='domestic-pigeon'?'pigeon':key==='indian-peacock'||key==='peahen'?'peafowl':null

const tint=new T.Color(),light=new T.Color(),dark=new T.Color()
const blend=(a,b,t)=>tint.set(a).lerp(light.set(b),T.MathUtils.clamp(t,0,1))

export function farmFaceTone(key,x,y,z,out) {
  const c=farmBirdColours[key]
  if(!c)return null
  const grain=Math.sin(49*x+17*y)*Math.cos(38*y-11*x)
  out.set(c.head)
  if(key==='runner-duck') {
    if(y<-.39+.08*x)out.set(c.light)
    if(x<-.85&&y>.03)out.lerp(dark.set(c.back),.21)
  } else if(key==='domestic-drake')out.lerp(light.set(0x287b56),.16+.11*grain)
  else if(key==='duckling') {
    // Farm mallard-type down: a fine eye line extends through the lores,
    // with an olive crown and yellow cheek rather than a black eye socket.
    if(Math.abs(y-(.28-.035*x))<.056&&x<.91&&x>-.99)out.set(c.dark)
    if(x>.51&&y<.13&&y>-.10)out.lerp(dark.set(c.back),.32)
    const crown=T.MathUtils.smoothstep(y,.50,.87)*.72
    const nape=T.MathUtils.smoothstep(-x,.52,1.26)*T.MathUtils.smoothstep(y,-.06,.40)*.62
    out.lerp(dark.set(c.back),Math.max(crown,nape))
  } else if(key==='gosling') {
    out.lerp(light.set(c.light),.14+.09*grain)
    if(Math.abs(y-(.28+.025*x))<.041&&x<.30)out.lerp(dark.set(c.dark),.29)
    if(x>.62&&y<.05)out.lerp(dark.set(c.back),.18)
  }
  else if(key==='turkey-poult'||key==='guinea-keet'||key==='domestic-quail') {
    const keet=key==='guinea-keet',poult=key==='turkey-poult'
    const stripe=keet?.49+.07*Math.sin(6*x):.66+.03*Math.sin(8*x),lower=keet?-.17+.11*x:-.12+.05*x
    if(y>stripe)out.set(c.back)
    if(Math.abs(z)<(keet?.095:.18)&&y>.54)out.set(c.light)
    if(Math.abs(y-(keet?.43-.055*x:.49-.105*x))<(keet?.065:.105)&&x<.76)out.set(c.light)
    if(Math.abs(y-(.27-.055*x))<(keet?.062:.04)&&x<.41)out.set(c.dark)
    if(Math.abs(y-lower)<(keet?.075:.03)&&x<.37)out.set(c.dark)
    if(poult&&x<-.29&&y>.10&&Math.sin(22*x+8*y)>.55)out.lerp(dark.set(c.back),.45)
    if(y<-.38)out.lerp(light.set(c.breast),.7)
  } else if(key==='turkey-hen')out.lerp(light.set(c.skin),.18+.13*grain)
  else if(key==='muscovy-duck') {
    if(x<-.66&&y<.45||y<-.51)out.set(c.light)
    const face=((x-.33)/.73)**2+((y-.17)/.54)**2
    if(face<1.03&&Math.abs(z)>.2)out.set(c.skin).lerp(light.set(c.wattle),.28+.17*grain)
  } else if(key==='domestic-pigeon')out.lerp(light.set(c.neck),.22*T.MathUtils.smoothstep(-y,-.2,.83))
  else if(key==='indian-peacock'||key==='peahen') {
    // Two separate white patches leave a dark, fine line through the eye.
    const above=((x-.20)/.49)**2+((y-.51)/.18)**2
    const below=((x-.12)/.51)**2+((y+.03)/.22)**2
    if((above<1||below<1)&&Math.abs(z)>.21)out.set(0xe4e0ce)
    if(y<-.38&&x>.37)out.set(key==='peahen'?0xd3cbb3:0x1d3e51)
  }
  return out.multiplyScalar(.94+.037*grain+.045*y)
}

export function farmBodyTone(key,x,y,z,u,v) {
  const c=farmBirdColours[key],family=farmBirdFamily(key)
  if(!c)return null
  const grain=Math.sin(37*x+11*y)*Math.cos(29*y-8*z)
  if(key==='runner-duck')return blend(y<-.22?c.breast:c.body,c.back,y>.57?.36:.08)
  if(key==='muscovy-duck') {
    const white=y<-.17&&x>.05||x>.56&&y<.61||Math.abs(z)>.74&&x<-.15
    return blend(white?c.light:c.body,white?c.breast:0x31564a,.09+.07*grain)
  }
  if(key==='domestic-drake')return blend(x>.52?c.breast:y<-.72?0xccc6b1:c.body,c.dark,.035+.025*grain)
  if(youngFarmBirds.has(key)) {
    const dorsal=T.MathUtils.smoothstep(y,-.18,.79),water=waterFarmBirds.has(key)
    const amount=key==='duckling'?.57:key==='gosling'?.38:key==='guinea-keet'?.72:.58
    blend(c.breast,c.back,dorsal*amount)
    // Olive-grey waterfowl down merges gradually around the shoulders.
    // Keets have fine longitudinal chestnut back streaks, not an adult cape.
    if(!water) {
      const streak=T.MathUtils.smoothstep(Math.cos(v*Math.PI*8+.07*Math.sin(x*11)),.57,.96)
      tint.lerp(dark.set(c.dark),dorsal*streak*(key==='guinea-keet'?.23:.09))
    }
    return tint.lerp(light.set(c.light),.035+.035*Math.max(0,grain))
  }
  if(key==='domestic-quail') {
    const shaft=Math.abs((u*17+Math.floor(v*12)*.41)%1-.5)
    return blend(y<-.22?c.breast:c.body,shaft<.055?c.light:c.dark,shaft<.055?.73:.19+.12*Math.max(0,grain))
  }
  if(key==='domestic-pigeon')return blend(y>.27?c.back:c.breast,c.light,.04+.025*grain)
  if(family==='peafowl') {
    if(x>.47)return blend(c.breast,c.neck,.36)
    if(key==='peahen')return blend(y<-.28?c.breast:c.body,c.dark,.05+.07*Math.max(0,grain))
    const scallop=Math.cos(47*x+Math.floor(v*17)*.9)
    return blend(c.body,scallop>.68?0xc0ad69:c.dark,scallop>.68?.48:.12)
  }
  return blend(c.body,c.light,.04+.03*grain)
}

export function farmWingTone(key,u,v,layer,index,across) {
  const c=farmBirdColours[key]
  if(!c)return null
  if(key==='domestic-drake') {
    if(u>.49&&u<.79&&v>.56)return 0x3e4c92
    if((u>.46&&u<.50||u>.79&&u<.825)&&v>.55)return c.light
  }
  if(key==='muscovy-duck'&&u>.20&&u<.65)return c.light
  if(key==='domestic-pigeon') {
    // Two black bars cross the actual folded secondaries, not the belly.
    if(Math.abs(u-(.54+.05*v))<.039||Math.abs(u-(.74+.04*v))<.038)return c.dark
  }
  if(key==='indian-peacock')return blend(c.wing,c.dark,.31+.29*(.5+.5*Math.sin(51*u+v*3)))
  if(key==='peahen'||key==='turkey-hen')return blend(c.wing,c.light,.15+.17*Math.max(0,Math.sin(39*u+v*5)))
  if(key==='domestic-quail')return blend(c.wing,across>.69?c.light:c.dark,across>.69?.49:.13)
  if(youngFarmBirds.has(key))return blend(c.wing,c.light,.23+.08*(index%2))
  return blend(c.wing,c.light,.09+.06*(layer%2))
}

function addDown(group,source,count,length,c,seed) {
  const positions=source.attributes.position,normals=source.attributes.normal,colors=source.attributes.color
  if(!positions||!normals)return
  let state=2166136261
  for(const char of seed)state=Math.imul(state^char.charCodeAt(0),16777619)>>>0
  const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
  const a=new T.Vector3(),b=new T.Vector3(),d=new T.Vector3(),n=new T.Vector3(),side=new T.Vector3(),p=new T.Vector3()
  const index=i=>source.index?source.index.getX(i):i,total=(source.index?.count??positions.count)/3
  const areas=[],colour=new T.Color(),light=new T.Color(c.light)
  let area=0
  for(let i=0;i<total;i++) {
    a.fromBufferAttribute(positions,index(i*3));b.fromBufferAttribute(positions,index(i*3+1));d.fromBufferAttribute(positions,index(i*3+2))
    area+=b.sub(a).cross(d.sub(a)).length()
    areas.push(area)
  }
  const xyz=[],rgb=[],idx=[]
  for(let i=0;i<count;i++) {
    const target=random()*area
    let lo=0,hi=total-1
    while(lo<hi){const mid=(lo+hi)>>1;if(areas[mid]<target)lo=mid+1;else hi=mid}
    const tri=lo,ia=index(tri*3),ib=index(tri*3+1),ic=index(tri*3+2),u=Math.sqrt(random()),v=random()
    const wa=1-u,wb=u*(1-v),wc=u*v
    a.fromBufferAttribute(positions,ia);b.fromBufferAttribute(positions,ib);d.fromBufferAttribute(positions,ic)
    p.copy(a).multiplyScalar(wa).addScaledVector(b,wb).addScaledVector(d,wc)
    n.fromBufferAttribute(normals,ia).multiplyScalar(wa)
      .addScaledVector(a.fromBufferAttribute(normals,ib),wb).addScaledVector(b.fromBufferAttribute(normals,ic),wc).normalize()
    side.set(0,0,1).cross(n).normalize()
    if(side.lengthSq()<.5)side.set(1,0,0)
    const len=length*(.55+.65*random()),width=length*(.12+.08*random()),bend=(random()-.5)*len*.6
    const base=xyz.length/3
    for(let j=0;j<4;j++) {
      const along=j<2?0:j===2?.52:1,cross=j===0?-1:j===1?1:j===2?.35:0
      a.copy(p).addScaledVector(n,len*along).addScaledVector(side,width*cross+bend*along*along)
      xyz.push(a.x,a.y,a.z)
      if(colors)colour.fromBufferAttribute(colors,ia)
      else colour.set(c.body)
      colour.lerp(light,.13+.14*along).multiplyScalar(.96+.05*random())
      rgb.push(colour.r,colour.g,colour.b)
    }
    idx.push(base,base+1,base+2,base+1,base+3,base+2)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(idx);g.computeVertexNormals()
  group.add(new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.94})))
}

export function addFarmBirdDetails({key,form,c,far,body,head,neck,mantle,joint,addLoft,addFeather,solidSphere,addGrid}) {
  const L=form.L,r=form.headRadius
  if(key==='muscovy-duck') {
    // Caruncles follow the orbital shield and bill saddle; no chicken comb.
    for(const side of [-1,1])for(let i=0;i<(far?3:12);i++) {
      const a=i/(far?3:12)*Math.PI*2,x=r*(.24+.60*Math.cos(a)),y=r*(.22+.43*Math.sin(a))
      solidSphere(head,[x,y,side*r*(.62+.04*Math.cos(a*2))],
        [r*.13,r*.105,r*.085],i%3?c.skin:c.wattle,far,0)
    }
    solidSphere(head,[r*.98,r*.05,0],[r*.24,r*.23,r*.31],c.skin,far,0)
  }
  if(key==='domestic-pigeon') {
    for(const side of [-1,1])solidSphere(head,[r*1.11,r*.028,side*r*.18],
      [r*.28,r*.17,r*.16],0xd3cec1,far,0)
  }
  if(key==='domestic-drake') {
    // The white collar is a closed thin band on the upper neck.
    const dx=(form.headX-form.neckX)*L,dy=(form.headY-form.neckY)*L,u=.69
    const x=dx*u-.026*L*Math.sin(Math.PI*u)-.438*r*u*u,y=dy*u
    addLoft(neck,[[x-.003*L,y-.008*L,0,.061*L,.057*L],
      [x+.003*L,y+.007*L,0,.060*L,.056*L]],c.light,far,far?6:14)
  }
  if(key==='indian-peacock'||key==='peahen') {
    // Slender bare crest shafts end in small pennant-shaped feather tips.
    const n=far?4:8
    for(let i=0;i<n;i++) {
      const f=i/(n-1)*2-1,tip=[r*(-.68+.52*f),r*(2.13-.216*Math.abs(f)),r*f*.641]
      addLoft(head,[[-r*.29,r*.66,f*r*.09,.016*r,.016*r],
        [-r*.41,r*1.32,f*r*.20,.012*r,.012*r],[...tip,.007*r,.007*r]],0x625e50,far,far?3:5)
      addFeather(head,[tip[0],tip[1]-.23*r,tip[2]],[tip[0]-.06*r,tip[1]+.09*r,tip[2]],
        [tip[0]-.06*r,tip[1]+.36*r,tip[2]],r*.153,key==='peahen'?0x49705a:0x1b639a,far,
        {thickness:r*.014,plane:[0,0,1],detail:0,shaft:0})
    }
  }
  if(youngFarmBirds.has(key)) {
    // Fine, seeded down is distributed over the true skin, including the
    // nape and cheek. No isolated dorsal spikes or adult feather plates.
    if(!far) {
      addDown(body,body.children[0].geometry,2400,L*.018,c,key+'/body')
      addDown(head,head.children[0].geometry,820,L*.012,c,key+'/head')
      addDown(neck,neck.children[0].geometry,650,L*.013,c,key+'/neck')
      for(const [i,wing] of [...mantle.children].entries())addDown(mantle,wing.geometry,600,L*.015,c,key+'/fold'+i)
    }
  }
  if(key!=='indian-peacock')return
  // Interleave four differently patterned coverts. The seventeen sectors
  // open independently, while each pattern fits a single instanced draw.
  const trainRoot=[-.104*L,.028*L,0],sectors=17,patterns=4
  for(let i=0;i<patterns;i++){
    const copies=Math.ceil((sectors-i)/patterns)
    const part=joint('train'+String(i).padStart(2,'0'),trainRoot,copies)
    trainSector(part,L,i,far)
  }
}

function trainSector(part,L,i,far){
  const {sin,cos,abs,PI}=Math,tau=PI*2
  const position=[],color=[],index=[],paint=new T.Color()
  const vertex=(x,y,z,tone,gain=1)=>{
    position.push(x*L,y*L,z*L)
    paint.set(tone)
    color.push(paint.r*gain,paint.g*gain,paint.b*gain)
    return position.length/3-1
  }
  for(let j=0;j<(far?1:4);j++){
    const seed=i*2.39+7.13*j
    const radius=(.661-j*.105-.021*j*j/9)+.008*sin(seed)
    const spread=far?0:[-.033,.039,-.042,.035][j]+.012*sin(seed*2.27)
    const bow=.018*cos(seed)
    const z=u=>radius*u*(spread+bow*(1-u))
    const x=u=>(j*.009+.012*sin(seed*2.9))*u-.048*sin(u*PI)
    const breadth=u=>radius*(far?.089:.068)*Math.min(1,.26+u*1.14)*
      (1-.998*T.MathUtils.smoothstep(u,.827,.967))
    const axis=u=>blend(0x235646,0x92843a,.35+.21*u+.14*sin(seed*3.1+u*16))
    const rows=far?[0,.36,.69,.848,.962]:[0,.13,.29,.444,.586,.703,.794,.867,.919,.947,.965]
    let prev=-1
    for(const u of rows){
      const start=position.length/3
      for(const side of [-1,0,1]){
        const edge=abs(side),w=breadth(u)
        const hue=edge?blend(0x084f47,0x7f873d,.284+.159*cos(seed+u*11+.38*side)):axis(u)
        vertex(x(u)-.0037*edge,radius*u,z(u)+side*w,hue,.786+.334*u+.119*sin(seed*17+side*.9+u*47))
      }
      if(prev>=0)for(let k=0;k<2;k++)index.push(prev+k,start+k,prev+k+1,prev+k+1,start+k,start+k+1)
      prev=start
    }
    if(!far){
      // A pale midrib catches light between the widely spaced filaments.
      let last=-1
      for(const u of [0,.28,.59,.77,.866]){
        const w=.00091-.00059*u
        const n=vertex(x(u)+.001,radius*u,z(u)-w,0x416237,.61)
        vertex(x(u)+.001,radius*u,z(u)+w,0x989d62,.812)
        if(last>=0)index.push(last,n,last+1,last+1,n,n+1)
        last=n
      }
      for(const side of [-1,1])for(let k=0;k<31;k++){
        const a=seed+side*k*3.109
        const u=.149+.784*(k+.25*sin(2.61*a))/31
        const reach=(.103+.098*(.57+.43*cos(a*3.19)))*(1-.704*u)
        const width=breadth(u)*(.991+.408*(.5+.5*sin(a*7.63)))
        const t=u+reach
        const hue=blend(0x328772,0x899346,.45+.37*sin(5.41*a))
        const b=vertex(x(u)+.00085,radius*u,z(u),hue,.64)
        vertex(x(u)+.00094,radius*(u+.011),z(u)+side*width*.016,hue,.371)
        vertex(x(t)-.0047+sin(a)*.003,radius*t,z(t)+side*width,
          blend(0x176457,0x8c9646,.531+.43*cos(3.1*a)),.768+.21*sin(a))
        if(side>0)index.push(b,b+1,b+2)
        else index.push(b,b+2,b+1)
      }
    }
    // A dark heart sits below the centre of an elliptical turquoise
    // ring. The outer bronze fringe turns back into the green vane.
    const n=far?5:9,u=.883+.015*sin(seed*2.34),width=.0216-.00145*j
    const rings=far?[[.58,0x144295],[1,0xcead55]]:
      [[.374,0x061536],[.5,0x1273b6],[.594,0x12b1bb],[.708,0x71442a],[.892,0xcf9942],[1,0x3e825b]]
    const centre=vertex(x(u)+.008,radius*u-.009,z(u),0x07122d)
    let start
    for(const [r,tone] of rings){
      const base=position.length/3
      for(let k=0;k<n;k++){
        const a=tau*k/n,depth=r*cos(a)
        const dy=width*(depth*1.35-.239*(1-r))
        const v=u+dy/radius
        vertex(x(v)+.0034+.0043*(1-r*r),radius*v,
          z(v)+sin(a)*r*width*(1-.144*depth),tone,.928+.146*sin(a*3+seed))
        const next=(k+1)%n
        if(start==null)index.push(centre,base+k,base+next)
        else index.push(start+k,base+k,base+next,base+next,start+next,start+k)
      }
      start=base
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(position,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(color,3))
  geo.setIndex(index)
  geo.computeVertexNormals()
  part.add(new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.637})))
}
