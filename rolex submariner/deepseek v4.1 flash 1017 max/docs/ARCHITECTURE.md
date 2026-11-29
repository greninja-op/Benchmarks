# Architecture

## 1. One timeline, many systems

Everything in the experience is a pure function of a normalized master progress `p ∈ [0, 1]`.

```
native scroll / chapter rail / debug seek
                │
        GSAP ScrollTrigger  (scrub mapping; load-driven entrance uses GSAP)
                │
        runtime.pTarget  ── damped (λ = 11) ──►  runtime.p
                │
   ┌────────────┼──────────────┬───────────────┬────────────────┬────────────────┐
   ▼            ▼              ▼               ▼                ▼                ▼
sampleCamera  sampleWatchPose  sampleMechanics  sampleEnvironment  sampleAssembly  sampleChapters
   │            │              │               │                │                │
 CameraRig    WatchRoot      hands/date/crown  lights/backdrop/  explosion      HTML overlay
 + responsive  transform      bezel/lume/water  water/post        offsets        (CSS, rAF)
```

`src/core/timeline.ts` owns the authored keyframes: camera splines, watch pose, environment
states, explosion timing, phase boundaries, chapter copy and checkpoints.
`src/core/mechanics.ts` owns the mechanical state machine (timekeeping, date demonstration,
crown operations, bezel clicks, movement run state).
`src/three/frameState.ts` samples all of the above **once per frame** into one shared object and
pushes the shared shader uniforms. Every renderer/UI consumer reads that single state; nothing
re-integrates independently. As a result:

- forward, reverse, fast and random seeking are deterministic;
- previous phases cannot leak state into later ones;
- deterministic QA captures are possible by freezing the ambient clock.

### Camera

Camera keys are authored in metres as world-space `{position, target, fov}`. A
C1-continuous Hermite track interpolates position/target/fov components; the camera orientation
is derived each frame with `lookAt(target)` from the interpolated splines. This avoids quaternion
flips and gimbal-lock while keeping the path smooth. A separate responsive transform reframes
portrait viewports (distance multipliers + vertical composition shift) instead of shrinking the
desktop shot.

### Watch pose

Watch root pose is authored as `{position, rx, ry, rz}`. The quaternion is composed explicitly as
`Ry(yaw) · Rx(tilt) · Rz(spin)` so the crown spin happens in the dial plane before the dial is
tilted. This makes "crown down, dial laid back" hero poses and "crown side up" close-ups
predictable.

### Explosion

`sampleAssembly(p)` returns `frontOpen`, `rearOpen` and `spread`. Parts apply their own authored
offset vectors multiplied by eased/staggered factors and by the assembly value, so at
`open = 0` every transform is exactly its assembled transform. Front separation moves crystal,
bezel, hands, dial and date wheel along +Z with per-layer stagger; rear separation lifts the
caseback and movement layers along −Z with a lateral escape for the caseback; the bracelet
hinges outward. Reassembly is the same equation running back to zero.

## 2. Rendering pipeline

```
R3F Canvas (WebGL2, ACES tone mapping)
  ├─ StudioLighting : 3 directional lights + drei Environment built from procedural lightformers
  ├─ Backdrop       : camera-following inverted sphere, authored gradient + caustics + shafts
  ├─ GroundShadow   : soft radial contact wash for engineering phases
  ├─ Watch          : one scene graph, 30+ addressable components
  ├─ WaterSystem    : world-space water disc, splash, ripples, bubbles, depth curtain
  ├─ Motes          : deterministic marine snow / dust
  ├─ Annotations    : 12 anchored HTML labels with SVG leaders (drei <Html>)
  └─ Post           : EffectComposer → RenderPass → UnrealBloomPass (lume only) → OutputPass → GradePass
```

The default preset uses the composer with 4× MSAA and a cinematic grade pass (vignette,
subtle chromatic aberration, grain, underwater falloff). The `safe` preset renders directly with
the renderer's ACES tone mapping and no post pass. Water shaders detect the composer path and
apply the correct colour-space/tone-mapping chunks so the water is graded consistently.

`StudioLighting` animates light colour/intensity, `scene.environmentIntensity`, exposure and
fog from the environment track, crossfading studio → navy → white → black → air/water → deep
ocean without ever swapping the scene or the materials.

## 3. Materials and optics

`src/three/materials.ts` is the single material library. Every opaque watch material receives a
shared `onBeforeCompile` patch (`src/three/shaderUniforms.ts`) that adds:

- a world-position varying,
- per-fragment detection of the waterline,
- depth-dependent absorption/scattering,
- moving projected caustics in linear space before tone mapping.

Sapphire uses real transmission (IOR 1.76) with a deliberately thin thickness to avoid
screen-space double-refraction artefacts. The Cyclops lens is separate convex geometry. Date
magnification is implemented as a **lens-mapping virtual image**: a small shader plane under the
Cyclops samples the same rotating date-wheel texture with 2.5× magnification and a window mask,
then the transmissive lens sits above it. This is a documented rasterisation approximation
(true paraxial magnification is not achievable without ray tracing).

The dial is a physical metallic material with a procedurally generated radial-groove normal map;
the sunray response therefore comes from real environment reflections at changing angles rather
than baked colour.

The bezel insert is generated at runtime in polar space at 4096×512 with a matching bump map;
gold graduations, minute ticks and numerals are baked into that texture, while the luminous pip
is real geometry (gold surround + Chromalight dome) so it participates in the lume phase.

## 4. Environments

Five environment states are driven by one continuous parameter set (`EnvironmentSample`):
A white studio, B dry navy studio, C engineering white, D Chromalight darkness, E air/water and
underwater. Colours, intensities, caustic levels, fog, bloom and exposure interpolate with
smootherstep easing; there are no background swaps. The backdrop shader renders gradients,
soft studio glow, projected caustic patterns, underwater light shafts and dithering to avoid
banding. Clean plates are captured by hiding the watch via the QA seam API.

## 5. Water

`src/three/env/WaterSystem.tsx` implements one shared world-space surface at `y = 0` with a
custom two-sided shader (swell waves, impact crater, ripple rings baked into vertex displacement,
two scrolling procedural normal maps, Fresnel sky reflection, depth gradients, sun glitter,
horizon dissolve). The splash crown, droplets, ripple rings, foam and bubble trail are
deterministic functions of `p` and the ambient clock — no physics integration, so reverse
scrolling cannot leave inconsistent particles. The whole water group is hard-hidden when
`waterVisible ≤ 0.05`; this keeps every earlier chapter completely dry. Underwater there is a
depth curtain with shafts/caustics and the watch itself receives the shared underwater tint.

## 6. UI layer

The 3D canvas is fixed behind a 1400vh scroll document; all typography is live DOM (Bodoni Moda +
Inter, self-hosted). The overlay is driven by a single `requestAnimationFrame` loop writing CSS
custom properties — React never re-renders during scroll. Chapters, HUD, chapter rail, loader and
the accessible product-details dialog are in `src/ui/`. Exploded-view labels are drei `<Html>`
anchors inside the watch root, projected every frame with DOM style writes only; they appear
staggered and retract at chapter boundaries.

Reduced motion: a chapter-selection mode replaces the long pinned scroll with eleven stable
poses and readable chapter copy (`src/ui/ReducedNav.tsx`), and the ambient clock is paused.

## 7. State & QA seam

- `runtime` (`src/core/runtime.ts`) holds mutable per-frame values outside React.
- `useUiStore` (Zustand) holds discrete UI/readiness/quality state.
- `src/debug/api.ts` exposes `window.__SUBMARINER__`:
  `seek(p)`, `freeze(bool)`, `setTime(s)`, `setQuality(preset)`, `state()`, `captureMetadata()`,
  `transformManifest()`, `setComponentVisible(id, bool)`, `shootRay`, `rendererInfo()`.
  It is installed only in development builds or when the URL includes `?qa=1`/`?debug=1`, so the
  production interface has no visible or hidden user-facing controls.

## 8. Quality presets

| Preset | DPR | MSAA | Bloom | Shadows | Particles | Transmission |
|--------|-----|------|-------|---------|-----------|--------------|
| cinematic | 1–1.75 | 4× | yes | no (authored contact wash instead) | 100% | yes |
| balanced | 0.85–1.35 | 2× | yes | no | 70% | yes |
| safe | 0.7–1.0 | 0 | no | no | 45% | yes (single-pass direct render) |

Quality is chosen automatically at boot from device class and core count and can be changed via
the QA API. Shadows are intentionally not used: the product is lit by softboxes and a procedural
contact wash, which keeps the frame budget available for geometry/materials.
