import type { Metadata } from "next";
import Link from "next/link";
import { cache, Suspense } from "react";
import { Footer } from "@/components/landing/Footer";
import { Nav } from "@/components/landing/Nav";
import { ANSWER, Stop } from "@/components/landing/Stop";
import { WRAP } from "@/components/landing/wrap";
import { SharedPhone } from "@/components/share/SharedPhone";
import { Bubble } from "@/components/ui/Bubble";
import { UnsentText } from "@/components/ui/UnsentText";
import { cn } from "@/lib/cn";
import { openShared } from "@/lib/share/opened";
import { splitLine } from "@/lib/share/scene";

type Props = { params: Promise<{ data: string }> };

/** The title and the page both need it, once each per visit. */
const open = cache(openShared);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const shared = await open((await params).data);
  // Passed from person to person, so it has no business in search results. And nothing in it is a real phone number.
  const kept: Metadata = { robots: { index: false, follow: false }, formatDetection: { telephone: false, address: false, email: false, date: false } };
  if (!shared) return { ...kept, title: "That link didn’t work" };
  const { title, line, description } = shared;
  return {
    ...kept,
    title,
    description,
    openGraph: { type: "website", siteName: "TextPilot", title: line, description },
    twitter: { card: "summary_large_image", title: line, description },
  };
}

function Lost() {
  return (
    <Stop
      title="That one got lost on the way."
      answers={[
        <Bubble key="home" as={Link} href="/" tone="tint" className={ANSWER}>
          take me home
        </Bubble>,
        <UnsentText key="own" text="Book dinner for 4 Friday" scenario="dinner" className={ANSWER} />,
      ]}
    >
      <Bubble className="max-w-[82%] justify-self-end">what did they send me?</Bubble>
      <Bubble side="left" tone="gray" className="max-w-[82%]">
        I can’t tell. A shared conversation travels inside its link, so one missing letter is enough to lose it. Ask them to send it again.
      </Bubble>
    </Stop>
  );
}

/** Breaks at its pause, if it has to break. With more than one pause, wherever the lines come out even. */
function Outcome({ text }: { text: string }) {
  const parts = text.split(/(?<=,) /);
  if (parts.length !== 2) return <span className="block text-balance">{text}</span>;
  return (
    <span className="block">
      {parts.map((part) => (
        <span key={part} className="inline-block">
          {part}&nbsp;
        </span>
      ))}
    </span>
  );
}

async function Conversation({ params }: Props) {
  const shared = await open((await params).data);
  if (!shared) return <Lost />;
  const { line, base, inputs, code, next } = shared;
  const [count, outcome] = splitLine(line);
  return (
    <>
      <Nav />
      <main className={cn(WRAP, "shared")}>
        <div className="shared-show">
          <h1 className="shared-title font-display text-title lg:text-hero">
            {outcome ? (
              <>
                <span className="block">{count} </span>
                <Outcome text={outcome} />
              </>
            ) : (
              "A conversation with TextPilot."
            )}
          </h1>
          <p className="shared-label text-small text-ink-2">A visitor made this with the demo.</p>
          <SharedPhone base={base} inputs={inputs} code={code} next={next} />
        </div>
        <div className="shared-next">
          <p className="max-w-[25em] text-lede text-ink-2">TextPilot is an assistant in your contacts. Text it like a friend, and it books, reminds, splits the bill and remembers.</p>
          <Link href={code ? `/?ref=${code}` : "/"} className="shared-go">
            Text it yourself
          </Link>
        </div>
      </main>
      <Footer />
    </>
  );
}

export default function SharedConversation({ params }: Props) {
  return (
    <Suspense
      fallback={
        <div className="shared-wait">
          <Nav />
          <main className="min-h-svh" />
        </div>
      }
    >
      <Conversation params={params} />
    </Suspense>
  );
}
