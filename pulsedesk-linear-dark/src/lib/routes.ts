/** Every internal URL. Import from here rather than typing paths. */
export const ROUTES = {
  overview: "/",
  inbox: "/inbox",
  pipeline: "/pipeline",
  contacts: "/contacts",
  contact: (leadId: string) => `/contacts/${leadId}`,
  sequences: "/sequences",
  simulator: "/simulator",
  roi: "/roi",
  pricing: "/pricing",
  scripts: "/scripts",
  /** Accepts ?v=medspa&business=...&contact=...&city=... then opens beat one. */
  present: "/present",
} as const;
