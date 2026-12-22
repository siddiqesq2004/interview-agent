"use client";
import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { UploadCloud, FileText, CheckCircle2, AlertCircle, Target } from "lucide-react";
import { PlanAccess, LockedCard, isLocked } from "@/components/PlanLock";

interface Job {
  id: number;
  title: string;
  company_name: string;
  location: string;
  match_score?: number;
  source?: string;
  external_link?: string;
}

interface Student {
  id: number;
  name: string;
  college: string;
  degree: string;
  profile_pic_url?: string | null;
  access?: PlanAccess;
}

interface ResumeAnalysis {
  overall_score: number;
  skills_score: number;
  experience_score: number;
  strengths: string[];
  weaknesses: string[];
  improvement_suggestions: string[];
}

interface LatestResume {
  id: number;
  overall_score: number;
  analysis: ResumeAnalysis | null;
}

interface InterviewRecord {
  id: number;
  job_title: string;
  company_name: string;
  status: string;
  overall_score: number | null;
  fluency_score: number | null;
  technical_score: number | null;
  problem_solving_score: number | null;
  conceptual_score: number | null;
  created_at: string;
  speech_and_fluency_improvements: string[];
  strengths: string[];
  weaknesses: string[];
}

interface Gamification {
  current_streak: number;
  highest_streak: number;
  total_points: number;
}

interface LeaderboardEntry {
  rank: number;
  name: string;
  current_streak: number;
  total_points: number;
  is_me: boolean;
}

interface UsageLimit {
  used: number;
  limit: number;
  remaining: number;
  resets_at: string;
}

interface Usage {
  interviews: UsageLimit;
  resume_analyses: UsageLimit;
}

const formatResetDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short" });

interface DailyPlan {
  focus_area: string;
  reason: string;
  action_items: string[];
}

export default function StudentDashboard() {
  const router = useRouter();
  const [student, setStudent] = useState<Student | null>(null);
  const jobsLocked = isLocked(student?.access, "jobs");
  const mockLocked = isLocked(student?.access, "mock_interviews");
  const [recommendedJobs, setRecommendedJobs] = useState<Job[]>([]);
  const [latestResume, setLatestResume] = useState<LatestResume | null>(null);
  const [interviews, setInterviews] = useState<InterviewRecord[]>([]);
  
  // Gamification & Daily Prep States
  const [gamification, setGamification] = useState<Gamification | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [dailyPlan, setDailyPlan] = useState<DailyPlan | null>(null);
  const [notes, setNotes] = useState<any[]>([]);
  const [newNote, setNewNote] = useState("");
  const [isRecordingActivity, setIsRecordingActivity] = useState(false);

  const [isDragging, setIsDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [uploadStatus, setUploadStatus] = useState<"idle" | "uploading" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [applyingJobId, setApplyingJobId] = useState<number | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);

  const fetchUsage = async () => {
    const token = localStorage.getItem("token");
    if (!token) return;
    try {
      const res = await fetch("/api/v1/students/usage", { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) setUsage(await res.json());
    } catch (err) {
      console.error(err);
    }
  };

  const fetchDashboardData = async () => {
    const token = localStorage.getItem("token");
    if (!token) return;
    
    // First, record activity (this updates streak and returns points)
    if (!isRecordingActivity) {
      setIsRecordingActivity(true);
      try {
        const actRes = await fetch("/api/v1/gamification/record-activity", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` }
        });
        if (actRes.ok) {
          const actData = await actRes.json();
          setGamification({
            current_streak: actData.current_streak,
            highest_streak: actData.highest_streak,
            total_points: actData.total_points
          });
        }
      } catch (e) {
        console.error(e);
      }
    }

    try {
      const todayDate = new Date().toISOString().split('T')[0];
      const cachedPlanStr = localStorage.getItem("daily_plan");
      const cachedPlanDate = localStorage.getItem("daily_plan_date");
      let cachedPlan = null;
      if (cachedPlanStr && cachedPlanDate === todayDate) {
        try { cachedPlan = JSON.parse(cachedPlanStr); } catch(e) {}
      }

      const requests = [
        fetch("/api/v1/students/me", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/v1/students/recommended-jobs", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/v1/students/resumes/latest", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/v1/students/interviews", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/v1/gamification/leaderboard", { headers: { Authorization: `Bearer ${token}` } }),
        fetch("/api/v1/prep/notes", { headers: { Authorization: `Bearer ${token}` } })
      ];

      if (!cachedPlan) {
        requests.push(fetch("/api/v1/prep/daily-plan", { headers: { Authorization: `Bearer ${token}` } }));
      }

      const responses = await Promise.all(requests);

      if (responses[0].ok) setStudent(await responses[0].json());
      if (responses[1].ok) setRecommendedJobs(await responses[1].json());
      if (responses[2].ok) setLatestResume(await responses[2].json());
      if (responses[3].ok) setInterviews(await responses[3].json());
      if (responses[4].ok) setLeaderboard(await responses[4].json());
      if (responses[5].ok) setNotes(await responses[5].json());

      if (cachedPlan) {
        setDailyPlan(cachedPlan);
      } else if (responses.length > 6 && responses[6].ok) {
        const plan = await responses[6].json();
        setDailyPlan(plan);
        localStorage.setItem("daily_plan", JSON.stringify(plan));
        localStorage.setItem("daily_plan_date", todayDate);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim()) return;
    
    const token = localStorage.getItem("token");
    try {
      const res = await fetch("/api/v1/prep/notes", {
        method: "POST",
        headers: { 
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ content: newNote })
      });
      if (res.ok) {
        const note = await res.json();
        setNotes([note, ...notes]);
        setNewNote("");
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteNote = async (id: number) => {
    const token = localStorage.getItem("token");
    try {
      const res = await fetch(`/api/v1/prep/notes/${id}`, {
        method: "DELETE",
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        setNotes(notes.filter(n => n.id !== id));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleApplyAndInterview = async (jobId: number, isMock: boolean) => {
    const token = localStorage.getItem("token");
    setApplyingJobId(jobId);
    try {
      let currentResumeId = latestResume?.id;
      if (!currentResumeId) {
        const resumeRes = await fetch("/api/v1/students/resumes/latest", {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (resumeRes.ok) {
          const resData = await resumeRes.json();
          currentResumeId = resData.id;
        }
      }

      if (!currentResumeId) {
        alert("Please upload a resume first to analyze your profile.");
        setApplyingJobId(null);
        return;
      }

      // Apply
      const applyRes = await fetch(`/api/v1/students/jobs/${jobId}/apply`, {
        method: "POST",
        headers: { "Authorization": `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ resume_id: currentResumeId })
      });
      
      let appId = null;
      if (applyRes.ok) {
        const applyData = await applyRes.json();
        appId = applyData.id;
      } else {
        const err = await applyRes.json();
        if (err.detail === "Already applied to this job") {
          // Fetch applications to find the existing appId
          const appsRes = await fetch("/api/v1/students/applications", {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (appsRes.ok) {
            const apps = await appsRes.json();
            const existing = apps.find((a: any) => a.job_id === jobId);
            if (existing) appId = existing.id;
          }
        } else {
          alert(err.detail || "Failed to apply");
          setApplyingJobId(null);
          return;
        }
      }

      if (!appId) {
        alert("Failed to find application record.");
        setApplyingJobId(null);
        return;
      }

      // Start Interview
      const intRes = await fetch(`/api/v1/interviews/${appId}/start`, {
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
      alert("Error starting interview process.");
    } finally {
      setApplyingJobId(null);
    }
  };

  const handleResumeMockInterview = async () => {
    const token = localStorage.getItem("token");
    setApplyingJobId(-1); // Use -1 to indicate resume mock loading
    try {
      const res = await fetch(`/api/v1/interviews/resume-mock/start`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        router.push(`/student/interviews/${data.interview_id}/prep`);
      } else {
        const err = await res.json();
        alert(err.detail || "Failed to start resume mock interview");
      }
    } catch (err) {
      console.error(err);
      alert("Error starting interview process.");
    } finally {
      setApplyingJobId(null);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.replace("/auth/login");
      return;
    }
    fetchDashboardData();
    fetchUsage();
    const interval = setInterval(() => {
      if (document.hidden) return; // don't refresh tabs nobody is looking at
      fetchDashboardData();
      fetchUsage();
    }, 60000); // 60s background auto-refresh (light on the server with many students)
    return () => clearInterval(interval);
  }, [router]);

  const [loadingProgress, setLoadingProgress] = useState(0);

  // Polling and simulated progress logic
  useEffect(() => {
    if (uploadStatus === "success") {
      setLoadingProgress(10); // Start at 10%
      
      // Simulate progress bar moving up to 90%
      const progressInterval = setInterval(() => {
        setLoadingProgress(prev => {
          if (prev >= 90) return 90;
          return prev + Math.floor(Math.random() * 5) + 1; // Increment by 1-5%
        });
      }, 800);

      const pollingInterval = setInterval(async () => {
        const token = localStorage.getItem("token");
        const resumeRes = await fetch("/api/v1/students/resumes/latest", { headers: { Authorization: `Bearer ${token}` } });
        if (resumeRes.ok) {
          const data = await resumeRes.json();
          if (data.overall_score > 0) {
            setLoadingProgress(100);
            setLatestResume(data);
            setUploadStatus("idle");
            clearInterval(pollingInterval);
            clearInterval(progressInterval);
          } else if (data.analysis && data.analysis.error) {
            setErrorMessage(data.analysis.error);
            setUploadStatus("error");
            clearInterval(pollingInterval);
            clearInterval(progressInterval);
          }
        }
      }, 2000);

      // Stop spinning after 3 minutes. The analysis keeps running on the server
      // (it can take longer when many students upload at once) and the score
      // appears on the next dashboard refresh, so the student must not re-upload
      // (that would use another of their monthly analyses).
      const timeoutId = setTimeout(() => {
        setErrorMessage("Your resume is still being analyzed because many students are uploading right now. Your score will appear on this page in a few minutes. There is no need to upload it again.");
        setUploadStatus("error");
        clearInterval(pollingInterval);
        clearInterval(progressInterval);
      }, 180000);

      return () => {
        clearInterval(pollingInterval);
        clearInterval(progressInterval);
        clearTimeout(timeoutId);
      };
    }
  }, [uploadStatus]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      await handleUpload(e.target.files[0]);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      await handleUpload(e.dataTransfer.files[0]);
    }
  };

  const handleUpload = async (selectedFile: File) => {
    if (selectedFile.type !== "application/pdf") {
      setUploadStatus("error");
      setErrorMessage("Only PDF files are supported (Max 5MB).");
      return;
    }
    
    setFile(selectedFile);
    setUploadStatus("uploading");
    
    const formData = new FormData();
    formData.append("file", selectedFile);
    
    try {
      const token = localStorage.getItem("token");
      const res = await fetch("/api/v1/students/resumes/upload", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.detail || "Upload failed");
      }
      
      // Enter polling state
      setUploadStatus("success");
      
    } catch (error: unknown) {
      setUploadStatus("error");
      setErrorMessage(error instanceof Error ? error.message : "Unknown error occurred");
    }
  };

  if (!student) {
    return <div className="animate-pulse text-slate-500">Loading dashboard...</div>;
  }

  // Profile completion from real data: name, college, profile photo, resume (25% each)
  const profileChecks = [
    { label: "name", done: !!student.name?.trim() },
    { label: "college", done: !!student.college?.trim() },
    { label: "profile photo", done: !!student.profile_pic_url },
    { label: "resume", done: !!latestResume },
  ];
  const profilePercent = Math.round((profileChecks.filter(c => c.done).length / profileChecks.length) * 100);
  const profileMissing = profileChecks.filter(c => !c.done).map(c => c.label);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Welcome, {student.name}</h1>
          <p className="text-slate-600 mt-1">Ready to find your next opportunity?</p>
        </div>
        
        {gamification && (
          <div className="flex space-x-4 animate-in fade-in zoom-in duration-500 delay-100">
             <div className="bg-orange-50 border border-orange-100 px-4 py-2 rounded-xl flex items-center shadow-sm">
                <span className="text-xl mr-2">🔥</span>
                <div>
                  <p className="text-xs font-bold text-orange-700 uppercase tracking-wider">Streak</p>
                  <p className="text-lg font-black text-slate-900">{gamification.current_streak} Days</p>
                </div>
             </div>
             <div className="bg-indigo-50 border border-indigo-100 px-4 py-2 rounded-xl flex items-center shadow-sm">
                <span className="text-xl mr-2">⭐</span>
                <div>
                  <p className="text-xs font-bold text-indigo-600 uppercase tracking-wider">Points</p>
                  <p className="text-lg font-black text-slate-900">{gamification.total_points}</p>
                </div>
             </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Main Content Area */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Resume AI Analysis */}
          <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm relative overflow-hidden">
            <div className="flex justify-between items-center mb-6 relative z-10">
              <h2 className="text-xl font-bold flex items-center space-x-2 text-slate-800">
                <FileText className="w-6 h-6 text-imperial" />
                <span>Resume AI Analysis</span>
              </h2>
              {latestResume && latestResume.overall_score > 0 && uploadStatus === "idle" && (
                <div className="flex space-x-3">
                  <button 
                    onClick={handleResumeMockInterview}
                    disabled={applyingJobId === -1 || mockLocked}
                    title={mockLocked ? "Mock interviews are part of the paid plan" : undefined}
                    className="text-sm font-medium bg-imperial text-white px-4 py-2 rounded-lg hover:bg-blue-800 transition-all flex items-center shadow-sm disabled:opacity-50"
                  >
                    {applyingJobId === -1 ? (
                      <span className="flex items-center"><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div> Starting...</span>
                    ) : (
                      mockLocked ? "AI Interview (Paid plan)" : "Practice AI Interview (Resume Only)"
                    )}
                  </button>
                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    className="text-sm font-medium text-imperial bg-imperial/10 px-4 py-2 rounded-lg hover:bg-imperial/20 transition-colors"
                  >
                    Upload New
                  </button>
                </div>
              )}
            </div>
            
            {/* AI SCORECARD */}
            {latestResume && latestResume.overall_score > 0 && uploadStatus === "idle" ? (
              <div className="space-y-6 animate-in fade-in zoom-in-95 duration-500">
                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-emerald-50 rounded-xl p-4 border border-emerald-100 text-center">
                    <p className="text-sm text-emerald-700 font-medium mb-1">Overall Score</p>
                    <p className="text-4xl font-black text-emerald-600">{latestResume.overall_score}%</p>
                  </div>
                  <div className="bg-blue-50 rounded-xl p-4 border border-blue-100 text-center">
                    <p className="text-sm text-blue-700 font-medium mb-1">Skills Match</p>
                    <p className="text-2xl font-bold text-blue-600">{latestResume.analysis?.skills_score || 0}%</p>
                  </div>
                  <div className="bg-purple-50 rounded-xl p-4 border border-purple-100 text-center">
                    <p className="text-sm text-purple-700 font-medium mb-1">Experience</p>
                    <p className="text-2xl font-bold text-purple-600">{latestResume.analysis?.experience_score || 0}%</p>
                  </div>
                </div>

                {latestResume.analysis && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
                    <div className="space-y-3">
                      <h3 className="font-bold text-slate-800 flex items-center"><CheckCircle2 className="w-4 h-4 text-emerald-500 mr-2"/> Top Strengths</h3>
                      <ul className="space-y-2">
                        {latestResume.analysis.strengths.slice(0, 3).map((s, i) => (
                          <li key={i} className="text-sm text-slate-600 flex items-start">
                            <span className="text-emerald-500 mr-2 mt-0.5">•</span> {s}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="space-y-3">
                      <h3 className="font-bold text-slate-800 flex items-center"><AlertCircle className="w-4 h-4 text-amber-500 mr-2"/> Suggested Improvements</h3>
                      <ul className="space-y-2">
                        {latestResume.analysis.improvement_suggestions.slice(0, 3).map((s, i) => (
                          <li key={i} className="text-sm text-slate-600 flex items-start">
                            <span className="text-amber-500 mr-2 mt-0.5">•</span> {s}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div 
                className={`relative z-10 border-2 border-dashed rounded-xl p-12 text-center transition-all duration-300 cursor-pointer ${
                  isDragging ? "border-imperial bg-imperial/5" : 
                  uploadStatus === "success" ? "border-emerald-300 bg-emerald-50" :
                  uploadStatus === "error" ? "border-red-300 bg-red-50" :
                  "border-slate-300 hover:border-imperial/50 hover:bg-slate-50"
                }`}
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => { if (uploadStatus === "idle" || uploadStatus === "error") fileInputRef.current?.click(); }}
                {...(uploadStatus === "idle" && {
                  role: "button",
                  tabIndex: 0,
                  onKeyDown: (e: React.KeyboardEvent) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  },
                })}
              >
                <div className="flex flex-col items-center justify-center space-y-4">
                  {uploadStatus === "idle" && (
                    <>
                      <div className="w-16 h-16 bg-imperial/10 rounded-full flex items-center justify-center mb-2">
                        <UploadCloud className="w-8 h-8 text-imperial" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-lg font-medium text-slate-800">Click or drag your resume here</p>
                        <p className="text-sm text-slate-500">PDF files only (max 5MB)</p>
                      </div>
                    </>
                  )}
                  
                  {uploadStatus === "uploading" && (
                    <>
                      <div className="w-16 h-16 border-4 border-imperial border-t-transparent rounded-full animate-spin mb-2"></div>
                      <p className="text-lg font-medium text-imperial">Uploading {file?.name}...</p>
                      <p className="text-sm text-slate-500">Preparing for AI Analysis</p>
                    </>
                  )}

                  {uploadStatus === "success" && (
                    <div className="w-full flex flex-col items-center">
                      <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mb-4 text-blue-600 relative overflow-hidden shadow-inner">
                        <FileText className="w-8 h-8 relative z-10" />
                        <div 
                          className="absolute bottom-0 left-0 right-0 bg-blue-300 transition-all duration-300 ease-out" 
                          style={{ height: `${loadingProgress}%` }}
                        />
                      </div>
                      <p className="text-lg font-bold text-blue-700">Extracting Text & AI Analyzing...</p>
                      
                      <div className="w-full max-w-xs mt-4">
                        <div className="flex justify-between text-xs font-semibold text-blue-600 mb-1">
                          <span>Processing PDF</span>
                          <span>{loadingProgress}%</span>
                        </div>
                        <div className="w-full bg-blue-100 rounded-full h-2.5">
                          <div 
                            className="bg-blue-600 h-2.5 rounded-full transition-all duration-300 ease-out" 
                            style={{ width: `${loadingProgress}%` }}
                          ></div>
                        </div>
                      </div>
                      
                      <p className="text-sm text-blue-600 mt-4 text-center px-4">
                        Our AI is securely reading your experience. This usually takes around 10-15 seconds. Please wait.
                      </p>
                    </div>
                  )}

                  {uploadStatus === "error" && (
                    <>
                      <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-2 text-red-600">
                        <AlertCircle className="w-10 h-10" />
                      </div>
                      <p className="text-lg font-bold text-red-700">Analysis Failed</p>
                      <p className="text-red-600 mt-1">{errorMessage}</p>
                      <button 
                        onClick={(e) => { e.stopPropagation(); setUploadStatus("idle"); }}
                        className="mt-4 px-4 py-2 bg-white text-red-700 text-sm font-medium border border-red-200 rounded-lg hover:bg-red-50 transition-colors"
                      >
                        Try Again
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
            <input 
              type="file" 
              ref={fileInputRef} 
              className="hidden" 
              accept=".pdf" 
              onChange={handleFileChange} 
            />
          </div>
        </div>

        {/* Sidebar Panel */}
        <div className="space-y-6">
          {usage && (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
              <h3 className="text-lg font-bold text-slate-900 mb-4">Your Limits</h3>
              <div className="space-y-4">
                {[
                  { label: "AI interviews this week", u: usage.interviews },
                  { label: "Resume analyses this month", u: usage.resume_analyses },
                ].map(({ label, u }) => (
                  <div key={label}>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-600">{label}</span>
                      <span className={`font-bold ${u.remaining === 0 ? "text-red-600" : "text-slate-900"}`}>
                        {u.remaining} of {u.limit} left
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 mt-2">
                      <div
                        className={`h-2 rounded-full ${u.remaining === 0 ? "bg-red-500" : "bg-imperial"}`}
                        style={{ width: `${u.limit > 0 ? Math.min(100, (u.used / u.limit) * 100) : 0}%` }}
                      ></div>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">Resets {formatResetDate(u.resets_at)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 mb-4">Your Progress</h3>
            <div className="space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <div className="flex justify-between items-center">
                  <span className="text-slate-600">Profile Complete</span>
                  <span className={`font-bold ${profilePercent === 100 ? "text-emerald-600" : "text-amber-600"}`}>{profilePercent}%</span>
                </div>
                {profileMissing.length > 0 && (
                  <p className="text-xs text-slate-500 mt-1">Add your {profileMissing.join(", ")} to complete it.</p>
                )}
              </div>
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <span className="text-slate-600">Applications</span>
                <span className="font-bold text-slate-900">0</span>
              </div>
              <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                <span className="text-slate-600">Interviews</span>
                <span className="font-bold text-slate-900">{interviews.length}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-600">Avg Score</span>
                <span className="font-bold text-imperial">
                  {interviews.length > 0 ? Math.round(interviews.reduce((a, b) => a + (b.overall_score || 0), 0) / interviews.length) : '-'}
                </span>
              </div>
            </div>
          </div>

        </div>


      </div>

      {/* Recommended Jobs */}
          {jobsLocked ? (
            <LockedCard title="Recommended Matches" />
          ) : (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold flex items-center space-x-2 text-slate-800">
                <Target className="w-6 h-6 text-imperial" />
                <span>Recommended Matches</span>
              </h2>
              <span className="text-sm font-medium text-imperial bg-blue-50 px-3 py-1 rounded-full">Matches based on your resume</span>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {recommendedJobs.slice(0, 6).map((job, idx) => (
                <div key={job.id} className="bg-white border border-slate-200 rounded-xl p-6 hover:border-imperial/30 hover:shadow-md transition-all flex flex-col justify-between">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <h3 className="font-bold text-lg text-slate-900">{job.title}</h3>
                      <p className="text-slate-600 text-sm mt-1">{job.company_name} • {job.location}</p>
                      {job.source === 'JSearch' && (
                        <span className="inline-block mt-2 text-xs font-semibold text-purple-600 bg-purple-50 px-2 py-1 rounded-md">External Job</span>
                      )}
                    </div>
                    <div className="bg-emerald-100 text-emerald-700 text-xs px-3 py-1.5 rounded-full font-bold shrink-0 ml-2">
                      {job.match_score || (90 - idx * 2)}% Match
                    </div>
                  </div>
                  <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <span className="text-xs font-medium text-slate-500">Highly compatible with your skills</span>
                    <div className="flex flex-wrap gap-2">
                      {job.source === 'JSearch' ? (
                        <>
                          <button 
                            onClick={() => window.open(job.external_link, '_blank')}
                            className="bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 px-4 py-2 rounded-lg text-sm font-bold transition-colors shadow-sm"
                          >
                            Apply Externally
                          </button>
                          <button 
                            onClick={() => handleApplyAndInterview(job.id, true)}
                            disabled={applyingJobId === job.id}
                            className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg text-sm font-bold transition-colors shadow-sm disabled:opacity-50"
                          >
                            {applyingJobId === job.id ? "Loading..." : "Practice Mock"}
                          </button>
                        </>
                      ) : (
                        <button 
                          onClick={() => handleApplyAndInterview(job.id, false)}
                          disabled={applyingJobId === job.id}
                          className="bg-imperial hover:bg-imperial/90 text-white px-5 py-2 rounded-lg text-sm font-bold transition-colors shadow-sm disabled:opacity-50"
                        >
                          {applyingJobId === job.id ? "Applying..." : "Apply with AI"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              
              {recommendedJobs.length === 0 && (
                <div className="text-center py-16 bg-slate-50 border border-dashed border-slate-300 rounded-xl xl:col-span-2">
                  <p className="text-slate-500">Upload your resume to unlock AI-powered job matches.</p>
                </div>
              )}
            </div>

            {recommendedJobs.length > 6 && (
              <div className="mt-8 text-center">
                <button 
                  onClick={() => router.push('/student/jobs')}
                  className="bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 px-8 py-3 rounded-xl font-bold transition-all shadow-sm flex items-center justify-center mx-auto space-x-2"
                >
                  <span>View All Jobs</span>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path></svg>
                </button>
              </div>
            )}
          </div>
          )}

      {/* Past Interviews */}
          {interviews.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
              <h2 className="text-xl font-bold mb-6 text-slate-800">Recent Interview Performance</h2>
              <div className="space-y-6">
                {interviews.slice(0, 3).map((interview) => (
                  <div key={interview.id} className="border border-slate-100 rounded-xl p-6 bg-slate-50/50">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 className="font-bold text-lg text-slate-900">{interview.job_title}</h3>
                        <p className="text-sm text-slate-500">{interview.company_name}</p>
                      </div>
                      <div className="text-right">
                        <span className="text-2xl font-black text-imperial">{interview.overall_score || 0}/100</span>
                        <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">Overall</p>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-4 gap-2 mb-6">
                      <div className="bg-white border border-slate-200 rounded-lg p-2 text-center">
                        <p className="text-xs text-slate-500 mb-1">Fluency</p>
                        <p className="font-bold text-slate-800">{interview.fluency_score || '-'}</p>
                      </div>
                      <div className="bg-white border border-slate-200 rounded-lg p-2 text-center">
                        <p className="text-xs text-slate-500 mb-1">Technical</p>
                        <p className="font-bold text-slate-800">{interview.technical_score || '-'}</p>
                      </div>
                      <div className="bg-white border border-slate-200 rounded-lg p-2 text-center">
                        <p className="text-xs text-slate-500 mb-1">Conceptual</p>
                        <p className="font-bold text-slate-800">{interview.conceptual_score || '-'}</p>
                      </div>
                      <div className="bg-white border border-slate-200 rounded-lg p-2 text-center">
                        <p className="text-xs text-slate-500 mb-1">Problem</p>
                        <p className="font-bold text-slate-800">{interview.problem_solving_score || '-'}</p>
                      </div>
                    </div>
                    
                    {interview.speech_and_fluency_improvements && interview.speech_and_fluency_improvements.length > 0 && (
                      <div className="mt-4 pt-4 border-t border-slate-200">
                        <h4 className="text-sm font-bold text-slate-700 mb-2 flex items-center">
                          <AlertCircle className="w-4 h-4 mr-1 text-amber-500" /> Speech & Fluency Tips
                        </h4>
                        <ul className="space-y-1">
                          {interview.speech_and_fluency_improvements.map((tip, idx) => (
                            <li key={idx} className="text-sm text-slate-600 flex items-start">
                              <span className="text-amber-500 mr-2 mt-0.5">•</span> {tip}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
    </div>
  );
}
