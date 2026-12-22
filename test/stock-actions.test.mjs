import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Matrix4} from 'three'
import {buildUngulate} from '../tools/ungulates.mjs'
import {makeUngulate} from '../src/ungulates.js'
import {makeSurface,offset} from '../src/frame.js'

function rig(key,activity,ground){
  const model={key,...buildUngulate(key,true)}
  const sample=makeUngulate({model,activity,ground})
  return {m:model.anchors,pose:t=>sample({seconds:t,actionTime:t}),sample}
}
const joint=(p,x,b)=>new Vector3(...x).applyMatrix4(p.skin[b])
function position(p,x,b){
  const a=joint(p,x,b)
  return offset(new Vector3(),p,a.x,a.y,a.z)
}

test('the three chewing cycles differ in cadence, closing time and lateral travel',()=>{
  const results=[]
  for(const [key,period] of [['cow',.64],['sheep',.52],['goat',.62]]){
    const {m,pose}=rig(key,'ruminate')
    const samples=[]
    for(let i=0;i<600;i++){
      const p=pose(i/100),local=new Matrix4().copy(p.skin[4]).invert().multiply(p.skin[9])
      const jaw=new Vector3(...m.jaw).applyMatrix4(local)
      samples.push([-local.elements[1],(jaw.z-m.jaw[2])/m.height])
    }
    const peaks=samples.flatMap(([y],i)=>i&&i<599&&y>.06&&y>samples[i-1][0]&&y>=samples[i+1][0]?[i]:[])
    assert.ok(peaks.length>=8,key+' cycles')
    const measured=(peaks.at(-1)-peaks[0])/(100*(peaks.length-1))
    assert.ok(Math.abs(measured-period)<.015,key+' '+measured)
    const lateral=samples.map(v=>v[1])
    assert.ok(Math.min(...lateral)<-.004&&Math.max(...lateral)>.004)
    results.push(samples.filter(v=>v[0]>.044).length)
  }
  assert.ok(results[0]<results[1]&&results[0]<results[2],'shorter bovine opening')
})

test('the horse crosses its back and loads the front shoes before the pelvis rises',()=>{
  for(const key of ['haflinger','friesian','draft-horse','pony','donkey','mule','foal']){
    const {m,pose}=rig(key,'roll')
    const h=m.height
    const bank=t=>pose(t).skin[1].elements[6]
    assert.ok(bank(3.1)<-.91&&bank(5.33)>.91&&bank(9.58)<-.91,key+' changes sides')
    const p=pose(12.917)
    assert.ok(joint(p,m.chest,2).y-joint(p,m.hips,0).y>h*.25,key+' front first')
    const [left,right]=p.paws.map(d=>d.position.clone())
    for(let n=0;n<34;n++){
      const after=pose(12.82+n/55)
      for(let i=0;i<2;i++){
        const f=after.paws[i]
        assert.ok(f.planted&&f.toeDown)
        assert.ok((i?right:left).distanceTo(f.position)<.00001,key+' forefoot anchor')
        assert.ok(Math.abs(f.position.y)<1e-5)
      }
    }
  }
})

test('an interrupted roll can put its feet down from either flank without losing the surface',()=>{
  const {m,sample}=rig('haflinger','roll',makeSurface())
  for(const start of [3.51,4.52,5.63,6.37,7.77,9.12]){
    let prev=null
    for(let i=0;i<=121;i++){
      const t=i/30,left=Math.max(0,4.03-t)
      const p=sample({seconds:203+t,gait:'roll',actionTime:start+t,actionRemaining:left})
      const head=position(p,m.head,4)
      if(prev)assert.ok(head.distanceTo(prev)<m.height*.19,start+' continuous head at '+t)
      prev=head
      if(!left)assert.ok(p.paws.every(f=>f.planted))
    }
  }
})

test('the pig dips into the hollow and recovers on its sternum, without a horse roll',()=>{
  const {m,pose}=rig('mangalica','wallow')
  const roll=t=>pose(t).skin[1].elements[5]
  assert.ok(roll(2.71)<.15&&roll(4.8)>.91&&roll(6)<.08&&roll(8)>.94)
  for(let f=0;f<360;f++)assert.ok(roll(f/30)>-.25)
  const {pose:root}=rig('mangalica','root')
  const aim=t=>position(root(t),m.nose,13)
  assert.ok(aim(2.38).distanceTo(aim(3.93))>.044*m.height)
})

test('a lamb folds its front legs onto the carpi and the kid remains standing',()=>{
  for(const key of ['lamb','goat-kid']){
    const {m,sample}=rig(key,'idle')
    const h=m.height
    const frame={seconds:4,gait:'idle',suckle:1,actionTime:2.6,milkPoint:new Vector3(.9*h,.68*h,0)}
    const p=sample(frame)
    for(let i=0;i<2;i++){
      const knee=position(p,m.legs[i][2],19+4*i)
      assert.ok(key==='lamb'?knee.y<.09*h:knee.y>.16*h,key+' carpus '+knee.y/h)
      assert.equal(p.paws[i].planted,key!=='lamb')
    }
    const two=p.skin.flatMap(matrix=>matrix.toArray())
    sample({...frame,suckle:0,actionTime:0})
    assert.deepEqual(sample(frame).skin.flatMap(matrix=>matrix.toArray()),two)
  }
})

test('the roe sequence has distinct extended and collected flights and four landings',()=>{
  const {m,sample}=rig('roe-deer','gallop')
  const landings=[],flight=[]
  let support=0,previous=[false,false,false,false]
  const tilts=[],lengths=[]
  for(let i=0;i<1000;i++){
    const u=i/1000,p=sample({seconds:u*16/34,stridePhase:u})
    const contact=p.paws.map(l=>l.toeDown)
    contact.forEach((v,j)=>{if(v&&!previous[j])landings.push([j,u])})
    if(!contact.some(Boolean)){
      if(support)flight.push([u])
    }else if(!support&&flight.length)flight.at(-1).push(u)
    support=contact.some(Boolean)
    previous=contact
    if(i%125===0){
      const hip=joint(p,m.hips,0),rib=joint(p,m.chest,2)
      tilts.push(Math.asin((rib.y-hip.y-m.chest[1]+m.hips[1])/(m.chest[0]-m.hips[0])))
      lengths.push(rib.x-hip.x)
    }
  }
  assert.deepEqual(landings.map(([id])=>id),[2,3,0,1])
  ;[0,.089,.451,.584].forEach((at,i)=>assert.ok(Math.abs(landings[i][1]-at)<.004))
  assert.equal(flight.length,2)
  assert.ok(flight[0][0]>.337&&flight[0][1]<.458&&flight[1][0]>.827)
  // Measured peak-up, mid-transfer and peak-down pitches after scale transfer.
  assert.ok(Math.abs(tilts[1]-.217)<.014&&Math.abs(tilts[4]+.082)<.014&&tilts[5]<-.18)
  assert.ok(lengths[3]-lengths[7]>.076*m.height)
})

test('the stag opens before extending the neck and turns as the head comes down',()=>{
  const {m,sample}=rig('red-deer','roar')
  const measure=frame=>{
    const p=sample({seconds:7.4,actionTime:.238+frame/15})
    const muzzle=joint(p,m.nose,13),eye=joint(p,m.eyes[0],7)
    const jaw=new Matrix4().copy(p.skin[4]).invert().multiply(p.skin[9])
    return {angle:Math.atan2(muzzle.y-eye.y,muzzle.x-eye.x),turn:muzzle.z/m.height,open:-jaw.elements[1]}
  }
  const prep=measure(0),start=measure(8),peak=measure(20),release=measure(28),rest=measure(38)
  assert.ok(start.open>.225&&start.angle<-.22)
  assert.ok(peak.angle>.28&&peak.angle<.48&&peak.open>.26)
  assert.ok(release.angle<.18&&release.open>.255&&Math.abs(release.turn-prep.turn)>.13)
  assert.ok(Math.abs(rest.open-prep.open)<1e-5&&Math.abs(rest.angle-prep.angle)<1e-5)
})

test('the donkey and alpaca lead with the hind foot and transfer weight in different phases',()=>{
  for(const key of ['donkey','mule','donkey-foal','alpaca','llama']){
    const {m,sample}=rig(key,'walk')
    const result=[]
    for(let i=0;i<200;i++){
      const p=sample({seconds:i/200,stridePhase:i/200,lookYaw:0})
      const hip=joint(p,m.hips,0),rib=joint(p,m.chest,2)
      const lean=(rib.y-hip.y-m.chest[1]+m.hips[1])/m.height
      const hoof=p.paws[0]
      result.push({lean,front:hoof.toeDown,rear:p.paws[2].toeDown,y:hoof.position.y/m.height})
      for(const row of p.skin.slice(18,34))assert.ok(Math.abs(Math.cbrt(row.determinant())-1)<.01)
    }
    const start=field=>result.findIndex((v,i)=>v[field]&&!result[(i+199)%200][field])
    assert.equal(start('rear'),0,key)
    assert.equal(start('front'),25,key)
    assert.ok(result[80].front&&Math.abs(result[80].y)<1e-6&&Math.max(...result.map(p=>p.y))>.061)
    if(key==='alpaca'||key==='llama')assert.ok(result[0].lean-result[150].lean>.05)
    else assert.ok(result[100].lean-result[50].lean>.042)
  }
})

test('grazers take distinct bites with a bounded nose height on a level field',()=>{
  const envelopes={}
  for(const key of ['horse','foal','donkey','cow','calf','sheep','goat','alpaca','red-deer']){
    const {m,pose}=rig(key,'graze')
    const nose=[],mouth=[]
    for(let i=0;i<320;i++){
      const p=pose(i/20)
      nose.push(position(p,m.nose,13).y/m.height)
      mouth.push(-new Matrix4().copy(p.skin[4]).invert().multiply(p.skin[9]).elements[1])
    }
    assert.ok(Math.min(...nose)>.012&&Math.max(...nose)<.138,key)
    assert.ok(Math.max(...mouth)-Math.min(...mouth)>.045,key)
    envelopes[key]=Math.max(...nose)-Math.min(...nose)
  }
  assert.ok(envelopes.goat>envelopes.cow&&envelopes.cow>envelopes.horse*2)
  assert.ok(envelopes.alpaca>envelopes.sheep*1.6)
})

test('flock gallops and the fallow walk follow their own landing order across the loop',()=>{
  for(const [key,gait,touch] of [
    ['lamb','gallop',[.437,.594,.086,0]],
    ['merino','gallop',[.437,.594,.086,0]],
    ['goat-kid','gallop',[.681,.791,.116,0]],
    ['alpaca','gallop',[.26,.65,0,.31]],
    ['llama-cria','gallop',[.26,.65,0,.31]],
    ['piglet','gallop',[.524,.659,0,.108]],
    ['wild-boar','gallop',[.524,.659,0,.108]],
    ['roe-doe','gallop',[.256,.352,0,.057]],
    ['roe-fawn','gallop',[.256,.352,0,.057]],
    ['alpaca-cria','trot',[.127,.627,0,.5]],
    ['llama','trot',[.084,.584,0,.5]],
    ['goat','gallop',[.201,.472,0,.185]],
    ['calf','gallop',[.471,.636,0,.112]],
    ['cow','gallop',[.471,.636,0,.112]],
    ['wild-boar','walk',[.244,.744,0,.5]],
    ['alpine-ibex','gallop',[.201,.472,0,.185]],
    ['fallow-doe','walk',[.254,.754,0,.5]],
  ]){
    const {sample,m}=rig(key,gait)
    const start=sample({seconds:-.001,stridePhase:.999}).paws.map(p=>p.toeDown)
    const events=touch.map(()=>[]),height=[0,0,0,0]
    for(let i=0;i<500;i++){
      const p=sample({seconds:i/500,stridePhase:i/500})
      p.paws.forEach((v,j)=>{
        if(v.toeDown&&!start[j])events[j].push(i/500)
        start[j]=v.toeDown
        height[j]=Math.max(height[j],v.position.y/m.height)
        if(v.toeDown)assert.ok(Math.abs(v.toe.y)<1e-6,key+' toe off ground')
      })
    }
    events.forEach((e,j)=>{
      assert.equal(e.length,1,key+' contact count '+j)
      assert.ok(Math.abs(e[0]-touch[j])<.003,key+' contact phase '+j)
      assert.ok(height[j]>.018,key+' lost swing '+j)
    })
  }
})

test('the lamb raises its chest before take-off and drives upward from a planted hind pair',()=>{
  const {sample,m}=rig('lamb','jump')
  const ask=t=>{
    const p=sample({seconds:t,lookYaw:0})
    const hip=position(p,m.hips,0),rib=position(p,m.chest,2)
    return {base:hip.y/m.height,bow:(rib.y-hip.y)/m.height,
      feet:p.paws.map(l=>l.toeDown),toes:p.paws.map(l=>l.position.y/m.height)}
  }
  const gather=ask(.83),push=ask(.954),mid=ask(1.077),land=ask(1.284),stopped=ask(1.372)
  assert.deepEqual(gather.feet,[false,false,true,true])
  assert.deepEqual(push.feet,gather.feet)
  assert.ok(push.base-gather.base>.074&&push.bow>.238)
  assert.deepEqual(mid.feet,[false,false,false,false])
  assert.ok(mid.toes[0]>.4&&mid.toes[2]>.18)
  assert.deepEqual(land.feet,[true,true,false,false])
  assert.deepEqual(stopped.feet,[true,true,true,true])
  assert.ok(stopped.bow<0&&stopped.base<mid.base-.2)
})

test('rising cattle brace on both carpi before transferring their weight onto the forefeet',()=>{
  const keys='cow simmental-cow highland-cow bull calf water-buffalo brown-swiss angus galloway limousin jersey simmental-calf highland-calf buffalo-calf'.split(' ')
  const slope=makeSurface({height:(x,z)=>.074*x-.041*z})
  for(const key of keys){
    const {m,pose}=rig(key,'rise',slope),H=m.height
    const tempo=m.juvenile?.839:1
    const at=seconds=>pose(8.41+seconds*tempo)
    const seated=pose(6),low=position(seated,m.hips,0)
    const wrists=m.legs.slice(0,2).map((l,i)=>position(seated,l[2],19+4*i))
    assert.equal(seated.state,'resting')
    const brace=at(1.86)
    assert.ok(position(brace,m.hips,0).sub(low).dot(brace.up)>.16*H,key+' early hip rise')
    assert.deepEqual(brace.paws.map(l=>l.planted),[false,false,true,true])
    for(let i=0;i<2;i++){
      const c=position(brace,m.legs[i][2],19+4*i)
      assert.ok(c.distanceTo(wrists[i])<.0001*H,key+' moving wrist')
    }
    assert.deepEqual(at(2.72).paws.map(l=>l.planted),[false,true,true,true])
    assert.deepEqual(at(4.44).paws.map(l=>l.planted),[true,true,true,true])
    const marks=m.legs.map(()=>({down:false,pos:new Vector3()}))
    for(let j=0;j<=780;j++){
      const p=pose(j/60)
      for(let i=0;i<4;i++){
        const pad=p.paws[i],last=marks[i],l=m.legs[i],id=18+i*4
        if(last.down&&pad.planted)assert.ok(last.pos.distanceTo(pad.toe)<.00001*H,key+' slipping hoof '+i)
        last.down=pad.planted
        last.pos.copy(pad.toe)
        for(let q=1;q<=3;q++)assert.ok(joint(p,l[q],id+q-1).distanceTo(joint(p,l[q],id+q))<.0001*H,
          key+' open joint '+i+'/'+q)
      }
      const wristDown=i=>position(p,m.legs[i][2],19+4*i).dot(p.up)<.048*H
      assert.ok(p.paws[0].planted||p.paws[1].planted||wristDown(0)||wristDown(1),key+' unsupported shoulders at '+j)
      assert.ok(p.paws[2].planted||p.paws[3].planted,key+' unsupported rear')
      assert.ok(position(p,m.nose,13).dot(p.up)>.044*H,key+' muzzle below the pasture')
    }
    const before=at(.62).skin.flatMap(m=>m.toArray())
    pose(14)
    assert.deepEqual(at(.62).skin.flatMap(m=>m.toArray()),before)
  }
})

test('small livestock transfer support through the carpi and settle with the hocks low',()=>{
  const keys='sheep ram lamb goat billy-goat goat-kid alpaca llama heath-sheep merino blackhead-sheep shorn-sheep pygmy-goat boer-goat alpine-goat alpaca-cria llama-cria'.split(' ')
  const slope=makeSurface({height:(x,z)=>.074*x-.041*z})
  for(const key of keys){
    const {m,pose}=rig(key,'rise',slope),H=m.height
    const down=pose(6),resting=position(down,m.chest,2)
    assert.equal(down.state,'resting',key)
    const carpi=m.legs.slice(0,2).map((l,i)=>position(down,l[2],19+4*i))
    for(const i of [2,3]){
      const hock=position(down,m.legs[i][2],19+4*i).dot(down.up)/H
      assert.ok(hock>.014&&hock<.074,key+' hock '+hock)
    }
    const marks=m.legs.map(()=>({down:false,pos:new Vector3()}))
    const events=[]
    let previous
    for(let n=0;n<719;n++){
      const p=pose(n/60),chest=position(p,m.chest,2)
      if(previous)assert.ok(chest.distanceTo(previous)<.079*H,key+' chest speed '+n)
      previous=chest
      for(const [i,pad] of p.paws.entries()){
        const last=marks[i],l=m.legs[i],id=18+i*4
        if(last.down&&pad.planted)assert.ok(last.pos.distanceTo(pad.toe)<.00001*H,key+' toe moved '+i)
        if((!!last.down!==pad.planted)&&i<2&&n>0)events.push(i)
        last.down=pad.planted
        last.pos.copy(pad.toe)
        for(let q=1;q<=3;q++)assert.ok(joint(p,l[q],id+q-1).distanceTo(joint(p,l[q],id+q))<.0001*H,key+' open joint')
      }
      const wristDown=i=>position(p,m.legs[i][2],19+4*i).distanceTo(carpi[i])<H*.0001
      assert.ok(p.paws[0].planted||p.paws[1].planted||wristDown(0)||wristDown(1),key+' unsupported front '+n)
      assert.ok(p.paws[2].planted||p.paws[3].planted,key+' unsupported rear '+n)
      assert.ok(position(p,m.nose,13).dot(p.up)>.042*H,key+' muzzle below ground')
    }
    assert.deepEqual(events,[0,1,1,0],key+' front support order')
    const standing=pose(12)
    assert.equal(standing.state,'standing')
    assert.ok(position(standing,m.chest,2).sub(resting).dot(standing.up)>.24*H,key+' chest excursion')
  }
})

const repose='red-deer red-hind red-deer-calf roe-deer roe-doe roe-fawn fallow-deer fallow-doe sika-deer eurasian-elk reindeer'.split(' ')
const equids='horse grey-horse draft-horse pony foal donkey haflinger friesian mule donkey-foal pony-foal'.split(' ')
const suids='pig saddleback-pig piglet mangalica vietnamese-pig miniature-pig wild-boar wild-sow boar-piglet'.split(' ')
for(const [name,keys,frontFirst] of [['deer raise the pelvis first',repose,false],['equines brace the front first',equids,true],['pigs and wild boar raise the front first',suids,true]])
  test(name+' and stay supported between lying down and standing up',()=>{
    const slope=makeSurface({height:(x,z)=>.074*x-.041*z})
    for(const key of keys){
      const {m,pose}=rig(key,'rise',slope),H=m.height
      const down=pose(6),chest=position(down,m.chest,2),hips=position(down,m.hips,0),up=down.up.clone()
      assert.equal(down.state,'resting',key)
      const carpi=m.legs.slice(0,2).map((l,i)=>position(down,l[2],19+4*i))
      for(const i of [2,3]){
        const hock=position(down,m.legs[i][2],19+4*i).dot(up)/H
        assert.ok(hock>.014&&hock<.074,key+' hock '+hock)
      }
      const marks=m.legs.map(()=>({down:false,pos:new Vector3()}))
      let previous,ph,front,rear,standing=pose(12)
      const high=position(standing,m.chest,2).sub(chest).dot(up),highRear=position(standing,m.hips,0).sub(hips).dot(up)
      assert.equal(standing.state,'standing',key)
      assert.ok(high>.14*H&&highRear>.14*H,key+' excursion')
      for(let n=0;n<719;n++){
        const p=pose(n/60),c=position(p,m.chest,2),h=position(p,m.hips,0)
        if(previous)assert.ok(c.distanceTo(previous)<.079*H&&h.distanceTo(ph)<.079*H,key+' body speed '+n)
        previous=c;ph=h
        if(n>500){
          if(front==null&&c.clone().sub(chest).dot(up)>.5*high)front=n
          if(rear==null&&h.clone().sub(hips).dot(up)>.5*highRear)rear=n
        }
        for(const [i,pad] of p.paws.entries()){
          const last=marks[i],l=m.legs[i],id=18+i*4
          if(last.down&&pad.planted)assert.ok(last.pos.distanceTo(pad.toe)<.00001*H,key+' toe moved '+i)
          last.down=pad.planted
          last.pos.copy(pad.toe)
          for(let q=1;q<=3;q++)assert.ok(joint(p,l[q],id+q-1).distanceTo(joint(p,l[q],id+q))<.0001*H,key+' open joint')
        }
        const wristDown=i=>position(p,m.legs[i][2],19+4*i).distanceTo(carpi[i])<H*.0001
        assert.ok(p.paws[0].planted||p.paws[1].planted||wristDown(0)||wristDown(1),key+' unsupported front '+n)
        assert.ok(p.paws[2].planted||p.paws[3].planted,key+' unsupported rear '+n)
        assert.ok(position(p,m.nose,13).dot(p.up)>.042*H,key+' muzzle below ground '+n)
      }
      assert.equal(front<rear,frontFirst,key+' rising order')
    }
  })
