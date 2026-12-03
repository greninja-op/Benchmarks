import * as THREE from 'three';

export function roundedRectShape(width, height, radius) {
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.min(radius, width / 2, height / 2);
  const shape = new THREE.Shape();

  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + height - r);
  shape.quadraticCurveTo(
    x + width,
    y + height,
    x + width - r,
    y + height,
  );
  shape.lineTo(x + r, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

function applyPlanarUVs(geometry, scale = 2) {
  const position = geometry.attributes.position;
  const uv = [];
  for (let i = 0; i < position.count; i += 1) {
    uv.push(position.getX(i) * scale, position.getY(i) * scale);
  }
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
}

export function roundedExtrude({
  width,
  height,
  radius,
  depth,
  bevel = 0.08,
  bevelSegments = 5,
  uvScale = 2,
}) {
  const geometry = new THREE.ExtrudeGeometry(roundedRectShape(width, height, radius), {
    depth,
    steps: 1,
    bevelEnabled: bevel > 0,
    bevelSegments,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 28,
  });
  geometry.translate(0, 0, -depth / 2);
  applyPlanarUVs(geometry, uvScale);
  geometry.computeVertexNormals();
  return geometry;
}

export function cushionGeometry() {
  const shape = roundedRectShape(1.24, 1.64, 0.57);
  const holeShape = roundedRectShape(0.69, 1.08, 0.33);
  const holePoints = holeShape.getPoints(24).reverse();
  shape.holes.push(new THREE.Path(holePoints));

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.2,
    steps: 1,
    bevelEnabled: true,
    bevelSegments: 8,
    bevelSize: 0.17,
    bevelThickness: 0.2,
    curveSegments: 32,
  });
  geometry.translate(0, 0, -0.1);
  applyPlanarUVs(geometry, 3.2);
  geometry.computeVertexNormals();
  return geometry;
}

export function roundedRingGeometry({
  outerWidth,
  outerHeight,
  innerWidth,
  innerHeight,
  radius,
  depth,
}) {
  const shape = roundedRectShape(outerWidth, outerHeight, radius);
  const holeShape = roundedRectShape(
    innerWidth,
    innerHeight,
    Math.max(0.1, radius - 0.08),
  );
  shape.holes.push(new THREE.Path(holeShape.getPoints(24).reverse()));
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    steps: 1,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: 0.018,
    bevelThickness: 0.018,
    curveSegments: 28,
  });
  geometry.translate(0, 0, -depth / 2);
  applyPlanarUVs(geometry, 2);
  geometry.computeVertexNormals();
  return geometry;
}

export function roundedPlaneGeometry(width, height, radius) {
  const geometry = new THREE.ShapeGeometry(roundedRectShape(width, height, radius), 32);
  applyPlanarUVs(geometry, 1.8);
  return geometry;
}

export function bandGeometry(curve, width, thickness, segments = 160) {
  const frames = curve.computeFrenetFrames(segments, false);
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const point = curve.getPointAt(t);
    const normal = frames.normals[i];
    const binormal = frames.binormals[i];
    const corners = [
      normal.clone().multiplyScalar(thickness / 2).addScaledVector(binormal, width / 2),
      normal.clone().multiplyScalar(-thickness / 2).addScaledVector(binormal, width / 2),
      normal.clone().multiplyScalar(-thickness / 2).addScaledVector(binormal, -width / 2),
      normal.clone().multiplyScalar(thickness / 2).addScaledVector(binormal, -width / 2),
    ];

    corners.forEach((corner, cornerIndex) => {
      positions.push(point.x + corner.x, point.y + corner.y, point.z + corner.z);
      uvs.push(t * 8, cornerIndex === 0 || cornerIndex === 3 ? 1 : 0);
    });
  }

  for (let i = 0; i < segments; i += 1) {
    for (let side = 0; side < 4; side += 1) {
      const a = i * 4 + side;
      const b = i * 4 + ((side + 1) % 4);
      const d = (i + 1) * 4 + side;
      const c = (i + 1) * 4 + ((side + 1) % 4);
      indices.push(a, b, d, b, c, d);
    }
  }

  indices.push(0, 2, 1, 0, 3, 2);
  const end = segments * 4;
  indices.push(end, end + 1, end + 2, end, end + 2, end + 3);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function cylinderBetween(start, end, radius, material, key) {
  const direction = end.clone().sub(start);
  const length = direction.length();
  const midpoint = start.clone().add(end).multiplyScalar(0.5);
  const quaternion = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    direction.normalize(),
  );
  return { length, midpoint, quaternion, radius, material, key };
}

export function smartCaseBodyGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-1.25, -0.92);
  shape.quadraticCurveTo(-1.57, -0.88, -1.58, -0.48);
  shape.lineTo(-1.58, 0.25);
  shape.quadraticCurveTo(-1.55, 0.55, -1.25, 0.58);
  shape.bezierCurveTo(-0.65, 0.62, -0.55, 0.25, 0, 0.25);
  shape.bezierCurveTo(0.55, 0.25, 0.65, 0.62, 1.25, 0.58);
  shape.quadraticCurveTo(1.55, 0.55, 1.58, 0.25);
  shape.lineTo(1.58, -0.48);
  shape.quadraticCurveTo(1.57, -0.88, 1.25, -0.92);
  shape.closePath();

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.38,
    steps: 1,
    bevelEnabled: true,
    bevelSegments: 8,
    bevelSize: 0.16,
    bevelThickness: 0.17,
    curveSegments: 36,
  });
  geometry.translate(0, 0, -0.19);
  applyPlanarUVs(geometry, 0.75);
  geometry.computeVertexNormals();
  return geometry;
}

export function smartCaseFlapGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-1.48, 0);
  shape.lineTo(1.48, 0);
  shape.quadraticCurveTo(1.57, -0.05, 1.56, -0.25);
  shape.lineTo(1.48, -0.82);
  shape.quadraticCurveTo(1.43, -1.04, 1.16, -1.06);
  shape.lineTo(-1.16, -1.06);
  shape.quadraticCurveTo(-1.43, -1.04, -1.48, -0.82);
  shape.lineTo(-1.56, -0.25);
  shape.quadraticCurveTo(-1.57, -0.05, -1.48, 0);

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.09,
    steps: 1,
    bevelEnabled: true,
    bevelSegments: 6,
    bevelSize: 0.08,
    bevelThickness: 0.08,
    curveSegments: 32,
  });
  geometry.translate(0, 0, -0.045);
  applyPlanarUVs(geometry, 0.8);
  geometry.computeVertexNormals();
  return geometry;
}
