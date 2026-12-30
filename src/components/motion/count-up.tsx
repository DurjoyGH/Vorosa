"use client";

import { useReducedMotion, type AnimationPlaybackControls } from "motion/react";
import { useEffect, useRef } from "react";
import { bnNumber } from "@/lib/format";
import { whenSeen } from "./when-seen";

/** A number that counts up to its value when scrolled to. The server's HTML already holds the value. */
export function CountUp({ value }: { value: number }) {
  const element = useRef<HTMLSpanElement>(null);
  const still = useReducedMotion();
  useEffect(() => {
    const span = element.current!;
    if (still) return;
    let running: AnimationPlaybackControls | undefined;
    let left = false;
    const stopWatching = whenSeen(span, {
      seen: async () => {
        const { animate } = await import("./features");
        if (left) return;
        running = animate(0, value, { duration: 1.2, ease: "easeOut", onUpdate: (n) => { span.textContent = bnNumber(Math.round(n)); } });
      },
    });
    return () => {
      left = true;
      stopWatching();
      running?.stop();
      span.textContent = bnNumber(value);
    };
  }, [value, still]);
  return <span ref={element}>{bnNumber(value)}</span>;
}
