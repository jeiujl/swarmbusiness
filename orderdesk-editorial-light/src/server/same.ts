/** The same whatever order the keys were written in. */
const canonical = (value: unknown): string =>
  JSON.stringify(value, (_key, inner: unknown) =>
    typeof inner === "object" && inner !== null && !Array.isArray(inner)
      ? Object.fromEntries(Object.entries(inner).sort(([a], [b]) => (a < b ? -1 : 1)))
      : inner,
  );

/** Two values that would be written as the same JSON. */
export const same = (a: unknown, b: unknown): boolean => canonical(a) === canonical(b);
