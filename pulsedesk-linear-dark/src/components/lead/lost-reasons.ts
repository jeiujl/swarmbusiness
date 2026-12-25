import type { VerticalId } from "@/lib/types";

interface ReasonGroup {
  /** Only where the trade keeps different endings apart. */
  title?: string;
  reasons: string[];
}

/** Why work goes away in each trade, most common first. */
export const LOST_REASONS: Record<VerticalId, ReasonGroup[]> = {
  roofing: [
    {
      reasons: [
        "Went with a lower bid",
        "Signed with a neighbor's roofer",
        "No hail damage found",
        "Claim not approved",
        "Repair only, the roof has years left",
        "Waiting until spring",
        "Landlord said no",
        "Out of our area",
        "No answer after five tries",
      ],
    },
  ],
  medspa: [
    {
      reasons: [
        "No reply after the last text",
        "Price",
        "Went to another spa",
        "Event was too soon",
        "Not right now, asked to come back later",
        "Wanted something we do not offer",
        "Under 18",
      ],
    },
  ],
  // A firm that turns a case down did not lose it, and the two must not share a number.
  "injury-law": [
    {
      title: "We wanted it",
      reasons: ["Hired another firm", "Went quiet", "Decided not to pursue it"],
    },
    {
      title: "We turned it down",
      reasons: ["No injury", "At fault", "Nothing to collect", "Wrong area of law"],
    },
    {
      title: "We referred it out",
      reasons: ["Workers' comp", "Medical malpractice", "Out of state"],
    },
  ],
  "auto-body": [
    {
      reasons: [
        "Total loss",
        "Went with the insurer's shop",
        "Price or deductible",
        "Kept the check",
        "No reply",
        "Not work we do",
      ],
    },
  ],
  cleaning: [
    {
      reasons: [
        "Price",
        "Stayed with their current cleaner",
        "Took it in-house",
        "Went with a national contract",
        "No decision",
      ],
    },
  ],
};
