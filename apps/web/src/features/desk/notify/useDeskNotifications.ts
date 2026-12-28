"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import {
  notifyStore,
  permission,
  showNotice,
  subscribePermission,
  type Permission,
} from "./browser";
import { showNoticeToast } from "./NoticeToast";
import { readWatch } from "./read";

const OFF = { on: false, dismissed: false };

export function useNotifyState(address: string | null): {
  on: boolean;
  dismissed: boolean;
  permission: Permission;
} {
  const prefs = useSyncExternalStore(
    notifyStore.subscribe,
    () => (address === null ? OFF : notifyStore.prefs(address)),
    () => OFF
  );
  const allowed = useSyncExternalStore(
    subscribePermission,
    permission,
    () => "unsupported" as const
  );
  return { on: prefs.on, dismissed: prefs.dismissed, permission: allowed };
}

export function useDeskNotifications(address: string | null) {
  const router = useRouter();
  const state = useNotifyState(address);
  const background = state.on && state.permission === "granted";
  const watch = useQuery({
    queryKey: ["desk", address ?? "none", "watch"],
    queryFn: () => readWatch(address ?? ""),
    enabled: address !== null,
    refetchInterval: 60_000,
    refetchIntervalInBackground: background,
  });

  useEffect(() => {
    if (address === null || watch.data === undefined) return;
    const visible = document.visibilityState === "visible";
    if (!visible && !background) return;
    notifyStore
      .advance(address, watch.data)
      .then((notices) => {
        for (const notice of notices) {
          if (document.visibilityState === "visible") showNoticeToast(notice);
          else
            void showNotice(notice).catch((error: unknown) =>
              console.error("the notice could not be shown", error)
            );
        }
      })
      .catch((error: unknown) => console.error("the Desk could not work out new notices", error));
  }, [address, background, watch.data]);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const open = (event: MessageEvent) => {
      const data: unknown = event.data;
      if (typeof data !== "object" || data === null) return;
      const href = Reflect.get(data, "href");
      if (Reflect.get(data, "type") === "usance-open" && typeof href === "string")
        router.push(href);
    };
    navigator.serviceWorker.addEventListener("message", open);
    return () => navigator.serviceWorker.removeEventListener("message", open);
  }, [router]);
}
