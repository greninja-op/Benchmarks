import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DEFAULT_EXPLODED_OFFSETS, SAPPHIRE_IOR } from '../timeline/constants';
import { createCyclopsOpticalMaterial } from '../shaders/cyclopsShader';
import {
  REQUIRED_NODE_NAMES,
  type RequiredNodeName,
  type Vec3Tuple,
  type WatchManifest,
} from '../types/watch';
import { buildProxyWatch } from './proxyWatch';

export interface LoadedSubNodes {
  crystalGasket: THREE.Object3D | null;
  crystalGasketBasePos: THREE.Vector3 | null;
  crystalGasketExplodedOffset: THREE.Vector3;
  centerWheel: THREE.Object3D | null;
  centerWheelBaseQuat: THREE.Quaternion | null;
  thirdWheel: THREE.Object3D | null;
  thirdWheelBaseQuat: THREE.Quaternion | null;
  fourthWheel: THREE.Object3D | null;
  fourthWheelBaseQuat: THREE.Quaternion | null;
  escapeWheel: THREE.Object3D | null;
  escapeWheelBaseQuat: THREE.Quaternion | null;
  palletFork: THREE.Object3D | null;
  palletForkBaseQuat: THREE.Quaternion | null;
}

export interface LoadedWatchAsset {
  root: THREE.Group;
  nodes: Record<RequiredNodeName, THREE.Object3D>;
  parentNames: Record<RequiredNodeName, RequiredNodeName | null>;
  basePositions: Record<RequiredNodeName, THREE.Vector3>;
  baseQuaternions: Record<RequiredNodeName, THREE.Quaternion>;
  baseScales: Record<RequiredNodeName, THREE.Vector3>;
  /** Absolute watch-space exploded offset per node (meters, Three.js Y-up). */
  explodedOffsets: Record<RequiredNodeName, THREE.Vector3>;
  subNodes: LoadedSubNodes;
  lumeMaterials: THREE.MeshStandardMaterial[];
  sapphireMaterials: THREE.MeshPhysicalMaterial[];
  cyclopsShaderMaterial: THREE.ShaderMaterial | null;
  isGlbLoaded: boolean;
  missingNodes: string[];
  manifest: WatchManifest | null;
  dispose: () => void;
}

function blenderToThreeVec(v: Vec3Tuple): Vec3Tuple {
  // Blender Upright Watch Space (+X=3h, -Y=front, +Z=12h) -> Three.js Y-up (+X=3h, +Y=12h, +Z=front)
  return [v[0], v[2], -v[1]];
}

function extractExplodedOffset(
  nodeName: RequiredNodeName,
  manifest: WatchManifest | null,
): THREE.Vector3 {
  const entry = manifest?.nodes?.[nodeName];
  if (entry) {
    if (entry.exploded_offset_three) {
      return new THREE.Vector3(...entry.exploded_offset_three);
    }
    if (entry.exploded_offset_watch) {
      const converted =
        manifest?.space === 'three_yup'
          ? entry.exploded_offset_watch
          : blenderToThreeVec(entry.exploded_offset_watch);
      return new THREE.Vector3(...converted);
    }
    if (entry.exploded_offset) {
      const converted =
        manifest?.space === 'blender_upright'
          ? blenderToThreeVec(entry.exploded_offset)
          : entry.exploded_offset;
      return new THREE.Vector3(...converted);
    }
  }
  return new THREE.Vector3(...DEFAULT_EXPLODED_OFFSETS[nodeName]);
}

function isDescendantOf(obj: THREE.Object3D, candidateParent: THREE.Object3D): boolean {
  let cur = obj.parent;
  while (cur) {
    if (cur === candidateParent) return true;
    cur = cur.parent;
  }
  return false;
}

function collectNodes(
  root: THREE.Group,
  manifest: WatchManifest | null,
  isGlbLoaded: boolean,
): Omit<LoadedWatchAsset, 'isGlbLoaded' | 'manifest' | 'dispose'> {
  const found = new Map<string, THREE.Object3D>();
  root.traverse((obj) => {
    if (obj.name && !found.has(obj.name)) {
      found.set(obj.name, obj);
    }
  });
  found.set('watchRoot', root);

  const nodes = {} as Record<RequiredNodeName, THREE.Object3D>;
  const parentNames = {} as Record<RequiredNodeName, RequiredNodeName | null>;
  const basePositions = {} as Record<RequiredNodeName, THREE.Vector3>;
  const baseQuaternions = {} as Record<RequiredNodeName, THREE.Quaternion>;
  const baseScales = {} as Record<RequiredNodeName, THREE.Vector3>;
  const explodedOffsets = {} as Record<RequiredNodeName, THREE.Vector3>;
  const missingNodes: string[] = [];

  for (const name of REQUIRED_NODE_NAMES) {
    let obj = found.get(name);
    if (!obj) {
      missingNodes.push(name);
      if (isGlbLoaded) {
        console.error(`[Submariner GLB] Missing required node: "${name}"`);
      }
      obj = new THREE.Group();
      obj.name = name;
      root.add(obj);
    }
    nodes[name] = obj;
    basePositions[name] = obj.position.clone();
    baseQuaternions[name] = obj.quaternion.clone();
    baseScales[name] = obj.scale.clone();
    explodedOffsets[name] = extractExplodedOffset(name, manifest);
  }

  // Detect true hierarchy parenting (e.g., bezelInsert & pip nested inside bezelCarrier!)
  for (const name of REQUIRED_NODE_NAMES) {
    parentNames[name] = null;
    if (name === 'watchRoot') continue;
    const obj = nodes[name];
    for (const candidate of REQUIRED_NODE_NAMES) {
      if (candidate === 'watchRoot' || candidate === name) continue;
      if (isDescendantOf(obj, nodes[candidate])) {
        parentNames[name] = candidate;
        break;
      }
    }
  }

  // Locate optional articulated sub-nodes from high-detail GLB
  const crystalGasket =
    found.get('seals_crystalGasket') ?? found.get('crystalGasket') ?? null;
  const centerWheel = found.get('gearTrain_centerWheel') ?? null;
  const thirdWheel = found.get('gearTrain_thirdWheel') ?? null;
  const fourthWheel = found.get('gearTrain_fourthWheel') ?? null;
  const escapeWheel = found.get('escapement_escapeWheel') ?? null;
  const palletFork = found.get('escapement_palletFork') ?? null;

  const crystalGasketOffsetArr =
    manifest?.children?.seals_crystalGasket?.exploded_offset_three ?? [0, 0, 0.0405];

  const subNodes: LoadedSubNodes = {
    crystalGasket,
    crystalGasketBasePos: crystalGasket ? crystalGasket.position.clone() : null,
    crystalGasketExplodedOffset: new THREE.Vector3(...crystalGasketOffsetArr),
    centerWheel,
    centerWheelBaseQuat: centerWheel ? centerWheel.quaternion.clone() : null,
    thirdWheel,
    thirdWheelBaseQuat: thirdWheel ? thirdWheel.quaternion.clone() : null,
    fourthWheel,
    fourthWheelBaseQuat: fourthWheel ? fourthWheel.quaternion.clone() : null,
    escapeWheel,
    escapeWheelBaseQuat: escapeWheel ? escapeWheel.quaternion.clone() : null,
    palletFork,
    palletForkBaseQuat: palletFork ? palletFork.quaternion.clone() : null,
  };

  // Refine optical, lume, and anisotropy properties on real GLB materials
  const lumeSet = new Set<THREE.MeshStandardMaterial>();
  const sapphireSet = new Set<THREE.MeshPhysicalMaterial>();
  let dateAlbedoMap: THREE.Texture | null = null;
  let dialAlbedoMap: THREE.Texture | null = null;

  // First pass: capture live GLB dateDisc & dial albedo maps for optical 2.45x Cyclops shader
  if (isGlbLoaded) {
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!(m instanceof THREE.MeshStandardMaterial)) continue;
        const lower = (m.name || '').toLowerCase();
        if (lower.includes('date_disc') && m.map && !dateAlbedoMap) {
          dateAlbedoMap = m.map;
        }
        if (lower.includes('dial_blue') && m.map && !dialAlbedoMap) {
          dialAlbedoMap = m.map;
        }
      }
    });
  }

  let cyclopsShaderMaterial: THREE.ShaderMaterial | null = null;
  if (isGlbLoaded && (dateAlbedoMap || dialAlbedoMap)) {
    cyclopsShaderMaterial = createCyclopsOpticalMaterial(dateAlbedoMap, dialAlbedoMap);
  }

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;

    // Maximize texture filtering sharpness across grazing watch macros
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const isCyclopsMesh =
      isGlbLoaded && (isDescendantOf(obj, nodes.cyclops) || obj.name === 'cyclops');

    if (isCyclopsMesh && cyclopsShaderMaterial) {
      obj.material = cyclopsShaderMaterial;
      obj.renderOrder = 14;
      return;
    }

    for (let mi = 0; mi < mats.length; mi++) {
      const m = mats[mi];
      if (!m) continue;
      const lower = (m.name || '').toLowerCase();

      if (m instanceof THREE.MeshStandardMaterial) {
        if (m.map) m.map.anisotropy = 16;
        if (m.normalMap) m.normalMap.anisotropy = 16;
        if (m.roughnessMap) m.roughnessMap.anisotropy = 16;
        if (m.metalnessMap) m.metalnessMap.anisotropy = 16;
      }

      if (lower.includes('lume') || lower.includes('chromalight')) {
        if (m instanceof THREE.MeshStandardMaterial) {
          m.toneMapped = false;
          m.emissive.set('#56CFFF');
          m.emissiveIntensity = 0.0;
          lumeSet.add(m);
        }
      } else if (lower.includes('sapphire') || lower.includes('crystal_lec')) {
        if (m instanceof THREE.MeshPhysicalMaterial && isGlbLoaded) {
          // Flat AR-coated sapphire crystal: keep RAZOR-SHARP dial legibility (zero mip-blur
          // or milky haze from nested Three.js transmission passes!) with crisp Fresnel sheen.
          m.transmission = 0.0;
          m.transparent = true;
          m.opacity = lower.includes('lec') ? 0.04 : 0.055;
          m.ior = SAPPHIRE_IOR;
          m.thickness = 0.0;
          m.roughness = lower.includes('lec') ? 0.04 : 0.012;
          m.clearcoat = 1.0;
          m.clearcoatRoughness = 0.015;
          m.reflectivity = 0.85;
          m.depthWrite = false;
          m.envMapIntensity = 0.65;
          m.needsUpdate = true;
          sapphireSet.add(m);
        }
      } else if (m instanceof THREE.MeshPhysicalMaterial && isGlbLoaded) {
        // Fine-tune PBR response to converge on Tier-2 Cycles OptiX AgX renders
        if (lower.includes('gold_polished')) {
          m.color.set('#EBC369');
          m.roughness = Math.min(m.roughness, 0.055);
          m.envMapIntensity = 1.24;
        } else if (lower.includes('steel_polished')) {
          m.color.set('#E4E8EC');
          m.roughness = Math.min(m.roughness, 0.045);
          m.envMapIntensity = 1.18;
        } else if (lower.includes('steel_brushed') || lower.includes('caseback_brush')) {
          m.color.set('#D8DDE2');
          m.envMapIntensity = 1.08;
        } else if (lower.includes('dial_blue')) {
          // Electric cobalt-royal sunray match to Tier-2 Cycles (01_front_ortho.png)!
          // Note: metalness=1.0 multiplies diffuse to 0 so lowering metalness slightly +
          // front studio wrap lighting reveals vibrant royal cobalt sunray bowtie!
          m.metalness = 0.62;
          m.clearcoat = 0.35;
          m.clearcoatRoughness = 0.09;
          m.envMapIntensity = 1.05;
        } else if (lower.includes('cerachrom')) {
          m.clearcoat = 0.92;
          m.clearcoatRoughness = 0.045;
          m.envMapIntensity = 0.96;
        } else if (lower.includes('ruby')) {
          m.color.set('#D21652');
          m.transmission = 0.0;
          m.transparent = true;
          m.opacity = 0.88;
          m.roughness = 0.04;
          m.clearcoat = 1.0;
          m.envMapIntensity = 1.2;
        } else if (lower.includes('parachrom')) {
          m.color.set('#227BFF');
          m.roughness = 0.14;
          m.envMapIntensity = 1.3;
        } else if (lower.includes('anodized_red')) {
          m.color.set('#C4192B');
          m.envMapIntensity = 1.2;
        }
      }
    }
  });

  return {
    root,
    nodes,
    parentNames,
    basePositions,
    baseQuaternions,
    baseScales,
    explodedOffsets,
    subNodes,
    lumeMaterials: Array.from(lumeSet),
    sapphireMaterials: Array.from(sapphireSet),
    cyclopsShaderMaterial,
    missingNodes,
  };
}

function assetUrl(relativePath: string): string {
  const base = import.meta.env.BASE_URL || './';
  const prefix = base.endsWith('/') ? base : `${base}/`;
  return `${prefix}${relativePath.replace(/^\/+/, '')}`;
}

/**
 * Loads ./models/submariner_126613lb.glb + ./models/watch_manifest.json when present
 * (subpath-safe via Vite BASE_URL).
 * Reports streaming progress so the app shows a luxury loader (ZERO flash of proxy watch!).
 * Falls back to procedural 28-node proxy watch ONLY if the GLB genuinely fails/404s.
 */
export async function loadWatchAsset(
  onProgress?: (fraction: number, label: string) => void,
): Promise<LoadedWatchAsset> {
  const manifestUrl = assetUrl('models/watch_manifest.json');
  const glbUrl = assetUrl('models/submariner_126613lb.glb');
  let manifest: WatchManifest | null = null;
  onProgress?.(0.04, 'Reading horological manifest…');
  try {
    const manifestRes = await fetch(manifestUrl, {
      cache: 'no-store',
    });
    if (manifestRes.ok) {
      const contentType = manifestRes.headers.get('content-type') || '';
      if (contentType.includes('json')) {
        manifest = (await manifestRes.json()) as WatchManifest;
      }
    }
  } catch {
    manifest = null;
  }

  let hasGlb = false;
  try {
    const glbHead = await fetch(glbUrl, {
      method: 'HEAD',
      cache: 'no-store',
    });
    const contentType = glbHead.headers.get('content-type') || '';
    hasGlb = glbHead.ok && !contentType.includes('text/html');
  } catch {
    hasGlb = false;
  }

  if (hasGlb) {
    try {
      onProgress?.(0.08, 'Streaming 126613LB geometry…');
      const loader = new GLTFLoader();
      const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
        loader.load(
          glbUrl,
          (loaded) => resolve(loaded),
          (evt) => {
            if (evt.total > 0) {
              const frac = 0.08 + (evt.loaded / evt.total) * 0.82;
              onProgress?.(
                Math.min(0.9, frac),
                `Loading 126613LB (${Math.round((evt.loaded / evt.total) * 100)}%)`,
              );
            }
          },
          (err) => reject(err),
        );
      });

      onProgress?.(0.94, 'Calibrating optics & materials…');
      const root = new THREE.Group();
      root.name = 'watchRoot';
      const inner = gltf.scene;
      inner.name =
        inner.name === 'watchRoot' ? 'watchRootInner' : inner.name || 'gltfScene';
      root.add(inner);

      const collected = collectNodes(root, manifest, true);
      onProgress?.(1.0, 'Ready');
      return {
        ...collected,
        isGlbLoaded: true,
        manifest,
        dispose: () => {
          root.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
              obj.geometry?.dispose();
              const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
              for (const m of mats) m?.dispose();
            }
          });
        },
      };
    } catch (err) {
      console.error('[Submariner GLB] Failed to load GLB, falling back to proxy:', err);
    }
  }

  onProgress?.(0.85, 'Building procedural reference model…');
  const proxy = buildProxyWatch();
  const collected = collectNodes(proxy.root, manifest, false);
  onProgress?.(1.0, 'Ready');
  return {
    ...collected,
    isGlbLoaded: false,
    manifest,
    dispose: proxy.dispose,
  };
}
