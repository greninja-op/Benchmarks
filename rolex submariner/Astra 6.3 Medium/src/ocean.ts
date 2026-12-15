import * as THREE from 'three'

// Surface coordinates are in millimetres. Impact time follows the playhead,
// while the fine wave field and underwater illumination use the ambient clock.
const waves = /* glsl */ `
  uniform float age, clock;
  float pulse(float r) {
    float d = r - age*17.;
    return sin(d*.78) * exp(-.006*d*d) * smoothstep(0.,.55,age)
           * (1.-smoothstep(2.,5.,age));
  }
  float swell(float x) {
    return .27*sin(x*.11+clock) + .13*sin(x*.21-clock*1.3)
         + .055*sin(x*.61+clock*1.9) + .9*pulse(abs(x));
  }
`

const composite = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D frame;
  uniform float line, aspect, wet, dive, deep;
  ${waves}
  float caustic(vec2 p) {
    vec3 q = vec3(p, clock*.23);
    mat3 basis = mat3(-2.,-1.,2., 3.,-2.,1., 1.,2.,2.);
    q = basis*q;
    float a = length(.5-fract(q));
    q = basis*q*.48;
    float b = length(.5-fract(q));
    q = basis*q*.44;
    float c = length(.5-fract(q));
    return pow(min(1.,min(a,min(b,c))*1.59),6.);
  }
  vec3 water(vec2 pos, float depth, float focus) {
    float down = mix(depth,1.-pos.y,dive);
    float x = pos.x + .25 - .09*sin(.19*clock);
    float beam = x/(.33+down);
    beam += .023*sin(beam*17.+clock*.35) + .041*cos(beam*8.+clock*.33);
    float cone = exp(-3.6*beam*beam);
    float shaft = .45 + .2*sin(beam*30.+clock*.44) + .19*sin(beam*51.-clock*.7)
                   + .13*sin(beam*124.+.32*clock) + .03*sin(beam*298.);
    float glow = exp(-down*3.9)*exp(-x*x*3.);
    float light = cone * (.09+.55*shaft) * exp(-down*3.5);
    vec3 bg = mix(vec3(.0028,.067,.16),vec3(.0006,.005,.013),smoothstep(0.,.47,down));
    bg += vec3(.006,.073,.115)*glow + vec3(.15,.47,.66)*light;
    float ceiling = caustic(vec2(pos.x*2.1, .32/(.08+down)));
    bg += vec3(.38,.75,.97)*ceiling*exp(-down*24.)*dive;
    bg += vec3(.014,.19,.32)*focus*(.045+pow(1.-pos.y,8.))*dive;
    return bg*(1.-.25*deep);
  }
  void main() {
    vec4 pixel = texture2D(frame,vUv);
    if (wet>0.) {
      vec2 pos = vec2((vUv.x-.5)*aspect,vUv.y);
      float x = pos.x*154.;
      float h = swell(x);
      float d = line-vUv.y+h/154.;
      if(d>-.005) {
        float depth = max(d,0.);
        float slope = swell(x+.5)-swell(x-.5);
        float ior = 1.333;
        float fresnel = pow((ior-1.)/(ior+1.),2.);
        float band = exp(-depth*52.);
        vec2 offset = vec2(slope/aspect,h) * .028*(1.-1./ior)*band;
        offset.y += .001*sin(pos.x*28.+clock)*cos(31.*pos.y-clock*.5);
        vec4 subject = texture2D(frame,vUv+offset);
        vec4 mirror = texture2D(frame,vec2(vUv.x,2.*line-vUv.y)+offset*3.);
        float focus = caustic(pos*vec2(1.9,2.6)+vec2(sin(pos.y*11.+clock*.4)*.065,0.));
        vec3 bg = water(pos,depth,focus);
        vec3 color = subject.rgb*vec3(.82,.87,.94)*exp(-vec3(.62,.27,.12)*min(.92,depth));
        color *= 1.+focus*vec3(.86,1.3,1.66);
        color += subject.a*vec3(.0004,.002,.004);
        color += bg*(1.-subject.a*.91);
        float reflection = (fresnel + (1.-fresnel)*pow(max(0.,.84-depth*.5),5.))*(1.-subject.a*.93);
        color = mix(color,mirror.rgb,reflection*mirror.a*exp(-depth*11.));
        float sheen = exp(-abs(d)*280.) * (.45+.33*sin(x*.53+h*8.)+.25*cos(x*1.87+h*9.));
        color += vec3(.17,.46,.67)*(sheen+.17*band*abs(slope));
        pixel = mix(pixel,vec4(color,1.),wet*smoothstep(-.0015,.0015,d));
      }
    }
    gl_FragColor = vec4(pixel.rgb/max(.0001,pixel.a), pixel.a);
    #include <colorspace_fragment>
    gl_FragColor.rgb *= gl_FragColor.a;
  }
`

export function ocean(scene: THREE.Scene) {
  const uniforms = {
    frame: {value: null as THREE.Texture | null},
    line: {value: 0}, aspect: {value: 1}, age: {value: 0},
    clock: {value: 0}, wet: {value: 0}, dive: {value: 0}, deep: {value: 0},
  }
  const post = new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: composite,
  })
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(500,100,280,80),
    new THREE.ShaderMaterial({
      uniforms, transparent:true, depthWrite:false, side:THREE.DoubleSide,
      vertexShader: /* glsl */ `
        ${waves}
        varying vec3 vPoint;
        void main() {
          // Bias tessellation toward the contact patch.
          vec2 p = position.xy;
          p.x *= .44+.56*pow(abs(p.x)/250.,2.);
          float r = length(p);
          float a = atan(p.y,p.x+.0001);
          float crest = smoothstep(0.,1.,age)*(1.-smoothstep(1.1,3.3,age));
          float u = r-10.-age*9.-sin(a*8.);
          float crown = exp(-u*u*.085)*crest*(5.+2.*sin(a*17.)+2.*sin(a*11.));
          float y = swell(p.x)+.29*sin(p.y*.45+clock)+1.45*pulse(r)+crown;
          vPoint = vec3(p.x,y,p.y);
          gl_Position = projectionMatrix*modelViewMatrix*vec4(vPoint,1.);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vPoint;
        uniform float wet, age, clock;
        void main() {
          vec3 normal = normalize(cross(dFdx(vPoint),dFdy(vPoint)));
          vec3 ray = reflect(normalize(vPoint-cameraPosition),normal);
          float bright = pow(abs(ray.y),8.);
          bright += .44*pow(abs(sin(vPoint.x*.73+vPoint.y*8.+clock)*cos(vPoint.z*.9)),4.);
          float edge = 1.-smoothstep(0.,48.,abs(vPoint.z));
          gl_FragColor=vec4(mix(vec3(.008,.07,.13),vec3(.66,.91,1.),bright),
                            (.45+.52*bright)*edge*wet*(1.-smoothstep(4.,5.,age)));
        }`,
    }))
  sheet.name='Water surface'
  sheet.frustumCulled=false
  scene.add(sheet)

  const count = 350
  let seed = 126613
  const random = () => (seed = seed*16807%2147483647)/2147483647
  const paths = Array.from({length:count},(_,i)=>({
    spray:i<115, angle:random()*Math.PI*2, spread:random(), delay:random(),
    radius:.17+random()**3*1.03, speed:random(),
  }))
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1,10,7),
    new THREE.ShaderMaterial({
      transparent:true, depthWrite:false,
      vertexShader: /* glsl */ `
        varying vec3 vN;
        void main() {
          vN=normalMatrix*normal;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vN;
        void main() {
          vec3 n=normalize(vN);
          float shine=pow(max(0.,dot(n,normalize(vec3(-.55,.7,.53)))),24.);
          float rim=pow(1.-abs(n.z),2.);
          gl_FragColor=vec4(vec3(.009,.11,.22)+vec3(.62,.82,.93)*rim+shine,.35+.62*rim+.82*shine);
        }`,
    }),count)
  drops.name='Impact spray and rising air'
  drops.frustumCulled=false
  scene.add(drops)
  const transform = new THREE.Object3D()
  const smooth = THREE.MathUtils.smoothstep
  function update(p:number,t:number) {
    const age = p-82
    uniforms.age.value=age
    uniforms.clock.value=t
    uniforms.wet.value=smooth(p,75,77)
    uniforms.dive.value=smooth(p,86,89)
    uniforms.deep.value=smooth(p,90,100)
    sheet.visible=p>75 && p<87
    drops.visible=age>0 && age<11
    if(!drops.visible) return
    let active=0
    for(const path of paths) {
      const {spray,angle,spread,delay,radius,speed}=path
      const s = age-delay*(spray?1.3:4.7)
      const life = spray ? 1.2+1.8*speed : 2.2+4.*speed
      if(s<=0 || s>=life) continue
      const f=s/life
      const size=radius*smooth(f,0,.08)*(1-smooth(f,.6,1))
      const r = spray ? 11+s*(7+spread*11) : 16+spread*22+Math.sin(angle+s)*3
      const y = spray ? (6+spread*16)*4*f*(1-f) : -delay*73+f*39-1.3
      if(!spray && y>=0) continue
      transform.position.set(Math.cos(angle)*r,y,Math.sin(angle)*r)
      transform.scale.set(size,size*(spray?1.65:.94),size)
      transform.updateMatrix()
      drops.setMatrixAt(active++,transform.matrix)
    }
    drops.count=active
    drops.instanceMatrix.needsUpdate=true
  }
  return {post,update}
}
