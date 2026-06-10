import { ParkingLot, ParkingSlot, Vehicle, REQUIRED_SLOT_SIZE } from "../domain";
import { SlotAllocationStrategy } from "../strategies";

/**
 * Finds and atomically claims slots. This is where concurrency safety lives.
 *
 * The strategy only *suggests* a slot; ParkingSlot.tryOccupy() is what actually
 * wins or loses the race. If two gates target the same slot simultaneously,
 * exactly one tryOccupy returns true and the loser simply re-picks from the
 * remaining candidates. No coarse, lot-wide lock is taken — contention is
 * scoped to individual slots.
 */
export class SlotAllocator {
  constructor(
    private readonly lot: ParkingLot,
    private readonly strategy: SlotAllocationStrategy,
  ) {}

  /**
   * Claim a free slot of the vehicle's required size (strict match, no
   * overflow). Returns the claimed slot, or null if the lot is full for that
   * size — in which case the caller refuses entry.
   */
  claimSlot(vehicle: Vehicle): ParkingSlot | null {
    const size = REQUIRED_SLOT_SIZE[vehicle.type];

    for (const level of this.lot.levels) {
      // Re-read candidates per level so concurrent frees/claims are reflected.
      let candidates = level.freeSlotsOfSize(size);
      while (candidates.length > 0) {
        const choice = this.strategy.pickSlot(candidates);
        if (!choice) {
          break;
        }
        if (choice.tryOccupy(vehicle)) {
          this.lot.board.recordOccupied(level.levelNumber, size);
          return choice;
        }
        // Lost the race for this slot; drop it and retry the remaining set.
        candidates = candidates.filter((s) => s !== choice);
      }
    }
    return null;
  }

  releaseSlot(slot: ParkingSlot): void {
    const size = slot.getSize();
    const level = slot.levelNumber;
    slot.release();
    this.lot.board.recordReleased(level, size);
  }
}
