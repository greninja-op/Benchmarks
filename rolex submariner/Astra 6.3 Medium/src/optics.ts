import * as T from 'three'
export function optics(root:T.Group,env:T.Texture){
 const crystal=new T.Group()
 crystal.name='CrystalAssembly'
 root.add(crystal)
 const glass=new T.MeshStandardMaterial({color:0xb6daf7,metalness:.72,roughness:.085,transparent:true,opacity:.085,depthWrite:false})
 const disc=new T.Mesh(new T.CylinderGeometry(15.66,15.66,1.02,128).rotateX(Math.PI/2),glass)
 disc.name='Sapphire'
 disc.position.z=5.85
 crystal.add(disc)
 const edge=new T.Mesh(new T.TorusGeometry(15.54,.127,10,128),glass.clone())
 edge.material.opacity=.48
 edge.position.z=6.3
 crystal.add(edge)
 const dome=new T.SphereGeometry(1,64,32,0,Math.PI*2,0,Math.PI/2).rotateX(Math.PI/2)
 const lens=new T.Mesh(dome,new T.ShaderMaterial({
  uniforms:{source:{value:null},size:{value:new T.Vector2()},strength:{value:1}},
  vertexShader:`varying vec3 viewN, eye, local;
  void main(){ local=position;viewN=normalMatrix*normal;vec4 v=modelViewMatrix*vec4(position,1.);eye=-v.xyz;gl_Position=projectionMatrix*v;}`,
  fragmentShader:`uniform mat4 projectionMatrix; uniform sampler2D source;uniform vec2 size; uniform float strength;
  varying vec3 viewN,eye,local;
  void main(){
   vec3 n=normalize(viewN), v=normalize(eye);
   vec3 ray=refract(-v,n,1./1.76);
   float f=.076+.924*pow(1.-max(0.,dot(n,v)),5.);
   vec2 uv=gl_FragCoord.xy/size;
   vec2 offset=(ray.xy/max(.46,-ray.z)+v.xy/v.z)*vec2(.5*projectionMatrix[0][0],.5*projectionMatrix[1][1])*(3.2+local.z)/eye.z;
   vec4 q=strength>0.?texture2D(source,uv+offset*strength*mix(.36,1.,smoothstep(.0,.69,local.z))):vec4(.35,.52,.7,.07);
   vec3 r=reflect(-v,n);
   float card=smoothstep(.75,.79,r.y)*(1.-smoothstep(.85,.95,r.y))+smoothstep(.93,.98,abs(r.x));
   gl_FragColor=vec4(mix(q.rgb,vec3(.19,.39,.63)+card*1.8,min(.9,f+card*.2)),strength>0.?max(.23,q.a):f*.5);
   #include <colorspace_fragment>
  }`
 }))
 lens.name='Cyclops'
 lens.position.set(11.2,0,6.34)
 lens.scale.set(2.69,1.98,1.32)
 crystal.add(lens)
 return {crystal,lens,glass}
}
