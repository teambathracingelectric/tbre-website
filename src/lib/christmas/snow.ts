/** Falling snow drawn on a canvas that fills its parent. */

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
  /** Steady sideways drift in px per frame. */
  wind?: number;
  /** Occasional gusts that push every flake sideways. */
  gusts?: boolean;
  opacity?: [number, number];
};

type Flake = {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  phase: number;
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
  const flakes: Flake[] = [];
  let frame = 0;
  let running = true;
  let visible = true;
  let gust = 0;
  let gustTarget = 0;
  let tick = 0;

  const makeFlake = (anywhere: boolean): Flake => {
    const r = rand(options.size[0], options.size[1]);
    // Bigger flakes fall faster, which gives a sense of depth.
    const t = (r - options.size[0]) / (options.size[1] - options.size[0] || 1);
    return {
      x: rand(0, width),
      y: anywhere ? rand(0, height) : rand(-20, -r),
      r,
      vy: options.speed[0] + t * (options.speed[1] - options.speed[0]),
      vx: rand(-0.15, 0.15),
      phase: rand(0, Math.PI * 2),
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
    const target = Math.round((width * height * options.density) / 10_000);
    if (flakes.length > target) flakes.length = target;
    while (flakes.length < target) flakes.push(makeFlake(true));
  };

  const draw = () => {
    if (!running) return;
    frame = requestAnimationFrame(draw);
    if (!visible) return;
    tick++;
    if (options.gusts) {
      if (tick % 240 === 0)
        gustTarget = Math.random() < 0.4 ? rand(0.6, 1.6) : 0;
      gust += (gustTarget - gust) * 0.01;
    }
    const wind = (options.wind ?? 0) + gust;
    ctx.clearRect(0, 0, width, height);

    for (const f of flakes) {
      f.phase += 0.01 + f.r * 0.002;
      f.y += f.vy;
      f.x += f.vx + wind * (0.5 + f.r / 8) + Math.sin(f.phase) * 0.35;

      if (f.y - f.r > height || f.x < -40 || f.x > width + 40) {
        Object.assign(f, makeFlake(false));
        // Wind blows flakes off one side; bring them back in from the other.
        if (wind > 0.3) f.x = rand(-width * 0.3, width);
      }

      if (options.edge) {
        ctx.globalAlpha = f.alpha * 0.45;
        ctx.fillStyle = options.edge;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = f.alpha;
      if (f.r > 2) {
        // Bigger flakes get a soft edge.
        const glow = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
        glow.addColorStop(0, f.color);
        glow.addColorStop(0.6, f.color);
        glow.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = glow;
      } else {
        ctx.fillStyle = f.color;
      }
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r * (options.edge ? 0.7 : 1), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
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
