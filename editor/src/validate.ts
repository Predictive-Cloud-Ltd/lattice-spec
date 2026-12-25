import schemas from "./generated/schemas.json";
import { makeValidator } from "./validator.js";
export type { ValidateResult } from "./validator.js";

export const validateDoc = makeValidator(schemas);
