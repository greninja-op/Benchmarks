import * as THREE from 'three'
import type { WatchMaterials } from './materials'
import { latheProfile } from './helpers'
import {
  R_CRYSTAL_OPENING,
  CRYSTAL_TOP_Z,
  CYCLOPS_RX,
  CYCLOPS_RY,
  CYCLOPS_DOME,
  CYCLOPS_Z,
  DATE_APERTURE_X,
  R_DATE_DISC,
  DIAL_Z,
  DIAL_THICKNESS,
  DATE_APERTURE_W,
  DATE_APERTURE_H,
  DATE_DISC_CENTER,
} from './dimensions'

export interface CrystalNodes {
  group: THREE.Group
  crystal: THREE.Mesh
  cyclops: THREE.Mesh
}

/**
 * Crystal assembly: double-domed sapphire + separate curved Cyclops lens.
 * The date magnification is rendered by the lens backdrop (below), sampling
 * with refraction derived from the lens sag and sapphire IOR 1.76 — not from
 * independent texture scaling.
 */
export function buildCrystal(mats: WatchMaterials): CrystalNodes {
  const group = new THREE.Group()
  group.name = 'crystalAssembly'

  // ---- sapphire: edge skirt + flat ring + centre dome ----------------------
  const profile: Array<[number, number]> = [
    [R_CRYSTAL_OPENING - 0.0004, CRYSTAL_TOP_Z - 0.0011],
    [R_CRYSTAL_OPENING, CRYSTAL_TOP_Z - 0.0009],
    [R_CRYSTAL_OPENING, CRYSTAL_TOP_Z - 0.0002],
    [R_CRYSTAL_OPENING - 0.0012, CRYSTAL_TOP_Z],
    [R_CRYSTAL_OPENING * 0.5, CRYSTAL_TOP_Z + CYCLOPS_DOME * 0.72],
    [0.0001, CRYSTAL_TOP_Z + CYCLOPS_DOME],
  ]
  const crystalGeo = latheProfile(profile, 128).rotateX(-Math.PI / 2)
  const crystal = new THREE.Mesh(crystalGeo, mats.sapphire)
  crystal.name = 'crystal'
  group.add(crystal)

  // ---- cyclops dome over the date ------------------------------------------
  const domeGeo = new THREE.SphereGeometry(1, 96, 48, 0, Math.PI * 2, 0, Math.PI / 2)
  domeGeo.scale(CYCLOPS_RX, CYCLOPS_RY * 0.55, CYCLOPS_DOME)
  domeGeo.rotateX(Math.PI / 2) // bulge toward +Z
  const cyclops = new THREE.Mesh(domeGeo, mats.cyclops)
  cyclops.position.set(DATE_APERTURE_X, 0, CYCLOPS_Z - CYCLOPS_DOME * 0.55)
  cyclops.name = 'cyclops'
  group.add(cyclops)

  return { group, crystal, cyclops }
}

/**
 * Magnifying backdrop: parented to the crystal (fixed under the Cyclops), but
 * its shader samples the date-wheel texture through the date disc's CURRENT
 * rotation, so the magnified day follows the quick-set demonstration while the
 * lens stays at the 3 o'clock aperture. Refraction is derived from the lens
 * sag (centre ~2.2x, continuous to 1x at the rim, sapphire IOR 1.76).
 */
export function createLensBackdrop(dateWheelTexture: THREE.Texture): THREE.Mesh {
  const footprintX = CYCLOPS_RX * 1.02
  const footprintY = Math.max(CYCLOPS_RY * 1.02, DATE_APERTURE_W * 0.60 + DATE_APERTURE_H * 0.9)
  const geo = new THREE.CircleGeometry(1, 40)
  geo.scale(footprintX, footprintY, 1)
  const mat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: dateWheelTexture,
    roughness: 0.55,
    metalness: 0,
  })
  mat.onBeforeCompile = (shader) => {
    ;(mat.userData as unknown as Record<string, unknown>).shaderUniforms = shader.uniforms
    shader.uniforms.uLensCx = { value: DATE_APERTURE_X }
    shader.uniforms.uDiscCx = { value: DATE_DISC_CENTER.x }
    shader.uniforms.uDiscCy = { value: DATE_DISC_CENTER.y }
    shader.uniforms.uDiscRot = { value: -Math.PI / 2 }
    shader.uniforms.uFootprint = { value: new THREE.Vector2(footprintX, footprintY) }
    shader.uniforms.uInvDiscR = { value: 1 / (2 * R_DATE_DISC) }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFootN;\nuniform vec2 uFootprint;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvFootN = position.xy / uFootprint;',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vFootN;
        uniform float uLensCx; uniform float uDiscCx; uniform float uDiscCy;
        uniform float uDiscRot; uniform vec2 uFootprint; uniform float uInvDiscR;`,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
        {
          vec2 dialPos = vec2( uLensCx, 0.0 ) + vFootN * uFootprint;
          float rn = clamp( length( vFootN ), 0.0, 1.0 );
          float k = mix( 1.0 / 2.2, 1.0, rn * rn );
          vec2 q = vec2( uLensCx, 0.0 ) + ( dialPos - vec2( uLensCx, 0.0 ) ) * k;
          vec2 rel = q - vec2( uDiscCx, uDiscCy );
          float cs = cos( uDiscRot ); float sn = sin( uDiscRot );
          vec2 l = vec2( rel.x * cs + rel.y * sn, -rel.x * sn + rel.y * cs );
          vec2 wheelUv = 0.5 + l * uInvDiscR;
          vec4 wheel = texture2D( map, wheelUv );
          float edge = smoothstep( 0.93, 1.0, rn );
          diffuseColor = vec4( mix( wheel.rgb, vec3( 0.952, 0.950, 0.930 ), edge ), 1.0 );
        }
        `,
      )
  }
  mat.customProgramCacheKey = () => 'lens-backdrop'
  const mesh = new THREE.Mesh(geo, mat)
  mesh.name = 'cyclopsLensBackdrop'
  mesh.position.set(DATE_APERTURE_X, 0, DIAL_Z + DIAL_THICKNESS / 2 + 0.00025)
  mesh.renderOrder = 1
  return mesh
}
