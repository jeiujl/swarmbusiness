import type { SettingsSection } from "@/lib/settings-edit";

/** What each part of the screen is called, and the one line that says what it is for. */
export const SECTION_COPY: Readonly<Record<SettingsSection, { title: string; about: string }>> = {
  hours: {
    title: "Business hours",
    about: "A call missed outside these hours gets the after-hours text.",
  },
  greetings: {
    title: "First texts",
    about: "What a missed caller reads seconds after they hang up.",
  },
  questions: {
    title: "Intake questions",
    about: "Asked in this order. RingBack leaves out the ones that don’t fit the job.",
  },
  emergency: {
    title: "Emergency words",
    about: "One of these in a text makes the call an emergency.",
  },
  alerts: {
    title: "Owner alerts",
    about: "When RingBack tells the owner right away instead of leaving it on the board.",
  },
  area: {
    title: "Service area",
    about: "Where you drive. Callers from anywhere else are turned down politely.",
  },
  values: {
    title: "Job values",
    about: "What each job is worth to you. Every dollar figure in RingBack follows.",
  },
};
