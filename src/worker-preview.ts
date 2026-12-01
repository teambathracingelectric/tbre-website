// Entry for PR previews (wrangler.jsonc env "preview", a separate tbre-website-preview Worker).
// Cloudflare doesn't make preview URLs for a Worker that has a Durable Object, so previews leave
// out the adopt-a-cell store: its page shows zero cells and the API answers "Not configured".
import { handle } from "@astrojs/cloudflare/handler";

export default { fetch: handle };
