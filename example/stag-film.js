// Each second supplies one control point. Evaluate a periodic cubic spline,
// including the seam, without deriving a frame from the previous one.
export const width=1920,height=1080,fps=60
const path=[
  // camera x,y,z          aim x,y,z          vertical field of view
  [3.208,1.104,3.319,   0.245,0.809,-0.03,    34.4],
  [2.793,1.09,3.147,    0.342,0.76,-0.025,    34],
  [2.265,0.977,2.85,    0.482,0.71,-0.02,     33.6],
  [1.72,0.865,2.37,     0.605,0.604,0.001,    32.8],
  [1.33,0.634,1.835,    0.68,0.458,0.01,      32],
  [1.117,0.446,1.27,    0.772,0.34,0.035,     31],
  [1.025,0.342,0.865,   0.831,0.266,0.047,    29],
  [0.995,0.268,0.575,   0.905,0.235,0.061,    26.5],
  [1.029,0.232,0.438,   0.949,0.228,0.068,    25.5],
  [1.084,0.201,0.472,   0.959,0.186,0.069,    26],
  [1.24,0.195,0.615,    0.968,0.117,0.056,    27.1],
  [1.327,0.17,0.648,    0.987,0.04,0.032,     28.5],
  [1.39,0.167,0.622,    1.033,-0.006,-0.007,  29.5],
  [1.693,0.245,0.764,   1.045,0.013,-0.012,   30],
  [2.21,0.43,1.076,     0.941,0.16,-0.02,     31],
  [2.975,0.834,1.53,    0.715,0.387,-0.03,    32],
  [3.786,1.446,1.997,   0.49,0.558,-0.04,     33.5],
  [4.301,2.134,2.46,    0.276,0.671,-0.055,   35],
  [4.153,2.089,2.976,   0.119,0.751,-0.05,    35.6],
  [3.68,1.463,3.257,    0.15,0.835,-0.042,    34.8]
]

export const frames=path.length*fps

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
  const seconds=.681+.548*i/frames+.99*ease((t-5.85)/2.8)+.706*ease((t-10.02)/3.28)
  return {x:at(0),y:at(1),z:at(2),tx:at(3),ty:at(4),tz:at(5),fov:at(6),seconds,
    title:ease((i-2*fps+1)/24)*ease((5*fps-i)/24)}
}

export function compose(shot,i){
  const {camera,stag}=shot
  const {x,y,z,tx,ty,tz,fov,seconds,title}=sample(i)
  // Hold the most detailed skin for the entire shot, including the pullback.
  stag.drinking(seconds)
  stag.setLevel(0)
  camera.position.set(x,y,z)
  camera.fov=fov
  camera.updateProjectionMatrix()
  camera.lookAt(tx,ty,tz)
  const d=Math.hypot(x-tx,y-ty,z-tz)
  shot.expose(seconds,d,Math.asin((y-ty)/d))
  return {seconds,d,title}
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
    const {title}=compose(shot,i)
    render()
    ctx.drawImage(source,0,0)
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
