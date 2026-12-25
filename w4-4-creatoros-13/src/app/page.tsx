import { Button } from "@/components/ui/button";
import { DraftLabel, DraftOnlyBadge } from "@/components/ui/draft-label";
import { Ruler } from "@/components/ui/ruler";
import { MAYA } from "@/lib/fixtures";

// Style proof only. The Design agent replaces this page.
const NAVS = ["Voice Lock", "Bio Audit", "Hook Lab", "Reel Writer", "Series Finder", "De-AI Pass", "Comment & DM Drafts"];
const TOOLS = ["Carousel", "Competitor Teardown", "Retention Editor", "CTA Bridge", "Calendar"];
const LINES = [
  ["Clarity", 9, 18, 20],
  ["Niche", 8, 18, 20],
  ["Proof", 0, 16, 20],
  ["Audience", 6, 15, 15],
  ["Call to action", 7, 12, 15],
  ["Keywords", 7, 10, 10],
] as const;

export default function Page() {
  return (
    <div className="grid min-h-screen grid-cols-[15.5rem_1fr]">
      <aside className="border-r border-rule px-5 py-6">
        <p className="font-display text-xl tracking-tight">CreatorOS 13</p>
        <button className="mt-5 flex w-full items-center justify-between rounded-md border border-edge bg-sheet px-3 py-2 text-left text-sm font-medium">
          Maya, AI creator <span aria-hidden>⌄</span>
        </button>
        <ol className="mt-6 space-y-0.5">
          {NAVS.map((name, index) => (
            <li key={name}>
              <span
                className={`flex items-baseline gap-3 rounded-md px-3 py-2 ${index === 1 ? "bg-wash font-medium text-ink-deep" : "text-soot"}`}
              >
                <span className="figures w-3 text-xs text-graphite">{index + 1}</span>
                {name}
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-6 px-3 text-sm text-graphite">More tools</p>
        <ul className="mt-1 space-y-0.5">
          {TOOLS.map((name) => (
            <li key={name} className="px-3 py-1.5">
              {name}
            </li>
          ))}
        </ul>
      </aside>
      <div>
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-rule bg-paper px-10 py-3">
          <DraftOnlyBadge />
          <div className="flex gap-2">
            <Button size="sm">Find anything</Button>
            <Button size="sm" look="primary">
              Export Content Pack
            </Button>
          </div>
        </header>
        <main className="grid grid-cols-[minmax(0,1fr)_21rem] gap-14 px-10 py-10">
          <div className="max-w-[46rem]">
            <h1 className="text-4xl">Bio Audit</h1>
            <p className="mt-2 text-lg text-graphite">See what your bio scores, and what a better one looks like.</p>

            <section className="mt-9 grid grid-cols-[auto_1fr] items-end gap-8">
              <p className="figures text-5xl">
                37<span className="text-xl text-graphite">/100</span>
              </p>
              <div className="pb-1">
                <Ruler label="Bio score" value={89} before={37} size="lg" />
              </div>
            </section>

            <section className="mt-10 grid grid-cols-[minmax(0,1fr)_15rem]">
              <div className="rounded-sm border border-rule bg-sheet px-7 py-6 text-lg">
                ✨ AI enthusiast ✨ Helping you <mark className="pencil-strike">unlock your potential</mark> 🚀 | Content
                creator | <mark className="pencil-strike">Dreamer</mark> | Coffee lover ☕{" "}
                <mark className="pencil">DM for collabs</mark> 💌
              </div>
              <div className="ml-5 space-y-4 border-l-2 border-ink pl-5">
                <p className="note">Could be anyone&apos;s bio. Say what you do.</p>
                <p className="note">This ask is for brands, not for the people you want following you.</p>
              </div>
            </section>

            <section className="mt-10">
              <h2 className="text-2xl">Where the points went</h2>
              <dl className="mt-4 divide-y divide-rule border-y border-rule">
                {LINES.map(([name, before, after, max]) => (
                  <div key={name} className="grid grid-cols-[8rem_1fr_6rem] items-center gap-6 py-4">
                    <dt className="font-medium">{name}</dt>
                    <dd>
                      <Ruler label={name} value={after} before={before} max={max} />
                    </dd>
                    <dd className="figures text-right text-sm">
                      {after}
                      <span className="text-graphite">/{max}</span>
                    </dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className="mt-10 rounded-sm border border-dashed border-ink bg-sheet px-7 py-6">
              <div className="flex items-center justify-between">
                <h3 className="text-xl">Leads with proof</h3>
                <DraftLabel />
              </div>
              <p className="mt-3 text-lg whitespace-pre-line">
                {"I test AI tools so your small business doesn't have to\n41 tested this year. Most are hype.\nFree list of the ones worth it, below"}
              </p>
              <div className="mt-5 flex gap-2">
                <Button size="sm" look="primary">
                  Copy bio
                </Button>
                <Button size="sm">Approve</Button>
                <Button size="sm">Edit</Button>
              </div>
            </section>
          </div>
          <aside>
            <div className="sticky top-24 rounded-phone border-[9px] border-soot bg-sheet shadow-lift">
              <div className="px-4 pt-9 pb-24 text-sm">
                <p className="text-center font-semibold">{MAYA.creator.handle}</p>
                <div className="mt-4 flex items-center gap-6">
                  <div className="grid size-19 place-items-center rounded-full bg-wash font-display text-2xl text-ink">M</div>
                  <div className="flex flex-1 justify-between text-center">
                    <span>
                      <b className="block">128</b>posts
                    </span>
                    <span>
                      <b className="block">9,412</b>followers
                    </span>
                    <span>
                      <b className="block">310</b>following
                    </span>
                  </div>
                </div>
                <p className="mt-3 font-semibold">Maya | AI tools, tested</p>
                <p className="whitespace-pre-line">
                  {"I test AI tools so your small business doesn't have to\n41 tested this year. Most are hype.\nFree list of the ones worth it, below"}
                </p>
              </div>
            </div>
          </aside>
        </main>
      </div>
    </div>
  );
}
