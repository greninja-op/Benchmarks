/* ============================================================
   Studio environment — custom HDR softbox environment built in
   code (PMREM), animated key/rim area lights and contact shadows.
   ============================================================ */

import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';

function buildEnvScene() {
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x040405);

  // Large gradient room dome: gives metals a soft mid-grey base reflection
  // instead of mirroring pure black between the softboxes.
  const domeGeo = new THREE.SphereGeometry(90, 64, 40);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0.62, 0.64, 0.7) },
      horizonColor: { value: new THREE.Color(0.4, 0.41, 0.45) },
      bottomColor: { value: new THREE.Color(0.012, 0.012, 0.015) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      uniform vec3 bottomColor;
      varying vec3 vDir;
      void main() {
        float h = normalize(vDir).y;
        vec3 c = h > 0.0
          ? mix(horizonColor, topColor, pow(clamp(h, 0.0, 1.0), 0.62))
          : mix(horizonColor, bottomColor, pow(clamp(-h, 0.0, 1.0), 0.45));
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  });
  env.add(new THREE.Mesh(domeGeo, domeMat));

  const geo = new THREE.PlaneGeometry(1, 1);
  const panels = [];

  const addPanel = ({ w, h, color, intensity, pos, look = [0, 0, 0], rotZ = 0 }) => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity) });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.scale.set(w, h, 1);
    m.lookAt(new THREE.Vector3(look[0], look[1], look[2]));
    m.rotateZ(rotZ);
    env.add(m);
    panels.push(m);
    return m;
  };

  // Big warm key softbox, high front-right
  addPanel({ w: 30, h: 18, color: 0xfff6ec, intensity: 7.5, pos: [6, 26, 20] });
  // Thin, very bright specular strip — the long "studio line" highlight
  addPanel({ w: 46, h: 1.8, color: 0xffffff, intensity: 14, pos: [0, 20, 6], look: [0, 0, 0], rotZ: 0.04 });
  // Cool tall strip, camera left
  addPanel({ w: 7, h: 34, color: 0xdfeaff, intensity: 5.5, pos: [-27, 6, 8] });
  // Warm tall strip, camera right / behind
  addPanel({ w: 6, h: 30, color: 0xfff1df, intensity: 4.2, pos: [28, 9, -3] });
  // Back rim strip
  addPanel({ w: 44, h: 5, color: 0xcfe2ff, intensity: 4.5, pos: [0, 14, -28] });
  // Ceiling wash
  addPanel({ w: 36, h: 22, color: 0xf4f5f8, intensity: 2.2, pos: [0, 36, 0], look: [0, 0, -2] });
  // Dim floor bounce
  addPanel({ w: 40, h: 26, color: 0x3a3d44, intensity: 0.16, pos: [0, -26, 4] });
  // Broad frontal fill panel (behind camera) — lifts the front faces of metal
  addPanel({ w: 70, h: 46, color: 0xd9dde5, intensity: 0.4, pos: [0, 4, 42] });
  // Dark reflection flags — carve contrast bands into the polished metal
  addPanel({ w: 26, h: 22, color: 0x050506, intensity: 1, pos: [-19, 6, 20], look: [0, 0, 0] });
  addPanel({ w: 30, h: 8, color: 0x050506, intensity: 1, pos: [4, -14, 24], look: [0, 0, 0] });
  // Small hard glint panels (jewellery sparkle on chamfers)
  addPanel({ w: 2.2, h: 10, color: 0xffffff, intensity: 20, pos: [-14, 16, 10] });
  addPanel({ w: 1.6, h: 8, color: 0xffffff, intensity: 16, pos: [16, 12, 12] });

  return { env, panels, geo, domeGeo, domeMat };
}

export function createStudio({ renderer, scene, shadowTexture, quality = 1 }) {
  RectAreaLightUniformsLib.init();

  /* ---------------- HDR environment ---------------- */
  const { env, panels, geo, domeGeo, domeMat } = buildEnvScene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileCubemapShader();
  const envRT = pmrem.fromScene(env, 0.035, 0.1, 200);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 1.18;
  scene.environmentRotation = new THREE.Euler(0, -0.25, 0);

  // free the source scene
  panels.forEach((p) => {
    p.material.dispose();
  });
  geo.dispose();
  domeGeo.dispose();
  domeMat.dispose();
  pmrem.dispose();

  /* ---------------- real-time lights ---------------- */
  const hemi = new THREE.HemisphereLight(0xc9dcff, 0x0a0a0c, 0.45);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff4e8, 2.7);
  key.position.set(11, 17, 13);
  key.castShadow = true;
  key.shadow.mapSize.set(quality > 0.7 ? 2048 : 1024, quality > 0.7 ? 2048 : 1024);
  key.shadow.camera.left = -17;
  key.shadow.camera.right = 17;
  key.shadow.camera.top = 19;
  key.shadow.camera.bottom = -14;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 70;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.035;
  key.shadow.radius = 5;
  scene.add(key);
  scene.add(key.target);

  const rim = new THREE.DirectionalLight(0xbdd6ff, 2.2);
  rim.position.set(-12, 11, -16);
  scene.add(rim);
  scene.add(rim.target);

  const fill = new THREE.DirectionalLight(0xffffffff, 0.55);
  fill.position.set(-14, 3, 12);
  scene.add(fill);
  scene.add(fill.target);

  /* ---------------- animated rect area lights ---------------- */
  const areaA = new THREE.RectAreaLight(0xffffff, 4.5, 16, 22);
  areaA.position.set(0, 15, 9);
  areaA.lookAt(0, 0, 0);
  scene.add(areaA);

  const areaB = new THREE.RectAreaLight(0xdceaff, 3.2, 7, 28);
  areaB.position.set(-17, 5, 6);
  areaB.lookAt(0, 0, 0);
  scene.add(areaB);

  const areaC = new THREE.RectAreaLight(0xfff0dd, 2.6, 6, 24);
  areaC.position.set(17, 8, -4);
  areaC.lookAt(0, 0, 0);
  scene.add(areaC);

  /* ---------------- contact shadows ---------------- */
  const shadowGroup = new THREE.Group();

  const contactMat = new THREE.MeshBasicMaterial({
    map: shadowTexture,
    transparent: true,
    depthWrite: false,
    color: 0x000000,
    opacity: 0.42,
  });
  contactMat.map.colorSpace = THREE.NoColorSpace;
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(26, 16), contactMat);
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = -8.32;
  contact.renderOrder = 1;
  shadowGroup.add(contact);

  const catcherMat = new THREE.ShadowMaterial({ color: 0x000000, opacity: 0.16 });
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), catcherMat);
  catcher.rotation.x = -Math.PI / 2;
  catcher.position.y = -8.34;
  catcher.receiveShadow = true;
  catcher.renderOrder = 0;
  shadowGroup.add(catcher);

  scene.add(shadowGroup);

  /* ---------------- animation state ---------------- */
  const state = {
    envRot: 0.35,
    keyAzimuth: 0.62,
    keyHeight: 17,
    keyIntensity: 2.7,
    rimIntensity: 2.2,
    fillIntensity: 0.55,
    areaIntensity: 1,
    envIntensity: 1.18,
    shadowOpacity: 0.6,
    contactScale: 1,
  };

  const tmp = new THREE.Vector3();

  function setLighting(next) {
    Object.assign(state, next);
    scene.environmentRotation.y = -0.35 + state.envRot * Math.PI * 1.15;
    const az = state.keyAzimuth * Math.PI * 2;
    const r = 24;
    key.position.set(Math.sin(az) * r, state.keyHeight, Math.cos(az) * r);
    key.target.position.set(0, 0, 0);
    key.intensity = state.keyIntensity;
    rim.intensity = state.rimIntensity;
    fill.intensity = state.fillIntensity;
    areaA.intensity = 4.5 * state.areaIntensity;
    areaB.intensity = 3.2 * state.areaIntensity;
    areaC.intensity = 2.6 * state.areaIntensity;
    scene.environmentIntensity = state.envIntensity;
    contactMat.opacity = 0.42 * state.shadowOpacity;
    catcherMat.opacity = 0.16 * state.shadowOpacity;
    catcher.visible = state.shadowOpacity > 0.3;
    contact.visible = state.shadowOpacity > 0.24;
    const s = state.contactScale;
    contact.scale.set(s, s, 1);
  }

  return {
    key,
    rim,
    fill,
    hemi,
    areaA,
    areaB,
    areaC,
    shadowGroup,
    contact,
    catcher,
    state,
    setLighting,
    update(dt, mouse) {
      // subtle life in the environment, plus a touch of light drift with the mouse
      if (mouse && !document.hidden) {
        const targetAz = state.keyAzimuth + mouse.x * 0.02;
        const az = targetAz * Math.PI * 2;
        tmp.set(Math.sin(az) * 24, state.keyHeight + mouse.y * -1.4, Math.cos(az) * 24);
      }
      const az = state.keyAzimuth * Math.PI * 2;
      areaA.position.set(Math.sin(az + 0.35) * 12, 15, Math.cos(az + 0.35) * 11);
      areaA.lookAt(0, 0, 0);
      areaB.position.set(Math.sin(az - 0.9) * 19, 3.5, Math.cos(az - 0.9) * 17);
      areaB.lookAt(0, 0, 0);
      areaC.position.set(Math.sin(az + 2.4) * 17, 8, Math.cos(az + 2.4) * 16);
      areaC.lookAt(0, 0, 0);
    },
  };
}
