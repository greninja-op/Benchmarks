import * as THREE from 'three';
import { WATCH_DIM } from '../constants';
import type { WatchMaterialBundle } from '../materials/watchMaterials';
import type { WatchTextureBundle } from '../textures';

export interface CrystalAssembly {
  crystalGroup: THREE.Group;
  cyclopsGroup: THREE.Group;
  cyclopsUniforms: {
    uDateAngle: { value: number };
    uMagnification: { value: number };
    uLumeDim: { value: number };
    uWaterActive: { value: number };
    uWaterLevel: { value: number };
  };
  dispose: () => void;
}

/**
 * Sapphire crystal + curved beveled Cyclops lens assembly.
 *
 * Optical strategy (per Brief p15 "avoid double refraction artifacts"):
 * - Flat sapphire crystal uses low-opacity physical dielectric glass (IOR 1.76, clearcoat)
 *   so dial, hands, and text stay razor-sharp with crisp softbox specular glints.
 * - Cyclops lens combines:
 *     1) Sculpted rounded-rectangle beveled glass shell (Fresnel rim + specular arc)
 *     2) Custom optical magnifier shader directly underneath the curved dome that
 *        projects the view ray through Snell's law (~IOR 1.76) onto the live date disc
 *        texture rotated by `uDateAngle` (~2.5x magnification + edge barrel distortion
 *        + subtle blue-white sapphire rim sheen + chromatic micro-dispersion).
 */
export function buildCrystalAssembly(
  mats: WatchMaterialBundle,
  tex: WatchTextureBundle
): CrystalAssembly {
  const disposables: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  const crystalGroup = new THREE.Group();
  crystalGroup.name = 'crystal';

  // 1. Flat beveled sapphire crystal cylinder
  const crystalProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0001, WATCH_DIM.crystalBottomZ),
    new THREE.Vector2(WATCH_DIM.crystalRadius, WATCH_DIM.crystalBottomZ),
    new THREE.Vector2(WATCH_DIM.crystalRadius, WATCH_DIM.crystalTopZ - 0.00045),
    new THREE.Vector2(WATCH_DIM.crystalRadius - 0.00045, WATCH_DIM.crystalTopZ),
    new THREE.Vector2(0.0001, WATCH_DIM.crystalTopZ),
  ];
  const crystalGeo = track(new THREE.LatheGeometry(crystalProfile, 96));
  crystalGeo.rotateX(Math.PI / 2);
  const crystalMesh = new THREE.Mesh(crystalGeo, mats.sapphireCrystal);
  crystalMesh.renderOrder = 10;
  crystalGroup.add(crystalMesh);

  // Crisp bright beveled sapphire edge refraction ring (classic Rolex edge halo!)
  const rimEdgeGeo = track(new THREE.TorusGeometry(WATCH_DIM.crystalRadius - 0.00024, 0.00022, 16, 96));
  const rimEdgeMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#E3F0FC'),
    metalness: 0.25,
    roughness: 0.06,
    transparent: true,
    opacity: 0.42,
    ior: 1.76,
    envMapIntensity: 2.0,
    depthWrite: false,
  });
  const rimEdge = new THREE.Mesh(rimEdgeGeo, rimEdgeMat);
  rimEdge.position.z = WATCH_DIM.crystalTopZ - 0.00018;
  rimEdge.renderOrder = 11;
  crystalGroup.add(rimEdge);

  // Translucent crystal gasket ring (visible especially during Phase 05 explosion)
  const cGasketGeo = track(new THREE.TorusGeometry(WATCH_DIM.crystalRadius + 0.00005, 0.00032, 12, 96));
  const cGasketMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#DCE4EC'),
    roughness: 0.42,
    metalness: 0.08,
    transparent: true,
    opacity: 0.85,
  });
  const cGasket = new THREE.Mesh(cGasketGeo, cGasketMat);
  cGasket.position.z = WATCH_DIM.crystalBottomZ + 0.00018;
  crystalGroup.add(cGasket);

  // 2. Curved rectangular beveled Cyclops magnifying lens over 3 o'clock
  const cyclopsGroup = new THREE.Group();
  cyclopsGroup.name = 'cyclops';
  cyclopsGroup.position.set(
    WATCH_DIM.cyclopsCenterX,
    WATCH_DIM.cyclopsCenterY,
    WATCH_DIM.crystalTopZ
  );

  // Rounded-rectangle helper shape
  const makeRoundedRect = (w: number, h: number, r: number): THREE.Shape => {
    const s = new THREE.Shape();
    const hw = w / 2;
    const hh = h / 2;
    s.moveTo(-hw + r, -hh);
    s.lineTo(hw - r, -hh);
    s.quadraticCurveTo(hw, -hh, hw, -hh + r);
    s.lineTo(hw, hh - r);
    s.quadraticCurveTo(hw, hh, hw - r, hh);
    s.lineTo(-hw + r, hh);
    s.quadraticCurveTo(-hw, hh, -hw, hh - r);
    s.lineTo(-hw, -hh + r);
    s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
    return s;
  };

  const w = WATCH_DIM.cyclopsWidth;
  const h = WATCH_DIM.cyclopsHeight;
  const outerShape = makeRoundedRect(w, h, 0.00145);

  const shellGeo = track(
    new THREE.ExtrudeGeometry(outerShape, {
      depth: 0.00055,
      bevelEnabled: true,
      bevelThickness: 0.00085,
      bevelSize: 0.00048,
      bevelSegments: 6,
      curveSegments: 16,
    })
  );
  // Gently pillow-dome top surface for authentic Cyclops specular gleam
  const sp = shellGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sp.count; i++) {
    const px = sp.getX(i);
    const py = sp.getY(i);
    const pz = sp.getZ(i);
    if (pz > 0.0002) {
      const nx = Math.min(1, Math.abs(px) / (w * 0.52));
      const ny = Math.min(1, Math.abs(py) / (h * 0.52));
      const dome = Math.max(0, 1 - (nx * nx + ny * ny) * 0.45) * 0.00048;
      sp.setZ(i, pz + dome);
    }
  }
  sp.needsUpdate = true;
  shellGeo.computeVertexNormals();

  const shellMesh = new THREE.Mesh(shellGeo, mats.cyclopsShell);
  shellMesh.renderOrder = 14;
  cyclopsGroup.add(shellMesh);

  // Inner optical magnification aperture shader plane (samples ACTUAL dateDisc texture!)
  const cyclopsUniforms = {
    uDateMap: { value: tex.dateDiscColor },
    uDateAngle: { value: -((27 / 31) * Math.PI * 2) },
    uMagnification: { value: 1.92 },
    uApertureCenterX: { value: WATCH_DIM.cyclopsCenterX },
    uDateOuterR: { value: WATCH_DIM.dateDiscOuterR },
    uLumeDim: { value: 0.0 },
    uWaterActive: { value: 0.0 },
    uWaterLevel: { value: -0.022 },
  };

  const opticsMat = new THREE.ShaderMaterial({
    uniforms: cyclopsUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 vLocalUv;
      varying vec3 vWorldPos;
      varying vec3 vLocalNormal;
      varying vec3 vWorldNormal;
      void main() {
        vLocalUv = uv * 2.0 - 1.0;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vLocalNormal = normalize(vec3(vLocalUv.x * 0.35, vLocalUv.y * 0.35, 1.0));
        vWorldNormal = normalize(mat3(modelMatrix) * vLocalNormal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uDateMap;
      uniform float uDateAngle;
      uniform float uMagnification;
      uniform float uApertureCenterX;
      uniform float uDateOuterR;
      uniform float uLumeDim;
      uniform float uWaterActive;
      uniform float uWaterLevel;
      varying vec2 vLocalUv;
      varying vec3 vWorldPos;
      varying vec3 vLocalNormal;
      varying vec3 vWorldNormal;

      // Rounded-rectangle SDF for smooth feathered Cyclops glass boundary
      float sdRoundedBox(vec2 p, vec2 b, float r) {
        vec2 q = abs(p) - b + r;
        return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
      }

      vec3 sampleDate(vec2 apertureLocalMeters) {
        // World watch-XY offset from dial center
        vec2 discPos = vec2(uApertureCenterX, 0.0) + apertureLocalMeters;
        // Exact inverse rotation matching dateDisc.rotation.z = uDateAngle!
        // Note: GLSL mat2(a,b,c,d) is column-major -> col0=(a,b), col1=(c,d).
        // Rotating CCW by (-uDateAngle) is mat2(cos, sin, -sin, cos).
        float ang = -uDateAngle;
        float ca = cos(ang);
        float sa = sin(ang);
        vec2 rotPos = mat2(ca, sa, -sa, ca) * discPos;
        vec2 texUv = 0.5 + (rotPos / uDateOuterR) * 0.49;
        return texture2D(uDateMap, texUv).rgb;
      }

      void main() {
        vec2 p = vLocalUv * vec2(0.5, 0.382);
        float d = sdRoundedBox(p, vec2(0.49, 0.37), 0.16);
        if (d > 0.005) discard;
        float alphaEdge = smoothstep(0.005, -0.028, d);

        // Compute parallax refraction shift from actual viewing ray
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float ndotv = max(0.0, dot(vWorldNormal, viewDir));
        float fresnel = pow(1.0 - ndotv, 3.2);

        // Barrel distortion near lens rim simulates thick convex sapphire bubble
        float r2 = dot(vLocalUv, vLocalUv);
        float barrel = 1.0 + 0.14 * r2;
        vec2 lensMeters = vLocalUv * vec2(${(w * 0.47).toFixed(5)}, ${(h * 0.47).toFixed(5)});
        vec2 refrOffset = (vec2(-vWorldNormal.x, -vWorldNormal.y) * 0.00018);
        vec2 magPos = (lensMeters * barrel) / uMagnification + refrOffset;

        // Slight sapphire edge chromatic dispersion (realistic macro lens detail!)
        float caAmt = 0.000045 * r2;
        float rC = sampleDate(magPos + vec2(caAmt, 0.0)).r;
        float gC = sampleDate(magPos).g;
        float bC = sampleDate(magPos - vec2(caAmt, 0.0)).b;
        vec3 dateCol = vec3(rC, gC, bC);

        // Inner dark chamfered bezel recess shadow around the date aperture window
        float winDist = sdRoundedBox(magPos, vec2(${(WATCH_DIM.dateWindowWidth * 0.495).toFixed(5)}, ${(WATCH_DIM.dateWindowHeight * 0.495).toFixed(5)}), 0.00018);
        if (winDist > 0.0) {
          // Outer blue dial ring framing inside the Cyclops magnification
          float frame = smoothstep(0.00038, 0.00004, winDist);
          vec3 dialBlue = vec3(0.02, 0.16, 0.44);
          vec3 frameCol = mix(dialBlue, vec3(0.05, 0.18, 0.42), frame);
          dateCol = mix(frameCol, vec3(0.75, 0.82, 0.90) * 0.55, smoothstep(0.00015, 0.0, winDist) * 0.8);
        } else {
          // Subtle inner shadow hugging top/left edge of recessed aperture
          float bevelShade = smoothstep(-0.00036, 0.0, winDist);
          dateCol *= (1.0 - bevelShade * 0.24);
        }

        // Studio lighting response (dims naturally in Chromalight darkness — date MUST NOT glow!)
        float envBrightness = mix(1.02, 0.075, uLumeDim);
        dateCol *= envBrightness;

        // Underwater tint if submerged
        if (uWaterActive > 0.001 && vWorldPos.y < uWaterLevel) {
          dateCol *= vec3(0.72, 0.94, 1.15);
        }

        // Sapphire AR crisp edge halo + Fresnel blue sheen
        float rimGlow = smoothstep(-0.095, -0.008, d) * (1.0 - smoothstep(-0.008, 0.005, d));
        vec3 finalCol = dateCol + vec3(0.72, 0.87, 1.0) * (fresnel * 0.36 + rimGlow * 0.28) * mix(1.0, 0.18, uLumeDim);

        gl_FragColor = vec4(finalCol, alphaEdge);
      }
    `,
  });

  const opticsGeo = track(new THREE.PlaneGeometry(w * 0.96, h * 0.96, 1, 1));
  const opticsMesh = new THREE.Mesh(opticsGeo, opticsMat);
  opticsMesh.position.z = 0.00032;
  opticsMesh.renderOrder = 13;
  cyclopsGroup.add(opticsMesh);

  // Subtle top specular curved highlight arc on Cyclops glass
  const rimHighlightGeo = track(
    new THREE.BufferGeometry().setFromPoints(
      outerShape.getPoints(48).map((p) => new THREE.Vector3(p.x * 1.02, p.y * 1.02, 0.00028))
    )
  );
  const rimHighlightMat = new THREE.LineBasicMaterial({
    color: new THREE.Color('#E8F3FF'),
    transparent: true,
    opacity: 0.45,
  });
  const rimLine = new THREE.LineLoop(rimHighlightGeo, rimHighlightMat);
  rimLine.renderOrder = 15;
  cyclopsGroup.add(rimLine);

  crystalGroup.add(cyclopsGroup);

  return {
    crystalGroup,
    cyclopsGroup,
    cyclopsUniforms,
    dispose: () => {
      disposables.forEach((g) => g.dispose());
      rimEdgeMat.dispose();
      cGasketMat.dispose();
      opticsMat.dispose();
      rimHighlightMat.dispose();
    },
  };
}
