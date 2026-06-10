import { Vehicle } from "./vehicle";
import { SlotSize, SlotStatus } from "./enums";

/**
 * A single parking slot — the unit of allocation and the source of truth for
 * occupancy. Its `tryOccupy` method is the atomic claim that makes concurrent
 * allocation safe (see SlotAllocator).
 */
export class ParkingSlot {
  private status: SlotStatus = SlotStatus.FREE;
  private parkedVehicle: Vehicle | null = null;

  constructor(
    public readonly slotId: string,
    public readonly levelNumber: number,
    public readonly size: SlotSize,
    /** Lower = closer to the gate. Backs the "nearest-first" allocation policy. */
    public readonly distanceToGate: number,
  ) {}

  getSize(): SlotSize {
    return this.size;
  }

  getStatus(): SlotStatus {
    return this.status;
  }

  isFree(): boolean {
    return this.status === SlotStatus.FREE;
  }

  getVehicle(): Vehicle | null {
    return this.parkedVehicle;
  }

  /**
   * Atomically claim this slot. Returns true on success, false if the slot
   * was not free (i.e. another gate won the race).
   *
   * In a single-threaded JS runtime this check-then-set cannot be pre-empted.
   * In a multithreaded runtime (JVM, Go) these two lines are the critical
   * section: implement as a compare-and-set on an Atomic<SlotStatus>, or a
   * per-slot lock. The point is that the claim is per-slot and fine-grained —
   * never a single coarse lock over the whole lot.
   */
  tryOccupy(vehicle: Vehicle): boolean {
    if (this.status !== SlotStatus.FREE) {
      return false;
    }
    this.status = SlotStatus.OCCUPIED;
    this.parkedVehicle = vehicle;
    return true;
  }

  release(): void {
    this.status = SlotStatus.FREE;
    this.parkedVehicle = null;
  }

  setUnderMaintenance(under: boolean): void {
    if (under) {
      this.status = SlotStatus.UNDER_MAINTENANCE;
      this.parkedVehicle = null;
    } else if (this.status === SlotStatus.UNDER_MAINTENANCE) {
      this.status = SlotStatus.FREE;
    }
  }
}
