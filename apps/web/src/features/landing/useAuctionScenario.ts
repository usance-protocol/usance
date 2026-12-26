"use client";

import { useEffect, useRef, useState } from "react";
import { ARRIVALS, FILLS, PARTIES, REVEALS, TERM_DAYS } from "./scenario";

export type Status =
  "idle" | "sealed" | "revealed" | "forfeit" | "matched" | "unmatched" | "funded" | "done";
export type Tone = "ink" | "cobalt" | "gain";
export interface Spark {
  dir: "in" | "out";
  tone: Tone;
  n: number;
}
export interface Scene {
  statuses: Record<string, Status>;
  sparks: Record<string, Spark>;
  title: string;
  note: string;
  rate: boolean;
  day: number | null;
}

const blank = (): Scene => ({
  statuses: Object.fromEntries(PARTIES.map((p) => [p.key, "idle" as Status])),
  sparks: {},
  title: "Commit window open",
  note: "0 of 10 bids in",
  rate: false,
  day: null,
});

const settled = (): Scene => ({
  ...blank(),
  statuses: Object.fromEntries(
    PARTIES.map((p) => [p.key, (p.reveals ? "funded" : "forfeit") as Status])
  ),
  title: "Loans start",
  note: "USDC to borrowers, receipts to lenders",
  rate: true,
});

type Event = [number, (scene: Scene) => Scene];

function script(): Event[] {
  const events: Event[] = [[0, () => blank()]];
  let n = 0;
  const fire = (scene: Scene, key: string, dir: "in" | "out", tone: Tone): Scene => ({
    ...scene,
    sparks: { ...scene.sparks, [key]: { dir, tone, n: (n += 1) } },
  });
  const set = (scene: Scene, key: string, status: Status): Scene => ({
    ...scene,
    statuses: { ...scene.statuses, [key]: status },
  });

  ARRIVALS.forEach((key, index) => {
    events.push([
      500 + index * 560,
      (s) => ({
        ...fire(set(s, key, "sealed"), key, "in", "ink"),
        note: `${index + 1} of 10 bids in`,
      }),
    ]);
  });
  const reveal = 6400;
  events.push([
    reveal,
    (s) => ({
      ...s,
      title: "Reveal window open",
      note: "Each bidder opens their own bid",
    }),
  ]);
  REVEALS.forEach((key, index) => {
    events.push([
      reveal + 500 + index * 330,
      (s) => ({
        ...fire(set(s, key, "revealed"), key, "in", "ink"),
        note: `${index + 1} of 10 revealed`,
      }),
    ]);
  });
  const missed = reveal + 500 + REVEALS.length * 330 + 300;
  events.push([missed, (s) => ({ ...set(s, "b3", "forfeit"), note: "One bid never revealed" })]);
  const clear = missed + 900;
  events.push([
    clear,
    (s) => ({
      ...s,
      title: "Clearing",
      note: "Finding the rate that matches the most money",
    }),
  ]);
  events.push([
    clear + 1100,
    (s) => {
      const statuses = { ...s.statuses };
      PARTIES.forEach((p) => {
        if (statuses[p.key] === "forfeit") return;
        statuses[p.key] = (FILLS.get(p.key) ?? BigInt(0)) > BigInt(0) ? "matched" : "unmatched";
      });
      return {
        ...s,
        statuses,
        rate: true,
        title: "One rate set",
        note: "Everyone matched gets the same rate",
      };
    },
  ]);
  const settle = clear + 2900;
  events.push([
    settle,
    (s) => ({
      ...s,
      title: "Loans start",
      note: "USDC to borrowers, receipts to lenders",
    }),
  ]);
  PARTIES.filter((p) => p.reveals).forEach((p, index) => {
    events.push([
      settle + 200 + index * 120,
      (s) => fire(set(s, p.key, "funded"), p.key, "out", "cobalt"),
    ]);
  });
  const term = settle + 2400;
  events.push([
    term,
    (s) => ({
      ...s,
      title: "The term runs",
      note: "Rate fixed, nobody can change it",
      day: 1,
    }),
  ]);
  for (let day = 10; day <= TERM_DAYS; day += 10) {
    events.push([term + (day / 10) * 220, (s) => ({ ...s, day })]);
  }
  const repay = term + 2500;
  events.push([
    repay,
    (s) => ({ ...s, title: `Day ${TERM_DAYS}`, note: "Borrowers repay, collateral comes back" }),
  ]);
  PARTIES.filter((p) => p.role === "borrow" && p.reveals).forEach((p, index) => {
    events.push([
      repay + 300 + index * 260,
      (s) => fire(set(s, p.key, "done"), p.key, "in", "gain"),
    ]);
  });
  const payout = repay + 1700;
  events.push([payout, (s) => ({ ...s, note: "Lenders are paid in full" })]);
  PARTIES.filter((p) => p.role === "lend").forEach((p, index) => {
    events.push([
      payout + 200 + index * 200,
      (s) => fire(set(s, p.key, "done"), p.key, "out", "gain"),
    ]);
  });
  events.push([payout + 3400, () => blank()]);
  return events;
}

export function useAuctionScenario() {
  const stage = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<Scene>(blank);

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const timer = window.setTimeout(() => setScene(settled()), 0);
      return () => window.clearTimeout(timer);
    }
    const events = script();
    const total = events[events.length - 1]?.[0] ?? 0;
    let timers: number[] = [];
    let cycle = 0;
    const run = () => {
      events.forEach(([at, apply]) => {
        timers.push(window.setTimeout(() => setScene(apply), at));
      });
      cycle = window.setTimeout(run, total + 50);
    };
    const stop = () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers = [];
      window.clearTimeout(cycle);
    };
    const observer = new IntersectionObserver(([entry]) => {
      stop();
      if (entry?.isIntersecting) run();
    });
    observer.observe(element);
    return () => {
      stop();
      observer.disconnect();
    };
  }, []);

  return { stage, scene };
}
