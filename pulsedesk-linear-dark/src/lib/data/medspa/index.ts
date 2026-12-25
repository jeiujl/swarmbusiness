import type { DiaryEntry, Industry } from "../author";
import type { Schedule } from "../calendar";
import { config } from "./config";
import { leads } from "./leads";
import { others } from "./others";
import { sequences } from "./sequences";

/** Closed Sunday and Monday. Nothing starts after 3 on a Saturday. */
const schedule: Schedule = {
  hours: [null, null, [9, 18], [9, 18], [9, 18], [9, 18], [9, 16]],
  workdays: [2, 3, 4, 5, 6],
  starts: [
    "9:00",
    "9:45",
    "10:30",
    "11:15",
    "12:00",
    "13:00",
    "13:45",
    "14:30",
    "15:00",
    "15:45",
    "16:30",
    "17:15",
  ],
};

/** Regulars take 20 to 30 minutes with their own provider. Only Kristen, Bianca and Megan treat. */
const diary: DiaryEntry[] = [
  { day: -1, time: "9:45", minutes: 60, with: "megan", title: "HydraFacial", customer: "Janet Pruss" },
  { day: -1, time: "10:30", minutes: 30, with: "bianca", title: "Tox, returning patient", customer: "Allegra Fine" },
  { day: 0, time: "9:00", minutes: 30, with: "bianca", title: "Tox, returning patient", customer: "Kim Osterberg" },
  { day: 0, time: "9:45", minutes: 60, with: "megan", title: "HydraFacial", customer: "Robin Estes" },
  { day: 0, time: "10:30", minutes: 60, with: "kristen", title: "Filler, returning patient", customer: "Judith Amsel" },
  { day: 0, time: "13:00", minutes: 45, with: "megan", title: "Laser hair removal, 4 of 6", customer: "Tori Beckham-Lee" },
  { day: 0, time: "14:30", minutes: 30, with: "bianca", title: "Two-week check", customer: "Marnie Oliver" },
  { day: 0, time: "15:45", minutes: 30, with: "kristen", title: "Tox, returning patient", customer: "Stacy Ambrose" },
  { day: 1, time: "10:30", minutes: 30, with: "bianca", title: "Tox, returning patient", customer: "Paula Drennan" },
  { day: 1, time: "9:45", minutes: 45, with: "megan", title: "BBL, session 2 of 3", customer: "Howard Kessel" },
  { day: 1, time: "11:15", minutes: 60, with: "kristen", title: "Filler, returning patient", customer: "Deb Santangelo" },
  { day: 1, time: "13:00", minutes: 60, with: "megan", title: "HydraFacial", customer: "Nicole Abbott" },
  { day: 2, time: "9:00", minutes: 30, with: "kristen", title: "Tox, returning patient", customer: "Gretchen Moss" },
  { day: 2, time: "13:00", minutes: 75, with: "bianca", title: "SkinPen, session 2 of 3", customer: "Leah Friedland" },
  { day: 2, time: "10:30", minutes: 45, with: "megan", title: "Laser hair removal, 2 of 6", customer: "Dani Alvarez" },
  { day: 3, time: "11:15", minutes: 30, with: "bianca", title: "Tox, returning patient", customer: "Suzanne Kittredge" },
  { day: 3, time: "13:45", minutes: 60, with: "kristen", title: "Sculptra, session 2", customer: "Bev Halloran" },
  { day: 4, time: "11:15", minutes: 60, with: "megan", title: "HydraFacial", customer: "Christa Boyle" },
  { day: 5, time: "9:45", minutes: 30, with: "bianca", title: "Tox, returning patient", customer: "Ramona Ellery" },
];

export const medspa: Industry = {
  config,
  schedule,
  premises: "Scottsdale clinic",
  contacts: [...leads, ...others],
  diary,
  sequences,
};
