// The rounded button field and tangential particle flow are adapted from React Bits Swarm Cursor.
type Drop = { x: number; y: number; vx: number; vy: number; born: number; life: number; size: number; offset: number; bright: boolean };
type Edge = { distance: number; nx: number; ny: number };

function buttonEdge(x: number, y: number, bounds: DOMRect, edge: Edge) {
  const halfWidth = bounds.width / 2;
  const halfHeight = bounds.height / 2;
  const corner = Math.min(16, halfWidth, halfHeight);
  const dx = x - bounds.left - halfWidth;
  const dy = y - bounds.top - halfHeight;
  const qx = Math.abs(dx) - (halfWidth - corner);
  const qy = Math.abs(dy) - (halfHeight - corner);
  const sx = dx < 0 ? -1 : 1;
  const sy = dy < 0 ? -1 : 1;
  if (qx > 0 && qy > 0) {
    const length = Math.hypot(qx, qy);
    edge.distance = length - corner;
    edge.nx = qx / length * sx;
    edge.ny = qy / length * sy;
  } else {
    const horizontal = qx > qy;
    edge.distance = Math.max(qx, qy) - corner;
    edge.nx = horizontal ? sx : 0;
    edge.ny = horizontal ? 0 : sy;
  }
}

export function createCursorSwarm() {
  let zone: Element | undefined;
  let clip: DOMRect | undefined;
  let target: DOMRect | undefined;
  let drops: Drop[] = [];
  let nextEmission = 0;
  let movedAt = -Infinity;
  const pointer = { x: 0, y: 0 };
  const edge = { distance: 0, nx: 0, ny: 0 };

  function leave() {
    target = undefined;
    movedAt = -Infinity;
  }

  function reset() {
    leave();
    drops = [];
    zone = undefined;
    clip = undefined;
    nextEmission = 0;
  }

  function aim(event: PointerEvent, now: number) {
    const hit = event.target instanceof Element ? event.target : undefined;
    const area = hit?.closest("[data-swarm-zone]");
    if (!area) {
      leave();
      return;
    }
    if (zone !== area) reset();
    zone = area;
    clip = area.getBoundingClientRect();
    target = hit?.closest("[data-swarm-target]")?.getBoundingClientRect();
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    movedAt = now;
  }

  function emit(time: number) {
    const angle = Math.random() * Math.PI * 2;
    const distance = 6 + Math.random() * 19;
    drops.push({
      x: pointer.x + Math.cos(angle) * distance,
      y: pointer.y + Math.sin(angle) * distance,
      vx: -Math.sin(angle) * 100,
      vy: Math.cos(angle) * 100,
      born: time,
      life: 520 + Math.random() * 410,
      size: 0.63 + Math.random() * 1.1,
      offset: 4 + Math.random() * 14,
      bright: Math.random() > 0.38,
    });
  }

  function draw(context: CanvasRenderingContext2D, time: number, dt: number) {
    const emitting = time - movedAt < (target ? 970 : 220);
    if (emitting && time >= nextEmission) {
      const count = time - movedAt < 200 ? 6 : 3;
      for (let i = 0; i < count && drops.length < 104; i++) emit(time);
      nextEmission = time + 25;
    }

    drops = drops.filter((drop) => time - drop.born < drop.life);
    if (!clip || !drops.length) return emitting;
    context.save();
    context.beginPath();
    context.rect(clip.left - 17, clip.top - 17, clip.width + 34, clip.height + 34);
    context.clip();
    context.lineCap = "round";

    const drag = Math.exp(-dt * 4.6);
    for (const drop of drops) {
      if (target) {
        buttonEdge(drop.x, drop.y, target, edge);
      } else {
        const dx = drop.x - pointer.x;
        const dy = drop.y - pointer.y;
        const length = Math.hypot(dx, dy) || 1;
        edge.distance = length - 24;
        edge.nx = dx / length;
        edge.ny = dy / length;
      }
      const restoring = (drop.offset - edge.distance) * (target ? 66 : 31);
      drop.vx = (drop.vx + (edge.nx * restoring - edge.ny * 520) * dt) * drag;
      drop.vy = (drop.vy + (edge.ny * restoring + edge.nx * 520) * dt) * drag;
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;

      const age = (time - drop.born) / drop.life;
      context.globalAlpha = Math.min(1, age * 8) * (1 - age) ** 1.25;
      context.strokeStyle = drop.bright ? "#d8ffc5" : "#36d8bb";
      context.lineWidth = drop.size * 1.56;
      context.beginPath();
      context.moveTo(drop.x - drop.vx * 0.022, drop.y - drop.vy * 0.022);
      context.lineTo(drop.x, drop.y);
      context.stroke();
    }
    context.restore();
    return true;
  }

  return { aim, draw, leave, reset };
}
