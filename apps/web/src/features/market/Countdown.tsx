"use client";

import { useSyncExternalStore } from "react";

const pad = (value: number) => String(value).padStart(2, "0");

function subscribe(onTick: () => void) {
  const timer = setInterval(onTick, 1000);
  return () => clearInterval(timer);
}
const nowSecond = () => Math.floor(Date.now() / 1000);
const serverSecond = () => null;

export function Countdown({ opensAt, done = "Opening now" }: { opensAt: number; done?: string }) {
  const now = useSyncExternalStore(subscribe, nowSecond, serverSecond);
  if (now === null) return <span className="tabular">--:--:--</span>;
  const left = opensAt - now;
  if (left <= 0) return <span>{done}</span>;
  const days = Math.floor(left / 86_400);
  const clock = `${pad(Math.floor((left % 86_400) / 3600))}:${pad(Math.floor((left % 3600) / 60))}:${pad(left % 60)}`;
  return (
    <time dateTime={new Date(opensAt * 1000).toISOString()} className="tabular">
      {days > 0 ? `${days}d ` : ""}
      {clock}
    </time>
  );
}
