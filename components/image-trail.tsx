"use client";

import { useEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";

export const carWashTrailImages = [
  "/images/car-wash.webp",
  "/images/work-car.webp",
  "/images/work-bike.webp",
  "/images/work-auto.webp",
  "/images/wash-visit.webp",
  "/images/lane-bike.webp",
  "/images/lane-auto.webp",
];

interface ImageTrailProps {
  items?: string[];
  className?: string;
  children: ReactNode;
}

export function ImageTrail({ items = carWashTrailImages, className = "", children }: ImageTrailProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const trailLayerRef = useRef<HTMLDivElement>(null);
  const lastPosRef = useRef<{ x: number; y: number } | null>(null);
  const imgIndexRef = useRef(0);
  const zIndexRef = useRef(10);

  useEffect(() => {
    const container = containerRef.current;
    const layer = trailLayerRef.current;
    if (!container || !layer) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const threshold = 58;

    const spawnImage = (x: number, y: number, vx: number, vy: number) => {
      const src = items[imgIndexRef.current % items.length];
      imgIndexRef.current += 1;
      zIndexRef.current = zIndexRef.current > 80 ? 10 : zIndexRef.current + 1;

      const card = document.createElement("div");
      card.className = "image-trail-item";
      card.style.zIndex = String(zIndexRef.current);

      const img = document.createElement("img");
      img.src = src;
      img.alt = "";
      img.draggable = false;
      card.appendChild(img);
      layer.appendChild(card);

      const angle = (Math.random() - 0.5) * 24;
      const driftX = Math.max(-70, Math.min(70, vx * 0.55));
      const driftY = Math.max(-70, Math.min(70, vy * 0.55));

      gsap.set(card, {
        x: x - 72,
        y: y - 52,
        scale: 0.35,
        opacity: 0,
        rotation: angle * 0.5,
      });

      const tl = gsap.timeline({
        onComplete: () => {
          card.remove();
        },
      });

      tl.to(card, {
        opacity: 1,
        scale: 1,
        rotation: angle,
        x: x - 72 + driftX * 0.45,
        y: y - 52 + driftY * 0.45,
        duration: 0.36,
        ease: "power3.out",
      }).to(
        card,
        {
          opacity: 0,
          scale: 0.45,
          x: x - 72 + driftX,
          y: y - 52 + driftY + 18,
          rotation: angle * 1.4,
          duration: 0.52,
          ease: "power2.in",
        },
        "+=0.14"
      );
    };

    const handleMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const rect = container.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      if (!lastPosRef.current) {
        lastPosRef.current = { x, y };
        spawnImage(x, y, 0, 0);
        return;
      }

      const dx = x - lastPosRef.current.x;
      const dy = y - lastPosRef.current.y;
      const dist = Math.hypot(dx, dy);

      if (dist >= threshold) {
        spawnImage(x, y, dx, dy);
        lastPosRef.current = { x, y };
      }
    };

    const handleLeave = () => {
      lastPosRef.current = null;
    };

    container.addEventListener("pointermove", handleMove, { passive: true });
    container.addEventListener("pointerleave", handleLeave);

    return () => {
      container.removeEventListener("pointermove", handleMove);
      container.removeEventListener("pointerleave", handleLeave);
    };
  }, [items]);

  return (
    <div ref={containerRef} className={`image-trail-host ${className}`}>
      {children}
      <div ref={trailLayerRef} className="image-trail-layer" aria-hidden="true" />
      <span className="image-trail-hint" aria-hidden="true">Hover to preview wash gallery</span>
    </div>
  );
}
