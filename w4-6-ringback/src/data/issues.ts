import type { Issue, Trade } from "@/lib/types";

/**
 * What callers ring about and what the job is typically worth. Values are demo estimates in the
 * shop's local dollars; owners replace them in Settings, and every figure in the app follows.
 */
export const ISSUES: readonly Issue[] = [
  {
    id: "burst_pipe",
    trade: "plumbing",
    label: "Burst pipe",
    defaultUrgency: "emergency",
    defaultValue: 650,
  },
  {
    id: "sewer_backup",
    trade: "plumbing",
    label: "Sewer backup",
    defaultUrgency: "emergency",
    defaultValue: 950,
  },
  {
    id: "water_heater",
    trade: "plumbing",
    label: "Water heater failure",
    defaultUrgency: "same_day",
    defaultValue: 1850,
  },
  {
    id: "sump_pump",
    trade: "plumbing",
    label: "Sump pump failure",
    defaultUrgency: "same_day",
    defaultValue: 780,
  },
  {
    id: "clogged_drain",
    trade: "plumbing",
    label: "Clogged drain",
    defaultUrgency: "same_day",
    defaultValue: 285,
  },
  {
    id: "toilet",
    trade: "plumbing",
    label: "Toilet repair",
    defaultUrgency: "same_day",
    defaultValue: 240,
  },
  {
    id: "leaking_fixture",
    trade: "plumbing",
    label: "Leaking faucet or shower",
    defaultUrgency: "routine",
    defaultValue: 195,
  },
  {
    id: "fixture_install",
    trade: "plumbing",
    label: "Fixture install",
    defaultUrgency: "routine",
    defaultValue: 420,
  },
  {
    id: "bathroom_rough_in",
    trade: "plumbing",
    label: "Bathroom rough-in",
    defaultUrgency: "routine",
    defaultValue: 3400,
  },

  {
    id: "no_heat",
    trade: "hvac",
    label: "No heat",
    defaultUrgency: "emergency",
    defaultValue: 425,
  },
  {
    id: "no_cooling",
    trade: "hvac",
    label: "No cooling",
    defaultUrgency: "emergency",
    defaultValue: 425,
  },
  {
    id: "unit_leak",
    trade: "hvac",
    label: "Water leaking from the unit",
    defaultUrgency: "same_day",
    defaultValue: 310,
  },
  {
    id: "short_cycling",
    trade: "hvac",
    label: "System short cycling",
    defaultUrgency: "same_day",
    defaultValue: 340,
  },
  {
    id: "blower_motor",
    trade: "hvac",
    label: "Blower motor failure",
    defaultUrgency: "same_day",
    defaultValue: 640,
  },
  {
    id: "thermostat",
    trade: "hvac",
    label: "Thermostat replacement",
    defaultUrgency: "routine",
    defaultValue: 265,
  },
  {
    id: "tune_up",
    trade: "hvac",
    label: "Seasonal tune-up",
    defaultUrgency: "routine",
    defaultValue: 149,
  },
  {
    id: "system_replacement",
    trade: "hvac",
    label: "System replacement",
    defaultUrgency: "routine",
    defaultValue: 7400,
  },

  {
    id: "roof_leak",
    trade: "roofing",
    label: "Active roof leak",
    defaultUrgency: "emergency",
    defaultValue: 890,
  },
  {
    id: "emergency_tarp",
    trade: "roofing",
    label: "Emergency tarp",
    defaultUrgency: "emergency",
    defaultValue: 680,
  },
  {
    id: "missing_shingles",
    trade: "roofing",
    label: "Missing or lifted shingles",
    defaultUrgency: "same_day",
    defaultValue: 540,
  },
  {
    id: "flashing",
    trade: "roofing",
    label: "Chimney or skylight flashing",
    defaultUrgency: "routine",
    defaultValue: 620,
  },
  {
    id: "gutters",
    trade: "roofing",
    label: "Gutter repair",
    defaultUrgency: "routine",
    defaultValue: 360,
  },
  {
    id: "roof_inspection",
    trade: "roofing",
    label: "Roof inspection",
    defaultUrgency: "routine",
    defaultValue: 275,
  },
  {
    id: "moss_treatment",
    trade: "roofing",
    label: "Moss treatment",
    defaultUrgency: "routine",
    defaultValue: 480,
  },
  {
    id: "roof_replacement",
    trade: "roofing",
    label: "Full roof replacement",
    defaultUrgency: "routine",
    defaultValue: 14500,
  },
];

const BY_ID = new Map(ISSUES.map((issue) => [issue.id, issue]));

export function getIssue(id: string): Issue | undefined {
  return BY_ID.get(id);
}

export function issuesForTrade(trade: Trade): Issue[] {
  return ISSUES.filter((issue) => issue.trade === trade);
}
