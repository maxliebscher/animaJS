import * as T from 'three/webgpu'
import {attribute,cameraViewMatrix,diffuseColor,normalView,positionViewDirection,uniform,vec3,vec4} from 'three/tsl'
import {random} from 'weedsjs/grass'
import {createPlantGeometry} from 'weedsjs/geometry'
import {clamp,smooth,TAU} from '../src/frame.js'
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

// Set the reeds into the same sloping faces as the stones.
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

// Thin leaves scatter light through the far face. Use the actual beam,
// including canopy and animal shadows, and leave the buried bases dark.
class BladeLighting extends T.PhongLightingModel {
  constructor(){super(false)}
  direct({lightDirection,lightColor,reflectedLight}){
    const facing=normalView.dot(lightDirection)
    const forward=lightDirection.dot(positionViewDirection).negate().max(0).pow(4)
    const thin=attribute('bladeTip','float').mul(.82).add(.18)
    const through=facing.negate().max(0).mul(.72).add(forward.mul(.4)).mul(thin)
    const response=vec3(1.21,1.03,.68).mul(through).add(facing.max(0).mul(.72)).add(.094)
    reflectedLight.directDiffuse.addAssign(diffuseColor.rgb.mul(lightColor).mul(response).div(Math.PI))
  }
}

function grassShape(name){
  const pos=[],colour=[],tip=[],index=[]
  function vertex(x,y,z,t,straw=false){
    pos.push(x,y,z)
    if(straw)colour.push(.65+t*1.18,.34+t*.51,.17+t*.36)
    else colour.push(.147+t*1.07,.164+t*.94,.102+t*.81)
    tip.push(t)
  }
  if(name==='Tuft'){
    // One small crown: four curved leaves, short new growth and two
    // fallen blades. Keep the cut ends below the soil, even on slopes.
    for(let i=0;i<12;i++){
      const a=2.4*i,c=Math.cos(a),s=Math.sin(a),k=tip.length
      const straw=i>=10,short=i>=4&&!straw
      const h=straw?.017:short?.021+.009*(i-4):.154-.018*i
      const reach=straw?.088:short?.048:.034+.013*i,w=straw?.0038:.00123+.00046*(i%3)
      function blade(r,b,y,t){
        const d=.0018+r*reach
        vertex(c*d-s*b*w,y,s*d+c*b*w,t,straw)
      }
      blade(0,-1,-.008,0)
      blade(0,1,-.008,0)
      index.push(k,k+2,k+1)
      if(!short){
        const bend=straw?.48:.13+.065*i
        blade(bend,-.62,h*.59,.48)
        blade(bend,.62,h*.59,.48)
        index.push(k+1,k+2,k+3,k+2,k+4,k+3)
      }
      blade(1,0,straw?.004:h,1)
    }
  }else if(name==='Plantain'){
    // Five folded leaves with a raised midrib and softer outer edges.
    for(let i=0;i<5;i++){
      const a=i*2.4,c=Math.cos(a),s=Math.sin(a),k=tip.length
      const length=.132-i*.017,h=.049+i*.027,w=.018-i*.001
      const leaf=(r,b,y,t)=>vertex(c*r*length-s*b*w,y,s*r*length+c*b*w,t)
      leaf(0,0,-.004,0)
      for(const [u,v,width] of [[.28,.48,.66],[.67,.88,1]]){
        leaf(u,-width,v*h,v*.86)
        leaf(u,0,v*h+.006,v+.1)
        leaf(u,width,v*h+.002,v*.92)
      }
      leaf(1,0,h,.95)
      for(const j of [0,1])index.push(k,k+j+2,k+j+1,k+j+1,k+j+2,k+j+4,
        k+j+2,k+j+5,k+j+4,k+j+4,k+j+5,k+7)
    }
  }else{
    vertex(-.5,-.02,0,0)
    vertex(.5,-.02,0,0)
    if(name==='Bent grass'){
      vertex(-.46,.49,.112,.44)
      vertex(.46,.49,.112,.44)
      vertex(-.32,.862,.438,.8)
      vertex(.32,.862,.438,.8)
      vertex(.18,1,1,1)
      index.push(0,2,1,1,2,3,2,4,3,3,4,5,4,6,5)
    }else{
      vertex(0,1,1,1)
      index.push(0,2,1)
    }
  }
  const g=new T.BufferGeometry()
  g.name=name
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colour,3))
  g.setAttribute('bladeTip',new T.Float32BufferAttribute(tip,1))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

// Individual roots fill the spaces between taller, dry and arching stands.
// A shared field controls their height, colour and contact with the soil.
function meadow(bank,stones,roots){
  const mat=new T.MeshLambertNodeMaterial({side:T.DoubleSide,vertexColors:true,name:'Bank leaves'})
  mat.setupLightingModel=()=>new BladeLighting()
  const plant=new T.Object3D(),tone=new T.Color(),p=new T.Vector3()
  function scatter(name,count,seed){
    const rand=random(seed),geometry=grassShape(name)
    const mesh=new T.InstancedMesh(geometry,mat,count)
    mesh.name=name
    mesh.receiveShadow=true
    const herb=name==='Plantain',bent=name==='Bent grass',base=geometry.attributes.position
    let x,z,group=0,direction=0,i=0
    for(let attempt=0;i<count&&attempt<12*count;attempt++){
      if(group<=0){
        const edge=rand()
        z=edge<.24?16*rand()-8:(rand()+rand()-1)*8.5+.52
        x=bend(z)+(edge<.24?4.16+3.11*rand()**1.28:.79-6.61*rand()**1.41)
        if(edge<.023){
          x=.94+4.41*rand()
          z=-10.27+.63*Math.cos(3*x)+(rand()-.5)*2.34
        }
        direction=rand()*TAU
        group=herb?1+Math.floor(rand()*3):bent?3+Math.floor(rand()*10):1
      }
      group--
      const radius=herb?.27:bent?.24:0,a=TAU*rand(),r=radius*Math.sqrt(rand())
      let u=x+r*Math.cos(a),v=z+r*Math.sin(a)*.67
      // Short shoots soften the join under the six trees at the clearing.
      const foot=!bent&&!herb&&i<780&&roots.length>=6
      if(foot){
        const root=roots[i%6],span=.33+rand()**1.35*.93
        u=root.x+Math.cos(a)*span
        v=root.z+Math.sin(a)*span
      }
      const green=cover(u,v)
      if(green<.04+.9*rand()**1.4)continue
      const field=.5+.24*Math.sin(2.4*u+1.6*v)+.17*Math.cos(5.5*v-3.8*u)+.09*Math.sin(14*u+9*v)
      const dry=clamp(.19+.25*Math.cos(3.3*u-1.6*v)+rand()**4*.88-field*.24)
      const lift=(.41+.59*green)*(.6+.83*field)*(foot?.56:1)
      const h=herb?.78+.6*rand():lift*(bent?.13+.15*rand():.048+.136*rand()**1.26)
      const reach=herb?.68+.58*rand():h*(bent?.43+.62*rand():.067+.48*rand())
      // Narrow the isolated blades where they interleave with the tufts.
      const fringe=smooth(-1.7,-.6,u)*smooth(-2.8,-1.28,v)*smooth(0,-.3,v)
      const width=herb?reach:(.0048+.0057*rand())*(bent?1.12-.48*fringe:1-.62*fringe)
      const pitch=bent?dry*(.33+.46*rand()):0
      const spread=herb?.133*reach:reach*Math.cos(pitch)+h*Math.sin(pitch)+width
      if(trail(u,v)<.315+spread||!stones.clear(u,v,spread))continue
      if(roots.some(o=>(o.x-u)**2+(o.z-v)**2<o.radius**2))continue
      const turn=bent?direction+3.5*(rand()-.5):TAU*rand()
      const light=(.63+.46*rand())*shade(u,v)
      plant.rotation.set(pitch,turn,0,'YXZ')
      plant.scale.set(width,h,reach)
      plant.updateMatrix()
      let y=bank.at(u,v)
      if(!herb)for(let j=0;j<2;j++){
        p.fromBufferAttribute(base,j).applyMatrix4(plant.matrix)
        y=Math.min(y,bank.at(u+p.x,v+p.z)-p.y-.001)
      }
      if(y<waterHeight+.009)continue
      if(bent){
        p.fromBufferAttribute(base,base.count-1).applyMatrix4(plant.matrix)
        if(y+p.y<bank.at(u+p.x,v+p.z)+.005)continue
      }
      plant.matrix.setPosition(u,y,v)
      mesh.setMatrixAt(i,plant.matrix)
      if(herb)tone.setRGB(.105,.205,.048)
      else tone.setRGB(.146+.29*dry,.242+.074*dry,.038+.069*dry)
      mesh.setColorAt(i,tone.multiplyScalar(light))
      const shore=Math.min(trail(u,v)-.31,herb?.126:bent?.181:.112)
      if(herb||bent&&group===0)bank.shade(u,v,shore,.23,waterHeight)
      if(!herb&&!bent&&i%4===0)bank.shade(u,v,shore,.16,waterHeight)
      i++
    }
    mesh.count=i
    mesh.computeBoundingSphere()
    return mesh
  }
  // Spend some of the single triangles on the low fringe between the
  // taller stands and the hoof track. Vary both crown and leaf spread.
  function fringe(count){
    const rand=random(268),geometry=grassShape('Tuft'),base=geometry.attributes.position
    const mesh=new T.InstancedMesh(geometry,mat,count)
    mesh.name=geometry.name
    mesh.receiveShadow=true
    let i=0
    for(let attempt=0;i<count&&attempt<10*count;attempt++){
      const near=i<count*.55
      const z=near?-.371-1.28*rand()**2.29:.4+4.6*rand()
      const x=near?bend(z)+.815-1.71*rand()**1.72:.12-1.25*rand()**1.8
      const spread=.53+.69*rand(),radius=.092*spread
      if(trail(x,z)<.31+radius||!stones.clear(x,z,radius))continue
      if(roots.some(o=>(o.x-x)**2+(o.z-z)**2<(o.radius+radius)**2))continue
      const h=(.34+.74*rand())*(.75+.43*cover(x,z))
      plant.rotation.set(0,TAU*rand(),0)
      plant.scale.set(spread,h,spread)
      plant.updateMatrix()
      let y=bank.at(x,z)-.001
      for(let j=0;j<base.count;j++)if(base.getY(j)<0){
        p.fromBufferAttribute(base,j).applyMatrix4(plant.matrix)
        y=Math.min(y,bank.at(x+p.x,z+p.z)-p.y-.002)
      }
      if(y<waterHeight+.022)continue
      plant.matrix.setPosition(x,y,z)
      mesh.setMatrixAt(i,plant.matrix)
      const dry=rand()**2
      tone.setRGB(.136+.27*dry,.212+.072*dry,.029+.053*dry)
      mesh.setColorAt(i,tone.multiplyScalar((.58+.52*rand())*shade(x,z)))
      bank.shade(x,z,.097*spread,.79,waterHeight)
      i++
    }
    mesh.count=i
    mesh.computeBoundingSphere()
    return mesh
  }
  return [scatter('Fine grass',29000,991),scatter('Bent grass',3900,1911),scatter('Plantain',90,739),fringe(368)]
}

export function makeReeds(bank,stones,sites,sun) {
  const plants=new T.Group(),material=leaves(sun)
  plants.name='Grasses and reeds'
  const roots=sites.map(({at:[x,,z]})=>({x,z,radius:.24}))
  // Keep the original reed-bed contact patch that straddles the waterline.
  bank.shade(4.36088535,-.69321754,.1493602,.27)
  plants.add(...meadow(bank,stones,roots))
  const free=(x,z,r)=>trail(x,z)>.31+r&&stones.clear(x,z,r)
  // An independent seed keeps the reed beds and the gap in the reflected
  // sun fixed when the sward changes.
  const rand=random(1798534807)
  const site=(x,z,scale,spread=scale)=>({x,z,scale,spread,light:(.46+.47*rand())*shade(x,z),dry:rand()**3*.83,turn:TAU*rand()})
  const rushes=[],sedge=[]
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
  for(const [sites,height,lod,variant] of [[rushes,1.07,'mid',0],[sedge,.65,'far',1]]){
    const geometry=createPlantGeometry('reeds',{height,lod,variant,seed:34,drought:.08})
    const clear=sites.filter(({x,z,spread})=>!roots.some(o=>
      (x-o.x)**2+(z-o.z)**2<(o.radius+.213*spread)**2))
    const patch=plantPatch(geometry,material,clear,bank)
    patch.castShadow=true
    plants.add(patch)
  }
  return plants
}

// Compact the existing draws only when a cell enters or leaves the shot.
// Test the bank from both cameras. Keep every shadow caster, even offscreen.
export function plantVisibility(plants) {
  const view=new T.Frustum(),mirror=new T.Frustum(),vp=new T.Matrix4()
  const flip=new T.Matrix4().makeScale(1,-1,1).setPosition(0,2*waterHeight,0)
  const matrix=new T.Matrix4(),bounds=new T.Box3(),color=new T.Color()
  const batches=plants.children.filter(mesh=>!mesh.castShadow).map(mesh=>{
    const matrices=mesh.instanceMatrix.array,colors=mesh.instanceColor.array
    const cells=new Map()
    mesh.geometry.computeBoundingBox()
    for(let i=0;i<mesh.count;i++){
      const e=matrix.fromArray(matrices,16*i).elements
      const key=Math.floor(e[12])+','+Math.floor(e[14])
      if(!cells.has(key))cells.set(key,{box:new T.Box3(),indices:[]})
      const cell=cells.get(key)
      cell.box.union(bounds.copy(mesh.geometry.boundingBox).applyMatrix4(matrix))
      cell.indices.push(i)
    }
    // Pack each cell once. Scrubbing can then copy contiguous ranges,
    // without rebuilding a matrix and colour for every visible blade.
    const packed=Array.from(cells.values(),({box,indices})=>{
      const count=indices.length,poses=new Float32Array(16*count),tones=new Float32Array(3*count)
      indices.forEach((i,j)=>{
        matrix.fromArray(matrices,16*i).toArray(poses,16*j)
        color.fromArray(colors,3*i).toArray(tones,3*j)
      })
      return {box,count,poses,tones,visible:null}
    })
    return {mesh,matrices,colors,cells:packed}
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
      for(const cell of cells)if(cell.visible){
        matrices.set(cell.poses,16*n)
        colors.set(cell.tones,3*n)
        n+=cell.count
      }
      mesh.count=n
      mesh.instanceMatrix.needsUpdate=true
      mesh.instanceColor.needsUpdate=true
    }
  }
}
