export const SPEC_VERSION: "0.3.0";
export const SUPPORTED_VERSIONS: readonly ["0.2.0", typeof SPEC_VERSION];

export type SemanticOptions = {
  label?: string;
  requireDataPlane?: boolean;
};

export function checkSemanticInvariants(doc: unknown, options?: SemanticOptions): string[];
