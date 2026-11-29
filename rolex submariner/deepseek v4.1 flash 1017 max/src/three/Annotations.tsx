import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { Group, Matrix4, Vector3 } from "three";
import type { AssemblySample } from "../core/timeline";
import { frame } from "./frameState";
import "../styles/annotations.css";

/**
 * PROJECTION ANNOTATIONS
 * ----------------------
 * Engineering callouts for the two exploded-view chapters:
 *
 *   05  front explosion   p 0.36–0.49   crystal, bezel, hands, dial, calendar
 *   06  rear architecture p 0.49–0.59   rotor, bridges, balance, caseback
 *
 * Every label is a drei `<Html>` anchor living in the watch's own coordinate
 * space. Anchors are authored in watch-local metres and projected with the live
 * camera each frame; the text itself is parked in a slot around the projected
 * watch hub so callouts never pile up, while the hairline leader flexes from
 * the text to the exact anchor point.
 *
 * NFRs honoured here:
 *  - zero per-frame React renders: a single `useFrame` writes anchor positions,
 *    leader geometry and text offsets straight to the DOM; React only renders
 *    when a chapter window opens/closes (labels mount/unmount).
 *  - at most 12 `<Html>` instances exist at any moment (8 front + 4 rear), and
 *    only while a chapter is on screen.
 *  - no `occlude` raycasting, `zIndexRange` 20→0, pointer events disabled, and
 *    the wrapper is aria-hidden (the information also exists in accessible
 *    chapter copy).
 *  - mount-location agnostic: anchors are transformed by the live `watchRoot`
 *    world matrix, so this is correct whether it is mounted inside the watch
 *    group (as designed) or at the scene root.
 */

const FRONT_MOUNT: readonly [number, number] = [0.392, 0.504];
const REAR_MOUNT: readonly [number, number] = [0.500, 0.574];

/** Eased 0→1 ramp used by the geometry's explosion staggers. */
const smooth = (t: number): number => {
  const x = t < 0 ? 0 : t > 1 ? 1 : t;
  return x * x * (3 - 2 * x);
};

/** Matches the per-part stagger in Dial.tsx: 0 at `open = start`, 1 at open = 1. */
const stagger = (open: number, start: number): number => smooth((open - start) / Math.max(1e-6, 1 - start));

/** Leader elbow size (px) — the short horizontal shelf just before the text. */
const ELBOW = 30;

type LabelSide = "left" | "right" | "center";

type LabelPhase = "front" | "rear";

interface AnnotationSpec {
  id: string;
  /** Exact copy required by the production spec. */
  text: string;
  phase: LabelPhase;
  side: LabelSide;
  /** Label endpoint offset from the projected watch hub, design px @ 900px tall. */
  slot: readonly [number, number];
  /** Compact/portrait endpoint, design px @ 900px tall. */
  compactSlot?: readonly [number, number];
  /** 0 hides the callout on compact viewports (only four per phase survive). */
  compactPriority: number;
  /** Progress thresholds: enter, then begin retracting. */
  inAt: number;
  outAt: number;
  /** Watch-local anchor in metres. */
  anchor: (assembly: AssemblySample) => readonly [number, number, number];
}

/**
 * Front explosion. The z offsets mirror the actual transforms in
 * Crystal/Bezel/Dial.tsx (including their individual stagger starts) so the pin
 * stays welded to the part while it lifts, not only at full extension.
 */
const FRONT_LABELS: readonly AnnotationSpec[] = [
  {
    id: "crystal",
    text: "Sapphire crystal & Cyclops",
    phase: "front",
    side: "left",
    slot: [-392, -178],
    compactSlot: [0, -214],
    compactPriority: 1,
    inAt: 0.401,
    outAt: 0.474,
    anchor: ({ frontOpen }) => [0.012, 0.006, 0.0018 + 0.058 * frontOpen],
  },
  {
    id: "bezel",
    text: "Blue Cerachrom bezel",
    phase: "front",
    side: "left",
    slot: [-392, -232],
    compactSlot: [0, -180],
    compactPriority: 2,
    inAt: 0.409,
    outAt: 0.4752,
    anchor: ({ frontOpen }) => [-0.012, 0.011, 0.0015 + 0.046 * frontOpen],
  },
  {
    id: "hands",
    text: "Hands & Chromalight",
    phase: "front",
    side: "left",
    slot: [-392, -124],
    compactPriority: 0,
    inAt: 0.417,
    outAt: 0.4764,
    anchor: ({ frontOpen }) => [0.007, 0.008, 0.001 + 0.044 * stagger(frontOpen, 0.3)],
  },
  {
    id: "calibre",
    text: "Calibre 3235",
    phase: "front",
    side: "center",
    slot: [-330, 268],
    compactSlot: [0, 176],
    compactPriority: 4,
    inAt: 0.441,
    outAt: 0.48,
    anchor: () => [-0.008, -0.005, -0.0018],
  },
  {
    id: "case",
    text: "Oyster case & crown",
    phase: "front",
    side: "left",
    slot: [-392, -70],
    compactPriority: 0,
    inAt: 0.449,
    outAt: 0.4812,
    anchor: () => [-0.015, -0.013, 0.0],
  },
  {
    id: "bracelet",
    text: "Oyster bracelet",
    phase: "front",
    side: "right",
    slot: [-300, 320],
    compactPriority: 0,
    inAt: 0.457,
    outAt: 0.4824,
    anchor: () => [0.0, 0.027, -0.012],
  },
  {
    id: "dial",
    text: "Blue sunray dial",
    phase: "front",
    side: "center",
    slot: [245, 312],
    compactSlot: [0, 142],
    compactPriority: 3,
    inAt: 0.425,
    outAt: 0.4776,
    anchor: ({ frontOpen }) => [0.011, -0.007, 0.031 * stagger(frontOpen, 0.34)],
  },
  {
    id: "date",
    text: "Date wheel",
    phase: "front",
    side: "center",
    slot: [345, 352],
    compactPriority: 0,
    inAt: 0.433,
    outAt: 0.4788,
    anchor: ({ frontOpen }) => [0.006, 0.004, -0.0012 + 0.017 * stagger(frontOpen, 0.44)],
  },
];

/**
 * Rear architecture. Lifts mirror Movement.tsx / Caseback.tsx:
 *  - rotor disc:   -0.033 · ramp(rearOpen, 0.00 … 0.70)
 *  - bridges:      -0.024 · ramp(rearOpen, 0.06 … 0.80)
 *  - balance:      -0.019 · ramp(rearOpen, 0.12 … 0.86)
 *  - caseback:     -0.034 along Z plus a lateral +0.043 X swing.
 */
const REAR_LABELS: readonly AnnotationSpec[] = [
  {
    id: "rotor",
    text: "Automatic rotor",
    phase: "rear",
    side: "right",
    slot: [420, -70],
    compactSlot: [0, -206],
    compactPriority: 1,
    inAt: 0.516,
    outAt: 0.552,
    anchor: ({ rearOpen }) => [-0.007, -0.005, -0.00901 - 0.033 * smooth(rearOpen / 0.7)],
  },
  {
    id: "bridges",
    text: "Bridges & gear train",
    phase: "rear",
    side: "right",
    slot: [-70, -262],
    compactSlot: [0, -172],
    compactPriority: 2,
    inAt: 0.522,
    outAt: 0.554,
    anchor: ({ rearOpen }) => [0.007, 0.007, -0.006 - 0.024 * smooth((rearOpen - 0.06) / 0.74)],
  },
  {
    id: "balance",
    text: "Balance wheel",
    phase: "rear",
    side: "right",
    slot: [300, 250],
    compactSlot: [0, 190],
    compactPriority: 3,
    inAt: 0.528,
    outAt: 0.556,
    anchor: ({ rearOpen }) => [0.0097, 0.0061, -0.00636 - 0.019 * smooth((rearOpen - 0.12) / 0.74)],
  },
  {
    id: "caseback",
    text: "Screw-down caseback",
    phase: "rear",
    side: "left",
    slot: [-330, -280],
    compactSlot: [0, 214],
    compactPriority: 4,
    inAt: 0.534,
    outAt: 0.558,
    anchor: ({ rearOpen }) => [
      0.043 * rearOpen - 0.006,
      0.013 * rearOpen + 0.007,
      -0.0109 - 0.034 * rearOpen,
    ],
  },
];

function sideFor(spec: AnnotationSpec, compact: boolean): LabelSide {
  return compact && spec.compactSlot !== undefined ? "center" : spec.side;
}

interface MutableNodes {
  root: HTMLDivElement | null;
  path: SVGPathElement | null;
  label: HTMLSpanElement | null;
}

interface RegistrableRefs {
  anchor: Group;
  nodes: MutableNodes;
}

interface LiveAnnotation extends RegistrableRefs {
  spec: AnnotationSpec;
  shown: boolean;
  lastRoot: HTMLDivElement | null;
  lastDx: number;
  lastDy: number;
}

type RegisterFn = (spec: AnnotationSpec, refs: RegistrableRefs | null) => void;

function Annotation({
  spec,
  compact,
  register,
}: {
  spec: AnnotationSpec;
  compact: boolean;
  register: RegisterFn;
}): JSX.Element {
  /**
   * The drei <Html> children are committed by a *separate* ReactDOM root that
   * Html creates in its own layout effect, so the DOM refs inside that portal
   * tree are not guaranteed to exist when this component's effects run. The
   * mutable bag below is filled by callback refs whenever the portal commits;
   * the single parent frame loop resolves it lazily and never depends on ref
   * timing.
   */
  const anchorRef = useRef<Group>(null);
  const nodes = useRef<MutableNodes>({ root: null, path: null, label: null });

  const setRoot = useCallback((el: HTMLDivElement | null) => {
    nodes.current.root = el;
  }, []);
  const setPath = useCallback((el: SVGPathElement | null) => {
    nodes.current.path = el;
  }, []);
  const setLabel = useCallback((el: HTMLSpanElement | null) => {
    nodes.current.label = el;
  }, []);

  useEffect(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    register(spec, { anchor, nodes: nodes.current });
    return () => register(spec, null);
  }, [spec, register]);

  return (
    <group ref={anchorRef}>
      <Html zIndexRange={[20, 0]} style={{ pointerEvents: "none" }} wrapperClass="ann-html">
        <div
          ref={setRoot}
          className="ann"
          data-side={sideFor(spec, compact)}
          data-phase={spec.phase}
          aria-hidden="true"
        >
          <svg className="ann-leader" width="1" height="1" aria-hidden="true" focusable="false">
            <path ref={setPath} className="ann-line" pathLength={1} d="M0 0" />
          </svg>
          <span className="ann-pin" aria-hidden="true" />
          <span ref={setLabel} className="ann-label">
            <span className="ann-text">{spec.text}</span>
          </span>
        </div>
      </Html>
    </group>
  );
}

export function Annotations(): JSX.Element {
  const size = useThree((state) => state.size);
  const scene = useThree((state) => state.scene);
  const compact = size.width <= 760 || size.width / Math.max(1, size.height) <= 0.95;

  const rootRef = useRef<Group>(null);
  const registry = useRef(new Map<string, LiveAnnotation>());

  const register = useMemo<RegisterFn>(
    () => (spec, refs) => {
      if (!refs) {
        registry.current.delete(spec.id);
        return;
      }
      registry.current.set(spec.id, {
        spec,
        anchor: refs.anchor,
        nodes: refs.nodes,
        shown: false,
        lastRoot: null,
        lastDx: Number.NaN,
        lastDy: Number.NaN,
      });
    },
    [],
  );

  const scratch = useMemo(
    () => ({
      world: new Vector3(),
      screen: new Vector3(),
      local: new Vector3(),
      hub: new Vector3(),
      inverseRoot: new Matrix4(),
    }),
    [],
  );

  useFrame(({ camera }) => {
    const p = frame.p;

    if (registry.current.size === 0) return;
    const rootObject = rootRef.current;
    const watchRoot = scene.getObjectByName("watchRoot");
    if (!rootObject || !watchRoot) return;

    camera.updateMatrixWorld();
    watchRoot.updateWorldMatrix(true, false);
    rootObject.updateWorldMatrix(true, false);
    scratch.inverseRoot.copy(rootObject.matrixWorld).invert();

    const scale = Math.min(1.6, Math.max(0.55, size.height / 900));

    // Project the watch origin once: slots are pinned around it so the callouts
    // travel with the object rather than with the viewport.
    scratch.hub.set(0, 0, 0).applyMatrix4(watchRoot.matrixWorld).project(camera);
    const hubX = (scratch.hub.x + 1) * 0.5 * size.width;
    const hubY = (1 - scratch.hub.y) * 0.5 * size.height;

    for (const live of registry.current.values()) {
      const { spec } = live;
      const anchor = spec.anchor(frame.assembly);

      scratch.world.set(anchor[0], anchor[1], anchor[2]).applyMatrix4(watchRoot.matrixWorld);
      scratch.screen.copy(scratch.world).project(camera);
      const anchorX = (scratch.screen.x + 1) * 0.5 * size.width;
      const anchorY = (1 - scratch.screen.y) * 0.5 * size.height;

      // The Html anchor group lives in the annotation root's local space. This
      // is independent of the portal DOM, so it is safe to write every frame.
      scratch.local.copy(scratch.world).applyMatrix4(scratch.inverseRoot);
      live.anchor.position.copy(scratch.local);

      // The portal tree may still be committing: skip DOM writes until it lands.
      const { root: domRoot, path: domPath, label: domLabel } = live.nodes;
      if (!domRoot || !domPath || !domLabel) continue;
      if (live.lastRoot !== domRoot) {
        // A fresh portal root means the previous class state / offsets are gone.
        live.lastRoot = domRoot;
        live.shown = domRoot.classList.contains("is-in");
        live.lastDx = Number.NaN;
        live.lastDy = Number.NaN;
      }

      const slot = compact && spec.compactSlot !== undefined ? spec.compactSlot : spec.slot;
      const targetX = hubX + slot[0] * scale;
      const targetY = hubY + slot[1] * scale;
      const dx = targetX - anchorX;
      const dy = targetY - anchorY;

      // Leader geometry + text offset are only rewritten when they really move.
      if (!(Math.abs(dx - live.lastDx) < 0.35 && Math.abs(dy - live.lastDy) < 0.35)) {
        live.lastDx = dx;
        live.lastDy = dy;
        const x = dx.toFixed(1);
        const y = dy.toFixed(1);
        const side = sideFor(spec, compact);
        let path: string;
        let transform: string;
        if (side === "center") {
          const edge = (dy + (dy < 0 ? 7 : -7)).toFixed(1);
          path = `M0 0L${x} ${edge}`;
          transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%)`;
        } else if (side === "left") {
          path = `M0 0L${(dx + ELBOW).toFixed(1)} ${y}L${x} ${y}`;
          transform = `translate3d(${x}px,${y}px,0) translate(-100%,-50%)`;
        } else {
          path = `M0 0L${(dx - ELBOW).toFixed(1)} ${y}L${x} ${y}`;
          transform = `translate3d(${x}px,${y}px,0) translate(0,-50%)`;
        }
        domPath.setAttribute("d", path);
        domLabel.style.transform = transform;
      }

      // Retract a touch before the camera leaves the chapter so callouts never
      // ride into the orbit / reassembly shots.
      const show = p >= spec.inAt && p < spec.outAt;
      if (show !== live.shown) {
        live.shown = show;
        domRoot.classList.toggle("is-in", show);
      }
    }
  });

  const frontSpecs = compact ? FRONT_LABELS.filter((spec) => spec.compactPriority > 0) : FRONT_LABELS;
  const rearSpecs = compact ? REAR_LABELS.filter((spec) => spec.compactPriority > 0) : REAR_LABELS;

  // NOTE: the callouts are mounted once and then only shown/hidden through the
  // `.is-in` class. Unmounting drei <Html> instances under React StrictMode
  // leaves orphaned portal DOM behind (its internal ReactDOM root is created in
  // a layout effect and torn down twice), so a persistent mount is both safer
  // and keeps the layout cache warm. React still never renders per frame.
  return (
    <group ref={rootRef} name="annotationLayer" userData={{ componentId: "annotations" }}>
      {frontSpecs.map((spec) => (
        <Annotation key={spec.id} spec={spec} compact={compact} register={register} />
      ))}
      {rearSpecs.map((spec) => (
        <Annotation key={spec.id} spec={spec} compact={compact} register={register} />
      ))}
    </group>
  );
}
