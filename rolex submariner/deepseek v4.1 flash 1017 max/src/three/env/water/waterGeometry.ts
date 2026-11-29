import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from "three";
import { mulberry32 } from "../../../core/math";

/**
 * Geometry builders for the water system.
 *
 * The main surface is a *radial* disc rather than a regular grid: vertex density
 * falls off exponentially from the world entry point, so the impact crater, the
 * ripple rings and the splash deformation resolve to a few millimetres exactly
 * where the watch crosses the surface, while the outer rim still reaches a
 * distant horizon with a modest triangle budget (~18k triangles). The disc is
 * centred on the entry point and lies at y = 0.
 *
 * Everything is deterministic: no randomness survives at runtime. Particles are
 * seeded once with a fixed PRNG and their positions are evaluated analytically in
 * the vertex shaders from scroll progress, so there is no integration state that
 * could drift when the user scrolls backwards.
 */

export interface WaterDiscOptions {
  /** Outer radius in metres — wide enough to read as a horizon under haze. */
  radius?: number;
  rings?: number;
  segments?: number;
  /** Radius of the first ring; the centre is closed with a small fan. */
  innerRadius?: number;
}

export const createWaterDiscGeometry = (options: WaterDiscOptions = {}): BufferGeometry => {
  const radius = options.radius ?? 14;
  const rings = options.rings ?? 84;
  const segments = options.segments ?? 112;
  const innerRadius = options.innerRadius ?? 0.0035;

  const positions = new Float32Array((1 + rings * segments) * 3);
  // centre vertex
  positions[0] = 0;
  positions[1] = 0;
  positions[2] = 0;

  const ratio = radius / innerRadius;
  for (let ring = 0; ring < rings; ring++) {
    const t = rings <= 1 ? 1 : ring / (rings - 1);
    const r = innerRadius * Math.pow(ratio, t);
    for (let s = 0; s < segments; s++) {
      const a = (s / segments) * Math.PI * 2;
      const i = (1 + ring * segments + s) * 3;
      positions[i] = Math.cos(a) * r;
      positions[i + 1] = 0;
      positions[i + 2] = Math.sin(a) * r;
    }
  }

  const maxVertex = 1 + rings * segments;
  if (maxVertex > 65535) throw new Error("water disc exceeds 16-bit index range");
  const indexCount = segments * (1 + (rings - 1) * 6);
  const indices = new Uint16Array(indexCount);
  let k = 0;
  // centre fan (wound so the front face points +Y)
  for (let s = 0; s < segments; s++) {
    const a = 1 + s;
    const b = 1 + ((s + 1) % segments);
    indices[k++] = 0;
    indices[k++] = b;
    indices[k++] = a;
  }
  // quad bands (wound so the front face points +Y)
  for (let ring = 0; ring < rings - 1; ring++) {
    const rowA = 1 + ring * segments;
    const rowB = 1 + (ring + 1) * segments;
    for (let s = 0; s < segments; s++) {
      const s1 = (s + 1) % segments;
      const a = rowA + s;
      const b = rowA + s1;
      const c = rowB + s;
      const d = rowB + s1;
      indices[k++] = a;
      indices[k++] = b;
      indices[k++] = c;
      indices[k++] = b;
      indices[k++] = d;
      indices[k++] = c;
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setIndex(new BufferAttribute(indices, 1));
  geometry.boundingSphere = new Sphere(new Vector3(0, 0, 0), radius + 1);
  return geometry;
};

/** Flat square in the XZ plane at y = 0, used for ripple / foam overlays. */
export const createFlatPlane = (size: number, segments = 1): BufferGeometry => {
  const geometry = new BufferGeometry();
  const half = size * 0.5;
  const positions = new Float32Array([-half, 0, -half, half, 0, -half, half, 0, half, -half, 0, half]);
  const uvs = new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]);
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new BufferAttribute(uvs, 2));
  geometry.setIndex([0, 2, 1, 0, 3, 2]);
  void segments;
  geometry.boundingSphere = new Sphere(new Vector3(0, 0, 0), size);
  return geometry;
};

/**
 * The splash crown: an open cylindrical sheet whose top edge is displaced into
 * soft lobes by the vertex shader. Local coordinates are unit radius and unit
 * height; the material's uniforms scale the whole crown every frame, so the
 * splash is a pure function of the authored timeline — no simulation state.
 */
export const createCrownGeometry = (segments = 72, rows = 12): BufferGeometry => {
  const positions: number[] = [];
  for (let row = 0; row <= rows; row++) {
    const h = row / rows;
    for (let s = 0; s < segments; s++) {
      const a = (s / segments) * Math.PI * 2;
      positions.push(Math.cos(a), h, Math.sin(a));
    }
  }
  const indices: number[] = [];
  for (let row = 0; row < rows; row++) {
    const rowA = row * segments;
    const rowB = (row + 1) * segments;
    for (let s = 0; s < segments; s++) {
      const s1 = (s + 1) % segments;
      const a = rowA + s;
      const b = rowA + s1;
      const c = rowB + s;
      const d = rowB + s1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  geometry.boundingSphere = new Sphere(new Vector3(0, 0, 0), 0.3);
  return geometry;
};

export interface ParticleGeometry {
  geometry: BufferGeometry;
  count: number;
}

const seedArray = (count: number, seed: number, build: (rng: () => number, seeds: Float32Array, sizes: Float32Array, i: number) => void): ParticleGeometry => {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 4);
  const sizes = new Float32Array(count);
  const rng = mulberry32(seed);
  for (let i = 0; i < count; i++) build(rng, seeds, sizes, i);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("aSeed", new BufferAttribute(seeds, 4));
  geometry.setAttribute("aSize", new BufferAttribute(sizes, 1));
  geometry.boundingSphere = new Sphere(new Vector3(0, 0, 0), 2);
  return { geometry, count };
};

/**
 * Deterministic impact droplets. Seeds: x = angular position, y = radial speed
 * gain, z = launch height gain, w = stagger; the ballistic arc itself is
 * evaluated in the vertex shader from the splash timeline uniform.
 */
export const createSprayGeometry = (count: number, seed: number): ParticleGeometry =>
  seedArray(count, seed, (rng, seeds, sizes, i) => {
    seeds[i * 4] = rng();
    seeds[i * 4 + 1] = rng();
    seeds[i * 4 + 2] = rng();
    seeds[i * 4 + 3] = rng();
    sizes[i] = 0.0007 + rng() * 0.0012;
  });

/**
 * Deterministic bubble trail. Seeds: x = angle, y = radial gain, z = rise gain,
 * w = stagger / size variation.
 */
export const createBubbleGeometry = (count: number, seed: number): ParticleGeometry =>
  seedArray(count, seed, (rng, seeds, sizes, i) => {
    seeds[i * 4] = rng();
    seeds[i * 4 + 1] = rng();
    seeds[i * 4 + 2] = rng();
    seeds[i * 4 + 3] = rng();
    sizes[i] = 0.0006 + rng() * 0.0011;
  });

/**
 * The underwater depth curtain: a large vertical plane whose top edge sits at
 * the water line. It gives the underwater phases a deep-ocean gradient and soft
 * light shafts behind the watch instead of the busy procedural backdrop, while
 * never intruding between the camera and the product.
 */
export const createCurtainGeometry = (width = 16, height = 6): BufferGeometry => {
  const geometry = new BufferGeometry();
  const half = width * 0.5;
  const positions = new Float32Array([-half, -height, 0, half, -height, 0, half, 0, 0, -half, 0, 0]);
  const uvs = new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]);
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new BufferAttribute(uvs, 2));
  geometry.setIndex([0, 2, 1, 0, 3, 2]);
  geometry.boundingSphere = new Sphere(new Vector3(0, -height * 0.5, 0), Math.hypot(half, height * 0.5));
  return geometry;
};
