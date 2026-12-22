"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";

import ConsentFields, { NO_CONSENT, type Consent } from "@/components/ConsentFields";
import Turnstile, { type TurnstileHandle } from "@/components/Turnstile";

export default function CompanyRegisterPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
    company_size: "1-50",
  });
  const [consent, setConsent] = useState<Consent>(NO_CONSENT);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const turnstileRef = useRef<TurnstileHandle>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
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
      const res = await fetch(`/api/v1/auth/register/company`, {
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

      router.push("/auth/login?registered=company");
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

  return (
    <div className="min-h-screen flex items-center justify-center bg-convolvulus p-4 py-12">
      <div className="max-w-xl w-full bg-white border border-slate-200 p-8 rounded-2xl shadow-xl">
        <h1 className="text-3xl font-bold text-slate-900 mb-2 text-center">Register Company</h1>
        <p className="text-slate-600 text-center mb-8">Join the AI-powered recruitment platform.</p>

        {error && (
          <div role="alert" className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-lg mb-6 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label htmlFor="company-name" className="block text-sm font-medium text-slate-700 mb-1">Company Name</label>
              <input id="company-name" type="text" name="name" autoComplete="organization" required value={formData.name} onChange={handleChange} className="w-full bg-slate-50 border border-slate-300 rounded-lg px-4 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-imperial" />
            </div>
            <div>
              <label htmlFor="official-email" className="block text-sm font-medium text-slate-700 mb-1">Official Email</label>
              <input id="official-email" type="email" name="email" autoComplete="email" required value={formData.email} onChange={handleChange} className="w-full bg-slate-50 border border-slate-300 rounded-lg px-4 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-imperial" />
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
              <label htmlFor="phone-number" className="block text-sm font-medium text-slate-700 mb-1">Phone Number</label>
              <input id="phone-number" type="text" name="phone" autoComplete="tel" required value={formData.phone} onChange={handleChange} className="w-full bg-slate-50 border border-slate-300 rounded-lg px-4 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-imperial" />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="company-size" className="block text-sm font-medium text-slate-700 mb-1">Company Size</label>
              <select id="company-size" name="company_size" required value={formData.company_size} onChange={handleChange} className="w-full bg-slate-50 border border-slate-300 rounded-lg px-4 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-imperial">
                <option value="1-50">1-50 employees</option>
                <option value="51-200">51-200 employees</option>
                <option value="201-1000">201-1000 employees</option>
                <option value="1000+">1000+ employees</option>
              </select>
            </div>
          </div>
          
          <div className="mt-4">
            <Turnstile ref={turnstileRef} onToken={setTurnstileToken} />
          </div>

          <ConsentFields value={consent} onChange={setConsent} account="company" />

          <button type="submit" disabled={loading || !turnstileToken || !consent.terms || !consent.privacy} className="w-full bg-imperial hover:bg-imperial/90 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-2.5 rounded-lg transition-colors mt-4">
            {loading ? "Registering..." : "Register Company"}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-slate-600">
          Already registered? <Link href="/auth/login" className="text-imperial hover:text-imperial/80 font-medium">Sign in</Link>
        </div>
      </div>
    </div>
  );
}
