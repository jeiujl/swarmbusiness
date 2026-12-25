import type { SkillId, SkillInput, SkillOutput } from "./types";

/**
 * The seam between "rules" and "model".
 *
 * The studio only ever calls `engine.run(skill, input)`. The built-in rules
 * answer straight away with no keys and no network. To bring in an LLM, write a
 * handler for one skill and pass it to `composeEngine`: the other twelve keep
 * using the rules, and nothing in the UI changes.
 *
 *   const engine = composeEngine(rulesEngine, {
 *     name: "Claude for replies",
 *     skills: { "comment-reply-drafter": async (input) => draftWithClaude(input) },
 *   });
 *
 * A handler returns text for a person to review. There is no handler type for
 * posting or sending, and there never should be.
 */

export type MaybePromise<T> = T | Promise<T>;

export interface SkillEngine {
  /** Shown to the creator, so they know what wrote a draft. */
  readonly name: string;
  run<K extends SkillId>(skill: K, input: SkillInput<K>): MaybePromise<SkillOutput<K>>;
}

/** An engine that always answers synchronously. The rules engine is one. */
export interface SyncSkillEngine extends SkillEngine {
  run<K extends SkillId>(skill: K, input: SkillInput<K>): SkillOutput<K>;
}

export type SkillHandlers = {
  [K in SkillId]: (input: SkillInput<K>) => SkillOutput<K>;
};

export type SkillOverrides = {
  [K in SkillId]?: (input: SkillInput<K>) => MaybePromise<SkillOutput<K>>;
};

export function createRulesEngine(name: string, handlers: SkillHandlers): SyncSkillEngine {
  return {
    name,
    run: (skill, input) => handlers[skill](input),
  };
}

/**
 * Puts overrides in front of a base engine. If an override fails, the base
 * answers instead, so a model outage never leaves a creator with a blank page.
 */
export function composeEngine(
  base: SkillEngine,
  overrides: { name: string; skills: SkillOverrides; onError?: (skill: SkillId, error: unknown) => void },
): SkillEngine {
  return {
    name: overrides.name,
    run<K extends SkillId>(skill: K, input: SkillInput<K>): MaybePromise<SkillOutput<K>> {
      const handler = overrides.skills[skill] as
        | ((input: SkillInput<K>) => MaybePromise<SkillOutput<K>>)
        | undefined;
      if (!handler) return base.run(skill, input);

      const recover = (error: unknown) => {
        overrides.onError?.(skill, error);
        return base.run(skill, input);
      };
      try {
        const result = handler(input);
        return isPromise(result) ? result.catch(recover) : result;
      } catch (error) {
        return recover(error);
      }
    },
  };
}

export function isPromise<T>(value: MaybePromise<T>): value is Promise<T> {
  return typeof (value as Promise<T> | null)?.then === "function";
}
