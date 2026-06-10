/**
 * Repository layer — the persistence boundary. The data model is expressed as
 * interfaces; the rest of the system depends on these abstractions, never on a
 * concrete store (Dependency Inversion). Swapping the in-memory map for
 * Postgres/Redis is a one-class change with no impact on gates or services.
 */
export * from "./ticket-repository";
export * from "./in-memory-ticket-repository";
