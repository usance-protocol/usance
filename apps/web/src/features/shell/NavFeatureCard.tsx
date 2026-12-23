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
          <span
            className="absolute top-0 -right-[9%] aspect-square h-full bg-cobalt"
            style={{ right: "-0.6rem" }}
          />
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
      className="group flex flex-col gap-3 bg-sunken p-4"
    >
      <Art art={feature.art} />
      <span className="text-small text-ink-2">{feature.kicker}</span>
      <span
        className={`leading-snug font-semibold text-ink ${feature.art === "code" ? "mono-87 font-mono text-[12px]" : ""}`}
      >
        {feature.title}
      </span>
    </Link>
  );
}
