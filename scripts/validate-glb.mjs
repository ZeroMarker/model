import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { validateBytes } from "gltf-validator";

const config = JSON.parse(
  await readFile(new URL("../models/apple.json", import.meta.url)),
);

// Accept --output <dir> so validation can follow a build into a custom folder,
// the same way scripts/package-model.py does.
const args = process.argv.slice(2);
const flag = args.indexOf("--output");
const directory = resolve(flag === -1 ? args[0] ?? "output" : args[flag + 1]);

const file = new URL(
  `file://${resolve(directory, `apple-${config.version}.glb`)}`,
);
const report = await validateBytes(new Uint8Array(await readFile(file)), {
  uri: file.pathname,
});
console.log(`Validating ${file.pathname}`);
console.log(JSON.stringify(report.issues, null, 2));
if (report.issues.numErrors || report.issues.numWarnings) process.exit(1);
