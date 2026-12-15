import * as T from 'three'
import type {Materials} from './materials'

const tau = Math.PI * 2
type Point = [number,number]
function section(points:Point[], segments=192){
  return new T.LatheGeometry(points.map(([r,z])=>new T.Vector2(r,z)),segments).rotateX(Math.PI/2)
}
function figure(points:Point[]){
  return new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
}
function rectangle(w:number,h:number,x=0,y=0){
  return figure([[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]])
}
function cut(s:T.Shape,depth=.08,edge=.035){
  return new T.ExtrudeGeometry(s,{depth,bevelThickness:edge,bevelSize:edge,bevelSegments:2,curveSegments:32})
}
function coin(radius:number,h=.09){
  return section([[0,0],[radius-.04,0],[radius,.03],[radius,h],[radius-.045,h+.025],[0,h+.025]],48)
}
function artwork(diameter:number,paint:(ctx:CanvasRenderingContext2D)=>void){
  const sheet=document.createElement('canvas')
  sheet.width=sheet.height=2048
  const c=sheet.getContext('2d')!
  c.translate(1024,1024)
  c.scale(2048/diameter,2048/diameter)
  c.textAlign='center'
  c.textBaseline='middle'
  paint(c)
  const texture=new T.CanvasTexture(sheet)
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=8
  return texture
}
function lettering(c:CanvasRenderingContext2D){
  // Baked contact shadows under the fixed applied indices and recessed flange.
  const flange=c.createRadialGradient(0,0,13,0,0,14.7)
  flange.addColorStop(0,'#01091700')
  flange.addColorStop(1,'#010917cd')
  c.fillStyle=flange
  c.fillRect(-16,-16,32,32)
  c.save()
  c.shadowColor='#010617'
  c.shadowBlur=17
  c.shadowOffsetY=12
  c.fillStyle='#010617'
  for(let i=0;i<12;i++){
    c.beginPath()
    if(i%3)c.arc(0,-12,1.28,0,tau)
    else if(i===0){
      c.moveTo(-1.7,-13.7)
      c.lineTo(1.7,-13.7)
      c.lineTo(0,-9.9)
    }else if(i!==3)c.rect(-.72,-13.4,1.44,3.3)
    c.fill()
    c.rotate(tau/12)
  }
  c.restore()
  c.fillStyle='#fff'
  for(let i=0;i<60;i++){
    c.fillRect(-.045,-14.48,.09,i%5===0?.92:.62)
    c.rotate(tau/60)
  }
  for(let i=-2;i<=2;i++){
    const x=i*.43,y=-9.32+i*i*.067
    c.beginPath()
    c.moveTo(i*.23-.17,-8.17)
    c.lineTo(x,y)
    c.lineTo(i*.23+.17,-8.17)
    c.fill()
    c.beginPath()
    c.arc(x,y,.1,0,tau)
    c.fill()
  }
  c.beginPath()
  c.ellipse(0,-8.17,.58,.16,0,0,tau)
  c.fill()
  c.fillStyle='#18395c'
  c.beginPath()
  c.ellipse(0,-8.16,.4,.066,0,0,tau)
  c.fill()
  c.fillStyle='white'
  c.font='bold 1.46px Georgia,serif'
  c.fillText('ROLEX',0,-7.17)
  c.font='600 .58px Arial,sans-serif'
  c.fillText('OYSTER PERPETUAL DATE',0,-6.21)
  c.font='bold .86px Arial,sans-serif'
  c.fillText('SUBMARINER',0,4.83)
  c.font='600 .75px Arial,sans-serif'
  c.fillText('1000ft = 300m',0,5.76)
  c.font='500 .52px Arial,sans-serif'
  c.fillText('SUPERLATIVE CHRONOMETER',0,6.7)
  c.fillText('OFFICIALLY CERTIFIED',0,7.36)
  c.fillText('SWISS',-1.85,13.29)
  c.fillText('MADE',1.85,13.29)
}
function mapXY(g:T.BufferGeometry,d:number){
  const {position,uv}=g.attributes
  for(let i=0;i<position.count;i++) uv.setXY(i,position.getX(i)/d+.5,position.getY(i)/d+.5)
  return g
}

export function face(root:T.Group,m:Materials){
  function group(parent:T.Group,name:string){
    const node=new T.Group()
    node.name=name
    parent.add(node)
    return node
  }
  function part(parent:T.Group,name:string,g:T.BufferGeometry,material:T.Material,x=0,y=0,z=0){
    const mesh=new T.Mesh(g,material)
    mesh.name=name
    mesh.position.set(x,y,z)
    parent.add(mesh)
    return mesh
  }
  const dial=group(root,'dial'), bezel=group(root,'bezel'), date=group(root,'dateDisc')
  const hands=group(root,'hands'),hour=group(hands,'hourHand'),minute=group(hands,'minuteHand'),seconds=group(hands,'secondsHand')
  const dialOutline=new T.Shape()
  dialOutline.absarc(0,0,15.6,0,tau,false)
  dialOutline.holes.push(rectangle(3,2.08,11.2))
  const sun=new T.MeshStandardMaterial({color:0x0966ae,metalness:.67,roughness:.39})
  sun.onBeforeCompile=s=>{
    s.fragmentShader='varying vec2 radial;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 ray=normalize(radial+vec2(0.00001));
      float a=atan(ray.y,ray.x);
      vec3 light=normalize(vec3(-0.48,0.77,0.66)+normalize(vViewPosition));
      vec3 tangent=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
      vec2 projected=normalize(vec2(dot(light,dFdx(vViewPosition)),dot(light,dFdy(vViewPosition)))+0.00001);
      float streak=pow(abs(dot(ray,projected)),5.0);
      float grain=sin(a*1361.)*.066+sin(a*3013.)*.038+sin(a*521.)*.037;
      float band=pow(abs(dot(ray,vec2(-projected.y,projected.x))),17.0);
      diffuseColor.rgb*=(.135+streak*1.89+.27*band+abs(tangent.x)*.08)*(1.+grain);
      diffuseColor.rgb*=1.-.6*smoothstep(11.,15.,length(radial));
    `)
    s.vertexShader='varying vec2 radial;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n radial=position.xy;')
  }
  part(dial,'Sunray',cut(dialOutline,.21,.025),sun,0,0,3.26)
  part(dial,'Printing',mapXY(new T.ShapeGeometry(dialOutline,96),32),
    new T.MeshStandardMaterial({map:artwork(32,lettering),transparent:true,depthWrite:false}),0,0,3.51)
  const calendar=new T.Shape()
  calendar.absarc(0,0,13.7,0,tau,false)
  const inner=new T.Path()
  inner.absarc(0,0,9.05,0,tau,true)
  calendar.holes.push(inner)
  const paper=artwork(28,c=>{
    c.fillStyle='#ffffff'
    c.fillRect(-14,-14,28,28)
    c.fillStyle='#03101d'
    c.font='600 1.79px Arial,sans-serif'
    for(let i=0;i<31;i++){
      c.fillText(String((27+i)%31+1),11.2,.035,1.96)
      c.rotate(tau/31)
    }
  })
  part(date,'Calendar rim',cut(calendar,.12,.025),m.silver,0,0,2.98)
  part(date,'Printed days',mapXY(new T.ShapeGeometry(calendar,96),28),new T.MeshStandardMaterial({map:paper}),0,0,3.15)
  const flange=m.steel.clone()
  flange.color.multiplyScalar(.48)
  const inscription=artwork(32,c=>{
    c.fillStyle='#b3b7bb'
    c.fillRect(-16,-16,32,32)
    c.font='bold .7px Georgia,serif'
    c.fillStyle='#595e65'
    for(let i=0;i<24;i++){
      c.fillText('R O L E X',0,-14.93,3.4)
      c.rotate(tau/24)
    }
  })
  flange.map=inscription
  part(dial,'Rehaut',mapXY(section([[14.55,3.48],[15.65,3.48],[15.65,5.67],[15.33,5.67],[14.55,3.48]]),32),flange)
  part(dial,'Mirror lip',new T.TorusGeometry(15.41,.084,8,160),m.silver,0,0,5.69)
  for(let i=0;i<12;i++){
    if(i===3)continue
    const marker=group(dial,'Index '+(i||12))
    marker.rotation.z=-i*tau/12
    if(i%3){
      part(marker,'Setting',coin(1.29,.23),m.gold,0,12,3.51)
      part(marker,'Insert',coin(1.077,.04),m.lume,0,12,3.74)
    }else{
      const shape=i?rectangle(1.46,3.38):figure([[-1.71,1.8],[1.71,1.8],[0,-1.99]])
      const luminous=i?rectangle(1.16,3.07):figure([[-1.42,1.64],[1.42,1.64],[0,-1.52]])
      part(marker,'Setting',cut(shape,.2,.055),m.gold,0,11.9,3.55)
      part(marker,'Insert',cut(luminous,.033,.025),m.lume,0,11.9,3.79)
    }
  }

  const carrier=section([[15.72,3.43],[20,3.43],[20.51,3.75],[20.51,4.96],[20.02,5.36],[19.67,5.42],[19.6,5.04],[15.72,5.04],[15.72,3.43]],720)
  const p=carrier.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i), y=p.getY(i)
    if(Math.hypot(x,y)<20.3)continue
    const scale=1-.032*Math.pow(.5+.5*Math.cos(60*Math.atan2(y,x)),.66)
    p.setXY(i,x*scale,y*scale)
  }
  carrier.computeVertexNormals()
  part(bezel,'bezelCarrier',carrier,m.gold)
  const ceramic=m.blue.clone()
  ceramic.color.setHex(0x03265f)
  ceramic.roughness=.143
  part(bezel,'bezelInsert',section([[15.67,4.99],[19.7,4.99],[19.7,5.35],[19.58,5.44],[15.84,6.03],[15.65,5.97],[15.67,4.99]]),ceramic)
  const print=artwork(40,c=>{
    c.fillStyle='#ffda89'
    c.shadowColor='#090407'
    c.shadowBlur=3
    c.shadowOffsetY=-3
    c.strokeStyle='#74430b'
    c.lineWidth=.052
    for(let i=0;i<60;i++){
      if(i===0){
        c.beginPath()
        c.moveTo(-1.67,-19.35)
        c.lineTo(1.67,-19.35)
        c.lineTo(0,-16)
        c.fill()
      }else if(i%10===0){
        c.font='500 3.9px Arial,sans-serif'
        c.strokeText(String(i),0,-17.57,3.99)
        c.fillText(String(i),0,-17.57,3.99)
      }else if(i%5===0)c.fillRect(-.48,-19.17,.96,2.86)
      else if(i<15 && i!==9 && i!==11)c.fillRect(-.2,-18.51,.4,1.62)
      c.rotate(tau/60)
    }
  })
  const markings=section([[19.58,5.45],[15.84,6.04]])
  part(bezel,'Gold graduations',mapXY(markings,40),new T.MeshStandardMaterial({map:print,metalness:.44,roughness:.3,transparent:true,depthWrite:false}))
  part(bezel,'Lip',new T.TorusGeometry(19.73,.088,8,192),m.gold,0,0,5.37)
  part(bezel,'Pip collar',coin(1,.35),m.gold,0,18.04,5.53)
  part(bezel,'pip',new T.SphereGeometry(.807,36,20),m.lume,0,18.04,5.9).scale.z=.48

  part(hour,'Sword',cut(figure([[-.51,-.61],[.51,-.61],[.59,8.33],[0,9.99],[-.59,8.33]])),m.gold,0,0,3.89)
  part(hour,'Stripe',cut(rectangle(.73,3.83)),m.lume,0,3.3,3.98)
  part(hour,'Roundel',coin(1.71,.14),m.gold,0,7.04,3.92)
  part(hour,'Roundel fill',coin(1.47,.03),m.lume,0,7.04,4.06)
  for(let i=0;i<3;i++){
    const spoke=cut(rectangle(.127,1.49,0,.73),.046,.014).rotateZ(i*tau/3)
    part(hour,'Spoke',spoke,m.gold,0,7.04,4.12)
  }
  part(minute,'Blade',cut(figure([[-.46,-.76],[.46,-.76],[.46,12.9],[0,14.46],[-.46,12.9]])),m.gold,0,0,4.29)
  part(minute,'Stripe',cut(rectangle(.575,10.95),.034,.02),m.lume,0,7.34,4.39)
  part(seconds,'Needle',cut(rectangle(.103,19),.05,.022),m.gold,0,4.86,4.61)
  part(seconds,'Lollipop rim',coin(.8,.08),m.gold,0,10.84,4.59)
  part(seconds,'Lollipop fill',coin(.627,.024),m.lume,0,10.84,4.69)
  part(seconds,'Counterweight',coin(.531,.083),m.gold,0,-4.04,4.59)
  part(hands,'Cannon pinion',coin(.8,.96),m.gold,0,0,3.84)
  part(hands,'Hub chamfer',new T.TorusGeometry(.66,.082,8,48),m.gold,0,0,4.8)
  part(seconds,'Axle',coin(.35,.14),m.gold,0,0,4.83)
  part(seconds,'Axle cap',coin(.14,.04),m.dark,0,0,4.98)
  return {bezel,dial,hands,hour,minute,seconds,date}
}
