import { ArrowRight } from "lucide-react";
import Link from "next/link";

const icon = { strokeLinecap: "square" as const, strokeLinejoin: "miter" as const };

const CODE: {
  indent: number;
  parts: { text: string; tone?: "key" | "call" | "number" | "note" }[];
}[] = [
  {
    indent: 0,
    parts: [
      { text: "import", tone: "key" },
      { text: " { rateFeed } " },
      { text: "from", tone: "key" },
      { text: ' "@usance/sdk";' },
    ],
  },
  { indent: 0, parts: [] },
  {
    indent: 0,
    parts: [
      { text: "const", tone: "key" },
      { text: " feed = " },
      { text: "new", tone: "key" },
      { text: " rateFeed.Client(config);" },
    ],
  },
  {
    indent: 0,
    parts: [
      { text: "const", tone: "key" },
      { text: " { result } = " },
      { text: "await", tone: "key" },
      { text: " feed." },
      { text: "term_rate", tone: "call" },
      { text: "({" },
    ],
  },
  { indent: 1, parts: [{ text: "term_days: " }, { text: "28", tone: "number" }, { text: "," }] },
  { indent: 0, parts: [{ text: "});" }] },
  {
    indent: 0,
    parts: [
      { text: "const", tone: "key" },
      { text: " { rate_tick, volume, auctions } = result." },
      { text: "unwrap", tone: "call" },
      { text: "();" },
    ],
  },
  {
    indent: 0,
    parts: [{ text: "// 1 tick = 0.01% a year, the median weighted by volume", tone: "note" }],
  },
];

const TONE = {
  key: "text-cobalt-soft",
  call: "text-white",
  number: "text-[#f2c879]",
  note: "text-stone/45",
};

const LINKS = [
  {
    href: "/docs/concepts/term-rate",
    label: "How the term rate is formed",
    note: "Method, window and the rules against manipulation",
  },
  {
    href: "/docs/testnet/agents",
    label: "Usance for AI agents",
    note: "Tools for agents, and accounts that lend within your limits",
  },
  { href: "/live", label: "What is live", note: "Every contract, read live from Testnet" },
  { href: "/docs", label: "Documentation", note: "Concepts and security, from the whitepaper" },
];

export function BuildersBand() {
  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] lg:items-start">
      <ul className="flex flex-col border-t border-white/10">
        {LINKS.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="group flex items-center justify-between gap-6 border-b border-white/10 py-5 outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <span className="flex flex-col gap-1">
                <span className="text-[1.0625rem] font-semibold text-stone">{link.label}</span>
                <span className="text-small text-stone/60">{link.note}</span>
              </span>
              <ArrowRight
                aria-hidden="true"
                className="size-4 shrink-0 text-cobalt-soft transition-transform group-hover:translate-x-0.5"
                {...icon}
              />
            </Link>
          </li>
        ))}
      </ul>
      <figure className="min-w-0 border border-white/10 bg-[#0c0d12]">
        <figcaption className="flex items-center justify-between border-b border-white/10 bg-white/[0.03] px-4 py-2.5 font-mono text-[11px] text-stone/70">
          <span className="flex items-center gap-2.5">
            <span className="flex gap-1" aria-hidden="true">
              <span className="size-2 bg-white/20" />
              <span className="size-2 bg-white/20" />
              <span className="size-2 bg-white/20" />
            </span>
            read-term-rate.ts
          </span>
          <span className="flex items-center gap-1.5 tracking-[0.08em] uppercase">
            <span className="size-1.5 bg-gain" aria-hidden="true" />
            Testnet
          </span>
        </figcaption>
        <pre className="overflow-x-auto py-4 font-mono text-[12.5px] leading-[1.85] text-stone/80">
          <code>
            {CODE.map((line, index) => (
              <span key={index} className="flex">
                <span
                  aria-hidden="true"
                  className="w-11 shrink-0 pr-4 text-right text-stone/25 select-none"
                >
                  {index + 1}
                </span>
                <span className="whitespace-pre pr-6">
                  {"  ".repeat(line.indent)}
                  {line.parts.map((part, at) => (
                    <span
                      key={at}
                      className={part.tone === undefined ? undefined : TONE[part.tone]}
                    >
                      {part.text}
                    </span>
                  ))}
                </span>
              </span>
            ))}
          </code>
        </pre>
      </figure>
    </div>
  );
}
