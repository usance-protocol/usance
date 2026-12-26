"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import {
  remember,
  setPending,
  shouldStart,
  takePending,
  targetSelector,
  TOUR_STEPS,
  type TourStorage,
} from "./tour";

const HOME = "/desk";

function local(): TourStorage | null {
  try {
    return window.localStorage;
  } catch (error) {
    console.warn("the Desk tour has no local storage", error);
    return null;
  }
}

function session(): TourStorage | null {
  try {
    return window.sessionStorage;
  } catch (error) {
    console.warn("the Desk tour has no session storage", error);
    return null;
  }
}

async function run(): Promise<void> {
  const { driver } = await import("driver.js");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const opener = document.activeElement;
  const steps = TOUR_STEPS.filter(
    (step) => step.target === null || document.querySelector(targetSelector(step.target)) !== null
  ).map((step) => ({
    ...(step.target === null ? {} : { element: targetSelector(step.target) }),
    popover: { title: step.title, description: step.description },
  }));
  const tour = driver({
    steps,
    animate: !reduced,
    smoothScroll: !reduced,
    showProgress: true,
    progressText: "{{current}} of {{total}}",
    nextBtnText: "Next",
    prevBtnText: "Back",
    doneBtnText: "Done",
    popoverClass: "usance-tour",
    stagePadding: 6,
    stageRadius: 0,
    onDestroyed: () => {
      remember(local());
      if (opener instanceof HTMLElement && opener.isConnected) {
        opener.focus();
      }
    },
  });
  tour.drive();
}

function start(): void {
  run().catch((error: unknown) => {
    console.error("the Desk tour could not start", error);
  });
}

export function useDeskTour() {
  const pathname = usePathname();
  const router = useRouter();
  const onHome = pathname === HOME;

  useEffect(() => {
    if (!onHome) {
      return;
    }
    if (takePending(session()) || shouldStart(local())) {
      start();
    }
  }, [onHome]);

  function replay(): void {
    if (onHome) {
      start();
      return;
    }
    setPending(session());
    router.push(HOME);
  }

  return { replay };
}
