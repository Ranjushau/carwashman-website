"use client";

import { useEffect, useRef } from "react";
import { createCursorSwarm } from "@/lib/cursor-swarm";
import { whenPointerMotionAllowed } from "@/lib/pointer-motion";

type Point = { x: number; y: number; born: number };
type Ripple = { x: number; y: number; born: number; size: number };
const lifetime = 850;
const glowLifetime = 620;
const turn = Math.PI * 2;

// Glow Cursor's cooling light trail shares the water ripple surface.
function drawGlow(context: CanvasRenderingContext2D, point: Point, time: number) {
  const age = Math.max(0, (time - point.born) / glowLifetime);
  const intensity = (1 - age) ** 2;
  const x = point.x + age * 7;
  const y = point.y - age * 13;
  const radius = 16 + age * 22;
  const green = Math.round(249 - age * 55);
  const blue = Math.round(179 + age * 73);
  const glow = context.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, `rgba(186,${green},${blue},${intensity * 0.33})`);
  glow.addColorStop(0.27, `rgba(76,${green},${blue},${intensity * 0.22})`);
  glow.addColorStop(0.62, `rgba(25,${green},${blue},${intensity * 0.08})`);
  glow.addColorStop(1, "rgba(25,170,194,0)");
  context.fillStyle = glow;
  context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function attachCursor(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d");
  if (!context) return;
  let ripples: Ripple[] = [];
  let highlights: Point[] = [];
  let previousRipple: Ripple | undefined;
  let previousGlow: Point | undefined;
  let animation = 0;
  let previousFrame = 0;
  let width = 0;
  let height = 0;
  const swarm = createCursorSwarm();

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context?.setTransform(ratio, 0, 0, ratio, 0, 0);
    swarm.reset();
  }

  function draw(time: number) {
    if (!context) return;
    animation = 0;
    const dt = Math.min(previousFrame ? time - previousFrame : 16, 42) / 1000;
    previousFrame = time;
    context.clearRect(0, 0, width, height);
    highlights = highlights.filter((point) => time - point.born < glowLifetime);
    for (const point of highlights) drawGlow(context, point, time);

    ripples = ripples.filter((ripple) => time - ripple.born < lifetime);
    for (const ripple of ripples) {
      const age = Math.max(0, (time - ripple.born) / lifetime);
      const strength = (1 - age) ** 1.45;
      const radius = 4 + ripple.size * (1 - (1 - age) ** 2);
      const ellipse = radius * 0.72;

      context.beginPath();
      context.ellipse(ripple.x, ripple.y + 1, radius + 1, ellipse + 1, -0.2, 0, turn);
      context.strokeStyle = "rgba(19, 98, 108, " + strength * 0.43 + ")";
      context.lineWidth = 2.2;
      context.stroke();

      context.beginPath();
      context.ellipse(ripple.x, ripple.y, radius, ellipse, -0.2, 0, turn);
      context.strokeStyle = "rgba(109, 239, 217, " + strength * 0.67 + ")";
      context.lineWidth = 1.2;
      context.stroke();

      context.beginPath();
      context.ellipse(ripple.x, ripple.y, radius * 0.71, ellipse * 0.71, -0.2, Math.PI, turn * 0.82);
      context.strokeStyle = "rgba(244, 255, 251, " + strength * 0.7 + ")";
      context.lineWidth = 1.15;
      context.stroke();
    }

    const swarming = swarm.draw(context, time, dt);
    canvas.toggleAttribute("data-swarming", swarming);
    canvas.toggleAttribute("data-glowing", highlights.length > 0);
    if (!ripples.length) delete canvas.dataset.rippling;
    if (ripples.length || highlights.length || swarming) wake();
    else previousFrame = 0;
  }

  function wake() {
    if (!animation && !document.hidden) animation = window.requestAnimationFrame(draw);
  }

  function emit(event: PointerEvent, pressed = false) {
    if (event.pointerType !== "mouse") return;
    const x = event.clientX;
    const y = event.clientY;
    const born = performance.now();
    swarm.aim(event, born);

    const distance = previousGlow ? Math.hypot(x - previousGlow.x, y - previousGlow.y) : Infinity;
    if (pressed || distance >= 8) {
      if (previousGlow && !pressed && born - previousGlow.born < 120 && distance < 135) {
        const dots = Math.ceil(distance / 12);
        for (let i = 1; i < dots; i++) {
          const progress = i / dots;
          highlights.push({ x: previousGlow.x + (x - previousGlow.x) * progress, y: previousGlow.y + (y - previousGlow.y) * progress, born });
        }
      }
      previousGlow = { x, y, born };
      highlights.push(previousGlow);
      if (highlights.length > 32) highlights.splice(0, highlights.length - 32);
    }

    if (pressed || !previousRipple || (born - previousRipple.born >= 61 && Math.hypot(x - previousRipple.x, y - previousRipple.y) >= 17)) {
      previousRipple = { x, y, born, size: pressed ? 75 : 46 };
      if (ripples.length >= 9) ripples.shift();
      ripples.push(previousRipple);
      canvas.dataset.rippling = "true";
    }
    wake();
  }

  function reset() {
    window.cancelAnimationFrame(animation);
    animation = 0;
    previousFrame = 0;
    previousRipple = undefined;
    previousGlow = undefined;
    ripples = [];
    highlights = [];
    swarm.reset();
    context?.clearRect(0, 0, width, height);
    delete canvas.dataset.rippling;
    delete canvas.dataset.glowing;
    delete canvas.dataset.swarming;
  }

  const move = (event: PointerEvent) => emit(event);
  const press = (event: PointerEvent) => { if (event.button === 0) emit(event, true); };
  resize();
  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("pointerdown", press, { passive: true });
  window.addEventListener("scroll", swarm.reset, { passive: true });
  document.documentElement.addEventListener("pointerleave", swarm.leave);
  document.addEventListener("visibilitychange", reset);
  return () => {
    window.removeEventListener("resize", resize);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerdown", press);
    window.removeEventListener("scroll", swarm.reset);
    document.documentElement.removeEventListener("pointerleave", swarm.leave);
    document.removeEventListener("visibilitychange", reset);
    reset();
  };
}

export function WaterCursor() {
  const surface = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = surface.current;
    if (canvas) return whenPointerMotionAllowed(() => attachCursor(canvas));
  }, []);

  return <canvas ref={surface} className="water-cursor" data-water-cursor aria-hidden="true" />;
}
