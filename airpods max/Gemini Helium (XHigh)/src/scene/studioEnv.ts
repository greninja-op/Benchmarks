import * as THREE from 'three';

export interface StudioRig {
  envMap: THREE.Texture;
  keyLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  fillLight: THREE.DirectionalLight;
  sweepLight: THREE.PointLight;
  hemiLight: THREE.HemisphereLight;
  updateSweep: (progress: number, darkStageAmount: number) => void;
  dispose: () => void;
}

/**
 * Generates an Apple-caliber studio HDRI environment map using PMREMGenerator
 * with bright softbox strips, overhead diffuser dome, cool/warm bounce cards,
 * and deliberate dark negative-fill contrast flags so anodized aluminum and
 * mirror-chrome stainless steel display razor-sharp specular gradients.
 */
export function buildStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#2c3036');

  const makePanel = (
    w: number,
    h: number,
    colorHex: string,
    intensity: number,
    pos: [number, number, number],
    lookAt: [number, number, number] = [0, 0, 0]
  ) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
  };

  // Large ambient cyclorama dome
  const domeGeo = new THREE.SphereGeometry(28, 32, 16);
  const domeMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#c8cdd4'),
    side: THREE.BackSide,
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  // Crisp bright overhead studio softbox (creates iconic top edge highlight across curved cups)
  makePanel(18, 9, '#ffffff', 3.4, [0, 14, 2]);
  makePanel(14, 3.5, '#f2f6ff', 4.6, [6, 11, 7]);

  // High-contrast vertical strip softboxes on left/right (carve liquid-metal bevel highlights!)
  makePanel(3.4, 18, '#ffffff', 4.8, [-13, 3, 9]);
  makePanel(2.8, 16, '#f4f8ff', 4.2, [13.5, 4, 8]);

  // Back rim softbox strips for unmistakable edge separation
  makePanel(16, 4.5, '#f8fbff', 3.6, [0, 7, -14]);
  makePanel(4.2, 14, '#e9f0fb', 3.4, [-12, 2, -10]);
  makePanel(4.2, 14, '#fff6eb', 2.8, [12, 2, -10]);

  // Subtle lower bounce fill so bottom aluminum contours never crush to black
  makePanel(24, 20, '#d8dce2', 1.15, [0, -13, 0]);

  // Strategic dark negative-fill contrast flags (essential for photoreal metallic chrome!)
  makePanel(5.5, 16, '#14161a', 1.0, [-11, 1, 1.5]);
  makePanel(5.5, 16, '#121418', 1.0, [11, 1, 0.5]);
  makePanel(10, 4.2, '#181b20', 1.0, [0, 2.5, 13.5]);
  makePanel(8, 3.2, '#17191e', 1.0, [6, -2, -12]);

  // Crisp narrow highlight accent ribbon for Digital Crown knurling sparkle
  makePanel(1.2, 14, '#ffffff', 5.8, [8.5, 8, 10]);
  makePanel(1.1, 10, '#eef4ff', 5.0, [-6.5, 9, -8]);

  const rt = pmrem.fromScene(envScene, 0.032);
  pmrem.dispose();

  // Clean up temporary offscreen geometries/materials
  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (obj.material instanceof THREE.Material) obj.material.dispose();
    }
  });

  return rt.texture;
}

export function createStudioRig(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene
): StudioRig {
  const envMap = buildStudioEnvironment(renderer);
  scene.environment = envMap;

  const hemiLight = new THREE.HemisphereLight('#f6f8fc', '#c7ccd4', 0.55);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#ffffff', 1.85);
  keyLight.position.set(4.5, 6.2, 5.5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 22;
  keyLight.shadow.camera.left = -2.4;
  keyLight.shadow.camera.right = 2.4;
  keyLight.shadow.camera.top = 2.4;
  keyLight.shadow.camera.bottom = -2.4;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.025;
  keyLight.shadow.radius = 4;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight('#e6eefb', 0.72);
  fillLight.position.set(-5.0, 2.2, 4.0);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight('#f4f7ff', 1.35);
  rimLight.position.set(-3.2, 4.6, -5.2);
  scene.add(rimLight);

  // Moving specular sweep point light that glides highlights across anodized aluminum curves
  const sweepLight = new THREE.PointLight('#ffffff', 2.4, 9, 1.5);
  sweepLight.position.set(2.2, 2.0, 2.8);
  scene.add(sweepLight);

  const updateSweep = (progress: number, darkStageAmount: number) => {
    const angle = progress * Math.PI * 2.6 - 0.65;
    keyLight.position.set(
      Math.cos(angle * 0.55) * 4.8 + 1.4,
      5.4 + Math.sin(progress * Math.PI * 2.0) * 1.3,
      Math.sin(angle * 0.45) * 2.8 + 4.8
    );

    rimLight.position.set(
      -Math.cos(angle * 0.8) * 4.6,
      3.8 + Math.cos(progress * Math.PI * 3.0) * 1.4,
      -4.6 + Math.sin(angle * 0.5) * 1.4
    );

    // Tight localized sheen glide (especially dramatic over Digital Crown macro)
    sweepLight.position.set(
      Math.sin(angle * 1.4) * 2.8 + 0.5,
      1.6 + Math.cos(angle * 1.1) * 1.1,
      2.2 + Math.cos(angle * 0.9) * 1.4
    );

    // Crisp elevated key/rim intensity on darker exploded-view studio stage
    keyLight.intensity = 1.85 + darkStageAmount * 0.55;
    rimLight.intensity = 1.35 + darkStageAmount * 0.85;
    hemiLight.intensity = 0.55 - darkStageAmount * 0.14;
    sweepLight.intensity = 2.2 + darkStageAmount * 1.4;
    scene.environmentIntensity = 1.02 + darkStageAmount * 0.18;
  };

  return {
    envMap,
    keyLight,
    rimLight,
    fillLight,
    sweepLight,
    hemiLight,
    updateSweep,
    dispose() {
      envMap.dispose();
    },
  };
}
