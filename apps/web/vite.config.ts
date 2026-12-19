import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss(), cloudflare({ configPath: "../../wrangler.jsonc" })],
  server: {
    // Allow Cloudflare Quick Tunnel hosts during phone playtests.
    allowedHosts: [".trycloudflare.com"],
  },
});
