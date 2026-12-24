"use client";

import { useSyncExternalStore } from "react";

const pad = (value: number) => String(value).padStart(2, "0");

function subscribe(onTick: () => void) {
  const timer = setInterval(onTick, 1000);
  return () => clearInterval(timer);
}
const nowSecond = () => Math.floor(Date.now() / 1000);
const serverSecond = () => null;

export function Countdown({ everyHours }: { everyHours: number }) {
  const now = useSyncExternalStore(subscribe, nowSecond, serverSecond);
  if (now === null) return <span className="tabular">--:--:--</span>;
  const period = everyHours * 3600;
  const target = Math.ceil((now + 1) / period) * period;
  const left = target - now;
  return (
    <time dateTime={new Date(target * 1000).toISOString()} className="tabular">
      {pad(Math.floor(left / 3600))}:{pad(Math.floor((left % 3600) / 60))}:{pad(left % 60)}
    </time>
  );
}
