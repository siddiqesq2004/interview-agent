"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

// "Sign in with Google". Google's button gives the browser a signed token, and
// the backend checks it. The client ID comes from the backend, so it is set in
// one place; while it is empty the button stays hidden.
const SCRIPT_SRC = "https://accounts.google.com/gsi/client";

type GoogleIdApi = {
  initialize: (options: { client_id: string; callback: (response: { credential: string }) => void }) => void;
  renderButton: (
    el: HTMLElement,
    options: { theme: "outline"; size: "large"; text: "signin_with" | "signup_with"; width: number; logo_alignment: "center" },
  ) => void;
};

declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdApi } };
  }
}

let scriptPromise: Promise<GoogleIdApi> | null = null;

function loadGoogle(): Promise<GoogleIdApi> {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const fail = () => {
      scriptPromise = null;
      script.remove();
      reject(new Error("Could not load Google sign-in"));
    };
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () => (window.google?.accounts?.id ? resolve(window.google.accounts.id) : fail());
    script.onerror = fail;
    document.head.appendChild(script);
  });
  return scriptPromise;
}

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.detail === "string" ? data.detail : "Google sign-in failed. Please try again.");
  }
  return data;
}

/** A Google user with no account yet, waiting for the last sign-up step. */
export type GoogleSignup = { credential: string; email: string; name: string };

type Props = {
  text: "signin_with" | "signup_with";
  onError: (message: string) => void;
  onNeedsSignup: (signup: GoogleSignup) => void;
};

/** The Google button with an "or" divider under it, placed above the email form. */
export default function GoogleAuth({ text, onError, onNeedsSignup }: Props) {
  const router = useRouter();
  const buttonRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const onCredentialRef = useRef<(credential: string) => void>(() => {});

  useEffect(() => {
    onCredentialRef.current = async (credential) => {
      setBusy(true);
      onError("");
      try {
        const data = await postJson("/api/v1/auth/google", { credential });
        if (data.needs_registration) {
          onNeedsSignup({ credential, email: data.email, name: data.name || "" });
          return;
        }
        localStorage.setItem("token", data.access_token);
        router.replace("/dashboard-redirect");
      } catch (err: unknown) {
        onError(err instanceof Error ? err.message : "Google sign-in failed. Please try again.");
      } finally {
        setBusy(false);
      }
    };
  }, [onError, onNeedsSignup, router]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/v1/auth/google/config");
        const clientId = res.ok ? (await res.json()).client_id : "";
        if (!clientId || cancelled) return;
        const api = await loadGoogle();
        const el = buttonRef.current;
        if (cancelled || !el) return;
        api.initialize({ client_id: clientId, callback: (r) => onCredentialRef.current(r.credential) });
        // Google only accepts a width in pixels, from 200 to 400.
        const width = Math.max(200, Math.min(400, Math.floor(el.parentElement?.clientWidth || 320)));
        el.replaceChildren();
        api.renderButton(el, { theme: "outline", size: "large", text, width, logo_alignment: "center" });
        setVisible(true);
      } catch {
        // Google blocked or unreachable: the email form below still works.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [text]);

  return (
    <div className={visible ? "mb-6" : ""}>
      <div ref={buttonRef} className={`flex justify-center ${busy ? "opacity-50 pointer-events-none" : ""}`} />
      {visible && (
        <div className="flex items-center gap-3 mt-6 text-sm text-slate-500">
          <span className="h-px flex-1 bg-slate-200" />
          {busy ? "Signing in..." : "or use your email"}
          <span className="h-px flex-1 bg-slate-200" />
        </div>
      )}
    </div>
  );
}

const inputClass =
  "w-full bg-slate-50 border border-slate-300 rounded-lg px-4 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-imperial";

/** Last step for a new Google user: the details Google doesn't give us, and consent. */
export function GoogleFinishSignup({ signup, onCancel }: { signup: GoogleSignup; onCancel: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(signup.name);
  const [college, setCollege] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const data = await postJson("/api/v1/auth/google/register", {
        credential: signup.credential,
        name,
        college,
        accepted_terms: accepted,
      });
      localStorage.setItem("token", data.access_token);
      router.replace("/dashboard-redirect");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Registration failed");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-convolvulus p-4 py-12">
      <div className="max-w-md w-full bg-white border border-slate-200 p-8 rounded-2xl shadow-xl">
        <h2 className="text-3xl font-bold text-slate-900 mb-2 text-center">Almost done</h2>
        <p className="text-slate-600 text-center mb-8 break-words">
          Create your student account for <span className="font-medium text-slate-900">{signup.email}</span>
        </p>

        {error && (
          <div role="alert" className="bg-red-50 border border-red-200 text-red-600 p-3 rounded-lg mb-6 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="google-name" className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
            <input id="google-name" type="text" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label htmlFor="google-college" className="block text-sm font-medium text-slate-700 mb-1">College/University</label>
            <input id="google-college" type="text" required value={college} onChange={(e) => setCollege(e.target.value)} className={inputClass} />
          </div>
          {/* Keep this wording the same as the email sign-up form. */}
          <label className="flex items-start space-x-3">
            <input type="checkbox" required checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-1 rounded bg-white border-slate-300 text-imperial focus:ring-imperial" />
            <span className="text-sm text-slate-600">
              I agree to the recurring payment terms and understand I will be charged after the 7-day trial ends unless I cancel.
            </span>
          </label>
          <button type="submit" disabled={loading} className="w-full bg-imperial hover:bg-imperial/90 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-2.5 rounded-lg transition-colors">
            {loading ? "Creating your account..." : "Start Free Trial"}
          </button>
        </form>

        <div className="mt-6 text-center text-sm">
          <button type="button" onClick={onCancel} className="text-imperial hover:text-imperial/80 font-medium">Go back</button>
        </div>
      </div>
    </div>
  );
}
