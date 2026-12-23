import * as THREE from "three";

export function createCarShapes() {
  const body = new THREE.Shape();
  body.moveTo(-2.10, 0.20);
  body.quadraticCurveTo(-2.15, 0.61, -1.80, 0.73);
  body.quadraticCurveTo(-1.17, 0.97, -0.47, 0.98);
  body.lineTo(0.70, 0.93);
  body.quadraticCurveTo(1.12, 0.79, 1.72, 0.75);
  body.quadraticCurveTo(2.18, 0.68, 2.18, 0.43);
  body.lineTo(2.09, 0.18);
  body.quadraticCurveTo(0.74, 0.02, -1.85, 0.10);
  body.closePath();

  const roof = new THREE.Shape();
  roof.moveTo(-1.08, 0.78);
  roof.quadraticCurveTo(-0.88, 1.11, -0.55, 1.32);
  roof.quadraticCurveTo(-0.41, 1.41, -0.09, 1.41);
  roof.quadraticCurveTo(0.36, 1.44, 0.62, 1.27);
  roof.lineTo(1.12, 0.78);
  roof.closePath();

  const windows = new THREE.Shape();
  windows.moveTo(-0.88, 0.94);
  windows.quadraticCurveTo(-0.65, 1.26, -0.48, 1.31);
  windows.quadraticCurveTo(0.10, 1.43, 0.55, 1.22);
  windows.lineTo(0.89, 0.93);
  windows.closePath();

  function extrusion(shape: THREE.Shape, width: number, bevel: number) {
    const mesh = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, steps: 1, curveSegments: 22 });
    mesh.translate(0, 0, -width / 2);
    return mesh;
  }
  return { body: extrusion(body, 1.60, 0.12), roof: extrusion(roof, 1.22, 0.08), glass: extrusion(windows, 1.36, 0.035) };
}
