import { ParkingSlot } from "../domain";
import { SlotAllocationStrategy } from "./slot-allocation-strategy";

/** Default policy: the free slot closest to the gate. */
export class NearestFirstAllocationStrategy implements SlotAllocationStrategy {
  pickSlot(candidates: ParkingSlot[]): ParkingSlot | null {
    if (candidates.length === 0) {
      return null;
    }
    return candidates.reduce((nearest, s) =>
      s.distanceToGate < nearest.distanceToGate ? s : nearest,
    );
  }
}
