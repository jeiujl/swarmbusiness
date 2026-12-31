"use client";

import { usePathname, useRouter } from "next/navigation";
import { takeFile } from "@/components/catalog/import/session";
import { DropZone } from "@/components/workbench/drop-zone";
import { useIntake } from "@/components/workbench/use-intake";

/** A file for the catalog is a price list. */
function PriceFile() {
  const router = useRouter();
  return (
    <DropZone
      title="Let go to check it as a price file"
      hint="Excel, CSV, TSV or text with columns"
      onFile={(file) => {
        void takeFile(file);
        router.push("/catalog/import");
      }}
    />
  );
}

function Request({ stay }: { stay: boolean }) {
  const { state, readFile } = useIntake({ stay });
  return <DropZone onFile={readFile} reading={state.kind === "reading" ? state.what : null} />;
}

/**
 * A file let go on any screen is taken, also where nothing asks for one.
 * Otherwise the browser would leave the app to show it.
 */
export function DropAnywhere({ busy }: { busy: boolean }) {
  const path = usePathname();
  // The start page, an order and the import have a place for it themselves.
  if (path === "/" || path.startsWith("/rfq/") || path === "/catalog/import") return null;
  return path === "/catalog" ? <PriceFile /> : <Request stay={busy} />;
}
