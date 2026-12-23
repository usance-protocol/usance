"use client";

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

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, read, () => "light");
  const next: Theme = theme === "dark" ? "light" : "dark";

  function toggle() {
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch (error) {
      console.warn("theme choice not saved", error);
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Switch to ${next} theme`}
      className="grid size-10 place-items-center border border-rule-strong text-ink transition-colors duration-[var(--duration-quick)] hover:bg-sunken"
    >
      <svg viewBox="0 0 20 20" className="size-4" aria-hidden="true">
        <rect
          x="1"
          y="1"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
        <rect x="1" y="1" width="9" height="18" fill="currentColor" />
      </svg>
    </button>
  );
}
