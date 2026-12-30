import * as T from 'three'
import { ease, metres, mix, oval, profile, rgb, sat, sweep, tau } from './sculpt.mjs'
import { aquaticModel, link, sheet, unroll } from './aquatic.mjs'
import { faceSurface } from './sockets.mjs'

const {abs,cos,floor,max,min,sin,sqrt}=Math
// Sections run from the snout aft in thousandths of total length.
// Station, midline height, half depth, half width. Paired fins are
// attached to the lateral surface at their own stations.
const plans={
  'atlantic-herring':{
    length:260,eye:[93,19,24],jaw:[128,-20],gill:207,pectoral:[217,-35,148,19],pelvic:497,
    hues:[0x16394a,0x337984,0xb6ccd4,0xf2eee3,0x728a8a,0xdfd5a5],
    sections:[[0,9,0,0],[6,9,10,9],[26,6,24,17],[72,4,43,29],[123,4,59,38],[199,0,75,47],
      [288,-2,88,52],[397,-3,92,50],[507,0,86,44],[621,0,70,37],[755,1,42,21],
      [836,3,24,12],[881,4,23,9],[895,4,15,5],[902,4,0,0]],
    dorsal:[[379,548,15,[[435,162,0],[446,161,0],[499,133,0],[564,100,0],[576,92,0]]]],
    anal:[[663,830,17,[[702,-94,0],[753,-72,0],[824,-49,0],[858,-41,0]]]],
    tail:[[1000,113,0],[992,94,0],[970,64,0],[938,24,0],[922,4,0],[940,-17,0],[979,-67,0],[998,-102,0]]
  },
  'brown-trout':{
    length:320,eye:[101,23,20],jaw:[168,-27],gill:232,pectoral:[245,-36,131,27],pelvic:520,
    hues:[0x3e3822,0x88733c,0xccab68,0xffedc2,0xad7742,0xe6b552],
    sections:[[0,0,0,0],[6,0,13,16],[32,0,26,26],[77,0,46,40],[142,-1,65,56],
      [225,-1,83,70],[351,2,99,74],[459,3,97,68],[593,0,80,54],[725,1,56,37],
      [825,4,39,23],[865,5,39,17],[896,6,44,12],[910,6,29,6],[916,6,0,0]],
    dorsal:[[396,560,12,[[446,175,0],[468,180,0],[533,159,0],[590,125,0],[593,110,0]]],
      [747,789,4,[[760,68,0],[783,81,0],[801,79,0],[805,69,0],[795,53,0]]]],
    anal:[[655,747,10,[[708,-120,0],[737,-117,0],[783,-86,0],[789,-66,0]]]],
    tail:[[997,112,0],[1000,96,0],[991,66,0],[977,28,0],[974,5,0],[979,-22,0],[993,-72,0],[998,-97,0]]
  },
  'atlantic-mackerel':{
    length:355,eye:[108,14,25],jaw:[128,-20],gill:214,pectoral:[225,-5,115,22],pelvic:318,
    hues:[0x123748,0x3e9b9d,0xc0d0cc,0xf1eadb,0x536d6f,0xe5dcbe],
    sections:[[0,-3,0,0],[8,-3,8,7],[37,-3,23,17],[83,1,44,32],[137,3,61,44],
      [215,1,78,56],[324,0,89,61],[423,0,87,56],[553,1,71,41],[666,1,50,27],[790,0,26,14],
      [852,1,12,8],[889,1,15,7],[903,0,0,0]],
    dorsal:[[273,439,11,[[315,155,0],[332,151,0],[364,128,0],[409,103,0],[456,91,0]]],
      [571,678,12,[[621,106,0],[636,97,0],[664,71,0],[704,53,0]]]],
    anal:[[585,678,12,[[630,-89,0],[638,-86,0],[677,-61,0],[705,-47,0]]]],
    tail:[[999,98,0],[993,82,0],[961,41,0],[931,11,0],[927,0,0],[935,-15,0],[975,-57,0],[1000,-100,0]]
  },
  'atlantic-cod':{
    length:420,eye:[136,25,23],jaw:[193,-34],gill:278,pectoral:[280,-16,142,36],pelvic:223,
    hues:[0x483e2c,0x8c784f,0xb4a67d,0xf4edcf,0x94835a,0xd1bb7e],
    sections:[[0,2,0,0],[9,2,18,19],[38,-5,35,37],[98,-8,56,57],[169,-4,76,71],
      [261,-2,99,81],[358,-4,107,79],[459,-2,101,70],[578,2,86,52],[705,3,65,41],
      [818,6,40,24],[875,6,29,18],[913,5,37,11],[931,5,0,0]],
    dorsal:[[293,438,12,[[341,162,0],[364,168,0],[401,154,0],[433,124,0],[448,116,0]]],
      [456,669,17,[[494,132,0],[541,131,0],[601,116,0],[664,96,0],[681,78,0]]],
      [691,841,15,[[721,96,0],[751,97,0],[807,83,0],[853,59,0],[861,43,0]]]],
    anal:[[445,665,18,[[487,-125,0],[514,-127,0],[569,-119,0],[639,-96,0],[678,-74,0]]],
      [682,842,16,[[722,-86,0],[750,-86,0],[810,-67,0],[853,-44,0],[858,-33,0]]]],
    tail:[[984,82,0],[994,69,0],[999,34,0],[1000,4,0],[998,-40,0],[992,-62,0],[983,-73,0]]
  },
  'european-sea-bass':{
    length:450,eye:[103,26,22],jaw:[156,-29],gill:248,pectoral:[254,-22,153,29],pelvic:285,
    hues:[0x293d45,0x5e8086,0xc2cbca,0xf1edda,0x6a726a,0xd6c281],
    sections:[[0,-3,0,0],[8,0,14,17],[37,1,32,31],[75,2,51,43],[127,4,68,54],[189,5,88,64],
      [254,2,101,69],[353,-1,111,72],[441,-2,107,65],[550,0,94,55],[682,1,73,43],
      [780,2,46,26],[843,2,36,19],[876,2,38,12],[895,2,0,0]],
    dorsal:[[308,501,9,[[328,146,0],[363,185,0],[405,177,0],[459,145,0],[513,111,0]]],
      [516,702,13,[[543,145,0],[561,150,0],[635,130,0],[716,92,0],[738,68,0]]]],
    anal:[[593,731,12,[[625,-127,0],[638,-129,0],[698,-109,0],[755,-71,0]]]],
    tail:[[999,117,0],[998,98,0],[974,61,0],[948,22,0],[944,1,0],[954,-27,0],[982,-76,0],[1000,-108,0]]
  },
  'european-eel':{
    length:500,eye:[48,7.6,6.9],jaw:[81,-4.7],gill:119,pectoral:[124,-2,53,13],
    hues:[0x373a21,0x65643b,0x908455,0xe7d697,0x766f48,0xb2a16b],
    sections:[[0,-2,0,0],[3,-2,5,6],[12,-1,9,10],[32,0,13,14],[64,0,17,19],
      [114,-1,20,20],[181,0,23,23],[249,0,25,24],[330,0,26,25],[475,0,26,22],[569,0,25,20],
      [674,1,23,17],[769,1,20,14],[857,0,15,10],[927,0,10,6],[973,0,5,3],[990,0,0,0]],
    dorsal:[],anal:[]
  }
}

// Monotone cubic radii keep the peduncle narrow without creasing the shoulder.
function sections(path){
  const slopes=path.map((p,i)=>{
    const a=path[max(0,i-1)],b=path[min(path.length-1,i+1)]
    return p.map((val,j)=>{
      const lo=(val-a[j])/(p[0]-a[0]),hi=(b[j]-val)/(b[0]-p[0])
      return i===0?hi:i===path.length-1?lo:lo*hi<=0?0:2*lo*hi/(lo+hi)
    })
  })
  return x=>{
    let i=0
    while(i+2<path.length&&path[i+1][0]<x)i++
    const a=path[i],b=path[i+1],d=b[0]-a[0],u=sat((x-a[0])/d),v=1-u
    const at=j=>mix(a[j],b[j],u*u*(3-2*u))+d*u*v*(slopes[i][j]*v-slopes[i+1][j]*u)
    return [at(1),at(2),at(3)]
  }
}

function markings(g){
  if(g.key!=='brown-trout')return []
  const out=[]
  let seed=873
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  // Large pale-ringed red flank spots, smaller dark dorsal maculae.
  for(let side of [-1,1]) for(let row=0;row<6;row++){
    const step=row===0?58:row<3?51:43
    for(let x=129+rand()*step;x<851;x+=step*(.75+rand()*.63)){
      const [cy,ry]=g.cut(x),y=cy+ry*(-.37+row*.239+.2*(rand()-.5))
      const red=x>244&&row<3&&rand()<.52
      if(row===0&&(!red||x<310)||x<240&&row<3||rand()<.11)continue
      const r=min(ry*.13,(red?5.1:4.4)*(1+rand()*.83))
      const t=Math.acos((y-cy)/ry)
      // Centres and radii on the unrolled flank. The same pigment mask
      // covers both sides without duplicating any geometry at each spot.
      out.push([x/1000,side>0?t/tau:1-t/tau,r/1000,r*.92/(tau*ry*sin(t)),red])
    }
  }
  return out
}

function trunk(g){
  const {root,plan,key,far,cut,bind,hues}=g
  const [back,shoulder,silver,belly]=hues,c=rgb(0),shadow=rgb(0x342d1e)
  const trout=key==='brown-trout',eel=key==='european-eel'
  if(trout)g.anchors.spots=markings(g)
  const mackerel=key==='atlantic-mackerel',cod=key==='atlantic-cod',bass=key==='european-sea-bass'
  const ink=rgb(0x0b2433),chalk=rgb(0xfaf0d7),kelp=rgb(0x675332)
  const end=plan.sections.at(-1)[0],coarse=trout||cod||bass||eel
  const cols=far?(coarse?12:6):eel?42:trout?56:cod?74:58
  const rows=far?(coarse?39:mackerel?24:plan.sections.length-1):trout?159:mackerel?245:cod?204:eel?194:168
  const mesh=sheet(root,rows,cols,(u,v,put,i)=>{
    const station=far&&!coarse&&!mackerel?plan.sections[i][0]:end*mix(u,.5-.5*cos(u*Math.PI),eel&&!far?.61:.32)
    let a=cos(tau*v),b=sin(tau*v)
    if(far&&abs(a-.5)<.001){
      // Keep the edge of a coarse section through the eye centre.
      // An edge crossing the pupil away from its centre can obscure
      // part of the fan and leave a detached sliver above the eye.
      const [ex,ey,r]=plan.eye
      // A second section passes through the bass's opercular spot.
      const mark=bass&&station>170
      const w=ease(mark?54:r*3.5,mark?12:r*2,abs(station-(mark?228:ex)))
      if(w>0){
        const [cy,ry]=cut(station)
        a=mix(a,min(.72,((mark?28:ey)-cy)/ry),w)
        b=Math.sign(b)*sqrt(1-a*a)
      }
    }
    // Let the longitudinal samples follow the meander of each stripe.
    // A diagonal colour boundary otherwise stair-steps over the flank.
    const warp=mackerel?(.38*a+.18*sin(8*a+.034*station)+.045*sin(.081*station+14*a))*
      ease(-.45,.18,a)*ease(172,253,station)*(1-ease(752,857,station)):0
    const x=station-warp*31
    const [cy,ry,rz]=cut(x),y=cy+ry*a
    const lateral=ease(plan.gill-12,plan.gill+18,x)*(1-ease(822,end,x))
    const band=a-.051*sin(.011*x)
    c.copy(belly).lerp(silver,ease(-.88,-.06,a)).lerp(shoulder,ease(.08,.72,band))
      .lerp(back,ease(.49,.97,band))
    const fold=ease(.115,.006,abs(a-.014*sin(x*.02)))*lateral
    const t=12*Math.acos(a)/Math.PI+.19*sin(.014*x)
    const row=floor(t),dy=t-row-.5,dx=x/(trout?12.3:17.2)+.5*(row&1)+dy*dy*.89
    const flake=cos(tau*dx),edge=max(0,flake)**5,grain=sin(79.4*row+44.27*floor(dx))
    let gain=1+.09*sin(x*.071+14*a)*ease(.36,.9,a)
    if(!far&&!eel)gain+=lateral*((.036*grain-.041*edge-.035*dy)*(trout?.79:1.25)-.097*fold)
    if(trout){
      c.lerp(shadow,.146*lateral*max(0,sin(.065*x-.69*a))**2*ease(.62,0,abs(a)))
    }else if(mackerel){
      // Narrow vermiculations stop above the lateral line. The separate
      // blue-green shoulder extends between them down to the silver.
      const start=.18+.055*sin(.069*x)+.035*sin(.187*x)
      const bars=station*.0323+.23*sin(.022*station)
      const band=ease(start-.075,start+.068,a)*ease(169,225,x)*(1-ease(767,842,x))
      const dark=ease(-.04,.71,cos(tau*bars))
      c.lerp(shoulder,.58*band).lerp(ink,band*(far?(i%2?.83:.09):.93*dark))
      c.lerp(belly,.63*ease(.086,.015,abs(a+.17)))
    }else if(cod){
      const flank=.28*ease(603,296,x)-.018
      const stain=sin(.087*x+6*a+2*sin(.023*x))+cos(.213*x-17*a+sin(.095*x))+sin(.111*x+26*a)
      const patch=ease(-.76,.08,a)*ease(28,114,x)
      c.lerp(kelp,patch*ease(-.19,1.42,stain)).lerp(shadow,.72*patch*ease(1.13,2.4,stain))
      c.lerp(chalk,ease(.086,.008,abs(a-flank))*ease(254,288,x)*.9)
      gain*=1+.083*patch*sin(.31*x+sin(66*a))
    }else if(bass){
      const spot=((x-228)/14)**2+((y-28)/10)**2
      c.lerp(ink,.98*ease(1.6,.65,spot)).lerp(ink,.27*fold)
      c.lerp(belly,.5*ease(.097,.024,abs(a+.11)))
    }else if(eel){
      c.lerp(back,.48*ease(-.6,.42,a)).lerp(belly,.7*ease(-.44,-.81,a))
      c.lerp(shoulder,.32*ease(.24,.02,abs(a-.06))*ease(116,151,x))
      gain=1+.068*cos(x*.081+1.6*a)*sin(.137*x+11*a)
    }else{
      // The blue shoulder fades into a broad band of mirror scales.
      c.lerp(silver,.66*ease(.56,.19,abs(a-.13))*lateral)
      c.lerp(shoulder,.18*ease(.044,.014,abs(a-.32))*lateral)
      c.lerp(belly,.48*ease(.14,.02,abs(a+.19))*lateral)
      gain-=.12*ease(.17,0,abs(x/1000-.204))*ease(-.69,.55,a)
    }
    const relief=far||eel?0:lateral*((trout?.087:.17)*flake+.36*fold)*ease(.15,.43,abs(b))
    if(!far&&x<plan.gill+6){
      const [ex,ey,r]=plan.eye
      const orbit=((x-ex)/(1.46*r))**2+((y-ey)/(1.4*r))**2
      const cheek=ease(plan.gill-124,plan.gill-43,x)*ease(plan.gill+6,plan.gill-4,x)
      c.lerp(back,.48*ease(1.37,.67,orbit)).lerp(shoulder,.42*cheek*ease(-.4,.63,a))
      c.lerp(belly,.32*cheek*ease(.026,-.55,a))
      gain*=1+.073*sin(11*a+.136*x)*cheek+.11*ease(.8,.23,a)*ease(-.52,.23,a)
    }
    put(500-x,y+a*relief,b*(rz+relief+(far?0:g.relief(x,y))),c,1,gain)
  },bind,{wrap:far&&!trout,flip:true})
  if(far){
    // At low resolution an ideal ellipse can sit clear of a six-sided
    // section. Seat the eye on the actual polygon of the distant cheek.
    const right=faceSurface(mesh.geometry,184),left=faceSurface(mesh.geometry.clone().scale(1,1,-1),184)
    g.farCheek=(x,y,s)=>(s>0?right:left)(500-x,y)
  }
  if(!far||trout)g.flank=unroll(mesh.geometry,rows,cols,x=>(500-x)*.001)
}

function cheek(g,s){
  const {root,plan,far,wrap,hues,bind}=g,[x,y,r]=plan.eye,[jaw,chin]=plan.jaw
  const eel=g.key==='european-eel'
  const [back,,silver,belly,,iris]=hues
  const pupil=rgb(0x060d12),line=rgb(0x28251c),eye=rgb(0),socket=rgb(0x1b2425)
  const z=wrap(x,y)
  g.anchors.eyes.push(metres([500-x,y,s*z].map(v=>v*plan.length/1000)))
  if(far){
    // A flush eye still reads in silhouette at the first LOD transition.
    const rim=r*(eel?.72:.85)
    const cap=sheet(root,1,8,(u,v,put)=>{
      const xx=x+rim*u*cos(tau*v),yy=y+rim*u*sin(tau*v)
      put(500-xx,yy,s*(g.farCheek(xx,yy,s)+r*mix(.398,-.011,u)),u?socket:pupil)
    },bind,{wrap:true,flip:s<0})
    const normals=cap.geometry.attributes.normal
    const centre=new T.Vector3(),n=new T.Vector3()
    for(let i=0;i<8;i++)centre.add(n.fromBufferAttribute(normals,i))
    centre.normalize()
    for(let i=0;i<8;i++)normals.setXYZ(i,centre.x,centre.y,centre.z)
    return
  }
  const rings=[[0,.377,pupil],[.41,.349,pupil],[.56,.296,pupil],[.593,.276,socket],[.625,.268,iris],
    [.751,.211,iris],[.814,.183,belly],[.882,.151,iris],[.96,.104,socket],[1,.061,socket],[1.112,-.039,silver]]
  sheet(root,rings.length-1,56,(_u,v,put,i)=>{
    const [rho,h,color]=rings[i],a=cos(tau*v),b=sin(tau*v)
    const xx=x+r*(rho*a-.08*(1-rho)),yy=y+r*(rho*b-.024)
    eye.copy(color)
    if(i>=4&&i<8){
      const bars=sin(tau*23*v+1.4*cos(tau*4*v))+.65*cos(tau*18*v)
      eye.lerp(back,.24+.63*ease(.09,.94,b)).lerp(silver,.32*ease(-.42,-.8,b))
        .multiplyScalar(.82+.21*bars)
    }else if(i<=2)eye.lerp(back,.18*ease(.08,.57,rho*b))
    else if(i>=8)eye.lerp(silver,.36*ease(.41,-.98,b))
    put(500-xx,yy,s*(wrap(xx,yy)+r*h),eye)
  },bind,{wrap:true,flip:s<0})
  for(const [dx,dy,w] of [[-.19,.28,.073],[.212,-.296,.036]]){
    const xx=x+r*dx,yy=y+r*dy
    oval(root,[500-xx,yy,s*(wrap(xx,yy)+r*.35)],[r*w,r*w*.77,r*w*.46],0xfffbee,9).userData.bind=bind
  }
  // A folded edge undercuts the flap. Its two margins sink back into the
  // cheek. Pigment and height both taper towards the ends of the crease.
  const seam=(curve,width,depth,ink,gloss)=>{
    const tint=rgb(0),shade=ink.clone().lerp(silver,.103)
    const bands=[[-1,-.28,silver,.16],[-.52,.48,gloss,.71],[-.25,.84,gloss,.89],[-.09,.49,shade,.93],
      [.09,.29,ink,.97],[.29,.33,shade,.79],[.62,.24,silver,.37],[1,-.25,silver,.14]]
    sheet(root,49,bands.length-1,(t,v,put,i,j)=>{
      const [at,h,col,opacity]=bands[j],[x,y]=profile(curve,t)
      const [x0,y0]=profile(curve,max(0,t-.004)),[x1,y1]=profile(curve,min(1,t+.004))
      const end=sin(Math.PI*t)**.54,k=at*width*(.17+.83*end)/max(.001,Math.hypot(x1-x0,y1-y0))
      const xx=max(.12,x-(y1-y0)*k),yy=y+(x1-x0)*k
      tint.copy(col).lerp(back,.52*ease(6,63,yy)).lerp(belly,.17*ease(-10,-50,yy))
      put(500-xx,yy,s*(wrap(xx,yy)+h*depth*(.53+.47*end)),tint,opacity*ease(0,.52,end))
    },bind,{flip:s>0})
  }
  const u=plan.gill,lo=g.cut(u)[1]
  const slash=eel?[[u-3,6],[u,2],[u-1,-4],[u-4,-9]]:
    [[u-37,lo*.69],[u-12,lo*.45],[u,lo*.02],[u-5,-lo*.36],[u-26,-lo*.65],[u-59,-lo*.74]]
  seam(slash,eel?2.45:7.13,eel?1.08:2.6,line,belly)
  if(!eel)seam([[u-52,lo*.46],[u-45,lo*.21],[u-46,-lo*.11],[u-54,-lo*.29],[u-66,-lo*.41]],3.4,1.3,back,silver)
  const cy=g.cut(0)[0],lip=[[.27,cy],[7,mix(cy,chin,.19)],[jaw*.34,chin*.43],[jaw*.72,chin*.93],[jaw*.95,chin],[jaw,chin-4.1]]
  seam(lip,eel?2.1:6.42,eel?1.24:2.95,line,belly)
  if(!eel)seam([[jaw,chin-3.5],[jaw-14,chin-7.9],[jaw-48,chin-9],[jaw*.42,chin*.94]],3.37,1.54,back,silver)
  if(eel){
    const z=wrap(12,2)
    // Tubular front naris, with a folded rim and a recessed opening.
    const tube=[[487,1.9,z-2.1,2.1],[489,2.1,z+.13,1.73],[492,2.9,z+.97,1.23],
      [495.41,4.46,z+1.96,1.42],[495.55,4.5,z+2,.88],[494.12,3.8,z+1.57,.14]]
    sheet(root,15,12,(u,v,put)=>{
      const [x,y,a,r]=profile(tube,u),b=r*cos(tau*v),d=r*sin(tau*v)
      put(x-.36*b-.28*d,y+b,s*(a+d),eye.copy(back).lerp(silver,.6*ease(.43,.64,u)).lerp(pupil,ease(.7,.82,u)))
    },bind,{wrap:true,flip:s>0})
    for(const [xx,yy] of [[11,-4.5],[21,-5.7],[33,-6.83],[47,-8.32],[62,-9.41],[77,-10.18],[88,-7.41],[91,1.4],[83,8.2]]){
      oval(root,[500-xx,yy,s*wrap(xx,yy)],[.51,.43,.32],0x383528,6).userData.bind=bind
    }
  }
  for(const [xx,yy,rr] of [[x-1.83*r,y*.67,r*.123],[x-2.17*r,y*.47,r*.064]])
    oval(root,[500-xx,yy,s*wrap(xx,yy)],[rr*1.35,rr,rr*.6],0x383526,8).userData.bind=bind
}

// Each raised ridge is part of the fan. Four samples across a ray give it
// a sunlit edge, a dark shaft and a translucent, slightly cupped web.
function fan(g,base,edge,n,hue,bind=g.bind,bow=1,soft=false,spiny=false){
  const {root,far}=g,tint=rgb(0),bone=rgb(0xf0dda8)
  const count=far?max(3,edge.length-1):n*4
  sheet(root,far?1:6,count,(u,v,put,i,j)=>{
    const a=base(v),b=profile(edge,v),ridge=!far&&!soft&&(j%4===0||j===count)
    const fold=sin(u*Math.PI),tip=ease(.68,1,u)
    const branch=!far&&!soft&&j%4===2?ease(.42,.91,u):0
    const gap=far||soft?0:(spiny?.135:.029)*(1-.58*branch)*sin(Math.PI*v*n)**2
    const reach=u-tip*(gap+(!far&&!soft?.008*sin(3.71*v*n):0))
    const x=mix(a[0],b[0],reach),y=mix(a[1],b[1],reach)
    const z=mix(a[2],b[2],reach)+(bow+(ridge?.74:.38*branch))*fold
    tint.copy(hue).lerp(bone,soft?.08:ridge?.27:.025+.15*branch)
    if(!far&&g.key==='brown-trout'&&a[1]>40&&!soft)
      tint.multiplyScalar(1-.51*max(0,sin(x*.21)*sin(y*.26))**3)
    const gain=(.72+.33*u)*(ridge?.79:j%4===1?1.13:1)*(far?1:1+.059*sin(v*61+3.1*u))
    put(500-x,y,z,tint,soft?.94:ridge?.93-.21*tip:.8-.49*tip+.21*branch,gain)
  },bind)
}

// On an eel the dorsal, caudal and anal fin form one uninterrupted
// ribbon. The outer edge passes the end of the body at the turnaround.
function eelFin(g){
  const {root,cut,far,bind,hues}=g
  const tint=rgb(0),edge=rgb(0xdac990)
  const columns=far?56:384,apex=Math.round(.57*columns)
  sheet(root,far?1:5,columns,(u,v,put,i,j)=>{
    const dir=j<apex?1:-1,k=dir===1?j/apex:(columns-j)/(columns-apex)
    const x=mix(dir===1?305:445,990,k)
    const [cy,h]=cut(x),end=ease(965,990,x),ray=j%3===0&&!far
    const height=(dir===1?14:11)*ease(0,.085,k)*(1-.18*ease(.81,.98,k))
    const y=cy+dir*max(0,h-(far?.99:.36)+u*height*sqrt(1-end))
    tint.copy(hues[4]).lerp(edge,.56*ease(.67,1,u))
    put(500-x-u*10*end,y,.47*sin(Math.PI*u),tint,.94-.31*u,ray?.73:1)
  },bind)
}

function fins(g){
  const {plan,hues,cut,wrap,far,anchors}=g
  const eel=g.key==='european-eel',cod=g.key==='atlantic-cod',mackerel=g.key==='atlantic-mackerel'
  const [,,silver,,fin]=hues
  const base=(x,dir,z=0)=>{
    const [cy,h,r]=cut(x)
    return [x,cy+dir*(h*sqrt(max(0,1-(z/r)**2))-(far?3:.83)),z]
  }
  for(const dir of [1,-1])for(const [start,end,rays,edge] of dir===1?plan.dorsal:plan.anal)
    fan(g,t=>base(mix(start,end,t),dir),edge,rays,fin,g.bind,1.35,rays<6,
      dir===1&&start<350&&(mackerel||g.key==='european-sea-bass'))
  if(mackerel)for(const dir of [1,-1])for(let i=0;i<5;i++){
    const x=696+i*30,h=cut(x)[1]
    fan(g,t=>base(x+17*t,dir),[[x+14,dir*(h+9),0],[x+22,dir*(h+6),0],[x+27,dir*(h-2),0]],2,fin,g.bind,.35,true)
  }
  const last=plan.sections.at(-3),root=last[0]-13
  if(eel)eelFin(g)
  else fan(g,t=>[root-6*cos(tau*t),last[1]+last[2]*.73*(1-2*t),0],plan.tail,19,fin,g.bind,2.51)
  if(cod){
    const [cy,h]=cut(81),y=cy-h
    anchors.barbel=metres([419,y,0].map(v=>v*plan.length/1000))
    sweep(g.root,[[419,y+2,0,3.8],[418,y-12,0,3.13],[409,y-27,0,2.05],[398,y-35,0,.33]],
      far?4:14,far?4:8,u=>u<.1?hues[2]:hues[3]).mesh.userData.bind=g.bind
  }
  for(const s of [1,-1]){
    const [x,y,length,reach]=plan.pectoral,z=wrap(x,y),u=plan.pelvic
    const a=[500-x,y,s*z]
    anchors.pectoral.push(metres(a.map(v=>v*plan.length/1000)))
    const blade=(dx,dy,dz)=>[x+length*dx,y+dy*(eel?.47:1),s*(z+reach*dz)]
    fan(g,t=>{
      const xx=x+8*t,yy=y+(13-29*t)*(eel?.48:1)
      return [xx,yy,s*(far?g.farCheek(xx,yy,s)-.55:wrap(xx,yy)-1.9)]
    },[blade(.93,20,.89),blade(1,13,1),blade(.87,-4,1.18),blade(.61,-21,1),blade(.32,-28,.71)],
    13,fin.clone().lerp(silver,.17),anchors.spine.length+(s<0?1:0),s*3.4)
    if(u){
      const h=cut(u)[1]
      const edge=cod?[[u+76,-h-46,s*41],[u+105,-h-51,s*37],[u+114,-h-39,s*34],[u+92,-h-12,s*27]]:
        [[u+69,-h-42,s*32],[u+87,-h-38,s*35],[u+113,-h-12,s*33],[u+104,-h+6,s*26]]
      fan(g,t=>base(u+t*36,-1,s*(10+5*t)),edge,9,fin,g.bind,s*1.4)
    }
  }
}

export function buildSwimmer(key,far=false){
  const plan=plans[key]
  if(!plan)throw new RangeError('Unknown swimmer '+key)
  const root=new T.Group(),cut=sections(plan.sections),scale=plan.length/1000
  root.scale.setScalar(scale)
  const eel=key==='european-eel',count=eel?25:14,start=eel?.08:.13
  const spine=Array.from({length:count},(_,i)=>(.5-(start+(1-start)*i/(count-1)))*plan.length*.001)
  const anchors={aquatic:true,skin:spine.length+2,spine,eyes:[],pectoral:[],
    nose:metres([500,plan.sections[0][1],0].map(v=>scale*v)),tail:spine.at(-1)}
  const step=spine[0]-spine[1]
  function bind(p,i,bones,weights){
    const u=(spine[0]-.001*p.x)/step,j=min(spine.length-2,max(0,floor(u)))
    link(bones,weights,j,j+1,u-j)
  }
  const relief=(u,y)=>{
    if(u>plan.gill+6)return 0
    const [ex,ey,r]=plan.eye
    const d=((u-ex)/r)**2+((y-ey)/r)**2
    const cheek=ease(plan.gill-116,plan.gill-46,u)*ease(plan.gill+1,plan.gill-7,u)
    return r*(.19*cheek*ease(2.6,0,abs(y/r))-.067*ease(1.31,.91,d)+.083*ease(.33,0,abs(1.27-d)))
  }
  const wrap=(u,y)=>{
    const [cy,ry,rz]=cut(u)
    return (rz+relief(u,y))*sqrt(max(0,1-((y-cy)/max(.001,ry))**2))
  }
  const g={key,plan,root,far,anchors,cut,wrap,bind,relief,hues:plan.hues.map(rgb)}
  trunk(g)
  for(const side of [-1,1])cheek(g,side)
  fins(g)
  const silver=key==='atlantic-herring'||key==='atlantic-mackerel'||key==='european-sea-bass'
  return aquaticModel(root,anchors,plan.length,-(eel?.048:.15)*plan.length,[0,0,0],.79*plan.length,
    {name:'Scales and fin rays',roughness:silver?.249:eel?.271:.353,metalness:silver?.356:.117,
      transparent:!far,flank:g.flank})
}
