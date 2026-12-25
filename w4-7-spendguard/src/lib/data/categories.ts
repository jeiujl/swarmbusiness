import type { Category, CategoryId } from "@/lib/types";

export const CATEGORIES: readonly Category[] = [
  { id: "saas", label: "SaaS subscriptions" },
  { id: "api-credits", label: "API credits" },
  { id: "cloud", label: "Cloud infrastructure" },
  { id: "dev-tools", label: "Developer tools" },
  { id: "advertising", label: "Advertising" },
  { id: "data", label: "Data and research" },
  { id: "hardware", label: "Hardware" },
  { id: "office", label: "Office supplies" },
  { id: "contractors", label: "Contractor services" },
  { id: "travel", label: "Travel" },
  { id: "events", label: "Events" },
  { id: "telecom", label: "Phone and messaging" },
  { id: "training", label: "Training" },
  { id: "gift-cards", label: "Gift cards" },
  { id: "crypto", label: "Crypto and tokens" },
];

export const CATEGORY_LABEL = Object.fromEntries(
  CATEGORIES.map((category) => [category.id, category.label]),
) as Record<CategoryId, string>;
