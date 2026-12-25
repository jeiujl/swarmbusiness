import type { Metadata } from "next";
import Link from "next/link";
import { SheetMessage } from "@/components/shell/blank-sheet";
import { buttonClass } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <SheetMessage
      title="Page not found"
      actions={
        <>
          <Link href="/" className={buttonClass({ variant: "primary" })}>
            Open the map
          </Link>
          <Link href="/leaderboard" className={buttonClass()}>
            Open the leaderboard
          </Link>
        </>
      }
    >
      Nothing is at this address. Check it for a typing mistake, or start from the map.
    </SheetMessage>
  );
}
