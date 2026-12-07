"use client";
import { useRouter, useParams } from "next/navigation";
import { CheckCircle2, Clock, ArrowRight, ShieldCheck, Sparkles, Building2 } from "lucide-react";
import { useEffect, useState } from "react";

export default function StudentInterviewResultPage() {
  const router = useRouter();
  const params = useParams();
  const [isMock, setIsMock] = useState(false);

  useEffect(() => {
    const fetchStatus = async () => {
      const token = localStorage.getItem("token");
      if (!token) return;
      try {
        const res = await fetch(`/api/v1/interviews/${params.id}/status`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setIsMock(data.is_mock);
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchStatus();
  }, [params.id]);

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6 font-sans">
      <div className="max-w-xl w-full bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl p-8 md:p-12 text-center text-white space-y-8 animate-in zoom-in-95 duration-500">
        
        <div className="w-20 h-20 bg-emerald-500/10 border border-emerald-500/30 rounded-3xl flex items-center justify-center mx-auto text-emerald-400 shadow-[0_0_30px_rgba(16,185,129,0.2)]">
          <CheckCircle2 className="w-10 h-10" />
        </div>

        <div className="space-y-3">
          <span className="text-xs font-bold uppercase tracking-widest text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-full">
            Interview Completed
          </span>
          <h1 className="text-3xl md:text-4xl font-black text-white">
            Thank You for Interviewing!
          </h1>
          <p className="text-slate-400 text-sm md:text-base leading-relaxed max-w-md mx-auto">
            Your responses and interview recording have been securely submitted to the AI evaluation engine.
          </p>
        </div>

        <div className="bg-slate-800/60 border border-slate-700/60 rounded-2xl p-6 text-left space-y-4">
          <div className="flex items-start space-x-3">
            <Clock className="w-5 h-5 text-imperial shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-bold text-white">{isMock ? "Analyzing Responses" : "Profile Under Review"}</h4>
              <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                {isMock ? "Our AI assessment system is currently analyzing your spoken responses to generate your detailed feedback report." : "Our team and AI assessment system are currently analyzing your spoken responses and reviewing your application profile against the job criteria."}
              </p>
            </div>
          </div>

          <div className="flex items-start space-x-3 pt-3 border-t border-slate-700/50">
            <Building2 className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-bold text-white">Next Steps</h4>
              <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                {isMock ? "Your AI feedback report is currently being generated. You can track your progress on the Mock Interviews dashboard." : "The hiring team will evaluate all candidate submissions and directly update your application status. You can track your progress on your applications dashboard."}
              </p>
            </div>
          </div>
        </div>

        <button
          onClick={() => router.push(isMock ? "/student/mock-interviews" : "/student/applications")}
          className="w-full bg-imperial hover:bg-imperial/90 text-white font-bold py-4 px-8 rounded-xl transition-all shadow-[0_0_20px_rgba(42,92,232,0.3)] hover:scale-[1.02] flex items-center justify-center space-x-2 text-base"
        >
          <span>{isMock ? "View Mock Interview Results" : "Go to My Applications"}</span>
          <ArrowRight className="w-5 h-5" />
        </button>

      </div>
    </div>
  );
}
