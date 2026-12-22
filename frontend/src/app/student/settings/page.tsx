"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Settings } from "lucide-react";

export default function StudentSettings() {
  const [jobEmails, setJobEmails] = useState<boolean | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  const router = useRouter();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const deleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleting(true);
    setDeleteError("");
    try {
      const res = await fetch("/api/v1/students/me", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}`, "Content-Type": "application/json" },
        body: JSON.stringify({ confirm_email: confirmEmail }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(typeof data?.detail === "string" ? data.detail : "");
      }
      localStorage.clear();
      router.replace("/auth/login?deleted=1");
    } catch (err) {
      setDeleteError((err instanceof Error && err.message) || "We couldn't delete your account. Please try again.");
      setDeleting(false);
    }
  };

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
            <h3 className="text-lg font-medium text-red-700 mb-2">Delete account</h3>
            <p className="text-sm text-slate-600 mb-4">
              This permanently deletes your profile, resumes, interviews, snapshots, notes and points, and ends any paid
              plan. It cannot be undone.
            </p>
            {confirmingDelete ? (
              <form onSubmit={deleteAccount} className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-4">
                <label htmlFor="confirm-email" className="block text-sm font-medium text-slate-800">
                  Type your account email to confirm
                </label>
                <input
                  id="confirm-email"
                  type="email"
                  required
                  autoFocus
                  autoComplete="off"
                  value={confirmEmail}
                  onChange={(e) => setConfirmEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600"
                />
                {deleteError && <p role="alert" className="text-sm text-red-700">{deleteError}</p>}
                <div className="flex flex-wrap gap-3">
                  <button
                    type="submit"
                    disabled={deleting || !confirmEmail}
                    className="rounded-lg bg-red-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {deleting ? "Deleting..." : "Delete my account"}
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => { setConfirmingDelete(false); setConfirmEmail(""); setDeleteError(""); }}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    Keep my account
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-100"
              >
                Delete account
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
