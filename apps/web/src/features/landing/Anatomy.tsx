"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef } from "react";

import { STEPS } from "./steps";

gsap.registerPlugin(ScrollTrigger, useGSAP);

interface Tile {
  side: "bid" | "offer";
  bp: number;
  hash: string;
}

const RATES_BID = [532, 515, 504, 498, 492, 488, 481, 474, 463, 452, 441, 430];
const RATES_OFFER = [436, 447, 455, 462, 468, 476, 471, 494, 507, 519, 528, 541];
const HEX = "0123456789abcdef";
const hashFor = (seed: number) => {
  let x = Math.imul(seed + 1, 2654435761) >>> 0;
  let out = "";
  for (let k = 0; k < 8; k += 1) {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    out += HEX[x & 15];
  }
  return out;
};

const TILES: Tile[] = [
  ...RATES_BID.map((bp, i) => ({ side: "bid" as const, bp, hash: hashFor(i + 3) })),
  ...RATES_OFFER.map((bp, i) => ({ side: "offer" as const, bp, hash: hashFor(i + 41) })),
].sort((a, b) => a.hash.localeCompare(b.hash));

const CLEARING_BP = 478;
const matched = (tile: Tile) =>
  tile.side === "bid" ? tile.bp >= CLEARING_BP : tile.bp <= CLEARING_BP;

const pct = (bp: number) => `${(bp / 100).toFixed(2)} %`;

const MATCHED = TILES.filter((tile) => matched(tile)).length;
const STATUS = [
  `${TILES.length} sealed bids`,
  `${TILES.length} bids opened`,
  `${MATCHED} matched at 4.78 %`,
  `${MATCHED} orders settled`,
];

export function Anatomy() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const stage = root.current?.querySelector<HTMLElement>("[data-stage]");
      const tiles = gsap.utils.toArray<HTMLElement>("[data-tile]", root.current);
      const steps = gsap.utils.toArray<HTMLElement>("[data-step]", root.current);
      const bars = gsap.utils.toArray<HTMLElement>("[data-bar]", root.current);
      const status = gsap.utils.toArray<HTMLElement>("[data-status]", root.current);
      if (!stage || tiles.length === 0) return;

      const media = gsap.matchMedia();
      media.add(
        {
          motion: "(prefers-reduced-motion: no-preference)",
          still: "(prefers-reduced-motion: reduce)",
          wide: "(min-width: 1024px)",
        },
        (context) => {
          const dim = context.conditions?.wide ? 0.32 : 0;
          const W = () => stage.clientWidth;
          const H = () => stage.clientHeight;
          const HEAD = 46;
          const FOOT = 74;
          const room = () => H() - HEAD - FOOT;
          const tw = () => Math.min(124, (W() - 40) / 4 - 10);
          const th = () => Math.min(46, (room() - 60) / 6 - 10);
          const gridX = (i: number) => (i % 4) * (tw() + 10) + (W() - (tw() + 10) * 4 + 10) / 2;
          const gridY = (i: number) =>
            HEAD + (room() - (th() * 6 + 50)) / 2 + Math.floor(i / 4) * (th() + 10);
          const sorted = (tile: Tile) => {
            const list = TILES.filter((t) => t.side === tile.side).sort((a, b) =>
              tile.side === "bid" ? b.bp - a.bp : a.bp - b.bp
            );
            return list.indexOf(tile);
          };
          const slim = () => Math.max(18, th() * 0.62);
          const pitch = () => slim() + 4;
          const colTop = () => HEAD + (room() - (12 * pitch() - 4)) / 2;
          const colX = (tile: Tile) => (tile.side === "bid" ? W() / 2 - tw() - 34 : W() / 2 + 34);
          const colY = (tile: Tile) => colTop() + sorted(tile) * pitch();
          const GAP = 92;
          const stackX = (tile: Tile) =>
            tile.side === "bid" ? W() / 2 - GAP - tw() : W() / 2 + GAP;
          const tallest = Math.max(
            ...(["bid", "offer"] as const).map(
              (side) => TILES.filter((t) => t.side === side && matched(t)).length
            )
          );
          const base = () => HEAD + (room() + tallest * pitch() - 4) / 2;
          const stackY = (tile: Tile) => base() - (sorted(tile) + 1) * pitch() + 4;

          const faces = gsap.utils.toArray<HTMLElement>("[data-face]", root.current);
          const ownerIndex = (face: HTMLElement) =>
            tiles.findIndex((tile) => tile === face.parentElement);
          const facesOf = (list: HTMLElement[]) =>
            faces.filter((face) => list.some((tile) => tile === face.parentElement));
          const boundary = Math.max(
            ...(["bid", "offer"] as const).map(
              (side) => TILES.filter((t) => t.side === side && matched(t)).length
            )
          );
          tiles.forEach((element, i) =>
            gsap.set(element, { x: gridX(i), y: gridY(i), width: tw(), height: th(), rotateX: 0 })
          );
          gsap.set("[data-line]", { y: () => colTop() + boundary * pitch() - 2 });
          gsap.set("[data-bridge]", {
            y: () => base() - (tallest * pitch()) / 2 - 2,
            width: GAP * 2 - 24,
            x: () => W() / 2 - GAP + 12,
          });
          gsap.set(steps, { opacity: (i) => (i === 0 ? 1 : dim) });
          gsap.set(status, {
            opacity: (i) => (i === 0 ? 1 : 0),
            yPercent: (i) => (i === 0 ? 0 : 100),
          });
          gsap.set(bars, { scaleX: 0 });

          const timeline = gsap.timeline({ defaults: { ease: "power2.inOut" } });
          const handOver = (from: number, at: string) => {
            timeline.to(steps[from], { opacity: dim, duration: 0.5 }, at);
            timeline.to(steps[from + 1], { opacity: 1, duration: 0.5 }, at);
            timeline.to(status[from], { opacity: 0, yPercent: -100, duration: 0.5 }, at);
            timeline.to(status[from + 1], { opacity: 1, yPercent: 0, duration: 0.5 }, at);
          };

          timeline.addLabel("commit");
          timeline.to(bars[0], { scaleX: 1, duration: 1.6, ease: "none" }, "commit");
          if (!context.conditions?.still) {
            gsap.from(tiles, {
              y: (i) => gridY(i) - 48,
              opacity: 0,
              duration: 0.9,
              stagger: 0.04,
              ease: "power3.out",
              scrollTrigger: { trigger: stage, start: "top 80%", once: true },
            });
          }

          timeline.addLabel("reveal");
          handOver(0, "reveal");
          timeline.to(bars[1], { scaleX: 1, duration: 1.6, ease: "none" }, "reveal");
          timeline.to(tiles, { rotateX: 180, duration: 1.2, stagger: 0.025 }, "reveal+=0.2");

          timeline.addLabel("clear");
          handOver(1, "clear");
          timeline.to(bars[2], { scaleX: 1, duration: 2.6, ease: "none" }, "clear");
          timeline.to(tiles, { x: (i) => colX(TILES[i]), duration: 0.8, stagger: 0.015 }, "clear");
          timeline.to(
            tiles,
            { y: (i) => colY(TILES[i]), height: slim, duration: 0.9 },
            "clear+=0.85"
          );
          timeline.to("[data-line]", { scaleX: 1, opacity: 1, duration: 0.7 }, "clear+=1.6");
          timeline.to(
            faces,
            {
              opacity: (_, face: HTMLElement) => (matched(TILES[ownerIndex(face)]) ? 1 : 0.15),
              duration: 0.6,
            },
            "clear+=1.9"
          );

          timeline.addLabel("settle");
          handOver(2, "settle");
          timeline.to(bars[3], { scaleX: 1, duration: 1.8, ease: "none" }, "settle");
          timeline.to("[data-line]", { opacity: 0, duration: 0.4 }, "settle");
          timeline.to(
            facesOf(tiles.filter((_, i) => !matched(TILES[i]))),
            { opacity: 0, duration: 0.5 },
            "settle"
          );
          timeline.to(
            tiles.filter((_, i) => matched(TILES[i])),
            {
              x: (_, el: HTMLElement) => stackX(TILES[tiles.indexOf(el)]),
              y: (_, el: HTMLElement) => stackY(TILES[tiles.indexOf(el)]),
              duration: 1.2,
            },
            "settle+=0.2"
          );
          timeline.fromTo(
            "[data-bridge-line]",
            { scaleX: 0 },
            { scaleX: 1, duration: 0.7, ease: "power2.out" },
            "settle+=0.8"
          );
          timeline.fromTo(
            "[data-bridge-label]",
            { opacity: 0, y: 6 },
            { opacity: 1, y: 0, duration: 0.5 },
            "settle+=1.1"
          );
          timeline.to(
            "[data-pool]",
            { opacity: 1, y: 0, duration: 0.6, stagger: 0.12 },
            "settle+=1"
          );
          timeline.to("[data-pool-wait]", { opacity: 0, duration: 0.3 }, "settle+=1");
          timeline.to(
            "[data-pool-value]",
            { opacity: 1, duration: 0.5, stagger: 0.12 },
            "settle+=1.2"
          );

          timeline.to({}, { duration: 1.4 });
          if (context.conditions?.still) {
            timeline.progress(1);
            gsap.set(steps, { opacity: 1 });
            return;
          }
          ScrollTrigger.create({
            trigger: root.current,
            start: "top 96px",
            end: "bottom bottom",
            scrub: 1,
            animation: timeline,
            invalidateOnRefresh: true,
          });
        }
      );
      return () => media.revert();
    },
    { scope: root }
  );

  return (
    <div ref={root} className="relative motion-safe:h-[360vh]">
      <div className="grid grid-cols-1 gap-10 py-8 motion-safe:sticky motion-safe:top-[96px] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-center lg:gap-16">
        <ol className="grid motion-safe:max-lg:[&>li]:[grid-area:1/1] lg:flex lg:flex-col">
          {STEPS.map((item) => (
            <li key={item.n} data-step className="relative flex gap-6 py-5">
              <span aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-white/12" />
              <span
                data-bar
                aria-hidden="true"
                className="absolute top-0 left-0 h-px w-full origin-left bg-cobalt"
              />
              <span className="mono-87 pt-1.5 font-mono text-[11px] tracking-[0.12em] text-stone/50">
                {item.n}
              </span>
              <div className="flex flex-col gap-2">
                <h3 className="text-[1.5rem] font-[480] tracking-[-0.02em] [font-stretch:112%]">
                  {item.title}
                </h3>
                <p className="max-w-[28rem] text-[0.9375rem] leading-[1.6] text-stone/65">
                  {item.body}
                </p>
              </div>
            </li>
          ))}
        </ol>
        <div
          data-stage
          className="relative h-[min(560px,64vh)] overflow-hidden border border-white/10 bg-[#0d0e13] bg-[radial-gradient(rgb(236_235_230/0.07)_1px,transparent_1px)] bg-[size:18px_18px] [perspective:900px]"
        >
          <div
            data-bridge
            aria-hidden="true"
            className="absolute top-0 left-0 flex flex-col items-center gap-2"
          >
            <span
              data-bridge-label
              className="mono-87 font-mono text-[11px] font-semibold whitespace-nowrap text-cobalt-soft opacity-0"
            >
              {pct(CLEARING_BP)} · fixed 91 days
            </span>
            <span
              data-bridge-line
              className="relative h-px w-full origin-center scale-x-0 bg-cobalt"
            >
              <span className="absolute -top-[3px] left-0 size-[7px] bg-cobalt" />
              <span className="absolute -top-[3px] right-0 size-[7px] bg-cobalt" />
            </span>
          </div>
          <div className="absolute inset-x-0 top-0 flex items-center justify-between border-b border-white/10 px-4 py-3 text-[0.8125rem]">
            <span className="text-stone/55">Example auction · 91 days</span>
            <span className="relative h-5 w-56 overflow-hidden text-right">
              {STATUS.map((label) => (
                <span key={label} data-status className="absolute inset-0 text-stone">
                  {label}
                </span>
              ))}
            </span>
          </div>
          <div
            data-line
            className="absolute inset-x-4 top-0 flex origin-left scale-x-0 items-center opacity-0"
            aria-hidden="true"
          >
            <span className="mono-87 bg-cobalt px-2 py-1 font-mono text-[11px] whitespace-nowrap text-white">
              Clears at {pct(CLEARING_BP)}
            </span>
            <span className="h-px flex-1 bg-cobalt" />
          </div>
          {TILES.map((tile) => (
            <div
              key={tile.hash + tile.side}
              data-tile
              className="absolute top-0 left-0 [transform-style:preserve-3d]"
              aria-hidden="true"
            >
              <div
                data-face
                className="mono-87 absolute inset-0 flex items-center justify-between border border-white/12 bg-[#1b1d26] px-3 font-mono text-[11px] text-stone/70 [backface-visibility:hidden]"
              >
                <span>{tile.hash}…</span>
                <span className="size-1.5 bg-stone/40" />
              </div>
              <div
                data-face
                className={`mono-87 absolute inset-0 flex items-center justify-between px-3 font-mono text-[11px] [backface-visibility:hidden] [transform:rotateX(180deg)] ${
                  tile.side === "bid" ? "bg-stone text-[#121319]" : "bg-cobalt text-white"
                }`}
              >
                <span className="uppercase">{tile.side === "bid" ? "Borrow" : "Lend"}</span>
                <span className="tabular">{pct(tile.bp)}</span>
              </div>
            </div>
          ))}
          <div
            className="absolute inset-x-0 bottom-0 grid grid-cols-2 border-t border-white/10"
            aria-hidden="true"
          >
            <div data-pool className="px-4 py-3 opacity-40">
              <p className="text-[0.8125rem] text-stone/55">Borrowers receive</p>
              <p className="relative h-7 text-[1.125rem] font-[480] text-stone [font-stretch:108%]">
                <span data-pool-wait className="absolute inset-0 text-stone/45">
                  Waiting for the rate
                </span>
                <span data-pool-value className="absolute inset-0 opacity-0">
                  USDC at 4.78 %
                </span>
              </p>
            </div>
            <div data-pool className="border-l border-white/10 px-4 py-3 opacity-40">
              <p className="text-[0.8125rem] text-stone/55">Lenders receive</p>
              <p className="relative h-7 text-[1.125rem] font-[480] text-stone [font-stretch:108%]">
                <span data-pool-wait className="absolute inset-0 text-stone/45">
                  Waiting for the rate
                </span>
                <span data-pool-value className="absolute inset-0 opacity-0">
                  Receipts at 4.78 %
                </span>
              </p>
            </div>
          </div>
        </div>
      </div>
      <p className="sr-only">
        Steps of an auction: commit sealed fingerprints, reveal and verify each order, clear at the
        single rate that matches the most volume, then settle into USDC for borrowers and claim
        tokens for lenders.
      </p>
    </div>
  );
}
