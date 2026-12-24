"use client";

import { useEffect, useRef, useState } from "react";

const OPEN_DELAY = 90;
const CLOSE_DELAY = 180;

export function useNavMenu() {
  const [active, setActive] = useState<number | null>(null);
  const [direction, setDirection] = useState(1);
  const root = useRef<HTMLElement>(null);
  const triggers = useRef<(HTMLButtonElement | null)[]>([]);
  const timer = useRef<number | undefined>(undefined);

  function clearTimer() {
    window.clearTimeout(timer.current);
  }

  function show(index: number) {
    clearTimer();
    setDirection(active === null || index > active ? 1 : -1);
    setActive(index);
  }

  function hover(index: number) {
    clearTimer();
    if (active !== null) {
      show(index);
      return;
    }
    timer.current = window.setTimeout(() => show(index), OPEN_DELAY);
  }

  function toggle(index: number) {
    if (active === index) close();
    else show(index);
  }

  function close() {
    clearTimer();
    setActive(null);
  }

  function leave() {
    clearTimer();
    timer.current = window.setTimeout(close, CLOSE_DELAY);
  }

  function enterFirstLink(index: number, panelId: string) {
    show(index);
    window.requestAnimationFrame(() => {
      document.getElementById(panelId)?.querySelector<HTMLAnchorElement>("a")?.focus();
    });
  }

  function blur(event: React.FocusEvent) {
    const next = event.relatedTarget;
    if (next instanceof Node && root.current?.contains(next)) return;
    close();
  }

  useEffect(() => {
    if (active === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      triggers.current[active]?.focus();
      setActive(null);
    };
    const onPointer = (event: PointerEvent) => {
      if (event.target instanceof Node && root.current?.contains(event.target)) return;
      setActive(null);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, [active]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return {
    active,
    direction,
    attachRoot: (node: HTMLElement | null) => {
      root.current = node;
    },
    attachTrigger: (index: number, node: HTMLButtonElement | null) => {
      triggers.current[index] = node;
    },
    hover,
    toggle,
    close,
    leave,
    stay: clearTimer,
    enterFirstLink,
    blur,
  };
}

export function useHeight() {
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  const [height, setHeight] = useState<number | "auto">("auto");

  useEffect(() => {
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setHeight(entry.borderBoxSize[0]?.blockSize ?? entry.contentRect.height);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);

  return { ref: setNode, height };
}
