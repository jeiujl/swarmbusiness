import { toast } from "@/components/ui";

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast({ title: "Copied" });
  } catch {
    toast({
      tone: "check",
      title: "This browser blocked copying",
      body: "Select the text and copy it by hand.",
    });
  }
}
