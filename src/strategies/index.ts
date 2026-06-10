/**
 * Strategies — the two genuine Open/Closed extension points in this design.
 * Each interface is the abstraction the outer layers depend on (DIP); concrete
 * policies plug in without editing callers (OCP). Interfaces are deliberately
 * narrow — one method each (Interface Segregation).
 */
export * from "./slot-allocation-strategy";
export * from "./nearest-first-allocation-strategy";
export * from "./pricing-strategy";
export * from "./hourly-pricing-strategy";
