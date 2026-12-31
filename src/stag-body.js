import {smooth,TAU} from './frame.js'
import {vec,blend,mix,bell,section} from './stag-shape.js'
import {neck,legs,LEG,TAIL,WITHERS,THROAT,dock} from './stag-skeleton.js'

const {cos,sin,abs,pow,PI,min,max}=Math

// From the croup to the withers. Stations give X, top, sternum or
// abdominal wall, and half breadth at the ribs, all in metres.
const barrel=[
  [-.728,1.008,1.006,.002],[-.717,1.082,.929,.067],[-.682,1.148,.834,.123],
  [-.605,1.203,.758,.173],[-.501,1.232,.721,.193],[-.395,1.231,.729,.19],[-.258,1.216,.753,.164],
  [-.166,1.215,.736,.173],[-.05,1.223,.696,.193],[.083,1.237,.659,.202],[.226,1.259,.643,.195],
  [.293,1.272,.641,.191],[.358,1.28,.64,.187],[.424,1.288,.643,.18],[.477,1.296,.655,.171],
  [.504,1.305,.671,.166]
]

function body(g) {
  const half=g.count(26,16,10),sides=2*half,steps=g.count(12,8,4)
  const rear=g.count(5,3,2),fore=rear+steps+g.count(14,9,5),end=fore+steps+g.count(3,2,1)
  const inside=half-g.count(2,1,1),outside=inside-steps
  const grid=[]
  for(let i=0;i<=end;i++){
    const u=i<rear?2*i/rear:i<rear+steps?2+4*(i-rear)/steps:
      i<fore?6+4*(i-rear-steps)/(fore-rear-steps):
      i<fore+steps?10+4*(i-fore)/steps:14+(i-fore-steps)/(end-fore-steps)
    const [x0,hi,lo,r]=section(barrel,u/(barrel.length-1))
    const row=[]
    for(let j=0;j<sides;j++){
      const side=j<half?1:-1,k=min(j,sides-j)
      const inHole=(i>rear&&i<rear+steps||i>fore&&i<fore+steps)&&k>outside&&k<inside
      if(inHole){row.push(-1);continue}
      const a=j*TAU/sides,h=cos(a),l=abs(sin(a))
      const x=x0-.047*h*smooth(.28,.504,x0)
      const y=mix(lo,hi,.5+.5*h)
      // Block in the croup and shoulder before rounding the leg openings.
      const hip=bell((x+.483)/.145,(y-1.026)/.172)
      const shoulder=bell((x-.446+.61*(y-.948))/.117,(y-.989)/.222)
      const relief=.017*hip+.016*shoulder
      const z=side*(r*pow(l,.89)*(1-.065*h)+relief*l*smooth(.504,.413,x0))
      row.push(g.vertex(vec(x,y,z)))
    }
    if(i){
      const prev=grid[i-1]
      for(let j=0;j<sides;j++){
        const k=(j+1)%sides,l=min(j,sides-1-j)
        if((i>rear&&i<=rear+steps||i>fore&&i<=fore+steps)&&l>=outside&&l<inside)continue
        g.tri(prev[j],prev[k],row[j])
        g.tri(prev[k],row[k],row[j])
      }
    }
    grid.push(row)
  }
  g.cap(grid[0],vec(-.729,1.007,0),0,true)
  for(let i=0;i<4;i++){
    const x=i<2?fore:rear,edge=[]
    // Unroll the opening starting at the front of the upper arm.
    for(let j=0;j<4*steps;j++){
      const t=(j+steps/2)%(4*steps),k=t%steps,side=Math.floor(t/steps)
      const a=x+[steps,steps-k,0,k][side]
      const b=[inside-k,outside,outside+k,inside][side]
      edge.push(grid[a][i%2?b:sides-b])
    }
    limb(g,i,edge)
  }
  return grid[end]
}

// Progressively narrow rings down the forearm, extend over the back of
// the hock, then separate the extensor ridge and the flexor tendons.
// Height, posterior edge, anterior edge, transverse radius.
const foreleg=[
  [.639,.297,.449,.062],[.613,.308,.444,.056],[.562,.333,.434,.043],
  [.482,.36,.431,.031],[.431,.37,.434,.028],[.412,.371,.442,.031],
  [.389,.368,.445,.033],[.37,.376,.441,.031],[.346,.382,.434,.025],
  [.312,.379,.429,.022],[.208,.373,.42,.019],[.169,.37,.421,.021],
  [.143,.363,.425,.026],[.126,.361,.427,.03],[.107,.369,.426,.027],
  [.088,.38,.432,.026],[.064,.392,.451,.028],[.042,.395,.459,.028]
]
const hindleg=[
  [.646,-.578,-.289,.071],[.609,-.567,-.332,.058],[.565,-.566,-.389,.046],
  [.524,-.576,-.433,.04],[.483,-.593,-.48,.033],[.461,-.605,-.499,.035],
  [.439,-.602,-.509,.036],[.414,-.59,-.518,.033],[.385,-.576,-.52,.027],
  [.343,-.569,-.517,.024],[.221,-.553,-.502,.02],[.169,-.547,-.495,.021],
  [.143,-.551,-.489,.027],[.126,-.553,-.486,.03],[.108,-.545,-.487,.027],
  [.088,-.534,-.481,.026],[.064,-.521,-.462,.028],[.042,-.518,-.455,.028]
]
function limb(g,i,edge) {
  g.mark('leg')
  const s=i%2?1:-1,fore=i<2,base=LEG+i*5,z=abs(legs[i][0].z)
  const rows=fore?foreleg:hindleg,flip=s<0
  const n=edge.length,m=n/2,steps=g.count(7,4,2)
  let last=edge
  for(let k=1;k<=steps;k++){
    const t=k/(steps+1),ring=[]
    for(let j=0;j<n;j++){
      const a=TAU*j/n,f=cos(a),b=sin(a)
      const p=vec().fromArray(g.pos,edge[j]*3)
      const lo=fore?.299:-.551,hi=fore?.435:-.276
      const endX=mix(lo,hi,.5+.5*f)
      const bulge=sin(t*PI)
      const x=mix(p.x,endX,t)+bulge*(fore?-.014+.014*f:.008+.028*f)
      const y=mix(p.y,rows[0][0],t)
      const out=mix(s*p.z,z+rows[0][3]*b,t)
      const width=fore?.023:.03
      const muscle=fore?.005*bell((f-.28)/.49,(t-.46)/.34):
        .009*bell((f-.45)/.42,(t-.44)/.41)-.014*bell((f+.12-.43*t)/.19,(t-.46)/.44)
      const zz=out+bulge*(width*b+.007+.009*f*b+muscle*b)
      ring.push(g.vertex(vec(x,y,s*zz)))
    }
    g.bridge(last,ring,flip)
    last=ring
  }
  const rings=g.count(29,19,12)
  for(let k=0;k<=rings;k++){
    const [y,lo,hi,r]=section(rows,k/rings),ring=[]
    const joint=smooth(fore?.435:.502,fore?.349:.397,y),ankle=smooth(.165,.092,y)
    const bone=y>.2?blend(base+1,base+2,joint):y>.085?blend(base+2,base+3,ankle):blend(base+3,base+4,smooth(.087,.043,y))
    for(let j=0;j<m;j++){
      const a=TAU*j/m,f=cos(a),b=sin(a)
      const tendon=smooth(.39,.331,y)*smooth(.127,.177,y)
      const groove=.29*bell((f+.445)/.205,0)
      const x=mix(lo,hi,(f+1)*.5)
      const zz=z+r*b*(1+tendon*(.077*f-groove))
      ring.push(g.vertex(vec(x,y,s*zz),bone))
    }
    g.bridge(last,ring,flip)
    last=ring
  }
  g.cap(last,legs[i][4],base+4,flip)
  hoof(g,i)
}

function hoof(g,i) {
  g.mark('hoof')
  const p=legs[i][4],base=LEG+i*5,rows=g.count(5,3,2),sides=g.count(14,10,7)
  const shape=[[.061,-.012,.024,.011,.011],[.052,-.007,.03,.014,.013],[.03,-.002,.038,.016,.016],
    [.008,.002,.044,.017,.017],[0,.002,.044,.016,.017]]
  for(const s of [-1,1]){
    let last
    for(let k=0;k<=rows;k++){
      const [y,x,r,w,z]=section(shape,k/rows),ring=[]
      for(let j=0;j<sides;j++){
        const a=TAU*j/sides,f=cos(a),b=sin(a)
        const xx=x+r*f,zz=z+w*b*(1-.26*f)+.0035*f
        ring.push(g.vertex(vec(p.x+xx,y,p.z+s*zz),base+4))
      }
      if(last)g.bridge(last,ring,s<0)
      if(!k||k===rows)g.cap(ring,vec(p.x+x,y,p.z+s*z),base+4,(s<0)===!!k)
      last=ring
    }
    const a=legs[i][3]
    g.tube([[a.x-.019,.125,p.z+.017*s,.011],[a.x-.035,.106,p.z+.019*s,.009],
      [a.x-.04,.091,p.z+.021*s,.001]],g.count(4,2,1),g.count(7,5,4),base+3)
  }
}

function throat(g,start) {
  g.mark('neck')
  const n=start.length,steps=g.count(29,17,9)
  let last=start
  for(let i=1;i<=steps;i++){
    const t=i/steps,u=t*9,index=min(8,Math.floor(u))
    const [x0,y0,x1,y1,r]=section(neck,t)
    const ring=[]
    for(let j=0;j<n;j++){
      const a=TAU*j/n,h=cos(a),b=sin(a),f=(1-h)*.5
      const raised=sin(PI*t),throat=raised*smooth(-.4,-1,h)
      const x=mix(x0,x1,f)+.014*throat,y=mix(y0,y1,f)-.011*throat
      const muscle=.009*bell((h-.08+.22*sin(t*4))/.31,(t-.52)/.36)
      const z=Math.sign(b)*(r*pow(abs(b),.89)*(1-.065*h)+abs(b)*(muscle-.01*bell((h+.62)/.21,(t-.5)/.43)))
      const w=u-index,inner=smooth(-.23,-.976,h)
      const wither=smooth(1.05,1.278,y)
      const bind=index?
        [index+1,(1-w)*(1-inner),index+2,w*(1-inner),THROAT+index-1,(1-w)*inner,THROAT+index,w*inner]:
        [0,(1-w)*(1-wither),WITHERS,(1-w)*wither,2,w*(1-inner),THROAT,w*inner]
      ring.push(g.vertex(vec(x,y,z),bind))
    }
    g.bridge(last,ring)
    last=ring
  }
  g.cap(last,vec(.95,1.637,0),10)
}

function tail(g) {
  g.mark('tail')
  const track=[[.022,-.008,.029,.03],[-.023,-.013,.044,.046],[-.053,-.044,.039,.043],
    [-.071,-.084,.033,.036],[-.078,-.127,.022,.024],[-.074,-.162,.004,.005]]
  const steps=g.count(14,9,5),sides=g.count(18,12,8)
  let last
  for(let k=0;k<=steps;k++){
    const [x,y,a,b]=section(track,k/steps),ring=[]
    const bind=blend(TAIL,TAIL+1,smooth(.2,.8,k/steps))
    for(let j=0;j<sides;j++){
      const f=TAU*j/sides
      ring.push(g.vertex(vec(x+a*cos(f),y-.016*cos(f)*(1-k/steps),b*sin(f)).add(dock),bind))
    }
    if(last)g.bridge(last,ring)
    if(!k||k===steps)g.cap(ring,vec(x,y,0).add(dock),bind,!k)
    last=ring
  }
}
// Round the rectangular saddle patches into the surrounding skin. The
// cannon, foot, neck profile and all secondary pieces are left alone.
function relax(g) {
  const {pos,indices}=g,buffer=new Float64Array(pos.length),count=new Uint16Array(pos.length/3)
  const iterations=g.count(8,4,2)
  for(let k=0;k<iterations;k++){
    buffer.fill(0)
    count.fill(0)
    for(let i=0;i<indices.length;i+=3)for(let j=0;j<3;j++){
      const a=indices[i+j],b=indices[i+(j+1)%3]
      count[a]++
      for(let d=0;d<3;d++)buffer[3*a+d]+=pos[3*b+d]
    }
    for(let i=0;i<count.length;i++){
      const x=pos[3*i],y=pos[3*i+1]
      const t=.59*smooth(.514,.658,y)*smooth(.117,.228,abs(x))*smooth(1.11,.96,y)
        +.47*smooth(.27,.415,x)*smooth(.67,.54,x)*smooth(1.053,1.21,y)
      if(t>0)for(let d=0;d<3;d++)pos[3*i+d]=mix(pos[3*i+d],buffer[3*i+d]/count[i],t)
    }
  }
}
// Restore the surface landmarks after smoothing the sockets. The spine
// of the scapula leads into the point of the shoulder. The hamstrings
// extend down and back from the hip, behind the line of the quadriceps.
function anatomy(pos,i) {
  const x=pos[i],y=pos[i+1],z=pos[i+2],l=abs(z)
  const lateral=smooth(.068,.155,l)
  const blade=x-.456+.64*(y-.941)
  const arm=x-.369-.22*(y-.79)
  const thigh=x+.453+.23*(y-.86)
  const stifle=bell((x+.302)/.083,(y-.723)/.075)
  const shoulder=.017*bell(blade/.052,(y-1.095)/.138)
    -.012*bell((blade+.146)/.052,(y-1.046)/.172)
    +.018*bell(arm/.086,(y-.852)/.143)
    -.014*bell((arm+.124)/.046,(y-.831)/.108)
    +.012*bell((x-.434)/.069,(y-.94)/.064)
  const haunch=.013*bell((thigh-.086)/.067,(y-.882)/.179)
    -.012*bell((thigh+.024)/.048,(y-.842)/.163)
    +.014*bell((thigh+.107)/.073,(y-.797)/.19)
    +.012*bell((x+.426)/.067,(y-1.085)/.074)
    -.011*bell((x+.227)/.066,(y-1.017)/.122)+.014*stifle
  const ribs=.0021*bell((x-.045)/.17,(y-.93)/.123)*cos(78*(x+.47*(y-.916)**2))
  pos[i+2]+=Math.sign(z)*lateral*(shoulder*smooth(.514,.433,x)+haunch+ribs)
  pos[i]+=.01*stifle*lateral+.021*bell((x+.712)/.075,l/.042)*bell((y-.937)/.154,0)
}

// The inner arm meets the sternum almost tangentially. Blending by
// loop number there would move adjacent points by several centimetres
// during a long step. Fit a single weight field over the relaxed skin.
function bindTrunk(g) {
  const {pos,regions}=g
  for(let j=0;j<regions.length;j++){
    const {name,start}=regions[j]
    if(name!=='body'&&name!=='leg')continue
    for(let i=start;i<regions[j+1].start;i++){
      if(pos[3*i+1]<.506)continue
      anatomy(pos,3*i)
      const x=pos[3*i],y=pos[3*i+1],z=pos[3*i+2]
      const front=x>0,leg=LEG+5*((front?0:2)+(z>0?1:0))
      const muscle=front?bell((x-.398+.22*(y-.88))/.173,(y-.88)/.259)
        :bell((x+.439-.09*(y-.89))/.216,(y-.913)/.302)
      const shift=.503*muscle*smooth(.012,.148,abs(z))*smooth(.133,.306,abs(x))
        *(front?smooth(.549,.417,x):1)
      const muscleEnd=front?smooth(.692+.084*smooth(.036,.14,abs(z)),.506,y):smooth(.871,.506,y)
      const amount=mix(shift,1,muscleEnd*smooth(.148,.285,abs(x))*smooth(0,.094,abs(z)+max(0,.65-y)))
      const joint=smooth(front?.791:.831,.542,y)
      const breathe=.85*bell((x-.085)/.26,(y-.92)/.29)*smooth(.56,.73,y)
      const wither=smooth(.278,.47,x)*smooth(1.05,1.278,y)
      const still=(1-amount)*(1-breathe)
      g.bind(i,[0,still*(1-wither),1,breathe*(1-amount),leg,amount*(1-joint),
        wither?WITHERS:leg+1,wither?still*wither:amount*joint])
    }
  }
}
export function buildBody(g) {
  throat(g,body(g))
  relax(g)
  bindTrunk(g)
  tail(g)
}
