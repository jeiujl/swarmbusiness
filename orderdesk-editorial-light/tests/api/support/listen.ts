import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { callRoute } from "./routes";

export interface Listening {
  origin: string;
  /** The status of every answer so far. */
  answered: number[];
  close: () => Promise<void>;
}

/** The real handlers at a real address, for programs that speak HTTP, such as curl. */
export async function listen(): Promise<Listening> {
  const answered: number[] = [];
  const server = createServer(async (incoming, outgoing) => {
    const chunks: Buffer[] = [];
    for await (const chunk of incoming) chunks.push(chunk as Buffer);
    const { method = "GET", url = "/", headers } = incoming;
    const given = Object.entries(headers).map(([name, value]): [string, string] => [name, String(value)]);
    const response = await callRoute(
      new Request(`http://${headers.host}${url}`, {
        method,
        headers: given,
        body: chunks.length > 0 ? Buffer.concat(chunks) : undefined,
      }),
    );
    answered.push(response.status);
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));

  return {
    origin: `http://localhost:${(server.address() as AddressInfo).port}`,
    answered,
    close: () =>
      new Promise((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}
