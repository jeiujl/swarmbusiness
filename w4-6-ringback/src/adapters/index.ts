import { createSimulatedProviders } from "./simulated";
import type { Providers } from "./types";

export { checkTurn } from "./check-turn";
export { maskNumber, optOutWord, toE164 } from "./phone-number";
export { toShopClock } from "./shop-clock";
export type * from "./types";

let providers: Providers | undefined;

/**
 * Who RingBack talks to. This is the one place to change to go live, and this build only has the
 * simulated set, so no setting, variable or mistake can make it text a real person.
 *
 * Call it from the server. A live set holds credentials and whole phone numbers.
 */
export function getProviders(): Providers {
  providers ??= createSimulatedProviders();
  return providers;
}
