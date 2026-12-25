/**
 * How the other side checks a signature. These are whole programs' worth of
 * care in a few lines, so they are run against real signatures in
 * tests/api/console.test.ts. docs/api.md shows the same text.
 */

const NODE = `import { createHmac, timingSafeEqual } from "node:crypto";

// body has to be the text exactly as it arrived, before any JSON parsing.
export function isFromOrderDesk(header, body, secret) {
  const [, t, v1] = header?.match(/^t=(\\d+),v1=([0-9a-f]{64})/) ?? [];
  if (!t || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const hmac = createHmac("sha256", secret).update(\`\${t}.\${body}\`);
  return timingSafeEqual(Buffer.from(v1, "hex"), hmac.digest());
}`;

const PYTHON = `import hashlib, hmac, re, time

# body has to be the bytes exactly as they arrived, before any JSON parsing.
def is_from_orderdesk(header: str, body: bytes, secret: str) -> bool:
    part = re.match(r"t=(\\d+),v1=([0-9a-f]{64})", header)
    if not part or abs(time.time() - int(part[1])) > 300:
        return False
    signed = part[1].encode() + b"." + body
    wanted = hmac.new(secret.encode(), signed, hashlib.sha256).hexdigest()
    return hmac.compare_digest(wanted, part[2])`;

const PHP = `// $body has to be the text exactly as it arrived: file_get_contents('php://input')
function is_from_orderdesk(string $header, string $body, string $secret): bool
{
    if (!preg_match('/^t=(\\d+),v1=([0-9a-f]{64})/', $header, $part)) return false;
    $wanted = hash_hmac('sha256', "{$part[1]}.{$body}", $secret);
    return abs(time() - (int) $part[1]) < 300 && hash_equals($wanted, $part[2]);
}`;

export const SNIPPETS = [
  { id: "node", label: "Node.js", code: NODE },
  { id: "python", label: "Python", code: PYTHON },
  { id: "php", label: "PHP", code: PHP },
] as const;

export type SnippetId = (typeof SNIPPETS)[number]["id"];

/** Known numbers to try a program with. The page adds the signature that has to come out. */
export const SPECIMEN = {
  secret: "made-up-secret-for-testing-only",
  timestamp: 1768225320,
  body: '{"event":"quote.released"}',
};
