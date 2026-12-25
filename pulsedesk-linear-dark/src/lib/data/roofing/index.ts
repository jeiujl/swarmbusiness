import type { DiaryEntry, Industry } from "../author";
import type { Schedule } from "../calendar";
import { config } from "./config";
import { leads } from "./leads";
import { others } from "./others";
import { sequences } from "./sequences";

/** People are home in two-hour windows. The last one starts at 3, so nobody is on a roof in the dark. */
const schedule: Schedule = {
  hours: [null, [8, 17], [8, 17], [8, 17], [8, 17], [8, 17], null],
  workdays: [1, 2, 3, 4, 5],
  starts: ["8:00", "10:00", "13:00", "15:00"],
  windowHours: 2,
};

const diary: DiaryEntry[] = [
  { day: -1, time: "8:00", minutes: 90, with: "kyle", title: "Tune-up, 2 systems", customer: "Ruth Ann Mabry", location: "Near Preston and Royal, Dallas" },
  { day: -1, time: "10:00", minutes: 60, with: "deshawn", title: "Final walk, new roof", customer: "Pete Gorman", location: "Near Forest and Marsh, Dallas" },
  { day: 0, time: "8:00", minutes: 60, with: "deshawn", title: "Final walk, new roof", customer: "Ines Villarreal", location: "Near Jupiter and Buckingham, Garland" },
  { day: 0, time: "8:00", minutes: 90, with: "kyle", title: "Tune-up, plan member", customer: "Howard Lentz", location: "Near Hillcrest and Arapaho, Richardson" },
  { day: 0, time: "10:00", minutes: 60, with: "deshawn", title: "Roof inspection", customer: "Tamika Boyd", location: "Near Wheatland and Hampton, DeSoto" },
  { day: 0, time: "13:00", minutes: 60, with: "deshawn", title: "Meet the adjuster", customer: "Phil Overton", location: "Near Miller and Rowlett Rd, Rowlett" },
  { day: 1, time: "10:00", minutes: 90, with: "kyle", title: "New system estimate", customer: "Leticia Barrera", location: "Near Cockrell Hill and Illinois, Dallas" },
  { day: 1, time: "8:00", minutes: 60, with: "deshawn", title: "Final walk, new roof", customer: "Owen Pratt", location: "Near Custer and 15th, Plano" },
  { day: 1, time: "13:00", minutes: 90, with: "kyle", title: "Tune-up, plan member", customer: "Sandra Kim", location: "Near Trinity Mills and Marsh, Carrollton" },
  { day: 2, time: "13:00", minutes: 90, with: "kyle", title: "Repair, part came in", customer: "Lonnie Baptiste", location: "Near Pioneer and Collins, Arlington" },
  { day: 2, time: "15:00", minutes: 60, with: "deshawn", title: "Roof inspection", customer: "Amy Tran", location: "Near Campbell and Shiloh, Garland" },
  { day: 3, time: "10:00", minutes: 60, with: "deshawn", title: "Meet the adjuster", customer: "Jerome Fields", location: "Near Bardin and Matlock, Arlington" },
  { day: 3, time: "8:00", minutes: 90, with: "kyle", title: "Tune-up, 2 systems", customer: "Beth Lindqvist", location: "Near Main and Lebanon, Frisco" },
  { day: 5, time: "10:00", minutes: 60, with: "deshawn", title: "Roof inspection", customer: "Curtis Vaughn", location: "Near Keller Pkwy and Rufe Snow, Keller" },
];

export const roofing: Industry = {
  config,
  schedule,
  contacts: [...leads, ...others],
  diary,
  sequences,
};
