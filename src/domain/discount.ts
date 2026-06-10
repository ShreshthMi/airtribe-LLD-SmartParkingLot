/**
 * A percentage price reduction (0–100) applied to a fee. An immutable value
 * object: the percent is clamped at construction, so an out-of-range discount is
 * unrepresentable. A `Membership` has-a `Discount` (derived from its tier); this
 * is the single way a reduction is expressed in the design.
 */
export class Discount {
  readonly percent: number;

  constructor(percent: number) {
    this.percent = Math.min(100, Math.max(0, percent));
  }

  /** Apply this discount to an amount, returning the reduced amount (unrounded). */
  applyTo(amount: number): number {
    return amount * (1 - this.percent / 100);
  }
}
