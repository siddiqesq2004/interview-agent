"use client";
import { Lock, Crown, Clock, CheckCircle2 } from "lucide-react";

export type PlanAccess = {
  status: "trial" | "paid" | "expired";
  trial_ends_at: string;
  trial_days_left: number;
  paid_until: string | null;
  open_sections: string[];
  locked_sections: string[];
};

// Which plan section each student page belongs to. During the free week only
// Daily Prep is open; everything listed here needs the paid plan.
// My Profile and Settings are not listed, so they are always open.
export const SECTION_BY_PATH: { prefix: string; section: string; name: string }[] = [
  { prefix: "/student/dashboard", section: "overview", name: "Overview" },
  { prefix: "/student/jobs", section: "jobs", name: "Find Jobs" },
  { prefix: "/student/mock-interviews", section: "mock_interviews", name: "Mock Interviews" },
  { prefix: "/student/interviews", section: "mock_interviews", name: "Mock Interviews" },
  { prefix: "/student/applications", section: "applications", name: "Applications" },
  { prefix: "/student/daily-plan", section: "daily_prep", name: "Daily Prep Plan" },
  { prefix: "/student/prep-notes", section: "notes", name: "My Notes" },
  { prefix: "/student/leaderboard", section: "leaderboard", name: "Leaderboard" },
];

export function sectionForPath(pathname: string) {
  return SECTION_BY_PATH.find((s) => pathname === s.prefix || pathname.startsWith(s.prefix + "/"));
}

export function isLocked(access: PlanAccess | undefined | null, section: string) {
  if (!access) return false;
  return access.locked_sections.includes(section);
}

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" });

// How students upgrade until online payments are added.
export const UPGRADE_HOW =
  "Pay by UPI or bank transfer and share the payment details with the Interview Agent team. Your sections unlock as soon as the payment is confirmed. Plans do not renew automatically, and payments are not refundable except for payment errors.";

export function PlanBadge({ access }: { access: PlanAccess }) {
  if (access.status === "paid") {
    return (
      <div className="flex items-center space-x-2 text-xs bg-emerald-500/20 text-emerald-100 px-3 py-2 rounded-lg">
        <CheckCircle2 className="w-4 h-4" />
        <span>Paid plan{access.paid_until ? ` until ${fmtDate(access.paid_until)}` : ""}</span>
      </div>
    );
  }
  if (access.status === "trial") {
    return (
      <div className="flex items-center space-x-2 text-xs bg-white/10 text-blue-100 px-3 py-2 rounded-lg">
        <Clock className="w-4 h-4" />
        <span>
          Free trial: {access.trial_days_left} day{access.trial_days_left === 1 ? "" : "s"} left
        </span>
      </div>
    );
  }
  return (
    <div className="flex items-center space-x-2 text-xs bg-amber-500/20 text-amber-100 px-3 py-2 rounded-lg">
      <Lock className="w-4 h-4" />
      <span>Free trial ended</span>
    </div>
  );
}

export function UpgradeBanner({ access }: { access: PlanAccess }) {
  if (access.status === "paid") return null;
  const text =
    access.status === "trial"
      ? `You're on the free week until ${fmtDate(access.trial_ends_at)}. Only Daily Prep is open. Upgrade to unlock every section.`
      : "Your free week has ended. Upgrade to unlock Daily Prep and every other section.";
  return (
    <div className={`mb-6 rounded-2xl px-5 py-4 flex items-start space-x-3 border ${access.status === "trial" ? "bg-blue-50 border-blue-100 text-blue-900" : "bg-amber-50 border-amber-200 text-amber-900"}`}>
      <Crown className="w-5 h-5 mt-0.5 flex-shrink-0" />
      <div className="text-sm">
        <p className="font-semibold">{text}</p>
        <p className="mt-1 opacity-80">{UPGRADE_HOW}</p>
      </div>
    </div>
  );
}

export function LockedSection({ name, access }: { name: string; access: PlanAccess }) {
  const trial = access.status === "trial";
  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-10 text-center max-w-xl mx-auto mt-10">
      <div className="w-16 h-16 rounded-full bg-imperial/10 text-imperial flex items-center justify-center mx-auto mb-5">
        <Lock className="w-8 h-8" />
      </div>
      <h2 className="text-2xl font-bold text-slate-900 mb-2">{name} is locked</h2>
      <p className="text-slate-600 mb-4">
        {trial
          ? `${name} is part of the paid plan. During your free week (until ${fmtDate(access.trial_ends_at)}) only Daily Prep is open.`
          : "Your free week has ended. Upgrade to unlock this section."}
      </p>
      <p className="text-sm text-slate-500 bg-slate-50 rounded-xl p-4 border border-slate-100">
        <span className="font-semibold text-slate-700">How to upgrade: </span>
        {UPGRADE_HOW}
      </p>
    </div>
  );
}

export function LockedCard({ title }: { title: string }) {
  return (
    <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-6 flex items-center space-x-4 text-slate-500">
      <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0">
        <Lock className="w-5 h-5" />
      </div>
      <div>
        <p className="font-semibold text-slate-700">{title}</p>
        <p className="text-sm">Part of the paid plan. Upgrade to unlock.</p>
      </div>
    </div>
  );
}
