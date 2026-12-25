import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { SUPPORTED_VERSIONS, checkSemanticInvariants } from "./conformance.js";

// One version dispatcher for the editor, example checks and producer fixtures.
export function makeValidator(schemas) {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  const versions = new Map(SUPPORTED_VERSIONS.map(v => [v, ajv.compile(schemas[v])]));
  return function validateDoc(obj) {
    const validate = versions.get(obj?.topologyVersion);
    const schemaErrors = [];
    if (!validate) {
      schemaErrors.push(`/topologyVersion must be ${SUPPORTED_VERSIONS.join(" or ")}`);
    } else if (!validate(obj)) {
      for (const e of validate.errors ?? []) {
        schemaErrors.push(`${e.instancePath || "(root)"} ${e.message ?? "invalid"}${e.params.additionalProperty ? " (" + e.params.additionalProperty + ")" : ""}`);
      }
    }
    const conformanceErrors = schemaErrors.length ? [] : checkSemanticInvariants(obj);
    const errors = [...schemaErrors, ...conformanceErrors];
    return { ok: errors.length === 0, errors, schemaErrors, conformanceErrors };
  };
}
