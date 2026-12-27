import { Check, X } from "lucide-react";
import { STEP_LABEL, STEPS, stepState, type TxState } from "./steps";

const ICON = {
  strokeLinecap: "square" as const,
  strokeLinejoin: "miter" as const,
  strokeWidth: 2.25,
};

export function TxBar({ state }: { state: TxState }) {
  return (
    <div className="grid grid-cols-7 gap-1" aria-hidden="true">
      {STEPS.map((step) => {
        const s = stepState(state, step);
        const colour =
          s === "done"
            ? "bg-gain"
            : s === "active"
              ? "bg-accent motion-safe:animate-pulse"
              : s === "failed"
                ? "bg-loss"
                : "bg-rule";
        return <span key={step} className={`h-1 ${colour}`} />;
      })}
    </div>
  );
}

export function TxSteps({ state }: { state: TxState }) {
  return (
    <ol className="grid grid-cols-7 gap-1" aria-label="Transaction progress">
      {STEPS.map((step, index) => {
        const s = stepState(state, step);
        const box =
          s === "done"
            ? "border-gain bg-gain text-white"
            : s === "active"
              ? "border-accent text-link"
              : s === "failed"
                ? "border-loss bg-loss text-white"
                : "border-rule-strong text-ink-3";
        return (
          <li key={step} className="flex min-w-0 flex-col items-center gap-2 text-center">
            <span
              className={`grid size-7 place-items-center border text-[11px] font-semibold ${box}`}
            >
              {s === "done" ? (
                <Check className="size-3.5" {...ICON} />
              ) : s === "failed" ? (
                <X className="size-3.5" {...ICON} />
              ) : (
                <span className="mono-87 font-mono">{index + 1}</span>
              )}
            </span>
            <span
              className={`w-full truncate text-[11px] sm:text-[12px] ${s === "active" ? "font-semibold text-ink" : "text-ink-2"}`}
            >
              {STEP_LABEL[step]}
              <span className="sr-only">
                {s === "done"
                  ? ", done"
                  : s === "active"
                    ? ", in progress"
                    : s === "failed"
                      ? ", failed"
                      : ", to do"}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
