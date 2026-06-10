/**
 * Fixed mapping: membership tier -> discount percentage applied to the visit fee.
 *
 * Kept as a domain policy constant (the same shape as slot-size-policy) so the
 * rate schedule has a single home, and a Membership cannot be constructed with a
 * discount that disagrees with its tier.
 */

import { MembershipTier } from "./enums";

export const TIER_DISCOUNT_PERCENT: Record<MembershipTier, number> = {
  [MembershipTier.GOLD]: 60,
  [MembershipTier.SILVER]: 35,
  [MembershipTier.BRONZE]: 15,
  [MembershipTier.EMPLOYEE]: 75,
};
