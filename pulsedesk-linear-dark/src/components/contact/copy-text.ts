import { toast } from "@/components/ui";

/** Copies, and says so. When the browser refuses, the text is in the toast to copy by hand. */
export async function copyText(text: string, what: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast({ title: `${what} copied`, description: text });
  } catch {
    toast({
      title: "Your browser blocked the copy",
      description: `Select it here instead: ${text}`,
      durationMs: 20_000,
    });
  }
}
