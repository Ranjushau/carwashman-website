// Bulge, click shockwave and chromatic split adapted from the React Bits Warp Text shader.
const waveLifetime = 0.92;

function sampleAlpha(ink: ImageData, x: number, y: number) {
  const left = Math.floor(x);
  const top = Math.floor(y);
  if (left < 0 || top < 0 || left >= ink.width - 1 || top >= ink.height - 1) return 0;
  const index = (top * ink.width + left) * 4 + 3;
  const nextRow = index + ink.width * 4;
  const dx = x - left;
  const dy = y - top;
  const upper = ink.data[index] + (ink.data[index + 4] - ink.data[index]) * dx;
  const lower = ink.data[nextRow] + (ink.data[nextRow + 4] - ink.data[nextRow]) * dx;
  return upper + (lower - upper) * dy;
}

export function createWarpLens(canvas: HTMLCanvasElement) {
  const drawing = canvas.getContext("2d");
  if (!drawing) return;

  let source: ImageData | undefined;
  let output: ImageData | undefined;
  let scaleX = 1;
  let scaleY = 1;
  let radius = 80;
  let inkRed = 0;
  let inkGreen = 0;
  let inkBlue = 0;

  return {
    upload(mask: ImageData, width: number, height: number) {
      canvas.width = mask.width;
      canvas.height = mask.height;
      source = mask;
      output = drawing.createImageData(mask.width, mask.height);
      scaleX = mask.width / width;
      scaleY = mask.height / height;
      radius = Math.max(45, Math.min(height * 0.76, 109));
      const first = mask.data.findIndex((value, index) => index % 4 === 3 && value >= 245);
      if (first < 0) return;
      inkRed = mask.data[first - 3];
      inkGreen = mask.data[first - 2];
      inkBlue = mask.data[first - 1];
    },
    draw(x: number, y: number, strength: number, impactX: number, impactY: number, age: number) {
      if (!source || !output) return;
      const { width, height, data } = output;
      data.set(source.data);

      const shock = age < waveLifetime;
      const crest = age * 215;
      const band = 8 + age * 9;
      const edge = crest + band * 3;
      const fade = Math.min(1, age / 0.065) * (1 - age / waveLifetime) ** 1.2;
      // Only resample pixels inside the lens or the moving wave.
      const left = Math.max(0, Math.floor((shock ? Math.min(x - radius, impactX - edge) : x - radius) * scaleX));
      const right = Math.min(width, Math.ceil((shock ? Math.max(x + radius, impactX + edge) : x + radius) * scaleX));
      const top = Math.max(0, Math.floor((shock ? Math.min(y - radius, impactY - edge) : y - radius) * scaleY));
      const bottom = Math.min(height, Math.ceil((shock ? Math.max(y + radius, impactY + edge) : y + radius) * scaleY));

      for (let row = top; row < bottom; row++) {
        const pixelY = row / scaleY;
        const dy = pixelY - y;
        for (let column = left; column < right; column++) {
          const pixelX = column / scaleX;
          const dx = pixelX - x;
          const distance = Math.sqrt(dx * dx + dy * dy);
          const t = Math.min(distance / radius, 1);
          const bulge = t * (1 - t) ** 2 * 6.75 * strength;
          const directionX = dx / Math.max(distance, 0.01);
          const directionY = dy / Math.max(distance, 0.01);
          let bendX = -directionX * bulge * radius * 0.25;
          let bendY = -directionY * bulge * radius * 0.25;
          let splitX = directionX * bulge * 3.1;
          let splitY = directionY * bulge * 3.1;

          if (shock) {
            const waveX = pixelX - impactX;
            const waveY = pixelY - impactY;
            const distanceToImpact = Math.sqrt(waveX * waveX + waveY * waveY);
            const offset = (distanceToImpact - crest) / band;
            const energy = Math.exp(-offset * offset) * fade / Math.max(distanceToImpact, 0.01);
            bendX -= waveX * offset * energy * 28;
            bendY -= waveY * offset * energy * 28;
            splitX += waveX * energy * 2.4;
            splitY += waveY * energy * 2.4;
          }

          if (Math.abs(bendX) + Math.abs(bendY) + Math.abs(splitX) + Math.abs(splitY) < 0.09) continue;
          const u = column + bendX * scaleX;
          const v = row + bendY * scaleY;
          const red = sampleAlpha(source, u + splitX * scaleX, v + splitY * scaleY);
          const green = sampleAlpha(source, u, v);
          const blue = sampleAlpha(source, u - splitX * scaleX, v - splitY * scaleY);
          const alpha = Math.max(red, green, blue);
          const index = (row * width + column) * 4;
          const divisor = Math.max(1, alpha);
          data[index] = (inkRed * red + (alpha - red) * 37) / divisor;
          data[index + 1] = (inkGreen * green + (alpha - green) * 138) / divisor;
          data[index + 2] = (inkBlue * blue + (alpha - blue) * 124) / divisor;
          data[index + 3] = alpha;
        }
      }
      drawing.putImageData(output, 0, 0);
    },
  };
}
