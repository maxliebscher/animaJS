import test from 'node:test'
import assert from 'node:assert/strict'
import {birdFlightTrack,galliformStroke,buzzardGlide,flightGuide,launchSurplus,pigeonClimb,pigeonStroke} from '../src/bird-flight-tracks.js'
import {departure,departureSpan} from '../src/wildlife-gaits.js'

test('raptor wingbeat fits stay within their frame-traced source bands',()=>{
  const kestrel=birdFlightTrack('kestrel')
  assert.ok(kestrel.wingbeatHz>6.68&&kestrel.wingbeatHz<6.82)
  assert.ok(kestrel.hoverHz>7.5&&kestrel.hoverHz<7.63)
  const buzzard=birdFlightTrack('buzzard')
  assert.ok(Math.abs(25*buzzard.soarCycles/buzzard.wingbeatHz-64)<1)
  assert.ok(Math.abs(birdFlightTrack('grey-heron').wingbeatHz-2.4)<.05)
  assert.ok(Math.abs(birdFlightTrack('great-egret').wingbeatHz-2.4)<.05)
  assert.equal(birdFlightTrack('barn-owl').wingbeatHz,4.15)
  assert.equal(birdFlightTrack('peregrine'),null)
})

test('the 3D pigeon fit leads with the wrist and makes a larger opening stroke on departure',()=>{
  const joint=flightGuide('pigeon'),guide=birdFlightTrack('domestic-pigeon')
  assert.equal(guide.wingbeatHz,6.59)
  assert.ok(guide.launchHz>guide.wingbeatHz)
  const q=joint(0)
  assert.ok(q[0]>.2&&q[3]<-.79&&q[4]<-.75,'wrist up while tip still trailing')
  assert.equal(joint(Math.PI),q,'one reusable target for both wings')
  assert.ok(q[3]>0&&q[4]>0,'straightening on the loaded stroke')
  const rise=joint(Math.PI/2)[0]
  assert.ok(pigeonStroke(q,Math.PI/2,1)[0]>rise+.22)
  assert.equal(launchSurplus(0,1.3),0)
  assert.equal(launchSurplus(3,1.3),2*Math.PI)
  let height=0
  for(let i=0;i<200;i++){
    const v=pigeonClimb(i/180)
    assert.ok(v>=height-1e-8&&v<=1)
    height=v
  }
  assert.equal(height,1)
})

test('chukar return folds at the wrist before the inner wing reaches full height',()=>{
  const joint=new Float64Array(6)
  const read=u=>galliformStroke(joint,2*Math.PI*u)
  assert.ok(read(0)[0]>.25&&joint[3]<-1.08)
  assert.ok(read(.25)[0]>.72&&joint[3]>.02)
  assert.ok(Math.abs(read(.5)[0])<.114&&joint[4]>.26)
  assert.ok(read(.75)[0]<-.73&&joint[3]<-.37)
  const a=read(-.0001).slice(),b=read(.9999)
  assert.deepEqual(a,b)
})

test('compact wings lead with the wrist and recover inside the extended span',()=>{
  const read=flightGuide('round')
  const rise=read(0).slice(),stroke=read(Math.PI).slice()
  assert.ok(rise[0]>.4&&rise[3]<-.91&&rise[4]<-.6)
  assert.ok(Math.abs(stroke[3])<.09&&Math.abs(stroke[4])<.09)
  assert.ok(read(Math.PI*.5)[0]>.88)
  assert.ok(read(1.5*Math.PI)[0]<-.33)
  assert.ok(flightGuide('crow')(Math.PI*.5)[0]<read(Math.PI*.5)[0])
  let last=read(0).slice()
  for(let i=1;i<=128;i++){
    const q=read(2*Math.PI*i/128)
    for(let j=0;j<6;j++)assert.ok(Math.abs(q[j]-last[j])<.063)
    last.set(q)
  }
})

test('wing guides close smoothly and the interval between buzzard strokes stays open',()=>{
  const eps=.0001
  for(const name of ['pigeon','heron','kite','soar','falcon','hawk','crane','stork','round','finch','crow','wagtail','swan','goose','duck','rail','cormorant','grebe','owl','gull','tern','swift','martin','swallow']){
    const read=flightGuide(name)
    const a=read(-eps).slice(),b=read(0).slice(),c=read(eps)
    for(let i=0;i<c.length;i++){
      assert.ok(Math.abs((a[i]+c[i])-2*b[i])<3e-7,name+' discontinuous at lane '+i)
    }
    for(let i=-16;i<80;i++)assert.ok(read(i/14).every(Number.isFinite))
  }
  assert.equal(buzzardGlide(0),0)
  for(let i=1;i<=4;i++)assert.equal(buzzardGlide(i*Math.PI*2),1)
  assert.equal(buzzardGlide(10*Math.PI),0)
})

test('the waterfowl return folds at the wrist and the two fits use independent clocks',()=>{
  const duck=flightGuide('duck'),swan=flightGuide('swan')
  assert.equal(birdFlightTrack('mallard').wingbeatHz,8.4)
  assert.equal(birdFlightTrack('mute-swan').wingbeatHz,3.38)
  assert.equal(birdFlightTrack('chaffinch').wingbeatHz,18.2)
  assert.ok(swan(0)[3]<-.7&&duck(0)[3]>-.45)
  assert.ok(swan(1.37)[0]>.64&&duck(1.37)[0]>.76)
  assert.ok(swan(4.72)[0]>-.3&&duck(4.72)[0]<-.73)
  for(const [a,b] of [['swan','goose'],['duck','grebe']]){
    assert.deepEqual(flightGuide(a)(1.73),flightGuide(b)(1.73))
  }
})

test('a scrubbed departure and a continuously simulated departure integrate the same forward speed',()=>{
  for(const key of ['kestrel','buzzard','barn-owl']){
    const span=departureSpan(key)
    assert.ok(span>0)
    let last=0
    for(let i=1;i<=300;i++){
      const t=i*.005,d=1e-6
      const speed=departure(t,span)
      const derivative=(departure(t+d,span,true)-departure(t-d,span,true))/(2*d)
      assert.ok(speed>=last&&speed<=1)
      assert.ok(Math.abs(derivative-speed)<2e-6)
      last=speed
    }
    assert.equal(last,1)
  }
})
