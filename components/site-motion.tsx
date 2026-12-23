"use client";

import { useEffect } from "react";
import { whenPointerMotionAllowed } from "@/lib/pointer-motion";

const revealable = "[data-reveal], [data-stagger], [data-photo-reveal], [data-text-anim]";
const autoTextSelector = "main h1, main h2, main h3, main p, main li, main summary, main .studio-kicker, main .plan-price";

function tagTextNodes(root: Element) {
  const candidates = root.matches(autoTextSelector)
    ? [root, ...root.querySelectorAll(autoTextSelector)]
    : Array.from(root.querySelectorAll(autoTextSelector));
  for (const el of candidates) {
    if (
      el.hasAttribute("data-text-anim") ||
      el.hasAttribute("data-reveal") ||
      el.closest("[data-stagger], .sr-only, .motion-word, .order-dialog, table")
    ) {
      continue;
    }
    el.setAttribute("data-text-anim", "");
  }
}

// Viewport-triggered 3D & text entrances across all routes and dynamic content.
function observeEntrances() {
  const preference = window.matchMedia("(prefers-reduced-motion: no-preference)");
  const entrance = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      target.setAttribute("data-motion-entered", "");
      entrance.unobserve(target);
    }
  }, { rootMargin: "0px 0px -18px 0px", threshold: 0.05 });

  function watch(element: Element) {
    tagTextNodes(element);
    if (element.matches(revealable) && !element.hasAttribute("data-motion-entered")) entrance.observe(element);
    for (const child of element.querySelectorAll(revealable)) {
      if (!child.hasAttribute("data-motion-entered")) entrance.observe(child);
    }
  }

  const changes = new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.removedNodes) {
        if (!(node instanceof Element) || node.isConnected) continue;
        if (node.matches(revealable)) entrance.unobserve(node);
        for (const child of node.querySelectorAll(revealable)) entrance.unobserve(child);
      }
      for (const node of record.addedNodes) if (node instanceof Element) watch(node);
    }
  });

  function sync() {
    entrance.disconnect();
    changes.disconnect();
    if (!preference.matches) return;
    watch(document.body);
    changes.observe(document.body, { childList: true, subtree: true });
  }

  sync();
  preference.addEventListener("change", sync);
  return () => {
    entrance.disconnect();
    changes.disconnect();
    preference.removeEventListener("change", sync);
  };
}

// 3D tilt, spotlight reflection and magnetic pull mappings for cards and buttons.
function attachPointerSurfaces() {
  let active: HTMLElement | undefined;
  let next: HTMLElement | undefined;
  let frame = 0;
  const pointer = { x: 0, y: 0 };

  function clear() {
    if (!active) return;
    delete active.dataset.pointerActive;
    for (const property of ["--tilt-x", "--tilt-y", "--pull-x", "--pull-y", "--light-x", "--light-y"]) {
      active.style.removeProperty(property);
    }
    active = undefined;
  }

  function render() {
    frame = 0;
    if (active !== next) clear();
    if (!next?.isConnected) return;
    active = next;
    const bounds = active.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const x = Math.max(0, Math.min(1, (pointer.x - bounds.left) / bounds.width));
    const y = Math.max(0, Math.min(1, (pointer.y - bounds.top) / bounds.height));
    const mode = active.dataset.pointerSurface;
    const tiltStrength = mode === "tilt3d" ? 13 : 10;
    active.style.setProperty("--light-x", `${x * 100}%`);
    active.style.setProperty("--light-y", `${y * 100}%`);
    active.style.setProperty("--tilt-x", `${(0.5 - y) * tiltStrength}deg`);
    active.style.setProperty("--tilt-y", `${(x - 0.5) * tiltStrength}deg`);
    active.style.setProperty("--pull-x", `${(x - 0.5) * 12}px`);
    active.style.setProperty("--pull-y", `${(y - 0.5) * 9}px`);
    active.dataset.pointerActive = "";
  }

  function move(event: PointerEvent) {
    if (event.pointerType !== "mouse" || !(event.target instanceof Element)) return;
    next = event.target.closest<HTMLElement>("[data-pointer-surface]") ?? undefined;
    if (!active && !next) return;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (!frame) frame = requestAnimationFrame(render);
  }

  function reset() {
    cancelAnimationFrame(frame);
    frame = 0;
    next = undefined;
    clear();
  }

  document.addEventListener("pointermove", move, { passive: true });
  document.documentElement.addEventListener("pointerleave", reset);
  window.addEventListener("scroll", reset, { passive: true });
  window.addEventListener("blur", reset);
  return () => {
    reset();
    document.removeEventListener("pointermove", move);
    document.documentElement.removeEventListener("pointerleave", reset);
    window.removeEventListener("scroll", reset);
    window.removeEventListener("blur", reset);
  };
}

export function SiteMotion() {
  useEffect(observeEntrances, []);
  useEffect(() => whenPointerMotionAllowed(attachPointerSurfaces), []);
  return null;
}
