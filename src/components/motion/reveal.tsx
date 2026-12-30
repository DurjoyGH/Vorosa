"use client";

import * as m from "motion/react-m";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { whenSeen } from "./when-seen";

const STATES = {
  shown: { opacity: 1, y: 0 },
  waiting: { opacity: 0, y: 28, transition: { duration: 0 } },
};

/** Content that rises into place when scrolled to. It is visible in the server's HTML and hidden only while still below the screen. */
export function Reveal({ as = "div", order = 0, className, children }: { as?: "div" | "li"; order?: number; className?: string; children?: ReactNode }) {
  const element = useRef<HTMLElement>(null);
  const [state, setState] = useState<keyof typeof STATES>("shown");
  useEffect(() => whenSeen(element.current!, { waiting: () => setState("waiting"), seen: () => setState("shown") }), []);
  const Tag = (as === "li" ? m.li : m.div) as typeof m.div;
  return (
    <Tag
      ref={element as React.RefObject<HTMLDivElement>}
      data-reveal=""
      className={className}
      variants={STATES}
      initial={false}
      animate={state}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: order * 0.07 }}
    >
      {children}
    </Tag>
  );
}
