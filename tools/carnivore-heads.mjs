import * as T from 'three'
import {grid,oval,sweep,profile,ease,tau,pi,rgb,mix,sat} from './sculpt.mjs'
import {socket,faceSurface} from './sockets.mjs'

const {sin,cos,hypot,abs,min,max,exp}=Math
const black=rgb(0x151415),cream=rgb(0xffefd7),white=rgb(0xf8f2e5),nut=rgb(0xa87242)
const buffTint=rgb(0xd8a16c)
const rust=rgb(0x9a572e),lip=rgb(0x27171a),pink=rgb(0xc78273),chin=rgb(0xe4c49b)
const patch=(x,y,a,b,w,h)=>exp(-(((x-a)/w)**2+((y-b)/h)**2))

export function facialVolume(field,s) {
  const {head:[hx,hy],skull:k,cat,bear,bandit,fox,kit,lynx,reach:L,short,maskDog,airedale,chow,pom,spitz}=s
  const p=(x,y,z=0)=>[hx+x*k,hy+y*k,z*k]
  const ball=(q,r,soft,angle=0)=>field.ball(4,p(...q),r.map(v=>v*k),soft*k,angle)
  const link=(u,v,r1,r2,soft)=>field.link(4,p(...u),p(...v),r1*k,r2*k,soft*k)
  const w=s.persian?54:s.siam?kit?43:38:s.forest?48:cat?kit?48:lynx?49:46:bear?48:fox?38:s.lab?47:s.berner?48:s.puppy?46:short?37:airedale?35.5:chow?53:pom?43:42
  const h=s.persian?49:s.siam?40:cat?kit?48:44:bear?46:bandit?39:s.berner?43:s.lab?41:s.puppy?46:s.terrier?39:s.farmDog?41:short?36:airedale?34:chow?42:pom?42:45
  const low=(s.nose[1]-hy)/k
  Object.assign(s,{p,w,h,low})
  const eyeX=s.persian?41.12:s.siam?39.7:s.forest?40.4:cat?42:bear?43:fox?44:airedale?45:chow?43:pom?42:46
  const eyeY=s.persian?5.27:s.siam?4.98:cat?6.41:bear?8.67:short?8:airedale?7.6:chow?8.2:pom?8.6:s.drop?8.91:9.51
  const eyeZ=s.persian?20.72:s.siam?16.59:cat?kit?18.35:18.33:bear?25.7:fox?20.19:s.berner||s.lab?23.48:chow?25.2:pom?20.6:airedale?20.4:21.1
  s.eye=[eyeX,eyeY,eyeZ,s.persian?9.69:s.siam?kit?8.12:7.81:cat?kit?8.563:lynx?7.56:8.351:bear?5.39:bandit?6.48:fox?6.86:s.puppy?7.91:s.berner?7.73:airedale?6.5:chow?6.3:pom?6.8:s.drop?7.38:7.02]
  const front=s.siam?14.16:s.persian?15.39:cat?16.63:bear?20.69:bandit?13.76:fox?11.2:maskDog?14.1:short?12.7:s.berner?21.4:s.lab?19.7:s.terrier?15.7:s.puppy?16.1:airedale?19.2:chow?21:pom?11.9:16.68
  s.front=front
  const cheek=s.siam?.729:s.forest?.946:s.persian?1.097:cat?lynx?1.08:1:bear?1.21:s.heavy?1.115:1
  // Sloped braincase, a narrow nasal bridge, and the upward sweep of
  // the masseter on either side leave the muzzle free of the cheeks.
  ball([1,4],[cat?39:45,h*.948,w*.927],11,-.126)
  ball([14,-1],[s.siam?28:cat?31:34,h*.79,w*(s.siam?.806:.962)],7,-.321)
  ball([21,12],[s.persian?25.31:cat?23.6:25,s.siam?17:cat?21:23,w*.771],7,-.469)
  ball([27,-12],[cat?23:26,cat?19:23,w*(s.siam?.666:.771)],6,-.232)
  if(s.siam){
    ball([3,5],[27.5,31,42.4],6.9,-.319)
    ball([13,15],[24,24,38],8.74)
  }
  if(s.drop){
    // Occipital ridge, brows, short stop and the two planes of the
    // nasal bridge. The jowls turn down alongside the lower lip.
    const broad=s.lab||s.berner
    ball([-6,6],[s.puppy?43:48,h*.82,w*(broad?1.034:.982)],8,-.028)
    ball([19,-7],[broad?34:29,h*.643,w*.847],6,-.18)
    ball([27,11],[24.69,18.3,w*.609],6,-.33)
    const stop=s.puppy?42:broad?49:46
    link([stop,3],[L-8,low+3],front*.783,front*.601,5.1)
    for(const sign of [-1,1]){
      ball([eyeX-11,eyeY+8,sign*eyeZ],[13,8.86,13],5,-.3)
      ball([eyeX-18,eyeY-11,sign*(eyeZ+7)],[19.9,14.4,11],6,-.157)
      link([L-12,low-7,sign*front*.715],[L*.56,low-4,sign*front*.757],
        front*.574,front*.739,4.1)
      if(broad)ball([L-19,low-10,sign*front*.639],[15,11.31,13],6.1,-.218)
      if(s.terrier)ball([-7,26,sign*26],[14,15.77,12],9.1,-.13)
    }
  }
  if(airedale){
    // Long, flat skull and a foreface of equal length. Fill the muzzle
    // below the eyes, then square its end with the whiskers of both lips.
    ball([4,15],[52,21,28],9,-.02)
    link([28,13],[L-14,low+11],15.5,13.2,6)
    link([42,-4],[L-13,low-5],18.5,17.4,7)
    for(const sign of [-1,1]){
      ball([L-23,low-11,sign*11.5],[28,16.5,11.5],7,-.04)
      ball([eyeX-4,eyeY+9,sign*(eyeZ-4)],[13,5.6,8.4],4,.16)
    }
  }
  if(chow){
    // Broad flat skull, padded brow and a deep muzzle that stays square
    // to its end. Keep a third of the head in front of the eyes.
    ball([-2,14],[44,29,49],10,.03)
    link([38,-9],[L-21,low-1],21,19.5,6)
    ball([25,14],[21,20,39],7,-.1)
    for(const sign of [-1,1]){
      ball([eyeX-9,eyeY+12,sign*(eyeZ-3)],[17,8,15],6,-.42)
      ball([L-21,low-9,sign*12],[21,17,14],7,-.03)
      ball([7,-16,sign*39],[28,29,20],10,-.3)
    }
    ball([36,18,0],[10,8,8],7,-.7)
  }
  if(pom){
    // A fox's wedge on a rounded skull. The coat widens the cheeks.
    ball([1,9],[38,36,40],8,-.06)
    for(const sign of [-1,1])ball([4,-11,sign*30],[27,27,20],10,-.3)
    link([34,1],[L-9,low+1],17,9.4,8)
  }
  if(s.siam||s.forest) {
    // Bridge flows from the forehead into a tapered, triangular nose.
    link([17,15],[L-5,low+4],17.37,7.16,4.6)
    ball([3,18],[29,19,w*.97],7,-.157)
  }
  if(s.persian){
    ball([4,6],[41,42,55],7,.08)
    ball([8,-13],[33,36,55],10)
    ball([20,23],[27,19,39],7,-.4)
    for(const sign of [-1,1]){
      ball([16,26,sign*31],[20,19,22],9,.026)
      ball([37,17,sign*23],[12,7,17],6,-.494)
      ball([37,-13,sign*12],[17,12,16],5)
    }
  }
  link([24,6],[L-front*.816,low+1.79],cat?15.3:bear?21.4:18.7,front*.757,6)
  ball([L-front*.911,low-1.6],[front*.847,front*.655,front*.977],3.7,-.117)
  ball([L-front*1.168,low+front*.452],[front*1.211,front*.416,front*.637],4.114,-.303)
  for(const sign of [-1,1]){
    ball([eyeX-(cat?12.026:14.634),eyeY+7.86,sign*(eyeZ+1.99)],[15.71,7.828,12.715],8.133,-.284)
    ball([eyeX-(cat?13.27:12.86),eyeY-3.8,sign*(eyeZ+1.784)],[13.96,12.873,14.427],6.147,-.147)
    ball([20,-5.27,sign*w*(s.siam?.534:.704)],[cat?21:23,cat?17:21,w*(cat?.382:.346)*cheek],5.56,-.366)
    ball([8,-10.63,sign*w*(s.siam?.518:.667)],[cat?21:24,cat?21:25,w*.392*cheek],6.474,-.662)
    if(s.longhair)ball([4,-14,sign*w*.726],[24,28,21],9,-.47)
    const half=front*(cat?.625:.491)
    ball([L-front*.764,low-(cat?6.27:4.437),sign*half],
      [front*.82,front*(cat?.631:.676),front*(cat?.707:.844)],2.86,-.143)
  }
  if(cat)ball([L-26,-22],[20.8,13.48,23.36],6.35,-.311)
  else ball([L*.548,low-.187],[L*.182,front*1.054,front*1.276],6,-.143)
}


export function mask(s,c,X,Y,Z){
  const {head:[hx,hy],skull:k,eye:[ex,ey,ez,r],low,cat,bear,bandit,fox,kit,lynx,wild,
    collie,shepherd,short,maskDog,reach:L,colors:[back,side,bib,dark]}=s
  if(X<hx-32*k)return c
  const x=(X-hx)/k,y=(Y-hy)/k,z=abs(Z)/k
  const face=ease(-32,14,x)
  const pupil=hypot((x-ex)/(r*1.72),(y-ey)/(r*1.35),(z-ez)/(r*1.636))
  const eyeLine=ease(ex-48,ex-18,x)*ease(ex+16,ex+7,x)
  const lip=ease(L*.51,L*.91,x)*ease(low+3.18,low-6.713,y)
  const cheek=patch(x,y,ex-17,ey-23,24,16)
  const brow=patch(x,y,ex-5,ey+11,16,6.1)*ease(8,19,z)
  const blaze=ease(21,4,z)*ease(24,43,x)
  const base=side.clone().lerp(back,.38+.39*ease(13,42,y))
  if(s.blackCat){
    base.copy(side).lerp(back,.2).lerp(dark,.2)
    base.lerp(black,.11*ease(1.3,.54,pupil))
  }else if(s.whiteCat){
    base.copy(side).lerp(back,.08).lerp(bib,.1*lip)
    base.lerp(cream,.12*ease(1.6,.7,pupil))
  }else if(s.calico){
    const q=Z/k-.19*y+1.1*cos(.24*x+.26*y)
    const cap=ease(-16,4,y+z*.37)*ease(7.6,13,z-.21*y)*ease(66,47,x)
    base.copy(side).lerp(q>0?dark:rust,cap)
    base.lerp(cream,.21*blaze)
  }else if(s.airedale){
    // Rich tan head. The saddle stops at the occiput and a little
    // grizzle darkens the crown and the outer edge of the brows.
    base.copy(side).lerp(bib,.36*cheek+.3*lip+.22*brow)
    base.lerp(back,.34*ease(16,34,y)*ease(16,-14,x))
    base.lerp(dark,.16*ease(9,2,z)*ease(46,70,x)*ease(low+4,low+15,y))
    base.lerp(black,.32*ease(1.5,.66,pupil))
    base.lerp(black,.6*ease(L*.6,L*.8,x)*ease(low-15,low-21,y))
  }else if(s.chow){
    const scowl=patch(x,y,ex-1,ey+9+.5*(x-ex),19,3.8)*ease(7,15,z)
    const fold=patch(z,y,5,27,2.6,12)*ease(16,30,x)
    base.copy(side).lerp(back,.22*ease(4,38,y)).lerp(bib,.2*cheek)
    base.lerp(dark,.52*ease(46,L-10,x)+.5*ease(1.8,.9,pupil))
    base.lerp(black,.45*scowl+.34*fold)
    base.lerp(black,.68*ease(L*.52,L*.8,x)*ease(low-10,low-18,y))
  }else if(s.pom){
    const muzzle=ease(41,60,x)
    base.copy(side).lerp(back,.27*ease(10,36,y))
    base.lerp(bib,sat(.5*cheek+.45*brow+.5*lip+.4*ease(-6,-30,y)))
    base.lerp(dark,.3*muzzle*ease(9,1,z)+.42*ease(1.7,.72,pupil))
    base.lerp(black,.5*ease(L*.6,L*.85,x)*ease(low-7,low-12,y))
  }else if(s.berner||s.drop){
    const whiteMuzzle=ease(L*.54,L*.74,x)*ease(12,-5,y)
    const browSpot=ease(.103,.75,patch(z,y,23,20.7,9.41,5.77))*ease(12,31,x)
    const up=ease(-16,13,y)
    const stripe=ease(10,4,z-.14*y+.96*sin(.243*x))*ease(-15,12,x)
    if(s.berner){
      base.copy(side).lerp(black,.28+.36*up)
      const point=ease(11,25,z)*ease(-36,-16,y)*ease(6,-6,y)*ease(8,29,x)
      base.lerp(rust,max(browSpot*.88,point*.926))
      base.lerp(bib,max(stripe,whiteMuzzle,ease(-12,-37,y)*ease(43,15,z)))
    }else if(s.terrier){
      const mask=ease(6,16,z+.13*y)*ease(-17,2,y)*ease(L-6,43,x)
      base.copy(cream).lerp(rust,mask)
      base.lerp(dark,.72*ease(25,-3,x)*mask)
      base.lerp(bib,max(stripe,whiteMuzzle))
    }else if(s.lab){
      base.lerp(back,.17*up).lerp(bib,.386*whiteMuzzle+.14*cheek)
      base.lerp(dark,.17*eyeLine*ease(18,34,z))
    }else{
      const hood=ease(.59,.12,abs(y-8)/87)*ease(12,26,z)*ease(56,28,x)
      base.lerp(dark,hood*.89).lerp(nut,browSpot)
      base.lerp(bib,max(stripe*(s.puppy?.72:.34),whiteMuzzle*.73))
    }
    const lips=ease(L-39,L-21,x)*ease(low-11,low-19,y)
    base.lerp(black,lips*.827)
    const flecks=patch(x,y,L-15,low-6,14.13,7.37)*ease(9,17,z)
    base.lerp(dark,flecks*(.118+.521*ease(.812,.976,cos(x*1.1+y*.794)*cos(y*1.243+z*1.016))))
    base.lerp(dark,.324*patch(x,y,ex-2,ey-.53,16,6.527)*ease(11,21,z))
    base.lerp(back,.19*patch(x,y,L-12,low+8,15.78,8.05))
  }else if(s.siam){
    const point=hypot((y+6)/36.8,z/36.4)
    const cap=ease(1.33,.674,point+.049*sin(.182*z-.218*y))*ease(9,43,x)
    const fade=ease(21,55,x)*ease(1.238,.46,point)
    const ash=patch(x,y,17,17,23,14)*ease(38,23,z)
    base.lerp(bib,.77*ease(12,-34,y)).lerp(back,.676*eyeLine)
    base.lerp(dark,sat(1.199*cap+.319*fade+.582*ash))
    base.lerp(black,.357*ease(1.48,.613,pupil)+.18*fade)
    base.lerp(nut,.129*brow+.083*lip)
    base.lerp(chin,kit?.28*lip:.052*lip)
  }else if(s.persian){
    const socket=hypot((z-ez)/13,(y-ey)/13)
    const smudge=patch(z,y,11.3,-1.43,4.5,8.6)
    base.lerp(bib,sat(.342*cheek+.68*lip+.13*brow+.221*blaze))
    base.lerp(dark,sat(.086*ease(1.568,.664,socket)*eyeLine+.196*smudge))
    base.lerp(bib,.274*ease(1.743,.831,socket)*eyeLine)
    base.lerp(back,.288*patch(z,y,8,-2,2.921,12.8))
    base.lerp(white,.246*patch(z,y,13,-10,11,8))
  }else if(cat){
    const bill=patch(x,y,L-9,low-8,20,12)
    base.lerp(bib,.315*cheek+.244*bill)
    const fork=abs(z-15.35)-6.04-.083*(y-19)-1.51*sin(.276*y-.084*x)
    const stripe=exp(-(fork*fork)/9.77)*ease(11.25,22.72,y)*ease(-9,18,x)
    const split=exp(-(((z-3.842-.10*y)/2.28)**2))*ease(19.68,27,y)
    base.lerp(dark,sat(stripe*1.24+split))
    base.lerp(black,stripe*(kit?.391:.631))
    const cheekA=patch(x,y,28,2+.431*(x-26),21.78,2.911)
    const cheekB=patch(x,y,27,-11+.474*(x-26),19.69,3.456)
    const cheekC=patch(x,y,17,-16+.45*(x-26),16.7,2.456)
    base.lerp(dark,sat(max(cheekA,cheekB,cheekC)*ease(21,36,z)*1.265))
    base.lerp(bib,.596*brow+.221*blaze)
    const arc=hypot((z-ez)/12.1,(y-ey)/10.83)
    base.lerp(cream,.644*ease(1.634,1.116,arc)*eyeLine)
    base.lerp(white,max(bill,.63*lip))
    if(lynx){
      base.lerp(cream,.898*patch(x,y,6,-18,19,21))
      base.lerp(black,.91*patch(x,y,ex-13,ey-3+.812*(x-ex+13),15,3.126))
    }
    const liner=patch(x,y,ex+2,ey-7+.612*(z-10),19.53,2.744)
    const streak=patch(z,y,11.67+(y-2)*.279,1.61,2.821,9.12)
    base.lerp(black,sat(.913*liner*ease(13,10,z)+.969*streak*eyeLine))
    const band=patch(x,y,20,7.263+.516*(x-26),19,3.456)*ease(25,34,z)
    const outer=patch(z,y,29,11+.231*(z-24),13.3,2.4)*ease(14,32,x)
    const stroke=patch(x,y,28,-7.61+.656*(x-26),26.31,3.47)*ease(24,33,z)
    const tab=patch(z,y,17+.14*(y-25),29,3.76,14)*ease(-9,2,x)
    const tear=patch(z,y,10.06+.47*(y-1),.721,2.51,8.4)*ease(18,36,x)
    const ink=max(band,outer,stroke,tab,tear)
    base.lerp(black,ease(.083,.789,ink)*(kit?.498:.943))
    base.lerp(dark,ease(.391,.924,cos(.423*z-.153*y-.067*x))*ease(12,40,y)*.697)
    const whisker=patch(z,y,13.71,-14.9,14,9.3)*ease(44,59,x)
    const bridge=patch(z,y,0,3.6,10.3,18.3)*ease(29,38,x)
    base.lerp(kit?nut:rust,bridge*.454).lerp(kit?cream:nut,.436*whisker)
    base.lerp(dark,ease(.537,.917,whisker)*ease(.76,1,cos(1.919*y+.667*z)))
    if(s.forest) {
      const centre=ease(10.3,1.3,z+.094*y+1.23*sin(.223*y))*ease(39,23,y)
      const flare=ease(19.62,13.43,z+.432*y+1.44*sin(.26*x))
      const neck=ease(-3,-29,y)*ease(49,16,x)
      base.lerp(white,max(neck,(max(centre,flare*ease(6,-12,y)))*ease(11,39,x)))
      base.lerp(buffTint,.57*patch(x,y,5,-11,19,14)*ease(33,48,z))
    }
  }else if(bear){
    const mask=ease(29,69,x)
    base.lerp(dark,.578*eyeLine).lerp(bib,mask*.637)
    base.lerp(back,.87*lip).lerp(dark,.691*ease(L-23,L-4,x))
  }else if(bandit||maskDog) {
    const hood=patch(x,y,ex-7,ey+14,38,12)
    const band=patch(x,y,ex-12,ey-4+.366*(x-ex+12),37,18)
    base.lerp(bib,.811*hood).lerp(cream,.569*cheek+.24*lip)
    base.lerp(black,ease(.204,.646,band)*ease(10,21,z))
    base.lerp(dark,.832*blaze).lerp(white,.748*lip)
  }else if(collie){
    const stripe=ease(9.68,6.771,z+.683*sin(.37*x))*ease(-8,7,x)
    base.lerp(white,max(stripe,ease(52,71,x),.763*lip))
    base.lerp(nut,.173*brow)
  }else if(short||shepherd) {
    const hood=ease(32,64,x)*ease(42,14,z)
    base.lerp(nut,(short?.927:.764)*brow)
    base.lerp(bib,.798*cheek)
    base.lerp(black,ease(-26,12,y)*.48*eyeLine)
    base.lerp(short?rust:dark,hood*.931).lerp(black,.722*lip)
  }else{
    const moustache=patch(x,y,L-14,low-6,32,14)
    base.lerp(bib,sat(.877*cheek+.858*lip+.247*brow+.56*moustache))
    const streak=patch(x,y,ex+2,ey-6-.531*(x-ex),21,3.541)
    base.lerp(black,streak*.821*ease(13,23,z))
    base.lerp(dark,ease(11,2,z)*ease(-3,18,y)*.61)
    if(fox)base.lerp(cream,.702*ease(-4,-26,y))
    else {
      const ridge=patch(z,y,27,19,16,6.314)
      const hood=ease(6,23,y-abs(z)*.241)
      const collar=patch(x,y,10,-11,32,26)*ease(6,31,z)
      base.lerp(back,sat(.889*hood+.628*blaze*eyeLine))
      base.lerp(bib,sat(.261*ridge*eyeLine+.615*collar))
      base.lerp(dark,.818*patch(z,y,22+.741*y,6,9,3.73)*eyeLine)
    }
  }
  // The lid rim carries the dark margin. Keep the underlying coat
  // visible when a closed eye flattens the lens against the cheek.
  base.lerp(black,(cat?.431:s.drop||short||s.spitz?.415:.631)*ease(cat?.911:1.026,.498,pupil))
  const under=ease(low-9,low-22,y)
  base.lerp(s.forest||s.persian?bib:s.siam?dark:cat?chin:bear||shepherd?dark:bib,(s.spitz||s.airedale?.16:.512)*under)
  return c.lerp(base,face)
}

function ear(root,s,sign) {
  const {p,w,h,far,cat,round,fox,bear,bandit,short,collie,lynx,kit,ear:length,skull:k,colors:[back,side,bib,dark]}=s
  const base=p(s.siam?2:cat?5:bear?-6:1,(short?.336:s.floppy?.31:round?.606:s.siam?.23:s.persian?.542:s.chow?.76:s.pom?.67:.452)*h,
    sign*w*(short?.853:s.floppy?.79:s.persian?.646:s.siam?.631:s.chow?.8:s.pom?.56:.587))
  const id=sign>0?6:5
  if(s.drop||short){
    // Fold the pinna over its attachment. Each cross-section travels from
    // inside the temporal muscle, over the rounded crest and down the jaw.
    // The inside and the outside meet at a soft, tapered leading edge.
    const {berner,puppy,lab,terrier}=s
    const hue=short?side.clone().lerp(back,.331):berner?back:lab?side.clone().lerp(nut,.39):s.airedale?side:terrier?rust:dark.clone().lerp(back,puppy?.19:.39)
    const span=short?23.6:berner?31:lab?29.3:puppy?25.8:terrier?18.69:s.airedale?18.2:25
    const uTip=length*(short?.945:puppy?1.093:lab?1.174:berner?1.13:1.027)
    const ridge=h*(short?.601:puppy?.653:lab?.727:berner?.717:.761)
    const drop=ridge-uTip+sign*(puppy?2.45:.977)
    const edge=short?1.174:berner?1.149:lab?1.09:puppy?1.073:1.101
    // x, height, lateral offset, half width, thickness, ear inclination.
    const route=s.airedale?[
      // V-shaped leather. The top line of the fold stands above the skull
      // and the tip hangs forward against the cheek.
      [-9,12,.5,.008,.01,0],[-9,24,.74,.6,7.4,.5],
      [-7,33,.86,.9,7,1.2],[-3,37,1,1.02,5.8,1.2],
      [3,34,1.14,1,4.8,.8],[11,25,1.2,.8,4.2,0],
      [19,14,1.17,.54,3.6,-.6],[26,4,1.1,.25,2.6,-.8],
      [30,-3,1.03,.003,.026,0]
    ]:terrier?[
      [-9,12,.418,.008,.01,0],[-9,28,.694,.64,10.8,.7],
      [-7,36,.761,.851,10.7,1.81],[-4,42,.851,.957,9.85,2.4],
      [1,39,.986,1.01,8.91,2.16],[10,32,1.031,.941,7.32,.37],
      [18,25,.999,.684,6.31,-.9],[25,18,.936,.361,3.98,-1.47],
      [29,14,.867,.003,.026,0]
    ]:[
      [-12,.24*h,.39,.008,.01,0],[-14,ridge-8,.659,.638,7.91,1.34],
      [-12,ridge,.878,.913,9.07,2.42],[-12,ridge-4,edge-.103,.964,9.14,3.49],
      [-13,ridge-.247*uTip,edge+.033,.992,8.21,4.71],
      [-12,ridge-.49*uTip,edge+.098,.942,6.18,4.33],
      [-8,ridge-.728*uTip,edge+.048,.759,5.61,2.137],
      [-1,drop+.08*uTip,edge-.057,.398,4.08,.181],
      [3,drop,edge-.097,.007,.072,0]
    ]
    const rows=far?9:30,cols=far?7:19
    function at(u,v){
      const [x,y,z,b,d,slant]=profile(route,u)
      const before=profile(route,max(0,u-.001)),after=profile(route,min(1,u+.001))
      const dy=after[1]-before[1],dz=(after[2]-before[2])*w,n=hypot(dy,dz)||1
      const a=cos(tau*v),t=sin(tau*v),curl=sin(u*pi)
      const thickness=t*d-(7.1*a*a+.79*sin(5.89*a+u*5.37))*curl
      return p(x+span*b*a+1.481*curl*t,y+thickness*dz/n+a*slant,
        sign*(z*w-thickness*dy/n+1.36*curl*sin(a*2.7+u*7.1)))
    }
    const flap=grid(root,rows,cols,(u,v,put)=>{
      const a=cos(tau*v),t=sin(tau*v)
      const tone=hue.clone().lerp(black,.11+.25*ease(.62,1,u)+.21*ease(.28,-.85,t))
      if(s.airedale)tone.lerp(back,.4*ease(.6,.98,u)).lerp(side,.42)
      else if(terrier)tone.lerp(dark,.55*ease(.774,1,u)+.15*ease(.01,.5,u))
      if(!berner&&!terrier)tone.lerp(back,.23*ease(.69,.06,u))
      put(...at(u,v),tone,.893+.107*t+.069*a+.045*sin(tau*v*9-1.6*u))
    },sign<0).mesh
    flap.userData.bind=(_p,i,bones,mass)=>{
      const w=Math.round(255*ease(.12,.482,Math.floor(i/cols)/rows))
      bones.push(id,4,0,0);mass.push(w,255-w,0,0)
    }
    if(!far)for(let i=0;i<(berner?37:16);i++){
      const u=.49+.436*((i*.618034)%1),v=(i%2?.484:.016)+.019*sin(i*3.47)
      const a=at(u,v),tip=at(min(.991,u+.09),v+.022)
      const scale=(berner?7.3:terrier?2.31:3.37)*k
      const shade=hue.clone().lerp(black,.214+.173*sin(i*1.77))
      grid(root,1,3,(f,g,put)=>{
        const radius=(1-f)*.599*k
        put(mix(a[0],tip[0],f)+radius*cos(tau*g)-scale*.254*f,
          mix(a[1],tip[1],f)-scale*f,
          mix(a[2],tip[2],f)+radius*sin(tau*g)+sign*f*scale*.292,shade,.786+.271*sin(i*4.68))
      }).mesh.userData.bone=id
    }
    return p(-11,terrier||s.airedale?39:ridge-6,sign*.787*w)
  }
  const width=s.siam?28.28:s.persian?20.7:short?24:s.floppy?25:round?16:fox?18:cat?22:s.chow?11.6:s.pom?14.5:21
  function at(u,v) {
    const a=cos(tau*v),b=sin(tau*v)
    const fold=collie?ease(.673,1,u):0
    const radius=width*(.686+.326*ease(0,.224,u))*(short?.537*(1-u)+.706*sin(pi*u)**.609:s.chow?.94*(1-u)+.8*sin(pi*u)**.6:s.persian?.753*(1-u)+.784*sin(pi*u)**.727:
      round?.26*(1-u)+1.182*sin(pi*u)**.618:
      (.911*(1-u)**1.018+.51*sin(pi*u)**.816)*(1-.418*u))
    const cup=.53*a-.741*max(0,a)**2
    const sag=short?.247*sin(pi*u):.077*sin(tau*u)
    const x=(s.persian?.091:short?-.131:s.floppy?.11:round?-.166:cat?-.186:-.191)*length*u+radius*(cup-.431*b)+
      length*sag+length*fold*.231
    const y=length*(short?-u:s.floppy?-.73*u+.13*sin(pi*u):s.siam?.932*u:round?.927*u:s.persian?1.143*u:1.027*u-(collie?.209:.651)*fold)-radius*(short?.231:.139)*b
    const z=length*(short?.19*sin(2.74*u):s.floppy?.14*u:s.siam?.742*u:s.persian?.273*u:s.forest?.407*u:cat?.371*u:round?.541*u:.382*u+fold*.029)+
      radius*(b+.258*cup)
    return [base[0]+x*k,base[1]+y*k,base[2]+sign*z*k]
  }
  grid(root,far?5:18,far?7:22,(u,v,put)=>{
    const a=cos(v*tau)
    const edge=ease(.03,.41,a)*ease(.96,.62,u)
    const inside=s.siam?rgb(0x825455):s.persian?rgb(0x875f63):cat?rgb(kit?0xbb735f:0x735048):bear||s.shepherd||bandit?dark:s.spitz?side.clone().lerp(dark,.42):rgb(0x76504b)
    const coat=s.calico?(sign>0?dark:rust):fox||lynx||s.shepherd||collie||s.siam?dark:s.spitz?side.clone().lerp(back,.5):back
    const c=coat.clone().lerp(inside,(short?.116:.712)*edge)
    c.lerp(cat?chin:bib,.234*edge*ease(.62,.27,u)).lerp(black,(s.spitz?.16:.531)*ease(.724,.932,u))
    put(...at(u,v),c,.741+.271*u+.083*cos(tau*v*11+u*5))
  },sign<0).mesh.userData.bone=id
  if(!far){
    if(lynx||s.forest)for(let i=0;i<14;i++){
      const anchor=at(.854+.086*sin(i),i/14)
      const length=(25.26+7.86*sin(i*1.471))*k*(s.forest?.332:1)
      sweep(root,[[...anchor,1.14*k],[anchor[0]-length*.135,anchor[1]+length*.451,anchor[2],.854*k],
        [anchor[0]-length*.429+1.773*cos(i),anchor[1]+length,anchor[2]+sign*(length*.237+2.599*cos(i*8)),.048]],4,3,black).mesh.userData.bone=id
    }
    for(let i=0;i<(round?14:23);i++){
      const u=.137+.622*((i*.61803399)%1),v=(i%2?.164:-.168)+sin(i*3.47)*.023
      const start=at(u,v),end=at(min(.916,u+.122+.071*cos(i)**2),v*.559)
      end[0]+=k*width*.367
      const c=(short?back:kit?cream:bib).clone().lerp(side,.437+.37*sin(i*3.72))
      const shift=sin(i*5.623)*k
      grid(root,1,3,(u,v,put)=>{
        const r=(1-u)*(cat?.343:.681)*k
        put(mix(start[0],end[0],u)+r*sin(tau*v),mix(start[1],end[1],u)+r*cos(tau*v),
          mix(start[2],end[2],u)+shift*u,c)
      }).mesh.userData.bone=id
    }
  }
  return base
}

function muzzle(root,s,side,front) {
  const {p,front:r,skull:k,low:y,reach:x,cat,fox,bear,bandit,short,lynx,far,colors:[back,,bib,dark]}=s
  const w=(cat?.463:fox?.711:.718)*r
  const leather=s.siam?rgb(0x34222a):s.persian?rgb(0x68434c):s.forest?pink:cat?rgb(lynx?0x6a3832:s.kit?0xb67364:0x824138):rgb(0x211e20)
  const button=s.chow?.74:1
  // Concave nostrils and a rolled leather edge. Close packing around
  // the openings protects the dark negative space when seen in profile.
  const nose=grid(root,far?5:21,far?10:43,(u,v,put)=>{
    const a=cos(tau*v),b=sin(tau*v)
    const [f,size]=profile([[-.81,.283],[-.356,.821],[-.12,.964],[.12,.958],
      [.276,.81],[.36,.602],[.413,.31],[.423,.002]],u)
    const h=size*a*(cat?.624:.687)*button,z=b*size*(1+(cat?.497:.138)*a)*button
    const depth=abs(z)-(cat?.604:.559)
    const slope=h-(cat?.091:.134)-depth*(cat?.952:.384)
    const radius=hypot(depth/(cat?.221:.258),slope/(cat?.162:.194))
    const cup=ease(1.179,.584,radius)*ease(-.061,.188,f)
    const rim=exp(-(((radius-1.189)/.317)**2))*ease(-.146,.167,f)
    const seam=patch(z,h,0,-.309,.053,.602)
    const hue=leather.clone().lerp(black,sat(.566*ease(.62,-.512,a)+.687*seam+.521*ease(.752,.972,abs(b))))
    hue.lerp(rgb(0x070507),.979*cup)
    const tip=f+(cat?.056:.054)-.047*seam-.256*cup+.048*rim
    put(...p(x+w*(tip-.063*h),y+h*w+.563,z*w),hue,.829+.227*a+.247*rim+.058*sin(57*v-u*4.3))
  },true).mesh
  nose.userData.bone=4
  const hinge=p(cat?23:34,y-.72*r)
  const floor=y-(cat?.821:s.chow?.79:s.pom?.7:.866)*r,narrow=s.spitz?.82:1
  const jaw=grid(root,far?6:17,far?6:13,(u,v,put)=>{
    const [X,Y,width,h]=profile([
      [x*.293,-18,w*.31,r*.21],[x*.443,-20,w*1.648*narrow,r*.651],
      [x*.664,floor-1.6,w*1.526*narrow,r*.513],[x*.843,floor-.776,w*1.289*narrow,r*.474],
      [x-(s.chow?.7:.571)*r,floor-.376,w*1.311*narrow,r*.442],[x-.316*r,floor+1.124,.197,.143]
    ],u)
    const a=cos(tau*v)
    const hue=(s.siam?dark:s.drop?bib:cat||fox||bandit||s.collie||s.key==='wolf'?bib:bear||s.shepherd||short?dark:s.spitz?s.colors[1]:back).clone()
    hue.lerp(lip,(s.drop?ease(-.903,-.021,a):ease(-.423,.419,a))*.924)
    put(...p(X,Y+h*a,width*sin(tau*v)),hue,.869+.124*sin(v*14+u*5))
  }).mesh
  jaw.userData.bind=(_p,i,b,m)=>{
    const t=Math.round(255*ease(0,far?2:6,Math.floor(i/(far?6:13))))
    b.push(4,9,0,0);m.push(255-t,t,0,0)
  }
  // A single flexible strip replaces the two rigid ovals. Retain the
  // same palette on both LODs, but omit the interior on distant animals.
  if(cat||s.dog||s.key==='wolf')s.tongue=p(x*.929,floor+.362*r)
  if(far)return hinge
  if(s.tongue){
    const base=rgb(s.chow?0x1d1c2e:0x812e40),rose=rgb(s.chow?0x3a3d5c:cat?0xcb6573:0xc36774)
    const tongue=grid(root,13,10,(u,v,put)=>{
      const a=cos(tau*v),b=sin(tau*v)
      const width=(cat?.687:.833)*w*Math.sqrt(max(.001,1-ease(.678,1,u)**2))
      const groove=(1-.19*max(0,a)**8)
      const shade=base.clone().lerp(rose,.24+.734*ease(.24,.94,u))
      put(...p(x*(.579+.35*u),floor+r*(.362+.151*a*groove*(1-.89*u**6)),width*b),shade,
        .92+.12*a-.21*max(0,a)**9)
    }).mesh
    tongue.userData.bind=(_p,i,b,m)=>{
      const q=Math.round(255*ease(.097,.913,Math.floor(i/10)/13))
      b.push(9,38,0,0);m.push(255-q,q,0,0)
    }
  }else{
    oval(root,p(x*.746,floor+.362*r),[.16*x*k,.133*r*k,.601*w*k],0x8e4845,12,[0,0,.059]).userData.bone=9
  }
  for(const sign of [-1,1]){
    // Trace an actual split in the upper lip and follow the two pads.
    const tip=(z,h)=>{
      const Y=p(0,h)[1],Z=z*k
      return [front(-Z,Y)+.057*k,Y,sign*Z]
    }
    const pad=[]
    const split=y-(s.persian?.589:cat?.668:.823)*r
    if(sign>0){
      const fold=[]
      for(let j=0;j<=8;j++)fold.push([...tip(0,mix(y-w*.267,split,j/8)),k*(.237+.137*j/8)])
      sweep(root,fold,9,5,lip).mesh.userData.bone=4
    }
    for(let i=0;i<11;i++){
      const u=i/10
      const point=tip((cat?1.021:.998)*u*r,split-(cat?.112:.079)*r*sin(u*pi)-(s.persian?5.36:2.218)*u)
      // A frontal ray outside the lip can hit the throat or the breast
      // behind it. End each crease at the edge of its own muzzle pad.
      if(point[0]<p(x-1.87*r,0)[0]||i&&abs(point[0]-pad[i-1][0])>.417*r*k)break
      pad.push([...point,(.42-.171*u)*k])
    }
    if(pad.length>1){
      if(pad.length<11)pad.at(-1)[3]=.061*k
      sweep(root,pad,12,5,lip).mesh.userData.bone=4
    }
    const path=[]
    for(let i=0;i<8;i++){
      const u=i/7,X=mix(x-(cat?22:39),x-.532*r,u),Y=y-(cat?.798:.832)*r-1.816*sin(u*pi)
      const q=p(X,Y)
      q[2]=sign*(side(q[0],q[1])+.096*k)
      path.push([...q,k*(.141+.523*sin(pi*u))])
    }
    sweep(root,path,13,5,lip).mesh.userData.bone=4
    if(!cat&&!bandit){
      const shape=[[x-1.12*r,y-r*.631,.743*r,1.461],[x-r,y-r*.854,.787*r,1.076],
        [x-r*.982,y-r*.976,.771*r,.097]]
      sweep(root,shape.map(([X,Y,Z,R])=>[...p(X,Y,Z*sign),R*k]),5,5,0xc0ad8e).mesh.userData.bone=4
    }
    for(let i=0;i<(cat?19:fox?15:9);i++){
      const row=i%3,band=Math.floor(i/3)
      const q=cat?tip(r*(.524+.251*row+.042*band+.063*cos(i*4.19)),y-r*.214-band*1.574+.741*sin(i*3.471)):
        p(x-r*(.381+row*.293+.134*cos(i*4.19)),y-r*.219-band*1.612+1.132*sin(i*3.471))
      if(!cat)q[2]=sign*(side(q[0],q[1])-.144*k)
      const len=(cat?60:bear?15:fox?37:24)*k*(.607+.553*sin(4.21*i)**2)
      const gain=.647-.127*band-.14*row,tilt=.276-.121*band
      const color=cat?i%5===0?dark:chin:i%3===0?chin:back
      const set=[[...q,.146*k],[q[0]+len*.196*gain,q[1]+len*.52*tilt,q[2]+sign*len*.401,.139*k],
        [q[0]+len*.619*gain,q[1]+len*.915*tilt,q[2]+sign*len*.793,.083*k],
        [q[0]+len*gain,q[1]+len*(tilt-.134),q[2]+sign*len,.018*k]]
      sweep(root,set,10,3,color).mesh.userData.bone=4
      oval(root,q,[.684*k,.471*k,.491*k],0x402c24,5).userData.bone=4
    }
  }
  return hinge
}

export function features(root,s,g) {
  const {cat,bear,bandit,kit,lynx,far,skull:k,p,eye:[ex,ey,ez,r],colors:[back,,bib]}=s
  const side=faceSurface(g,s.head[0]-s.skull*68)
  const angle=s.persian?1.34:s.siam?1.118:cat?1.223:bandit?1.036:bear?.865:1.041
  const ca=cos(angle),sa=sin(angle)
  const [X,Y,Z]=p(ex,ey,ez)
  const x=X*ca-Z*sa
  const projected=faceSurface(g,x-2.8*r*k,angle)
  const front=faceSurface(g,-2.131*s.front*k,pi*.5)
  const ears=[],eyes=[]
  const jaw=muzzle(root,s,side,front)
  for(const sign of [-1,1]){
    ears.push(ear(root,s,sign))
    eyes.push([X,Y,sign*Z])
    const brow=new T.Group()
    brow.rotation.y=sign*angle
    root.add(brow)
    const iris=s.siam?0x6298c6:s.forest?0x8e994d:s.persian?0xc67c2e:cat?kit?0x79968c:lynx?0xba8945:0x949750:s.key==='wolf'?0xbd8738:s.fox?0xa16428:s.spitz||s.airedale?0x3a2418:s.drop?0x654425:0x6c4525
    socket(brow,{x,y:Y,r:r*k,sign,id:sign>0?8:7,far,surface:projected,iris,fur:mask(s,back.clone(),X,Y+r*k,Z),
      eyelids:true,cat:cat&&!lynx,pupilWidth:s.persian?.371:kit?.356:.293,round:s.persian?.826:s.siam?.49:cat?kit?.657:.589:bear?.587:s.fox?.456:s.puppy?.667:s.chow?.44:s.pom?.62:s.drop?.597:.502,
      slant:s.persian?-.047:s.siam?-.309:cat?-.16:s.chow?-.2:s.pom?-.17:s.drop?-.062:-.262,deep:true,canine:s.drop||s.spitz,blendRim:s.drop||s.spitz})
    if(far)continue
    for(let i=0;i<(s.longhair?239:lynx?164:s.heavy?89:57);i++){
      const X=12+19*sin(i*.783),Y=-9.2+19*cos(i*.843)
      const a=p(X,Y)
      a[2]=sign*(side(a[0],a[1])-.197*k)
      const len=(s.persian?28:s.forest?29:lynx?33:bear?5.763:s.berner?9:s.chow?13:s.pom?15:s.airedale?5:s.drop?2.54:s.heavy?21:8)*(.348+.731*sin(i*1.715)**2)
      const shade=mask(s,back.clone(),...a).lerp(bib,Math.min(bear?.038:s.drop?.071:1,ease(13,-34,Y)*(.241+.238*sin(i*5.762))))
      const dx=k*len*(.612+.321*sin(i*5.692)),dy=k*len*((s.longhair?.746:.464)+.271*sin(i*6.272))
      const q=grid(root,1,3,(u,v,put)=>{
        const w=k*(1-u)*(.436+.971*cos(i*.932)**2)
        put(a[0]-u*dx+cos(v*tau)*w,a[1]-u*dy+sin(v*tau)*w,a[2]+sign*u*k*len*.376,shade,.821+.167*u)
      })
      q.mesh.userData.bone=4
    }
  }
  return {jaw,ears,eyes}
}
