import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { bezelAt, crownAt, dateIndexAt, explodeAmount, lumeAt } from './timeline';

function useSunrayTexture(): THREE.CanvasTexture {
  return useMemo(() => {
    const c = document.createElement('canvas'); c.width = c.height = 1024;
    const g = c.getContext('2d')!;
    g.fillStyle = '#0b3d91'; g.fillRect(0, 0, 1024, 1024);
    g.translate(512, 512);
    for (let i = 0; i < 720; i++) {
      const a = (i / 720) * Math.PI * 2;
      const grad = g.createLinearGradient(0, 0, Math.cos(a) * 512, Math.sin(a) * 512);
      const l = i % 2 === 0 ? 'rgba(90,160,230,0.20)' : 'rgba(4,24,64,0.22)';
      grad.addColorStop(0, 'rgba(70,140,220,0.25)'); grad.addColorStop(1, l);
      g.strokeStyle = grad; g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 512, Math.sin(a) * 512); g.stroke();
    }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8; return tex;
  }, []);
}

function useBezelTexture(): THREE.CanvasTexture {
  return useMemo(() => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = '#0a2f7d'; g.fillRect(0, 0, 1024, 128);
    g.fillStyle = '#e8c26a'; g.font = '700 64px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const marks = ['60', '10', '20', '30', '40', '50'];
    marks.forEach((m, i) => g.fillText(m, 60 + i * 170, 64));
    for (let i = 0; i < 60; i++) { g.fillRect(i * (1024 / 60), 8, 3, i % 5 === 0 ? 26 : 14); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping; return tex;
  }, []);
}

function useDateTexture(): THREE.CanvasTexture {
  return useMemo(() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = '#f4f6f8'; g.fillRect(0, 0, 512, 128);
    g.fillStyle = '#101820'; g.font = '600 72px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('28', 85, 68); g.fillText('29', 256, 68); g.fillText('30', 427, 68);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
  }, []);
}

export function WatchModel({ progressRef, timeRef }: { progressRef: React.MutableRefObject<number>; timeRef: React.MutableRefObject<number> }) {
  const root = useRef<THREE.Group>(null!);
  const bezel = useRef<THREE.Group>(null!);
  const crownG = useRef<THREE.Group>(null!);
  const hourH = useRef<THREE.Group>(null!);
  const minH = useRef<THREE.Group>(null!);
  const secH = useRef<THREE.Group>(null!);
  const dateDisc = useRef<THREE.Mesh>(null!);
  const crystalG = useRef<THREE.Group>(null!);
  const dialG = useRef<THREE.Group>(null!);
  const calG = useRef<THREE.Group>(null!);
  const moveG = useRef<THREE.Group>(null!);
  const backG = useRef<THREE.Group>(null!);
  const handsG = useRef<THREE.Group>(null!);
  const rotor = useRef<THREE.Mesh>(null!);
  const balance = useRef<THREE.Mesh>(null!);
  const lumeMats = useRef<THREE.MeshStandardMaterial[]>([]);
  const sunray = useSunrayTexture(); const bezTex = useBezelTexture(); const dateTex = useDateTexture();

  const mats = useMemo(() => ({
    steel: new THREE.MeshStandardMaterial({ color: '#d7dce1', metalness: 1.0, roughness: 0.32 }),
    steelBrush: new THREE.MeshStandardMaterial({ color: '#b9c0c7', metalness: 1.0, roughness: 0.45 }),
    gold: new THREE.MeshStandardMaterial({ color: '#d9a84e', metalness: 1.0, roughness: 0.24 }),
    goldPol: new THREE.MeshStandardMaterial({ color: '#e6bd6d', metalness: 1.0, roughness: 0.16 }),
    ceramic: new THREE.MeshStandardMaterial({ map: bezTex, color: '#ffffff', metalness: 0.15, roughness: 0.12 }),
    dial: new THREE.MeshStandardMaterial({ map: sunray, color: '#ffffff', metalness: 0.55, roughness: 0.32 }),
    black: new THREE.MeshStandardMaterial({ color: '#0b0e12', metalness: 0.6, roughness: 0.5 }),
    movement: new THREE.MeshStandardMaterial({ color: '#c9ccd2', metalness: 1.0, roughness: 0.35 }),
    brass: new THREE.MeshStandardMaterial({ color: '#c8a24a', metalness: 1.0, roughness: 0.3 }),
    ruby: new THREE.MeshStandardMaterial({ color: '#a8113a', metalness: 0.3, roughness: 0.2, emissive: '#5c0519', emissiveIntensity: 0.6 }),
    sapphire: new THREE.MeshPhysicalMaterial({ color: '#ffffff', metalness: 0, roughness: 0.02, transmission: 0.96, thickness: 0.0016, ior: 1.76, transparent: true, opacity: 0.28 }),
  }), [sunray, bezTex]);

  useFrame(() => {
    const p = progressRef.current; const t = timeRef.current;
    const ex = explodeAmount(p);
    const cr = crownAt(p);
    const di = dateIndexAt(p);
    const bz = bezelAt(p);
    const lume = lumeAt(p);

    // Root choreography: horizontal hero → orbit → vertical side-rest → face-on → dive → finale
    const g = root.current; if (!g) return;
    if (p < 0.10) { const k = p / 0.10; g.rotation.set(THREE.MathUtils.lerp(-0.35, -1.05, k), 0, THREE.MathUtils.lerp(0.15, 0.5, k)); g.position.set(0, THREE.MathUtils.lerp(-0.5, 0, 1 - Math.pow(1 - Math.min(1, (p + 0.02) / 0.08), 3)), 0); }
    else if (p < 0.18) { const k = (p - 0.10) / 0.08; g.rotation.set(THREE.MathUtils.lerp(-1.05, 0, k), THREE.MathUtils.lerp(0, 0.35, k), THREE.MathUtils.lerp(0.5, 0, k)); g.position.set(0, 0, 0); }
    else if (p < 0.30) { const k = (p - 0.18) / 0.12; g.rotation.set(THREE.MathUtils.lerp(0, -0.5, k), THREE.MathUtils.lerp(0.35, 1.45, k), 0); }
    else if (p < 0.36) { const k = (p - 0.30) / 0.06; g.rotation.set(THREE.MathUtils.lerp(-0.5, -0.15, k), THREE.MathUtils.lerp(1.45, 1.1, k), 0); }
    else if (p < 0.49) { const k = (p - 0.36) / 0.13; g.rotation.set(-0.15, THREE.MathUtils.lerp(1.1, 1.5, k), Math.PI / 2 * Math.min(1, k * 1.2)); }
    else if (p < 0.59) { const k = (p - 0.49) / 0.10; g.rotation.set(-0.15, THREE.MathUtils.lerp(1.5, 1.1 + Math.PI * 0.9, k), Math.PI / 2); }
    else if (p < 0.72) { const k = (p - 0.59) / 0.13; g.rotation.set(THREE.MathUtils.lerp(-0.15, 0, k), THREE.MathUtils.lerp(1.1 + Math.PI * 0.9, Math.PI * 2, k), THREE.MathUtils.lerp(Math.PI / 2, 0, k)); }
    else if (p < 0.80) { const k = (p - 0.72) / 0.08; g.rotation.set(0.1, THREE.MathUtils.lerp(0, 0.7, k), 0); g.position.set(0, THREE.MathUtils.lerp(0, 0.35, k), 0); }
    else if (p < 0.87) { g.rotation.set(0.1, 0.7, -0.15); g.position.set(0, THREE.MathUtils.lerp(0.35, -0.25, (p - 0.80) / 0.07), 0); }
    else if (p < 0.95) { const k = (p - 0.87) / 0.08; g.rotation.set(THREE.MathUtils.lerp(0.1, 0.3, k), THREE.MathUtils.lerp(0.7, 0.5, k), -0.1); g.position.set(0, THREE.MathUtils.lerp(-0.25, -0.45, k), 0); }
    else { const k = (p - 0.95) / 0.05; g.rotation.set(THREE.MathUtils.lerp(0.3, 0, k), THREE.MathUtils.lerp(0.5, 0, k), THREE.MathUtils.lerp(-0.1, 0, k)); g.position.set(0, THREE.MathUtils.lerp(-0.45, 0, k), 0); }

    // Explosion offsets along local X (watch axis) — crystal/bezel/hands/dial/calendar/movement/caseback
    crystalG.current.position.x = ex * 0.055;
    bezel.current.position.x = ex * 0.038;
    handsG.current.position.x = ex * 0.024;
    dialG.current.position.x = ex * 0.014;
    calG.current.position.x = ex * 0.004;
    dateDisc.current.position.x = ex * 0.009;
    moveG.current.position.x = -ex * 0.012;
    backG.current.position.x = -ex * 0.035;
    bezel.current.rotation.x = bz;

    // Crown: spin + pull along local Z (crown axis points +Z in our build)
    crownG.current.position.z = 0.0245 + cr.pull * 0.006;
    crownG.current.rotation.z = cr.spin;

    // Date disc: discrete lateral index (no morph)
    dateDisc.current.position.z = THREE.MathUtils.lerp(0.0042, 0.0042 - 0.004, Math.min(2, di) / 2);
    (dateDisc.current.material as THREE.MeshStandardMaterial).map!.offset.x = 0;

    // Hands: continuous 8-beat seconds + gearing; halt during setting, respond to crown
    const setting = cr.setting;
    const baseMin = 10 * 6 * (Math.PI / 180) * -1 + (setting ? (cr.spin * 0.35) : t * 0.008);
    const baseHr = 2 * 30 * (Math.PI / 180) * -1 + baseMin / 12;
    // seconds: 28,800 vph → 8 steps/sec
    const secStep = setting ? 0 : Math.floor(t * 8) / 8;
    const secAngle = -(secStep * (Math.PI * 2 / 60)) + 3.2;
    minH.current.rotation.z = baseMin; hourH.current.rotation.z = baseHr; secH.current.rotation.z = secAngle;

    if (rotor.current) rotor.current.rotation.z = t * 0.6;
    if (balance.current) balance.current.rotation.z = Math.sin(t * 12) * 0.9;

    // Lume: ramp emissive on markers/hands/pip only
    lumeMats.current.forEach((m) => { m.emissiveIntensity = lume * 3.2; });
  });

  const registerLume = (m: THREE.MeshStandardMaterial | null) => { if (m && !lumeMats.current.includes(m)) lumeMats.current.push(m); };
  const lumeMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#dff6ff', emissive: '#56CFFF', emissiveIntensity: 0, roughness: 0.4 }), []);

  // Bracelet links (instanced representation with real geometry curve)
  const links = useMemo(() => Array.from({ length: 11 }, (_, i) => i), []);

  return (
    <group ref={root} name="watchRoot">
      {/* CASE */}
      <group name="case">
        <mesh material={mats.steel} rotation={[0, 0, 0]}>
          <cylinderGeometry args={[0.0205, 0.0205, 0.012, 64]} />
        </mesh>
        <mesh material={mats.steelBrush} position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.0205, 0.0016, 16, 72]} />
        </mesh>
        {/* lugs */}
        {[-1, 1].map((s) => [0.011, -0.011].map((y, k) => (
          <mesh key={`${s}-${k}`} material={mats.steel} position={[0, y, s * 0.024]} rotation={[0, 0, s * 0.35]}>
            <boxGeometry args={[0.011, 0.007, 0.009]} />
          </mesh>
        )))}
        {/* crown guards */}
        <mesh material={mats.steel} position={[0, 0, 0.026]}><boxGeometry args={[0.01, 0.012, 0.006]} /></mesh>
      </group>

      {/* BEZEL */}
      <group ref={bezel} name="bezelCarrier">
        <mesh material={mats.gold} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.0208, 0.0028, 20, 96]} /></mesh>
        {Array.from({ length: 60 }).map((_, i) => {
          const a = (i / 60) * Math.PI * 2;
          return <mesh key={i} material={mats.goldPol} position={[Math.cos(a) * 0.0232, Math.sin(a) * 0.0232, 0]} rotation={[0, 0, a]}><boxGeometry args={[0.0012, 0.0018, 0.003]} /></mesh>;
        })}
        <mesh material={mats.ceramic} rotation={[0, 0, 0]} position={[0.0045, 0, 0]}><cylinderGeometry args={[0.0195, 0.0195, 0.0022, 72, 1, false]} /></mesh>
        {/* pip */}
        <mesh position={[0.0058, 0.0165, 0]} material={lumeMat} ref={(m) => { if (m) registerLume(lumeMat); }}>
          <sphereGeometry args={[0.0011, 16, 16]} />
        </mesh>
      </group>

      {/* CRYSTAL + CYCLOPS */}
      <group ref={crystalG} name="crystal">
        <mesh material={mats.sapphire} position={[0.0075, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.0175, 0.0175, 0.0012, 64]} />
        </mesh>
        <mesh material={mats.sapphire} position={[0.0086, 0, 0.0115]} scale={[1, 0.55, 0.35]}>
          <sphereGeometry args={[0.0032, 24, 16]} />
        </mesh>
      </group>

      {/* DIAL */}
      <group ref={dialG} name="dial" position={[0.004, 0, 0]}>
        <mesh material={mats.dial} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.0172, 0.0172, 0.0008, 72]} /></mesh>
        {/* hour markers: gold surround + lume insert */}
        {Array.from({ length: 12 }).map((_, i) => {
          if (i === 3) return null; // date aperture
          const a = (i / 12) * Math.PI * 2;
          const is12 = i === 0;
          return (
            <group key={i} position={[0.0006, Math.cos(a) * 0.0132, Math.sin(a) * 0.0132]} rotation={[a, 0, 0]}>
              <mesh material={mats.goldPol}><boxGeometry args={[0.0006, is12 ? 0.0042 : 0.0028, is12 ? 0.0016 : 0.0013]} /></mesh>
              <mesh material={lumeMat} position={[0.0004, 0, 0]}><boxGeometry args={[0.0002, is12 ? 0.0032 : 0.0019, 0.0008]} /></mesh>
            </group>
          );
        })}
        {/* date aperture + disc */}
        <mesh position={[0.0002, 0, 0]} rotation={[0, 0, 0]}>
          <boxGeometry args={[0.001, 0.004, 0.003]} />
          <meshBasicMaterial color="#0b3d91" />
        </mesh>
        <mesh ref={dateDisc} position={[0.0, 0.0042, 0]} rotation={[0, 0, 0]} material={new THREE.MeshStandardMaterial({ map: dateTex, roughness: 0.5 })}>
          <planeGeometry args={[0.012, 0.003]} />
        </mesh>
      </group>

      {/* HANDS */}
      <group ref={handsG} name="hands" position={[0.006, 0, 0]}>
        <group ref={hourH}>
          <mesh material={mats.goldPol} position={[0, 0.004, 0]}><boxGeometry args={[0.0005, 0.009, 0.001]} /></mesh>
          <mesh material={lumeMat} position={[0.0003, 0.004, 0]}><boxGeometry args={[0.0002, 0.007, 0.0006]} /></mesh>
          <mesh material={mats.goldPol} position={[0, 0.0085, 0]}><torusGeometry args={[0.0016, 0.0004, 10, 24]} /></mesh>
        </group>
        <group ref={minH}>
          <mesh material={mats.goldPol} position={[0, 0.0065, 0.0004]}><boxGeometry args={[0.0004, 0.014, 0.0008]} /></mesh>
          <mesh material={lumeMat} position={[0.0003, 0.0065, 0.0004]}><boxGeometry args={[0.00015, 0.011, 0.0005]} /></mesh>
        </group>
        <group ref={secH}>
          <mesh material={mats.goldPol} position={[0, 0.002, 0.0008]}><boxGeometry args={[0.00018, 0.016, 0.0003]} /></mesh>
          <mesh material={lumeMat} position={[0, 0.0095, 0.0008]}><sphereGeometry args={[0.0007, 12, 12]} /></mesh>
        </group>
        <mesh material={mats.goldPol}><cylinderGeometry args={[0.0012, 0.0012, 0.0012, 24]} /></mesh>
      </group>

      {/* CALENDAR + MOVEMENT */}
      <group ref={calG} name="calendar" position={[-0.002, 0, 0]}>
        <mesh material={mats.brass} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.014, 0.014, 0.0015, 48]} /></mesh>
      </group>
      <group ref={moveG} name="movement" position={[-0.006, 0, 0]}>
        <mesh material={mats.movement} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.0155, 0.0155, 0.004, 48]} /></mesh>
        <mesh material={mats.brass} position={[-0.002, 0.005, 0.004]}><cylinderGeometry args={[0.003, 0.003, 0.001, 24]} /></mesh>
        <mesh material={mats.movement} position={[-0.002, -0.004, -0.003]}><cylinderGeometry args={[0.0022, 0.0022, 0.001, 20]} /></mesh>
        <mesh ref={balance} material={mats.goldPol} position={[-0.003, -0.007, 0.005]}><torusGeometry args={[0.0028, 0.0004, 10, 32]} /></mesh>
        <mesh material={mats.ruby} position={[-0.003, 0, 0]}><sphereGeometry args={[0.0006, 10, 10]} /></mesh>
        <mesh ref={rotor} material={mats.gold} position={[-0.004, 0, 0]}><boxGeometry args={[0.0008, 0.02, 0.006]} /></mesh>
      </group>

      {/* CASEBACK */}
      <group ref={backG} name="caseback" position={[-0.009, 0, 0]}>
        <mesh material={mats.steel} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.017, 0.017, 0.002, 64]} /></mesh>
        <mesh material={mats.black} rotation={[0, 0, Math.PI / 2]} position={[-0.001, 0, 0]}><torusGeometry args={[0.015, 0.0008, 10, 64]} /></mesh>
      </group>

      {/* CROWN */}
      <group ref={crownG} name="crown" position={[0, 0, 0.0245]} rotation={[Math.PI / 2, 0, 0]}>
        <mesh material={mats.goldPol} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.0032, 0.0032, 0.004, 32]} /></mesh>
        {Array.from({ length: 24 }).map((_, i) => {
          const a = (i / 24) * Math.PI * 2;
          return <mesh key={i} material={mats.gold} position={[Math.cos(a) * 0.0032, Math.sin(a) * 0.0032, 0]}><boxGeometry args={[0.0004, 0.0004, 0.004]} /></mesh>;
        })}
        <mesh material={mats.steelBrush} position={[0, 0, -0.005]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.0012, 0.0012, 0.007, 16]} /></mesh>
      </group>

      {/* BRACELET — full Oyster: 3-piece links both directions + clasp */}
      <group name="bracelet">
        {links.map((i) => {
          const top = i < 6; const k = top ? i : i - 5;
          const z = top ? 0.032 + k * 0.008 : -(0.032 + k * 0.008);
          return (
            <group key={i} position={[0, -0.004 - k * 0.0012, z]} rotation={[top ? -0.12 * k : 0.12 * k, 0, 0]}>
              <mesh material={mats.steel}><boxGeometry args={[0.014, 0.003, 0.007]} /></mesh>
              <mesh material={mats.goldPol} position={[0, 0.0004, 0]}><boxGeometry args={[0.006, 0.0032, 0.0072]} /></mesh>
            </group>
          );
        })}
        <mesh material={mats.steel} position={[0, -0.014, 0.085]}><boxGeometry args={[0.016, 0.004, 0.02]} /></mesh>
        <mesh material={mats.steel} position={[0, -0.014, -0.085]}><boxGeometry args={[0.016, 0.004, 0.02]} /></mesh>
      </group>
    </group>
  );
}
