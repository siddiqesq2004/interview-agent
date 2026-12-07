"use client";

import Link from "next/link";
import { motion, Variants } from "framer-motion";
import { BrainCircuit, Building2, GraduationCap, Video, CheckCircle2, ArrowRight, ShieldCheck, Zap } from "lucide-react";

const FloatingShape = ({ delay = 0, duration = 15, size = "w-64 h-64", color = "bg-blue-500/20", initialPosition = { x: 0, y: 0 } }) => (
  <motion.div
    className={`absolute rounded-full blur-[100px] ${size} ${color} -z-10 pointer-events-none`}
    initial={initialPosition}
    animate={{
      x: [initialPosition.x, initialPosition.x + 100, initialPosition.x - 50, initialPosition.x],
      y: [initialPosition.y, initialPosition.y - 100, initialPosition.y + 50, initialPosition.y],
      scale: [1, 1.2, 0.9, 1],
    }}
    transition={{
      duration,
      repeat: Infinity,
      ease: "easeInOut",
      delay,
    }}
  />
);

export default function Home() {
  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.2,
      },
    },
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" } },
  };

  return (
    <div className="min-h-screen bg-imperial text-convolvulus overflow-hidden font-sans selection:bg-convolvulus selection:text-imperial">
      {/* Dynamic Background Elements */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <FloatingShape size="w-[800px] h-[800px]" color="bg-convolvulus/15" initialPosition={{ x: -200, y: -200 }} duration={25} />
        <FloatingShape size="w-[600px] h-[600px]" color="bg-blue-400/20" initialPosition={{ x: 800, y: 200 }} duration={20} delay={2} />
        <FloatingShape size="w-[500px] h-[500px]" color="bg-purple-400/15" initialPosition={{ x: 300, y: 600 }} duration={22} delay={5} />
      </div>

      {/* Navigation */}
      <nav className="relative z-10 flex justify-between items-center px-8 py-6 max-w-7xl mx-auto">
        <div className="flex items-center space-x-3">
          <img src="/logo.png" alt="Logo" className="w-16 h-16 object-contain" />
          <span className="text-2xl font-bold tracking-tight">Interview Agent</span>
        </div>
        <div className="flex space-x-6 items-center">
          <Link href="/auth/login" className="text-convolvulus/80 hover:text-white transition-colors font-medium">
            Sign In
          </Link>
          {/* <Link 
            href="/auth/register/company" 
            className="bg-convolvulus text-imperial px-6 py-2.5 rounded-full font-semibold hover:shadow-lg hover:shadow-white/20 transition-all active:scale-95"
          >
            Post a Job
          </Link> */}
          <Link 
            href="/auth/register/student" 
            className="bg-convolvulus text-imperial px-6 py-2.5 rounded-full font-semibold hover:shadow-lg hover:shadow-white/20 transition-all active:scale-95"
          >
            Register
          </Link>
        </div>
      </nav>

      <main className="relative z-10 max-w-7xl mx-auto px-8 pb-24">
        {/* Hero Section */}
        <motion.section 
          className="pt-20 pb-32 text-center max-w-4xl mx-auto"
          variants={containerVariants}
          initial="hidden"
          animate="visible"
        >
          <motion.div variants={itemVariants} className="inline-flex items-center space-x-2 bg-white/10 rounded-full px-4 py-1.5 mb-8 border border-white/20 backdrop-blur-md">
            <Zap className="w-4 h-4 text-blue-300" />
            <span className="text-sm font-medium text-blue-100">The Future of Hiring is Here — Auto-Deploy Test v1</span>
          </motion.div>
          
          <motion.h1 variants={itemVariants} className="text-5xl md:text-7xl font-extrabold tracking-tight mb-8 leading-tight">
            Next-Gen AI <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-convolvulus to-blue-300">
              Interview Agent
            </span>
          </motion.h1>
          
          <motion.p variants={itemVariants} className="text-xl md:text-2xl text-convolvulus/80 mb-12 leading-relaxed">
            Bridging the gap between top companies and exceptional students through intelligent AI matching and automated, proctored interviews.
          </motion.p>
          
          <motion.div variants={itemVariants} className="flex flex-col sm:flex-row justify-center items-center space-y-4 sm:space-y-0 sm:space-x-6">
            {/* <Link 
              href="/auth/register/company" 
              className="w-full sm:w-auto bg-convolvulus text-imperial px-8 py-4 rounded-full font-bold text-lg hover:shadow-[0_0_40px_rgba(245,242,243,0.3)] transition-all flex items-center justify-center space-x-2 group"
            >
              <Building2 className="w-5 h-5" />
              <span>Hire Top Talent</span>
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </Link> */}
            <Link 
              href="/auth/register/student" 
              className="w-full sm:w-auto bg-convolvulus text-imperial px-8 py-4 rounded-full font-bold text-lg hover:shadow-[0_0_40px_rgba(245,242,243,0.3)] transition-all flex items-center justify-center space-x-2 group"
            >
              <GraduationCap className="w-5 h-5" />
              <span>Apply as a Candidate</span>
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </Link>
          </motion.div>
        </motion.section>

        {/* How It Works Section */}
        <motion.section 
          className="py-20 border-t border-white/10"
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
