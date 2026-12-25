"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { THEME_KEY, type Theme } from "./theme";

function read(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

function choose(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.classList.toggle("dark", theme === "dark");
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch (error) {
    console.warn("theme choice not saved", error);
  }
}

const OPTIONS = [
  { theme: "light" as const, label: "Light theme", Icon: Sun },
  { theme: "dark" as const, label: "Dark theme", Icon: Moon },
];

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, read, () => "light" as Theme);
  return (
    <div
      role="radiogroup"
      aria-label="Colour theme"
      className="flex h-10 items-center border border-rule-strong/60 p-0.5"
    >
      {OPTIONS.map(({ theme: option, label, Icon }) => {
        const active = theme === option;
        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            onClick={() => choose(option)}
            className={`grid size-[34px] place-items-center transition-colors duration-200 ${
              active ? "bg-ink text-ground" : "text-ink-2 hover:text-ink"
            }`}
          >
            <Icon
              className="size-[15px]"
              strokeWidth={2}
              strokeLinecap="square"
              strokeLinejoin="miter"
            />
          </button>
        );
      })}
    </div>
  );
}
