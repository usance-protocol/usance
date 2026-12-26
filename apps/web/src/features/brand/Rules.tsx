import { Check, X } from "lucide-react";
import { Section } from "@/components/ui/Section";

const icon = { strokeLinecap: "square" as const, strokeLinejoin: "miter" as const };

const DO = [
  "Leave clear space of a quarter of the mark's height on every side.",
  "Keep the mark at 16 px or larger, and the lockup at 72 px wide on screen or 18 mm in print.",
  "Place it on Stone, Graphite, white or black. On a photograph, only inside a solid Stone or Graphite field.",
  "Write the name as Usance in running text. In the logo it is always lowercase.",
];

const NEVER = [
  "Round the corners, or add a shadow, outline or gradient.",
  "Recolour the Cobalt square, or move or lengthen the cut.",
  "Rotate or stretch the mark.",
  "Set the name in another typeface, or capitalise it in the logo.",
];

export function Rules() {
  return (
    <Section
      id="rules"
      label="Using the logo"
      title="A few rules keep it sharp."
      lead="The mark is built on a 48 unit grid, so it only works at the proportions it was drawn in."
    >
      <div className="grid grid-cols-1 gap-px border border-rule bg-rule md:grid-cols-2">
        {[
          { title: "Do", items: DO, Icon: Check, tone: "text-gain" },
          { title: "Never", items: NEVER, Icon: X, tone: "text-loss" },
        ].map(({ title, items, Icon, tone }) => (
          <div key={title} className="flex flex-col gap-5 bg-raised p-6 sm:p-8">
            <h3 className="text-[1.25rem] font-semibold tracking-[-0.01em]">{title}</h3>
            <ul className="flex flex-col border-t border-rule">
              {items.map((item) => (
                <li key={item} className="flex gap-3 border-b border-rule py-3">
                  <Icon aria-hidden="true" className={`mt-1 size-4 shrink-0 ${tone}`} {...icon} />
                  <span className="text-ink-2">{item}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  );
}
