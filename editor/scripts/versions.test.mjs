import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makeValidator } from "../src/validator.js";
import { SPEC_VERSION, SUPPORTED_VERSIONS } from "../src/conformance.js";

const schemaFor = version => JSON.parse(readFileSync(new URL(
  `../../${version}/topology-capability-doc.schema.json`, import.meta.url), "utf8"));
const validate = makeValidator(Object.fromEntries(SUPPORTED_VERSIONS.map(v => [v, schemaFor(v)])));
const fragment = (version = SPEC_VERSION) => ({
  topologyVersion: version,
  scope: "fragment",
  producer: { name: "test", provider: "test" },
  nodes: [{ id: "inverter-1", kind: "inverter" }],
});

test("dispatch on the exact document version, independently of a supplied schema URL", () => {
  for (const version of ["0.2.0", "0.3.0"]) assert.equal(validate(fragment(version)).ok, true);
  for (const version of ["0.4.0", "0.3", null, ["0.3.0"], "__proto__"]) {
    assert.match(validate(fragment(version)).schemaErrors[0], /topologyVersion/);
  }
  assert.equal(validate(null).ok, false);
  assert.equal(validate({ ...fragment("0.2.0"), $schema: schemaFor("0.3.0").$id, "x-test:site": {} }).ok, false);
});

test("v0.3 permits namespaced metadata, while invalid keys and undeclared fields still fail", () => {
  const doc = fragment();
  doc["x-test:site"] = { method: "coordinator" };
  doc.nodes[0]["x-test:model"] = { id: 1 };
  assert.deepEqual(validate(doc).errors, []);
  for (const typo of ["site", "x-:site", "x-test:", "x-site", "capabilites"]) {
    assert.equal(validate({ ...doc, [typo]: {} }).ok, false);
  }
  const offer = { capability: "battery.soc", read: { protocol: "modbus", op: "read_input", address: 42, "x-test:slot": 1 } };
  doc.nodes[0].capabilities = [offer];
  assert.deepEqual(validate(doc).errors, []);
  offer.constraints = { min: 0 };
  assert.deepEqual(validate(doc).errors, []);
  offer.constraints["x-test:max"] = 100;
  assert.ok(validate(doc).schemaErrors.some(e => e.includes("/constraints") && e.includes("x-test:max")));
  delete offer.constraints;
  delete offer.read.address;
  assert.ok(validate(doc).schemaErrors.some(e => e.includes("/read") && e.includes("address")));
});

test("an extension cannot hide duplicate offers or an incomplete schedule", () => {
  const doc = fragment();
  doc["x-test:site"] = { method: "coordinator" };
  const n = doc.nodes[0];
  n.accessPaths = [{ id: "local", provider: "test" }];
  const offer = { capability: "battery.charge_slot", accessPath: "local", shape: "schedule", tier: 1,
    control: { protocol: "modbus", op: "write_single", address: 1 } };
  n.capabilities = [offer, { ...offer, control: { ...offer.control, address: 2 } }];
  const result = validate(doc);
  assert.deepEqual(result.schemaErrors, []);
  assert.match(result.conformanceErrors.join("\n"), /repeats capability/);
  assert.match(result.conformanceErrors.join("\n"), /no scheduleSpec/);
});
