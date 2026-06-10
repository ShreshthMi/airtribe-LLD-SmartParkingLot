# Smart Parking Lot — Low-Level Design

A backend LLD for a multi-level urban parking lot: it admits vehicles, assigns a
slot by size, tracks each stay, calculates the fee on exit, and keeps live
availability per level and size. Written in TypeScript so the OOP contracts
(interfaces, abstract behaviour, access modifiers, enums) are explicit.

The design progression is captured in three documents, read in order:

1. [`1-requirements.md`](./1-requirements.md) — what's in scope, what's out, and the forks that were resolved.
2. [`2-entities.md`](./2-entities.md) — the entities that are modelled, and the ones deliberately left out.
3. [`3-detailed-design.md`](./3-detailed-design.md) — per-entity attributes, behaviours, relationships, plus the design Q&A.

---

## Scope at a glance

**In:** multi-level lot · slot sizes `S/M/L/XL` · vehicle types mapped to a
required size · multiple entry/exit gates · ticket at entry, pay at exit ·
hourly fee by vehicle type · membership tiers (gold/silver/bronze/employee) granting per-tier discounts ·
multiple payment methods · real-time availability · maintenance for slots and
levels · lost-ticket recovery · concurrency-safe allocation.

**Out (deliberately):** reservations · valet · dedicated EV/cab floors · parking
history · e-tickets · traffic throttling · feedback/helpline · notifications ·
security/surveillance · person verification · physical anti-passback (needs
sensors/LPR) · horizontal scale & distributed coordination. Building any of
these against this brief is scope creep.

## Key assumptions

- **Strict size match, no overflow.** A car needs an `M` slot; if every `M` is
  taken it is **refused** (board shows vacancy 0). It does *not* spill into a
  larger free slot.
- **Billing rounds up.** Any started hour is charged in full (3h 1m → 4h), with
  a 1-hour minimum. Duration is computed from absolute timestamps, so DST
  transitions can't corrupt a bill.
- **Pay at exit.** Payment is settled when the vehicle leaves.
- **One lot instance**, created at the composition root and injected — not a
  Singleton.

## Architecture

Four layers, each depending only on the abstractions of the layer below
(Dependency Inversion):

```
gates        EntryGate · ExitGate            (thin controllers)
services     SlotAllocator · BillingService  (coordination + concurrency)
strategies   SlotAllocationStrategy · PricingStrategy   (Open/Closed seams)
model        Vehicle · ParkingSlot · ParkingLevel · ParkingLot · Ticket · …
repository   TicketRepository (interface)    (persistence boundary)
```

## Design patterns — and why each earns its place

| Pattern | Where | Why it's justified here |
|---|---|---|
| **Strategy** | `PricingStrategy`, `SlotAllocationStrategy` | The brief asks for a pluggable fee model *and* an allocation algorithm. New rate schemes or allocation policies slot in without editing callers (OCP). One concrete impl ships for each. |
| **Repository** | `TicketRepository` | Expresses the data model as an interface and keeps the store swappable. The DB schema lives behind it, not in the domain. |
| **Controller** (GRASP) | `EntryGate`, `ExitGate` | Gates orchestrate a use case and hold no business rules. |

**Consciously *not* used:**

- **Singleton** — a single lot instance is achieved by composition/injection,
  not a static `getInstance()`. The GoF form is a hidden global and hurts
  testability (violates DIP).
- **Observer / event bus** — the availability board is updated directly inside
  the claim/release operation. A pub-sub bus would be over-built for one
  consumer. (It's the natural extension point if many consumers appear.)
- **Factory hierarchy / `AbstractFactory`** — vehicle and slot creation is
  trivial; a factory class would add indirection for no gain.
- **Distributed locks** — single-node, in-memory state needs only in-process
  atomic claims (below). Distributed coordination is for a scaled-out fleet,
  which this brief is not.

## Class diagram

```mermaid
classDiagram
    class ParkingLot
    class ParkingLevel
    class ParkingSlot
    class AvailabilityBoard
    class Vehicle
    class ParkingTicket
    class ParkingReceipt
    class Membership
    class Discount

    class SlotAllocationStrategy {
      <<interface>>
      +pickSlot(candidates) ParkingSlot
    }
    class NearestFirstAllocationStrategy
    class PricingStrategy {
      <<interface>>
      +calculateFee(type, entry, exit) number
    }
    class HourlyPricingStrategy
    class TicketRepository {
      <<interface>>
      +save(ticket)
      +findById(id) ParkingTicket
    }
    class InMemoryTicketRepository
    class SlotAllocator
    class BillingService
    class EntryGate
    class ExitGate

    ParkingLot "1" *-- "1..*" ParkingLevel : Has-A (strong)
    ParkingLevel "1" *-- "1..*" ParkingSlot : Has-A (strong)
    ParkingLot "1" *-- "1" AvailabilityBoard : Has-A (strong)
    ParkingSlot "1" o-- "0..1" Vehicle : Has-A (weak)
    Membership "1" *-- "1" Discount : Has-A (strong)
    ParkingTicket --> Vehicle : Uses-A
    ParkingTicket --> ParkingSlot : Uses-A

    SlotAllocationStrategy <|.. NearestFirstAllocationStrategy
    PricingStrategy <|.. HourlyPricingStrategy
    TicketRepository <|.. InMemoryTicketRepository

    SlotAllocator --> ParkingLot : Uses-A
    SlotAllocator ..> SlotAllocationStrategy : Uses-A
    BillingService ..> PricingStrategy : Uses-A
    BillingService ..> Membership : Uses-A
    EntryGate ..> SlotAllocator : Uses-A
    EntryGate ..> TicketRepository : Uses-A
    ExitGate ..> SlotAllocator : Uses-A
    ExitGate ..> BillingService : Uses-A
    ExitGate ..> TicketRepository : Uses-A
```

## Concurrency model

The only real race is two gates claiming the same slot. It's handled at the
finest granularity: each `ParkingSlot.tryOccupy()` is an atomic
check-then-set. The allocator's strategy merely *suggests* a slot; the slot
itself decides who wins. The loser re-picks from the remaining free set. There
is **no lot-wide lock** — contention is per slot.

In this single-threaded TS runtime the check-then-set can't be pre-empted. In a
JVM/Go deployment the same two lines become a compare-and-set on an
`Atomic<SlotStatus>` (or a per-slot lock). If the work were pushed to a shared
database, the equivalent is a row-level lock (`SELECT … FOR UPDATE`) or
optimistic concurrency (a version column with a conditional update that retries).

## Fee model

`fee = billedHours(stay) × hourlyRate(vehicleType)`, then the membership modifier:
an active pass for the vehicle applies its **tier discount**
(`GOLD 60% · SILVER 35% · BRONZE 15% · EMPLOYEE 75%`) and a non-member pays the
full fare. Each `Membership` **has-a** `Discount` derived from its tier, so the
rate can never disagree with the tier. A **lost ticket** can't be priced by
duration (entry time is unknown/untrusted), so it falls back to a flat recovery
fee — exactly how commercial systems handle it.

## Edge cases

Handled in code: lot full for a size (refusal, no overflow) · lost ticket
(flat fee, slot released, driver never trapped) · double-settlement (a
closed/lost ticket can't be settled twice) · level maintenance (cascades to its
slots) · availability drift (`AvailabilityBoard.reconcile()` rebuilds counts
from authoritative slot state).

Documented but out of scope: physical anti-passback / tailgating (sensors/LPR) ·
periodic occupancy audit (no sensors here, so the slot state *is* ground truth).

## Project layout

```
parking-lot-lld/
├── 1-requirements.md
├── 2-entities.md
├── 3-detailed-design.md
├── src/
│   ├── domain/                              # the domain layer (base of the dependency graph)
│   │   ├── enums/                           # one file per enum (value vocabularies)
│   │   │   ├── vehicle-type.ts
│   │   │   ├── slot-size.ts
│   │   │   ├── slot-status.ts
│   │   │   ├── ticket-status.ts
│   │   │   ├── payment-method.ts
│   │   │   ├── membership-tier.ts
│   │   │   └── index.ts
│   │   ├── slot-size-policy.ts              # VehicleType → SlotSize (strict, no overflow)
│   │   ├── vehicle.ts
│   │   ├── parking-slot.ts                  # atomic claim; source of truth for occupancy
│   │   ├── parking-level.ts
│   │   ├── availability-board.ts            # derived cache of free counts
│   │   ├── parking-ticket.ts
│   │   ├── parking-receipt.ts
│   │   ├── membership.ts
│   │   ├── parking-lot.ts                   # aggregate root
│   │   └── index.ts                         # public surface (barrel)
│   ├── strategies/
│   │   ├── slot-allocation-strategy.ts      # interface (OCP/DIP seam)
│   │   ├── nearest-first-allocation-strategy.ts
│   │   ├── pricing-strategy.ts              # interface (OCP/DIP seam)
│   │   ├── hourly-pricing-strategy.ts
│   │   └── index.ts
│   ├── repositories/
│   │   ├── ticket-repository.ts             # interface (persistence boundary)
│   │   ├── in-memory-ticket-repository.ts
│   │   └── index.ts
│   ├── services/
│   │   ├── slot-allocator.ts                # concurrency boundary
│   │   ├── billing-service.ts
│   │   └── index.ts
│   ├── gates/
│   │   ├── entry-gate.ts                    # Controller
│   │   ├── exit-gate.ts                     # Controller
│   │   └── index.ts
│   └── main.ts                              # runnable demo / composition root
├── package.json
└── tsconfig.json
```

## Run

```bash
npm install
npm start        # runs the demo in src/main.ts
npm run typecheck
```
