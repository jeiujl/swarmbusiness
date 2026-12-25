import { sim } from "@/lib/sim/store";

/** The visitor's own date, a thread kept from this tab, and ?pace= if there is one. */
export function boot() {
  const pace = new URLSearchParams(location.search).get("pace");
  sim().boot({ pace: pace === null || pace === "" || Number.isNaN(Number(pace)) ? undefined : Number(pace) });
}
