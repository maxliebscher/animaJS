import * as T from 'three/webgpu'
import {cameraViewMatrix,diffuseColor,positionViewDirection,uniform,vec4} from 'three/tsl'
import {growTree,plantTrees} from 'weedsjs/trees'
import {random} from 'weedsjs/grass'
import {createPlantGeometry} from 'weedsjs/geometry'
import {TAU} from '../src/frame.js'
import {bend,cover,shade,trail,waterHeight} from './stag-bank.js'

// A little transmitted light on the side facing the camera. The stems
// stay opaque. One shared sun direction also follows the reflected view.
function leaves(sun) {
  const mat=new T.MeshLambertNodeMaterial({side:T.DoubleSide,vertexColors:true})
  const ray=cameraViewMatrix.mul(vec4(uniform(sun),0)).xyz
  const back=positionViewDirection.dot(ray).negate().max(0).pow(4)
  mat.emissiveNode=diffuseColor.rgb.mul(back.mul(.64).add(.11))
  return mat
}

// A folded WeedsJS blade carries one twig at this distance. Keep the
// smaller leaves in a mipmapped cutout instead of expanding the crowns.
function twigMap() {
  const size=128,rgba=new Uint8Array(4*size*size),rand=random(886)
  function mark(x,y,u,v,radius,stem=false) {
    const dx=u-x,dy=v-y,len=Math.hypot(dx,dy)
    const grey=stem?.56:.54+.45*rand()
    for(let j=Math.max(0,Math.floor(Math.min(y,v)-radius));j<Math.min(size,Math.max(y,v)+radius);j++){
      for(let i=Math.max(0,Math.floor(Math.min(x,u)-radius));i<Math.min(size,Math.max(x,u)+radius);i++){
        const s=((i-x)*dx+(j-y)*dy)/(len*len)
        if(s<0||s>1)continue
        const w=((j-y)*dx-(i-x)*dy)/len
        if(Math.abs(w)>radius*(stem?1:Math.sin(Math.PI*s)**.67))continue
        const c=grey*(w<0?.85:1)
        rgba.set([c*255,c*246,c*221,255],4*(i+size*j))
      }
    }
  }
  mark(64,0,64,118,1,true)
  for(const sign of [-1,1])for(let i=0;i<5;i++){
    const y=12+i*16+6*rand(),x=64+sign*(.59+.24*rand())*Math.min(53,104-y)
    mark(64,y,x,y+14,1,true)
    for(let j=0;j<4;j++){
      const u=64+(x-64)*j/4,v=y+j*3.5
      const k=sign*(11+12*rand()),h=j%2?17+9*rand():-3+12*rand()
      mark(u,v,u+k,v+h,5+5*rand())
    }
  }
  mark(64,86,65,123,9)
  const map=new T.DataTexture(rgba,size,size)
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

// Fit the four faces of each folded blade to the twig, snapping its
// petiole to the nearest drawn bark edge. Do this once per prototype.
function attachTwigs({wood,leaves}) {
  const {position:p,uv}=leaves.attributes,bark=wood.attributes.position
  const keep=[]
  const root=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),offset=new T.Vector3()
  for(let i=0;i<p.count;i+=12){
    let width=0,length=0
    for(let j=i;j<i+12;j++){
      if(uv.getY(j)===0)root.fromBufferAttribute(p,j)
      width=Math.max(width,Math.abs(uv.getX(j)))
      length=Math.max(length,uv.getY(j))
    }
    let best=Infinity
    for(let j=0;j<bark.count;j+=6){
      a.fromBufferAttribute(bark,j).sub(root)
      b.fromBufferAttribute(bark,j+5).sub(root).sub(a)
      a.addScaledVector(b,T.MathUtils.clamp(-a.dot(b)/(b.lengthSq()||1),0,1))
      const d=a.lengthSq()
      if(d<best){best=d;offset.copy(a)}
    }
    let lowest=Infinity
    for(let j=i;j<i+12;j++){
      const v=uv.getY(j)/length
      uv.setXY(j,.5+.5*uv.getX(j)/width,v)
      a.fromBufferAttribute(p,j).addScaledVector(offset,1-v)
      p.setXYZ(j,a.x,a.y,a.z)
      lowest=Math.min(lowest,a.y)
    }
    // Prune entire shoots that would grow from buried shrub roots.
    if(lowest>.18)for(let j=i;j<i+12;j++)keep.push(j)
  }
  if(keep.length<p.count)leaves.setIndex(keep)
}

export function makeWood(bank,sun) {
  // Leave the opening beyond the stag and a clear arc for the camera
  // as the animal turns. Sparse crowns in the distance still have limbs.
  const trees=[
    growTree('broad',{seed:93,detail:'low',form:{trunk:1.88,leaf:[.82,.64],clusters:8,spray:undefined}}),
    growTree('alder',{seed:46,detail:'low',form:{leaf:[.71,.51],clusters:8,spray:undefined}}),
    growTree('alder',{seed:25,detail:'low',form:{points:52,step:.8,reach:2.94,
      kill:1.12,leaf:[.762,.47],clusters:4,spray:undefined}}),
    growTree('shrub',{seed:62,detail:'low',form:{points:58,clusters:6,leaf:[.238,.146],spray:undefined}})
  ]
  for(const tree of trees)attachTwigs(tree)
  const rand=random(6513)
  const places=[
    [0,-9.15,-.4,1.06],[0,-7.94,-4.83,1.04],[1,-11.63,-3.29,.87],
    [1,5.86,-2.16,.81],[1,8.35,3.8,.89],[0,11.67,8.36,.96],
    [3,-5.73,-5.95,.72],[3,-7.95,-3.4,1.12],[3,-8.84,-1,.86],
    [3,5.52,-.72,.87],[3,6.34,2.38,1.06],[3,7.77,6.33,.79],
    [3,.78,-8.3,.81],[3,3.49,-5.52,.55],
    ...[[-14,3],[-13.2,-4],[-14,-8.3],[-16,-12],[-12.6,-14],[-10.6,-12.55],
      [-6.4,-15.8],[-3.95,-11.2],[5.15,-14.74],[5.1,-8.56],[6.68,-5.9],
      [10.5,-2.3],[11.3,1.2],[14,5.8],[13.2,12.4],[9.2,14.4],[6.55,13.7],
      [5.59,17.1],[-1.71,17.6],[-5.58,15.9],[-8.37,16.9]]
      .map(([x,z])=>[2,x,z,.64+.54*rand()])
  ].map(([tree,x,z,scale])=>({
    tree,at:[x,bank.at(x,z),z],scale,turn:TAU*rand(),tall:.9+.3*rand(),tone:.45+.36*rand()
  }))
  for(const p of places){
    const [x,,z]=p.at
    bank.shade(x,z,p.scale*(p.tree===3?1.52:3.85),p.tree===3?.64:.79)
  }
  const wood=new T.MeshLambertNodeMaterial({vertexColors:true})
  const canopy=leaves(sun)
  canopy.map=twigMap()
  canopy.alphaTest=.31
  canopy.alphaToCoverage=true
  canopy.addEventListener('dispose',()=>canopy.map.dispose())
  const grove=plantTrees(trees,places,{wood,leaves:canopy})
  grove.name='Alders and broadleaves'
  for(const item of grove.children){
    item.name=item.material===wood?'Branches':'Canopy'
    item.castShadow=item.receiveShadow=false
  }
  return grove
}

// Root shoots at the actual terrain, including the individual bases of
// the seven blades in a meadow tuft. Never bridge a hollow with the clump.
function plantPatch(geometry,material,sites,bank) {
  const mesh=new T.InstancedMesh(geometry,material,sites.length)
  const p=geometry.attributes.position,roots=[]
  for(let i=0;i<p.count;i++)if(p.getY(i)<0)roots.push(i)
  const plant=new T.Object3D(),tone=new T.Color(),v=new T.Vector3()
  sites.forEach(({x,z,turn,scale,light,dry},i)=>{
    plant.rotation.y=turn
    plant.scale.setScalar(scale)
    plant.updateMatrix()
    let y=bank.at(x,z)
    for(const j of roots){
      v.fromBufferAttribute(p,j).applyMatrix4(plant.matrix)
      y=Math.min(y,bank.at(x+v.x,z+v.z)-v.y-.001)
    }
    plant.matrix.setPosition(x,y,z)
    mesh.setMatrixAt(i,plant.matrix)
    mesh.setColorAt(i,tone.setRGB(1.32+dry,.912-.12*dry,.74-.24*dry).multiplyScalar(light))
  })
  mesh.name=geometry.name
  mesh.receiveShadow=true
  mesh.computeBoundingSphere()
  return mesh
}

export function makeReeds(bank,stones,grove,sun) {
  const rand=random(991),plants=new T.Group(),material=leaves(sun)
  plants.name='Grasses and reeds'
  const roots=[],m=new T.Matrix4()
  for(const tree of grove.children)if(tree.name==='Branches'){
    for(let i=0;i<tree.count;i++){
      tree.getMatrixAt(i,m)
      roots.push({x:m.elements[12],z:m.elements[14],radius:.24})
    }
  }
  const occupied=roots.concat(stones.occupied)
  const free=(x,z,r)=>trail(x,z)>.31+r&&!occupied.some(o=>
    (x-o.x)**2+(z-o.z)**2<(o.radius+r)**2)
  const site=(x,z,scale)=>({x,z,scale,light:(.46+.47*rand())*shade(x,z),dry:rand()**3*.83,turn:TAU*rand()})
  const short=[],tufts=[],high=[],rushes=[],sedge=[]
  for(let i=0;i<572;i++){
    const z=rand()*16-8,x=bend(z)+(i%3?.48-5.8*rand():4.41+rand()*2.68)
    const size=.42+.85*rand(),clump=rand()
    for(let k=0;k<9;k++){
      const a=TAU*rand(),r=.53*rand(),u=x+r*Math.cos(a),v=z+r*Math.sin(a)
      if(cover(u,v)<.12+.78*rand()||!free(u,v,.138*size))continue
      const scale=size*(.81+.41*rand())
      if(clump>.9&&v<-.77)high.push(site(u,v,scale))
      else if(clump<.37)tufts.push(site(u,v,scale))
      else short.push(site(u,v,scale))
    }
  }
  // Reed beds follow the water line in broken groups. Keep the near
  // sightline and the crossing of the reflected sun open.
  for(const [edge,z] of [[4.31,-4.23],[4.29,-1.34],[4.24,1.66],[4.38,4.92],
    [.76,-2.61],[.74,-5.22],[.79,6.52],[4.28,7.56]]){
    for(let i=0;i<64;i++){
      const v=z+(rand()-.5)*1.69,x=edge+bend(v)+(rand()-.5)*.424,y=bank.at(x,v)
      const scale=.53+.52*rand()
      if(y<waterHeight-.062||y>.158||!free(x,v,.213*scale))continue
      const patch=(v<-.72||v>6)&&i%3?rushes:sedge
      patch.push(site(x,v,edge<1&&v<0?.74*scale:scale))
    }
  }
  for(const [species,sites,height,lod,variant] of [
    ['meadow',short,.175,'far',1],['meadow',tufts,.247,'far',0],['meadow',high,.39,'mid',2],
    ['reeds',rushes,1.07,'mid',0],['reeds',sedge,.65,'far',1]]){
    const geometry=createPlantGeometry(species,{height,lod,variant,seed:34,drought:sites===tufts?.32:.08})
    const patch=plantPatch(geometry,material,sites,bank)
    patch.castShadow=species==='reeds'
    plants.add(patch)
  }
  return plants
}

// Compact the existing draws only when a cell enters or leaves the shot.
// Test the bank from both cameras. Keep every shadow caster, even offscreen.
export function plantVisibility(grove,plants) {
  const view=new T.Frustum(),mirror=new T.Frustum(),vp=new T.Matrix4()
  const flip=new T.Matrix4().makeScale(1,-1,1).setPosition(0,2*waterHeight,0)
  const matrix=new T.Matrix4(),bounds=new T.Box3(),color=new T.Color()
  const batches=[...grove.children,...plants.children].filter(mesh=>!mesh.castShadow).map(mesh=>{
    const matrices=mesh.instanceMatrix.array.slice(),colors=mesh.instanceColor.array.slice()
    const cells=new Map()
    mesh.geometry.computeBoundingBox()
    for(let i=0;i<mesh.count;i++){
      const e=matrix.fromArray(matrices,16*i).elements
      const key=mesh.count<100?i:Math.floor(e[12]/1.8)+','+Math.floor(e[14]/1.8)
      if(!cells.has(key))cells.set(key,{box:new T.Box3(),indices:[],visible:true})
      const cell=cells.get(key)
      cell.box.union(bounds.copy(mesh.geometry.boundingBox).applyMatrix4(matrix))
      cell.indices.push(i)
    }
    return {mesh,matrices,colors,cells:[...cells.values()]}
  })
  return camera=>{
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    view.setFromProjectionMatrix(vp,camera.coordinateSystem)
    mirror.setFromProjectionMatrix(vp.multiply(flip),camera.coordinateSystem)
    for(const {mesh,matrices,colors,cells} of batches){
      let changed=false
      for(const cell of cells){
        const visible=view.intersectsBox(cell.box)||mirror.intersectsBox(cell.box)
        if(visible!==cell.visible){changed=true;cell.visible=visible}
      }
      if(!changed)continue
      let n=0
      for(const cell of cells)if(cell.visible)for(const i of cell.indices){
        mesh.setMatrixAt(n,matrix.fromArray(matrices,16*i))
        mesh.setColorAt(n++,color.fromArray(colors,3*i))
      }
      mesh.count=n
      mesh.instanceMatrix.needsUpdate=true
      mesh.instanceColor.needsUpdate=true
    }
  }
}
