"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";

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
        body: JSON.stringify(formData),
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
        <h2 className="text-3xl font-bold text-slate-900 mb-2 text-center">Student Registration</h2>
        <p className="text-slate-600 text-center mb-8">
          {step === 1 
            ? "Start your 7-day free trial. After the trial period, your subscription will automatically renew according to the selected subscription plan unless cancelled."
            : "Enter the verification code sent to your email to complete registration."}
        </p>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-600 p-3 rounded-lg mb-6 text-sm">
            {error}
          </div>
        )}

        {step === 1 && <GoogleAuth text="signup_with" onError={setError} onNeedsSignup={setGoogleSignup} />}

        {step === 1 ? (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
                <input type="text" name="name" required value={formData.name} onChange={handleChange} className="w-full bg-slate-50 border border-slate-300 rounded-lg px-4 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-imperial" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Email Address</label>
                <input type="email" name="email" required value={formData.email} onChange={handleChange} className="w-full bg-slate-50 border border-slate-300 rounded-lg px-4 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-imperial" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
                <div className="relative">
                  <input type={showPassword ? "text" : "password"} name="password" required value={formData.password} onChange={handleChange} className="w-full bg-slate-50 border border-slate-300 rounded-lg px-4 py-2 pr-10 text-slate-900 focus:outline-none focus:ring-2 focus:ring-imperial" />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">College/University</label>
                <input type="text" name="college" required value={formData.college} onChange={handleChange} className="w-full bg-slate-50 border border-slate-300 rounded-lg px-4 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-imperial" />
              </div>
            </div>
            
            <div className="mt-4">
              <Turnstile ref={turnstileRef} onToken={setTurnstileToken} />
            </div>

            <div className="mt-4">
              <label className="flex items-start space-x-3">
                <input type="checkbox" required className="mt-1 rounded bg-white border-slate-300 text-imperial focus:ring-imperial" />
                <span className="text-sm text-slate-600">
                  I agree to the recurring payment terms and understand I will be charged after the 7-day trial ends unless I cancel.
                </span>
              </label>
            </div>
            
            <button type="submit" disabled={loading || !turnstileToken} className="w-full bg-imperial hover:bg-imperial/90 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-2.5 rounded-lg transition-colors mt-6">
              {loading ? "Processing..." : "Start Free Trial"}
            </button>

          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Verification Code (OTP)</label>
              <input 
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
            <p className="text-center text-sm text-slate-500 mt-4">
              Didn't receive the email? Check your spam folder or try registering again.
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
