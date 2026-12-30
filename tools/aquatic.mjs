import * as T from 'three'
import { weightedGeometry } from './skin-field.mjs'
import { metres, sat } from './sculpt.mjs'

// A membrane has a continuous root line. Store the opacity at the sampled
// point so a stiff ray and a thin web can share a single draw.
export function sheet(root,rows,cols,emit,bind,{wrap=false,flip=false}={}) {
  const pos=[],tint=[],index=[],width=wrap?cols:cols+1
  function put(x,y,z,c,alpha=1,gain=1){
    pos.push(x,y,z)
    tint.push(c.r*gain,c.g*gain,c.b*gain,sat(alpha))
  }
  for(let i=0;i<=rows;i++)for(let j=0;j<width;j++) {
    emit(i/rows,j/cols,put,i,j)
    if(i===rows||j===cols)continue
    const a=width*i+j,b=width*i+(j+1)%width,c=a+width,d=b+width
    if(flip)index.push(a,c,b,b,c,d)
    else index.push(a,b,c,b,d,c)
  }
  if(pos.length!==3*width*(rows+1)) throw Error('Missing membrane vertex')
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(tint,4))
  geo.setIndex(index)
  geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}))
  if(typeof bind==='function')mesh.userData.bind=bind
  else mesh.userData.bone=bind
  root.add(mesh)
  return mesh
}

export function link(bones,weights,a,b,k){
  const w=Math.round(sat(k)*255)
  bones.push(a,b,0,0)
  weights.push(255-w,w,0,0)
}

// A continuous lighting normal across the two copies of the pigment
// seam. Further parts in the same draw take the neutral texel at (0,0).
export function unroll(geo,rows,cols,station){
  const {position:p,normal:n}=geo.attributes,uv=new Float32Array(p.count*2)
  const a=new T.Vector3(),b=new T.Vector3()
  for(let i=0;i<=rows;i++){
    const k=i*(cols+1)
    a.fromBufferAttribute(n,k).add(b.fromBufferAttribute(n,k+cols)).normalize()
    n.setXYZ(k,a.x,a.y,a.z);n.setXYZ(k+cols,a.x,a.y,a.z)
    for(let j=0;j<=cols;j++){
      uv[2*(k+j)]=station(p.getX(k+j))
      uv[2*(k+j)+1]=j/cols
    }
  }
  return uv
}

// Choose the least foreshortened plane of each triangle in the bind pose.
// Only vertices on a change of plane need a second UV. They keep exactly
// the normal and weights of the original edge.
function grainCoords(geo,spacing){
  const {position:p}=geo.attributes,idx=geo.index.array
  const keys=new Int32Array(3*p.count).fill(-1),source=[],uv=[],faces=[]
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
  for(let i=0;i<idx.length;i+=3){
    a.fromBufferAttribute(p,idx[i]);b.fromBufferAttribute(p,idx[i+1]);c.fromBufferAttribute(p,idx[i+2])
    b.sub(a).cross(c.sub(a))
    const x=Math.abs(b.x),y=Math.abs(b.y),z=Math.abs(b.z)
    const axis=x>y&&x>z?0:y>z?1:2
    for(let j=0;j<3;j++){
      const v=idx[i+j],key=3*v+axis
      if(keys[key]===-1){
        keys[key]=source.length
        source.push(v)
        uv.push(p.getComponent(v,axis===0?1:0)*spacing,p.getComponent(v,axis===2?1:2)*spacing)
      }
      faces.push(keys[key])
    }
  }
  for(const [name,attr] of Object.entries(geo.attributes)){
    const size=attr.itemSize,arr=new attr.array.constructor(size*source.length)
    for(let i=0;i<source.length;i++)for(let j=0;j<size;j++)arr[i*size+j]=attr.array[source[i]*size+j]
    geo.setAttribute(name,new T.BufferAttribute(arr,size,attr.normalized))
  }
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(faces)
}

// Drawings and joint centres use millimetres. Remove the collapsed half
// of the quads at each pole before export.
export function aquaticModel(root,anchors,span,foot,focus,fit,{name,roughness,metalness=0,transparent=false,grain=0,flank}){
  const geometry=weightedGeometry(root,.001,transparent)
  const p=geometry.attributes.position,idx=geometry.index.array
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
  let out=0
  for(let i=0;i<idx.length;i+=3){
    a.fromBufferAttribute(p,idx[i]);b.fromBufferAttribute(p,idx[i+1]);c.fromBufferAttribute(p,idx[i+2])
    if(b.sub(a).cross(c.sub(a)).lengthSq()<1e-28)continue
    idx[out++]=idx[i];idx[out++]=idx[i+1];idx[out++]=idx[i+2]
  }
  if(out!==idx.length)geometry.setIndex(new T.BufferAttribute(idx.slice(0,out),1))
  if(grain)grainCoords(geometry,1000/grain)
  if(flank){
    const uv=new T.Float32BufferAttribute(new Float32Array(p.count*2),2)
    uv.array.set(flank)
    geometry.setAttribute('uv',uv)
  }
  geometry.computeBoundingBox();geometry.computeBoundingSphere()
  const material=new T.MeshStandardMaterial({name,vertexColors:true,roughness,metalness,transparent,side:T.DoubleSide})
  return {root,geometry,material,span:span*.001,foot:foot*.001,focus:metres(focus),fit:fit*.001,anchors}
}
