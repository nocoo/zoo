import { defineConfig } from "cf/config";

export default defineConfig({
  accountId: "d51a8fde361e4be31db17d8c56737c1f",
  worker: {
    name: "zoo",
    compatibilityDate: "2026-10-09",
    workersDev: false,
    previewUrls: false,
    assets: {
      notFoundHandling: "single-page-application",
    },
    domains: ["zoo.hexly.ai"],
  },
});
