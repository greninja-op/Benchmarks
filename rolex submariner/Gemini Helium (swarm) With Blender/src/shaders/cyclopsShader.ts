import * as THREE from 'three';

const CYCLOPS_VERT = /* glsl */ `
varying vec3 vLocalPos;
varying vec3 vLocalNormal;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;

void main() {
  vLocalPos = position;
  vLocalNormal = normalize(normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const CYCLOPS_FRAG = /* glsl */ `
uniform sampler2D uDateMap;
uniform sampler2D uDialMap;
uniform float uDateFlipY;
uniform float uDialFlipY;
uniform float uDateAngleRad;
uniform float uLightDim;
uniform float uHasDateMap;
uniform float uHasDialMap;
uniform float uDetached;
uniform vec2 uParallax;

varying vec3 vLocalPos;
varying vec3 vLocalNormal;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;

const float CYCLOPS_HALF_X = 0.002825;
const float CYCLOPS_HALF_Y = 0.002250;
const float APERTURE_CENTER_X = 0.009850;
const float APERTURE_HALF_W = 0.001150;
const float APERTURE_HALF_H = 0.000775;
const float DATE_R_UV_MAX = 0.013500;
const float DIAL_R_UV_MAX = 0.014500;

void main() {
  // Normalized stadium coordinates inside Cyclops dome [-1, 1]
  vec2 nxy = vec2(vLocalPos.x / CYCLOPS_HALF_X, vLocalPos.y / CYCLOPS_HALF_Y);
  float r2 = clamp(dot(nxy, nxy), 0.0, 1.2);

  // Authentic ~2.45x plano-convex optical magnification with gentle barrel curvature near rim
  float mag = mix(2.44, 2.12, smoothstep(0.35, 1.0, r2));

  // Subtle camera-angle parallax simulating physical lens height above date wheel
  vec2 localMag = vLocalPos.xy / mag + uParallax;

  // Watch-space XY coordinate behind the lens
  vec2 watchXY = vec2(APERTURE_CENTER_X + localMag.x, localMag.y);

  // Distance to rectangular 3 o'clock dial date cutout
  vec2 dAp = abs(watchXY - vec2(APERTURE_CENTER_X, 0.0)) - vec2(APERTURE_HALF_W, APERTURE_HALF_H);
  float apDist = max(dAp.x, dAp.y);

  // Rotate watch coordinate by -uDateAngleRad to sample live dateDisc GLB texture
  float c = cos(-uDateAngleRad);
  float s = sin(-uDateAngleRad);
  vec2 dateXY = vec2(
    watchXY.x * c - watchXY.y * s,
    watchXY.x * s + watchXY.y * c
  );

  vec2 dateUV = vec2(
    0.5 + dateXY.x / (2.0 * DATE_R_UV_MAX),
    0.5 + dateXY.y / (2.0 * DATE_R_UV_MAX)
  );
  if (uDateFlipY < 0.5) {
    dateUV.y = 1.0 - dateUV.y;
  }

  vec2 dialUV = vec2(
    0.5 + watchXY.x / (2.0 * DIAL_R_UV_MAX),
    0.5 + watchXY.y / (2.0 * DIAL_R_UV_MAX)
  );
  if (uDialFlipY < 0.5) {
    dialUV.y = 1.0 - dialUV.y;
  }

  vec3 dateCol = uHasDateMap > 0.5
    ? texture2D(uDateMap, clamp(dateUV, 0.0, 1.0)).rgb
    : vec3(0.95, 0.95, 0.94);

  vec3 dialCol = uHasDialMap > 0.5
    ? texture2D(uDialMap, clamp(dialUV, 0.0, 1.0)).rgb
    : vec3(0.05, 0.25, 0.65);

  // Subtle cobalt-blue bevel shadow around recessed aperture wall (no fake gold border!)
  float apEdge = smoothstep(-0.00004, 0.00007, apDist);
  float innerBevelAO = mix(0.76, 1.0, smoothstep(-0.00018, 0.0, -max(dAp.x, dAp.y)));
  vec3 wallShade = mix(dialCol * 0.42, dateCol * innerBevelAO, 1.0 - apEdge);
  vec3 refracted = mix(wallShade, dialCol * 1.12, smoothstep(0.00004, 0.00014, apDist));

  // Match studio lighting level (so date 28/29/30 dims naturally & stays UNLIT in Chromalight!)
  refracted *= uLightDim;

  // Physical sapphire Fresnel + subtle AR blue-violet edge sheen + crisp curved softbox catchlight
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 N = normalize(vWorldNormal);
  float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float fresnel = 0.075 + (1.0 - 0.075) * pow(1.0 - ndv, 3.6);

  vec3 rimTint = mix(vec3(0.72, 0.86, 1.0), vec3(0.92, 0.96, 1.0), fresnel);
  float glint = pow(max(0.0, dot(reflect(-V, N), normalize(vec3(-0.35, 0.58, 0.72)))), 42.0);

  vec3 col = refracted + rimTint * fresnel * 0.28 * uLightDim + vec3(0.96, 0.98, 1.0) * glint * 0.36 * uLightDim;

  // Clean beveled lens perimeter alpha so it seats seamlessly atop the sapphire crystal
  float domeAlpha = 1.0 - smoothstep(0.92, 1.04, r2);
  // Subtle crisp glass rim outline right at stadium chamfer
  float chamfer = smoothstep(0.78, 0.92, r2) * (1.0 - smoothstep(0.92, 1.0, r2));
  col += vec3(0.84, 0.92, 1.0) * chamfer * 0.22 * uLightDim;

  // When Cyclops is lifted off the crystal during axial explosion (uDetached -> 1),
  // render pure clear convex sapphire glass with Fresnel sheen (no floating "30" decal!).
  vec3 clearGlass = mix(vec3(0.86, 0.93, 1.0), vec3(0.98, 0.99, 1.0), fresnel);
  float glassAlpha = clamp(0.14 + fresnel * 0.45 + chamfer * 0.25 + glint * 0.35, 0.0, 0.85) * domeAlpha;
  vec3 finalCol = mix(col, clearGlass, uDetached);
  float finalAlpha = mix(clamp(domeAlpha, 0.0, 1.0), glassAlpha, uDetached);

  gl_FragColor = vec4(finalCol, finalAlpha);
  #include <colorspace_fragment>
}
`;

export function createCyclopsOpticalMaterial(
  dateMap: THREE.Texture | null,
  dialMap: THREE.Texture | null,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    name: 'mat_cyclops_optical_shader',
    vertexShader: CYCLOPS_VERT,
    fragmentShader: CYCLOPS_FRAG,
    uniforms: {
      uDateMap: { value: dateMap },
      uDialMap: { value: dialMap },
      uDateFlipY: { value: dateMap?.flipY ? 1.0 : 0.0 },
      uDialFlipY: { value: dialMap?.flipY ? 1.0 : 0.0 },
      uDateAngleRad: { value: 0.0 },
      uLightDim: { value: 1.0 },
      uHasDateMap: { value: dateMap ? 1.0 : 0.0 },
      uHasDialMap: { value: dialMap ? 1.0 : 0.0 },
      uDetached: { value: 0.0 },
      uParallax: { value: new THREE.Vector2(0, 0) },
    },
    transparent: true,
    depthWrite: false,
    toneMapped: true,
  });
}
