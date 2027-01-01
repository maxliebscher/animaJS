import {DataTexture,LinearFilter,RedFormat} from 'three/webgpu'
import {random} from 'weedsjs/grass'
import {TAU} from '../src/frame.js'

// Survey only the ground reached by the roots. A texel is 15.6 cm across,
// with one centimetre per level. Both tree passes read the same bank.
export function rootHeights(bank,sites) {
  const size=256,step=40/size,levels=new Uint8Array(size*size)
  for(const {at:[x,,z],scale} of sites){
    const cx=Math.floor(x/step)+size/2,cz=Math.floor(z/step)+size/2
    const reach=1+Math.ceil(1.7*scale/step)
    for(let j=cz-reach;j<=cz+reach;j++)for(let i=cx-reach;i<=cx+reach;i++){
      const h=bank.at((i+.5-size/2)*step,(j+.5-size/2)*step)
      levels[j*size+i]=Math.round(100*h+25)
    }
  }
  const map=new DataTexture(levels,size,size,RedFormat)
  map.magFilter=map.minFilter=LinearFilter
  map.needsUpdate=true
  return map
}

// The WeedsJS stand in lab/stands.js order. Forms 0–4 are tall trunks,
// 5–7 young beeches, 8 the seedling and 9 the broad wood-edge crown.
// Keep the survey order and root footprints so the bank stays unchanged.
export function streamTrees(bank) {
  const rand=random(6513),sites=[]
  function plant(small,rows) {
    for(const [x,z,tree,scale,tall=.97,offset=0] of rows){
      const shade=.94+.12*rand(),turn=TAU*rand()+offset,tone=.66+.32*rand()
      bank.shade(x,z,shade*(small?1.24:2.56),small?.48:.64)
      sites.push({tree,at:[x,bank.at(x,z),z],scale,turn,tall,tone,warm:(sites.length*.37)%1})
    }
  }

  // At the water, keep the low shoots outside the stag's path.
  plant(false,[
    [-9.15,-.4,0,.96],[-7.94,-4.83,1,.96],[-11.63,-3.29,9,.56,.94,2.76],[5.86,-2.16,3,.93],
    [8.35,3.8,4,.96],[11.67,8.36,0,.96]
  ])
  plant(true,[
    [-6.53,-6.34,8,.08],[-8.66,-3.48,6,.27],[-9.22,-1.82,6,.33],[5.52,-.72,7,.29,.97,-.35],
    [6.34,2.38,6,.265,.95,.6],[7.77,6.33,7,.26,.97,.35],[5.28,-9.62,7,.31,.95,1.23],
    [4.14,-5.41,6,.29,.87,-1.6]
  ])

  // The roof closes behind the clearing. Leave the low morning sun
  // a corridor between the young stems on the upstream bend.
  plant(false,[
    [-14,3,3,.88],[-13.2,-4,0,.8],[-14,-8.3,3,.85],[-16,-12,3,.8],[-12.6,-14,3,.8],
    [-10.6,-12.55,3,.64],[-6.4,-15.8,3,.75],[-3.04,-13.21,1,.8],[5.15,-14.74,2,.8],
    [5.1,-8.56,3,.69],[9.7,-4.63,8,.135,1],[10.5,-2.3,9,.61,1.08,2.143],[11.3,1.2,3,.79],
    [14,5.8,2,.8],[13.2,12.4,3,.8],[9.2,14.4,4,.8],[6.55,13.7,0,.8],[5.59,17.1,3,.73],
    [-1.71,17.6,3,.73],[-5.58,15.9,3,.8],[-8.37,16.9,3,.81],[-10.65,-4.95,6,.59],
    [-10.41,-6.79,6,.47,.99,-1.11],[-10.16,-8.37,3,.72],[-3.96,-13.42,8,.096,.97,.91],
    [-7.5,-13.7,7,.34,.97,.55],[-5.34,-15.31,8,.14,.97,1],[-2.61,-15.4,7,.6,1.06,-2.793],
    [6.17,-12.53,5,.65,1.06,1.22],[7,-10.74,7,.38,.84,-3.083],[6.65,-8.01,7,.34,.84,-1.49],
    [7.8,-9.02,0,.78]
  ])

  // The far bank and the gap seen over the hindquarters.
  plant(true,[
    [4.66,-3.39,8,.08],[5.41,-5.56,8,.115],[5.32,-6.59,6,.27]
  ])
  plant(false,[
    [9.52,-.13,6,.41,.88,-1.34],[12.35,-1.58,9,.47,1.03,1.11],[13.3,-4.45,3,.83],
    [11.54,4.52,5,.54],[9.85,7.6,5,.46,.99,.8],[11.68,10.05,5,.5,.92,-.87],
    [6.82,16.22,7,.43,.98,.72],[5.91,12.41,7,.36,.78,-1.22],[5.48,15.25,3,.75],
    [-1.11,14.4,9,.63,.94,2]
  ])
  plant(true,[
    [-8.46,-6.35,6,.26],[-7.46,-7.87,8,.08],[4.12,-4.18,6,.203],[-5.32,-12.97,6,.27],
    [4.81,-7.93,7,.29,.88,1.92]
  ])
  return sites
}
