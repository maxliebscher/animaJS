import {BufferAttribute,Vector3} from 'three/webgpu'

// Read the pinned WeedsJS lab/packed.js format used by tools/prepare-stag.mjs.
// Typed array views share the decompressed buffer.
const arrays={Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array}

export function unpack(buffer) {
  const size=new DataView(buffer).getUint32(0,true),start=(size+7)&~3
  const head=new TextDecoder().decode(new Uint8Array(buffer,4,size))
  function read(v) {
    if(!v||typeof v!=='object')return v
    if(Array.isArray(v))return v.map(read)
    if(v.$==='Short'){
      const data=new Uint16Array(buffer,start+v.at,v.length)
      const values=new Float32Array(v.length)
      for(let i=0;i<values.length;i++)values[i]=v.low+data[i]*v.step
      return values
    }
    if(v.$)return new arrays[v.$](buffer,start+v.at,v.length)
    return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,read(x)]))
  }
  return read(JSON.parse(head))
}

export function unpackWood(buffer) {
  const records=new Map(unpack(buffer))
  const models=[]
  for(const [name,model] of records){
    if(!name.startsWith('tree '))continue
    // Integer atlas indices share the quantised packet with the pose.
    for(let i=8;i<model.packets.length;i+=12)model.packets[i]=Math.round(model.packets[i])
    model.shoots.data=records.get('blades')
    model.wood[2]??=model.wood[3]
    models.push(model)
  }
  return {models,chart:records.get('chart')}
}

// The five tall forms have only two spans in the first few metres. Insert
// three rings in those spans, keeping the UV seam and the upper stem fixed.
// Only the visible meshes need them. The original arrays still cast shade.
export function flareStems(stand) {
  const trunks=new Set(stand.trees.slice(0,5).map(t=>t.wood[3].position))
  const rows=[0,.29,.62,1,1.37]
  for(const mesh of stand.group.children){
    const g=mesh.geometry,p=g.attributes.position
    if(mesh.castShadow||!trunks.has(p?.array))continue
    const source=g.index.array,stride=source[1],sides=stride-1,extra=(rows.length-2)*stride
    const index=new Uint16Array(source.length+6*sides*(rows.length-2))
    let k=0
    for(let i=0;i<rows.length;i++)for(let j=0;j<sides;j++){
      const a=i*stride+j,b=a+stride
      index.set([a,b,a+1,a+1,b,b+1],k)
      k+=6
    }
    for(let i=12*sides;i<source.length;i++)index[k++]=source[i]+extra
    g.setIndex(new BufferAttribute(index,1))
    g.userData.start=index.length
    g.setDrawRange(0,index.length)
    for(const [name,{array,itemSize}] of Object.entries(g.attributes)){
      const band=stride*itemSize,data=new Float32Array(array.length+extra*itemSize)
      data.set(array.subarray(2*band),rows.length*band)
      rows.forEach((s,i)=>{
        const lo=Math.floor(s),t=s-lo
        for(let j=0;j<band;j++){
          const a=lo*band+j
          data[i*band+j]=array[a]+t*(array[a+band]-array[a])
        }
      })
      g.setAttribute(name,new BufferAttribute(data,itemSize))
    }
    // Let each strong surface root carry a ridge partway up the trunk.
    const {position,normal}=g.attributes,radius=Math.abs(p.getX(stride))
    const point=new Vector3(),across=new Vector3(),up=new Vector3()
    for(let j=0;j<=sides;j++){
      const x=p.getX(j),z=p.getZ(j),r=Math.hypot(x,z)
      let ridge=0
      for(let i=3*stride;i<p.count;i++){
        if(p.getY(i)<0||p.getY(i)>.28)continue
        const u=p.getX(i),v=p.getZ(i),d=Math.hypot(u,v)
        if(d>radius*1.24)ridge=Math.max(ridge,Math.max(0,(x*u+z*v)/(r*d))**24)
      }
      for(let i=0;i<rows.length;i++){
        const k=i*stride+j,t=1-rows[i]/2
        const swell=radius*(.12*t*t+(.12+.46*ridge)*t**8)
        position.setXYZ(k,position.getX(k)+x/r*swell,position.getY(k),position.getZ(k)+z/r*swell)
      }
    }
    for(let i=0;i<rows.length;i++)for(let j=0;j<=sides;j++){
      const a=i*stride,k=a+j
      across.fromBufferAttribute(position,a+(j+1)%sides).sub(point.fromBufferAttribute(position,a+(j+sides-1)%sides))
      up.fromBufferAttribute(position,k+stride).sub(point.fromBufferAttribute(position,i?k-stride:k))
      up.cross(across).normalize()
      normal.setXYZ(k,up.x,up.y,up.z)
    }
  }
  return stand
}

async function bytes(url) {
  const response=await fetch(url)
  if(!response.ok)throw new Error('Beech stand unavailable ('+response.status+')')
  const stream=response.body.pipeThrough(new DecompressionStream('gzip'))
  return new Response(stream).arrayBuffer()
}

export async function loadWood() {
  return unpackWood(await bytes(new URL('./stag-beech.bin',import.meta.url)))
}

export async function loadCharts() {
  return unpack(await bytes(new URL('./stag-shoots.bin',import.meta.url)))
}
