import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { simulate } from "@/lib/engine";
import { applyCommand, applyCommands, CommandError } from "@/lib/workspace/commands";
import { cases } from "../engine/cases";
import { rulesWith } from "../engine/support";
import { asDraft, ESTABLISHED, play, purchases, stories } from "./story";
import { emptyWorkspace, freeze } from "./support";

const sample = async (count: number) =>
  play((await fc.sample(purchases(count), cases(1)))[0], undefined, emptyWorkspace());

describe("applying many commands at once", () => {
  it("gives exactly what applying them one by one gives", async () => {
    await fc.assert(
      fc.property(stories(), (story) => {
        const { data, commands } = play(story);
        expect(applyCommands(ESTABLISHED, commands)).toEqual(data);
      }),
      cases(100),
    );
  });

  it("changes neither the workspace it starts from nor one it returned earlier", async () => {
    const { data, commands } = await sample(30);
    const halfway = freeze(applyCommands(emptyWorkspace(), commands.slice(0, 15)));
    expect(applyCommands(halfway, commands.slice(15))).toEqual(data);
    expect(applyCommand(halfway, commands[15]).order).toHaveLength(16);
  });

  it("leaves a finished workspace alone when more commands follow", async () => {
    const { commands } = await sample(30);
    const halfway = applyCommands(emptyWorkspace(), commands.slice(0, 15));
    const before = structuredClone(halfway);
    applyCommands(halfway, commands.slice(15));
    applyCommand(halfway, commands[15]);
    expect(halfway).toEqual(before);
  });

  it("refuses the whole list when one command is refused", async () => {
    const { commands } = await sample(3);
    expect(() => applyCommands(emptyWorkspace(), [...commands, commands[0]])).toThrow(CommandError);
  });
});

describe("speed", () => {
  /**
   * Milliseconds of processor time, in the best of a few runs. Time on the clock would also measure whatever else the
   * machine is doing, and turn this test red on a busy one.
   */
  function cost(run: () => void): number {
    const once = () => {
      const start = process.threadCpuUsage();
      run();
      const { user, system } = process.threadCpuUsage(start);
      return (user + system) / 1_000;
    };
    return Math.min(...Array.from({ length: 6 }, once));
  }

  // Node before 22.19 cannot measure one thread.
  const canMeasure = "threadCpuUsage" in process;

  it.skipIf(!canMeasure)(
    "builds 600 requests in under 200 ms, and simulates a draft over them in under 60 ms",
    async () => {
      const { commands } = await sample(600);
      const data = applyCommands(emptyWorkspace(), commands);
      expect(data.order).toHaveLength(600);
      expect(cost(() => applyCommands(emptyWorkspace(), commands))).toBeLessThan(200);

      const draft = { ...asDraft(data.policy), rules: rulesWith({ transactionLimit: { reviewAboveCents: 1_000_00 } }) };
      expect(cost(() => simulate(data, draft))).toBeLessThan(60);
    },
  );
});
