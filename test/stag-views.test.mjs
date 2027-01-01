import {test} from 'node:test'
import {ok} from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {frameView,makeTour,views} from '../example/stag-views.js'

function run(tour,frames) {
  for(let i=0;i<frames;i++)tour.advance(1/60)
}

test('each thumbnail opens on its own point in the take and starts drifting',()=>{
  ok(views.length===6&&new Set(views.map(v=>v.key)).size===views.length)
  for(const view of views){
    const bytes=readFileSync(new URL('../example/stag-views/'+view.key+'.webp',import.meta.url))
    ok(bytes.length<=15000&&bytes.toString('ascii',8,12)==='WEBP')
    const samples=[]
    const shot={frame(t,d,a,world){samples.push({t,d,a,world})}}
    frameView(shot,view,view.start)
    frameView(shot,view,view.start+2)
    const [a,b]=samples
    ok(a.t===view.start&&a.a===view.angle&&a.d===view.distance&&a.world)
    ok(Math.abs(a.a-b.a)>.1&&Math.abs(a.a-b.a)<2)
    ok(Math.abs(a.d-b.d)<.15)
  }
})

test('all views advance automatically, switching only at the bottom of the fade',()=>{
  const tour=makeTour(18),{state}=tour
  ok(state.index===0&&state.playing&&state.auto)
  let changes=0
  for(let i=0;i<60*56;i++){
    const current=state.index
    tour.advance(1/60)
    if(current===state.index)continue
    changes++
    const v=views[state.index]
    ok(state.index===changes%views.length&&state.opacity===0)
    ok(state.seconds===v.start&&state.light===v.light)
  }
  ok(changes===views.length)
})

test('manual navigation wraps, queues fast presses and keeps the selected view on replay',()=>{
  const tour=makeTour(18),{state}=tour
  tour.step(-1)
  run(tour,24)
  ok(!state.auto&&state.playing&&state.index===5&&state.opacity===1)
  tour.step(1)
  tour.step(1)
  run(tour,24)
  ok(state.index===1)
  tour.choose(3)
  run(tour,24)
  ok(state.index===3&&state.light===views[3].light)
  state.light='back'
  run(tour,60*38)
  ok(state.index===3&&state.light==='back'&&state.playing)
})

test('interaction during an automatic fade cancels the upcoming switch',()=>{
  const tour=makeTour(18),{state}=tour
  run(tour,514)
  ok(state.opacity<1)
  tour.take()
  run(tour,1000)
  ok(!state.auto&&state.index===0&&state.opacity===1)
})

test('seeking stops rendering and choosing a view resumes from its entry',()=>{
  const tour=makeTour(18,[14,8,-46,'back']),{state}=tour
  ok(!tour.active&&state.index===-1&&state.seconds===14&&state.light==='back')
  tour.seek(3.54)
  run(tour,120)
  ok(state.seconds===3.54&&!tour.active)
  tour.toggle()
  run(tour,60)
  ok(Math.abs(state.seconds-4.54)<1e-8)
  tour.seek(18)
  tour.choose(4)
  run(tour,24)
  ok(state.seconds>views[4].start&&state.seconds<views[4].start+.5&&state.playing)
})

test('play from the last frame fades through the cut and pause can interrupt it',()=>{
  const tour=makeTour(18),{state}=tour
  tour.seek(18)
  tour.toggle()
  run(tour,3)
  ok(state.seconds===18&&state.opacity>0&&state.opacity<1)
  tour.toggle()
  run(tour,15)
  ok(state.seconds===18&&state.opacity===1&&!tour.active)
  tour.toggle()
  for(let i=0;i<15&&state.seconds===18;i++)tour.advance(1/60)
  ok(state.seconds===0&&state.opacity===0&&state.playing)
  run(tour,15)
  ok(state.opacity===1&&state.seconds>0&&state.index===0)
})

test('a drag turns the camera a little, also while paused, and glides back',()=>{
  const tour=makeTour(18),{state}=tour
  tour.toggle()
  tour.drag(-9)
  run(tour,60)
  ok(state.look>17&&state.look<=18&&state.index===0&&state.seconds===0&&tour.active)
  run(tour,360)
  ok(state.look===0&&!tour.active)
})
