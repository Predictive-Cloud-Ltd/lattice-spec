# Lattice

Lattice describes an energy site as a graph. A gateway can describe the devices it sees, a cloud service can contribute a second path to the same inverter, and a consumer can inspect both sources using shared capability names.

**v0.3.0 is a discovery and telemetry candidate.** [v0.2.0](0.2.0/) remains the frozen release. The versioned files here are the source for [lattice-spec.org](https://lattice-spec.org). See the [changelog](CHANGELOG.md) for release status.

## Try a Hub fragment

Open the [Hub demo](https://editor.lattice-spec.org/#example=hub) or run the [editor](editor/README.md) locally. Paste the [example topology](0.3.0/examples/example-hub.topology.json) into the document pane and the [matching samples](0.3.0/telemetry/example-hub.samples.json) into the samples pane. On `INVERTER_01`, the reported PV power is 3,200 W and battery state of charge is 67%. The device identifiers and readings are synthetic. The Hub serializer and telemetry emitter produced the two JSON documents.

## Choose a version

| Version | Document | Examples | Wire format |
| --- | --- | --- | --- |
| [0.3.0 candidate](0.3.0/README.md) | [Schema](0.3.0/topology-capability-doc.schema.json) | [Site](0.3.0/examples/example-site.topology.json), [Hub fragment](0.3.0/examples/example-hub.topology.json) | [Hub JSON](0.3.0/telemetry/example-hub.samples.json), [separate draft Protobuf](0.3.0/topology-data-plane.proto) |
| 0.2.0 frozen | [Schema](0.2.0/topology-capability-doc.schema.json) | [Site](0.2.0/examples/example-site.topology.json) | [Protobuf](0.2.0/topology-data-plane.proto) |

The validator selects a local schema by exact `topologyVersion` and checks references and semantics. A fragment may describe controls. Its presence grants no authority to operate hardware.

## Implement and contribute

- Read the [implementation guide](IMPLEMENTING.md), [Hub profile and standards mapping](0.3.0/README.md) and [design drafts](spec/).
- Run the [editor and tests](editor/README.md) against the shared [conformance cases](conformance/).
- See [governance](GOVERNANCE.md), [contribution rules](CONTRIBUTING.md) and the [code of conduct](CODE_OF_CONDUCT.md).

Lattice is incubated within [PredBat](https://predbat.com). The name is provisional. The project intends to move to a neutral foundation as adoption grows. Specification text is CC BY 4.0. Schema, Protobuf, examples and reference code are Apache 2.0. See the [licence](LICENSE.md).
