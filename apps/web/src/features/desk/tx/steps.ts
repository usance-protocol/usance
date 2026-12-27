export const STEPS = ["prepare", "check", "review", "sign", "send", "confirm", "record"] as const;

export type StepId = (typeof STEPS)[number];

export type TxStatus = "idle" | "working" | "waiting" | "done" | "failed";

export interface TxState {
  step: StepId;
  status: TxStatus;
  error: string | null;
  hash: string | null;
  ledger: number | null;
  restore: boolean;
}

export const IDLE: TxState = {
  step: "prepare",
  status: "idle",
  error: null,
  hash: null,
  ledger: null,
  restore: false,
};

export const STEP_LABEL: Record<StepId, string> = {
  prepare: "Prepare",
  check: "Check",
  review: "Review",
  sign: "Sign",
  send: "Send",
  confirm: "Confirm",
  record: "Record",
};

export const STEP_DOING: Record<StepId, string> = {
  prepare: "Preparing the transaction",
  check: "Checking it against Testnet",
  review: "Waiting for you to review",
  sign: "Waiting for your wallet",
  send: "Sending to Stellar",
  confirm: "Waiting for a ledger to confirm it",
  record: "Updating your positions",
};

export type TxEvent =
  | { type: "start" }
  | { type: "advance"; step: StepId }
  | { type: "await" }
  | { type: "restore" }
  | { type: "sent"; hash: string }
  | { type: "confirmed"; ledger: number }
  | { type: "done" }
  | { type: "fail"; error: string }
  | { type: "reset" };

export function reduce(state: TxState, event: TxEvent): TxState {
  switch (event.type) {
    case "start":
      return { ...IDLE, status: "working" };
    case "advance":
      if (state.status === "failed" || state.status === "done") return state;
      if (STEPS.indexOf(event.step) < STEPS.indexOf(state.step)) return state;
      return { ...state, step: event.step, status: "working" };
    case "await":
      return state.status === "working" ? { ...state, status: "waiting" } : state;
    case "restore":
      return { ...state, restore: true };
    case "sent":
      return { ...state, hash: event.hash };
    case "confirmed":
      return { ...state, ledger: event.ledger };
    case "done":
      return state.status === "failed" ? state : { ...state, step: "record", status: "done" };
    case "fail":
      return { ...state, status: "failed", error: event.error };
    case "reset":
      return IDLE;
  }
}

export function stepState(state: TxState, step: StepId): "todo" | "active" | "done" | "failed" {
  const at = STEPS.indexOf(state.step);
  const index = STEPS.indexOf(step);
  if (state.status === "idle") return "todo";
  if (state.status === "done") return "done";
  if (index < at) return "done";
  if (index > at) return "todo";
  return state.status === "failed" ? "failed" : "active";
}

export function isBusy(state: TxState): boolean {
  return state.status === "working" || (state.status === "waiting" && state.step !== "review");
}

const SIGN = STEPS.indexOf("sign");

export function logged(state: TxState): boolean {
  return STEPS.indexOf(state.step) >= SIGN && state.status !== "idle";
}

export function toasted(state: TxState): boolean {
  return state.hash !== null || state.status === "done";
}
