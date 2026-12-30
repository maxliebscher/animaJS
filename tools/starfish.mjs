import * as T from 'three'
import { ease, metres, mix, oval, rgb, sweep, tau } from './sculpt.mjs'
import { aquaticModel, link, sheet } from './aquatic.mjs'

const {abs,atan2,cos,hypot,max,min,round,sin,sqrt}=Math
const pitch=tau/5
const spine=rgb(0xffd49a),red=rgb(0x9d2b11),coral=rgb(0xff8837),ochre=rgb(0xd85b1e)
const groove=rgb(0x9a3e21),cream=rgb(0xffdd9b)

// A common central disc and five continuous lobes. The finer angular
// spacing along each midline resolves the ambulacral groove at the tip.
function edge(d,arm){
  return (87.8+2.2*cos(((arm+5)%5)*2.7))*(.232+.768/(1+(abs(d)/.196)**2.12))
}
function frame(x,z,sign){
  const a=atan2(z,x),arm=round(a/pitch),d=a-pitch*arm,r=hypot(x,z)
  const u=min(1,r/edge(d,arm)),off=abs(sin(d)*r)
  const arch=sqrt(max(0,1-u*u))
  const marrow=ease(4.7,1.9,off)*ease(5,15,r)
  const row=cos(1.41*off+sin(.39*r)*.62)
  const texture=sin(x*.81+cos(.73*z))*sin(z*.72-.7*sin(x*.38))
  if(sign<0)return -1.84-4.1*arch+marrow*2.13*arch
  return -1.84+arch*(12.4-3.28*u*ease(6,26,r)+.29*row*ease(6,21,r)+.32*texture+marrow*.62)
}

export function buildStarfish(far){
  const root=new T.Group(),anchors={aquatic:true,skin:21,arms:[],madreporite:[],stations:[.019,.035,.053,.071,.089]}
  const c=rgb(0),cols=far?50:170,rows=far?8:54
  function bind(p,i,ids,w){
    const arm=(round(atan2(p.z,p.x)/pitch)+5)%5,d=hypot(p.x,p.z)*.001
    const stations=anchors.stations
    let j=0
    while(j<3&&d>stations[j+1])j++
    const first=arm*4+j
    link(ids,w,j?first:0,first+1,(d-stations[j])/(stations[j+1]-stations[j]))
  }
  for(const s of [1,-1]){
    sheet(root,rows,cols,(u,v,put)=>{
      const arm=round(5*v),k=(v*5-arm)*2,d=k*(.21+.79*abs(k))*pitch*.5,a=arm*pitch+d
      const r=edge(d,arm%5)*u,x=r*cos(a),z=r*sin(a),off=abs(r*sin(d))
      const q=sin(.31*x+.16*z+sin(.42*z))*cos(.36*z-.21*x+sin(.11*x))
      const speck=cos(.84*x+.53*z)*sin(.45*z-.74*x)
      if(s>0)c.copy(ochre).lerp(coral,.35+.27*q+.14*speck)
        .lerp(red,.48*ease(.41,-.49,q)).lerp(spine,.51*ease(.81,1,u))
      else c.copy(cream).lerp(coral,.6*ease(.58,.93,u)).lerp(groove,.69*ease(5.2,1.1,off)*ease(2,13,r))
      const support=far&&s<0?1.18*ease(1,.79,u)*ease(1.7,4.7,off):0
      if(s>0)c.lerp(ochre,.39*ease(11,0,r))
      put(x,frame(x,z,s)-support,z,c,1,.98+(.123*q+.09*speck)*ease(4,17,r))
    },bind,{wrap:true,flip:s<0})
  }
  // Small calcified spines rise in broken rows. The base follows the
  // same aboral surface and bind weights as the surrounding skin.
  function button(x,z,r,h){
    const y=frame(x,z,1)
    sheet(root,3,5,(u,v,put)=>{
      const w=r*sqrt(max(0,1-u**1.5))
      put(x+w*cos(tau*v),y-.87+u*(h+.87),z+w*sin(tau*v),c.copy(ochre).lerp(spine,u))
    },bind,{wrap:true})
  }
  for(let i=0;i<5;i++){
    const a=i*pitch,dx=cos(a),dz=sin(a)
    anchors.arms.push(metres([edge(0,i)*dx,-1.84,edge(0,i)*dz]))
    if(far)continue
    for(let j=0;j<20;j++){
      const r=9+3.99*j
      for(const row of [-2,-1,0,1,2]){
        if(abs(row)===2&&(j<3||j>14)||abs(row)===1&&(j<1||j>17))continue
        const off=row*(4.97-2.27*(j/20)**2)+1.16*sin(i*8+j*4+row)
        const q=r+1.34*sin(row*8.6+j*4.86+i)
        if(hypot(q,off)>=edge(atan2(off,q),i)-2.3)continue
        const w=.73+.34*sin(j*27.13+i*19.68+row*14.15)
        button(dx*q-dz*off,dz*q+dx*off,w,w*(row?.97:1.42))
      }
    }
    for(const s of [-1,1])for(let j=0;j<33;j++){
      const r=9.6+2.23*j+.21*sin(j*17+i),off=s*(j%2?1.11:2.96)*(1-.32*j/33)
      const x=dx*r-dz*off,z=dz*r+dx*off,h=frame(x,z,-1)
      const bottom=-7.12+.76*max(0,sin(j*1.48+i*.81))+.49*ease(68,85,r)
      const drift=.6*cos(i*4+j*7.9+s)
      sheet(root,4,6,(u,v,put,k)=>{
        const width=[.74,.61,.52,.79,0][k]
        put(x+width*cos(tau*v)+dx*drift*u,mix(h+.49,bottom,min(1,u*1.3334)),
          z+width*sin(tau*v)+dz*drift*u,c.copy(cream).lerp(coral,.38*(1-u)))
      },bind,{wrap:true,flip:true})
    }
  }
  const x=10.6,z=7.65,y=frame(x,z,1)
  anchors.madreporite=metres([x,y,z])
  oval(root,[x,y-.23,z],[3.1,1.41,2.77],0xffd47e,far?6:15).userData.bone=0
  if(!far){
    for(let i=0;i<14;i++){
      const a=i*2.399963,r=2.1*sqrt(i+.84)
      button(r*cos(a),r*sin(a),.48+.18*sin(9*i),.57+.19*cos(11*i))
    }
    for(let j=0;j<15;j++){
      const a=j*tau/15
      sweep(root,[[x+.31*cos(a),y+1.12,z+.31*sin(a),.11],[x+1.72*cos(a+.17),y+.96,z+1.58*sin(a+.17),.16],
        [x+2.89*cos(a),y+.05,z+2.48*sin(a),.093]],5,4,0xc9792d).mesh.userData.bone=0
    }
    // Five oral plates surround the central opening on the underside.
    oval(root,[0,-5.36,0],[3.86,.94,3.86],0x702d16,12).userData.bone=0
    for(let i=0;i<5;i++){
      const a=(i+.5)*pitch
      oval(root,[4.62*cos(a),-5.67,4.62*sin(a)],[1.84,.99,2.38],0xd18c52,9,[0,-a,0]).userData.bone=0
    }
  }
  return aquaticModel(root,anchors,180,-7.12,[1,1,0],152,{name:'Starfish skin',roughness:.72,grain:far?0:42})
}
