import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import type {Materials} from './materials'

function group(parent:T.Group, name:string) {
  const part = new T.Group()
  part.name = name
  parent.add(part)
  return part
}
function put(parent:T.Group, name:string, shape:T.BufferGeometry, material:T.Material, x=0,y=0,z=0) {
  const mesh = new T.Mesh(shape,material)
  mesh.name = name
  mesh.position.set(x,y,z)
  parent.add(mesh)
  return mesh
}

function bevel(shape:T.Shape,depth:number,r:number) {
  const g = new T.ExtrudeGeometry(shape,{
    depth:depth-2*r, bevelThickness:r, bevelSize:r, bevelSegments:4, curveSegments:40
  }).translate(0,0,r-depth/2)
  g.deleteAttribute('normal')
  g.deleteAttribute('uv')
  const smooth = mergeVertices(g)
  smooth.computeVertexNormals()
  return smooth
}

// Continuous shoulders blend into four descending horns. The open 32 mm
// bore keeps the movement visible when the optical stack is released.
function middleCase(root:T.Group,m:Materials) {
  const body = group(root,'CaseAssembly')
  const contour = new T.Shape()
  contour.moveTo(20.2,0)
  for (const sign of [1,-1]) {
    contour.bezierCurveTo(sign*20.2,sign*8,sign*15,sign*19,sign*14.3,sign*23.5)
    contour.lineTo(sign*10.8,sign*23.5)
    contour.lineTo(sign*10.8,sign*16.65)
    contour.quadraticCurveTo(0,sign*23.15,-sign*10.8,sign*16.65)
    contour.lineTo(-sign*10.8,sign*23.5)
    contour.lineTo(-sign*14.3,sign*23.5)
    contour.bezierCurveTo(-sign*15,sign*19,-sign*20.2,sign*8,-sign*20.2,0)
  }
  const bore = new T.Path()
  bore.absarc(0,0,16.28,0,2*Math.PI,true)
  contour.holes.push(bore)
  const caseGeo = bevel(contour,7.38,.28)
  const v = caseGeo.getAttribute('position')
  for(let i=0;i<v.count;i++) {
    const bend = Math.max(0,(Math.abs(v.getY(i))-13)/11)**2
    v.setZ(i,v.getZ(i)*(1-.42*bend)-3.6*bend)
  }
  // Transform the original analytic face normals by the bend's inverse
  // transpose to avoid diagonal highlights across broad forged surfaces.
  const n = caseGeo.getAttribute('normal')
  for(let i=0;i<n.count;i++) {
    const y = v.getY(i)
    const k = Math.max(0,(Math.abs(y)-13)/11)
    const scale = 1-.42*k*k
    const z = (v.getZ(i)+3.6*k*k)/scale
    const slope = -(.42*z+3.6)*2*k*Math.sign(y)/11
    const nz = n.getZ(i)/scale
    const normal = new T.Vector3(n.getX(i),n.getY(i)-slope*nz,nz).normalize()
    n.setXYZ(i,normal.x,normal.y,normal.z)
  }
  put(body,'Case and integrated lugs',caseGeo,m.steel,0,0,-.3)
  for (const sign of [-1,1]) {
    const guard = new T.Shape()
    guard.moveTo(18,4.1)
    guard.lineTo(22.1,4.1)
    guard.bezierCurveTo(22.9,4.8,22.6,6.3,21,7)
    guard.lineTo(17.4,9.5)
    guard.lineTo(18,4.1)
    const g = bevel(guard,5.6,.45)
    put(body,'Crown guard '+sign,g,m.steel).rotation.x=sign<0?Math.PI:0
  }
}

function winding(root:T.Group,m:Materials) {
  const assembly = group(root,'CrownAssembly')
  const crown = group(assembly,'Crown')
  crown.position.x=22.3
  function axial(parent:T.Group,name:string,x:number,r:number,length:number,mat:T.Material) {
    return put(parent,name,new T.CylinderGeometry(r,r,length,64),mat,x).rotateZ(Math.PI/2)
  }
  axial(assembly,'Tube',20.6,1.92,1.1,m.steel)
  axial(assembly,'Seal',21,1.97,.25,m.rubber)
  axial(crown,'Stem',-4.5,.79,7.5,m.steel)
  axial(crown,'Shank',-2.2,1.21,2.2,m.dark)
  const helix = Array.from({length:201},(_,i)=>{
    const a=i*Math.PI/12
    return new T.Vector3(-3.35+i*.011,1.22*Math.cos(a),1.22*Math.sin(a))
  })
  put(crown,'Thread',new T.TubeGeometry(new T.CatmullRomCurve3(helix),200,.09,6),m.steel)
  axial(crown,'Shoulder',-1.17,2.77,.38,m.gold)
  const prof = [[2.74,-1.15],[3.22,-.99],[3.38,-.85],[3.38,.86],[3.29,1],[3.04,1.13],[2.93,1.24],[2.91,1.34],[2.81,1.43],[0,1.46]]
  const barrel = new T.LatheGeometry(prof.map(([r,x])=>new T.Vector2(r,x)),192)
  const pos = barrel.getAttribute('position')
  for(let i=0;i<pos.count;i++) {
    const r = Math.hypot(pos.getX(i),pos.getZ(i))
    if (r<3.2) continue
    const cut = 1-.081*(1-Math.abs((Math.floor(i/prof.length)%6)-3)/3)
    pos.setXYZ(i,pos.getX(i)*cut,pos.getY(i),pos.getZ(i)*cut)
  }
  const ridges = barrel.toNonIndexed()
  ridges.computeVertexNormals()
  put(crown,'Fluted grip',ridges,m.gold).rotateZ(-Math.PI/2)
  put(crown,'Face rim',new T.TorusGeometry(2.72,.048,8,72),m.gold,1.45).rotateY(Math.PI/2)
  const insignia = group(crown,'Coronet')
  insignia.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(
    new T.Vector3(0,1,0),new T.Vector3(0,0,1),new T.Vector3(1,0,0)))
  insignia.position.x=1.45
  const relief = m.gold.clone()
  relief.color.setHex(0xb68740)
  relief.roughness = .27
  const ball = new T.SphereGeometry(.156,16,10)
  for(let i=-2;i<=2;i++){
    const height=1.76-.132*i*i
    const ray=new T.Shape()
    ray.moveTo(.315*i-.155,-.76)
    ray.lineTo(.74*i,height)
    ray.lineTo(.315*i+.155,-.76)
    ray.closePath()
    put(insignia,'Point '+i,bevel(ray,.16,.048),relief,0,0,.08)
    put(insignia,'Finial '+i,ball,relief,.74*i,height,.079)
    if(Math.abs(i)<2) put(insignia,'Triplock dot '+i,ball,relief,.56*i,-1.73,.04)
  }
  put(insignia,'Circlet',new T.TorusGeometry(.69,.117,10,40),relief,0,-.8,.075).scale.y=.55
  return crown
}

// Distribute extra edge loops over the broad faces so that the metal
// reflects a moving softbox continuously across the convex centre.
function camberedBlock(w:number,h:number,d:number,r:number,offset:number,curve:number) {
  const samples=h>20?20:h>4?8:1
  const g=new T.BoxGeometry(2,2,2,5,samples+4,5)
  const p=g.getAttribute('position')
  const n=g.getAttribute('normal')
  const outer=new T.Vector3()
  const inner=new T.Vector3()
  const half=new T.Vector3(w/2-r,h/2-r,d/2-r)
  const lower=half.clone().negate()
  function coord(a:number,b:number,count:number){
    const t=a*(count+4)
    return Math.abs(t)<=count+.01?b*t/count:Math.sign(t)*(b+r*(Math.abs(t)-count)/4)
  }
  for(let i=0;i<p.count;i++){
    outer.set(coord(p.getX(i),half.x,1),coord(p.getY(i),half.y,samples),coord(p.getZ(i),half.z,1))
    inner.copy(outer).clamp(lower,half)
    outer.sub(inner).normalize()
    inner.addScaledVector(outer,r)
    const y=inner.y+offset
    p.setXYZ(i,inner.x,inner.y,inner.z+curve*y*y)
    outer.y-=2*curve*y*outer.z
    outer.normalize()
    n.setXYZ(i,outer.x,outer.y,outer.z)
  }
  return g
}

// The gold centres straddle the seams between adjacent satin outer links.
function bracelet(root:T.Group,m:Materials) {
  const band = group(root,'BraceletAssembly')
  const path = new T.EllipseCurve(0,-28,41,28,Math.PI/2-.485,Math.PI/2-2.69,true,0)
  const count = 11
  const pitch = path.getLength()/count
  const link = camberedBlock(8,pitch-.14,3.78,.44,0,-.032)
  const pin = new T.CylinderGeometry(.67,.67,1,24).rotateZ(Math.PI/2)
  const slot = new T.BoxGeometry(.035,.91,.13)
  for(const sign of [-1,1]) {
    function place(name:string,f:number) {
      const g=group(band,name+' '+sign)
      const pt=path.getPointAt(f)
      const tangent=path.getTangentAt(f)
      g.position.set(0,sign*pt.x,pt.y)
      g.rotation.x=sign*Math.atan2(tangent.y,tangent.x)
      return g
    }
    for(let i=0;i<count;i++){
      const outer=place('Outer link '+i,(i+.5)/count)
      const width=20.75-4.2*Math.min(i/6,1)
      const side=(width-8.5)/2
      for(const s of [-1,1]) {
        put(outer,'Satin flank '+s,link,m.brushed,s*(4.25+side/2)).scale.x=side/8
        put(outer,'Screw slot '+s,slot,m.dark,s*(width/2+.031),sign*1.45,0).rotation.x=i*1.8
      }
      put(outer,'Screw pin',pin,m.steel,0,sign*1.45).scale.x=width+.05
      const centre=place('Centre link '+i,(i+.95)/count)
      put(centre,'Polished centre',link,m.gold,0,0,.13).scale.x=1.03
    }
    const end=place('End link',0)
    put(end,'Fitted shoulder',new RoundedBoxGeometry(20.8,6.7,4.4,3,.6),m.brushed)
    put(end,'Gold inlay',new RoundedBoxGeometry(8.25,6.23,3.7,3,.38),m.gold,0,0,.59)
  }
  const clasp=group(band,'Clasp')
  function arc(name:string,w:number,h:number,d:number,x:number,y:number,z:number,material:T.Material){
    const g=camberedBlock(w,h,d,Math.min(.29,d*.44),y,1/116)
    put(clasp,name,g,material,x,y,z)
  }
  arc('Folding blade',15.2,35,1.17,0,0,-54.2,m.steel)
  arc('Oysterlock shell',17.9,36.2,2.8,0,0,-56.42,m.brushed)
  arc('Polished strip',8.25,35.9,.55,0,0,-57.95,m.gold)
  arc('Safety latch',18.3,6.3,1.05,0,13.4,-58.46,m.steel)
  arc('Safety inlay',8.19,6.1,.43,0,13.4,-59.05,m.gold)
  for(const side of [-1,1]) {
    arc('Glidelock rail',1.1,29,2,side*8.29,-2,-54,m.steel)
    for(let i=0;i<10;i++) arc('Index '+i,.88,.81,.81,side*7.48,i*2-15,-53.3,m.brushed)
  }
}

export function exterior(root:T.Group,m:Materials) {
  middleCase(root,m)
  bracelet(root,m)
  return {crown:winding(root,m)}
}
