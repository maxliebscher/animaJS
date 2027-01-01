// Run from the checkout with node --max-old-space-size=2500 film/check.mjs
import {ok} from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Box3,Line3,Matrix4,Vector3} from 'three'
import {makeShot} from '../example/stag.js'
import {unpackWood} from '../example/stag-beech.js'
import {waterHeight} from '../example/stag-bank.js'
import {compose,fps,frames,height,sample,width} from '../example/stag-film.js'
import {rack} from '../src/stag-rack.js'
import {eye,HEAD} from '../src/stag-skeleton.js'

ok(fps===60&&frames>=18*fps&&frames<=22*fps&&width===1920&&height===1080)
const shot=makeShot()
shot.resize(width,height)
shot.lighting('back')
const {camera,stag,scene}=shot

// Check the lens against plant bounds before the first frame compacts
// the visible instances. Bound individual tree faces near the camera path.
const corridor=new Box3(),box=new Box3(),matrix=new Matrix4(),v=new Vector3()
for(let i=0;i<frames;i++){
  const {x,y,z}=sample(i)
  corridor.expandByPoint(v.set(x,y,z))
}
corridor.expandByScalar(1)
const obstacles=[]
for(const mesh of scene.getObjectByName('Grasses and reeds').children){
  mesh.geometry.computeBoundingBox()
  for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,matrix)
    box.copy(mesh.geometry.boundingBox).applyMatrix4(matrix)
    if(corridor.intersectsBox(box))obstacles.push(box.clone())
  }
}
const data=gunzipSync(readFileSync(new URL('../example/stag-beech.bin',import.meta.url)))
const {models}=unpackWood(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength))
for(const {tree,at,scale,turn,tall} of shot.sites){
  matrix.makeRotationY(turn).scale(v.set(scale,tall*scale,scale)).setPosition(v.fromArray(at))
  for(const {position,index} of new Set(models[tree].wood.filter(Boolean))){
    for(let i=0;i<index.length;i+=3){
      box.makeEmpty()
      for(let j=0;j<3;j++)box.expandByPoint(v.fromArray(position,3*index[i+j]).applyMatrix4(matrix))
      if(corridor.intersectsBox(box))obstacles.push(box.clone())
    }
  }
}

const points=[],directions=[],angles=[],muzzles=[]
const antlers=[...rack(1),...rack(-1)],segment=new Line3(),lens=new Vector3()
let last=-1,clear=1,rackGap=Infinity,waterGap=Infinity
for(let i=0;i<frames;i++){
  const {seconds,title}=compose(shot,i)
  ok(seconds>last&&seconds<=3,'The drinking action must always move forward')
  ok((title>0)===(i>=2*fps&&i<5*fps),'Title window at frame '+i)
  last=seconds
  const p=camera.position
  points.push(p.clone())
  directions.push(camera.getWorldDirection(new Vector3()))
  angles.push(camera.fov)
  for(const b of obstacles)clear=Math.min(clear,b.distanceToPoint(p))
  waterGap=Math.min(waterGap,p.y-waterHeight)
  const {pose}=stag
  muzzles.push(pose.muzzle.clone())
  matrix.multiplyMatrices(pose.matrix,pose.skin[HEAD])
  // Keep a subject in the frame through the tilt between the two details.
  v.copy(eye(1)).applyMatrix4(matrix).project(camera)
  const eyeEdge=Math.max(Math.abs(v.x),Math.abs(v.y))
  v.copy(pose.muzzle).project(camera)
  const lipEdge=Math.max(Math.abs(v.x),Math.abs(v.y))
  ok(Math.min(eyeEdge,lipEdge)<.88,'Lost both eye and muzzle at '+i)
  if(i>=7*fps&&i<=9*fps)ok(eyeEdge<.65,'Eye framing at '+i)
  if(i>=11*fps&&i<=14*fps)ok(lipEdge<.75,'Muzzle framing at '+i)
  lens.copy(p).applyMatrix4(matrix.invert())
  for(const line of antlers)for(let k=1;k<line.length;k++){
    const a=line[k-1],b=line[k]
    segment.start.fromArray(a)
    segment.end.fromArray(b)
    segment.closestPointToPoint(lens,true,v)
    rackGap=Math.min(rackGap,lens.distanceTo(v)-Math.max(a[3],b[3]))
  }
}
// A capture may seek directly to a detail or retry an earlier frame.
for(const i of [frames-1,0,12*fps,2*fps,8*fps,5*fps,0]){
  compose(shot,i)
  ok(camera.position.equals(points[i])&&camera.getWorldDirection(v).equals(directions[i])&&
    camera.fov===angles[i]&&stag.level===0&&stag.pose.muzzle.equals(muzzles[i]),'Seek mismatch at '+i)
}
shot.dispose()
ok(Math.min(clear,rackGap,waterGap)>.09,'Lens clearance')
const seam=sample(frames)
ok(v.set(seam.x,seam.y,seam.z).equals(points[0])&&seam.fov===angles[0]&&
  v.set(seam.tx,seam.ty,seam.tz).sub(points[0]).normalize().distanceTo(directions[0])<1e-10,
  'The camera path must close after the last sample')

// Compare finite differences across every step, including last to first.
// Angular speed alone misses a sudden reversal, so test vector changes too.
const velocities=[],rotations=[]
let step=0,turn=0,speedChange=0,velocityChange=0,rotationChange=0
for(let i=0;i<frames;i++){
  const j=(i+1)%frames
  velocities.push(points[j].clone().sub(points[i]).multiplyScalar(fps))
  rotations.push(directions[j].clone().sub(directions[i]).multiplyScalar(fps))
  const metres=points[i].distanceTo(points[j])
  const degrees=directions[i].angleTo(directions[j])*180/Math.PI
  step=Math.max(step,metres)
  turn=Math.max(turn,degrees)
  ok(metres>0&&metres<.022&&degrees<.23&&Math.abs(angles[j]-angles[i])<.05,'Camera jump at '+i)
}
for(let i=0;i<frames;i++){
  const j=(i+1)%frames,a=velocities[i],b=velocities[j]
  speedChange=Math.max(speedChange,Math.abs(a.length()-b.length()))
  velocityChange=Math.max(velocityChange,a.distanceTo(b))
  rotationChange=Math.max(rotationChange,rotations[i].distanceTo(rotations[j]))
  ok(speedChange<.015&&velocityChange<.025&&rotationChange<.005,'Speed jump at '+i)
}
console.log(frames,'frames including wrap. Maximum step',step.toFixed(5),'m, turn',turn.toFixed(4),
  'degrees, speed change',speedChange.toFixed(5),'m/s.')
console.log('Minimum clearances in metres. Plants and wood at least',clear.toFixed(3),
  'antlers',rackGap.toFixed(3),'water',waterGap.toFixed(3))
