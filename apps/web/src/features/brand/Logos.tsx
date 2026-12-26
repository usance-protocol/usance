import Image from "next/image";
import { Section } from "@/components/ui/Section";
import { COLOURWAYS, logoFile, type Colourway, type LogoKind } from "@/components/ui/logo";

const KINDS: { kind: LogoKind; title: string; note: string }[] = [
  { kind: "lockup", title: "Lockup", note: "The mark and the name, for most uses" },
  { kind: "mark", title: "Mark", note: "Avatars, favicons and small spaces" },
  { kind: "wordmark", title: "Wordmark", note: "Where the mark already appears nearby" },
];

const WAY: Record<Colourway, { label: string; dark: boolean }> = {
  default: { label: "Graphite and Cobalt", dark: false },
  reversed: { label: "Stone and Cobalt", dark: true },
  mono: { label: "Graphite, one colour", dark: false },
  "mono-reversed": { label: "Stone, one colour", dark: true },
  black: { label: "Black, for print", dark: false },
  white: { label: "White, for print", dark: true },
};

export function Logos() {
  return (
    <Section
      id="logos"
      label="Logos"
      title="Three shapes, six colourways."
      lead="Every file is an SVG drawn from the same geometry as the logo on this site. Use the two-colour versions where you can; below 24 px, use a one-colour mark."
    >
      <div className="flex flex-col gap-14">
        {KINDS.map(({ kind, title, note }) => (
          <div key={kind} className="flex flex-col gap-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-[1.25rem] font-semibold tracking-[-0.01em]">{title}</h3>
              <p className="text-small text-ink-2">{note}</p>
            </div>
            <ul className="grid grid-cols-1 gap-px border border-rule bg-rule sm:grid-cols-2 lg:grid-cols-3">
              {COLOURWAYS.map((way) => {
                const file = logoFile(kind, way);
                const { label, dark } = WAY[way];
                return (
                  <li key={way} className="flex flex-col bg-raised">
                    <div
                      className={`grid h-40 place-items-center px-8 ${dark ? (way === "white" ? "bg-black" : "bg-graphite") : way === "black" ? "bg-white" : "bg-stone"}`}
                    >
                      <Image
                        src={`/brand/logo/${file}`}
                        alt={`Usance ${title.toLowerCase()}, ${label.toLowerCase()}`}
                        width={kind === "mark" ? 64 : 220}
                        height={kind === "mark" ? 64 : 40}
                        unoptimized
                        className={kind === "mark" ? "size-16" : "h-auto w-[220px] max-w-full"}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-3 border-t border-rule px-5 py-3">
                      <span className="text-small">{label}</span>
                      <a
                        href={`/brand/logo/${file}`}
                        download={file}
                        className="text-small font-semibold text-link underline-offset-4 hover:underline"
                      >
                        SVG
                        <span className="sr-only">
                          , download {title.toLowerCase()} {label.toLowerCase()}
                        </span>
                      </a>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  );
}
