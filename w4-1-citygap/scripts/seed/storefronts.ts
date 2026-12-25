import type { FrontageType, UnitCondition } from "../../src/lib/types";
import type { Fabric } from "./fabric";
import type { RoadClass } from "./inputs";
import type { ZoningRuleId } from "./zoning";

type Weighted<T> = readonly (readonly [T, number])[];
type Range = readonly [min: number, max: number];

/** Plain text, or text that only makes sense on some streets, at some sizes or after some tenants. */
export type Option =
  | string
  | {
      text: string;
      /** Only in the brick rows of an old main street, with lanes behind them. */
      oldRow?: true;
      fabric?: readonly Fabric[];
      areas?: readonly string[];
      /** Only after one of these tenants. */
      after?: readonly string[];
      /** Square feet. */
      from?: number;
      upTo?: number;
    };

/* Streets where buildings stand wall to wall, and roads with parking lots. */
const CENTRAL: readonly Fabric[] = ["main-street", "core", "condo"];
const WITH_PARKING: readonly Fabric[] = ["tower", "suburban"];

/**
 * A kind of storefront that exists in Toronto, with the size, shape, history, zoning and rent that
 * go together. Every generated vacancy is one of these, so its details agree with each other.
 *
 * Features may use {front} (feet of frontage), {street}, {station}, {ceiling}, {stalls} (parking of its
 * own), {lot} (shared parking), {seats}, {rooms}, {homes} and {floors}.
 */
export interface StorefrontKind {
  /** How common it is in each fabric. */
  weight: Partial<Record<Fabric, number>>;
  /** Exists only beside a mall, on employment lands or at a station entrance. */
  only?: "mall" | "employment" | "station";
  roads: readonly RoadClass[];
  sqft: Range;
  /** Where one fabric only has smaller buildings. */
  sqftIn?: Partial<Record<Fabric, Range>>;
  /** Depth in feet, which with the size gives the frontage. */
  depth: Range;
  frontage: Weighted<FrontageType>;
  condition: Weighted<UnitCondition>;
  /** Asking rent as a multiple of the going rate for the neighborhood, before size and corner. */
  rent: number;
  /** Taxes and operating costs on top of the usual share, dollars per square foot. */
  extraCosts?: number;
  daysVacant: Range;
  /** Empty for buildings that were never occupied. */
  previousUses: readonly Option[];
  /** One feature is drawn from some of these groups, in this order. */
  features: readonly (readonly Option[])[];
  zoning: Weighted<ZoningRuleId>;
  ceiling?: Range;
  /** Chance of a unit number, and how it is written. */
  unit?: { chance: number; label: "Unit" | "Suite" | "Kiosk"; numbers: Range };
}

const STREET_ZONING: Weighted<ZoningRuleId> = [
  ["mainStreet", 0.5], ["restaurantCap", 0.14], ["backsOntoHouses", 0.2], ["heritage", 0.1], ["localStrip", 0.06],
];
const PLAZA_ZONING: Weighted<ZoningRuleId> = [["plaza", 0.58], ["plazaParkingLimit", 0.26], ["localStrip", 0.16]];

export const STOREFRONT_KINDS = {
  smallShop: {
    weight: { "main-street": 30, core: 10, condo: 3, tower: 3, suburban: 3 },
    roads: ["major", "minor"],
    sqft: [720, 1_900], depth: [48, 84],
    frontage: [["main-street", 0.84], ["corner", 0.16]],
    condition: [["vanilla-box", 0.58], ["second-generation", 0.34], ["shell", 0.08]],
    rent: 1, daysVacant: [16, 420],
    previousUses: [
      "Gift shop", "Travel agency", "Shoe store", "Florist", "Tax preparer's office", "Stationery store", "Phone shop",
      "Toy store", "Jewelry store", "Pet supply store", "Hair salon", "Bridal shop", "Tailor shop", "Barbershop",
      "Nail salon", "Lighting store", "Camera shop", "Music store",
      ...["Vintage clothing store", "Used bookshop", "Picture framer", "Record shop", "Yarn shop", "Eyewear boutique",
        "Art gallery", "Comic book store", "Houseplant shop"].map((text) => ({ text, fabric: CENTRAL })),
    ],
    features: [
      [
        "Full basement, 7 ft clear", "Dry basement for storage, no charge", "Slab on grade, no basement",
        { text: "Two parking spaces at the rear", fabric: WITH_PARKING },
      ],
      [
        { text: "Rear door to the lane", oldRow: true },
        { text: "One parking space off the lane", oldRow: true },
        { text: "Original tin ceiling", oldRow: true },
        { text: "Exposed brick on both walls", oldRow: true },
        { text: "Hardwood floor in good shape", oldRow: true },
        "Rear yard for deliveries", "Open plan with one washroom",
      ],
      [
        "New front window and door", "{ceiling} ft ceilings", "Separate gas and hydro meters", "200 amp service",
        "HVAC replaced two years ago",
        { text: "Recessed entrance between two display windows", oldRow: true },
        { text: "Plumbed for {rooms} chairs", after: ["Hair salon", "Barbershop", "Nail salon"] },
      ],
    ],
    zoning: STREET_ZONING, ceiling: [9, 12],
  },
  restaurant: {
    weight: { "main-street": 14, core: 12, condo: 8, tower: 9, suburban: 10 },
    roads: ["major", "minor"],
    sqft: [1_050, 3_900], depth: [54, 98],
    frontage: [["main-street", 0.66], ["corner", 0.34]],
    condition: [["second-generation", 0.86], ["turnkey", 0.14]],
    rent: 1.05, extraCosts: 0.5, daysVacant: [22, 460],
    previousUses: [
      "Sushi restaurant", "Pizzeria", "Diner", "Noodle restaurant", "Barbecue restaurant", "Breakfast restaurant",
      "Family restaurant", "Dumpling restaurant", { text: "Fish and chip shop", upTo: 2_200 },
      { text: "Bistro", fabric: CENTRAL }, { text: "Tapas restaurant", fabric: CENTRAL },
      { text: "Roti shop", upTo: 1_800, fabric: WITH_PARKING }, { text: "Shawarma counter", upTo: 1_800 },
      { text: "Buffet restaurant", from: 2_600, fabric: WITH_PARKING },
    ],
    features: [
      ["Exhaust hood and make-up air in place", "12 ft exhaust hood with fire suppression", "8 ft exhaust hood, inspected last year"],
      ["Grease trap and floor drains in place", "Walk-in cooler stays", "Walk-in cooler and dish pit stay", "Basement prep kitchen"],
      ["Last open with {seats} seats", "Sidewalk patio used every summer", "Rear patio, permit needed to reopen", "Two washrooms, one barrier-free"],
    ],
    zoning: [["mainStreet", 0.56], ["restaurantCap", 0.18], ["heritage", 0.12], ["backsOntoHouses", 0.14]],
  },
  bar: {
    weight: { "main-street": 5, core: 4, suburban: 2 },
    roads: ["major", "minor"],
    sqft: [1_400, 4_600], depth: [60, 105],
    frontage: [["main-street", 0.6], ["corner", 0.4]],
    condition: [["second-generation", 0.84], ["turnkey", 0.16]],
    rent: 0.98, extraCosts: 0.5, daysVacant: [40, 620],
    previousUses: [
      "Pub", "Sports bar", { text: "Wine bar", fabric: CENTRAL }, { text: "Cocktail bar", fabric: CENTRAL },
      { text: "Live music bar", fabric: CENTRAL }, { text: "Karaoke bar", fabric: WITH_PARKING },
    ],
    features: [
      ["Bar and back bar stay", "Draught lines and keg cooler in the basement", "Bar with {seats} seats at last license"],
      ["Sidewalk patio used every summer", "Rear patio, permit needed to reopen", "Small kitchen with an 8 ft hood"],
      ["Upstairs room included", "Two washrooms, one barrier-free", "Sound insulation in the party wall"],
    ],
    zoning: [["mainStreet", 0.5], ["heritage", 0.24], ["backsOntoHouses", 0.26]],
  },
  cafe: {
    weight: { "main-street": 6, core: 6, condo: 5, tower: 2, suburban: 2 },
    roads: ["major", "minor", "collector"],
    sqft: [640, 1_850], depth: [42, 80],
    frontage: [["main-street", 0.62], ["corner", 0.38]],
    condition: [["second-generation", 0.72], ["turnkey", 0.28]],
    rent: 1.04, daysVacant: [12, 260],
    previousUses: ["Café", "Café", "Bakery", "Juice bar", "Ice cream parlor", "Bubble tea shop"],
    features: [
      [
        "Counter, sinks and plumbing in place",
        { text: "Espresso bar and pastry case stay", after: ["Café"] },
        { text: "Deck oven and proofer stay", after: ["Bakery"] },
      ],
      ["Window bar facing the street", "Folding front window", "South-facing front window", "Bench seating along one wall"],
      ["No exhaust, so no frying or grilling", "200 amp service", "Last open with {seats} seats"],
    ],
    zoning: STREET_ZONING,
  },
  bank: {
    weight: { "main-street": 5, core: 4, condo: 1, tower: 3, suburban: 5 },
    roads: ["major", "minor"],
    sqft: [2_800, 6_400], depth: [55, 92],
    frontage: [["corner", 0.78], ["main-street", 0.22]],
    condition: [["shell", 0.42], ["vanilla-box", 0.58]],
    rent: 1.04, extraCosts: 1.5, daysVacant: [110, 940],
    previousUses: ["Bank branch", "Bank branch", "Credit union branch"],
    features: [
      ["Vault still in place", "Vault door removed, vault room remains"],
      [
        "{ceiling} ft ceilings on the ground floor", "Glass on two sides",
        { text: "Stone front on the heritage register", oldRow: true },
      ],
      [
        "400 amp service", "Lower level available at half the rent", "Barrier-free entrance",
        { text: "Old drive-up window at the side", fabric: WITH_PARKING },
      ],
    ],
    zoning: [["mainStreet", 0.6], ["heritage", 0.2], ["backsOntoHouses", 0.2]], ceiling: [13, 19],
  },
  supermarket: {
    weight: { "main-street": 3, tower: 7, suburban: 8 },
    roads: ["major"],
    sqft: [12_500, 31_000], sqftIn: { "main-street": [10_500, 17_500] }, depth: [120, 190],
    frontage: [["plaza", 0.7], ["standalone", 0.3]],
    condition: [["second-generation", 0.7], ["vanilla-box", 0.3]],
    rent: 0.94, extraCosts: -1, daysVacant: [170, 980],
    previousUses: ["Supermarket", "Discount supermarket", "Independent supermarket"],
    features: [
      [
        "One truck-level dock and a compactor pad", { text: "Two truck-level docks", fabric: WITH_PARKING },
        { text: "Three truck-level docks", fabric: WITH_PARKING, from: 18_000 },
        { text: "Loading bay on the side street", oldRow: true },
      ],
      ["Refrigeration lines and floor drains in place", "Walk-in coolers stay, compressors removed"],
      [
        "{ceiling} ft clear height", "Landlord will divide",
        { text: "Shared lot for {lot} cars", fabric: WITH_PARKING },
        { text: "Top panel on the pylon sign", fabric: WITH_PARKING },
      ],
    ],
    zoning: [["plaza", 1]], ceiling: [15, 20],
  },
  showroom: {
    weight: { "main-street": 8, core: 3, tower: 1, suburban: 6 },
    roads: ["major", "minor"],
    sqft: [5_200, 13_500], depth: [88, 128],
    frontage: [["main-street", 0.74], ["corner", 0.26]],
    condition: [["vanilla-box", 0.76], ["shell", 0.24]],
    rent: 0.93, daysVacant: [80, 760],
    previousUses: [
      "Furniture showroom", "Discount store", "Hardware store", "Sporting goods store", "Appliance showroom",
      "Tile and carpet showroom", "Thrift store", "Fabric store", "Bedding store", "Restaurant supply store",
    ],
    features: [
      ["{front} ft of glass on {street}", "{ceiling} ft ceilings", "Few columns on the sales floor"],
      [
        "Drive-in door at the rear", { text: "Rear loading door off the lane", oldRow: true },
        { text: "Freight elevator to the basement", oldRow: true },
        { text: "Rear loading door", fabric: WITH_PARKING },
      ],
      [
        "Small lot at the rear", "400 amp service", { text: "Two storefronts joined, can be divided again", upTo: 9_000 },
        { text: "Full basement for stock", oldRow: true },
      ],
    ],
    zoning: [["mainStreet", 0.66], ["backsOntoHouses", 0.22], ["localStrip", 0.12]], ceiling: [11, 15],
  },
  drugstore: {
    weight: { "main-street": 4, core: 3, condo: 2, tower: 6, suburban: 7 },
    roads: ["major", "minor"],
    sqft: [4_600, 11_500], depth: [78, 118],
    frontage: [["plaza", 0.62], ["corner", 0.38]],
    condition: [["vanilla-box", 0.62], ["second-generation", 0.38]],
    rent: 0.98, extraCosts: 0.5, daysVacant: [60, 620],
    previousUses: ["Drugstore", "Liquor store", "Dollar store", "Electronics store", "Beer store", "Party supply store"],
    features: [
      [
        "Wide double doors at the front",
        { text: "Doors to both the parking lot and the street", fabric: WITH_PARKING },
        { text: "Walk-in cooler at the rear stays", after: ["Beer store", "Liquor store"] },
      ],
      ["Rear receiving door", "Truck-level dock shared with next door"],
      [
        "Ceiling grid and lighting in good order", { text: "Shared lot for {lot} cars", fabric: WITH_PARKING },
        { text: "Panel on the pylon sign", fabric: WITH_PARKING },
      ],
    ],
    zoning: [["plaza", 0.6], ["plazaParkingLimit", 0.2], ["mainStreet", 0.2]],
  },
  gym: {
    weight: { "main-street": 5, core: 6, condo: 6, tower: 3, suburban: 6 },
    roads: ["major", "minor"],
    sqft: [4_800, 17_500], depth: [80, 135],
    frontage: [["plaza", 0.42], ["condo-podium", 0.28], ["main-street", 0.3]],
    condition: [["second-generation", 0.82], ["turnkey", 0.18]],
    rent: 0.86, daysVacant: [45, 700],
    previousUses: [
      "Gym", { text: "Yoga studio", upTo: 6_500 }, { text: "Martial arts school", upTo: 8_000 },
      { text: "Dance school", upTo: 12_000 }, { text: "Billiards hall", from: 5_500 },
      { text: "Indoor playground", from: 7_000 },
    ],
    features: [
      [
        { text: "Showers and change rooms in place", after: ["Gym", "Yoga studio", "Martial arts school"] },
        { text: "Rubber floor and mirrors stay", after: ["Gym"] },
        { text: "Two studios with sprung floors", after: ["Dance school", "Yoga studio"] },
        { text: "Open floor with no columns", after: ["Billiards hall", "Martial arts school", "Indoor playground"] },
      ],
      ["{ceiling} ft clear height", "Upper level with its own street entrance", "Floor rated for free weights"],
      [
        "HVAC sized for a gym", { text: "Shared lot for {lot} cars", fabric: WITH_PARKING },
        { text: "Open around the clock under the last lease", after: ["Gym", "Billiards hall"] },
      ],
    ],
    zoning: [["mainStreet", 0.5], ["plaza", 0.5]], ceiling: [12, 18],
  },
  plazaUnit: {
    weight: { condo: 4, tower: 26, suburban: 25 },
    roads: ["major", "minor", "collector"],
    sqft: [940, 3_200], depth: [54, 82],
    frontage: [["plaza", 1]],
    condition: [["vanilla-box", 0.52], ["second-generation", 0.42], ["shell", 0.06]],
    rent: 0.96, daysVacant: [20, 520],
    previousUses: [
      "Dry cleaner", "Insurance office", "Nail salon", "Payday lender", "Tutoring center", "Travel agency", "Vape shop",
      "Optical store", "Shoe repair shop", "Phone shop", "Money transfer office", "Real estate office", "Pet groomer",
      "Video game store", "Party supply store", "Sewing machine store", "Tax preparer's office", "Uniform shop",
      "Driving school", "Bridal shop", "Computer repair shop",
    ],
    features: [
      ["Free parking at the door", "Shared lot for {lot} cars", "End unit with glass on two sides"],
      ["Panel on the pylon sign", "Wide fascia sign facing {street}", "Rear service door"],
      ["Ceiling grid and tile floor in place", "Open plan with one washroom", "HVAC replaced last year", "Can be joined with the unit next door"],
    ],
    zoning: PLAZA_ZONING,
    unit: { chance: 0.34, label: "Unit", numbers: [1, 24] },
  },
  podiumUnit: {
    weight: { "main-street": 6, core: 13, condo: 30, tower: 3, suburban: 4 },
    roads: ["major", "minor"],
    sqft: [880, 4_800], depth: [44, 78],
    frontage: [["condo-podium", 1]],
    condition: [["shell", 1]],
    rent: 1.06, extraCosts: 2.5, daysVacant: [40, 880],
    previousUses: [],
    features: [
      ["New building, never occupied"],
      ["{ceiling} ft ceilings to the slab", "Exhaust shaft to the roof", "No exhaust shaft, so no cooking", "HVAC rough-in at the unit"],
      ["{homes} apartments above", "Free customer parking for two hours", "Loading shared with the tower"],
    ],
    zoning: [["podium", 0.66], ["podiumNoLaundry", 0.34]], ceiling: [14, 21],
    unit: { chance: 0.38, label: "Unit", numbers: [1, 9] },
  },
  podiumAnchor: {
    weight: { "main-street": 2, core: 5, condo: 11, suburban: 2 },
    roads: ["major", "minor"],
    sqft: [7_500, 19_500], depth: [85, 130],
    frontage: [["condo-podium", 1]],
    condition: [["shell", 1]],
    rent: 0.98, extraCosts: 2, daysVacant: [90, 900],
    previousUses: [],
    features: [
      ["New building, never occupied"],
      ["Loading dock inside the building", "Freight elevator from the loading level", "{ceiling} ft ceilings to the slab"],
      ["{homes} apartments above", "Customer parking for {stalls} cars below"],
    ],
    zoning: [["podium", 0.74], ["podiumNoLaundry", 0.26]], ceiling: [16, 22],
  },
  mallUnit: {
    weight: { "main-street": 5, condo: 9, tower: 10, suburban: 9 }, only: "mall",
    roads: ["major", "minor", "collector"],
    sqft: [780, 5_600], depth: [50, 92],
    frontage: [["mall", 1]],
    condition: [["second-generation", 0.7], ["vanilla-box", 0.3]],
    rent: 1.22, extraCosts: 11, daysVacant: [30, 540],
    previousUses: [
      "Shoe store", "Children's clothing store", "Jewelry store", "Luggage store", "Toy store",
      "Women's clothing store", "Cosmetics store", "Cookware store", "Phone accessories store",
    ],
    features: [
      ["Near the main entrance", "Across from the food court", "Beside the transit entrance", "Lower level, by the escalators"],
      ["Storefront must follow the mall's design rules", "Mall hours apply seven days a week", "Percentage rent above a sales threshold"],
      ["Service corridor at the rear", "Sprinklers and ceiling in place"],
    ],
    zoning: [["mall", 1]],
    unit: { chance: 1, label: "Unit", numbers: [101, 268] },
  },
  stationKiosk: {
    weight: { "main-street": 3, core: 6, condo: 3, tower: 2, suburban: 1 }, only: "station",
    roads: ["major", "minor", "collector"],
    sqft: [460, 980], depth: [18, 32],
    frontage: [["transit-concourse", 1]],
    condition: [["vanilla-box", 0.6], ["second-generation", 0.4]],
    rent: 1.5, extraCosts: 6, daysVacant: [40, 640],
    previousUses: ["Newsstand", "Flower stand", "Smoothie bar", "Bakery counter", "Lottery counter"],
    features: [
      ["At the entrance to {station}", "Inside the gates at {station}"],
      ["Water and drain at the back wall", "No gas and no exhaust", "Roll-down shutter in place"],
    ],
    zoning: [["station", 1]],
    unit: { chance: 0.5, label: "Kiosk", numbers: [1, 6] },
  },
  padBuilding: {
    weight: { tower: 3, suburban: 7 },
    roads: ["major"],
    sqft: [1_700, 5_600], depth: [48, 78],
    frontage: [["standalone", 1]],
    condition: [["second-generation", 0.7], ["vanilla-box", 0.3]],
    rent: 1.08, extraCosts: 1, daysVacant: [50, 720],
    previousUses: ["Drive-through restaurant", "Family restaurant", "Bank branch", "Car rental office", "Doughnut shop"],
    features: [
      [
        { text: "Drive-through lane", after: ["Drive-through restaurant", "Doughnut shop", "Bank branch"] },
        { text: "Full kitchen with a 14 ft hood", after: ["Family restaurant"] },
        { text: "Two driveways on {street}", after: ["Car rental office"] },
      ],
      ["{stalls} parking spaces of its own"],
      ["Corner pylon sign", "Patio on the south side", "Visible from both directions"],
    ],
    zoning: [["plaza", 1]],
  },
  gasStation: {
    weight: { suburban: 2, tower: 1 },
    roads: ["major"],
    sqft: [1_300, 3_200], depth: [38, 58],
    frontage: [["standalone", 1]],
    condition: [["shell", 0.6], ["vanilla-box", 0.4]],
    rent: 0.96, extraCosts: 1, daysVacant: [180, 1_400],
    previousUses: ["Gas station", "Gas station with service bays", "Car wash"],
    features: [
      ["Two driveways on {street}", "Corner lot with two driveways"],
      ["{stalls} parking spaces of its own", "Tanks removed, clean-up report available"],
      [{ text: "Two bays with 12 ft doors", after: ["Gas station with service bays"] }, "Canopy can stay or go"],
    ],
    zoning: [["formerGasStation", 1]],
  },
  workshop: {
    weight: { "main-street": 5, condo: 4, suburban: 8 }, only: "employment",
    roads: ["minor", "collector", "local"],
    sqft: [4_200, 19_000], depth: [90, 165],
    frontage: [["standalone", 0.5], ["side-street", 0.5]],
    condition: [["shell", 0.3], ["vanilla-box", 0.7]],
    rent: 0.7, extraCosts: -3, daysVacant: [30, 480],
    previousUses: [
      "Print shop", "Cabinet workshop", "Auto parts distributor", "Film equipment rental", "Food distributor",
      "Flooring warehouse", "Garment factory", "Sign maker",
    ],
    features: [
      ["12 by 14 ft drive-in door", "Truck-level dock and a drive-in door", "Two truck-level docks"],
      ["{ceiling} ft clear height", "600 amp, 3-phase power", "Front office and showroom in place"],
      ["{stalls} parking spaces of its own", "Fenced yard at the rear", "Sprinklered"],
    ],
    zoning: [["employment", 1]], ceiling: [16, 24],
  },
  laundromat: {
    weight: { "main-street": 3, core: 1, tower: 5, suburban: 3 },
    roads: ["major", "minor"],
    sqft: [950, 3_300], depth: [52, 86],
    frontage: [["main-street", 0.55], ["plaza", 0.45]],
    condition: [["second-generation", 1]],
    rent: 0.92, extraCosts: 1, daysVacant: [30, 420],
    previousUses: ["Coin laundry"],
    features: [
      ["2 in water service and floor drains", "Drains, gas and dryer vents in place"],
      ["Machines removed, hookups remain", "18 washers and 16 dryers can stay"],
      ["Rear parking for customers", "400 amp service"],
    ],
    zoning: [["mainStreet", 0.5], ["plaza", 0.5]],
  },
  clinic: {
    weight: { "main-street": 4, core: 4, condo: 5, tower: 6, suburban: 6 },
    roads: ["major", "minor"],
    sqft: [980, 4_800], depth: [48, 86],
    frontage: [["main-street", 0.42], ["plaza", 0.4], ["corner", 0.18]],
    condition: [["second-generation", 0.7], ["turnkey", 0.3]],
    rent: 0.98, extraCosts: 0.5, daysVacant: [24, 430],
    previousUses: ["Walk-in clinic", "Dental office", "Physiotherapy clinic", "Veterinary clinic", "Medical lab", "Skin clinic"],
    features: [
      ["{rooms} treatment rooms with sinks"],
      ["Reception and waiting room in place", "Barrier-free washroom and entrance"],
      [
        { text: "Lead-lined X-ray room", after: ["Dental office", "Veterinary clinic"] },
        { text: "Suction and air lines for dental chairs", after: ["Dental office"] },
        "Staff room with its own exit", "Sound-insulated walls",
      ],
    ],
    zoning: [["mainStreet", 0.5], ["plaza", 0.5]],
  },
  childcare: {
    weight: { "main-street": 2, core: 1, condo: 3, tower: 5, suburban: 4 },
    roads: ["major", "minor", "collector"],
    sqft: [3_000, 9_200], depth: [62, 102],
    frontage: [["plaza", 0.46], ["side-street", 0.3], ["condo-podium", 0.24]],
    condition: [["second-generation", 0.6], ["turnkey", 0.4]],
    rent: 0.84, daysVacant: [35, 480],
    previousUses: ["Childcare center", "Private preschool", "Nursery school"],
    features: [
      ["Fenced play yard at the rear", "Fenced play yard on the south side"],
      ["Child-height washrooms", "Kitchen built for hot lunches"],
      ["Drop-off bay at the door", "Separate entrance for infants", "Sprinklered"],
    ],
    zoning: [["mainStreet", 0.44], ["plaza", 0.56]],
  },
  sideStreet: {
    weight: { "main-street": 7, core: 2, suburban: 1 },
    roads: ["collector", "local"],
    sqft: [560, 1_700], depth: [34, 62],
    frontage: [["side-street", 1]],
    condition: [["vanilla-box", 0.62], ["second-generation", 0.26], ["shell", 0.12]],
    rent: 0.86, extraCosts: -1.5, daysVacant: [25, 520],
    previousUses: ["Upholstery workshop", "Corner store", "Artist's studio", "Bicycle repair shop", "Catering kitchen", "Architect's office"],
    features: [
      [
        "Double doors to the sidewalk", "Roll-up door at the front",
        { text: "Corner entrance under the old store sign", after: ["Corner store"] },
        { text: "8 ft exhaust hood and a triple sink", after: ["Catering kitchen"] },
      ],
      ["Apartment above is leased separately", "Shared rear yard"],
      ["9 ft ceilings and good north light", "Dry basement for storage", "Polished concrete floor"],
    ],
    zoning: [["cornerStore", 0.62], ["backsOntoHouses", 0.38]],
  },
  cinema: {
    weight: { "main-street": 1.6, suburban: 0.4 },
    roads: ["major"],
    sqft: [8_400, 16_500], depth: [110, 150],
    frontage: [["main-street", 1]],
    condition: [["shell", 1]],
    rent: 0.8, daysVacant: [300, 1_100],
    previousUses: ["Cinema", { text: "Concert hall", oldRow: true }],
    features: [
      ["Sloped floor and stage still in place", "Balcony and projection room upstairs"],
      ["Marquee on {street} can be reused", { text: "Front on the heritage register", oldRow: true }],
      ["28 ft to the underside of the roof", "Lobby shop can be leased on its own"],
    ],
    zoning: [["heritage", 0.6], ["mainStreet", 0.4]],
  },
  bigBox: {
    weight: { suburban: 2.4 },
    roads: ["major"],
    sqft: [20_500, 34_000], depth: [150, 210],
    frontage: [["standalone", 0.6], ["plaza", 0.4]],
    condition: [["vanilla-box", 0.7], ["shell", 0.3]],
    rent: 0.86, extraCosts: -1, daysVacant: [180, 1_050],
    previousUses: ["Home improvement store", "Discount department store", "Electronics store", "Toy superstore", "Office supply store"],
    features: [
      ["Four truck-level docks", "Three truck-level docks and a compactor"],
      ["Shared lot for {lot} cars"],
      ["{ceiling} ft clear height", "Landlord will divide in two or three"],
    ],
    zoning: [["plaza", 1]], ceiling: [18, 24],
  },
  officeLobby: {
    weight: { core: 16, condo: 2 },
    roads: ["major"],
    sqft: [900, 5_200], depth: [40, 80],
    frontage: [["main-street", 0.72], ["corner", 0.28]],
    condition: [["vanilla-box", 0.6], ["second-generation", 0.4]],
    rent: 1.06, extraCosts: 5, daysVacant: [45, 860],
    previousUses: [
      { text: "Office lobby café", upTo: 2_600 }, "Insurance office", { text: "Business services store", upTo: 3_600 },
      { text: "Co-working space", from: 1_900 }, { text: "Men's clothing store", from: 1_400 },
      { text: "Travel agency", upTo: 2_200 }, "Cosmetics store",
    ],
    features: [
      [
        "Entrances from the street and the office lobby", "{front} ft of glass on {street}",
        { text: "Door to the underground concourse", areas: ["financial-district"] },
      ],
      ["{ceiling} ft ceilings", "Forecourt with room for a patio", "Loading through the office tower"],
      ["Building is busiest Tuesday to Thursday", "Signs must match the building standard", "Sprinklered with central cooling"],
    ],
    zoning: [["downtown", 1]], ceiling: [11, 18],
    unit: { chance: 0.25, label: "Suite", numbers: [100, 112] },
  },
  officePark: {
    weight: { condo: 1, suburban: 4 }, only: "employment",
    roads: ["major", "minor"],
    sqft: [1_100, 7_200], depth: [48, 90],
    frontage: [["standalone", 0.6], ["main-street", 0.4]],
    condition: [["vanilla-box", 0.7], ["second-generation", 0.3]],
    rent: 0.88, extraCosts: 1, daysVacant: [90, 900],
    previousUses: [
      "Office cafeteria", "Training center", "Medical supply store", { text: "Business services store", upTo: 3_600 },
      { text: "Travel agency", upTo: 2_200 },
    ],
    features: [
      ["Ground floor of a {floors}-story office building"],
      ["Shared lot for {lot} cars", "Shuttle to the subway at rush hour"],
      ["Building is busiest Tuesday to Thursday", "Patio space by the entrance", "Sprinklered"],
    ],
    zoning: [["officePark", 1]],
    unit: { chance: 0.4, label: "Suite", numbers: [100, 118] },
  },
} satisfies Record<string, StorefrontKind>;

export type StorefrontKindId = keyof typeof STOREFRONT_KINDS;
