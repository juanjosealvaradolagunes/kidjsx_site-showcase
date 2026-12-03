import { defineWorkersConfig } from "@cloudflare/vitest-pool-workers/config";

export default defineWorkersConfig({
    test: {
        poolOptions: {
            workers: {
                wrangler: { configPath: "./wrangler.jsonc" },
                miniflare: { bindings: {
                    SITE_ALLOWLIST: "demo,testsite",
                    ALLOWED_ORIGINS: "https://example.test,http://127.0.0.1:8787"
                } }
            }
        }
    }
});
