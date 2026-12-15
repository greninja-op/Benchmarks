import * as T from 'three'

export type Materials = ReturnType<typeof materials>
export function materials(){
 const metal=(color:number,roughness:number,metalness=1)=>new T.MeshStandardMaterial({color,roughness,metalness})
 const brushed=metal(0xd0d3d7,.32)
 brushed.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   float grain=fract(sin(dot(floor(vViewPosition.xz*vec2(83.,.9)),vec2(41.1,7.9)))*172.73);
   roughnessFactor+=.09*(grain-.5);`)
 }
 return {gold:metal(0xffcf82,.185),brushed,steel:metal(0xd7dbe1,.155),silver:metal(0xe4e6eb,.25),blue:metal(0x073d84,.205,.43),dark:metal(0x22272c,.34,.7),rubber:metal(0x11141b,.54,0),ink:metal(0xfff9e7,.49,0),lume:metal(0xf3f7ec,.36,.08)}
}

// Equirectangular light tent. Unequal strip widths give polished edges a readable horizon.
export function studio(renderer:T.WebGLRenderer){
 const w=1024,h=512
 const data=new Float32Array(w*h*4)
 const cards=[[.03,.51,.025,.33,3],[.21,.43,.11,.24,1.7],[.39,.54,.032,.36,4],[.57,.6,.12,.28,2.2],[.77,.45,.042,.33,5],[.92,.49,.045,.3,2]]
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const x=i/w,y=j/h
  let v=.009+.052*y+.14*Math.max(0,1-Math.abs(y-.18)*7)
  for(const [u,b,a,d,p] of cards){
   const dx=Math.abs(x-u)/a,dy=Math.abs(y-b)/d
   v+=p*Math.max(0,Math.min(1,(1-Math.max(dx,dy))*24))*(1-.91*dx)
  }
  data.set([v*.97,v,v*1.06,1],(j*w+i)*4)
 }
 const tex=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType)
 tex.mapping=T.EquirectangularReflectionMapping
 tex.needsUpdate=true
 const gen=new T.PMREMGenerator(renderer)
 const env=gen.fromEquirectangular(tex)
 gen.dispose();tex.dispose()
 return env.texture
}
