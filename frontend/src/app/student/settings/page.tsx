"use client";
import { Settings } from "lucide-react";

export default function StudentSettings() {
  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
        <h2 className="text-xl font-bold mb-6 flex items-center space-x-2 text-slate-900">
          <Settings className="w-6 h-6 text-imperial" />
          <span>Account Settings</span>
        </h2>
        
        <div className="space-y-6 max-w-2xl">
          <div className="pb-6 border-b border-slate-200">
            <h3 className="text-lg font-medium text-slate-800 mb-4">Notifications</h3>
            <div className="space-y-4">
              <label className="flex items-center space-x-3 cursor-pointer">
                <input type="checkbox" defaultChecked className="w-4 h-4 rounded border-slate-300 bg-slate-50 text-imperial focus:ring-imperial" />
                <span className="text-slate-600">Email me when a new job matches my resume</span>
              </label>
              <label className="flex items-center space-x-3 cursor-pointer">
                <input type="checkbox" defaultChecked className="w-4 h-4 rounded border-slate-300 bg-slate-50 text-imperial focus:ring-imperial" />
                <span className="text-slate-600">Email me when my application status changes</span>
              </label>
            </div>
          </div>
          
          <div>
            <h3 className="text-lg font-medium text-red-600 mb-4">Danger Zone</h3>
            <button className="bg-red-50 hover:bg-red-100 border border-red-200 text-red-600 px-4 py-2 rounded-lg text-sm font-medium transition-colors">
              Delete Account
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
