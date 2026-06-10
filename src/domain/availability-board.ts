import { ParkingLevel } from "./parking-level";
import { SlotSize } from "./enums";

/**
 * Real-time availability board.
 *
 * This is a *derived cache* of free-slot counts, not a source of truth.
 * It is kept consistent by updating it inside the same operation that flips a
 * slot (see SlotAllocator). If it ever drifts (in a real deployment, only from
 * physical events the system can't observe), `reconcile()` rebuilds it from the
 * authoritative slot states.
 */
export class AvailabilityBoard {
  /** levelNumber -> size -> free count */
  private counts = new Map<number, Map<SlotSize, number>>();

  constructor(private readonly levels: ParkingLevel[]) {
    this.reconcile();
  }

  /** Rebuild cached counts from authoritative slot state. The audit/repair seam. */
  reconcile(): void {
    this.counts = new Map();
    for (const level of this.levels) {
      const perSize = new Map<SlotSize, number>();
      for (const size of Object.values(SlotSize)) {
        perSize.set(size, level.availableCount(size));
      }
      this.counts.set(level.levelNumber, perSize);
    }
  }

  recordOccupied(levelNumber: number, size: SlotSize): void {
    this.adjust(levelNumber, size, -1);
  }

  recordReleased(levelNumber: number, size: SlotSize): void {
    this.adjust(levelNumber, size, +1);
  }

  /** Total free slots of a size across the whole lot (what entry checks). */
  vacancy(size: SlotSize): number {
    let total = 0;
    for (const perSize of this.counts.values()) {
      total += perSize.get(size) ?? 0;
    }
    return total;
  }

  snapshot(): string {
    const lines: string[] = ["=== Availability ==="];
    for (const [level, perSize] of this.counts) {
      const parts = Object.values(SlotSize).map(
        (sz) => `${sz}:${perSize.get(sz) ?? 0}`,
      );
      lines.push(`Level ${level} -> ${parts.join("  ")}`);
    }
    return lines.join("\n");
  }

  private adjust(levelNumber: number, size: SlotSize, delta: number): void {
    const perSize = this.counts.get(levelNumber);
    if (!perSize) {
      return;
    }
    perSize.set(size, Math.max(0, (perSize.get(size) ?? 0) + delta));
  }
}
