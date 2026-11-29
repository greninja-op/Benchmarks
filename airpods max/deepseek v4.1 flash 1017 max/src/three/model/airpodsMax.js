/* ============================================================
   AirPods Max assembly — one persistent model driven by the
   scroll choreography. Exposes the animatable state knobs.
   ============================================================ */

import * as THREE from 'three';
import { createEarCup } from './earCup.js';
import { createHeadband } from './headband.js';
import { createSmartCase } from './smartCase.js';

export function createAirPodsMax({ materials }) {
  const root = new THREE.Group();
  root.name = 'AirPodsMax';

  const headband = createHeadband(materials);
  root.add(headband.group);

  const right = createEarCup({ materials, side: 1, controls: true });
  right.pivots.position.set(4.85, 0.92, 0);
  right.pivots.rotation.y = 2.6;
  root.add(right.pivots);

  const left = createEarCup({ materials, side: -1, controls: false });
  left.pivots.position.set(-4.85, 0.92, 0);
  left.pivots.rotation.y = -2.6;
  root.add(left.pivots);

  const smartCase = createSmartCase(materials);
  smartCase.group.visible = false;
  smartCase.group.position.set(0, -4.15, 2.6);
  root.add(smartCase.group);

  // anchors used by leader lines and the choreographer
  const cupShellAnchorR = new THREE.Object3D();
  cupShellAnchorR.position.set(0.1, 0.3, 1.74);
  right.shellGroup.add(cupShellAnchorR);

  const cupShellAnchorL = new THREE.Object3D();
  cupShellAnchorL.position.set(0.1, 0.3, 1.74);
  left.shellGroup.add(cupShellAnchorL);

  const anchors = {
    crown: right.anchors.crown,
    button: right.anchors.button,
    cushionInnerRight: right.anchors.cushionInner,
    cushionInnerLeft: left.anchors.cushionInner,
    canopy: headband.anchors.canopy,
    arm: headband.anchors.arm,
    shellRight: cupShellAnchorR,
    shellLeft: cupShellAnchorL,
    electronics: right.internals?.anchors?.electronics ?? null,
    driver: right.internals?.anchors?.driver ?? null,
    baffle: right.internals?.anchors?.baffle ?? null,
    magnet: right.internals?.anchors?.magnet ?? null,
    caseFlap: smartCase.anchors.flap,
    caseShell: smartCase.anchors.shell,
  };

  const state = {
    cupYawL: -2.6,
    cupYawR: 2.6,
    cupTiltX: 0,
    cupTiltZ: 0,
    explode: 0,
    explodeR: 0,
    explodeL: 0,
    detach: 0,
    crownSpin: 0,
    caseReveal: 0,
    caseFlap: 1,
    caseDrop: 0,
  };

  function applyCups() {
    left.pivots.rotation.y = state.cupYawL;
    right.pivots.rotation.y = state.cupYawR;
    left.pivots.rotation.x = state.cupTiltX;
    right.pivots.rotation.x = state.cupTiltX;
    left.pivots.rotation.z = state.cupTiltZ;
    right.pivots.rotation.z = -state.cupTiltZ;
  }

  function update() {
    applyCups();
    left.setExplode(state.explodeL);
    right.setExplode(state.explodeR + state.explode);
    left.setCushionDetach(state.detach);
    right.setCushionDetach(state.detach);
    left.setCrownSpin(state.crownSpin);
    right.setCrownSpin(-state.crownSpin * 0.98);
    smartCase.group.visible = state.caseReveal > 0.001;
    smartCase.group.position.y = -4.15 - 2.6 * (1 - state.caseReveal) + 0.18 * state.caseDrop;
    smartCase.group.position.z = 2.6 + 0.5 * (1 - state.caseReveal) - 0.3 * state.caseDrop;
    const open = THREE.MathUtils.clamp(state.caseFlap, 0, 1);
    smartCase.flap.rotation.x =
      smartCase.flapOpenRotation * (1 - open) + smartCase.flapClosedRotation * open;
    // gentle idle breathing on the smart case flap seam
    smartCase.group.rotation.x = 0.02 * (1 - state.caseReveal);
  }

  update();

  return {
    root,
    left,
    right,
    headband,
    smartCase,
    anchors,
    state,
    update,
    bounds: { width: 16.8, height: 17.3, depth: 8.4 },
  };
}
