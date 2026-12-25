/*
 * Taking one change back out of whatever has become of the data since. Everything here is plain data,
 * the kind that survives a trip through JSON.
 */

type Plain = Record<string, unknown>;

const isPlain = (value: unknown): value is Plain =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Compares by content, because data that has been through storage is never the same object again. */
export function isSame(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => isSame(item, b[index]));
  }
  if (!isPlain(a) || !isPlain(b)) return false;
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => Object.hasOwn(b, key) && isSame(a[key], b[key]))
  );
}

/**
 * `before` and `after` are the two sides of one change, `now` is what is there today. Whatever the change
 * touched goes back to how it was. Whatever it left alone stays as it is now, and so does anything
 * that somebody has changed again in the meantime.
 */
export function revert<Value>(before: Value, after: Value, now: Value): Value {
  if (isSame(before, after)) return now;
  if (isSame(now, after)) return before;
  if (Array.isArray(before) && Array.isArray(after) && Array.isArray(now)) {
    return revertList(before, after, now) as Value;
  }
  if (isPlain(before) && isPlain(after) && isPlain(now)) {
    return revertRecord(before, after, now) as Value;
  }
  return now;
}

/** What a record holds under a key, told apart from holding nothing there at all. */
const heldBy = (record: Plain, key: string) =>
  Object.hasOwn(record, key) ? { value: record[key] } : null;

function revertRecord(before: Plain, after: Plain, now: Plain): Plain {
  const reverted = new Map(Object.entries(now));
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const was = heldBy(before, key);
    const became = heldBy(after, key);
    const is = heldBy(now, key);
    if (!is) {
      // The change took it away and nobody has put anything in its place.
      if (was && !became) reverted.set(key, was.value);
    } else if (was && became) {
      reverted.set(key, revert(was.value, became.value, is.value));
    } else if (became) {
      // The change brought it in. What others have added to it since stays.
      const nothing = emptyLike(became.value);
      const rest = revert(nothing, became.value, is.value);
      if (isSame(rest, nothing)) reverted.delete(key);
      else reverted.set(key, rest);
    }
  }
  return Object.fromEntries(reverted);
}

const emptyLike = (value: unknown): unknown =>
  Array.isArray(value) ? [] : isPlain(value) ? {} : undefined;

function revertList(before: unknown[], after: unknown[], now: unknown[]): unknown[] {
  // A list that only ever changes in place, such as the days of a week, is seven values side by side.
  if (before.length === after.length && after.length === now.length) {
    return now.map((item, index) => revert(before[index], after[index], item));
  }
  const countIn = (list: unknown[], item: unknown) =>
    list.filter((one) => isSame(one, item)).length;

  const result = [...now];
  for (const item of leftOver(after, before)) {
    const index = result.findLastIndex((one) => isSame(one, item));
    if (index >= 0) result.splice(index, 1);
  }
  for (const item of leftOver(before, after)) {
    if (countIn(result, item) >= countIn(before, item)) continue;
    // Back to its old place, right after the nearest neighbour that is still there.
    const earlier = before.slice(0, before.indexOf(item));
    const place = result.findLastIndex((one) => earlier.some((other) => isSame(one, other)));
    result.splice(place + 1, 0, item);
  }
  return result;
}

/** What is in `list` and not in `other`, counting copies. */
function leftOver(list: readonly unknown[], other: readonly unknown[]): unknown[] {
  const rest = [...other];
  return list.filter((item) => {
    const index = rest.findIndex((one) => isSame(one, item));
    if (index < 0) return true;
    rest.splice(index, 1);
    return false;
  });
}
