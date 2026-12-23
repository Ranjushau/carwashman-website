// Canvas text rasterization adapted from React Bits Warp Text.
export function rasterizeText(surface: HTMLCanvasElement, copy: HTMLElement) {
  const width = surface.clientWidth;
  const height = surface.clientHeight;
  const text = copy.textContent;
  if (!width || !height || !text) return;

  const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
  const mask = document.createElement("canvas");
  mask.width = Math.round(width * ratio);
  mask.height = Math.round(height * ratio);
  const context = mask.getContext("2d", { willReadFrequently: true });
  if (!context) return;

  const frame = surface.getBoundingClientRect();
  const line = copy.getBoundingClientRect();
  const style = window.getComputedStyle(copy);
  const tracking = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  context.fillStyle = style.color;
  context.textBaseline = "alphabetic";

  const metrics = context.measureText(text);
  const x = line.left - frame.left;
  const baseline = line.top - frame.top + (line.height + metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2;
  if ("letterSpacing" in CanvasRenderingContext2D.prototype) {
    context.letterSpacing = tracking;
    context.fillText(text, x, baseline);
  } else {
    let cursor = x;
    for (const character of text) {
      context.fillText(character, cursor, baseline);
      cursor += context.measureText(character).width + parseFloat(tracking);
    }
  }
  return { mask, context, width, height, ratio };
}
