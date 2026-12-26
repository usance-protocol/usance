"use client";

import { Plus } from "lucide-react";
import { useId, useState } from "react";
import { FAQ, type Topic } from "./questions";

const TOPICS: (Topic | "All")[] = [
  "All",
  "Borrowing",
  "Lending",
  "Auctions",
  "Security",
  "Institutions",
  "Testnet",
];

export function Faq({ only }: { only?: readonly string[] }) {
  const items =
    only === undefined ? FAQ : only.flatMap((name) => FAQ.filter((item) => item.q === name));
  const [topic, setTopic] = useState<Topic | "All">("All");
  const [open, setOpen] = useState<string | null>(items[0]?.q ?? null);
  const base = useId();
  const shown = topic === "All" ? items : items.filter((item) => item.topic === topic);
  return (
    <div className="flex flex-col gap-6">
      {only === undefined ? (
        <div role="tablist" aria-label="Filter questions" className="flex flex-wrap gap-1.5">
          {TOPICS.map((item) => {
            const active = item === topic;
            const count =
              item === "All" ? FAQ.length : FAQ.filter((entry) => entry.topic === item).length;
            return (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTopic(item)}
                className={`h-9 px-3.5 text-small font-medium transition-colors ${active ? "bg-ink text-ground" : "border border-rule text-ink-2 hover:border-ink/40 hover:text-ink"}`}
              >
                {item} <span className="tabular opacity-60">{count}</span>
              </button>
            );
          })}
        </div>
      ) : null}
      <ul className="flex flex-col gap-px border border-rule bg-rule">
        {shown.map((item, index) => {
          const isOpen = open === item.q;
          const panel = `${base}-${index}`;
          return (
            <li
              key={item.q}
              className={`transition-colors ${isOpen ? "bg-ground" : "bg-raised hover:bg-ground"}`}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={panel}
                onClick={() => setOpen(isOpen ? null : item.q)}
                className="grid w-full grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-4 px-6 py-5 text-left"
              >
                <span
                  className={`mono-87 font-mono text-[11px] tracking-[0.1em] transition-colors ${isOpen ? "text-link" : "text-ink-3"}`}
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="text-[1.125rem] leading-snug font-[480] tracking-[-0.01em] [font-stretch:106%]">
                  {item.q}
                </span>
                <span
                  className={`grid size-8 shrink-0 place-items-center border transition-colors duration-300 ${isOpen ? "border-cobalt bg-cobalt text-white" : "border-rule-strong/60 text-ink-2"}`}
                >
                  <Plus
                    className={`size-4 transition-transform duration-300 ${isOpen ? "rotate-45" : ""}`}
                    strokeLinecap="square"
                  />
                </span>
              </button>
              <div
                id={panel}
                className={`grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
              >
                <div className="overflow-hidden">
                  <p className="max-w-2xl pr-6 pb-6 pl-[calc(1.5rem+2.5rem+1rem)] text-[1rem] leading-[1.7] text-ink-2">
                    {item.a}
                  </p>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
