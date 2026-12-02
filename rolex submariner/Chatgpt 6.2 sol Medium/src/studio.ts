import * as T from 'three';

export const atmosphereUniforms={
  top:{value:new T.Color('#e7eff6')},bottom:{value:new T.Color('#d6e5ef')},
  light:{value:new T.Color('#f9fdff')},glow:{value:.76},water:{value:0},pattern:{value:.05},time:{value:0}
};
export function studioBackdrop(){
  const material=new T.ShaderMaterial({
    uniforms:atmosphereUniforms,
    depthWrite:false,depthTest:false,toneMapped:false,
    vertexShader:`varying vec2 uvScreen;
      void main(){uvScreen=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 uvScreen;
      uniform vec3 top,bottom,light;uniform float glow,water,pattern,time;
      void main(){
        vec2 uv=uvScreen;
        vec3 col=mix(bottom,top,smoothstep(0.,1.,uv.y));
        float bloom=exp(-3.7*dot((uv-vec2(.60,.65))*vec2(1.15,1.),(uv-vec2(.60,.65))*vec2(1.15,1.)));
        col=mix(col,light,bloom*glow);
        float cycles=sin(uv.x*25.+uv.y*44.+sin(uv.x*23.+time*.4)*1.8);
        float drift=sin(uv.x*39.-uv.y*35.+sin(uv.y*19.-time*.7)*1.8);
        float caustic=pow(max(0.,1.-abs(cycles*.58+drift*.45)),10.);
        float shaft=pow(max(0.,sin((uv.x+uv.y*.31)*29.+time*.16)),5.);
        col+=mix(vec3(.09,.12,.14),vec3(.04,.17,.26),water)*caustic*pattern*.29;
        col+=vec3(.013,.038,.065)*shaft*water*smoothstep(.32,1.,uv.y);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material);
  mesh.renderOrder=-999;mesh.frustumCulled=false;return mesh;
}

export function contactShadow(){
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;
  const cx=canvas.getContext('2d')!;const gradient=cx.createRadialGradient(128,64,0,128,64,63);
  gradient.addColorStop(0,'rgba(25,59,85,.5)');gradient.addColorStop(.42,'rgba(25,59,85,.23)');gradient.addColorStop(1,'rgba(25,59,85,0)');
  cx.scale(2,1);cx.translate(-64,0);cx.fillStyle=gradient;cx.fillRect(64,0,128,128);
  const m=new T.Mesh(new T.PlaneGeometry(6.2,3.5),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(canvas),depthWrite:false,transparent:true,opacity:.52
  }));
  m.position.set(.33,-.56,-.6);m.rotation.x=-.8;return m;
}
