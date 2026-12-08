import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const root = new URL("..", import.meta.url);
const registry = JSON.parse(
  await readFile(new URL("models/index.json", root), "utf8"),
);

const args = process.argv.slice(2);
const getFlag = (name) => {
  const index = args.indexOf(name);
  return index === -1 ? null : args[index + 1];
};

const targetModel = getFlag("--model");
const outputDir = resolve(getFlag("--output") ?? "output");
const skipPreview = args.includes("--skip-preview");

const entries = targetModel
  ? registry.models.filter((entry) => entry.id === targetModel)
  : registry.models;

if (!entries.length) {
  console.error(`Unknown model id: ${targetModel}`);
  process.exit(1);
}

for (const entry of entries) {
  const source = entry.source ?? "blender-script";
  const script =
    source === "imported-mesh"
      ? (entry.script ?? "blender/cleanup.py")
      : entry.script;

  const scriptArgs = ["--config", entry.config, "--output", outputDir];
  if (source === "imported-mesh") {
    if (!entry.input) {
      console.error(`Model "${entry.id}" (imported-mesh) is missing "input".`);
      process.exit(1);
    }
    scriptArgs.push("--input", entry.input);
  }
  if (skipPreview) scriptArgs.push("--skip-preview");

  const blenderArgs = [
    "--background",
    "--python-exit-code",
    "1",
    "--python",
    script,
    "--",
    ...scriptArgs,
  ];

  console.log(`Building model "${entry.id}" (${source}) via ${script}...`);
  const result = spawnSync("blender", blenderArgs, {
    stdio: "inherit",
    cwd: root.pathname,
  });
  if (result.error) {
    console.error(`Failed to invoke blender: ${result.error.message}`);
    process.exit(1);
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}
