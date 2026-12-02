import * as T from 'three';

type WaterState = {
  progress: number;
  time: number;
  level: number;
  wet: number;
  impact: number;
  depth: number;
};

const clamp = T.MathUtils.clamp;
const smooth = (x: number, lo: number, hi: number) => T.MathUtils.smoothstep(x, lo, hi);
const tau = Math.PI * 2;

function seeded(seed: number) {
  return () => {
    seed += 0x6d2b79f5;
    let value = Math.imul(seed ^ (seed >>> 15), seed | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

// A warped Voronoi edge approximation produces the connected caustic filaments
// refracting through the surface. It is shared by the surface and watch skins.
const causticField = /* glsl */ `
float waterCaustic(vec2 x, float time) {
  x += vec2(sin(x.y * 1.22 + time * 0.58), cos(x.x * 1.43 - time * 0.31)) * 0.43;
  vec2 grid = floor(x);
  vec2 f = fract(x);
  float nearDist = 10.0;
  float nextDist = 10.0;
  for (int y = -1; y <= 1; ++y) {
    for (int i = -1; i <= 1; ++i) {
      vec2 cell = vec2(float(i), float(y));
      vec2 id = grid + cell;
      vec2 offset = sin(vec2(dot(id, vec2(37.1, 89.9)), dot(id, vec2(71.7, 19.3))) + time * vec2(0.47, -0.31)) * 0.32;
      vec2 vec = cell - f + 0.5 + offset;
      float distanceSquared = dot(vec, vec);
      nextDist = min(nextDist, max(distanceSquared, nearDist));
      nearDist = min(nearDist, distanceSquared);
    }
  }
  return exp(-16.5 * (nextDist - nearDist));
}`;

function surfaceMaterial() {
  return new T.ShaderMaterial({
    uniforms: {
      clock: { value: 0 },
      impactAge: { value: 0 },
      impactWeight: { value: 0 },
      openness: { value: 0 },
      waterDepth: { value: 0 },
    },
    side: T.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float clock;
      uniform float impactAge;
      uniform float impactWeight;
      varying vec3 waterWorld;
      varying float pulse;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vec2 v = w.xz;
        float r = length(v);
        float amplitude = 0.038 + 0.018 * sin(clock * 0.44);
        w.y += sin(dot(v, vec2(0.59, 1.33)) - clock * 0.92) * amplitude;
        w.y += sin(dot(v, vec2(-1.31, 0.23)) + clock * 0.63) * 0.025;
        w.y += sin(dot(v, vec2(3.41, 1.19)) - clock * 1.63) * 0.013;
        float ring = r - impactAge * 11.0;
        pulse = sin(ring * 5.5) * exp(-0.7 * ring * ring) * impactWeight;
        w.y += pulse * 0.14;
        waterWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float clock;
      uniform float openness;
      uniform float waterDepth;
      uniform float impactAge;
      uniform float impactWeight;
      varying vec3 waterWorld;
      varying float pulse;
      ${causticField}
      void main() {
        vec3 ray = normalize(cameraPosition - waterWorld);
        vec2 v = waterWorld.xz;
        vec2 a = vec2(0.59, 1.33);
        vec2 b = vec2(-1.31, 0.23);
        vec2 c = vec2(3.41, 1.19);
        float radius = length(v);
        float k = radius - impactAge * 11.0;
        float ripple = exp(-0.7 * k * k) * (5.5 * cos(k * 5.5) - 1.4 * k * sin(k * 5.5));
        vec2 slope = a * cos(dot(v, a) - clock * 0.92) * (0.038 + 0.018 * sin(clock * 0.44))
          + b * cos(dot(v, b) + clock * 0.63) * 0.025
          + c * cos(dot(v, c) - clock * 1.63) * 0.020
          + v / max(radius, 0.01) * ripple * impactWeight * 0.17;
        vec2 current = v * vec2(2.5, 6.1) + sin(v.yx * 2.2 + clock * 0.57);
        slope += vec2(sin(current.x + current.y * 0.52 - clock), cos(current.y + current.x * 0.69)) * 0.045;
        vec3 normal = normalize(vec3(-slope.x, 1.0, -slope.y));
        if (ray.y < 0.0) normal = -normal;
        float ndv = clamp(dot(ray, normal), 0.0, 1.0);
        // Schlick approximation for an air/water interface (IOR 1.333).
        float reflection = 0.0204 + 0.9796 * pow(1.0 - ndv, 5.0);
        vec3 reflected = reflect(-ray, normal);
        float key = pow(max(dot(reflected, normalize(vec3(-0.47, 0.67, 0.57))), 0.0), 31.0);
        float strip = pow(max(dot(reflected, normalize(vec3(0.54, 0.42, 0.71))), 0.0), 11.0);
        float weave = waterCaustic(vec2(v.x * 1.75, v.y * 1.98) +
          vec2(sin(v.x * 4.3 - v.y * 2.7), cos(v.y * 3.2 + v.x * 1.9)) * 0.09, clock);
        weave *= 0.6 + 0.4 * cos(dot(v, vec2(2.64, -4.11)) + clock * 0.67);
        float micro = sin(waterWorld.x * 7.8 + waterWorld.z * 5.5 + clock * 1.57) * 0.5 + 0.5;
        float line = exp(-ndv * 22.0);
        float crest = max(0.0, pulse) * (0.7 + 0.3 * micro);
        vec3 body = mix(vec3(0.024, 0.166, 0.28), vec3(0.011, 0.072, 0.151), waterDepth);
        vec3 tint = mix(body, vec3(0.065, 0.22, 0.34), reflection * 0.49);
        tint += vec3(0.22, 0.55, 0.76) * weave * (0.055 + 0.19 * reflection);
        tint += vec3(0.34, 0.63, 0.85) * strip * 0.28;
        tint += vec3(0.52, 0.78, 0.89) * (key * 0.7 + line * 0.095 + crest * 0.46);
        float distanceFade = 1.0 - smoothstep(16.0, 32.0, length(cameraPosition - waterWorld));
        float alpha = openness * distanceFade * (0.27 + reflection * 0.43 + weave * 0.14 + crest * 0.21);
        gl_FragColor = vec4(tint, min(alpha, 0.88));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

function splashCrown() {
  const segments = 72;
  const rows = 4;
  const position = new T.BufferAttribute(new Float32Array((segments + 1) * rows * 3), 3);
  position.setUsage(T.DynamicDrawUsage);
  const indices: number[] = [];
  for (let row = 0; row < rows - 1; row++) {
    for (let i = 0; i < segments; i++) {
      const a = row * (segments + 1) + i;
      const b = a + segments + 1;
      indices.push(a, a + 1, b + 1, a, b + 1, b);
    }
  }
  const geometry = new T.BufferGeometry().setAttribute('position', position).setIndex(indices);
  const mesh = new T.Mesh(geometry, new T.ShaderMaterial({
    side: T.DoubleSide, transparent: true, depthWrite: false,
    uniforms: { strength: { value: 0 }, t: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 world;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        world = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 world;
      uniform float strength;
      uniform float t;
      void main() {
        vec3 N = normalize(cross(dFdx(world), dFdy(world)));
        vec3 V = normalize(cameraPosition - world);
        float edge = pow(1.0 - abs(dot(N, V)), 2.6);
        float light = pow(abs(dot(reflect(-V, N), normalize(vec3(-0.4, 0.8, 0.3)))), 17.0);
        float streak = pow(0.5 + 0.5 * sin(35.0 * atan(world.z, world.x) + world.y * 9.0 + t * 6.0), 9.0);
        vec3 color = vec3(0.035, 0.26, 0.43) + vec3(0.42, 0.66, 0.85) * (edge * 0.58 + light * 0.73 + streak * 0.18);
        gl_FragColor = vec4(color, strength * (0.17 + edge * 0.48 + streak * 0.16));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;

  return {
    mesh,
    update(time: number, level: number, age: number, strength: number) {
      const material = mesh.material;
      mesh.visible = strength > 0.001;
      if (!mesh.visible) return;
      mesh.position.y = level;
      material.uniforms.strength.value = strength;
      material.uniforms.t.value = time;
      const radius = 0.48 + age * 1.98;
      const height = (1.15 + Math.sin(age * Math.PI) * 0.84) * strength;
      for (let row = 0; row < rows; row++) {
        const lift = row / (rows - 1);
        for (let i = 0; i <= segments; i++) {
          const angle = i / segments * tau;
          const lobes = 0.56 + 0.38 * Math.pow(0.5 + 0.5 * Math.sin(angle * 12.0 + 0.58 * Math.cos(angle * 5.0)), 2) +
            0.12 * Math.sin(angle * 7.0 - 1.2);
          const r = radius + Math.pow(lift, 1.78) * (0.30 + lobes * 0.63);
          const y = height * Math.pow(lift, 1.07) * lobes;
          position.setXYZ(row * (segments + 1) + i,
            Math.cos(angle) * r, y, Math.sin(angle) * r * 0.83);
        }
      }
      position.needsUpdate = true;
    }
  };
}

function waterParticles() {
  const random = seeded(632336);
  const count = 100;
  const bubbleStart = 52;
  const records = Array.from({ length: count }, () => ({
    angle: random() * tau,
    delay: random() * 0.55,
    size: random(),
    speed: random(),
    radius: random(),
    tilt: random() * tau,
  }));
  const material = new T.ShaderMaterial({
    side: T.FrontSide, depthWrite: false, transparent: true,
    uniforms: { alpha: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 direction;
      varying vec3 normalView;
      void main() {
        vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        normalView = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        direction = -p.xyz;
        gl_Position = projectionMatrix * p;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 direction;
      varying vec3 normalView;
      uniform float alpha;
      void main() {
        vec3 N = normalize(normalView);
        vec3 V = normalize(direction);
        float facing = max(dot(N, V), 0.0);
        float edge = pow(1.0 - facing, 2.6);
        float light = pow(max(dot(N, normalize(vec3(-0.56, 0.63, 0.76))), 0.0), 22.0);
        vec3 color = vec3(0.024, 0.11, 0.26) + vec3(0.30, 0.58, 0.83) * edge + vec3(0.61, 0.82, 0.93) * light;
        gl_FragColor = vec4(color, alpha * (0.10 + edge * 0.66 + light * 0.63));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const mesh = new T.InstancedMesh(new T.SphereGeometry(1, 9, 6), material, count);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  const cursor = new T.Object3D();
  return {
    mesh,
    update(progress: number, time: number, level: number) {
      const strength = smooth(progress, 0.817, 0.832) * (1 - smooth(progress, 0.904, 0.945));
      mesh.visible = strength > 0.001;
      if (!mesh.visible) return;
      mesh.material.uniforms.alpha.value = strength;
      records.forEach((record, i) => {
        const bubble = i >= bubbleStart;
        const t = ((progress - (bubble ? 0.836 : 0.819)) / (bubble ? 0.090 : 0.052) - record.delay * 0.45);
        const fade = smooth(t, 0, 0.095) * (1 - smooth(t, 0.67, 1.09));
        const age = clamp(t, 0, 1.15);
        const spread = bubble ? (0.25 + record.radius * 1.81) : (0.28 + age * (0.78 + record.speed * 1.8));
        const height = bubble
          ? -0.37 - record.radius * 3.95 + age * (0.39 + record.speed * 2.27)
          : age * (2.65 + 4.93 * record.speed) - age * age * (2.1 + 6.08 * record.speed);
        const drift = bubble ? Math.sin(time * 1.8 + record.tilt + age * 7.0) * 0.18 : 0;
        cursor.position.set(
          spread * Math.cos(record.angle) + drift,
          level + (bubble ? Math.min(-0.08, height) : height),
          spread * Math.sin(record.angle) * 0.74 + drift * 0.35
        );
        cursor.rotation.set(record.tilt * 0.61, record.angle, -0.26 + record.radius * 0.52);
        const radius = (0.031 + record.size * record.size * (bubble ? 0.116 : 0.107)) * fade;
        cursor.scale.set(radius, radius * (bubble ? 1.08 : 1.7), radius);
        cursor.updateMatrix();
        mesh.setMatrixAt(i, cursor.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}

export function buildWater(scene: T.Scene) {
  const root = new T.Group();
  root.name = 'Ocean';
  scene.add(root);

  const liquidSurface = new T.Mesh(new T.PlaneGeometry(46, 36, 144, 112), surfaceMaterial());
  liquidSurface.rotation.x = -Math.PI / 2;
  liquidSurface.position.z = -3.2;
  liquidSurface.renderOrder = 5;
  liquidSurface.frustumCulled = false;
  root.add(liquidSurface);

  const splash = splashCrown();
  const particles = waterParticles();
  root.add(splash.mesh, particles.mesh);

  const conditioned = new Set<T.Material>();
  const wetClock = { value: 0 };
  const wetLevel = { value: -10 };
  const wetStrength = { value: 0 };

  return {
    root,
    condition(material: T.Material) {
      if (!(material instanceof T.MeshStandardMaterial) || conditioned.has(material)) return;
      conditioned.add(material);
      const oldCompile = material.onBeforeCompile.bind(material);
      const oldKey = material.customProgramCacheKey();
      material.customProgramCacheKey = () => oldKey + '|world-water-1';
      material.onBeforeCompile = (shader, renderer) => {
        oldCompile(shader, renderer);
        Object.assign(shader.uniforms, { wetClock, wetLevel, wetStrength });
        const bridge = /* glsl */ `
          varying vec3 waterObjectWorld;
          uniform float wetClock;
          uniform float wetLevel;
          uniform float wetStrength;
        `;
        shader.vertexShader = bridge + shader.vertexShader.replace('#include <project_vertex>', /* glsl */ `
          #include <project_vertex>
          vec4 displacedWorld = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            displacedWorld = instanceMatrix * displacedWorld;
          #endif
          waterObjectWorld = (modelMatrix * displacedWorld).xyz;
          float wetStipple = wetStrength * smoothstep(0.0, 0.42, wetLevel - waterObjectWorld.y);
          if (wetStipple > 0.0001) {
            // A position-dependent optical approximation. Object transforms and
            // geometry are unchanged, keeping physics reversible at the boundary.
            vec2 refraction = vec2(
              sin(waterObjectWorld.y * 5.2 + waterObjectWorld.z * 2.9 - wetClock * 1.8),
              cos(waterObjectWorld.x * 3.6 + waterObjectWorld.z * 3.04 + wetClock * 1.1)
            );
            gl_Position.xy += (refraction * 0.0028 + vec2(0.0, 0.013)) * wetStipple * gl_Position.w;
          }
        `);
        shader.fragmentShader = bridge + causticField + '\n' + shader.fragmentShader.replace('#include <opaque_fragment>', /* glsl */ `
          float immersion = (wetLevel - waterObjectWorld.y);
          if (wetStrength > 0.001 && immersion > 0.0) {
            float edge = smoothstep(0.0, 0.21, immersion) * wetStrength;
            float absorptionDistance = min(immersion, 9.0);
            vec3 attenuation = exp(-absorptionDistance * vec3(0.195, 0.065, 0.030));
            float threads = waterCaustic((waterObjectWorld.xz + waterObjectWorld.y * vec2(0.24, 0.19)) * 1.85, wetClock);
            vec3 waterLight = vec3(0.041, 0.168, 0.25) * threads * exp(-absorptionDistance * 0.14);
            vec3 fog = vec3(0.010, 0.062, 0.104) * (1.0 - attenuation.r);
            outgoingLight = mix(outgoingLight, outgoingLight * attenuation + fog + waterLight * (0.17 + 0.55 * outgoingLight.g), edge);
          }
          #include <opaque_fragment>
        `);
      };
      material.needsUpdate = true;
    },
    update(state: WaterState, camera: T.Camera) {
      const { progress, level, time, depth } = state;
      const arrival = smooth(progress, 0.757, 0.791);
      // The shared surface is still faintly visible from below in the deep shots.
      const farFade = 1 - smooth(progress, 0.893, 0.963) * 0.62;
      root.visible = arrival > 0.001;
      liquidSurface.position.y = level;
      const surf = liquidSurface.material.uniforms;
      surf.clock.value = time;
      surf.openness.value = arrival * farFade;
      surf.waterDepth.value = clamp(depth, 0, 1);
      const impactAge = clamp((progress - 0.82) / 0.082, 0, 1.24);
      const impact = smooth(progress, 0.819, 0.837) * (1 - smooth(progress, 0.854, 0.912));
      surf.impactAge.value = impactAge;
      surf.impactWeight.value = impact;
      splash.update(time, level, impactAge, impact * (1 - smooth(progress, 0.86, 0.884)));
      particles.update(progress, time, level);
      wetClock.value = time;
      wetLevel.value = level + Math.sin(time * 0.6) * Math.max(0, arrival) * 0.022;
      wetStrength.value = smooth(progress, 0.819, 0.845);
      // Retain a finite water mesh but keep its horizon inside the scene volume
      // while the camera descends below the air/water boundary.
      const horizon = smooth(progress, 0.797, 0.838);
      liquidSurface.scale.y = 0.22 + 0.78 * horizon;
      liquidSurface.position.z = 6.25 * (1 - horizon) - 3.2 * horizon;
    },
    dispose() {
      root.removeFromParent();
      for (const object of [liquidSurface, splash.mesh, particles.mesh]) {
        object.geometry.dispose();
        object.material.dispose();
      }
      conditioned.clear();
    }
  };
}
