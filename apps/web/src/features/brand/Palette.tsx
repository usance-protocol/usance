import { CopyButton } from "@/components/ui/CopyButton";
import { Section } from "@/components/ui/Section";

const COLOURS = [
  {
    name: "Stone",
    hex: "#ECEBE6",
    share: "60 %",
    role: "Grounds",
    swatch: "bg-stone",
  },
  {
    name: "Graphite",
    hex: "#2A2D3A",
    share: "30 %",
    role: "Ink, bands and the mark",
    swatch: "bg-graphite",
  },
  {
    name: "Cobalt",
    hex: "#2F5BFF",
    share: "10 %",
    role: "Action, the present moment, maturity",
    swatch: "bg-cobalt",
  },
];

const TYPE = [
  {
    name: "Mona Sans",
    use: "Everything people read: headings, text and figures.",
    sample: "Fixed rate. Fixed term.",
    className: "font-sans text-[2rem] font-semibold tracking-[-0.02em] [font-stretch:112%]",
  },
  {
    name: "Martian Mono",
    use: "Machine values only: amounts, hashes, countdowns and tags.",
    sample: "4.50 % · 91 DAYS · CD3GLZ…CX73",
    className: "mono-87 font-mono text-[1.0625rem] tracking-[0.04em]",
  },
];

export function Palette() {
  return (
    <Section
      id="colour"
      tone="raised"
      label="Colour and type"
      title="Stone, Graphite, Cobalt."
      lead="Three colours in fixed shares. Cobalt is kept for what you can act on and for the moment that matters; it never fills an area larger than a button."
    >
      <ul className="grid grid-cols-1 gap-px border border-rule bg-rule md:grid-cols-3">
        {COLOURS.map((colour) => (
          <li key={colour.name} className="flex flex-col bg-ground">
            <div className="flex items-center justify-between gap-4 border-b border-rule p-5">
              <span
                aria-hidden="true"
                className={`size-11 border border-rule-strong ${colour.swatch}`}
              />
              <span className="tabular text-[2rem] leading-none font-[480] [font-stretch:112%]">
                {colour.share}
              </span>
            </div>
            <div className="flex items-start justify-between gap-4 p-5">
              <div className="flex flex-col gap-1">
                <span className="font-semibold">{colour.name}</span>
                <span className="mono-87 font-mono text-[12px] text-ink-2">{colour.hex}</span>
                <span className="text-small text-ink-2">{colour.role}</span>
              </div>
              <CopyButton value={colour.hex} label={`${colour.name} ${colour.hex}`} />
            </div>
          </li>
        ))}
      </ul>
      <ul className="grid grid-cols-1 gap-px border border-rule bg-rule md:grid-cols-2">
        {TYPE.map((face) => (
          <li key={face.name} className="flex flex-col gap-5 bg-ground p-6 sm:p-8">
            <p className={face.className}>{face.sample}</p>
            <div className="flex flex-col gap-1 border-t border-rule pt-4">
              <span className="font-semibold">{face.name}</span>
              <span className="text-small text-ink-2">{face.use}</span>
              <span className="text-small text-ink-2">SIL Open Font License 1.1</span>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}
