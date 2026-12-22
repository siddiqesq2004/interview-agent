"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { Suspense } from "react";
import GoogleAuth, { GoogleFinishSignup, type GoogleSignup } from "@/components/GoogleAuth";
import Turnstile, { type TurnstileHandle } from "@/components/Turnstile";

function LoginContent() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const turnstileRef = useRef<TurnstileHandle>(null);
  const [googleSignup, setGoogleSignup] = useState<GoogleSignup | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const resetSuccess = searchParams.get("reset") === "success";
  const accountDeleted = searchParams.get("deleted") === "1";
  const verifiedSuccess = searchParams.get("verified") === "true";

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!turnstileToken) {
      setError("Please complete the security check.");
      return;
    }
    setLoading(true);
    setError("");

    try {
      const res = await fetch(`/api/v1/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "X-Turnstile-Token": turnstileToken,
        },
        body: new URLSearchParams({ username: email, password }),
      });

      if (!res.ok) {
        if (res.status === 403) {
           router.push(`/auth/verify-email?email=${encodeURIComponent(email)}`);
           return;
        }
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.detail || "Invalid credentials");
      }

      const data = await res.json();
      localStorage.setItem("token", data.access_token);
      
      // Decode JWT to route to correct dashboard
      // Simple logic here for demo - realistically you'd hit an /api/v1/users/me endpoint
      router.replace("/dashboard-redirect"); 
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("An error occurred");
      }
      // Each check works once, so get a fresh one for the next try.
      turnstileRef.current?.reset();
    } finally {
      setLoading(false);
    }
  };

  if (googleSignup) {
    return <GoogleFinishSignup signup={googleSignup} onCancel={() => setGoogleSignup(null)} />;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-convolvulus p-4">
      <div className="max-w-md w-full bg-white border border-slate-200 p-8 rounded-2xl shadow-xl">
        <h1 className="text-3xl font-bold text-slate-900 mb-2 text-center">Welcome Back</h1>
        <p className="text-slate-600 text-center mb-8">Sign in to your account</p>

        {(resetSuccess || verifiedSuccess || accountDeleted) && (
          <div role="status" className="bg-green-50 border border-green-200 text-green-700 p-3 rounded-lg mb-6 text-sm">
            {resetSuccess && "Password updated successfully. You can now sign in."}
            {accountDeleted && "Your account and data have been deleted."}
            {verifiedSuccess && "Email verified successfully. You can now sign in."}
          </div>
        )}

        {error && (
          <div role="alert" className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-lg mb-6 text-sm">
            {error}
          </div>
        )}

        <GoogleAuth text="signin_with" onError={setError} onNeedsSignup={setGoogleSignup} />

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-1">Email</label>
            <input id="email"
              type="email"
              required
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-4 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-imperial focus:border-transparent transition"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-slate-700 mb-1">Password</label>
            <div className="relative">
              <input id="password"
                type={showPassword ? "text" : "password"}
                required
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-4 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-imperial focus:border-transparent transition pr-10"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 transition-colors"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            <div className="flex justify-end mt-1">
              <Link href="/auth/forgot-password" className="text-sm text-imperial hover:text-imperial/80">
                Forgot Password?
              </Link>
            </div>
          </div>

          <Turnstile ref={turnstileRef} onToken={setTurnstileToken} />

          <button
            type="submit"
            disabled={loading || !turnstileToken}
            className="w-full bg-imperial hover:bg-imperial/90 text-white font-semibold py-2.5 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed mt-2"
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-slate-600">
          Don&apos;t have an account?{" "}
          <Link href="/auth/register/student" className="text-imperial hover:text-imperial/80 font-medium">Register now</Link>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-convolvulus">Loading...</div>}>
      <LoginContent />
    </Suspense>
  );
}
