"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Briefcase, MapPin, Users } from "lucide-react";

interface Job {
  id: number;
  title: string;
  department: string;
  location: string;
  is_active: boolean;
  vacancies: number;
}

export default function CompanyJobsPage() {
  const router = useRouter();
  const [jobs, setJobs] = useState<Job[]>([]);

  const fetchJobs = async () => {
    const token = localStorage.getItem("token");
    if (!token) return;
    try {
      const res = await fetch(`/api/v1/company/jobs`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) setJobs(await res.json());
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.replace("/auth/login");
      return;
    }
    fetchJobs();
    const interval = setInterval(() => {
      fetchJobs();
    }, 15000); // 15s background auto-refresh
    return () => clearInterval(interval);
  }, [router]);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex justify-between items-center border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Your Active Jobs</h1>
          <p className="text-slate-600 mt-1">Manage your job postings and applicant pipelines.</p>
        </div>
        <Link 
          href="/company/jobs/new" 
          className="bg-imperial hover:bg-imperial/90 text-white px-5 py-2.5 rounded-xl font-medium transition-colors shadow-sm flex items-center space-x-2"
        >
          <Briefcase className="w-5 h-5" />
          <span>Post New Job</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {jobs.map(job => (
          <div key={job.id} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm hover:shadow-md transition-all group flex flex-col">
            <div className="flex justify-between items-start mb-4">
              <h3 className="font-bold text-xl text-slate-900 group-hover:text-imperial transition-colors">{job.title}</h3>
              <span className="bg-blue-50 text-blue-700 border border-blue-200 text-xs px-3 py-1 rounded-full font-medium">{job.department}</span>
            </div>
            
            <div className="space-y-3 mt-auto mb-6">
              <div className="flex items-center text-sm text-slate-600">
                <MapPin className="w-4 h-4 mr-2 text-slate-400" />
                <span>{job.location}</span>
              </div>
              <div className="flex items-center text-sm text-slate-600">
                <Users className="w-4 h-4 mr-2 text-slate-400" />
                <span>{job.vacancies} Vacancies</span>
              </div>
            </div>
            
            <div className="pt-4 border-t border-slate-100 flex justify-between items-center">
              <span className={`text-xs font-medium px-2 py-1 rounded-md ${job.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                {job.is_active ? 'Active' : 'Closed'}
              </span>
              <Link 
                href={`/company/jobs/${job.id}/applications`} 
                className="text-sm font-semibold text-imperial hover:text-imperial/80 transition-colors"
              >
                View Pipeline &rarr;
              </Link>
            </div>
          </div>
        ))}
        {jobs.length === 0 && (
          <div className="col-span-full bg-slate-50 border border-dashed border-slate-300 rounded-2xl p-12 text-center">
            <div className="w-16 h-16 bg-white border border-slate-200 rounded-full flex items-center justify-center mx-auto mb-4">
              <Briefcase className="w-8 h-8 text-slate-400" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-1">No jobs posted yet</h3>
            <p className="text-slate-500 mb-6">Create your first job posting to start receiving applications.</p>
            <Link 
              href="/company/jobs/new" 
              className="bg-white border border-slate-200 hover:border-imperial hover:text-imperial text-slate-700 px-5 py-2.5 rounded-xl font-medium transition-colors shadow-sm inline-flex items-center space-x-2"
            >
              <span>Post a Job</span>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
