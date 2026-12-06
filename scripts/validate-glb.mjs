import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { validateBytes } from "gltf-validator";

const root = new URL("..", import.meta.url);
const registry = JSON.parse(
  await readFile(new URL("models/index.json", root), "utf8"),
);

// Accept --output <dir> and optional --model <id> so validation follows custom
// build folders and multi-asset registries the same way package-model.py does.
const args = process.argv.slice(2);
const getFlag = (name) => {
  const index = args.indexOf(name);
  return index === -1 ? null : args[index + 1];
};

const targetModel = getFlag("--model");
const directory = resolve(
  getFlag("--output") ??
    (args[0] && !args[0].startsWith("--") ? args[0] : "output"),
);

const entries = targetModel
  ? registry.models.filter((entry) => entry.id === targetModel)
  : registry.models;

if (!entries.length) {
  console.error(`Unknown model id: ${targetModel}`);
  process.exit(1);
}

let hasIssues = false;
for (const entry of entries) {
  const config = JSON.parse(
    await readFile(new URL(entry.config, root), "utf8"),
  );
  const tag = `${config.id}-${config.version}`;
  const file = new URL(`file://${resolve(directory, `${tag}.glb`)}`);
  const report = await validateBytes(new Uint8Array(await readFile(file)), {
    uri: file.pathname,
  });
  console.log(`Validating ${file.pathname}`);
  console.log(JSON.stringify(report.issues, null, 2));
  if (report.issues.numErrors || report.issues.numWarnings) {
    hasIssues = true;
  }
}

if (hasIssues) process.exit(1);
