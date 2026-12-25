import type { LedgerEntry } from "../entry";
import { approvedBy, deniedBy, orders } from "./helpers";

/** Every booking is its own item, named by place and date, so two trips are never taken for the same purchase. */
const flight = (to: string, date: string) =>
  ({ vendor: "delta", category: "travel", itemKey: `flight-${to}-${date}` }) as const;
const rooms = (city: string, date: string) =>
  ({ vendor: "marriott", category: "travel", itemKey: `rooms-${city}-${date}` }) as const;
const rental = (place: string, date: string) =>
  ({ vendor: "enterprise", category: "travel", itemKey: `rental-${place}-${date}` }) as const;
const train = (to: string, date: string) =>
  ({ vendor: "amtrak", category: "travel", itemKey: `train-${to}-${date}` }) as const;

export const TRAVEL: readonly LedgerEntry[] = orders("travel", [
  {
    key: "savannah-flight-july", at: "2026-07-08 09:17", ...flight("savannah", "2026-07-20"),
    item: "Flight, Harrisburg to Savannah, July 20", amountCents: 412_60,
    justification: "Wendell inspects the new trailer bays on July 21.",
  },
  {
    key: "savannah-room-july", at: "2026-07-08 09:31", ...rooms("savannah", "2026-07-20"),
    item: "Room in Savannah, 2 nights, July 20", amountCents: 318_00,
    justification: "Two nights at the $159 rate for the trailer bay inspection.",
  },
  {
    key: "cargo-van-july", at: "2026-07-22 13:08", ...rental("carlisle", "2026-07-27"),
    item: "Cargo van, Carlisle, 3 days", amountCents: 264_30,
    justification: "Moves the old dispatch desks to storage from July 27.",
  },
  {
    key: "philadelphia-train-august", at: "2026-07-28 11:31", ...train("philadelphia", "2026-08-04"),
    item: "Train to Philadelphia, 2 people, August 4", amountCents: 124_00,
    justification: "Caleb and Elin meet a food importer near the station.",
  },
  {
    key: "buffalo-flights-august", at: "2026-08-06 14:45", ...flight("buffalo", "2026-08-17"),
    item: "Flights, Harrisburg to Buffalo, 2 people, August 17", amountCents: 688_40,
    justification: "Luis and a trainer open the claims desk in Buffalo.",
  },
  {
    key: "buffalo-rooms-august", at: "2026-08-06 14:58", ...rooms("buffalo", "2026-08-17"),
    item: "2 rooms in Buffalo, 3 nights, August 17", amountCents: 852_00,
    justification: "Same trip as the Buffalo flights. $142 a night, walking distance from the terminal.",
  },
  {
    key: "workshop-rooms", at: "2026-08-25 10:52", ...rooms("harrisburg", "2026-09-14"),
    item: "9 rooms in Harrisburg, 2 nights, September 14", amountCents: 2_682_00,
    justification: "Nine dispatch leads from Buffalo and Savannah come in for the two-day workshop.",
    verdicts: [
      approvedBy(
        "marisol-vega", "2026-08-25 14:18",
        "Cheaper than sending trainers to both sites. $149 is our agreed rate.",
      ),
    ],
  },
  {
    key: "buffalo-car-september", at: "2026-09-02 09:35", ...rental("buffalo", "2026-09-08"),
    item: "SUV, Buffalo airport, 4 days", amountCents: 347_16,
    justification: "Elin meets four customs brokers near the border between September 8 and 11.",
  },
  {
    key: "atlanta-flight-september", at: "2026-09-08 11:44", ...flight("atlanta", "2026-09-22"),
    item: "Flight, Harrisburg to Atlanta, September 22", amountCents: 386_20,
    justification: "Priyanka attends a user group for the dispatch database.",
  },
  {
    key: "atlanta-room-september", at: "2026-09-08 11:52", ...rooms("atlanta", "2026-09-22"),
    item: "Room in Atlanta, 1 night, September 22", amountCents: 179_00,
    justification: "The user group runs over two days.",
  },
  {
    key: "atlanta-flight-again", at: "2026-09-10 16:07", ...flight("atlanta", "2026-09-22"),
    item: "Flight, Harrisburg to Atlanta, September 22", amountCents: 386_20,
    justification: "Priyanka's calendar shows the Atlanta user group without a flight.",
    verdicts: [
      deniedBy("marisol-vega", "2026-09-10 16:41", "Booked on Tuesday. Her calendar was not updated, that is all."),
    ],
  },
  {
    key: "new-york-train-october", at: "2026-09-21 10:29", ...train("new-york", "2026-10-01"),
    item: "Train to New York, October 1", amountCents: 146_00,
    justification: "Tobias meets the bank about the equipment loan.",
  },
  {
    key: "savannah-flights-october", at: "2026-09-30 13:19", ...flight("savannah", "2026-10-19"),
    item: "Flights, Harrisburg to Savannah, 3 people, October 19", amountCents: 1_265_40,
    justification: "Three auditors for the yearly safety audit of the Savannah terminal.",
  },
  {
    key: "savannah-rooms-october", at: "2026-10-01 10:07", ...rooms("savannah", "2026-10-19"),
    item: "3 rooms in Savannah, 2 nights, October 19", amountCents: 954_00,
    justification: "Rooms for the safety audit team, at the agreed $159.",
  },
  {
    key: "savannah-van-october", at: "2026-10-01 10:18", ...rental("savannah", "2026-10-19"),
    item: "Minivan, Savannah airport, 3 days", amountCents: 292_47,
    justification: "One vehicle for all three auditors and their equipment.",
  },
  {
    key: "chicago-flight-november", at: "2026-10-14 14:31", ...flight("chicago", "2026-11-03"),
    item: "Flight, Harrisburg to Chicago, November 3", amountCents: 338_90,
    justification: "Elin sees two rate data companies in one day and flies back that evening.",
  },
  {
    key: "philadelphia-train-november", at: "2026-10-27 09:58", ...train("philadelphia", "2026-11-10"),
    item: "Train to Philadelphia, 4 people, November 10", amountCents: 248_00,
    justification: "Sales walks a cold storage customer through the winter schedule.",
  },
  {
    key: "trade-show-truck", at: "2026-10-30 11:20", ...rental("harrisburg", "2026-11-04"),
    item: "Box truck, Harrisburg, 2 days", amountCents: 318_64,
    justification: "Takes the trade show booth to Baltimore on November 4 and back.",
  },
  {
    key: "buffalo-flights-december", at: "2026-11-19 14:03", ...flight("buffalo", "2026-12-07"),
    item: "Flights, Harrisburg to Buffalo, 2 people, December 7", amountCents: 702_80,
    justification: "Two technicians fit the new network switches on December 8.",
  },
  {
    key: "buffalo-rooms-december", at: "2026-11-19 14:17", ...rooms("buffalo", "2026-12-07"),
    item: "2 rooms in Buffalo, 2 nights, December 7", amountCents: 568_00,
    justification: "For the two technicians. Same $142 rate as in August.",
  },
  {
    key: "stranded-driver-car", at: "2026-11-30 21:36", ...rental("scranton", "2026-11-30"),
    item: "SUV, Scranton, 3 days", amountCents: 281_49,
    justification: "A truck broke down on I-81 and the driver needs to get home tonight.",
    verdicts: [
      approvedBy("marisol-vega", "2026-12-01 08:04", "A stranded driver should not wait for me. Samir, call me next time."),
    ],
  },
  {
    key: "savannah-flights-december", at: "2026-12-01 10:21", ...flight("savannah", "2026-12-14"),
    item: "Flights, Harrisburg to Savannah, 2 people, December 14", amountCents: 896_60,
    justification: "Hannah and a recruiter interview 19 drivers in Savannah.",
  },
  {
    key: "savannah-rooms-december", at: "2026-12-01 10:36", ...rooms("savannah", "2026-12-14"),
    item: "2 rooms in Savannah, 3 nights, December 14", amountCents: 954_00,
    justification: "Three nights, because the interviews run through December 17.",
  },
  {
    key: "savannah-car-december", at: "2026-12-04 13:52", ...rental("savannah", "2026-12-14"),
    item: "Compact SUV, Savannah airport, 3 days", amountCents: 289_53,
    justification: "Interviews are at the terminal and at two truck stops.",
  },
  {
    key: "detroit-flight-january", at: "2026-12-08 09:26", ...flight("detroit", "2027-01-06"),
    item: "Flight, Harrisburg to Detroit, January 6", amountCents: 361_20,
    justification: "Wendell sees the 2027 trailers before we order six of them.",
  },
  {
    key: "detroit-room-january", at: "2026-12-08 09:34", ...rooms("detroit", "2027-01-06"),
    item: "Room in Detroit, 1 night, January 6", amountCents: 172_00,
    justification: "The trailer plant visit starts at 7 AM on January 7.",
  },
  {
    key: "atlanta-flights-january", at: "2026-12-11 14:38", ...flight("atlanta", "2027-01-12"),
    item: "Flights, Harrisburg to Atlanta, 3 people, January 12", amountCents: 1_225_80,
    justification: "Three salespeople visit eight shippers in the Southeast over three days.",
  },
  {
    key: "driver-class-rooms", at: "2026-12-15 11:34", ...rooms("harrisburg", "2027-01-11"),
    item: "10 rooms in Harrisburg, 2 nights, January 11", amountCents: 2_880_00,
    justification: "Ten people in the January driver class live more than two hours away. $144 a night for the group.",
  },
  {
    key: "conference-flights", at: "2026-12-16 16:41", vendor: "delta", category: "travel",
    item: "Flights to the spring conference, 5 people", itemKey: "flights-spring-conference-2027", amountCents: 2_563_00,
    justification: "Caleb's team works the booth we reserved in November. $512.60 each.",
    verdicts: [
      deniedBy(
        "tobias-lindqvist", "2026-12-17 08:33",
        "I have not seen the staffing plan for this booth. Ask again once I have approved it.",
      ),
    ],
  },
  {
    key: "storage-van-december", at: "2026-12-17 10:24", ...rental("harrisburg", "2026-12-21"),
    item: "Cargo van, Harrisburg, 2 days", amountCents: 186_42,
    justification: "Takes the 2019 freight bills to storage, from Harrisburg on Monday and Carlisle on Tuesday.",
  },
  {
    key: "buffalo-room-december", at: "2026-12-17 10:31", ...rooms("buffalo", "2026-12-21"),
    item: "Room in Buffalo, 1 night, December 21", amountCents: 142_00,
    justification: "Wendell checks the tire chains in Buffalo before the first trucks leave at 5 AM.",
  },
]);
