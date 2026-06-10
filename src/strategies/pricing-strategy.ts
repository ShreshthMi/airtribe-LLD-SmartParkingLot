import { VehicleType } from "../domain";

/**
 * HOW a base fee is computed. New rate models (surge, flat-day, tiered) slot in
 * without touching callers (Open/Closed). BillingService depends on this
 * abstraction, not a concrete rate scheme (Dependency Inversion).
 */
export interface PricingStrategy {
  /** Base fee for a completed stay, before membership/discount modifiers. */
  calculateFee(type: VehicleType, entryTime: Date, exitTime: Date): number;
}
