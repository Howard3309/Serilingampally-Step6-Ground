// In the optional file:// build these URLs are inlined at build time.
export function asset(path: string): string {
  return (
    (globalThis as typeof globalThis & { towerAssets?: Record<string, string> }).towerAssets?.[path] ?? path
  );
}
