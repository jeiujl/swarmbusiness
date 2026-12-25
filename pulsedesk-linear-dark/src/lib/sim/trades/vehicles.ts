import type { Rule } from "@/lib/sim/understand/match";

/** Cars and pickups people own, by make. Enough to read "21 palisade" as a 2021 Hyundai Palisade. */
const BY_MAKE: Readonly<Record<string, string>> = {
  Honda: "Accord|Civic|CR-V|Pilot|Odyssey|Ridgeline|HR-V|Fit|Passport|Insight",
  Toyota: "Camry|Corolla|RAV4|Highlander|Tacoma|Tundra|Sienna|Prius|4Runner|Avalon|Venza|Yaris",
  Ford: "F-150|F-250|F-350|Escape|Explorer|Fusion|Focus|Edge|Mustang|Bronco|Ranger|Maverick|Expedition|Transit|Taurus",
  Chevrolet: "Silverado|Equinox|Malibu|Traverse|Tahoe|Suburban|Cruze|Impala|Colorado|Trax|Blazer|Camaro|Trailblazer",
  GMC: "Sierra|Acadia|Terrain|Yukon|Canyon",
  Buick: "Encore|Enclave|Envision|Lacrosse",
  Nissan: "Altima|Rogue|Sentra|Pathfinder|Murano|Frontier|Titan|Maxima|Versa|Kicks|Armada",
  Hyundai: "Elantra|Sonata|Tucson|Santa Fe|Palisade|Kona|Santa Cruz|Venue",
  Kia: "Sorento|Sportage|Telluride|Optima|Forte|Soul|K5|Seltos|Carnival",
  Subaru: "Outback|Forester|Crosstrek|Impreza|Legacy|Ascent|WRX",
  Mazda: "CX-5|CX-50|CX-9|CX-90|CX-30|Mazda3|Mazda6|Miata",
  Volkswagen: "Jetta|Passat|Tiguan|Atlas|Golf|Taos|GTI",
  Jeep: "Grand Cherokee|Cherokee|Wrangler|Compass|Renegade|Gladiator|Patriot",
  Ram: "Ram 1500|Ram 2500|Ram",
  Dodge: "Charger|Challenger|Durango|Grand Caravan|Journey",
  Chrysler: "Pacifica|Town and Country",
  Tesla: "Model Y|Model 3|Model S|Model X|Cybertruck",
  Lexus: "RX 350|ES 350|NX 300|GX 460|IS 300",
  Acura: "MDX|RDX|TLX|Integra",
  BMW: "X3|X5|X1|330i|530i",
  "Mercedes-Benz": "GLC|GLE|C300|E350",
  Audi: "Q5|Q7|Q3|A4|A6",
  Volvo: "XC90|XC60|XC40",
  Cadillac: "Escalade|XT5|XT4|CT5",
  Lincoln: "Navigator|Aviator|Corsair",
};
const MAKES = [...Object.keys(BY_MAKE), "Chevy", "VW", "Mercedes", "Infiniti", "Mitsubishi", "Mini"];

/** How `readText` leaves a model name: "F-150" and "f150" both become "f 150". */
const typed = (name: string) =>
  name
    .toLowerCase()
    .replaceAll("-", " ")
    .replace(/([a-z])(\d)/g, "$1 $2")
    .replace(/(\d)([a-z])/g, "$1 $2");

const MODELS = new Map(
  Object.entries(BY_MAKE).flatMap(([make, models]) =>
    models.split("|").flatMap((model) => {
      const full = model.startsWith(make) ? model : `${make} ${model}`;
      // People leave the dash out: "crv", "cx5".
      const spellings = new Set([typed(model), typed(model.replaceAll("-", ""))]);
      return [...spellings].map((spelling) => [spelling, full] as const);
    }),
  ),
);
const LONGEST_FIRST = [...MODELS.keys()].sort((a, b) => b.length - a.length);

/** Models that are also everyday words. "Can you fit me in" is not about a Honda. */
const EVERYDAY = new Set(
  `accord ascent atlas canyon carnival charger challenger colorado compass edge escape explorer fit focus forte
  frontier fusion golf insight integra journey kicks legacy navigator outback passport patriot pilot
  ram ranger renegade rogue sierra soul terrain titan transit venue`.split(/\s+/),
);
const oneOf = (models: readonly string[]) => `(${models.join("|")})`;

const YEAR = "((?:19[89]|20[0-3])\\d|0\\d|1\\d|2[0-7]|9\\d)";
const MODEL = oneOf(LONGEST_FIRST);
const PLAIN_MODEL = oneOf(LONGEST_FIRST.filter((model) => !EVERYDAY.has(model)));
const EVERYDAY_MODEL = oneOf([...EVERYDAY]);
const COLOR = "(?:black|white|silver|gray|grey|red|blue|green|gold|brown|tan)";
const MAKE = `(?:${MAKES.map(typed).join("|")})`;

/** "2021 crv", "black 22 silverado", "Nissan Rogue 2019", "the gray rav4". */
export const VEHICLE_RULES: readonly Rule[] = [
  `${YEAR} (?:\\w+ )?(?:${MAKE} )?${MODEL}`,
  `(?:${MAKE} )?${MODEL} (?:del )?${YEAR}`,
  `${MAKE} ${MODEL}`,
  // "14 Transits" is a fleet, not a 2014.
  `${PLAIN_MODEL}s?`,
  `(?:my|our|his|her|the|a|an|\\d+|${COLOR}) ${EVERYDAY_MODEL}s?(?! (?:of|me|in|for|on)(?![^ ]))`,
];
export const MAKE_ONLY: Rule = `(?:${YEAR} )?(${MAKES.map(typed).join("|")})`;
export const VEHICLE_WORDS: readonly string[] = [
  ...LONGEST_FIRST.filter((name) => /^[a-z]{5,}$/.test(name)).flatMap((name) => [name, `${name}s`]),
  ...MAKES.map((make) => make.toLowerCase()).filter((make) => /^[a-z]{5,}$/.test(make)),
];

function fullYear(year: string): string {
  if (year.length === 4) return year;
  return Number(year) > 50 ? `19${year}` : `20${year}`;
}

/** The groups of a `VEHICLE_RULES` match, in whichever order they were typed. */
export function nameVehicle(groups: readonly (string | undefined)[]): string {
  const said = groups.filter((group) => group !== undefined);
  const year = said.find((group) => /^\d+$/.test(group) && !MODELS.has(group));
  const model = said.find((group) => MODELS.has(group)) ?? "";
  return [year && fullYear(year), MODELS.get(model)].filter(Boolean).join(" ");
}

export function nameMake([year, make = ""]: readonly (string | undefined)[]): string {
  const spelled = MAKES.find((name) => typed(name) === make) ?? make;
  return [year && fullYear(year), spelled].filter(Boolean).join(" ");
}
