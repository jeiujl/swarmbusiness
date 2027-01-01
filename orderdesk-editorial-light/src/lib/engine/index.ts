import { DEMO_BOOK } from "@/lib/book";
import { asWritten, inPlainLetters } from "@/lib/engine/letters";
import { nothingRead, run } from "@/lib/engine/run";
import type { Book, EngineInput, EngineResult } from "@/lib/types";

/**
 * Reads a request for parts and matches every line against the book. The same
 * text always gives the same answer. It never throws: whatever somebody pastes,
 * the worst that comes back is a request without lines.
 */
export function runEngine(input: EngineInput, book: Book = DEMO_BOOK): EngineResult {
  try {
    const letters = inPlainLetters(input.text);
    const result = run({ ...input, text: letters.text, subject: input.subject && inPlainLetters(input.subject).text }, book);
    return letters.text === input.text ? result : asWritten(result, input.text, letters);
  } catch {
    return nothingRead(input);
  }
}
