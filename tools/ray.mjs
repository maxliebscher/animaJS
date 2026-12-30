import * as T from 'three'
import { ease, metres, mix, oval, profile, rgb, sat, sweep, tau } from './sculpt.mjs'
import { aquaticModel, link, sheet } from './aquatic.mjs'

const {abs,cos,floor,max,min,sin,sqrt}=Math
// Dasyatis pastinaca. Nose to pelvic girdle 390 mm, disc width 450 mm.
// Longitudinal station, half width, crown above the fin, belly below it.
const disc=[[0,0,0,0],[10,10,3,2],[36,36,9,5],[63,66,19,9],[99,107,34,14],
  [144,158,38,19],[181,201,36,20],[207,223,31,18],[221,225,28,17],[242,218,25,16],
  [271,191,22,15],[308,139,19,14],[341,84,17,11],[358,58,15,10],[379,22,12,8],[390,0,0,0]]
const tailPath=[[103,2,0,15,17],[64,2,0,12,13],[25,1,0,9,10],[-35,0,0,6,6],
  [-112,-3,1,4,4],[-227,-5,4,2.4,2.5],[-352,-8,13,1.56,1.42],[-470,-11,32,.16,.17]]

function height(s,z,a,b,top,under){
  const core=Math.exp(-((z/72)**2)),base=sqrt(max(0,sin(Math.PI*s/390)))
  const rays=cos(.277*s+.066*abs(z)+.00087*z*z)
  const y=(a>0?top:-under)*core*ease(.98,.27,abs(b))
  const ridge=a>0?core*ease(28,0,abs(z))*ease(97,153,s)*ease(390,331,s):0
  const orbit=a>0?7.8*Math.exp(-(((s-104)/19)**2+((abs(z)-29)/13)**2)):0
  const inlet=a>0?2.36*Math.exp(-(((s-130)/17)**2+((abs(z)-31)/12)**2)):0
  return y+a*(5.83+.41*rays*ease(.78,1,abs(b)))*base+.76*b*b*base+2.16*ridge+orbit+inlet
}
function level(x,z,sign){
  let lo=0,hi=1
  for(let i=0;i<18;i++){
    const t=(lo+hi)*.5
    if(profile(disc,t)[0]<470-x)lo=t
    else hi=t
  }
  const [s,w,top,under]=profile(disc,(lo+hi)*.5),b=z/w
  return height(s,z,sign*sqrt(1-b*b),b,top,under)
}

// Bilinear binding to a lattice over the continuous pectoral surface.
// The centre strip, eyes, gills and pelvic girdle share a fixed root.
function discBinding(anchors){
  const {stations,rails}=anchors,steps=stations.length-1
  return (p,index,ids,weights)=>{
    const u=sat((stations[0]-p.x*.001)/.39)*steps
    const row=min(steps-1,floor(u)),x=u-row
    const z=abs(p.z)*.001
    if(z<=rails[0]){link(ids,weights,0,0,0);return}
    let col=0
    while(col<rails.length-2&&z>rails[col+1])col++
    const v=sat((z-rails[col])/(rails[col+1]-rails[col]))
    const b=1+((p.z<0?3:0)+col)*stations.length+row
    const a=col>0?b-stations.length:0
    const left=Math.round(255*(1-v)),lo=Math.round(left*x),hi=Math.round((255-left)*x)
    ids.push(a,a?a+1:0,b,b+1);weights.push(left-lo,lo,255-left-hi,hi)
  }
}

function mantle(root,far,bind){
  const dark=rgb(0x453e33),umber=rgb(0x88755d),smoke=rgb(0x6a695d),rim=rgb(0xac9472)
  const cream=rgb(0xede2ca),pale=rgb(0xc9bca1),c=rgb(0)
  sheet(root,far?28:120,far?20:92,(u,v,put)=>{
    const [s,w,top,under]=profile(disc,u),a=cos(tau*v),b=sin(tau*v),x=470-s,z=w*b
    const core=Math.exp(-((z/72)**2)),edge=ease(.78,1,abs(b))
    const grain=sin(x*.093+sin(z*.071))*sin(.17*z+.3*sin(.11*x))
    const rays=cos(.277*s+.066*abs(z)+.00087*z*z)
    const y=height(s,z,a,b,top,under)
    if(a>=0){
      c.copy(smoke).lerp(umber,.66-.35*core+.13*grain)
      c.lerp(dark,.56*core*ease(210,361,s)).lerp(rim,.66*edge)
      const ridge=core*ease(28,0,abs(z))*ease(97,153,s)*ease(390,331,s)
      const orbit=ease(27,8,Math.hypot(s-104,(abs(z)-32)*1.44))
      c.lerp(dark,.23*ridge+.097*ease(81,19,s)+.46*orbit)
    }else c.copy(cream).lerp(pale,.78*edge)
    const fleck=sin(.511*x+.118*z)*cos(.22*z-.096*x)
    put(x,y,z,c,1,1+(a>0?.06*grain+.043*fleck+.046*rays*edge:.01*grain))
  },bind,{wrap:true,flip:true})
}

function face(root,far,side,anchors,bind){
  const dark=rgb(0x28251f),rim=rgb(0x947f60),amber=rgb(0xc5a564)
  const skin=rgb(0xdac6a9),crease=rgb(0x8c7965),pale=rgb(0xead8b8)
  const at=[368,level(368,32,1),side*32]
  anchors.eyes.push(metres(at))
  function bulge(p,size,hue,n){
    const mesh=oval(root,p,size,hue,far?6:n)
    mesh.userData.bone=0
  }
  const iris=rgb(0),pupil=rgb(0x151410)
  sheet(root,far?3:12,far?9:30,(u,v,put)=>{
    const tx=cos(tau*v)*u,tz=sin(tau*v)*u,x=at[0]+10.76*tx,z=at[2]+side*7.9*tz
    const y=level(x,z,1)+3.42*(1-u*u)-.8*u**5
    const slit=(tx/.67)**2+((tz-.18*tx*tx)/.26)**2
    iris.copy(amber).lerp(pupil,ease(1.38,.73,slit)).lerp(dark,ease(.56,.78,u)).lerp(rim,ease(.81,1,u))
    put(x,y,z,iris)
  },0,{wrap:true,flip:side<0})
  if(!far)bulge([371,level(371,33,1)+3.17,side*33],[1.31,.53,.94],0xf9edc3,8)
  // Spiracles open immediately behind the orbits. The inner lip is dark,
  // the outer lip rises from the roof of the branchial chamber.
  sheet(root,far?2:6,far?6:23,(u,v,put)=>{
    const a=cos(tau*v),b=sin(tau*v)
    const x=339+15.2*u*a,z=side*(32+9.3*u*b+2.1*a*u)
    const y=level(x,z,1)+.34+2.02*sin(Math.PI*u**2.5)-1.4*ease(.81,1,u)
    put(x,y,z,u<.69?dark:rim,1,.59+.48*u)
  },0,{wrap:true,flip:side<0})
  if(far)return
  for(let i=0;i<5;i++){
    const x=338-i*13.8,z=side*(43+1.6*i)
    const slit=[]
    for(let j=0;j<=8;j++){
      const u=j/8,xx=x+sin(u*Math.PI)*3.25,zz=z+side*(u-.5)*(20-i*1.1)
      slit.push([xx,level(xx,zz,-1)-.12,zz,.21+sin(Math.PI*u)*1.21])
    }
    sweep(root,slit,12,5,crease).mesh.userData.bind=bind
    sweep(root,slit.map(([x,y,z,r])=>[x+2.35,y+.29,z,r*1.12]),12,5,skin).mesh.userData.bind=bind
  }
  const cFold=rgb(0)
  // Paired inlets with a flexible inner lip extending into a nasal curtain.
  sheet(root,6,24,(u,v,put)=>{
    const a=cos(tau*v)*u,b=sin(tau*v)*u,x=392+7.61*a,z=side*(15+4.4*b+1.86*a)
    const h=.29+1.06*sin(Math.PI*u**2)-.76*ease(.76,1,u)
    put(x,level(x,z,-1)-h,z,cFold.copy(crease).lerp(skin,ease(.51,.91,u)))
  },0,{wrap:true,flip:side>0})

  sheet(root,9,16,(u,v,put)=>{
    const x=397-19.71*u+2.6*v*v,z=side*v*(10.44+6.37*u)
    const h=-.35+sin(Math.PI*u)*(.81+1.91*v*v)+1.08*ease(.63,1,u)-.88*ease(.8,1,v)
    put(x,level(x,z,-1)-h,z,cFold.copy(pale).lerp(skin,ease(.64,.99,u)))
  },0,{flip:side<0})
  for(let i=0;i<14;i++){
    const x=448-3.72*i,z=side*(7.4+2.34*i+1.74*sin(i*1.95))
    bulge([x,level(x,z,-1)-.047,z],[.68,.37,.57],crease,6)
  }
}

function whip(root,far,anchors){
  const base=rgb(0x665848),dark=rgb(0x2d2822),pale=rgb(0xe4cc9d),c=rgb(0)
  const {tail,tailBone}=anchors
  const bind=(p,index,ids,w)=>{
    const u=sat((tail[0]-.001*p.x)/(tail[0]-tail.at(-1)))*(tail.length-1),k=min(tail.length-2,floor(u))
    link(ids,w,k?tailBone+k-1:0,tailBone+k,u-k)
  }
  sweep(root,tailPath,far?19:76,far?5:13,(u,v)=>c.copy(base).lerp(dark,ease(.16,.78,u))
    .lerp(pale,.39*ease(.22,.6,cos(tau*v))*ease(.58,.14,u))).mesh.userData.bind=bind
  const spine=[[-29,3.1,0,3.04],[-43,7.6,0,2.75],[-76,10.3,0,1.88],[-101,10.8,0,.15]]
  sweep(root,spine,far?5:21,far?4:8,u=>c.copy(base).lerp(pale,.34+.61*u)).mesh.userData.bind=bind
  if(!far)for(const s of [-1,1])for(let i=0;i<31;i++){
    const t=.24+.69*i/31,[x,y,z,r]=profile(spine,t)
    sheet(root,1,1,(u,v,put)=>put(x+u*2.08+v*1.81*(1-u),y-.23*u,s*r*(.79+.87*u),pale),bind)
  }
  // Short fin fold immediately below the sting.
  sheet(root,far?7:34,2,(u,v,put)=>{
    const [x,y,z,r]=profile(tailPath,.22+.38*u)
    put(x,y-r*.77-10*v*sin(Math.PI*u),z,c.copy(base).lerp(pale,.67*v))
  },bind)
}

export function buildRay(key,far=false){
  if(key!=='common-stingray')throw new RangeError('Unknown ray '+key)
  const root=new T.Group(),stations=Array.from({length:17},(_,i)=>(470-390*i/16)*.001)
  const anchors={aquatic:true,skin:111,stations,rails:[.042,.103,.164,.225],tailBone:103,eyes:[],
    tail:Array.from({length:9},(_,i)=>(80-550*i/8)*.001),nose:[.47,0,0]}
  const bind=discBinding(anchors)
  mantle(root,far,bind)
  for(const s of [-1,1]){
    face(root,far,s,anchors,bind)
    // Thin pelvic fans emerge under the rear edge of the disc.
    const fan=rgb(0x776853),belly=rgb(0xd5c4aa),c=rgb(0)
    sheet(root,far?6:23,far?6:18,(u,v,put)=>{
      const [x,w,z]=profile([[136,11,21],[114,20,25],[91,19,29],[64,14,30],[48,7,25],[43,0,22]],u)
      const a=cos(tau*v),b=sin(tau*v)
      put(x,-7+4.8*u+a*w*.28,s*(z+b*w),c.copy(fan).lerp(belly,ease(.28,-.38,a)),
        1,.95+.076*cos(43*u+7*b))
    },bind,{wrap:true,flip:s>0})
  }
  if(!far){
    const lip=[]
    for(let i=-12;i<=12;i++){
      const z=1.84*i,x=370-5.3*(i/12)**2
      lip.push([x,level(x,z,-1)-.14,z,1.36*(1-(i/12)**4)+.04])
    }
    sweep(root,lip,26,6,0x897566).mesh.userData.bone=0
    for(const s of [-1,1])sweep(root,lip.map(([x,y,z,r])=>{
      const u=x+s*r*1.89
      return [u,level(u,z,-1)+.15,z,r*(s>0?1.26:1.55)]
    }),26,8,0xe3cbae).mesh.userData.bone=0
  }
  whip(root,far,anchors)
  return aquaticModel(root,anchors,940,-28,[42,0,0],773,{name:'Ray skin',roughness:.43,grain:far?0:152})
}
