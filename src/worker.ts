// The site's Worker entry (wrangler.jsonc "main"): every request goes to Astro, exactly as the
// adapter's default entry does, and the adopt-a-cell donations store is exported alongside so
// Cloudflare can run it as a Durable Object (src/lib/adopt-a-cell/store.ts).
import { handle } from "@astrojs/cloudflare/handler";
import { type Assets, serveVideo } from "./lib/video";

export { AdoptStore } from "./lib/adopt-a-cell/store";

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
