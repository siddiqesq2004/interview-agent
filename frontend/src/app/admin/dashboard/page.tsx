"use client";
import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Building2, Users, Briefcase, Trash2, CheckCircle, Activity, TrendingUp, Upload, UserCircle, Search, X } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, Legend } from 'recharts';

interface Analytics {
  total_companies: number;
  pending_companies: number;
  total_students: number;
  total_jobs: number;
  total_applications: number;
  growth_timeline?: { date: string, applications: number, students: number }[];
}

interface JSearchUsage {
  year_month: string;
  request_count: number;
  limit: number;
  last_sync: string | null;
}

interface Company {
  id: number;
  name: string;
  official_email: string;
  status: string;
  profile_pic_url?: string;
}

interface Student {
  id: number;
  name: string;
  email: string;
  college: string;
  profile_pic_url?: string;
  plan_status?: "trial" | "paid" | "expired";
  paid_until?: string | null;
  trial_ends_at?: string;
}

const fmtIST = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" }) : "";

// YYYY-MM-DD for a date `days` from today, India time.
const istDatePlus = (days: number) =>
  new Date(Date.now() + days * 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

function PlanPill({ status, paidUntil, trialEnds }: { status?: string; paidUntil?: string | null; trialEnds?: string }) {
  if (status === "paid") {
    return <span className="inline-block text-xs font-bold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100">Paid · until {fmtIST(paidUntil)}</span>;
  }
  if (status === "trial") {
    return <span className="inline-block text-xs font-bold px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-100">Free trial · ends {fmtIST(trialEnds)}</span>;
  }
  return <span className="inline-block text-xs font-bold px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">Locked · trial ended</span>;
}

interface Job {
  id: number;
  title: string;
  company_name: string;
  location: string;
  source?: string;
}

export default function AdminDashboard() {
  const router = useRouter();
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [activeTab, setActiveTab] = useState<"companies" | "students" | "jobs">("companies");
  const [adminProfile, setAdminProfile] = useState<{email: string, profile_pic_url?: string} | null>(null);
  const [jsearchUsage, setJsearchUsage] = useState<JSearchUsage | null>(null);
  const [uploading, setUploading] = useState(false);
  const [showAddJobModal, setShowAddJobModal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<number>>(new Set());
  const [paidUntil, setPaidUntil] = useState<string>(istDatePlus(30));
  const [planBusy, setPlanBusy] = useState(false);
  const [studentDetails, setStudentDetails] = useState<any>(null);
  const [loadingStudent, setLoadingStudent] = useState(false);
  const [showStudentModal, setShowStudentModal] = useState(false);

  const [companyDetails, setCompanyDetails] = useState<any>(null);
  const [loadingCompany, setLoadingCompany] = useState(false);
  const [showCompanyModal, setShowCompanyModal] = useState(false);

  const handleCompanyClick = async (id: number) => {
    setShowCompanyModal(true);
    setLoadingCompany(true);
    const token = localStorage.getItem("token");
    try {
      const res = await fetch(`/api/v1/admin/companies/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setCompanyDetails(await res.json());
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingCompany(false);
    }
  };

  const handleStudentClick = async (id: number) => {
    setShowStudentModal(true);
    setLoadingStudent(true);
    const token = localStorage.getItem("token");
    try {
      const res = await fetch(`/api/v1/admin/students/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setStudentDetails(await res.json());
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingStudent(false);
    }
  };

  const filteredCompanies = companies.filter(c => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    (c.official_email || "").toLowerCase().includes(searchQuery.toLowerCase())
  );
  
  const filteredStudents = students.filter(s => 
    s.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    s.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (s.college || "").toLowerCase().includes(searchQuery.toLowerCase())
  );
  
  const allFilteredSelected = filteredStudents.length > 0 && filteredStudents.every(s => selectedStudentIds.has(s.id));

  const toggleSelectAllStudents = () => {
    setSelectedStudentIds(prev => {
      const next = new Set(prev);
      if (allFilteredSelected) filteredStudents.forEach(s => next.delete(s.id));
      else filteredStudents.forEach(s => next.add(s.id));
      return next;
    });
  };

  const toggleStudentSelected = (id: number) => {
    setSelectedStudentIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  // Mark students as paid until a date, or take paid access away.
  const updateStudentPlan = async (ids: number[], action: "paid" | "free") => {
    if (ids.length === 0) return;
    if (action === "paid" && !paidUntil) {
      alert("Pick an end date first.");
      return;
    }
    const who = ids.length === 1 ? "this student" : `${ids.length} students`;
    const question = action === "paid"
      ? `Give ${who} full access until ${fmtIST(paidUntil + "T12:00:00+05:30")}?`
      : `Remove paid access for ${who}? They will be locked again (unless still in their free week).`;
    if (!confirm(question)) return;
    setPlanBusy(true);
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`/api/v1/admin/students/plan`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ student_ids: ids, action, paid_until: action === "paid" ? paidUntil : null }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(data.detail || "Could not update the plan.");
        return;
      }
      setSelectedStudentIds(new Set());
      await fetchData(true);
      if (showStudentModal && studentDetails && ids.includes(studentDetails.id)) {
        handleStudentClick(studentDetails.id);
      }
    } catch (e) {
      console.error(e);
      alert("Could not update the plan.");
    } finally {
      setPlanBusy(false);
    }
  };

  const filteredJobs = jobs.filter(j => 
    j.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
    (j.company_name || "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  const [newJobForm, setNewJobForm] = useState({
    title: "", department: "", employment_type: "Full-time",
    work_mode: "Remote", location: "", salary: "",
    description: "", requirements: "", skills: "", benefits: ""
  });

  const fetchData = async (isBackground = false) => {
    const token = localStorage.getItem("token");
    if (!token) {
      if (!isBackground) router.push("/auth/login");
      return;
    }

    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [analyticsRes, companiesRes, studentsRes, jobsRes, meRes, jsearchRes] = await Promise.all([
        fetch(`/api/v1/admin/analytics`, { headers }),
        fetch(`/api/v1/admin/companies`, { headers }),
        fetch(`/api/v1/admin/students`, { headers }),
        fetch(`/api/v1/admin/jobs`, { headers }),
        fetch(`/api/v1/admin/me`, { headers }),
        fetch(`/api/v1/admin/jsearch-usage`, { headers })
      ]);

      if (analyticsRes.ok) setAnalytics(await analyticsRes.json());
      if (companiesRes.ok) setCompanies(await companiesRes.json());
      if (studentsRes.ok) setStudents(await studentsRes.json());
      if (jobsRes.ok) setJobs(await jobsRes.json());
      if (meRes.ok) setAdminProfile(await meRes.json());
      if (jsearchRes.ok) setJsearchUsage(await jsearchRes.json());
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchData();
    // Auto-refresh every 15 seconds in the background
    const interval = setInterval(() => {
      fetchData(true);
    }, 15000);
    return () => clearInterval(interval);
  }, []);

  const handleApproveCompany = async (id: number) => {
    const token = localStorage.getItem("token");
    try {
      const res = await fetch(`/api/v1/admin/companies/${id}/approve`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setCompanies(companies.map(c => c.id === id ? { ...c, status: "APPROVED" } : c));
        fetchData(true); // Background refresh analytics
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handlePicUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    const token = localStorage.getItem("token");
    
    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);
    
    try {
      const res = await fetch("/api/v1/auth/me/profile-picture", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      if (res.ok) {
        const data = await res.json();
        setAdminProfile((prev: any) => ({ ...prev, profile_pic_url: data.url }));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteCompany = async (id: number) => {
    if (!confirm("Are you sure? This will delete the company and ALL its jobs and applications.")) return;
    const token = localStorage.getItem("token");
    try {
      const res = await fetch(`/api/v1/admin/companies/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && !data.error) {
        setCompanies(companies.filter(c => c.id !== id));
        fetchData(true);
      } else {
        alert("Failed to delete Company:\n" + (data.detail || data.error || "Unknown error"));
      }
    } catch (err) {
      console.error(err);
      alert("Network error: " + err);
    }
  };

  const handleDeleteStudent = async (id: number) => {
    if (!confirm("Are you sure? This will delete the student and ALL their applications/resumes.")) return;
    const token = localStorage.getItem("token");
    try {
      const res = await fetch(`/api/v1/admin/students/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && !data.error) {
        setStudents(students.filter(s => s.id !== id));
        fetchData(true);
      } else {
        alert("Failed to delete Student:\n" + (data.detail || data.error || "Unknown error"));
      }
    } catch (err) {
      console.error(err);
      alert("Network error: " + err);
    }
  };

  const handleDeleteJob = async (id: number) => {
    if (!confirm("Are you sure? This will delete the job and ALL applications to it.")) return;
    const token = localStorage.getItem("token");
    try {
      const res = await fetch(`/api/v1/admin/jobs/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && !data.error) {
        setJobs(jobs.filter(j => j.id !== id));
        fetchData(true);
      } else {
        alert("Failed to delete Job:\n" + (data.detail || data.error || "Unknown error"));
      }
    } catch (err) {
      console.error(err);
      alert("Network error: " + err);
    }
  };

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = localStorage.getItem("token");
    try {
      const res = await fetch(`/api/v1/admin/jobs`, {
        method: "POST",
        headers: { 
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(newJobForm)
      });
      if (res.ok) {
        setShowAddJobModal(false);
        fetchData(false);
        setNewJobForm({
          title: "", department: "", employment_type: "Full-time",
          work_mode: "Remote", location: "", salary: "",
          description: "", requirements: "", skills: "", benefits: ""
        });
      } else {
        const data = await res.json();
        alert("Failed to create Job:\n" + (data.detail || data.error || "Unknown error"));
      }
    } catch (err) {
      console.error(err);
      alert("Network error: " + err);
    }
  };

  const handleManualSync = async () => {
    const token = localStorage.getItem("token");
    try {
      const res = await fetch(`/api/v1/admin/jsearch-usage/sync`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        alert("JSearch sync triggered! It will run in the background. Refresh in a minute to see new jobs.");
        fetchData(false);
      } else {
        alert("Failed to trigger sync.");
      }
    } catch (err) {
      console.error(err);
      alert("Network error.");
    }
  };

  if (!analytics) return <div className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center">Loading Data...</div>;

  // Chart Data Processing
  const companyStatusData = [
    { name: 'Approved', value: companies.filter(c => c.status === 'APPROVED').length, color: '#10b981' }, // emerald-500
    { name: 'Pending', value: companies.filter(c => c.status === 'PENDING').length, color: '#f59e0b' },   // amber-500
  ].filter(d => d.value > 0);

  const jobsByCompanyMap: Record<string, number> = {};
  jobs.forEach(job => {
    jobsByCompanyMap[job.company_name] = (jobsByCompanyMap[job.company_name] || 0) + 1;
  });
  const jobsByCompanyData = Object.entries(jobsByCompanyMap)
    .map(([name, count]) => ({ name: name.substring(0, 12) + (name.length > 12 ? '...' : ''), jobs: count }))
    .sort((a, b) => b.jobs - a.jobs)
    .slice(0, 5); // Top 5 companies

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 p-4 md:p-8 font-sans">
      <div className="max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <div>
            <h1 className="text-3xl font-black text-slate-900 flex items-center">
              <Activity className="w-8 h-8 text-imperial mr-3" />
              Imperial Analytics
            </h1>
            <p className="text-slate-500 mt-1 md:ml-11">Real-time live platform insights and administration.</p>
          </div>
          <div className="flex items-center space-x-4 mt-4 md:mt-0">
            <div className="flex items-center text-xs font-semibold text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-100">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse mr-2"></div>
              Live Updating
            </div>
            
            {/* Admin Avatar */}
            <div className="relative group cursor-pointer" onClick={() => fileInputRef.current?.click()}>
              {adminProfile?.profile_pic_url ? (
                <img src={adminProfile.profile_pic_url} alt="Admin" className="w-10 h-10 rounded-full object-cover shadow-sm border border-slate-200" />
              ) : (
                <div className="w-10 h-10 rounded-full bg-imperial text-white flex items-center justify-center font-bold text-sm shadow-sm border border-slate-200">
                  <UserCircle className="w-6 h-6" />
                </div>
              )}
              <div className="absolute inset-0 bg-black/50 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <Upload className="w-4 h-4 text-white" />
              </div>
              <input type="file" accept="image/*" className="hidden" ref={fileInputRef} onChange={handlePicUpload} />
            </div>

            <button 
              onClick={() => { localStorage.removeItem("token"); router.push("/auth/login"); }}
              className="text-sm font-bold bg-slate-100 text-slate-600 hover:bg-slate-200 px-6 py-2.5 rounded-xl transition-all shadow-sm"
            >
              Sign Out
            </button>
          </div>
        </div>
        
        {/* Top Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
          {[
            { label: "Companies", value: analytics.total_companies, icon: Building2 },
            { label: "Pending", value: analytics.pending_companies, color: "text-amber-600", bg: "bg-amber-50", icon: Activity },
            { label: "Candidates", value: analytics.total_students, icon: Users },
            { label: "Total Jobs", value: analytics.total_jobs, icon: Briefcase },
            { label: "Applications", value: analytics.total_applications, icon: TrendingUp },
            { 
              label: "API Quota", 
              value: jsearchUsage ? `${jsearchUsage.request_count}/${jsearchUsage.limit}` : "0/180", 
              color: jsearchUsage && jsearchUsage.request_count >= 150 ? "text-red-600" : "text-purple-600", 
              bg: jsearchUsage && jsearchUsage.request_count >= 150 ? "bg-red-50" : "bg-purple-50", 
              icon: Activity 
            },
          ].map((stat, i) => (
            <div key={i} className={`p-6 rounded-2xl shadow-sm border border-slate-200 transition-all hover:shadow-md ${stat.bg || 'bg-white'}`}>
              <div className="flex items-center justify-between">
                <div className="text-slate-500 text-sm font-bold uppercase tracking-wider">{stat.label}</div>
                <stat.icon className={`w-5 h-5 ${stat.color || 'text-imperial opacity-70'}`} />
              </div>
              <div className="flex items-end justify-between mt-3">
                <div className={`text-4xl font-black ${stat.color || "text-slate-900"}`}>{stat.value}</div>
                {stat.label === "API Quota" && (
                  <button 
                    onClick={handleManualSync}
                    className="text-xs font-bold text-purple-700 bg-purple-100 hover:bg-purple-200 px-3 py-1.5 rounded-lg transition-colors border border-purple-200"
                  >
                    Sync Now
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Analytics Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Main Area Chart */}
          <div className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
            <h3 className="font-bold text-lg text-slate-800 mb-6 flex items-center">
              <TrendingUp className="w-5 h-5 mr-2 text-imperial" />
              Platform Growth (Last 30 Days)
            </h3>
            <div className="h-72 w-full">
              {analytics.growth_timeline && analytics.growth_timeline.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analytics.growth_timeline} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorApps" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563eb" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#2563eb" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="colorStudents" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="date" tick={{fontSize: 12, fill: '#64748b'}} tickLine={false} axisLine={false} />
                    <YAxis tick={{fontSize: 12, fill: '#64748b'}} tickLine={false} axisLine={false} />
                    <RechartsTooltip 
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' }}
                      labelStyle={{ fontWeight: 'bold', color: '#0f172a' }}
                    />
                    <Legend />
                    <Area type="monotone" name="Applications" dataKey="applications" stroke="#2563eb" strokeWidth={3} fillOpacity={1} fill="url(#colorApps)" />
                    <Area type="monotone" name="New Students" dataKey="students" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorStudents)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-400 border-2 border-dashed border-slate-200 rounded-xl">
                  Not enough historical data
                </div>
              )}
            </div>
          </div>

          <div className="space-y-6">
            {/* Pie Chart */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
              <h3 className="font-bold text-lg text-slate-800 mb-2 text-center">Company Status</h3>
              <div className="h-48 w-full">
                {companyStatusData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={companyStatusData} innerRadius={50} outerRadius={70} paddingAngle={5} dataKey="value">
                        {companyStatusData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <RechartsTooltip />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                   <div className="w-full h-full flex items-center justify-center text-slate-400 text-sm">No Companies</div>
                )}
              </div>
              <div className="flex justify-center space-x-4 mt-2">
                {companyStatusData.map(entry => (
                  <div key={entry.name} className="flex items-center text-xs font-medium text-slate-600">
                    <div className="w-3 h-3 rounded-full mr-1.5" style={{ backgroundColor: entry.color }}></div>
                    {entry.name} ({entry.value})
                  </div>
                ))}
              </div>
            </div>

            {/* Bar Chart */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
              <h3 className="font-bold text-lg text-slate-800 mb-2">Top Hiring Companies</h3>
              <div className="h-44 w-full">
                {jobsByCompanyData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={jobsByCompanyData} layout="vertical" margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                      <XAxis type="number" hide />
                      <YAxis dataKey="name" type="category" tick={{fontSize: 11, fill: '#64748b'}} tickLine={false} axisLine={false} />
                      <RechartsTooltip cursor={{fill: '#f8fafc'}} />
                      <Bar dataKey="jobs" name="Open Jobs" fill="#1B3B5C" radius={[0, 4, 4, 0]} barSize={16} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-400 text-sm">No Jobs Posted</div>
                )}
              </div>
            </div>
          </div>

        </div>

        {/* Tab Navigation & Tables */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="flex flex-col md:flex-row justify-between md:items-center px-4 pt-4 border-b border-slate-200 bg-slate-50 gap-4">
            <div className="flex overflow-x-auto hide-scrollbar gap-2">
              <button 
                onClick={() => setActiveTab("companies")}
                className={`flex items-center space-x-2 px-6 py-3 border-b-2 font-bold transition-colors whitespace-nowrap ${activeTab === "companies" ? "border-imperial text-imperial" : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"}`}
              >
                <Building2 className="w-4 h-4" />
                <span>Registered Companies</span>
              </button>
              <button 
                onClick={() => setActiveTab("students")}
                className={`flex items-center space-x-2 px-6 py-3 border-b-2 font-bold transition-colors whitespace-nowrap ${activeTab === "students" ? "border-imperial text-imperial" : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"}`}
              >
                <Users className="w-4 h-4" />
                <span>Student Candidates</span>
              </button>
              <button 
                onClick={() => setActiveTab("jobs")}
                className={`flex items-center space-x-2 px-6 py-3 border-b-2 font-bold transition-colors whitespace-nowrap ${activeTab === "jobs" ? "border-imperial text-imperial" : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"}`}
              >
                <Briefcase className="w-4 h-4" />
                <span>Live Jobs</span>
              </button>
            </div>
            <div className="relative mb-4 md:mb-0">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input 
                type="text" 
                placeholder="Search list..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-4 py-2 border border-slate-300 rounded-lg text-sm w-full md:w-64 focus:outline-none focus:border-imperial focus:ring-1 focus:ring-imperial"
              />
            </div>
          </div>

          <div className="p-0">
            {/* Companies Tab */}
            {activeTab === "companies" && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-white text-slate-400 text-xs uppercase tracking-wider border-b border-slate-100">
                    <tr>
                      <th className="px-6 py-5 font-bold">Company Name</th>
                      <th className="px-6 py-5 font-bold">Email</th>
                      <th className="px-6 py-5 font-bold">Status</th>
                      <th className="px-6 py-5 font-bold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredCompanies.length === 0 && <tr><td colSpan={4} className="text-center py-8 text-slate-500">No companies found</td></tr>}
                    {filteredCompanies.map(company => (
                      <tr key={company.id} onClick={() => handleCompanyClick(company.id)} className="hover:bg-slate-50 transition-colors group cursor-pointer">
                        <td className="px-6 py-4 text-slate-900 font-bold flex items-center">
                          {company.profile_pic_url ? (
                            <img src={company.profile_pic_url} alt={company.name} className="w-8 h-8 rounded-full object-cover mr-3 border border-slate-200" />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-imperial/10 text-imperial flex items-center justify-center font-bold mr-3">
                              {company.name.charAt(0)}
                            </div>
                          )}
                          {company.name}
                        </td>
                        <td className="px-6 py-4 text-slate-500 font-medium">{company.official_email}</td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold border ${
                            company.status === 'APPROVED' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                            company.status === 'PENDING' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                            'bg-red-50 text-red-700 border-red-200'
                          }`}>
                            {company.status === 'APPROVED' && <CheckCircle className="w-3 h-3 mr-1" />}
                            {company.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right space-x-2" onClick={(e) => e.stopPropagation()}>
                          {company.status === 'PENDING' && (
                            <button 
                              onClick={() => handleApproveCompany(company.id)}
                              className="inline-flex items-center space-x-1 text-sm bg-emerald-500 hover:bg-emerald-600 text-white font-bold px-4 py-2 rounded-xl transition-all shadow-sm"
                            >
                              <CheckCircle className="w-4 h-4" />
                              <span>Approve</span>
                            </button>
                          )}
                          <button 
                            onClick={() => handleDeleteCompany(company.id)}
                            className="inline-flex items-center space-x-1 text-sm bg-white hover:bg-red-50 text-red-500 hover:text-red-700 border border-slate-200 hover:border-red-200 font-bold px-4 py-2 rounded-xl transition-all opacity-100 md:opacity-0 group-hover:opacity-100 focus:opacity-100 shadow-sm"
                          >
                            <Trash2 className="w-4 h-4" />
                            <span>Delete</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Students Tab */}
            {activeTab === "students" && (
              <div className="overflow-x-auto">
                <div className="p-4 bg-white border-b border-slate-100 flex flex-wrap items-center gap-3">
                  <span className="text-sm font-bold text-slate-700">
                    {selectedStudentIds.size > 0 ? `${selectedStudentIds.size} selected` : "Select students to change their plan"}
                  </span>
                  <div className="flex items-center gap-2 ml-auto">
                    <label className="text-sm text-slate-500" htmlFor="paid-until">Paid until</label>
                    <input
                      id="paid-until"
                      type="date"
                      min={istDatePlus(0)}
                      value={paidUntil}
                      onChange={e => setPaidUntil(e.target.value)}
                      className="px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-imperial outline-none"
                    />
                    <button
                      disabled={selectedStudentIds.size === 0 || planBusy}
                      onClick={() => updateStudentPlan(Array.from(selectedStudentIds), "paid")}
                      className="text-sm bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Mark as paid
                    </button>
                    <button
                      disabled={selectedStudentIds.size === 0 || planBusy}
                      onClick={() => updateStudentPlan(Array.from(selectedStudentIds), "free")}
                      className="text-sm bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 font-bold px-4 py-2 rounded-xl transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Remove paid
                    </button>
                  </div>
                </div>
                <table className="w-full text-left border-collapse">
                  <thead className="bg-white text-slate-400 text-xs uppercase tracking-wider border-b border-slate-100">
                    <tr>
                      <th className="pl-6 py-5 w-10">
                        <input
                          type="checkbox"
                          aria-label="Select all students"
                          checked={allFilteredSelected}
                          onChange={toggleSelectAllStudents}
                          className="w-4 h-4 accent-imperial cursor-pointer"
                        />
                      </th>
                      <th className="px-6 py-5 font-bold">Student Name</th>
                      <th className="px-6 py-5 font-bold">Email</th>
                      <th className="px-6 py-5 font-bold">College</th>
                      <th className="px-6 py-5 font-bold">Plan</th>
                      <th className="px-6 py-5 font-bold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStudents.length === 0 && <tr><td colSpan={6} className="text-center py-8 text-slate-500">No students found</td></tr>}
                    {filteredStudents.map(student => (
                      <tr key={student.id} onClick={() => handleStudentClick(student.id)} className={`hover:bg-slate-50 transition-colors group cursor-pointer ${selectedStudentIds.has(student.id) ? "bg-blue-50/50" : ""}`}>
                        <td className="pl-6 py-4" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            aria-label={`Select ${student.name}`}
                            checked={selectedStudentIds.has(student.id)}
                            onChange={() => toggleStudentSelected(student.id)}
                            className="w-4 h-4 accent-imperial cursor-pointer"
                          />
                        </td>
                        <td className="px-6 py-4 text-slate-900 font-bold flex items-center">
                          {student.profile_pic_url ? (
                            <img src={student.profile_pic_url} alt={student.name} className="w-8 h-8 rounded-full object-cover mr-3 border border-slate-200" />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-imperial/10 text-imperial flex items-center justify-center font-bold mr-3">
                              {student.name.charAt(0)}
                            </div>
                          )}
                          {student.name}
                        </td>
                        <td className="px-6 py-4 text-slate-500 font-medium">{student.email}</td>
                        <td className="px-6 py-4 text-slate-700">{student.college}</td>
                        <td className="px-6 py-4"><PlanPill status={student.plan_status} paidUntil={student.paid_until} trialEnds={student.trial_ends_at} /></td>
                        <td className="px-6 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                          <button 
                            onClick={() => handleDeleteStudent(student.id)}
                            className="inline-flex items-center space-x-1 text-sm bg-white hover:bg-red-50 text-red-500 hover:text-red-700 border border-slate-200 hover:border-red-200 font-bold px-4 py-2 rounded-xl transition-all opacity-100 md:opacity-0 group-hover:opacity-100 focus:opacity-100 shadow-sm"
                          >
                            <Trash2 className="w-4 h-4" />
                            <span>Delete</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Jobs Tab */}
            {activeTab === "jobs" && (
              <div className="overflow-x-auto">
                <div className="p-4 bg-white border-b border-slate-100 flex justify-end">
                  <button
                    onClick={() => setShowAddJobModal(true)}
                    className="bg-imperial hover:bg-imperial/90 text-white px-4 py-2 rounded-xl text-sm font-bold transition-colors shadow-sm"
                  >
                    + Add Job Manually
                  </button>
                </div>
                <table className="w-full text-left border-collapse">
                  <thead className="bg-white text-slate-400 text-xs uppercase tracking-wider border-b border-slate-100">
                    <tr>
                      <th className="px-6 py-5 font-bold">Job Title</th>
                      <th className="px-6 py-5 font-bold">Company</th>
                      <th className="px-6 py-5 font-bold">Location</th>
                      <th className="px-6 py-5 font-bold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredJobs.length === 0 && <tr><td colSpan={5} className="text-center py-8 text-slate-500">No jobs found</td></tr>}
                    {filteredJobs.map(job => (
                      <tr key={job.id} className="hover:bg-slate-50 transition-colors group">
                        <td className="px-6 py-4 text-slate-900 font-bold">{job.title}</td>
                        <td className="px-6 py-4 text-slate-700 flex items-center">
                           <Building2 className="w-4 h-4 mr-2 text-slate-400" />
                           {job.company_name}
                           {job.source === "JSearch" && <span className="ml-2 text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full font-bold">External</span>}
                        </td>
                        <td className="px-6 py-4 text-slate-500 font-medium">{job.location}</td>
                        <td className="px-6 py-4 text-right">
                          <button 
                            onClick={() => handleDeleteJob(job.id)}
                            className="inline-flex items-center space-x-1 text-sm bg-white hover:bg-red-50 text-red-500 hover:text-red-700 border border-slate-200 hover:border-red-200 font-bold px-4 py-2 rounded-xl transition-all opacity-100 md:opacity-0 group-hover:opacity-100 focus:opacity-100 shadow-sm"
                          >
                            <Trash2 className="w-4 h-4" />
                            <span>Delete</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

      {/* Add Job Modal */}
      {showAddJobModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center sticky top-0 bg-white z-10">
              <h2 className="text-xl font-bold text-slate-800">Add New Job Manually</h2>
              <button onClick={() => setShowAddJobModal(false)} className="text-slate-400 hover:text-slate-600">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <form onSubmit={handleCreateJob} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Job Title</label>
                  <input required type="text" className="w-full px-4 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-imperial focus:border-imperial outline-none transition-all" value={newJobForm.title} onChange={e => setNewJobForm({...newJobForm, title: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Department</label>
                  <input required type="text" className="w-full px-4 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-imperial focus:border-imperial outline-none transition-all" value={newJobForm.department} onChange={e => setNewJobForm({...newJobForm, department: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Employment Type</label>
                  <input required type="text" className="w-full px-4 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-imperial focus:border-imperial outline-none transition-all" value={newJobForm.employment_type} onChange={e => setNewJobForm({...newJobForm, employment_type: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Work Mode</label>
                  <input required type="text" className="w-full px-4 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-imperial focus:border-imperial outline-none transition-all" value={newJobForm.work_mode} onChange={e => setNewJobForm({...newJobForm, work_mode: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Location</label>
                  <input required type="text" className="w-full px-4 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-imperial focus:border-imperial outline-none transition-all" value={newJobForm.location} onChange={e => setNewJobForm({...newJobForm, location: e.target.value})} />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Salary</label>
                  <input required type="text" className="w-full px-4 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-imperial focus:border-imperial outline-none transition-all" value={newJobForm.salary} onChange={e => setNewJobForm({...newJobForm, salary: e.target.value})} />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
                <textarea required rows={3} className="w-full px-4 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-imperial focus:border-imperial outline-none transition-all" value={newJobForm.description} onChange={e => setNewJobForm({...newJobForm, description: e.target.value})} />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Requirements</label>
                <textarea required rows={2} className="w-full px-4 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-imperial focus:border-imperial outline-none transition-all" value={newJobForm.requirements} onChange={e => setNewJobForm({...newJobForm, requirements: e.target.value})} />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Skills (comma separated)</label>
                <input required type="text" className="w-full px-4 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-imperial focus:border-imperial outline-none transition-all" value={newJobForm.skills} onChange={e => setNewJobForm({...newJobForm, skills: e.target.value})} />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Benefits</label>
                <textarea required rows={2} className="w-full px-4 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-imperial focus:border-imperial outline-none transition-all" value={newJobForm.benefits} onChange={e => setNewJobForm({...newJobForm, benefits: e.target.value})} />
              </div>
              
              <div className="pt-4 flex justify-end space-x-3">
                <button type="button" onClick={() => setShowAddJobModal(false)} className="px-5 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-medium transition-colors">
                  Cancel
                </button>
                <button type="submit" className="px-5 py-2 bg-imperial hover:bg-imperial/90 text-white rounded-xl font-bold transition-colors shadow-sm">
                  Publish Job
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Student Details Modal */}
      {showStudentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="sticky top-0 bg-white border-b border-slate-100 px-6 py-4 flex justify-between items-center z-10">
              <h2 className="text-xl font-bold text-slate-800">Candidate Profile</h2>
              <button onClick={() => setShowStudentModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <div className="p-6">
              {loadingStudent ? (
                <div className="text-center py-12 text-slate-500 animate-pulse">Loading profile data...</div>
              ) : studentDetails ? (
                <div className="space-y-6">
                  <div className="flex items-center space-x-4 border-b border-slate-100 pb-6">
                    {studentDetails.profile_pic_url ? (
                      <img src={studentDetails.profile_pic_url} alt={studentDetails.name} className="w-16 h-16 rounded-full object-cover border-2 border-slate-200" />
                    ) : (
                      <div className="w-16 h-16 rounded-full bg-imperial/10 flex items-center justify-center text-imperial font-bold text-2xl">
                        {studentDetails.name.charAt(0)}
                      </div>
                    )}
                    <div>
                      <h3 className="text-2xl font-bold text-slate-900">{studentDetails.name}</h3>
                      <p className="text-slate-500">{studentDetails.email} • {studentDetails.college}</p>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                      <p className="text-sm text-slate-500 font-medium mb-1">Resume Score</p>
                      <p className="text-2xl font-black text-imperial">{studentDetails.resume_score ? studentDetails.resume_score + '%' : 'N/A'}</p>
                    </div>
                    <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                      <p className="text-sm text-slate-500 font-medium mb-1">Total Applications</p>
                      <p className="text-2xl font-black text-imperial">{studentDetails.applications_count}</p>
                    </div>
                  </div>

                  {studentDetails.access && (
                    <div>
                      <h4 className="font-bold text-lg text-slate-800 mb-3">Plan</h4>
                      <div className="rounded-xl p-4 border border-slate-100 bg-slate-50 space-y-4">
                        <PlanPill status={studentDetails.access.status} paidUntil={studentDetails.access.paid_until} trialEnds={studentDetails.access.trial_ends_at} />
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="text-sm text-slate-500" htmlFor="paid-until-one">Paid until</label>
                          <input
                            id="paid-until-one"
                            type="date"
                            min={istDatePlus(0)}
                            value={paidUntil}
                            onChange={e => setPaidUntil(e.target.value)}
                            className="px-3 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-imperial outline-none bg-white"
                          />
                          <button
                            disabled={planBusy}
                            onClick={() => updateStudentPlan([studentDetails.id], "paid")}
                            className="text-sm bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl transition-all disabled:opacity-40"
                          >
                            Mark as paid
                          </button>
                          {studentDetails.access.status === "paid" && (
                            <button
                              disabled={planBusy}
                              onClick={() => updateStudentPlan([studentDetails.id], "free")}
                              className="text-sm bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 font-bold px-4 py-2 rounded-xl transition-all disabled:opacity-40"
                            >
                              Remove paid
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {studentDetails.usage && (
                    <div>
                      <h4 className="font-bold text-lg text-slate-800 mb-3">Limits Left</h4>
                      <div className="grid grid-cols-2 gap-4">
                        {[
                          { label: "Interviews this week", u: studentDetails.usage.interviews },
                          { label: "Resume analyses this month", u: studentDetails.usage.resume_analyses },
                        ].map(({ label, u }) => (
                          <div key={label} className={`rounded-xl p-4 border ${u.remaining === 0 ? "bg-red-50 border-red-100" : "bg-slate-50 border-slate-100"}`}>
                            <p className="text-sm text-slate-500 font-medium mb-1">{label}</p>
                            <p className={`text-2xl font-black ${u.remaining === 0 ? "text-red-600" : "text-imperial"}`}>
                              {u.remaining} of {u.limit} left
                            </p>
                            <p className="text-xs text-slate-500 mt-1">
                              Used {u.used} · resets {new Date(u.resets_at).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short" })}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  <div>
                    <h4 className="font-bold text-lg text-slate-800 mb-3">Interview History</h4>
                    {studentDetails.interviews && studentDetails.interviews.length > 0 ? (
                      <div className="space-y-3">
                        {studentDetails.interviews.map((inv: any) => (
                          <div key={inv.id} className="flex justify-between items-center p-4 border border-slate-200 rounded-xl hover:border-imperial/30 transition-colors">
                            <div>
                              <p className="font-bold text-slate-800">{inv.job_title}</p>
                              <p className="text-sm text-slate-500">{inv.company_name} • {new Date(inv.created_at).toLocaleDateString()}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-2xl font-black text-emerald-600">{inv.overall_score || 0}/100</p>
                              <p className="text-xs text-slate-400 uppercase tracking-wider font-bold">Score</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-slate-500">
                        No interviews completed yet
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-center py-12 text-slate-500">Failed to load student data.</div>
              )}
            </div>
          </div>
        </div>
      )}
      </div>

      {/* Company Details Modal */}
      {showCompanyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="sticky top-0 bg-white border-b border-slate-100 px-6 py-4 flex justify-between items-center z-10">
              <h2 className="text-xl font-bold text-slate-800">Company Profile</h2>
              <button onClick={() => setShowCompanyModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <div className="p-6">
              {loadingCompany ? (
                <div className="text-center py-12 text-slate-500 animate-pulse">Loading profile data...</div>
              ) : companyDetails ? (
                <div className="space-y-6">
                  <div className="flex items-center space-x-4 border-b border-slate-100 pb-6">
                    {companyDetails.profile_pic_url ? (
                      <img src={companyDetails.profile_pic_url} alt={companyDetails.name} className="w-16 h-16 rounded-full object-cover border-2 border-slate-200" />
                    ) : (
                      <div className="w-16 h-16 rounded-full bg-imperial/10 flex items-center justify-center text-imperial font-bold text-2xl">
                        {companyDetails.name.charAt(0)}
                      </div>
                    )}
                    <div>
                      <h3 className="text-2xl font-bold text-slate-900">{companyDetails.name}</h3>
                      <p className="text-slate-500">{companyDetails.email}</p>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-1 gap-4">
                    <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                      <p className="text-sm text-slate-500 font-medium mb-1">Total Jobs Posted</p>
                      <p className="text-2xl font-black text-imperial">{companyDetails.total_jobs}</p>
                    </div>
                  </div>
                  
                  <div>
                    <h4 className="font-bold text-lg text-slate-800 mb-3">Live Jobs</h4>
                    {companyDetails.jobs && companyDetails.jobs.length > 0 ? (
                      <div className="space-y-3">
                        {companyDetails.jobs.map((job: any) => (
                          <div key={job.id} className="flex justify-between items-center p-4 border border-slate-200 rounded-xl hover:border-imperial/30 transition-colors">
                            <div>
                              <p className="font-bold text-slate-800">{job.title}</p>
                              <p className="text-sm text-slate-500">Posted: {new Date(job.created_at).toLocaleDateString()}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-2xl font-black text-emerald-600">{job.applicants}</p>
                              <p className="text-xs text-slate-400 uppercase tracking-wider font-bold">Applicants</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-slate-500">
                        No jobs posted yet
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-center py-12 text-slate-500">Failed to load company data.</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
