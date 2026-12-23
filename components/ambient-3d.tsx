"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

interface FloatingOrb {
  mesh: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  speed: number;
  phase: number;
  ampY: number;
  ampX: number;
  spinX: number;
  spinY: number;
}

export function Ambient3D() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) return;

    let renderer: THREE.WebGLRenderer | undefined;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
    } catch {
      return;
    }

    const webgl = renderer;
    webgl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    webgl.setSize(window.innerWidth, window.innerHeight);
    webgl.setClearColor(0x000000, 0);
    host.appendChild(webgl.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 60);
    camera.position.set(0, 0, 14);

    const ambient = new THREE.AmbientLight(0xd8f4ff, 1.3);
    const key = new THREE.DirectionalLight(0xbbeeff, 2.2);
    key.position.set(6, 8, 10);
    const rim = new THREE.DirectionalLight(0x4bc8f0, 1.5);
    rim.position.set(-7, -4, 6);
    scene.add(ambient, key, rim);

    const isDark = () => document.documentElement.dataset.theme === "dark";
    const mobile = window.innerWidth < 768;
    const orbCount = mobile ? 10 : 18;
    const ringCount = mobile ? 3 : 5;

    const sphereGeo = new THREE.IcosahedronGeometry(1, 3);
    const ringGeo = new THREE.TorusGeometry(1, 0.08, 16, 48);

    const orbMaterialLight = new THREE.MeshPhysicalMaterial({
      color: 0x62c5eb,
      roughness: 0.14,
      metalness: 0.12,
      transmission: 0.35,
      clearcoat: 1,
      clearcoatRoughness: 0.1,
      transparent: true,
      opacity: 0.34,
    });
    const orbMaterialDark = new THREE.MeshPhysicalMaterial({
      color: 0x35b6eb,
      roughness: 0.16,
      metalness: 0.25,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
      transparent: true,
      opacity: 0.28,
    });
    const ringMaterialLight = new THREE.MeshPhysicalMaterial({
      color: 0x1b7fa8,
      roughness: 0.2,
      metalness: 0.4,
      clearcoat: 1,
      transparent: true,
      opacity: 0.22,
    });
    const ringMaterialDark = new THREE.MeshPhysicalMaterial({
      color: 0x67d8fb,
      roughness: 0.18,
      metalness: 0.5,
      clearcoat: 1,
      transparent: true,
      opacity: 0.24,
    });

    const items: FloatingOrb[] = [];
    const group = new THREE.Group();
    scene.add(group);

    function seeded(i: number) {
      const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
      return x - Math.floor(x);
    }

    for (let i = 0; i < orbCount; i++) {
      const r1 = seeded(i * 3 + 1);
      const r2 = seeded(i * 3 + 2);
      const r3 = seeded(i * 3 + 3);
      const scale = 0.24 + r1 * 0.56;
      const mesh = new THREE.Mesh(sphereGeo, isDark() ? orbMaterialDark : orbMaterialLight);
      mesh.scale.setScalar(scale);
      const baseX = (r2 - 0.5) * (mobile ? 11 : 21);
      const baseY = (r3 - 0.5) * 12;
      const baseZ = -2 - r1 * 8;
      mesh.position.set(baseX, baseY, baseZ);
      group.add(mesh);
      items.push({
        mesh,
        baseX,
        baseY,
        baseZ,
        speed: 0.35 + r2 * 0.55,
        phase: r3 * Math.PI * 2,
        ampY: 0.45 + r1 * 0.85,
        ampX: 0.2 + r2 * 0.45,
        spinX: (r1 - 0.5) * 0.3,
        spinY: (r2 - 0.5) * 0.4,
      });
    }

    const rings: FloatingOrb[] = [];
    for (let i = 0; i < ringCount; i++) {
      const r1 = seeded(i * 5 + 41);
      const r2 = seeded(i * 5 + 42);
      const r3 = seeded(i * 5 + 43);
      const scale = 0.9 + r1 * 1.1;
      const mesh = new THREE.Mesh(ringGeo, isDark() ? ringMaterialDark : ringMaterialLight);
      mesh.scale.setScalar(scale);
      const baseX = (r2 - 0.5) * (mobile ? 9 : 18);
      const baseY = (r3 - 0.5) * 10;
      const baseZ = -4 - r1 * 7;
      mesh.position.set(baseX, baseY, baseZ);
      mesh.rotation.set(r1 * Math.PI, r2 * Math.PI, 0);
      group.add(mesh);
      rings.push({
        mesh,
        baseX,
        baseY,
        baseZ,
        speed: 0.25 + r2 * 0.35,
        phase: r3 * Math.PI * 2,
        ampY: 0.5 + r1 * 0.7,
        ampX: 0.3 + r2 * 0.4,
        spinX: 0.14 + r1 * 0.22,
        spinY: 0.18 + r2 * 0.25,
      });
    }

    function syncTheme() {
      const dark = isDark();
      const orbMat = dark ? orbMaterialDark : orbMaterialLight;
      const ringMat = dark ? ringMaterialDark : ringMaterialLight;
      for (const item of items) item.mesh.material = orbMat;
      for (const ring of rings) ring.mesh.material = ringMat;
    }

    const themeObserver = new MutationObserver(syncTheme);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    let scrollTarget = 0;
    let scrollCurrent = 0;

    function onMove(event: PointerEvent) {
      if (event.pointerType !== "mouse") return;
      pointer.targetX = (event.clientX / window.innerWidth - 0.5) * 2;
      pointer.targetY = -(event.clientY / window.innerHeight - 0.5) * 2;
    }

    function onScroll() {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scrollTarget = window.scrollY / maxScroll;
    }

    function onResize() {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      webgl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      webgl.setSize(window.innerWidth, window.innerHeight);
    }

    let frame = 0;
    let disposed = false;
    const start = performance.now();

    function tick(now: number) {
      if (disposed) return;
      frame = requestAnimationFrame(tick);
      if (document.hidden) return;
      const t = (now - start) * 0.001;
      pointer.x += (pointer.targetX - pointer.x) * 0.05;
      pointer.y += (pointer.targetY - pointer.y) * 0.05;
      scrollCurrent += (scrollTarget - scrollCurrent) * 0.06;

      group.rotation.y = pointer.x * 0.18 + scrollCurrent * 0.45;
      group.rotation.x = -pointer.y * 0.12;
      group.position.y = scrollCurrent * 2.2 - 1.1;

      for (const item of items) {
        item.mesh.position.y = item.baseY + Math.sin(t * item.speed + item.phase) * item.ampY;
        item.mesh.position.x = item.baseX + Math.cos(t * item.speed * 0.7 + item.phase) * item.ampX;
        item.mesh.rotation.x += item.spinX * 0.01;
        item.mesh.rotation.y += item.spinY * 0.01;
      }
      for (const ring of rings) {
        ring.mesh.position.y = ring.baseY + Math.cos(t * ring.speed + ring.phase) * ring.ampY;
        ring.mesh.position.x = ring.baseX + Math.sin(t * ring.speed * 0.6 + ring.phase) * ring.ampX;
        ring.mesh.rotation.x += ring.spinX * 0.008;
        ring.mesh.rotation.y += ring.spinY * 0.01;
      }

      webgl.render(scene, camera);
    }

    onScroll();
    frame = requestAnimationFrame(tick);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      themeObserver.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      sphereGeo.dispose();
      ringGeo.dispose();
      orbMaterialLight.dispose();
      orbMaterialDark.dispose();
      ringMaterialLight.dispose();
      ringMaterialDark.dispose();
      webgl.dispose();
      webgl.domElement.remove();
    };
  }, []);

  return <div ref={hostRef} className="ambient-3d" aria-hidden="true" />;
}
