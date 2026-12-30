"use client";

import { useReducedMotion, useScroll, useTransform } from "motion/react";
import * as m from "motion/react-m";
import type { ReactNode } from "react";

/** A picture that scrolls a little slower than the page. */
export function Drift({ className, children }: { className?: string; children: ReactNode }) {
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, 1000], [0, 180]);
  const still = useReducedMotion();
  return (
    <m.div className={className} style={still ? undefined : { y }}>
      {children}
    </m.div>
  );
}
