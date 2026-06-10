/**
 * Strict vehicle -> required slot size mapping.
 *
 * Allocation is exact-match only: there is NO overflow into a larger slot.
 * If the required size is full, the lot reports vacancy 0 for that size and
 * entry is refused. This is a deliberate, documented assumption.
 *
 * Kept as a domain policy constant (not buried in the allocator) so the sizing
 * rule has a single home and can evolve independently of who consumes it.
 */

import { VehicleType, SlotSize } from "./enums";

export const REQUIRED_SLOT_SIZE: Record<VehicleType, SlotSize> = {
  [VehicleType.MOTORCYCLE]: SlotSize.S,
  [VehicleType.CAR]: SlotSize.M,
  [VehicleType.TRUCK]: SlotSize.L,
  [VehicleType.BUS]: SlotSize.XL,
};
