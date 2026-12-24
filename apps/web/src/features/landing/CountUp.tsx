"use client";

import { animate } from "motion";
import { useEffect, useRef } from "react";

const format = (value: number) => Math.round(value).toLocaleString("en-US");

export function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const last = useRef(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const controls = animate(last.current, value, {
      duration: 0.9,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (current) => {
        node.textContent = format(current);
      },
    });
    last.current = value;
    return () => controls.stop();
  }, [value]);
  return (
    <span ref={ref} className="tabular">
      {format(value)}
    </span>
  );
}
