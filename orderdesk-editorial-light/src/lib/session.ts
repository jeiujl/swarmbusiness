let startedAt: Date | null = null;

/**
 * The moment this browser session started. Seed requests are dated relative to
 * it, so everything on screen agrees about what "yesterday" is.
 *
 * Browser only. Server HTML must not contain a date that hydration would then
 * contradict; components get this through useNow, which is null until then.
 */
export const sessionStart = (): Date => (startedAt ??= new Date());
