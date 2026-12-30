import * as T from 'three'
import { ease, metres, mix, oval, rgb, tau } from './sculpt.mjs'
import { aquaticModel, link, sheet } from './aquatic.mjs'
import { buildCrab } from './shore-crab.mjs'
import { buildStarfish } from './starfish.mjs'
import { buildSeal } from './harbour-seal.mjs'

const {abs,cos,floor,max,min,sin,sqrt}=Math

function jelly(far){
  const root=new T.Group(),r=94,segments=7,arms=[]
  const anchors={aquatic:true,skin:27,bell:[],arms,gonads:[],margin:[],radius:r*.001}
  const ice=rgb(0xdaf8ff),lilac=rgb(0xb8a0f4),pale=rgb(0xffe6da),rose=rgb(0xda729c),c=rgb(0)
  const rows=far?7:28,cols=far?32:192
  function dome(t,a,inner=false) {
    const fringe=ease(.66,1,t),theta=t*Math.PI*.5
    const lobe=fringe*(1+cos(8*a))
    const radius=r*sin(theta)*(1-.012*lobe-.004*fringe*sin(64*a))
    const y=43*cos(theta)-1+lobe*2.35-(inner?6.7*(1-t*t):0)+.59*fringe*sin(48*a)
    return [radius*cos(a),y,radius*sin(a)]
  }
  for(let i=0;i<=segments;i++)anchors.bell.push(metres(dome(i/segments,0)))
  function along(t,ids,w){
    const u=t*segments,j=min(segments-1,floor(u))
    link(ids,w,j,j+1,u-j)
  }
  const rings=(count,cols)=>(p,i,ids,w)=>along(floor(i/cols)/count,ids,w)
  // Four incomplete rings on the stomach wall, opening towards the mouth.
  // Their upper surfaces sit in the mesoglea between the two bell skins.
  for(let j=0;j<4;j++){
    const angle=(j+.5)*tau/4
    function organ(u,v){
      const theta=(u-.5)*5.11,cross=v*tau
      const w=(.34+.66*sin(Math.PI*u)**.44)*(3.53+.47*cos(21*theta))*sqrt(ease(0,.034,min(u,1-u)))
      const x=27.6+(13.1+w*cos(cross))*cos(theta),z=(14.5+w*cos(cross)+.86*sin(2*theta))*sin(theta)
      const thetaBell=Math.asin(sqrt(x*x+z*z)/r)
      const y=43*cos(thetaBell)-6+w*.74*sin(cross)
      return [cos(angle)*x-sin(angle)*z,y,sin(angle)*x+cos(angle)*z]
    }
    sheet(root,far?10:78,far?4:10,(u,v,put)=>{
      const fold=cos(107*u+sin(11*u+v*tau))
      c.copy(rose).lerp(pale,.23+.17*cos(tau*v)+.094*fold).lerp(lilac,.17*sin(Math.PI*u))
      put(...organ(u,v),c,.68+.093*fold,.94+.17*fold)
    },(p,i,ids,w)=>along(Math.asin(Math.hypot(p.x,p.z)/r)*2/Math.PI,ids,w),{wrap:true})
    anchors.gonads.push(metres(organ(.5,0)))
  }
  // Oral arms start in the centre of the subumbrella. Each is a folded
  // ribbon with a thick central ridge and independently delayed tip.
  const mouth=oval(root,[0,34.2,0],[15.2,5.7,15.2],0xefe1fb,far?8:18)
  mouth.material.opacity=.41;mouth.userData.bone=0
  for(let j=0;j<4;j++){
    const angle=j*tau/4+.21
    const rows=far?8:72,cols=far?3:16
    function oral(u,v){
      const along=9+u*24+5.73*sin(5.1*u+.64*j)*u
      const a=angle+.41*u+.23*sin(4*u+j)*u
      const scallop=sin(38*u+1.9*j+2.7*v)+.43*sin(92*u+2.1*j+3.1*v)
      const size=(5.1+10.3*sin(Math.PI*u)**.63)*(1-.21*u)*(1-.82*ease(.83,1,u))
      const z=size*v*(1+.19*scallop),x=along+size*(.32*cos(v*5.7+u*4.4)+.22*scallop*abs(v))
      const y=36.1-(95+8*sin(j*3.1+.3))*u+size*.24*sin(35*u+v*2)*abs(v)*ease(0,.14,u)
      return [x*cos(a)-z*sin(a),y,x*sin(a)+z*cos(a)]
    }
    arms.push(metres(oral(0,0)))
    sheet(root,rows,cols,(u,v,put)=>{
      const off=abs(2*v-1)
      c.copy(ice).lerp(lilac,.32+.33*off).lerp(pale,.66*ease(.66,1,off))
      put(...oral(u,v*2-1),c,.28+.36*ease(.69,1,off)+.32*ease(.23,0,off),.98+.11*cos(81*u+v*6))
    },(p,i,ids,w)=>{
      const u=floor(i/(cols+1))/rows*4,k=min(3,floor(u)),a=11+4*j+k
      link(ids,w,k?a-1:0,a,u-k)
    })
  }
  // Short marginal tentacles emerge from the scalloped lip.
  const tentacles=cols
  for(let j=0;j<tentacles;j++){
    const a=tau*j/tentacles,p=dome(1,a)
    if(j%(tentacles/8)===0)anchors.margin.push(metres(dome(1,floor(j*8/tentacles)*tau/8)))
    const rows=far?2:8
    sheet(root,rows,1,(u,v,put)=>{
      const w=(v-.5)*(far?1.79:.82)*(1-.79*u)
      const drift=(2.9*sin(a*13+3.1*u)-4*u)*u,side=u*2.79*cos(a*7+6*u)+w
      put(p[0]+cos(a)*drift-sin(a)*side,p[1]-(18+8*cos(21*a)+4*sin(11*a))*u,
        p[2]+sin(a)*drift+cos(a)*side,ice,.65-.38*u)
    },(p,i,ids,w)=>{
      const u=floor(i/2)/rows*3,k=min(2,floor(u))
      link(ids,w,7+k,8+k,u-k)
    })
  }
  // Sixteen radial canals. Alternate trunks divide towards the edge.
  function canal(angle,start,offset,width=1){
    const rows=far?4:20
    const at=u=>angle+u*offset+.016*sin(10*u+angle*5)*sin(Math.PI*u)
    sheet(root,rows,1,(u,v,put)=>{
      const t=mix(start,.96,u),a=at(u)
      const q=dome(t,a,true),w=(v-.5)*(far?1.41:1.29*width)*(1-.54*t)
      put(q[0]-sin(a)*w,q[1]+.24,q[2]+cos(a)*w,ice,.53-.17*t)
    },(p,i,ids,w)=>along(mix(start,.96,floor(i/2)/rows),ids,w))
    return at
  }
  for(let i=0;i<16;i++){
    const trunk=canal(tau*i/16,.066,0)
    if(!far&&!(i%2))for(const s of [-1,1]){
      const fork=mix(.066,.96,.3)
      const branch=canal(trunk(.3),fork,.217*s,.88)
      canal(branch(.4),mix(fork,.96,.4),.222*s,.68)
      canal(branch(.55),mix(fork,.96,.55),-.044*s,.63)
    }
  }
  if(!far)sheet(root,1,cols,(u,v,put)=>{
    const q=dome(.96,v*tau,true)
    put(q[0],q[1]+1.04*u-.28,q[2],ice,.52)
  },(p,i,ids,w)=>along(.96,ids,w),{wrap:true})
  for(const inner of [true,false]){
    if(far&&inner)continue
    sheet(root,rows,cols,(u,v,put)=>{
      const band=ease(.83,.966,u)*(1-.43*ease(.973,1,u))
      const seam=.5+.5*cos(64*tau*v)
      const alpha=inner?.083+band*.24:.133+.063*u+.055*seam+band*.38
      c.copy(ice).lerp(lilac,.14+.39*band+.16*cos(8*tau*v)*u)
      put(...dome(u,v*tau,inner),c,alpha)
    },rings(rows,cols),{wrap:true,flip:inner})
  }
  return aquaticModel(root,anchors,2*r,-68,[0,-6,0],161,{name:'Translucent bell',roughness:.27,transparent:true})
}

export function buildCoast(key,far=false){
  if(key==='moon-jellyfish')return jelly(far)
  if(key==='shore-crab')return buildCrab(far)
  if(key==='common-starfish')return buildStarfish(far)
  if(key==='harbour-seal')return buildSeal(far)
  throw new RangeError('Unknown coastal animal '+key)
}
