import { VehicleType } from "./enums";

/** A vehicle. `type` drives the required slot size; `make`/`model` are not modelled (irrelevant to parking). */
export class Vehicle {
  constructor(
    public readonly regId: string,
    public readonly type: VehicleType,
  ) {}
}
