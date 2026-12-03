/** Falling snow drawn on a canvas that fills its parent. */

export type SnowOptions = {
  /** Flakes per 10,000 px² of canvas. */
  density: number;
  shape: "dot" | "soft" | "crystal";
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
  spin: number;
  angle: number;
  color: string;
  alpha: number;
  /** Puff flakes fall once and are then removed. */
  once?: boolean;
};

export type SnowHandle = {
  stop: () => void;
  /** Drop a puff of flakes from a point in the canvas's CSS px. */
  burst: (x: number, y: number, count: number) => void;
};

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)];

function drawCrystal(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  for (let arm = 0; arm < 6; arm++) {
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(-r * 0.3, -r * 0.8);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(r * 0.3, -r * 0.8);
    ctx.rotate(Math.PI / 3);
  }
  ctx.stroke();
}

export function startSnow(
  canvas: HTMLCanvasElement,
  options: SnowOptions,
): SnowHandle {
  const ctx = canvas.getContext("2d");
  const noop = { stop() {}, burst() {} };
  if (!ctx) return noop;

  const opacity = options.opacity ?? [0.6, 1];
  let width = 0;
  let height = 0;
  let flakes: Flake[] = [];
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
      spin: rand(-0.02, 0.02),
      angle: rand(0, Math.PI),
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
    const settled = flakes.filter((flake) => !flake.once);
    if (settled.length > target) settled.length = target;
    while (settled.length < target) settled.push(makeFlake(true));
    flakes = settled.concat(flakes.filter((flake) => flake.once));
  };

  const draw = () => {
    if (!running) return;
    frame = requestAnimationFrame(draw);
    if (!visible) return;
    tick++;
    if (options.gusts) {
      if (tick % 240 === 0) gustTarget = Math.random() < 0.4 ? rand(1, 3) : 0;
      gust += (gustTarget - gust) * 0.01;
    }
    const wind = (options.wind ?? 0) + gust;
    ctx.clearRect(0, 0, width, height);

    for (let i = flakes.length - 1; i >= 0; i--) {
      const f = flakes[i];
      f.phase += 0.01 + f.r * 0.002;
      f.y += f.vy;
      f.x += f.vx + wind * (0.5 + f.r / 8) + Math.sin(f.phase) * 0.35;
      f.angle += f.spin;

      if (f.y - f.r > height || f.x < -40 || f.x > width + 40) {
        if (f.once) {
          flakes.splice(i, 1);
          continue;
        }
        Object.assign(f, makeFlake(false));
        // Wind blows flakes off one side; bring them back in from the other.
        if (wind > 0.3) f.x = rand(-width * 0.3, width);
      }

      ctx.globalAlpha = f.alpha;
      if (options.shape === "crystal") {
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.angle);
        ctx.strokeStyle = f.color;
        ctx.lineWidth = Math.max(1, f.r / 7);
        ctx.lineCap = "round";
        drawCrystal(ctx, f.r);
        ctx.restore();
      } else if (options.shape === "soft" && f.r > 2) {
        const glow = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
        glow.addColorStop(0, f.color);
        glow.addColorStop(0.6, f.color);
        glow.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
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
    burst(x, y, count) {
      for (let n = 0; n < count; n++) {
        const flake = makeFlake(false);
        flake.x = x + rand(-18, 18);
        flake.y = y + rand(-4, 4);
        flake.vx = rand(-0.5, 0.5);
        flake.once = true;
        flakes.push(flake);
      }
    },
  };
}
