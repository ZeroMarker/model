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
        const config = JSON.parse(
          readFileSync(new URL("./models/apple.json", import.meta.url)),
        );
        const tag = `apple-${config.version}`;
        const base = new URL("./site/public/models/", import.meta.url);
        if (!existsSync(new URL("apple.json", base)))
          this.error(
            "Missing model assets. Run model:build, model:validate and model:package first.",
          );
        const manifest = JSON.parse(readFileSync(new URL("apple.json", base)));
        if (manifest.tag !== tag)
          this.error(
            "Staged model version does not match models/apple.json. Run model:package.",
          );
        for (const name of [`${tag}.glb`, `${tag}.png`]) {
          const bytes = readFileSync(new URL(name, base));
          if (
            createHash("sha256").update(bytes).digest("hex") !==
            manifest.sha256[name]
          )
            this.error(`Staged asset checksum mismatch: ${name}`);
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
