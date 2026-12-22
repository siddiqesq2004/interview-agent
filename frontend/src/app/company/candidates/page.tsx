"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { 
  User, CheckCircle2, Clock, XCircle, Search, 
  Puzzle, ScrollText, ShieldAlert, ShieldCheck, Eye, X, Award, 
  MessageSquare, Brain, Zap, MessageCircle, AlertTriangle, FileText, Briefcase
} from "lucide-react";

interface InterviewDetails {
  id: number | null;
  status: string;
  overall_score: number;
  fluency_score?: number;
  conceptual_score?: number;
  technical_score?: number;
  problem_solving_score?: number;
  recommendation?: string;
  proctoring_status: string;
  snapshots_count: number;
}

interface Candidate {
  id: number;
  status: string;
  match_score: number;
  created_at: string;
  job: {
    id: number;
    title: string;
    department: string;
  };
  student: {
    name: string;
    college: string;
    degree: string;
  };
  resume: {
    id: number;
    overall_score: number;
  } | null;
  interview: InterviewDetails;
}

interface DetailedApplicationReport {
  application_id: number;
  status: string;
  match_score: number;
  created_at: string;
  job: {
    title: string;
    department: string;
    requirements: string;
    skills: string;
  };
  student: {
    name: string;
    college: string;
    degree: string;
    department: string;
    graduation_year: number;
  };
  resume: {
    id: number;
    file_url?: string;
    overall_score: number;
    analysis: any;
  };
  interview: {
    id: number | null;
    status: string;
    overall_score: number;
    evaluation: {
      overall_score: number;
      fluency_score: number;
      conceptual_score: number;
      technical_score: number;
      problem_solving_score: number;
      recommendation: string;
      executive_summary: string;
      strengths: string[];
      weaknesses: string[];
      question_evaluations: Array<{
        question_number: number;
        score: number;
        feedback: string;
      }>;
    } | null;
    snapshots: Array<{ url: string; timestamp: string }>;
    proctoring_logs: Array<{ type: string; count?: number; reason?: string; timestamp: string }>;
    questions: Array<{
      id: number;
      question_number: number;
      question_text: string;
      answer_transcript: string | null;
      ai_evaluation_score: number | null;
      ai_feedback: string | null;
    }>;
  };
}

export default function GlobalCandidatesPage() {
  const router = useRouter();
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  
  // Modal State
  const [selectedAppId, setSelectedAppId] = useState<number | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportData, setReportData] = useState<DetailedApplicationReport | null>(null);
  const [activeTab, setActiveTab] = useState<"evaluation" | "transcript" | "proctoring" | "resume">("evaluation");

  const fetchCandidates = async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.replace("/auth/login");
      return;
    }

    try {
      const res = await fetch(`/api/v1/company/candidates`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setCandidates(await res.json());
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCandidates();
    const interval = setInterval(() => {
      fetchCandidates();
    }, 15000); // 15s background auto-refresh
    return () => clearInterval(interval);
  }, [router]);

  const openReportModal = async (appId: number) => {
    setSelectedAppId(appId);
    setReportLoading(true);
    setActiveTab("evaluation");
    const token = localStorage.getItem("token");

    try {
      const res = await fetch(`/api/v1/company/applications/${appId}/interview-details`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setReportData(await res.json());
      }
    } catch (err) {
      console.error("Failed to load interview details:", err);
    } finally {
      setReportLoading(false);
    }
  };

  const updateStatus = async (appId: number, newStatus: string) => {
    const token = localStorage.getItem("token");
    try {
      const res = await fetch(`/api/v1/company/applications/${appId}/status`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}` 
        },
        body: JSON.stringify({ status: newStatus })
      });
      
      if (res.ok) {
        setCandidates(candidates.map(c => c.id === appId ? { ...c, status: newStatus } : c));
        if (reportData && reportData.application_id === appId) {
          setReportData({ ...reportData, status: newStatus });
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const filteredCandidates = candidates.filter(c => {
    const matchesFilter = filter === "ALL" || c.status === filter;
    const matchesSearch = searchQuery === "" || 
      c.student.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.student.college.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.job.title.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  if (loading) {
    return <div className="animate-pulse text-slate-500 p-8">Loading all candidates...</div>;
  }

  const getStatusBadge = (status: string) => {
    switch(status) {
      case "HIRED": return "bg-emerald-100 text-emerald-700 border-emerald-200";
      case "REJECTED": return "bg-red-100 text-red-700 border-red-200";
      case "WAITLISTED": return "bg-amber-100 text-amber-700 border-amber-200";
      case "SHORTLISTED": return "bg-indigo-100 text-indigo-700 border-indigo-200";
      case "INTERVIEW_COMPLETED": return "bg-blue-100 text-blue-700 border-blue-200";
      default: return "bg-slate-100 text-slate-700 border-slate-200";
    }
  };

  const getRecommendationBadge = (rec?: string) => {
    switch(rec) {
      case "STRONG_HIRE": return "bg-emerald-600 text-white";
      case "HIRE": return "bg-emerald-500 text-white";
      case "BORDERLINE": return "bg-amber-500 text-white";
      case "REJECT": return "bg-red-500 text-white";
      default: return "bg-slate-400 text-white";
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 font-sans">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">All Candidates</h1>
          <p className="text-slate-600 mt-1">Cross-job candidate pipeline with AI evaluations and proctoring logs.</p>
        </div>

        {/* Search Bar */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            aria-label="Search candidates"
            type="text"
            placeholder="Search candidate, job, college..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-imperial"
          />
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        {["ALL", "APPLIED", "INTERVIEW_COMPLETED", "SHORTLISTED", "WAITLISTED", "HIRED", "REJECTED"].map(status => (
          <button
            key={status}
            onClick={() => setFilter(status)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
              filter === status 
                ? "bg-imperial text-white shadow-md font-bold" 
                : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            {status.replace("_", " ")}
          </button>
        ))}
      </div>

      {/* Candidates List */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
        {filteredCandidates.map(candidate => (
          <div key={candidate.id} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between">
            <div>
              {/* Candidate Info Header */}
              <div className="flex justify-between items-start mb-3">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 bg-blue-50 text-imperial font-bold rounded-2xl flex items-center justify-center border border-blue-100 text-lg">
                    {candidate.student.name.charAt(0)}
                  </div>
                  <div>
                    <h3 className="font-bold text-lg text-slate-900">{candidate.student.name}</h3>
                    <p className="text-xs text-slate-500">{candidate.student.degree} • {candidate.student.college}</p>
                  </div>
                </div>
                <span className={`text-[11px] px-2.5 py-1 rounded-full border font-bold ${getStatusBadge(candidate.status)}`}>
                  {candidate.status.replace("_", " ")}
                </span>
              </div>

              {/* Target Job Pill */}
              <div className="flex items-center space-x-1.5 text-xs text-slate-600 bg-slate-50 border border-slate-100 px-3 py-1.5 rounded-lg mb-4">
                <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                <span className="font-semibold">{candidate.job.title}</span>
                <span className="text-slate-400">({candidate.job.department})</span>
              </div>

              {/* Score Badges Grid */}
              <div className="grid grid-cols-3 gap-2 my-4">
                <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100 text-center">
                  <p className="text-[10px] text-slate-500 font-semibold uppercase">Resume</p>
                  <p className="font-bold text-base text-slate-800">{candidate.resume?.overall_score || 0}%</p>
                </div>
                <div className="bg-blue-50/60 p-2.5 rounded-xl border border-blue-100 text-center">
                  <p className="text-[10px] text-imperial font-semibold uppercase">AI Interview</p>
                  <p className="font-bold text-base text-imperial">{candidate.interview.overall_score || candidate.match_score || 0}%</p>
                </div>
                <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100 text-center flex flex-col items-center justify-center">
                  <p className="text-[10px] text-slate-500 font-semibold uppercase">Proctoring</p>
                  {candidate.interview.proctoring_status === "DISQUALIFIED" ? (
                    <span className="text-[11px] text-red-600 font-bold flex items-center mt-0.5">
                      <ShieldAlert className="w-3.5 h-3.5 mr-0.5" /> DQ
                    </span>
                  ) : candidate.interview.proctoring_status === "WARNINGS" ? (
                    <span className="text-[11px] text-amber-600 font-bold flex items-center mt-0.5">
                      <AlertTriangle className="w-3.5 h-3.5 mr-0.5" /> Warning
                    </span>
                  ) : (
                    <span className="text-[11px] text-emerald-600 font-bold flex items-center mt-0.5">
                      <ShieldCheck className="w-3.5 h-3.5 mr-0.5" /> Clean
                    </span>
                  )}
                </div>
              </div>

              {/* Multi-Criteria Breakdown (if completed) */}
              {candidate.interview.status === "COMPLETED" && (
                <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 mb-4 space-y-1.5 text-xs">
                  <div className="flex justify-between items-center text-slate-600">
                    <span>Fluency:</span>
                    <span className="font-bold text-slate-800">{candidate.interview.fluency_score || 0}%</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-600">
                    <span>Conceptual Understanding:</span>
                    <span className="font-bold text-slate-800">{candidate.interview.conceptual_score || 0}%</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-600">
                    <span>Technical Accuracy:</span>
                    <span className="font-bold text-slate-800">{candidate.interview.technical_score || 0}%</span>
                  </div>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="space-y-3 pt-3 border-t border-slate-100">
              <button 
                onClick={() => openReportModal(candidate.id)}
                className="w-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold py-2.5 px-4 rounded-xl transition-colors flex items-center justify-center space-x-1.5 shadow-sm"
              >
                <Eye className="w-4 h-4" />
                <span>View Full AI Report & Transcript</span>
              </button>

              <div className="grid grid-cols-3 gap-2">
                <button 
                  onClick={() => updateStatus(candidate.id, "HIRED")}
                  className={`py-1.5 rounded-lg text-xs font-bold transition-all border ${
                    candidate.status === "HIRED" ? "bg-emerald-600 text-white border-emerald-600" : "text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                  }`}
                >
                  HIRE
                </button>
                <button 
                  onClick={() => updateStatus(candidate.id, "WAITLISTED")}
                  className={`py-1.5 rounded-lg text-xs font-bold transition-all border ${
                    candidate.status === "WAITLISTED" ? "bg-amber-500 text-white border-amber-500" : "text-amber-700 border-amber-200 hover:bg-amber-50"
                  }`}
                >
                  WAITLIST
                </button>
                <button 
                  onClick={() => updateStatus(candidate.id, "REJECTED")}
                  className={`py-1.5 rounded-lg text-xs font-bold transition-all border ${
                    candidate.status === "REJECTED" ? "bg-red-600 text-white border-red-600" : "text-red-700 border-red-200 hover:bg-red-50"
                  }`}
                >
                  REJECT
                </button>
              </div>
            </div>
          </div>
        ))}

        {filteredCandidates.length === 0 && (
          <div className="col-span-full bg-white border border-dashed border-slate-300 rounded-3xl p-16 text-center">
            <div className="w-16 h-16 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Search className="w-8 h-8 text-slate-400" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-1">No candidates found</h3>
            <p className="text-slate-500 text-sm">No applicant records match your search or filter.</p>
          </div>
        )}
      </div>

      {/* Comprehensive Candidate Review Modal */}
      {selectedAppId && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 md:p-8 animate-in fade-in duration-300">
          <div className="bg-white rounded-3xl shadow-2xl max-w-5xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
            
            {/* Modal Header */}
            <div className="p-6 bg-slate-900 text-white flex justify-between items-center border-b border-slate-800">
              <div className="flex items-center space-x-4">
                <div className="w-12 h-12 rounded-2xl bg-imperial/30 border border-imperial/50 flex items-center justify-center text-xl font-black text-blue-300">
                  {reportData?.student.name.charAt(0) || "C"}
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white flex items-center space-x-2">
                    <span>{reportData?.student.name || "Candidate Evaluation"}</span>
                    {reportData?.interview.evaluation?.recommendation && (
                      <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-black tracking-wider uppercase ${getRecommendationBadge(reportData.interview.evaluation.recommendation)}`}>
                        {reportData.interview.evaluation.recommendation.replace("_", " ")}
                      </span>
                    )}
                  </h2>
                  <p className="text-xs text-slate-400">
                    Applied for {reportData?.job.title} • {reportData?.student.degree} ({reportData?.student.department}) • {reportData?.student.college}
                  </p>
                </div>
              </div>
              <button 
                onClick={() => { setSelectedAppId(null); setReportData(null); }}
                className="p-2 hover:bg-slate-800 rounded-full transition-colors text-slate-400 hover:text-white"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Modal Navigation Tabs */}
            <div className="flex border-b border-slate-200 bg-slate-50 px-6 space-x-4">
              <button
                onClick={() => setActiveTab("evaluation")}
                className={`py-3 px-3 text-sm font-bold border-b-2 flex items-center space-x-2 transition-all ${
                  activeTab === "evaluation" 
                    ? "border-imperial text-imperial" 
                    : "border-transparent text-slate-500 hover:text-slate-900"
                }`}
              >
                <Award className="w-4 h-4" />
                <span>AI Evaluation & Scores</span>
              </button>
              <button
                onClick={() => setActiveTab("transcript")}
                className={`py-3 px-3 text-sm font-bold border-b-2 flex items-center space-x-2 transition-all ${
                  activeTab === "transcript" 
                    ? "border-imperial text-imperial" 
                    : "border-transparent text-slate-500 hover:text-slate-900"
                }`}
              >
                <MessageSquare className="w-4 h-4" />
                <span>Interview Transcript Replay</span>
              </button>
              <button
                onClick={() => setActiveTab("proctoring")}
                className={`py-3 px-3 text-sm font-bold border-b-2 flex items-center space-x-2 transition-all ${
                  activeTab === "proctoring" 
                    ? "border-imperial text-imperial" 
                    : "border-transparent text-slate-500 hover:text-slate-900"
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Proctoring & Snapshots ({reportData?.interview.snapshots.length || 0})</span>
              </button>
              <button
                onClick={() => setActiveTab("resume")}
                className={`py-3 px-3 text-sm font-bold border-b-2 flex items-center space-x-2 transition-all ${
                  activeTab === "resume" 
                    ? "border-imperial text-imperial" 
                    : "border-transparent text-slate-500 hover:text-slate-900"
                }`}
              >
                <FileText className="w-4 h-4" />
                <span>Resume Details</span>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 md:p-8 overflow-y-auto flex-1 bg-white space-y-6">
              {reportLoading ? (
                <div className="py-20 text-center space-y-3">
                  <div className="w-10 h-10 border-4 border-imperial border-t-transparent rounded-full animate-spin mx-auto"></div>
                  <p className="text-sm font-medium text-slate-500">Retrieving full AI analysis & transcripts...</p>
                </div>
              ) : reportData ? (
                <>
                  {/* TAB 1: EVALUATION & SCORES */}
                  {activeTab === "evaluation" && (
                    <div className="space-y-8">
                      {/* Top Metric Cards */}
                      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                        <div className="col-span-2 md:col-span-1 bg-gradient-to-br from-blue-900 to-indigo-900 text-white p-5 rounded-2xl text-center shadow-md flex flex-col justify-center">
                          <p className="text-xs font-semibold text-blue-200 uppercase tracking-wider">Overall Score</p>
                          <h3 className="text-4xl font-black mt-2 text-white">{Math.round(reportData.interview.overall_score || reportData.match_score)}%</h3>
                          <p className="text-[11px] text-blue-300 mt-1">Weighted Composite</p>
                        </div>

                        <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl">
                          <div className="flex items-center space-x-2 text-indigo-600 mb-1">
                            <MessageCircle className="w-4 h-4" />
                            <span className="text-xs font-bold">Fluency</span>
                          </div>
                          <p className="text-2xl font-extrabold text-slate-900">{reportData.interview.evaluation?.fluency_score || 0}%</p>
                          <div className="w-full bg-slate-200 rounded-full h-1.5 mt-2">
                            <div className="bg-indigo-600 h-1.5 rounded-full" style={{ width: `${reportData.interview.evaluation?.fluency_score || 0}%` }}></div>
                          </div>
                        </div>

                        <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl">
                          <div className="flex items-center space-x-2 text-blue-600 mb-1">
                            <Brain className="w-4 h-4" />
                            <span className="text-xs font-bold">Conceptual</span>
                          </div>
                          <p className="text-2xl font-extrabold text-slate-900">{reportData.interview.evaluation?.conceptual_score || 0}%</p>
                          <div className="w-full bg-slate-200 rounded-full h-1.5 mt-2">
                            <div className="bg-blue-600 h-1.5 rounded-full" style={{ width: `${reportData.interview.evaluation?.conceptual_score || 0}%` }}></div>
                          </div>
                        </div>

                        <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl">
                          <div className="flex items-center space-x-2 text-emerald-600 mb-1">
                            <Zap className="w-4 h-4" />
                            <span className="text-xs font-bold">Technical</span>
                          </div>
                          <p className="text-2xl font-extrabold text-slate-900">{reportData.interview.evaluation?.technical_score || 0}%</p>
                          <div className="w-full bg-slate-200 rounded-full h-1.5 mt-2">
                            <div className="bg-emerald-600 h-1.5 rounded-full" style={{ width: `${reportData.interview.evaluation?.technical_score || 0}%` }}></div>
                          </div>
                        </div>

                        <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl">
                          <div className="flex items-center space-x-2 text-amber-600 mb-1">
                            <Puzzle className="w-4 h-4" />
                            <span className="text-xs font-bold">Problem Solving</span>
                          </div>
                          <p className="text-2xl font-extrabold text-slate-900">{reportData.interview.evaluation?.problem_solving_score || 0}%</p>
                          <div className="w-full bg-slate-200 rounded-full h-1.5 mt-2">
                            <div className="bg-amber-600 h-1.5 rounded-full" style={{ width: `${reportData.interview.evaluation?.problem_solving_score || 0}%` }}></div>
                          </div>
                        </div>
                      </div>

                      {/* Executive Summary */}
                      {reportData.interview.evaluation?.executive_summary && (
                        <div className="bg-blue-50/50 border border-blue-100 rounded-2xl p-6">
                          <h4 className="font-bold text-slate-900 text-sm mb-2 flex items-center">
                            <ScrollText className="w-4 h-4 text-imperial mr-2" />
                            AI Executive Summary
                          </h4>
                          <p className="text-sm text-slate-700 leading-relaxed">
                            {reportData.interview.evaluation.executive_summary}
                          </p>
                        </div>
                      )}

                      {/* Strengths & Weaknesses Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="bg-emerald-50/50 border border-emerald-100 rounded-2xl p-6">
                          <h4 className="font-bold text-emerald-900 text-sm mb-3 flex items-center">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 mr-2" />
                            Candidate Strengths
                          </h4>
                          <ul className="space-y-2">
                            {(reportData.interview.evaluation?.strengths || ["Demonstrated foundational knowledge"]).map((st, idx) => (
                              <li key={idx} className="text-xs text-emerald-800 flex items-start">
                                <span className="mr-2 text-emerald-500">•</span>
                                <span>{st}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="bg-amber-50/50 border border-amber-100 rounded-2xl p-6">
                          <h4 className="font-bold text-amber-900 text-sm mb-3 flex items-center">
                            <AlertTriangle className="w-4 h-4 text-amber-600 mr-2" />
                            Areas for Improvement
                          </h4>
                          <ul className="space-y-2">
                            {(reportData.interview.evaluation?.weaknesses || ["Could provide deeper architecture examples"]).map((wk, idx) => (
                              <li key={idx} className="text-xs text-amber-800 flex items-start">
                                <span className="mr-2 text-amber-500">•</span>
                                <span>{wk}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 2: TRANSCRIPT REPLAY */}
                  {activeTab === "transcript" && (
                    <div className="space-y-6">
                      <div className="border-b border-slate-100 pb-3">
                        <h4 className="font-bold text-slate-900 text-base">Full Interview Dialogue</h4>
                        <p className="text-xs text-slate-500">Chronological questions, candidate spoken responses, and AI evaluations.</p>
                      </div>

                      {reportData.interview.questions.map((q) => (
                        <div key={q.id} className="bg-slate-50 rounded-2xl p-6 border border-slate-200 space-y-4">
                          {/* AI Question */}
                          <div className="flex items-start space-x-3">
                            <div className="w-8 h-8 rounded-xl bg-imperial text-white font-bold flex items-center justify-center text-xs shrink-0">
                              Q{q.question_number}
                            </div>
                            <div className="flex-1">
                              <p className="text-xs font-bold text-imperial uppercase tracking-wider mb-1">AI Interviewer</p>
                              <p className="text-sm font-semibold text-slate-900 leading-relaxed">{q.question_text}</p>
                            </div>
                          </div>

                          {/* Candidate Answer */}
                          <div className="flex items-start space-x-3 pl-4 border-l-2 border-slate-300 ml-4">
                            <div className="flex-1 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                              <div className="flex justify-between items-center mb-1">
                                <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">Candidate Answer</p>
                                {q.ai_evaluation_score !== null && (
                                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-blue-50 text-imperial border border-blue-200">
                                    Score: {Math.round(q.ai_evaluation_score)}%
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-800 leading-relaxed italic">
                                "{q.answer_transcript || "No spoken answer recorded."}"
                              </p>
                              {q.ai_feedback && (
                                <p className="text-[11px] text-slate-500 mt-2 pt-2 border-t border-slate-100">
                                  <span className="font-bold text-slate-700">AI Feedback:</span> {q.ai_feedback}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}

                      {reportData.interview.questions.length === 0 && (
                        <p className="text-center text-slate-400 py-10 text-sm">No interview questions recorded yet.</p>
                      )}
                    </div>
                  )}

                  {/* TAB 3: PROCTORING & SNAPSHOTS */}
                  {activeTab === "proctoring" && (
                    <div className="space-y-6">
                      <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                        <div>
                          <h4 className="font-bold text-slate-900 text-base">Proctoring Audit Log & Webcam Snapshots</h4>
                          <p className="text-xs text-slate-500">Monitored events and captured snapshots during the live session.</p>
                        </div>
                        <div className="text-right">
                          <span className={`text-xs font-bold px-3 py-1 rounded-full border ${
                            reportData.interview.proctoring_logs.some(l => l.type === "DISQUALIFIED") 
                              ? "bg-red-100 text-red-700 border-red-200" 
                              : reportData.interview.proctoring_logs.length > 0 
                              ? "bg-amber-100 text-amber-700 border-amber-200" 
                              : "bg-emerald-100 text-emerald-700 border-emerald-200"
                          }`}>
                            {reportData.interview.proctoring_logs.some(l => l.type === "DISQUALIFIED") 
                              ? "DISQUALIFIED" 
                              : reportData.interview.proctoring_logs.length > 0 
                              ? `${reportData.interview.proctoring_logs.length} Violations Logged` 
                              : "Clean Proctoring Record"}
                          </span>
                        </div>
                      </div>

                      {/* Violations List */}
                      {reportData.interview.proctoring_logs.length > 0 && (
                        <div className="bg-red-50/50 border border-red-200 rounded-2xl p-4 space-y-2">
                          <p className="text-xs font-bold text-red-900">Recorded Violations:</p>
                          {reportData.interview.proctoring_logs.map((log, i) => (
                            <div key={i} className="text-xs text-red-700 flex items-center justify-between">
                              <span>• {log.type === "TAB_SWITCH_WARNING" ? `Tab Switch Warning #${log.count || 1}` : log.reason || log.type}</span>
                              <span className="text-[10px] text-red-500">{new Date(log.timestamp).toLocaleTimeString()}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Snapshots Gallery */}
                      <div>
                        <h5 className="font-bold text-sm text-slate-800 mb-3">Captured Webcam Frames ({reportData.interview.snapshots.length})</h5>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                          {reportData.interview.snapshots.map((snap, i) => (
                            <div key={i} className="bg-slate-100 rounded-xl overflow-hidden border border-slate-200 flex flex-col">
                              <img src={snap.url} alt={`Snapshot ${i+1}`} className="w-full h-32 object-cover" />
                              <p className="text-[10px] text-slate-500 text-center py-1 bg-white border-t border-slate-100">
                                {snap.timestamp ? new Date(snap.timestamp).toLocaleTimeString() : "Time unknown"}
                              </p>
                            </div>
                          ))}
                          {reportData.interview.snapshots.length === 0 && (
                            <p className="col-span-full text-center text-xs text-slate-400 py-6">No snapshots available for this interview.</p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 4: RESUME DETAILS */}
                  {activeTab === "resume" && (
                    <div className="space-y-6">
                      <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                        <div>
                          <h4 className="font-bold text-slate-900 text-base">Resume Analysis</h4>
                          <p className="text-xs text-slate-500">Skills matching and background analysis extracted from candidate resume.</p>
                        </div>
                        <div className="flex items-center space-x-3">
                          {reportData.resume?.file_url && (
                            <a 
                              href={reportData.resume.file_url.startsWith('http') ? reportData.resume.file_url : `${process.env.NEXT_PUBLIC_API_URL || ""}${reportData.resume.file_url.startsWith('/') ? '' : '/'}${reportData.resume.file_url}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs font-bold px-4 py-1.5 rounded-full bg-slate-800 text-white hover:bg-slate-700 transition-colors flex items-center shadow-sm"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-1"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                              Download PDF
                            </a>
                          )}
                          <span className="text-xs font-bold px-3 py-1.5 rounded-full bg-blue-50 text-imperial border border-blue-200">
                            Resume Score: {reportData.resume?.overall_score || 0}%
                          </span>
                        </div>
                      </div>

                      {reportData.resume?.analysis?.strengths && (
                        <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200 space-y-4">
                          <div>
                            <h5 className="font-bold text-xs text-slate-800 uppercase tracking-wider mb-2">Key Resume Strengths</h5>
                            <div className="flex flex-wrap gap-2">
                              {reportData.resume.analysis.strengths.map((st: string, idx: number) => (
                                <span key={idx} className="bg-white border border-slate-200 text-slate-700 text-xs px-3 py-1 rounded-lg">
                                  {st}
                                </span>
                              ))}
                            </div>
                          </div>

                          {reportData.resume.analysis.improvement_suggestions && (
                            <div className="pt-4 border-t border-slate-200">
                              <h5 className="font-bold text-xs text-slate-800 uppercase tracking-wider mb-2">Resume Suggestions</h5>
                              <ul className="space-y-1">
                                {reportData.resume.analysis.improvement_suggestions.map((sug: string, idx: number) => (
                                  <li key={idx} className="text-xs text-slate-600">• {sug}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </>
              ) : null}
            </div>

            {/* Modal Footer / Hiring Action Bar */}
            <div className="p-6 bg-slate-50 border-t border-slate-200 flex flex-wrap justify-between items-center gap-4">
              <div className="flex items-center space-x-2">
                <span className="text-xs font-bold text-slate-500">Current Status:</span>
                <span className={`text-xs px-3 py-1 rounded-full border font-bold ${getStatusBadge(reportData?.status || "APPLIED")}`}>
                  {(reportData?.status || "APPLIED").replace("_", " ")}
                </span>
              </div>

              <div className="flex items-center space-x-3">
                <button
                  onClick={() => updateStatus(selectedAppId, "HIRED")}
                  className={`px-5 py-2.5 rounded-xl font-bold text-xs transition-all shadow-sm ${
                    reportData?.status === "HIRED" ? "bg-emerald-600 text-white" : "bg-emerald-500 hover:bg-emerald-600 text-white"
                  }`}
                >
                  HIRE CANDIDATE
                </button>
                <button
                  onClick={() => updateStatus(selectedAppId, "SHORTLISTED")}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl font-bold text-xs transition-all shadow-sm"
                >
                  SHORTLIST
                </button>
                <button
                  onClick={() => updateStatus(selectedAppId, "WAITLISTED")}
                  className="bg-amber-500 hover:bg-amber-600 text-white px-5 py-2.5 rounded-xl font-bold text-xs transition-all shadow-sm"
                >
                  WAITLIST
                </button>
                <button
                  onClick={() => updateStatus(selectedAppId, "REJECTED")}
                  className="bg-red-600 hover:bg-red-700 text-white px-5 py-2.5 rounded-xl font-bold text-xs transition-all shadow-sm"
                >
                  REJECT
                </button>
              </div>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
