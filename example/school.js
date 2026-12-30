import { makeAnimalMotion, makeFishSchool, makeFrame } from '../src/index.js'
import { mod } from '../src/frame.js'

// A short crossing for the specimen viewer. The host supplies the cod's
// path and exclusion sphere. Only the fish in the school react to it.
export function makeSchoolStudy(parent,model,cod,seed){
  const L=model.span,tick=1/30,count=500,scale=.82/cod.span
  const bounds={minX:-80*L,maxX:80*L,minY:-24*L,maxY:0,minZ:-70*L,maxZ:70*L}
  const threat={x:0,y:0,z:0,radius:.57*cod.span*scale},env={heading:0,predator:threat}
  const hunter=makeAnimalMotion({model:cod,path:(t,out)=>out.set(-.98*t,0)})
  const focus=makeFrame()
  focus.school=true
  let school,start,last
  function approach(t){
    const u=mod(t,16)-6.3
    threat.x=school.center.x-u*4.15*L
    threat.y=school.center.y+.52*L*Math.sin(.82*u)
    threat.z=school.center.z-.24*L*u
    env.heading=.34*Math.sin(t*.68)
  }
  function sample(t,poses){
    // Scrubbing back replays fixed ticks. A newly selected school only
    // needs to catch up with the current passage on the time ruler.
    if(!school||t<last||t-last>16){
      school?.dispose()
      school=makeFishSchool(parent,model,{count,seed,bounds,tick})
      start=t-mod(t,16)
    }
    last=t
    while(school.seconds+tick<=t-start+1e-9){
      approach(school.seconds+tick)
      school.step(tick,env)
    }
    approach(school.seconds)
    const p=hunter({seconds:t})
    p.position.copy(threat)
    p.scale=scale
    p.visible=Math.abs(threat.x-school.center.x)<22*L
    poses[cod.key]=p
    focus.position.copy(school.center)
    const crossing=Math.abs(threat.x-school.center.x)<6.8*L
    focus.action=crossing?'Dividing around a cod':'Schooling'
    focus.state=crossing?'avoiding':'schooling'
    poses[model.key]=focus
  }
  function submit(view,visible){
    if(visible)return school.submit(view)
    school.root.visible=false
    return null
  }
  return {model,count,seed,sample,submit,dispose:()=>school?.dispose()}
}
