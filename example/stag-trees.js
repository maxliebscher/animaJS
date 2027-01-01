// Replace this module to change the stock of trees. The rest of the set
// needs two instanced batches per form, rooted at the same sites.
import * as T from 'three/webgpu'
import {growTree,plantTrees} from 'weedsjs/trees'
import {random} from 'weedsjs/grass'
import {TAU} from '../src/frame.js'

// A square metre scale on both axes keeps an oblique blade its true
// length. Distant sprays carry more side shoots on a longer twig.
const span=[.64,.64,1.24,1.24]

function sprays() {
  const size=512,tile=size/2,pixels=new Uint8Array(size*size*4),rand=random(886)
  for(const [id,width] of span.entries()){
    const alder=id%2===0,offset=id%2*tile+Math.floor(id/2)*tile*size
    const px=tile/width
    function stroke(x,y,u,v,radius,leaf=false) {
      const dx=u-x,dy=v-y,len=Math.hypot(dx,dy),tone=leaf?136+118*rand():96
      const left=Math.max(0,Math.floor((Math.min(x,u)-radius)*px))
      const low=Math.max(0,Math.floor((Math.min(y,v)-radius)*px))
      for(let j=low;j<Math.min(tile,(Math.max(y,v)+radius)*px);j++){
        for(let i=left;i<Math.min(tile,(Math.max(x,u)+radius)*px);i++){
          const a=(i+.5)/px-x,b=(j+.5)/px-y,t=(a*dx+b*dy)/(len*len)
          if(t<0||t>1)continue
          const d=(b*dx-a*dy)/len
          const w=leaf?Math.sin(Math.PI*t)**(alder?.56:.78)*(alder?.85+.39*t:1):1
          if(Math.abs(d)>radius*w)continue
          const k=4*(offset+i+size*j),c=tone*(d<0?.77:1)
          pixels[k]=c
          pixels[k+1]=c*(leaf?.96:.63)
          pixels[k+2]=c*.82
          pixels[k+3]=255
        }
      }
    }
    function shoot(x,y,u,v,n) {
      stroke(x,y,u,v,.0027)
      for(let i=0;i<n;i++){
        const s=(i+.5*rand())/n,a=x+s*(u-x),b=y+s*(v-y)
        const angle=Math.atan2(v-y,u-x)+(i%2?1:-1)*(.49+.97*rand())
        const length=alder?.064+.020*rand():.055+.038*rand()
        stroke(a,b,a+length*Math.cos(angle),b+length*Math.sin(angle),length*(alder?.34:.27),true)
      }
    }
    const mid=width*.5,count=id<2?4:9
    stroke(mid,0,mid,.78*width,.005)
    for(const sign of [-1,1])for(let i=0;i<count;i++){
      const s=(i+.64*rand())/count,y=width*(.12+.6*s)
      const reach=width*(.25+.09*rand())*(1-.41*s*s)
      shoot(mid,y,mid+sign*reach,y+width*(.06+.09*rand()),count+4)
    }
    shoot(mid,.59*width,mid,.84*width,count+2)
  }
  const map=new T.DataTexture(pixels,size,size)
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

// Collect the real skeleton ends while WeedsJS sweeps its branches.
// Each two-triangle spray starts on that axis, fixed in world space.
function grow(form,seed,id,shape) {
  const rand=random(seed),position=[],normal=[],color=[],uv=[],index=[]
  const p=new T.Vector3(),n=new T.Vector3(),side=new T.Vector3(),dir=new T.Vector3()
  function spray(node,angle) {
    const pitch=node.p.y<.86?.07+.69*rand():rand()*1.52-.82
    dir.set(Math.cos(angle)*Math.cos(pitch),Math.sin(pitch),Math.sin(angle)*Math.cos(pitch))
    side.set(-Math.sin(angle),0,Math.cos(angle)).applyAxisAngle(dir,(rand()-.5)*2.65)
    const w=span[id],base=position.length/3
    if(node.p.y+w*(Math.min(0,dir.y)-.5*Math.abs(side.y))<.22)return
    const tint=new T.Color(id%2?0x637337:0x495d34).multiplyScalar(.54+.81*rand())
    n.crossVectors(side,dir)
    n.y+=n.y<0?-.44:.44
    n.normalize()
    for(const [u,v] of [[0,0],[1,0],[0,1],[1,1]]){
      p.copy(node.p).addScaledVector(dir,w*v).addScaledVector(side,w*(u-.5))
      position.push(p.x,p.y,p.z)
      normal.push(n.x,n.y,n.z)
      color.push(tint.r,tint.g,tint.b)
      uv.push((id%2+u)*.5,(Math.floor(id/2)+v)*.5)
    }
    index.push(base,base+1,base+2,base+2,base+1,base+3)
  }
  function sides(node) {
    if(!node.kids.length||node.radius<1.6*shape.tip&&rand()<.37){
      const angle=Math.atan2(node.dir.z,node.dir.x)+rand()-.5
      const count=node.kids.length?2:3+Math.floor(rand()*5)
      for(let i=0;i<count;i++)spray(node,angle+2.4*i)
    }
    return node.radius>.064?8:node.radius>.021?5:3
  }
  // Wider buttresses and broken vertical fluting on the frame trunks.
  const bark=new T.Color(form==='broad'?0x514b40:0x494237)
  function ridge(node,out,u,flare) {
    const {p,radius}=node,a=TAU*u
    const flute=.62*Math.sin(5*a+.6*p.y)+.38*Math.cos(3*a-.7*p.y+seed)
    const root=Math.max(0,1-p.y)
    const r=radius*flare*(1+.29*root)*(.99+(.046+.13*root)*flute)*(node.kids.length?1:.48)
    const color=bark.clone().multiplyScalar((.89+.31*flute)*(1-.32*root))
    return {p:p.clone().addScaledVector(out,r),o:out,u,color}
  }
  const tree=growTree(form,{seed,detail:'low',density:0,form:{...shape,sides,ridge}})
  const leaves=new T.BufferGeometry()
  leaves.setAttribute('position',new T.Float32BufferAttribute(position,3))
  leaves.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  leaves.setAttribute('color',new T.Float32BufferAttribute(color,3))
  leaves.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  leaves.setIndex(index)
  tree.leaves.dispose()
  return {wood:tree.wood,leaves}
}

export function streamTrees(bank,canopy) {
  const trees=[
    grow('broad',93,3,{trunk:3.74,centre:7.3,crown:[3.84,4.2,3.8],points:211,step:.47,kill:.71,reach:2.5,tip:.023}),
    grow('alder',46,2,{leader:10.8,firstFork:7,scaffoldRise:.62,points:174,step:.42,kill:.68,reach:2.38,tip:.021}),
    grow('alder',25,2,{leader:9.2,firstFork:3,scaffoldRise:.81,points:44,step:.83,kill:1.04,reach:2.8,tip:.021}),
    grow('shrub',62,1,{stems:6,crown:[.82,.38,.72],centre:.44,points:48,step:.14,kill:.214,reach:.57,tip:.007}),
    grow('shrub',91,0,{stems:5,crown:[1.18,.88,1.12],centre:.94,points:79,step:.194,kill:.27,reach:.78,tip:.009}),
    grow('broad',29,3,{trunk:1.72,centre:3.79,crown:[2.12,2.34,2.17],crook:.32,points:37,step:.56,kill:.85,reach:2.12,tip:.016})
  ]
  const rand=random(6513)
  const places=[
    [0,-9.15,-.4],[0,-7.94,-4.83],[1,-11.63,-3.29],
    [1,5.86,-2.16],[1,8.35,3.8],[0,11.67,8.36],
    [3,-6.53,-6.34],[4,-8.66,-3.48],[3,-9.22,-1.82],
    [4,5.52,-.72],[3,6.34,2.38],[4,7.77,6.33],
    [3,5.28,-9.62],[3,4.14,-5.41],
    ...[[-14,3],[-13.2,-4],[-14,-8.3],[-16,-12],[-12.6,-14],[-10.6,-12.55],
      [-6.4,-15.8],[-3.04,-13.21],[5.15,-14.74],[5.1,-8.56],[9.7,-4.63],
      [10.5,-2.3],[11.3,1.2],[14,5.8],[13.2,12.4],[9.2,14.4],[6.55,13.7],
      [5.59,17.1],[-1.71,17.6],[-5.58,15.9],[-8.37,16.9]]
      .map(([x,z])=>[2,x,z]),
    // Low coppice meets the bank, with taller trees beyond it in the mist.
    [5,-10.65,-4.95],[5,-10.41,-6.79],[2,-10.16,-8.37],[5,-3.96,-13.42],
    [2,-7.5,-13.7],[2,-5.34,-15.31],[5,-2.61,-15.4],[5,6.17,-12.53],
    [5,7,-10.74],[5,6.65,-8.01],[2,7.8,-9.02],[3,4.66,-3.39],
    [3,5.41,-5.56],[4,5.32,-6.59],[5,9.52,-0.13],[5,12.35,-1.58],
    [2,13.3,-4.45],[5,11.54,4.52],[5,9.85,7.6],[5,11.68,10.05],
    [5,6.82,16.22],[5,5.91,12.41],[2,5.48,15.25],[5,-1.11,14.4],
    [4,-8.46,-6.35],[3,-7.46,-7.87],[3,4.12,-4.18],[4,-5.32,-12.97],
    [3,4.81,-7.93]
  ].map(([tree,x,z])=>({
    tree,at:[x,bank.at(x,z),z],scale:.94+.12*rand(),turn:TAU*rand(),tone:.51+.38*rand()
  }))
  for(const p of places){
    const [x,,z]=p.at
    const shrub=p.tree===3||p.tree===4
    bank.shade(x,z,p.scale*(shrub?1.24:2.56),shrub?.48:.64)
  }
  const wood=new T.MeshLambertNodeMaterial({vertexColors:true})
  canopy.map=sprays()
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
