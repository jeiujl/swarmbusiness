/** How the commercial streets of a neighborhood were built. It decides which storefronts exist there. */
export type Fabric = "main-street" | "core" | "condo" | "tower" | "suburban";

export const FABRIC: Record<Fabric, readonly string[]> = {
  /* Two and three storey rows built before 1930, with narrow units and lanes behind. */
  "main-street": [
    "kensington-market", "harbord-village", "the-annex", "cabbagetown", "parkdale", "roncesvalles",
    "little-portugal", "west-queen-west", "trinity-bellwoods", "little-italy", "dufferin-grove",
    "dovercourt-village", "wallace-emerson", "the-junction", "high-park", "bloor-west-village", "corso-italia",
    "wychwood", "leslieville", "riverdale", "greektown", "gerrard-east", "pape-village", "danforth-village",
    "the-beaches", "rosedale", "davisville", "lawrence-park", "forest-hill", "leaside", "cedarvale",
    "oakwood-village", "fairbank", "keelesdale", "mount-dennis", "weston", "bedford-park", "long-branch",
    "new-toronto", "mimico", "the-kingsway", "islington-village", "birch-cliff", "oakridge",
  ],
  /* Offices, hotels and towers with retail at the base. */
  core: [
    "financial-district", "yorkville", "church-wellesley", "garden-district", "king-west", "st-lawrence",
    "yonge-st-clair",
  ],
  /* Mostly built since 2000, with retail in the podium. */
  condo: [
    "liberty-village", "cityplace", "regent-park", "yonge-eglinton", "humber-bay-shores",
    "etobicoke-city-centre", "north-york-centre", "bayview-village", "scarborough-town-centre",
  ],
  /* Slab apartment towers from the 1960s and 1970s around small plazas. */
  tower: [
    "st-james-town", "thorncliffe-park", "flemingdon-park", "crescent-town", "jane-and-finch", "mount-olive",
    "the-westway",
  ],
  /* Plazas and pads on wide arterial roads. */
  suburban: [
    "east-york", "oconnor-parkview", "rockcliffe-smythe", "willowdale", "willowdale-east", "newtonbrook",
    "branson", "bathurst-manor", "downsview", "york-university-heights", "oakdale", "humber-summit", "amesbury",
    "yorkdale", "lawrence-manor", "york-mills", "don-mills", "don-valley-village", "hillcrest-village",
    "parkwoods", "victoria-village", "alderwood", "the-queensway", "markland-wood", "humber-valley", "richview",
    "rexdale", "thistletown", "west-humber", "bendale", "dorset-park", "wexford", "golden-mile", "kennedy-park",
    "cliffcrest", "scarborough-village", "woburn", "west-hill", "highland-creek", "malvern",
    "morningside-heights", "agincourt", "milliken", "tam-oshanter", "lamoreaux",
  ],
};

export const fabricOf = (areaId: string): Fabric => {
  const match = (Object.keys(FABRIC) as Fabric[]).find((fabric) => FABRIC[fabric].includes(areaId));
  if (!match) throw new Error(`No fabric for ${areaId}`);
  return match;
};

/** Neighborhoods with an enclosed mall, and the streets it opens onto. */
export const MALL_STREETS: Record<string, readonly string[]> = {
  "dufferin-grove": ["Dufferin St"],
  yorkdale: ["Dufferin St"],
  "scarborough-town-centre": ["Borough Dr", "Triton Rd", "Progress Ave"],
  "don-valley-village": ["Sheppard Ave E", "Fairview Mall Dr"],
  "bayview-village": ["Bayview Ave", "Sheppard Ave E"],
  "golden-mile": ["Eglinton Sq"],
  woburn: ["Lawrence Ave E"],
  malvern: ["Tapscott Rd", "Neilson Rd"],
  "jane-and-finch": ["Jane St", "Finch Ave W"],
  "mount-olive": ["Albion Rd"],
  "thorncliffe-park": ["Overlea Blvd"],
  lamoreaux: ["Warden Ave", "Bridletowne Crcl"],
  newtonbrook: ["Yonge St", "Steeles Ave E"],
  "lawrence-manor": ["Lawrence Ave W"],
  "etobicoke-city-centre": ["The East Mall", "Dundas St W"],
  "west-humber": ["Rexdale Blvd"],
  parkwoods: ["Victoria Park Ave", "York Mills Rd"],
  milliken: ["Finch Ave E", "McNicoll Ave"],
};

/** Neighborhoods with workshops, warehouses and office parks beside the shops. */
export const HAS_EMPLOYMENT_LANDS = new Set([
  "the-queensway", "alderwood", "downsview", "york-university-heights", "humber-summit", "oakdale", "yorkdale",
  "amesbury", "west-humber", "rexdale", "markland-wood", "dorset-park", "wexford", "golden-mile", "agincourt",
  "milliken", "scarborough-town-centre", "woburn", "malvern", "don-valley-village", "don-mills", "leaside",
  "new-toronto", "mimico", "etobicoke-city-centre", "victoria-village", "dovercourt-village", "wallace-emerson",
  "rockcliffe-smythe",
]);

/** Low ground beside the Humber, Black Creek and the Don, where the city bars vulnerable uses. */
export const FLOOD_PRONE = new Set(["rockcliffe-smythe", "york-mills"]);
