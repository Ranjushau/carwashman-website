"use client";

import { useEffect, useRef } from "react";
import { whenPointerMotionAllowed } from "@/lib/pointer-motion";
import { rasterizeText } from "@/lib/text-raster";

// Glyph sampling, cubic gather and pointer repel adapted from React Bits Particle Text.
type Grain = { x: number; y: number; fromX: number; fromY: number; delay: number; radius: number; tone: number };
const tones = ["#95d9f5", "#c8f3ff", "#f4fdff"];
const circle = Math.PI * 2;

function attachParticles(word: HTMLSpanElement, copy: HTMLSpanElement, canvas: HTMLCanvasElement) {
  const context2d = canvas.getContext("2d");
  if (!context2d) return;
  const drawing = context2d;

  let visible = false;
  let alive = true;
  let frame = 0;
  let width = 0;
  let height = 0;
  let launch = 0;
  let last = 0;
  let particles: Grain[] = [];
  const pointer = { x: 0, y: 0, toX: 0, toY: 0, hovering: false, strength: 0 };
  const burst = { x: 0, y: 0, at: -Infinity };

  function wake() {
    if (!frame && visible && particles.length && !document.hidden) frame = requestAnimationFrame(draw);
  }

  function sample() {
    if (!alive || !visible) return;
    const raster = rasterizeText(canvas, copy);
    if (!raster) return;
    const { mask, context, ratio } = raster;
    width = raster.width;
    height = raster.height;
    canvas.width = mask.width;
    canvas.height = mask.height;
    drawing.setTransform(ratio, 0, 0, ratio, 0, 0);

    const pixels = context.getImageData(0, 0, mask.width, mask.height).data;
    const step = Math.max(2.45, width / 116);
    const grains: Grain[] = [];
    for (let y = step; y < height; y += step) {
      for (let x = step; x < width; x += step) {
        const pixel = (Math.floor(y * ratio) * mask.width + Math.floor(x * ratio)) * 4 + 3;
        if (pixels[pixel] < 150) continue;
        const angle = Math.random() * circle;
        const distance = 12 + Math.random() * 25;
        grains.push({
          x, y,
          fromX: Math.cos(angle) * distance,
          fromY: Math.sin(angle) * distance * 0.7,
          delay: Math.random() * 190,
          radius: 0.63 + Math.random() * 0.43,
          tone: Math.floor(Math.random() * tones.length),
        });
      }
    }
    particles = grains;
    if (!grains.length) delete word.dataset.particles;
    wake();
  }

  function draw(time: number) {
    frame = 0;
    if (!visible || document.hidden) return;
    const follow = 1 - Math.exp(-Math.min(last ? time - last : 16, 50) / 63);
    last = time;
    launch ||= time;
    const timeSinceLaunch = time - launch;
    const age = Math.max(0, (time - burst.at) / 1000);
    const wave = age < 0.9 ? Math.sin(Math.PI * age / 0.9) * (1 - age / 0.9) * 56 : 0;
    pointer.x += (pointer.toX - pointer.x) * follow;
    pointer.y += (pointer.toY - pointer.y) * follow;
    const targetStrength = pointer.hovering ? 1 : 0;
    pointer.strength += (targetStrength - pointer.strength) * follow;

    drawing.clearRect(0, 0, width, height);
    for (const grain of particles) {
      const progress = Math.min(1, Math.max(0, (timeSinceLaunch - grain.delay) / 680));
      const scatter = (1 - progress) ** 3;
      let x = grain.x + grain.fromX * scatter;
      let y = grain.y + grain.fromY * scatter;
      const xFromPointer = x - pointer.x;
      const yFromPointer = y - pointer.y;
      const distance = Math.hypot(xFromPointer, yFromPointer);
      const repel = Math.max(0, 1 - distance / 59) ** 2 * 23 * pointer.strength;
      x += xFromPointer / Math.max(distance, 0.01) * repel;
      y += yFromPointer / Math.max(distance, 0.01) * repel;
      if (wave > 0) {
        const dx = x - burst.x;
        const dy = y - burst.y;
        const radius = Math.hypot(dx, dy);
        const spread = wave * Math.max(0, 1 - radius / 128) / Math.max(radius, 1);
        x += dx * spread;
        y += dy * spread;
      }

      drawing.globalAlpha = Math.min(1, progress * 3 + 0.22);
      drawing.fillStyle = tones[repel > 3 ? 2 : grain.tone];
      drawing.beginPath();
      drawing.arc(x, y, grain.radius + repel * 0.016, 0, circle);
      drawing.fill();
    }
    drawing.globalAlpha = 1;
    word.dataset.particles = "true";
    if (timeSinceLaunch < 870 || age < 0.9 || Math.abs(targetStrength - pointer.strength) > 0.005 ||
      Math.hypot(pointer.toX - pointer.x, pointer.toY - pointer.y) > 0.2) wake();
    else last = 0;
  }

  function move(event: PointerEvent) {
    if (event.pointerType !== "mouse") return;
    const bounds = canvas.getBoundingClientRect();
    pointer.toX = event.clientX - bounds.left;
    pointer.toY = event.clientY - bounds.top;
    if (!pointer.hovering && pointer.strength < 0.01) {
      pointer.x = pointer.toX;
      pointer.y = pointer.toY;
    }
    pointer.hovering = true;
    wake();
  }

  function press(event: PointerEvent) {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    move(event);
    burst.x = pointer.toX;
    burst.y = pointer.toY;
    burst.at = performance.now();
    wake();
  }

  function leave() {
    pointer.hovering = false;
    wake();
  }

  function rest() {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    pointer.hovering = false;
    pointer.strength = 0;
    burst.at = -Infinity;
    delete word.dataset.particles;
  }

  function syncVisibility() {
    if (document.hidden) rest();
    else wake();
  }

  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) sample();
    else rest();
  }, { threshold: 0.28 });
  const resize = new ResizeObserver(sample);
  intersection.observe(word);
  resize.observe(word);
  void document.fonts.ready.then(sample);
  word.addEventListener("pointermove", move, { passive: true });
  word.addEventListener("pointerleave", leave);
  word.addEventListener("pointerdown", press, { passive: true });
  document.addEventListener("visibilitychange", syncVisibility);
  return () => {
    alive = false;
    rest();
    intersection.disconnect();
    resize.disconnect();
    word.removeEventListener("pointermove", move);
    word.removeEventListener("pointerleave", leave);
    word.removeEventListener("pointerdown", press);
    document.removeEventListener("visibilitychange", syncVisibility);
  };
}

export function ParticleText({ children }: { children: string }) {
  const word = useRef<HTMLSpanElement>(null);
  const copy = useRef<HTMLSpanElement>(null);
  const surface = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const [host, label, canvas] = [word.current, copy.current, surface.current];
    if (host && label && canvas) return whenPointerMotionAllowed(() => attachParticles(host, label, canvas));
  }, []);

  return <span className="motion-word motion-word-particles" ref={word}>
    <span className="motion-word-copy" ref={copy}>{children}</span>
    <canvas className="motion-word-surface" ref={surface} aria-hidden="true" />
  </span>;
}
