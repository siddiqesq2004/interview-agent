"use client";
import { Settings, Upload } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

export default function SettingsPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const fetchProfile = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        router.push("/auth/login");
        return;
      }
      try {
        const res = await fetch("/api/v1/company/me", {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setProfile(data);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, [router]);

  const handlePicUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    const token = localStorage.getItem("token");
    
    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);
    
    try {
      const res = await fetch("/api/v1/auth/me/profile-picture", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      if (res.ok) {
        const data = await res.json();
        setProfile((prev: any) => ({ ...prev, profile_pic_url: data.url }));
        localStorage.setItem("profile_pic", data.url);
        window.dispatchEvent(new Event("storage"));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return <div className="p-8">Loading settings...</div>;
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex justify-between items-center border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 flex items-center space-x-2">
            <Settings className="w-8 h-8 text-imperial" />
            <span>Settings</span>
          </h1>
          <p className="text-slate-600 mt-1">Manage your company profile and preferences.</p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm max-w-3xl">
        <h3 className="text-lg font-bold text-slate-900 mb-6 border-b border-slate-100 pb-4">Company Profile</h3>
        
        <div className="flex flex-col md:flex-row gap-8">
          {/* Logo Upload Section */}
          <div className="flex flex-col items-center space-y-4">
            <div className="relative group">
              <div className="w-32 h-32 rounded-2xl border-4 border-slate-50 overflow-hidden bg-slate-100 flex items-center justify-center relative shadow-sm">
                {profile?.profile_pic_url ? (
                  <img src={profile.profile_pic_url} alt="Company Logo" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-4xl font-bold text-slate-300 uppercase">{profile?.name?.charAt(0)}</span>
                )}
                <button
                  type="button"
                  aria-label="Change company logo"
                  className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="w-6 h-6 text-white mb-1" />
                  <span className="text-xs text-white font-medium">{uploading ? "Uploading..." : "Change Logo"}</span>
                </button>
              </div>
              <input 
                type="file" 
                accept="image/*" 
                className="hidden" 
                ref={fileInputRef} 
                onChange={handlePicUpload} 
              />
            </div>
            <p className="text-xs text-slate-500 font-medium text-center">
              Click to update<br/>company logo
            </p>
          </div>

          {/* Form Fields */}
          <div className="flex-1 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="md:col-span-2">
                <label htmlFor="company-name" className="block text-sm font-medium text-slate-600 mb-1">Company Name</label>
                <input id="company-name" type="text" disabled value={profile?.name || ""} className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-2 text-slate-600 opacity-80 cursor-not-allowed" />
              </div>
              <div>
                <label htmlFor="official-email" className="block text-sm font-medium text-slate-600 mb-1">Official Email</label>
                <input id="official-email" type="email" disabled value={profile?.official_email || ""} className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-2 text-slate-600 opacity-80 cursor-not-allowed" />
              </div>
              <div>
                <label htmlFor="phone-number" className="block text-sm font-medium text-slate-600 mb-1">Phone Number</label>
                <input id="phone-number" type="text" disabled value={profile?.phone || ""} className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-2 text-slate-600 opacity-80 cursor-not-allowed" />
              </div>
            </div>
            
            <button disabled className="bg-imperial/50 text-white/80 px-6 py-2 rounded-lg text-sm font-medium cursor-not-allowed">
              Save Changes
            </button>
            <p className="text-xs text-slate-500 mt-2">Core details are currently locked. Contact admin support to change them.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
