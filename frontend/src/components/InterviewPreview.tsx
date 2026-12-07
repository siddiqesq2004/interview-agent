"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Camera, Mic } from "lucide-react";

const MONO = "font-[ui-monospace,SFMono-Regular,Menlo,Consolas,monospace]";
const EASE = [0.22, 1, 0.36, 1] as const;

const QUESTION =
  "Your product list has 10,000 rows and scrolling feels slow. How would you fix it?";
const ANSWER =
  "I'd virtualize the list so only the rows on screen render, memoize each row, and keep keys stable so React can skip rows that didn't change.";
const SCORE = 86;

const SNAPSHOTS = [
  { time: "10:41:12", label: "Identity verified" },
  { time: "10:43:57", label: "Snapshot taken" },
  { time: "10:46:30", label: "Snapshot taken" },
];

export default function InterviewPreview() {
  const reduce = useReducedMotion();
  const [typed, setTyped] = useState(0);
  const [score, setScore] = useState(0);
  const [shots, setShots] = useState(1);

  useEffect(() => {
    if (reduce) return; // finished state is derived below

    const timers: ReturnType<typeof setTimeout>[] = [];
    let typeTimer: ReturnType<typeof setInterval> | undefined;
    let scoreTimer: ReturnType<typeof setInterval> | undefined;

    // 1. Answer types in after the question has appeared
    timers.push(
      setTimeout(() => {
        typeTimer = setInterval(() => {
          setTyped((n) => {
            if (n >= ANSWER.length) {
              clearInterval(typeTimer);
              return n;
            }
            return n + 1;
          });
        }, 28);
      }, 1200)
    );

    // 2. Snapshots arrive while the candidate answers
    timers.push(setTimeout(() => setShots(2), 2600));
    timers.push(setTimeout(() => setShots(3), 4600));

    // 3. Score counts up once the answer is done
    timers.push(
      setTimeout(() => {
        scoreTimer = setInterval(() => {
          setScore((s) => {
            if (s >= SCORE) {
              clearInterval(scoreTimer);
              return SCORE;
            }
            return s + 2;
          });
        }, 24);
      }, 1200 + ANSWER.length * 28 + 300)
    );

    return () => {
      timers.forEach(clearTimeout);
      clearInterval(typeTimer);
      clearInterval(scoreTimer);
    };
  }, [reduce]);

  // Reduced motion: show the finished state instead of animating
  const typedLen = reduce ? ANSWER.length : typed;
  const scoreNow = reduce ? SCORE : score;
  const shotCount = reduce ? SNAPSHOTS.length : shots;
  const answering = typedLen < ANSWER.length;

  return (
    <div className="rounded-2xl border border-white/10 bg-[#011670] shadow-[0_24px_48px_-12px_rgba(0,0,0,0.45)]">
      {/* Window header */}
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <div>
          <p className="text-sm font-medium text-convolvulus">Frontend Developer · Round 1</p>
          <p className={`${MONO} mt-1 text-xs text-convolvulus/60`}>Question 3 of 6</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-convolvulus/70">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400/60 motion-reduce:animate-none" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
          </span>
          Live
        </div>
      </div>

      <div className="grid sm:grid-cols-[1fr_176px]">
        {/* Transcript */}
        <div className="space-y-5 p-5">
          <div>
            <p className={`${MONO} mb-2 text-xs text-convolvulus/60`}>Interviewer</p>
            <p className="text-[15px] leading-relaxed text-convolvulus">{QUESTION}</p>
          </div>

          <div>
            <p className={`${MONO} mb-2 flex items-center gap-2 text-xs text-convolvulus/60`}>
              Aisha K.
              {answering && <Mic className="h-3 w-3" strokeWidth={1.5} />}
            </p>
            {/* Invisible full answer reserves the height so nothing jumps while typing */}
            <div className="relative rounded-xl border border-white/10 bg-white/[0.04] p-4 text-[15px] leading-relaxed">
              <span className="invisible">{ANSWER}</span>
              <span className="absolute inset-4 text-convolvulus/85">
                {ANSWER.slice(0, typedLen)}
                {answering && typedLen > 0 && (
                  <span className="ml-0.5 inline-block h-4 w-px translate-y-0.5 bg-convolvulus/70" />
                )}
              </span>
            </div>
          </div>
        </div>

        {/* Side panel: score + proctoring log */}
        <div className="flex flex-col gap-6 border-t border-white/10 p-5 sm:border-l sm:border-t-0">
          <div>
            <p className="text-xs text-convolvulus/60">Answer score</p>
            <p className={`${MONO} mt-1 text-3xl font-medium tabular-nums text-convolvulus`}>
              {scoreNow}
              <span className="text-base text-convolvulus/60">/100</span>
            </p>
            <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full origin-left rounded-full bg-convolvulus transition-transform duration-100"
                style={{ transform: `scaleX(${scoreNow / 100})` }}
              />
            </div>
          </div>

          <div>
            <p className="mb-3 flex items-center gap-2 text-xs text-convolvulus/60">
              <Camera className="h-3.5 w-3.5" strokeWidth={1.5} />
              Proctoring
            </p>
            <ul className="space-y-2.5">
              <AnimatePresence initial={false}>
                {SNAPSHOTS.slice(0, shotCount).map((s) => (
                  <motion.li
                    key={s.time}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, ease: EASE }}
                    className="text-xs"
                  >
                    <span className={`${MONO} block tabular-nums text-convolvulus/60`}>{s.time}</span>
                    <span className="text-convolvulus/80">{s.label}</span>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
            <p className="mt-4 text-xs text-convolvulus/60">No video recorded</p>
          </div>
        </div>
      </div>
    </div>
  );
}
