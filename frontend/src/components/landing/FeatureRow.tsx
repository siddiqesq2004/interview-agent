"use client";

import { motion } from "framer-motion";
import { Check } from "lucide-react";
import type { ReactNode } from "react";

const EASE = [0.22, 1, 0.36, 1] as const;

type Props = {
  title: string;
  body: string;
  points: string[];
  visual: ReactNode;
  /** Put the visual on the left instead of the right */
  reverse?: boolean;
  tone?: "light" | "dark";
};

/** One zig-zag row: copy on one side, a real product screen on the other. */
export default function FeatureRow({ title, body, points, visual, reverse, tone = "light" }: Props) {
  const dark = tone === "dark";
  return (
    <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-16">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: 0.5, ease: EASE }}
        className={`lg:col-span-5 ${reverse ? "lg:order-2" : ""}`}
      >
        <h3 className={`text-2xl md:text-3xl font-semibold tracking-tight leading-tight ${dark ? "text-convolvulus" : "text-[#0E1430]"}`}>
          {title}
        </h3>
        <p className={`mt-4 text-base md:text-lg leading-relaxed ${dark ? "text-convolvulus/75" : "text-[#4B5168]"}`}>{body}</p>
        <ul className="mt-6 space-y-3">
          {points.map((p) => (
            <li key={p} className={`flex items-start gap-3 text-[15px] ${dark ? "text-convolvulus/85" : "text-[#0E1430]/85"}`}>
              <Check
                className={`mt-0.5 h-4 w-4 shrink-0 ${dark ? "text-convolvulus/60" : "text-imperial"}`}
                strokeWidth={1.75}
              />
              {p}
            </li>
          ))}
        </ul>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: 0.6, ease: EASE, delay: 0.05 }}
        className={`lg:col-span-7 ${reverse ? "lg:order-1" : ""}`}
      >
        {visual}
      </motion.div>
    </div>
  );
}
