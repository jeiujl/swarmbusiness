import Link from "next/link";
import type { ReactNode } from "react";
import { PilotMark } from "@/components/ui/PilotMark";
import { SITE } from "@/content/site";
import { cn } from "@/lib/cn";
import { Hug } from "./Hug";
import { WRAP } from "./wrap";

/** For the bubbles you could send from here. */
export const ANSWER = "flex min-h-11 w-fit items-center rounded-[22px] transition-colors hover:bg-(--bubble-tint-hover) lg:min-h-0 lg:rounded-[18.5px]";

/**
 * A page that can't go on, told as a thread: what was asked for, what came back,
 * what you could say next. Next sends the 404 along with every other page, so
 * this brings no stylesheet with it and leaves the bar and the footer at home.
 */
export function Stop({ title, answers, children }: { title: string; answers: ReactNode[]; children: ReactNode }) {
  return (
    <div className={cn(WRAP, "flex min-h-svh flex-col")}>
      <header className="flex h-[52px] items-center">
        <Link href="/" className="-ml-1.5 flex h-11 items-center gap-2.5 rounded-full px-1.5 text-body font-semibold">
          <PilotMark size={26} />
          {SITE.name}
        </Link>
      </header>
      <main className="grid flex-1 content-center gap-12 pt-10 pb-28 lg:grid-cols-[minmax(0,1fr)_25rem] lg:items-center lg:gap-16">
        <h1 className="font-display text-title">{title}</h1>
        <Hug className="grid w-full max-w-[25rem] justify-items-start gap-[15px]">
          {children}
          <ul className="mt-2.5 grid justify-items-end gap-2 justify-self-stretch lg:gap-[5px]">
            {answers.map((answer, i) => (
              <li key={i}>{answer}</li>
            ))}
          </ul>
        </Hug>
      </main>
    </div>
  );
}
