"use client";

import { useActionState } from "react";
import { fundWithFriendbot, type FundState } from "./friendbot";

const initial: FundState = { status: "idle" };

export function FundForm() {
  const [state, action, pending] = useActionState(fundWithFriendbot, initial);
  return (
    <form action={action} className="flex flex-col gap-3">
      <label htmlFor="fund-address" className="text-small font-semibold">
        Your Testnet address
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="fund-address"
          name="address"
          required
          spellCheck={false}
          autoComplete="off"
          placeholder="G…"
          className="mono-87 h-12 min-w-0 flex-1 border border-rule-strong/60 bg-raised px-4 font-mono text-[13px] outline-none focus:border-cobalt"
        />
        <button
          type="submit"
          disabled={pending}
          className="h-12 bg-cobalt px-5 text-[0.9375rem] font-semibold text-white disabled:opacity-60"
        >
          {pending ? "Funding…" : "Get 10,000 test XLM"}
        </button>
      </div>
      <p role="status" aria-live="polite" className="min-h-5 text-small">
        {state.status === "funded" ? (
          <span className="text-gain">
            Funded. Your wallet should show 10,000 XLM within a few seconds.
          </span>
        ) : null}
        {state.status === "error" ? <span className="text-loss">{state.message}</span> : null}
      </p>
    </form>
  );
}
