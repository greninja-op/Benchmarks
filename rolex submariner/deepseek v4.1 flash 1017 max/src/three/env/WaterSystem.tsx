import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  Color,
  Group,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Vector2,
  Vector3,
} from "three";
import {
  clamp01,
  easeOutCubic,
  normalize,
  smootherstep,
  smoothstep,
  window4,
} from "../../core/math";
import { useUiStore } from "../../core/runtime";
import { SPEC } from "../spec";
import { frame } from "../frameState";
import {
  createBubbleGeometry,
  createCrownGeometry,
  createCurtainGeometry,
  createFlatPlane,
  createSprayGeometry,
  createWaterDiscGeometry,
} from "./water/waterGeometry";
import {
  createBubbleMaterial,
  createCrownMaterial,
  createCurtainMaterial,
  createFoamMaterial,
  createHazeMaterial,
  createRippleMaterial,
  createSprayMaterial,
  createUndersideMaterial,
  createWaterSurfaceMaterial,
  type WaterSurfaceTextures,
} from "./water/waterMaterials";
import { makeFoamTexture, makeWaterNormalTexture } from "./water/waterTextures";

/**
 * The water system.
 *
 * A single world-space water surface at y = 0 (the environment's water level) is
 * revealed during the pre-dive phase, then deformed by a deterministic splash
 * sequence as the watch crosses it: a crown, droplets, three expanding rings,
 * foam and a bubble trail. Underwater the same surface is shaded from below
 * (bright broken Snell window + total internal reflection + caustic shimmer) and
 * a soft depth curtain gives the water column a deep-ocean gradient behind the
 * product instead of the busy procedural backdrop.
 *
 * Determinism: every animated quantity is evaluated per frame from
 * `frame.p` and `frame.ambient`. Nothing integrates over time, so scrolling
 * backwards, reloading or seeking at random produces exactly the same frame.
 * Splash timing is gated by the watch root's own world height — never by a
 * hard-coded p → Y mapping — while the entry point comes from the watch's XZ.
 *
 * Budget: one water disc (~19k tris), one splash crown (~1.7k tris), four small
 * overlay quads, two point clouds (20 droplets + up to 120 bubbles) and a depth
 * curtain. No offscreen render targets, no shadows, no per-frame allocations.
 */

/* ------------------------------------------------------------------------- */
/* Authored splash timing (scroll progress)                                   */
/* ------------------------------------------------------------------------- */

/** Ripple rings: launch progress, maximum radius (m), relative strength. */
const RING_LAUNCH = [0.8125, 0.8255, 0.8385] as const;
const RING_RADIUS = [0.30, 0.22, 0.155] as const;
const RING_AMP = [1.0, 0.8, 0.62] as const;

/** How long a ripple takes to expand fully, in scroll-progress units. */
const RING_LIFE = 0.062;

/** Ripple deformation amplitude at launch, in metres. */
const RING_WAVE_HEIGHT = 0.0035;

/**
 * Distance from the watch root to its lowest point in the impact pose: the case
 * rim tilted by the authored `rx`, i.e. 0.0205·cos(8°) + 0.0107·sin(8°).
 */
const WATCH_LOW_OFFSET = SPEC.case.radius * 0.990 + 0.0107 * 0.139;

/** The depth curtain's world Z; it always sits well behind the product. */
const CURTAIN_Z = -2.2;

/** Authored deep-water body colour across the dive. */
const DEEP_KEYS: ReadonlyArray<{ p: number; color: Color }> = [
  { p: 0.72, color: new Color("#062740") },
  { p: 0.78, color: new Color("#083350") },
  { p: 0.82, color: new Color("#0a3d5c") },
  { p: 0.86, color: new Color("#0a405e") },
  { p: 0.9, color: new Color("#07588c") },
  { p: 1.0, color: new Color("#031b2c") },
];

/** Authored scattering / shallow colour across the dive. */
const SHALLOW_KEYS: ReadonlyArray<{ p: number; color: Color }> = [
  { p: 0.72, color: new Color("#185873") },
  { p: 0.78, color: new Color("#226b87") },
  { p: 0.82, color: new Color("#2d819e") },
  { p: 0.86, color: new Color("#2a7f9e") },
  { p: 0.9, color: new Color("#1b7fae") },
  { p: 1.0, color: new Color("#0a4564") },
];

const UNDER_LIGHT_BASE = new Color("#e7f7ff");
const CURTAIN_TOP_BASE = new Color("#2f7fa8");

const sampleColorKeys = (keys: ReadonlyArray<{ p: number; color: Color }>, p: number, out: Color): Color => {
  const n = keys.length;
  const first = keys[0]!;
  const last = keys[n - 1]!;
  if (p <= first.p) return out.copy(first.color);
  if (p >= last.p) return out.copy(last.color);
  for (let i = 0; i < n - 1; i++) {
    const a = keys[i]!;
    const b = keys[i + 1]!;
    if (p >= a.p && p <= b.p) {
      const t = smootherstep((p - a.p) / (b.p - a.p));
      return out.copy(a.color).lerp(b.color, t);
    }
  }
  return out.copy(last.color);
};

/* ------------------------------------------------------------------------- */
/* Component                                                                  */
/* ------------------------------------------------------------------------- */

export function WaterSystem(): JSX.Element {
  const quality = useUiStore((s) => s.quality);
  const safeQuality = quality === "safe";
  /** Direct-to-canvas render needs the shader to grade itself (see waterMaterials). */
  const graded = safeQuality;

  const particleCounts = useMemo(
    () => ({
      // 8–20 droplets per the brief; the `safe` preset gets half.
      droplets: safeQuality ? 10 : 20,
      bubbles: safeQuality ? 60 : 120,
    }),
    [safeQuality],
  );

  const root = useRef<Group>(null);
  const surfaceMesh = useRef<Mesh>(null);
  const underMesh = useRef<Mesh>(null);
  const rippleMesh = useRef<Mesh>(null);
  const foamMesh = useRef<Mesh>(null);
  const crownGroup = useRef<Group>(null);
  const sprayGroup = useRef<Group>(null);
  const bubbleGroup = useRef<Group>(null);
  const curtainMesh = useRef<Mesh>(null);
  const hazeMesh = useRef<Mesh>(null);

  const textures = useMemo<WaterSurfaceTextures>(
    () => ({
      normalA: makeWaterNormalTexture({ size: 384, seed: 11, baseFrequency: 3, octaves: 5, strength: 20 }),
      normalB: makeWaterNormalTexture({ size: 384, seed: 71, baseFrequency: 5, octaves: 4, strength: 26 }),
      foam: makeFoamTexture(256, 37),
    }),
    [],
  );

  const geometry = useMemo(
    () => ({
      surface: createWaterDiscGeometry({ radius: 14, rings: 84, segments: 112 }),
      ripplePlane: createFlatPlane(0.42),
      foamPlane: createFlatPlane(0.34),
      crown: createCrownGeometry(96, 16),
      spray: createSprayGeometry(particleCounts.droplets, 0x51a7c3),
      bubbles: createBubbleGeometry(particleCounts.bubbles, 0x9e3779b9),
      curtain: createCurtainGeometry(16, 6),
      haze: new PlaneGeometry(2, 2, 1, 1),
    }),
    [particleCounts],
  );

  const materials = useMemo(
    () => ({
      surface: createWaterSurfaceMaterial(textures, graded),
      underside: createUndersideMaterial(textures, graded),
      ripples: createRippleMaterial(textures, graded),
      foam: createFoamMaterial(textures, graded),
      crown: createCrownMaterial(textures, graded),
      spray: createSprayMaterial(graded),
      bubbles: createBubbleMaterial(graded),
      curtain: createCurtainMaterial(graded),
      haze: createHazeMaterial(graded),
    }),
    [textures, graded],
  );

  // Textures live for the whole app lifetime; materials/geometry are rebuilt if
  // the particle budget or the grading path changes with the quality preset.
  useEffect(
    () => () => {
      textures.normalA.dispose();
      textures.normalB.dispose();
      textures.foam.dispose();
    },
    [textures],
  );

  useEffect(
    () => () => {
      geometry.surface.dispose();
      geometry.ripplePlane.dispose();
      geometry.foamPlane.dispose();
      geometry.crown.dispose();
      geometry.spray.geometry.dispose();
      geometry.bubbles.geometry.dispose();
      geometry.curtain.dispose();
      geometry.haze.dispose();
      for (const entry of Object.values(materials)) entry.material.dispose();
    },
    [geometry, materials],
  );

  // Water is scenery, never a pick target. three's Raycaster ignores `visible`,
  // so an invisible water plane would still intercept raycasts during the dry
  // phases unless its `raycast` is neutralised explicitly.
  useEffect(() => {
    const group = root.current;
    if (!group) return;
    const noRaycast = (): void => undefined;
    group.traverse((object) => {
      (object as unknown as { raycast: () => void }).raycast = noRaycast;
    });
  }, [geometry, materials]);

  // Per-frame scratch. Nothing is allocated inside the render loop.
  const scratch = useMemo(
    () => ({
      entry: new Vector2(),
      deep: new Color(),
      shallow: new Color(),
      horizon: new Color(),
      underLight: new Color(),
      curtainTop: new Color(),
      curtainBottom: new Color(),
      glow: new Color(),
      ringR: new Vector3(),
      ringH: new Vector3(),
      ringA: new Vector3(),
      ray: new Vector3(),
      glowCenter: new Vector2(),
      forward: new Vector3(),
      hazePos: new Vector3(),
    }),
    [],
  );

  useFrame(({ camera, gl }) => {
    const group = root.current;
    if (!group) return;
    const env = frame.env;
    const p = frame.p;
    const watch = frame.watch.position;
    const surfaceY = env.waterY;
    const time = frame.ambient;

    // Water cannot exist before the pre-dive reveal, whatever the env ramp says.
    const reveal = smoothstep(normalize(p, 0.728, 0.762));
    const waterVisibility = clamp01(env.waterVisible * reveal);
    const active = env.waterVisible > 0.05 && waterVisibility > 0.012 && p >= 0.715;
    group.visible = active;
    if (!active) {
      // Hard-off the whole system well before the reveal: the water may not be
      // visible (or pickable) during the dry phases at all.
      if (surfaceMesh.current) surfaceMesh.current.visible = false;
      if (underMesh.current) underMesh.current.visible = false;
      if (rippleMesh.current) rippleMesh.current.visible = false;
      if (foamMesh.current) foamMesh.current.visible = false;
      if (crownGroup.current) crownGroup.current.visible = false;
      if (sprayGroup.current) sprayGroup.current.visible = false;
      if (bubbleGroup.current) bubbleGroup.current.visible = false;
      if (curtainMesh.current) curtainMesh.current.visible = false;
      if (hazeMesh.current) hazeMesh.current.visible = false;
      return;
    }

    /* --- deterministic splash envelopes (pure functions of scroll state) --- */
    const watchBottom = watch.y - WATCH_LOW_OFFSET;
    const contact = smoothstep(normalize(watchBottom - surfaceY, 0.014, -0.004));
    const watchGap = smoothstep(normalize(watchBottom - surfaceY, 0.004, 0.035));
    const immersion = smoothstep(normalize(surfaceY - watchBottom, 0.0, 0.06));
    const impactEnv = window4(p, 0.806, 0.823, 0.862, 0.903) * contact;
    const crownEnv = window4(p, 0.812, 0.828, 0.852, 0.888) * contact;
    const foamEnv = window4(p, 0.81, 0.826, 0.868, 0.916) * contact;
    const sprayEnv = window4(p, 0.814, 0.828, 0.882, 0.925) * contact;
    const bubbleEnv = window4(p, 0.824, 0.85, 0.888, 0.928) * (0.35 + 0.65 * immersion);
    const splashStrength = 0.55 + 0.45 * clamp01(env.splash);

    scratch.entry.set(watch.x, watch.z);
    const camY = camera.position.y;
    const camUnder = smoothstep(normalize(-camY, 0.002, 0.022));
    const diveFade = smoothstep(normalize(p, 0.868, 0.898));

    /* --- authored water body colours --------------------------------------- */
    sampleColorKeys(DEEP_KEYS, p, scratch.deep);
    sampleColorKeys(SHALLOW_KEYS, p, scratch.shallow);
    scratch.deep.lerp(env.fogColor, 0.06 + 0.14 * env.underwater);
    scratch.shallow.lerp(env.fogColor, 0.04 + 0.12 * env.underwater);
    scratch.horizon.copy(env.bgBottom).lerp(scratch.deep, 0.55);
    scratch.underLight.copy(UNDER_LIGHT_BASE).lerp(env.bgGlow, 0.25);

    /* --- ripple rings ------------------------------------------------------ */
    let rr0 = 0;
    let rr1 = 0;
    let rr2 = 0;
    let hh0 = 0;
    let hh1 = 0;
    let hh2 = 0;
    let aa0 = 0;
    let aa1 = 0;
    let aa2 = 0;
    for (let i = 0; i < 3; i++) {
      const life = clamp01((p - RING_LAUNCH[i]!) / RING_LIFE);
      const decay = Math.pow(1 - life, 1.7);
      const radius = 0.018 + RING_RADIUS[i]! * easeOutCubic(life);
      const height = decay * RING_AMP[i]! * RING_WAVE_HEIGHT * contact;
      const alpha = decay * RING_AMP[i]! * 0.26 * contact;
      if (i === 0) {
        rr0 = radius;
        hh0 = height;
        aa0 = alpha;
      } else if (i === 1) {
        rr1 = radius;
        hh1 = height;
        aa1 = alpha;
      } else {
        rr2 = radius;
        hh2 = height;
        aa2 = alpha;
      }
    }
    scratch.ringR.set(rr0, rr1, rr2);
    scratch.ringH.set(hh0, hh1, hh2);
    scratch.ringA.set(aa0, aa1, aa2);

    /* --- main surface ------------------------------------------------------ */
    {
      const u = materials.surface.uniforms;
      u.uTime.value = time;
      u.uEntry.value.copy(scratch.entry);
      u.uOpacity.value = waterVisibility;
      u.uSwell.value = 0.85 + env.underwater * 0.3;
      u.uImpact.value = impactEnv;
      u.uContact.value = contact;
      u.uFoamAmt.value = foamEnv * 0.9;
      u.uRingR.value.copy(scratch.ringR);
      u.uRingH.value.copy(scratch.ringH);
      u.uRingA.value.copy(scratch.ringA);
      u.uDeepColor.value.copy(scratch.deep);
      u.uShallowColor.value.copy(scratch.shallow);
      u.uSkyTop.value.copy(env.bgTop);
      u.uSkyBottom.value.copy(env.bgBottom);
      u.uSkyGlow.value.copy(env.bgGlow);
      u.uHorizonColor.value.copy(scratch.horizon);
      u.uUnderLight.value.copy(scratch.underLight);
      u.uFogColor.value.copy(env.fogColor);
      u.uFogDensity.value = env.fogDensity;
      u.uCaustic.value = env.causticWatch;
      u.uUnderwater.value = env.underwater;
      u.uWatchAbove.value = watchGap * waterVisibility;
      u.uImmerse.value = immersion;

      const surface = surfaceMesh.current;
      if (surface) {
        surface.position.y = surfaceY;
        surface.visible = true;
      }
      const under = underMesh.current;
      if (under) {
        under.position.y = surfaceY - 0.0025;
        under.visible = !safeQuality && camUnder * waterVisibility > 0.02;
      }
    }

    /* --- bright broken underside (a second draw call, absent in `safe`) ---- */
    if (!safeQuality) {
      const u = materials.underside.uniforms;
      u.uTime.value = time;
      u.uOpacity.value = camUnder * waterVisibility * (0.5 + 0.4 * env.underwater);
      u.uCaustic.value = env.causticWatch;
      u.uLightColor.value.copy(scratch.underLight);
    }

    /* --- ripple crest overlay ---------------------------------------------- */
    {
      const u = materials.ripples.uniforms;
      u.uTime.value = time;
      u.uOpacity.value = waterVisibility;
      u.uEntry.value.copy(scratch.entry);
      u.uRingR.value.copy(scratch.ringR);
      u.uRingA.value.copy(scratch.ringA);
      const mesh = rippleMesh.current;
      if (mesh) {
        mesh.position.set(scratch.entry.x, surfaceY + 0.003, scratch.entry.y);
        mesh.visible = waterVisibility > 0.02 && aa0 + aa1 + aa2 > 0.006;
      }
    }

    /* --- foam collar -------------------------------------------------------- */
    {
      const u = materials.foam.uniforms;
      u.uTime.value = time;
      u.uOpacity.value = foamEnv * waterVisibility * 0.42;
      u.uEntry.value.copy(scratch.entry);
      const mesh = foamMesh.current;
      if (mesh) {
        mesh.position.set(scratch.entry.x, surfaceY + 0.0035, scratch.entry.y);
        mesh.visible = u.uOpacity.value > 0.006;
      }
    }

    /* --- splash crown ------------------------------------------------------- */
    {
      const u = materials.crown.uniforms;
      u.uTime.value = time;
      // deliberately restrained: a ragged lace wall, never a white blow-out
      u.uOpacity.value = crownEnv * waterVisibility * splashStrength * 0.45;
      u.uRise.value = 0.009 + crownEnv * 0.008;
      u.uSpread.value = 0.005 + crownEnv * 0.008;
      u.uBaseRadius.value = 0.017 + crownEnv * 0.003;
      u.uEntry.value.copy(scratch.entry);
      const crown = crownGroup.current;
      if (crown) {
        crown.position.set(scratch.entry.x, surfaceY, scratch.entry.y);
        crown.visible = crownEnv > 0.006;
      }
    }

    /* --- droplets ----------------------------------------------------------- */
    {
      const u = materials.spray.uniforms;
      const cam = camera as PerspectiveCamera;
      const fov = cam.isPerspectiveCamera ? cam.fov : 34;
      const pointScale = gl.domElement.height / (2 * Math.tan((fov * Math.PI) / 360));
      u.uEntry.value.copy(scratch.entry);
      u.uT.value = clamp01(normalize(p, 0.814, 0.935));
      u.uAlpha.value = sprayEnv * waterVisibility * 0.8;
      u.uSurfaceY.value = surfaceY;
      u.uPointScale.value = pointScale;
      const spray = sprayGroup.current;
      if (spray) spray.visible = sprayEnv > 0.006;
    }

    /* --- bubble trail ------------------------------------------------------- */
    {
      const u = materials.bubbles.uniforms;
      const cam = camera as PerspectiveCamera;
      const fov = cam.isPerspectiveCamera ? cam.fov : 34;
      const pointScale = gl.domElement.height / (2 * Math.tan((fov * Math.PI) / 360));
      u.uEntry.value.copy(scratch.entry);
      u.uT.value = clamp01(normalize(p, 0.818, 0.94));
      u.uAlpha.value = bubbleEnv * waterVisibility * 0.9;
      u.uWatchY.value = watch.y;
      u.uSurfaceY.value = surfaceY;
      u.uPointScale.value = pointScale;
      const bubbles = bubbleGroup.current;
      if (bubbles) bubbles.visible = bubbleEnv > 0.006;
    }

    /* --- underwater depth curtain ------------------------------------------ */
    {
      const u = materials.curtain.uniforms;
      const curtainOpacity = camUnder * diveFade * (0.74 + 0.10 * env.underwater);
      u.uTime.value = time;
      u.uOpacity.value = curtainOpacity;
      u.uCaustic.value = env.causticWatch;
      u.uShafts.value = env.wallShafts;
      scratch.curtainTop.copy(scratch.deep).lerp(CURTAIN_TOP_BASE, 0.35);
      scratch.curtainBottom.copy(scratch.deep).multiplyScalar(0.22);
      u.uTopColor.value.copy(scratch.curtainTop);
      u.uBottomColor.value.copy(scratch.curtainBottom);
      scratch.glow.copy(env.bgGlow).lerp(UNDER_LIGHT_BASE, 0.35);
      u.uGlowColor.value.copy(scratch.glow);

      // project the watch onto the curtain so the halo always sits behind it
      scratch.ray.copy(watch).sub(camera.position);
      const dz = scratch.ray.z;
      if (Math.abs(dz) > 1e-4) {
        const s = (CURTAIN_Z - camera.position.z) / dz;
        scratch.glowCenter.set(camera.position.x + scratch.ray.x * s, camera.position.y + scratch.ray.y * s);
      }
      u.uGlowCenter.value.copy(scratch.glowCenter);

      const curtain = curtainMesh.current;
      if (curtain) curtain.visible = curtainOpacity > 0.008;
    }

    /* --- near-camera depth haze -------------------------------------------- */
    {
      const u = materials.haze.uniforms;
      const hazeOpacity = camUnder * clamp01(env.underwater) * 0.045 + camUnder * diveFade * 0.012;
      u.uOpacity.value = hazeOpacity;
      u.uTime.value = time;
      u.uColor.value.copy(env.fogColor).lerp(UNDER_LIGHT_BASE, 0.35);
      const hazeRef = hazeMesh.current;
      if (hazeRef) {
        const visibleHaze = hazeOpacity > 0.003;
        hazeRef.visible = visibleHaze;
        if (visibleHaze) {
          const cam = camera as PerspectiveCamera;
          const fov = cam.isPerspectiveCamera ? cam.fov : 34;
          const dist = 0.30;
          const halfHeight = dist * Math.tan((fov * Math.PI) / 360) * 1.55;
          const halfWidth = halfHeight * Math.max(1, cam.aspect) * 1.25;
          cam.getWorldDirection(scratch.forward);
          scratch.hazePos.copy(cam.position).addScaledVector(scratch.forward, dist);
          hazeRef.position.copy(scratch.hazePos);
          hazeRef.quaternion.copy(cam.quaternion);
          hazeRef.scale.set(halfWidth, halfHeight, 1);
        }
      }
    }
  }, -30);

  return (
    <group ref={root} name="waterSystem" userData={{ componentId: "water-system" }}>
      <group userData={{ componentId: "water-surface" }}>
        <mesh
          ref={surfaceMesh}
          geometry={geometry.surface}
          material={materials.surface.material}
          renderOrder={5}
          frustumCulled={false}
          name="water-surface-mesh"
        />
        <mesh
          ref={underMesh}
          geometry={geometry.surface}
          material={materials.underside.material}
          renderOrder={6}
          frustumCulled={false}
          name="water-underside-mesh"
        />
      </group>

      <group userData={{ componentId: "ripples" }}>
        <mesh
          ref={rippleMesh}
          geometry={geometry.ripplePlane}
          material={materials.ripples.material}
          renderOrder={7}
          frustumCulled={false}
          name="ripple-crests"
        />
      </group>

      <group userData={{ componentId: "foam" }}>
        <mesh
          ref={foamMesh}
          geometry={geometry.foamPlane}
          material={materials.foam.material}
          renderOrder={8}
          frustumCulled={false}
          name="waterline-foam"
        />
      </group>

      <group userData={{ componentId: "splash" }}>
        <group ref={crownGroup}>
          <mesh
            geometry={geometry.crown}
            material={materials.crown.material}
            renderOrder={9}
            frustumCulled={false}
            name="splash-crown"
          />
        </group>
        <group ref={sprayGroup}>
          <points
            geometry={geometry.spray.geometry}
            material={materials.spray.material}
            renderOrder={10}
            frustumCulled={false}
            name="splash-droplets"
          />
        </group>
      </group>

      <group userData={{ componentId: "bubbles" }}>
        <group ref={bubbleGroup}>
          <points
            geometry={geometry.bubbles.geometry}
            material={materials.bubbles.material}
            renderOrder={11}
            frustumCulled={false}
            name="bubble-trail"
          />
        </group>
      </group>

      <mesh
        ref={curtainMesh}
        geometry={geometry.curtain}
        material={materials.curtain.material}
        position={[0, 0, CURTAIN_Z]}
        renderOrder={3}
        frustumCulled={false}
        name="water-depth-curtain"
      />

      <mesh
        ref={hazeMesh}
        geometry={geometry.haze}
        material={materials.haze.material}
        renderOrder={100}
        frustumCulled={false}
        name="water-haze"
      />
    </group>
  );
}
