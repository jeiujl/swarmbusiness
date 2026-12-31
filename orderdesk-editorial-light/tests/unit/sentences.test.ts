import { describe, expect, it } from "vitest";
import { ended, saidAtTheEnd, sentences } from "@/lib/sentences";

describe("a sentence ends once", () => {
  it.each([
    ["Quote Q-10432 sent", "Quote Q-10432 sent."],
    ["One order takes up to 1,500.", "One order takes up to 1,500."],
    ["Is it still good?", "Is it still good?"],
    ["  Kept on the quote. ", "Kept on the quote."],
  ])("%j", (words, whole) => expect(ended(words)).toBe(whole));

  it("whether it is said alone or before another", () => {
    expect(sentences("This has 1,800 lines. One order takes up to 1,500.", "Keep the part they want to order.")).toBe(
      "This has 1,800 lines. One order takes up to 1,500. Keep the part they want to order.",
    );
    expect(sentences("Quote Q-10432 sent", "To jim@example.example")).toBe("Quote Q-10432 sent. To jim@example.example");
    expect(sentences("Copied", undefined)).toBe("Copied");
  });

  it("and so does one that ends in words of theirs", () => {
    expect(`You wrote ${saidAtTheEnd("please cancel PO 4471.")}`).toBe("You wrote “please cancel PO 4471”.");
    expect(`You wrote ${saidAtTheEnd("please cancel PO 4471")}`).toBe("You wrote “please cancel PO 4471”.");
    expect(`You wrote ${saidAtTheEnd("kill it!")}`).toBe("You wrote “kill it!”");
    expect(`You wrote ${saidAtTheEnd("hold off...")}`).toBe("You wrote “hold off”.");
  });
});
