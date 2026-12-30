import * as T from 'three'
import { ease, metres, mix, oval, profile, rgb, sweep, tau } from './sculpt.mjs'
import { aquaticModel, sheet } from './aquatic.mjs'

const {abs,cos,sin,min}=Math
const shell=[[-24,-1,0,0],[-22,-.8,16,3.8],[-17,-.27,22,6.35],[-11,0,26,8.52],[-5,0,29,9.52],
  [2,0,31.2,9.67],[9,.3,29.3,8.21],[15,0,25.1,7.05],[19,-.1,19.5,5.94],
  [21,.2,13,4.7],[23.6,.2,8,2.77],[24,0,0,0]]
const olive=rgb(0x767736),dark=rgb(0x2d321c),rust=rgb(0x9d5428),ivory=rgb(0xedcd8a)
const claw=rgb(0xb67239),horn=rgb(0x35231b),joint=rgb(0xc08d50)

function carapace(root,far){
  const c=rgb(0)
  sheet(root,far?18:118,far?12:82,(u,v,put)=>{
    const [x,y,width,h]=profile(shell,u),a=cos(tau*v),b=sin(tau*v)
    const z=width*b,w=abs(z)
    const grain=sin(2.13*x+3.23*z)*sin(3.35*x-1.37*w)
    const mottle=.61*cos(.35*x+sin(w*.39+x*.12)+1.4*cos(.22*z))+
      .48*sin(w*.49-x*.26+.98*sin(.33*x+.29*z))+.36*grain
    const branchial=ease(4,11,w)*ease(26,13,w)*ease(14,3,abs(x-1))
    const furrow=ease(1.63,.19,abs(w-(8+.038*x*x)))*ease(16,6,abs(x))
    const centre=ease(10,0,w)*ease(12,5,abs(x-4))
    const ridge=ease(1.66,.08,abs(x+9-w*.27))*ease(19,5,w)
    let yy=y+h*a
    if(a>0){
      yy+=a*(1.71*branchial+1.22*centre-.87*furrow-.81*ridge+.19*mottle+.062*grain)
      c.copy(olive).lerp(dark,ease(-1.91,1.77,mottle+.31*furrow)).lerp(rust,.55*ease(.66,.09,a))
      c.lerp(ivory,.21*ease(.89,1.43,mottle)+.18*ease(.12,0,abs(a-.49)))
      c.lerp(dark,.31*ridge+.32*furrow)
    }else{
      c.copy(rust).lerp(ivory,ease(0,-.8,a))
      yy*=.84
    }
    put(x,yy,z,c,1,.97+.071*grain)
  },0,{wrap:true})
}

function segments(root,far){
  function rod(path,color,bone,rows=10,cols=8){
    const c=rgb(0)
    const sections=path.map(p=>p.length===4?[...p,p[3]]:p)
    const strip=sweep(root,sections,far?3:rows,far?4:cols,(u,v,p)=>{
      if(typeof color==='function')return color(u,v,p)
      const end=min(u,1-u)
      return c.copy(color).lerp(dark,.38*ease(-3,4,p.y)).lerp(joint,.48*ease(.21,.02,end))
        .multiplyScalar(.95+.22*cos(v*tau*3)+.123*sin(39*u+17*v)+.094*sin(22*p.x+13*p.z)-.39*ease(.11,0,end))
    })
    strip.mesh.userData.bone=bone
  }
  function pad(at,r,hue,bone=0,detail=9,angles){
    oval(root,at,r,hue,far?5:detail,angles).userData.bone=bone
  }
  return {rod,pad}
}

function face(g,s){
  const {rod,pad,far,anchors}=g
  // Five anterolateral teeth on either side of the carapace.
  for(let i=0;i<5;i++){
    const [x,y,z]=profile(shell,(4.76+.89*i)/11)
    const base=[x-1.41,y+1.53,s*(z-2.13)],tip=[x+2.01,y+2.47,s*(z+1.65)]
    anchors.teeth.push(metres(tip))
    rod([[...base,2.71,2.03],[x+.08,y+1.89,s*(z-.27),1.9,1.6],[...tip,.09]],olive,0,6,6)
  }
  const eye=[22.21,3.29,s*14.37]
  anchors.eyes.push(metres(eye))
  pad([19,2,s*14],[4.3,2.88,3.65],olive)
  rod([[18.56,1.48,s*13.4,2.13],[21,2.6,s*14.4,1.81],[...eye,1.42]],olive,0,6,6)
  pad(eye,[2.29,2.07,2.25],0x211c11,0,13)
  if(far)return
  pad([23.66,4.56,s*14.61],[.48,.36,.33],0xffedc1)
  pad([20.8,-1.9,s*4.68],[4.3,3.46,4.86],rust)
  rod([[22.4,-3.3,s*7.6,1.83],[24.6,-4.2,s*5.5,1.39],[25.4,-4.29,s*2.7,.91],[25,-3,s*1.1,.12]],claw,0)
  rod([[23.8,-3.8,s*4.4,.91],[25.6,-2.61,s*3.1,.83],[25.4,-1.32,s*2.74,.19]],joint,0)
  rod([[21.4,.8,s*8,1.18],[25,1.23,s*8.15,.84],[30,3.4,s*8.74,.34],[36,4.32,s*12,.09]],joint,0)
  rod([[21.4,-.23,s*3.48,.88],[25,.2,s*4.43,.57],[29,1.45,s*4.11,.22]],ivory,0)
  for(let i=0;i<4;i++){
    const x=10.4-6.7*i
    pad([x,-6.82,s*7.9],[4.34,1.74,9.8],i%2?0xd4a15b:0xc99758,0,11,[s*.14,0,0])
  }
}

function legs(g,s){
  const {rod,pad,far,anchors}=g
  const rows=[
    [[13,-3,21],[22,9.79,43],[29,-2.5,57],[34,-14,64]],
    [[5,-3,24],[8,10.4,48],[9,-1.8,62],[12,-14,70]],
    [[-4,-3,23],[-8,10.67,47],[-12,-1.8,62],[-15,-14,70]],
    [[-13,-3,18],[-23,9.67,39],[-31,-2.1,52],[-37,-14,59]]
  ]
  const shell=rgb(0x83763c),c=rgb(0)
  for(let row=0;row<4;row++){
    const [hip,knee,ankle,tip]=rows[row].map(([x,y,z])=>[x,y,s*z])
    const id=1+3*anchors.legs.length
    anchors.legs.push({side:s,row,hip:metres(hip),knee:metres(knee),ankle:metres(ankle),tip:metres(tip)})
    function between(a,b,u,r,w=r){
      return [mix(a[0],b[0],u),mix(a[1],b[1],u),mix(a[2],b[2],u),r,w]
    }
    pad(hip,[4.38,4.19,5.17],rust)
    const merus=between(hip,knee,.36,4.74,3.35),carpus=between(knee,ankle,.18,3.09,2.63)
    merus[1]+=.87;carpus[1]+=.66
    rod([[...hip,3.01],merus,between(hip,knee,.62,3.91,2.75),between(hip,knee,.89,2.58,2.41),[...knee,2.3]],
      shell,id,14,9)
    pad(knee,[2.43,2.31,2.46],0x70552a,id,12)
    rod([[...knee,2.05],carpus,between(knee,ankle,.4,1.97),
      between(knee,ankle,.48,2.98,2.03),between(knee,ankle,.77,2.32,1.81),[...ankle,1.42]],shell,id+1,21,9)
    if(!far)pad(ankle,[1.59,1.62,1.69],joint,id+1)
    const toe=between(ankle,tip,.55,1.33,.95)
    toe[2]+=s*.84
    rod([[...ankle,1.46],between(ankle,tip,.21,1.63,1.31),toe,[...tip,.016]],
      (u,v)=>c.copy(claw).lerp(horn,ease(.39,.91,u)).multiplyScalar(.82+.21*cos(tau*2*v)),id+2)
    if(!far)for(let k=0;k<4;k++){
      const p=between(knee,ankle,.56+.093*k,1.28)
      rod([p,[p[0]-.52,p[1]+.45,p[2]+s*1.6,.63],[p[0]-1.21,p[1]+.68,p[2]+s*2.7,.063]],joint,id+1,4,4)
    }
  }
}

function chela(g,s){
  const {rod,pad,far,anchors}=g,base=25+(s>0?0:1)
  const scale=s>0?1:.86,c=rgb(0),dactyl=[46.3,4.31,s*22.3]
  anchors.pincers.push(metres(dactyl))
  // The elbow stays forward of the leading walking leg. Palm and fixed
  // finger form one link. Only the upper finger rotates on its hinge.
  rod([[16,-2,s*13,4.24],[21,-2,s*24,5.06],[27,.35,s*34,5.4],[32,1,s*37,3.78]],olive,0,16,11)
  pad([32,1,s*37],[4.46,4.12,4.43],0x8c582e)
  rod([[32,1,s*37,3.8],[36,1.23,s*33,6.48],[40,1.86,s*29,5.2]],olive,0,11,9)
  rod([[39,1,s*30,4.74],[42,.7,s*26,7.69*scale,6.28*scale],[46,-.36,s*21,7.41*scale,5.77*scale],
    [48,-3.3,s*16,3.61],[50,-4.26,s*11,2.37],[51.8,-3.04,s*6.38,.73],[52,-2.8,s*6,.023]],
    (u,v,p)=>c.copy(claw).lerp(ivory,.6*ease(3,-5,p.y)).lerp(olive,.64*ease(2,7,p.y))
      .lerp(horn,ease(.72,.93,u)).multiplyScalar(.91+.096*cos(5*tau*v)+.12*sin(2*p.x+p.y*1.1)),0,26,18)
  pad(dactyl,[2.87,2.91,3.43],rust,base)
  rod([[...dactyl,2.55],[48.9,5.46,s*18,3.02],[51,4.02,s*12,2.34],[52.15,1.26,s*7.4,.82],[52.3,.57,s*6.92,.028]],
    (u,v)=>c.copy(claw).lerp(olive,.41*ease(.43,.06,u)).lerp(horn,ease(.38,.81,u))
      .multiplyScalar(.94+.16*cos(3*tau*v)),base,21,12)
  if(far)return
  for(let i=0;i<4;i++){
    const x=48.24+i*.85,z=(14.44-1.8*i)*s
    rod([[x,-3.3,z,.98],[x+.38,-.31-.33*i,z-s*.39,.082]],joint,0,5,6)
    rod([[x+1.49,4.71-.42*i,z,.92],[x+1.91,1.83-.36*i,z+s*.24,.09]],joint,base,5,6)
  }
}

export function buildCrab(far){
  const root=new T.Group(),anchors={aquatic:true,skin:27,eyes:[],teeth:[],legs:[],pincers:[]}
  const g={root,far,anchors,...segments(root,far)}
  carapace(root,far)
  for(const s of [1,-1]){face(g,s);legs(g,s);chela(g,s)}
  for(const z of [-4.6,0,4.6])
    g.pad([22.45,1.33,z],[z?2.54:3.26,1.65,2.3],olive,0,11)
  return aquaticModel(root,anchors,140,-14,[9,0,0],115,{name:'Shore crab shell',roughness:.43,grain:far?0:29})
}
