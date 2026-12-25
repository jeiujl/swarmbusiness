/**
 * Where the app is published. Link previews need the whole address of their picture. Vercel says it by
 * itself. Anywhere else, set `RINGBACK_PUBLIC_URL` before the build.
 */
export function siteUrl(env: Readonly<Record<string, string | undefined>> = process.env): URL {
  const vercel = env.VERCEL_PROJECT_PRODUCTION_URL;
  const candidates = [env.RINGBACK_PUBLIC_URL, vercel && `https://${vercel}`];
  const found = candidates.find((url) => url && URL.canParse(url) && /^https?:/.test(url));
  return new URL(found ?? "http://localhost:3000");
}
