"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Save } from "lucide-react";

export default function NewJobPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    title: "",
    department: "",
    employment_type: "Full-time",
    work_mode: "Remote",
    location: "",
    description: "",
    requirements: ""
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const token = localStorage.getItem("token");
    if (!token) {
      router.replace("/auth/login");
      return;
    }

    try {
      const res = await fetch("/api/v1/company/jobs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify(formData)
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.detail || "Failed to create job");
      }

      // Success
      router.push("/company/jobs");
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("An unknown error occurred");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex items-center space-x-4 border-b border-slate-200 pb-6">
        <Link href="/company/jobs" aria-label="Back to jobs" className="p-2 hover:bg-slate-100 rounded-full transition-colors">
          <ArrowLeft className="w-6 h-6 text-slate-500" />
        </Link>
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Post a New Job</h1>
          <p className="text-slate-600 mt-1">Create a new job listing to start receiving applications.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm space-y-6">
        {error && (
          <div className="bg-red-50 text-red-600 p-4 rounded-xl text-sm font-medium border border-red-100">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label htmlFor="job-title" className="text-sm font-medium text-slate-700">Job Title</label>
            <input id="job-title" 
              required
              name="title"
              value={formData.title}
              onChange={handleChange}
              placeholder="e.g. Senior Frontend Developer"
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-imperial focus:border-transparent transition-all"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="department" className="text-sm font-medium text-slate-700">Department</label>
            <input id="department" 
              required
              name="department"
              value={formData.department}
              onChange={handleChange}
              placeholder="e.g. Engineering"
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-imperial focus:border-transparent transition-all"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="employment-type" className="text-sm font-medium text-slate-700">Employment Type</label>
            <select id="employment-type" 
              name="employment_type"
              value={formData.employment_type}
              onChange={handleChange}
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-imperial focus:border-transparent transition-all bg-white"
            >
              <option value="Full-time">Full-time</option>
              <option value="Part-time">Part-time</option>
              <option value="Contract">Contract</option>
              <option value="Internship">Internship</option>
            </select>
          </div>

          <div className="space-y-2">
            <label htmlFor="work-mode" className="text-sm font-medium text-slate-700">Work Mode</label>
            <select id="work-mode" 
              name="work_mode"
              value={formData.work_mode}
              onChange={handleChange}
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-imperial focus:border-transparent transition-all bg-white"
            >
              <option value="Remote">Remote</option>
              <option value="Hybrid">Hybrid</option>
              <option value="On-site">On-site</option>
            </select>
          </div>

          <div className="space-y-2 md:col-span-2">
            <label htmlFor="location" className="text-sm font-medium text-slate-700">Location</label>
            <input id="location" 
              required
              name="location"
              value={formData.location}
              onChange={handleChange}
              placeholder="e.g. New York, NY (or 'Worldwide' for Remote)"
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-imperial focus:border-transparent transition-all"
            />
          </div>

          <div className="space-y-2 md:col-span-2">
            <label htmlFor="job-description" className="text-sm font-medium text-slate-700">Job Description</label>
            <textarea id="job-description" 
              required
              name="description"
              value={formData.description}
              onChange={handleChange}
              rows={4}
              placeholder="Describe the role and responsibilities..."
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-imperial focus:border-transparent transition-all resize-none"
            />
          </div>

          <div className="space-y-2 md:col-span-2">
            <label htmlFor="requirements-skills" className="text-sm font-medium text-slate-700">Requirements & Skills</label>
            <textarea id="requirements-skills" 
              required
              name="requirements"
              value={formData.requirements}
              onChange={handleChange}
              rows={4}
              placeholder="List the required skills, education, and experience..."
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-imperial focus:border-transparent transition-all resize-none"
            />
          </div>
        </div>

        <div className="pt-6 border-t border-slate-100 flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="bg-imperial hover:bg-imperial/90 disabled:opacity-50 text-white px-8 py-3 rounded-xl font-medium transition-colors shadow-sm flex items-center space-x-2"
          >
            {loading ? (
              <span className="flex items-center space-x-2">
                <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                <span>Publishing...</span>
              </span>
            ) : (
              <>
                <Save className="w-5 h-5" />
                <span>Publish Job</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
