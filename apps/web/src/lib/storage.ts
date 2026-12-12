// localStorage that never throws (private mode, blocked storage) and falls back to memory.
const memory = new Map<string, string>();
// Keys whose last write didn't reach localStorage (full, or writes blocked while reads work):
// read them from memory, or the stored copy would quietly undo what this page just saved.
const unsaved = new Set<string>();

export function readStorage(key: string): string | null {
  if (unsaved.has(key)) return memory.get(key) ?? null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return memory.get(key) ?? null;
  }
}

export function writeStorage(key: string, value: string): void {
  memory.set(key, value);
  try {
    window.localStorage.setItem(key, value);
    unsaved.delete(key);
  } catch {
    // Memory fallback only.
    unsaved.add(key);
  }
}

export function removeStorage(key: string): void {
  memory.delete(key);
  try {
    window.localStorage.removeItem(key);
    unsaved.delete(key);
  } catch {
    // Read it from memory (now empty) so a stored copy doesn't come back.
    unsaved.add(key);
  }
}

export function readJson<T>(key: string): T | null {
  const raw = readStorage(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function writeJson(key: string, value: unknown): void {
  writeStorage(key, JSON.stringify(value));
}
