import { VehicleType } from "../domain";
import { PricingStrategy } from "./pricing-strategy";

const DEFAULT_HOURLY_RATE: Record<VehicleType, number> = {
  [VehicleType.MOTORCYCLE]: 20,
  [VehicleType.CAR]: 40,
  [VehicleType.TRUCK]: 60,
  [VehicleType.BUS]: 80,
};

/**
 * Per-hour pricing by vehicle type, with any started hour billed in full
 * (3h 1m -> 4h) and a 1-hour minimum.
 */
export class HourlyPricingStrategy implements PricingStrategy {
  constructor(
    private readonly rates: Record<VehicleType, number> = DEFAULT_HOURLY_RATE,
  ) {}

  calculateFee(type: VehicleType, entryTime: Date, exitTime: Date): number {
    return this.billedHours(entryTime, exitTime) * this.rates[type];
  }

  /**
   * Duration comes from absolute epoch timestamps, NOT wall-clock fields, so a
   * daylight-saving transition during the stay cannot corrupt the bill.
   */
  private billedHours(entryTime: Date, exitTime: Date): number {
    const ms = exitTime.getTime() - entryTime.getTime();
    const hours = ms / (1000 * 60 * 60);
    return Math.max(1, Math.ceil(hours));
  }
}
