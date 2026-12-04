// Entry for PR previews (wrangler.jsonc env "preview", a separate tbre-website-preview Worker).
// Cloudflare doesn't make preview URLs for a Worker that has a Durable Object, so previews leave
// out the adopt-a-cell store: its page shows zero cells and the API answers "Not configured".
import { handle } from "@astrojs/cloudflare/handler";
import { type Assets, serveVideo } from "./lib/video";

// Car videos under /video/ are answered here first, so Safari can play them (see lib/video.ts).
export default {
  async fetch(...args: Parameters<typeof handle>) {
    const [request, env] = args;
    return (
      (await serveVideo(request, (env as { ASSETS: Assets }).ASSETS)) ??
      handle(...args)
    );
  },
};
