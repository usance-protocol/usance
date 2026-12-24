"use client";

import { useEffect, useRef } from "react";

const CELL = 4;
const GAP = 6;
const CHANCE = 0.12;

export function useFlickeringGrid(maxOpacity: number) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let color = getComputedStyle(element).color;
    let cols = 0;
    let rows = 0;
    let cells = new Float32Array(0);
    let frame = 0;
    let last = 0;
    let visible = true;

    const draw = () => {
      context.clearRect(0, 0, element.width, element.height);
      context.fillStyle = color;
      for (let i = 0; i < cols; i += 1) {
        for (let j = 0; j < rows; j += 1) {
          context.globalAlpha = cells[i * rows + j];
          context.fillRect(i * (CELL + GAP) * dpr, j * (CELL + GAP) * dpr, CELL * dpr, CELL * dpr);
        }
      }
      context.globalAlpha = 1;
    };

    const size = () => {
      const { width, height } = element.getBoundingClientRect();
      element.width = width * dpr;
      element.height = height * dpr;
      cols = Math.ceil(width / (CELL + GAP));
      rows = Math.ceil(height / (CELL + GAP));
      cells = new Float32Array(cols * rows);
      for (let k = 0; k < cells.length; k += 1) cells[k] = Math.random() * maxOpacity;
      draw();
    };

    const tick = (time: number) => {
      const delta = Math.min((time - last) / 1000, 0.1);
      last = time;
      for (let k = 0; k < cells.length; k += 1) {
        if (Math.random() < CHANCE * delta) cells[k] = Math.random() * maxOpacity;
      }
      draw();
      frame = requestAnimationFrame(tick);
    };

    const start = () => {
      cancelAnimationFrame(frame);
      if (still.matches || !visible || document.hidden) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };

    const recolor = () => {
      color = getComputedStyle(element).color;
      draw();
    };

    const resize = new ResizeObserver(size);
    resize.observe(element);
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? false;
      start();
    });
    seen.observe(element);
    const theme = new MutationObserver(recolor);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    scheme.addEventListener("change", recolor);
    document.addEventListener("visibilitychange", start);
    size();
    start();

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      seen.disconnect();
      theme.disconnect();
      scheme.removeEventListener("change", recolor);
      document.removeEventListener("visibilitychange", start);
    };
  }, [maxOpacity]);

  return canvas;
}
