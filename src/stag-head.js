import {Triangle} from 'three'
import {clamp,smooth,TAU} from './frame.js'
import {vec,bell,section,mix,blend} from './stag-shape.js'
import {skull,face,eye,eyeAxis,ear,earAxis,HEAD,EAR,EYE,LID,JAW} from './stag-skeleton.js'

const {sin,cos,abs,min,max,sqrt,acos,PI,pow}=Math

// Dental axis, lower jaw, bridge and half width. Extra stations describe
// the orbit, the change in slope at the nasals and the overhanging pad.
const profile=[
  [-.048,-.017,-.015,.002],[-.039,-.061,.026,.043],[-.012,-.103,.064,.069],
  [.021,-.131,.086,.084],[.063,-.149,.1,.093],[.097,-.15,.101,.091],
  [.124,-.146,.092,.088],[.149,-.138,.084,.093],[.171,-.13,.074,.088],
  [.19,-.118,.063,.078],[.212,-.105,.055,.069],[.236,-.094,.049,.061],
  [.263,-.087,.046,.054],[.293,-.083,.044,.049],[.324,-.08,.042,.047],
  [.35,-.081,.039,.049],[.372,-.082,.037,.052],[.389,-.077,.036,.054],
  [.401,-.067,.033,.052],[.41,-.05,.029,.047],[.416,-.033,.022,.038],
  [.424,-.026,.013,.024],[.427,-.012,-.009,.002]
]
export const mouth=x=>-.056+.012*smooth(.278,.407,x)-.0025*bell((x-.321)/.029,0)

function width([x,lo,hi,r],y) {
  const h=clamp(2*(y-lo)/(hi-lo)-1,-1,1)
  const orbit=bell((x-.15)/.023,(y-.021)/.013)
  const rim=bell((Math.hypot((x-.147)/.036,(y-.02)/.026)-1)/.56,0)
  const brow=bell((x-.146)/.041,(y-.048)/.014)
  const cheek=bell((x-.091)/.044,(y+.077)/.051)
  const hollow=bell((x-.226)/.046,(y+.006)/.024)
  const ridge=bell((x-.201)/.052,(y+.036+.33*(x-.2))/.013)
  const gland=bell((x-.191)/.016,(y-.009+.54*(x-.191))/.007)
  const nose=bell((x-.402)/.014,(y-.003-.21*(x-.402))/.009)
  const groove=bell((x-.353)/.083,(y-mouth(x))/.0036)*smooth(.411,.401,x)
  const w=r*(1+.033*h)+.012*cheek+.013*brow-.007*orbit+.008*rim-.006*hollow+.007*ridge
    -.006*gland-.015*nose-.006*groove-.005*bell((x-.333)/.085,(y+.061)/.016)
  return max(.0001,w)*pow(max(0,1-h*h),.406)
}

function faceAt(x,y,s,extra=0) {
  let i=0
  while(i<profile.length-2&&profile[i+1][0]<x)i++
  const t=(x-profile[i][0])/(profile[i+1][0]-profile[i][0])
  const z=width(section(profile,(i+t)/(profile.length-1)),y)
  return face(x,y,s*(z+extra))
}

function cranium(g) {
  g.mark('face')
  const rows=g.count(63,35,20),sides=g.count(26,16,9)
  let last
  for(let i=0;i<=rows;i++){
    const row=section(profile,i/rows),[x,lo,hi]=row,ring=[]
    const line=acos(clamp(2*(mouth(x)-lo)/(hi-lo)-1,-.95,.95))
    const seam=Math.round(.65*sides),soft=smooth(.213,.282,x)*smooth(.42,.405,x)
    for(let j=0;j<2*sides;j++){
      const s=j<sides?1:-1,k=min(j,2*sides-j)
      // One shared line of vertices closes the lips. The jaw moves below
      // this seal, including when the throat draws in a mouthful of water.
      const u=k<seam?(seam-k)/seam:(k-seam)/(sides-seam)
      const compressed=(k<seam?-line:PI-line)*pow(u,1.38)
      const a=mix(k*PI/sides,line+compressed,soft)
      const y=mix(lo,hi,.5+.5*cos(a)),z=s*width(row,y)
      const w=smooth(-.004,-.043,y-mouth(x))*smooth(.031,.158,x)*smooth(.418,.398,x)
      const cleft=.0047*smooth(.398,.426,x)*bell(z/.005,(y+.015)/.026)
      ring.push(g.vertex(face(x-cleft,y,z),blend(HEAD,JAW,w)))
    }
    if(last)g.bridge(last,ring)
    if(i===0||i===rows)g.cap(ring,face(x,(hi+lo)/2),HEAD,!i)
    last=ring
  }
}

function muzzle(g,s){
  // A folded wing surrounds the recessed, oblique nostril. Continue
  // the inside of the opening underneath the pad so it holds in profile.
  const n=g.count(26,16,9),rings=g.count(7,4,2)
  let last
  for(let i=0;i<=rings;i++){
    g.mark(i/rings>.52?'nostril':'wing')
    const [r,h]=section([[1.33,-.003],[1.14,.001],[1,.0038],[.87,.004],[.74,.0006],[.51,-.002],[.11,-.004]],i/rings)
    const ring=[]
    for(let j=0;j<n;j++){
      const a=j*TAU/n,x=.402+.0136*r*cos(a)
      const y=.003+.0099*r*sin(a)*(1+.15*cos(a))+.21*(x-.402)+.0016*cos(2*a)
      const p=faceAt(x,y,s,h)
      p.x+=.0012*r*max(0,cos(a))
      ring.push(g.vertex(p,HEAD))
    }
    if(last)g.bridge(last,ring,s<0)
    if(i===rings)g.cap(ring,faceAt(.402,.003,s,-.005),HEAD,s<0)
    last=ring
  }
  g.mark('gland')
  let prev
  const segments=g.count(11,7,4)
  for(let i=0;i<=segments;i++) {
    const t=i/segments,x=.174+.033*t,y=.0165-.018*t-.002*sin(t*PI)
    const w=.00028+.004*sin(PI*t)**1.4
    const row=[]
    for(let k=-2;k<=2;k++){
      g.mark(abs(k)<2?'gland':'lid')
      const h=.00285-.00151*k*k-.00065*t
      row.push(g.vertex(faceAt(x,y+w*.5*k,s,h),HEAD))
    }
    if(prev)g.bridge(prev,row,s>0,false)
    prev=row
  }
  if(g.level===2)return
  g.mark('whisker')
  const count=g.count(21,8)
  for(let i=0;i<count;i++){
    const x=.33+.059*(.5+.5*sin(25.64*i+3*s)),y=-.035+.014*cos(5.5*i)
    const p=faceAt(x,y,s,-.001),w=.00023+.00009*sin(17*i)
    const f=.5+.4*cos(41*i+s)
    const v=p.clone().add(vec(.013*sin(i*13.4),-.005-.015*f,s*(.009+.017*f)))
    g.tube([[...p.toArray(),w],[...v.toArray(),.000075]],g.count(2,1),3,HEAD,(q,t)=>{
      q.x+=.002*sin(PI*t)
      q.z+=s*.003*sin(PI*t)
    })
  }
}

function orbit(g,i) {
  const s=i?1:-1,c=eye(s),u=eyeAxis(s)
  const n=vec(.29,.054,s*.953).projectOnPlane(u).normalize()
  const v=vec().crossVectors(n,u).multiplyScalar(s)
  const at=(x,y,z)=>c.clone().addScaledVector(u,x).addScaledVector(v,y).addScaledVector(n,z)
  const radius=.026,steps=g.count(28,16,9)
  // Concentric sections on a corneal dome. The pupil is elongated in
  // the local horizon, independently of the direction of the snout.
  let last
  const iris=[[.0258,.0258],[.023,.023],[.019,.019],[.016,.016],[.014,.014],[.012,.011],
    [.0116,.007],[.011,.0037],[.0107,.0034],[.007,.0022]]
  for(let k=0;k<iris.length;k++){
    if(g.level===2&&[1,3,5,6,9].includes(k))continue
    const [a,b]=iris[k],ring=[]
    g.mark(k<4?'sclera':k<8?'iris':'pupil')
    for(let j=0;j<steps;j++){
      const d=j*TAU/steps,x=a*cos(d),y=b*sin(d)
      ring.push(g.vertex(at(x,y,sqrt(radius*radius-x*x-y*y)),EYE+i))
    }
    if(last)g.bridge(last,ring,s<0)
    last=ring
  }
  g.cap(last,at(0,0,radius),EYE+i,s<0)
  const rows=g.count(9,5,3),cols=g.count(28,16,8),inverse=skull.clone().invert()
  for(const sign of [-1,1]){
    const bone=LID+2*i+(sign<0?1:0)
    let prev
    for(let k=0;k<=rows;k++){
      const ring=[],t=k/rows
      g.mark(t<.19?'rim':'lid')
      for(let j=0;j<=cols;j++){
        const a=2*j/cols-1,x=.0249*a
        const height=sqrt(.02675**2-x*x),open=sign>0?.399:-.339
        const theta=open*(1-.64*a**4)-.131*a+sign*.71*t
        const y=height*sin(theta),z=height*cos(theta)+.0015*sin(PI*t)
        const p=at(x,y,z)
        // Blend the lid back onto the bony orbital margin.
        const q=at(.042*a,sign*(.012+.023*sqrt(1-a*a)),.011).applyMatrix4(inverse)
        p.lerp(faceAt(q.x,q.y,s,-.0045),smooth(.04,1,t))
        if(t>.18)g.margins.push([g.pos.length/3,smooth(.145,.425,t)])
        ring.push(g.vertex(p,blend(bone,HEAD,smooth(.15,.82,t))))
      }
      if(prev)g.bridge(prev,ring,sign*s<0,false)
      prev=ring
    }
    if(sign>0&&g.level<2){
      g.mark('lash')
      const count=g.count(19,9)
      for(let j=0;j<count;j++){
        const a=j/count*1.77-.91,x=.0249*a,theta=.399*(1-.64*a**4)-.131*a
        const r=sqrt(.02675**2-x*x)
        const p=at(x,r*sin(theta),r*cos(theta))
        const b=g.vertex(p.clone().addScaledVector(u,-.00065),bone)
        g.vertex(p.clone().addScaledVector(u,.00065),bone)
        g.vertex(p.addScaledVector(n,.007+.003*cos(15*j)).addScaledVector(v,.004+.002*sin(j*7)).addScaledVector(u,-.004),bone)
        g.tri(b,b+1,b+2,s<0)
      }
    }
  }
  g.mark('glint')
  g.tube([[...at(.004,.004,.0251).toArray(),.0012],
    [...at(.004,.004,.02565).toArray(),.00108]],1,g.count(9,6,4),EYE+i)
}

// A curled leaf with a rolled rim. Both sides share the edge and the
// inner surface is concave, including at the shadowed base of the ear.
function pinna(g,i) {
  const s=i?1:-1,p=ear(s)
  const axis=earAxis(s)
  const front=vec(.86,.11,s*.445).projectOnPlane(axis).normalize()
  const across=vec().crossVectors(axis,front).normalize()
  const steps=g.count(19,12,7),n=g.count(22,14,8)
  const shape=[[0,.019,.016,0],[.025,.027,.02,-.003],[.066,.042,.029,-.004],
    [.116,.046,.03,-.005],[.163,.031,.022,-.005],[.188,.013,.012,.002],[.198,.001,.002,.006]]
  let last
  for(let k=0;k<=steps;k++){
    const [x,w,h,b]=section(shape,k/steps),ring=[]
    const center=p.clone().addScaledVector(axis,x).addScaledVector(front,b)
    for(let j=0;j<n;j++){
      const a=j*TAU/n,y=cos(a),v=sin(a)
      const inner=pow(max(0,y),1.6)*smooth(.002,.063,x)*smooth(.198,.146,x)
      const curl=h*(y-1.6*inner+.3*v*v)
      const q=center.clone().addScaledVector(front,curl).addScaledVector(across,v*w)
      g.ear[g.pos.length/3]=[k/steps,y,v]
      g.mark(y>.14?'earInside':'ear')
      ring.push(g.vertex(q,EAR+i))
    }
    if(last)g.bridge(last,ring)
    if(!k||k===steps)g.cap(ring,center,EAR+i,!k)
    last=ring
  }
}

// Beam and three crown points measured outwards from the burr. Build in
// the upright frame, with shorter branches and a more open cup on the left.
export function rack(s) {
  const root=face(.056,.118,.053*s)
  const line=rows=>rows.map(([x,y,z,r])=>{
    const f=s<0?.95:1
    return [root.x+x*(s<0?.958:1)+.016*s*y,root.y+y*f,root.z+s*z*(s<0?1.063:1),r]
  })
  return [
    line([[0,-.02,0,.03],[-.008,.033,.012,.031],[-.026,.093,.047,.025],
      [-.067,.151,.093,.024],[-.142,.208,.151,.022],[-.215,.264,.216,.021],
      [-.273,.322,.269,.023],[-.316,.381,.302,.019],[-.349,.462,.32,.018],
      [-.372,.535,.319,.021],[-.398,.593,.308,.018],[-.452,.642,.31,.014],
      [-.497,.704,.292,.008],[-.519,.774,.267,.0015]]),
    line([[-.006,.033,.013,.024],[.054,.031,.015,.021],[.129,.042,.017,.016],
      [.19,.081,.013,.011],[.222+.014*s,.141,.003,.0014]]),
    line([[-.067,.151,.093,.019],[-.021,.16,.104,.015],[.033,.19,.107,.012],[.074,.251+.014*s,.098,.0013]]),
    line([[-.271,.322,.267,.022],[-.19,.331,.277,.019],[-.108,.353,.27,.014],
      [-.047,.397,.244,.009],[-.015,.466-.018*s,.217,.0014]]),
    line([[-.369,.526,.32,.019],[-.327,.574,.322,.016],[-.283,.638,.298,.012],
      [-.256,.72+.018*s,.256,.0014]]),
    line([[-.395,.583,.311,.017],[-.406,.635,.252,.014],[-.406,.686,.198,.009],[-.384,.737,.164+.014*s,.0014]])
  ]
}
function antlers(g,s){
  const root=face(.056,.118,.053*s)
  g.mark('pedicle')
  g.tube([[...face(.059,.024,.033*s).toArray(),.043],[...face(.059,.055,.04*s).toArray(),.042],
    [...face(.058,.083,.047*s).toArray(),.034],[...root.toArray(),.031]],g.count(9,5,3),g.count(18,12,7),HEAD,
    (_,t)=>g.margins.push([g.pos.length/3,smooth(.98,.48,t)]))
  g.mark('burr')
  g.tube([[-.012,.031],[-.005,.041],[.005,.043],[.011,.034],[.019,.03]].map(([h,r])=>
    [root.x-.15*h,root.y+h,root.z+.34*h*s,r]),g.count(8,5,2),g.count(32,18,8),HEAD,(p,t,a,row)=>{
      const f=1+.079*sin(13*a+t*3)+.043*sin(7*a-4*t)
      p.sub(vec().fromArray(row)).multiplyScalar(f).add(vec().fromArray(row))
    })
  const paths=rack(s),pearls=[]
  for(let i=0;i<paths.length;i++){
    g.mark(i?'tine':'beam')
    if(i)paths[i][0][3]*=.72
    const rows=i?g.count(18,10,5):g.count(55,30,15),n=i?g.count(12,8,5):g.count(19,12,7)
    g.tube(paths[i],rows,n,HEAD,(p,t,a,row)=>{
      const height=(.034*sin(a*7+t*16)+.025*sin(4*a-6*t)+.019*sin(11*a+32*t))*smooth(.934,.4,t)
      const center=vec().fromArray(row)
      p.sub(center).multiplyScalar(1+height).add(center)
      const progress=i?t:t*1.04
      g.antler[g.pos.length/3]=[progress,a,row[3]]
      if(i||g.level===2||t<.071||t>.67)return
      const noise=sin(a*17.112+t*917+s*3.1)*143.475
      const grain=noise-Math.floor(noise)
      if(grain>(g.level?.815:.678))pearls.push([p.clone(),center,grain])
    })
  }
  g.mark('pearl')
  for(const [p,center,noise] of pearls){
    const axis=p.clone().sub(center).normalize(),u=vec(0,1,0).projectOnPlane(axis).normalize()
    const v=vec().crossVectors(axis,u),ring=[],size=.0019+.0017*noise
    p.addScaledVector(u,.004*sin(noise*316)).addScaledVector(v,.002*cos(noise*87))
    for(let i=0;i<6;i++){
      const a=i*TAU/6
      ring.push(g.vertex(p.clone().addScaledVector(axis,-.0012).addScaledVector(u,size*cos(a)*1.62)
        .addScaledVector(v,size*sin(a)),HEAD))
    }
    g.cap(ring,p.addScaledVector(axis,size*.7),HEAD,false)
  }
}

export function buildHead(g) {
  cranium(g)
  for(let i=0;i<2;i++){
    const s=i?1:-1
    muzzle(g,s)
    orbit(g,i)
    pinna(g,i)
    antlers(g,s)
  }
}

// Project lid margins and the flared bases of the pedicles onto the
// actual cheek and forehead triangles. Match the interpolated skin at
// the join while leaving the wet rim and moving edge free to blink.
export function blendFace(g,geo) {
  const {normal,position,color}=geo.attributes
  const part=g.regions.findIndex(region=>region.name==='face')
  const start=g.regions[part].start,end=g.regions[part+1].start
  const index=geo.index.array,first=index.findIndex(i=>i>=start)
  const tri=new Triangle(),p=vec(),near=vec(),weights=vec(),tmp=vec(),result=vec()
  for(const [i,amount] of g.margins){
    if(!amount)continue
    p.fromBufferAttribute(position,i)
    let best=.018**2,at=-1
    for(let k=first;k<index.length&&index[k]<end;k+=3){
      tri.a.fromBufferAttribute(position,index[k])
      if(tri.a.distanceToSquared(p)>.057**2)continue
      tri.b.fromBufferAttribute(position,index[k+1])
      tri.c.fromBufferAttribute(position,index[k+2])
      tri.closestPointToPoint(p,near)
      const d=near.distanceToSquared(p)
      if(d<best&&tri.getBarycoord(near,weights)){best=d;at=k;result.copy(weights)}
    }
    if(at<0)continue
    const f=amount*smooth(.018,.003,sqrt(best))
    for(const attr of [normal,color]){
      near.fromBufferAttribute(attr,i).multiplyScalar(1-f)
      for(let j=0;j<3;j++)near.addScaledVector(tmp.fromBufferAttribute(attr,index[at+j]),f*result.getComponent(j))
      if(attr===normal)near.normalize()
      attr.setXYZ(i,near.x,near.y,near.z)
    }
  }
}
