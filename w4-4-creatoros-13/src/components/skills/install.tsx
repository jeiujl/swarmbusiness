"use client";

import { useState, useSyncExternalStore } from "react";
import { CodeBlock } from "@/components/ui/code-block";
import { Choice } from "@/components/ui/fields";

type System = "unix" | "windows";

/** The same lines as `.claude/skills/README.md`. The first one says where the skills go. */
function copyAll(system: System, folder: string): string {
  return system === "unix"
    ? `DEST="$HOME/${folder}.claude/skills"
mkdir -p "$DEST"
for skill in .claude/skills/*/SKILL.md; do cp -R "$(dirname "$skill")" "$DEST"; done`
    : `$Dest = "$HOME\\${folder.replace("/", "\\")}.claude\\skills"
New-Item -ItemType Directory -Force $Dest | Out-Null
Get-ChildItem .claude\\skills -Directory | Copy-Item -Destination $Dest -Recurse -Force`;
}

function copyOne(system: System, skill: string): string {
  return system === "unix"
    ? `mkdir -p "$HOME/.claude/skills"
cp -R .claude/skills/${skill} "$HOME/.claude/skills"`
    : `New-Item -ItemType Directory -Force "$HOME\\.claude\\skills" | Out-Null
Copy-Item .claude\\skills\\${skill} "$HOME\\.claude\\skills" -Recurse -Force`;
}

const never = () => () => {};

/** Starts on the reader's own system. The server can't know it, so it guesses. */
function useSystem(): [System, (system: System) => void] {
  const isWindows = useSyncExternalStore(
    never,
    () => navigator.userAgent.includes("Windows"),
    () => false,
  );
  const [picked, setPicked] = useState<System | null>(null);
  return [picked ?? (isWindows ? "windows" : "unix"), setPicked];
}

function SystemChoice({ value, onChange }: { value: System; onChange: (system: System) => void }) {
  return (
    <Choice
      label="Your computer"
      value={value}
      onChange={onChange}
      options={[
        { value: "unix", label: "Mac or Linux" },
        { value: "windows", label: "Windows" },
      ]}
    />
  );
}

/** How to get all thirteen into Claude Code, for one project or for all of them. */
export function InstallAll() {
  const [system, setSystem] = useSystem();
  const terminal = system === "unix" ? "a terminal" : "PowerShell";
  return (
    <div className="max-w-[46rem] space-y-7">
      <SystemChoice value={system} onChange={setSystem} />
      <p>
        Open {terminal} in this project’s folder, the one with <code>package.json</code> in it. Then paste one of these.
      </p>
      <div>
        <h3 className="text-xl">For one project</h3>
        <p className="mt-1 mb-3 text-graphite">
          The skills work in that folder only. Change{" "}
          <code className="whitespace-nowrap">my-content</code> to the folder you work in.
        </p>
        <CodeBlock code={copyAll(system, "my-content/")} copyLabel="Copy for one project" />
      </div>
      <div>
        <h3 className="text-xl">For all projects</h3>
        <p className="mt-1 mb-3 text-graphite">The skills work wherever you start Claude Code. Good for agencies.</p>
        <CodeBlock code={copyAll(system, "")} copyLabel="Copy for all projects" />
      </div>
      <p>
        Now start Claude Code in the folder you work in and type <code>/voice-cloner</code>. To see if all thirteen are
        there, type <code>/skills</code>.
      </p>
    </div>
  );
}

/** The same for a single skill. */
export function InstallOne({ skill }: { skill: string }) {
  const [system, setSystem] = useSystem();
  return (
    <div className="space-y-4">
      <SystemChoice value={system} onChange={setSystem} />
      <p className="text-graphite">
        Run this from this project’s folder. The skill then works in every project on your computer.
      </p>
      <CodeBlock code={copyOne(system, skill)} />
    </div>
  );
}
