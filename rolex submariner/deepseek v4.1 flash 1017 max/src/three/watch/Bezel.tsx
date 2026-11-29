import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  LinearMipmapLinearFilter,
  MeshPhysicalMaterial,
  RepeatWrapping,
  Shape,
  SRGBColorSpace,
  Vector2,
} from "three";
import type { WatchMaterials } from "../materials";
import { SPEC } from "../spec";
import { frame } from "../frameState";
import { extrudeCentered, flatRing, knurledRing } from "./geometry";
import { createCanvas, fbm } from "../textures";
import { underwaterPatch } from "../shaderUniforms";

/**
 * Rotating bezel: 18 ct yellow-gold coin-edge carrier, blue Cerachrom insert with
 * gold-filled graduations, and a gold-rimmed luminous pip. The insert texture is
 * drawn procedurally in polar space at high resolution (no external assets) with
 * a matching bump map so the graduations read as filled, machined detail rather
 * than a printed decal. The bezel rotates independently of the watch.
 */

const TAU = Math.PI * 2;

/** Ring geometry with polar UVs: u = angle / 2Ãâ‚¬, v = radial position 0..1. */
const polarRing = (inner: number, outer: number, segments = 512, radialSegments = 4): BufferGeometry => {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * TAU;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    for (let r = 0; r <= radialSegments; r++) {
      const t = r / radialSegments;
      const radius = inner + (outer - inner) * t;
      positions.push(cos * radius, sin * radius, 0);
      normals.push(0, 0, 1);
      uvs.push(1 - i / segments, t);
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let r = 0; r < radialSegments; r++) {
      const a = i * (radialSegments + 1) + r;
      const b = (i + 1) * (radialSegments + 1) + r;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  return geometry;
};

interface InsertTextures {
  map: CanvasTexture;
  bump: CanvasTexture;
}

const createInsertTextures = (): InsertTextures => {
  const W = 4096;
  const H = 512;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d")!;
  const bump = createCanvas(W, H);
  const bctx = bump.getContext("2d")!;

  // ceramic base — deep blue with a very subtle surface variation
  ctx.fillStyle = "#0a3d7b";
  ctx.fillRect(0, 0, W, H);
  const img = ctx.getImageData(0, 0, W, H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x += 2) {
      const i = (y * W + x) * 4;
      const n = (fbm(x * 0.004, y * 0.02, 3, 9) - 0.5) * 12;
      img.data[i] = Math.max(0, Math.min(255, img.data[i]! + n));
      img.data[i + 1] = Math.max(0, Math.min(255, img.data[i + 1]! + n * 1.1));
      img.data[i + 2] = Math.max(0, Math.min(255, img.data[i + 2]! + n * 1.2));
    }
  }
  ctx.putImageData(img, 0, 0);

  // dark edge falloff (the insert is recessed under the gold rim)
  const edgeL = ctx.createLinearGradient(0, 0, 0, H);
  edgeL.addColorStop(0, "rgba(3,14,28,0.55)");
  edgeL.addColorStop(0.16, "rgba(3,14,28,0.0)");
  edgeL.addColorStop(0.86, "rgba(3,14,28,0.0)");
  edgeL.addColorStop(1, "rgba(3,14,28,0.72)");
  ctx.fillStyle = edgeL;
  ctx.fillRect(0, 0, W, H);

  bctx.fillStyle = "#000000";
  bctx.fillRect(0, 0, W, H);

  const gold = (alpha = 1) => `rgba(206, 168, 105, ${alpha})`;
  const goldHi = (alpha = 1) => `rgba(238, 208, 150, ${alpha})`;
  const goldLo = (alpha = 1) => `rgba(150, 116, 63, ${alpha})`;

  const pxPerRad = W / TAU;

  /** Texture x for a watch-space bearing Î¸ (radians CCW from +X): mirrored so the
   *  image reads the right way round when viewed from the dial side. */
  const xAt = (theta: number): number => {
    const u = (((1 - theta / TAU) % 1) + 1) % 1;
    return u * W;
  };

  const drawTick = (theta: number, innerT: number, outerT: number, widthRad: number) => {
    const x = xAt(theta);
    const yInner = H * (1 - outerT);
    const w = Math.max(2, widthRad * pxPerRad);
    ctx.save();
    ctx.fillStyle = gold(1);
    ctx.fillRect(x - w / 2, yInner, w, H * (outerT - innerT));
    ctx.fillStyle = goldHi(0.85);
    ctx.fillRect(x - w / 2, yInner, w * 0.42, H * (outerT - innerT));
    ctx.fillStyle = goldLo(0.55);
    ctx.fillRect(x + w / 2 - w * 0.3, yInner, w * 0.3, H * (outerT - innerT));
    ctx.restore();
    bctx.fillStyle = "#ffffff";
    bctx.fillRect(x - w / 2, yInner, w, H * (outerT - innerT));
  };

  const drawNumeral = (theta: number, text: string) => {
    const x = xAt(theta);
    const y = H * 0.36; // centre of the outer gold band
    const size = H * 0.44;
    ctx.save();
    ctx.translate(x, y);
    // numerals are upright in polar space: their tops point radially outward
    ctx.font = `600 ${size}px "Inter", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = goldHi(1);
    ctx.fillText(text, 0, 0);
    ctx.restore();
    bctx.save();
    bctx.translate(x, y);
    bctx.font = `600 ${size}px "Inter", sans-serif`;
    bctx.textAlign = "center";
    bctx.textBaseline = "middle";
    bctx.fillStyle = "#ffffff";
    bctx.fillText(text, 0, 0);
    bctx.restore();
  };

  for (let m = 1; m <= 59; m++) {
    const theta = ((90 - m * 6) * Math.PI) / 180;
    const major = m % 5 === 0;
    const innerT = 0.055;
    const outerT = major ? 0.5 : 0.27;
    const widthRad = major ? 0.0185 : 0.0085;
    drawTick(theta, innerT, outerT, widthRad);
  }
  const numerals: Array<[number, string]> = [
    [10, "10"],
    [20, "20"],
    [30, "30"],
    [40, "40"],
    [50, "50"],
  ];
  for (const [m, label] of numerals) drawNumeral(((90 - m * 6) * Math.PI) / 180, label);

  // gold-filled insert rim glow near the outer edge
  ctx.strokeStyle = "rgba(186, 149, 88, 0.45)";
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 2, W, H - 4);

  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  map.wrapS = RepeatWrapping;
  map.minFilter = LinearMipmapLinearFilter;
  map.needsUpdate = true;
  const bumpTexture = new CanvasTexture(bump);
  bumpTexture.anisotropy = 4;
  bumpTexture.wrapS = RepeatWrapping;
  bumpTexture.needsUpdate = true;
  return { map, bump: bumpTexture };
};

export function Bezel({ materials }: { materials: WatchMaterials }): JSX.Element {
  const group = useRef<Group>(null);
  const insertGeom = useMemo(
    () => polarRing(SPEC.bezel.insertInnerRadius, SPEC.bezel.insertOuterRadius - 0.0004, 512, 4),
    [],
  );
  const knurlGeom = useMemo(
    () =>
      knurledRing(
        SPEC.bezel.insertOuterRadius - 0.0002,
        SPEC.bezel.outerRadius,
        0.00195,
        80,
        0.00022,
      ),
    [],
  );
  const topRimGeom = useMemo(() => flatRing(0.01955, 0.0203, 192), []);
  const innerRimGeom = useMemo(() => flatRing(0.01555, 0.01624, 192), []);

  const insertMaterial = useMemo(() => {
    const textures = createInsertTextures();
    const mat = new MeshPhysicalMaterial({
      name: "ceramic-insert",
      map: textures.map,
      bumpMap: textures.bump,
      bumpScale: 0.000035,
      color: new Color("#ffffff"),
      metalness: 0.0,
      roughness: 0.2,
      clearcoat: 0.62,
      clearcoatRoughness: 0.05,
      envMapIntensity: 0.85,
      specularIntensity: 1,
      ior: 1.6,
    });
    mat.onBeforeCompile = (shader) => underwaterPatch(shader);
    mat.customProgramCacheKey = () => "bezel-insert-v1";
    return mat;
  }, []);

  useEffect(
    () => () => {
      insertMaterial.map?.dispose();
      insertMaterial.bumpMap?.dispose();
      insertMaterial.dispose();
      insertGeom.dispose();
      knurlGeom.dispose();
      topRimGeom.dispose();
      innerRimGeom.dispose();
    },
    [insertMaterial, insertGeom, knurlGeom, topRimGeom, innerRimGeom],
  );

  const pip = useMemo(() => {
    const shape = new Shape();
    const w = 0.00215;
    const hOuter = 0.00235;
    const hInner = 0.00245;
    shape.moveTo(-w, hOuter);
    shape.quadraticCurveTo(0, hOuter + 0.00038, w, hOuter);
    shape.lineTo(w * 0.82, hInner * 0.2);
    shape.quadraticCurveTo(0, -hInner, -w * 0.82, hInner * 0.2);
    shape.closePath();
    return extrudeCentered(shape, 0.00026, { bevel: 0.00007, curveSegments: 24 });
  }, []);

  useFrame(() => {
    const g = group.current;
    if (!g) return;
    g.rotation.z = frame.mech.bezelAngle;
    g.position.z = frame.assembly.frontOpen * 0.046;
  });

  const pipY = 0.0179;

  return (
    <group ref={group} name="bezelAssembly" userData={{ componentId: "bezel" }}>
      {/* gold coin-edge carrier */}
      <mesh geometry={knurlGeom} material={materials.goldBezel} position={[0, 0, 0.0006]} />
      <mesh geometry={topRimGeom} material={materials.goldPolished} position={[0, 0, 0.00156]} />
      <mesh geometry={innerRimGeom} material={materials.goldPolished} position={[0, 0, 0.00156]} />
      {/* knurled teeth are cut around the full circumference; a thin polished band
          closes the underside against the case */}
      <mesh material={materials.goldPolished} position={[0, 0, -0.00042]}>
        <torusGeometry args={[0.0201, 0.00045, 16, 192]} />
      </mesh>
      <mesh position={[0, 0, 0.0012]} material={materials.goldDeep}>
        <torusGeometry args={[0.02015, 0.00035, 16, 192]} />
      </mesh>

      {/* blue Cerachrom insert */}
      <mesh geometry={insertGeom} material={insertMaterial} position={[0, 0, SPEC.bezel.insertZ]} />

      {/* luminous pip at 12 with gold surround — separates with the bezel */}
      <group position={[0, pipY, SPEC.bezel.insertZ + 0.00002]}>
        <mesh geometry={pip} material={materials.goldPolished} position={[0, 0, 0.00011]} />
        <mesh material={materials.lumeFaint} position={[0, 0, 0.0003]} scale={[1, 1, 0.42]}>
          <sphereGeometry args={[0.00092, 24, 12]} />
        </mesh>
        <mesh material={materials.goldPolished} position={[0, 0, 0.00004]}>
          <torusGeometry args={[0.00102, 0.0001, 10, 36]} />
        </mesh>
      </group>
      <group visible={false} userData={{ componentId: "pip" }} />
    </group>
  );
}

void DoubleSide;
void ExtrudeGeometry;
void Vector2;




