import type { DiaryEntry, Industry } from "../author";
import type { Schedule } from "../calendar";
import { config } from "./config";
import { leads } from "./leads";
import { others } from "./others";
import { sequences } from "./sequences";

/** Estimates are half-hour slots, all day but lunch. */
const schedule: Schedule = {
  hours: [null, [8, 17], [8, 17], [8, 17], [8, 17], [8, 17], null],
  workdays: [1, 2, 3, 4, 5],
  starts: [
    "8:00",
    "8:30",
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
  ],
};

/** Cars come in early in the week and go home before the weekend. */
const DROP_OFFS = [1, 2];
const PICKUPS = [4, 5];

const CUSTOMERS = {
  dropOffs: ["Harriet Combs, 2019 CR-V", "Deshaun Ivory, 2021 Accord", "Peggy Lantz, 2018 Edge", "Arjun Mehta, 2022 Civic", "Bill Yoder, 2020 Silverado", "Tonya Briggs, 2017 Rogue"],
  pickups: ["Sheryl Kemp, 2020 Odyssey", "Marco Bianchi, 2019 Jetta", "Irene Schott, 2016 Fusion", "Damon Fields, 2023 Tucson", "Lucille Hart, 2018 Encore", "Ray Ansel, 2021 Ranger"],
};

/** One of each for today and the next five working days. Only the ones on the right weekday stay. */
const comingsAndGoings: DiaryEntry[] = [0, 1, 2, 3, 4, 5].flatMap((day): DiaryEntry[] => [
  { day, on: DROP_OFFS, time: "8:00", minutes: 30, with: "tasha", title: "Drop-off", customer: CUSTOMERS.dropOffs[day] },
  { day, on: DROP_OFFS, time: "9:30", minutes: 30, with: "tasha", title: "Drop-off", customer: CUSTOMERS.dropOffs[(day + 3) % 6] },
  { day, on: PICKUPS, time: "14:30", minutes: 30, with: "tasha", title: "Pickup", customer: CUSTOMERS.pickups[day] },
  { day, on: PICKUPS, time: "16:00", minutes: 30, with: "tasha", title: "Pickup", customer: CUSTOMERS.pickups[(day + 3) % 6] },
]);

const diary: DiaryEntry[] = [
  { day: -1, time: "9:00", minutes: 30, with: "matt", title: "Estimate", customer: "Jo Ellen Marsh, 2020 Equinox" },
  { day: -1, time: "13:00", minutes: 60, with: "luis", title: "Teardown", customer: "Vernon Tibbs, 2022 F-150" },
  { day: 0, time: "8:30", minutes: 30, with: "matt", title: "Estimate", customer: "Kendrick Sayers, 2019 Malibu" },
  { day: 0, time: "10:00", minutes: 60, with: "luis", title: "Teardown", customer: "Hugh Delaney, 2021 Explorer" },
  { day: 0, time: "11:00", minutes: 30, with: "matt", title: "Estimate", customer: "Nora Whitacre, 2018 Outback" },
  { day: 0, time: "14:00", minutes: 30, with: "matt", title: "Adjuster here for a supplement", customer: "Hugh Delaney, 2021 Explorer" },
  { day: 1, time: "11:00", minutes: 30, with: "matt", title: "Estimate", customer: "Curt Bauer, 2017 Ram 1500" },
  { day: 1, time: "13:00", minutes: 60, with: "luis", title: "Teardown", customer: "Adele Fisk, 2020 Escape" },
  { day: 2, time: "9:30", minutes: 30, with: "matt", title: "Estimate", customer: "Simone Achebe, 2023 CR-V" },
  { day: 2, time: "14:00", minutes: 60, with: "luis", title: "Teardown", customer: "Glenn Stroud, 2019 Traverse" },
  { day: 3, time: "10:00", minutes: 30, with: "matt", title: "Estimate", customer: "Bobbie Kern, 2016 Corolla" },
  { day: 4, time: "9:00", minutes: 30, with: "matt", title: "Estimate", customer: "Travis Nye, 2021 Sierra" },
  ...comingsAndGoings,
];

export const autoBody: Industry = {
  config,
  schedule,
  premises: "Columbus shop",
  contacts: [...leads, ...others],
  diary,
  sequences,
};
