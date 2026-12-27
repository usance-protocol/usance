"use client";

import { useSyncExternalStore } from "react";
import {
  connect,
  disconnect,
  recheckNetwork,
  serverSnapshot,
  snapshot,
  subscribe,
} from "./session";

export function useWallet() {
  const session = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  return { ...session, connect, disconnect, recheckNetwork };
}
