import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {insectLibrary} from '../src/catalog.js'
import {makeSurface} from '../src/frame.js'
import {makeCarnivore} from '../src/carnivores.js'

async function read(name){
  const buf=await readFile(new URL('../assets/animals-'+name+'.glb',import.meta.url))
  return new GLTFLoader().parseAsync(new Uint8Array(buf).buffer,'')
}

const models=new Map()
for(const pack of ['companions','predators']) {
  for(const [key,model] of insectLibrary(await read(pack),await read(pack+'-far')))models.set(key,model)
}

function median(values){
  const sorted=[...values].sort((a,b)=>a-b)
  return sorted[Math.floor(sorted.length/2)]
}

test('wolf and brown-bear walk periods match measured forepaw cycles with supported contacts',()=>{
  // 38.1 frames between returns at 30 Hz. The bear still carries
  // weight on its toes after the heel leaves the ground.
  const expected={wolf:1.32,'brown-bear':1.27},dt=1/240,ground=makeSurface()
  for(const [key,period] of Object.entries(expected)) {
    const model=models.get(key)
    assert.ok(model,key+' model not loaded')
    const sample=makeCarnivore({model,ground,activity:'walk',path:(t,out)=>out.set(.8*t,0)})
    const onsets=Array.from({length:4},()=>[]),last=Array(4).fill(false)
    for(let i=0;i<=6.5/dt;i++) {
      const time=i*dt,pose=sample({seconds:time}),support=pose.paws.filter(paw=>paw.toeDown??paw.planted).length
      assert.ok(support>=2,key+' lost stable support at '+time.toFixed(3))
      for(const [limb,paw] of pose.paws.entries()) {
        const contact=paw.toeDown??paw.planted
        if(contact&&!last[limb]&&time>.5)onsets[limb].push(time)
        last[limb]=contact
        if(contact) {
          assert.ok(Math.abs(paw.up.length()-1)<1e-6,key+' invalid contact normal')
          assert.ok(paw.toe.y>=-(-model.foot)*.006,key+' buried toe at '+time.toFixed(3))
        }
      }
    }
    for(const limb of [0,1]) {
      const intervals=onsets[limb].slice(1).map((time,i)=>time-onsets[limb][i])
      assert.ok(intervals.length>=3,key+' insufficient forepaw cycles '+limb+' '+JSON.stringify(onsets))
      assert.ok(Math.abs(median(intervals)-period)<=dt*1.1,key+' measured return '+median(intervals))
    }
    const phase=(onsets[1][0]-onsets[0][0]+period)%period
    assert.ok(Math.abs(phase-period/2)<.06,key+' forepaw alternation '+phase)
  }
})
