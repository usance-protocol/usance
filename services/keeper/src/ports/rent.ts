import type { Holdings } from "../domain/rent.js";

export interface RentReport {
  extended: number;
  paid: bigint;
  dailyCost: bigint;
  problems: string[];
}

export interface Rent {
  pass(holdings: Holdings): Promise<RentReport>;
}
