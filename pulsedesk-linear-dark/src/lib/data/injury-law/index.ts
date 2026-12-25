import type { DiaryEntry, Industry } from "../author";
import type { Schedule } from "../calendar";
import { config } from "./config";
import { leads } from "./leads";
import { others } from "./others";
import { sequences } from "./sequences";

/** Attorneys take calls every half hour, and on Saturday from 10 to 2. */
const schedule: Schedule = {
  hours: [null, [8, 18], [8, 18], [8, 18], [8, 18], [8, 18], [10, 14]],
  workdays: [1, 2, 3, 4, 5],
  halfDays: [6],
  starts: [
    "9:00",
    "9:30",
    "10:00",
    "10:30",
    "11:00",
    "11:30",
    "13:00",
    "13:30",
    "14:00",
    "14:30",
    "15:00",
    "15:30",
    "16:00",
    "16:30",
    "17:00",
    "17:30",
  ],
};

const OFFICE = "Tampa office";
const COURTHOUSE = "Courthouse, downtown Tampa";

const diary: DiaryEntry[] = [
  { day: -1, time: "9:30", minutes: 30, with: "simon", title: "Free case review", customer: "Yolanda Pruss" },
  { day: -1, time: "15:00", minutes: 60, with: "judith", title: "Deposition prep", customer: "Harold Benning", location: OFFICE },
  { day: 0, time: "9:00", minutes: 30, with: "simon", title: "Free case review", customer: "Nate Calloway" },
  { day: 0, time: "10:00", minutes: 90, with: "judith", title: "Client meeting, offer received", customer: "Theresa Mundy", location: OFFICE },
  { day: 0, time: "13:30", minutes: 60, with: "yadira", title: "Sign-up at home, in Spanish", customer: "Rosa Elena Pagán", location: "Town 'n' Country" },
  { day: 0, time: "15:30", minutes: 30, with: "simon", title: "Free case review", customer: "Imani Walters" },
  { day: 1, time: "9:00", minutes: 180, with: "judith", title: "Mediation", customer: "Theresa Mundy", location: "Mediator's office, Tampa" },
  { day: 1, time: "15:00", minutes: 30, with: "simon", title: "Free case review", customer: "Bill Sandoval" },
  { day: 2, time: "11:00", minutes: 60, with: "simon", title: "Statement prep", customer: "Carla Dempsey", location: OFFICE },
  { day: 2, time: "13:00", minutes: 120, with: "judith", title: "Deposition", customer: "Harold Benning", location: OFFICE },
  { day: 2, time: "14:00", minutes: 30, with: "desmond", title: "Records review", customer: "Lorraine Beasley", location: OFFICE },
  { day: 3, time: "10:00", minutes: 60, with: "judith", title: "Hearing", customer: "Gerald Osborn", location: COURTHOUSE },
  { day: 3, time: "14:30", minutes: 30, with: "simon", title: "Free case review", customer: "Denise Ortega" },
  { day: 4, time: "10:30", minutes: 60, with: "yadira", title: "Sign-up at home", customer: "Earl Hutchins", location: "Plant City" },
  { day: 5, time: "9:30", minutes: 30, with: "simon", title: "Free case review", customer: "Monique Fairley" },
];

export const injuryLaw: Industry = {
  config,
  schedule,
  premises: "By phone",
  contacts: [...leads, ...others],
  diary,
  sequences,
};
