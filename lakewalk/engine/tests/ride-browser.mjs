import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({downloadsPath:process.env.TMPDIR,executablePath:process.env.CHROME,args:['--no-sandbox','--enable-gpu','--enable-features=Vulkan,WebGPUService','--use-angle=swiftshader','--use-vulkan=swiftshader','--disable-vulkan-surface','--enable-unsafe-swiftshader','--enable-unsafe-webgpu','--disable-dev-shm-usage','--ignore-gpu-blocklist']})
try{
  for(const backend of ['webgpu','webgl2']){
    const p=await b.newPage({viewport:{width:393,height:682},hasTouch:true,isMobile:true,acceptDownloads:true,deviceScaleFactor:1})
    const errors=[]
    p.setDefaultTimeout(250000)
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,260))}})
    await p.goto(process.env.URL+'?quality=high&rt=off&stats=1&ride=alumni&scale=1&capture=1&renderer='+backend)
    await p.waitForSelector('#where svg')
    await p.click('#play')
    await p.waitForSelector('#hud:visible')
    const card=p.locator('#ride-result')
    await card.waitFor()
    console.log(await card.innerText())
    const save=card.getByText('Save JSON')
    const result=await save.evaluate(async a=>(await fetch(a.href)).json())
    assert.match(await save.getAttribute('download'),/\.json$/)
    const wait=p.waitForEvent('download')
    await save.click()
    const dl=await wait
    assert.equal(await dl.failure(),null)
    console.log('Download',dl.suggestedFilename(),'OK')
    assert.equal(result.backend,backend)
    assert(result.issues.includes('software'))
    assert(!result.issues.includes('interrupted'))
    assert.deepEqual(result.canvas,[393,682])
    assert.deepEqual(result.canvas,result.scene)
    assert(result.frames.length>0&&result.frames.at(-1).t>=15000)
    assert.equal(result.frames.length,result.all.count)
    assert.deepEqual(errors,[])
    await p.close()
  }
}finally{await b.close()}
