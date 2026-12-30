import * as T from 'three'
import { ease, grid, metres, mix, oval, profile, rgb, sweep, tau } from './sculpt.mjs'
import { faceSurface, socket } from './sockets.mjs'
import { aquaticModel, link, sheet, unroll } from './aquatic.mjs'

const {abs,cos,exp,max,sin,sqrt}=Math
const black=rgb(0x19191c),leather=rgb(0x3e3936),chin=rgb(0xdacdb6),silver=rgb(0xafa99d)
const shadow=rgb(0x343436),ash=rgb(0x666762),ochre=rgb(0x8e7c68)
const gauss=(x,y)=>exp(-x*x-y*y)
const form=[
  [-608,-18,0,0],[-598,-20,26,44],[-560,-17,53,70],[-495,-11,75,91],
  [-388,-8,105,117],[-278,-6,135,140],[-163,-7,160,163],[-28,-9,183,181],
  [89,-9,193,188],[204,-8,189,181],[292,-6,174,166],[371,1,153,151],
  [440,12,131,129],[497,25,114,112],[553,38,112,107],[599,48,119,112],
  [642,52,118,112],[681,52,113,105],[708,49,102,96],[730,41,86,83],
  [748,30,76,71],[764,24,67,69],[778,23,58,61],[789,24,47,45],
  [795,27,28,29],[796,30,0,0]
]
const aX=[-539,-246,97,429,573]
function bodyBind(p,i,ids,w){
  if(p.x>=aX[4]){link(ids,w,4,4,0);return}
  let j=0
  while(j<3&&p.x>aX[j+1])j++
  link(ids,w,j,j+1,(p.x-aX[j])/(aX[j+1]-aX[j]))
}

function hide(x,y,z,a,c){
  const n=sin(.047*x+.046*z)*sin(.054*y-.032*z)+.61*cos(.022*x+.047*y+.51*sin(.061*z))
  const grain=sin(.31*y+.23*x-.26*z)*sin(.48*z+.17*y)
  const belly=ease(.31,-.76,a+.099*n)
  c.copy(ash).lerp(ochre,.31+.19*n).lerp(silver,.32+.44*belly).lerp(chin,.68*belly**2)
  const area=(1-.84*belly)*ease(761,651,x)
  const fleck=sin(.099*x+.031*z+1.23*sin(.041*z))*cos(.135*y-.083*z+.64*sin(.077*x))
  c.lerp(shadow,area*.17*ease(.69,.94,abs(fleck)))
  c.lerp(shadow,.24*ease(.76,.97,abs(sin(.081*x+.066*z)*cos(.104*y+.033*x-.062*z)))*area)
  const eye=gauss((x-709)/44,(y-69)/32)
  const muzzle=ease(690,779,x)*ease(95,29,y)
  c.lerp(shadow,.79*eye).lerp(chin,.84*muzzle).lerp(silver,.27*ease(706,786,x))
  c.lerp(leather,.66*gauss((x-756)/52,(y+8)/7))
  c.lerp(ochre,.49*gauss(z/12,(y-17)/24)*ease(772,794,x))
  c.lerp(leather,.54*ease(.53,.98,abs(fleck))*muzzle*ease(18,50,abs(z)))
  c.lerp(leather,.72*gauss((x-774)/23,(y-57)/19)*ease(50,14,abs(z)))
  c.multiplyScalar(.95+.047*grain+.033*n)
}

function trunk(root,rows,cols){
  const c=rgb(0)
  const shape=sheet(root,rows,cols,(u,v,put)=>{
    const [x,y,h,w]=profile(form,u),a=-cos(tau*v),b=-sin(tau*v)
    let yy=y+h*a,z=w*b,xx=x
    const cheek=gauss((x-756)/40,(yy-23)/36)
    const hollow=gauss((x-709)/25,(yy-69)/21)
    const pad=gauss((x-789)/23,(abs(z)-33)/24)*gauss((yy-21)/32,0)
    // Tuck in the orbit, fill out the cheeks and split the upper lip.
    z+=b*(9.72*cheek-5.3*hollow+5.7*gauss((x-682)/32,(yy-96)/23))
    xx+=pad*13.4-5.2*gauss(z/7,(yy-19)/22)*ease(772,794,x)
    xx+=3.8*gauss((yy+25)/16,z/29)*ease(752,783,x)
    yy+=3.8*pad-3.1*gauss((x-767)/24,(yy+17)/13)
    const shoulder=gauss((x-245)/115,(yy+53)/92)
    z+=b*12*shoulder
    hide(xx,yy,z,a,c)
    put(xx,yy,z,c)
  },bodyBind)
  return shape.geometry
}

function head(root,far,body,anchors){
  const side=faceSurface(body,498),front=faceSurface(body,-115,Math.PI/2)
  const c=rgb(0)
  const skin=(x,y,z,rx,ry,rz,hue,n=10)=>{oval(root,[x,y,z],[rx,ry,rz],hue,n).userData.bone=4}
  const nose=(y,z)=>front(-z,y)
  const ridge=(y,z)=>sqrt(max(0,1-((y-44)/18.6)**2-(z/35.6)**2))*10.8
  const bump=(y,z)=>nose(y,z)+ridge(y,z)
  anchors.nose=metres([806,44,0])
  sheet(root,far?3:12,far?14:40,(u,v,put)=>{
    const y=44+18.6*u*cos(tau*v),z=35.6*u*sin(tau*v)
    put(bump(y,z)-1.44*u**8,y,z,c.copy(leather).lerp(black,.43+.28*cos(tau*v)),1,
      .88+.16*sin(41*u+91*v))
  },4,{wrap:true,flip:true})
  for(const s of [-1,1]){
    const x=711,y=67,r=19.8
    anchors.eyes.push(metres([x,y,s*89]))
    socket(root,{x,y,r,sign:s,id:s<0?7:8,far,surface:side,iris:0x392c22,round:.89,
      fur:0x645e55,slant:-.054,eyelids:true,blendRim:true})
    // V-shaped nostrils close under water. The outer fold follows the
    // curvature of the nose rather than a flat mark across its front.
    const line=[]
    for(let i=0;i<13;i++){
      const u=i/12,yy=33.1+22.4*u,z=s*(6.3+13.8*u-.85*sin(Math.PI*u))
      line.push([bump(yy,z)-.13,yy,z,.63+1.94*sin(Math.PI*u)**.67])
    }
    sweep(root,line,far?4:14,far?4:6,0x101013).mesh.userData.bone=4
    if(far)continue
    skin(611,56,s*side(611,56),3.51,4.45,1.34,0x4c4640)
    // A continuous mouth line wraps from the cheek under the lip.
    const mouth=[]
    for(let j=0;j<=27;j++){
      const u=j/27,xx=715+65*u,yy=-16.1+7.61*sin(u*Math.PI*.71)+.24*u
      const zz=side(xx,yy)
      mouth.push([xx,yy,s*zz,.58+1.44*ease(0,.27,u)])
    }
    for(let i=1;i<=16;i++){
      const u=i/16,z=mouth[27][2]*(1-u),y=mouth[27][1]+3.78*u**2
      mouth.push([nose(y,z),y,z,2.03])
    }
    sweep(root,mouth,46,6,0x493934).mesh.userData.bone=4
    if(s>0){
      const bridge=Array.from({length:11},(_,i)=>{
        const yy=mix(-6,27,i/10)
        return [nose(yy,0),yy,0,1.66+.48*cos(.31*i)]
      })
      sweep(root,bridge,15,5,0x705e50).mesh.userData.bone=4
    }
    // Short, waved whiskers are set into dark follicles in offset rows.
    for(let row=0;row<4;row++)for(let j=0;j<6;j++){
      const u=j/5,yy=1.6+7.61*row+1.56*sin(j*13+row*.74)
      const xx=743+37*u+row*1.72,zz=side(xx,yy)
      const length=(64+46*u+6*row)*(1+.19*sin(11*j+row*3.17))
      skin(xx,yy,s*zz,1.65,1.35,1.45,0x514133,6)
      const path=Array.from({length:6},(_,k)=>{
        const t=k/5
        return [xx+length*t*(.16+.31*u-.73*t),yy+length*t*(row*.129-.178-.178*u-.112*t+.089*sin(6.11*j+5.23*row)),
          s*(zz-.76+length*t*(.939-.162*t)),.76*(1-.91*t)]
      })
      sweep(root,path,10,4,(u)=>c.copy(ochre).lerp(chin,ease(.04,.65,u))).mesh.userData.bone=4
    }
    for(let j=0;j<3;j++){
      const xx=685+j*6,yy=114+j*2,z=side(xx,yy)
      sweep(root,[[xx,yy,s*(z-.7),.87],[xx-9,yy+12,s*(z+8),.51],[xx-32,yy+24-j*2,s*(z+17),.07]],
        7,4,0xc0ad8e).mesh.userData.bone=4
    }
  }
}

function flippers(root,far,s,anchors){
  const j=s>0?0:1,c=rgb(0)
  // Narrow foreflippers trail against the ribs. The five claw tips stay
  // on the distal edge as the shoulder spreads to control the turn.
  const at=[287,-49,s*157]
  anchors.fore.push(metres(at))
  function front(u,t,h){
    const [x,y,z,w,r]=profile([[304,-49,137,19,18],[260,-66,164,45,28],[212,-80,185,51,24],
      [151,-98,204,49,17],[99,-113,221,47,10],[57,-122,231,39,2]],u)
    const ray=cos((t+1)*Math.PI*5)
    const end=ease(.79,1,u)
    return [x+end*(29*t*t+6*t+3.46*ray),y+w*t,z*s+s*(r+1.36*ray*end)*h*ease(1,.93,u)]
  }
  grid(root,far?8:33,far?8:32,(u,v,put)=>{
    const t=cos(tau*v),h=sin(tau*v)
    c.copy(ash).lerp(shadow,.54*u).lerp(silver,.43*ease(.3,-.93,t))
    put(...front(u,t,h),c,1+.12*sin(23*u+42*v)-.33*ease(.35,1,u)*max(0,cos((t+1)*Math.PI*5)))
  },s>0).mesh.userData.bone=5+j
  if(!far)for(let digit=0;digit<5;digit++){
    const t=-.8+.4*digit,[x,y,z]=front(1,t,0)
    sweep(root,[[x+6,y+.37,z,3.83],[x-11,y-1.6,z+s*2.7,2.62],[x-22,y-4,z+s*1.6,.41]],
      8,6,0x443c32).mesh.userData.bone=5+j
  }
  // Opposed hind paddles spread in the vertical plane. The first and
  // fifth digits extend beyond the web between the shorter middle toes.
  const ankle=[-550,-14,s*38]
  anchors.hind.push(metres(ankle))
  function blade(u,t,h){
    const width=31+79*ease(.05,.94,u),rib=cos(t*Math.PI*4.43)
    const web=3.39*ease(.28,.92,u)*rib,outer=ease(.49,.86,abs(t))
    return [-522-u*(231+36*outer+6.9*rib-6*ease(.93,1,abs(t))),-14+width*t,
      s*(36+23*u+7*u*t+h*(29*(1-u)**1.39+4.4+web)*ease(1,.927,u))]
  }
  const bind=(p,i,ids,w)=>link(ids,w,9+j,11+j,ease(-581,-699,p.x))
  grid(root,far?9:35,far?10:48,(u,v,put)=>{
    const t=cos(tau*v),h=sin(tau*v),vein=cos(t*Math.PI*4.43)
    const p=blade(u,t,h)
    c.copy(ash).lerp(shadow,.28+.56*u).lerp(ochre,.21*abs(t))
    put(...p,c,1+.33*vein*ease(.26,.86,u)+.089*sin(t*19+u*47))
  },s>0).mesh.userData.bind=bind
  anchors.tips.push(metres(blade(1,.9,0)))
  if(!far)for(let digit=0;digit<5;digit++){
    const t=-.94+.47*digit,[x,y,z]=blade(1,t,0)
    sweep(root,[[x+8,y,z,3.38],[x-6,y+1.7*t,z+1.2*s,2.44],[x-14,y+3*t,z,.34]],
      7,5,0x423930).mesh.userData.bind=bind
  }
}

export function buildSeal(far=false){
  const root=new T.Group()
  const anchors={aquatic:true,skin:13,eyes:[],head:[.641,.052,0],headBone:4,
    spine:aX.map(v=>v*.001),fore:[],hind:[],tips:[]}
  const rows=far?39:256,cols=far?18:108
  const geometry=trunk(root,rows,cols),flank=unroll(geometry,rows,cols,x=>(x+610)/1420)
  head(root,far,geometry,anchors)
  for(const s of [1,-1])flippers(root,far,s,anchors)
  oval(root,[-566,-11,0],[79,21,24],0x70695e,far?7:15,[0,0,.06]).userData.bone=0
  return aquaticModel(root,anchors,1600,-203,[64,4,0],1265,{name:'Wet seal coat',roughness:.43,flank})
}
