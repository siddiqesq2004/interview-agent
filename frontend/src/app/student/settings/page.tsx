"use client";
import { useEffect, useState } from "react";
import { Settings } from "lucide-react";

export default function StudentSettings() {
  const [jobEmails, setJobEmails] = useState<boolean | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  useEffect(() => {
    const token = localStorage.getItem("token");
    fetch("/api/v1/students/me/email-preferences", { headers: { Authorization: `Bearer ${token}` } })
      .then(res => (res.ok ? res.json() : null))
      .then(data => setJobEmails(data ? !!data.job_emails : true))
      .catch(() => setJobEmails(true));
  }, []);

  const toggleJobEmails = async (value: boolean) => {
    const previous = jobEmails;
    setJobEmails(value);
    setSaveState("saving");
    try {
      const token = localStorage.getItem("token");
      const res = await fetch("/api/v1/students/me/email-preferences", {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ job_emails: value }),
      });
      if (!res.ok) throw new Error();
      setSaveState("saved");
    } catch {
      setJobEmails(previous);
      setSaveState("error");
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
        <h2 className="text-xl font-bold mb-6 flex items-center space-x-2 text-slate-900">
          <Settings className="w-6 h-6 text-imperial" />
          <span>Account Settings</span>
        </h2>
        
        <div className="space-y-6 max-w-2xl">
          <div className="pb-6 border-b border-slate-200">
            <h3 className="text-lg font-medium text-slate-800 mb-4">Notifications</h3>
            <div className="space-y-2">
              <label className="flex items-center space-x-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!jobEmails}
                  disabled={jobEmails === null || saveState === "saving"}
                  onChange={e => toggleJobEmails(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 bg-slate-50 text-imperial focus:ring-imperial"
                />
                <span className="text-slate-600">Email me about new jobs (Mon, Wed and Fri)</span>
              </label>
              <p className="text-xs text-slate-500 pl-7 h-4">
                {saveState === "saving" && "Saving..."}
                {saveState === "saved" && "Saved"}
                {saveState === "error" && "Couldn't save. Please try again."}
              </p>
            </div>
          </div>
          
          <div>
            <h3 className="text-lg font-medium text-red-600 mb-4">Danger Zone</h3>
            <button className="bg-red-50 hover:bg-red-100 border border-red-200 text-red-600 px-4 py-2 rounded-lg text-sm font-medium transition-colors">
              Delete Account
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
