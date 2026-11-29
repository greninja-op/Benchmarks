import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  Mesh,
  Path,
  PlaneGeometry,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector2,
} from "three";
import type { WatchMaterials } from "../materials";
import { SPEC } from "../spec";
import { frame } from "../frameState";
import { extrudeCentered, flatRing, roundedRectShape } from "./geometry";
import { createDialTextures } from "./dialTextures";
import { Coronet } from "./Coronet";

/**
 * DIAL ASSEMBLY
 * -------------
 * Blue sunray dial with applied gold markers and Chromalight inserts, printed
 * text, applied coronet, Mercedes hands, date aperture and a real indexing date
 * wheel. The Cyclops magnification is implemented as a physical virtual-image
 * plane: a lens mapping shader samples the *same* rotating date-wheel texture
 * with 2.5× magnification, and the transmissive lens geometry sits above it.
 * (Documented rasterisation approximation — see docs/MECHANICAL_ASSUMPTIONS.md.)
 */

const smooth = (t: number): number => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};

const stagger = (open: number, delay: number): number => smooth((open - delay) / (1 - delay));

const roundedRectPath = (width: number, height: number, radius: number): Path => {
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw, hh);
  const p = new Path();
  p.moveTo(-hw + r, -hh);
  p.lineTo(hw - r, -hh);
  p.quadraticCurveTo(hw, -hh, hw, -hh + r);
  p.lineTo(hw, hh - r);
  p.quadraticCurveTo(hw, hh, hw - r, hh);
  p.lineTo(-hw + r, hh);
  p.quadraticCurveTo(-hw, hh, -hw, hh - r);
  p.lineTo(-hw, -hh + r);
  p.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return p;
};

const triangleShape = (width: number, height: number): Shape => {
  const s = new Shape();
  s.moveTo(0, height / 2);
  s.lineTo(width / 2, -height / 2);
  s.lineTo(-width / 2, -height / 2);
  s.closePath();
  return s;
};

const dialGeometry = (): ExtrudeGeometry => {
  const shape = new Shape();
  shape.absarc(0, 0, SPEC.dial.radius, 0, Math.PI * 2, false);
  // date aperture at 3 o'clock
  const hole = new Path();
  const hw = (SPEC.dial.dateWidth + 0.00012) / 2;
  const hh = (SPEC.dial.dateHeight + 0.00012) / 2;
  const cx = SPEC.dial.dateCenterX;
  const r = 0.00022;
  hole.moveTo(cx - hw + r, -hh);
  hole.lineTo(cx + hw - r, -hh);
  hole.quadraticCurveTo(cx + hw, -hh, cx + hw, -hh + r);
  hole.lineTo(cx + hw, hh - r);
  hole.quadraticCurveTo(cx + hw, hh, cx + hw - r, hh);
  hole.lineTo(cx - hw + r, hh);
  hole.quadraticCurveTo(cx - hw, hh, cx - hw, hh - r);
  hole.lineTo(cx - hw, -hh + r);
  hole.quadraticCurveTo(cx - hw, -hh, cx - hw + r, -hh);
  shape.holes.push(hole);
  const centre = new Path();
  centre.absarc(0, 0, 0.00085, 0, Math.PI * 2, true);
  shape.holes.push(centre);

  const depth = SPEC.dial.thickness;
  const geo = new ExtrudeGeometry(shape, {
    depth: depth - 0.00006,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.00004,
    bevelThickness: 0.00004,
    curveSegments: 120,
  });
  geo.translate(0, 0, -depth + 0.00006);
  // planar UVs for the sunray normal map
  const pos = geo.getAttribute("position");
  const uv = geo.getAttribute("uv");
  const d = SPEC.dial.radius * 2;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / d + 0.5, pos.getY(i) / d + 0.5);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
};

const markerAngles = [1, 2, 4, 5, 7, 8, 10, 11];

const handsGeometry = (): {
  hourStem: import("three").BufferGeometry;
  hourRing: import("three").BufferGeometry;
  hourTip: import("three").BufferGeometry;
  minuteGold: import("three").BufferGeometry;
  minuteLume: import("three").BufferGeometry;
  secondsRod: import("three").BufferGeometry;
  secondsTail: import("three").BufferGeometry;
} => {
  const hourStemShape = new Shape();
  hourStemShape.moveTo(0, -0.00235);
  hourStemShape.lineTo(0.00038, -0.0012);
  hourStemShape.lineTo(0.0005, 0.0026);
  hourStemShape.lineTo(0.00042, 0.0049);
  hourStemShape.lineTo(0, 0.0051);
  hourStemShape.lineTo(-0.00042, 0.0049);
  hourStemShape.lineTo(-0.0005, 0.0026);
  hourStemShape.lineTo(-0.00038, -0.0012);
  hourStemShape.closePath();
  const hourStem = extrudeCentered(hourStemShape, 0.00034, { bevel: 0.00006 });

  const ringShape = new Shape();
  ringShape.absarc(0, 0, 0.00198, 0, Math.PI * 2, false);
  const ringHole = new Path();
  ringHole.absarc(0, 0, 0.00134, 0, Math.PI * 2, true);
  ringShape.holes.push(ringHole);
  const hourRing = extrudeCentered(ringShape, 0.00034, { bevel: 0.00005, curveSegments: 64 });

  const tipShape = new Shape();
  tipShape.moveTo(0, 0.00062);
  tipShape.lineTo(0.00072, 0);
  tipShape.lineTo(0.0005, -0.0005);
  tipShape.lineTo(-0.0005, -0.0005);
  tipShape.lineTo(-0.00072, 0);
  tipShape.closePath();
  const hourTip = extrudeCentered(tipShape, 0.00034, { bevel: 0.00005 });

  const minuteOuter = new Shape();
  minuteOuter.moveTo(0, -0.0024);
  minuteOuter.lineTo(0.0005, -0.0008);
  minuteOuter.lineTo(0.00062, 0.002);
  minuteOuter.lineTo(0.00056, 0.0093);
  minuteOuter.lineTo(0.0011, 0.01015);
  minuteOuter.lineTo(0.0009, 0.01125);
  minuteOuter.lineTo(0.0003, 0.0135);
  minuteOuter.lineTo(0, 0.01372);
  minuteOuter.lineTo(-0.0003, 0.0135);
  minuteOuter.lineTo(-0.0009, 0.01125);
  minuteOuter.lineTo(-0.0011, 0.01015);
  minuteOuter.lineTo(-0.00056, 0.0093);
  minuteOuter.lineTo(-0.00062, 0.002);
  minuteOuter.lineTo(-0.0005, -0.0008);
  minuteOuter.closePath();
  const minuteGold = extrudeCentered(minuteOuter, 0.00032, { bevel: 0.00006 });

  const minuteLume = new Shape();
  minuteLume.moveTo(0, 0.0004);
  minuteLume.lineTo(0.00033, 0.0011);
  minuteLume.lineTo(0.00034, 0.0090);
  minuteLume.lineTo(0.00062, 0.0100);
  minuteLume.lineTo(0.00048, 0.0109);
  minuteLume.lineTo(0.00016, 0.0126);
  minuteLume.lineTo(0, 0.0128);
  minuteLume.lineTo(-0.00016, 0.0126);
  minuteLume.lineTo(-0.00048, 0.0109);
  minuteLume.lineTo(-0.00062, 0.0100);
  minuteLume.lineTo(-0.00034, 0.0090);
  minuteLume.lineTo(-0.00033, 0.0011);
  minuteLume.lineTo(0, 0.0004);
  minuteLume.closePath();
  const minuteLumeGeo = extrudeCentered(minuteLume, 0.0002, { bevel: 0.00004 });

  const secondsShape = roundedRectShape(0.00024, 0.0195, 0.0001);
  const secondsRod = extrudeCentered(secondsShape, 0.0002, { bevel: 0.00003 });
  const tailShape = roundedRectShape(0.00085, 0.0022, 0.0002);
  const secondsTail = extrudeCentered(tailShape, 0.00024, { bevel: 0.00004 });

  return { hourStem, hourRing, hourTip, minuteGold, minuteLume: minuteLumeGeo, secondsRod, secondsTail };
};

export function Dial({ materials }: { materials: WatchMaterials }): JSX.Element {
  const dialGroup = useRef<Group>(null);
  const dateGroup = useRef<Group>(null);
  const hourGroup = useRef<Group>(null);
  const minuteGroup = useRef<Group>(null);
  const secondsGroup = useRef<Group>(null);
  const handsGroup = useRef<Group>(null);
  const virtualDate = useRef<Mesh>(null);

  const textures = useMemo(() => createDialTextures(), []);
  const dialGeo = useMemo(() => dialGeometry(), []);
  const printingGeo = useMemo(() => new CircleGeometry(SPEC.dial.radius * 0.997, 128), []);
  const dateGeo = useMemo(() => flatRing(0.0061, 0.01435, 256), []);
  const frameGeo = useMemo(() => {
    const outer = roundedRectShape(SPEC.dial.dateWidth + 0.00034, SPEC.dial.dateHeight + 0.00034, 0.00028);
    const hole = roundedRectPath(SPEC.dial.dateWidth + 0.0001, SPEC.dial.dateHeight + 0.0001, 0.00018);
    outer.holes.push(hole);
    return extrudeCentered(outer, 0.00016, { bevel: 0.00004, curveSegments: 48 });
  }, []);

  const dotGeo = useMemo(() => new TorusGeometry(0.00145, 0.00034, 12, 44), []);
  const dotLumeGeo = useMemo(() => new CylinderGeometry(0.00132, 0.00132, 0.00028, 40), []);
  const dotDomeGeo = useMemo(() => new SphereGeometry(0.0013, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), []);
  const batonGeo = useMemo(
    () => extrudeCentered(roundedRectShape(0.00215, 0.0072, 0.0004), 0.00038, { bevel: 0.00007 }),
    [],
  );
  const batonLumeGeo = useMemo(
    () => extrudeCentered(roundedRectShape(0.00155, 0.00655, 0.0003), 0.00026, { bevel: 0.00005 }),
    [],
  );
  const triangleGeo = useMemo(() => extrudeCentered(triangleShape(0.0045, 0.0036), 0.00038, { bevel: 0.00007 }), []);
  const triangleLumeGeo = useMemo(
    () => extrudeCentered(triangleShape(0.0029, 0.00225), 0.00024, { bevel: 0.00004 }),
    [],
  );

  const handGeometries = useMemo(() => handsGeometry(), []);

  const virtualDateMaterial = useMemo(() => {
    return new ShaderMaterial({
      // opaque pass + discard: must be visible through the transmissive crystal
      transparent: false,
      depthWrite: true,
      side: DoubleSide,
      uniforms: {
        uDateTex: { value: textures.dateRing },
        uDateRotation: { value: 0 },
        uCenter: { value: new Vector2(SPEC.dial.dateCenterX, 0) },
        uWindow: { value: new Vector2(SPEC.dial.dateWidth, SPEC.dial.dateHeight) },
        uHalfSize: { value: new Vector2((SPEC.dial.dateWidth * 2.5) / 2, (SPEC.dial.dateHeight * 2.5) / 2) },
        uMagnification: { value: 2.5 },
        uDiscDiameter: { value: 0.01435 * 2 },
        uLensRadius: { value: 0.00422 },
        uOpacity: { value: 1 },
        uLight: { value: 1 },
        uTint: { value: new Color("#ffffff") },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform sampler2D uDateTex;
        uniform float uDateRotation;
        uniform vec2 uCenter;
        uniform vec2 uWindow;
        uniform vec2 uHalfSize;
        uniform float uMagnification;
        uniform float uDiscDiameter;
        uniform float uLensRadius;
        uniform float uOpacity;
        uniform float uLight;
        uniform vec3 uTint;
        void main() {
          vec2 p = uCenter + (vUv - 0.5) * 2.0 * uHalfSize;
          if (length(p - uCenter) > uLensRadius) discard;
          vec2 q = uCenter + (p - uCenter) / uMagnification;
          vec2 d = abs(q - uCenter) - uWindow * 0.5;
          float outside = max(d.x, d.y);
          float alpha = 1.0 - smoothstep(-0.000035, 0.000035, outside);
          if (alpha < 0.01) discard;
          float c = cos(-uDateRotation);
          float s = sin(-uDateRotation);
          vec2 qd = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
          vec2 texUv = qd / uDiscDiameter + 0.5;
          vec3 col = texture2D(uDateTex, texUv).rgb;
          // slight optical falloff at the lens edge
          float vign = 1.0 - smoothstep(uLensRadius * 0.72, uLensRadius, length(p - uCenter)) * 0.22;
          gl_FragColor = vec4(col * uLight * uTint * vign, alpha * uOpacity);
        }
      `,
    });
  }, [textures.dateRing]);

  const virtualDateGeo = useMemo(() => new PlaneGeometry(SPEC.dial.dateWidth * 2.5, SPEC.dial.dateHeight * 2.5), []);

  useEffect(() => {
    materials.dialPrint.map = textures.printing;
    materials.dialPrint.transparent = false;
    materials.dialPrint.alphaTest = 0.12;
    materials.dialPrint.depthWrite = true;
    materials.dialPrint.needsUpdate = true;
    materials.dateDisc.map = textures.dateRing;
    materials.dateDisc.needsUpdate = true;
    const redraw = () => textures.redraw();
    if (document.fonts?.ready) document.fonts.ready.then(redraw).catch(() => undefined);
    return () => {
      textures.printing.dispose();
      textures.dateRing.dispose();
      virtualDateMaterial.dispose();
      virtualDateGeo.dispose();
    };
  }, [materials, textures, virtualDateMaterial, virtualDateGeo]);

  useFrame(() => {
    const mech = frame.mech;
    const open = frame.assembly.frontOpen;
    if (dialGroup.current) {
      dialGroup.current.position.z = 0.031 * stagger(open, 0.34);
    }
    if (dateGroup.current) {
      dateGroup.current.position.z = 0.017 * stagger(open, 0.44);
      dateGroup.current.rotation.z = mech.dateAngle;
    }
    if (hourGroup.current) hourGroup.current.rotation.z = mech.hourAngle;
    if (minuteGroup.current) minuteGroup.current.rotation.z = mech.minuteAngle;
    if (secondsGroup.current) secondsGroup.current.rotation.z = mech.secondsAngle;
    if (handsGroup.current) handsGroup.current.position.z = 0.044 * stagger(open, 0.3);
    const v = virtualDate.current;
    if (v) {
      v.visible = open < 0.12;
      v.position.z = 0.00078;
      virtualDateMaterial.uniforms.uDateRotation!.value = mech.dateAngle;
      const env = frame.env;
      const light = Math.min(1.15, Math.max(0.045, env.keyIntensity * 0.35 + env.ambientIntensity * 1.6 + env.fillIntensity * 0.35));
      virtualDateMaterial.uniforms.uLight!.value = Math.min(0.92, light) * (1 - frame.env.lume * 0.94);
      virtualDateMaterial.uniforms.uTint!.value.setRGB(
        1 - env.underwater * 0.55,
        1 - env.underwater * 0.3,
        1 - env.underwater * 0.12,
      );
    }
  });

  const markerRadius = SPEC.dial.markerRadius;

  return (
    <group name="dialAssembly" userData={{ componentId: "dial" }}>
      <group ref={dialGroup}>
        <mesh geometry={dialGeo} material={materials.dial} userData={{ componentId: "dial-face" }} />
        <mesh geometry={printingGeo} material={materials.dialPrint} position={[0, 0, 0.000035]} renderOrder={2} />
        <mesh geometry={frameGeo} material={materials.steelPolished} position={[SPEC.dial.dateCenterX, 0, 0.00006]} />
        <group position={[0, 0.00795, 0.00026]} scale={[0.98, 0.98, 0.98]}>
          <Coronet materials={materials} />
        </group>

        {/* applied hour markers */}
        <group userData={{ componentId: "hour-markers" }}>
          {markerAngles.map((h) => {
            const angle = (h / 12) * Math.PI * 2;
            const x = Math.sin(angle) * markerRadius;
            const y = Math.cos(angle) * markerRadius;
            return (
              <group key={h} position={[x, y, 0]}>
                <mesh geometry={dotGeo} material={materials.goldPolished} position={[0, 0, 0.0002]} />
                <mesh geometry={dotLumeGeo} material={materials.lume} position={[0, 0, 0.00036]} />
                <mesh geometry={dotDomeGeo} material={materials.lume} position={[0, 0, 0.00049]} scale={[1, 1, 0.22]} />
              </group>
            );
          })}
          {[6, 9].map((h) => {
            const angle = (h / 12) * Math.PI * 2;
            const x = Math.sin(angle) * markerRadius;
            const y = Math.cos(angle) * markerRadius;
            return (
              <group key={`baton-${h}`} position={[x, y, 0]} rotation={[0, 0, -angle]}>
                <mesh geometry={batonGeo} material={materials.goldPolished} position={[0, 0, 0.00019]} />
                <mesh geometry={batonLumeGeo} material={materials.lume} position={[0, 0, 0.00044]} />
              </group>
            );
          })}
          <group position={[0, markerRadius, 0]} userData={{ componentId: "marker-12" }}>
            <mesh geometry={triangleGeo} material={materials.goldPolished} position={[0, 0, 0.00019]} />
            <mesh geometry={triangleLumeGeo} material={materials.lume} position={[0, 0, 0.00044]} />
          </group>
        </group>

        {/* magnified virtual date image (Cyclops optics) */}
        <mesh
          ref={virtualDate}
          geometry={virtualDateGeo}
          material={virtualDateMaterial}
          position={[SPEC.dial.dateCenterX, 0, 0.00078]}
          renderOrder={4}
          userData={{ componentId: "date-magnifier" }}
        />
      </group>

      {/* date wheel assembly */}
      <group ref={dateGroup} name="dateAssembly" userData={{ componentId: "date-disc" }}>
        <mesh geometry={dateGeo} material={materials.dateDisc} position={[0, 0, -0.00122]} />
      </group>

      {/* hands */}
      <group ref={handsGroup} name="handsAssembly" userData={{ componentId: "hands" }}>
        <group ref={hourGroup} position={[0, 0, SPEC.hands.hourZ]}>
          <mesh geometry={handGeometries.hourStem} material={materials.goldPolished} />
          <mesh geometry={handGeometries.hourRing} material={materials.goldPolished} position={[0, 0.0066, 0]} />
          <mesh geometry={handGeometries.hourTip} material={materials.goldPolished} position={[0, 0.00858, 0]} />
          <mesh material={materials.lume} position={[0, 0.0066, 0.00002]} scale={[1.12, 1.12, 0.62]}>
            <cylinderGeometry args={[0.00132, 0.00132, 0.00028, 40]} />
          </mesh>
          {[0, 120, 240].map((deg) => (
            <mesh key={deg} material={materials.goldPolished} position={[0, 0.0066, 0.00019]} rotation={[0, 0, (deg * Math.PI) / 180]}>
              <boxGeometry args={[0.00028, 0.00305, 0.00028]} />
            </mesh>
          ))}
          <mesh position={[0, 0.0066, 0.00022]} material={materials.goldPolished}>
            <cylinderGeometry args={[0.00056, 0.00056, 0.00026, 20]} />
          </mesh>
        </group>

        <group ref={minuteGroup} position={[0, 0, SPEC.hands.minuteZ]}>
          <mesh geometry={handGeometries.minuteGold} material={materials.goldPolished} />
          <mesh geometry={handGeometries.minuteLume} material={materials.lume} position={[0, 0, 0.00013]} />
        </group>

        <group ref={secondsGroup} position={[0, 0, SPEC.hands.secondsZ]}>
          <mesh geometry={handGeometries.secondsRod} material={materials.goldPolished} position={[0, 0.0053, 0]} />
          <mesh geometry={handGeometries.secondsTail} material={materials.goldPolished} position={[0, -0.0036, 0]} />
          <mesh material={materials.lume} position={[0, 0.0106, 0.00015]}>
            <cylinderGeometry args={[0.00062, 0.00062, 0.0002, 24]} />
          </mesh>
        </group>

        {/* centre cap */}
        <mesh material={materials.goldPolished} position={[0, 0, 0.0002]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.00118, 0.00132, 0.0005, 32]} />
        </mesh>
        <mesh material={materials.goldPolished} position={[0, 0, 0.00047]} scale={[1, 1, 0.42]}>
          <sphereGeometry args={[0.00104, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
      </group>
    </group>
  );
}




