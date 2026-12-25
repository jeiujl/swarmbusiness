import type { NameBank } from "./types";
import {
  AFGHAN, ARABIC, BENGALI, CHINESE, FILIPINO, INDIAN, JAPANESE, KOREAN, PAKISTANI, PERSIAN, PUNJABI, TAMIL,
  THAI, TIBETAN, VIETNAMESE,
} from "./communities-asia";
import { CARIBBEAN, ETHIOPIAN, LATIN, SOMALI, WEST_AFRICAN } from "./communities-atlantic";
import {
  BALKAN, GREEK, HERITAGE, ITALIAN, JEWISH, MALTESE, POLISH, PORTUGUESE, RUSSIAN, UKRAINIAN,
} from "./communities-europe";

export const COMMUNITIES = {
  afghan: AFGHAN,
  arabic: ARABIC,
  balkan: BALKAN,
  bengali: BENGALI,
  caribbean: CARIBBEAN,
  chinese: CHINESE,
  ethiopian: ETHIOPIAN,
  filipino: FILIPINO,
  greek: GREEK,
  heritage: HERITAGE,
  indian: INDIAN,
  italian: ITALIAN,
  japanese: JAPANESE,
  jewish: JEWISH,
  korean: KOREAN,
  latin: LATIN,
  maltese: MALTESE,
  pakistani: PAKISTANI,
  persian: PERSIAN,
  polish: POLISH,
  portuguese: PORTUGUESE,
  punjabi: PUNJABI,
  russian: RUSSIAN,
  somali: SOMALI,
  tamil: TAMIL,
  thai: THAI,
  tibetan: TIBETAN,
  ukrainian: UKRAINIAN,
  vietnamese: VIETNAMESE,
  westAfrican: WEST_AFRICAN,
};
export type CommunityId = keyof typeof COMMUNITIES;

export interface AreaNaming {
  /** What people who work there call it, as it appears on shop signs. */
  local: readonly string[];
  /** Share of shop names drawn from each community. The rest are general names. */
  mix: Partial<Record<CommunityId, number>>;
  /** Names with a local joke or a piece of local history. Used first. */
  names?: NameBank;
}

/**
 * How shops are named in each neighborhood. The shares are rough impressions of what stands on the
 * main streets, not statistics about residents.
 */
export const AREA_NAMING: Record<string, AreaNaming> = {
  /* Downtown */
  "liberty-village": {
    local: ["Liberty", "East Liberty"],
    mix: { korean: 0.05, japanese: 0.07, indian: 0.05, italian: 0.04 },
    names: { cafe: ["Loom Coffee"], gym: ["Boiler Floor Fitness"], bar: ["The Foreman's Lunch"], studio: ["Smokestack Spin"] },
  },
  "king-west": {
    local: ["King West", "Fashion District"],
    mix: { japanese: 0.08, italian: 0.09, thai: 0.05, indian: 0.03, latin: 0.05 },
    names: { "dry-cleaner": ["Bolt and Button Cleaners"], tailor: ["Garment Row Tailors"], bar: ["Bar Bobbin"] },
  },
  "kensington-market": {
    local: ["Kensington", "Spadina"],
    mix: { chinese: 0.3, vietnamese: 0.09, latin: 0.12, portuguese: 0.05, caribbean: 0.05, jewish: 0.03 },
    names: {
      cafe: ["Bellevue Square Café", "Pedestrian Sunday Coffee"],
      "specialty-food": ["Market Wedge Cheese"],
      "small-grocer": ["Barrel & Scoop Dry Goods"],
    },
  },
  "harbord-village": {
    local: ["Harbord", "College Street"],
    mix: { japanese: 0.06, korean: 0.07, portuguese: 0.04, jewish: 0.05, persian: 0.04, chinese: 0.06 },
    names: { cafe: ["Footnote Coffee"], "bakery-cafe": ["Reading Week Bakery"] },
  },
  "the-annex": {
    local: ["Annex", "Bloor and Bathurst"],
    mix: { korean: 0.2, japanese: 0.1, indian: 0.04, persian: 0.03 },
    names: { cafe: ["Bay and Gable Coffee"], bar: ["The Tenured Fox"] },
  },
  yorkville: {
    local: ["Yorkville", "Cumberland"],
    mix: { italian: 0.12, persian: 0.06, japanese: 0.07 },
    names: { cafe: ["Coffeehouse Row"], restaurant: ["Maison Hazelton Lane"], spa: ["The Marble Bath"] },
  },
  cityplace: {
    local: ["CityPlace", "Railway Lands"],
    mix: { chinese: 0.11, korean: 0.07, japanese: 0.07, indian: 0.05 },
    names: { cafe: ["Podium Coffee"], daycare: ["Little Locomotive Child Care"] },
  },
  "financial-district": {
    local: ["Bay Street", "Union"],
    mix: { japanese: 0.09, italian: 0.07, indian: 0.05, chinese: 0.05, arabic: 0.05 },
    names: {
      cafe: ["Opening Bell Coffee", "Elevator Pitch Espresso", "Corner Office Coffee"],
      takeout: ["Ticker Tape Lunch", "Concourse Salad Bar"],
      "dry-cleaner": ["Casual Friday Cleaners"],
      repair: ["Pinstripe Shoe Repair"],
      gym: ["Lunch Break Athletic Club"],
      bar: ["The Closing Bell"],
    },
  },
  "church-wellesley": {
    local: ["Church Street", "Wellesley"],
    mix: { japanese: 0.12, korean: 0.07, thai: 0.08, filipino: 0.04, persian: 0.04 },
    names: { bar: ["Bar Rainbow Room"], cafe: ["The Front Steps Coffee"] },
  },
  "garden-district": {
    local: ["Garden District", "Dundas Square"],
    mix: { indian: 0.09, chinese: 0.07, persian: 0.05, ethiopian: 0.05, vietnamese: 0.04, arabic: 0.05 },
  },
  "st-lawrence": {
    local: ["St. Lawrence", "Old Town"],
    mix: { italian: 0.07, japanese: 0.05, greek: 0.03, heritage: 0.1 },
    names: { "specialty-food": ["Market Day Cheese"], bar: ["The Town Crier"] },
  },
  "regent-park": {
    local: ["Regent Park", "Dundas East"],
    mix: { bengali: 0.13, vietnamese: 0.11, ethiopian: 0.11, somali: 0.05, chinese: 0.05 },
  },
  cabbagetown: {
    local: ["Cabbagetown", "Parliament Street"],
    mix: { heritage: 0.16, indian: 0.06, persian: 0.04, thai: 0.05 },
    names: { restaurant: ["The Cabbage Roll"] },
  },
  "st-james-town": {
    local: ["St. James Town", "Sherbourne"],
    mix: { filipino: 0.22, tamil: 0.18, tibetan: 0.06, indian: 0.1, chinese: 0.05 },
  },

  /* West end */
  parkdale: {
    local: ["Parkdale", "Sunnyside"],
    mix: { tibetan: 0.34, caribbean: 0.08, filipino: 0.05, polish: 0.05, tamil: 0.04, vietnamese: 0.03 },
    names: { cafe: ["Fire Hall Coffee"], bar: ["The Upright Piano"] },
  },
  roncesvalles: {
    local: ["Roncesvalles", "Roncy"],
    mix: { polish: 0.34, ukrainian: 0.05, latin: 0.04 },
    names: { cafe: ["Streetcar Loop Coffee"] },
  },
  "little-portugal": {
    local: ["Dundas West", "Ossington"],
    mix: { portuguese: 0.42, latin: 0.05, vietnamese: 0.04 },
  },
  "west-queen-west": {
    local: ["Queen West", "West Queen West"],
    mix: { japanese: 0.06, latin: 0.05, portuguese: 0.05 },
    names: { cafe: ["Opening Night Coffee"] },
  },
  "trinity-bellwoods": {
    local: ["Bellwoods", "Trinity"],
    mix: { portuguese: 0.17, italian: 0.06, japanese: 0.05 },
    names: { cafe: ["Dog Bowl Coffee"], gym: ["Park Bench Press"] },
  },
  "little-italy": {
    local: ["College Street", "Little Italy"],
    mix: { italian: 0.36, portuguese: 0.16, latin: 0.05, vietnamese: 0.03 },
  },
  "dufferin-grove": {
    local: ["Dufferin Grove", "Bloorcourt"],
    mix: { portuguese: 0.24, ethiopian: 0.12, latin: 0.08, bengali: 0.05, filipino: 0.04 },
    names: { "bakery-cafe": ["Bake Oven in the Park"] },
  },
  "dovercourt-village": {
    local: ["Dovercourt", "Geary"],
    mix: { portuguese: 0.3, latin: 0.1, italian: 0.09 },
  },
  "wallace-emerson": {
    local: ["Bloordale", "Wallace Emerson"],
    mix: { portuguese: 0.27, bengali: 0.1, latin: 0.09, caribbean: 0.05 },
  },
  "the-junction": {
    local: ["Junction", "West Toronto"],
    mix: { maltese: 0.12, italian: 0.07, heritage: 0.07, vietnamese: 0.05, indian: 0.04, polish: 0.05, japanese: 0.03 },
    names: {
      cafe: ["Full Steam Coffee", "Railpath Espresso", "Switchman's Coffee"],
      "bakery-cafe": ["Caboose Bakery"],
      bar: ["The Dry Vote", "Level Crossing Tavern"],
      restaurant: ["Roundhouse Kitchen", "Brakeman's Diner"],
      gym: ["Freight Yard Fitness"],
      "small-grocer": ["Freight Shed Provisions"],
      repair: ["Coal and Leather Shoe Repair"],
      daycare: ["Little Red Engine Child Care"],
    },
  },
  "high-park": {
    local: ["High Park", "Keele"],
    mix: { polish: 0.17, ukrainian: 0.09, tibetan: 0.05, korean: 0.04 },
    names: { cafe: ["Cherry Blossom Weekend Coffee"], daycare: ["Grenadier Pond Child Care"] },
  },
  "bloor-west-village": {
    local: ["Bloor West", "Runnymede"],
    mix: { ukrainian: 0.28, polish: 0.11, heritage: 0.06 },
  },
  "corso-italia": {
    local: ["St. Clair West", "Corso"],
    mix: { italian: 0.32, portuguese: 0.12, latin: 0.18 },
    names: { cafe: ["Caffè Quarto di Finale"] },
  },
  wychwood: {
    local: ["Wychwood", "St. Clair West"],
    mix: { italian: 0.09, filipino: 0.09, latin: 0.07, caribbean: 0.06, jewish: 0.04 },
    names: { cafe: ["Car Barn Coffee"] },
  },

  /* East end */
  leslieville: {
    local: ["Leslieville", "Queen East"],
    mix: { chinese: 0.11, vietnamese: 0.04, heritage: 0.07, indian: 0.03 },
    names: { cafe: ["Film Row Coffee", "Carhouse Coffee"], bar: ["The Silver Maple"], repair: ["Best Boy Bicycle and Shoe Repair"] },
  },
  riverdale: {
    local: ["Riverdale", "Broadview"],
    mix: { chinese: 0.3, vietnamese: 0.11, greek: 0.07 },
    names: { cafe: ["Toboggan Hill Coffee"] },
  },
  greektown: { local: ["Danforth", "Chester"], mix: { greek: 0.48, ethiopian: 0.04, japanese: 0.04 } },
  "gerrard-east": {
    local: ["Gerrard East", "Gerrard"],
    mix: { indian: 0.22, pakistani: 0.15, chinese: 0.15, bengali: 0.04, ethiopian: 0.05 },
  },
  "pape-village": { local: ["Pape Village", "Pape"], mix: { greek: 0.33, balkan: 0.08, ethiopian: 0.06, pakistani: 0.04 } },
  "danforth-village": {
    local: ["East Danforth", "Woodbine"],
    mix: { ethiopian: 0.3, greek: 0.09, bengali: 0.1, filipino: 0.05, caribbean: 0.05 },
  },
  "the-beaches": {
    local: ["Beach", "Kew Beach"],
    mix: { heritage: 0.28, greek: 0.03, italian: 0.03 },
    names: {
      cafe: ["Boardwalk Coffee", "Lifeguard Station Café"],
      "bakery-cafe": ["Glen Manor Tea Room"],
      bar: ["The Driftwood Fire"],
      studio: ["Sunrise on the Sand Yoga"],
    },
  },
  "east-york": {
    local: ["East York", "Cosburn"],
    mix: { greek: 0.24, balkan: 0.13, filipino: 0.08, pakistani: 0.05, heritage: 0.09 },
  },
  "oconnor-parkview": {
    local: ["O'Connor", "Parkview"],
    mix: { greek: 0.2, pakistani: 0.13, bengali: 0.09, balkan: 0.07, filipino: 0.05 },
  },
  "crescent-town": {
    local: ["Victoria Park", "Crescent Town"],
    mix: { bengali: 0.45, ethiopian: 0.07, pakistani: 0.08, filipino: 0.06, tamil: 0.05 },
  },

  /* Midtown */
  rosedale: { local: ["Rosedale", "Summerhill"], mix: { heritage: 0.17, italian: 0.06, japanese: 0.03 } },
  "yonge-st-clair": {
    local: ["Deer Park", "St. Clair"],
    mix: { japanese: 0.06, italian: 0.07, persian: 0.05, jewish: 0.04 },
  },
  davisville: {
    local: ["Davisville", "Midtown"],
    mix: { japanese: 0.07, indian: 0.05, persian: 0.05, greek: 0.03 },
    names: { cafe: ["Yardmaster Coffee"] },
  },
  "yonge-eglinton": {
    local: ["Midtown", "Yonge and Eglinton"],
    mix: { japanese: 0.08, korean: 0.06, italian: 0.07, persian: 0.06 },
    names: { cafe: ["Construction Crane Coffee"] },
  },
  "lawrence-park": { local: ["Lawrence Park", "Wanless"], mix: { heritage: 0.16, italian: 0.06, persian: 0.06 } },
  "forest-hill": {
    local: ["Forest Hill", "Eglinton Way"],
    mix: { jewish: 0.23, filipino: 0.06, italian: 0.05, russian: 0.04 },
  },
  leaside: {
    local: ["Leaside", "Bayview"],
    mix: { heritage: 0.18, greek: 0.07, persian: 0.05 },
    names: { cafe: ["Garden Suburb Coffee"], recreation: ["Rink Rats Hockey Skills"] },
  },
  "thorncliffe-park": {
    local: ["Thorncliffe", "Overlea"],
    mix: { pakistani: 0.3, afghan: 0.24, indian: 0.09, arabic: 0.07, filipino: 0.05 },
  },
  "flemingdon-park": {
    local: ["Flemingdon", "Gateway"],
    mix: { afghan: 0.19, pakistani: 0.18, filipino: 0.11, arabic: 0.08, persian: 0.07, indian: 0.06 },
  },

  /* York */
  cedarvale: { local: ["Cedarvale", "Eglinton West"], mix: { caribbean: 0.17, jewish: 0.11, filipino: 0.08, portuguese: 0.05 } },
  "oakwood-village": {
    local: ["Oakwood", "Eglinton West"],
    mix: { caribbean: 0.38, filipino: 0.09, latin: 0.09, portuguese: 0.07, italian: 0.05 },
  },
  fairbank: {
    local: ["Fairbank", "Little Jamaica"],
    mix: { caribbean: 0.38, portuguese: 0.15, latin: 0.09, filipino: 0.07, italian: 0.05 },
  },
  keelesdale: {
    local: ["Keelesdale", "Silverthorn"],
    mix: { portuguese: 0.27, latin: 0.16, vietnamese: 0.1, italian: 0.09, caribbean: 0.07 },
  },
  "rockcliffe-smythe": {
    local: ["Rockcliffe", "Alliance"],
    mix: { portuguese: 0.2, caribbean: 0.12, latin: 0.11, vietnamese: 0.08, ukrainian: 0.05, italian: 0.05 },
  },
  "mount-dennis": {
    local: ["Mount Dennis", "Weston Road"],
    mix: { caribbean: 0.28, portuguese: 0.13, latin: 0.1, vietnamese: 0.07, somali: 0.06, westAfrican: 0.07 },
    names: { cafe: ["Film Canister Coffee"] },
  },
  weston: {
    local: ["Weston", "Weston Village"],
    mix: { caribbean: 0.25, somali: 0.08, latin: 0.09, westAfrican: 0.11, vietnamese: 0.07, heritage: 0.04, filipino: 0.05 },
  },

  /* North York */
  "north-york-centre": {
    local: ["North York Centre", "Uptown"],
    mix: { korean: 0.31, persian: 0.16, chinese: 0.13, japanese: 0.05, russian: 0.03 },
    names: { cafe: ["Civic Square Coffee"] },
  },
  willowdale: {
    local: ["Willowdale", "Yonge North"],
    mix: { korean: 0.2, persian: 0.22, russian: 0.08, chinese: 0.08, filipino: 0.04 },
  },
  "willowdale-east": { local: ["Willowdale East", "Bayview"], mix: { chinese: 0.3, korean: 0.2, persian: 0.16 } },
  newtonbrook: {
    local: ["Newtonbrook", "Yonge and Steeles"],
    mix: { persian: 0.33, korean: 0.2, russian: 0.11, chinese: 0.06, filipino: 0.04 },
  },
  branson: { local: ["Branson", "Bathurst North"], mix: { russian: 0.45, jewish: 0.13, filipino: 0.06, persian: 0.05 } },
  "bathurst-manor": {
    local: ["Bathurst Manor", "Wilson Heights"],
    mix: { filipino: 0.28, russian: 0.18, jewish: 0.18, italian: 0.05 },
  },
  downsview: {
    local: ["Downsview", "Wilson"],
    mix: { italian: 0.32, filipino: 0.09, latin: 0.11, westAfrican: 0.07, vietnamese: 0.05, russian: 0.03 },
    names: { cafe: ["Hangar Coffee"], gym: ["Runway Strength"] },
  },
  "york-university-heights": {
    local: ["University Heights", "Keele and Finch"],
    mix: { chinese: 0.08, vietnamese: 0.08, latin: 0.07, westAfrican: 0.08, indian: 0.08, persian: 0.05, italian: 0.08, caribbean: 0.06 },
  },
  "jane-and-finch": {
    local: ["Jane and Finch", "Jane"],
    mix: { vietnamese: 0.18, caribbean: 0.18, westAfrican: 0.17, latin: 0.13, italian: 0.05, indian: 0.05, somali: 0.04 },
  },
  oakdale: {
    local: ["Oakdale", "Sheridan"],
    mix: { italian: 0.2, vietnamese: 0.15, latin: 0.11, caribbean: 0.09, westAfrican: 0.07 },
  },
  "humber-summit": {
    local: ["Humber Summit", "Emery"],
    mix: { italian: 0.27, punjabi: 0.15, vietnamese: 0.14, latin: 0.08, indian: 0.07 },
  },
  amesbury: {
    local: ["Amesbury", "Keele and Lawrence"],
    mix: { latin: 0.16, portuguese: 0.13, vietnamese: 0.11, westAfrican: 0.1, caribbean: 0.1, filipino: 0.09, italian: 0.07 },
  },
  yorkdale: { local: ["Yorkdale", "Orfus"], mix: { italian: 0.29, filipino: 0.11, jewish: 0.06, latin: 0.08, portuguese: 0.06 } },
  "lawrence-manor": { local: ["Lawrence Manor", "Bathurst"], mix: { jewish: 0.32, filipino: 0.24, russian: 0.06, italian: 0.05 } },
  "bedford-park": { local: ["Bedford Park", "Avenue Road"], mix: { jewish: 0.17, italian: 0.14, persian: 0.06, heritage: 0.05 } },
  "york-mills": { local: ["York Mills", "Hogg's Hollow"], mix: { chinese: 0.17, persian: 0.17, korean: 0.07, italian: 0.05 } },
  "don-mills": {
    local: ["Don Mills", "Lawrence and Don Mills"],
    mix: { persian: 0.12, chinese: 0.11, japanese: 0.07, arabic: 0.06, filipino: 0.05, heritage: 0.05 },
  },
  "bayview-village": { local: ["Bayview Village", "Sheppard East"], mix: { chinese: 0.29, persian: 0.17, korean: 0.11, arabic: 0.04 } },
  "don-valley-village": {
    local: ["Don Valley", "Van Horne"],
    mix: { chinese: 0.33, persian: 0.13, arabic: 0.09, filipino: 0.06, russian: 0.05 },
  },
  "hillcrest-village": { local: ["Hillcrest", "McNicoll"], mix: { chinese: 0.48, korean: 0.08, persian: 0.07 } },
  parkwoods: {
    local: ["Parkwoods", "Three Valleys"],
    mix: { arabic: 0.18, chinese: 0.13, persian: 0.09, indian: 0.08, filipino: 0.06, greek: 0.05 },
  },
  "victoria-village": {
    local: ["Victoria Village", "Eglinton East"],
    mix: { arabic: 0.11, filipino: 0.11, pakistani: 0.09, greek: 0.08, indian: 0.08, caribbean: 0.06, ethiopian: 0.05 },
  },

  /* Etobicoke */
  "long-branch": {
    local: ["Long Branch", "Lake Shore"],
    mix: { polish: 0.19, ukrainian: 0.09, heritage: 0.16, portuguese: 0.04 },
    names: { cafe: ["End of the Line Coffee"] },
  },
  "new-toronto": {
    local: ["New Toronto", "Lakeshore"],
    mix: { polish: 0.18, tibetan: 0.13, ukrainian: 0.08, heritage: 0.09, balkan: 0.05 },
  },
  mimico: {
    local: ["Mimico", "Royal York"],
    mix: { polish: 0.16, ukrainian: 0.11, italian: 0.08, heritage: 0.09, tibetan: 0.04 },
    names: { cafe: ["Boat Launch Coffee"], bar: ["Motel Strip Tavern"] },
  },
  "humber-bay-shores": {
    local: ["Humber Bay", "Park Lawn"],
    mix: { russian: 0.08, ukrainian: 0.07, persian: 0.06, korean: 0.05, italian: 0.07 },
    names: { cafe: ["Skyline View Coffee"] },
  },
  alderwood: {
    local: ["Alderwood", "Brown's Line"],
    mix: { italian: 0.17, polish: 0.11, ukrainian: 0.09, portuguese: 0.08, heritage: 0.06 },
  },
  "the-queensway": {
    local: ["Queensway", "South Etobicoke"],
    mix: { italian: 0.25, ukrainian: 0.11, polish: 0.09, balkan: 0.06, portuguese: 0.05 },
  },
  "the-kingsway": { local: ["Kingsway", "Old Mill"], mix: { heritage: 0.2, ukrainian: 0.07, italian: 0.07 } },
  "etobicoke-city-centre": {
    local: ["Six Points", "Islington"],
    mix: { korean: 0.09, balkan: 0.09, ukrainian: 0.08, russian: 0.07, arabic: 0.05, polish: 0.05, japanese: 0.04 },
  },
  "islington-village": {
    local: ["Islington Village", "Islington"],
    mix: { italian: 0.1, ukrainian: 0.08, heritage: 0.11, balkan: 0.06, polish: 0.05 },
    names: { cafe: ["Mural Street Coffee"] },
  },
  "markland-wood": {
    local: ["Markland", "Markland Wood"],
    mix: { ukrainian: 0.12, polish: 0.1, italian: 0.1, balkan: 0.08, arabic: 0.05 },
  },
  "humber-valley": {
    local: ["Humber Valley", "Edenbridge"],
    mix: { ukrainian: 0.12, italian: 0.12, polish: 0.08, balkan: 0.06, heritage: 0.07 },
  },
  richview: { local: ["Richview", "Kipling"], mix: { italian: 0.17, ukrainian: 0.1, balkan: 0.1, polish: 0.06, arabic: 0.05 } },
  "the-westway": {
    local: ["Westway", "Dixon"],
    mix: { somali: 0.32, arabic: 0.09, punjabi: 0.07, italian: 0.07, balkan: 0.06, caribbean: 0.05 },
  },
  rexdale: {
    local: ["Rexdale", "Bergamot"],
    mix: { punjabi: 0.18, somali: 0.13, caribbean: 0.13, indian: 0.11, italian: 0.07, arabic: 0.07, westAfrican: 0.07 },
  },
  thistletown: {
    local: ["Thistletown", "Albion"],
    mix: { punjabi: 0.19, indian: 0.16, caribbean: 0.11, italian: 0.09, arabic: 0.08, somali: 0.05 },
  },
  "mount-olive": {
    local: ["Mount Olive", "Silverstone"],
    mix: { punjabi: 0.19, indian: 0.18, somali: 0.12, caribbean: 0.1, pakistani: 0.09, westAfrican: 0.07, arabic: 0.05 },
  },
  "west-humber": {
    local: ["West Humber", "Claireville"],
    mix: { punjabi: 0.31, indian: 0.22, caribbean: 0.1, somali: 0.05, pakistani: 0.05, italian: 0.03 },
  },

  /* Scarborough */
  "scarborough-town-centre": {
    local: ["Town Centre", "Scarborough Centre"],
    mix: { filipino: 0.15, tamil: 0.15, chinese: 0.14, indian: 0.09, persian: 0.04 },
  },
  bendale: {
    local: ["Bendale", "Brimley"],
    mix: { filipino: 0.19, tamil: 0.16, chinese: 0.15, indian: 0.09, greek: 0.04, caribbean: 0.05 },
  },
  "dorset-park": {
    local: ["Dorset Park", "Kennedy"],
    mix: { tamil: 0.2, filipino: 0.15, chinese: 0.12, indian: 0.11, pakistani: 0.07, greek: 0.04 },
  },
  wexford: {
    local: ["Wexford", "Lawrence East"],
    mix: { arabic: 0.34, greek: 0.11, filipino: 0.08, tamil: 0.07, afghan: 0.07 },
  },
  "golden-mile": {
    local: ["Golden Mile", "Eglinton East"],
    mix: { pakistani: 0.13, bengali: 0.11, filipino: 0.11, afghan: 0.09, tamil: 0.08, arabic: 0.08, caribbean: 0.05 },
  },
  "kennedy-park": {
    local: ["Kennedy Park", "Ionview"],
    mix: { tamil: 0.19, filipino: 0.15, bengali: 0.13, ethiopian: 0.06, pakistani: 0.07, caribbean: 0.06 },
  },
  oakridge: { local: ["Oakridge", "Danforth Road"], mix: { bengali: 0.43, ethiopian: 0.06, filipino: 0.06, tamil: 0.05, pakistani: 0.07 } },
  "birch-cliff": {
    local: ["Birch Cliff", "Cliffside"],
    mix: { heritage: 0.21, filipino: 0.06, bengali: 0.06, greek: 0.04 },
    names: { cafe: ["Bluff's Edge Coffee"] },
  },
  cliffcrest: { local: ["Cliffcrest", "Bluffs"], mix: { heritage: 0.15, filipino: 0.08, tamil: 0.08, greek: 0.05 } },
  "scarborough-village": {
    local: ["Scarborough Village", "Markham Road"],
    mix: { tamil: 0.22, filipino: 0.14, bengali: 0.09, afghan: 0.09, pakistani: 0.09, caribbean: 0.07 },
  },
  woburn: { local: ["Woburn", "Ellesmere"], mix: { tamil: 0.26, indian: 0.19, filipino: 0.12, pakistani: 0.06, caribbean: 0.05 } },
  "west-hill": {
    local: ["West Hill", "Morningside"],
    mix: { caribbean: 0.19, tamil: 0.17, filipino: 0.09, indian: 0.09, heritage: 0.05 },
  },
  "highland-creek": {
    local: ["Highland Creek", "Old Kingston Road"],
    mix: { heritage: 0.15, tamil: 0.15, indian: 0.1, caribbean: 0.07, chinese: 0.05 },
  },
  malvern: { local: ["Malvern", "Neilson"], mix: { tamil: 0.32, caribbean: 0.19, punjabi: 0.09, filipino: 0.1, indian: 0.05 } },
  "morningside-heights": {
    local: ["Morningside Heights", "Staines"],
    mix: { tamil: 0.45, indian: 0.11, punjabi: 0.05, filipino: 0.05, chinese: 0.06 },
  },
  agincourt: { local: ["Agincourt", "Midland"], mix: { chinese: 0.48, tamil: 0.08, filipino: 0.07, indian: 0.05 } },
  milliken: { local: ["Milliken", "Silver Star"], mix: { chinese: 0.52, tamil: 0.15, filipino: 0.04 } },
  "tam-oshanter": {
    local: ["Tam O'Shanter", "Sheppard and Warden"],
    mix: { chinese: 0.41, filipino: 0.08, arabic: 0.06, indian: 0.06, tamil: 0.05 },
  },
  lamoreaux: {
    local: ["L'Amoreaux", "Bridlewood"],
    mix: { chinese: 0.45, tamil: 0.1, indian: 0.05, caribbean: 0.06, filipino: 0.05 },
  },
};
