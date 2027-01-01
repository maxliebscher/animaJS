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
