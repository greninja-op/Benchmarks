/**
 * A reversible, progress-driven water treatment for the product study.
 * It is intentionally a lightweight approximation: surface shading uses procedural
 * waves and Fresnel-style highlights, rather than a scene refraction render pass or
 * a Navier–Stokes fluid simulation. The world-space waterline is at y=-3.7.
 */
export function createWater(THREE) {
  const group = new THREE.Group();
  group.name = 'WaterEnvironment';
  const waterY = -3.7;
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const ease = (a, b, p) => {
    const t = clamp01((p - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const surfaceMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uImpact: { value: 0 } },
    vertexShader: `
      uniform float uTime; uniform float uImpact;
      varying vec3 vWorld; varying float vWave;
      void main() {
        vec3 p = position;
        float d = length(p.xy);
        float wave = sin(p.x*1.15 + uTime*0.75) * 0.035
          + sin(p.y*1.7 - uTime*0.57) * 0.027
          + sin((p.x+p.y)*2.4 + uTime) * 0.018;
        wave += uImpact * sin(d*9.0 - uTime*2.0) * exp(-d*0.42) * 0.11;
        p.z += wave;
        vWave = wave;
        vec4 world = modelMatrix * vec4(p,1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      uniform float uTime; uniform float uOpacity;
      varying vec3 vWorld; varying float vWave;
      void main() {
        float d = length(vWorld.xz);
        float rings = pow(max(0.0, sin(d*3.5-uTime*0.7)*0.5+0.5), 9.0);
        float filament = pow(max(0.0, sin(vWorld.x*2.3 + sin(vWorld.z*1.8+uTime*0.28))*0.5+0.5), 13.0);
        vec3 deep = vec3(0.018,0.19,0.30);
        vec3 light = vec3(0.28,0.69,0.84);
        vec3 col = mix(deep, light, clamp(0.16 + vWave*2.0 + rings*0.15 + filament*0.24, 0.0, 0.74));
        gl_FragColor = vec4(col, uOpacity * 0.76);
      }
    `,
  });
  const surface = new THREE.Mesh(new THREE.PlaneGeometry(45, 45, 100, 100), surfaceMaterial);
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = waterY;
  surface.name = 'ProceduralWaterSurface';
  surface.renderOrder = 4;
  group.add(surface);

  // Subtle background tint marks air and water as separate regions. This plane sits
  // behind the watch; it does not pretend to be optical refraction of the watch.
  const lowerMaterial = new THREE.MeshBasicMaterial({ color: 0x0b4770, transparent: true, opacity: 0, depthWrite: false });
  const lower = new THREE.Mesh(new THREE.PlaneGeometry(70, 40), lowerMaterial);
  lower.position.set(0, waterY - 20, -5);
  lower.name = 'WaterlineLowerRegion';
  group.add(lower);

  const accent = new THREE.MeshBasicMaterial({ color: 0xbdefff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const ripples = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.018 - i * 0.003, 6, 120), accent.clone());
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, waterY + 0.04 + i * 0.004, 0);
    ring.name = `ImpactRipple${i + 1}`;
    group.add(ring); ripples.push(ring);
  }

  // Radial ribbon crown: stable geometry, no nondeterministic particle solver.
  const n = 96;
  const vertices = new Float32Array((n + 1) * 2 * 3);
  const indices = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const lobe = Math.pow(Math.max(0, Math.sin(a * 11 + 0.5)), 6);
    const radius = 1.0 + 0.08 * Math.sin(a * 7);
    vertices.set([Math.cos(a)*radius, 0, Math.sin(a)*radius], i*6);
    vertices.set([Math.cos(a)*(radius+0.18), 0.32 + lobe*0.65, Math.sin(a)*(radius+0.18)], i*6+3);
    if (i < n) {
      const j=i*2; indices.push(j,j+1,j+2,j+1,j+3,j+2);
    }
  }
  const splashGeometry = new THREE.BufferGeometry();
  splashGeometry.setAttribute('position', new THREE.BufferAttribute(vertices,3));
  splashGeometry.setIndex(indices); splashGeometry.computeVertexNormals();
  const splashMat = new THREE.MeshPhysicalMaterial({color:0x94d9ec,metalness:0.08,roughness:0.16,transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false});
  const splash = new THREE.Mesh(splashGeometry,splashMat);
  splash.position.set(0,waterY+0.03,0); splash.name='ImpactCrown';
  group.add(splash);

  // Deterministic bubbles, reused every frame; no random state can leak on reverse seek.
  const count = 64;
  const bubbleMat = new THREE.MeshPhysicalMaterial({color:0xc3f0ff,metalness:0.12,roughness:0.12,transparent:true,opacity:0,depthWrite:false});
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), bubbleMat, count);
  bubbles.name='ImpactBubbles'; bubbles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(bubbles);
  const helper = new THREE.Object3D();
  const seeds = Array.from({length:count}, (_, i) => {
    const random = (x) => { const s = Math.sin(x * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
    return { angle:random(i+1)*Math.PI*2, radius:0.55+random(i+103)*2.4, y:random(i+223), size:0.025+random(i+503)*0.065, drift:random(i+807) };
  });
  function update(progress, time=0) {
    const p = clamp01(progress);
    const reveal = ease(0.755,0.775,p);
    const submerge = ease(0.865,0.91,p);
    const impact = ease(0.812,0.827,p) * (1-ease(0.851,0.885,p));
    const below = ease(0.82,0.85,p)*(1-ease(0.91,0.95,p));
    group.visible = p >= 0.75 && p < 0.95;
    surfaceMaterial.uniforms.uTime.value = time;
    surfaceMaterial.uniforms.uOpacity.value = reveal*(1-submerge);
    surfaceMaterial.uniforms.uImpact.value = impact;
    lowerMaterial.opacity = reveal*(1-submerge)*0.75;
    splashMat.opacity = impact*0.6;
    splash.scale.setScalar(0.48 + ease(0.817,0.855,p)*1.4);
    for (let i=0;i<ripples.length;i++) {
      const phase=clamp01((p-(0.818+i*0.004))/0.035);
      ripples[i].scale.setScalar(0.5+phase*(3+i*0.6));
      ripples[i].material.opacity=impact*(1-phase)*0.7;
    }
    bubbleMat.opacity = below*0.65;
    const rise = ease(0.823,0.91,p);
    seeds.forEach((s,i) => {
      helper.position.set(Math.cos(s.angle)*s.radius + Math.sin(time*0.5+s.drift*6)*0.035,
        waterY - 0.15 - s.y*2.4 + rise*(1.4+s.drift*1.2),
        Math.sin(s.angle)*s.radius*0.5);
      helper.scale.setScalar(s.size*below);
      helper.updateMatrix(); bubbles.setMatrixAt(i,helper.matrix);
    });
    bubbles.instanceMatrix.needsUpdate=true;
  }
  update(0,0);
  return { group, update, waterY };
}
