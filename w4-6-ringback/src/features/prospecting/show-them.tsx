import { MonitorPlay } from "lucide-react";
import { switchShop } from "@/components/shell/shop-link";
import { ButtonLink } from "@/components/ui/button";
import { scenariosFor } from "@/data/scenarios";
import { TRADE_WORKER } from "@/lib/labels";
import { demoShopFor } from "@/lib/prospects";
import type { DayKey, Shop, Trade } from "@/lib/types";
import { useShops } from "@/store";
import { Section } from "./section";

/** Whose call to play, and an honest word when it is not quite their trade. */
function introduce(trade: Trade, shop: Shop | null): string {
  if (!shop)
    return "The demo has no electrician, but a missed call goes the same way in any trade.";
  if (shop.trade === trade) {
    return `${shop.name} is the ${TRADE_WORKER[trade]} in the demo. Play a call and let them watch it turn into a job.`;
  }
  return `The demo has no ${TRADE_WORKER[trade]}. The burst pipe at ${shop.name} is the closest thing to their kind of call.`;
}

/** The product itself, opened on the demo shop that looks most like theirs. */
export function ShowThem({ trade, today }: { trade: Trade; today: DayKey }) {
  const shop = demoShopFor(trade, useShops());
  const scenario = shop && scenariosFor(shop, today)[0];
  return (
    <Section title="If they want to see it">
      <p className="mb-3 max-w-[62ch]">{introduce(trade, shop)}</p>
      <ButtonLink
        href={shop && scenario ? `/?shop=${shop.id}&scenario=${scenario.id}` : "/"}
        // The address only picks the shop when the app loads. By now it has.
        onNavigate={() => shop && switchShop(shop.id)}
        icon={MonitorPlay}
      >
        Open the simulator
      </ButtonLink>
    </Section>
  );
}
