import { ParkingSlot } from "./parking-slot";
import { SlotSize } from "./enums";

/**
 * A level (floor). Composes its slots (strong Has-A: a slot cannot exist
 * without its level). Maintenance at the level cascades to every slot.
 */
export class ParkingLevel {
  private underMaintenance = false;

  constructor(
    public readonly levelNumber: number,
    private readonly slots: ParkingSlot[],
  ) {}

  getSlots(): ReadonlyArray<ParkingSlot> {
    return this.slots;
  }

  /** Authoritative live view: free slots of a given size on this level. */
  freeSlotsOfSize(size: SlotSize): ParkingSlot[] {
    if (this.underMaintenance) {
      return [];
    }
    return this.slots.filter((s) => s.getSize() === size && s.isFree());
  }

  availableCount(size: SlotSize): number {
    return this.freeSlotsOfSize(size).length;
  }

  setUnderMaintenance(under: boolean): void {
    this.underMaintenance = under;
    // Cascade: closing a level closes all of its slots.
    this.slots.forEach((s) => s.setUnderMaintenance(under));
  }

  isUnderMaintenance(): boolean {
    return this.underMaintenance;
  }
}
