import type { Notice } from "./events";
import { createNotifyStore, type KeyValue, type Locks } from "./store";

export type Permission = "unsupported" | "default" | "granted" | "denied";

const WORKER = "/desk-sw.js";
const SCOPE = "/desk";
const ICON = "/icons/icon-192.png";

const local: KeyValue = {
  getItem: (key) => globalThis.localStorage?.getItem(key) ?? null,
  setItem: (key, value) => globalThis.localStorage?.setItem(key, value),
};

const locks: Locks = {
  request: (name, run) =>
    globalThis.navigator?.locks === undefined
      ? run()
      : globalThis.navigator.locks.request(name, run),
};

export const notifyStore = createNotifyStore(local, locks);

export function permission(): Permission {
  if (typeof globalThis.Notification === "undefined") return "unsupported";
  return globalThis.Notification.permission;
}

export function subscribePermission(listener: () => void): () => void {
  let status: PermissionStatus | null = null;
  let live = true;
  document.addEventListener("visibilitychange", listener);
  globalThis.navigator?.permissions
    ?.query({ name: "notifications" })
    .then((found) => {
      if (!live) return;
      status = found;
      found.addEventListener("change", listener);
    })
    .catch((error: unknown) =>
      console.warn("notification permission changes are not reported", error)
    );
  return () => {
    live = false;
    document.removeEventListener("visibilitychange", listener);
    status?.removeEventListener("change", listener);
  };
}

async function registerWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return null;
  return navigator.serviceWorker.register(WORKER, { scope: SCOPE });
}

export async function turnOn(address: string): Promise<Permission> {
  if (permission() === "unsupported") return "unsupported";
  const answer = await globalThis.Notification.requestPermission();
  if (answer === "granted") {
    await registerWorker();
    notifyStore.setOn(address, true);
  }
  return answer;
}

export function turnOff(address: string) {
  notifyStore.setOn(address, false);
}

export function active(address: string): boolean {
  return notifyStore.prefs(address).on && permission() === "granted";
}

export async function showNotice(notice: Notice): Promise<void> {
  const options = { body: notice.body, tag: notice.key, icon: ICON, data: { href: notice.href } };
  const registration =
    "serviceWorker" in navigator
      ? ((await navigator.serviceWorker.getRegistration(SCOPE)) ?? (await registerWorker()))
      : null;
  if (registration !== null) {
    await registration.showNotification(notice.title, options);
    return;
  }
  const shown = new globalThis.Notification(notice.title, options);
  shown.addEventListener("click", () => {
    window.focus();
    window.location.assign(notice.href);
  });
}

export function noticeIfHidden(address: string | null, notice: Notice) {
  if (address === null || document.visibilityState !== "hidden" || !active(address)) return;
  showNotice(notice).catch((error: unknown) =>
    console.error("the notice could not be shown", error)
  );
}
