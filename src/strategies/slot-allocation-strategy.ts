import { ParkingSlot } from "../domain";

/**
 * HOW to pick among free slots (nearest, first-fit, load-balanced...). The brief
 * explicitly asks for an allocation algorithm, which justifies making it
 * pluggable (Open/Closed). Outer layers depend on this abstraction, never on a
 * concrete policy (Dependency Inversion). The interface is deliberately narrow —
 * a single method (Interface Segregation).
 */
export interface SlotAllocationStrategy {
  /**
   * Choose a slot from the supplied free candidates, or null if empty.
   * Candidates are already filtered to the exact required size by the caller,
   * so the strategy only decides the *policy*, not the size match.
   */
  pickSlot(candidates: ParkingSlot[]): ParkingSlot | null;
}
