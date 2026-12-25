import { signupInput, signupStore, waitFor } from "@/lib/waitlist";

/** An address and a few short words. Anything bigger isn't a sign-up. */
const MAX_BYTES = 2048;

const no = (status: number, error: string, headers?: HeadersInit) => Response.json({ ok: false, error }, { status, headers });

/** Reads the body, giving up as soon as it goes over the limit. Null means too big. */
async function readCapped(request: Request): Promise<string | null> {
  if (Number(request.headers.get("content-length")) > MAX_BYTES) return null;
  if (!request.body) return "";
  const reader = request.body.pipeThrough(new TextDecoderStream()).getReader();
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text;
    text += value;
    if (new Blob([text]).size > MAX_BYTES) {
      await reader.cancel();
      return null;
    }
  }
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const type = request.headers.get("content-type") ?? "";
  if (!/^application\/json\b/i.test(type)) return no(415, "Send JSON, like { \"email\": \"you@example.com\" }.");

  const client = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  const wait = waitFor(client);
  if (wait) return no(429, "That’s a lot of tries. Give it a few minutes.", { "retry-after": String(wait) });

  const text = await readCapped(request);
  if (text === null) return no(413, "That’s too much text for a sign-up.");

  const input = signupInput.safeParse(parse(text));
  if (!input.success) return no(400, "That doesn’t look like an email address.");

  const { website, ...signup } = input.data;
  const store = signupStore();
  // A filled-in trap gets the same quiet answer as a site with no list, and it's true: nothing was stored.
  if (website || !store) return Response.json({ ok: true, stored: false });

  try {
    await store.add({ ...signup, at: new Date().toISOString() });
  } catch (error) {
    // The reason, never the address.
    console.error("Waitlist:", error instanceof Error ? error.message : "could not store a sign-up");
    return no(503, "The list isn’t answering, so nothing was saved. Try again in a minute.");
  }
  // The same answer whether or not the address was already there.
  return Response.json({ ok: true, stored: true });
}
