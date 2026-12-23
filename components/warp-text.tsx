"use client";

import { useEffect, useRef } from "react";
import { whenPointerMotionAllowed } from "@/lib/pointer-motion";
import { rasterizeText } from "@/lib/text-raster";
import { createWarpLens } from "@/lib/warp-lens";

function attachWarp(word: HTMLSpanElement, copy: HTMLSpanElement, canvas: HTMLCanvasElement) {
  const renderer = createWarpLens(canvas);
  if (!renderer) return;
  const lens = renderer;
  let sampled = false;
  let alive = true;
  let hovered = false;
  let frame = 0;
  let timeBefore = 0;
  let strength = 0;
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
  const impact = { x: 0, y: 0, at: -Infinity };

  function wake() {
    if (!frame && sampled && !document.hidden) frame = requestAnimationFrame(draw);
  }

  function sample() {
    if (!alive) return;
    const raster = rasterizeText(canvas, copy);
    if (!raster) return;
    const { mask, context, width, height } = raster;
    lens.upload(context.getImageData(0, 0, mask.width, mask.height), width, height);
    sampled = true;
    if (hovered || strength > 0) wake();
  }

  function draw(time: number) {
    frame = 0;
    if (document.hidden) return;
    const dt = timeBefore ? Math.min(50, time - timeBefore) : 16;
    const follow = 1 - Math.exp(-dt / 48);
    timeBefore = time;
    pointer.x += (pointer.targetX - pointer.x) * follow;
    pointer.y += (pointer.targetY - pointer.y) * follow;
    strength += ((hovered ? 1 : 0) - strength) * follow;
    const age = Math.min(0.92, Math.max(0, (time - impact.at) / 1000));

    if (strength < 0.015 && age >= 0.92) {
      strength = 0;
      delete word.dataset.warping;
      return;
    }
    lens.draw(pointer.x, pointer.y, strength, impact.x, impact.y, age);
    word.dataset.warping = "true";
    if (age < 0.92 || Math.abs((hovered ? 1 : 0) - strength) > 0.004 ||
      Math.hypot(pointer.x - pointer.targetX, pointer.y - pointer.targetY) > 0.2) wake();
    else timeBefore = 0;
  }

  function move(event: PointerEvent) {
    if (event.pointerType !== "mouse") return;
    if (!sampled) sample();
    const rect = canvas.getBoundingClientRect();
    pointer.targetX = event.clientX - rect.left;
    pointer.targetY = event.clientY - rect.top;
    if (!hovered && strength === 0) {
      pointer.x = pointer.targetX;
      pointer.y = pointer.targetY;
    }
    hovered = true;
    wake();
  }

  function press(event: PointerEvent) {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    move(event);
    impact.x = pointer.targetX;
    impact.y = pointer.targetY;
    impact.at = performance.now();
  }

  function leave() {
    hovered = false;
    wake();
  }

  function reset() {
    cancelAnimationFrame(frame);
    frame = 0;
    timeBefore = 0;
    strength = 0;
    hovered = false;
    impact.at = -Infinity;
    delete word.dataset.warping;
  }

  const refresh = () => { if (sampled) sample(); };
  const resize = new ResizeObserver(refresh);
  const theme = new MutationObserver(refresh);
  resize.observe(word);
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  void document.fonts.ready.then(refresh);
  word.addEventListener("pointermove", move, { passive: true });
  word.addEventListener("pointerleave", leave);
  word.addEventListener("pointerdown", press, { passive: true });
  document.addEventListener("visibilitychange", reset);
  return () => {
    alive = false;
    reset();
    resize.disconnect();
    theme.disconnect();
    word.removeEventListener("pointermove", move);
    word.removeEventListener("pointerleave", leave);
    word.removeEventListener("pointerdown", press);
    document.removeEventListener("visibilitychange", reset);
  };
}

export function WarpText({ children }: { children: string }) {
  const word = useRef<HTMLSpanElement>(null);
  const copy = useRef<HTMLSpanElement>(null);
  const surface = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const [host, label, canvas] = [word.current, copy.current, surface.current];
    if (host && label && canvas) return whenPointerMotionAllowed(() => attachWarp(host, label, canvas));
  }, []);

  return <span className="motion-word motion-word-warp" ref={word}>
    <span className="motion-word-copy" ref={copy}>{children}</span>
    <canvas className="motion-word-surface" ref={surface} aria-hidden="true" />
  </span>;
}
