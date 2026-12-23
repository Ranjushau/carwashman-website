"use client";

import { useEffect, useRef } from "react";

interface TextPressureProps {
  text: string;
  className?: string;
  minWeight?: number;
  maxWeight?: number;
  minScaleX?: number;
  maxScaleX?: number;
  maxScaleY?: number;
}

export function TextPressure({
  text,
  className = "",
  minWeight = 500,
  maxWeight = 900,
  minScaleX = 0.92,
  maxScaleX = 1.24,
  maxScaleY = 1.18,
}: TextPressureProps) {
  const containerRef = useRef<HTMLSpanElement>(null);
  const charRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const mouseRef = useRef({ x: -9999, y: -9999, active: false });
  const cursorRef = useRef({ x: -9999, y: -9999 });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const handleMove = (e: PointerEvent) => {
      mouseRef.current.x = e.clientX;
      mouseRef.current.y = e.clientY;
      mouseRef.current.active = true;
      if (cursorRef.current.x < -5000) {
        cursorRef.current.x = e.clientX;
        cursorRef.current.y = e.clientY;
      }
    };

    const handleLeave = () => {
      mouseRef.current.active = false;
    };

    window.addEventListener("pointermove", handleMove, { passive: true });
    window.addEventListener("pointerleave", handleLeave);

    let rafId = 0;
    const animate = () => {
      if (mouseRef.current.active) {
        cursorRef.current.x += (mouseRef.current.x - cursorRef.current.x) * 0.16;
        cursorRef.current.y += (mouseRef.current.y - cursorRef.current.y) * 0.16;
      }

      const containerRect = container.getBoundingClientRect();
      const maxDist = Math.max(180, containerRect.width * 0.42);

      charRefs.current.forEach((span) => {
        if (!span) return;
        if (!mouseRef.current.active) {
          span.style.transform = "scale3d(1, 1, 1) translate3d(0, 0, 0)";
          span.style.fontVariationSettings = `'wght' 700, 'wdth' 100`;
          span.style.textShadow = "none";
          return;
        }
        const rect = span.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = cursorRef.current.x - cx;
        const dy = cursorRef.current.y - cy;
        const dist = Math.hypot(dx, dy);

        const influence = Math.max(0, 1 - dist / maxDist);
        const eased = influence * influence * (3 - 2 * influence);

        const weight = Math.round(minWeight + (maxWeight - minWeight) * eased);
        const widthAxis = Math.round(95 + 35 * eased);
        const scaleX = minScaleX + (maxScaleX - minScaleX) * eased;
        const scaleY = 1 + (maxScaleY - 1) * eased;
        const liftY = -6 * eased;

        span.style.fontVariationSettings = `'wght' ${weight}, 'wdth' ${widthAxis}`;
        span.style.transform = `scale3d(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)}, 1) translate3d(0, ${liftY.toFixed(2)}px, 0)`;
        span.style.textShadow = eased > 0.25 ? `0 8px 24px rgba(56, 189, 248, ${(eased * 0.35).toFixed(2)})` : "none";
      });

      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerleave", handleLeave);
    };
  }, [minWeight, maxWeight, minScaleX, maxScaleX, maxScaleY]);

  let charIndex = 0;
  const words = text.split(" ");

  return (
    <span ref={containerRef} className={`text-pressure ${className}`} aria-label={text}>
      {words.map((word, wIdx) => (
        <span key={wIdx} className="tp-word" aria-hidden="true">
          {word.split("").map((char, cIdx) => {
            const idx = charIndex++;
            return (
              <span
                key={cIdx}
                ref={(el) => {
                  charRefs.current[idx] = el;
                }}
                className="tp-char"
              >
                {char}
              </span>
            );
          })}
          {wIdx < words.length - 1 ? <span className="tp-space">{" "}</span> : null}
        </span>
      ))}
    </span>
  );
}
