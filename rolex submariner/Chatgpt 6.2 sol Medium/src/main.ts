import * as T from 'three';
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/bodoni-moda/wght.css';
import './style.css';
import {chapters,chapterStops,clamp,mix,smooth,state,viewSegment} from './timeline';
import {createMaterials,softboxes} from './materials';
import {studioBackdrop,atmosphereUniforms,contactShadow} from './studio';
import {buildWatch,dateStep} from './watch';
import {buildMovement} from './movement';
import {buildWater} from './water';

const $=<Element extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id)! as Element;
const stage=document.querySelector<HTMLElement>('.stage')!;
const masthead=document.querySelector<HTMLElement>('.masthead')!;
const space=$('scroll-space'), viewport=$('viewport'), menu=$('chapter-menu'), toggle=$<HTMLButtonElement>('chapters-toggle');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const navigation:HTMLButtonElement[]=[];
let current=-1, seeking:number|undefined, fixedTime=9, cleanPlate=false;
let last=performance.now(), tick=0, start=performance.now(), openingSeen=false;
let width=1,height=1,dpr=1,baseRatio=1,slowFrames=0, frameMs=16.7, renderedFrame=0;
let runtime:ReturnType<typeof setupScene>|undefined;
let progress=0, seekDirty=true;

function go(index:number){
  if(index<0||index>=chapters.length)return;
  history.replaceState(null,'',index===0?'#arrival':'#'+chapters[index].menu.toLowerCase().replaceAll(' ','-'));
  if(reduced.matches||!runtime){seeking=chapterStops[index];seekDirty=true;window.scrollTo({top:0,behavior:'instant'});}
  else window.scrollTo({top:chapterStops[index]*space.offsetHeight,behavior:'smooth'});
  menu.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.querySelector('span')!.textContent='+';
}
chapters.forEach((chapter,index)=>{
  const item=document.createElement('button');item.type='button';item.textContent=chapter.menu;
  const number=document.createElement('small');number.textContent=String(index+1).padStart(2,'0');item.append(number);
  item.addEventListener('click',()=>{go(index);toggle.focus()});menu.append(item);navigation.push(item);
});
toggle.addEventListener('click',()=>{
  menu.hidden=!menu.hidden;toggle.setAttribute('aria-expanded',String(!menu.hidden));
  toggle.querySelector('span')!.textContent=menu.hidden?'+':'−';
  if(!menu.hidden)navigation[Math.max(0,current)].focus();
});
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){menu.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.querySelector('span')!.textContent='+';toggle.focus();}});
$('advance').addEventListener('click',()=>go((current+1)%chapters.length));
document.querySelector('.brand')!.addEventListener('click',event=>{event.preventDefault();go(0)});

const copy=$('title').parentElement!;
function narrative(index:number){
  if(current===index)return;
  current=index;stage.dataset.phase=String(index);
  const chapter=chapters[index];
  $('title').textContent=chapter.title;
  $('eyebrow').textContent=chapter.eyebrow;
  $('description').textContent=chapter.copy;
  $('current').textContent=String(index+1).padStart(2,'0');
  $('current-label').textContent=chapter.menu;
  const mode=index===10?'Back to top ':index===0?'Scroll to explore ':'Next chapter ';
  $('advance').firstChild!.textContent=mode;
  $('advance').querySelector('span')!.textContent=index===10?'↑':'↓';
  navigation.forEach((el,i)=>i===index?el.setAttribute('aria-current','step'):el.removeAttribute('aria-current'));
  copy.classList.remove('change');requestAnimationFrame(()=>copy.classList.add('change'));
}

function textChapters(){
  if(document.querySelector('.readable-chapters'))return;
  const container=document.createElement('section');container.className='readable-chapters';container.setAttribute('aria-label','Read the chapters');
  for(const phase of chapters){
    const article=document.createElement('article'),heading=document.createElement('h2'),p=document.createElement('p');
    heading.textContent=phase.title;p.textContent=phase.copy;article.append(heading,p);container.append(article);
  }
  $('film').append(container);
}
function fallback(){
  const poster=$('fallback');poster.hidden=false;
  let note=poster.querySelector('p');
  if(!note){
    const image=document.createElement('img');image.src=new URL('./fallback.webp',document.baseURI).href;image.alt='A still of the Submariner study rendered from its three-dimensional model';
    image.addEventListener('error',()=>image.remove());
    note=document.createElement('p');note.textContent='Still view · Live 3D requires WebGL 2';poster.append(image,note);
  }
  viewport.hidden=true;stage.dataset.ready='true';space.hidden=true;textChapters();
  $('engineering-labels').hidden=true;$('engineering-lines').hidden=true;
  seeking=chapterStops[Math.max(0,current)];
}

const svg=$('engineering-lines'), annotations=$('engineering-labels');
const ns='http://www.w3.org/2000/svg';
type Marker={object:T.Object3D;offset:T.Vector3;card:HTMLElement;line:SVGPathElement;dot:SVGCircleElement;side:number};
function markers(parts:[T.Object3D,string,T.Vector3,number][]):Marker[]{
  return parts.map(([object,name,offset,side])=>{
    const card=document.createElement('span');card.className='tech-label';card.textContent=name;annotations.append(card);
    const line=document.createElementNS(ns,'path'),dot=document.createElementNS(ns,'circle');dot.setAttribute('r','3');svg.append(line,dot);
    return {object,offset,card,line,dot,side};
  });
}

function setupScene(){
  const renderer=new T.WebGLRenderer({alpha:false,antialias:true,powerPreference:'high-performance'});
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.transmissionResolutionScale=.65;
  viewport.append(renderer.domElement);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.08,100);
  const background=studioBackdrop();scene.add(background);
  const environment=softboxes(renderer);scene.environment=environment.texture;
  const key=new T.DirectionalLight(0xfff5e9,2.25),rim=new T.DirectionalLight(0xc5e5ff,1.82);
  const fill=new T.HemisphereLight(0xcce1f8,0x61778b,1.10);
  scene.add(key,rim,fill);
  const shadow=contactShadow();scene.add(shadow);
  const materials=createMaterials(),watch=buildWatch(materials),movement=buildMovement(),water=buildWater(scene);
  watch.root.add(movement.root);scene.add(watch.root);
  const unique=new Set<T.Material>();
  watch.root.traverse(object=>{if(object instanceof T.Mesh){
    for(const material of Array.isArray(object.material)?object.material:[object.material])unique.add(material);
  }});
  for(const material of unique)if(material instanceof T.MeshStandardMaterial)water.condition(material);

  const split:[T.Object3D,number,number][]=[
    [watch.crystal,4.55,.20],[watch.bezel,3.36,.10],[watch.hands,2.38,.08],[watch.dial,1.81,.0],
    [watch.date,1.26,.0],[watch.seals,.98,-.86],[watch.caseback,-.65,-3.94],
    [movement.calendar,.86,0],[movement.mainplate,.40,-.34],[movement.bridges,.21,-1.85],
    [movement.jewels,.21,-1.85],[movement.fasteners,.21,-1.85],[movement.rotor,-.42,-2.85],
    [movement.gears,.13,-1.32],[movement.balance,.13,-1.32],[movement.escapement,.13,-1.32],[movement.barrel,.13,-1.32]
  ];
  const home=split.map(([part])=>part.position.clone());
  const annotationsFront=markers([
    [watch.crystal,'Sapphire crystal',new T.Vector3(0,.57,0),0],
    [watch.dial,'Sunray dial',new T.Vector3(0,-.49,0),1],
    [movement.calendar,'Calendar works',new T.Vector3(.32,.42,0),0],
    [watch.bezel,'Cerachrom bezel',new T.Vector3(.07,-.88,0),1]
  ]);
  const annotationsRear=markers([
    [watch.caseback,'Screw-down caseback',new T.Vector3(0,.60,0),0],
    [movement.rotor,'Perpetual rotor',new T.Vector3(.10,-.51,0),1],
    [movement.bridges,'Movement bridges',new T.Vector3(0,.49,0),0],
    [movement.balance,'Balance assembly',new T.Vector3(-.42,-.37,0),1]
  ]);
  renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();runtime=undefined;fallback()});
  const stemHome=watch.stem.position.x, crownHome=watch.crown.position.x;
  const pivotQ=new T.Quaternion(),aQ=pivotQ.clone(),bQ=pivotQ.clone();
  const euler=new T.Euler(0,0,0,'ZYX');
  const target=new T.Vector3(),pointer=new T.Vector3(),col=new T.Color(),plateWhite=new T.Color(0xffffff);
  const stateColors={
    paper:new T.Color('#F7F8FA'),ice:new T.Color('#D6E5EF'),white:new T.Color('#FFFFFF'),
    navy:new T.Color('#081C30'),blue:new T.Color('#102B46'),mid:new T.Color('#101820'),black:new T.Color('#02060A'),
    surface:new T.Color('#DAE8F2'),lagoon:new T.Color('#0B4770'),
    ocean:new T.Color('#07518A'),depths:new T.Color('#031B2C')
  };
  let lastState=state(0,0);

  function lights(p:number,time:number,s:ReturnType<typeof state>){
    const toNavy=smooth(.055,.14,p)*(1-smooth(.330,.365,p));
    const technical=smooth(.325,.360,p)*(1-smooth(.59,.61,p));
    const stageWater=smooth(.765,.8,p);
    const deep=smooth(.828,.9,p);
    const c=stateColors,u=atmosphereUniforms;
    u.top.value.copy(c.paper).lerp(c.blue,toNavy).lerp(c.white,technical);
    u.bottom.value.copy(c.ice).lerp(c.navy,toNavy).lerp(c.white,technical);
    u.light.value.copy(plateWhite).lerp(c.blue,toNavy).lerp(c.white,technical);
    u.top.value.lerp(col.copy(c.mid).lerp(c.black,s.dark),s.dark);
    u.bottom.value.lerp(c.black,s.dark);
    u.light.value.lerp(c.navy,s.dark);
    u.top.value.lerp(c.surface,stageWater).lerp(c.ocean,deep);
    u.bottom.value.lerp(c.lagoon,stageWater*.32).lerp(c.depths,deep);
    u.light.value.lerp(c.ocean,deep*.88);
    u.glow.value=.75-.3*s.dark;u.water.value=deep;u.pattern.value=(1-.94*s.dark)*(.05+.61*deep);u.time.value=time;
    scene.environmentIntensity=1.12-.94*s.dark+.03*deep;
    scene.environmentRotation.y=p*1.83+.24*Math.sin(p*8);
    key.position.set(-3+5*Math.sin(p*7),4.2,5.4);
    rim.position.set(4.5,2.5,-4+2.7*Math.sin(p*6));
    key.intensity=2.25*(1-.94*s.dark)*(1-.51*deep);
    rim.intensity=1.6*(1-.71*s.dark)+1.3*deep;
    fill.intensity=1.1*(1-.88*s.dark);
    materials.lume.emissiveIntensity=s.dark*1.84+deep*.035;
    shadow.visible=p<.103&&!cleanPlate;
    shadow.material.opacity=(1-smooth(.055,.101,p))*.47;
    const night=(p>.106&&p<.341)||s.dark>.59||p>.852;
    stage.classList.toggle('on-dark',night);masthead.classList.toggle('on-dark',night);
  }

  function overlays(front:number,rear:number,show:boolean){
    for(const [list,weight] of [[annotationsFront,front],[annotationsRear,rear]] as const){
      for(const [i,part] of list.entries()){
        const opacity=show?smooth(.50+i*.055,.79+i*.04,weight):0;
        const hidden=opacity<.005;
        part.card.hidden=hidden;
        part.line.style.display=part.dot.style.display=hidden?'none':'';
        if(hidden)continue;
        part.card.style.opacity=part.line.style.opacity=part.dot.style.opacity=String(opacity);
        pointer.copy(part.offset);part.object.localToWorld(pointer).project(camera);
        const x=clamp(pointer.x*.5+.5)*width,y=clamp(.5-pointer.y*.5)*height;
        const cx=width<670
          ? Math.min(width-126, 18+Math.floor(i/2)*width*.52)
          : Math.max(18,Math.min(width-156,x+(i%2===0?-53:12)));
        const cy=height*(part.side===0?(width<670?.322:.298):(width<670?.80:.78));
        part.card.style.transform='translate('+cx+'px,'+cy+'px)';
        const ex=cx+32,ey=cy+(part.side===0?19:0);
        part.line.setAttribute('d',`M ${x} ${y} L ${x} ${ey+(y-ey)*.31} L ${ex} ${ey}`);
        part.dot.setAttribute('cx',String(x));part.dot.setAttribute('cy',String(y));
      }
    }
  }

  function render(p:number,time:number,arrival:number){
    const s=state(p,time);
    lastState=s;
    const portrait=width/height<.78;
    const {a,b,t}=viewSegment(p);
    aQ.setFromEuler(euler.set(a[2],a[1],a[3]));
    bQ.setFromEuler(euler.set(b[2],b[1],b[3]));
    pivotQ.copy(aQ).slerp(bQ,t);
    watch.root.quaternion.copy(pivotQ);
    watch.root.position.set(0,s.rootY-(1-arrival)*3.4,0);
    watch.root.visible=!cleanPlate;
    const distance=mix(a[4],b[4],t);
    const framing=portrait
      ? 1+(.99-width/height)*(.72+.78*(1-smooth(.055,.12,p))+.4*Math.max(s.front,s.rear))
      : 1+Math.max(0,1.37-width/height)*.35;
    target.set(mix(a[5],b[5],t),mix(a[6],b[6],t),mix(a[7],b[7],t)).applyQuaternion(pivotQ);
    target.y+=s.rootY;
    camera.position.copy(target).add(pointer.set(0, .26*(1-smooth(.78,.82,p)), distance*framing));
    camera.lookAt(target);
    const vertical=mix(.133,.028,smooth(.04,.10,p))-.052*smooth(.75,.793,p)*(1-smooth(.80,.828,p))+.06*Number(portrait)*(1-smooth(.74,.77,p));
    const macroOffset=.22-.083*smooth(.172,.22,p)+.016*smooth(.28,.321,p);
    const macroShift=macroOffset*smooth(.070,.115,p)*(1-smooth(.33,.365,p));
    const leading=(.075*(1-smooth(.048,.107,p))+macroShift+.11*smooth(.73,.79,p))*(portrait?0:1);
    camera.setViewOffset(width,height,-width*leading,height*vertical,width,height);
    camera.updateMatrixWorld();
    const spread=portrait?.75:1;
    split.forEach(([part,f,r],i)=>{
      const ft=f>=0?s.front**(1+.055*f):s.front;
      part.position.copy(home[i]);part.position.z+=(f*ft+r*s.rear)*spread;
    });
    watch.hour.rotation.z=s.hourRotation;
    watch.minute.rotation.z=s.minuteRotation;
    watch.second.rotation.z=s.secondsRotation;
    watch.date.rotation.z=-dateStep*s.dateStep;
    watch.bezel.rotation.z=s.bezelSteps*Math.PI/60;
    watch.crown.position.x=crownHome+s.crownOut;watch.crown.rotation.x=s.crownRotation;
    watch.stem.position.x=stemHome+s.crownOut*.72;
    movement.tick(time,s.front<.02&&s.rear<.04&&!s.hacked);
    movement.root.visible=Math.max(s.front,s.rear)>.004;
    lights(p,time,s);
    water.update({progress:p,time,level:s.waterLevel,wet:s.wet,impact:s.impact,depth:s.depth},camera);
    watch.root.updateMatrixWorld(true);
    overlays(s.front,s.rear,!cleanPlate);
    renderer.render(scene,camera);
    renderedFrame++;
    if(renderedFrame>1&&stage.dataset.ready!=='true')stage.dataset.ready='true';
  }
  function resize(){
    renderer.setPixelRatio(dpr);renderer.setSize(width,height,false);
    renderer.transmissionResolutionScale=width<700?.52:.65;
    camera.aspect=width/height;camera.updateProjectionMatrix();
  }
  function inspect(){
    return {
      ...lastState,
      cameraPosition:camera.position.toArray(),cameraQuaternion:camera.quaternion.toArray(),cameraTarget:target.toArray(),cameraFov:camera.fov,
      watchPosition:watch.root.position.toArray(),watchQuaternion:watch.root.quaternion.toArray(),
      mechanicalState:lastState.mode,
      componentTransforms:Object.fromEntries([...split.map(([node])=>node),watch.crown,watch.stem,watch.hour,watch.minute,watch.second].map(part=>
        [part.name||part.uuid,{position:part.position.toArray(),quaternion:part.quaternion.toArray(),scale:part.scale.toArray()}])),
      lightingState:{key:key.intensity,rim:rim.intensity,lume:materials.lume.emissiveIntensity},
      environmentState:{top:atmosphereUniforms.top.value.getHexString(),bottom:atmosphereUniforms.bottom.value.getHexString()},
      waterState:{wet:lastState.wet,impact:lastState.impact,depth:lastState.depth,level:lastState.waterLevel},
      typographyState:{title:$('title').textContent,phase:current},
      stats:{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,frameMs,dpr,renderedFrame}
    };
  }
  return {render,resize,inspect};
}

function resize(){
  width=Math.max(1,stage.clientWidth);height=Math.max(1,stage.clientHeight);
  baseRatio=Math.max(.7,Math.min(devicePixelRatio,width<720?1.22:1.6,Math.sqrt(2200000/(width*height))));
  dpr=baseRatio;seekDirty=true;runtime?.resize();
}
function frame(now:number){
  requestAnimationFrame(frame);
  const elapsed=Math.min(80,now-last||16.7);last=now;
  frameMs=mix(frameMs,elapsed,.045);
  if(document.hidden)return;
  tick+=elapsed/1000;
  const raw=seeking??clamp(window.scrollY/Math.max(1,space.offsetHeight));
  progress=seeking!==undefined||reduced.matches?raw:mix(progress,raw,1-Math.exp(-elapsed*.014));
  if(Math.abs(progress-raw)<.0002)progress=raw;
  const p=progress;
  narrative(chapters.findLastIndex(c=>p>=c.start));
  stage.style.setProperty('--p',String(p));
  document.querySelector('.progress')!.setAttribute('aria-valuenow',String(Math.round(p*100)));
  if(!runtime)return;
  if(seeking===undefined&&!reduced.matches&&renderedFrame>10){
    slowFrames=frameMs>31?slowFrames+1:Math.max(0,slowFrames-2);
    if(slowFrames>42&&dpr>.73){
      dpr=Math.max(.7,dpr*.85);runtime.resize();slowFrames=0;frameMs=20;
    }
  }
  if(p>.014||now-start>1500)openingSeen=true;
  const arrival=seeking!==undefined||openingSeen||reduced.matches?1:smooth(0,1500,now-start);
  if(seeking!==undefined&&!seekDirty&&renderedFrame>1)return;
  runtime.render(p,seeking===undefined?(reduced.matches?fixedTime:tick):fixedTime,arrival);
  seekDirty=false;
}
try{runtime=setupScene();}catch(error){console.info('The WebGL preview could not initialize.',error);fallback()}
if(reduced.matches){seeking=chapterStops[0];textChapters();}
reduced.addEventListener('change',()=>location.reload());
window.addEventListener('resize',resize,{passive:true});
resize();start=performance.now();requestAnimationFrame(frame);
const initial=chapters.findIndex(c=>'#'+c.menu.toLowerCase().replaceAll(' ','-')===location.hash);
if(initial>0)setTimeout(()=>go(initial),50);
if(import.meta.env.DEV){
  const debug={seek(p:number,seconds=9){seeking=clamp(p);fixedTime=seconds;seekDirty=true;},inspect:()=>runtime?.inspect(),clear(){seeking=undefined;},plate(active:boolean){
    cleanPlate=active;seekDirty=true; masthead.hidden=active;copy.hidden=active;document.querySelector<HTMLElement>('.rail')!.hidden=active;
  }};
  Object.assign(window,{__submarine:debug});
}
