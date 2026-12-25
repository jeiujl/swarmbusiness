import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { siteUrl } from "@/lib/site";
import { contactCard } from "@/lib/vcard";

const photo = await readFile(join(process.cwd(), "src/components/landing/contact-photo.png"));

/** `inline`, so that an iPhone opens the contact sheet instead of saving a file. */
export function GET() {
  return new Response(contactCard({ url: siteUrl(), photo }), {
    headers: {
      "content-type": "text/vcard; charset=utf-8",
      "content-disposition": 'inline; filename="TextPilot.vcf"',
      "cache-control": "public, max-age=3600",
    },
  });
}
