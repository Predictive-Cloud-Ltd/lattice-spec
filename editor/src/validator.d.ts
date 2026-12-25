export type ValidateResult = {
  ok: boolean;
  errors: string[];
  schemaErrors: string[];
  conformanceErrors: string[];
};
export function makeValidator(schemas: Record<string, object>): (obj: unknown) => ValidateResult;
