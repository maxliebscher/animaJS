// Times are the entry points of the same continuous take. All cameras
// stay on their side of the close-up and full-body lens boundaries.
export const views=[
  {key:'stream',name:'At the stream',line:'Rings spread with each sip.',
    start:0,distance:5,angle:42,light:'morning'},
  {key:'eye',name:'Eye to eye',line:'Watch his ears turn.',
    start:5.74,distance:2.12,angle:53,light:'morning'},
  {key:'light',name:'Against the light',line:'Sunlight rims his antlers.',
    start:4.72,distance:5.25,angle:43,light:'back'},
  {key:'drop',name:'A last drop',line:'Water drips from his chin.',
    start:2.64,distance:2.65,angle:16,light:'overcast'},
  {key:'mist',name:'In the mist',line:'The far bank fades into mist.',
    start:7.94,distance:7.58,angle:-24,light:'overcast'},
  {key:'bank',name:'Along the bank',line:'He walks past the reeds.',
    start:13.12,distance:5.65,angle:-64,light:'morning'}
]

// Looking around with a drag stays on the same side of the stag, within a few
// degrees of the directed camera, and glides back once left alone.
export const reach=18
export function frameView(shot,view,seconds,still=false,look=0) {
  const t=still?0:seconds-view.start
  const orbit=3.6*Math.sin(.205*t)
  const distance=view.distance*(1-.027*Math.sin(.24*t))
  shot.frame(seconds,distance,view.angle+orbit+look,true)
}

// Only the unattended tour changes views. A visitor can keep watching the
// current camera, including through a replay of the take.
export function makeTour(duration,photo) {
  const state={index:photo?-1:0,seconds:photo?.[0]??views[0].start,light:photo?.[3]??views[0].light,
    playing:!photo,auto:!photo,opacity:1,look:0}
  let pending=null,elapsed=0,goal=0,idle=0
  // A fraction of the picture's width.
  function drag(x) {
    take()
    goal=Math.max(-reach,Math.min(reach,goal-x*60))
    idle=0
  }
  function take() {
    if(state.auto)pending=null
    state.auto=false
  }
  function choose(index) {
    take()
    pending={index:(index+views.length)%views.length}
  }
  function step(direction) {
    const current=pending?.index??state.index
    choose((current<0&&direction<0?0:current)+direction)
  }
  function seek(t) {
    take()
    pending=null
    state.opacity=1
    state.playing=false
    state.seconds=t
  }
  function toggle() {
    take()
    state.playing=!state.playing
    // Let advance() cover the cut even when resuming from the last frame.
    if(!state.playing)pending=null
  }
  function turn(dt) {
    idle+=dt
    if(idle>3)goal=0
    state.look+=(goal-state.look)*(1-Math.exp(-7*dt))
    if(!goal&&Math.abs(state.look)<.01)state.look=0
  }
  function advance(dt) {
    turn(dt)
    if(state.playing){
      state.seconds=Math.min(duration,state.seconds+dt)
      elapsed+=dt
      if(!pending&&state.auto&&(elapsed>=8.5||state.seconds>=duration))
        pending={index:(state.index+1)%views.length}
      if(!pending&&state.seconds>=duration)pending={replay:true}
    }
    // Fade down to the bar colour. Switch only on a completely covered
    // frame, including after a long frame or several quick arrow presses.
    if(!pending){
      state.opacity=Math.min(1,state.opacity+dt/.19)
      return
    }
    state.opacity=Math.max(0,state.opacity-dt/.14)
    if(state.opacity>0)return
    if(pending.replay)state.seconds=0
    else{
      state.index=pending.index
      state.seconds=views[state.index].start
      state.light=views[state.index].light
      state.playing=true
    }
    pending=null
    elapsed=0
    goal=state.look=0
  }
  return {state,advance,take,choose,step,toggle,seek,drag,get active(){
    return state.playing||pending!==null||state.opacity<1||goal!==0||state.look!==0
  }}
}

export function mountTour(shot,canvas,render,duration,photo) {
  const get=id=>document.getElementById(id)
  const tour=makeTour(duration,photo),{state}=tour
  const strip=get('views'),settings=get('settings'),adjust=get('adjust')
  const time=get('time'),play=get('play'),output=get('clock'),caption=get('caption')
  const lights=[...settings.querySelectorAll('[data-light]')]
  const eventScope=new AbortController()
  const listen=(target,type,fn)=>target.addEventListener(type,fn,{signal:eventScope.signal})
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
  let ready=false,request=0,last=0,due=0,current=null,light=null,run=null

  function take() {
    tour.take()
    caption.setAttribute('aria-live','polite')
  }
  function wake() {
    if(ready&&!request&&!document.hidden&&tour.active)request=requestAnimationFrame(tick)
  }
  function stop() {
    cancelAnimationFrame(request)
    request=last=due=0
  }
  function step(direction) {
    tour.step(direction)
    wake()
  }
  const buttons=views.map((view,i)=>{
    const button=document.createElement('button'),img=document.createElement('img')
    button.type='button'
    button.disabled=true
    button.title=view.name
    button.setAttribute('aria-label',view.name)
    img.alt=''
    img.src='./stag-views/'+view.key+'.webp'
    img.width=224
    img.height=126
    button.append(img)
    listen(button,'click',()=>{tour.choose(i);wake()})
    strip.append(button)
    return button
  })
  function updateTime() {
    const clock='0:'+String(Math.floor(state.seconds)).padStart(2,'0')
    if(output.textContent!==clock)output.textContent=clock
    time.valueAsNumber=state.seconds
  }
  function draw() {
    const view=views[state.index]
    if(current!==state.index){
      current=state.index
      get('name').textContent=view?.name??'Red stag'
      get('line').textContent=view?.line??'Choose a view to follow him.'
      buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===current)))
    }
    if(light!==state.light){
      shot.lighting(light=state.light)
      for(const b of lights)b.setAttribute('aria-pressed',String(b.dataset.light===light))
    }
    if(run!==state.playing){
      run=state.playing
      play.title=run?'Pause':'Play'
      play.setAttribute('aria-label',play.title)
      play.dataset.playing=String(run)
    }
    if(!settings.hidden)updateTime()
    const a=state.opacity
    if(a<1||canvas.style.opacity)canvas.style.opacity=a===1?'':String(a*a*(3-2*a))
    if(view)frameView(shot,view,state.seconds,reduce,state.look)
    else shot.frame(state.seconds,photo[1],photo[2])
    render()
  }
  function tick(now) {
    request=0
    if(!last)last=due=now
    if(now>=due-.25){
      tour.advance(Math.min(.1,(now-last)/1000))
      last=now
      due=Math.max(due+1000/60,now)
      draw()
    }
    if(tour.active)wake()
    else last=due=0
  }
  function reveal(open) {
    settings.hidden=!open
    strip.hidden=open
    adjust.setAttribute('aria-expanded',String(open))
    if(open)updateTime()
  }
  function toggle() {
    tour.toggle()
    if(!tour.active)stop()
    draw()
    wake()
  }
  // A click on the picture runs the current view again from its start.
  function again() {
    if(state.index<0){if(!state.playing)toggle()}
    else{tour.choose(state.index);wake()}
  }
  listen(get('prev'),'click',()=>step(-1))
  listen(get('next'),'click',()=>step(1))
  listen(adjust,'click',e=>{
    reveal(settings.hidden)
    if(!settings.hidden&&e.detail===0)lights.find(b=>b.dataset.light===state.light).focus()
  })
  listen(play,'click',toggle)
  time.max=duration
  listen(time,'input',()=>{
    tour.seek(time.valueAsNumber)
    stop()
    draw()
  })
  for(const button of lights)listen(button,'click',()=>{
    state.light=button.dataset.light
    draw()
  })
  listen(document,'pointerdown',take)
  listen(document,'click',take)
  listen(document,'focusin',take)
  listen(document,'keydown',e=>{
    if(!ready||e.ctrlKey||e.altKey||e.metaKey||e.target===time&&e.key!=='Escape')return
    if(e.key==='Escape'&&!settings.hidden){
      reveal(false)
      adjust.focus()
    }else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      take()
      step(e.key==='ArrowLeft'?-1:1)
    }else if(e.key===' '&&!e.target.closest?.('button:focus-visible,a:focus-visible,input')){
      take()
      toggle()
    }else return
    e.preventDefault()
  })

  // Drag looks around, a click starts the view again. Neither changes views.
  let press
  listen(canvas,'pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return
    press={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,moved:false}
    canvas.setPointerCapture(e.pointerId)
  })
  listen(canvas,'pointermove',e=>{
    if(e.pointerId!==press?.id)return
    if(!press.moved&&Math.hypot(e.clientX-press.x,e.clientY-press.y)<7)return
    press.moved=true
    tour.drag((e.clientX-press.lastX)/canvas.clientWidth)
    press.lastX=e.clientX
    wake()
  })
  listen(canvas,'pointercancel',()=>{press=null})
  listen(canvas,'pointerup',e=>{
    if(e.pointerId!==press?.id)return
    const {moved}=press
    press=null
    if(!moved&&ready)again()
  })
  // Touch swipes change views on the bar only.
  const bar=document.querySelector('nav')
  let stroke
  listen(bar,'pointerdown',e=>{
    stroke=e.isPrimary&&e.pointerType!=='mouse'&&!e.target.closest('input')?{id:e.pointerId,x:e.clientX,y:e.clientY}:null
  })
  listen(bar,'pointercancel',()=>{stroke=null})
  listen(bar,'pointerup',e=>{
    if(e.pointerId!==stroke?.id)return
    const dx=e.clientX-stroke.x,dy=e.clientY-stroke.y
    stroke=null
    if(Math.abs(dx)>Math.max(38,1.4*Math.abs(dy)))step(dx<0?1:-1)
  })
  // A clicked button keeps no focus, so that space still means pause.
  listen(bar,'click',e=>{if(e.detail)e.target.closest('button')?.blur()})
  listen(document,'visibilitychange',()=>document.hidden?stop():wake())
  listen(window,'pageshow',wake)
  return {draw,start(){ready=true;wake()},stop,dispose(){stop();eventScope.abort()}}
}
