import * as T from 'three'
import {makeField,weightedGeometry,relaxWeights,blendSocketNormals} from './skin-field.mjs'
import {grid,oval,sweep,fur,tau,mix,ease,sat,rgb} from './sculpt.mjs'
import {facialVolume,features,mask} from './carnivore-heads.mjs'

const {sin,cos,abs,min,max,sqrt,hypot,exp}=Math
const black=rgb(0x1c191a),white=rgb(0xf6ecd5),rust=rgb(0xbc6334),buff=rgb(0xe4c89e)
const charcoal=rgb(0x302a28),fawn=rgb(0xbb9a6e)
// Metres per 1,000 design units, sole, back length, girth, leg build,
// cranial volume, nose reach, ear length, tail length/girth, gait rate.
// The shared joint layout does not imply shared proportions.
const animals={
  'persian-cat':[0.939,181,0.925,1.243,1.179,1.048,51,35,227,35,1.048, 0x45495a,0x8992a4,0xcacdd3,0x282e40],
  'persian-kitten':[0.596,165,0.863,1.169,1.063,1.243,51,36,176,26,0.819, 0x62697c,0xa7acbc,0xd1d2d6,0x474758],
  'norwegian-forest-cat':[1.117,219,1.115,1.171,1.079,1.052,66,54,314,35,1.046, 0x49362a,0x957556,0xf2e5cf,0x201c1c],
  'norwegian-forest-kitten':[0.661,197,0.931,1.103,0.998,1.216,61,51,231,25,0.771, 0x664a36,0xb08e67,0xefe3cb,0x2d2320],
  'siamese-cat':[0.971,238,1.114,0.889,0.865,0.957,68,61,346,11,1.025, 0xbb9a7f,0xe3c7a6,0xf4e4cb,0x322225],
  'siamese-kitten':[0.593,209,0.937,0.89,0.836,1.151,62,54,232,11,0.74, 0xe2cbae,0xf2e2c6,0xffefd7,0x5b3931],
  'domestic-cat':[1,231,1,1,1,1,61.5,50,311,15,1, 0x5d4939,0xa27e56,0xefdfc8,0x231e1f],
  'red-fox':[1.55,245,1,.969,.914,.967,93,61,298,34,1.07, 0x853724,0xdb6227,0xf5dfb9,0x281e1b],
  wolf:[2.721,226,1.106,1.203,1.183,1.225,97,46,211,37,1.284, 0x382f2a,0x796e63,0xe4d8c6,0x241d1c],
  lynx:[2.134,241,1.06,1.128,1.236,1.21,64,48,92,21,1.095, 0x775237,0xb77d47,0xf4dfb9,0x3a241c],
  wildcat:[1.23,219,1.064,1.148,1.119,1.093,61,45,246,24,1.09, 0x5a4a3b,0x94816a,0xd2c3a2,0x312922],
  'brown-bear':[3.897,218,1.208,1.588,1.775,1.382,92,36,35,16,1.816, 0x443020,0x654733,0xb58962,0x2c211c],
  raccoon:[1.278,164,1.02,1.197,1.016,1.062,77,39,231,28,1.143, 0x46413d,0x81796a,0xd2c4ac,0x211c1a],
  'raccoon-dog':[1.404,171,1.102,1.276,1.168,1.115,83,38,151,35,1.112, 0x483a32,0x907353,0xdec89e,0x251d1c],
  'golden-jackal':[1.893,216,1.09,1.038,.947,.976,95,58,172,26,1.161, 0x664a2f,0xb78a52,0xedc898,0x3c3126],
  'border-collie':[1.891,212,1.067,1.133,1.009,1.097,94,58,223,31,1.108, 0x19191b,0x323133,0xf7f0e2,0x141418],
  'shepherd-dog':[2.254,217,1.109,1.196,1.128,1.176,104,68,222,28,1.23, 0x292522,0xb37038,0xedbd82,0x211a1b],
  dachshund:[1.259,116,1.232,.979,.861,1.069,97,74,189,10,1.046, 0x211916,0x40291e,0xbc6934,0x181416],
  kitten:[.622,195,.911,.985,.922,1.227,59,46,208,14,.752, 0x9f4e24,0xd48441,0xfceecf,0x904120],
  'bernese-mountain-dog':[2.70,220,1.10,1.32,1.23,1.16,88,72,215,34,1.04, 0x19191c,0x252327,0xf0e8d8,0x100f10],
  'farm-dog':[1.86,214,1.02,1.06,1.00,1.05,87,63,194,24,1.08, 0x785333,0xa77b4e,0xf0e1c8,0x30241d],
  'farm-terrier':[1.56,178,.91,.98,.90,1.04,76,45,145,10,.86, 0xe7dfd0,0xf4eee2,0xf5ebd8,0x4a3429],
  labrador:[2.34,215,1.1,1.16,1.12,1.11,88,68,186,20,1.04, 0x987044,0xc39c63,0xe5cc9d,0x30241c],
  puppy:[1.52,164,.86,.96,.91,1.12,68,56,124,15,.80, 0x71492f,0xa8784e,0xf2e5d3,0x39271f],
  'airedale-terrier':[2.10,224,.84,1.0,1.34,1.05,114,44,112,17,1.03, 0x1d1a19,0x985c2a,0xb0743a,0x262120],
  'chow-chow':[1.90,193,.80,1.27,1.34,1.24,74,25,196,39,1.02, 0x75341a,0x9b4c25,0xc48854,0x231d20],
  pomeranian:[1.24,162,.72,1.14,.80,1.04,64,33,214,42,.80, 0x8a4a20,0xc87a35,0xecbd80,0x33221a],
  'black-cat':[.92,211,.97,.99,.97,1.02,58,46,192,15,.98, 0x101113,0x242528,0x3c3b3e,0x09090b],
  'white-cat':[.94,215,.98,1,1,1.04,58,47,196,15,.98, 0xdedacc,0xf7f4eb,0xfffcf4,0x35343a],
  'calico-cat':[.96,217,1,1,1,1.05,59,48,199,15,1, 0xe7dfd1,0xf4ebda,0xfbf0de,0x28252a]
}
function anatomy(key,far){
  if(!Object.hasOwn(animals,key))throw new RangeError('Unknown carnivore '+key)
  const [scale,leg,body,girth,limb,skull,reach,ear,length,brush,tempo,...colors]=animals[key]
  const fox=key==='red-fox',lynx=key==='lynx',kit=key.endsWith('kitten'),wild=key==='wildcat'
  const berner=key==='bernese-mountain-dog',farmDog=key==='farm-dog',terrier=key==='farm-terrier',lab=key==='labrador',puppy=key==='puppy'
  const airedale=key==='airedale-terrier',chow=key==='chow-chow',pom=key==='pomeranian',spitz=chow||pom
  const blackCat=key==='black-cat',whiteCat=key==='white-cat',calico=key==='calico-cat'
  const siam=key.startsWith('siamese-'),forest=key.startsWith('norwegian-'),persian=key.startsWith('persian-')
  const longhair=persian||forest
  const cat=key==='domestic-cat'||lynx||kit||wild||siam||longhair||blackCat||whiteCat||calico
  const bear=key==='brown-bear',bandit=key==='raccoon',maskDog=key==='raccoon-dog'
  const collie=key==='border-collie',shepherd=key==='shepherd-dog',short=key==='dachshund'
  const dog=collie||shepherd||short||berner||farmDog||terrier||lab||puppy||airedale||spitz
  const floppy=berner||farmDog||lab||puppy,drop=floppy||terrier||airedale
  const round=bear||bandit,low=round||maskDog||short
  const heavy=bear||maskDog||lynx||key==='wolf'||wild||shepherd||collie||berner||lab||longhair||chow
  const hips=[-120*body,bear?0:shepherd?-16:forest?7:siam?5:-3,0],chest=[96*body,-7,0]
  const head=[chest[0]+(bear?105:bandit?86:short?96:berner?99:lab?91:terrier?85:airedale?83:chow?84:pom?74:puppy?73:persian?67:siam?93:forest?85:cat?80:87),bear?17:maskDog?32:bandit?23:berner?80:lab?71:terrier?83:airedale?103:chow?77:pom?84:puppy?76:farmDog?72:dog?57:siam?52:forest?48:persian?34:cat?39:45,0]
  const neck=[mix(chest[0],head[0],.428),mix(chest[1],head[1],.428)-3,0]
  const nose=[head[0]+reach*skull,head[1]-(persian?3.96:siam?kit?14.68:17.745:cat?kit?12.36:14.2:bear?24:bandit?21:fox?18:short?13:berner?14:lab?15:terrier?12:airedale?13.4:chow?14:pom?16:puppy?11:16)*skull,0]
  const tail=[hips[0]-(bear?57:short?39:chow?36:pom?33:airedale?31:44),hips[1]+(bear?18:cat?17:airedale?31:chow?44:pom?38:24),0]
  const legs=[]
  for(let i=0;i<4;i++){
    const s=i%2?1:-1,z=(siam?35.6:longhair?34.7:cat?38:fox?36:bear?42:38)*girth*s,front=i<2
    const a=front?chest[0]+9:hips[0]
    const b=leg/215,m=limb,heel=-leg
    const sole=(bear?12:11)*m
    if(!cat&&!round){
      // Six retrievers at the closest approach to vertical support.
      // Keep the breed's hip height and toe length. Split the distal
      // fore marker between wrist and pad because it ends at the digit.
      if(front){
        const h=(leg-22-sole)/.993
        legs.push([[a,-22,z],[a-.208*h,-22-.296*h,z],
          [a+6-.18*h,heel+sole+.151*h,z*.883],[a+6,heel+sole,z*.827],
          [a+22*m,heel+.8*sole,z*.827]])
      }else{
        const h=(leg+hips[1]-sole)/.961
        // The spitz from China stands on a nearly upright stifle and hock.
        legs.push([[a,hips[1],z],[a+(chow?.061:.103)*h,hips[1]-.404*h,z*1.066],
          [a-(chow?.012:.035)*h,heel+sole+.255*h,z*1.079],[a+2,heel+sole,z*.923],
          [a+18*m,heel+.8*sole,z*.923]])
      }
      continue
    }
    if(cat&&!front){
      // A cat stands with the stifle only a little ahead of the hip
      // and the hock behind it. Use the actual pad and pelvis heights
      // when scaling the three measured segment proportions.
      const centre=hips[1]+5*m,k=(leg+centre-sole)/222
      legs.push([[a,centre,z],[a+25.28*k,centre-92.61*k,z*1.092],
        [a-38.7*k,heel+sole+54.81*k,z*1.067],[a-9*k,heel+sole,z*.923],
        [a-9*k+16*m,heel+.8*sole,z*.923]])
      continue
    }
    legs.push(front?[[a,-22,z],[a-41*b,-leg*.486,z],
      [a-2,heel+40*m,z*.883],[a+6,heel+sole,z*.827],[a+22*m,heel+.8*sole,z*.827]]:
      [[a,hips[1],z],[a+56*b,-leg*.397,z*1.066],[a-27*b,heel+(round?51:72)*b,z*1.079],
        [a+(round?-11:2),heel+sole,z*.923],[a+18*m,heel+.8*sole,z*.923]])
  }
  return {key,far,scale,leg,body,girth,limb,skull,reach,ear,length,brush,tempo,colors:colors.map(rgb),
    siam,forest,persian,longhair,fox,lynx,kit,wild,cat,bear,bandit,maskDog,collie,shepherd,short,dog,berner,farmDog,terrier,lab,puppy,floppy,drop,airedale,chow,pom,spitz,blackCat,whiteCat,calico,round,low,heavy,hips,chest,neck,head,nose,tail,legs}
}

function paint(geo,s,base) {
  const {leg,body:b,girth:g,fox,lynx,cat,kit,wild,bear,bandit,maskDog,collie,shepherd,short}=s
  const {position:p,normal:n}=geo.attributes,colors=new Float32Array(p.count*3)
  const [back,side,bib,dark]=s.colors,out=rgb(0),rufous=rgb(0x935839)
  for(let i=0;i<p.count;i++){
    const X=p.getX(i),Y=p.getY(i),Z=p.getZ(i),x=X/b,y=Y/g,z=abs(Z)/g
    const noise=sin(.586*X+.661*Y+1.737*Z)*cos(.212*X+.351*Z+1.935*Y)
    const edge=sin(.061*x+.084*y)*3.16+.983*cos(.451*x-.209*z)+noise
    const top=ease(-26,51,y)*(.547+.453*ease(44,8,z))
    const legMix=ease(-leg*.324,-leg*.709,Y)
    const underside=ease(-39,-74,y)*ease(leg*-.709,leg*-.281,Y)
    const throat=ease(85,139,x)*ease(31,1,y)
    const ruff=ease(74,133,x)*ease(193,151,x)
    out.copy(side).lerp(back,.087+.793*top).lerp(bib,underside*(bear?.09:.417))
    if(cat){
      const rib=x+.21*y+7.61*sin(.081*y+.024*z)+4.11*sin(.129*x+.09*y)
      const stripe=cos(rib*.182+.367*sin(y*.147+x*.021))
      const streak=ease(.091,.887,stripe)*ease(-64,16,y+11*sin(.137*x))*(1-legMix)
      const ring=legMix*ease(.37,.931,cos(.247*Y+.043*X+Z*.048))
      if(s.blackCat){
        out.copy(side).lerp(back,.16+.15*top).lerp(dark,.12+.12*top)
        out.lerp(bib,.055*throat)
      }else if(s.whiteCat){
        out.copy(side).lerp(back,.18+.18*top).lerp(bib,.08*throat)
      }else if(s.calico){
        // Broken saddle and flanks. Keep both patches asymmetric across
        // the spine and carry their boundaries through the guard hairs.
        const signed=Z/g,q=x+edge*1.6+7*sin(.11*y+.09*signed)
        const orange=Math.max(ease(1.1,.88,hypot((q+66+.32*signed)/62,(y-39)/60)),
          ease(1.09,.77,hypot((q-87-.21*signed)/36,(y+8)/66))*ease(-8,-32,signed))
        const ink=max(ease(1.08,.89,hypot((q+111)/41,(y+36-.38*signed)/61)),
          ease(1.08,.83,hypot((q-56-.42*signed)/52,(y-13)/53))*ease(-32,1,signed))
        out.copy(side).lerp(back,.16*top).lerp(rust,orange).lerp(dark,ink)
      }else if(s.siam){
        const point=ease(-leg*.403,-leg*.974,Y+edge*1.562+(x>0?6:-9))
        out.lerp(bib,.482*throat+.187*underside).lerp(back,.38*point)
        out.lerp(dark,sat(1.07*point+.069*top))
      }else if(s.persian){
        const wool=ease(-27,-72,y+4.17*sin(x*.106+z*.224))
        const collar=ease(46,125,x)*ease(28,-18,y)
        out.lerp(bib,sat(.269*wool+.523*collar)).lerp(side,.376*legMix)
        out.lerp(back,.16*ease(.62,1,cos(.204*x+.093*y+.093*z)))
      }else if(s.forest){
        const bibZone=ease(48,116,x+.481*z-.587*y+edge*1.34)*ease(44,13,y)
        const chest=max(.936*bibZone,.819*underside,ease(-leg+73,-leg+48,Y+edge))
        const ink=sat(.844*streak+.311*top+.722*ring)
        out.lerp(dark,ink).lerp(buff,.387*ruff)
        out.lerp(bib,chest).lerp(white,chest**3)
      }else if(lynx){
        const y0=y+2.748*cos(x*.138+.044*z),j=floorBand(y0,19)
        const x0=x+7.947*j-3*cos(y*.074+z*.168)
        const d=hypot(wrap(x0,22),wrap(y0,19))
        const size=2.718+1.428*cos(j*817.913+floorBand(x0,22)*5.194)
        out.lerp(dark,ease(size+1.66,size-.87,d)*(.536+.396*legMix)*ease(3,34,z))
        out.lerp(bib,throat*.774+underside*.127)
      }else{
        out.lerp(dark,sat(streak*(wild?.482:.881)+.869*ease(11,2,z)*top+.704*ring))
        out.lerp(bib,throat*.898)
        if(!wild)out.lerp(white,ease(-leg+51,-leg+33,Y+.148*z+edge))
      }
    }else if(s.berner){
      const stockings=ease(-leg*.32,-leg*.52,Y+edge+(x>0?7:0))
      const feet=ease(-leg*.7,-leg*.814,Y+1.6*edge+Z*.13)
      const bibLine=x+.31*y-.77*z-119+edge
      const breast=ease(-18,-5,bibLine)*ease(45,4,y)
      const tan=max(ease(-9,-47,y)*ease(41,58,z)*ease(38,97,x),stockings)
      out.copy(side).lerp(dark,.24+.63*top).lerp(rust,tan).lerp(bib,max(feet,breast))
    }else if(s.airedale){
      // Black or dark grizzle from the nape over the back and flanks.
      // Thighs, elbows, brisket and the whole of the limbs are tan.
      const arch=y+edge*1.3+9*sin(.043*x+.6)
      const shoulder=ease(70,112,x-.5*y)
      const saddle=ease(-19,-3,arch-34*shoulder)*ease(-153,-128,x+.36*y)*ease(s.neck[0]+27,s.neck[0]-9,X-.35*(Y-s.neck[1]))
      const thigh=ease(-60,-92,x)*ease(12,-14,arch)
      out.copy(side).lerp(back,saddle*(1-.8*thigh)*.97)
      out.lerp(rgb(0x74706c),saddle*.13*ease(.3,.95,noise))
      out.lerp(bib,.3*underside+.22*throat*(1-saddle))
    }else if(s.chow){
      // Self red. The breeches, the frill and the underline are lighter.
      const breech=ease(-122,-158,x+.2*y)*ease(38,-8,y)
      out.copy(side).lerp(back,.44*top).lerp(bib,sat(.74*breech+.34*underside+.24*legMix+.36*ease(82,128,x-.3*y)*ease(52,4,y)))
      out.lerp(back,.2*ease(.2,.9,sin(.09*x-.16*y+edge)))
    }else if(s.pom){
      // Orange sable: black tips lie along the back and the shoulders.
      const breech=ease(-108,-146,x+.2*y)*ease(38,-8,y)
      const frill=ease(70,118,x-.35*y)*ease(46,6,y)
      const tips=ease(2,48,y+edge*1.4)*ease(150,118,x)*(.62+.38*sin(.31*x+.17*y+.23*Z))
      out.copy(side).lerp(back,.3*top).lerp(dark,.5*tips)
      out.lerp(bib,sat(.76*breech+.68*frill+.5*underside+.34*legMix))
    }else if(s.terrier){
      const rump=ease(1.13,.91,hypot((x+120-.23*Z+edge)/49,(y-31)/62))
      const spot=ease(1.07,.72,hypot((x+36+.42*Z+edge)/18,(y-5)/24))*ease(7,29,Z)
      out.copy(side).lerp(back,.19*top).lerp(rust,rump).lerp(dark,max(spot,rump*ease(-112,-124,x)))
    }else if(s.lab){
      out.copy(side).lerp(back,.34+.21*top).lerp(dark,.12*top)
      out.lerp(bib,.08*underside)
    }else if(s.farmDog||s.puppy){
      const saddle=ease(-19,13,y+edge+13*cos(.05*x))*ease(131,105,x)
      const whiteFeet=ease(-leg*.43,-leg*.63,Y+edge)
      out.lerp(dark,.71*saddle).lerp(bib,.55*whiteFeet+.42*throat)
      if(s.puppy)out.lerp(rust,.18*ease(72,20,z)*top)
    }else if(bear) {
      const cloak=ease(-41,102,x)*ease(-16,71,y)
      out.lerp(bib,.257*cloak).lerp(dark,.775*legMix+.156*underside)
      out.lerp(rufous,ease(93,169,x)*.183)
    }else if(collie){
      const collar=ease(29,13,abs(x-82-.427*y+edge))
      out.lerp(white,max(collar,ease(8,-6,y-.516*(x-104)+edge)*ease(61,101,x),ease(-leg*.452,-leg*.639,Y+edge)))
    }else if(shepherd||short){
      const saddle=ease(-22,12,y+16*cos(.051*x)+edge-13*ease(104,136,x))*ease(147,114,x)
      out.lerp(dark,short?.324+.376*top:saddle*.972)
      out.lerp(bib,short?sat(legMix*.73+throat*.216):.375*legMix)
    }else if(bandit||maskDog) {
      const cloak=ease(-84,7,y)*(.773+.204*cos(x*.071))
      out.lerp(bib,.276*cloak).lerp(dark,legMix*.942)
      out.lerp(dark,.581*ease(22,4,z)*top)
      out.lerp(bib,ruff*.31)
    }else if(fox){
      out.lerp(white,sat(throat+.87*underside+.196*ease(-98,-152,x)))
      out.lerp(dark,ease(-leg*.324,-leg*.644,Y+edge))
      out.lerp(back,.264*ruff*ease(43,11,z))
    }else{
      const agouti=.177+.175*cos(.169*x-.247*y+.095*z)
      const saddle=top*(.786+.173*cos(.03*x))
      out.lerp(dark,sat(.683*saddle+(.169+agouti)*top*ease(.23,.94,sin(.456*y+.872*x))))
      out.lerp(bib,sat(.549*legMix+.425*throat+.389*underside+.211*ruff))
      out.lerp(fawn,.206*ease(47,22,z)*ruff)
    }
    const shade=mask(s,out,X,Y,Z)
    const grain=base||s.far?1:1+.104*noise+.051*sin(.187*X+.21*Y+.283*Z)
    const occlusion=1-.146*ease(.017,-.816,n.getY(i))-.148*legMix*ease(35,12,z)
    shade.multiplyScalar(grain*occlusion).toArray(colors,i*3)
  }
  geo.setAttribute('color',new T.BufferAttribute(colors,3))
}
const floorBand=(x,w)=>Math.floor(x/w+.5)
const wrap=(x,w)=>x-w*floorBand(x,w)

function body(root,s) {
  const {leg,body:b,girth:g,limb:c,far,bear,bandit,low,cat,short,fox,heavy,chest,neck,head,legs}=s
  const field=makeField(max(1,g*.907)),{link,ball}=field
  const dip=short?-4:s.persian?-18:s.siam?-4:cat?-11:bear?-4:-12
  const rear=(bear?69:bandit?78:short?57:68)*g
  const waist=(bear?65:bandit?66:short?51:s.persian?66:s.forest?58:s.siam?49:cat?52:47)*g
  const depth=(bear?72:bandit?63:short?56:cat?64:68)*g
  const rumpX=s.hips[0]+8*b
  ball(0,[rumpX,dip+(s.forest?9:s.siam?7:0),0],[(bear?73:69)*b,rear,54*g],14*g,-.038)
  ball(1,[-24*b,dip,0],[104*b,waist,45*g],21*g,-.059)
  ball(2,[54*b,short?-11:bear?-9:-19,0],[88*b,depth,51*g],17*g,-.099)
  ball(2,[100*b,short?-13:bear?0:-14,0],[49*b,depth*.839,43*g],15*g,.214)
  link(1,[-101*b,34*g,0],[67*b,(short?31:35)*g,0],15*g,16*g,13*g)
  if(bear) {
    ball(2,[89*b,27*g,0],[66*b,58*g,43*g],16,-.046)
    ball(1,[-5*b,26*g,0],[115*b,42*g,45*g],22,.081)
    link(3,[115*b,25*g,0],[head[0]-27,head[1]+24,0],36*g,25*g,19)
    ball(1,[-41*b,-33*g,0],[79*b,39*g,41*g],18,.157)
  }
  if(bandit||s.maskDog)ball(1,[-76*b,21*g,0],[87*b,51*g,44*g],14,-.098)
  if(s.shepherd)link(1,[s.hips[0],26*g,0],[46*b,46*g,0],15*g,12*g,14)
  if(s.berner||s.lab||s.puppy){
    // Drop brisket and support the occiput with a fuller nape.
    ball(2,[101*b,-28*g,0],[50*b,53*g,47*g],15,.22)
    link(3,[99*b,18*g,0],[head[0]-23,head[1]+13,0],41*g,28*g,17)
  }
  if(s.longhair){
    // Chest frill and a loose lower skirt. Keep the legs separate so a
    // drawn-up wrist can clear the long guard hair during the swing.
    ball(2,[111*b,-38*g,0],[53*b,57*g,48*g],18,.429)
    ball(1,[-31*b,-33*g,0],[99*b,(s.persian?46:37)*g,47*g],19,.012)
    ball(3,[neck[0]-7,neck[1]-14,0],[47*b,62*g,53*g],19,.226)
    ball(0,[-102*b,-34*g,0],[49*b,52*g,49*g],14,-.121)
  }
  if(s.airedale){
    // Deep, flat ribs under a level back, a high set-on and long thighs.
    ball(2,[78*b,-26*g,0],[62*b,62*g,41*g],15,.06)
    link(1,[-104*b,38*g,0],[74*b,38*g,0],19*g,20*g,14*g)
    link(3,[84*b,30*g,0],[head[0]-26,head[1]+1,0],37*g,29*g,18)
  }
  if(s.chow){
    // The ruff stands off from the withers to the jaw. Keep the coat
    // short enough to show daylight between the elbows and the ground.
    ball(1,[-12*b,3*g,0],[124*b,67*g,58*g],20,0)
    ball(0,[-97*b,-4*g,0],[60*b,69*g,57*g],16,0)
    ball(0,[-139*b,-22*g,0],[37*b,45*g,43*g],16,-.12)
    ball(2,[84*b,-10*g,0],[66*b,72*g,59*g],20,.1)
    ball(2,[121*b,-22*g,0],[42*b,57*g,48*g],18,.3)
    link(3,[86*b,24*g,0],[head[0]-34,head[1]-8,0],57*g,54*g,20)
    ball(3,[head[0]-32,head[1]-14,0],[36,80,90],16,.2)
    ball(3,[head[0]-16,head[1]-46,0],[35,35,54],16,-.3)
  }
  if(s.pom){
    // A stand-off coat rounds the trunk. The frill covers the forechest
    // and the breeches reach the hocks, leaving fine-boned lower limbs.
    ball(1,[-14*b,5*g,0],[122*b,64*g,57*g],20,.02)
    ball(0,[-98*b,-2*g,0],[60*b,66*g,56*g],16,0)
    ball(0,[-141*b,-18*g,0],[40*b,47*g,45*g],16,-.18)
    ball(2,[78*b,-8*g,0],[70*b,71*g,60*g],20,.12)
    ball(2,[110*b,-17*g,0],[46*b,56*g,51*g],18,.34)
    link(3,[86*b,22*g,0],[head[0]-26,head[1]-10,0],55*g,45*g,20)
    ball(3,[head[0]-30,head[1]-12,0],[36,62,64],16,.3)
    ball(3,[head[0]-14,head[1]-46,0],[33,32,44],16,-.3)
  }
  const throat=short?36:fox?43:bear?47:s.siam?32:s.longhair?47:cat?39:45
  link(3,chest,neck,(heavy?49:46)*g,throat*g,18*g)
  link(3,neck,head,throat*g,(cat?31:bear?36:33)*g,16*g)
  ball(3,[neck[0]-3,neck[1]+6,0],[(low?49:43)*b,throat*g,39*g],14*g,.313)
  facialVolume(field,s)
  for(const [i,row] of legs.entries()){
    const [a,k,h,d,e]=row,id=18+i*4,front=i<2
    // A real axilla is a fold, not a membrane. Fielding the free limb
    // separately leaves both sides of that fold in the bind pose. The
    // upper cap blends into a sliding shoulder blade or pelvic muscle.
    const limb=makeField(c)
    const radius=(front?25:34)*c
    const cap=34+i
    const apex=[a[0]-(front?4:2)*c,-leg*(front?.072:.039),a[2]*(front?.508:.612)]
    const shoulder=[a[0]+(front?-11:s.cat?4:13)*c,-leg*(front?.192:.195),a[2]*(front?.797:.812)]
    const girth=(front?24:31)*c
    limb.ball(cap,apex,[(front?34:43)*c,min((front?47:58)*c,(front?.244:.351)*leg),girth*.983],
      9*c,front?-.26:.343)
    limb.ball(id,shoulder,[(front?28:41)*c,min((front?49:55)*c,.32*leg),girth],
      9*c,front?-.387:s.cat?.323:.663)
    if(!front&&!short)limb.link(id,[a[0]-21,-22,a[2]*.864],[k[0]-(s.cat?21:31),-.347*leg,k[2]*.911],22*c,(s.cat?18:21)*c,10*c)
    limb.link(id,a,k,radius,(front?17.1:24)*c,8*c)
    limb.link(id+1,k,h,(front?16.51:19.2)*c,(front?10.3:11.2)*c,5.6*c)
    limb.ball(id+1,h,[12.13*c,12.41*c,10.06*c],3*c)
    limb.link(id+2,h,d,(front?10.31:10.73)*c,(front?9.3:9.6)*c,4*c)
    limb.link(id+3,d,e,9.3*c,8.52*c,4*c)
    limb.ball(id+3,[e[0]-6*c,e[1]+3*c,e[2]],[(bear?19:15.4)*c,(bear?12:10.6)*c,(bear?18:14)*c],4*c)
    const g=limb.mesh(far?4.65*c:1.946*c,far?164:3068,mesh=>paint(mesh,s,true))
    if(!far)relaxWeights(g,38,(x,y)=>.657*ease(-leg*.925,-leg*.641,y),3)
    blendSocketNormals(g,leg,field.distance,19*c)
    paint(g,s,false)
    const {position:p,_bones:bone,_blend:w}=g.attributes
    for(let j=0;j<p.count;j++){
      const y=p.getY(j)
      // A soft ramp, including the shoulder contribution below its
      // lower edge. Keep any bend into the elbow intact.
      const k=j*4
      let total=0
      for(let o=k;o<k+4;o++){
        const joint=bone.array[o]
        if(joint===id||joint===cap)total+=w.array[o]
      }
      if(!total)continue
      const u=ease(-leg*.418,-leg*.073,y)
      const t=ease(-leg*.137,leg*.096,y)
      if(!u) {
        for(let o=k;o<k+4;o++)if(bone.array[o]===cap)bone.array[o]=id
        continue
      }
      const first=Math.round(total*(1-u)),last=Math.round(total*t*u)
      // A low-slung shoulder can overlap the forearm in bind space.
      // Taper that residual lower-limb influence into the muscle cap.
      const lower=Math.round((255-total)*(1-ease(-leg*.226,-leg*.137,y)))
      bone.setXYZW(j,id,cap,front?2:0,id+1)
      w.setXYZW(j,first/255,(255-first-last-lower)/255,last/255,lower/255)
    }
    root.add(new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true})))
  }
  const geo=field.mesh(far?4.89:2.156,far?681:15152,mesh=>paint(mesh,s,true))
  if(!far)relaxWeights(geo,38,(x,y)=>.577*ease(neck[0]+3,neck[0]-39,x),3)
  paint(geo,s,false)
  root.add(new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true})))
  return geo
}

function paws(root,s) {
  const {far,cat,legs,bear,bandit,fox,leg,limb:c,colors:[back,side,bib,dark]}=s
  for(const [i,row] of legs.entries()){
    const bone=21+i*4,[x,,z]=row[4]
    const depth=(bear?1.08:bandit?.85:cat?.915:1)*c
    const front=i<2
    const toes=bear||bandit?5:4
    const color=(s.siam?dark:s.persian?side:fox||bandit?black:bear?dark:s.collie||cat&&!s.lynx&&!s.wild?white:
      s.short||s.shepherd||s.berner||s.terrier?bib:s.lab||s.airedale?side:side.clone().lerp(bib,.417))
    if(far){
      if(bear||bandit){
        // Keep the claw pivot on the silhouette at distance. One
        // tapered pad replaces the individual digits and claws.
        const end=bear?27.49:27.71
        const knots=[[-5,7,5,9],[7,7.44,7.39,17.4],[17,5.55,5.46,15.2],
          [end-3.7,2.38,1.96,9.23],[end,1.018,.397,.91]]
        grid(root,4,8,(u,v,put)=>{
          const [dx,h,r,w]=knots[u*4]
          put(x+dx*c,-leg+(h+r*Math.cos(tau*v))*depth,z+w*Math.sin(tau*v)*depth,color,.834)
        }).mesh.userData.bone=bone
      }
      continue
    }
    for(let j=0;j<toes;j++) {
      const t=j-(toes-1)*.5
      const soft=s.drop
      const dx=x+((soft?8.82:10.63)-2.418*t*t)*c
      const dz=z+t*depth*(front?7.617:6.917)
      const h=depth*(bear?8.36:cat?6.734:soft?7.22:6.11)
      const length=(bandit?13.27:cat?8.728:10.73)*c
      oval(root,[dx,-leg+h,dz],[length,h,4.826*depth],color.clone().multiplyScalar(soft?.918+.071*sin(j*4):.737+.152*sin(j*4)),
        9,[0,-.139*t,-.076]).userData.bone=bone
      if(!cat){
        const len=bear?8:bandit?5:soft?2.36:3.47
        sweep(root,[[dx+length*.46,-leg+h*1.092,dz,2.067*depth],
          [dx+length*.912,-leg+h*.937,dz+t*.218,1.732*depth],
          [dx+length+len*c*.442,-leg+h*.633,dz+t*.482,1.041*depth],
          [dx+length+len*c*.79,-leg+1.226,dz+t*.786,.061]],6,4,bear?0x92745f:0x49382c).mesh.userData.bone=bone
      }
    }
  }
}

function tail(root,s) {
  const {far,tail:start,length,brush,cat,fox,bear,bandit,kit,wild,lynx,collie,short,colors:[back,side,bib,dark]}=s
  const rows=far?12:48
  const mesh=grid(root,rows,far?6:15,(u,v,put)=>{
    const tip=sqrt(max(.00001,1-ease(fox?.693:wild||lynx||s.airedale?.879:cat?.916:.769,1,u)))
    const bush=s.spitz?.5+.62*sin(2.6*u+.16)+.07*sin(7*tau*v+5*u):s.airedale?1.24-.5*u:s.lab||s.terrier||s.puppy?1.19-.82*u:s.longhair||s.berner?(.647+.542*sin(2.897*u)+.076*sin(7*tau*v+5.66*u)):
      short||s.siam?1.113-u*(short?.671:.473):cat&&!lynx?.943+.119*cos(3*u):.511+.587*sin(3.017*u)
    const width=brush*tip*bush
    const col=side.clone().lerp(back,ease(-.78,.61,cos(tau*v))*.691)
    if(s.berner)col.lerp(dark,.66).lerp(bib,ease(.806,.864,u+.015*sin(3*tau*v)))
    else if(s.airedale)col.copy(side).lerp(back,.96*ease(-.62,.14,cos(tau*v)))
    else if(s.spitz)col.copy(side).lerp(bib,(s.chow?.5:.7)*ease(.5,-.5,cos(tau*v))+.2*u).lerp(dark,s.pom?.3*ease(.84,.98,u):0)
    else if(s.terrier)col.lerp(rust,ease(.4,.25,u))
    else if(s.blackCat||s.whiteCat)col.lerp(back,.17)
    else if(s.calico)col.lerp(rust,ease(.02,.22,u)).lerp(dark,ease(.54,.61,u+.06*sin(tau*v)))
    else if(s.lab)col.lerp(side,.2+.55*u)
    else if(s.siam)col.lerp(dark,.894+.094*ease(0,.29,u))
    else if(s.persian)col.lerp(bib,.247*ease(.691,-.783,cos(tau*v)))
    else if(fox||collie)col.lerp(white,ease(.727,.831,u+.039*sin(tau*v*4)))
    else if(lynx)col.lerp(black,ease(.527,.646,u))
    else if(bandit||cat){
      const wave=cos(u*(bandit?35.782:wild?32.997:51.063)+.483*sin(tau*v))
      const weight=max(ease(.846,.919,u),ease(-.253,.51,wave)*(wild?ease(.244,.544,u):1))
      col.lerp(kit?dark:bandit?black:charcoal,weight*(s.forest?.763:1))
      if(s.forest)col.lerp(bib,.31*ease(.1,-.79,cos(tau*v)))
      if(bandit)col.lerp(bib,(1-weight)*.741)
    }else col.lerp(dark,(bear?.2:.84)*ease(.672,.926,u))
    put(start[0]-length*u,start[1]+width*cos(tau*v),width*sin(tau*v),col,.854+.124*sin(53*u+tau*v*8))
  },true)
  const assign=o=>{
    o.userData.bind=(p,i,bones,weights)=>{
      const u=T.MathUtils.clamp((start[0]-p.x)/length*8-.5,0,7)
      const n=Math.floor(u),w=Math.round(255*(u-n))
      bones.push(10+n,min(17,11+n),0,0)
      weights.push(255-w,w,0,0)
    }
  }
  assign(mesh.mesh)
  if(!far){
    fur(mesh,bear?176:s.spitz?2300:brush>=26?1670:697,s.spitz?25:min(17,brush*.536),s.spitz?2.3:min(1.71,brush*.059),1,83)
    assign(root.children.at(-1))
  }
}

// Long hair breaks the outline of a stand-off or a wire coat. Sample the
// finished skin by area, inherit its colour and its bind weights, and let
// each tuft leave the surface at the angle of that region.
function guardHairs(root,s) {
  const {far,head,skull:k,leg,body:b,girth:g,airedale,chow,reach}=s,low=(s.nose[1]-head[1])/k
  let seed=airedale?719:chow?263:947
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  // A distant model keeps the few tufts that show in its outline.
  // Length, lift and the fall of the hair at a point of the bind pose.
  const row=(p,bone)=>{
    const x=(p.x-head[0])/k,y=(p.y-head[1])/k,z=abs(p.z)/k
    if(bone===4){
      if(airedale){
        const beard=ease(reach-62,reach-40,x)*ease(low+5,low-4,y)
        const brow=ease(39,46,x)*ease(58,50,x)*ease(11,15,y)*ease(8,13,z)
        if(brow>.3)return [13,.3,.9,-.5]
        return beard>.1&&x<reach-3?[7+18*beard*(.6+.4*ease(reach-60,reach-22,x)),.2,.3,-1]:[0]
      }
      if(x>22)return [0]
      return [(chow?26:16)*ease(24,-8,x),chow?.72:.6,-.8,y>14?.1:-.42]
    }
    if(airedale){
      if(far)return [0]
      if(bone<18||bone>=34)return [bone>=10&&bone<18?7:10.5,.3,-1,-.42]
      const part=(bone-18)%4
      // Bare the front of the stifle. It carries the sleeping dog.
      if(bone>=26&&part===0&&p.y<-.36*leg)return [0]
      // The furnishings fill the limb to a straight column.
      return part<2?[10+6*ease(-leg*.3,-leg*.6,p.y),.34,-.3,-1]:part===2?[11,.3,-.1,-1]:[0]
    }
    if(far&&bone>=18)return [0]
    if(bone>=18&&bone<34)return (bone-18)%4<1?[chow?14:17,.34,-.6,-1]:p.x<-60&&(bone-18)%4<2?[chow?11:15,.42,-1,-.6]:[0]
    const breech=ease(-112*b,-142*b,p.x)*ease(30*g,-6*g,p.y)
    const frill=ease(66*b,112*b,p.x)*ease(46*g,8*g,p.y)
    const skirt=ease(-22*g,-52*g,p.y)
    if(far&&max(breech,frill,skirt)<.62)return [0]
    // Lay the frill flat where the folded wrists pass in a jump.
    const trim=ease(68*b,92*b,p.x)*ease(9*g,-14*g,p.y)
    return [((chow?15:18)+(chow?9:12)*max(breech,frill,.7*skirt))*(1-.42*trim),
      (.62-.26*max(breech,frill,skirt))*(1-.6*trim),-.72,-.34-.6*max(breech,frill,skirt)]
  }
  const pos=[],nor=[],tint=[],ids=[],mass=[]
  const P=[0,1,2].map(()=>new T.Vector3()),N=new T.Vector3(),q=N.clone(),d=N.clone(),w=N.clone(),e=N.clone(),c=new T.Color(),c1=c.clone()
  root.updateMatrixWorld(true)
  const skins=root.children.filter(o=>o.geometry?.attributes._bones)
  const budget=far?airedale?64:130:airedale?7600:5200
  let total=0
  const faces=[]
  for(const o of skins){
    const {position:p,_bones:id}=o.geometry.attributes,index=o.geometry.index.array
    for(let i=0;i<index.length;i+=3){
      for(let j=0;j<3;j++)P[j].fromBufferAttribute(p,index[i+j])
      N.subVectors(P[1],P[0]).cross(q.subVectors(P[2],P[0]))
      const area=N.length()
      q.copy(P[0]).add(P[1]).add(P[2]).multiplyScalar(1/3)
      const bone=id.array[4*index[i]],r=row(q,bone)
      if(!r[0]||!area)continue
      total+=area*(airedale&&bone===4?7.4:airedale&&bone>=18&&bone<34?3.4:bone===4?2.1:1)
      faces.push([total,o.geometry,i,r])
    }
  }
  let f=0
  for(let n=0;n<budget;n++){
    const at=(n+random())/budget*total
    while(f<faces.length-1&&faces[f][0]<at)f++
    const [,geo,i,[length,lift,fx,fy]]=faces[f]
    const {position:p,normal,color,_bones:id,_blend:m}=geo.attributes,index=geo.index.array
    const u=sqrt(random()),v=random(),share=[1-u,u*(1-v),u*v]
    q.set(0,0,0);N.set(0,0,0);c.setRGB(0,0,0)
    for(let j=0;j<3;j++){
      const a=index[i+j]
      q.addScaledVector(w.fromBufferAttribute(p,a),share[j])
      N.addScaledVector(w.fromBufferAttribute(normal,a),share[j])
      c1.fromBufferAttribute(color,a)
      c.r+=c1.r*share[j];c.g+=c1.g*share[j];c.b+=c1.b*share[j]
    }
    N.normalize()
    d.set(fx,fy,.5*(random()-.5)).projectOnPlane(N)
    if(d.lengthSq()<.0001)d.set(-1,0,0).projectOnPlane(N)
    d.normalize()
    w.crossVectors(N,d).normalize()
    const l=length*(far?.8:.5+.62*random()),half=l*(far?.36:airedale?.125:.135)*(.7+.5*random())
    const light=.8+.34*random(),near=index[i+share.indexOf(max(...share))]
    e.copy(q).addScaledVector(d,l*(1-lift*.5)).addScaledVector(N,l*lift*(.7+.6*random()))
    // Never let a feather hang below the sole.
    e.y=max(e.y,-leg+11)
    q.addScaledVector(N,-.05*l)
    // Wind each tuft with the skin below, so both catch the same light.
    for(const [side,gain] of [[1,.86],[-1,.95],[0,1.13]]){
      const x=side?w.clone().multiplyScalar(side*half).add(q):e
      pos.push(x.x,x.y,x.z)
      nor.push(N.x,N.y,N.z)
      tint.push(c.r*light*gain,c.g*light*gain,c.b*light*gain)
      for(let j=0;j<4;j++){ids.push(id.array[4*near+j]);mass.push(m.array[4*near+j])}
    }
  }
  if(airedale){
    // The goatee hangs from the mandible and opens with it. The
    // moustache above stays on the upper lip.
    const X=s.nose[0],Y=s.nose[1]-.98*s.front*k,wide=.86*s.front*k
    for(let n=0;n<(far?14:330);n++){
      const u=random(),z=(random()*2-1)*wide,x=X-(8+34*u)*k,l=(far?22:10+15*random())*k*(1-.45*u)
      const y=Y-.3*s.front*k*sqrt(max(0,1-(z/wide)**2))+2*k,half=l*(far?.3:.1),light=.78+.34*random()
      c.copy(s.colors[1]).lerp(s.colors[2],random()*.7).multiplyScalar(light)
      const side=z<0?-1:1
      for(const [dx,dy,dz] of [[-half*side,0,0],[half*side,0,0],[.2*l,-l,.22*z]]){
        pos.push(x+dx,y+dy,z+dz)
        nor.push(.1,-.35,side*.93)
        tint.push(c.r,c.g,c.b)
        ids.push(9,0,0,0);mass.push(255,0,0,0)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(nor,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  geo.setAttribute('_bones',new T.Uint8BufferAttribute(ids,4))
  geo.setAttribute('_blend',new T.Uint8BufferAttribute(mass,4,true))
  root.add(new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide})))
}

export function buildCarnivore(key,far=false) {
  const s=anatomy(key,far),root=new T.Group()
  const geo=body(root,s)
  const face=features(root,s,geo)
  tail(root,s)
  paws(root,s)
  if(s.airedale||s.spitz)guardHairs(root,s)
  const unit=s.scale*.001
  const geometry=weightedGeometry(root,unit)
  const m=a=>a.map(v=>v*unit)
  const anchors={skin:s.tongue?39:38,...(s.tongue?{tongue:m(s.tongue)}:{}),hips:m(s.hips),chest:m(s.chest),neck:m(s.neck),head:m(s.head),
    ears:face.ears.map(m),eyes:face.eyes.map(m),jaw:m(face.jaw),nose:m(s.nose),
    tail:m(s.tail),tailLength:s.length*unit,brush:s.brush*unit,
    legs:s.legs.map(row=>row.map(m)),scale:s.scale,tempo:s.tempo}
  // A tail carried over the back does not lengthen the silhouette.
  const tip=s.nose[0]+s.skull*9,end=s.tail[0]-(s.spitz?46*s.body:s.length)
  const span=(tip-end)*unit
  const fit=max((s.leg+s.head[1]+s.ear+46)*.957,(tip-end)*.771)*unit
  const focus=m([(tip+s.tail[0]-(s.spitz?20:s.length*.584))*.5,(s.head[1]+s.ear+52-s.leg)*.5,0])
  return {geometry,anchors,span,foot:-s.leg*unit,fit,focus}
}
