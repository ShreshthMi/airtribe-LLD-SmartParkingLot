import { ParkingTicket, ParkingReceipt, Membership, PaymentMethod, TicketStatus } from "../domain";
import { SlotAllocator, BillingService } from "../services";
import { TicketRepository } from "../repositories";

export interface ExitRequest {
  /** Ticket id the driver presents (absent if lost). */
  ticketId?: string;
  /** Plate, used for the receipt on a lost-ticket exit. */
  regId?: string;
  /** Did the driver actually present a readable ticket? */
  ticketPresented: boolean;
  method: PaymentMethod;
}

/**
 * Exit gate — a thin controller (GRASP Controller). It orchestrates the exit
 * use case (price, settle, release) and holds no business rules of its own.
 */
export class ExitGate {
  constructor(
    public readonly gateId: string,
    private readonly allocator: SlotAllocator,
    private readonly billing: BillingService,
    private readonly tickets: TicketRepository,
  ) {}

  /**
   * Process an exit.
   *
   *  - Ticket present & valid: duration-based fee, settle, release slot.
   *  - Ticket lost (not presented, or id unknown): lost-ticket recovery —
   *    flat fee, best-effort slot release, vehicle is let out. A driver is
   *    never trapped behind a barrier.
   *  - Ticket already closed/lost: rejected (anti-double-settlement guard;
   *    the software half of anti-passback).
   */
  processExit(
    request: ExitRequest,
    membership: Membership | null = null,
  ): ParkingReceipt {
    const exitTime = new Date();

    const ticket = request.ticketPresented
      ? this.tickets.findById(request.ticketId ?? "")
      : undefined;

    // Lost-ticket path: nothing presented, or the presented id is unknown.
    if (!request.ticketPresented || !ticket) {
      const amount = this.billing.chargeForLostTicket();

      // Best-effort: locate the still-active session (by plate, else by the
      // presented id) so the slot is genuinely freed and the ticket is marked
      // LOST. If nothing matches, the driver is still let out — never trapped.
      const lost = this.locateActiveTicket(request);
      if (lost && lost.status === TicketStatus.ACTIVE) {
        lost.status = TicketStatus.LOST;
        lost.exitTime = exitTime;
        this.allocator.releaseSlot(lost.slot);
      }

      return new ParkingReceipt(
        request.ticketId ?? lost?.ticketId ?? "LOST",
        request.regId ?? lost?.vehicle.regId ?? "UNKNOWN",
        amount,
        request.method,
        exitTime,
        "Lost-ticket recovery: flat fee charged; entry time unknown.",
      );
    }

    // Anti-double-settlement: a closed/lost ticket cannot be settled again.
    if (ticket.status !== TicketStatus.ACTIVE) {
      throw new Error(
        `Ticket ${ticket.ticketId} is already ${ticket.status}; cannot settle again.`,
      );
    }

    const amount = this.billing.chargeForStay(ticket, exitTime, membership);
    ticket.status = TicketStatus.CLOSED;
    ticket.exitTime = exitTime;
    this.allocator.releaseSlot(ticket.slot);

    const note =
      membership && membership.appliesTo(ticket.vehicle.regId, exitTime)
        ? `Member discount: ${membership.tier} (${membership.discount.percent}% off).`
        : "";

    return new ParkingReceipt(
      ticket.ticketId,
      ticket.vehicle.regId,
      amount,
      request.method,
      exitTime,
      note,
    );
  }

  /**
   * Best-effort lookup of the still-active session behind a lost ticket: prefer
   * the plate (findActiveByRegId), then fall back to a presented-but-unmatched
   * ticket id. Returns undefined when neither locates a record.
   */
  private locateActiveTicket(request: ExitRequest): ParkingTicket | undefined {
    if (request.regId) {
      const byPlate = this.tickets.findActiveByRegId(request.regId);
      if (byPlate) {
        return byPlate;
      }
    }
    if (request.ticketId) {
      return this.tickets.findById(request.ticketId);
    }
    return undefined;
  }
}
