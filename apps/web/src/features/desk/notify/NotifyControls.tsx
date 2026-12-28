"use client";

import { Bell, BellOff, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ICON } from "../ui";
import { turnOff, turnOn, notifyStore, type Permission } from "./browser";
import { useNotifyState } from "./useDeskNotifications";

const LIMITS =
  "Works while a Desk tab is open, even in the background, and can arrive up to a minute late. Phones may stop checking a background tab. On iPhone, only when the Desk is added to the Home Screen.";

function stateLine(permission: Permission, on: boolean): string {
  if (permission === "unsupported") return "This browser cannot show notifications.";
  if (permission === "denied")
    return "Blocked in this browser. Allow notifications for this site in the browser's site settings, then turn this on.";
  return on
    ? "On. You get a notice when your orders, loans or claims change."
    : "Off. Turn on to get a notice when your orders, loans or claims change.";
}

function useToggle(address: string) {
  const state = useNotifyState(address);
  const [asking, setAsking] = useState(false);
  const toggle = async () => {
    if (state.on) {
      turnOff(address);
      return;
    }
    setAsking(true);
    try {
      await turnOn(address);
    } catch (error) {
      console.error("notifications could not be turned on", error);
    } finally {
      setAsking(false);
    }
  };
  return { state, asking, toggle };
}

export function NotifySetting({ address }: { address: string }) {
  const { state, asking, toggle } = useToggle(address);
  const blocked = state.permission === "unsupported" || state.permission === "denied";
  return (
    <div className="flex flex-col gap-2 border-t border-rule px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <span id="notify-label" className="flex items-center gap-2 text-small font-semibold">
          {state.on ? (
            <Bell aria-hidden="true" className="size-4" {...ICON} />
          ) : (
            <BellOff aria-hidden="true" className="size-4" {...ICON} />
          )}
          Browser notifications
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={state.on}
          aria-labelledby="notify-label"
          disabled={blocked || asking}
          onClick={() => void toggle()}
          className={`relative h-6 w-11 shrink-0 border transition-colors disabled:opacity-50 ${state.on ? "border-accent bg-accent" : "border-rule-strong bg-sunken"}`}
        >
          <span
            aria-hidden="true"
            className={`absolute top-0.5 size-[18px] transition-[left] ${state.on ? "left-[22px] bg-ground" : "left-0.5 bg-ink-2"}`}
          />
        </button>
      </div>
      <p className="text-small leading-[1.5] text-ink-2">
        {asking ? "Waiting for your browser's answer…" : stateLine(state.permission, state.on)}
      </p>
      {state.permission === "unsupported" ? null : (
        <p className="text-[12.5px] leading-[1.5] text-ink-2">{LIMITS}</p>
      )}
    </div>
  );
}

export function NotifyCard({ address }: { address: string }) {
  const { state, asking, toggle } = useToggle(address);
  if (state.on || state.dismissed || state.permission === "unsupported") return null;
  return (
    <section
      aria-labelledby="notify-card"
      className="relative flex flex-col gap-4 border border-rule bg-raised p-5 pr-14 sm:flex-row sm:items-center sm:justify-between sm:p-6 sm:pr-16"
    >
      <div className="flex items-start gap-4">
        <span className="grid size-10 shrink-0 place-items-center bg-ink text-ground">
          <Bell aria-hidden="true" className="size-4" {...ICON} />
        </span>
        <div className="flex flex-col gap-1.5">
          <h2 id="notify-card" className="font-semibold">
            Get a notice when your auctions move
          </h2>
          <p className="max-w-[44rem] text-small leading-[1.55] text-ink-2">
            {state.permission === "denied"
              ? "Notifications are blocked for this site. Allow them in the browser's site settings, then turn them on from your account menu."
              : `Reveals, clearing, repayment deadlines, claims ready to redeem and sales on your collateral. Nothing leaves your browser. ${LIMITS}`}
          </p>
        </div>
      </div>
      {state.permission === "denied" ? null : (
        <Button size="sm" onClick={() => void toggle()} disabled={asking}>
          <Bell className="size-4" {...ICON} /> {asking ? "Waiting for your browser" : "Turn on"}
        </Button>
      )}
      <button
        type="button"
        onClick={() => notifyStore.dismissCard(address)}
        className="absolute top-2 right-2 grid size-11 place-items-center text-ink-2 hover:text-ink"
      >
        <X aria-hidden="true" className="size-4" {...ICON} />
        <span className="sr-only">Hide this card</span>
      </button>
    </section>
  );
}
