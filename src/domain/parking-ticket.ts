import { Vehicle } from "./vehicle";
import { ParkingSlot } from "./parking-slot";
import { TicketStatus } from "./enums";

/** A parking session. `status` enforces the lifecycle and blocks double-settlement. */
export class ParkingTicket {
  public status: TicketStatus = TicketStatus.ACTIVE;
  public exitTime: Date | null = null;

  constructor(
    public readonly ticketId: string,
    public readonly vehicle: Vehicle,
    public readonly slot: ParkingSlot,
    public readonly entryTime: Date,
  ) {}
}
