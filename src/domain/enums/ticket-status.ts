/** Lifecycle of a parking session. Guards against double-settlement. */
export enum TicketStatus {
  ACTIVE = "ACTIVE",
  CLOSED = "CLOSED",
  LOST = "LOST",
}
