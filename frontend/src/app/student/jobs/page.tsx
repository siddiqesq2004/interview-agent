"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, MapPin, Briefcase, IndianRupee, Clock, Building2, CheckCircle2, X } from "lucide-react";

interface Job {
  id: number;
  title: string;
  company_name: string;
  location: string;
  employment_type: string;
  work_mode: string;
  salary: string;
  description: string;
  requirements: string;
  skills: string;
  application_status: string | null;
  created_at: string;
  source?: string;
  external_link?: string;
  match_score?: number;
}

export default function StudentJobsPage() {
  const router = useRouter();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [applying, setApplying] = useState(false);

  const fetchJobs = async () => {
    const token = localStorage.getItem("token");
    if (!token) return;
    try {
      const res = await fetch("/api/v1/students/jobs", {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setJobs(data);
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
    fetchJobs();
    const interval = setInterval(() => {
      if (document.hidden) return; // don't refresh tabs nobody is looking at
      fetchJobs();
    }, 60000); // 60s background auto-refresh (light on the server with many students)
    return () => clearInterval(interval);
  }, [router]);

  const handleApply = async (jobId: number, isMock: boolean = false) => {
    const token = localStorage.getItem("token");
    setApplying(true);
    try {
      const resumeRes = await fetch("/api/v1/students/resumes/latest", {
        headers: { Authorization: `Bearer ${token}` }
      });
      let resumeId = null;
      if (resumeRes.ok) {
        resumeId = (await resumeRes.json()).id;
      }

      if (!resumeId) {
        alert("Please upload a resume on your dashboard first before applying.");
        setApplying(false);
        return;
      }

      const applyRes = await fetch(`/api/v1/students/jobs/${jobId}/apply`, {
        method: "POST",
        headers: { 
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ resume_id: resumeId, is_mock: isMock })
      });

      let appId = null;
      if (applyRes.ok) {
        const applyData = await applyRes.json();
        appId = applyData.id;
      } else {
        const errData = await applyRes.json();
        if (errData.detail === "Already applied to this job") {
          const appsRes = await fetch("/api/v1/students/applications", {
            headers: { Authorization: `Bearer ${token}` }
          });
          let existing = null;
          if (appsRes.ok) {
            const apps = await appsRes.json();
            existing = apps.find((a: any) => a.job_id === jobId);
          }
          if (!existing) {
            const mockRes = await fetch("/api/v1/students/mock-interviews", {
              headers: { Authorization: `Bearer ${token}` }
            });
            if (mockRes.ok) {
              const mocks = await mockRes.json();
              existing = mocks.find((a: any) => a.job_id === jobId);
            }
          }
          if (existing) appId = existing.id;
        } else {
          alert(errData.detail || "Failed to apply");
          setApplying(false);
          return;
        }
      }

      if (!appId) {
        alert("Failed to find application record.");
        setApplying(false);
        return;
      }

      // Start Interview
      const intRes = await fetch(`/api/v1/interviews/${appId}/start${isMock ? '?restart=true' : ''}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (intRes.ok) {
        const intData = await intRes.json();
        router.push(`/student/interviews/${intData.interview_id}/prep`);
      } else {
        const err = await intRes.json();
        alert(err.detail || "Failed to start interview");
      }
    } catch (err) {
      console.error(err);
      alert("Error processing application");
    } finally {
      setApplying(false);
    }
  };

  const filteredJobs = jobs.filter(job => 
    (job.title?.toLowerCase() || "").includes(searchTerm.toLowerCase()) || 
    (job.company_name?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
    (job.skills?.toLowerCase() || "").includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return <div className="animate-pulse text-slate-500">Loading jobs...</div>;
  }

  return (
    <div className="h-full flex flex-col space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-12">
      <div className="flex flex-col md:flex-row md:justify-between md:items-center space-y-4 md:space-y-0">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Find Jobs</h1>
          <p className="text-slate-600 mt-1">Discover opportunities that match your skills.</p>
        </div>
        
        <div className="relative w-full md:w-80">
          <input
            aria-label="Search jobs"
            type="text" 
            placeholder="Search jobs, skills, companies..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-imperial/50 transition-all"
          />
          <Search className="w-5 h-5 text-slate-400 absolute left-3 top-3.5" />
        </div>
      </div>

      {jobs.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
          <Briefcase className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-slate-800">No Jobs Available</h2>
          <p className="text-slate-500 mt-2">Companies haven't posted any jobs yet. Check back later!</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {filteredJobs.map(job => (
              <div 
                key={job.id}
                onClick={() => setSelectedJob(job)}
                className="bg-white border border-slate-200 rounded-2xl p-6 hover:border-imperial/40 hover:shadow-lg transition-all cursor-pointer flex flex-col justify-between group"
              >
                <div>
                  <div className="flex justify-between items-start mb-3">
                    <div className="pr-4">
                      <h3 className="font-bold text-lg text-slate-900 group-hover:text-imperial transition-colors">{job.title}</h3>
                      <p className="text-slate-600 text-sm mt-1 flex items-center">
                        <Building2 className="w-3.5 h-3.5 mr-1" /> {job.company_name}
                      </p>
                    </div>
                    {job.match_score !== undefined && (
                      <span className="bg-emerald-100 text-emerald-700 text-xs px-2.5 py-1 rounded-full font-bold whitespace-nowrap">
                        {job.match_score}% Match
                      </span>
                    )}
                  </div>
                  
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-4">
                    <span className="flex items-center bg-slate-50 px-2 py-1 rounded-md"><MapPin className="w-3.5 h-3.5 mr-1"/> {job.location}</span>
                    <span className="flex items-center bg-slate-50 px-2 py-1 rounded-md"><Briefcase className="w-3.5 h-3.5 mr-1"/> {job.employment_type}</span>
                  </div>
                </div>
                
                <div className="mt-6 pt-4 border-t border-slate-100 flex justify-between items-center">
                  <span className="text-xs font-semibold text-slate-400">
                    {job.source === 'JSearch' ? 'External Job' : 'Internal Job'}
                  </span>
                  {job.application_status ? (
                    <span className="inline-flex items-center text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1.5 rounded-lg">
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Applied
                    </span>
                  ) : (
                    <span className="text-imperial text-sm font-bold opacity-0 group-hover:opacity-100 transition-opacity">View Details &rarr;</span>
                  )}
                </div>
              </div>
            ))}
          </div>
          
          {filteredJobs.length === 0 && (
            <div className="text-center py-12 text-slate-500">
              No jobs found matching your search.
            </div>
          )}
        </>
      )}

      {/* Glassmorphic Job Details Modal */}
      {selectedJob && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
          <div 
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity" 
            onClick={() => setSelectedJob(null)}
          ></div>
          
          <div className="relative w-full max-w-4xl max-h-[90vh] bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-6 md:p-8 border-b border-slate-100 bg-slate-50/50 flex justify-between items-start shrink-0">
              <div className="pr-12">
                <div className="flex items-center space-x-3 mb-2">
                  <h2 className="text-2xl md:text-3xl font-black text-slate-900 leading-tight">{selectedJob.title}</h2>
                  {selectedJob.match_score !== undefined && (
                    <span className="bg-emerald-100 text-emerald-700 text-sm px-3 py-1 rounded-full font-bold whitespace-nowrap">
                      {selectedJob.match_score}% Match
                    </span>
                  )}
                </div>
                <p className="text-lg text-slate-600 font-medium flex items-center">
                  <Building2 className="w-5 h-5 mr-2 text-slate-400" />
                  {selectedJob.company_name}
                </p>
                
                <div className="flex flex-wrap gap-3 mt-4">
                  <span className="bg-white border border-slate-200 text-slate-700 px-3 py-1.5 rounded-lg text-sm font-medium flex items-center shadow-sm">
                    <MapPin className="w-4 h-4 mr-2 text-imperial" /> {selectedJob.location} ({selectedJob.work_mode})
                  </span>
                  <span className="bg-white border border-slate-200 text-slate-700 px-3 py-1.5 rounded-lg text-sm font-medium flex items-center shadow-sm">
                    <Briefcase className="w-4 h-4 mr-2 text-imperial" /> {selectedJob.employment_type}
                  </span>
                  <span className="bg-white border border-slate-200 text-slate-700 px-3 py-1.5 rounded-lg text-sm font-medium flex items-center shadow-sm">
                    <IndianRupee className="w-4 h-4 mr-2 text-imperial" /> {selectedJob.salary || "Not Disclosed"}
                  </span>
                </div>
              </div>
              
              <button 
                onClick={() => setSelectedJob(null)}
                className="absolute top-6 right-6 p-2 bg-white rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors shadow-sm border border-slate-200"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 md:p-8 overflow-y-auto flex-1 space-y-8 bg-white">
              <div>
                <h3 className="text-xl font-bold text-slate-900 mb-4 flex items-center">
                  <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center mr-3">📝</span>
                  Job Description
                </h3>
                <div className="text-slate-600 whitespace-pre-wrap leading-relaxed text-base">
                  {selectedJob.description}
                </div>
              </div>
              
              <div>
                <h3 className="text-xl font-bold text-slate-900 mb-4 flex items-center">
                  <span className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center mr-3">🎯</span>
                  Requirements & Qualifications
                </h3>
                <div className="text-slate-600 whitespace-pre-wrap leading-relaxed bg-slate-50 p-6 rounded-2xl border border-slate-100 text-base">
                  {selectedJob.requirements}
                </div>
              </div>

              {selectedJob.skills && (
                <div>
                  <h3 className="text-xl font-bold text-slate-900 mb-4 flex items-center">
                    <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center mr-3">⚡</span>
                    Required Skills
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {selectedJob.skills.split(",").map((skill, i) => (
                      <span key={i} className="bg-white border border-slate-200 text-slate-700 px-4 py-2 rounded-xl text-sm font-bold shadow-sm">
                        {skill.trim()}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
            
            {/* Modal Footer / Actions */}
            <div className="p-6 border-t border-slate-100 bg-slate-50 shrink-0 flex justify-end items-center">
              {selectedJob.application_status ? (
                <button disabled className="bg-emerald-100 text-emerald-700 px-8 py-3.5 rounded-xl font-bold flex items-center cursor-not-allowed text-lg">
                  <CheckCircle2 className="w-6 h-6 mr-2" /> Applied
                </button>
              ) : selectedJob.source === 'JSearch' ? (
                <div className="flex space-x-4 w-full md:w-auto">
                  <button 
                    onClick={() => window.open(selectedJob.external_link, '_blank')}
                    className="flex-1 md:flex-none bg-white border-2 border-slate-200 hover:border-slate-300 text-slate-700 px-8 py-3.5 rounded-xl font-bold transition-all shadow-sm text-center"
                  >
                    Apply Externally
                  </button>
                  <button 
                    onClick={() => handleApply(selectedJob.id, true)}
                    disabled={applying}
                    className="flex-1 md:flex-none bg-purple-600 hover:bg-purple-700 text-white px-8 py-3.5 rounded-xl font-bold transition-all shadow-lg hover:shadow-purple-500/30 disabled:opacity-50 text-center"
                  >
                    {applying ? "Loading..." : "Practice Mock Interview"}
                  </button>
                </div>
              ) : (
                <button 
                  onClick={() => handleApply(selectedJob.id, selectedJob.source === 'Mock Interview')}
                  disabled={applying}
                  className="w-full md:w-auto bg-imperial hover:bg-imperial/90 text-white px-10 py-3.5 rounded-xl font-bold transition-all shadow-lg hover:shadow-imperial/30 disabled:opacity-50 text-center text-lg"
                >
                  {applying ? "Applying..." : "Apply with AI"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
