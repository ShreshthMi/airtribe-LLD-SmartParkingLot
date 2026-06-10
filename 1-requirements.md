# 1 — Requirements

Requirements are split into what the system **does** (functional), the
**qualities** it must hold (non-functional), and an explicit **out-of-scope**
list. The out-of-scope list is deliberate: naming what we won't build is how the
design stays lean and avoids over-engineering.

## Functional requirements

1. The lot has multiple **levels**, each with a fixed set of slots.
2. Slots come in sizes **`S`, `M`, `L`, `XL`**.
3. Vehicles are typed (motorcycle, car, truck, bus); each type maps to exactly
   one required slot size.
4. On entry, the system **assigns a free slot of the required size** and issues a
   ticket. If none is free, entry is **refused** (no overflow into larger slots).
5. The lot has **multiple entry and exit gates** (one of each per gate; the
   model extends to more without change).
6. On exit, the system **calculates the fee** from the stay duration and vehicle
   type, takes payment, and **releases the slot**.
7. Fees support an **hourly rate per vehicle type**, with any started hour billed
   in full.
8. **Membership** tiers (gold / silver / bronze / employee) each grant a
   percentage **discount**; an active pass for the vehicle reduces its fee by the
   tier's rate. Discounts come solely from membership.
9. Multiple **payment methods** are accepted (cash / card / UPI).
10. **Real-time availability** is queryable per level and per size.
11. Slots and whole levels can be put **under maintenance**; level maintenance
    cascades to its slots.
12. A **lost ticket** is handled in-system: the exit gate records whether a
    ticket was presented; if lost, a flat recovery fee is charged and the
    vehicle is let out.

## Non-functional requirements

- **Concurrency-safe**: simultaneous entries/exits across gates must never
  double-assign a slot or corrupt availability.
- **Extensible (Open/Closed)**: new vehicle types, slot sizes, pricing models,
  and allocation policies are added without modifying existing classes.
- **Separation of concerns (SRP)**: allocation, pricing, and gate flow are
  distinct units; no god-class.
- **Persistence-agnostic**: the domain depends on repository interfaces, not a
  concrete store.
- **Testable**: no hidden global state; collaborators are injected.

## Out of scope (explicit)

Reservations / advance booking · valet parking · dedicated EV or cab floors ·
human attendants · parking history · e-tickets · traffic throttling · feedback /
helpline / complaints · reserve-for-specific-customer · notifications & capacity
alerts · security / surveillance · person/identity verification · horizontal
scale, sharding, and distributed coordination.

## Forks resolved

These are the decisions where the brief was silent and a choice had to be made:

- **Overflow on a full size?** No. A vehicle whose required size is full is
  refused; availability for that size reads 0. (Keeps allocation and "lot full"
  semantics simple and predictable.)
- **Fee rounding?** Round up to the next hour, 1-hour minimum.
- **When is payment taken?** At exit.
- **Lost ticket?** Handled in-system via a flat recovery fee — not punted to a
  human, and the driver is never trapped behind a barrier.
- **Allocation policy?** Nearest free slot to the gate, modelled as a swappable
  strategy so the policy can change later.
- **Single lot instance?** Yes — via injection at the composition root, not a
  Singleton.

## Documented real-world edges considered

- **Lost-ticket recovery** — a standard feature of commercial parking systems;
  charged as a flat fee because entry time is unknown. **Built.**
- **Double-settlement / ticket reuse** — the software slice of anti-passback. A
  ticket already closed or declared lost cannot be settled again. **Built.**
- **Availability drift** — live counts can diverge from physical reality, so the
  board is a *derived cache* over authoritative slot state, with a `reconcile()`
  rebuild seam. **Built (as a seam).**
- **DST / clock skew on duration** — avoided by computing duration from absolute
  timestamps. **Built.**
- **Physical anti-passback / tailgating** — a car following another through the
  barrier needs sensors/LPR to detect. **Out of scope.**
- **Periodic occupancy audit** — relevant only with physical sensors that can
  desync from the model. Not applicable to a sensor-less in-memory system.
  **Out of scope.**
