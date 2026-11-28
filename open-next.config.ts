import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Every route renders per request (CSP nonces and sessions), so no incremental cache is needed.
export default defineCloudflareConfig();
