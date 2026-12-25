import type { CreatorSeed } from "@/lib/workspace/types";
import { MAYA } from "./maya";

/** Every demo creator, in the order the switcher lists them. The first one opens by default. */
export const SEEDS: readonly CreatorSeed[] = [MAYA];

export { MAYA };
