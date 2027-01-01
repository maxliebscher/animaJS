import {BufferAttribute} from 'three'
import {splitCharts} from './groom.js'
import {smooth} from './frame.js'
import {vec,mix} from './stag-shape.js'
import {skull,earAxis,JOINTS} from './stag-skeleton.js'
import {eyeRadius,mouth} from './stag-head.js'

const {abs,sin,cos,min,max,sqrt,hypot,floor,sign}=Math
const toFace=skull.clone().invert()

// A stationary field in metres, shared by the undercoat and the roots
// of the longer fibres. Use different frequencies for colour and flow.
function corner(x,y,z) {
  let k=Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791)
  k=Math.imul(k^(k>>>13),0x5bd1e995)
  return (k^(k>>>15))/2147483648
}
export function mottling({x,y,z},scale) {
  const i=floor(x*=scale),j=floor(y*=scale),k=floor(z*=scale)
  const a=smooth(0,1,x-i),b=smooth(0,1,y-j),c=smooth(0,1,z-k)
  return mix(mix(mix(corner(i,j,k),corner(i+1,j,k),a),mix(corner(i,j+1,k),corner(i+1,j+1,k),a),b),
    mix(mix(corner(i,j,k+1),corner(i+1,j,k+1),a),mix(corner(i,j+1,k+1),corner(i+1,j+1,k+1),a),b),c)
}

function growth(dir,p,n,neck,swirl,noise) {
  const {x,y,z}=p,crest=smooth(.3,.91,n.y),belly=smooth(-.49,-.968,n.y)
  const leg=smooth(1.015,.593,y)*smooth(.168,.317,abs(x))*smooth(.651,.441,x)
  const xLeg=x>0?-.11:-.071-.65*smooth(.393,.577,y)
  const flank=smooth(-.183,-.323,x)*smooth(1.12,.841,y)
  const blade=smooth(.123,.405,x)
  dir.set(mix(-1+.55*blade*(1-crest),xLeg,leg),-.253-.71*blade-.38*flank-.78*leg+swirl,
    (.416*crest+.24*belly)*sign(z)+.19*noise)
  if(neck){
    const throat=smooth(.14,.02,abs(z))*smooth(1.587,1.286,y)
    dir.set(-.592+.33*throat+swirl,-1,sign(z)*.29*crest+.23*noise)
  }else if(x<-.512){
    const rear=smooth(-.512,-.693,x)*smooth(.533,.834,y)
    dir.x=mix(dir.x,-.21,rear)
    dir.y=mix(dir.y,-1+swirl,rear)
    dir.z+=sign(z)*.19*rear
  }
  return dir.projectOnPlane(n).normalize()
}

// The lay of the face runs back from the nose, down across the cheek and
// over the poll. It turns into the lay of the neck within the fold.
const along=vec()
function lay(dir,p,q,n,nape,swirl,noise) {
  const {x,y}=q
  along.set(-1,-.46*smooth(.012,-.086,y)*smooth(.3,.1,x)+.17*smooth(.036,.083,y)+swirl,.1*noise*sign(q.z))
    .transformDirection(skull).projectOnPlane(n).normalize()
  if(!nape)return dir.copy(along)
  growth(dir,p,n,true,swirl,noise)
  return dir.multiplyScalar(nape).addScaledVector(along,1-nape).projectOnPlane(n).normalize()
}

// Cut the chart where the cheek joins the neck, then fit the back of the
// face to its lay. Both sides of the cut have the same scale and flow.
export function combCheek(geo,areas,g,passes) {
  const start=g.regions.find(row=>row.name==='face').start,count=geo.attributes.position.count
  const {extra}=splitCharts(geo,(a,b,c)=>max(a,b,c)<start?1:2)
  for(const i of extra){
    g.nape[areas.length]=1
    areas.push(areas[i])
  }
  const {position,normal,uv}=geo.attributes,idx=geo.index.array
  const q=vec(),a=vec(),b=vec(),n=vec(),u=vec(),v=vec(),total=areas.length
  const free=new Uint8Array(total),mass=new Float32Array(total)
  const delta=new Float32Array(2*total),out=new Float32Array(2*total)
  for(let i=start;i<total;i++){
    const part=areas[i]
    free[i]=i>=count||part==='nape'||part==='cheek'||
      part==='face'&&q.fromBufferAttribute(position,i).applyMatrix4(toFace).x<.26?1:0
  }
  const links=[]
  for(let k=0;k<idx.length;k+=3)for(let i=0;i<3;i++){
    const j=idx[k+i],l=idx[k+(i+1)%3]
    if(!free[j]&&!free[l])continue
    a.fromBufferAttribute(position,j)
    b.fromBufferAttribute(position,l).sub(a)
    n.fromBufferAttribute(normal,j)
    const noise=mottling(a,21),nape=g.nape[j]??0
    lay(u,a,q.copy(a).applyMatrix4(toFace),n,nape,.24*noise,noise).negate()
    v.crossVectors(n,u).multiplyScalar(sign(a.z)||1)
    const scale=mix(8.24,3.73,nape),w=1/(.004+b.length())
    const du=u.dot(b)*scale*w,dv=v.dot(b)*(scale+.68)*w
    links.push(j,l,w)
    delta[2*j]-=du;delta[2*j+1]-=dv;mass[j]+=w
    delta[2*l]+=du;delta[2*l+1]+=dv;mass[l]+=w
  }
  for(let s=0;s<passes;s++){
    out.set(delta)
    for(let k=0;k<links.length;k+=3){
      const j=links[k],l=links[k+1],w=links[k+2]
      out[2*j]+=uv.getX(l)*w;out[2*j+1]+=uv.getY(l)*w
      out[2*l]+=uv.getX(j)*w;out[2*l+1]+=uv.getY(j)*w
    }
    for(let i=start;i<total;i++)if(free[i])uv.setXY(i,out[2*i]/mass[i],out[2*i+1]/mass[i])
  }
}

// Fit chart gradients to the same growth field as the outer hairs. A
// few Jacobi passes distribute stretch where the two sides wrap around
// the elbows and shoulders. The fit runs only during construction.
export function combTrunk(geo,areas,passes) {
  const {position,normal,uv}=geo.attributes,idx=geo.index.array
  const end=areas.indexOf('tail')
  const out=new Float32Array(end*2),delta=new Float32Array(end*2),mass=new Float32Array(end)
  const weights=new Float32Array(idx.length)
  const a=vec(),b=vec(),n=vec(),u=vec(),v=vec()
  for(let k=0;k<idx.length&&idx[k]<end;k+=3){
    if(areas[idx[k]]==='hoof')continue
    for(let i=0;i<3;i++){
      const j=idx[k+i],l=idx[k+(i+1)%3]
      a.fromBufferAttribute(position,j)
      b.fromBufferAttribute(position,l).sub(a)
      n.fromBufferAttribute(normal,j)
      const noise=mottling(a,21),neck=areas[j]==='neck'
      growth(u,a,n,neck,.24*noise,noise).negate()
      v.crossVectors(n,u).multiplyScalar(sign(a.y<.685?n.z:a.z))
      const scale=neck?3.73:4.71+2.01*smooth(.886,.419,a.y)
      const w=weights[k+i]=1/(.004+b.length())
      delta[2*j]-=u.dot(b)*scale*w
      delta[2*j+1]-=v.dot(b)*(scale+.68)*w
      mass[j]+=w
    }
  }
  for(let s=0;s<passes;s++){
    out.set(delta)
    for(let k=0;k<idx.length&&idx[k]<end;k+=3){
      for(let i=0;i<3;i++){
        const w=weights[k+i]
        if(!w)continue
        const j=idx[k+i],l=idx[k+(i+1)%3]
        out[2*j]+=uv.getX(l)*w
        out[2*j+1]+=uv.getY(l)*w
      }
    }
    for(let i=0;i<end;i++)if(mass[i]){
      const rear=smooth(-.52,-.686,position.getX(i))*smooth(.541,.809,position.getY(i))
      const w=.78*smooth(.464,.653,position.getY(i))*(1-.98*rear)
      uv.setXY(i,mix(uv.getX(i),out[2*i]/mass[i],w),mix(uv.getY(i),out[2*i+1]/mass[i],w))
    }
  }
  haunches(geo,areas,end)
}

// Give the descending hairs their own projection under the tail and
// down the Achilles tendon. Continuing the fold from the spine here
// would mirror the pigment and turn the hair across the hock.
function haunches(geo,areas,end) {
  const {position,normal}=geo.attributes
  const p=vec(),n=vec(),v=vec()
  const {which,extra}=splitCharts(geo,(a,b,c)=>{
    if(a>=end||position.getX(a)>-.38)return 1
    p.fromBufferAttribute(position,a).add(v.fromBufferAttribute(position,b))
      .add(v.fromBufferAttribute(position,c)).multiplyScalar(1/3)
    if(p.x>-.45||p.y<.392||p.y>1.042)return 1
    n.fromBufferAttribute(normal,a).add(v.fromBufferAttribute(normal,b))
      .add(v.fromBufferAttribute(normal,c)).normalize()
    return n.x<-.57+.093*smooth(.62,.774,p.y)?2:1
  })
  const {uv,coat}=geo.attributes
  for(const i of extra){
    const j=areas.length,f=coat.getZ(i)*.56
    areas.push(areas[i])
    coat.setZ(i,f)
    coat.setZ(j,f)
  }
  for(let i=0;i<which.length;i++)if(which[i]===2){
    p.fromBufferAttribute(geo.attributes.position,i)
    const {x,y,z}=p
    const fan=sign(z)*smooth(.088,.169,abs(z))*(.44*smooth(.439,.824,y)-.287)
    const noise=mottling(p,14)
    uv.setXY(i,5.45*y+.68*x-.4*abs(z)+.07*noise,
      6.31*z-fan+.048*noise+.019*mottling(p,29)+.077*sin(8*y+13*z))
  }
}

// A stratified sample of the actual skin. All members of a lock inherit
// the same barycentric root, even where an arm meets the chest.
export function growHair(geo,areas,g) {
  const attrs=geo.attributes,source=geo.index.array
  const singles=g.count(14950,1770,307),locks=g.count(1087,555,238)
  // Spend two triangles from a side branch on a cut down the centre
  // of the close lock. The smaller levels resolve a single tip.
  const split=g.level===0
  const rows=g.count(3,2,1),forks=g.count(2,0,0),wisps=g.count(6,1,0)
  const groups=g.count(3900,661,246),groupRows=g.count(2,1,1)
  const perLock=2*rows-1+(split?2:0)+forks*3+wisps
  const curls=g.count(351,63,0),lining=g.count(1560,173,29)
  const fringeTail=g.count(413,114,42),beard=g.count(345,117,32)
  const curlRows=g.count(4,1,1),earRows=g.count(2,1,1)
  const strips=singles+locks*(1+forks+wisps)+curls+lining+groups+fringeTail+beard
  const triangles=singles+locks*perLock+curls*(2*curlRows-1)+lining*(2*earRows-1)
    +(groups+fringeTail+beard)*(2*groupRows-1)
  const count=attrs.position.count,total=count+triangles+2*strips
  const index=new (total<65535?Uint16Array:Uint32Array)(source.length+triangles*3)
  index.set(source)
  for(const [key,attr] of Object.entries(attrs)){
    const array=new attr.array.constructor(total*attr.itemSize)
    array.set(attr.array)
    geo.setAttribute(key,new BufferAttribute(array,attr.itemSize,attr.normalized))
  }
  const {position,normal,color,uv,coat,tuft,skinWeight,skinIndex}=attrs
  const p=vec(),n=vec(),dir=vec(),side=vec(),a=vec(),b=vec(),c=vec(),tmp=vec()
  const area=new Float64Array(source.length/3),weights=new Float32Array(JOINTS)
  const ids=new Uint8Array(4),mass=new Float32Array(4)
  let seed=42337,vertex=count,offset=source.length,lightAtRoot=0,thinAtRoot=0
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function scatter(amount,density,grow,bodyShare=0) {
    if(!amount)return
    let sum=0,head=0
    for(let i=0;i<source.length;i+=3){
      const j=source[i]
      if(bodyShare&&!head&&i&&g.nape[j]!=null)head=i/3
      a.fromBufferAttribute(position,j)
      const weight=density(areas[j],a,j)
      if(weight>0){
        b.fromBufferAttribute(position,source[i+1])
        c.fromBufferAttribute(position,source[i+2])
        sum+=weight*b.sub(a).cross(c.sub(a)).length()
      }
      area[i/3]=sum
    }
    if(head){
      // Reweight only the head. Extra density at the eye must not move
      // the roots on the legs, or change the lay of the coat on the back.
      const body=area[head-1],total=body/bodyShare,scale=(total-body)/(sum-body)
      for(let i=head;i<area.length;i++)area[i]=body+(area[i]-body)*scale
      sum=total
    }
    let tr=0,i0,i1,i2,w0,w1,w2
    const sample=(attr,j)=>attr.getComponent(i0,j)*w0+attr.getComponent(i1,j)*w1+attr.getComponent(i2,j)*w2
    for(let i=0;i<amount;i++){
      const pick=sum*(i+random())/amount
      while(area[tr]<=pick)tr++
      i0=source[3*tr];i1=source[3*tr+1];i2=source[3*tr+2]
      const t=sqrt(random())
      w0=1-t;w1=random()*t;w2=t-w1
      p.set(sample(position,0),sample(position,1),sample(position,2))
      n.set(sample(normal,0),sample(normal,1),sample(normal,2)).normalize()
      c.set(sample(color,0),sample(color,1),sample(color,2))
      lightAtRoot=sample(tuft,0)
      thinAtRoot=sample(tuft,1)
      // The short hairs on the folded rim are still translucent when
      // the cartilage beneath them is too thick to light up.
      if(areas[i0]==='ear'||areas[i0]==='earInside')thinAtRoot=max(thinAtRoot,.21*lightAtRoot)
      weights.fill(0)
      for(let k=0;k<4;k++){
        weights[skinIndex.getComponent(i0,k)]+=w0*skinWeight.getComponent(i0,k)
        weights[skinIndex.getComponent(i1,k)]+=w1*skinWeight.getComponent(i1,k)
        weights[skinIndex.getComponent(i2,k)]+=w2*skinWeight.getComponent(i2,k)
      }
      let sumWeight=0
      for(let k=0;k<4;k++){
        let best=0
        for(let j=1;j<JOINTS;j++)if(weights[j]>weights[best])best=j
        sumWeight+=mass[k]=weights[best]
        ids[k]=best
        weights[best]=0
      }
      for(let k=0;k<4;k++)mass[k]/=sumWeight
      grow(areas[i0],i0)
    }
  }

  // Triangle strips follow the bend of a guard hair. Project their
  // normals toward the underlying skin to avoid flat paper highlights.
  function ribbon(rows,len,width,rise,curve,drift,gain,sag,shift=0,hook=0,wet=0,cleft=false) {
    const u=random(),v=random(),roll=(width<.0014?1.39:.39)*(random()-.5)
    if(sag&&len>.12){
      // Allow for the spread of a lock and bending on the ventral
      // joints. Only trim outliers at the long end of the mane.
      const chord=hypot(len*(1-hook*1.35),len*(rise+hook*sin(3.84)),len*drift-.64*shift)
      const fraction=min(1,.181/chord)
      len*=fraction
      shift*=fraction
      sag*=fraction
    }
    const start=vertex,end=2*rows,last=cleft?end+2:end
    // Reserve zero for solid casters, including at the finest roots.
    const opacityMix=max(1/255,smooth(.00027,.00176,width))
    for(let j=0;j<=last;j++){
      let t=floor(j/2)/rows,f=j===end?0:j%2?1:-1
      let x=width*f*(1-t*t),bend=t
      if(cleft){
        // The last pair fans into two separate tapered ends around a
        // recessed centre vertex. Keep their common axis straight past
        // the fork so tight curls cannot fold the tips over each other.
        if(j===end)t=.741+.063*u
        if(j>end){
          const left=j===end+1,shorter=left===(u<.5)
          t=shorter?.869+.109*v:1
          f=left?-.21:.21
          x=width*f*(1.12+1.04*v)
        }else x*=1-.58*t
        bend=min(t,1-1/rows)
      }
      const fan=shift*(1-.64*t)+len*(t*drift+curve*bend*(1-t))
      const lift=len*(t*(rise+.12*(1-t))+hook*sin(3.84*t)-.017-wet*.164*(1-t))+x*roll
      const along=len*t*(1-hook*1.35*t*t)
      const i=vertex++
      tmp.copy(p).addScaledVector(dir,along).addScaledVector(n,lift).addScaledVector(side,fan+x)
      position.setXYZ(i,tmp.x,tmp.y,tmp.z)
      tmp.copy(n).addScaledVector(side,((cleft?.081:.14)*f-roll*.39)*(.26+.74*t)).addScaledVector(dir,.11*t).normalize()
      normal.setXYZ(i,tmp.x,tmp.y,tmp.z)
      const light=mix(1,gain*(.88+.32*t+.06*f),smooth(0,.36,t))
      color.setXYZW(i,min(1,c.x*light),min(1,c.y*light),min(1,c.z*light),1)
      coat.setXYZW(i,.86,wet,lightAtRoot,thinAtRoot)
      uv.setXY(i,u+len*t*(sag?3.54:2.39),v+(sag?5.32:7.82)*x)
      tuft.setXYZW(i,.5+.5*f,t,opacityMix,min(1,sag*t*t))
      if(j>end){
        const mid=start+end
        index[offset++]=j===end+1?mid-2:mid
        index[offset++]=j===end+1?mid:mid-1
        index[offset++]=i
      }else if(j>=2){
        index[offset++]=i-2+(j%2)
        index[offset++]=i-1-(j%2)
        index[offset++]=i
      }
    }
    for(let i=start;i<vertex;i++){
      skinIndex.array.set(ids,4*i)
      skinWeight.array.set(mass,4*i)
    }
  }

  // Change the lay over the scapula and stifle, divide at the spine,
  // then sweep down the outside of each leg along its tendons.
  function winter(part,group,j) {
    const {x,y,z}=p,nape=g.nape[j]??0
    const neck=part==='neck'||part==='nape'
    const leg=smooth(1.015,.593,y)*smooth(.168,.317,abs(x))*smooth(.651,.441,x)
    const crest=smooth(.3,.91,n.y),belly=smooth(-.49,-.968,n.y)
    // Both the crest and throat are close to the midline, but only
    // the free hair on the underside should swing down in the sip.
    const mane=neck?smooth(.14,.02,abs(z))*smooth(1.587,1.286,y)*smooth(-.14,.36,n.x):0
    const wave=mottling(p,21),curl=.286*wave+.34*(random()-.5)
    const tuft=.78+.38*random()+.21*wave
    let length=mix(.028+.017*belly+.007*crest,.014+.01*smooth(.278,.644,y),leg)
    if(neck)length=.035+.018*crest+.048*mane
    // Lengthen over the whole fold between the cheek and the neck.
    if(nape)length=mix(.011,length,smooth(.05,.95,nape))
    length*=tuft*(group?1.03:.78+.37*random())*(1-.116*g.level)
    if(nape)lay(dir,p,tmp.copy(p).applyMatrix4(toFace),n,nape,curl,wave)
    else growth(dir,p,n,neck,curl,wave)
    side.crossVectors(dir,n).normalize()
    const width=length*(group?.046+.049*random():.012+.022*random())*(1+.36*g.level)
    const rise=(group?.074:.186)+(.146+.129*crest)*random()+.047*wave+.118*leg+.063*crest
    const gain=1+(.58*random()-.28+.29*wave)/(1+.67*g.level)
    ribbon(group?groupRows:1,length,width,rise,.51*(random()-.5),.18*curl,gain,neck?2.16*mane*length:0)
  }
  function fringe(part,p,j) {
    if(part==='nape')part='neck'
    if(part==='cheek')return .9*(g.nape[j]??0)
    if(part!=='body'&&part!=='leg'&&part!=='neck')return 0
    const edge=1-abs(normal.getZ(j))
    const nape=part==='neck'?1.67*smooth(-.06,.65,normal.getY(j)):0
    const shin=part==='leg'?1+1.5*smooth(.741,.446,p.y):.91+1.48*smooth(-.571,-.684,p.x)
    return (part==='neck'?.142+nape:shin)*(.303+4.49*edge*edge)
  }
  const density={cheek:13,tail:4,face:2.15,earInside:18,ear:3.64,pedicle:3}
  function fine(part,point,j){
    if(part==='face'){
      const q=tmp.copy(point).applyMatrix4(toFace)
      if(q.x>.3895-.03*smooth(.01,-.02,q.y)||abs(q.y-mouth(q.x))<.014&&q.x>.224)return 0
      if(q.x>.3)return 7
      const r=eyeRadius(q)
      if(r<2.1){
        const gland=smooth(.163,.19,q.x)*smooth(.015,.006,abs(q.y-.008+.57*(q.x-.194)))
        return 68*smooth(.972,1.202,r)*smooth(2.1,1.592,r)*(1-gland)
      }
      if(q.y>.057&&q.x<.166||q.x<.078)return 17
    }
    return density[part]??fringe(part,point,j)
  }
  function guard(part,j){
    if(part==='neck'||part==='nape'||part==='cheek'||part==='leg'||part==='body')return winter(part,false,j)
    const ear=part==='earInside',level=g.level
    if(part==='face'){
      const q=tmp.copy(p).applyMatrix4(toFace)
      if(eyeRadius(q)<2.13){
        // Sweep short hairs past the socket, across the pale boundary.
        const wave=.61*(random()-.5)+.17*mottling(p,158)
        const slope=(q.y-.021)*(14+22*smooth(.115,.194,q.x))+wave
        dir.set(-1,slope,.14*sign(q.z)).transformDirection(skull).projectOnPlane(n).normalize()
        side.crossVectors(dir,n).normalize()
        c.lerp(random()<.37?tmp.set(.48,.376,.246):tmp.set(.066,.041,.027),.22+.29*random())
        ribbon(1,.005+.008*random(),.00013+.00022*random(),.132+.198*random(),
          0,.22*wave,.842+.37*random(),0)
        return
      }
      if(q.x<.081||q.y>.057){
        const curl=q.y>.057
        const flow=mottling(p,43)
        lay(dir,p,q,n,0,.21*flow+.33*(random()-.5),flow)
        side.crossVectors(dir,n).normalize()
        ribbon(1,(curl?.013:.024)*(.64+.92*random()),.00023+.00057*random(),.13+.39*random(),
          0,.429*(random()-.5),.69+.67*random(),0)
        return
      }
    }
    const length=(ear?.023:part==='tail'?.024:.008)*(.53+.81*random())*(level===2?.73:1)
    const width=length*(ear?.012:.037)*(1+.39*level)
    const curl=.33*(random()-.5)+.086*cos(41*p.x+31*p.y)
    if(part==='tail')dir.set(-.119,-1,curl)
    else if(ear)dir.set(-.37+curl,.52+curl,Math.sign(p.z)*.78)
    else dir.set(-1,.386+curl,.061*curl)
    dir.projectOnPlane(n).normalize()
    side.crossVectors(dir,n).normalize()
    const gain=(1+(.61*random()-.29)/(1+.63*level))*(ear?1.37:1)
    ribbon(1,length,width,ear?.35:.265,0,0,gain,0)
  }
  function mane(part,p,j) {
    if(part!=='neck'&&part!=='nape')return 0
    const edge=smooth(.41,.961,p.x-.36*(p.y-1))
    const patch=1+.64*mottling(p,18)+.29*mottling(p,36)
    return (.26+edge+(1.27+.79*g.level)*smooth(.063,.81,normal.getX(j)))
      *smooth(1.61,1.387,p.y)*(1-smooth(.818,.912,p.x)*smooth(1.371,1.48,p.y))*patch
  }
  function lock(){
    const throat=smooth(.521,.886,p.x-.32*(p.y-1))
    const parting=Math.sign(p.z)*smooth(0,.048,abs(p.z))
    const wave=mottling(p,22),swirl=mottling(p,34)
    const flow=.64*sin(p.y*18+3.1*parting+23*p.z)+.39*cos(52*p.x-29*p.y)+.93*wave
    // Let the lower locks sweep into the shorter brisket coat before
    // the ventral curve turns back under the chest.
    const clump=mottling(p,8.3)
    const len=mix(.055,.15,throat)*(.72+.38*random()+.061*flow)*(1+.46*clump)
      *(.33+.67*smooth(1.561,1.344,p.y))*(.36+.3*max(0,clump)+.64*smooth(.728,.99,p.y))
    const band=random(),halfWidth=band<.28?.032:band<.76?.049:.072
    const width=len*(split?halfWidth:(.049+.062*band)*g.count(1,.944,1.402))
    dir.set(-.64+.44*throat+.136*flow+.13*swirl,-1,.21*parting+.16*flow)
    // Wet, unkempt hair gathers into points. Each tip leans toward the
    // middle of its strand, in staggered rows down the throat.
    const row=floor(p.y/.083),middle=v=>{
      const k=floor(v/.043+.5*(row&1))
      return (k+.5-.5*(row&1)+.38*corner(k,row,9))*.043-v
    }
    const gather=.74*throat/max(.05,len)
    dir.x+=gather*middle(p.x)
    dir.z+=gather*middle(p.z)
    dir.projectOnPlane(n).normalize()
    side.crossVectors(dir,n).normalize()
    const drift=.24*(random()-.5)+.127*flow
    const curve=.64*(random()-.5)+.213*swirl,rise=.05+.134*random()+.27*throat+.108*wave
    const gain=split?.87+.27*random()+.071*swirl:.76+.49*random()+.113*swirl
    const sag=(4.86+.54*wave)*len*smooth(.74,1.06,p.y)
    const hook=.029+.048*swirl
    ribbon(rows,len,width,rise,curve,drift,gain,sag,0,hook,0,split)
    for(let j=0;j<forks+wisps;j++){
      const fine=j>=forks
      const scale=.762+.353*random()
      ribbon(fine?1:2,len*scale,width*(fine?.061:.314),rise+.211*(random()-.31),
        curve+.25*(random()-.5),drift+.195*(random()-.5),gain*(split?.91+.2*random():.81+.42*random()),sag*scale,
        (random()-.5)*width*2.97,hook)
    }
  }
  function brow(part,p) {
    if(part!=='face'&&part!=='pedicle')return 0
    const q=tmp.copy(p).applyMatrix4(toFace)
    return smooth(.199,.129,q.x)*smooth(.037,.074,q.y)*smooth(.079,.063,abs(q.z))
  }
  function curl() {
    const q=tmp.copy(p).applyMatrix4(toFace)
    const angle=Math.atan2(q.z,.104-q.x)+.54*sin(q.x*83+q.z*43)
    const scale=smooth(.179,.094,q.x)
    dir.set(-cos(angle),.44*cos(angle),sin(angle)).projectOnPlane(n).normalize()
    side.crossVectors(dir,n).normalize()
    const length=(.012+.017*random())*(.42+.58*scale)
    ribbon(curlRows,length,.00025+.00076*random(),.21+.23*random(),
      .88*(random()-.5)+.57*sin(19*angle),.49*(random()-.5),.51+1.24*random(),0,0,.14+.144*random())
  }
  const earAxes=[earAxis(-1),earAxis(1)]
  const earWidths=earAxes.map((u,i)=>vec().crossVectors(u,vec(.87,.026,i?.644:-.644)).normalize())
  function inner(part,p,j) {
    if(part!=='earInside')return 0
    const [t,,x]=g.ear[j]
    return (.29+abs(x))*smooth(.951,.747,t)*smooth(.016,.211,t)
  }
  function comb(part,j) {
    const [t,,x]=g.ear[j],k=p.z>0?1:0
    // The lining springs from the rolled margin and bends back into
    // the cup. Leave a darker well at the folded base of the ear.
    const wave=mottling(p,61),fluff=smooth(.15,.83,abs(x))
    c.lerp(tmp.set(.643,.512,.372),(.14+.42*random()+.21*fluff)*smooth(.132,.53,t))
    dir.copy(earAxes[k]).addScaledVector(earWidths[k],-.438*x+.148*wave+.34*(random()-.5))
      .projectOnPlane(n).normalize()
    side.crossVectors(dir,n).normalize()
    const length=(.026+.044*random())*(.27+.73*smooth(.923,.39,t))
    ribbon(earRows,length,.00011+.000344*random(),.17+.318*random(),.38*(random()-.5)+.174*wave,
      .29*(random()-.5),.87+.42*random(),0,0,.082+.05*fluff)
  }
  function tail() {
    const twist=mottling(p,34),edge=sign(p.z)
    dir.set(-.087-.94*smooth(1.058,1.167,p.y),-1,-.169*edge+.211*twist).projectOnPlane(n).normalize()
    side.crossVectors(dir,n).normalize()
    const len=(.029+.025*random()+.007*twist)*(.473+.527*smooth(1.151,1.093,p.y))
    ribbon(groupRows,len,len*(.024+.051*random()),.139+.12*random(),.31*twist,
      .241*(random()-.5),.84+.37*random(),0)
  }
  function chin(part,point){
    if(part!=='face')return 0
    const q=tmp.copy(point).applyMatrix4(toFace)
    return smooth(.29,.344,q.x)*smooth(.406,.39,q.x)*smooth(-.003,-.017,q.y-mouth(q.x))
  }
  function clump(){
    const wave=mottling(p,131),length=.006+.006*random()+.003*wave
    const curl=.21*wave+.24*(random()-.5)
    dir.set(-.37+curl,-1,-.28*sign(p.z)+curl).projectOnPlane(n).normalize()
    side.crossVectors(dir,n).normalize()
    ribbon(groupRows,length,.00014+.00042*random(),.28+.29*random(),.35*wave,curl,
      .73+.46*random(),0,0,0,.84+.16*wave)
  }
  scatter(locks,mane,lock)
  scatter(curls,brow,curl)
  scatter(lining,inner,comb)
  scatter(groups,fringe,(part,j)=>winter(part,true,j))
  // Original body fractions of the density-weighted area at each level.
  // Keep the precision here as part of the seed for the follicle layout.
  scatter(singles,fine,guard,g.count(.5874624546519248,.5831581677927474,.6038353837299733))
  scatter(fringeTail,part=>part==='tail'?1:0,tail)
  scatter(beard,chin,clump)
  // Quantise only after interpolation, giving the largest influence
  // the remainder so four normalised weights still sum to exactly one.
  const packed=new Uint16Array(total*4)
  for(let i=0;i<packed.length;i+=4){
    let largest=i,left=65535
    for(let k=i;k<i+4;k++){
      packed[k]=Math.round(65535*skinWeight.array[k])
      left-=packed[k]
      if(packed[k]>packed[largest])largest=k
    }
    packed[largest]+=left
  }
  geo.setAttribute('skinWeight',new BufferAttribute(packed,4,true))
  geo.setIndex(new BufferAttribute(index,1))
  geo.computeBoundingSphere()
}
