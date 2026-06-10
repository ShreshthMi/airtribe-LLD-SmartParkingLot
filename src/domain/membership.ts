import { MembershipTier } from "./enums";
import { Discount } from "./discount";
import { TIER_DISCOUNT_PERCENT } from "./membership-discount-policy";

/**
 * A parking pass. An active pass for the vehicle applies its tier's discount to
 * the visit fee. The pass **has-a** Discount, derived from its tier at
 * construction — so the rate can never disagree with the tier.
 */
export class Membership {
  /** Has-A (strong): the discount this tier grants. */
  readonly discount: Discount;

  constructor(
    public readonly membershipId: string,
    public readonly regId: string,
    public readonly tier: MembershipTier,
    public readonly validTill: Date,
  ) {
    this.discount = new Discount(TIER_DISCOUNT_PERCENT[tier]);
  }

  /** Active if not past its validity instant. Tier governs the discount, not the duration. */
  isActiveAt(time: Date): boolean {
    return time.getTime() <= this.validTill.getTime();
  }

  /** True when this pass covers the given vehicle at the given time. */
  appliesTo(regId: string, time: Date): boolean {
    return this.regId === regId && this.isActiveAt(time);
  }
}
