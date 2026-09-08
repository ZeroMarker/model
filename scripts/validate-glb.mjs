import { readFile } from "node:fs/promises";
import { validateBytes } from "gltf-validator";
const config = JSON.parse(
  await readFile(new URL("../models/apple.json", import.meta.url)),
);
const file = new URL(`../output/apple-${config.version}.glb`, import.meta.url);
const report = await validateBytes(new Uint8Array(await readFile(file)), {
  uri: file.pathname,
});
console.log(JSON.stringify(report.issues, null, 2));
if (report.issues.numErrors || report.issues.numWarnings) process.exit(1);
