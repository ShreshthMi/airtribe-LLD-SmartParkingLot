/**
 * Services — behaviour that coordinates domain objects but belongs to none of
 * them. SlotAllocator owns the concurrency boundary; BillingService owns the
 * charge computation. Each depends only on abstractions (strategies), not on
 * concretions (Dependency Inversion).
 */
export * from "./slot-allocator";
export * from "./billing-service";
