import { resolve } from "path";

import { defineConfig } from "vite";

const resolvePage = (page) => resolve(__dirname, `${page}.html`);

export default defineConfig({
  appType: "mpa",
  server: {
    host: "localhost",
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: "localhost",
    port: 4173,
    strictPort: true,
  },
  build: {
    rollupOptions: {
      input: {
        index: resolvePage("index"),
        login: resolvePage("login"),
        signup: resolvePage("signup"),
        dashboard: resolvePage("dashboard"),
        "forgot-password": resolvePage("forgot-password"),
        "reset-password": resolvePage("reset-password"),
        "verify-email": resolvePage("verify-email"),
        "verify-code": resolvePage("verify-code"),
      },
    },
  },
});
