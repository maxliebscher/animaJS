// Each second supplies one control point. Evaluate a periodic cubic spline,
// including the seam, without deriving a frame from the previous one.
export const width=1920,height=1080,fps=60
const path=[
  // camera x,y,z          aim x,y,z          vertical field of view
  [3.208,1.104,3.319,   0.245,0.809,-0.03,    34.4],
  [2.793,1.09,3.147,    0.342,0.76,-0.025,    34],
  [2.265,0.977,2.85,    0.482,0.71,-0.02,     33.6],
  [1.72,0.865,2.37,     0.605,0.604,0.001,    32.8],
  [1.33,0.634,1.835,    0.685,0.43,0.01,      32],
  [1.229,0.471,1.564,   0.775,0.308,0.03,     31.3],
  [1.218,0.377,1.385,   0.845,0.235,0.04,     30.5],
  [1.243,0.333,1.274,   0.89,0.185,0.045,     30],
  [1.295,0.322,1.214,   0.915,0.16,0.045,     29.6],
  [1.361,0.32,1.163,    0.93,0.145,0.04,      29.5],
  [1.455,0.327,1.136,   0.942,0.135,0.035,    29.6],
  [1.578,0.34,1.113,    0.95,0.13,0.025,      29.9],
  [1.735,0.359,1.103,   0.955,0.13,0.01,      30.2],
  [1.97,0.399,1.142,    0.955,0.14,-0.005,    30.6],
  [2.369,0.502,1.282,   0.925,0.18,-0.018,    31.2],
  [2.975,0.834,1.53,    0.715,0.387,-0.03,    32],
  [3.786,1.446,1.997,   0.49,0.558,-0.04,     33.5],
  [4.301,2.134,2.46,    0.276,0.671,-0.055,   35],
  [4.153,2.089,2.976,   0.119,0.751,-0.05,    35.6],
  [3.68,1.463,3.257,    0.15,0.835,-0.042,    34.8]
]

export const frames=path.length*fps
// The sips repeat, but the sway, the current and the wet lip do not. Ease
// the last frames into the moments just before the first one.
const seam=90,first=.681,creep=.548

function ease(x){
  const u=Math.max(0,Math.min(1,x))
  return u*u*u*(10+u*(6*u-15))
}

export function sample(i){
  const t=i/fps,k=Math.floor(t),u=t-k,v=1-u,n=path.length
  const p=path[(k+n-1)%n],q=path[k%n],r=path[(k+1)%n],s=path[(k+2)%n]
  const at=j=>(v**3*p[j]+(4-6*u*u+3*u**3)*q[j]+(4-6*v*v+3*v**3)*r[j]+u**3*s[j])/6
  // One forward pass through three sips. Let the blink and the new ring
  // move faster than the long approach and return.
  const seconds=first+creep*i/frames+.99*ease((t-5.85)/2.8)+.706*ease((t-10.02)/3.28)
  return {x:at(0),y:at(1),z:at(2),tx:at(3),ty:at(4),tz:at(5),fov:at(6),seconds,
    title:ease((i-2*fps+1)/24)*ease((5*fps-i)/24)}
}

// Share of the coming first frame, and its clock, near the end of the film.
export const closing=i=>({share:ease((i-frames+seam)/seam),seconds:first+creep*(i-frames)/frames})

export function compose(shot,i,ahead=false){
  const {camera,stag}=shot
  const {x,y,z,tx,ty,tz,fov,seconds:now,title}=sample(i)
  const {share,seconds:soon}=closing(i),seconds=ahead?soon:now
  // Hold the most detailed skin for the entire shot, including the pullback.
  stag.setLevel(0)
  if(share>0){
    // Both exposures get the same pose, so the fade cannot double an edge.
    // Each keeps its own clock for the wet lip and the water.
    const weight=ahead?1-share:share
    const {skeleton}=stag.levels[0].mesh
    stag.drinking(ahead?now:soon)
    const target=skeleton.bones.map(bone=>bone.matrixWorld.clone())
    stag.drinking(seconds)
    for(const [j,{matrixWorld:{elements}}] of skeleton.bones.entries())
      for(let k=0;k<16;k++)elements[k]+=weight*(target[j].elements[k]-elements[k])
    skeleton.update()
  }else stag.drinking(now)
  camera.position.set(x,y,z)
  camera.fov=fov
  camera.updateProjectionMatrix()
  camera.lookAt(tx,ty,tz)
  const d=Math.hypot(x-tx,y-ty,z-tz)
  shot.expose(seconds,d,Math.asin((y-ty)/d))
  return {seconds,d,title,share}
}

// Copy before the render surface is recycled. The capture canvas keeps
// its pixels between requests, including the lettering in the image.
export function makeFilm(shot,source,output,render) {
  output.width=width
  output.height=height
  const ctx=output.getContext('2d',{alpha:false})
  ctx.font='38px Georgia, serif'
  ctx.fillStyle='#f7f5eb'
  async function frame(i) {
    if(!Number.isInteger(i)||i<0||i>=frames)throw new RangeError('Invalid film frame')
    const {title,share}=compose(shot,i)
    render()
    ctx.drawImage(source,0,0)
    if(share>0){
      // The reflection is drawn once per display frame.
      for(let k=0;k<2;k++)await new Promise(resolve=>requestAnimationFrame(resolve))
      compose(shot,i,true)
      render()
      ctx.globalAlpha=share
      ctx.drawImage(source,0,0)
      ctx.globalAlpha=1
    }
    if(title>0){
      ctx.save()
      ctx.globalAlpha=.92*title
      ctx.shadowColor='rgba(12,20,16,.8)'
      ctx.shadowBlur=6
      ctx.shadowOffsetY=2
      ctx.fillText('animaJS',68,height-56)
      ctx.restore()
    }
  }
  return Object.freeze({frames,fps,width,height,frame})
}
