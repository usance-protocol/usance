"use client";

import { useSyncExternalStore } from "react";

function subscribe(onTick: () => void) {
  const timer = setInterval(onTick, 1000);
  return () => clearInterval(timer);
}

const second = () => Math.floor(Date.now() / 1000);

export function useNow(serverNow: number): number {
  return useSyncExternalStore(subscribe, second, () => serverNow);
}
