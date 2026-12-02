"use client";

import React, { useLayoutEffect, useRef, useState } from "react";
import { AppTab, TAB_ORDER } from "@/components/home/shared";

interface TabTransitionStageProps {
  activeTab: AppTab;
  panels: Record<AppTab, React.ReactNode>;
}

const FLUID_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

export function TabTransitionStage({
  activeTab,
  panels,
}: TabTransitionStageProps) {
  const [visitedTabs, setVisitedTabs] = useState<Set<AppTab>>(
    () => new Set([activeTab])
  );
  const [exitingTab, setExitingTab] = useState<AppTab | null>(null);
  const prevTabRef = useRef<AppTab>(activeTab);
  const paneRefs = useRef<Record<AppTab, HTMLDivElement | null>>({
    home: null,
    workouts: null,
    progress: null,
    coach: null,
  });
  const animRefs = useRef<Partial<Record<AppTab, Animation>>>({});

  if (!visitedTabs.has(activeTab)) {
    setVisitedTabs((prev) => {
      const next = new Set(prev);
      next.add(activeTab);
      return next;
    });
  }

  useLayoutEffect(() => {
    const prevTab = prevTabRef.current;
    if (prevTab === activeTab) return;
    prevTabRef.current = activeTab;

    const direction =
      TAB_ORDER.indexOf(activeTab) >= TAB_ORDER.indexOf(prevTab) ? 1 : -1;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const incomingEl = paneRefs.current[activeTab];
    const outgoingEl = paneRefs.current[prevTab];

    animRefs.current[activeTab]?.cancel();
    animRefs.current[prevTab]?.cancel();

    if (outgoingEl && typeof outgoingEl.animate === "function") {
      setExitingTab(prevTab);
      const exitAnim = outgoingEl.animate(
        prefersReduced
          ? [{ opacity: 1 }, { opacity: 0 }]
          : [
              { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" },
              {
                opacity: 0,
                transform: `translate3d(${-direction * 22}px, 0, 0) scale(0.992)`,
              },
            ],
        {
          duration: prefersReduced ? 140 : 210,
          easing: FLUID_EASE,
          fill: "forwards",
        }
      );
      animRefs.current[prevTab] = exitAnim;
      exitAnim.onfinish = () => {
        if (animRefs.current[prevTab] === exitAnim) {
          setExitingTab((curr) => (curr === prevTab ? null : curr));
          exitAnim.cancel();
        }
      };
    } else {
      setExitingTab(null);
    }

    if (incomingEl && typeof incomingEl.animate === "function") {
      const enterAnim = incomingEl.animate(
        prefersReduced
          ? [{ opacity: 0 }, { opacity: 1 }]
          : [
              {
                opacity: 0,
                transform: `translate3d(${direction * 26}px, 0, 0) scale(0.992)`,
              },
              { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" },
            ],
        {
          duration: prefersReduced ? 180 : 340,
          easing: FLUID_EASE,
        }
      );
      animRefs.current[activeTab] = enterAnim;
      enterAnim.onfinish = () => {
        if (animRefs.current[activeTab] === enterAnim) {
          delete animRefs.current[activeTab];
        }
      };
    }
  }, [activeTab]);

  return (
    <div className="relative overflow-x-clip">
      {TAB_ORDER.map((tab) => {
        if (!visitedTabs.has(tab)) return null;
        const isActive = tab === activeTab;
        const isExiting = tab === exitingTab && !isActive;

        return (
          <div
            key={tab}
            ref={(el) => {
              paneRefs.current[tab] = el;
            }}
            aria-hidden={!isActive}
            className={
              isActive
                ? "relative z-10 will-change-transform"
                : isExiting
                ? "pointer-events-none absolute inset-x-0 top-0 z-0 will-change-transform"
                : "hidden"
            }
          >
            {panels[tab]}
          </div>
        );
      })}
    </div>
  );
}
