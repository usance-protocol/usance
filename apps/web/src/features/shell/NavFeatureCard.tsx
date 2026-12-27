import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import type { NavFeature } from "./nav";

function Art({ art }: { art: NavFeature["art"] }) {
  if (art === "video") {
    return (
      <span className="relative block aspect-video overflow-hidden bg-graphite">
        <Image
          src="https://i.ytimg.com/vi/YZh8cNmQJ3A/mqdefault.jpg"
          alt=""
          fill
          sizes="240px"
          className="object-cover opacity-90 transition-transform duration-700 group-hover:scale-105"
        />
        <span className="absolute bottom-2 left-2 grid size-8 place-items-center bg-cobalt">
          <span className="ml-0.5 size-0 border-y-[6px] border-l-[9px] border-y-transparent border-l-white" />
        </span>
      </span>
    );
  }
  if (art === "auctions") {
    const steps = [64, 52, 58, 40, 46, 28];
    const width = 100 / steps.length;
    const path = steps
      .slice(0, -1)
      .map((y, index) => `${index === 0 ? "M" : "L"}${index * width} ${y}H${(index + 1) * width}`)
      .join("");
    const last = steps.length - 1;
    const lastY = steps[last] ?? 0;
    return (
      <span className="mono-87 flex aspect-video flex-col bg-[#121319] font-mono text-[9.5px] tracking-[0.08em] text-stone/60 uppercase">
        <span className="flex items-center justify-between border-b border-white/10 bg-graphite/70 px-3 py-1.5">
          <span className="text-stone/80">Clearing rates</span>
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 bg-gain" />
            Testnet
          </span>
        </span>
        <span className="relative flex-1">
          <svg
            viewBox="0 0 100 80"
            preserveAspectRatio="none"
            className="absolute inset-0 size-full"
          >
            {[24, 44, 64].map((y) => (
              <line
                key={y}
                x1="0"
                x2="100"
                y1={y}
                y2={y}
                className="stroke-white/10"
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <path
              d={path}
              fill="none"
              className="stroke-stone/55"
              strokeWidth="1.75"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d={`M${last * width} ${steps[last - 1] ?? lastY}V${lastY}H100`}
              fill="none"
              className="stroke-cobalt"
              strokeWidth="2.5"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <span
            className="absolute size-2 -translate-x-1/2 -translate-y-1/2 bg-cobalt transition-transform duration-500 group-hover:scale-150"
            style={{ left: `${last * width}%`, top: `${(lastY / 80) * 100}%` }}
          />
          <span className="absolute top-2 left-3 text-stone/45">One rate per auction</span>
        </span>
      </span>
    );
  }
  if (art === "code") {
    const lines: { text: ReactNode; call?: boolean }[] = [
      {
        text: (
          <>
            <span className="text-cobalt-soft">const</span> {"{ result } ="}
          </>
        ),
      },
      {
        call: true,
        text: (
          <>
            {"  "}
            <span className="text-cobalt-soft">await</span> feed.
            <span className="text-white">term_rate</span>(
          </>
        ),
      },
      {
        call: true,
        text: (
          <>
            {"    { term_days: "}
            <span className="text-[#f2c879]">28</span>
            {" });"}
          </>
        ),
      },
      {
        text: (
          <>
            result.<span className="text-white">unwrap</span>().rate_tick
          </>
        ),
      },
      { text: <span className="text-stone/45">{"// 1 tick = 0.01% a year"}</span> },
    ];
    return (
      <span className="mono-87 flex aspect-video flex-col bg-[#121319] font-mono text-[10.5px] leading-[1.7] text-stone/75">
        <span className="flex items-center justify-between border-b border-white/10 bg-graphite/70 px-3 py-1.5">
          <span className="flex items-center gap-2">
            <span className="flex gap-1">
              <span className="size-1.5 bg-white/25" />
              <span className="size-1.5 bg-white/25" />
              <span className="size-1.5 bg-white/25" />
            </span>
            <span className="text-stone/80">term-rate.ts</span>
          </span>
          <span className="flex items-center gap-1.5 text-[9.5px] tracking-[0.08em] text-stone/60 uppercase">
            <span className="size-1.5 bg-gain" />
            Testnet
          </span>
        </span>
        <span className="flex flex-1 flex-col justify-center py-2">
          {lines.map((line, index) => (
            <span
              key={index}
              className={`flex pr-3 transition-colors duration-300 ${line.call ? "group-hover:bg-cobalt/20" : ""}`}
            >
              <span className="w-7 shrink-0 pr-2.5 text-right text-stone/30 tabular-nums">
                {index + 1}
              </span>
              <span className="whitespace-pre">
                {line.text}
                {index === lines.length - 1 ? (
                  <span className="ml-1 inline-block h-[1.05em] w-[0.5em] translate-y-[0.15em] bg-cobalt motion-safe:animate-[blink_1.1s_steps(1)_infinite]" />
                ) : null}
              </span>
            </span>
          ))}
        </span>
      </span>
    );
  }
  return (
    <span className="relative block aspect-video bg-ink">
      {[30, 52, 80].map((reach, index) => (
        <span
          key={reach}
          className="absolute h-[9%]"
          style={{ top: `${22 + index * 22}%`, left: 0, width: `${reach}%` }}
        >
          <span className="absolute inset-0 origin-left bg-ground transition-transform duration-700 ease-out group-hover:scale-x-[1.06]" />
          <span className="absolute top-0 -right-2.5 aspect-square h-full bg-cobalt" />
        </span>
      ))}
    </span>
  );
}

export function NavFeatureCard({
  feature,
  onNavigate,
}: {
  feature: NavFeature;
  onNavigate: () => void;
}) {
  return (
    <Link
      href={feature.href}
      onClick={onNavigate}
      className="group flex flex-col gap-4 bg-sunken p-3 outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-inset"
    >
      <span aria-hidden="true" className="block overflow-hidden">
        <Art art={feature.art} />
      </span>
      <span className="mt-auto flex flex-col gap-1.5 px-1 pb-1">
        <span className="mono-87 font-mono text-[10px] tracking-[0.12em] text-ink-3 uppercase">
          {feature.kicker}
        </span>
        <span className="flex items-end justify-between gap-3">
          <span className="text-[0.9375rem] leading-snug font-semibold text-ink">
            {feature.title}
          </span>
          <ArrowRight
            aria-hidden="true"
            className="mb-0.5 size-4 shrink-0 text-cobalt transition-transform duration-200 group-hover:translate-x-0.5"
            strokeLinecap="square"
            strokeLinejoin="miter"
          />
        </span>
      </span>
    </Link>
  );
}
