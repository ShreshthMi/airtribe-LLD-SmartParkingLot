import { ParkingLevel } from "./parking-level";
import { AvailabilityBoard } from "./availability-board";

/**
 * The parking lot aggregate. Holds structure (levels + board) and stays thin:
 * allocation, billing, and gate flows live in their own services (SRP). There
 * is exactly one instance per deployment, created at the composition root and
 * injected — deliberately NOT a GoF Singleton (which would be a hidden global
 * and hard to test).
 */
export class ParkingLot {
  constructor(
    public readonly name: string,
    public readonly levels: ParkingLevel[],
    public readonly board: AvailabilityBoard,
  ) {}
}
