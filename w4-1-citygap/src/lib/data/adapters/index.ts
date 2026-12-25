import { censusProfile } from "./census-profile";
import { openStreetMap } from "./openstreetmap";
import { torontoLicences } from "./toronto-licences";

/** Public sources that are ready to be connected. Nothing calls them yet. */
export const FEEDS = [censusProfile, openStreetMap, torontoLicences] as const;

export { censusProfile, openStreetMap, torontoLicences };
export * from "./types";
