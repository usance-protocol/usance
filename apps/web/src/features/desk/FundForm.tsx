"use client";

import { Droplet, LoaderCircle } from "lucide-react";
import { useActionState } from "react";
import { fundWithFriendbot, type FundState } from "./friendbot";
import { ICON } from "./ui";
import { Button } from "@/components/ui/Button";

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
        <Button type="submit" size="md" disabled={pending} className="sm:h-12">
          {pending ? (
            <LoaderCircle className="size-4 motion-safe:animate-spin" {...ICON} />
          ) : (
            <Droplet className="size-4" {...ICON} />
          )}
          {pending ? "Funding…" : "Get 10,000 test XLM"}
        </Button>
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
