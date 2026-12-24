import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { NavFeature } from "./nav";

function Art({ art }: { art: NavFeature["art"] }) {
  if (art === "video") {
    return (
      <span className="relative block aspect-video overflow-hidden bg-graphite">
        <Image
          src="https://i.ytimg.com/vi/qqXx-rpBMJA/mqdefault.jpg"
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
  if (art === "code") {
    return (
      <span className="mono-87 flex aspect-video flex-col justify-center gap-1.5 bg-[#121319] px-4 font-mono text-[11px] leading-relaxed text-stone/70">
        <span>
          <span className="text-cobalt-soft">const</span> rate =
        </span>
        <span className="pl-3">await feed.term_rate(&#123;</span>
        <span className="pl-6">term_days: 90 &#125;);</span>
        <span className="text-stone">{"// 4.82 %"}</span>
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
      <span className="block overflow-hidden">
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
