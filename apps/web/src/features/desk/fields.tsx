import type { ReactNode } from "react";

export function Field({
  id,
  label,
  hint,
  suffix,
  value,
  onChange,
  invalid,
  action,
}: {
  id: string;
  label: string;
  hint: ReactNode;
  suffix: string;
  value: string;
  onChange: (value: string) => void;
  invalid: boolean;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[0.9375rem] font-semibold">
          {label}
        </label>
        {action}
      </div>
      <div
        className={`flex h-14 items-center border bg-ground focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus ${invalid ? "border-loss" : "border-rule-strong"}`}
      >
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={invalid}
          aria-describedby={`${id}-hint`}
          placeholder="0"
          className="tabular h-full min-w-0 flex-1 bg-transparent px-4 text-[1.375rem] font-semibold outline-none placeholder:text-ink-3"
        />
        <span className="mono-87 shrink-0 px-4 font-mono text-[12px] tracking-[0.08em] text-ink-2 uppercase">
          {suffix}
        </span>
      </div>
      <p id={`${id}-hint`} className={`text-small ${invalid ? "text-loss" : "text-ink-2"}`}>
        {hint}
      </p>
    </div>
  );
}

export function MaxButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-small font-semibold text-link underline-offset-4 hover:underline"
    >
      {children}
    </button>
  );
}
