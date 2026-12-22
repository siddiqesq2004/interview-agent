"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";

import ConsentFields, { NO_CONSENT, type Consent } from "@/components/ConsentFields";
import GoogleAuth, { GoogleFinishSignup, type GoogleSignup } from "@/components/GoogleAuth";
import Turnstile, { type TurnstileHandle } from "@/components/Turnstile";

export default function StudentRegisterPage() {
  const router = useRouter();
  const [googleSignup, setGoogleSignup] = useState<GoogleSignup | null>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    college: "",
  });
  const [otp, setOtp] = useState("");
  const [consent, setConsent] = useState<Consent>(NO_CONSENT);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const turnstileRef = useRef<TurnstileHandle>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!turnstileToken) {
      setError("Please complete the security check.");
      return;
    }
    setLoading(true);
    setError("");

    try {
      const res = await fetch(`/api/v1/auth/register/student`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Turnstile-Token": turnstileToken,
        },
        body: JSON.stringify({ ...formData, accept_terms: consent.terms, accept_privacy: consent.privacy }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.detail || "Registration failed");
      }

      setStep(2);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Registration failed");
      }
      turnstileRef.current?.reset();
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch(`/api/v1/auth/verify-email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: formData.email, otp }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.detail || "Verification failed");
      }

      router.push("/auth/login?registered=student");
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Verification failed");
      }
    } finally {
      setLoading(false);
    }
  };

  if (googleSignup) {
    return <GoogleFinishSignup signup={googleSignup} onCancel={() => setGoogleSignup(null)} />;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-convolvulus p-4 py-12">
      <div className="max-w-xl w-full bg-white border border-slate-200 p-8 rounded-2xl shadow-xl">
        <h1 className="text-3xl font-bold text-slate-900 mb-2 text-center">Student Registration</h1>
        <p className="text-slate-600 text-center mb-8">
          {step === 1 
            ? "Your first 7 days are free and open Daily Prep. The other sections need a paid plan. You are never charged automatically."
            : "Enter the verification code sent to your email to complete registration."}
        </p>

        {error && (
          <div role="alert" className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-lg mb-6 text-sm">
            {error}
          </div>
        )}

        {step === 1 && <GoogleAuth text="signup_with" onError={setError} onNeedsSignup={setGoogleSignup} />}

        {step === 1 ? (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label htmlFor="full-name" className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
                <input id="full-name" type="text" name="name" autoComplete="name" required value={formData.name} onChange={handleChange} className="w-full bg-slate-50 border border-slate-300 rounded-lg px-4 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-imperial" />
              </div>
              <div>
                <label htmlFor="email-address" className="block text-sm font-medium text-slate-700 mb-1">Email Address</label>
                <input id="email-address" type="email" name="email" autoComplete="email" required value={formData.email} onChange={handleChange} className="w-full bg-slate-50 border border-slate-300 rounded-lg px-4 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-imperial" />
              </div>
              <div>
                <label htmlFor="password" className="block text-sm font-medium text-slate-700 mb-1">Password</label>
                <div className="relative">
                  <input id="password" type={showPassword ? "text" : "password"} name="password" autoComplete="new-password" minLength={8} required value={formData.password} onChange={handleChange} className="w-full bg-slate-50 border border-slate-300 rounded-lg px-4 py-2 pr-10 text-slate-900 focus:outline-none focus:ring-2 focus:ring-imperial" />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="college-university" className="block text-sm font-medium text-slate-700 mb-1">College/University</label>
                <input id="college-university" type="text" name="college" required value={formData.college} onChange={handleChange} className="w-full bg-slate-50 border border-slate-300 rounded-lg px-4 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-imperial" />
              </div>
            </div>
            
            <div className="mt-4">
              <Turnstile ref={turnstileRef} onToken={setTurnstileToken} />
            </div>

            <ConsentFields value={consent} onChange={setConsent} account="student" />

            <button type="submit" disabled={loading || !turnstileToken || !consent.terms || !consent.privacy} className="w-full bg-imperial hover:bg-imperial/90 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-2.5 rounded-lg transition-colors mt-6">
              {loading ? "Processing..." : "Start free week"}
            </button>

          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-5">
            <div>
              <label htmlFor="verification-code" className="block text-sm font-medium text-slate-700 mb-1">Verification Code (OTP)</label>
              <input id="verification-code" 
                type="text" 
                name="otp" 
                required 
                value={otp} 
                onChange={(e) => setOtp(e.target.value)} 
                placeholder="Enter 6-digit code"
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-4 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-imperial text-center tracking-widest text-lg" 
                maxLength={6}
              />
            </div>
            
            <button type="submit" disabled={loading || otp.length !== 6} className="w-full bg-imperial hover:bg-imperial/90 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-2.5 rounded-lg transition-colors mt-6">
              {loading ? "Verifying..." : "Verify Email"}
            </button>
            <p className="text-center text-sm text-slate-600 mt-4">
              Didn&apos;t receive the email? Check your spam folder or try registering again.
            </p>
          </form>
        )}

        {step === 1 && (
          <div className="mt-6 text-center text-sm text-slate-600">
            Already have an account? <Link href="/auth/login" className="text-imperial hover:text-imperial/80 font-medium">Sign in</Link>
          </div>
        )}
      </div>
    </div>
  );
}
