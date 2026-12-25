import type { DayHours, Shop, ShopSettings } from "@/lib/types";
import { issuesForTrade } from "./issues";

const OPEN: DayHours = { open: true, from: "08:00", to: "18:00" };
const CLOSED: DayHours = { open: false, from: "08:00", to: "18:00" };

/** Factory settings for a shop. */
export function defaultSettings(shop: Shop): ShopSettings {
  return {
    hours: [CLOSED, OPEN, OPEN, OPEN, OPEN, OPEN, CLOSED],
    greetings: { afterHours: "", onJob: "" },
    intakeQuestions: [],
    emergencyKeywords: [],
    escalation: {
      ownerName: "",
      ownerNumber: "",
      rules: {
        emergency: true,
        angry_caller: true,
        asks_for_person: true,
        high_value: true,
        no_reply: true,
      },
      highValueThreshold: 1500,
      noReplyMinutes: 10,
    },
    serviceAreas: [],
    jobValues: Object.fromEntries(
      issuesForTrade(shop.trade).map((issue) => [issue.id, issue.defaultValue]),
    ),
  };
}
