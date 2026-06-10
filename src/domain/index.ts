/**
 * Domain layer — the heart of the design and the base of the dependency graph.
 *
 * Each class owns exactly one responsibility (SRP) and lives in its own file.
 * The data each object needs to answer a question lives on that object (GRASP
 * Information Expert): a slot knows whether it is free; a membership knows
 * whether it is active. This barrel is the layer's public surface; the outer
 * layers (strategies, repositories, services, gates) depend on it, never the
 * reverse (Dependency Inversion).
 */
export * from "./enums";
export * from "./slot-size-policy";
export * from "./vehicle";
export * from "./parking-slot";
export * from "./parking-level";
export * from "./availability-board";
export * from "./parking-ticket";
export * from "./parking-receipt";
export * from "./discount";
export * from "./membership-discount-policy";
export * from "./membership";
export * from "./parking-lot";
