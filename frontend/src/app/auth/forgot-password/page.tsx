"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import Turnstile, { type TurnstileHandle } from "@/components/Turnstile";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const turnstileRef = useRef<TurnstileHandle>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!turnstileToken) {
      setError("Please complete the security check.");
      return;
    }
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const res = await fetch(`/api/v1/auth/forgot-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Turnstile-Token": turnstileToken,
        },
        body: JSON.stringify({ email }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.detail || "Request failed");
      }

      setMessage("If an account exists with that email, a password reset link has been sent.");
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Request failed");
      }
    } finally {
      setLoading(false);
      // Each check works once, so get a fresh one in case they send again.
      turnstileRef.current?.reset();
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-convolvulus p-4">
      <div className="max-w-md w-full bg-white border border-slate-200 p-8 rounded-2xl shadow-xl">
        <h1 className="text-3xl font-bold text-slate-900 mb-2 text-center">Reset Password</h1>
        <p className="text-slate-600 text-center mb-8">Enter your email and we&apos;ll send you a link to reset your password.</p>

        {error && (
          <div role="alert" className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-lg mb-6 text-sm">
            {error}
          </div>
        )}
        
        {message && (
          <div role="status" className="bg-green-50 border border-green-200 text-green-700 p-3 rounded-lg mb-6 text-sm">
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email-address" className="block text-sm font-medium text-slate-700 mb-1">Email Address</label>
            <input id="email-address"
              type="email"
              required
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-4 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-imperial focus:border-transparent transition"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          
          <div className="mt-4">
            <Turnstile ref={turnstileRef} onToken={setTurnstileToken} />
          </div>

          <button
            type="submit"
            disabled={loading || !turnstileToken}
            className="w-full bg-imperial hover:bg-imperial/90 text-white font-semibold py-2.5 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed mt-2"
          >
            {loading ? "Sending..." : "Send Reset Link"}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-slate-600">
          <Link href="/auth/login" className="text-imperial hover:text-imperial/80 font-medium">Back to login</Link>
        </div>
      </div>
    </div>
  );
}
