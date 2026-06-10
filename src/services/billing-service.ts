import { ParkingTicket, Membership } from "../domain";
import { PricingStrategy } from "../strategies";

/** Flat fee charged when a ticket is lost (entry time unknown). Configurable. */
const LOST_TICKET_FLAT_FEE = 500;

/**
 * Computes what a driver owes. Pricing itself is delegated to a PricingStrategy;
 * BillingService applies the member's tier discount on top, and owns the
 * lost-ticket fallback. Discounts come solely from membership — there is no
 * ad-hoc operator discount.
 */
export class BillingService {
  constructor(
    private readonly pricing: PricingStrategy,
    private readonly lostTicketFee: number = LOST_TICKET_FLAT_FEE,
  ) {}

  /**
   * Normal exit (ticket presented). When an active membership covers the
   * vehicle, the fee is reduced by that pass's tier discount; otherwise the
   * driver pays the full base fare.
   */
  chargeForStay(
    ticket: ParkingTicket,
    exitTime: Date,
    membership: Membership | null,
  ): number {
    const base = this.pricing.calculateFee(
      ticket.vehicle.type,
      ticket.entryTime,
      exitTime,
    );
    if (membership && membership.appliesTo(ticket.vehicle.regId, exitTime)) {
      return Math.round(membership.discount.applyTo(base));
    }
    return Math.round(base);
  }

  /**
   * Lost-ticket charge. Entry time is unknown/untrusted, so a duration-based
   * fee is impossible — fall back to a flat fee. Mirrors commercial PARCS
   * "lost-ticket recovery".
   */
  chargeForLostTicket(): number {
    return this.lostTicketFee;
  }
}
