import type { AccountFlag, Contact, Customer } from "@/lib/types";
import { LAST_PAID } from "./last-paid";

const lastPaid = (id: string): Customer["lastPaid"] =>
  Object.fromEntries((LAST_PAID[id] ?? []).map(([skuId, price, daysAgo]) => [skuId, { price, daysAgo }]));

const contact = (name: string, email: string, phone: string): Contact => ({ name, email, phone });

const needsPo = (note: string): AccountFlag => ({ kind: "po-required", note });
const onHold = (note: string): AccountFlag => ({ kind: "credit-hold", note });
const shipsComplete = (note: string): AccountFlag => ({ kind: "ship-complete", note });

/** Every company and person here is made up. Email uses .example, phones 555-01xx. */
const ACCOUNTS: Omit<Customer, "lastPaid">[] = [
  {
    id: "C-1042", name: "Dorsey Mechanical", trade: "HVAC contractor", tier: "contract",
    contacts: [
      contact("Mike Dorsey", "mike@dorseymech.example", "815-555-0113"),
      contact("Angie Dorsey", "office@dorseymech.example", "815-555-0114"),
    ],
    domains: ["dorseymech.example"], branch: "RFD", terms: "Net 30", taxExempt: false,
    address: ["Dorsey Mechanical", "2214 Kilburn Avenue", "Rockford, IL 61101"],
  },
  {
    id: "C-1057", name: "Halloran & Pike Electric", trade: "Electrical contractor", tier: "key",
    contacts: [
      contact("Denise Okafor", "denise.okafor@halloranpike.example", "815-555-0121"),
      contact("Rick Pike", "rick@hpelectric.example", "815-555-0122"),
      contact("Sam Brandvold", "sam.brandvold@halloranpike.example", "815-555-0123"),
    ],
    domains: ["halloranpike.example", "hpelectric.example"], branch: "RFD", terms: "2% 10, Net 30", taxExempt: false,
    address: ["Halloran & Pike Electric", "4180 Riverside Commerce Drive", "Loves Park, IL 61111"],
  },
  {
    id: "C-1063", name: "Pellworth Electric", trade: "Electrical contractor", tier: "contract",
    contacts: [
      contact("Kurt Vossberg", "kurt@pellworthelectric.example", "608-555-0131"),
      contact("Jenna Stahl", "jstahl@pellworthelectric.example", "608-555-0132"),
    ],
    domains: ["pellworthelectric.example"], branch: "MSN", terms: "Net 30", taxExempt: false,
    address: ["Pellworth Electric", "1907 Tennant Court", "Madison, WI 53713"],
  },
  {
    id: "C-1071", name: "Pellwood Electric", trade: "Electrical contractor", tier: "standard",
    contacts: [contact("Gary Lindqvist", "gary@pellwoodelectric.example", "815-555-0127")],
    domains: ["pellwoodelectric.example"], branch: "RFD", terms: "Net 30", taxExempt: false,
    address: ["Pellwood Electric", "912 Ralston Road", "Machesney Park, IL 61115"],
  },
  {
    id: "C-1088", name: "Kettleridge Mechanical", trade: "Mechanical contractor", tier: "key",
    contacts: [
      contact("Priya Raman", "priya.raman@kettleridge.example", "608-555-0141"),
      contact("Owen Tibbets", "otibbets@kettleridge.example", "608-555-0142"),
    ],
    domains: ["kettleridge.example"], branch: "MSN", terms: "2% 10, Net 30", taxExempt: false,
    address: ["Kettleridge Mechanical", "1350 Bird Creek Parkway", "Sun Prairie, WI 53590"],
  },
  {
    id: "C-1096", name: "Northcut Refrigeration", trade: "Refrigeration contractor", tier: "contract",
    contacts: [
      contact("Luis Ocampo", "luis@northcutrefrig.example", "815-555-0151"),
      contact("Beto Salinas", "beto@northcutrefrig.example", "815-555-0152"),
    ],
    domains: ["northcutrefrig.example"], branch: "RFD", terms: "Net 30", taxExempt: false,
    address: ["Northcut Refrigeration", "605 Harvester Lane", "Belvidere, IL 61008"],
  },
  {
    id: "C-1103", name: "Bluffline Mechanical", trade: "HVAC contractor", tier: "contract",
    contacts: [
      contact("Carla Nygaard", "carla@blufflinemech.example", "563-555-0161"),
      contact("Javier Ruiz", "javier@blufflinemech.example", "563-555-0162"),
      contact("Dustin Hale", "dustin@blufflinemech.example", "563-555-0163"),
    ],
    domains: ["blufflinemech.example"], branch: "DBQ", terms: "Net 30", taxExempt: false,
    address: ["Bluffline Mechanical", "2890 Quarry Bluff Road", "Dubuque, IA 52001"],
  },
  {
    id: "C-1119", name: "Marrow Creek Community Schools", trade: "School district", tier: "contract",
    contacts: [
      contact("Warren Ott", "wott@marrowcreekschools.example", "815-555-0164"),
      contact("Linda Faye Burke", "lburke@marrowcreekschools.example", "815-555-0165"),
    ],
    domains: ["marrowcreekschools.example"], branch: "RFD", terms: "Net 45", taxExempt: true,
    address: ["Marrow Creek Community Schools", "Facilities Office, 300 Academy Street", "Byron, IL 61010"],
    flags: [needsPo("The business office pays only invoices with a district PO number on them.")],
  },
  {
    id: "C-1126", name: "Yahara Valley Medical Center", trade: "Hospital", tier: "key",
    contacts: [
      contact("Teresa Lindholm", "tlindholm@yaharavalleymed.example", "608-555-0151"),
      contact("Greg Sato", "gsato@yaharavalleymed.example", "608-555-0152"),
    ],
    domains: ["yaharavalleymed.example"], branch: "MSN", terms: "Net 45", taxExempt: true,
    address: ["Yahara Valley Medical Center", "Plant Operations, 2600 Lakeland Crossing", "Monona, WI 53716"],
    flags: [needsPo("Receiving refuses anything without a PO number on the packing slip.")],
  },
  {
    id: "C-1134", name: "Larkmoor Foods", trade: "Food plant", tier: "key",
    contacts: [
      contact("Ron Castellano", "rcastellano@larkmoorfoods.example", "815-555-0171"),
      contact("Mei Tran", "mtran@larkmoorfoods.example", "815-555-0173"),
    ],
    domains: ["larkmoorfoods.example"], branch: "RFD", terms: "Net 45", taxExempt: true,
    address: ["Larkmoor Foods", "1475 Prairie Works Drive", "Rochelle, IL 61068"],
    flags: [needsPo("Accounts payable rejects invoices without a PO number.")],
  },
  {
    id: "C-1141", name: "Tillery Machine Works", trade: "Machine shop", tier: "standard",
    contacts: [
      contact("Bud Tillery", "bud@tillerymachine.example", "815-555-0176"),
      contact("Connie Tillery", "connie@tillerymachine.example", "815-555-0177"),
    ],
    domains: ["tillerymachine.example"], branch: "RFD", terms: "Net 30", taxExempt: true,
    address: ["Tillery Machine Works", "2751 Blackhawk Spur", "Rockford, IL 61109"],
  },
  {
    id: "C-1158", name: "Kishwaukee Prairie Grain", trade: "Grain co-op", tier: "standard",
    contacts: [
      contact("Elaine Dvorak", "elaine@kpgrain.example", "815-555-0181"),
      contact("Wes Hagemann", "wes@kpgrain.example", "815-555-0182"),
    ],
    domains: ["kpgrain.example"], branch: "RFD", terms: "Net 30", taxExempt: true,
    address: ["Kishwaukee Prairie Grain", "21940 Elevator Road", "Malta, IL 60150"],
  },
  {
    id: "C-1165", name: "Corbin Lane Properties", trade: "Property manager", tier: "standard",
    contacts: [
      contact("Shawna Beck", "shawna@corbinlane.example", "608-555-0157"),
      contact("Marcus Hill", "marcus@corbinlane.example", "608-555-0158"),
    ],
    domains: ["corbinlane.example"], branch: "MSN", terms: "Net 30", taxExempt: false,
    address: ["Corbin Lane Properties", "1680 Corbin Lane", "Fitchburg, WI 53711"],
  },
  {
    id: "C-1172", name: "Ledgerock Signs", trade: "Sign company", tier: "standard",
    contacts: [contact("Nate Abrams", "nate@ledgerocksigns.example", "608-555-0163")],
    domains: ["ledgerocksigns.example"], branch: "MSN", terms: "Net 30", taxExempt: true,
    address: ["Ledgerock Signs", "3325 Kellogg Spur", "Janesville, WI 53546"],
  },
  {
    id: "C-1180", name: "Vern Tackett Heating & Air", trade: "HVAC contractor, one truck", tier: "counter",
    contacts: [contact("Vern Tackett", "vern.tackett56@mailhaven.example", "815-555-0186")],
    domains: [], branch: "DBQ", terms: "Card on file", taxExempt: false,
    address: ["Vern Tackett Heating & Air", "118 Sycamore Hollow", "East Dubuque, IL 61025"],
  },
  {
    id: "C-1197", name: "Marchbank Builders", trade: "General contractor", tier: "standard",
    contacts: [
      contact("Dana Whitlock", "dana.whitlock@marchbankbuilders.example", "608-555-0168"),
      contact("Cole Ransom", "cole.ransom@marchbankbuilders.example", "608-555-0169"),
    ],
    domains: ["marchbankbuilders.example"], branch: "MSN", terms: "Net 30", taxExempt: false,
    address: ["Marchbank Builders", "6815 Stone Quarry Way", "Middleton, WI 53562"],
    flags: [shipsComplete("Each release goes out complete. The site turns partial loads away.")],
  },
  {
    id: "C-1204", name: "Dunleith Plumbing & Heating", trade: "Plumbing and heating contractor", tier: "standard",
    contacts: [contact("Pat Moran", "pat@dunleithph.example", "815-555-0191")],
    domains: ["dunleithph.example"], branch: "DBQ", terms: "Net 30", taxExempt: false,
    address: ["Dunleith Plumbing & Heating", "905 Wharf Street", "East Dubuque, IL 61025"],
    flags: [onHold("Two invoices are more than 90 days late. Accounting releases each shipment.")],
  },
  {
    id: "C-1211", name: "Riverward Electric", trade: "Electrical contractor", tier: "contract",
    contacts: [
      contact("Deb Kessler", "deb@riverwardelectric.example", "563-555-0171"),
      contact("Kyle Amundson", "kyle@riverwardelectric.example", "563-555-0172"),
    ],
    domains: ["riverwardelectric.example"], branch: "DBQ", terms: "Net 30", taxExempt: false,
    address: ["Riverward Electric", "1104 Bluff Landing Road", "Bellevue, IA 52031"],
  },
  {
    id: "C-1228", name: "Halden Dairy Systems", trade: "Dairy equipment service", tier: "standard",
    contacts: [
      contact("Arne Halden", "arne@haldendairy.example", "608-555-0176"),
      contact("Jodi Krause", "jodi@haldendairy.example", "608-555-0177"),
    ],
    domains: ["haldendairy.example"], branch: "MSN", terms: "Net 30", taxExempt: false,
    address: ["Halden Dairy Systems", "W4820 Halden Lane", "Monroe, WI 53566"],
  },
  {
    id: "C-1236", name: "Wexler Controls", trade: "Control panel builder", tier: "contract",
    contacts: [
      contact("Simon Wexler", "simon@wexlercontrols.example", "608-555-0181"),
      contact("Irene Cho", "irene.cho@wexlercontrols.example", "608-555-0182"),
    ],
    domains: ["wexlercontrols.example"], branch: "MSN", terms: "Net 30", taxExempt: true,
    address: ["Wexler Controls", "4630 Innovation Loop", "DeForest, WI 53532"],
  },
  {
    id: "C-1243", name: "Vandermoor Electric", trade: "Electrical contractor", tier: "counter",
    contacts: [contact("Kip Vandermoor", "kip@vandermoorelectric.example", "815-555-0193")],
    domains: ["vandermoorelectric.example"], branch: "RFD", terms: "Net 15", taxExempt: false,
    address: ["Vandermoor Electric", "338 West Galena Court", "Freeport, IL 61032"],
    flags: [onHold("Over the credit limit. Cash or card until the balance is paid down.")],
  },
  {
    id: "C-1250", name: "Ferncliff Senior Living", trade: "Senior living community", tier: "standard",
    contacts: [contact("Joyce Adair", "jadair@ferncliffsenior.example", "563-555-0183")],
    domains: ["ferncliffsenior.example"], branch: "DBQ", terms: "Net 30", taxExempt: false,
    address: ["Ferncliff Senior Living", "3400 Ferncliff Drive", "Dubuque, IA 52002"],
    flags: [shipsComplete("One delivery per order. The loading dock is booked by the hour.")],
  },
  {
    id: "C-1267", name: "Village of Pine Hollow", trade: "Village public works", tier: "standard",
    contacts: [
      contact("Stan Becker", "sbecker@pinehollowvillage.example", "815-555-0197"),
      contact("Rosalind Pruitt", "rpruitt@pinehollowvillage.example", "815-555-0198"),
    ],
    domains: ["pinehollowvillage.example"], branch: "RFD", terms: "Net 45", taxExempt: true,
    address: ["Village of Pine Hollow", "Public Works Garage, 15 Depot Street", "Pine Hollow, IL 61088"],
  },
  {
    id: "C-1274", name: "Harrowgate Cold Storage", trade: "Cold storage warehouse", tier: "counter",
    contacts: [contact("Tony Marek", "tony@harrowgatecold.example", "815-555-0187")],
    domains: ["harrowgatecold.example"], branch: "RFD", terms: "Net 15", taxExempt: false,
    address: ["Harrowgate Cold Storage", "5110 Falcon Bend", "Rockford, IL 61109"],
  },
  {
    id: "C-1281", name: "Mound Ridge Quarry", trade: "Stone quarry", tier: "standard",
    contacts: [
      contact("Jim Stroud", "jim@moundridgequarry.example", "563-555-0191"),
      contact("Kathy Leun", "kathy@moundridgequarry.example", "563-555-0192"),
    ],
    domains: ["moundridgequarry.example"], branch: "DBQ", terms: "Net 30", taxExempt: false,
    address: ["Mound Ridge Quarry", "17820 Mound Ridge Road", "Peosta, IA 52068"],
  },
  {
    id: "C-1298", name: "Calder Mill Packaging", trade: "Packaging plant", tier: "contract",
    contacts: [
      contact("Beth Rasmussen", "brasmussen@caldermill.example", "608-555-0187"),
      contact("Phil Nakamura", "pnakamura@caldermill.example", "608-555-0188"),
    ],
    domains: ["caldermill.example"], branch: "MSN", terms: "Net 30", taxExempt: true,
    address: ["Calder Mill Packaging", "300 Calder Mill Road", "Edgerton, WI 53534"],
  },
];

export const CUSTOMERS: Customer[] = ACCOUNTS.map((account) => ({ ...account, lastPaid: lastPaid(account.id) }));
