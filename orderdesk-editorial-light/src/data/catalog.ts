import type { Sku } from "@/lib/types";
import { BEARINGS } from "./catalog/bearings";
import { BELTS } from "./catalog/belts";
import { BOXES } from "./catalog/boxes";
import { BREAKERS } from "./catalog/breakers";
import { CAPACITORS } from "./catalog/capacitors";
import { CONDUIT } from "./catalog/conduit";
import { COPPER } from "./catalog/copper";
import { DEVICES } from "./catalog/devices";
import { DISCONNECTS } from "./catalog/disconnects";
import { FASTENERS } from "./catalog/fasteners";
import { FILTERS } from "./catalog/filters";
import { FUSES } from "./catalog/fuses";
import { HVAC_MOTORS } from "./catalog/hvac-motors";
import { HVAC_PARTS } from "./catalog/hvac-parts";
import { LIGHTING } from "./catalog/lighting";
import { MOTOR_CONTROL } from "./catalog/motor-control";
import { MRO } from "./catalog/mro";
import { REFRIGERANT } from "./catalog/refrigerant";
import { THERMOSTATS } from "./catalog/thermostats";
import { VALVES } from "./catalog/valves";
import { WIRE_AND_CABLE } from "./catalog/wire";

/** Everything Pecatonica stocks. Costs, prices and stock are illustrative. */
export const CATALOG: Sku[] = [
  ...BREAKERS,
  ...WIRE_AND_CABLE,
  ...CONDUIT,
  ...BOXES,
  ...DEVICES,
  ...FUSES,
  ...MOTOR_CONTROL,
  ...LIGHTING,
  ...DISCONNECTS,
  ...CAPACITORS,
  ...HVAC_MOTORS,
  ...THERMOSTATS,
  ...REFRIGERANT,
  ...COPPER,
  ...FILTERS,
  ...HVAC_PARTS,
  ...BEARINGS,
  ...BELTS,
  ...VALVES,
  ...FASTENERS,
  ...MRO,
];
