# 2 — Entities

## Modelled entities

| Entity | Responsibility |
|---|---|
| **Vehicle** | A vehicle identified by registration id and type. Type drives the required slot size. |
| **ParkingSlot** | A single slot — the unit of allocation and the source of truth for occupancy. Owns the atomic claim. |
| **ParkingLevel** | A floor; composes its slots and owns maintenance (which cascades to slots). |
| **ParkingLot** | The aggregate root; holds levels and the availability board. Stays thin. |
| **AvailabilityBoard** | A derived cache of free-slot counts per level/size; rebuildable from slot state. |
| **ParkingTicket** | A parking session: vehicle, slot, entry time, and lifecycle status. |
| **ParkingReceipt** | Proof of payment produced at exit. |
| **Membership** | A parking pass; an active pass applies its tier's discount to the visit fee. Owns a Discount (derived from its tier). |
| **Discount** | A percentage reduction applied to a fee. An immutable value object owned by a Membership. |
| **EntryGate** | Admits a vehicle: claim a slot, issue a ticket, or refuse. |
| **ExitGate** | Settles a stay: price, take payment, release the slot; handles lost tickets. |
| **SlotAllocator** | Finds and atomically claims a slot; the concurrency boundary. |
| **BillingService** | Computes the charge: base fee + membership/discount modifiers + lost-ticket fallback. |

## Enumerations

Type-like, closed sets are modelled as **enums**, not classes:

- **VehicleType** — `MOTORCYCLE, CAR, TRUCK, BUS`
- **SlotSize** — `S, M, L, XL`
- **SlotStatus** — `FREE, OCCUPIED, UNDER_MAINTENANCE`
- **TicketStatus** — `ACTIVE, CLOSED, LOST`
- **PaymentMethod** — `CASH, CARD, UPI`
- **MembershipTier** — `GOLD, SILVER, BRONZE, EMPLOYEE`

A fixed mapping `VehicleType → SlotSize` enforces strict allocation
(`MOTORCYCLE→S, CAR→M, TRUCK→L, BUS→XL`). A second fixed mapping
`MembershipTier → discount %` sets the rate (`GOLD→60, SILVER→35, BRONZE→15,
EMPLOYEE→75`).

## Deliberately excluded entities

Showing restraint matters as much as showing structure. These were considered
and left out on purpose:

| Not an entity | Why |
|---|---|
| `VehicleType` as a **class** | A vehicle's make/model (BMW, Maruti) is irrelevant to parking. Type is a fixed set → an **enum attribute**, not a class hierarchy. |
| `SlotSize` / `SpotType` as a **class** | A closed set of sizes. Enum attribute, not a class. |
| `PaymentProcessor` **hierarchy** (CashProcessor, CardProcessor…) | The brief asks to *calculate* fees, not integrate a gateway. Method is an **enum**; a processor hierarchy would be a payment subsystem we don't need. |
| `Reservation` / `Booking` | Out of scope — no advance booking. |
| `User` / `Account` / `Role` | Out of scope — no auth. |
| `Sensor` / `Camera` / `DisplayHardware` | Hardware concerns; this is a backend LLD. |
| `Notification` / `Alert` | Out of scope. |

## A note on naming

Names are intentionally distinct from the most common textbook version
(`ParkingFloor → ParkingLevel`, `ParkingSpot → ParkingSlot`,
`SpotType → SlotSize`, `DisplayPanel → AvailabilityBoard`,
`FeeCalculator → BillingService`) while staying idiomatic and self-describing.
