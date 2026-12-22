import type { Job } from "../domain/plan.js";

export type Outcome =
  | { kind: "refused"; reason: string }
  | { kind: "landed"; hash: string; ledger: number }
  | { kind: "failed"; hash: string; ledger: number; reason: string }
  | { kind: "expired"; hash: string }
  | { kind: "rejected"; hash: string; reason: string };

export interface Submitter {
  attempt(job: Job): Promise<Outcome>;
}
