"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Briefcase, Building2, MapPin, PlayCircle, Clock, CheckCircle2, RotateCw, AlertCircle, BarChart } from "lucide-react";

interface EvaluationScores {
  fluency_score?: number | null;
  technical_score?: number | null;
  problem_solving_score?: number | null;
  conceptual_score?: number | null;
}

interface Attempt {
  id: number;
  status: string;
  overall_score: number;
  fluency_score: number | null;
  technical_score: number | null;
  problem_solving_score: number | null;
  conceptual_score: number | null;
  created_at: string;
  evaluation_summary: string | null;
  speech_and_fluency_improvements: string[];
  strengths: string[];
  weaknesses: string[];
}

interface JobInfo {
  title: string;
  company_name: string;
  location: string;
  employment_type: string;
}

interface MockApplication {
  id: number;
  job_id: number;
  status: string;
  created_at: string;
  job: JobInfo;
  attempts: Attempt[];
}

// The server stores times in UTC without a timezone marker, so mark them as UTC
// before converting, then always show them in India time.
const formatIST = (iso: string) => {
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(iso);
  const d = new Date(hasZone ? iso : `${iso}Z`);
  return d.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
};

export default function StudentMockInterviews() {
  const router = useRouter();
  const [applications, setApplications] = useState<MockApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedApp, setExpandedApp] = useState<number | null>(null);

  const fetchMockApps = async () => {
    const token = localStorage.getItem("token");
    if (!token) return;
    try {
      const res = await fetch("/api/v1/students/mock-interviews", {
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
    fetchMockApps();
  }, [router]);

  const handleTakeInterview = async (appId: number, restart: boolean = false) => {
    const token = localStorage.getItem("token");
    try {
      const res = await fetch(`/api/v1/interviews/${appId}/start${restart ? '?restart=true' : ''}`, {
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
  const [startingResumeMock, setStartingResumeMock] = useState(false);

  const handleResumeMockInterview = async () => {
    const token = localStorage.getItem("token");
    setStartingResumeMock(true);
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
      setStartingResumeMock(false);
    }
  };
  if (loading) {
    return <div className="animate-pulse text-slate-500 p-8">Loading mock interviews...</div>;
  }

  return (
    <div className="p-8 max-w-6xl mx-auto font-sans h-full overflow-y-auto">
      <div className="mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 flex items-center">
            <Briefcase className="w-8 h-8 mr-3 text-imperial" />
            Mock Interviews
          </h1>
          <p className="text-slate-600 mt-2">Practice and refine your interview skills. Review past attempts and track your improvements.</p>
        </div>
        
        <button 
          onClick={handleResumeMockInterview}
          disabled={startingResumeMock}
          className="bg-imperial text-white px-5 py-2.5 rounded-lg font-medium shadow-md hover:bg-blue-800 transition-all flex items-center disabled:opacity-50 flex-shrink-0"
        >
          {startingResumeMock ? (
            <span className="flex items-center"><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div> Starting...</span>
          ) : (
            "Practice AI Interview (Resume Only)"
          )}
        </button>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden mb-8">
        <div className="p-6 border-b border-slate-200 bg-slate-50/50 flex justify-between items-center">
          <h2 className="text-lg font-bold text-slate-900 flex items-center">
            <Briefcase className="w-5 h-5 mr-2 text-imperial" />
            My Mock Interviews
          </h2>
        </div>
        
        <div className="p-6 space-y-6">
          {applications.length === 0 ? (
            <div className="text-center py-12">
              <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Briefcase className="w-8 h-8 text-slate-400" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">No Mock Interviews Yet</h3>
              <p className="text-sm text-slate-500 mt-2">Go to Find Jobs and look for roles labeled as 'Mock Interview' to start practicing.</p>
              <button 
                onClick={() => router.push('/student/jobs')}
                className="mt-6 bg-imperial hover:bg-imperial/90 text-white font-medium py-2 px-6 rounded-lg transition-colors"
              >
                Find Mock Interviews
              </button>
            </div>
          ) : (
            applications.map((app) => (
              <div key={app.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm transition-all hover:shadow-md">
                <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div>
                    <h3 className="font-bold text-lg text-slate-900">{app.job.title}</h3>
                    <div className="flex flex-wrap gap-3 mt-2 text-sm text-slate-500">
                      <span className="flex items-center"><Building2 className="w-4 h-4 mr-1 text-slate-400" />{app.job.company_name}</span>
                      <span className="flex items-center"><MapPin className="w-4 h-4 mr-1 text-slate-400" />{app.job.location}</span>
                      <span className="flex items-center"><Clock className="w-4 h-4 mr-1 text-slate-400" />{formatIST(app.attempts.length > 0 ? app.attempts[0].created_at : app.created_at)}</span>
                    </div>
                  </div>
                  
                  <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                    {app.status === "APPLIED" || (app.attempts.length > 0 && app.attempts[0].status === "IN_PROGRESS") ? (
                       <button
                         onClick={() => handleTakeInterview(app.id, false)}
                         className="flex items-center space-x-2 bg-imperial hover:bg-imperial/90 text-white px-4 py-2 rounded-lg font-medium text-sm transition-colors shadow-sm"
                       >
                         <PlayCircle className="w-4 h-4" />
                         <span>{app.attempts.length > 0 ? "Resume Interview" : "Start AI Interview"}</span>
                       </button>
                    ) : (
                      <button
                         onClick={() => handleTakeInterview(app.id, true)}
                         className="flex items-center space-x-2 bg-white border border-imperial text-imperial hover:bg-imperial/5 px-4 py-2 rounded-lg font-medium text-sm transition-colors shadow-sm"
                       >
                         <RotateCw className="w-4 h-4" />
                         <span>Practice Again</span>
                       </button>
                    )}
                    
                    <button
                      onClick={() => setExpandedApp(expandedApp === app.id ? null : app.id)}
                      className="text-sm font-medium text-slate-600 hover:text-imperial transition-colors flex items-center bg-slate-100 px-3 py-2 rounded-lg hover:bg-slate-200"
                    >
                      <BarChart className="w-4 h-4 mr-1" />
                      {app.attempts.length} {app.attempts.length === 1 ? 'Attempt' : 'Attempts'}
                    </button>
                  </div>
                </div>

                {/* History Section */}
                {expandedApp === app.id && app.attempts.length > 0 && (
                  <div className="bg-slate-50 p-5 space-y-4">
                    <h4 className="font-bold text-sm text-slate-700 uppercase tracking-wider mb-2">Attempt History</h4>
                    
                    {app.attempts.map((attempt, index) => (
                      <div key={attempt.id} className="bg-white border border-slate-200 rounded-lg p-4">
                        <div className="flex justify-between items-center mb-3">
                          <span className="font-semibold text-slate-800">
                            Attempt #{app.attempts.length - index} 
                            {index === 0 && <span className="ml-2 text-xs bg-imperial/10 text-imperial px-2 py-0.5 rounded-full">Latest</span>}
                          </span>
                          <span className="text-xs text-slate-500">
                            {formatIST(attempt.created_at)}
                          </span>
                        </div>
                        
                        {attempt.status === "COMPLETED" ? (
                          <>
                            {attempt.evaluation_summary ? (
                              <div className="space-y-4">
                                <div className="flex items-start space-x-4">
                                  <div className="flex flex-col items-center p-3 bg-blue-50 border border-blue-100 rounded-lg min-w-[100px] shrink-0 mt-1">
                                    <span className="text-2xl font-bold text-blue-600">{attempt.overall_score.toFixed(0)}/100</span>
                                    <span className="text-xs font-medium text-blue-700 uppercase tracking-wider mt-1">Score</span>
                                  </div>
                                  <p className="text-sm text-slate-600 italic">"{attempt.evaluation_summary}"</p>
                                </div>
                                
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                                  <div className="bg-emerald-50 border border-emerald-100 rounded-lg p-4">
                                    <h5 className="text-xs font-bold text-emerald-800 uppercase tracking-wider mb-2 flex items-center"><CheckCircle2 className="w-4 h-4 mr-1" /> Dos & Strengths</h5>
                                    <ul className="list-disc pl-4 space-y-1 text-sm text-emerald-700">
                                      {attempt.strengths.slice(0,3).map((s, i) => <li key={i}>{s}</li>)}
                                      {attempt.strengths.length === 0 && <li>No specific strengths recorded.</li>}
                                    </ul>
                                  </div>
                                  <div className="bg-rose-50 border border-rose-100 rounded-lg p-4">
                                    <h5 className="text-xs font-bold text-rose-800 uppercase tracking-wider mb-2 flex items-center"><AlertCircle className="w-4 h-4 mr-1" /> Don'ts & Improvements</h5>
                                    <ul className="list-disc pl-4 space-y-1 text-sm text-rose-700">
                                      {attempt.weaknesses.slice(0,3).map((w, i) => <li key={i}>{w}</li>)}
                                      {attempt.speech_and_fluency_improvements.slice(0,2).map((s, i) => <li key={`s-${i}`}>{s}</li>)}
                                      {attempt.weaknesses.length === 0 && attempt.speech_and_fluency_improvements.length === 0 && <li>No specific improvements recorded.</li>}
                                    </ul>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-center space-x-2 text-amber-600 bg-amber-50 p-3 rounded-lg border border-amber-100 text-sm">
                                <Clock className="w-4 h-4" />
                                <span>AI is currently evaluating this attempt. Check back in a few minutes.</span>
                              </div>
                            )}
                          </>
                        ) : (
                          <div className="text-sm text-slate-500 italic flex items-center"><Clock className="w-4 h-4 mr-1" /> This attempt is currently {attempt.status.toLowerCase().replace('_', ' ')}.</div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
