import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import {
  bandGeometry,
  cushionGeometry,
  roundedExtrude,
  roundedPlaneGeometry,
  roundedRingGeometry,
  smartCaseBodyGeometry,
  smartCaseFlapGeometry,
} from '../lib/geometry';
import { createTextureLibrary } from '../lib/textures';
import { FINISHES, lerp, smoothstep } from '../lib/finishes';

const V3 = THREE.Vector3;

function Rod({ start, end, radius, material, radialSegments = 24 }) {
  const data = useMemo(() => {
    const a = new V3(...start);
    const b = new V3(...end);
    const direction = b.clone().sub(a);
    return {
      length: direction.length(),
      position: a.add(b).multiplyScalar(0.5),
      quaternion: new THREE.Quaternion().setFromUnitVectors(
        new V3(0, 1, 0),
        direction.normalize(),
      ),
    };
  }, [start, end]);

  return (
    <mesh
      position={data.position}
      quaternion={data.quaternion}
      material={material}
      castShadow
    >
      <cylinderGeometry args={[radius, radius, data.length, radialSegments]} />
    </mesh>
  );
}

function Crown({ crownRef, anchorRef, material, darkMaterial }) {
  const ridges = useMemo(() => Array.from({ length: 44 }, (_, index) => index), []);

  return (
    <group ref={crownRef} position={[0.02, 0.89, -0.16]}>
      <mesh material={material} castShadow>
        <cylinderGeometry args={[0.103, 0.103, 0.095, 64]} />
      </mesh>
      <mesh position={[0, 0.052, 0]} material={darkMaterial}>
        <cylinderGeometry args={[0.083, 0.083, 0.012, 64]} />
      </mesh>
      <mesh position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]} material={material}>
        <torusGeometry args={[0.055, 0.004, 8, 64]} />
      </mesh>
      {ridges.map((index) => {
        const angle = (index / ridges.length) * Math.PI * 2;
        return (
          <mesh
            key={index}
            position={[Math.cos(angle) * 0.104, 0, Math.sin(angle) * 0.104]}
            rotation={[0, -angle, 0]}
            material={material}
          >
            <boxGeometry args={[0.014, 0.083, 0.012]} />
          </mesh>
        );
      })}
      <object3D ref={anchorRef} position={[0, 0.11, 0]} />
    </group>
  );
}

function DriverAssembly({ driverRef, anchorRef, materials }) {
  return (
    <group ref={driverRef}>
      <group position={[0, 0, 0.13]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.driver} castShadow>
          <cylinderGeometry args={[0.43, 0.43, 0.12, 80]} />
        </mesh>
        <mesh position={[0, 0, 0.071]} material={materials.diaphragm}>
          <circleGeometry args={[0.37, 80]} />
        </mesh>
        {[0.18, 0.27, 0.35].map((radius) => (
          <mesh key={radius} position={[0, 0, 0.076]} material={materials.driverRing}>
            <torusGeometry args={[radius, 0.008, 8, 80]} />
          </mesh>
        ))}
        <mesh position={[0, 0, -0.025]} material={materials.magnet}>
          <torusGeometry args={[0.31, 0.075, 24, 96]} />
        </mesh>
        <mesh position={[0, 0, -0.105]} material={materials.magnet}>
          <torusGeometry args={[0.28, 0.045, 20, 96]} />
        </mesh>
      </group>
      <object3D ref={anchorRef} position={[0, 0.15, 0.25]} />
    </group>
  );
}

function Electronics({ electronicsRef, anchorRef, materials }) {
  const flexGeometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new V3(-0.18, -0.24, 0),
      new V3(-0.3, -0.08, 0.035),
      new V3(-0.25, 0.16, 0.05),
      new V3(-0.1, 0.28, 0.03),
    ]);
    return new THREE.TubeGeometry(curve, 48, 0.022, 8, false);
  }, []);

  return (
    <group ref={electronicsRef}>
      <group position={[0.03, 0, 0.12]}>
        <RoundedBox args={[0.38, 0.54, 0.045]} radius={0.025} smoothness={4}>
          <primitive object={materials.circuit} attach="material" />
        </RoundedBox>
        {[
          [-0.08, 0.12, 0.13, 0.14],
          [0.09, -0.03, 0.1, 0.11],
          [-0.07, -0.17, 0.08, 0.07],
        ].map(([x, y, width, height], index) => (
          <RoundedBox
            key={index}
            args={[width, height, 0.025]}
            radius={0.008}
            smoothness={2}
            position={[x, y, 0.034]}
          >
            <primitive object={materials.chip} attach="material" />
          </RoundedBox>
        ))}
        {[-0.23, -0.12, 0, 0.12, 0.23].map((y) => (
          <mesh key={y} position={[0.205, y, 0]} material={materials.contact}>
            <boxGeometry args={[0.055, 0.025, 0.012]} />
          </mesh>
        ))}
        <mesh geometry={flexGeometry} material={materials.flex} position={[0, 0, -0.035]} />
        <RoundedBox
          args={[0.13, 0.19, 0.035]}
          radius={0.018}
          smoothness={3}
          position={[-0.28, 0.2, -0.02]}
        >
          <primitive object={materials.sensor} attach="material" />
        </RoundedBox>
      </group>
      <object3D ref={anchorRef} position={[0.05, 0.05, 0.2]} />
    </group>
  );
}

function EarCup({
  side,
  geometry,
  materials,
  shellRef,
  baffleRef,
  driverRef,
  electronicsRef,
  cushionRef,
  crownRef,
  noiseRef,
  anchors,
}) {
  const isRight = side === 1;
  const innerMaterial = isRight ? materials.innerRight : materials.innerLeft;

  return (
    <group>
      <group ref={shellRef}>
        <mesh
          geometry={geometry.shell}
          material={materials.aluminum}
          position={[0, 0, -0.27]}
          castShadow
          receiveShadow
        />
        <mesh geometry={geometry.rim} material={materials.polished} position={[0, 0, -0.055]} />
        <mesh geometry={geometry.bafflePlate} material={materials.baffle} position={[0, 0, -0.015]} />

        {[-0.15, 0, 0.15].map((x) => (
          <RoundedBox
            key={x}
            args={[0.085, 0.016, 0.045]}
            radius={0.007}
            smoothness={2}
            position={[x, -0.823, -0.16]}
          >
            <primitive object={materials.vent} attach="material" />
          </RoundedBox>
        ))}
        <RoundedBox
          args={[0.13, 0.018, 0.024]}
          radius={0.008}
          smoothness={2}
          position={[side * 0.37, -0.59, 0.006]}
          rotation={[0, 0, side * -0.65]}
        >
          <primitive object={materials.vent} attach="material" />
        </RoundedBox>
        <RoundedBox
          args={[0.055, 0.018, 0.024]}
          radius={0.007}
          smoothness={2}
          position={[side * 0.43, -0.51, 0.006]}
          rotation={[0, 0, side * -0.65]}
        >
          <primitive object={materials.vent} attach="material" />
        </RoundedBox>

        {isRight && (
          <>
            <Crown
              crownRef={crownRef}
              anchorRef={anchors.crown}
              material={materials.polished}
              darkMaterial={materials.crownTop}
            />
            <group ref={noiseRef} position={[-0.34, 0.875, 0.13]}>
              <RoundedBox args={[0.24, 0.06, 0.105]} radius={0.028} smoothness={5}>
                <primitive object={materials.noiseButton} attach="material" />
              </RoundedBox>
              <object3D ref={anchors.noise} position={[0, 0.055, 0]} />
            </group>
          </>
        )}
        {isRight && <object3D ref={anchors.shell} position={[0, 0, -0.08]} />}
      </group>

      <group ref={baffleRef}>
        <mesh geometry={geometry.perforatedPlate} material={materials.perforated} position={[0, 0, 0.045]} />
        <mesh
          position={[0, 0, 0.105]}
          scale={[0.84, 1.22, 1]}
          material={materials.polished}
        >
          <torusGeometry args={[0.49, 0.022, 12, 96]} />
        </mesh>
        {Array.from({ length: 7 }, (_, index) => {
          const angle = (index / 7) * Math.PI * 2;
          return (
            <mesh
              key={index}
              position={[Math.cos(angle) * 0.41, Math.sin(angle) * 0.59, 0.11]}
              rotation={[Math.PI / 2, 0, 0]}
              material={index % 2 ? materials.pin : materials.contact}
            >
              <cylinderGeometry args={[0.023, 0.023, 0.026, 20]} />
            </mesh>
          );
        })}
      </group>

      <DriverAssembly
        driverRef={driverRef}
        anchorRef={isRight ? anchors.driver : { current: null }}
        materials={materials}
      />
      {isRight && (
        <Electronics
          electronicsRef={electronicsRef}
          anchorRef={anchors.electronics}
          materials={materials}
        />
      )}

      <group ref={cushionRef} position={[0, 0, 0.29]}>
        <mesh geometry={geometry.cushion} material={materials.cushion} castShadow receiveShadow />
        <mesh geometry={geometry.innerMesh} material={innerMaterial} position={[0, 0, 0.075]} />
        {!isRight && <object3D ref={anchors.fabric} position={[0, 0.05, 0.3]} />}
        {isRight && <object3D ref={anchors.cushion} position={[0, 0.1, 0.35]} />}
      </group>
    </group>
  );
}

function SmartCase({ caseRef, flapRef, geometry, materials }) {
  return (
    <group ref={caseRef} visible={false}>
      <mesh geometry={geometry.caseBody} material={materials.case} castShadow receiveShadow />
      <mesh position={[0, -0.42, -0.24]} material={materials.caseLining}>
        <boxGeometry args={[2.75, 1.18, 0.025]} />
      </mesh>
      <group ref={flapRef} position={[0, 0.49, 0.15]}>
        <mesh geometry={geometry.caseFlap} material={materials.case} castShadow receiveShadow />
        <RoundedBox args={[0.24, 0.035, 0.025]} radius={0.015} position={[0, -0.08, 0.07]}>
          <primitive object={materials.caseSeam} attach="material" />
        </RoundedBox>
      </group>
    </group>
  );
}

export default function AirPodsMax({ progress, manualColor, anchors, onAutoColor }) {
  const textures = useMemo(() => createTextureLibrary(), []);
  const leftCup = useRef();
  const rightCup = useRef();
  const headband = useRef();
  const leftCushion = useRef();
  const rightCushion = useRef();
  const rightShell = useRef();
  const rightBaffle = useRef();
  const rightDriver = useRef();
  const rightElectronics = useRef();
  const crown = useRef();
  const noise = useRef();
  const caseRef = useRef();
  const flapRef = useRef();
  const previousAutoColor = useRef(-1);

  const geometry = useMemo(
    () => ({
      shell: roundedExtrude({
        width: 1.25,
        height: 1.64,
        radius: 0.57,
        depth: 0.22,
        bevel: 0.14,
        bevelSegments: 8,
      }),
      rim: roundedRingGeometry({
        outerWidth: 1.25,
        outerHeight: 1.64,
        innerWidth: 1.1,
        innerHeight: 1.49,
        radius: 0.56,
        depth: 0.055,
      }),
      bafflePlate: roundedExtrude({
        width: 1.1,
        height: 1.49,
        radius: 0.5,
        depth: 0.05,
        bevel: 0.04,
      }),
      perforatedPlate: roundedPlaneGeometry(0.99, 1.38, 0.46),
      cushion: cushionGeometry(),
      innerMesh: roundedPlaneGeometry(0.66, 1.03, 0.31),
      caseBody: smartCaseBodyGeometry(),
      caseFlap: smartCaseFlapGeometry(),
    }),
    [],
  );

  const band = useMemo(() => {
    const frameCurve = new THREE.CatmullRomCurve3(
      [
        [-1.35, 0.62, -0.24],
        [-1.48, 1.45, -0.24],
        [-1.16, 2.08, -0.24],
        [0, 2.36, -0.24],
        [1.16, 2.08, -0.24],
        [1.48, 1.45, -0.24],
        [1.35, 0.62, -0.24],
      ].map((point) => new V3(...point)),
      false,
      'catmullrom',
      0.35,
    );
    const canopyCurve = new THREE.CatmullRomCurve3(
      [
        [-1.29, 1.08, -0.15],
        [-1.36, 1.66, -0.15],
        [-0.95, 2.14, -0.15],
        [0, 2.25, -0.15],
        [0.95, 2.14, -0.15],
        [1.36, 1.66, -0.15],
        [1.29, 1.08, -0.15],
      ].map((point) => new V3(...point)),
      false,
      'catmullrom',
      0.35,
    );
    return {
      frame: bandGeometry(frameCurve, 0.39, 0.065, 180),
      canopy: bandGeometry(canopyCurve, 0.29, 0.038, 160),
    };
  }, []);

  const materials = useMemo(() => {
    const aluminum = new THREE.MeshPhysicalMaterial({
      color: FINISHES[0].aluminum,
      metalness: 0.92,
      roughness: 0.25,
      clearcoat: 0.18,
      clearcoatRoughness: 0.24,
      bumpMap: textures.aluminumGrain,
      bumpScale: 0.012,
    });
    const cushion = new THREE.MeshPhysicalMaterial({
      color: FINISHES[0].cushion,
      map: textures.fabric.map,
      bumpMap: textures.fabric.bump,
      bumpScale: 0.035,
      roughness: 0.96,
      metalness: 0,
      sheen: 1,
      sheenRoughness: 0.88,
      sheenColor: new THREE.Color(FINISHES[0].cushion),
    });
    const canopy = new THREE.MeshPhysicalMaterial({
      color: FINISHES[0].canopy,
      map: textures.fabric.map,
      bumpMap: textures.fabric.bump,
      bumpScale: 0.026,
      roughness: 0.98,
      sheen: 0.85,
      sheenRoughness: 0.9,
      sheenColor: new THREE.Color(FINISHES[0].canopy),
      side: THREE.DoubleSide,
    });
    const caseMaterial = new THREE.MeshPhysicalMaterial({
      color: FINISHES[0].case,
      map: textures.caseGrain,
      bumpMap: textures.caseGrain,
      bumpScale: 0.022,
      roughness: 0.79,
      clearcoat: 0.08,
      clearcoatRoughness: 0.72,
    });
    const innerCommon = {
      bumpScale: 0.025,
      roughness: 1,
      metalness: 0,
      color: '#a5a5a1',
    };

    return {
      aluminum,
      cushion,
      canopy,
      case: caseMaterial,
      polished: new THREE.MeshPhysicalMaterial({
        color: '#d7d8d6',
        metalness: 1,
        roughness: 0.075,
        clearcoat: 0.25,
      }),
      baffle: new THREE.MeshStandardMaterial({ color: '#242628', metalness: 0.5, roughness: 0.5 }),
      perforated: new THREE.MeshStandardMaterial({
        map: textures.perforation,
        metalness: 0.72,
        roughness: 0.43,
      }),
      innerLeft: new THREE.MeshStandardMaterial({
        ...innerCommon,
        map: textures.leftMesh.map,
        bumpMap: textures.leftMesh.bump,
      }),
      innerRight: new THREE.MeshStandardMaterial({
        ...innerCommon,
        map: textures.rightMesh.map,
        bumpMap: textures.rightMesh.bump,
      }),
      driver: new THREE.MeshStandardMaterial({ color: '#303234', metalness: 0.82, roughness: 0.31 }),
      driverRing: new THREE.MeshStandardMaterial({ color: '#777b7c', metalness: 0.9, roughness: 0.25 }),
      diaphragm: new THREE.MeshPhysicalMaterial({
        color: '#151719',
        metalness: 0.35,
        roughness: 0.58,
        clearcoat: 0.18,
      }),
      magnet: new THREE.MeshStandardMaterial({ color: '#44494b', metalness: 0.88, roughness: 0.28 }),
      circuit: new THREE.MeshPhysicalMaterial({ color: '#314b40', metalness: 0.15, roughness: 0.62 }),
      chip: new THREE.MeshStandardMaterial({ color: '#111315', metalness: 0.25, roughness: 0.5 }),
      sensor: new THREE.MeshStandardMaterial({ color: '#17191b', metalness: 0.2, roughness: 0.38 }),
      flex: new THREE.MeshStandardMaterial({ color: '#a56f35', metalness: 0.55, roughness: 0.42 }),
      contact: new THREE.MeshStandardMaterial({ color: '#c4a560', metalness: 0.9, roughness: 0.24 }),
      pin: new THREE.MeshStandardMaterial({ color: '#242628', metalness: 0.8, roughness: 0.3 }),
      vent: new THREE.MeshStandardMaterial({ color: '#101112', metalness: 0.25, roughness: 0.55 }),
      crownTop: new THREE.MeshStandardMaterial({ color: '#27292a', metalness: 0.72, roughness: 0.32 }),
      noiseButton: new THREE.MeshPhysicalMaterial({ color: '#b9bbbd', metalness: 0.8, roughness: 0.22 }),
      caseLining: new THREE.MeshStandardMaterial({ color: '#242526', roughness: 0.96 }),
      caseSeam: new THREE.MeshStandardMaterial({ color: '#777772', roughness: 0.8 }),
    };
  }, [textures]);

  const finishColors = useMemo(
    () =>
      FINISHES.map((finish) => ({
        aluminum: new THREE.Color(finish.aluminum),
        canopy: new THREE.Color(finish.canopy),
        cushion: new THREE.Color(finish.cushion),
        case: new THREE.Color(finish.case),
      })),
    [],
  );
  const currentColors = useRef({
    aluminum: finishColors[0].aluminum.clone(),
    canopy: finishColors[0].canopy.clone(),
    cushion: finishColors[0].cushion.clone(),
    case: finishColors[0].case.clone(),
  });
  const targetColors = useRef({
    aluminum: finishColors[0].aluminum.clone(),
    canopy: finishColors[0].canopy.clone(),
    cushion: finishColors[0].cushion.clone(),
    case: finishColors[0].case.clone(),
  });

  useFrame((_, delta) => {
    const p = progress.current;
    const blend = 1 - Math.exp(-Math.min(delta, 0.05) * 9);

    if (manualColor.current === null) {
      const colorPosition = smoothstep(0.12, 0.26, p) * (FINISHES.length - 1);
      const lowIndex = Math.min(FINISHES.length - 2, Math.floor(colorPosition));
      const localMix = colorPosition - lowIndex;
      const highIndex = Math.min(FINISHES.length - 1, lowIndex + 1);
      Object.keys(targetColors.current).forEach((key) => {
        targetColors.current[key]
          .copy(finishColors[lowIndex][key])
          .lerp(finishColors[highIndex][key], localMix);
      });
      const automaticIndex = Math.round(colorPosition);
      if (automaticIndex !== previousAutoColor.current) {
        previousAutoColor.current = automaticIndex;
        onAutoColor?.(automaticIndex);
      }
    } else {
      const selected = finishColors[manualColor.current];
      Object.keys(targetColors.current).forEach((key) => {
        targetColors.current[key].copy(selected[key]);
      });
    }

    Object.keys(currentColors.current).forEach((key) => {
      currentColors.current[key].lerp(targetColors.current[key], blend);
    });
    materials.aluminum.color.copy(currentColors.current.aluminum);
    materials.cushion.color.copy(currentColors.current.cushion);
    materials.cushion.sheenColor.copy(currentColors.current.cushion);
    materials.canopy.color.copy(currentColors.current.canopy);
    materials.canopy.sheenColor.copy(currentColors.current.canopy);
    materials.case.color.copy(currentColors.current.case);

    const detach = smoothstep(0.58, 0.635, p) * (1 - smoothstep(0.675, 0.72, p));
    const explode = smoothstep(0.72, 0.79, p) * (1 - smoothstep(0.845, 0.88, p));
    const finale = smoothstep(0.88, 0.96, p);

    if (leftCushion.current && rightCushion.current) {
      leftCushion.current.position.set(
        -detach * 0.85 - 2.4 * explode,
        detach * 0.12,
        0.29 + detach * 0.82 + explode * 0.3,
      );
      rightCushion.current.position.set(
        detach * 0.85 + 2.4 * explode,
        detach * 0.12,
        0.29 + detach * 0.82 + explode * 0.3,
      );
      leftCushion.current.rotation.y = -detach * 0.34 - explode * 0.15;
      rightCushion.current.rotation.y = detach * 0.34 + explode * 0.15;
    }

    if (rightShell.current) {
      rightShell.current.position.x = -2.4 * explode;
      rightShell.current.position.z = -0.35 * explode;
    }
    if (rightBaffle.current) {
      rightBaffle.current.position.x = -1.2 * explode;
      rightBaffle.current.position.z = -0.16 * explode;
    }
    if (rightDriver.current) {
      rightDriver.current.position.x = 0;
      rightDriver.current.position.z = 0;
    }
    if (rightElectronics.current) {
      rightElectronics.current.position.x = 1.2 * explode;
      rightElectronics.current.position.z = 0.16 * explode;
    }

    if (headband.current) {
      const headbandScale = Math.max(0.001, 1 - explode);
      headband.current.scale.setScalar(headbandScale);
      headband.current.visible = explode < 0.995;
    }
    if (leftCup.current) {
      const leftScale = Math.max(0.001, 1 - explode);
      leftCup.current.scale.setScalar(leftScale);
      leftCup.current.visible = explode < 0.995;
      leftCup.current.rotation.y = -finale * Math.PI * 0.5;
      leftCup.current.position.y = -finale * 0.48;
    }
    if (rightCup.current) {
      rightCup.current.rotation.y = finale * Math.PI * 0.5;
      rightCup.current.position.y = -finale * 0.48;
    }

    if (crown.current) crown.current.rotation.y = smoothstep(0.26, 0.43, p) * Math.PI * 5;
    if (noise.current) {
      const press = smoothstep(0.31, 0.33, p) * (1 - smoothstep(0.35, 0.37, p));
      noise.current.position.y = 0.875 - press * 0.018;
    }

    if (caseRef.current) {
      const caseIn = smoothstep(0.86, 0.93, p);
      caseRef.current.visible = p > 0.845;
      caseRef.current.position.set(0, lerp(-3.3, 0, caseIn), -0.18);
      caseRef.current.scale.setScalar(0.88 + caseIn * 0.12);
      if (flapRef.current) {
        flapRef.current.rotation.x = (1 - smoothstep(0.945, 0.986, p)) * 1.72;
      }
    }
  });

  return (
    <group>
      <group ref={headband}>
        <mesh geometry={band.frame} material={materials.aluminum} castShadow receiveShadow />
        <mesh geometry={band.canopy} material={materials.canopy} receiveShadow />
        {[-1, 1].map((side) => (
          <group key={side}>
            <Rod
              start={[side * 1.35, 0.58, -0.23]}
              end={[side * 1.43, 1.48, -0.23]}
              radius={0.052}
              material={materials.polished}
            />
            <Rod
              start={[side * 1.34, 0.58, -0.23]}
              end={[side * 1.39, 1.03, -0.23]}
              radius={0.083}
              material={materials.aluminum}
              radialSegments={32}
            />
            <RoundedBox
              args={[0.24, 0.34, 0.29]}
              radius={0.09}
              smoothness={6}
              position={[side * 1.35, 0.67, -0.22]}
              rotation={[0, 0, side * -0.1]}
            >
              <primitive object={materials.aluminum} attach="material" />
            </RoundedBox>
          </group>
        ))}
      </group>

      <group ref={leftCup} position={[-1.35, 0, 0]}>
        <EarCup
          side={-1}
          geometry={geometry}
          materials={materials}
          cushionRef={leftCushion}
          anchors={anchors}
        />
      </group>
      <group ref={rightCup} position={[1.35, 0, 0]}>
        <EarCup
          side={1}
          geometry={geometry}
          materials={materials}
          shellRef={rightShell}
          baffleRef={rightBaffle}
          driverRef={rightDriver}
          electronicsRef={rightElectronics}
          cushionRef={rightCushion}
          crownRef={crown}
          noiseRef={noise}
          anchors={anchors}
        />
      </group>

      <SmartCase
        caseRef={caseRef}
        flapRef={flapRef}
        geometry={geometry}
        materials={materials}
      />
    </group>
  );
}
