/**
 * Enumerations — closed value vocabularies, one per file.
 *
 * Design note: "type" is modelled as an enum *attribute*, never as its own
 * class. A vehicle's make (BMW, Maruti) is irrelevant to parking, and a slot
 * size is a fixed, closed set — neither earns a class hierarchy. Promoting
 * these to enums (instead of strings/ints) also removes primitive obsession
 * and makes invalid states unrepresentable.
 *
 * This barrel keeps every existing `from "./enums"` import working unchanged.
 */
export * from "./vehicle-type";
export * from "./slot-size";
export * from "./slot-status";
export * from "./ticket-status";
export * from "./payment-method";
export * from "./membership-tier";
