"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { Mic, Square, Play, Sparkles, AlertCircle, VideoOff, Loader2 } from "lucide-react";
import { createPortal } from "react-dom";

export default function InterviewRoomPage() {
  const params = useParams();
  const router = useRouter();
  const interviewId = params?.id as string;
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  
  const [mounted, setMounted] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false); // true from Enter press until next question arrives
  const [aiState, setAiState] = useState<string>("CONNECTING");
  const [aiText, setAiText] = useState<string>("Connecting to AI Interviewer...");
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [currentQuestionId, setCurrentQuestionId] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  
  // Proctoring States
  const [warnings, setWarnings] = useState(0);
  const [isDisqualified, setIsDisqualified] = useState(false);
  
  useEffect(() => {
    setMounted(true);
  }, []);
  
  // Connect to WebSocket
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token || !interviewId) return;

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const host = window.location.host;
    const wsUrl = `${protocol}//${host}/api/v1/interviews/${interviewId}/ws`;
    
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setAiState("CONNECTED");
      setErrorMessage(null);
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        
        if (data.type === "error") {
          setErrorMessage(data.message);
          setAiState("ERROR");
        } else if (data.type === "status") {
          setAiState(data.status);
        } else if (data.type === "ai_speech") {
          setAiText(data.text);
          if (data.state) setAiState(data.state);
          if (data.question_id) setCurrentQuestionId(data.question_id);
          // Reset submitted state when new question arrives
          setIsSubmitted(false);
          
          if (data.audio_b64) {
            setIsAiSpeaking(true);
            const audioSrc = `data:audio/wav;base64,${data.audio_b64}`;
            if (audioRef.current) {
              audioRef.current.src = audioSrc;
              audioRef.current.play().catch(e => console.error("Audio play failed", e));
            }
          }
        } else if (data.type === "transcript") {
          // Auto-proceed to next question
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: "next_question" }));
          }
        }
      } catch (err) {
        console.error("Failed to parse WS message", err);
      }
    };

    ws.onerror = (error) => {
      console.error("WebSocket error", error);
      setAiState(prev => prev === "ERROR" ? "ERROR" : "ERROR_WS");
    };

    ws.onclose = () => {
      setAiState(prev => prev === "ERROR" ? "ERROR" : "DISCONNECTED");
    };

    // Keep connection alive against Nginx 60s timeout
    const pingInterval = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ action: "ping" }));
      }
    }, 20000); // Send ping every 20 seconds

    return () => {
      clearInterval(pingInterval);
      ws.close();
    };
  }, [interviewId, isDisqualified]);

  // Setup Webcam
  useEffect(() => {
    let isMounted = true;
    let localStream: MediaStream | null = null;
    
    async function setupCamera() {
      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (isMounted) {
          localStream = mediaStream;
          setStream(mediaStream);
        } else {
          // Component unmounted while waiting for camera
          mediaStream.getTracks().forEach(track => track.stop());
        }
      } catch (err) {
        console.error("Failed to access camera", err);
      }
    }
    setupCamera();
    
    return () => {
      isMounted = false;
      if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  // Video stream attachment is handled via callback ref on the video element

  // Proctoring: Tab Switching Detection
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && !isDisqualified && aiState !== "CONCLUSION" && aiState !== "DISCONNECTED" && aiState !== "CONNECTING") {
        setWarnings(prev => {
          const newWarnings = prev + 1;
          if (newWarnings >= 2) {
            setIsDisqualified(true);
            if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
               wsRef.current.send(JSON.stringify({ action: "disqualify" }));
            }
          } else {
            if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
              wsRef.current.send(JSON.stringify({ action: "tab_warning", warning_count: newWarnings }));
            }
            alert("⚠️ PROCTORING WARNING (1/2): Tab switching is strictly prohibited! One more warning and your interview will be immediately terminated.");
          }
          return newWarnings;
        });
      }
    };
    
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [isDisqualified, aiState]);

  const aiStateRef = useRef(aiState);
  useEffect(() => {
    aiStateRef.current = aiState;
  }, [aiState]);

  // Proctoring: Random Snapshots
  useEffect(() => {
    if (isDisqualified) return;
    
    let timerId: NodeJS.Timeout;
    
    const takeSnapshot = () => {
      const currentAiState = aiStateRef.current;
      if (currentAiState === "CONCLUSION" || currentAiState === "DISCONNECTED" || currentAiState === "CONNECTING" || currentAiState === "ERROR") {
        return; // stop taking snapshots
      }

      if (videoRef.current && wsRef.current?.readyState === WebSocket.OPEN) {
        const canvas = document.createElement("canvas");
        canvas.width = videoRef.current.videoWidth || 640;
        canvas.height = videoRef.current.videoHeight || 480;
        const ctx = canvas.getContext("2d");
        if (ctx && canvas.width > 0) {
          ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
          const imageB64 = canvas.toDataURL("image/jpeg", 0.6);
          wsRef.current.send(JSON.stringify({
            action: "snapshot",
            image_b64: imageB64
          }));
        }
      }
      
      const randomTime = Math.floor(Math.random() * 10000) + 10000;
      timerId = setTimeout(takeSnapshot, randomTime);
    };
    
    timerId = setTimeout(takeSnapshot, 5000);
    
    return () => clearTimeout(timerId);
  }, [isDisqualified]);

  const handleAudioEnded = () => {
    setIsAiSpeaking(false);
    if (aiState.includes("QUESTION") && stream && !isRecording) {
      setTimeout(() => {
        startRecording();
      }, 500);
    }
  };

  const startRecording = useCallback(() => {
    if (!stream) {
      alert("Camera or microphone is not connected.");
      return;
    }
    
    try {
      setIsSubmitted(false);
      
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      
      const audioChunks: Blob[] = [];
      
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunks.push(event.data);
        }
      };
      
      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunks);
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = () => {
          const base64Audio = reader.result as string;
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({
              action: "answer",
              audio_b64: base64Audio,
              question_id: currentQuestionId
            }));
          }
        };
      };
      
      mediaRecorder.start();
      setIsRecording(true);
    } catch (e: any) {
      console.error("Recording error:", e);
      alert("Microphone error: " + e.message);
    }
  }, [stream, currentQuestionId]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      setIsSubmitted(true); // Immediately hide buttons
    }
  }, [isRecording]);

  // Handle Enter key to submit answer
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter" && isRecording) {
        e.preventDefault();
        stopRecording();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isRecording, stopRecording]);

  const nextQuestion = () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      setIsSubmitted(false);
      wsRef.current.send(JSON.stringify({ action: "next_question" }));
    }
  };

  if (isDisqualified) {
    const content = (
      <div className="fixed inset-0 z-[99999] bg-red-950 flex flex-col items-center justify-center p-8 text-center font-sans">
        <AlertCircle className="w-24 h-24 text-red-500 mb-6 animate-pulse" />
        <h1 className="text-4xl md:text-5xl font-black text-white mb-4">INTERVIEW TERMINATED</h1>
        <p className="text-red-200 text-xl max-w-2xl">
          You have been disqualified for repeatedly switching tabs or navigating away from the interview screen. 
          This violation has been recorded and your interview has been marked as failed.
        </p>
        <button 
          onClick={() => router.push('/student/applications')}
          className="mt-10 bg-red-600 hover:bg-red-500 text-white font-bold py-4 px-8 rounded-xl shadow-lg"
        >
          Return to Dashboard
        </button>
      </div>
    );
    if (!mounted) return null;
    return createPortal(content, document.body);
  }

  // Determine what to show in the control area (bottom-right overlay)
  const renderControls = () => {
    if (aiState === "INTRODUCTION") {
      return (
        <button
          onClick={nextQuestion}
          className="w-full max-w-xs bg-imperial hover:bg-imperial/90 text-white font-bold py-4 px-8 rounded-xl transition-all shadow-[0_0_20px_rgba(42,92,232,0.3)] hover:shadow-[0_0_30px_rgba(42,92,232,0.5)] flex items-center justify-center"
        >
          I am Ready <Play className="w-5 h-5 ml-2" />
        </button>
      );
    }
    
    if (aiState.includes("QUESTION")) {
      // After submitting, show processing indicator
      if (isSubmitted) {
        return (
          <div className="flex items-center space-x-3 text-blue-400 animate-pulse">
            <Loader2 className="w-6 h-6 animate-spin" />
            <span className="font-medium">Processing your answer...</span>
          </div>
        );
      }
      
      // While AI is speaking, show waiting text
      if (isAiSpeaking) {
        return (
          <div className="text-slate-400 text-sm animate-pulse">
            Listen to the question...
          </div>
        );
      }
      
      // Recording or ready to record
      return (
        <div className="flex flex-col items-center space-y-3 w-full max-w-xs">
          <button
            onClick={isRecording ? stopRecording : startRecording}
            className={`w-full font-bold py-4 px-6 rounded-xl transition-all shadow-lg flex items-center justify-center ${
              isRecording 
                ? 'bg-red-500 hover:bg-red-600 text-white shadow-[0_0_20px_rgba(239,68,68,0.4)]' 
                : 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-[0_0_20px_rgba(16,185,129,0.3)]'
            }`}
          >
            {isRecording ? (
              <><Square className="w-5 h-5 mr-2 fill-current" /> Submit Answer (Enter)</>
            ) : (
              <><Mic className="w-5 h-5 mr-2" /> Start Recording</>
            )}
          </button>

          {!isRecording && (
            <button
              onClick={nextQuestion}
              className="w-full bg-slate-800 hover:bg-slate-700 text-white font-bold py-3 px-6 rounded-xl transition-all text-sm"
            >
              Skip Question
            </button>
          )}
        </div>
      );
    }
    
    if (aiState === "CONCLUSION") {
      return (
        <button
          onClick={() => router.push(`/student/interviews/${interviewId}/result`)}
          className="w-full max-w-xs bg-imperial hover:bg-imperial/90 text-white font-bold py-4 px-6 rounded-xl transition-all shadow-[0_0_20px_rgba(42,92,232,0.3)]"
        >
          View Results
        </button>
      );
    }
    
    if (aiState === "ERROR") {
      return (
        <div className="text-center max-w-xs">
          <div className="text-red-400 bg-red-900/20 p-4 rounded-xl border border-red-500/30">
            <p className="font-bold mb-2">Interview Error</p>
            <p className="text-sm">{errorMessage || "An unexpected error occurred."}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-4 w-full bg-slate-800 hover:bg-slate-700 text-white font-bold py-2 px-4 rounded-lg text-sm"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    if (aiState === "DISCONNECTED") {
      return (
        <div className="text-center max-w-xs">
          <div className="text-red-400 bg-red-900/20 p-4 rounded-xl border border-red-500/30 flex flex-col items-center">
            <AlertCircle className="w-8 h-8 text-red-400 mb-2" />
            <p className="font-bold mb-1">Connection Lost</p>
            <p className="text-sm">Your internet connection dropped or the server timed out. Please refresh to continue.</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-4 w-full bg-slate-800 hover:bg-slate-700 text-white font-bold py-2 px-4 rounded-lg text-sm"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    
    return (
      <div className="text-center text-slate-500 text-sm animate-pulse">
        <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
        Waiting for AI...
      </div>
    );
  };

  const content = (
    <div className="fixed inset-0 z-[99999] bg-slate-900 flex flex-col font-sans overflow-hidden">
      {/* Hidden audio element for AI voice */}
      <audio ref={audioRef} onEnded={handleAudioEnded} className="hidden" />

      {/* Header */}
      <header className="bg-slate-950/80 backdrop-blur-md border-b border-slate-800 p-4 flex justify-between items-center z-20 shadow-lg">
        <div className="flex items-center text-white">
          <Sparkles className="w-5 h-5 text-imperial mr-2" />
          <span className="font-bold">AI Technical Interview</span>
        </div>
        <div className="flex items-center space-x-3">
          {isRecording && (
            <span className="flex items-center px-3 py-1 rounded-full text-xs font-bold bg-red-500/20 text-red-400 animate-pulse">
              <span className="w-2 h-2 bg-red-500 rounded-full mr-2"></span>
              REC
            </span>
          )}
          <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
            aiState.includes("QUESTION") ? "bg-emerald-500/20 text-emerald-400" :
            aiState === "INTRODUCTION" ? "bg-blue-500/20 text-blue-400" :
            aiState === "CONCLUSION" ? "bg-purple-500/20 text-purple-400" :
            aiState === "ERROR" ? "bg-red-500/20 text-red-400" :
            "bg-slate-700 text-slate-300"
          }`}>
            {aiState.replace("_", " ")}
          </span>
        </div>
      </header>

      {/* Full-screen Video Area */}
      <main className="flex-1 relative min-h-0">
        {/* Video fills the entire area */}
        <div className="absolute inset-0 bg-black">
          {stream ? (
            <video 
              ref={(node) => {
                videoRef.current = node;
                if (node && stream && node.srcObject !== stream) {
                  node.srcObject = stream;
                  node.onloadedmetadata = () => {
                    node.play().catch(console.error);
                  };
                }
              }}
              autoPlay 
              playsInline 
              muted 
              style={{ transform: "scaleX(-1)" }}
              className="w-full h-full object-contain"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-slate-500">
              <VideoOff className="w-16 h-16 mb-4 opacity-50" />
              <p>Camera is off or loading...</p>
            </div>
          )}
        </div>

        {/* AI Subtitles Overlay - bottom center */}
        <div className="absolute bottom-28 left-4 right-4 flex justify-center pointer-events-none z-10">
          <div className={`max-w-3xl bg-black/70 backdrop-blur-md px-6 py-4 rounded-2xl border border-white/10 transition-all duration-500 ${isAiSpeaking ? 'opacity-100 translate-y-0 scale-100' : 'opacity-80 translate-y-2 scale-95'}`}>
            <div className="flex items-center mb-2">
              <div className={`w-2 h-2 rounded-full mr-2 ${isAiSpeaking ? 'bg-imperial animate-pulse' : 'bg-slate-500'}`}></div>
              <span className="text-imperial font-bold text-xs uppercase tracking-widest">AI Interviewer</span>
            </div>
            <p className="text-white text-lg md:text-xl font-medium leading-relaxed drop-shadow-lg">
              {aiText}
            </p>
          </div>
        </div>

        {/* Controls Overlay - bottom center, below subtitles */}
        <div className="absolute bottom-4 left-0 right-0 flex justify-center z-10">
          <div className="bg-slate-950/70 backdrop-blur-md rounded-2xl px-6 py-4 border border-white/10">
            {renderControls()}
          </div>
        </div>
      </main>
    </div>
  );
  
  if (!mounted) return null;
  return createPortal(content, document.body);
}
