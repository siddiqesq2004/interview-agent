"use client";
import Link from "next/link";
import LegalStrip from "@/components/landing/LegalStrip";
import { usePathname, useRouter } from "next/navigation";
import { 
  LayoutDashboard, 
  UserCircle, 
  Briefcase, 
  Settings, 
  LogOut,
  ChevronRight,
  Search,
  GraduationCap,
  Calendar,
  Notebook,
  Trophy,
  Lock
} from "lucide-react";
import { useEffect, useState } from "react";
import { PlanAccess, PlanBadge, UpgradeBanner, LockedSection, sectionForPath, isLocked } from "@/components/PlanLock";

export default function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [student, setStudent] = useState<{name: string, college: string, profile_pic_url?: string, access?: PlanAccess} | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.push("/auth/login");
      return;
    }

    const fetchProfile = async () => {
      try {
        const res = await fetch("/api/v1/students/me", {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setStudent(data);
          if (data.profile_pic_url) {
            localStorage.setItem("profile_pic", data.profile_pic_url);
          }
        } else {
          router.push("/auth/login");
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchProfile();

    // Listen for cross-tab or cross-component profile picture updates
    const handleStorageChange = () => {
      const newPic = localStorage.getItem("profile_pic");
      if (newPic) {
        setStudent(prev => prev ? {...prev, profile_pic_url: newPic} : null);
      }
    };
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("profile_pic");
    router.push("/auth/login");
  };

  const navItems = [
    { name: "Overview", href: "/student/dashboard", icon: LayoutDashboard },
    { name: "Daily Prep Plan", href: "/student/daily-plan", icon: Calendar },
    { name: "Find Jobs", href: "/student/jobs", icon: Search },
    { name: "Mock Interviews", href: "/student/mock-interviews", icon: GraduationCap },
    { name: "Applications", href: "/student/applications", icon: Briefcase },
    { name: "My Notes", href: "/student/prep-notes", icon: Notebook },
    { name: "Leaderboard", href: "/student/leaderboard", icon: Trophy },
    { name: "My Profile", href: "/student/profile", icon: UserCircle },
    { name: "Settings", href: "/student/settings", icon: Settings },
  ];

  const access = student?.access;
  const currentSection = sectionForPath(pathname || "");
  const pageLocked = !!currentSection && isLocked(access, currentSection.section);

  // Free-week students land on Daily Prep, the one section open to them.
  useEffect(() => {
    if (pageLocked && currentSection?.section === "overview" && access?.open_sections.includes("daily_prep")) {
      router.replace("/student/daily-plan");
    }
  }, [pageLocked, currentSection, access, router]);

  if (!student) {
    return (
      <div className="min-h-screen bg-convolvulus flex flex-col items-center justify-center text-slate-900">
        <div className="w-8 h-8 border-4 border-imperial border-t-transparent rounded-full animate-spin mb-4"></div>
        <p className="text-slate-600">Loading Dashboard...</p>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-convolvulus text-slate-900 overflow-hidden font-sans">
      {/* Sidebar */}
      <aside className="w-72 bg-imperial flex flex-col hidden md:flex shadow-2xl z-20">
        {/* Brand */}
        <div className="p-6 border-b border-white/10 flex items-center space-x-3">
          <img src="/logo.png" alt="" className="w-14 h-14 object-contain" />
          <span className="text-xl font-bold text-white leading-tight">
            Interview Agent
          </span>
        </div>

        {/* User Mini Profile */}
        <div className="p-6">
          <div className="flex items-center space-x-4">
            {student.profile_pic_url ? (
              <img src={student.profile_pic_url} alt="Profile" className="w-12 h-12 rounded-full object-cover shadow-md bg-white" />
            ) : (
              <div className="w-12 h-12 rounded-full bg-white text-imperial flex items-center justify-center font-bold text-lg shadow-md">
                {student.name.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white truncate">{student.name}</p>
              <p className="text-xs text-blue-200 truncate">{student.college}</p>
            </div>
          </div>
          {access && <div className="mt-4"><PlanBadge access={access} /></div>}
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-4 space-y-2 overflow-y-auto scrollbar-hide mt-2">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            const sec = sectionForPath(item.href);
            const locked = !!sec && isLocked(access, sec.section);
            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex items-center justify-between px-4 py-3 rounded-xl transition-all duration-200 group ${
                  isActive 
                    ? "bg-white text-imperial shadow-md" 
                    : "text-blue-100 hover:bg-white/10 hover:text-white"
                }`}
              >
                <div className="flex items-center space-x-3">
                  <item.icon className={`w-5 h-5 ${isActive ? "text-imperial" : "text-blue-200 group-hover:text-white"}`} />
                  <span className="font-medium">{item.name}</span>
                </div>
                {locked ? (
                  <Lock className={`w-4 h-4 ${isActive ? "text-imperial" : "text-blue-300"}`} aria-label="Locked" />
                ) : (
                  isActive && <ChevronRight className="w-4 h-4 opacity-50" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Logout */}
        <div className="p-4 border-t border-white/10">
          <button
            onClick={handleLogout}
            className="flex items-center space-x-3 text-blue-200 hover:text-red-300 hover:bg-white/5 px-4 py-3 rounded-xl transition-colors w-full"
          >
            <LogOut className="w-5 h-5" />
            <span className="font-medium">Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col relative overflow-hidden bg-convolvulus">
        {/* Mobile Header */}
        <header className="md:hidden p-4 bg-imperial text-white shadow-md flex justify-between items-center z-10">
          <span className="font-bold flex items-center space-x-2">
            <img src="/logo.png" alt="" className="w-8 h-8 object-contain" />
            <span>Interview Agent</span>
          </span>
          <button type="button" aria-label="Sign out" onClick={handleLogout} className="p-2 text-blue-200">
            <LogOut className="w-5 h-5" />
          </button>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 md:p-10 relative">
          <div className="max-w-5xl mx-auto w-full relative z-10">
            {access && access.status !== "paid" && !pageLocked && <UpgradeBanner access={access} />}
            {pageLocked && access && currentSection ? (
              <LockedSection name={currentSection.name} access={access} />
            ) : (
              children
            )}
          </div>
          <LegalStrip className="mt-10" />
        </div>
      </main>
    </div>
  );
}
