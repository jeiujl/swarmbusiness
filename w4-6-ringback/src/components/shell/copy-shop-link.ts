import { getActiveShop } from "@/store";
import { toast } from "../ui/toast";
import { shopLink } from "./shop-link";

/** Copies a link that opens this screen on this shop, for a rep to paste into a follow-up. */
export async function copyShopLink(): Promise<void> {
  const shop = getActiveShop();
  const link = shopLink(shop.id);
  try {
    await navigator.clipboard.writeText(link);
    toast(`Link to ${shop.shortName} copied`);
  } catch {
    // Blocked inside some embedded previews. The address is short enough to read out.
    toast(`Could not copy. The link is ${link}`);
  }
}
