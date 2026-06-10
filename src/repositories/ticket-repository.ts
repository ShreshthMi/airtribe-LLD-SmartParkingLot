import { ParkingTicket } from "../domain";

/**
 * The persistence boundary for parking sessions, expressed as an *interface*.
 * The rest of the system depends on this abstraction, never on a concrete store
 * (Dependency Inversion). Swapping the in-memory map for Postgres/Redis is a
 * one-class change with no impact on gates or services. Backed by a `tickets`
 * table keyed on `ticket_id`; see 3-detailed-design.md for the schema mapping.
 */
export interface TicketRepository {
  save(ticket: ParkingTicket): void;
  findById(ticketId: string): ParkingTicket | undefined;
  findActiveByRegId(regId: string): ParkingTicket | undefined;
}
