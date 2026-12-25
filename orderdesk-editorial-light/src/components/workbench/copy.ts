import { toast } from "@/components/ui";

/** Says how it went. True when the text is on the clipboard. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    toast({ title: "Copied" });
    return true;
  } catch {
    toast({
      tone: "check",
      title: "This browser blocked copying",
      body: "Select the text and copy it by hand.",
    });
    return false;
  }
}
