"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function DashboardRedirect() {
  const router = useRouter();

  useEffect(() => {
    const checkRole = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        router.replace("/auth/login");
        return;
      }

      // Try student
      try {
        const studentRes = await fetch("/api/v1/students/me", {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (studentRes.ok) {
          router.replace("/student/dashboard");
          return;
        }
      } catch (e) {}

      // Try company
      try {
        const companyRes = await fetch("/api/v1/company/me", {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (companyRes.ok) {
          router.replace("/company/dashboard");
          return;
        }
      } catch (e) {}

      // Try admin
      try {
        const adminRes = await fetch("/api/v1/admin/analytics", {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (adminRes.ok) {
          router.replace("/admin/dashboard");
          return;
        }
      } catch (e) {}

      // Fallback
      router.replace("/auth/login");
    };

    checkRole();
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white">
      <div className="animate-pulse flex flex-col items-center">
        <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4"></div>
        <p>Loading your dashboard...</p>
      </div>
    </div>
  );
}
