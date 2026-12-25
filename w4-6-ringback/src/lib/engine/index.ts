/** The simulator's rules. Everything here is pure; playback lives in features/simulator. */
export { frameAt, nextChangeAt, TICK_MS, type PlaybackFrame, type PlaybackPhase } from "./frame";
export { buildRun, nextJobId, type RunInput } from "./run";
export { isFree, offerSlots, type Commitment, type SlotOffer, type SlotQuery } from "./slots";
export { fillTokens, headline, type TokenValues } from "./tokens";
export { firstText, servesArea } from "./wording";
