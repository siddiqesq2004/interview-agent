"use client";
import Link from "next/link";
import LegalStrip from "@/components/landing/LegalStrip";
import { usePathname, useRouter } from "next/navigation";
import { 
  LayoutDashboard, 
  Briefcase, 
  Users, 
  Settings, 
  LogOut,
  ChevronRight,
  AlertTriangle
} from "lucide-react";
import { useEffect, useState } from "react";

interface Company {
  id: number;
  name: string;
  status: string;
}

export default function CompanyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [company, setCompany] = useState<{name: string, status: string, profile_pic_url?: string} | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.push("/auth/login");
      return;
    }

    const fetchProfile = async () => {
      try {
        const res = await fetch("/api/v1/company/me", {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setCompany(data);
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

    const handleStorageChange = () => {
      const newPic = localStorage.getItem("profile_pic");
      if (newPic) {
        setCompany(prev => prev ? {...prev, profile_pic_url: newPic} : null);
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
    { name: "Overview", href: "/company/dashboard", icon: LayoutDashboard },
    { name: "Jobs", href: "/company/jobs", icon: Briefcase },
    { name: "Candidates", href: "/company/candidates", icon: Users },
    { name: "Settings", href: "/company/settings", icon: Settings },
  ];

  if (!company) {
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

        {/* Company Mini Profile */}
        <div className="p-6">
          <div className="flex items-center space-x-4">
            {company.profile_pic_url ? (
              <img src={company.profile_pic_url} alt="Profile" className="w-12 h-12 rounded-full object-cover shadow-md bg-white" />
            ) : (
              <div className="w-12 h-12 rounded-full bg-white text-imperial flex items-center justify-center font-bold text-lg shadow-md uppercase">
                {company.name.charAt(0)}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white truncate">{company.name}</p>
              <div className="flex items-center mt-1">
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                  company.status === "APPROVED" ? "bg-emerald-500/20 text-emerald-300" :
                  company.status === "PENDING" ? "bg-amber-500/20 text-amber-300" :
                  "bg-red-500/20 text-red-300"
                }`}>
                  {company.status}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-4 space-y-2 overflow-y-auto mt-2">
          {navItems.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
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
                {isActive && <ChevronRight className="w-4 h-4 opacity-50" />}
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
            {company.status === "PENDING" ? (
              <div className="bg-white border border-amber-200 rounded-2xl p-8 shadow-sm text-center">
                <div className="w-16 h-16 bg-amber-50 text-amber-500 rounded-full flex items-center justify-center mx-auto mb-4">
                  <AlertTriangle className="w-8 h-8" />
                </div>
                <h2 className="text-2xl font-bold text-slate-900 mb-2">Account Pending Approval</h2>
                <p className="text-slate-600 max-w-lg mx-auto">
                  Your company account is currently under review by our administration team. You will be able to post jobs and review candidates once approved.
                </p>
              </div>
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
