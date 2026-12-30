import { strict as assert } from 'node:assert'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { withBrowser, openStudy, pose, shot, output } from './browser.mjs'

const subjects=['atlantic-herring','brown-trout','moon-jellyfish','atlantic-mackerel','european-eel',
  'atlantic-cod','european-sea-bass','common-stingray','shore-crab','common-starfish','harbour-seal']
const sides=[['profile',-.28,-.04,.21],['turn',.52,.34,.51],['reverse',2.4,-.54,.91]]
// Hold the view relative to the body while the stroke changes.
const strokes={
  'brown-trout':[['station',-.27,1.29,1.9],['dart',-.27,1.29,2.68]],
  'moon-jellyfish':[['rest',-.24,-.24,0],['contracted',-.24,-.24,.49]],
  'common-stingray':[['crest',-.06,-.62,.08],['trough',-.06,-.62,.342]],
  'harbour-seal':[['sweep-a',-.88,.65,.05],['sweep-b',-.88,.65,.55],['glide',-.88,.65,4.1]],
}

// Exercise the actual instanced shaders as well as the articulated specimens.
// The four columns show one and three animals at each resolution.
async function instances(keys){
  const T=await import('three')
  const {makeAnimalMotion,makeAnimalGroup,makeFishSchool}=await import('./src/index.js')
  const {renderer,ensure,models}=window.study.study
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1.6,.0001,200)
  if(renderer.isWebGPURenderer)camera.coordinateSystem=T.WebGPUCoordinateSystem
  const light=new T.DirectionalLight(0xfff1dd,3.8)
  light.position.set(.84,1.7,1.5)
  scene.add(light,new T.HemisphereLight(0xe4f6ff,0x848582,1.85))
  scene.background=new T.Color(0x133549)
  renderer.shadowMap.enabled=false
  const sheet=document.createElement('canvas'),ctx=sheet.getContext('2d')
  sheet.width=1600;sheet.height=keys.length*250
  const results=[],pause=()=>new Promise(resolve=>setTimeout(resolve,34))
  function draw(){
    renderer.info.reset()
    renderer.render(scene,camera)
    const r=renderer.info.render
    return {calls:r.drawCalls??r.calls,triangles:r.triangles}
  }
  const empty=draw()
  function check(key,stats){
    const r=draw()
    if(r.calls-empty.calls!==stats.calls||r.triangles-empty.triangles!==stats.triangles)
      throw Error('Draw mismatch '+JSON.stringify({key,r,stats,empty}))
  }
  for(const [row,key] of keys.entries()){
    await ensure(key)
    const model=models.get(key),L=model.span
    const sample=makeAnimalMotion({model})
    const view={eye:camera.position,nearSpans:Infinity,visible:()=>true}
    const group=makeAnimalGroup(scene,model,3,{instanced:true})
    const elevate=key==='common-starfish'?1.21:key==='common-stingray'?.86:key==='shore-crab'?.61:.24
    const az=key==='shore-crab'?1.19:.34
    const across=new T.Vector3(Math.cos(az),0,-Math.sin(az))
    camera.near=L*.03
    camera.far=L*40
    camera.updateProjectionMatrix()
    for(const [col,count] of [1,3,1,3,0,1].entries()){
      view.nearSpans=col===2||col===3?0:Infinity
      camera.position.set(Math.sin(az)*Math.cos(elevate),Math.sin(elevate),Math.cos(az)*Math.cos(elevate))
        .multiplyScalar(L*(count===3?3.77:key==='moon-jellyfish'||key==='common-starfish'?2.17:1.55))
      camera.lookAt(0,0,0)
      group.reset(view)
      for(let j=0;j<count;j++){
        const p=sample({seconds:.17+.23*j+.41*col})
        p.position.copy(across).multiplyScalar((j-(count-1)/2)*1.05*L)
        p.forward.set(1,0,0);p.up.set(0,1,0)
        group.place(p)
      }
      const stats=group.finish()
      await pause()
      check(key,stats)
      if(col<4)ctx.drawImage(renderer.domElement,col*400,row*250,400,250)
      if(stats.visible!==count||stats.calls!==Number(count>0))throw Error('Missing instances for '+key)
    }
    group.dispose()
  }
  const counts=[500,2000,5000]
  const gl=renderer.isWebGPURenderer?null:renderer.getContext()
  const ext=gl?.getExtension('EXT_disjoint_timer_query_webgl2')
  const timer=gl?ext?'EXT_disjoint_timer_query_webgl2':null:renderer.backend.trackTimestamp?'timestamp-query':null
  // Measure the whole isolated pass, including the clear and output transform.
  // Keep the apparent fish size and frame rate fixed between populations.
  async function measure(school,stats){
    if(!timer)return null
    const times=[]
    for(let i=-6;i<24;i++){
      await pause()
      school.step(school.tick)
      school.submit()
      const query=ext&&i>=0?gl.createQuery():null
      if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
      check(school.model.key,stats)
      let ms
      if(query){
        gl.endQuery(ext.TIME_ELAPSED_EXT)
        let n=0
        while(!gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)&&++n<40)await pause()
        if(n<40&&!gl.getParameter(ext.GPU_DISJOINT_EXT))ms=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6
        gl.deleteQuery(query)
      }else if(!gl)ms=await renderer.resolveTimestampsAsync('render')
      if(i>=0&&Number.isFinite(ms)&&ms>0)times.push(ms)
    }
    if(!times.length)return null
    times.sort((a,b)=>a-b)
    return {timer,n:times.length,p50:times[Math.floor(.5*times.length)],p95:times[Math.floor(.95*times.length)]}
  }
  camera.near=.04;camera.far=240;camera.updateProjectionMatrix()
  await ensure('atlantic-herring')
  for(const key of ['atlantic-herring','atlantic-mackerel'])for(const count of counts){
    const model=models.get(key).distant
    const school=makeFishSchool(scene,model,{count,seed:73,
      bounds:{minX:-20,maxX:20,minY:-12,maxY:0,minZ:-12,maxZ:12}})
    school.step(.2)
    camera.position.copy(school.center).addScaledVector(light.position,model.span*46)
    camera.lookAt(school.center)
    const stats=school.submit()
    await pause()
    check(key,stats)
    if(stats.visible!==count||stats.calls!==1)throw Error('School count mismatch for '+key)
    results.push({key,count,...stats,gpuMs:await measure(school,stats)})
    school.dispose()
  }
  return {sheet:sheet.toDataURL(),results}
}

await withBrowser(async(browser,url)=>{
  for(const backend of ['gl','gpu']){
    const {page,errors,warnings}=await openStudy(browser,url,backend,'bench&clean&fps=30&studio=1&species=atlantic-herring&t=6.3',1440,900)
    try{
      const device=await page.evaluate(()=>{
        const {renderer}=window.study.study
        if(renderer.isWebGPURenderer){
          const a=renderer.backend.device.adapterInfo
          if(!renderer.backend.isWebGPUBackend||a?.isFallbackAdapter)throw Error('Native WebGPU required')
          return [a?.vendor,a?.architecture,a?.description].join(' ')
        }
        const gl=renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
        return gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
      })
      assert.doesNotMatch(device,/swiftshader|llvmpipe|software rasterizer/i)
      const initial=await pose(page,{activity:'school'},6.3)
      assert.equal(initial.perSpecies['atlantic-cod'],1)
      const captures=[]
      for(const key of subjects){
        const activity=key==='atlantic-herring'||key==='atlantic-mackerel'?'single':''
        for(const [side,yaw,elevation,t] of [...sides,...(strokes[key]??[])]){
          const name='sea-'+backend+'-'+key+'-'+side
          const info=await pose(page,{species:key,activity,camera:'macro',detail:'standard',zoom:1,yaw,elevation,
            studio:true,visible:true,biome:''},t)
          assert.equal(info.subject,key)
          assert.equal(info.visible,1,key)
          assert.equal(info.calls,1,key)
          await shot(page,name)
          captures.push({name,seconds:t,triangles:info.triangles,calls:info.calls})
        }
      }
      for(const key of ['atlantic-herring','atlantic-mackerel'])for(const t of [1,6.3,7.6,15]){
        const info=await pose(page,{species:key,activity:'school',studio:false,detail:'auto',yaw:0,
          elevation:t===7.6?.88:0,zoom:1},t)
        assert.ok(info.perSpecies[key]>400,key)
        if(t===6.3)assert.equal(info.perSpecies['atlantic-cod'],1)
        const name='sea-'+backend+'-'+key+'-school-'+Math.round(10*t)
        await shot(page,name)
        captures.push({name,seconds:t,triangles:info.triangles,calls:info.calls,visible:info.visible})
      }
      // Stop the crossing before using the same renderer for the isolated batches.
      await pose(page,{species:'brown-trout',activity:'',studio:true},2.68)
      const {sheet,results}=await page.evaluate(instances,subjects)
      const prefix=join(output,'sea-'+backend)
      await writeFile(prefix+'-instances.png',Buffer.from(sheet.split(',')[1],'base64'))
      await writeFile(prefix+'.json',JSON.stringify({device,captures,results,warnings,errors},null,2))
      assert.deepEqual(errors,[])
      console.log(backend,device,captures.length,'views and',results.length,'school sizes in',output)
      for(const row of results)console.log(row.key,row.count,'draws',row.calls,'triangles',row.triangles,
        'GPU ms p50 / p95',row.gpuMs?[row.gpuMs.p50,row.gpuMs.p95].join(' / '):'unavailable')
    }finally{await page.close()}
  }
})
