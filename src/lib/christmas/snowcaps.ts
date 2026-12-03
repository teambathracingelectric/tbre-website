/**
 * Lumpy snow caps traced onto the letters of every `[data-snowcap]` word.
 *
 * Each letter is drawn on a hidden canvas to find the top edge of its ink, and a cap
 * is built along each flat or rounded top (both humps of an "m", the dot of an "i").
 * Everything is measured in ems, so the caps fit at any font size and keep fitting if
 * the heading's font or wording changes.
 */

const SCAN = 200; // px size letters are drawn at when tracing
const UNITS = 1000; // SVG units per em
const SVG_NS = "http://www.w3.org/2000/svg";

type Point = [number, number];

function seeded(seed: number) {
  let s = (seed * 9301 + 49297) % 2147483647 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Top edges of each letter's ink in a word, as runs of points in 1/1000 em from the word's top-left. */
function traceWord(
  word: HTMLElement,
  ctx: CanvasRenderingContext2D,
  ascent: number,
) {
  const text = word.firstChild;
  if (!(text instanceof Text)) return [];
  const fontSize = Number.parseFloat(getComputedStyle(word).fontSize);
  const box = word.getBoundingClientRect();
  const { width, height } = ctx.canvas;
  const pad = SCAN * 0.2;
  const baseline = (ascent / UNITS) * SCAN + pad;
  const runs: Point[][] = [];

  for (let i = 0; i < text.length; i++) {
    const range = document.createRange();
    range.setStart(text, i);
    range.setEnd(text, i + 1);
    const origin =
      ((range.getBoundingClientRect().left - box.left) / fontSize) * UNITS;

    ctx.clearRect(0, 0, width, height);
    ctx.fillText(text.data[i], pad, baseline);
    const pixels = ctx.getImageData(0, 0, width, height).data;
    const top = new Array<number>(width).fill(-1);
    for (let x = 0; x < width; x++) {
      for (let y = 0; y < height; y++) {
        if (pixels[(y * width + x) * 4 + 3] > 128) {
          top[x] = y;
          break;
        }
      }
    }
    let highest = Number.POSITIVE_INFINITY;
    for (const y of top) if (y >= 0 && y < highest) highest = y;

    // Columns within a short drop of the letter's highest point form the surfaces snow rests on.
    const toUnits = ([x, y]: Point): Point => [
      origin + ((x - pad) / SCAN) * UNITS,
      ((y - (baseline - (ascent / UNITS) * SCAN)) / SCAN) * UNITS,
    ];
    let start = -1;
    for (let x = 0; x <= width; x++) {
      const resting =
        x < width && top[x] >= 0 && top[x] <= highest + SCAN * 0.09;
      if (resting && start < 0) start = x;
      if (!resting && start >= 0) {
        const end = x - 1;
        if (end - start > SCAN * 0.035) {
          const steps = Math.max(4, Math.round((end - start) / (SCAN * 0.02)));
          const run: Point[] = [];
          for (let k = 0; k <= steps; k++) {
            const col = Math.round(start + ((end - start) * k) / steps);
            run.push(toUnits([col, top[col]]));
          }
          runs.push(run);
        }
        start = -1;
      }
    }
  }
  return runs;
}

/** A bumpy cap sitting on one run of letter top. */
function capPath(run: Point[], random: () => number) {
  const f = (n: number) => n.toFixed(0);
  const last = run.length - 1;
  const thickness = 48 + random() * 12;
  const top = run.map(([x, y], k): Point => {
    const rise =
      k && k < last
        ? thickness *
          Math.sin((Math.PI * k) / last) ** 0.6 *
          (0.85 + 0.3 * random())
        : 0;
    return [x, y + 5 - rise];
  });
  let d = `M${f(run[0][0])} ${f(run[0][1] + 5)}`;
  for (let k = 1; k <= last; k++) {
    const [ax, ay] = top[k - 1];
    const [bx, by] = top[k];
    const bump = thickness * 0.22 * (0.6 + 0.8 * random());
    d += ` Q${f((ax + bx) / 2)} ${f(Math.min(ay, by) - bump)} ${f(bx)} ${f(by)}`;
  }
  for (let k = last - 1; k >= 0; k--)
    d += ` L${f(run[k][0])} ${f(run[k][1] + 5)}`;
  return `${d} Z`;
}

export async function addSnowCaps(root: ParentNode = document) {
  const words = [...root.querySelectorAll<HTMLElement>("[data-snowcap]")];
  if (!words.length) return;

  const style = getComputedStyle(words[0]);
  const font = `${style.fontWeight} ${SCAN}px ${style.fontFamily}`;
  try {
    await document.fonts.load(font);
  } catch {}

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(SCAN * 1.6);
  canvas.height = Math.round(SCAN * 1.8);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  ctx.font = font;
  ctx.textBaseline = "alphabetic";
  const ascent =
    Math.round((ctx.measureText("E").fontBoundingBoxAscent / SCAN) * UNITS) ||
    1052;

  words.forEach((word, index) => {
    word.querySelector(":scope > svg")?.remove();
    const runs = traceWord(word, ctx, ascent);
    const fontSize = Number.parseFloat(getComputedStyle(word).fontSize);
    const widthUnits = (word.getBoundingClientRect().width / fontSize) * UNITS;
    const random = seeded(index + 1);

    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${widthUnits.toFixed(0)} ${ascent}`);
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", "xmas-only xmas-snowpile");
    svg.style.height = `${ascent / UNITS}em`;
    for (const run of runs) {
      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute("d", capPath(run, random));
      svg.append(path);
    }
    word.classList.add("relative");
    word.append(svg);
  });
}
