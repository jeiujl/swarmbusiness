import type { Metadata } from "next";
import { Contents } from "@/components/skills/contents";
import { Frontmatter } from "@/components/skills/frontmatter";
import { InstallOne } from "@/components/skills/install";
import { Markdown } from "@/components/skills/markdown";
import { LinkButton } from "@/components/ui/button";
import { CopyButton, DownloadButton } from "@/components/ui/copy-button";
import { Disclosure } from "@/components/ui/disclosure";
import { EmptyState, PageHeader, PageLayout, Section } from "@/components/ui/page";
import { Sheet } from "@/components/ui/sheet";
import type { SkillId } from "@/lib/engine/types";
import { NAV } from "@/lib/nav";
import { SKILLS, skillMeta, type SkillMeta } from "@/lib/skills/catalog";
import { loadSkill, type LibrarySkill, type SkillFile } from "@/lib/skills/loader";

interface Props {
  params: Promise<{ slug: string }>;
}

/** Thirteen pages and no others. Any other address is a 404. */
export const dynamicParams = false;

export function generateStaticParams() {
  return SKILLS.map(({ id }) => ({ slug: id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name, summary } = skillMeta((await params).slug as SkillId);
  return { title: `${name} skill`, description: summary };
}

export default async function Page({ params }: Props) {
  const skill = await loadSkill((await params).slug as SkillId);
  const { file } = skill;
  return (
    <>
      <PageHeader title={skill.name} summary={skill.summary}>
        {file && (
          <>
            <CopyButton look="primary" text={file.raw} label="Copy file" />
            <DownloadButton filename="SKILL.md" content={file.raw} />
          </>
        )}
      </PageHeader>
      {file ? <FilePage skill={skill} file={file} /> : <MissingFile skill={skill} />}
      <Neighbours number={skill.number} />
    </>
  );
}

function FilePage({ skill, file }: { skill: LibrarySkill; file: SkillFile }) {
  const contents = <Contents entries={file.sections.map(({ id, title }) => ({ id, title }))} />;
  return (
    <PageLayout
      aside={
        <nav aria-label="On this page" className="hidden xl:block">
          <h2 className="mb-3 text-xl">In this file</h2>
          {contents}
        </nav>
      }
    >
      <Facts skill={skill} size={file.size} />
      <Section title="What Claude reads first" summary="The lines at the top of the file, and what they do.">
        <Frontmatter file={file} />
      </Section>
      <Section title="The file">
        <div className="mb-4 xl:hidden">
          <Disclosure label="Jump to a part">{contents}</Disclosure>
        </div>
        <Sheet as="article" className="px-5 py-6 sm:px-9 sm:py-8">
          <Markdown text={file.body} />
        </Sheet>
      </Section>
      {file.extras.map((extra) => (
        <Section
          key={extra.path}
          title={extra.path}
          summary="Claude opens this file while the skill runs, so keep it in the same folder."
          actions={
            <>
              <CopyButton size="sm" text={extra.raw} label="Copy file" />
              <DownloadButton size="sm" filename={extra.path.split("/").at(-1)!} content={extra.raw} />
            </>
          }
        >
          <Disclosure label="Read it here">
            <Sheet className="px-5 py-6 sm:px-9 sm:py-8">
              <Markdown text={extra.raw} />
            </Sheet>
          </Disclosure>
        </Section>
      ))}
      <Section title="Install only this one">
        <InstallOne skill={skill.id} />
      </Section>
    </PageLayout>
  );
}

function Facts({ skill, size }: { skill: SkillMeta; size: number }) {
  const page = NAV.find((item) => item.href === skill.route.split("?")[0]);
  return (
    <div className="space-y-5 border-y border-rule py-5">
      <dl className="grid gap-x-10 gap-y-3 sm:grid-cols-[auto_auto_1fr]">
        <div>
          <dt className="text-sm text-graphite">Type this in Claude Code</dt>
          <dd className="flex min-h-9 items-center gap-x-3">
            <code className="font-medium">{skill.command}</code>
            <CopyButton look="quiet" size="sm" text={skill.command} />
          </dd>
        </div>
        <div>
          <dt className="text-sm text-graphite">It saves the draft in</dt>
          <dd className="flex min-h-9 items-center [overflow-wrap:anywhere]">
            <code>{skill.savesTo}</code>
          </dd>
        </div>
        <div className="sm:justify-self-end">
          <dt className="text-sm text-graphite">Size</dt>
          <dd className="flex min-h-9 items-center">{Math.max(1, Math.round(size / 1024))} KB</dd>
        </div>
      </dl>
      {page && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p>The studio does the same job with rules instead of a model.</p>
          <LinkButton size="sm" href={skill.route}>
            Open {page.label}
          </LinkButton>
        </div>
      )}
    </div>
  );
}

function MissingFile({ skill }: { skill: SkillMeta }) {
  return (
    <PageLayout>
      <EmptyState title="This file isn’t here yet">
        The page shows <code>.claude/skills/{skill.id}/SKILL.md</code>. Put the file back and build the site again.
      </EmptyState>
    </PageLayout>
  );
}

function Neighbours({ number }: { number: number }) {
  const previous = SKILLS[number - 2];
  const next = SKILLS[number];
  return (
    <nav aria-label="Other skills" className="mt-14 flex flex-wrap justify-between gap-3 border-t border-rule pt-6">
      {previous ? <LinkButton href={`/skills/${previous.id}`}>Previous: {previous.name}</LinkButton> : <span />}
      {next && <LinkButton href={`/skills/${next.id}`}>Next: {next.name}</LinkButton>}
    </nav>
  );
}
