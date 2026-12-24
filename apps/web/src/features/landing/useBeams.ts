"use client";

import { useEffect, useRef, useState } from "react";

export interface Beam {
  key: string;
  side: "left" | "right";
  d: string;
}

export interface Layout {
  branches: Beam[];
  trunks: Beam[];
}

const EMPTY: Layout = { branches: [], trunks: [] };

export function useBeams() {
  const container = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<Layout>(EMPTY);

  useEffect(() => {
    const root = container.current;
    if (!root) return;
    const measure = () => {
      const box = root.getBoundingClientRect();
      const hub = root.querySelector<HTMLElement>("[data-hub]")?.getBoundingClientRect();
      if (!hub) return;
      const branches: Beam[] = [];
      const trunks: Beam[] = [];
      const vertical = getComputedStyle(root).display !== "grid";
      const pt = (p: number, c: number) => (vertical ? `${c} ${p}` : `${p} ${c}`);
      const hubC = vertical
        ? hub.left + hub.width / 2 - box.left
        : hub.top + hub.height / 2 - box.top;
      (["left", "right"] as const).forEach((side) => {
        const first = side === "left";
        const rows = [...root.querySelectorAll<HTMLElement>(`[data-anchor="${side}"]`)].map(
          (node) => {
            const rect = node.getBoundingClientRect();
            return vertical
              ? {
                  key: node.dataset.key ?? "",
                  p: (first ? rect.bottom : rect.top) - box.top,
                  c: rect.left + rect.width / 2 - box.left,
                }
              : {
                  key: node.dataset.key ?? "",
                  p: (first ? rect.right : rect.left) - box.left,
                  c: rect.top + rect.height / 2 - box.top,
                };
          }
        );
        if (rows.length === 0) return;
        const edge = vertical
          ? (first ? hub.top : hub.bottom) - box.top
          : (first ? hub.left : hub.right) - box.left;
        const dir = first ? 1 : -1;
        const start = rows[0]?.p ?? edge;
        const reach = Math.abs(edge - start);
        const junction = edge - dir * reach * (vertical ? 0.18 : 0.22);
        const span = Math.abs(junction - start);
        const cs = rows.map((row) => row.c);
        const low = Math.min(...cs);
        const high = Math.max(...cs);
        const n = cs.length;
        rows.forEach((row, index) => {
          const lane = n > 1 ? low + ((high - low) * ((index * 3 + 2) % n)) / (n - 1) : row.c;
          const swing = (lane - hubC) * 0.25;
          const mid = row.p + dir * span * 0.46;
          const k = span * 0.24;
          branches.push({
            key: `${side}-${row.key}`,
            side,
            d: `M${pt(row.p, row.c)} C${pt(row.p + dir * k, row.c)}, ${pt(mid - dir * k, lane + swing)}, ${pt(mid, lane + swing)} S${pt(junction - dir * span * 0.3, hubC)}, ${pt(junction, hubC)}`,
          });
        });
        trunks.push({ key: `${side}-trunk`, side, d: `M${pt(junction, hubC)} L${pt(edge, hubC)}` });
      });
      setLayout({ branches, trunks });
    };
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    schedule();
    const observer = new ResizeObserver(schedule);
    observer.observe(root);
    root
      .querySelectorAll<HTMLElement>("[data-anchor], [data-hub]")
      .forEach((node) => observer.observe(node));
    const images = [...root.querySelectorAll("img")];
    images.forEach((image) => image.addEventListener("load", schedule));
    window.addEventListener("resize", schedule);
    document.fonts.ready
      .then(schedule)
      .catch((error: unknown) => console.warn("font load failed", error));
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      images.forEach((image) => image.removeEventListener("load", schedule));
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return { container, layout };
}
