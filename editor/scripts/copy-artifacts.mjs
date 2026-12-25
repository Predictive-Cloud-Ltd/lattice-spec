// Bundle versioned schemas locally. Never resolve a document-supplied URL.
import { mkdirSync, copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { SPEC_VERSION, SUPPORTED_VERSIONS } from "../src/conformance.js";

const here = dirname(fileURLToPath(import.meta.url));
const editor = resolve(here, "..");
const repo = resolve(editor, "..");
const out = resolve(editor, "src/generated");
mkdirSync(out, { recursive: true });

const schemas = Object.fromEntries(SUPPORTED_VERSIONS.map(version => [
  version, JSON.parse(readFileSync(resolve(repo, version, "topology-capability-doc.schema.json"), "utf8")),
]));
writeFileSync(resolve(out, "schemas.json"), JSON.stringify(schemas));
copyFileSync(resolve(repo, SPEC_VERSION, "examples/example-site.topology.json"), resolve(out, "example.json"));
for (const name of ["example-hub", "power-points"]) {
  for (const [dir, suffix] of [["examples", "topology"], ["telemetry", "samples"]]) {
    const file = name + "." + suffix + ".json";
    copyFileSync(resolve(repo, SPEC_VERSION, dir, file), resolve(out, file));
  }
}
