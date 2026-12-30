import { readFile } from 'node:fs/promises'
import { Group } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { animalLibrary,animalPackFiles,disposeAnimalLibrary,makeFishSchool } from '../src/index.js'

const files=animalPackFiles('marine')
async function load(file){
  const b=await readFile(new URL('../assets/'+file,import.meta.url))
  return new GLTFLoader().parseAsync(new Uint8Array(b).buffer,'')
}
const models=animalLibrary(await load(files.far))
const bounds={minX:-20,maxX:20,minY:-12,maxY:0,minZ:-12,maxZ:12}
const groundAt=(x,z,r)=>-10+.05*x+.19*z+.2*r
const predator={x:0,y:-6,z:0,radius:.47}
const environment={predator,obstacles:[{x:2,y:-6,z:-1,radius:.64}]}
function summary(samples){
  samples.sort()
  return [(samples[59]+samples[60])*.5,samples[113]].map(t=>Number(t.toFixed(3)))
}
console.log('Node',process.version,process.platform,process.arch)
console.log('CPU milliseconds per tick and per instance submission, median and p95. No GPU work.')
for(const key of ['atlantic-herring','atlantic-mackerel']){
  const model=models.get(key)
  for(const count of [500,2000,5000]){
    const school=makeFishSchool(new Group(),model,{seed:73,count,bounds,groundAt})
    const update=new Float64Array(120),submit=new Float64Array(120)
    for(let i=-45;i<120;i++){
      predator.z=-3.6+.047*(i+45)
      const a=performance.now()
      school.step(school.tick,environment)
      const b=performance.now()
      school.submit()
      const c=performance.now()
      if(i>=0){update[i]=b-a;submit[i]=c-b}
    }
    const {triangles,calls,visible}=school.stats
    console.log(key,count,JSON.stringify({update:summary(update),submit:summary(submit),visible,triangles,calls}))
    school.dispose()
  }
}
disposeAnimalLibrary(models)
