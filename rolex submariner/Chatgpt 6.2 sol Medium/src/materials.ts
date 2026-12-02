import * as T from 'three';

function machining(kind:'brush'|'sunray'){
  const c=document.createElement('canvas');c.width=c.height=512;
  const ctx=c.getContext('2d')!;const im=ctx.createImageData(512,512);
  for(let y=0;y<512;y++) for(let x=0;x<512;x++){
    const a=Math.atan2(y-256,x-256);
    const v=kind==='sunray'
      ? 174+15*Math.sin(a*162)+12*Math.cos(a*221)+9*Math.cos(a*333)+10*Math.cos(a*7)-20*Math.hypot(x-256,y-256)/361
      : 151+25*Math.sin(y*.37)+15*Math.sin(y*.9+x*.007)+9*Math.cos(y*1.7+x*.03);
    const i=(y*512+x)*4;
    im.data.set([v,v,v,255],i);
  }
  ctx.putImageData(im,0,0);
  const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;
  return t;
}
export function createMaterials(){
  const brush=machining('brush'),radial=machining('sunray');
  return {
    steel:new T.MeshPhysicalMaterial({color:0xb2b9bf,metalness:1,roughness:.30,roughnessMap:brush,bumpMap:brush,bumpScale:.005,anisotropy:.40}),
    polish:new T.MeshPhysicalMaterial({color:0xd3dbe0,metalness:1,roughness:.115}),
    gold:new T.MeshPhysicalMaterial({color:0xdba956,metalness:1,roughness:.16,clearcoat:.14}),
    brushedGold:new T.MeshPhysicalMaterial({color:0xcd9f56,metalness:1,roughness:.35,roughnessMap:brush,bumpMap:brush,bumpScale:.003,anisotropy:.42}),
    ceramic:new T.MeshPhysicalMaterial({color:0x05376f,metalness:.32,roughness:.19,clearcoat:.72,clearcoatRoughness:.15}),
    dial:new T.MeshPhysicalMaterial({color:0x064578,metalness:.73,roughness:.28,map:radial,roughnessMap:radial,bumpMap:radial,bumpScale:.0035,clearcoat:.42,anisotropy:.32}),
    lume:new T.MeshPhysicalMaterial({color:0xf0eee1,roughness:.42,emissive:0x56cfff,emissiveIntensity:0}),
    crystal:new T.MeshPhysicalMaterial({color:0xf2faff,roughness:.018,transmission:.995,thickness:.045,ior:1.76,clearcoat:.15,specularIntensity:.48,attenuationColor:new T.Color(0xcae6ff),attenuationDistance:32}),
    lens:new T.MeshPhysicalMaterial({color:0xf7fcff,roughness:.018,transmission:1,thickness:.082,ior:1.76,clearcoat:.17,specularIntensity:.37,attenuationDistance:44,side:T.FrontSide}),
    dark:new T.MeshPhysicalMaterial({color:0x101923,metalness:.35,roughness:.39}),
    white:new T.MeshPhysicalMaterial({color:0xe9e7dd,roughness:.43})
  };
}

export function softboxes(renderer:T.WebGLRenderer){
  const studio=new T.Scene();
  studio.background=new T.Color('#586875');
  const cards=[
    [1,4,4,6,1.6,4.8,0xfff1dd],[-4,2,1,1.5,6,3.7,0xdfedff],
    [4,.5,1,1.6,5,2.9,0xffebce],[1,2,-4,4,.8,4.7,0xe7f4ff],
    [0,-3,3,4,1.3,.95,0xdbe5f9],[.3,4,-1,3.4,2.6,3.9,0xffffff],
    [-2,-.2,-4,1.4,3.5,1.45,0xaac6ff]
  ];
  for(const [x,y,z,w,h,intensity,hex] of cards){
    const box=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({
      color:new T.Color(hex).multiplyScalar(intensity),side:T.DoubleSide,toneMapped:false
    }));
    box.position.set(x,y,z);box.lookAt(0,0,0);studio.add(box);
  }
  const generator=new T.PMREMGenerator(renderer);
  const output=generator.fromScene(studio,.03,.1,35);
  generator.dispose();
  studio.traverse(node=>{if(node instanceof T.Mesh){node.geometry.dispose();node.material.dispose();}});
  return output;
}
