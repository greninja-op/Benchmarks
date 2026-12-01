import * as THREE from 'three';
import {createWatch} from './watch.js';
import {createWater} from './water.js';
import {sample,ease} from './timeline.js';

const canvas=document.querySelector('#experience');
const fallback=document.querySelector('#webgl-fallback');
let renderer;
try { renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'}); }
catch(e){fallback.hidden=false;document.body.classList.add('no-webgl');console.error('WebGL unavailable:',e)}
if(renderer){
 renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
 const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(34,1,.1,150);const clock=new THREE.Clock();
 const bg=new THREE.Color('#e6eff4');scene.background=bg;
 scene.add(new THREE.HemisphereLight(0xe8f5ff,0x384854,2.0));
 const key=new THREE.DirectionalLight(0xfff7e6,3.4);key.position.set(-4,7,8);scene.add(key);
 const rim=new THREE.DirectionalLight(0xc9e7ff,3);rim.position.set(5,4,-3);scene.add(rim);
 const fill=new THREE.DirectionalLight(0xffffff,1.5);fill.position.set(2,-4,6);scene.add(fill);
 const env=new THREE.Scene();env.background=new THREE.Color('#788594');
 function card(x,y,z,w,h,c){let m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:c,side:THREE.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);env.add(m)}
 card(-5,4,4,3,8,0xffffff);card(5,2,3,2,8,0xffffff);card(0,6,-4,8,3,0xf9f8ed);card(0,-6,3,8,2,0xc6dcf1);
 const pmrem=new THREE.PMREMGenerator(renderer);scene.environment=pmrem.fromScene(env,.04).texture;
 const {root,parts}=createWatch(THREE);scene.add(root);const water=createWater(THREE);scene.add(water.group);
 let target=0, progress=0, elapsed=0, motionStart=performance.now(), reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let forced=null,paused=false,fixedClock=0;const duration=1.4;
 const bgKeys=[[0,'#e5eef3'],[.1,'#102b46'],[.30,'#081c30'],[.37,'#ffffff'],[.59,'#f7f8fa'],[.68,'#02060a'],[.72,'#101820'],[.78,'#dae8f2'],[.84,'#307299'],[.90,'#07518a'],[1,'#031b2c']].map(([p,c])=>[p,new THREE.Color(c)]);
 function colorAt(p){for(let i=1;i<bgKeys.length;i++)if(p<=bgKeys[i][0]){let [a,ca]=bgKeys[i-1],[b,cb]=bgKeys[i];return ca.clone().lerp(cb,ease(a,b,p));}return bgKeys.at(-1)[1]}
 // Direction and scale keyframes apply to the one watch; quaternion interpolation avoids flips.
 const poses=[
 [0,[-1.02,-.25,-1.57],10.4],[.1,[0,.22,0],9.5],[.16,[0,.05,0],4.4],[.22,[0,-.65,0],5.8],[.29,[0,-.45,0],6.2],
 [.33,[.10,.15,0],5.5],[.36,[.05,-.55,0],17],[.46,[.05,-.62,0],18.5],[.52,[.05,-2.5,0],18.5],[.59,[0,-.3,0],17],
 [.63,[0,0,0],16.7],[.72,[0,0,0],16.7],[.78,[0,-.42,0],18.5],[.85,[0,-.42,-.3],18.5],[.93,[0,.25,-.2],17.5],[1,[0,0,0],17.5]];
 const poseKeys=poses.map(([p,e,z])=>({p,q:new THREE.Quaternion().setFromEuler(new THREE.Euler(...e)),z}));
 function poseAt(p){let j=1;while(j<poseKeys.length-1&&p>poseKeys[j].p)j++;const a=poseKeys[j-1],b=poseKeys[j],t=ease(a.p,b.p,p);return {q:a.q.clone().slerp(b.q,t),z:THREE.MathUtils.lerp(a.z,b.z,t)}}
 function resize(){let w=innerWidth,h=innerHeight;renderer.setPixelRatio(Math.min(devicePixelRatio,w<700?1.25:1.7));renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix()};addEventListener('resize',resize);resize();
 addEventListener('scroll',()=>{if(forced===null)target=window.scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight)},{passive:true});target=scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight);
 const chapterEls=[...document.querySelectorAll('.chapter')];let active=-1;
 function updateUI(s){if(active!==s.phaseIndex){active=s.phaseIndex;chapterEls.forEach((el,i)=>el.classList.toggle('is-active',i===active));}document.body.classList.toggle('is-dark',(s.p>.095&&s.p<.35)||(s.p>.635&&s.p<.75)||s.p>.855);let bar=document.querySelector('#progress-fill');if(bar)bar.style.transform=`scaleY(${s.p})`;let value=document.querySelector('#progress-value');if(value)value.textContent=String(Math.round(s.p*100)).padStart(2,'0')+'%';}
 function tick(){requestAnimationFrame(tick);const dt=Math.min(clock.getDelta(),.1);elapsed=paused?fixedClock:elapsed+dt;progress+=( (forced??target)-progress)*(reduced?1:1-Math.exp(-dt*7));const s=sample(progress);const pose=poseAt(progress);root.quaternion.copy(pose.q);
 const mobile=innerWidth<720;camera.position.set(mobile?0:1.05,mobile?.1:.1,pose.z*(mobile?1.25:1));camera.lookAt(0,0,0);
 root.position.set(mobile?0:-.35,0,0);if(progress<.1&&!reduced){let intro=ease(0,duration,(performance.now()-motionStart)/1000);root.position.y-=2.0*(1-intro)}
 // The signed root motion and deterministic water particles can be reversed by scroll.
 if(progress>.8&&progress<.9)root.position.y-=ease(.80,.87,progress)*1.7;if(progress>=.9)root.position.y=-1.7*(1-ease(.9,.98,progress));
 bg.copy(colorAt(progress));key.intensity=3.4*(1-s.lume*.86);fill.intensity=1.5*(1-s.lume*.85);rim.intensity=3*(1-s.lume*.7);renderer.toneMappingExposure=1.18-s.lume*.4;
 water.update(progress,elapsed);updateWatch(parts,s,elapsed);updateUI(s);renderer.render(scene,camera);
 }
 window.__SUBMARINER_DEBUG__=import.meta.env.DEV?{seek(p){forced=Math.max(0,Math.min(1,p));progress=forced},release(){forced=null},freeze(t=0){paused=true;fixedClock=t},play(){paused=false},state(){return {progress,...sample(progress),camera:camera.position.toArray(),rotation:root.quaternion.toArray()}}}:undefined;
 tick();
}
function updateWatch(parts,s,time){
 if(!parts)return;
 const sec=s.setting?0:Math.floor(time*8)/8;
 parts.secondsHand.rotation.z=-sec*Math.PI/30;
 parts.minuteHand.rotation.z=-Math.PI/3-s.settingTurn*1.8;
 parts.hourHand.rotation.z=-Math.PI/3.7-s.settingTurn*1.8/12;
 parts.crown.position.x=parts.crown.userData.assembledPosition.x+s.crown*.28;
 parts.crown.rotation.x=-s.crown*5-s.settingTurn*12;
 parts.bezel.rotation.z=s.bezel;
 parts.dateDisc.rotation.z=-(s.date-28)*Math.PI*2/31;
 parts.lumeMaterial.emissiveIntensity=s.lume*1.5;
 const layers=[parts.crystal,parts.bezel,parts.hands,parts.dial,parts.dateDisc,parts.movement];
 for(let i=0;i<layers.length;i++){const obj=layers[i];obj.position.z=obj.userData.assembledPosition.z+s.explosion*(2.5-i*.42)}
 parts.caseBack.position.z=parts.caseBack.userData.assembledPosition.z-s.explosion*1.6;
 parts.gears.forEach((gear,i)=>{gear.rotation.z=time*(i%2?-.18:.2)*(1-s.explosion)});
}
// Without WebGL, keep the written chapters navigable instead of freezing on the hero.
if(!renderer){
 const chapters=[...document.querySelectorAll('.chapter')];
 const update=()=>{let p=scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight),s=sample(p);chapters.forEach((el,i)=>el.classList.toggle('is-active',i===s.phaseIndex));let bar=document.querySelector('#progress-fill');if(bar)bar.style.transform=`scaleY(${p})`;let val=document.querySelector('#progress-value');if(val)val.textContent=String(Math.round(p*100)).padStart(2,'0')+'%';};
 addEventListener('scroll',update,{passive:true});update();
}
