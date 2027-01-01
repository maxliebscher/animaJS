import {Triangle} from 'three'
import {antlers} from './stag-rack.js'
import {clamp,smooth,TAU} from './frame.js'
import {vec,bell,section,mix,blend} from './stag-shape.js'
import {skull,face,eye,eyeFrame,ear,earAxis,HEAD,EAR,EYE,IRIS,LID,JAW} from './stag-skeleton.js'

const {sin,cos,abs,min,max,sqrt,acos,PI,pow}=Math
const inverse=skull.clone().invert()

// Dental axis, lower jaw, bridge and half width. Extra stations describe
// the orbit, the change in slope at the nasals and the overhanging pad.
const profile=[
  [-.054,-.02,-.018,.002],[-.041,-.06,.023,.043],[-.017,-.106,.063,.064],
  [.012,-.139,.085,.076],[.038,-.155,.103,.08],[.067,-.155,.113,.083],
  [.097,-.149,.106,.084],[.124,-.141,.095,.086],[.149,-.134,.084,.093],
  [.171,-.127,.075,.088],[.19,-.119,.067,.078],[.212,-.111,.061,.068],
  [.236,-.102,.058,.06],[.263,-.094,.056,.055],[.293,-.087,.055,.049],
  [.316,-.084,.055,.047],[.34,-.084,.051,.047],[.361,-.088,.045,.05],
  [.378,-.089,.036,.053],[.391,-.081,.032,.056],[.401,-.067,.0314,.056],
  [.411,-.05,.03,.053],[.419,-.042,.026,.045],
  [.424,-.033,.017,.029],[.427,-.012,-.009,.002]
]
export const mouth=x=>-.059+.012*smooth(.276,.406,x)-.002*bell((x-.337)/.032,0)
export const eyeRadius=({x,y})=>Math.hypot((x-.15)/.033,(y-.021+.087*(x-.15))/.021)
const jawWeight=(x,y)=>smooth(-.004,-.043,y-mouth(x))*smooth(.031,.158,x)*smooth(.418,.398,x)

function width([x,lo,hi,r],y) {
  const h=clamp(2*(y-lo)/(hi-lo)-1,-1,1)
  const orbit=bell((x-.15)/.023,(y-.021)/.013)
  const rim=bell((Math.hypot((x-.147)/.036,(y-.02)/.026)-1)/.56,0)
  const brow=bell((x-.146)/.041,(y-.048)/.014)
  // Flat masseter with a hard lower turn. The arch under the orbit
  // continues into the taper of the maxilla above the mouth.
  const jaw=smooth(-.015,.047,x)*smooth(.203,.115,x)
  const cheek=bell((x-.074-.26*(y+.072))/.052,(y+.068)/.055)
  const angle=bell((x-.063)/.078,(h+.711)/.153)
  const temple=bell((x-.084)/.039,(y-.033)/.042)
  const arch=y+.021+.152*(x-.151)+1.08*(x-.167)**2
  const hollow=bell((x-.217)/.052,(arch-.019)/.022)
  const ridge=bell((x-.181)/.089,arch/.018)
  const flat=bell((x-.262)/.086,(y-.011)/.029)
  const nasal=bell((x-.301)/.081,(h-.746)/.187)
  const gland=bell((x-.191)/.016,(y-.009+.54*(x-.191))/.007)
  const pad=smooth(.359,.396,x)*smooth(-.056,-.026,y)
  const seam=y-mouth(x),lip=bell((x-.356)/.075,0)*smooth(.409,.384,x)
  const groove=lip*(.0056*bell(seam/.0028,0)-.0018*bell((seam-.005)/.004,0))
  const w=r*(1+.033*h)+.009*cheek+.011*brow-.007*orbit+.008*rim-.006*hollow+.007*ridge
    -.007*temple+.007*angle-.005*flat+.004*nasal-.006*gland-groove
    -.008*bell((x-.324)/.082,(y+.069)/.015)-.003*bell((x-.165)/.044,(arch+.032)/.024)
  return max(.0001,w)*pow(max(0,1-h*h),.406-.137*jaw+.046*flat-.094*pad)
}

function faceAt(x,y,s,extra=0) {
  let i=0
  while(i<profile.length-2&&profile[i+1][0]<x)i++
  const t=(x-profile[i][0])/(profile[i+1][0]-profile[i][0])
  const z=width(section(profile,(i+t)/(profile.length-1)),y)
  return face(x,y,s*(z+extra))
}

// Sample a runnel on the same cross-sections as the chin. Flow from
// the side of the lower lip to the lowest hairs at the front. Build
// these paths once so a seek needs only two bind points per drop.
export function chinTrail(start,end,side) {
  const trail=[]
  for(let i=0;i<=24;i++){
    const t=i/24,f=t*t*(2-t)
    const row=section(profile,mix(start,end,f)/(profile.length-1))
    const x=row[0],y=row[1]+.016*abs(side)*(1-f)**2.7+.00014
    const z=Math.sign(side)*width(row,y)
    trail.push({point:face(x,y,z),weight:jawWeight(x,y)})
  }
  return trail
}

function cranium(g) {
  g.mark('face')
  const rows=g.count(84,35,20),sides=g.count(30,16,9)
  // Leave two windows in the last few rings for the nasal passages.
  const rear=g.count(64,27,15),front=g.count(82,34,19)
  const top=g.count(3,2,1),bottom=g.count(18,10,6)
  const seam=Math.round(.65*sides)
  const grid=[],join=[],first=g.indices.length
  for(let i=0;i<=rows;i++){
    const t=i<=rear?i/rows:i<front?mix(rear/rows,.982,(i-rear)/(front-rear)):mix(.982,1,(i-front)/(rows-front))
    const row=section(profile,t),[x,lo,hi]=row,ring=[]
    const line=acos(clamp(2*(mouth(x)-lo)/(hi-lo)-1,-.95,.95))
    const soft=smooth(.213,.282,x)*smooth(.418,.397,x)
    for(let j=0;j<2*sides;j++){
      const s=j<sides?1:-1,k=min(j,2*sides-j)
      if(i>rear&&i<front&&k>top&&k<bottom){ring.push(-1);continue}
      // One shared line of vertices closes the lips. The jaw moves below
      // this seal, including when the throat draws in a mouthful of water.
      const u=k<seam?(seam-k)/seam:(k-seam)/(sides-seam)
      const compressed=(k<seam?-line:PI-line)*pow(u,1.38)
      const a=mix(k*PI/sides,line+compressed,soft)
      const y=mix(lo,hi,.5+.5*cos(a)),z=s*width(row,y)
      const w=jawWeight(x,y)
      const cleft=.0024*smooth(.39,.426,x)*bell(z/.0067,(y+.022)/.023)
      ring.push(g.vertex(face(x-cleft,y,z),blend(HEAD,JAW,w)))
    }
    const last=grid[i-1]
    if(i>rear&&i<=front){
      for(let j=0;j<2*sides;j++){
        const next=(j+1)%(2*sides),k=min(j,2*sides-1-j)
        if(k>=top&&k<bottom)continue
        g.tri(last[j],last[next],ring[j])
        g.tri(last[next],ring[next],ring[j])
      }
    }else if(last)g.bridge(last,ring)
    if(i===0||i===rows)g.cap(ring,face(i?x-.0016:x,(hi+lo)/2),HEAD,!i)
    grid.push(ring)
  }
  // Roll the actual edges of two openings into the nasal passages.
  // The parametric grid curves from the side to the front of the pad.
  for(const s of [-1,1]){
    const last=[],angles=[]
    function edge(i,j) {
      last.push(grid[i][s>0?j:2*sides-j])
      const u=(i-rear)/(front-rear),v=(j-top)/(bottom-top)
      const p=vec().fromArray(g.pos,3*last.at(-1)).applyMatrix4(inverse)
      if(p.y>mouth(p.x)+.003)join.push(last.at(-1))
      const gridAngle=Math.atan2(.479-v,u-.56)
      const theta=Math.atan2((p.y+.002)*2.19,p.x-abs(p.z)-.37)-gridAngle
      angles.push(gridAngle+.65*Math.atan2(sin(theta),cos(theta)))
    }
    for(let i=front;i>rear;i--)edge(i,top)
    for(let j=top;j<bottom;j++)edge(rear,j)
    for(let i=rear;i<front;i++)edge(i,bottom)
    for(let j=bottom;j>top;j--)edge(front,j)
    nostril(g,s,last,angles,join)
  }
  roundPad(g,first,join)
}

// Relative radius and relief in metres, from the wing to the dark recess.
const alarFold=[
  [1.109,0],[1,.00086],[.91,.00157],[.803,.00155],
  [.693,.00051],[.565,-.00263],[.39,-.012]
]
function nostril(g,s,last,angles,join) {
  const rings=g.count(7,4,2)
  for(let i=0;i<rings;i++){
    const t=g.level===2?.171+.59*i:i/(rings-1),ring=[]
    g.mark(t<.65?'wing':'nostril')
    const [radius,relief]=section(alarFold,t)
    for(let j=0;j<angles.length;j++){
      // The opening narrows towards the cheek and rolls around the nose.
      const a=angles[j],u=radius*cos(a),v=radius*sin(a)
      const adj=relief*.71-.0065*u*u-.0012*v*v
      const x=.4146+.0142*u+adj,z=.0423-.0181*u+adj
      const y=.003+.0056*u-.0112*u*u+.0116*v*(1+.61*u)+s*.00052
      const p=face(x,y,s*z)
      if(i===0&&g.level===0){
        p.lerp(vec().fromArray(g.pos,3*last[j]),.51)
        const q=p.clone().applyMatrix4(inverse)
        const base=faceAt(q.x,q.y,s)
        if(s*(base.z-p.z)>0)p.lerp(base,.87)
      }
      ring.push(g.vertex(p,HEAD))
    }
    if(i<g.count(2,1,1))join.push(...ring)
    g.bridge(last,ring,s<0)
    last=ring
  }
  g.cap(last,face(g.level===2?.41:.402,.001,s*(g.level===2?.04:.032)),HEAD,s<0)
}

// Share the change of curvature across the rectangular cut and the
// outer lip of each nostril. The oral seam and inner folds stay fixed.
function roundPad(g,first,join) {
  const links=new Map()
  for(const id of join)links.set(id,[])
  const {indices,pos}=g
  for(let i=first;i<indices.length;i+=3)for(let k=0;k<3;k++)
    links.get(indices[i+k])?.push(indices[i+(k+1)%3])
  const shift=vec(),p=vec(),v=vec()
  const next=join.map(()=>vec())
  for(let step=0;step<g.count(7,4,2);step++){
    for(let i=0;i<join.length;i++){
      const id=join[i]
      p.fromArray(pos,id*3)
      shift.setScalar(0)
      let total=0
      for(const j of links.get(id)){
        v.fromArray(pos,j*3).sub(p)
        const weight=1/max(.002,v.length())
        shift.addScaledVector(v,weight)
        total+=weight
      }
      next[i].copy(p).addScaledVector(shift,.61/total)
    }
    for(let i=0;i<join.length;i++)next[i].toArray(pos,join[i]*3)
  }
}

function muzzle(g,s){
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
      q.x+=.00059*sin(PI*t)
      q.z+=s*.0011*sin(PI*t)
    })
  }
}

function orbit(g,i) {
  const s=i?1:-1,c=eye(s),{u,v,n}=eyeFrame(s)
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
      ring.push(g.vertex(at(x,y,sqrt(radius*radius-x*x-y*y)),IRIS+i))
    }
    if(last)g.bridge(last,ring,s<0)
    last=ring
  }
  g.cap(last,at(0,0,radius),IRIS+i,s<0)
  const rows=g.count(9,5,3),cols=g.count(28,16,8)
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
        const width=.00034+.000079*cos(j*22.38)
        const b=g.vertex(p.clone().addScaledVector(u,-width),bone)
        g.vertex(p.clone().addScaledVector(u,width),bone)
        g.vertex(p.addScaledVector(n,.007+.003*cos(15*j)).addScaledVector(v,.004+.002*sin(j*7)).addScaledVector(u,-.004),bone)
        g.tri(b,b+1,b+2,s<0)
      }
    }
  }
  g.mark('glint')
  g.tube([[...at(.004,.0046,.02495).toArray(),.00068],
    [...at(.004,.0046,.02554).toArray(),.00061]],1,g.count(9,6,4),EYE+i)
}

// A curled leaf with a rolled rim. Both sides share the edge and the
// inner surface is concave, including at the shadowed base of the ear.
function pinna(g,i) {
  const s=i?1:-1,p=ear(s)
  const axis=earAxis(s)
  const front=vec(.87,.026,s*.644).projectOnPlane(axis).normalize()
  const across=vec().crossVectors(axis,front).normalize()
  const steps=g.count(26,12,7),n=g.count(28,14,8)
  const shape=[[-.012,.013,.013,0],[.017,.026,.022,.002],[.046,.029,.031,.004],
    [.078,.042,.038,.003],[.126,.055,.039,-.001],[.163,.057,.032,-.004],
    [.212,.042,.023,-.01],[.246,.023,.014,-.009],[.267,.009,.006,-.007],[.278,.001,.001,-.012]]
  let last
  for(let k=0;k<=steps;k++){
    const [x,w,h,b]=section(shape,k/steps),ring=[]
    const center=p.clone().addScaledVector(axis,x).addScaledVector(front,b)
    for(let j=0;j<n;j++){
      const a=j*TAU/n,y=cos(a),v=sin(a)
      const inner=pow(max(0,y),1.42)*smooth(-.004,.058,x)*smooth(.278,.232,x)
      const base=bell((x-.051)/.054,0),rim=bell((abs(v)-.889)/.154,(y-.38)/.52)
      const fold=base*s*v
      const ridge=bell((v*s-.38-3.1*(x-.06))/.216,(x-.058)/.049)
      const curl=h*(y-1.735*inner+.34*v*v+.151*rim+.37*fold+.16*fold*inner+.44*ridge*inner)
      const width=w*(v*(1-.39*base*max(0,y))+.106*s*inner+.087*sin(PI*x/.278)*s)
      const q=center.clone().addScaledVector(front,curl).addScaledVector(across,width)
      g.ear[g.pos.length/3]=[k/steps,y,v]
      g.mark(y>.14?'earInside':'ear')
      ring.push(g.vertex(q,EAR+i))
    }
    if(last)g.bridge(last,ring)
    if(!k||k===steps)g.cap(ring,center,EAR+i,!k)
    last=ring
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
