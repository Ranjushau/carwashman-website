const query = "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";

export function whenPointerMotionAllowed(attach: () => (() => void) | undefined) {
  const preference = window.matchMedia(query);
  let detach: (() => void) | undefined;
  function sync() {
    detach?.();
    detach = preference.matches ? attach() : undefined;
  }

  sync();
  preference.addEventListener("change", sync);
  return () => {
    preference.removeEventListener("change", sync);
    detach?.();
  };
}
