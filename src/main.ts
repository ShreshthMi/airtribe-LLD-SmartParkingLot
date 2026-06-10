/**
 * Demo driver.
 *
 * Acts as the composition root: it builds the single ParkingLot and injects
 * collaborators (no Singleton, no global state). It then exercises every flow
 * the design claims to handle.
 *
 * Run with:  npm install && npm start
 */

import {
  Vehicle,
  ParkingSlot,
  ParkingLevel,
  ParkingLot,
  ParkingTicket,
  ParkingReceipt,
  Membership,
  AvailabilityBoard,
  VehicleType,
  SlotSize,
  PaymentMethod,
  MembershipTier,
} from "./domain";
import {
  NearestFirstAllocationStrategy,
  HourlyPricingStrategy,
} from "./strategies";
import { SlotAllocator, BillingService } from "./services";
import { InMemoryTicketRepository } from "./repositories";
import { EntryGate, ExitGate } from "./gates";

function hr(label: string): void {
  console.log(`\n----- ${label} -----`);
}

function printReceipt(r: ParkingReceipt): void {
  console.log(
    `Receipt  ticket=${r.ticketId}  reg=${r.regId}  amount=₹${r.amount}  via=${r.method}` +
      (r.note ? `  (${r.note})` : ""),
  );
}

// --- Build the lot (S=3, M=3, L=2, XL=1 across two levels) -------------------
function buildLot(): ParkingLot {
  const l1 = new ParkingLevel(1, [
    new ParkingSlot("L1-S1", 1, SlotSize.S, 1),
    new ParkingSlot("L1-S2", 1, SlotSize.S, 3),
    new ParkingSlot("L1-M1", 1, SlotSize.M, 1),
    new ParkingSlot("L1-M2", 1, SlotSize.M, 2),
    new ParkingSlot("L1-L1", 1, SlotSize.L, 1),
    new ParkingSlot("L1-XL1", 1, SlotSize.XL, 1),
  ]);
  const l2 = new ParkingLevel(2, [
    new ParkingSlot("L2-S1", 2, SlotSize.S, 1),
    new ParkingSlot("L2-M1", 2, SlotSize.M, 1),
    new ParkingSlot("L2-L1", 2, SlotSize.L, 1),
  ]);
  const board = new AvailabilityBoard([l1, l2]);
  return new ParkingLot("Mall Parking", [l1, l2], board);
}

function main(): void {
  // Composition root: build once, inject everywhere.
  const lot = buildLot();
  const allocator = new SlotAllocator(lot, new NearestFirstAllocationStrategy());
  const billing = new BillingService(new HourlyPricingStrategy());
  const tickets = new InMemoryTicketRepository();

  const entryA = new EntryGate("GATE-A", allocator, tickets);
  const entryB = new EntryGate("GATE-B", allocator, tickets);
  const exitA = new ExitGate("EXIT-A", allocator, billing, tickets);

  hr("Initial availability");
  console.log(lot.board.snapshot());

  // --- Entries --------------------------------------------------------------
  hr("Entries");
  const car = new Vehicle("KA01AB1234", VehicleType.CAR);
  const bike = new Vehicle("KA02CD5678", VehicleType.MOTORCYCLE);
  const bus = new Vehicle("KA03EF9012", VehicleType.BUS);

  const carRes = entryA.admit(car);
  const bikeRes = entryA.admit(bike);
  const busRes = entryA.admit(bus); // takes the only XL
  console.log(`Car      -> ${carRes.admitted ? "admitted " + carRes.ticket.ticketId + " @ slot " + carRes.ticket.slot.slotId : carRes.reason}`);
  console.log(`Bike     -> ${bikeRes.admitted ? "admitted " + bikeRes.ticket.ticketId + " @ slot " + bikeRes.ticket.slot.slotId : bikeRes.reason}`);
  console.log(`Bus      -> ${busRes.admitted ? "admitted " + busRes.ticket.ticketId + " @ slot " + busRes.ticket.slot.slotId : busRes.reason}`);

  // Second bus: XL is now full -> strict match means refusal, no overflow.
  const bus2 = new Vehicle("KA04GH3456", VehicleType.BUS);
  const bus2Res = entryA.admit(bus2);
  console.log(`Bus #2   -> ${bus2Res.admitted ? "admitted" : bus2Res.reason}`);

  hr("Availability after entries");
  console.log(lot.board.snapshot());

  // --- Fee calculation rules (shown directly for clarity) -------------------
  hr("Fee rules");
  const scratchSlot = new ParkingSlot("SCRATCH", 1, SlotSize.M, 99);
  const threeHrOneMinAgo = new Date(Date.now() - (3 * 60 + 1) * 60 * 1000);
  const longStay = new ParkingTicket("DEMO", car, scratchSlot, threeHrOneMinAgo);
  const now = new Date();
  const weekOut = new Date(Date.now() + 7 * 864e5);

  const gold = new Membership("MEM-G", car.regId, MembershipTier.GOLD, weekOut);
  const employee = new Membership("MEM-E", car.regId, MembershipTier.EMPLOYEE, weekOut);

  console.log(`Car, 3h 1m stay            -> ₹${billing.chargeForStay(longStay, now, null)} (base: rounds up to 4h × ₹40)`);
  console.log(`Same stay, GOLD member     -> ₹${billing.chargeForStay(longStay, now, gold)} (60% off)`);
  console.log(`Same stay, EMPLOYEE member -> ₹${billing.chargeForStay(longStay, now, employee)} (75% off)`);

  // --- Normal exit through the gate (with a GOLD membership) ----------------
  hr("Exit (ticket presented, GOLD member)");
  if (carRes.admitted) {
    const receipt = exitA.processExit(
      {
        ticketId: carRes.ticket.ticketId,
        ticketPresented: true,
        method: PaymentMethod.UPI,
      },
      gold,
    );
    printReceipt(receipt);
    console.log("Slot " + carRes.ticket.slot.slotId + " released.");
  }
  console.log(lot.board.snapshot());

  // --- Lost-ticket recovery -------------------------------------------------
  hr("Exit (ticket LOST)");
  if (bikeRes.admitted) {
    const receipt = exitA.processExit({
      regId: bike.regId,
      ticketId: bikeRes.ticket.ticketId, // known here, but driver declares it lost
      ticketPresented: false,
      method: PaymentMethod.CASH,
    });
    printReceipt(receipt);
    console.log("Vehicle let out; slot " + bikeRes.ticket.slot.slotId + " released best-effort.");
  }
  console.log(lot.board.snapshot());

  // --- Anti-double-settlement guard -----------------------------------------
  hr("Double-settlement guard");
  if (carRes.admitted) {
    try {
      exitA.processExit({
        ticketId: carRes.ticket.ticketId,
        ticketPresented: true,
        method: PaymentMethod.CARD,
      });
    } catch (e) {
      console.log("Rejected as expected: " + (e as Error).message);
    }
  }

  // --- Concurrency: two gates race for the last S slot ----------------------
  hr("Concurrency: two gates, one remaining S slot");
  const freshLot = buildLot();
  const raceAllocator = new SlotAllocator(freshLot, new NearestFirstAllocationStrategy());
  const raceTickets = new InMemoryTicketRepository();
  const g1 = new EntryGate("G1", raceAllocator, raceTickets);
  const g2 = new EntryGate("G2", raceAllocator, raceTickets);

  // Occupy S slots until exactly one remains free.
  while (freshLot.board.vacancy(SlotSize.S) > 1) {
    raceAllocator.claimSlot(new Vehicle("FILLER", VehicleType.MOTORCYCLE));
  }
  console.log(`S vacancy before race: ${freshLot.board.vacancy(SlotSize.S)}`);

  const r1 = g1.admit(new Vehicle("RACE-1", VehicleType.MOTORCYCLE));
  const r2 = g2.admit(new Vehicle("RACE-2", VehicleType.MOTORCYCLE));
  console.log(`Gate G1 -> ${r1.admitted ? "won slot " + r1.ticket.slot.slotId : r1.reason}`);
  console.log(`Gate G2 -> ${r2.admitted ? "won slot " + r2.ticket.slot.slotId : r2.reason}`);
  console.log("Exactly one gate wins the last slot; the other is cleanly refused.");
}

main();
