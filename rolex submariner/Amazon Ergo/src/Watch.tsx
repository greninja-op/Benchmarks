import { Html, RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { createContext, memo, useContext, useEffect, useMemo, useRef, type MutableRefObject } from 'react';import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  clamp01,
  easedRange,
  explosionAmount,
  lumeAmount,
  pulse,
  range,
  smooth,
  watchQuaternion,
  sampleWatchY,
} from './timeline';
import {
  createBezelTexture,
  createBrushedTexture,
  createDialTexture,
  createNumberTexture,
  createRadialGlowTexture,
} from './textures';

interface WatchProps {
  progress: MutableRefObject<number>;
  entrance: MutableRefObject<number>;
  elapsed: MutableRefObject<number>;
  registry: MutableRefObject<Map<string, THREE.Object3D>>;
}

const ProgressContext = createContext<MutableRefObject<number> | null>(null);

type PartProps = {
  name: string;
  p: number;
  registry: MutableRefObject<Map<string, THREE.Object3D>>;
  offset?: number;
  start?: number;
  children: React.ReactNode;
};

function Part({ name, p, registry, offset = 0, start = 0.36, children }: PartProps) {
  const progress = useContext(ProgressContext);
  const local = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!local.current || !progress) return;
    local.current.position.z = offset * explosionAmount(progress.current, start);
  });
  useEffect(() => {
    if (local.current) registry.current.set(name, local.current);
    return () => { registry.current.delete(name); };
  }, [name, registry]);
  const amount = offset === 0 ? 0 : explosionAmount(p, start);
  return (
    <group
      ref={local}
      name={name}
      position={[0, 0, offset * amount]}
      userData={{
        assembledPosition: [0, 0, 0],
        explosionAxis: [0, 0, Math.sign(offset)],
        explosionOffset: [0, 0, offset],
        mechanicalDependencies: name === 'hourHand' || name === 'minuteHand' ? ['stem', 'gearTrain'] : [],
      }}
    >
      {children}
    </group>
  );
}

function useRegister(name: string, registry: MutableRefObject<Map<string, THREE.Object3D>>) {
  return (node: THREE.Object3D | null) => {
    if (node) registry.current.set(name, node);
  };
}

function ringGeometry(outer: number, inner: number, depth: number, segments = 128) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outer, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, inner, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: 0.00025,
    bevelThickness: 0.00025,
    curveSegments: segments,
  });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

function dialGeometry(radius: number) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, radius, 0, Math.PI * 2, false);
  const aperture = new THREE.Path();
  aperture.moveTo(0.0097, -0.00225);
  aperture.lineTo(0.0160, -0.00225);
  aperture.lineTo(0.0160, 0.00225);
  aperture.lineTo(0.0097, 0.00225);
  aperture.closePath();
  shape.holes.push(aperture);
  const geometry = new THREE.ShapeGeometry(shape, 128);
  const positions = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < positions.count; i++) {
    uv.setXY(i, positions.getX(i) / (radius * 2) + 0.5, positions.getY(i) / (radius * 2) + 0.5);
  }
  return geometry;
}

function crownShape() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.0014, -0.0019);
  shape.lineTo(-0.0005, -0.0007);
  shape.lineTo(0, -0.0015);
  shape.lineTo(0.0005, -0.0007);
  shape.lineTo(0.0014, -0.0019);
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}

function Gear({ teeth, radius, depth, material, speed = 0 }: { teeth: number; radius: number; depth: number; material: THREE.Material; speed?: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (ref.current && speed) ref.current.rotation.z += delta * speed;
  });
  return (
    <group ref={ref}>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={material}>
        <cylinderGeometry args={[radius * 0.77, radius * 0.77, depth, teeth]} />
      </mesh>
      <mesh position={[0, 0, depth * 0.65]} material={material}>
        <torusGeometry args={[radius * 0.55, radius * 0.09, 8, teeth]} />
      </mesh>
      {Array.from({ length: 5 }, (_, i) => (
        <RoundedBox key={i} args={[radius * 1.25, radius * 0.12, depth * 0.55]} position={[0, 0, depth * 0.6]} rotation={[0, 0, (i / 5) * Math.PI]} radius={0.00015} material={material} />
      ))}
      <mesh position={[0, 0, depth]} material={material}>
        <cylinderGeometry args={[radius * 0.13, radius * 0.13, depth * 1.8, 16]} />
      </mesh>
    </group>
  );
}

function BalanceWheel({ material, steel }: { material: THREE.Material; steel: THREE.Material }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (ref.current) ref.current.rotation.z = Math.sin(state.clock.elapsedTime * Math.PI * 4) * 0.42;
  });
  const spiral = useMemo(() => {
    const points: THREE.Vector3[] = [];
    for (let i = 0; i <= 240; i++) {
      const t = i / 240;
      const angle = t * Math.PI * 12;
      const radius = 0.0005 + t * 0.0038;
      points.push(new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, 0));
    }
    return new THREE.CatmullRomCurve3(points);
  }, []);
  return (
    <group ref={ref}>
      <mesh material={material}>
        <torusGeometry args={[0.0047, 0.00042, 10, 64]} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <RoundedBox key={i} args={[0.0086, 0.00024, 0.00025]} rotation={[0, 0, (i / 3) * Math.PI]} radius={0.00005} material={material} />
      ))}
      <mesh material={steel}>
        <cylinderGeometry args={[0.00055, 0.00055, 0.0018, 16]} />
      </mesh>
      <mesh position={[0, 0, 0.0006]}>
        <tubeGeometry args={[spiral, 240, 0.000055, 5, false]} />
        <meshStandardMaterial color="#b8c4c7" metalness={0.9} roughness={0.25} />
      </mesh>
    </group>
  );
}

function Annotation({ position, children, rear = false, order = 0, priority = false }: { visible?: boolean; position: [number, number, number]; children: React.ReactNode; rear?: boolean; p?: number; order?: number; priority?: boolean }) {
  const progress = useContext(ProgressContext);
  const element = useRef<HTMLDivElement>(null);
  useFrame(() => {
    if (!element.current || !progress) return;
    const p = progress.current;
    const start = (rear ? 0.49 : 0.385) + order * 0.0015;
    const end = (rear ? 0.585 : 0.555) + order * 0.0015;
    const opacity = pulse(p, start, end, 0.012);
    element.current.style.opacity = String(opacity);
    element.current.style.visibility = opacity > 0.005 ? 'visible' : 'hidden';
  });
  return (
    <Html ref={element} position={position} center={false} zIndexRange={[8, 2]} style={{ pointerEvents: 'none' }}>
      <div className={priority ? 'annotation primary' : 'annotation'}><span>{children}</span></div>
    </Html>
  );
}

function WatchComponent({ progress, entrance, elapsed, registry }: WatchProps) {
  const root = useRef<THREE.Group>(null);
  const hourHand = useRef<THREE.Group>(null);
  const minuteHand = useRef<THREE.Group>(null);
  const secondsHand = useRef<THREE.Group>(null);
  const dateWheel = useRef<THREE.Group>(null);
  const bezel = useRef<THREE.Group>(null);
  const bezelInsert = useRef<THREE.Group>(null);
  const bezelPip = useRef<THREE.Group>(null);
  const crown = useRef<THREE.Group>(null);
  const crownAssembly = useRef<THREE.Group>(null);
  const rotor = useRef<THREE.Group>(null);
  const lumeMaterials = useRef<THREE.MeshStandardMaterial[]>([]);
  const lumeSprites = useRef<THREE.SpriteMaterial[]>([]);
  const runningTime = useRef(0);
  const frozenSeconds = useRef(0);

  const p = progress.current;
  const dialMap = useMemo(createDialTexture, []);
  const bezelMap = useMemo(createBezelTexture, []);
  const brushedMap = useMemo(createBrushedTexture, []);
  const glowMap = useMemo(createRadialGlowTexture, []);
  const numberMaps = useMemo(() => Array.from({ length: 31 }, (_, i) => createNumberTexture(i + 1)), []);
  const caseGeometry = useMemo(() => {
    const points = [
      [0.0135, -0.0060], [0.0175, -0.0060], [0.0197, -0.0047], [0.0207, -0.0026],
      [0.0208, 0.0008], [0.0201, 0.0028], [0.0185, 0.0043], [0.0166, 0.0051],
      [0.0164, 0.0020], [0.0140, 0.0008], [0.0135, -0.0060],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const geometry = new THREE.LatheGeometry(points, 128);
    geometry.rotateX(Math.PI / 2);
    geometry.computeVertexNormals();
    return geometry;
  }, []);
  const dialGeo = useMemo(() => dialGeometry(0.01765), []);
  const crystalGeo = useMemo(() => ringGeometry(0.01855, 0.0001, 0.0009, 128), []);
  const bezelInsertGeo = useMemo(() => ringGeometry(0.0208, 0.0177, 0.0016, 128), []);
  const bezelCarrierGeo = useMemo(() => ringGeometry(0.0213, 0.0175, 0.0017, 128), []);
  const bezelMarkGeo = useMemo(() => {
    const geometry = new THREE.RingGeometry(0.01765, 0.02095, 128);
    const uv = geometry.attributes.uv;
    const pos = geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 0.0419 + 0.5, pos.getY(i) / 0.0419 + 0.5);
    return geometry;
  }, []);
  const crownLogo = useMemo(crownShape, []);
  const braceletCurve = useMemo(() => new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.022, -0.004),
    new THREE.Vector3(0.014, 0.016, -0.008),
    new THREE.Vector3(0.017, 0.000, -0.016),
    new THREE.Vector3(0.015, -0.040, -0.023),
    new THREE.Vector3(0.009, -0.074, -0.018),
    new THREE.Vector3(0, -0.088, -0.006),
    new THREE.Vector3(-0.009, -0.074, -0.018),
    new THREE.Vector3(-0.015, -0.040, -0.023),
    new THREE.Vector3(-0.017, 0.000, -0.016),
    new THREE.Vector3(-0.014, 0.016, -0.008),
  ], true, 'catmullrom', 0.35), []);
  const braceletLinks = useMemo(() => {
    const yAxis = new THREE.Vector3(0, 1, 0);
    return Array.from({ length: 52 }, (_, i) => {
      const t = i / 52;
      const position = braceletCurve.getPointAt(t);
      const tangent = braceletCurve.getTangentAt(t).normalize();
      const xAxis = new THREE.Vector3().crossVectors(yAxis, new THREE.Vector3(0, 0, 1)).normalize();
      const zAxis = new THREE.Vector3().crossVectors(xAxis, tangent).normalize();
      xAxis.crossVectors(tangent, zAxis).normalize();
      const matrix = new THREE.Matrix4().makeBasis(xAxis, tangent, zAxis);
      const quaternion = new THREE.Quaternion().setFromRotationMatrix(matrix);
      return { position, quaternion };
    });
  }, [braceletCurve]);
  const braceletSideGeometry = useMemo(() => new RoundedBoxGeometry(0.0063, 0.0047, 0.0033, 3, 0.00075), []);
  const braceletCenterGeometry = useMemo(() => new RoundedBoxGeometry(0.0060, 0.00475, 0.00365, 3, 0.0007), []);
  const braceletPinGeometry = useMemo(() => new THREE.CylinderGeometry(0.00045, 0.00045, 0.0003, 12).rotateZ(Math.PI / 2), []);
  const bezelRidgeGeometry = useMemo(() => new RoundedBoxGeometry(0.0008, 0.0018, 0.0017, 2, 0.00016), []);
  const crownRidgeGeometry = useMemo(() => new RoundedBoxGeometry(0.0054, 0.00045, 0.00055, 2, 0.0001), []);
  const casebackNotchGeometry = useMemo(() => new RoundedBoxGeometry(0.0024, 0.0011, 0.0008, 2, 0.00025), []);

  const lumeMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#d9f3e9', emissive: '#56cfff', emissiveIntensity: 0, roughness: 0.35, metalness: 0.05,
  }), []);
  const gold = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: '#c89b4b', metalness: 1, roughness: 0.18, clearcoat: 0.18, clearcoatRoughness: 0.12, envMapIntensity: 1.65,
  }), []);
  const polishedGold = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: '#d6ad5c', metalness: 1, roughness: 0.105, clearcoat: 0.25, envMapIntensity: 1.9,
  }), []);
  const steel = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: '#c9ced0', metalness: 1, roughness: 0.26, roughnessMap: brushedMap, anisotropy: 0.8,
    anisotropyRotation: Math.PI / 2, envMapIntensity: 1.35,
  }), [brushedMap]);
  const polishedSteel = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: '#e3e6e5', metalness: 1, roughness: 0.11, envMapIntensity: 1.7,
  }), []);
  const darkSteel = useMemo(() => new THREE.MeshStandardMaterial({ color: '#424b50', metalness: 0.95, roughness: 0.28 }), []);
  const ceramic = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: '#062f5c', metalness: 0.18, roughness: 0.105, clearcoat: 1, clearcoatRoughness: 0.055, envMapIntensity: 1.5,
  }), []);
  const movementMetal = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: '#c7b895', metalness: 0.94, roughness: 0.32, clearcoat: 0.12,
  }), []);
  const ruby = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: '#8f102c', metalness: 0.05, roughness: 0.12, transmission: 0.35, thickness: 0.001,
  }), []);
  const glowMaterial = useMemo(() => new THREE.SpriteMaterial({
    map: glowMap, color: '#56cfff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
  }), [glowMap]);
  const lumeColorTarget = useMemo(() => new THREE.Color('#8de2ff'), []);

  useFrame(() => {
    const current = progress.current;
    const setting = current >= 0.23 && current < 0.28;
    runningTime.current = elapsed.current;
    if (current >= 0.21 && current < 0.23) frozenSeconds.current = runningTime.current;
    const mechanicalPose: Record<string, number> = {};

    if (root.current) {
      root.current.quaternion.copy(watchQuaternion(current));
      const entranceOffset = (1 - entrance.current) * -0.105;
      root.current.position.y = sampleWatchY(current) + entranceOffset;
      root.current.scale.setScalar(1);
      root.current.visible = entrance.current > 0.005;
    }

    const ambientSeconds = setting || (current >= 0.23 && current < 0.28) ? frozenSeconds.current : runningTime.current;
    const beatSeconds = Math.floor(ambientSeconds * 8) / 8;
    const baseSeconds = 30 + beatSeconds;
    const timeAdjustment = -smooth(range(current, 0.23, 0.26)) * Math.PI * 0.5;
    if (secondsHand.current) secondsHand.current.rotation.z = -(baseSeconds / 60) * Math.PI * 2;
    if (minuteHand.current) minuteHand.current.rotation.z = -(10 / 60) * Math.PI * 2 + timeAdjustment;
    if (hourHand.current) hourHand.current.rotation.z = -((10 + 10 / 60) / 12) * Math.PI * 2 + timeAdjustment / 12;
    mechanicalPose.secondsAngle = -(baseSeconds / 60) * Math.PI * 2;
    mechanicalPose.minuteAngle = -(10 / 60) * Math.PI * 2 + timeAdjustment;
    mechanicalPose.hourAngle = -((10 + 10 / 60) / 12) * Math.PI * 2 + timeAdjustment / 12;
    mechanicalPose.secondsRunning = setting ? 0 : 1;

    if (dateWheel.current) {
      const dateIndex = 27 + smooth(range(current, 0.135, 0.145)) + smooth(range(current, 0.155, 0.165));
      dateWheel.current.rotation.z = -(dateIndex / 31) * Math.PI * 2;
      mechanicalPose.date = dateIndex + 1;
      mechanicalPose.dateWheelAngle = dateWheel.current.rotation.z;
    }

    if (bezel.current) {
      let clicks = 0;
      if (current >= 0.30 && current < 0.32) clicks = Math.floor(range(current, 0.30, 0.32) * 10);
      else if (current >= 0.32 && current < 0.34) clicks = 10;
      else if (current >= 0.34 && current < 0.36) clicks = 10 + Math.floor(range(current, 0.34, 0.36) * 50);
      else if (current >= 0.36) clicks = 60;
      const angle = (clicks / 60) * Math.PI * 2;
      bezel.current.rotation.z = angle;
      if (bezelInsert.current) bezelInsert.current.rotation.z = angle;
      if (bezelPip.current) bezelPip.current.rotation.z = angle;
      mechanicalPose.bezelClicks = clicks;
      mechanicalPose.bezelAngle = angle;
    }
    if (crownAssembly.current) {
      const unscrew = smooth(range(current, 0.18, 0.21));
      const pull = smooth(range(current, 0.21, 0.23));
      const reseal = smooth(range(current, 0.26, 0.28));
      const extension = (unscrew * 0.0018 + pull * 0.0052) * (1 - reseal);
      crownAssembly.current.position.x = extension;
      mechanicalPose.crownExtension = extension;
      if (crown.current) {
        const settingTurn = smooth(range(current, 0.23, 0.26)) * Math.PI * 8;
        crown.current.rotation.x = unscrew * Math.PI * 4 * (1 - reseal) + settingTurn * (1 - reseal);
      }
    }

    if (rotor.current) rotor.current.rotation.z = runningTime.current * 0.12 + current * 0.4;
    const lume = lumeAmount(current);
    lumeMaterial.emissiveIntensity = lume * 4.2;
    lumeMaterial.color.set('#d9f3e9').lerp(lumeColorTarget, lume * 0.45);
    glowMaterial.opacity = lume * 0.55;
    mechanicalPose.lume = lume;
    if (root.current) root.current.userData.mechanicalPose = mechanicalPose;
  });

  useEffect(() => {
    if (root.current) registry.current.set('watchRoot', root.current);
    return () => { registry.current.delete('watchRoot'); };
  }, [registry]);

  const annotationsVisible = p > 0.38 && p < 0.585;
  const register = (name: string) => useRegister(name, registry);
  const lumeMarker = (key: number, position: [number, number, number], scale = 0.0055) => (
    <sprite key={`glow-${key}`} position={position} scale={[scale, scale, 1]} material={glowMaterial} />
  );

  const setBraceletMatrices = (kind: 'sides' | 'centers' | 'pins') => (node: THREE.InstancedMesh | null) => {
    if (!node) return;
    const groupMatrix = new THREE.Matrix4();
    const localMatrix = new THREE.Matrix4();
    const scale = new THREE.Vector3(1, 1, 1);
    let index = 0;
    braceletLinks.forEach(({ position, quaternion }, i) => {
      groupMatrix.compose(position, quaternion, scale);
      if (kind === 'pins') {
        if (i % 6 !== 0) return;
        [-1, 1].forEach((side) => {
          localMatrix.makeTranslation(side * 0.0105, 0, 0);
          node.setMatrixAt(index++, groupMatrix.clone().multiply(localMatrix));
        });
      } else if (kind === 'centers') {
        localMatrix.makeTranslation(0, 0, 0.00012);
        node.setMatrixAt(index++, groupMatrix.clone().multiply(localMatrix));
      } else {
        [-0.0071, 0.0071].forEach((x) => {
          localMatrix.makeTranslation(x, 0, 0);
          node.setMatrixAt(index++, groupMatrix.clone().multiply(localMatrix));
        });
      }
    });
    node.count = index;
    node.instanceMatrix.needsUpdate = true;
    node.computeBoundingSphere();
  };

  const radialInstances = (count: number, radius: number, z: number, kind: 'bezel' | 'crown' | 'caseback') => (node: THREE.InstancedMesh | null) => {
    if (!node) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      if (kind === 'crown') {
        dummy.position.set(0, Math.sin(a) * radius, Math.cos(a) * radius);
        dummy.rotation.set(a, 0, 0);
      } else {
        dummy.position.set(Math.sin(a) * radius, Math.cos(a) * radius, z);
        dummy.rotation.set(0, 0, -a);
      }
      dummy.updateMatrix();
      node.setMatrixAt(i, dummy.matrix);
    }
    node.instanceMatrix.needsUpdate = true;
    node.computeBoundingSphere();
  };

  return (
    <ProgressContext.Provider value={progress}>
    <group
      ref={root}
      name="watchRoot"
      userData={{ modelUnits: 'meters', caseDiameter: 0.041, reference: '126613LB', movement: 'Representative calibre 3235 architecture; not manufacturing CAD' }}
    >
      <Part name="case" p={p} registry={registry}>
        <group ref={register('CaseAssembly')}>
          <mesh name="case" geometry={caseGeometry} material={steel} castShadow receiveShadow />
          {[0, 1].map((side) => (
            <group key={side}>
              {[-1, 1].map((end) => (
                <RoundedBox
                  key={`${side}-${end}`}
                  args={[0.0082, 0.021, 0.0075]}
                  position={[end * 0.0152, side === 0 ? 0.018 : -0.018, -0.0022]}
                  rotation={[0.14 * (side === 0 ? 1 : -1), 0, end * (side === 0 ? -0.19 : 0.19)]}
                  radius={0.0022}
                  smoothness={5}
                  material={steel}
                  castShadow
                />
              ))}
            </group>
          ))}
          <RoundedBox args={[0.0055, 0.0065, 0.009]} position={[0.0205, 0.0058, -0.0005]} rotation={[0, 0, -0.25]} radius={0.0018} material={steel} />
          <RoundedBox args={[0.0055, 0.0065, 0.009]} position={[0.0205, -0.0058, -0.0005]} rotation={[0, 0, 0.25]} radius={0.0018} material={steel} />
          <mesh position={[0, 0, -0.00615]} rotation={[Math.PI / 2, 0, 0]} material={polishedSteel}>
            <cylinderGeometry args={[0.0178, 0.0178, 0.00045, 96]} />
          </mesh>
          <mesh position={[0, 0, -0.00645]} rotation={[Math.PI, 0, 0]}>
            <circleGeometry args={[0.0159, 96]} />
            <meshPhysicalMaterial color="#bac0c0" metalness={1} roughness={0.23} clearcoat={0.25} />
          </mesh>
          <Annotation visible={annotationsVisible && p < 0.49} p={p} position={[0.012, 0.028, 0.003]}>Oyster case · 41 mm</Annotation>
        </group>
      </Part>

      <Part name="caseback" p={p} registry={registry} offset={-0.073} start={0.46}>
        <group ref={register('CasebackAssembly')}>
          <mesh position={[0, 0, -0.0068]} rotation={[Math.PI / 2, 0, 0]} material={steel} castShadow>
            <cylinderGeometry args={[0.0183, 0.0183, 0.0014, 96]} />
          </mesh>
          <instancedMesh ref={radialInstances(12, 0.0158, -0.0077, 'caseback')} args={[casebackNotchGeometry, darkSteel, 12]} />
          <Annotation visible={annotationsVisible && p >= 0.485} p={p} rear position={[0.006, 0.018, -0.010]}>Screw-down caseback</Annotation>
        </group>
      </Part>

      <Part name="caseGasket" p={p} registry={registry} offset={-0.040} start={0.46}>
        <mesh position={[0, 0, -0.0057]} material={new THREE.MeshStandardMaterial({ color: '#17191a', roughness: 0.82 })}>
          <torusGeometry args={[0.0174, 0.00055, 10, 96]} />
        </mesh>
      </Part>

      <Part name="bezelCarrier" p={p} registry={registry} offset={0.026} start={0.37}>
        <group ref={bezel} name="bezelAssembly">
          <mesh geometry={bezelCarrierGeo} material={gold} position={[0, 0, 0.0046]} castShadow />
          <instancedMesh ref={radialInstances(90, 0.0211, 0.00465, 'bezel')} args={[bezelRidgeGeometry, polishedGold, 90]} castShadow />
        </group>
      </Part>

      <Part name="bezelInsert" p={p} registry={registry} offset={0.032} start={0.37}>
        <group ref={bezelInsert} position={[0, 0, 0.0060]}>
          <mesh geometry={bezelInsertGeo} material={ceramic} castShadow />
          <mesh geometry={bezelMarkGeo} position={[0, 0, 0.00093]}>
            <meshPhysicalMaterial map={bezelMap} transparent metalness={0.65} roughness={0.18} clearcoat={1} polygonOffset polygonOffsetFactor={-2} />
          </mesh>
          <Annotation visible={annotationsVisible && p < 0.49} p={p} position={[0.011, 0.029, 0.001]} order={1}>Blue Cerachrom · 60 clicks</Annotation>
        </group>
      </Part>

      <Part name="pip" p={p} registry={registry} offset={0.034} start={0.37}>
        <group ref={bezelPip} position={[0, 0.01885, 0.00725]}>
          <mesh material={polishedGold}><sphereGeometry args={[0.00115, 24, 16]} /></mesh>
          <mesh position={[0, 0, 0.00065]} material={lumeMaterial}><circleGeometry args={[0.00069, 24]} /></mesh>
          {lumeMarker(99, [0, 0, 0.001], 0.006)}
        </group>
      </Part>

      <Part name="crystal" p={p} registry={registry} offset={0.041} start={0.36}>
        <group ref={register('CrystalAssembly')}>
          <mesh name="crystal" geometry={crystalGeo} position={[0, 0, 0.00625]}>
            <meshPhysicalMaterial color="#dff5ff" metalness={0} roughness={0.025} transmission={0.97} thickness={0.0011} ior={1.76} clearcoat={1} clearcoatRoughness={0.02} envMapIntensity={1.4} attenuationColor="#d8f2f4" attenuationDistance={0.02} />
          </mesh>
          <Part name="cyclops" p={p} registry={registry} offset={0.002} start={0.36}>
            <group position={[0.01275, 0, 0.00765]} scale={[0.0063, 0.0046, 0.0024]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <sphereGeometry args={[1, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
                <meshPhysicalMaterial color="#e8f8ff" transmission={0.98} thickness={0.0032} ior={1.76} roughness={0.015} clearcoat={1} envMapIntensity={1.7} />
              </mesh>
            </group>
          </Part>
          <Annotation visible={annotationsVisible && p < 0.49} p={p} position={[0.001, 0.018, 0.014]} order={0} priority>Sapphire crystal · Cyclops lens</Annotation>
        </group>
      </Part>

      <Part name="dial" p={p} registry={registry} offset={0.017} start={0.40}>
        <group ref={register('DialAssembly')}>
          <mesh name="dial" geometry={dialGeo} position={[0, 0, 0.00405]}>
            <meshPhysicalMaterial map={dialMap} metalness={0.48} roughness={0.31} anisotropy={0.85} anisotropyRotation={0} clearcoat={0.22} clearcoatRoughness={0.2} envMapIntensity={1.15} />
          </mesh>
          {Array.from({ length: 12 }, (_, i) => {
            if (i === 3) return null;
            const angle = (i / 12) * Math.PI * 2;
            const radius = i === 0 ? 0.0137 : 0.0134;
            const x = Math.sin(angle) * radius;
            const y = Math.cos(angle) * radius;
            return (
              <group key={i} position={[x, y, 0.00475]} rotation={[0, 0, -angle]}>
                {i === 0 ? (
                  <mesh material={gold}>
                    <shapeGeometry args={[new THREE.Shape([new THREE.Vector2(0, 0.0025), new THREE.Vector2(-0.0022, -0.0015), new THREE.Vector2(0.0022, -0.0015)]).closePath()]} />
                  </mesh>
                ) : i === 6 || i === 9 ? (
                  <RoundedBox args={[0.0027, 0.0043, 0.00065]} radius={0.0007} material={gold} />
                ) : (
                  <mesh rotation={[Math.PI / 2, 0, 0]} material={gold}><cylinderGeometry args={[0.00175, 0.00175, 0.00065, 32]} /></mesh>
                )}
                <mesh position={[0, 0, 0.00042]} material={lumeMaterial}>
                  {i === 0 ? <circleGeometry args={[0.00145, 3]} /> : i === 6 || i === 9 ? <planeGeometry args={[0.0017, 0.0032]} /> : <circleGeometry args={[0.00116, 24]} />}
                </mesh>
                {lumeMarker(i, [x, y, 0.0055], 0.0048)}
              </group>
            );
          })}
          <Annotation visible={annotationsVisible && p < 0.49} p={p} position={[-0.004, 0.018, 0.009]} order={2} priority>Blue sunray dial</Annotation>
        </group>
      </Part>

      <Part name="dateDisc" p={p} registry={registry} offset={0.011} start={0.41}>
        <group ref={dateWheel} position={[0, 0, 0.00325]}>
          <mesh><circleGeometry args={[0.0157, 96]} /><meshStandardMaterial color="#e8e6de" roughness={0.66} metalness={0.05} /></mesh>
          {Array.from({ length: 31 }, (_, i) => {
            const angle = (i / 31) * Math.PI * 2;
            return (
              <mesh key={i} position={[Math.cos(angle) * 0.0127, Math.sin(angle) * 0.0127, 0.00008]} rotation={[0, 0, angle]}>
                <planeGeometry args={[0.0047, 0.00285]} />
                <meshBasicMaterial map={numberMaps[i]} toneMapped={false} />
              </mesh>
            );
          })}
        </group>
        <Annotation visible={annotationsVisible && p < 0.49} p={p} position={[0.011, -0.014, 0.008]} order={4}>Instantaneous date disc</Annotation>
      </Part>

      <Part name="hourHand" p={p} registry={registry} offset={0.023} start={0.39}>
        <group ref={hourHand} position={[0, 0, 0.00535]}>
          <mesh position={[0, 0.0039, 0]} material={polishedGold}>
            <boxGeometry args={[0.0016, 0.0092, 0.00045]} />
          </mesh>
          <mesh position={[0, 0.0072, 0.00012]} material={gold}><torusGeometry args={[0.00175, 0.00055, 8, 32]} /></mesh>
          <mesh position={[0, 0.0072, 0.00048]} material={lumeMaterial}><circleGeometry args={[0.00117, 24]} /></mesh>
          <mesh position={[0, 0.0072, 0.0005]} rotation={[0, 0, Math.PI / 4]} material={polishedGold}><boxGeometry args={[0.0029, 0.00026, 0.00022]} /></mesh>
          <mesh position={[0, 0.0072, 0.0005]} rotation={[0, 0, -Math.PI / 4]} material={polishedGold}><boxGeometry args={[0.0029, 0.00026, 0.00022]} /></mesh>
          <mesh position={[0, -0.0015, 0]} material={polishedGold}><cylinderGeometry args={[0.00105, 0.00105, 0.0006, 24]} /></mesh>
          {lumeMarker(20, [0, 0.0072, 0.0008], 0.0055)}
          <Annotation visible={annotationsVisible && p < 0.49} p={p} position={[0.002, 0.010, 0.008]} order={3}>Mercedes hour hand</Annotation>
        </group>
      </Part>

      <Part name="minuteHand" p={p} registry={registry} offset={0.028} start={0.39}>
        <group ref={minuteHand} position={[0, 0, 0.00585]}>
          <mesh position={[0, 0.0064, 0]} material={polishedGold}><boxGeometry args={[0.00115, 0.0142, 0.00038]} /></mesh>
          <mesh position={[0, 0.0117, 0.00027]} material={lumeMaterial}><planeGeometry args={[0.00068, 0.0057]} /></mesh>
          <mesh position={[0, -0.0013, 0]} material={polishedGold}><cylinderGeometry args={[0.00085, 0.00085, 0.0005, 20]} /></mesh>
          {lumeMarker(21, [0, 0.0117, 0.0006], 0.005)}
        </group>
      </Part>

      <Part name="secondsHand" p={p} registry={registry} offset={0.033} start={0.39}>
        <group ref={secondsHand} position={[0, 0, 0.0063]}>
          <mesh position={[0, 0.0055, 0]} material={polishedGold}><boxGeometry args={[0.00036, 0.0165, 0.00022]} /></mesh>
          <mesh position={[0, 0.0118, 0.00018]} material={lumeMaterial}><circleGeometry args={[0.00085, 20]} /></mesh>
          <mesh position={[0, -0.0027, 0]} material={polishedGold}><circleGeometry args={[0.0009, 20]} /></mesh>
          <mesh position={[0, 0, 0.0002]} material={polishedGold}><cylinderGeometry args={[0.0007, 0.0007, 0.0005, 20]} /></mesh>
        </group>
      </Part>

      <Part name="crown" p={p} registry={registry} offset={0.015} start={0.44}>
        <group ref={crownAssembly} position={[0.0237, 0, -0.0006]}>
          <group ref={crown}>
            <mesh rotation={[0, 0, Math.PI / 2]} material={polishedGold}>
              <cylinderGeometry args={[0.0044, 0.0044, 0.0062, 64]} />
            </mesh>
            <instancedMesh ref={radialInstances(40, 0.00435, 0, 'crown')} args={[crownRidgeGeometry, gold, 40]} />
            <mesh position={[0.0032, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={gold}><cylinderGeometry args={[0.0034, 0.0034, 0.0003, 48]} /></mesh>
            <mesh geometry={crownLogo} position={[0.0034, -0.0012, 0]} rotation={[0, Math.PI / 2, 0]} material={polishedSteel} />
          </group>
          <Annotation visible={annotationsVisible && p < 0.49} p={p} position={[0.008, 0.003, 0]} order={5}>Triplock winding crown</Annotation>
        </group>
      </Part>

      <Part name="stem" p={p} registry={registry} offset={-0.024} start={0.45}>
        <group position={[0.018, 0, -0.001]}>
          <mesh ref={register('stem')} rotation={[0, 0, Math.PI / 2]} material={polishedSteel}><cylinderGeometry args={[0.00065, 0.00065, 0.019, 20]} /></mesh>
          <mesh ref={register('tube')} position={[0.004, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={darkSteel}><cylinderGeometry args={[0.0015, 0.0015, 0.010, 24, 1, true]} /></mesh>
          {[0.002, 0.005].map((x) => <mesh key={x} position={[x, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={ruby}><torusGeometry args={[0.0014, 0.00025, 8, 24]} /></mesh>)}
          <group ref={register('seals')}>
            {[0.001, 0.006].map((x) => <mesh key={x} position={[x, 0, 0]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.00155, 0.00018, 8, 24]} /><meshStandardMaterial color="#191a1b" roughness={0.85} /></mesh>)}
          </group>
        </group>
      </Part>

      <Part name="mainplate" p={p} registry={registry} offset={-0.018} start={0.44}>
        <group ref={register('MovementAssembly')}>
          <mesh position={[0, 0, -0.0027]} rotation={[Math.PI / 2, 0, 0]} material={movementMetal}><cylinderGeometry args={[0.0152, 0.0152, 0.0010, 96]} /></mesh>
          <mesh position={[0, 0, -0.0020]}><ringGeometry args={[0.0126, 0.0147, 96]} /><meshStandardMaterial color="#9b8b69" metalness={0.9} roughness={0.38} /></mesh>
          <Annotation visible={annotationsVisible && p >= 0.46} p={p} position={[0.002, 0.013, -0.008]} order={6} priority>Calibre 3235 architecture · representative</Annotation>
        </group>
      </Part>

      <Part name="calendar" p={p} registry={registry} offset={-0.010} start={0.42}>
        <group position={[0.003, 0.001, -0.0002]}>
          <mesh material={movementMetal}><torusGeometry args={[0.0108, 0.0006, 8, 80]} /></mesh>
          {[0, 1, 2].map((i) => <RoundedBox key={i} args={[0.008, 0.0018, 0.0007]} position={[Math.cos(i * 2.1) * 0.008, Math.sin(i * 2.1) * 0.008, -0.0005]} rotation={[0, 0, i * 2.1]} radius={0.00025} material={polishedSteel} />)}
          <Annotation visible={annotationsVisible && p < 0.49} p={p} position={[0.008, -0.024, 0.001]} order={4}>Calendar mechanism</Annotation>
        </group>
      </Part>

      <Part name="bridges" p={p} registry={registry} offset={-0.025} start={0.46}>
        <group position={[0, 0, -0.0040]}>
          <RoundedBox args={[0.020, 0.006, 0.0014]} position={[-0.003, 0.005, 0]} rotation={[0, 0, -0.28]} radius={0.0014} material={movementMetal} />
          <RoundedBox args={[0.016, 0.005, 0.0014]} position={[0.003, -0.005, -0.0002]} rotation={[0, 0, 0.4]} radius={0.0013} material={movementMetal} />
          {[[-0.009, 0.006], [0.009, 0.005], [-0.007, -0.008], [0.008, -0.006]].map(([x, y], i) => (
            <group key={i} position={[x, y, 0.001]}>
              <mesh material={polishedSteel}><cylinderGeometry args={[0.0008, 0.0008, 0.00035, 24]} /></mesh>
              <mesh position={[0, 0, 0.00022]} material={darkSteel}><boxGeometry args={[0.0011, 0.00016, 0.0001]} /></mesh>
            </group>
          ))}
        </group>
      </Part>

      <Part name="barrel" p={p} registry={registry} offset={-0.031} start={0.47}>
        <group position={[-0.0072, -0.0038, -0.0043]}>
          <Gear teeth={36} radius={0.0048} depth={0.0011} material={movementMetal} speed={0.05} />
          <mesh position={[0, 0, 0.0009]} material={darkSteel}><cylinderGeometry args={[0.0012, 0.0012, 0.0015, 24]} /></mesh>
        </group>
      </Part>

      <Part name="gearTrain" p={p} registry={registry} offset={-0.035} start={0.475}>
        <group position={[0, 0, -0.0046]}>
          <group position={[0.0005, -0.005, 0]}><Gear teeth={28} radius={0.0036} depth={0.0007} material={polishedGold} speed={-0.2} /></group>
          <group position={[0.0057, 0.0005, -0.0002]}><Gear teeth={24} radius={0.0029} depth={0.00065} material={movementMetal} speed={0.4} /></group>
          <group position={[0.001, 0.005, -0.0004]}><Gear teeth={20} radius={0.0024} depth={0.0006} material={polishedGold} speed={-0.65} /></group>
          {[[0.0005, -0.005], [0.0057, 0.0005], [0.001, 0.005]].map(([x, y], i) => <mesh key={i} position={[x, y, 0.0011]} material={ruby}><sphereGeometry args={[0.00055, 16, 12]} /></mesh>)}
        </group>
      </Part>

      <Part name="balance" p={p} registry={registry} offset={-0.039} start={0.48}>
        <group position={[-0.0075, 0.0045, -0.0052]}><BalanceWheel material={polishedGold} steel={darkSteel} /></group>
      </Part>

      <Part name="escapement" p={p} registry={registry} offset={-0.043} start={0.485}>
        <group position={[-0.0055, 0.0065, -0.0050]}>
          <mesh material={polishedSteel}><torusGeometry args={[0.0019, 0.00025, 8, 24]} /></mesh>
          <RoundedBox args={[0.005, 0.0005, 0.00035]} position={[0.001, 0, 0]} rotation={[0, 0, 0.4]} radius={0.0001} material={polishedSteel} />
          <mesh position={[0.003, 0.001, 0]} material={ruby}><octahedronGeometry args={[0.00065]} /></mesh>
        </group>
      </Part>

      <Part name="rotor" p={p} registry={registry} offset={-0.052} start={0.48}>
        <group ref={rotor} position={[0, 0, -0.0058]}>
          <mesh material={polishedGold}>
            <shapeGeometry args={[new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(-0.012, 0), ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => new THREE.Vector2(Math.cos(Math.PI + (i / 8) * Math.PI) * 0.012, Math.sin(Math.PI + (i / 8) * Math.PI) * 0.012))])]} />
          </mesh>
          <mesh position={[0, 0, 0.0005]} material={darkSteel}><cylinderGeometry args={[0.0021, 0.0021, 0.0012, 32]} /></mesh>
          <mesh position={[0, 0, 0.0012]} material={ruby}><sphereGeometry args={[0.0008, 20, 14]} /></mesh>
          <Annotation visible={annotationsVisible && p >= 0.485} p={p} rear position={[-0.006, -0.004, -0.007]}>Perpetual rotor · 70-hour reserve</Annotation>
        </group>
      </Part>

      <group ref={register('BraceletAssembly')}>
        <instancedMesh ref={setBraceletMatrices('sides')} args={[braceletSideGeometry, steel, 104]} castShadow />
        <instancedMesh ref={setBraceletMatrices('centers')} args={[braceletCenterGeometry, polishedGold, 52]} castShadow />
        <instancedMesh ref={setBraceletMatrices('pins')} args={[braceletPinGeometry, darkSteel, 18]} />
        <group name="braceletLinks" ref={register('braceletLinks')} />
        <group position={[0, -0.0875, -0.006]} rotation={[0.15, 0, 0]}>
          <RoundedBox args={[0.021, 0.020, 0.0042]} radius={0.0012} smoothness={4} material={steel} />
          <RoundedBox args={[0.0175, 0.016, 0.0012]} position={[0, 0, 0.00245]} radius={0.0008} material={polishedSteel} />
          {Array.from({ length: 7 }, (_, i) => <RoundedBox key={i} args={[0.014, 0.00045, 0.00035]} position={[0, -0.006 + i * 0.002, 0.00325]} radius={0.0001} material={darkSteel} />)}
          <group ref={register('clasp')} />
        </group>
      </group>

      <group ref={register('seals')} />
    </group>
    </ProgressContext.Provider>
  );
}

export const Watch = memo(WatchComponent);
