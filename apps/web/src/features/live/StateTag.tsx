import type { LiveState } from "./parts";

export const STATE_LABEL: Record<LiveState, string> = {
  live: "Live on Testnet",
  built: "Built, not running",
  planned: "Not yet",
};

const TONE: Record<LiveState, string> = {
  live: "border-accent text-link",
  built: "border-warn text-warn",
  planned: "border-rule-strong text-ink-2",
};

export function StateTag({ state }: { state: LiveState }) {
  return (
    <span
      className={`mono-87 inline-flex w-fit border px-2 py-0.5 font-mono text-label tracking-[0.08em] whitespace-nowrap uppercase ${TONE[state]}`}
    >
      {STATE_LABEL[state]}
    </span>
  );
}
