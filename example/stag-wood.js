import * as T from 'three/webgpu'
import {cameraViewMatrix,diffuseColor,positionViewDirection,uniform,vec4} from 'three/tsl'
import {streamTrees} from './stag-trees.js'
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

export function makeWood(bank,sun) {
  return streamTrees(bank,leaves(sun))
}

// Root shoots at the actual terrain, including the individual bases of
// the seven blades in a meadow tuft. Never bridge a hollow with the clump.
function plantPatch(geometry,material,sites,bank) {
  const mesh=new T.InstancedMesh(geometry,material,sites.length)
  const p=geometry.attributes.position,roots=[]
  for(let i=0;i<p.count;i++)if(p.getY(i)<0)roots.push(i)
  const plant=new T.Object3D(),tone=new T.Color(),v=new T.Vector3()
  sites.forEach(({x,z,turn,scale,spread,light,dry},i)=>{
    plant.rotation.y=turn
    plant.scale.set(spread,scale,spread)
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

// Use one tapered triangle per short WeedsJS ribbon. The two base
// vertices keep their own roots, the upper pair meets at a single tip.
function taper(geometry) {
  const {position:p}=geometry.attributes,index=geometry.index.array,blades=[]
  for(let i=0;i<index.length;i+=6){
    const tip=4*(i/6)+2
    for(let j=3*tip;j<3*tip+3;j++)p.array[j]=(p.array[j]+p.array[j+3])*.5
    blades.push(index[i],index[i+1],index[i+2])
  }
  geometry.setIndex(blades)
}

export function makeReeds(bank,stones,grove,sun) {
  const plants=new T.Group(),material=leaves(sun)
  let rand=random(991)
  plants.name='Grasses and reeds'
  const roots=[],m=new T.Matrix4()
  for(const tree of grove.children)if(tree.name==='Branches'){
    for(let i=0;i<tree.count;i++){
      tree.getMatrixAt(i,m)
      roots.push({x:m.elements[12],z:m.elements[14],radius:.24})
    }
  }
  const free=(x,z,r)=>trail(x,z)>.31+r&&stones.clear(x,z,r)
  const site=(x,z,scale,spread=scale)=>({x,z,scale,spread,light:(.46+.47*rand())*shade(x,z),dry:rand()**3*.83,turn:TAU*rand()})
  const short=[],tufts=[],high=[],rushes=[],sedge=[]
  // A low continuous sward, with more shoots close to the track.
  for(let i=0;i<7390;i++){
    const z=rand()*16-8,x=bend(z)+(i%4?.71-6.64*rand()**1.41:4.29+3.1*rand())
    const green=cover(x,z),spread=.64+.5*rand()
    if(green<.06+.55*rand()||!free(x,z,.112*spread))continue
    short.push(site(x,z,(.48+.92*rand())*(.63+.37*green),spread))
  }
  // Taller blades gather in broken seams between the low patches.
  for(let i=0;i<383;i++){
    const z=rand()*16-8,x=bend(z)+(i%3?.55-5.8*rand():4.43+rand()*2.68)
    const size=.49+.64*rand(),long=rand()<.11&&z<-.97
    const count=3+Math.floor(rand()*10)
    for(let k=0;k<count;k++){
      const a=TAU*rand(),r=.61*rand(),u=x+r*Math.cos(a),v=z+r*Math.sin(a)*.64
      const spread=.51+.46*rand()
      if(cover(u,v)<.19+.77*rand()||!free(u,v,.185*spread))continue
      const scale=size*(.55+.79*rand())
      if(long)high.push(site(u,v,scale,spread))
      else tufts.push(site(u,v,scale,spread))
    }
  }
  // Short sedges break the outline of the outside bend below the wood.
  // Sink each set of roots into the sloping bank just like the near ones.
  for(let i=0;i<320;i++){
    const x=.94+4.41*rand(),z=-10.27+.63*Math.cos(3*x)+(rand()-.5)*2.34
    const scale=1.19+rand()*(1.46+.72*Math.cos(5.3*x+z))
    if(cover(x,z)>.25&&free(x,z,.22))tufts.push(site(x,z,scale,.78+.53*rand()))
  }
  // An independent seed keeps the reed beds and the gap in the reflected
  // sun fixed when the sward changes.
  rand=random(1798534807)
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
    ['meadow',short,.151,'far',1],['meadow',tufts,.224,'far',0],['meadow',high,.31,'mid',2],
    ['reeds',rushes,1.07,'mid',0],['reeds',sedge,.65,'far',1]]){
    const geometry=createPlantGeometry(species,{height,lod,variant,seed:34,drought:sites===tufts?.32:.08})
    if(species==='meadow'&&lod==='far')taper(geometry)
    // Filter after scattering, so replacing a tree only affects its own footprint.
    const clear=sites.filter(({x,z,spread})=>!roots.some(o=>
      (x-o.x)**2+(z-o.z)**2<(o.radius+(species==='reeds'?.213:.18)*spread)**2))
    if(sites===tufts||sites===high){
      for(const {x,z,spread} of clear)bank.shade(x,z,.205*spread,.27)
    }
    const patch=plantPatch(geometry,material,clear,bank)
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
