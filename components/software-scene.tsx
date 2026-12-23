"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { createCarShapes } from "@/lib/car-geometry";

type Position = [number, number, number];
interface Face {
  points: [THREE.Vector3, THREE.Vector3, THREE.Vector3];
  normal: THREE.Vector3;
  shadeNormals: [THREE.Vector3, THREE.Vector3, THREE.Vector3];
  color: THREE.Color;
  gloss: number;
}

interface ScreenVertex {
  x: number;
  y: number;
  z: number;
  light: THREE.Color;
}

function modelParts() {
  const root = new THREE.Group();
  function mesh(geometry: THREE.BufferGeometry, color: string, position: Position, rotation: Position = [0, 0, 0], gloss = 0) {
    const part = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color }));
    part.position.set(...position);
    part.rotation.set(...rotation);
    part.userData.gloss = gloss;
    root.add(part);
  }
  function box(size: Position, radius: number, color: string, position: Position, rotateY = 0, gloss = 0) {
    mesh(new RoundedBoxGeometry(...size, 2, radius), color, position, [0, rotateY, 0], gloss);
  }
  function cylinder(radius: number, height: number, color: string, position: Position, gloss = 0) {
    mesh(new THREE.CylinderGeometry(radius, radius, height, 28), color, position, [Math.PI / 2, 0, 0], gloss);
  }

  const { body, roof, glass } = createCarShapes();
  mesh(body, "#4c82a2", [0, 0.13, 0], [0, 0, 0], 0.75);
  mesh(roof, "#3c6c89", [0, 0.13, 0], [0, 0, 0], 0.7);
  mesh(glass, "#1e3249", [0, 0.13, 0], [0, 0, 0], 0.93);
  box([0.12, 0.24, 1.02], 0.056, "#14231f", [2.20, 0.45, 0]);
  for (const side of [-1, 1]) {
    box([0.10, 0.30, 0.035], 0.013, "#38647d", [-0.08, 1.23, side * 0.69]);
    box([0.19, 0.045, 0.034], 0.016, "#acc8da", [-0.22, 0.84, side * 0.92], 0, 0.7);
    box([0.17, 0.105, 0.22], 0.045, "#598ba9", [0.68, 1.05, side * 0.86], 0, 0.6);
    box([0.14, 0.10, 0.52], 0.039, "#e7faff", [2.18, 0.74, side * 0.60], side * 0.17, 0.6);
    box([0.12, 0.09, 0.51], 0.035, "#c95d4d", [-2.08, 0.70, side * 0.60]);
    for (const x of [-1.31, 1.3]) {
      cylinder(0.40, 0.29, "#202524", [x, 0.43, side * 0.89]);
      cylinder(0.287, 0.024, "#384844", [x, 0.43, side * 1.043], 0.5);
      for (let i = 0; i < 9; i++) {
        const angle = i * Math.PI * 2 / 9;
        mesh(new THREE.BoxGeometry(0.21, 0.045, 0.023), "#aebdb2", [x + Math.cos(angle) * 0.16, 0.43 + Math.sin(angle) * 0.16, side * 1.058], [0, 0, angle], 0.72);
      }
      cylinder(0.076, 0.031, "#c4cfc4", [x, 0.43, side * 1.075], 0.66);
    }
  }
  return root;
}

function buildFaces() {
  const root = modelParts();
  root.updateMatrixWorld(true);
  const faces: Face[] = [];
  const edgeA = new THREE.Vector3();
  const edgeB = new THREE.Vector3();

  root.traverse((item) => {
    if (!(item instanceof THREE.Mesh)) return;
    const geometry: THREE.BufferGeometry = item.geometry;
    const material: THREE.MeshBasicMaterial = item.material;
    const vertices = geometry.getAttribute("position");
    const normals = geometry.getAttribute("normal");
    const index = geometry.index;
    const matrix = new THREE.Matrix3().getNormalMatrix(item.matrixWorld);

    for (let i = 0; i + 2 < (index?.count ?? vertices.count); i += 3) {
      const indices = [index?.getX(i) ?? i, index?.getX(i + 1) ?? i + 1, index?.getX(i + 2) ?? i + 2];
      const points = indices.map((slot) => new THREE.Vector3().fromBufferAttribute(vertices, slot).applyMatrix4(item.matrixWorld)) as Face["points"];
      const normal = new THREE.Vector3().crossVectors(edgeA.subVectors(points[1], points[0]), edgeB.subVectors(points[2], points[0])).normalize();
      const shadeNormals = indices.map((slot) => new THREE.Vector3().fromBufferAttribute(normals, slot).applyMatrix3(matrix).normalize()) as Face["shadeNormals"];
      faces.push({ points, normal, shadeNormals, color: material.color, gloss: item.userData.gloss });
    }
    geometry.dispose();
    material.dispose();
  });
  return faces;
}

function rasterise(frame: ImageData, depth: Float32Array, a: ScreenVertex, b: ScreenVertex, c: ScreenVertex) {
  const left = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x)));
  const right = Math.min(frame.width - 1, Math.ceil(Math.max(a.x, b.x, c.x)));
  const top = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y)));
  const bottom = Math.min(frame.height - 1, Math.ceil(Math.max(a.y, b.y, c.y)));
  const determinant = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
  if (Math.abs(determinant) < 1e-6) return;
  const ax = (b.y - c.y) / determinant;
  const ay = (c.x - b.x) / determinant;
  const bx = (c.y - a.y) / determinant;
  const by = (a.x - c.x) / determinant;
  for (let y = top; y <= bottom; y++) {
    let wa = ax * (left + 0.5 - c.x) + ay * (y + 0.5 - c.y);
    let wb = bx * (left + 0.5 - c.x) + by * (y + 0.5 - c.y);
    for (let x = left; x <= right; x++, wa += ax, wb += bx) {
      const wc = 1 - wa - wb;
      if (wa < -0.0001 || wb < -0.0001 || wc < -0.0001) continue;
      const pixel = y * frame.width + x;
      const distance = wa * a.z + wb * b.z + wc * c.z;
      if (distance >= depth[pixel]) continue;
      depth[pixel] = distance;
      const rgba = pixel * 4;
      frame.data[rgba] = 255 * (wa * a.light.r + wb * b.light.r + wc * c.light.r);
      frame.data[rgba + 1] = 255 * (wa * a.light.g + wb * b.light.g + wc * c.light.g);
      frame.data[rgba + 2] = 255 * (wa * a.light.b + wb * b.light.b + wc * c.light.b);
      frame.data[rgba + 3] = 255;
    }
  }
}

function drawStage(canvas: HTMLCanvasElement, faces: Face[], rotation: number) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.55);
  const width = rect.width;
  const height = rect.height;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const background = ctx.createRadialGradient(width * 0.65, height * 0.5, 0, width * 0.61, height * 0.48, Math.max(width, height) * 0.73);
  background.addColorStop(0, "#215475");
  background.addColorStop(1, "#0a2038");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);

  const centerX = width * 0.52;
  const centerY = height * 0.49;
  ctx.save();
  ctx.translate(centerX, height * 0.72);
  ctx.scale(Math.min(width * 0.41, height * 0.7), Math.min(height * 0.14, width * 0.089));
  const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  shadow.addColorStop(0, "#041324cb");
  shadow.addColorStop(1, "#04132400");
  ctx.fillStyle = shadow;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();

  const scale = Math.min(width / 5.6, height / 3.75);
  const camera = new THREE.OrthographicCamera(-width / (2 * scale), width / (2 * scale), height / (2 * scale), -height / (2 * scale), 0.1, 50);
  const target = new THREE.Vector3(0, 0.78, 0);
  camera.position.set(5.4, 2.9, 5.8);
  camera.lookAt(target);
  camera.updateMatrixWorld(true);
  const viewer = camera.position.clone().sub(target).normalize();
  const orbit = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(rotation));
  const viewProjection = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(orbit);
  const keyLight = new THREE.Vector3(2.4, 5, 3).normalize();
  const rimLight = new THREE.Vector3(-2, 2, -3).normalize();
  const shine = keyLight.clone().add(viewer).normalize();
  const normal = new THREE.Vector3();
  const smooth = new THREE.Vector3();
  const projected = new THREE.Vector3();
  const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const depth = new Float32Array(frame.width * frame.height).fill(Infinity);
  for (const face of faces) {
    if (normal.copy(face.normal).transformDirection(orbit).dot(viewer) <= 0) continue;
    const [a, b, c] = face.points.map((point, i): ScreenVertex => {
      projected.copy(point).applyMatrix4(viewProjection);
      smooth.copy(face.shadeNormals[i]).transformDirection(orbit);
      const diffuse = 0.53 + Math.max(0, smooth.dot(keyLight)) * 0.62 + Math.max(0, smooth.dot(rimLight)) * 0.17;
      const gloss = face.gloss * Math.pow(Math.max(0, smooth.dot(shine)), 9) * 0.25;
      return {
        x: (centerX + projected.x * width * 0.5) * dpr,
        y: (centerY - projected.y * height * 0.5) * dpr,
        z: projected.z,
        light: face.color.clone().multiplyScalar(diffuse).addScalar(gloss).convertLinearToSRGB(),
      };
    });
    rasterise(frame, depth, a, b, c);
  }
  ctx.putImageData(frame, 0, 0);
}

export function SoftwareScene({ angle, onTurn }: { angle: number; onTurn: (angle: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; angle: number } | null>(null);
  const pendingAngle = useRef<number | null>(null);
  const frameRef = useRef(0);
  const faces = useMemo(buildFaces, []);
  function turn(value: number) {
    onTurn(((value + 540) % 360) - 180);
  }

  useEffect(() => () => cancelAnimationFrame(frameRef.current), []);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const paint = () => drawStage(element, faces, angle);
    paint();
    const observer = new ResizeObserver(paint);
    observer.observe(element);
    return () => observer.disconnect();
  }, [angle, faces]);

  function scheduleTurn(value: number) {
    pendingAngle.current = value;
    if (frameRef.current) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = 0;
      if (pendingAngle.current !== null) {
        const next = pendingAngle.current;
        pendingAngle.current = null;
        turn(next);
      }
    });
  }

  return (
    <canvas
      ref={canvas}
      className="software-canvas"
      tabIndex={0}
      aria-label="Rotate the 3D car model with the arrow keys or drag"
      onPointerDown={(event) => {
        drag.current = { x: event.clientX, angle };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (drag.current) scheduleTurn(drag.current.angle + (event.clientX - drag.current.x) * 0.72);
      }}
      onPointerUp={() => { drag.current = null; }}
      onPointerCancel={() => { drag.current = null; }}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          turn(angle + (event.key === "ArrowLeft" ? -15 : 15));
        }
      }}
    />
  );
}

