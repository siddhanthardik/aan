
import fs from "node:fs";
import node from "@astrojs/node";
import react from "@astrojs/react";
import { defineConfig } from "astro/config";
import emdash, { local } from "emdash/astro";
import { sqlite } from "emdash/db";
import {
  passwordAuth,
  passwordPlugin,
} from "emdash-admin-login-classic";

const envFile = new URL("./.env", import.meta.url);
if (fs.existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

export default defineConfig({
  output: "server",

  adapter: node({
    mode: "standalone",
  }),

  image: {
    layout: "constrained",
    responsiveStyles: true,
  },

  integrations: [
    react(),

    emdash({
      siteUrl: process.env.EMDASH_SITE_URL || "http://localhost:4321",

      authProviders: [
        passwordAuth(),
      ],

      plugins: [
        passwordPlugin(),
      ],

      database: sqlite({
        url: process.env.EMDASH_DB_URL || "file:./data.db",
      }),

      storage: local({
        directory: process.env.EMDASH_UPLOADS_DIR || "./uploads",
        baseUrl: "/_emdash/api/media/file",
      }),
    }),
  ],

  devToolbar: {
    enabled: false,
  },
});
