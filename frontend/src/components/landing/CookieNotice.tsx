"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";

const KEY = "cookie-notice-dismissed";
const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
const getSnapshot = () => localStorage.getItem(KEY) === "1";
// On the server, treat it as dismissed so the notice never flashes before hydration
const getServerSnapshot = () => true;

/**
 * The site only uses storage that is strictly necessary (sign-in, the security check on forms),
 * so this is a notice, not a consent prompt: there is nothing optional to switch off.
 */
export default function CookieNotice() {
  const dismissed = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  if (dismissed) return null;

  const dismiss = () => {
    localStorage.setItem(KEY, "1");
    listeners.forEach((l) => l());
  };

  return (
    <div
      role="region"
      aria-label="Cookie notice"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-xl rounded-xl border border-[#0E1430]/10 bg-white p-4 shadow-[0_12px_32px_-12px_rgba(14,20,48,0.25)] sm:flex sm:items-center sm:gap-4"
    >
      <p className="text-sm leading-relaxed text-[#4B5168]">
        We only store what the site needs to work, such as keeping you signed in. No tracking or advertising cookies.{" "}
        <Link href="/cookies" className="text-[#0E1430] underline underline-offset-4">Cookie policy</Link>
      </p>
      <button
        type="button"
        onClick={dismiss}
        className="mt-3 sm:mt-0 shrink-0 rounded-lg bg-imperial px-4 py-2 text-sm font-medium text-convolvulus hover:bg-imperial/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-imperial/40 focus-visible:ring-offset-2"
      >
        Got it
      </button>
    </div>
  );
}
