import { readdirSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { collectExtensionTransformKinds, SUPPORTED_VERSIONS } from "../src/conformance.js";
import { makeValidator } from "../src/validator.js";

const here = dirname(fileURLToPath(import.meta.url));
const editor = resolve(here, "..");
const repo = resolve(editor, "..");

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function rel(path) {
  return relative(repo, path);
}

const validate = makeValidator(Object.fromEntries(SUPPORTED_VERSIONS.map(version => [
  version, readJson(resolve(repo, version, "topology-capability-doc.schema.json")),
])));

function check(label, doc, expectedVersion) {
  const { errors } = validate(doc);
  if (expectedVersion && doc?.topologyVersion !== expectedVersion) {
    errors.push(`expected topologyVersion ${expectedVersion}`);
  }
  if (errors.length) {
    process.exitCode = 1;
    for (const error of errors) console.error(`${label}: ${error}`);
    return;
  }
  console.log(`ok ${label}`);
  for (const note of collectExtensionTransformKinds(doc)) console.log(`# note ${label}: ${note}`);
}

if (process.argv.length === 2) {
  for (const version of SUPPORTED_VERSIONS) {
    const examplesDir = resolve(repo, version, "examples");
    const examples = readdirSync(examplesDir).filter(name => name.endsWith(".json")).sort();
    if (!examples.length) throw new Error(`No examples for ${version}`);
    for (const name of examples) {
      const path = resolve(examplesDir, name);
      check(rel(path), readJson(path), version);
    }
  }
} else if (process.argv.length === 4 && process.argv[2] === "--jsonl") {
  const file = process.argv[3];
  const lines = readFileSync(file, "utf8").trim().split(/\r?\n/);
  if (!lines[0]) throw new Error("Empty fragment corpus");
  for (const [i, line] of lines.entries()) check(`${file}:${i + 1}`, JSON.parse(line));
} else {
  throw new Error("Usage: node scripts/conformance.mjs [--jsonl filename]");
}
