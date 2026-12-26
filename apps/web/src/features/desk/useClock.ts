"use client";

import { useSyncExternalStore } from "react";

function subscribe(onTick: () => void) {
  const timer = setInterval(onTick, 1000);
  return () => clearInterval(timer);
}

const second = () => Math.floor(Date.now() / 1000);

export function useClock(): number {
  return useSyncExternalStore(subscribe, second, () => 0);
}
