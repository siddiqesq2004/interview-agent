"use client";
import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Trophy, Medal, Flame } from "lucide-react";

interface LeaderboardEntry {
  rank: number;
  name: string;
  current_streak: number;
  total_points: number;
  is_me: boolean;
}

export default function LeaderboardPage() {
  const router = useRouter();
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLeaderboard = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        router.push("/auth/login");
        return;
      }
      try {
        const res = await fetch("/api/v1/gamification/leaderboard", { 
          headers: { Authorization: `Bearer ${token}` } 
        });
        if (res.ok) setLeaderboard(await res.json());
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    fetchLeaderboard();
  }, [router]);

  const topThree = leaderboard.slice(0, 3);
  const rest = leaderboard.slice(3);

  // Helper to generate initials
  const getInitials = (name: string) => {
    if (name === "You") return "YO";
    return name.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase();
  };

  return (
    <div className="p-8 pb-20 max-w-5xl mx-auto min-h-screen bg-slate-50/50">
      <div className="flex justify-between items-center mb-12">
        <div>
          <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight flex items-center">
            Leaderboard
            <Trophy className="w-8 h-8 ml-3 text-amber-500" />
          </h1>
          <p className="text-slate-600 mt-2 text-lg">Compete daily, climb the ranks, and sharpen your skills.</p>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 space-y-4">
          <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></div>
          <p className="text-slate-500">Loading rankings...</p>
        </div>
      ) : leaderboard.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center shadow-sm border border-slate-200">
          <p className="text-slate-500">No leaderboard data available yet. Start practicing!</p>
        </div>
      ) : (
        <div className="animate-in fade-in slide-in-from-bottom-8 duration-700">
          
          {/* PODIUM SECTION */}
          {topThree.length > 0 && (
            <div className="flex justify-center items-end h-72 mb-16 space-x-2 md:space-x-6">
              {/* Rank 2 */}
              {topThree[1] && (
                <div className="flex flex-col items-center animate-in zoom-in slide-in-from-bottom-8 duration-700 delay-100">
                  <div className="relative mb-4">
                    <div className="w-16 h-16 md:w-20 md:h-20 bg-slate-200 border-4 border-slate-300 rounded-full flex items-center justify-center shadow-lg z-10 relative text-xl font-bold text-slate-600">
                      {getInitials(topThree[1].name)}
                    </div>
                    <div className="absolute -top-3 -right-3 bg-white rounded-full p-1 shadow-sm">
                      <Medal className="w-6 h-6 text-slate-400" />
                    </div>
                  </div>
                  <div className="w-24 md:w-32 bg-gradient-to-t from-slate-200 to-slate-100 h-32 rounded-t-xl border border-slate-200 flex flex-col items-center justify-start pt-4 shadow-inner relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-full h-1 bg-slate-300"></div>
                    <span className="text-3xl font-black text-slate-400 opacity-50">2</span>
                    <span className={`font-bold mt-2 truncate w-full text-center px-2 ${topThree[1].is_me ? "text-indigo-600" : "text-slate-700"}`}>
                      {topThree[1].name}
                    </span>
                    <span className="text-sm font-semibold text-slate-500">{topThree[1].total_points} pts</span>
                  </div>
                </div>
              )}

              {/* Rank 1 */}
              {topThree[0] && (
                <div className="flex flex-col items-center animate-in zoom-in slide-in-from-bottom-12 duration-700 z-10">
                  <div className="relative mb-4">
                    <div className="absolute -inset-1 bg-amber-400 rounded-full blur opacity-40 animate-pulse"></div>
                    <div className="w-20 h-20 md:w-24 md:h-24 bg-amber-100 border-4 border-amber-400 rounded-full flex items-center justify-center shadow-xl relative z-10 text-2xl font-bold text-amber-700">
                      {getInitials(topThree[0].name)}
                    </div>
                    <div className="absolute -top-4 -right-4 bg-white rounded-full p-1.5 shadow-md z-20">
                      <Trophy className="w-8 h-8 text-amber-500" />
                    </div>
                  </div>
                  <div className="w-28 md:w-36 bg-gradient-to-t from-amber-200 to-amber-50 h-40 rounded-t-xl border border-amber-200 flex flex-col items-center justify-start pt-4 shadow-inner relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-full h-1 bg-amber-400"></div>
                    <span className="text-4xl font-black text-amber-500 opacity-50">1</span>
                    <span className={`font-bold mt-2 truncate w-full text-center px-2 ${topThree[0].is_me ? "text-indigo-600" : "text-slate-800"}`}>
                      {topThree[0].name}
                    </span>
                    <span className="text-sm font-bold text-amber-700">{topThree[0].total_points} pts</span>
                  </div>
                </div>
              )}

              {/* Rank 3 */}
              {topThree[2] && (
                <div className="flex flex-col items-center animate-in zoom-in slide-in-from-bottom-6 duration-700 delay-200">
                  <div className="relative mb-4">
                    <div className="w-16 h-16 md:w-20 md:h-20 bg-orange-100 border-4 border-orange-300 rounded-full flex items-center justify-center shadow-lg z-10 relative text-xl font-bold text-orange-700">
                      {getInitials(topThree[2].name)}
                    </div>
                    <div className="absolute -top-3 -right-3 bg-white rounded-full p-1 shadow-sm">
                      <Medal className="w-6 h-6 text-orange-400" />
                    </div>
                  </div>
                  <div className="w-24 md:w-32 bg-gradient-to-t from-orange-100 to-orange-50 h-24 rounded-t-xl border border-orange-200 flex flex-col items-center justify-start pt-4 shadow-inner relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-full h-1 bg-orange-300"></div>
                    <span className="text-3xl font-black text-orange-400 opacity-50">3</span>
                    <span className={`font-bold mt-2 truncate w-full text-center px-2 ${topThree[2].is_me ? "text-indigo-600" : "text-slate-700"}`}>
                      {topThree[2].name}
                    </span>
                    <span className="text-sm font-semibold text-slate-500">{topThree[2].total_points} pts</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* REST OF LEADERBOARD */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="divide-y divide-slate-100">
              {rest.map((entry) => (
                <div 
                  key={entry.rank} 
                  className={`flex items-center justify-between p-5 transition-colors hover:bg-slate-50 ${
                    entry.is_me ? "bg-indigo-50/50" : ""
                  }`}
                >
                  <div className="flex items-center space-x-5">
                    <div className="w-8 font-bold text-slate-400 text-lg text-center">
                      {entry.rank}
                    </div>
                    <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-600 border border-slate-200">
                      {getInitials(entry.name)}
                    </div>
                    <div>
                      <p className={`font-bold text-lg ${entry.is_me ? "text-indigo-700" : "text-slate-800"}`}>
                        {entry.name} {entry.is_me && <span className="text-xs font-normal bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full ml-2">YOU</span>}
                      </p>
                      <p className="text-sm text-slate-500 font-medium">{entry.total_points} Points</p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2 bg-orange-50 px-4 py-2 rounded-full border border-orange-100">
                    <Flame className="w-5 h-5 text-orange-500" />
                    <span className="font-bold text-orange-700">{entry.current_streak} Day Streak</span>
                  </div>
                </div>
              ))}
            </div>
            {rest.length === 0 && topThree.length > 0 && (
              <div className="p-6 text-center text-slate-500">
                You're the only one here! Tell your friends to join.
              </div>
            )}
          </div>

        </div>
      )}
    </div>
  );
}
