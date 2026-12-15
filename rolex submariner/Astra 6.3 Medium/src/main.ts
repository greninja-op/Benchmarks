import './style.css'
import * as T from 'three'
import {materials,studio} from './materials'
import {face} from './face'
import {exterior} from './exterior'
import {movement} from './movement'
import {optics} from './optics'
import {ocean} from './ocean'
import {smooth,mechanism,boundaries,stops,phases} from './timeline'

const el=(id:string)=>document.getElementById(id)!
const stage=el('stage'),canvas=document.querySelector('canvas')!,title=document.querySelector('h1')!
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const dialog=document.querySelector('dialog')!
let target=0,p=0,first=true,paused=false,clean=false,annotations=true,time=0
const select=(n:number)=>{
 dialog.close()
 first=false
 target=stops[n]
 if(!reduced)scrollTo(0,target*(document.documentElement.scrollHeight-innerHeight)/100)
}
phases.forEach((name,i)=>{
 const button=document.createElement('button')
 button.textContent=String(i+1).padStart(2,'0')+'　'+name
 button.onclick=()=>select(i)
 document.querySelector('nav')!.append(button)
})
el('menu').onclick=()=>dialog.showModal()
el('close').onclick=()=>dialog.close()
el('scroll').onclick=()=>select(1)
let sound:AudioContext|undefined
el('sound').onclick=async()=>{
 if(!sound){
  sound=new AudioContext()
  const gain=sound.createGain()
  gain.gain.value=.015
  gain.connect(sound.destination)
  for(const freq of [73.42,110,146.83,147.1,220.2]){
   const wave=sound.createOscillator()
   wave.frequency.value=freq
   wave.connect(gain);wave.start()
  }
 }else if(sound.state==='running')await sound.suspend()
 else await sound.resume()
 const on=sound.state==='running'
 el('sound').setAttribute('aria-pressed',String(on))
 el('sound').firstChild!.textContent=on?'Sound on ':'Sound off '
}
function fallback(){
 document.body.classList.add('static')
 canvas.hidden=true
 el('labels').hidden=true
 el('menu').style.visibility='hidden'
 el('chapter').textContent='3D view unavailable'
 title.style.opacity='1'
 stage.style.background='#e2edf3';stage.style.color='#10283b'
}
if(reduced)document.body.classList.add('static')
if(!canvas.getContext('webgl2',{alpha:true,antialias:true}))fallback()
else document.fonts.ready.then(start).catch(e=>{console.error(e);fallback()})

function start(){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
 renderer.setClearColor(0,0)
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(23,1,1,1600)
 scene.environment=studio(renderer)
 const root=new T.Group()
 root.name='WatchRoot'
 scene.add(root)
 const m=materials()
 const {crown}=exterior(root,m)
 const {bezel,dial,hands,hour,minute,seconds,date}=face(root,m)
 const {plate,calendar,train,bridges,rotor,back,gasket}=movement(root,m)
 const {crystal,lens,glass}=optics(root,scene.environment)
 const layers:[T.Group,number,number,number][]=[
 [crystal,108,36,41],[bezel,88,36.5,42],[hands,69,38,44],[dial,57,38.5,44],[date,44,39,45],
 [calendar,33,39.5,45],[plate,22,40,46],[train,12,40,46],[bridges,-10,48,52],[rotor,-21,48,52],[gasket,-32,48,52],[back,-41,48,52]]
 const manifest:unknown[]=[]
 if(import.meta.env.DEV)root.traverse(node=>{
  const row=layers.find(([group])=>group===node)
  const mesh=node as T.Mesh
  manifest.push({name:node.name,parent:node.parent?.name,position:node.position.toArray(),quaternion:node.quaternion.toArray(),scale:node.scale.toArray(),pivot:node.position.toArray(),axis:node===crown?'X':'Z',offset:row?.[1]??0,release:row?.slice(2),material:Object.entries(m).find(([,value])=>value===mesh.material)?.[0]??(mesh.material as T.Material)?.type})
 })
 const sea=ocean(scene)
 const frame=new T.WebGLRenderTarget(1,1,{samples:0})
 frame.texture.colorSpace=T.SRGBColorSpace
 const copy=new T.FramebufferTexture(1,1)
 copy.colorSpace=T.SRGBColorSpace
 const postScene=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2)
 postScene.add(new T.Mesh(new T.PlaneGeometry(2,2),sea.post))
 sea.post.uniforms.frame.value=frame.texture
 lens.material.uniforms.source.value=copy
 const key=new T.DirectionalLight(0xfff8eb,1.7)
 key.position.set(-45,80,60);scene.add(key)
 let quality=2,slow=0
 let w=0,h=0,aspect=1
 function resize(){
  w=stage.clientWidth;h=stage.clientHeight;aspect=w/h
  renderer.setPixelRatio(Math.min(devicePixelRatio,import.meta.env.DEV?2:quality))
  renderer.setSize(w,h,false)
  frame.setSize(canvas.width,canvas.height)
  copy.dispose();copy.image.width=canvas.width;copy.image.height=canvas.height
  lens.material.uniforms.size.value.set(canvas.width,canvas.height)
  camera.aspect=aspect;camera.updateProjectionMatrix()
 }
 resize()
 const labels=Array.from({length:5},()=>{
  const label=document.createElement('span')
  label.append('',document.createElement('i'))
  el('labels').append(label)
  return label
 })
 const mobile=()=>aspect<1
 // Percentage, pitch, yaw, roll, field height, focus point in millimetres.
 function pose(){
  const wide=(width:number,height:number)=>Math.max(height,width/aspect)
  const hero=wide(aspect<.68?43:55,51)
  const fit=wide(101,124)
  const dive=wide(95,148)
  const spread=wide(210,138)
  const keys=[
   [6,-64,0,-90,hero,0,hero*.069,0],
   [10,0,0,0,wide(49,56),0,0,0],[12,3,-7,-7,wide(22,15),10,-1,5],
   [13,0,0,0,wide(17,11),11,0,5],[16.5,0,0,0,wide(17,11),11,0,5],
   [18,5,-35,-12,wide(38,30),9,0,0],[23,4,-54,-10,wide(37,28),12,-4,0],
   [27,4,-52,-10,wide(37,28),12,-4,0],[30,-30,0,14,wide(34,20),-3,13,4],
   [33,-24,0,0,wide(41,25),0,11,4],[36,0,-61,0,fit,19,0,-9],
   [40,0,-62,0,spread,-19,0,8],[46,0,-63,0,spread,-23,0,10],[49,0,-70,0,spread,-23,0,10],
   [52,0,-122,0,spread,-23,0,-13],[55,0,-125,0,spread,-23,0,-13],
   [58,0,-65,0,fit,21,0,-10],[59,0,0,0,wide(52,64),0,0,0],
   [72,0,0,0,wide(52,64),0,0,0],[75,-8,-37,-12,dive,14,0,-10],
   [80,-7,-35,-12,dive,14,-15,-9],[82,-6,-35,-12,dive,14,-14,-9],
   [84,0,-34,-10,dive,14,0,-9],[87,4,-32,-9,dive,13,22,-9],
   [90,5,-28,-12,wide(85,137),mobile()?9:aspect*29,mobile()?-12:0,-7],
   [95,5,-28,-12,wide(85,137),mobile()?9:aspect*29,mobile()?-12:0,-7],
   [99,0,0,0,wide(62,145),0,-8,0],[100,0,0,0,wide(62,145),0,-8,0]]
  let i=1
  while(i<keys.length-1&&keys[i][0]<p)i++
  const a=keys[i-1],b=keys[i],u=smooth(a[0],b[0],p)
  const at=(j:number)=>T.MathUtils.lerp(a[j],b[j],u)
  const q=(v:number[])=>new T.Quaternion().setFromEuler(new T.Euler(...v.slice(1,4).map(T.MathUtils.degToRad) as [number,number,number],'XYZ'))
  root.quaternion.slerpQuaternions(q(a),q(b),u)
  return [at(4),at(5),at(6),at(7)]
 }
 let rise=0
 const focus=new T.Vector3()
 function draw(){
  const s=(a:number,b:number)=>smooth(a,b,p)
  const mech=mechanism(p,time)
  const [height,x,y,z]=pose()
  root.position.y=mech.drop-height*(1-rise)*1.2
  focus.set(x,mech.drop+y,z)
  camera.position.copy(focus);camera.position.z+=height/(2*Math.tan(camera.fov*Math.PI/360))
  camera.updateMatrixWorld()
  crown.position.x=mech.crownX;crown.rotation.x=mech.crownAngle
  date.rotation.z=mech.date*2*Math.PI/31
  hour.rotation.z=-mech.minutes*Math.PI/360
  minute.rotation.z=-mech.minutes*Math.PI/30
  seconds.rotation.z=-mech.seconds*Math.PI/30
  bezel.rotation.z=mech.bezel
  for(const [group,distance,a,b] of layers){
   group.position.z=distance*s(a,b)*(1-s(55+(46-b)*.11,58-(a-36)*.045))
  }
  for(const group of [calendar,plate,train,bridges,rotor])group.visible=p>36&&p<58
  const navy=s(7,11)-s(33,36)
  const white=s(33,36)-s(72,76)
  const dark=mech.night
  const color=new T.Color(0xc4dceb).lerp(new T.Color(0xffffff),white).lerp(new T.Color(0x081c30),navy).lerp(new T.Color(0x02060a),dark)
  const center=new T.Color(0xffffff).lerp(new T.Color(0x204663),navy).lerp(new T.Color(0x02060a),dark)
  stage.style.background='radial-gradient(ellipse at 50% 6%,#'+center.getHexString()+' 5%,#'+color.getHexString()+' 84%)'
  stage.style.color=navy+dark>.73||p>86.9?'#f4f5f2':'#10283b'
  scene.environmentIntensity=(1-.985*dark)*(.56-.13*s(82,89))
  scene.environmentRotation.y=.36+Math.sin(p*.055)*.45
  key.intensity=1.65*(1-dark)
  m.lume.emissive.setHex(0x56cfff).multiplyScalar(mech.lume*.88)
  glass.opacity=.066*(1-dark)
  root.visible=!clean
  root.updateMatrixWorld()
  sea.update(p,time)
  sea.post.uniforms.aspect.value=aspect
  sea.post.uniforms.line.value=.5-focus.y/height+s(86,87)*.67
  const wet=p>75
  const magnify=!clean&&p>7&&p<19
  renderer.setRenderTarget(wet||magnify?frame:null)
  lens.visible=!magnify; lens.material.transparent=true; lens.material.depthWrite=false; lens.material.uniforms.strength.value=magnify?.54*(1-s(16.8,19)):0
  renderer.render(scene,camera)
  if(magnify){
   renderer.copyFramebufferToTexture(copy)
   renderer.autoClear=false
   lens.visible=true
   const pass=new T.Scene()
   const optical=lens.clone()
   optical.matrixAutoUpdate=false;optical.matrix.copy(lens.matrixWorld)
   pass.add(optical)
   renderer.render(pass,camera)
   renderer.autoClear=true
  }
  if(wet||magnify){
   renderer.setRenderTarget(null);renderer.render(postScene,ortho)
  }
  const phase=boundaries.filter(n=>n<=p).length-1
  title.style.opacity=String(rise*(1-s(6.2,7.5))+s(97,99.6))
  title.style.zIndex=p>95?'1':'0'
  document.querySelector('footer')!.style.color=p>76?'#fff':''
  stage.classList.toggle('macro',p>8&&p<35)
  title.style.top=p>95?'80%':mobile()?'21%':'15%'
  title.style.fontSize=p>95?'min(7vw,7vh)':''
  el('chapter').textContent=String(phase+1).padStart(2,'0')+'　/　'+phases[phase]
  el('scroll').style.opacity=String(1-s(6,9))
  el('scroll').style.display=p>9||reduced?'none':'flex'
  el('ref').style.opacity=p>8&&p<35?'0':'1'
  el('depth').style.opacity=String(s(88,90)-s(94,96))
  el('track').style.width=p+'%'
  for(const item of stage.children)if(item!==canvas)(item as HTMLElement).style.visibility=clean?'hidden':''
  const rear=p>50
  const names=rear?['Calendar','Gear train','Bridges','Rotor','Caseback']:['Sapphire','Cerachrom','Hands','Dial','Calendar']
  const anchors=rear?[calendar,train,bridges,rotor,back]:[crystal,bezel,hands,dial,calendar]
  labels.forEach((label,i)=>{
   const a=anchors[i].localToWorld(new T.Vector3(0,i%2?-15:15,0)).project(camera)
   const left=(mobile()?.12:.17)+i*(mobile()?.19:.165)
   const top=i%2?.89:.137
   label.style.opacity=String(annotations?(rear?s(50+i*.2,51+i*.2)-s(55,56):s(40+i*.6,42+i*.6)-s(49,50)):0)
   label.firstChild!.textContent=names[i]
   label.style.left=left*w+'px';label.style.top=top*h+'px'
   const line=label.lastChild as HTMLElement,dx=((a.x+1)/2-left)*w,dy=((1-a.y)/2-top)*h
   line.style.width=Math.hypot(dx,dy)+'px';line.style.transform='rotate('+Math.atan2(dy,dx)+'rad)'
  })
  return {mechanicalState:mech,cameraPosition:camera.position.toArray(),cameraQuaternion:camera.quaternion.toArray(),cameraTarget:focus.toArray(),cameraFov:camera.fov,watchPosition:root.position.toArray(),watchQuaternion:root.quaternion.toArray(),componentTransforms:Object.fromEntries(layers.map(([g],i)=>[g.name||i,g.position.toArray()])),lightingState:scene.environmentIntensity,environmentState:color.getHexString(),waterState:sea.post.uniforms.line.value,typographyState:phases[phase]}
 }
 const scroll=()=>{
  if(!reduced)target=100*scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight)
  if(target>.01)first=false
 }
 addEventListener('scroll',scroll);scroll();p=target
 addEventListener('resize',()=>{resize();scroll();draw()})
 let last=performance.now(),begin=last
 function tick(now:number){
  requestAnimationFrame(tick)
  if(paused)return
  const dt=Math.max(0,(now-last)/1000);last=now
  if(import.meta.env.PROD && dt>.045 && dt<1 && ++slow>=18 && quality>.8){
   slow=0;quality=Math.max(.8,Math.min(quality,devicePixelRatio)*.8);resize()
  }
  if(!reduced&&(p<23||p>=29.4))time+=dt
  if(reduced&&rise===1&&p===target)return
  p=reduced?target:T.MathUtils.lerp(p,target,1-Math.exp(-dt*10))
  if(Math.abs(p-target)<.0001)p=target
  rise=first&&!reduced?1-Math.pow(1-Math.min(1,(now-begin)/1450),3):1
  draw()
 }
 if(import.meta.env.DEV)Object.assign(window,{study:{manifest,ready:true,freeze(t:number){time=t;paused=true},seek(n:number){p=target=n;rise=smooth(0,6,n);return draw()},plate(v:boolean){clean=v},labels(v:boolean){annotations=v},stats:()=>({...renderer.info.render,p,width:w,height:h,clock:time})}})
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();paused=true;fallback()})
 canvas.addEventListener('webglcontextrestored',()=>location.reload())
 requestAnimationFrame(tick)
}
