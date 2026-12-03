/** Snow falling straight down, drawn on a canvas that fills its parent. */

export type SnowOptions = {
  /** Flakes per 10,000 px² of canvas. */
  density: number;
  /** Pale edge colour drawn round each flake so it still shows over white. */
  edge?: string;
  /** Flake colours; a colour may repeat to make it more common. */
  colors: string[];
  /** Flake radius range in CSS px. */
  size: [number, number];
  /** Fall speed range in px per frame at 60 fps. */
  speed: [number, number];
  opacity?: [number, number];
  /**
   * Lets the snow live in a field taller than the canvas, checked every frame (CSS px):
   * flakes fall from 0 to `height`, are drawn shifted up by `offset`, and are hidden
   * above `clipTop` on the canvas. This keeps a fixed canvas's snow scrolling with the
   * page, still falling while it's out of view. Defaults to the canvas itself.
   */
  field?: () => { height: number; offset: number; clipTop: number };
};

type Flake = {
  x: number;
  y: number;
  r: number;
  vy: number;
  color: string;
  alpha: number;
};

export type SnowHandle = { stop: () => void };

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)];

export function startSnow(
  canvas: HTMLCanvasElement,
  options: SnowOptions,
): SnowHandle {
  const ctx = canvas.getContext("2d");
  if (!ctx) return { stop() {} };

  const opacity = options.opacity ?? [0.6, 1];
  let width = 0;
  let height = 0;
  let fieldHeight = 0;
  const flakes: Flake[] = [];
  let frame = 0;
  let running = true;
  let visible = true;

  const makeFlake = (anywhere: boolean): Flake => {
    const r = rand(options.size[0], options.size[1]);
    // Bigger flakes fall faster, which gives a sense of depth.
    const t = (r - options.size[0]) / (options.size[1] - options.size[0] || 1);
    return {
      x: rand(0, width),
      y: anywhere ? rand(0, fieldHeight) : rand(-20, -r),
      r,
      vy: options.speed[0] + t * (options.speed[1] - options.speed[0]),
      color: pick(options.colors),
      alpha: rand(opacity[0], opacity[1]),
    };
  };

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    refill();
  };

  const currentField = () =>
    options.field?.() ?? { height, offset: 0, clipTop: 0 };

  const refill = () => {
    fieldHeight = currentField().height;
    const target = Math.round((width * fieldHeight * options.density) / 10_000);
    if (flakes.length > target) flakes.length = target;
    while (flakes.length < target) flakes.push(makeFlake(true));
  };

  const draw = () => {
    if (!running) return;
    frame = requestAnimationFrame(draw);
    if (!visible) return;
    ctx.clearRect(0, 0, width, height);
    const field = currentField();
    if (Math.abs(field.height - fieldHeight) > 1) refill();

    // Every flake keeps falling, on screen or not, so the field is never reset.
    for (const f of flakes) {
      // Straight down, no wind.
      f.y += f.vy;
      if (f.y - f.r > fieldHeight) Object.assign(f, makeFlake(false));
    }

    const top = Math.max(field.clipTop, 0);
    const bottom = Math.min(fieldHeight - field.offset, height);
    if (bottom <= top) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top, width, bottom - top);
    ctx.clip();

    for (const f of flakes) {
      const x = f.x;
      const y = f.y - field.offset;
      if (y + f.r < top || y - f.r > bottom) continue;

      if (options.edge) {
        ctx.globalAlpha = f.alpha * 0.45;
        ctx.fillStyle = options.edge;
        ctx.beginPath();
        ctx.arc(x, y, f.r * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = f.alpha;
      if (f.r > 2) {
        // Bigger flakes get a soft edge.
        const glow = ctx.createRadialGradient(x, y, 0, x, y, f.r);
        glow.addColorStop(0, f.color);
        glow.addColorStop(0.6, f.color);
        glow.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = glow;
      } else {
        ctx.fillStyle = f.color;
      }
      ctx.beginPath();
      ctx.arc(x, y, f.r * (options.edge ? 0.7 : 1), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  };

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  // Stop drawing while the canvas is scrolled out of view.
  const viewObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
  });
  viewObserver.observe(canvas);
  resize();
  frame = requestAnimationFrame(draw);

  return {
    stop() {
      running = false;
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      viewObserver.disconnect();
    },
  };
}
