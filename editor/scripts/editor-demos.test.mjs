import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makeValidator } from "../src/validator.js";
import { SPEC_VERSION, SUPPORTED_VERSIONS } from "../src/conformance.js";
import { discover } from "./.gen/discover-engine.js";
import { mergeFragments } from "./.gen/merge-engine.js";

const read = path => JSON.parse(readFileSync(new URL("../../" + path, import.meta.url), "utf8"));
const validate = makeValidator(Object.fromEntries(SUPPORTED_VERSIONS.map(v =>
  [v, read(v + "/topology-capability-doc.schema.json")])));

test("discovery and the merge preview generate conforming fragments and sites", () => {
  const { fragment } = discover(["GW-1", "INV-1", "EVSE-1", "MTR-1"].map(serial => ({ serial })));
  assert.equal(fragment.topologyVersion, SPEC_VERSION);
  assert.equal(fragment.nodes.length, 4);
  assert.deepEqual(validate(fragment).errors, []);
  const cloud = {
    ...fragment, producer: { name: "Cloud", provider: "cloud" }, relationships: [],
    nodes: [{ id: "INV-1", kind: "inverter", accessPaths: [{ id: "cloud", provider: "cloud" }] }],
  };
  const { doc, merges } = mergeFragments([fragment, cloud]);
  assert.deepEqual(validate(doc).errors, []);
  assert.equal(merges.find(m => m.id === "INV-1").multi, true);
});

test("a real serializer fragment can be merged into a site with references", () => {
  const fragment = read(SPEC_VERSION + "/examples/example-hub.topology.json");
  assert.ok(fragment["x-predbat:site"]);
  const { doc } = mergeFragments([fragment]);
  assert.deepEqual(validate(doc).errors, []);
});

test("Hub telemetry carries the derived PV value even when its input registers are absent", async () => {
  const { evalNodeCapability } = await import("./.gen/graph/eval.js");
  const fragment = read(SPEC_VERSION + "/examples/example-hub.topology.json");
  const samples = read(SPEC_VERSION + "/telemetry/example-hub.samples.json");
  const inverter = fragment.nodes.find(n => n.id === "INVERTER_01");
  const values = samples[inverter.id];
  assert.equal(evalNodeCapability(inverter, "pv.power", values), 3200);
  assert.equal(evalNodeCapability(inverter, "battery.soc", values), 67);
  assert.equal(evalNodeCapability(inverter, "pv.power", { "pv.power": 0 }), 0);
  assert.equal(evalNodeCapability(inverter, "pv.power", { "pv.power": "3200" }), undefined);
  const inputs = { "x-givenergy:pv1_power": 42, "x-givenergy:pv2_power": 58 };
  assert.equal(evalNodeCapability(inverter, "pv.power", inputs), 100);
  assert.equal(evalNodeCapability(inverter, "pv.power", { ...inputs, "pv.power": 75 }), 75);
});

test("the power demo labels both measurement points and keeps sample values independent", async () => {
  const { buildNodeDetail } = await import("./.gen/graph/inspector-model.js");
  const doc = read(SPEC_VERSION + "/examples/power-points.topology.json");
  const samples = read(SPEC_VERSION + "/telemetry/power-points.samples.json");
  for (const [id, point, expected] of [["CH_ONE", "battery-dc", "-1930"], ["GW_TEST", "gateway-total", "-1810"]]) {
    const node = doc.nodes.find(n => n.id === id);
    const cap = buildNodeDetail(node, samples[id]).caps.find(c => c.capability === "battery.power");
    assert.ok(cap.detail.startsWith(point + " · "));
    assert.equal(cap.value, expected);
  }
});

test("an older high-authority producer cannot downgrade a merged 0.3 site", () => {
  const hub = read("0.3.0/examples/example-hub.topology.json");
  const old = {
    topologyVersion: "0.2.0", scope: "fragment",
    producer: { name: "Local", provider: "local", authority: 100 },
    nodes: [{ id: "meter", kind: "meter" }],
  };
  for (const pair of [[old, hub], [hub, old]]) {
    const { doc } = mergeFragments(pair);
    assert.equal(doc.topologyVersion, "0.3.0");
    assert.deepEqual(validate(doc).errors, []);
    const inv = doc.nodes.find(n => n.id === "INVERTER_01");
    assert.equal(inv.capabilities.find(o => o.capability === "battery.power")["x-predbat:powerPoint"], "battery-dc");
  }
  assert.equal(mergeFragments([old]).doc.topologyVersion, "0.2.0");
});
