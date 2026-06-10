import { ParkingTicket, Vehicle, REQUIRED_SLOT_SIZE } from "../domain";
import { SlotAllocator } from "../services";
import { TicketRepository } from "../repositories";

export type AdmitResult =
  | { admitted: true; ticket: ParkingTicket }
  | { admitted: false; reason: string };

/**
 * Entry gate — a thin controller (GRASP Controller). It orchestrates the admit
 * use case and holds no business rules of its own.
 */
export class EntryGate {
  private seq = 0;

  constructor(
    public readonly gateId: string,
    private readonly allocator: SlotAllocator,
    private readonly tickets: TicketRepository,
  ) {}

  /**
   * Admit a vehicle: map its type to a slot size, atomically claim a slot, and
   * issue a ticket. If no slot of the required size is free, entry is refused
   * (the board already shows vacancy 0 for that size — no overflow).
   */
  admit(vehicle: Vehicle): AdmitResult {
    const slot = this.allocator.claimSlot(vehicle);
    if (!slot) {
      const size = REQUIRED_SLOT_SIZE[vehicle.type];
      return {
        admitted: false,
        reason: `No ${size} slot available (vacancy 0). Entry refused.`,
      };
    }
    const ticket = new ParkingTicket(
      this.nextTicketId(),
      vehicle,
      slot,
      new Date(),
    );
    this.tickets.save(ticket);
    return { admitted: true, ticket };
  }

  private nextTicketId(): string {
    this.seq += 1;
    return `${this.gateId}-T${this.seq}`;
  }
}
