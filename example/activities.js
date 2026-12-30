import {animalSpecies} from '../src/animals.js'
import {carnivoreGaits} from '../src/carnivores.js'
import {hoofGaits} from '../src/ungulates.js'
import {woodlandGaits} from '../src/woodland.js'
import {mustelidActions} from '../src/mustelids.js'
import {gamebirdKeys,yardSwimmers,youngBirdKeys,dustBathBirds} from '../src/gamebirds.js'
import {voleHunters} from '../src/hunt.js'

const runners=mustelidActions.filter(a=>a!=='swim')
const game=['walk','forage','alert','flush','flight','flock']
const curl=['walk','forage','idle','curl']
const burrow=['walk','forage','alert','run','idle']
const swimmer=['swim','walk','forage','idle','alert']

export function actions(key) {
  const entry=animalSpecies[key]
  if(!entry)return []
  if(key==='common-starfish')return []
  if(entry.pack==='marine'&&entry.motion==='school')return ['school','single']
  if(youngBirdKeys.has(key))return yardSwimmers.has(key)?['swim','walk','forage','alert']:['walk','forage','alert']
  if(gamebirdKeys.has(key)){
    const extra=[]
    if(dustBathBirds.has(key))extra.push('dust-bathe')
    if(['indian-peacock','turkey','capercaillie','black-grouse'].includes(key))extra.push('display')
    return extra.length?[...game.slice(0,3),...extra,...game.slice(3)]:game
  }
  if(yardSwimmers.has(key))return ['swim','walk','forage','alert','flight','flock']
  switch(entry.motion) {
    case 'stride':return carnivoreGaits(key)
    case 'hoof':return hoofGaits(key)
    case 'prowl':return key==='otter'?mustelidActions:runners
    case 'paddle':return swimmer
    case 'bound':return woodlandGaits(key)
    case 'dig':return ['dig',...burrow]
    case 'creep':return burrow
    case 'amble':return key==='hedgehog'?curl:burrow
    default:return []
  }
}

export function activities(key) {
  const list=actions(key)
  if(list.length)return gamebirdKeys.has(key)||yardSwimmers.has(key)?[...list,'rest','ground']:list
  return voleHunters.includes(key)?['rest','flight','flock','hunt']:['rest','flight','flock']
}
export function activityLabel(key,species) {
  if(species==='brown-bear'&&key==='trot')return 'Running walk'
  if(species==='brown-bear'&&key==='run')return 'Canter'
  if(key==='trot'&&['alpaca','llama','alpaca-cria','llama-cria','raccoon'].includes(species))return 'Fast walk'
  return ({rise:'Get up',rear:'Stand up',pant:'Pant',pronk:'Stiff-legged bound',root:'Root for food',curl:'Curl up',flush:'Flush & land',roar:'Roar',
    'dust-bathe':'Dust bath',display:'Courtship display',ruminate:'Chew cud',roll:'Roll on back',wallow:'Wallow',herd:'Herd stock'})[key]??
    key[0].toUpperCase()+key.slice(1)
}
