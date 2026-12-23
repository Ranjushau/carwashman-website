"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/dist/ScrollTrigger";

export function LandingMotion({ children }: { children: ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = scope.current;
    if (!root) return;
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();

    media.add("(prefers-reduced-motion: no-preference)", () => {
      for (const camera of root.querySelectorAll<HTMLElement>("[data-gallery-camera]")) {
        gsap.fromTo(camera, { yPercent: -6, scale: 1.05 }, {
          yPercent: 6, scale: 1, ease: "none",
          scrollTrigger: { trigger: camera.parentElement, start: "top bottom", end: "bottom top", scrub: 0.8 },
        });
      }

      const journey = root.querySelector<HTMLElement>("[data-journey]");
      const track = journey?.querySelector<HTMLElement>("[data-journey-track]");
      if (journey && track) {
        gsap.fromTo(track, { scaleY: 0 }, {
          scaleY: 1, ease: "none",
          scrollTrigger: { trigger: journey, start: "top 83%", end: "bottom 59%", scrub: 0.6 },
        });
      }

      // Smooth 3D perspective entrance for major landing sections
      const sections = root.querySelectorAll<HTMLElement>(".service-jump, .gallery-layout, .studio-track, .wash-prep, .coverage-panel");
      for (const section of sections) {
        gsap.fromTo(
          section,
          { opacity: 0.45, y: 34, rotateX: 6, transformPerspective: 1100, transformOrigin: "center top" },
          {
            opacity: 1,
            y: 0,
            rotateX: 0,
            duration: 0.85,
            ease: "power3.out",
            clearProps: "transform",
            scrollTrigger: { trigger: section, start: "top 88%", once: true },
          }
        );
      }
    }, root);

    media.add("(prefers-reduced-motion: no-preference) and (min-width: 860px) and (hover: hover) and (pointer: fine)", () => {
      const hero = root.querySelector<HTMLElement>("[data-hero]");
      const camera = root.querySelector<HTMLElement>("[data-hero-camera]");
      const filmFrame = root.querySelector<HTMLElement>(".hero-film-frame");
      if (!hero || !camera) return;

      gsap.to(camera, { yPercent: 5.5, ease: "none", scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: 0.8 } });
      const yaw = gsap.quickTo(camera, "rotationY", { duration: 0.65, ease: "power3.out" });
      const pitch = gsap.quickTo(camera, "rotationX", { duration: 0.65, ease: "power3.out" });
      const drift = gsap.quickTo(camera, "x", { duration: 0.65, ease: "power3.out" });
      const frameYaw = filmFrame ? gsap.quickTo(filmFrame, "rotationY", { duration: 0.72, ease: "power3.out" }) : undefined;
      const framePitch = filmFrame ? gsap.quickTo(filmFrame, "rotationX", { duration: 0.72, ease: "power3.out" }) : undefined;

      if (filmFrame) gsap.set(filmFrame, { transformPerspective: 1200 });

      function tilt(event: PointerEvent) {
        if (!hero) return;
        const box = hero.getBoundingClientRect();
        const x = (event.clientX - box.left) / box.width - 0.5;
        const y = (event.clientY - box.top) / box.height - 0.5;
        yaw(x * 5.2);
        pitch(-y * 4.0);
        drift(x * 14);
        frameYaw?.(x * 4.5);
        framePitch?.(-y * 3.5);
      }
      function reset() {
        yaw(0);
        pitch(0);
        drift(0);
        frameYaw?.(0);
        framePitch?.(0);
      }
      hero.addEventListener("pointermove", tilt);
      hero.addEventListener("pointerleave", reset);
      return () => {
        hero.removeEventListener("pointermove", tilt);
        hero.removeEventListener("pointerleave", reset);
      };
    }, root);

    return () => media.revert();
  }, []);

  return <div ref={scope} className="studio-landing">{children}</div>;
}
