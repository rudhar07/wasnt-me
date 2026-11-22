// Minimal ambient declarations for the runtimes the engine targets (Workers, Node, browsers).
// Only included by the engine's own tsconfig so it never clashes with DOM typings elsewhere.
declare var crypto: { getRandomValues<T extends ArrayBufferView>(array: T): T };
