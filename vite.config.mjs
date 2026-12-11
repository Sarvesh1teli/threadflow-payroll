import fs from "node:fs";
import { createHash } from "node:crypto";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [
    react(),
    {
      name: "payroll-pwa-version",
      closeBundle() {
        const html = fs.readFileSync("dist/index.html");
        const version = createHash("sha256")
          .update(html)
          .digest("hex")
          .slice(0, 16);
        const worker = fs.readFileSync("dist/sw.js", "utf8");
        fs.writeFileSync("dist/sw.js", worker.replaceAll("__BUILD__", version));
      },
    },
  ],
  server: {
    port: 4022,
    strictPort: true,
    proxy: { "/api": "http://127.0.0.1:8012" },
  },
});
