const CARDS = [
  {
    kicker: "You put up",
    title: "Government bonds",
    tag: "CETES",
    top: "34%",
    left: "10%",
    delay: "0s",
  },
  {
    kicker: "You receive",
    title: "USDC",
    tag: "Stablecoin",
    top: "51%",
    left: "32%",
    delay: "1.2s",
  },
  {
    kicker: "Fixed for 90 days",
    title: "4.82 % rate",
    tag: "Rate",
    top: "68%",
    left: "12%",
    delay: "2.4s",
  },
];

export function ConnectShowcase() {
  return (
    <div className="relative hidden overflow-hidden bg-[#121319] p-10 text-stone md:block">
      <div
        aria-hidden="true"
        className="absolute -right-24 -bottom-24 size-[28rem] bg-[radial-gradient(closest-side,rgba(47,91,255,0.35),transparent)]"
      />
      <p className="relative text-small text-stone/60">Usance on Stellar Testnet</p>
      <h2 className="relative mt-3 max-w-[16ch] text-[2rem] leading-[1.05] font-[480] tracking-[-0.03em] [font-stretch:112%]">
        Borrow and lend at a rate that never moves.
      </h2>
      <svg
        aria-hidden="true"
        className="absolute inset-0 h-full w-full"
        preserveAspectRatio="none"
        viewBox="0 0 100 100"
      >
        <path
          d="M30 40 L50 57 L30 74"
          fill="none"
          stroke="rgb(236 235 230 / 0.14)"
          strokeWidth="0.3"
          strokeDasharray="1 1.4"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {CARDS.map((card) => (
        <div
          key={card.title}
          aria-hidden="true"
          className="float-card absolute flex w-[17rem] items-center gap-4 border border-white/12 bg-[#1b1d26]/90 p-4 backdrop-blur-sm"
          style={{ top: card.top, left: card.left, animationDelay: card.delay }}
        >
          <span className="grid size-11 shrink-0 place-items-center bg-stone text-[11px] font-semibold text-[#121319]">
            {card.tag}
          </span>
          <span className="flex flex-col">
            <span className="text-[12px] text-stone/55">{card.kicker}</span>
            <span className="text-[1.0625rem] font-semibold">{card.title}</span>
          </span>
          <span className="ml-auto size-2.5 bg-cobalt" />
        </div>
      ))}
      <div className="absolute inset-x-10 bottom-10 flex items-center gap-3 text-small text-stone/60">
        <span className="h-px flex-1 bg-white/15" />
        Day 0 to day 90
        <span className="size-2.5 bg-cobalt" />
      </div>
    </div>
  );
}
