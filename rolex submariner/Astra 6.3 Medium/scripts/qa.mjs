// Playwright captures the composited page, including the live HTML layer.
import { chromium } from 'playwright'
import { existsSync, mkdirSync, writeFileSync, copyFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { createServer } from 'vite'
import { isDeepStrictEqual } from 'node:util'

const mode = process.argv[2] || 'full'
const port = Number(process.env.QA_PORT || 5173)
const url = process.env.QA_URL || 'http://localhost:'+port
const milestones = [0,3,6,10,12,14,16,18,21,23,26,28,30,32,34,36,39,42,46,49,52,55,58,59,63,67,70,72,75,77,80,82,84,87,90,93,95,97,99,100]
const mids = milestones.slice(1).map((end,i) => (end+milestones[i])/2)
const all = [...new Set([...milestones,...mids,20,40,50,60,13.9,15.9,27,57,85])].sort((a,b)=>a-b)
const hero = [6,14,26,32,46,52,70,80,84,93,100]
const quick = [...hero,10,12,16,21,28,39,55,58,63,82,87]
const views = {desktop:[1920,1080,1],mobile:[540,960,2],tablet:[820,1180,1],ultrawide:[2560,1080,1],inspect:[960,540,1]}
const failures = []
const output = (path,data) => {
  mkdirSync(path.slice(0,path.lastIndexOf('/')), {recursive:true})
  writeFileSync(path,data)
}
const json = (path,data) => output(path,JSON.stringify(data,null,2))
const pad = n => String(n).padStart(2,'0')
const frameName = p => {
  const phase = p===80 ? 8 : [10,18,30,36,49,59,72,80,87,95].filter(start=>p>=start).length+1
  const percent = String(Math.floor(p)).padStart(3,'0') + (Number.isInteger(p)?'':'_'+String(p).split('.')[1])
  return {phase, pdfPage:phase+2, frameId:'phase-'+pad(phase)+'-p'+percent}
}
const report = (view,error) => {
  console.error(view,error)
  failures.push({view,error:String(error)})
}
let server
if (!await fetch(url).then(r=>r.ok).catch(()=>false)) {
  if (process.env.QA_URL) throw Error('Unreachable QA_URL')
  server = await createServer({server:{port,strictPort:true,hmr:false}})
  await server.listen()
}
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || (existsSync('/usr/lib/chromium/chromium')?'/usr/bin/chromium':undefined),
  args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage','--use-angle=swiftshader']
})
async function openView(view) {
  const [width,height,deviceScaleFactor] = views[view]
  const page = await browser.newPage({viewport:{width,height},deviceScaleFactor,hasTouch:view==='mobile',isMobile:view==='mobile'})
  page.setDefaultTimeout(90000)
  page.on('pageerror',err=>report(view,err))
  page.on('console',msg=>{if (msg.type()==='error') report(view,msg.text())})
  const cdp = await page.context().newCDPSession(page)
  await page.goto(url)
  await page.waitForFunction(()=>window.study?.ready,null,{timeout:90000})
  await page.evaluate(()=>document.fonts.ready.then(()=>true))
  return {page,cdp,width:width*deviceScaleFactor,height:height*deviceScaleFactor}
}
const seek = (page,p) => page.evaluate(value=>window.study.seek(value),p)
async function capture(view,points,revision,plate=false) {
  const {page,cdp,width,height} = await openView(view)
  const frames = []
  if(view==='desktop' && revision==='final') json('qa/reports/transforms.json',await page.evaluate(()=>window.study.manifest))
  const times = []
  let clip
  await page.evaluate(isPlate=>{
    window.study.freeze(12)
    if (isPlate) window.study.plate(true)
  },plate)
  for(const p of points) {
    const start = performance.now()
    const state = await seek(page,p)
    const renderMs = performance.now()-start
    const grab = async () => {
      const result = await cdp.send('Page.captureScreenshot',{format:'webp',quality:91,fromSurface:true,clip})
      return Buffer.from(result.data,'base64')
    }
    let data = await grab()
    // Some headless shell builds return CSS pixels even for a HiDPI surface.
    // Inspect the lossy WebP VP8 header and request an explicit device-scale clip.
    if(!frames.length){
      const dimensions = () => data.toString('ascii',12,16)==='VP8X'
        ? [data.readUIntLE(24,3)+1,data.readUIntLE(27,3)+1]
        : [data.readUInt16LE(26)&0x3fff,data.readUInt16LE(28)&0x3fff]
      const [measured] = dimensions()
      if(measured!==width){
        clip = {x:0,y:0,width:views[view][0],height:views[view][1],scale:width/measured}
        data = await grab()
      }
      if(!isDeepStrictEqual(dimensions(),[width,height]))
        throw Error('Unexpected capture resolution for '+view)
    }
    const intermediate = !milestones.includes(p) && p%10!==0
    let folder = revision==='final' && intermediate ? 'qa/intermediate-frames/'+view : 'qa/screenshots/'+view
    if(plate) folder = 'references/environments'
    if(view==='inspect') folder = '/tmp/inspect'
    const id = frameName(p)
    const path = folder+'/'+id.frameId+'-'+revision+'.webp'
    output(path,data)
    if(revision==='final' && p===6 && ['desktop','mobile'].includes(view)){
      mkdirSync('screenshots',{recursive:true})
      copyFileSync(path,'screenshots/'+(view==='desktop'?'hero':'mobile')+'.webp')
    }
    if(revision==='final' && view==='desktop' && hero.includes(p)){
      mkdirSync('qa/regression-baselines',{recursive:true})
      copyFileSync(path,'qa/regression-baselines/'+id.frameId+'.webp')
    }
    frames.push({...state,...id,path,scrollProgress:p/100,captureResolution:[width,height]})
    times.push({percent:p,renderMs,captureTotalMs:performance.now()-start})
    console.log(path,Math.round(times.at(-1).captureTotalMs)+'ms')
  }
  const stem = view+'-'+revision+'.json'
  if(view!=='inspect'){
    json('qa/reports/'+stem,frames)
    json('qa/performance/'+stem,{renderer:await page.evaluate(()=>window.study.stats()),times})
  }
  await page.close()
}
async function motion() {
  const {page,cdp} = await openView('inspect')
  const dir = mkdtempSync(tmpdir()+'/submariner-motion-')
  const frames = Number(process.env.QA_FRAMES || 241)
  for(let i=0;i<frames;i++){
    const progress = i*100/(frames-1)
    const hacking = Math.min(Math.max(progress-23,0),6.4)
    const clock = (progress-hacking)*(frames-1)/1200
    await page.evaluate(t=>window.study.freeze(t),clock)
    await seek(page,progress)
    const {data} = await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:94})
    writeFileSync(dir+'/'+i+'.jpg',Buffer.from(data,'base64'))
  }
  await page.close()
  mkdirSync('qa/motion-recordings',{recursive:true})
  const result = spawnSync('ffmpeg',['-v','error','-y','-framerate','12','-i',dir+'/%d.jpg','-c:v','libx264','-pix_fmt','yuv420p','-crf','17','-movflags','+faststart','qa/motion-recordings/scrub.mp4'],{stdio:'inherit'})
  if(result.status!==0) throw Error('Could not encode motion sequence')
  rmSync(dir,{recursive:true})
}
async function probe(view) {
  const {page,cdp} = await openView(view)
  const info = {view}
  const scroll = () => page.evaluate(()=>window.scrollY)
  await page.waitForTimeout(1600)
  await page.locator('#menu').focus()
  await page.keyboard.press('Enter')
  info.chapterCount = await page.locator('dialog[open] nav button').count()
  await page.keyboard.press('Escape')
  info.dialogDismissed = !await page.locator('dialog').isVisible()
  await page.evaluate(()=>document.activeElement?.blur())
  info.raf = await page.evaluate(async()=>{
    const times = []
    for(let i=0;i<16;i++) times.push(await new Promise(resolve=>requestAnimationFrame(resolve)))
    return {fps:15000/(times[15]-times[0]),timestamps:times,stats:window.study.stats(),agent:navigator.userAgent}
  })
  await page.keyboard.press('PageDown')
  await page.waitForFunction(()=>scrollY>0,null,{timeout:4000}).catch(()=>{})
  info.keyboardScroll = await scroll()
  if(view==='mobile'){
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:150,y:500}]})
    for(let y=480;y>=250;y-=30) await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:150,y}]})
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    await page.waitForTimeout(700)
    info.touchScroll = await scroll()
    await page.setViewportSize({width:960,height:540})
    await page.waitForTimeout(500)
    info.landscape = await page.evaluate(()=>window.study.stats())
  }
  info.wheelPositions = []
  for(const delta of [50,50,60,4300,-2400]){
    await page.mouse.wheel(0,delta)
    await page.waitForTimeout(250)
    info.wheelPositions.push(await scroll())
  }
  await page.evaluate(()=>scrollTo(0,Math.floor((document.documentElement.scrollHeight-innerHeight)*.48)))
  await page.waitForTimeout(600)
  info.beforeReload = await scroll()
  await page.reload()
  await page.waitForFunction(()=>window.study?.ready)
  await page.waitForTimeout(700)
  info.afterReload = await scroll()
  info.afterReloadStats = await page.evaluate(()=>window.study.stats())
  await page.evaluate(()=>window.study.freeze(12))
  const samples = [14,16,26,28,46,52,58,80,84,93,100]
  const states = new Map()
  info.reverse = []
  for(const p of [...samples,...samples.slice().reverse(),84,14,52,28,80,26,58,46]){
    const state = await seek(page,p)
    if(states.has(p)){
      const before = states.get(p)
      const changed = Object.keys(state).filter(key=>!isDeepStrictEqual(state[key],before[key]))
      info.reverse.push({percent:p,changed})
    } else states.set(p,state)
  }
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.reload()
  await page.waitForTimeout(1700)
  info.reducedMotion = await page.evaluate(()=>({height:document.body.scrollHeight,text:document.body.innerText.slice(0,500)}))
  const glStatus = await page.evaluate(()=>{
    const gl = document.querySelector('canvas')?.getContext('webgl2')
    const extension = gl?.getExtension('WEBGL_lose_context')
    if(!extension) return false
    extension.loseContext()
    return true
  })
  await page.waitForTimeout(450)
  info.contextLoss = {available:glStatus,documentClass:await page.evaluate(()=>document.documentElement.className+' '+document.body.className)}
  json('qa/performance/'+view+'-probe.json',info)
  await page.close()
}
async function fallback() {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*.woff2',route=>route.abort())
  await page.addInitScript(()=>{
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function(kind,...args){
      return kind.startsWith('webgl') ? null : original.call(this,kind,...args)
    }
  })
  await page.goto(url)
  await page.waitForTimeout(800)
  const article = await page.locator('article').boundingBox()
  json('qa/reports/fallback.json',{errors,article,text:await page.locator('article').innerText()})
  await page.close()
}
try {
  if(mode==='full'){
    await Promise.all(['desktop','mobile'].map(view=>capture(view,all,'final')))
    await Promise.all(['tablet','ultrawide'].map(view=>capture(view,hero,'final')))
    await capture('desktop',[6,26,46,70,80,93],'plate',true)
  } else if(mode==='probe'){
    for (const view of ['desktop','mobile']) await probe(view)
    await fallback()
  } else if(mode==='motion') await motion()
  else if(mode==='plates') await capture('desktop',[6,26,46,70,80,93],'plate',true)
  else if(mode==='inspect') await capture('inspect',process.argv.slice(3).map(Number),'inspect')
  else if(['initial','refined'].includes(mode)) await capture('desktop',quick,mode)
  else if(views[mode]) await capture(mode,process.argv.length>3?process.argv.slice(3).map(Number):all,'final')
  else throw Error('Unknown QA mode '+mode)
} finally {
  json('qa/reports/'+mode+'-errors.json',failures)
  await browser.close()
  if(server) await server.close()
}
if(failures.length) process.exitCode = 1
