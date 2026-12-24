import {BufferAttribute,BufferGeometry,CatmullRomCurve3,Color,Vector3} from 'three'

// Local breeds from the animals that are there: another coat, darker quarters
// and horns of any length, made once at load time. The horns join the coat
// geometry and follow the skull: no extra draws, no work per frame.
const {abs,cos,hypot,max,min,PI,sin}=Math,TAU=2*PI,skull=4
const ease=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
const luma=(r,g,b)=>.3*r+.6*g+.1*b

/** Relative shapes per metre of horn: forward, up, outward. The last point is the tip. */
export const hornShapes=Object.freeze({
  lyre:Object.freeze([[0,0,0],[.02,.10,.17],[.10,.30,.32],[.14,.55,.36],[.07,.76,.40],[-.03,.88,.50]].map(Object.freeze)),
  crescent:Object.freeze([[0,0,0],[.04,.05,.22],[.14,.18,.42],[.22,.40,.52],[.24,.60,.48],[.22,.72,.42]].map(Object.freeze)),
  short:Object.freeze([[0,0,0],[.06,.05,.30],[.24,.10,.52],[.48,.16,.56],[.66,.24,.44]].map(Object.freeze)),
})
export const breedPresets=Object.freeze({
  // Grey steppe cattle of southern and eastern Europe.
  steppe:Object.freeze({coat:0xb9b3a6,quarters:0x6a655e,horns:Object.freeze({shape:'lyre',length:.72})}),
  steppeDark:Object.freeze({coat:0x9a948a,quarters:0x3c3936,horns:Object.freeze({shape:'crescent',length:.66,radius:.042})}),
  whiteOx:Object.freeze({coat:0xe2dccd,quarters:0xbdb6a8,horns:Object.freeze({shape:'short',length:.34})}),
})

/** Coat in a new colour. Dark skin, hooves and eyes keep theirs. */
function dye(lod,geo,{coat,quarters}) {
  const {position:p,color:source}=geo.attributes,out=new Float32Array(p.count*3),c=new Color(),k=new Color()
  const light=coat==null?null:new Color(coat),dark=quarters==null?null:new Color(quarters),m=lod.anchors
  let mean=0
  for(let i=0;i<p.count;i++) mean+=luma(source.getX(i),source.getY(i),source.getZ(i))/p.count
  const back=m.hips[0],chest=m.chest[0],belly=m.legs[1][0][1]
  for(let i=0;i<p.count;i++) {
    c.setRGB(source.getX(i),source.getY(i),source.getZ(i))
    const value=luma(c.r,c.g,c.b)/mean,share=ease(.22,.55,value)
    if(light&&share) {
      k.copy(light)
      if(dark) {
        // Neck, shoulders and the lower thighs are the dark quarters.
        const x=p.getX(i),y=p.getY(i),fore=ease(back+.35*(chest-back),chest,x)*ease(m.nose[0],m.head[0]-.05,x)
        k.lerp(dark,min(1,.72*fore+.45*ease(belly+.06,belly-.22*m.height,y)*(1-fore)))
      }
      c.lerp(k.multiplyScalar(min(1.25,.45+.55*value)),share)
    }
    out.set([c.r,c.g,c.b],3*i)
  }
  return out
}

function growHorns(lod,geo,{shape='lyre',length=.5,radius=.032,colour=0xd9cdb0,tip=0x2a2522}={}) {
  const path=typeof shape==='string'?hornShapes[shape]:shape,coarse=lod.lod===1,m=lod.anchors,p=geo.attributes.position,ids=geo.attributes.skinIndex,weights=geo.attributes.skinWeight
  const pos=[],nor=[],col=[],index=[],rows=coarse?6:22,sides=coarse?5:12,base=new Color(colour),end=new Color(tip),c=new Color()
  // The root sits where the skull is widest just behind the eyes, a little inside the coat.
  const eye=m.eyes[1],x=m.head[0]+.18*(eye[0]-m.head[0]),y=m.head[1]+.004*m.height
  let wide=0
  for(let i=0;i<p.count;i++) if(ids.getX(i)===skull&&weights.getX(i)>.6&&hypot(p.getX(i)-x,p.getY(i)-y)<.05*m.height) wide=max(wide,min(p.getZ(i),abs(eye[2])*.8))
  const root=(wide||.45*abs(eye[2]))-.35*radius
  for(const s of [-1,1]) {
    const line=new CatmullRomCurve3(path.map(q=>new Vector3(x+q[0]*length,y+q[1]*length,s*(root+q[2]*length)))),first=pos.length/3
    const t=new Vector3(),u=new Vector3(),w=new Vector3(),q=new Vector3(),n=new Vector3()
    for(let i=0;i<=rows;i++) {
      const f=i/rows,r=radius*((1-f)**.72)*(1+(coarse?0:.045*sin(f*62)*ease(.5,.08,f)))+.0012
      line.getPointAt(f,q);line.getTangentAt(f,t)
      u.set(1,0,0).addScaledVector(t,-t.x).normalize();w.crossVectors(t,u)
      c.copy(base).lerp(end,ease(.58,.95,f)).multiplyScalar(.93+.07*sin(f*40))
      for(let j=0;j<=sides;j++) {
        const a=j/sides*TAU
        n.copy(u).multiplyScalar(cos(a)).addScaledVector(w,sin(a))
        pos.push(q.x+n.x*r,q.y+n.y*r,q.z+n.z*r);nor.push(n.x,n.y,n.z);col.push(c.r,c.g,c.b)
        if(i<rows&&j<sides) {const k=first+i*(sides+1)+j;index.push(k,k+1,k+sides+1,k+1,k+sides+2,k+sides+1)}
      }
    }
  }
  return {pos,nor,col,index}
}

function derive(lod,o) {
  const part=lod.parts[0],geo=part.geo,a=geo.attributes,count=a.position.count,coat=dye(lod,geo,o)
  const extra=o.horns?growHorns(lod,geo,o.horns===true?{}:o.horns):{pos:[],nor:[],col:[],index:[]},mass=count+extra.pos.length/3,out=new BufferGeometry()
  const join=(source,more,Type)=>{
    const data=new Type(mass*source.itemSize)
    for(let i=0;i<count;i++) for(let j=0;j<source.itemSize;j++) data[i*source.itemSize+j]=source.getComponent(i,j)
    data.set(more,count*source.itemSize)
    return new BufferAttribute(data,source.itemSize)
  }
  const joints=[],shares=[]
  for(let i=count;i<mass;i++) {joints.push(skull,0,0,0);shares.push(1,0,0,0)}
  out.setAttribute('position',join(a.position,extra.pos,Float32Array)).setAttribute('normal',join(a.normal,extra.nor,Float32Array))
    .setAttribute('color',join(new BufferAttribute(coat,3),extra.col,Float32Array))
    .setAttribute('skinIndex',join(a.skinIndex,joints,Uint16Array)).setAttribute('skinWeight',join(a.skinWeight,shares,Float32Array))
  const old=geo.index?.count??count,faces=new (mass>65535?Uint32Array:Uint16Array)(old+extra.index.length)
  for(let i=0;i<old;i++) faces[i]=geo.index?geo.index.getX(i):i
  extra.index.forEach((k,i)=>{faces[old+i]=k+count})
  out.setIndex(new BufferAttribute(faces,1));out.computeBoundingSphere()
  const s=out.boundingSphere
  return {...lod,parts:[{...part,geo:out,triangles:faces.length/3},...lod.parts.slice(1)],radius:max(lod.radius,s.center.length()+s.radius)}
}

/**
 * Returns a copy of a hoofed animal as another breed. The original stays as it is, the material is shared.
 * `breed` is a preset name or `{ coat, quarters, horns: { shape, length, radius, colour, tip } }`.
 * Use a polled animal such as `limousin` as the base when horns are wanted. Release the copy with disposeBreed.
 */
export function deriveBreed(model,breed='steppe') {
  if(!model?.parts||model.anchors?.legs?.length!==4||!model.anchors.hips) throw new TypeError('Expected a hoofed animal')
  if(typeof breed==='string'&&!Object.hasOwn(breedPresets,breed)) throw new RangeError('Unknown breed: '+breed)
  const o=typeof breed==='string'?breedPresets[breed]:breed,h=o.horns
  if(h&&h!==true) {
    if(typeof h.shape==='string'&&!Object.hasOwn(hornShapes,h.shape)) throw new RangeError('Unknown horns: '+h.shape)
    for(const k of ['length','radius']) if(h[k]!=null&&!(h[k]>0&&h[k]<2)) throw new RangeError('Expected metres for '+k)
  }
  if(!model.parts[0].geo.attributes.color) throw new TypeError('Textured models cannot be dyed yet')
  const out=derive(model,o)
  if(model.distant) out.distant=derive(model.distant,o)
  if(model.close) out.close=derive(model.close,o)
  return out
}
/** Releases the geometry of one derived copy. The animal it was made from and the shared material stay. */
export function disposeBreed(model) {
  for(const lod of [model,model.distant,model.close]) lod?.parts[0].geo.dispose()
}
