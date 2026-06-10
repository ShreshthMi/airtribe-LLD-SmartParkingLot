import { ParkingTicket, TicketStatus } from "../domain";
import { TicketRepository } from "./ticket-repository";

/**
 * In-memory TicketRepository — the one lookup the runtime actually performs
 * (find a ticket by id, or the active ticket for a plate, at exit). A
 * production deployment swaps this for a database-backed implementation behind
 * the same interface, with zero changes to callers.
 */
export class InMemoryTicketRepository implements TicketRepository {
  private byId = new Map<string, ParkingTicket>();

  save(ticket: ParkingTicket): void {
    this.byId.set(ticket.ticketId, ticket);
  }

  findById(ticketId: string): ParkingTicket | undefined {
    return this.byId.get(ticketId);
  }

  findActiveByRegId(regId: string): ParkingTicket | undefined {
    for (const t of this.byId.values()) {
      if (t.vehicle.regId === regId && t.status === TicketStatus.ACTIVE) {
        return t;
      }
    }
    return undefined;
  }
}
