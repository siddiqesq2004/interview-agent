"use client";
import { useEffect, useState, useRef } from "react";
import { useRouter, useParams } from "next/navigation";
import { Play, BrainCircuit, CheckCircle2, Video, Mic, AlertCircle, UploadCloud, RotateCw } from "lucide-react";

export default function InterviewPrepPage() {
  const router = useRouter();
  const params = useParams();
  const interviewId = params?.id as string;
  const [status, setStatus] = useState<string>("IN_PROGRESS");
  const [questionCount, setQuestionCount] = useState(0);
  const [isReady, setIsReady] = useState(false);
  const [micTested, setMicTested] = useState(false);
  const [camTested, setCamTested] = useState(false);
  const [failureReason, setFailureReason] = useState<string | null>(null);
  const [applicationId, setApplicationId] = useState<number | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [modelsPreloading, setModelsPreloading] = useState(true);
  const [preloadProgress, setPreloadProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;
    
    // Start the download in the background
    fetch(`/api/v1/interviews/preload-models`, {
      headers: { Authorization: `Bearer ${token}` }
    }).catch(console.error);

    // Poll for status
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/v1/interviews/preload-status`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          if (data.status === "ready") {
            setModelsPreloading(false);
            clearInterval(interval);
          }
        }
      } catch (err) {
        console.error("Polling error:", err);
      }
    }, 5000); // Check every 5 seconds

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (modelsPreloading) {
      const interval = setInterval(() => {
        setPreloadProgress(prev => {
          if (prev >= 98) return prev; // Hold at 98% until truly done
          const increment = prev > 80 ? 0.2 : prev > 50 ? 1 : 3;
          return prev + increment;
        });
      }, 1000);
      return () => clearInterval(interval);
    } else {
      setPreloadProgress(100);
    }
  }, [modelsPreloading]);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.replace("/auth/login");
      return;
    }

    if (isReady || !interviewId) return;

    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/v1/interviews/${interviewId}/status`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setStatus(data.status);
          setQuestionCount(data.question_count);
          setFailureReason(data.failure_reason ?? null);
          setApplicationId(data.application_id ?? null);
          if (data.status === "FAILED") {
            clearInterval(interval);
          } else if (data.is_ready) {
            setIsReady(true);
            clearInterval(interval);
          }
        }
      } catch (err) {
        console.error("Polling error:", err);
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [interviewId, isReady, router]);

  const testMic = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (stream) {
        setMicTested(true);
        stream.getTracks().forEach(track => track.stop());
      }
    } catch (err) {
      alert("Microphone access denied. Please allow microphone access to proceed.");
    }
  };

  const testCam = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (stream) {
        setCamTested(true);
        stream.getTracks().forEach(track => track.stop());
      }
    } catch (err) {
      alert("Camera access denied. Please allow camera access to proceed.");
    }
  };

  const handleRetry = async () => {
    const token = localStorage.getItem("token");
    setRetrying(true);
    try {
      const res = await fetch(`/api/v1/interviews/${applicationId}/start`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        window.location.reload();
        return;
      }
      const errorData = await res.json();
      alert(errorData.detail || "Couldn't try again. Please try later.");
    } catch (err) {
      console.error(err);
      alert("Couldn't reach the server. Check your connection and try again.");
    }
    setRetrying(false);
  };

  const handleResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    if (file.type !== "application/pdf") {
      alert("Please upload a PDF file.");
      return;
    }
    
    const token = localStorage.getItem("token");
    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);
    
    try {
      const res = await fetch(`/api/v1/interviews/${interviewId}/resume`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      if (res.ok) {
        window.location.reload();
      } else {
        const errorData = await res.json();
        alert(errorData.detail || "Failed to upload resume.");
        setUploading(false);
      }
    } catch (err) {
      console.error(err);
      alert("An error occurred during upload.");
      setUploading(false);
    }
  };

  const resumeUnreadable = status === "FAILED" && failureReason === "RESUME_UNREADABLE";

  return (
    <div className="min-h-screen bg-convolvulus flex items-center justify-center p-6 font-sans">
      <div className="max-w-3xl w-full bg-white rounded-3xl shadow-xl overflow-hidden animate-in zoom-in-95 duration-500">
        
        {/* Header */}
        <div className="bg-imperial p-8 text-center text-white relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-white opacity-5 rounded-full -mr-20 -mt-20"></div>
          <div className="absolute bottom-0 left-0 w-40 h-40 bg-white opacity-5 rounded-full -ml-10 -mb-10"></div>
          
          <div className="w-20 h-20 bg-white/10 backdrop-blur-sm rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-inner border border-white/20">
            {isReady ? (
              <CheckCircle2 className="w-10 h-10 text-emerald-300 animate-pulse" />
            ) : (
              <BrainCircuit className="w-10 h-10 text-white animate-pulse" />
            )}
          </div>
          <h1 className="text-3xl font-black mb-2">
            {isReady ? "Your Interview is Ready" : "Preparing Your AI Interview"}
          </h1>
          <p className="text-blue-100 text-lg">
            {isReady 
              ? "We've prepared a personalized technical interview based on your resume." 
              : "Our AI is actively analyzing your profile against the job description..."}
          </p>
        </div>

        {/* Content */}
        <div className="p-8 md:p-12">
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Status Panel */}
            <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200">
              <h3 className="font-bold text-slate-800 mb-4 text-lg">AI Generation Status</h3>
              
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 flex items-center">
                    {resumeUnreadable ? (
                      <AlertCircle className="w-5 h-5 mr-2 text-red-500" />
                    ) : (
                      <CheckCircle2 className="w-5 h-5 mr-2 text-emerald-500" />
                    )}
                    Resume Parsed
                  </span>
                  <span className={`${resumeUnreadable ? "text-red-600" : "text-emerald-600"} font-bold text-sm`}>
                    {resumeUnreadable ? "Failed" : "Done"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 flex items-center">
                    <CheckCircle2 className="w-5 h-5 mr-2 text-emerald-500" /> Job Context Loaded
                  </span>
                  <span className="text-emerald-600 font-bold text-sm">Done</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 flex items-center">
                    {isReady ? (
                      <CheckCircle2 className="w-5 h-5 mr-2 text-emerald-500" />
                    ) : status === "FAILED" ? (
                      <AlertCircle className="w-5 h-5 mr-2 text-red-500" />
                    ) : (
                      <div className="w-5 h-5 mr-2 rounded-full border-2 border-imperial border-t-transparent animate-spin"></div>
                    )}
                    Crafting Questions
                  </span>
                  <span className={isReady ? "text-emerald-600 font-bold text-sm" : status === "FAILED" ? "text-red-600 font-bold text-sm" : "text-imperial font-bold text-sm"}>
                    {isReady ? "Done" : status === "FAILED" ? "Failed" : "In Progress"}
                  </span>
                </div>
              </div>
              
              <div className="flex flex-col space-y-2 mt-4 pt-4 border-t border-slate-200">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 flex items-center text-sm">
                    {modelsPreloading ? (
                      <div className="w-4 h-4 mr-2 rounded-full border-2 border-imperial border-t-transparent animate-spin"></div>
                    ) : (
                      <CheckCircle2 className="w-4 h-4 mr-2 text-emerald-500" />
                    )}
                    AI Environment Setup <span className="ml-1 text-xs text-slate-400 font-normal">(First-time only)</span>
                  </span>
                  <span className={!modelsPreloading ? "text-emerald-600 font-bold text-xs" : "text-imperial font-bold text-xs"}>
                    {!modelsPreloading ? "Ready" : `${Math.floor(preloadProgress)}%`}
                  </span>
                </div>
                {modelsPreloading && (
                  <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                    <div className="bg-imperial h-1.5 transition-all duration-1000 ease-out" style={{ width: `${preloadProgress}%` }}></div>
                  </div>
                )}
              </div>
              
              {!isReady && status !== "FAILED" && !modelsPreloading && (
                <div className="mt-6 pt-6 border-t border-slate-200">
                  <p className="text-center text-xs text-slate-500 font-medium uppercase tracking-wider">
                    Please wait a moment while AI prepares your interview
                  </p>
                </div>
              )}

              {status === "FAILED" && (
                <div className="mt-6 pt-6 border-t border-slate-200">
                  <div className="bg-red-50 text-red-700 p-4 rounded-xl border border-red-200 text-sm text-center font-medium mb-4">
                    {resumeUnreadable
                      ? "We couldn't read any text in your resume. Please upload a PDF with selectable text, not a scan or photo."
                      : "We couldn't create your questions this time. Your resume is fine, and this didn't use up an interview. Please try again."}
                  </div>
                  
                  {resumeUnreadable ? (
                    <>
                      <input 
                        type="file" 
                        accept="application/pdf" 
                        className="hidden" 
                        ref={fileInputRef}
                        onChange={handleResumeUpload}
                      />
                  
                      <button 
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploading}
                        className="w-full bg-imperial hover:bg-imperial/90 text-white px-4 py-3 rounded-xl font-bold transition-all shadow-md flex items-center justify-center disabled:opacity-50"
                      >
                        {uploading ? (
                          <div className="w-5 h-5 mr-2 rounded-full border-2 border-white border-t-transparent animate-spin"></div>
                        ) : (
                          <UploadCloud className="w-5 h-5 mr-2" />
                        )}
                        {uploading ? "Uploading & Analyzing..." : "Upload Resume (.pdf)"}
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={handleRetry}
                      disabled={retrying || applicationId === null}
                      className="w-full bg-imperial hover:bg-imperial/90 text-white px-4 py-3 rounded-xl font-bold transition-all shadow-md flex items-center justify-center disabled:opacity-50"
                    >
                      <RotateCw className={`w-5 h-5 mr-2 ${retrying ? "animate-spin" : ""}`} />
                      {retrying ? "Trying again..." : "Try again"}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Hardware Check */}
            <div className="space-y-4">
              <h3 className="font-bold text-slate-800 text-lg mb-2">Hardware Check</h3>
              <p className="text-sm text-slate-600 mb-4">You must test your camera and microphone before starting.</p>
              
              <button 
                onClick={testCam}
                className={`w-full flex items-center justify-between p-4 rounded-xl border-2 transition-all ${
                  camTested ? "border-emerald-500 bg-emerald-50 text-emerald-800" : "border-slate-200 hover:border-imperial hover:bg-slate-50 text-slate-700"
                }`}
              >
                <div className="flex items-center">
                  <Video className={`w-5 h-5 mr-3 ${camTested ? "text-emerald-500" : "text-slate-400"}`} />
                  <span className="font-bold">Test Camera</span>
                </div>
                {camTested && <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
              </button>

              <button 
                onClick={testMic}
                className={`w-full flex items-center justify-between p-4 rounded-xl border-2 transition-all ${
                  micTested ? "border-emerald-500 bg-emerald-50 text-emerald-800" : "border-slate-200 hover:border-imperial hover:bg-slate-50 text-slate-700"
                }`}
              >
                <div className="flex items-center">
                  <Mic className={`w-5 h-5 mr-3 ${micTested ? "text-emerald-500" : "text-slate-400"}`} />
                  <span className="font-bold">Test Microphone</span>
                </div>
                {micTested && <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
              </button>
            </div>
          </div>

          <div className="mt-10 pt-8 border-t border-slate-200 text-center">
            <button 
              onClick={() => router.push(`/student/interviews/${interviewId}/room`)}
              disabled={!isReady || !micTested || !camTested || modelsPreloading}
              className={`w-full md:w-auto px-12 py-4 rounded-xl font-bold text-lg transition-all shadow-lg flex items-center justify-center mx-auto ${
                isReady && micTested && camTested && !modelsPreloading
                  ? "bg-imperial hover:bg-imperial/90 text-white hover:scale-105" 
                  : "bg-slate-200 text-slate-400 cursor-not-allowed"
              }`}
            >
              <Play className="w-6 h-6 mr-2" />
              Begin Interview
            </button>
            
            {(!micTested || !camTested) && (
              <p className="text-sm text-amber-600 mt-4 flex items-center justify-center">
                <AlertCircle className="w-4 h-4 mr-1" />
                Please test your camera and microphone to unlock the button.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
