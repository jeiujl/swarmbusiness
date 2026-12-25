import { createServer, type IncomingHttpHeaders } from "node:http";
import type { AddressInfo } from "node:net";

/** Another service, played by this process. The tests never talk to the real ones. */

export interface Heard {
  method: string;
  path: string;
  headers: IncomingHttpHeaders;
  body: string;
}

export interface Said {
  status?: number;
  headers?: Record<string, string>;
  /** Text and bytes go out as they are, anything else as JSON. */
  body?: unknown;
  /** Hang up without an answer. */
  hangUp?: boolean;
}

export interface Stub {
  url: string;
  /** Every request so far, the first one first. */
  heard: Heard[];
  /** What to say from now on. */
  say: (answer: (heard: Heard) => Said | Promise<Said>) => void;
  close: () => Promise<void>;
}

export async function startStub(): Promise<Stub> {
  const heard: Heard[] = [];
  let answer: (request: Heard) => Said | Promise<Said> = () => ({ status: 404 });

  const server = createServer(async (request, response) => {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(chunk as Buffer);
    const { method = "", url = "", headers } = request;
    const one = { method, path: url, headers, body: Buffer.concat(chunks).toString("utf8") };
    heard.push(one);
    const { status = 200, headers: extra, body = "", hangUp } = await answer(one);
    if (hangUp) {
      request.socket.destroy();
      return;
    }
    const plain = typeof body === "string" || body instanceof Uint8Array;
    response.writeHead(status, { ...(plain ? {} : { "Content-Type": "application/json" }), ...extra });
    response.end(plain ? body : JSON.stringify(body));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));

  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    heard,
    say: (next) => void (answer = next),
    close: () =>
      new Promise((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}
