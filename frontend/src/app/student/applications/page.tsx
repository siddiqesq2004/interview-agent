"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Briefcase, Building2, MapPin, PlayCircle, Clock, CheckCircle2, XCircle, AlertCircle } from "lucide-react";

interface JobInfo {
  title: string;
  company_name: string;
  location: string;
  employment_type: string;
}

interface Application {
  id: number;
  job_id: number;
  status: string;
  created_at: string;
  job: JobInfo;
}

export default function StudentApplications() {
  const router = useRouter();
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchApps = async () => {
    const token = localStorage.getItem("token");
    if (!token) return;
    try {
      const res = await fetch("/api/v1/students/applications", {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setApplications(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.replace("/auth/login");
      return;
    }
    fetchApps();
    const interval = setInterval(() => {
      if (document.hidden) return; // don't refresh tabs nobody is looking at
      fetchApps();
    }, 60000); // 60s background auto-refresh (light on the server with many students)
    return () => clearInterval(interval);
  }, [router]);

  const handleTakeInterview = async (appId: number) => {
    const token = localStorage.getItem("token");
    try {
      const res = await fetch(`/api/v1/interviews/${appId}/start`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        router.push(`/student/interviews/${data.interview_id}/prep`);
      } else {
        const err = await res.json();
        alert(err.detail || "Failed to start interview");
      }
    } catch (err) {
      console.error(err);
      alert("Error starting interview");
    }
  };

  if (loading) {
    return <div className="animate-pulse text-slate-500 p-8">Loading applications...</div>;
  }

  const getStatusDisplay = (status: string) => {
    switch(status) {
      case "INTERVIEW_COMPLETED":
        return {
          badge: "Interview Completed",
          badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
          message: "Your interview has been submitted. The company can now review your profile and answers.",
          icon: Clock
        };
      case "HIRED":
        return {
          badge: "Selected / Hired",
          badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
          message: "Congratulations! The hiring team has selected you for this role.",
          icon: CheckCircle2
        };
      case "WAITLISTED":
        return {
          badge: "Waitlisted",
          badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
          message: "Your application is currently waitlisted for upcoming hiring batches.",
          icon: AlertCircle
        };
      case "REJECTED":
        return {
          badge: "Application Closed",
          badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
          message: "Thank you for interviewing. The company has moved forward with other candidates.",
          icon: XCircle
        };
      default:
        return {
          badge: "Application Submitted",
          badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
          message: "Please complete your AI technical interview to proceed.",
          icon: Briefcase
        };
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 font-sans">
      <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
        <h2 className="text-2xl font-bold mb-6 flex items-center space-x-2 text-slate-900">
          <Briefcase className="w-6 h-6 text-imperial" />
          <span>My Applications & Status</span>
        </h2>
        
        {applications.length === 0 ? (
          <div className="text-center py-16 border border-dashed border-slate-300 rounded-xl bg-slate-50">
            <p className="text-slate-600">You haven&apos;t applied to any jobs yet.</p>
            <p className="text-sm text-slate-500 mt-2">Go to Find Jobs to apply for open roles.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {applications.map((app) => {
              const statusInfo = getStatusDisplay(app.status);
              const canInterview = app.status === "APPLIED" || app.status === "INTERVIEW_AVAILABLE" || app.status === "UNDER_REVIEW";

              return (
                <div key={app.id} className="border border-slate-200 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between hover:border-imperial/30 transition-all shadow-sm bg-white space-y-4 md:space-y-0">
                  <div className="space-y-2">
                    <h3 className="font-bold text-xl text-slate-900">{app.job.title}</h3>
                    <div className="flex items-center text-sm text-slate-600 space-x-4">
                      <span className="flex items-center"><Building2 className="w-4 h-4 mr-1 text-slate-400" /> {app.job.company_name}</span>
                      <span className="flex items-center"><MapPin className="w-4 h-4 mr-1 text-slate-400" /> {app.job.location}</span>
                    </div>
                    
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <span className={`text-xs font-bold px-3 py-1 rounded-full border ${statusInfo.badgeClass}`}>
                        {statusInfo.badge}
                      </span>
                      <span className="text-xs text-slate-500">
                        {statusInfo.message}
                      </span>
                    </div>
                  </div>
                  
                  <div className="md:pl-6">
                    {canInterview ? (
                      <button 
                        onClick={() => handleTakeInterview(app.id)}
                        className="w-full md:w-auto bg-imperial hover:bg-imperial/90 text-white px-6 py-3 rounded-xl font-bold transition-all shadow-md flex items-center justify-center space-x-2 text-sm"
                      >
                        <PlayCircle className="w-5 h-5" />
                        <span>Start AI Interview</span>
                      </button>
                    ) : (
                      <div className="text-center px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-600">
                        {app.status === "INTERVIEW_COMPLETED" ? "Under Review" : statusInfo.badge}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
