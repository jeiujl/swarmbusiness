import { pageMetadata } from "@/components/studio/page-metadata";
import { InstallAll } from "@/components/skills/install";
import { SkillList } from "@/components/skills/skill-list";
import { LinkButton } from "@/components/ui/button";
import { PageHeader, PageLayout, Section } from "@/components/ui/page";
import { loadSkills } from "@/lib/skills/loader";

export const metadata = pageMetadata("/skills");

export default async function Page() {
  const skills = await loadSkills();
  const isLocked = skills.every((skill) => skill.file && skill.file.disallowedTools.length > 0);
  return (
    <>
      <PageHeader href="/skills">
        <LinkButton href="#install">How to install</LinkButton>
      </PageHeader>
      <PageLayout>
        <SkillList
          skills={skills.map(({ file, id, number, name, summary, command, savesTo }) => ({
            id,
            number,
            name,
            summary,
            command,
            savesTo,
            description: file?.description ?? "",
            isReady: file !== null,
          }))}
        />
        <Section
          id="install"
          title="Install them in Claude Code"
          summary="You need Claude Code, installed and signed in. Copying the files is the whole installation."
        >
          <InstallAll />
        </Section>
        {isLocked && (
          <Section title="Draft-only there too">
            <p className="max-w-[40rem]">
              Every file carries the same rule and the same lock. While a skill runs, Claude Code refuses to run
              commands, open web pages, start helper agents or use connected apps. It can read and save files, which is
              how your drafts get kept. You post them yourself.
            </p>
          </Section>
        )}
      </PageLayout>
    </>
  );
}
