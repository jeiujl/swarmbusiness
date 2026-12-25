import type { Sku } from "@/lib/types";
import { BOXES } from "./catalog/boxes";
import { BREAKERS } from "./catalog/breakers";
import { CONDUIT } from "./catalog/conduit";
import { DEVICES } from "./catalog/devices";
import { FUSES } from "./catalog/fuses";
import { MOTOR_CONTROL } from "./catalog/motor-control";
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
];
