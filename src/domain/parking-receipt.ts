import { PaymentMethod } from "./enums";

/** Proof of payment produced at exit. */
export class ParkingReceipt {
  constructor(
    public readonly ticketId: string,
    public readonly regId: string,
    public readonly amount: number,
    public readonly method: PaymentMethod,
    public readonly paidAt: Date,
    public readonly note: string = "",
  ) {}
}
