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
  /** Say this much, or nothing when there is no body, and then nothing more. */
  stall?: boolean;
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
    const { status = 200, headers: extra, body = "", hangUp, stall } = await answer(one);
    if (hangUp) {
      request.socket.destroy();
      return;
    }
    if (stall) {
      if (body) response.writeHead(status, extra).write(body);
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

/** What the transcription service makes of a picture, the way it is streamed. */
export const saying = (text: string, stopReason = "end_turn"): Said => {
  const events = [
    {
      type: "message_start",
      message: {
        id: "msg_1",
        type: "message",
        role: "assistant",
        model: "stub-model",
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage: { input_tokens: 900, output_tokens: 1 },
      },
    },
    { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
    ...(text.match(/[^]{1,7}/g) ?? []).map((piece) => ({
      type: "content_block_delta",
      index: 0,
      delta: { type: "text_delta", text: piece },
    })),
    { type: "content_block_stop", index: 0 },
    { type: "message_delta", delta: { stop_reason: stopReason, stop_sequence: null }, usage: { output_tokens: 40 } },
    { type: "message_stop" },
  ];
  return {
    headers: { "Content-Type": "text/event-stream" },
    body: events.map((event) => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join(""),
  };
};
