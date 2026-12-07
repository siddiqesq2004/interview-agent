"use client";

import Link from "next/link";
import { motion, Variants } from "framer-motion";
import { GraduationCap, Video, CheckCircle2, ArrowRight, ShieldCheck } from "lucide-react";
import InterviewPreview from "@/components/InterviewPreview";

const EASE = [0.22, 1, 0.36, 1] as const;

export default function Home() {
  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.06 },
    },
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 12 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE } },
  };

  return (
    <div className="min-h-screen bg-imperial text-convolvulus overflow-hidden font-sans selection:bg-convolvulus selection:text-imperial">
      {/* Navigation */}
      <nav className="relative z-10 flex justify-between items-center gap-4 px-5 sm:px-6 md:px-8 py-5 max-w-7xl mx-auto">
        <Link href="/" className="flex items-center gap-2 sm:gap-3">
          <img src="/logo.png" alt="" className="w-8 h-8 sm:w-10 sm:h-10 object-contain" />
          <span className="hidden min-[360px]:inline text-[15px] sm:text-lg font-semibold tracking-tight whitespace-nowrap">Interview Agent</span>
        </Link>
        <div className="flex gap-3 sm:gap-6 items-center shrink-0">
          <Link href="/auth/login" className="text-sm whitespace-nowrap text-convolvulus/75 hover:text-convolvulus transition-colors">
            Sign in
          </Link>
          <Link
            href="/auth/register/student"
            className="text-sm bg-convolvulus text-imperial px-3 sm:px-4 py-2 rounded-lg font-medium hover:bg-white transition-[background-color,transform] active:scale-[0.98]"
          >
            Register
          </Link>
        </div>
      </nav>

      <main className="relative z-10 max-w-7xl mx-auto px-6 md:px-8 pb-24">
        {/* Hero Section */}
        <section className="grid lg:grid-cols-[1fr_1.1fr] gap-12 lg:gap-16 items-center pt-12 pb-24 lg:pt-16 lg:pb-32 lg:min-h-[calc(100vh-80px)]">
          <motion.div variants={containerVariants} initial="hidden" animate="visible">
            <motion.h1
              variants={itemVariants}
              className="text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.05] mb-6"
            >
              First-round interviews, run and scored by AI
            </motion.h1>

            <motion.p variants={itemVariants} className="text-lg md:text-xl text-convolvulus/75 leading-relaxed mb-10 max-w-xl">
              Upload your resume, get matched to roles, and take a proctored interview whenever you are ready.
              Companies see your answers and score. Your camera is on, but video is never recorded.
            </motion.p>

            <motion.div variants={itemVariants} className="flex flex-col sm:flex-row gap-3">
              <Link
                href="/auth/register/student"
                className="group inline-flex items-center justify-center gap-2 bg-convolvulus text-imperial px-6 py-3.5 rounded-lg font-medium hover:bg-white transition-[background-color,transform] active:scale-[0.98]"
              >
                <GraduationCap className="w-[18px] h-[18px]" strokeWidth={1.5} />
                Apply as a candidate
                <ArrowRight className="w-[18px] h-[18px] transition-transform group-hover:translate-x-0.5" strokeWidth={1.5} />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex items-center justify-center px-6 py-3.5 rounded-lg font-medium text-convolvulus border border-white/15 hover:bg-white/[0.06] transition-colors"
              >
                How it works
              </a>
            </motion.div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE, delay: 0.2 }}
          >
            <InterviewPreview />
          </motion.div>
        </section>

        {/* How It Works Section */}
        <motion.section
          id="how-it-works"
          className="py-20 border-t border-white/10 scroll-mt-8"
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
        >
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">How It Works</h2>
            <p className="text-convolvulus/70 max-w-2xl mx-auto">Our AI handles the heavy lifting, from parsing resumes to conducting first-round technical interviews automatically.</p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {/* Step 1 */}
            <div className="bg-white/5 border border-white/10 rounded-3xl p-8 backdrop-blur-sm hover:bg-white/10 transition-colors">
              <div className="w-14 h-14 bg-blue-500/20 rounded-2xl flex items-center justify-center mb-6">
                <span className="text-2xl font-bold text-blue-300">1</span>
              </div>
              <h3 className="text-xl font-bold mb-3">Post & Match</h3>
              <p className="text-convolvulus/70">Companies post job requirements. Students upload resumes. Our AI scores and ranks candidates instantly based on semantic matching.</p>
            </div>

            {/* Step 2 */}
            <div className="bg-white/5 border border-white/10 rounded-3xl p-8 backdrop-blur-sm hover:bg-white/10 transition-colors">
              <div className="w-14 h-14 bg-purple-500/20 rounded-2xl flex items-center justify-center mb-6">
                <span className="text-2xl font-bold text-purple-300">2</span>
              </div>
              <h3 className="text-xl font-bold mb-3">AI Interview</h3>
              <p className="text-convolvulus/70">Top candidates are invited to an automated text-based interview. The AI asks dynamic, technical questions tailored to the job description.</p>
            </div>

            {/* Step 3 */}
            <div className="bg-white/5 border border-white/10 rounded-3xl p-8 backdrop-blur-sm hover:bg-white/10 transition-colors">
              <div className="w-14 h-14 bg-emerald-500/20 rounded-2xl flex items-center justify-center mb-6">
                <span className="text-2xl font-bold text-emerald-300">3</span>
              </div>
              <h3 className="text-xl font-bold mb-3">Secure & Hire</h3>
              <p className="text-convolvulus/70">Interviews are securely proctored with random camera snapshots to prevent cheating. Companies review transcripts and hire the best.</p>
            </div>
          </div>
        </motion.section>

        {/* Features / Insights */}
        <motion.section 
          className="py-20"
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, delay: 0.2 }}
        >
          <div className="bg-gradient-to-br from-white/10 to-white/5 border border-white/10 rounded-[3rem] p-8 md:p-16 flex flex-col md:flex-row items-center justify-between gap-12 backdrop-blur-md relative overflow-hidden">
            <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-blue-500/20 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/3" />
            
            <div className="w-full md:w-1/2 relative z-10 space-y-8">
              <h2 className="text-3xl md:text-4xl font-bold leading-tight">
                Enterprise-Grade <br /> Candidate Proctoring
              </h2>
              <p className="text-convolvulus/80 text-lg">
                We ensure absolute integrity during the AI interview process. 
                Your camera is enabled, but video is <span className="font-bold text-white">not recorded or saved</span>. 
                Instead, random snapshot pictures are taken at irregular intervals.
              </p>
              
              <ul className="space-y-4">
                <li className="flex items-center space-x-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                  <span className="text-convolvulus/90">Identity verification before starting</span>
                </li>
                <li className="flex items-center space-x-3">
                  <ShieldCheck className="w-6 h-6 text-blue-400" />
                  <span className="text-convolvulus/90">Random interval snapshots (no continuous recording)</span>
                </li>
                <li className="flex items-center space-x-3">
                  <Video className="w-6 h-6 text-purple-400" />
                  <span className="text-convolvulus/90">Photos visible only to the hiring company</span>
                </li>
              </ul>
            </div>
            
            <div className="w-full md:w-1/2 relative z-10">
              <div className="bg-imperial/80 border border-white/20 p-6 rounded-2xl shadow-2xl backdrop-blur-xl transform rotate-2 hover:rotate-0 transition-transform duration-500">
                <div className="flex items-center justify-between mb-4 border-b border-white/10 pb-4">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                      <GraduationCap className="w-5 h-5 text-convolvulus" />
                    </div>
                    <div>
                      <p className="font-semibold">Candidate Session</p>
                      <p className="text-xs text-convolvulus/60">Status: Proctored</p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2 bg-emerald-500/20 px-3 py-1 rounded-full">
                    <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="text-xs text-emerald-300 font-medium">Live</span>
                  </div>
                </div>
                <div className="space-y-4">
                  <div className="h-24 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center">
                    <Video className="w-8 h-8 text-convolvulus/30" />
                  </div>
                  <div className="h-4 w-3/4 rounded bg-white/10" />
                  <div className="h-4 w-1/2 rounded bg-white/10" />
                </div>
              </div>
            </div>
          </div>
        </motion.section>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/10 py-12 text-center text-convolvulus/50">
        <p>© 2026 Interview Agent. All rights reserved.</p>
      </footer>
    </div>
  );
}
