import assert from "node:assert/strict";
import { test } from "node:test";
import { parseRange, serveVideo, videoUrl } from "./video.ts";

test("videoUrl routes MP4 files in public/ through /video", () => {
  assert.equal(
    videoUrl("/cars/2023/action.mp4"),
    "/video/cars/2023/action.mp4",
  );
  assert.equal(videoUrl("https://youtu.be/x"), "https://youtu.be/x");
});

test("parseRange", () => {
  assert.equal(parseRange(null, 100), undefined);
  assert.deepEqual(parseRange("bytes=0-1", 100), { start: 0, end: 1 });
  assert.deepEqual(parseRange("bytes=10-", 100), { start: 10, end: 99 });
  assert.deepEqual(parseRange("bytes=-20", 100), { start: 80, end: 99 });
  assert.deepEqual(parseRange("bytes=90-500", 100), { start: 90, end: 99 });
  assert.equal(parseRange("bytes=100-", 100), null);
  assert.equal(parseRange("bytes=5-2", 100), null);
});

const bytes = new Uint8Array(Array.from({ length: 100 }, (_, i) => i));
const assets = {
  async fetch(request: Request) {
    return new URL(request.url).pathname === "/cars/2023/action.mp4"
      ? new Response(bytes)
      : new Response("missing", { status: 404 });
  },
};
const get = (path: string, range?: string) =>
  new Request(
    `https://example.com${path}`,
    range ? { headers: { range } } : {},
  );

test("serveVideo answers a range with 206 and just those bytes", async () => {
  const res = await serveVideo(
    get("/video/cars/2023/action.mp4", "bytes=0-1"),
    assets,
  );
  assert.equal(res?.status, 206);
  assert.equal(res?.headers.get("content-range"), "bytes 0-1/100");
  assert.deepEqual(
    [...new Uint8Array((await res?.arrayBuffer()) ?? [])],
    [0, 1],
  );
});

test("serveVideo sends the whole file without a range, 416 for a bad one, 404 if missing", async () => {
  const whole = await serveVideo(get("/video/cars/2023/action.mp4"), assets);
  assert.equal(whole?.status, 200);
  assert.equal(whole?.headers.get("accept-ranges"), "bytes");
  assert.equal((await whole?.arrayBuffer())?.byteLength, 100);
  const bad = await serveVideo(
    get("/video/cars/2023/action.mp4", "bytes=200-"),
    assets,
  );
  assert.equal(bad?.status, 416);
  const missing = await serveVideo(get("/video/cars/2099/action.mp4"), assets);
  assert.equal(missing?.status, 404);
});

test("serveVideo leaves other paths to Astro", async () => {
  assert.equal(await serveVideo(get("/cars/"), assets), null);
});
