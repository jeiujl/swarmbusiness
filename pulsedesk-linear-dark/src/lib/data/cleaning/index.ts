import type { DiaryEntry, Industry } from "../author";
import type { Schedule } from "../calendar";
import { config } from "./config";
import { leads } from "./leads";
import { others } from "./others";
import { sequences } from "./sequences";

/** Walkthroughs in office hours, with somebody there to open the door and time to drive to the next one. */
const schedule: Schedule = {
  hours: [null, [8, 17], [8, 17], [8, 17], [8, 17], [8, 17], null],
  workdays: [1, 2, 3, 4, 5],
  starts: ["8:30", "10:00", "11:30", "13:00", "14:30", "16:00"],
};

const diary: DiaryEntry[] = [
  { day: -1, time: "10:00", minutes: 30, with: "darnell", title: "Monthly inspection", customer: "Surgery center", location: "Midtown" },
  { day: -1, time: "14:30", minutes: 45, with: "marisol", title: "Walkthrough", customer: "Private school", location: "Mint Hill" },
  { day: 0, time: "8:30", minutes: 30, with: "darnell", title: "Monthly inspection", customer: "Credit union branch", location: "Matthews" },
  { day: 0, time: "10:00", minutes: 30, with: "marisol", title: "Walkthrough", customer: "Law office", location: "Uptown" },
  { day: 0, time: "13:00", minutes: 30, with: "darnell", title: "Monthly inspection", customer: "Flex warehouse", location: "Arrowood" },
  { day: 1, time: "8:30", minutes: 30, with: "marisol", title: "Walkthrough", customer: "Property manager, 2 suites", location: "Dilworth" },
  { day: 1, time: "10:00", minutes: 30, with: "darnell", title: "Day 30 walk", customer: "Orthodontist", location: "Pineville" },
  { day: 1, time: "14:30", minutes: 30, with: "darnell", title: "Monthly inspection", customer: "Church offices", location: "Concord" },
  { day: 2, time: "10:00", minutes: 45, with: "marisol", title: "Walkthrough", customer: "Preschool", location: "Huntersville" },
  { day: 2, time: "13:00", minutes: 30, with: "darnell", title: "Monthly inspection", customer: "Engineering firm", location: "University City" },
  { day: 3, time: "8:30", minutes: 30, with: "darnell", title: "Day 60 walk", customer: "Veterinary office", location: "Fort Mill, SC" },
  { day: 3, time: "14:30", minutes: 30, with: "marisol", title: "Proposal review", customer: "Accounting firm", location: "SouthPark" },
  { day: 4, time: "10:00", minutes: 30, with: "darnell", title: "Monthly inspection", customer: "Call center", location: "Ballantyne" },
  { day: 5, time: "11:30", minutes: 30, with: "marisol", title: "Walkthrough", customer: "Bank branch", location: "Gastonia" },
];

export const cleaning: Industry = {
  config,
  schedule,
  contacts: [...leads, ...others],
  diary,
  sequences,
};
