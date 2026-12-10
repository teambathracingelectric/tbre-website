// Car videos (e.g. public/cars/2023/action.mp4) are played from /video/cars/2023/action.mp4.
// Cloudflare's static assets answer every request with the whole file, but Safari (iPhone and
// Mac) only plays an MP4 when the server answers Range requests with 206 Partial Content.
// /video/... isn't a static file, so it reaches the Worker, which fetches the file from the
// assets and returns the bytes asked for. Both Worker entries (worker.ts, worker-preview.ts)
// call serveVideo before handing the request to Astro.

const PREFIX = "/video";

/** The address a video file in public/ is played from. */
export function videoUrl(src: string) {
  return src.startsWith("/") && src.endsWith(".mp4") ? `${PREFIX}${src}` : src;
}

export type Assets = { fetch(request: Request): Promise<Response> };

/** Parses a single "bytes=a-b" range against a file of `size` bytes; null when unusable. */
export function parseRange(header: string | null, size: number) {
  const match = header?.match(/^bytes=(\d*)-(\d*)$/);
  if (!match || (match[1] === "" && match[2] === "")) return undefined;
  let start: number;
  let end: number;
  if (match[1] === "") {
    // "bytes=-500": the last 500 bytes.
    start = Math.max(0, size - Number(match[2]));
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] === "" ? size - 1 : Math.min(Number(match[2]), size - 1);
  }
  return start <= end && start < size ? { start, end } : null;
}

export async function serveVideo(request: Request, assets: Assets) {
  const url = new URL(request.url);
  if (!url.pathname.startsWith(`${PREFIX}/`) || !url.pathname.endsWith(".mp4"))
    return null;
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405, headers: { allow: "GET, HEAD" } });
  }

  const file = await assets.fetch(
    new Request(new URL(url.pathname.slice(PREFIX.length), url.origin)),
  );
  if (!file.ok) return new Response("Not found", { status: 404 });
  const body = await file.arrayBuffer();
  const size = body.byteLength;

  const headers = new Headers({
    "content-type": "video/mp4",
    "accept-ranges": "bytes",
    "cache-control": "public, max-age=86400",
  });
  const range = parseRange(request.headers.get("range"), size);
  if (range === null) {
    headers.set("content-range", `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  if (!range) {
    headers.set("content-length", String(size));
    return new Response(request.method === "HEAD" ? null : body, { headers });
  }
  headers.set("content-range", `bytes ${range.start}-${range.end}/${size}`);
  headers.set("content-length", String(range.end - range.start + 1));
  return new Response(
    request.method === "HEAD" ? null : body.slice(range.start, range.end + 1),
    { status: 206, headers },
  );
}
