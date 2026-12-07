"use client";
import { useEffect, useState } from "react";
import { Briefcase, Users, UserCheck, UserMinus, Clock } from "lucide-react";

interface Analytics {
  jobs_posted: number;
  total_applied: number;
  hired: number;
  rejected: number;
  waitlisted: number;
}

export default function CompanyDashboard() {
  const [analytics, setAnalytics] = useState<Analytics | null>(null);

  const fetchData = async () => {
    const token = localStorage.getItem("token");
    try {
      const res = await fetch(`/api/v1/company/analytics`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setAnalytics(await res.json());
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(() => {
      fetchData();
    }, 15000); // 15s background auto-refresh
    return () => clearInterval(interval);
  }, []);

  if (!analytics) return <div className="text-slate-500 animate-pulse">Loading analytics...</div>;

  const stats = [
    { label: "Jobs Posted", value: analytics.jobs_posted, icon: Briefcase, color: "text-blue-600", bg: "bg-blue-50" },
    { label: "Total Applied", value: analytics.total_applied, icon: Users, color: "text-indigo-600", bg: "bg-indigo-50" },
    { label: "Hired", value: analytics.hired, icon: UserCheck, color: "text-emerald-600", bg: "bg-emerald-50" },
    { label: "Waitlisted", value: analytics.waitlisted, icon: Clock, color: "text-amber-600", bg: "bg-amber-50" },
    { label: "Rejected", value: analytics.rejected, icon: UserMinus, color: "text-red-600", bg: "bg-red-50" },
  ];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Dashboard Overview</h1>
        <p className="text-slate-600 mt-1">Here is a summary of your recruitment pipeline.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {stats.map((stat, i) => (
          <div key={i} className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm flex items-center space-x-4">
            <div className={`p-4 rounded-xl ${stat.bg} ${stat.color}`}>
              <stat.icon className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">{stat.label}</p>
              <h3 className="text-3xl font-bold text-slate-900 mt-1">{stat.value}</h3>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
