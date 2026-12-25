# v0.3.0 discovery and telemetry candidate

The target is L1 read interoperability. This profile covers topology, capability descriptions and telemetry. A producer may advertise a control offer without granting a consumer authority to execute it. Control ownership, scheduling, acknowledgement and fallback require separate agreement.

## Document compatibility

Use the [schema](topology-capability-doc.schema.json) and the [semantic checker](../editor/src/conformance.js) together. The reference validator selects a local schema by exact `topologyVersion`. It validates 0.2.0 documents with the frozen schema and rejects unsupported versions explicitly. A consumer that reads a compatible subset across minor versions should distinguish that from conformance validation.

The additive change admits `x-<namespace>:<name>` metadata on the document, node, aggregate, capability offer, device type and relationship. Constraints remain closed. Bindings still allow additional protocol parameters and require both `protocol` and `address`. Validation cannot detect every misspelling in an open binding. Unknown extensions may be ignored. Treat them as opaque data. Never use an extension as permission to write or as executable code.

The [worked site](examples/example-site.topology.json) is a merged document with `docVersion` and capability references. The [Hub example](examples/example-hub.topology.json) is a producer fragment. It may include an optional `x-predbat:site` describing the Hub's site aggregation decision. Readers should work when that field is absent. A fragment may omit `docVersion`. Never manufacture one from the schema version.

## PredBat Hub over MQTT

All suffixes below are relative to `predbat/devices/<device-id>`. A consumer should subscribe only to topics it needs, within the authorised device namespace.

| Suffix | Payload | Consumer behaviour |
| --- | --- | --- |
| `topology` | Retained JSON fragment | Replace the previous description. Drop it on a retained deletion, invalid replacement or disconnect. Match by node identity and kind. Ignore removed, tombstoned and stale nodes. |
| `samples` | Non-retained JSON, keyed by node ID and capability | Read finite engineering values in the units declared by that node. Each message can be partial. A missing value is unknown. A zero is a reading. |
| `subscriptions` | Retained sampling preferences | Only the designated manager changes these. Discovery requires no publication. |
| `status` | Existing Hub status Protobuf | This remains the source for PredBat configuration and optimisation in the read-only integration. |

For the [paired sample](telemetry/example-hub.samples.json), look up `INVERTER_01` then `pv.power`. The Hub has already summed its PV inputs into 3,200 W. Use that result directly. If a sum is missing, the editor can calculate it when all inputs are available. Never apply the Modbus transform twice. The pair is a host-generated fixture with synthetic identifiers and values. It cannot verify calibration, sign convention or physical wiring.

The [draft Protobuf artifact](topology-data-plane.proto) is preserved byte for byte from the intent-control work for wire compatibility tests. Compact telemetry requires a matching document instance and capability references. The Hub JSON topics above use names. Do not feed them into that decoder. The draft's command and result messages are outside this milestone.

## Battery and inverter power

An individual power reading needs a measurement point. The optional string
`x-predbat:powerPoint` belongs on the **capability offer** in a 0.3 topology.
It describes the physical meaning of a reading. A receiver must ignore an
unrecognised value for classification and must never infer a measurement point
from a device name, power magnitude or sign alone.

| Value | Meaning | Example |
| --- | --- | --- |
| `battery-dc` | DC power at the battery | Direct GE AIO IR52. Negate signed watts for the Hub's positive-charge convention. |
| `inverter-ac` | Active power on the inverter AC side | An independently identified inverter active-power offer. The GE IR24 diagnostic uses its native output convention. |
| `gateway-total` | Coordinator's total for the AIO group | GE Gateway IR1702, signed watts, positive for charge. Its physical boundary requires independent verification. |
| absent or unknown | Unclassified | Keep the original capability and source identity. |

The binding and the capability define units and polarity. This annotation never
changes a transform, site reducer, route, permission or capability reference.
Keep the existing `battery.power` offers for wire compatibility. Do not treat
a Gateway total as independently measured AC output, add it to its children,
or substitute it for direct DC power. Cross-point differences can include
conversion losses, standby consumption and sampling skew. A fixed adjustment
is inappropriate. Preserve a genuine zero.

The [power comparison example](examples/power-points.topology.json) and its
[separate sample](telemetry/power-points.samples.json) show two observations of
one installation. The fragment does not advertise an additional IR24 read.
A timestamp on a received message does not establish simultaneous acquisition.
Read times, ages, raw registers, online counts and diagnostic validity belong
outside retained topology. A current link does not refresh older measurements.
Withhold aggregate SOC if the live count pair is missing, inconsistent, incomplete
or inconsistent with the described width. This does not invalidate independent
power or grid measurements.

## One offer must describe one complete operation

On a node, repeat a capability only for genuinely distinct access paths. Two writes on the same path that set a window's start and end cannot each advertise a complete schedule. A schedule needs its full `scheduleSpec`. The same issue arises if charging requires two enable registers. Preserve readable data and omit any incomplete control. Retain the old reference numbers for surviving offers. A `controlGroup` associates different capabilities and does not, by itself, describe the steps of one capability.

## Where the standards fit

| Layer | Responsibility |
| --- | --- |
| Inverter or meter to Hub | [SunSpec Modbus](https://sunspec.org/modbus/) defines standard device models and register mappings. A Hub driver can discover the models a device implements, apply its scale factors and expose the corresponding Lattice measurements. Existing vendor maps still serve devices without those models. |
| Hub to application | Lattice describes device identities, relationships, capabilities, units and paths. A consumer can see the same `battery.soc` whether it came from a SunSpec model or a vendor binding. |
| Utility or aggregator to site | [IEEE 2030.5-2023](https://sagroups.ieee.org/scc21/ieee-2030-series-selection/) is the Smart Energy Profile application protocol over IP. A deployment chooses its own profile and edition. For example, [SunSpec CSIP](https://sunspec.org/ieee-2030-5-csip-certification/) describes California Rule 21 requirements based on IEEE 2030.5-2018. |

An integration could accept a utility export limit of 3 kW for one hour. Store its source, site, effective interval, priority, cancellation and expiry. The limit applies at the grid connection. The planner must consider PV and household load before choosing a battery rate. Only the existing authorised writer should apply any resulting plan. Neither an IEEE client nor SunSpec support or certification is implied by passing the Lattice tests.
