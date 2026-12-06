import { defineConfig } from "vite";
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";

export default defineConfig({
  base: "/model/",
  root: "site",
  plugins: [
    {
      name: "require-packaged-model",
      apply: "build",
      buildStart() {
        const registry = JSON.parse(
          readFileSync(new URL("./models/index.json", import.meta.url), "utf8"),
        );
        const base = new URL("./site/public/models/", import.meta.url);
        if (!existsSync(new URL("catalog.json", base))) {
          this.error(
            "Missing model catalog. Run model:build, model:validate and model:package first.",
          );
        }
        for (const entry of registry.models) {
          const config = JSON.parse(
            readFileSync(new URL(`./${entry.config}`, import.meta.url), "utf8"),
          );
          const tag = `${config.id}-${config.version}`;
          const manifestUrl = new URL(`${config.id}.json`, base);
          if (!existsSync(manifestUrl)) {
            this.error(
              `Missing staged manifest for ${config.id}. Run model:build, model:validate and model:package first.`,
            );
          }
          const manifest = JSON.parse(readFileSync(manifestUrl, "utf8"));
          if (manifest.tag !== tag) {
            this.error(
              `Staged model version for ${config.id} does not match ${entry.config}. Run model:package.`,
            );
          }
          for (const name of [`${tag}.glb`, `${tag}.png`]) {
            const bytes = readFileSync(new URL(name, base));
            if (
              createHash("sha256").update(bytes).digest("hex") !==
              manifest.sha256[name]
            ) {
              this.error(`Staged asset checksum mismatch: ${name}`);
            }
          }
        }
      },
    },
  ],
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks: {
          "three-core": ["three"],
          "three-addons": [
            "three/addons/controls/OrbitControls.js",
            "three/addons/loaders/GLTFLoader.js",
            "three/addons/environments/RoomEnvironment.js",
          ],
        },
      },
    },
  },
});
