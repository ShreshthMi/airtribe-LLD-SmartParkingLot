# 3 — Detailed Design

For each entity: **attributes → behaviours → relationships**, worked
**bottom-up** (smallest entities first, the aggregate last). Relationships use a
fixed vocabulary:

- **Has-A (strong)** = composition — the child cannot exist without the parent;
  it is destroyed with it.
- **Has-A (weak)** = aggregation — the referenced object lives independently.
- **Uses-A** = dependency — a transient reference used to do work, not owned.

---

## Vehicle

- **Attributes:** `regId`, `type: VehicleType`
- **Behaviours:** none beyond accessors — a value object.
- **Relationships:** referenced by `ParkingSlot` (weak) and `ParkingTicket`
  (uses).

## ParkingSlot

- **Attributes:** `slotId`, `levelNumber`, `size: SlotSize`,
  `distanceToGate`, `status: SlotStatus`, `parkedVehicle: Vehicle | null`
- **Behaviours:**
  - `tryOccupy(vehicle): boolean` — **atomic** claim; returns false if not free.
  - `release()` — free the slot.
  - `setUnderMaintenance(bool)` — toggle maintenance.
  - `isFree()`, `getSize()`, `getStatus()`, `getVehicle()`
- **Relationships:** **Has-A (weak)** with `Vehicle` — a slot references the
  parked vehicle, but the vehicle exists independently of the slot.

The slot is the **Information Expert** for occupancy: it alone decides whether it
is free and who occupies it. `tryOccupy` is the system's atomic claim (see
Concurrency).

## ParkingLevel

- **Attributes:** `levelNumber`, `slots: ParkingSlot[]`, `underMaintenance`
- **Behaviours:**
  - `freeSlotsOfSize(size): ParkingSlot[]` — authoritative live view.
  - `availableCount(size): number`
  - `setUnderMaintenance(bool)` — **cascades** to every slot.
- **Relationships:** **Has-A (strong)** with `ParkingSlot` — slots are composed
  by the level and have no meaning without it.

## AvailabilityBoard

- **Attributes:** `counts: Map<level, Map<size, number>>` (a cache),
  reference to `levels`
- **Behaviours:**
  - `reconcile()` — rebuild counts from authoritative slot state.
  - `recordOccupied(level, size)` / `recordReleased(level, size)` — keep the
    cache in step with a claim/release.
  - `vacancy(size): number`, `snapshot(): string`
- **Relationships:** **Uses-A** with `ParkingLevel` (reads slot state to
  reconcile). Held by `ParkingLot` (strong).

The board is a **derived cache, never the source of truth**. It is updated inside
the same operation that flips a slot; if it ever drifts, `reconcile()` rebuilds
it from slots.

## ParkingTicket

- **Attributes:** `ticketId`, `vehicle`, `slot`, `entryTime`,
  `status: TicketStatus`, `exitTime`
- **Behaviours:** holds session state; `status` enforces the lifecycle
  (`ACTIVE → CLOSED` or `ACTIVE → LOST`) and blocks re-settlement.
- **Relationships:** **Uses-A** with `Vehicle` and `ParkingSlot`.

## ParkingReceipt

- **Attributes:** `ticketId`, `regId`, `amount`, `method`, `paidAt`, `note`
- **Behaviours:** value object — proof of payment.
- **Relationships:** produced by `ExitGate`.

## Membership

- **Attributes:** `membershipId`, `regId`, `tier: MembershipTier`, `validTill`,
  `discount: Discount` (derived from `tier` at construction)
- **Behaviours:** `isActiveAt(time): boolean`; `appliesTo(regId, time): boolean`
  (does this pass cover the vehicle now?).
- **Relationships:** **Has-A (strong)** a `Discount`; consulted by
  `BillingService` (uses).

## Discount

- **Attributes:** `percent` (clamped to 0–100 at construction).
- **Behaviours:** `applyTo(amount): number` — the reduced amount.
- **Relationships:** owned by `Membership` (composition). An immutable value
  object; the single way a price reduction is expressed.

## ParkingLot

- **Attributes:** `name`, `levels: ParkingLevel[]`, `board: AvailabilityBoard`
- **Behaviours:** structural holder; coordination lives in the services.
- **Relationships:** **Has-A (strong)** with `ParkingLevel` and
  `AvailabilityBoard`.

There is exactly **one** instance, built at the composition root and injected —
not a Singleton.

---

## Strategies (Open/Closed seams)

### SlotAllocationStrategy `<<interface>>`
- `pickSlot(candidates: ParkingSlot[]): ParkingSlot | null`
- Implemented by **NearestFirstAllocationStrategy** (free slot closest to the
  gate). First-fit or load-balanced policies are drop-in alternatives.

### PricingStrategy `<<interface>>`
- `calculateFee(type, entryTime, exitTime): number`
- Implemented by **HourlyPricingStrategy** (per-type hourly rate, round up,
  1-hour minimum).

## Services

### SlotAllocator
- **Uses-A** `ParkingLot` and a `SlotAllocationStrategy`.
- `claimSlot(vehicle): ParkingSlot | null` — strict-size match; atomic claim
  loop; updates the board on success; returns null when full.
- `releaseSlot(slot)` — frees the slot and updates the board.

### BillingService
- **Uses-A** a `PricingStrategy`.
- `chargeForStay(ticket, exitTime, membership)` — base fee, reduced by the
  member's tier discount when an active pass covers the vehicle (else full fare).
- `chargeForLostTicket()` — flat recovery fee.

## Gates (Controllers)

### EntryGate
- **Uses-A** `SlotAllocator`, `TicketRepository`.
- `admit(vehicle): AdmitResult` — claim a slot and issue a ticket, or refuse.

### ExitGate
- **Uses-A** `SlotAllocator`, `BillingService`, `TicketRepository`.
- `processExit(request, membership): ParkingReceipt` — normal exit, lost-ticket
  recovery, or rejection of an already-settled ticket.

## Repository layer (data model boundary)

The schema is expressed as repository **interfaces** so the domain never depends
on a concrete store.

- **TicketRepository** — `save`, `findById`, `findActiveByRegId`
  (implemented in-memory; back with a `tickets` table keyed on `ticket_id`).
- *Slot/level state* is part of the `ParkingLot` aggregate; persisted with it
  (`slot` table: `slot_id, level_number, size, status`).
- *Membership* would follow the same interface shape (`memberships` table keyed
  on `reg_id`).

---

## Algorithm — slot allocation

```
size := REQUIRED_SLOT_SIZE[vehicle.type]
for each level in lot:
    candidates := level.freeSlotsOfSize(size)      # exact size only
    while candidates not empty:
        choice := strategy.pickSlot(candidates)    # policy decides
        if choice.tryOccupy(vehicle):              # atomic claim
            board.recordOccupied(level, size)
            return choice                          # success
        candidates := candidates \ {choice}        # lost race → retry
return null                                        # full for this size → refuse
```

The strategy *suggests*; the slot's atomic claim *decides*. Strict size match
means a full size returns `null`, never a larger slot.

## Logic — fee calculation

```
billedHours := max(1, ceil((exitTime - entryTime) / 1 hour))   # absolute timestamps
base        := billedHours × hourlyRate[vehicleType]

if active membership covers vehicle at exit:
    charge := round(base × (1 - tierDiscount%[tier]))           # member: tier discount
else:
    charge := round(base)                                       # non-member: full fare

lost ticket: charge := LOST_TICKET_FLAT_FEE                     # entry time unknown
```

Using absolute timestamps (epoch millis) means a daylight-saving change during
the stay cannot corrupt the bill.

---

## Design Q&A

**Q. How does the availability board stay current?**
It's updated inside the same operation that claims or releases a slot, so it
never lags a successful change. Because it's a *cache*, `reconcile()` can rebuild
it from authoritative slot state at any time. Slots are truth; the board is a
fast read model.

**Q. How is a floor put under maintenance?**
`ParkingLevel.setUnderMaintenance(true)` sets the level flag and cascades to
every slot (`SlotStatus.UNDER_MAINTENANCE`). Those slots stop appearing in
`freeSlotsOfSize`, so the allocator skips them automatically.

**Q. What happens on a lost ticket?**
The exit gate records whether a ticket was presented. If not (or the id is
unknown), it takes the **lost-ticket recovery** path: a flat fee (duration can't
be trusted), a best-effort slot release if the record can still be located, and
the vehicle is let out. A driver is never trapped.

**Q. What stops a ticket being settled twice?**
The ticket lifecycle. Once `CLOSED` or `LOST`, a second `processExit` is
rejected. This is the software half of anti-passback.

**Q. How is concurrency handled?**
Each `ParkingSlot.tryOccupy()` is an atomic check-then-set; two gates targeting
the same slot resolve to exactly one winner, and the loser re-picks. No lot-wide
lock — contention is per slot. In a multithreaded runtime this maps to a CAS or
per-slot lock; on a shared DB, to a row lock or optimistic version check.

**Q. Why no Singleton, and why no distributed locks?**
A single lot instance is created at the composition root and injected — same
guarantee as a Singleton without the hidden global or the testability cost.
Distributed locks coordinate actors that don't share memory; a single-node,
in-memory system shares one heap, so in-process atomic claims are sufficient and
correct. Distributed coordination would only be warranted if the system were
scaled out across instances.
