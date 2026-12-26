"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef } from "react";
import {
  Countdown,
  latestRate,
  percent,
  type NextAuction,
  type TenorRate,
} from "@/features/market";
import { EXAMPLE_RATE_BP } from "./example";

gsap.registerPlugin(useGSAP);

const ROWS = [47, 60.5, 74];
const PHASES = ["Bids sealed", "Bids opened", "One rate set", "Loan starts"];
const TILE_TOPS = [17, 24, 31];
const PULSE_SECONDS: Record<number, number> = { 7: 7, 28: 11, 91: 16 };

function spread(rateBp: number) {
  return {
    bids: [rateBp + 31, rateBp + 14, rateBp + 2],
    offers: [rateBp - 26, rateBp - 11, rateBp - 1],
  };
}

function Tile({ side, bp, top }: { side: "bid" | "offer"; bp: number; top: number }) {
  return (
    <span
      data-tile={side}
      className="absolute h-[5%] w-[19%] opacity-0"
      style={{ top: `${top}%`, left: side === "bid" ? "6%" : "75%" }}
    >
      <span
        data-hash
        className="absolute inset-0 flex items-center justify-between border border-ground/25 px-[8%] text-[clamp(0.5rem,0.8vw,0.6875rem)] text-ground/50"
      >
        <span className="h-[2px] w-1/2 bg-ground/30" />
        <span className="size-[5px] bg-ground/40" />
      </span>
      <span
        data-value
        className={`tabular absolute inset-0 flex items-center justify-between px-[8%] text-[clamp(0.5rem,0.8vw,0.6875rem)] font-semibold opacity-0 ${side === "bid" ? "bg-ground text-ink" : "bg-cobalt text-white"}`}
      >
        <span>{side === "bid" ? "Borrow" : "Lend"}</span>
        <span>{(bp / 100).toFixed(2)}</span>
      </span>
    </span>
  );
}

export function TermStructure({ tenors, next }: { tenors: TenorRate[]; next: NextAuction | null }) {
  const shown = (tenor: TenorRate) => latestRate(tenor) ?? EXAMPLE_RATE_BP;
  const root = useRef<HTMLDivElement>(null);
  const longest = Math.max(...tenors.map((tenor) => tenor.termDays));
  const reach = (termDays: number) => 12 + (termDays / longest) * 52;

  useGSAP(
    () => {
      const q = gsap.utils.selector(root);
      const media = gsap.matchMedia();
      media.add(
        {
          motion: "(prefers-reduced-motion: no-preference)",
          still: "(prefers-reduced-motion: reduce)",
        },
        (context) => {
          if (context.conditions?.still) {
            gsap.set(q("[data-phase]"), { opacity: (i: number) => (i === 3 ? 1 : 0) });
            gsap.set(q("[data-seg]"), { scaleX: 1 });
            return;
          }
          const intro = gsap.timeline({ delay: 0.3, defaults: { ease: "expo.out" } });
          intro.from(q("[data-cut]"), { scaleX: 0, duration: 1.6, stagger: 0.14 });
          intro.from(
            q("[data-end]"),
            { scale: 0, duration: 0.7, stagger: 0.14, ease: "back.out(2)" },
            0.9
          );
          intro.from(q("[data-label]"), { opacity: 0, y: 8, duration: 0.8, stagger: 0.08 }, 1.1);

          tenors.forEach((tenor, row) => {
            const pulse = q(`[data-pulse="${row}"]`);
            const end = q(`[data-end="${row}"]`);
            const repaid = q(`[data-repaid="${row}"]`);
            const lap = gsap.timeline({ repeat: -1, delay: 1.8 + row * 0.5 });
            lap.fromTo(
              pulse,
              { left: "0%", opacity: 0 },
              {
                left: `${reach(tenor.termDays) - 2.2}%`,
                opacity: 1,
                duration: PULSE_SECONDS[tenor.termDays] ?? 6,
                ease: "none",
              }
            );
            lap.to(pulse, { opacity: 0, duration: 0.15 });
            lap.fromTo(
              end,
              { scale: 1 },
              { scale: 1.15, duration: 0.35, yoyo: true, repeat: 1, ease: "power2.out" },
              "<"
            );
            lap.fromTo(repaid, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.3 }, "<");
            lap.to(repaid, { opacity: 0, duration: 0.4, delay: 0.7 });
          });

          const phase = q("[data-phase]");
          const segs = q("[data-seg]");
          gsap.set(phase, { opacity: 0, yPercent: 100 });
          const show = (timeline: gsap.core.Timeline, index: number, at: number) => {
            timeline.to(phase, { opacity: 0, yPercent: -100, duration: 0.3 }, at);
            timeline.fromTo(
              phase[index],
              { opacity: 0, yPercent: 100 },
              { opacity: 1, yPercent: 0, duration: 0.35, immediateRender: false },
              at + 0.1
            );
            timeline.fromTo(
              segs[index],
              { scaleX: 0 },
              { scaleX: 1, duration: 1.2, ease: "none", immediateRender: false },
              at
            );
          };

          const master = gsap.timeline({
            repeat: -1,
            delay: 2.4,
            defaults: { ease: "power2.inOut" },
          });
          master.timeScale(0.5);
          tenors.forEach((tenor, row) => {
            const set = q(`[data-set="${row}"]`)[0];
            if (!set) return;
            const tiles = gsap.utils.toArray<HTMLElement>("[data-tile]", set);
            const hashes = gsap.utils.toArray<HTMLElement>("[data-hash]", set);
            const values = gsap.utils.toArray<HTMLElement>("[data-value]", set);
            const chip = q(`[data-chip="${row}"]`);
            const rate = q(`[data-rate="${row}"]`);
            const cut = q(`[data-cut="${row}"]`);
            const tag = q(`[data-tag="${row}"]`);
            const t = master.duration();
            master.fromTo(
              tag,
              { opacity: 0 },
              { opacity: 0.6, duration: 0.4, immediateRender: false },
              t
            );
            master.to(tag, { opacity: 0, duration: 0.3 }, t + 5.2);
            master.set(segs, { scaleX: 0 }, t);
            show(master, 0, t);
            master.fromTo(
              tiles,
              { opacity: 0, x: (i: number) => (i < 3 ? -14 : 14) },
              { opacity: 1, x: 0, duration: 0.5, stagger: 0.07, ease: "power3.out" },
              t
            );
            show(master, 1, t + 1.3);
            master.to(hashes, { opacity: 0, scaleY: 0.2, duration: 0.25, stagger: 0.05 }, t + 1.3);
            master.fromTo(
              values,
              { opacity: 0, scaleY: 0.2 },
              { opacity: 1, scaleY: 1, duration: 0.3, stagger: 0.05 },
              t + 1.45
            );
            show(master, 2, t + 2.6);
            master.to(
              tiles,
              { left: "40.5%", top: "24%", opacity: 0, duration: 0.8, stagger: 0.04 },
              t + 2.6
            );
            master.fromTo(
              q("[data-node]"),
              { backgroundColor: "rgba(47,91,255,0)" },
              { backgroundColor: "rgba(47,91,255,1)", duration: 0.4, immediateRender: false },
              t + 3.1
            );
            master.fromTo(
              chip,
              { opacity: 0, scale: 0.6 },
              { opacity: 1, scale: 1, duration: 0.45, ease: "back.out(2)", immediateRender: false },
              t + 3.2
            );
            show(master, 3, t + 4);
            master.to(
              chip,
              { top: `${ROWS[row] - 1}%`, left: `${reach(tenor.termDays) + 9}%`, duration: 0.9 },
              t + 4
            );
            master.to(
              q("[data-node]"),
              { backgroundColor: "rgba(47,91,255,0)", duration: 0.5 },
              t + 4.2
            );
            master.to(chip, { opacity: 0, duration: 0.25 }, t + 4.85);
            const settled = rate[0] ? getComputedStyle(rate[0]).color : "#ecebe6";
            master.fromTo(
              rate,
              { scale: 1.25, color: "#2f5bff" },
              {
                scale: 1,
                color: settled,
                duration: 0.7,
                ease: "power2.out",
                immediateRender: false,
              },
              t + 4.85
            );
            master.fromTo(
              cut,
              { opacity: 0.5 },
              { opacity: 1, duration: 0.6, immediateRender: false },
              t + 4.85
            );
            master.set(tiles, { clearProps: "left,top,x", opacity: 0 }, t + 5.6);
            master.set(hashes, { opacity: 1, scaleY: 1 }, t + 5.6);
            master.set(values, { opacity: 0 }, t + 5.6);
            master.set(chip, { clearProps: "top,left", opacity: 0 }, t + 5.6);
          });
        }
      );
      return () => media.revert();
    },
    { scope: root }
  );

  return (
    <div
      ref={root}
      role="img"
      aria-label={`Usance at work: bids are sealed, opened and cleared at one rate, then loans run to maturity. Rates shown, from the latest auction or an example where none has cleared: ${tenors.map((tenor) => `${tenor.termDays} days ${percent(shown(tenor))}`).join(", ")}.`}
      className="relative aspect-[1/1.08] w-full overflow-hidden bg-ink text-ground select-none"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-[6%] top-[5%] flex items-center justify-between text-[0.8125rem]"
      >
        <span className="flex items-center gap-2 font-medium">
          <span className="relative flex size-2">
            <span className="relative size-2 bg-cobalt" />
          </span>
          Usance on Stellar Testnet
        </span>
        <span className="relative h-5 w-36 overflow-hidden text-right opacity-80">
          {PHASES.map((label) => (
            <span key={label} data-phase className="absolute inset-0 opacity-0">
              {label}
            </span>
          ))}
        </span>
      </div>

      <div
        aria-hidden="true"
        className="absolute inset-x-[6%] top-[12%] flex justify-between text-[0.75rem] opacity-55"
      >
        <span>Borrowers</span>
        <span>Lenders</span>
      </div>
      <span
        aria-hidden="true"
        data-node
        className="absolute top-[20%] left-[44%] h-[12%] w-[12%] border border-ground/30"
      />
      <span aria-hidden="true" className="absolute top-[38%] left-[6%] h-px w-[88%] bg-ground/10" />
      {tenors.map((tenor, row) => {
        const { bids, offers } = spread(shown(tenor));
        return (
          <div key={tenor.termDays} data-set={row} aria-hidden="true">
            {bids.map((bp, i) => (
              <Tile key={`b${bp}`} side="bid" bp={bp} top={TILE_TOPS[i] ?? 17} />
            ))}
            {offers.map((bp, i) => (
              <Tile key={`o${bp}`} side="offer" bp={bp} top={TILE_TOPS[i] ?? 17} />
            ))}
            <span
              data-chip={row}
              className="tabular absolute top-[23%] left-[44.5%] z-10 flex h-[6%] w-[11%] items-center justify-center bg-cobalt text-[clamp(0.625rem,1vw,0.875rem)] font-semibold text-white opacity-0"
            >
              {percent(shown(tenor))}
            </span>
            <span
              data-tag={row}
              className="absolute top-[33.5%] left-[30%] w-[40%] text-center text-[0.6875rem] opacity-0"
            >
              {tenor.termDays}-day auction
            </span>
          </div>
        );
      })}

      {tenors.map((tenor, row) => {
        const length = reach(tenor.termDays);
        return (
          <div
            key={tenor.termDays}
            aria-hidden="true"
            className="absolute inset-x-0 h-[7.5%]"
            style={{ top: `${ROWS[row]}%` }}
          >
            <span data-label className="absolute -top-[70%] left-[6%] text-[0.75rem] opacity-60">
              {tenor.termDays}-day loans
            </span>
            <span
              data-cut={row}
              className="absolute inset-y-[18%] left-0 origin-left bg-ground"
              style={{ width: `${length}%` }}
            />
            <span
              data-pulse={row}
              className="absolute inset-y-[38%] w-[2.2%] bg-cobalt opacity-0"
            />
            <span
              data-end={row}
              className="absolute inset-y-[18%] aspect-square bg-cobalt"
              style={{ left: `${length}%` }}
            />
            <span
              data-repaid={row}
              className="absolute -top-[70%] text-[0.6875rem] font-semibold text-cobalt opacity-0"
              style={{ left: `calc(${length}% + 8%)` }}
            >
              Repaid
            </span>
            <span
              data-label
              data-rate={row}
              className="tabular absolute inset-y-0 flex items-center text-[clamp(1rem,1.7vw,1.5rem)] font-[480] tracking-[-0.02em] whitespace-nowrap [font-stretch:112%]"
              style={{ left: `calc(${length}% + 8%)` }}
            >
              {percent(shown(tenor))}
            </span>
          </div>
        );
      })}

      <div
        aria-hidden="true"
        className="absolute inset-x-[6%] bottom-[4.5%] flex flex-col gap-3 border-t border-ground/15 pt-4 text-[0.75rem]"
      >
        <div className="grid grid-cols-4 gap-1.5">
          {["Commit", "Reveal", "Clear", "Settle"].map((label) => (
            <span key={label} className="flex flex-col gap-1.5">
              <span className="relative h-[3px] bg-ground/15">
                <span data-seg className="absolute inset-0 origin-left scale-x-0 bg-ground" />
              </span>
              <span className="opacity-60">{label}</span>
            </span>
          ))}
        </div>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 opacity-70">
            <span className="size-1.5 animate-pulse bg-gain" />
            Prices checked against independent sources
          </span>
          <span className="opacity-70">
            Next auction {next === null ? "none scheduled" : <Countdown opensAt={next.opensAt} />}
          </span>
        </div>
      </div>
    </div>
  );
}
