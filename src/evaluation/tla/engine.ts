/**
 * Typed view of the vendored TLA+ interpreter (Spectacle, public/tla/spectacle.js)
 * and of web-tree-sitter (public/tla/tree-sitter.js). Both are classic browser
 * scripts; loadEngine() wires them together in a worker or in Node (tests).
 */

/** The parts of a tree-sitter node used here. */
export interface SyntaxNode {
  type: string;
  text: string;
  startPosition: { row: number; column: number };
  endPosition: { row: number; column: number };
  children: SyntaxNode[];
  isMissing(): boolean;
  hasError(): boolean;
}

export interface TreeSitterParser {
  parse(text: string): { rootNode: SyntaxNode };
  setLanguage(language: unknown): void;
}

export interface TreeSitterModule {
  init(options?: { locateFile?: (name: string) => string }): Promise<void>;
  new (): TreeSitterParser;
  Language: { load(source: string | Uint8Array): Promise<unknown> };
}

export interface TlaValue {
  getVal(): unknown;
  toString(): string;
}

export interface TlaState {
  stateVars: Record<string, TlaValue>;
  fingerprint(): string;
  deprimeVars(): TlaState;
}

export interface ParsedSpec {
  var_decls: Record<string, unknown>;
  const_decls: Record<string, unknown>;
  op_defs: Record<string, { name: string }>;
}

export interface TlaSpecInstance {
  spec_obj: ParsedSpec;
  globalDefTable: unknown;
  parse(): Promise<unknown>;
}

export interface SpectacleApi {
  TLASpec: new (text: string, path: string) => TlaSpecInstance;
  TlaInterpreter: new () => {
    computeInitStates(treeObjs: ParsedSpec, constvals: object, includeFullCtx: boolean, spec: TlaSpecInstance): TlaState[];
    computeNextStates(
      treeObjs: ParsedSpec,
      constvals: object,
      states: TlaState[],
      action: undefined,
      spec: TlaSpecInstance,
    ): { state: TlaState }[];
  };
  Context: new (val: null, state: TlaState, defns: unknown, quantBounds: object, constvals: object) => {
    defns_curr_context: string[];
    setGlobalDefTable(t: unknown): void;
    setSpecObj(s: TlaSpecInstance): void;
  };
  TLAState: new (vars: Record<string, TlaValue>) => TlaState;
  evalExprStrInContext(ctx: unknown, expr: string): TlaValue;
  setParser(p: TreeSitterParser): void;
  lastEvalNode(): SyntaxNode | null;
  STANDARD_MODULES: string[];
}

export interface TlaEngine {
  spectacle: SpectacleApi;
  parser: TreeSitterParser;
}

export interface EngineSources {
  TreeSitter: TreeSitterModule;
  /** Options for TreeSitter.init (where to find tree-sitter.wasm). */
  initOptions?: { locateFile?: (name: string) => string };
  /** URL (browser) or bytes (Node) of tree-sitter-tlaplus.wasm. */
  language: string | Uint8Array;
  /** Source of public/tla/spectacle.js, evaluated as a classic script. */
  spectacleSource: string;
}

export async function loadEngine(src: EngineSources): Promise<TlaEngine> {
  await src.TreeSitter.init(src.initOptions);
  const parser = new src.TreeSitter();
  parser.setLanguage(await src.TreeSitter.Language.load(src.language));
  // Indirect eval runs the script in global scope and in sloppy mode, as the
  // upstream code expects; it defines the global `Spectacle`.
  const spectacle = (0, eval)(`${src.spectacleSource}\n;Spectacle`) as SpectacleApi;
  spectacle.setParser(parser);
  return { spectacle, parser };
}
