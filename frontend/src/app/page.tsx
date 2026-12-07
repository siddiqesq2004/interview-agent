"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, MotionConfig, Variants } from "framer-motion";
import { GraduationCap, ArrowRight, Building2, Menu, X } from "lucide-react";
import InterviewPreview from "@/components/InterviewPreview";
import ScreenFrame, { MONO } from "@/components/landing/ScreenFrame";
import FeatureRow from "@/components/landing/FeatureRow";
import Faq, { type FaqItem } from "@/components/landing/Faq";

const EASE = [0.22, 1, 0.36, 1] as const;

const NAV = [
  { href: "#students", label: "For students" },
  { href: "#companies", label: "For companies" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#faq", label: "FAQ" },
];

const STEPS = [
  { n: "01", title: "Upload your resume", body: "The AI scores it and lists what to improve." },
  { n: "02", title: "Get matched", body: "Every open role shows how well you fit." },
  { n: "03", title: "Interview by voice", body: "Answer out loud with your camera on. No video is recorded." },
  { n: "04", title: "Get shortlisted", body: "The company reads your report and moves you forward." },
];

const FAQ: FaqItem[] = [
  {
    q: "Is my interview video recorded?",
    a: "No. Your camera stays on during the interview, and the system takes still snapshots at random intervals instead of recording video.",
  },
  {
    q: "Who can see my snapshots?",
    a: "Only the company you are interviewing with. They appear in that company's proctoring log for your interview.",
  },
  {
    q: "Do I answer by speaking or typing?",
    a: "You answer out loud. The AI asks each question by voice, transcribes your answer, and scores it.",
  },
  {
    q: "What do I need to take an interview?",
    a: "A laptop or desktop with a camera and microphone, and a recent browser. A device check runs before every interview so you know everything works.",
  },
  {
    q: "Can I practice before a real interview?",
    a: "Yes. Start a mock interview built from your resume, then review your score, strengths and what to change. Every attempt is saved so you can see your progress.",
  },
  {
    q: "Where do the questions come from?",
    a: "They are generated from the job description and your resume, so each interview fits the role you applied for.",
  },
  {
    q: "How are candidates ranked for companies?",
    a: "Each applicant has a resume match score for the role and, after the interview, scores for fluency, conceptual understanding, technical accuracy and problem solving, plus an AI recommendation.",
  },
  {
    q: "How does a company get started?",
    a: "Register your company and our team reviews the account. Once it is approved you can post roles and start receiving ranked applicants.",
  },
];

export default function Home() {
  const [menuOpen, setMenuOpen] = useState(false);

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.06 } },
  };
  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 12 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE } },
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-convolvulus font-sans selection:bg-imperial selection:text-convolvulus">
        {/* ============ Hero (brand blue) ============ */}
        <div className="bg-imperial text-convolvulus overflow-hidden">
          <nav className="relative z-20 flex justify-between items-center gap-4 px-5 sm:px-6 md:px-8 py-5 max-w-7xl mx-auto">
            <Link href="/" className="flex items-center gap-2 sm:gap-3">
              <img src="/logo.png" alt="Interview Agent" className="w-8 h-8 sm:w-10 sm:h-10 object-contain" />
              <span className="hidden min-[360px]:inline text-[15px] sm:text-lg font-semibold tracking-tight whitespace-nowrap">
                Interview Agent
              </span>
            </Link>

            <div className="hidden md:flex items-center gap-8">
              {NAV.map((n) => (
                <a key={n.href} href={n.href} className="text-sm text-convolvulus/75 hover:text-convolvulus transition-colors">
                  {n.label}
                </a>
              ))}
            </div>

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
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-expanded={menuOpen}
                aria-label={menuOpen ? "Close menu" : "Open menu"}
                className="md:hidden -mr-1 p-1.5 rounded-md text-convolvulus/80 hover:text-convolvulus focus-visible:ring-2 focus-visible:ring-convolvulus/40 outline-none"
              >
                {menuOpen ? <X className="w-5 h-5" strokeWidth={1.5} /> : <Menu className="w-5 h-5" strokeWidth={1.5} />}
              </button>
            </div>
          </nav>

          {menuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: EASE }}
              className="md:hidden relative z-20 mx-5 mb-2 rounded-xl border border-white/10 bg-[#011670] p-2"
            >
              {NAV.map((n) => (
                <a
                  key={n.href}
                  href={n.href}
                  onClick={() => setMenuOpen(false)}
                  className="block rounded-lg px-3 py-2.5 text-[15px] text-convolvulus/85 hover:bg-white/[0.06]"
                >
                  {n.label}
                </a>
              ))}
            </motion.div>
          )}

          <main className="relative z-10 max-w-7xl mx-auto px-6 md:px-8">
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
                    href="#companies"
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg font-medium text-convolvulus border border-white/15 hover:bg-white/[0.06] transition-colors"
                  >
                    <Building2 className="w-[18px] h-[18px]" strokeWidth={1.5} />
                    For companies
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
          </main>
        </div>

        {/* ============ Students (light, zig-zag) ============ */}
        <section id="students" className="scroll-mt-4 py-24 md:py-32">
          <div className="max-w-7xl mx-auto px-6 md:px-8">
            <div className="max-w-2xl mb-16 md:mb-24">
              <p className={`${MONO} text-sm text-imperial mb-4`}>For students</p>
              <h2 className="text-3xl md:text-[44px] font-semibold tracking-tight leading-[1.1] text-[#0E1430]">
                Prepare, apply and interview in one place
              </h2>
              <p className="mt-5 text-lg text-[#4B5168] leading-relaxed">
                Everything between uploading your resume and hearing back from a company.
              </p>
            </div>

            <div className="space-y-24 md:space-y-32">
              <FeatureRow
                title="Know where you fit before you apply"
                body="Upload your resume once. The AI scores it, tells you what to improve, and shows a match percentage on every role, including openings pulled from job boards."
                points={[
                  "Resume score with specific suggestions",
                  "Match percentage on every role",
                  "Apply in one click and track every status",
                ]}
                visual={
                  <ScreenFrame
                    src="/landing/match-jobs.png" width={2304} height={1280} route="/student/jobs"
                    alt="Find Jobs screen showing roles with match percentages such as 94% for Software Engineer I"
                  />
                }
              />

              <FeatureRow
                reverse
                title="Practice on questions built from your resume"
                body="Start a mock interview whenever you like. Each attempt is scored, with notes on what went well and what to change next time."
                points={[
                  "Scores for fluency, concepts, technical depth and problem solving",
                  "Speaking tips, like leading with the answer",
                  "Every attempt saved, so you can see your progress",
                ]}
                visual={
                  <ScreenFrame
                    src="/landing/practice-mock.png" width={2304} height={1540} route="/student/mock-interviews"
                    alt="Mock interview history with the latest attempt scored 86 out of 100, strengths and improvements"
                  />
                }
              />

              <FeatureRow
                title="Check your setup, then answer out loud"
                body="Before a real interview starts, you test your camera and microphone. Then the AI asks each question by voice and scores your spoken answer."
                points={[
                  "Camera and microphone check before you begin",
                  "Questions generated from the job and your resume",
                  "Answers transcribed and scored, question by question",
                ]}
                visual={
                  <div className="mx-auto max-w-[560px]">
                    <ScreenFrame
                      src="/landing/setup-check.png" width={1552} height={1524} route="/student/interviews/prep"
                      alt="Interview ready screen with resume parsed, questions crafted, and camera and microphone tests passed"
                    />
                  </div>
                }
              />

              {/* Daily rhythm: two smaller tiles instead of another full row */}
              <div>
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-80px" }}
                  transition={{ duration: 0.5, ease: EASE }}
                  className="max-w-2xl mb-10"
                >
                  <h3 className="text-2xl md:text-3xl font-semibold tracking-tight text-[#0E1430]">Keep a daily rhythm</h3>
                  <p className="mt-4 text-base md:text-lg text-[#4B5168] leading-relaxed">
                    Small, steady practice between interviews.
                  </p>
                </motion.div>
                <div className="grid gap-6 lg:grid-cols-5">
                  <div className="lg:col-span-3 flex flex-col rounded-2xl border border-[#0E1430]/[0.08] bg-white p-6 md:p-8">
                    <h4 className="text-lg font-semibold text-[#0E1430]">A plan for today</h4>
                    <p className="mt-2 text-[15px] text-[#4B5168] leading-relaxed">
                      Three tasks a day, chosen from your latest interview and the roles you applied to.
                    </p>
                    <div className="relative mt-6 h-64 md:h-80 overflow-hidden rounded-xl border border-[#0E1430]/[0.06]">
                      <Image
                        src="/landing/daily-plan.png" fill sizes="(min-width: 1024px) 680px, 100vw"
                        alt="Daily prep plan focused on frontend testing basics with three tasks" className="object-cover object-left-top"
                      />
                    </div>
                  </div>
                  <div className="lg:col-span-2 flex flex-col rounded-2xl border border-[#0E1430]/[0.08] bg-white p-6 md:p-8">
                    <h4 className="text-lg font-semibold text-[#0E1430]">Streaks and a leaderboard</h4>
                    <p className="mt-2 text-[15px] text-[#4B5168] leading-relaxed">
                      Earn points for daily practice and see where you rank.
                    </p>
                    <div className="relative mt-6 h-64 md:h-80 overflow-hidden rounded-xl border border-[#0E1430]/[0.06]">
                      <Image
                        src="/landing/leaderboard.png" fill sizes="(min-width: 1024px) 460px, 100vw"
                        alt="Leaderboard with top three students on a podium and daily streaks" className="object-cover object-top"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============ Companies (brand blue band) ============ */}
        <section id="companies" className="scroll-mt-4 bg-imperial text-convolvulus py-24 md:py-32">
          <div className="max-w-7xl mx-auto px-6 md:px-8">
            <div className="max-w-2xl mb-16 md:mb-24">
              <p className={`${MONO} text-sm text-convolvulus/60 mb-4`}>For companies</p>
              <h2 className="text-3xl md:text-[44px] font-semibold tracking-tight leading-[1.1]">
                A ranked shortlist, not a pile of resumes
              </h2>
              <p className="mt-5 text-lg text-convolvulus/75 leading-relaxed">
                Post a role and every applicant arrives with a resume match, an AI interview score and a proctoring record.
              </p>
              <Link
                href="/auth/register/company"
                className="mt-8 inline-flex items-center gap-2 bg-convolvulus text-imperial px-5 py-3 rounded-lg font-medium hover:bg-white transition-[background-color,transform] active:scale-[0.98]"
              >
                Register your company
                <ArrowRight className="w-[18px] h-[18px]" strokeWidth={1.5} />
              </Link>
            </div>

            <div className="space-y-24 md:space-y-32">
              <FeatureRow
                tone="dark"
                title="Every candidate on one board"
                body="See resume match, interview score and proctoring status side by side. Filter by stage and move people forward in one click."
                points={["Shortlist, waitlist, hire or reject", "Filter by stage", "Clean proctoring flag on every card"]}
                visual={
                  <ScreenFrame
                    tone="dark" src="/landing/company-pipeline.png" width={2304} height={1280} route="/company/jobs/applications"
                    alt="Candidate pipeline with cards showing resume, AI interview and proctoring scores for each applicant"
                  />
                }
              />

              <FeatureRow
                tone="dark"
                reverse
                title="Read the interview, not just the score"
                body="Each report breaks the result into fluency, conceptual, technical and problem-solving scores, with a summary, strengths and gaps. The full transcript is one tab away."
                points={["AI recommendation for every candidate", "Question-by-question transcript and feedback", "Decide from the report itself"]}
                visual={
                  <ScreenFrame
                    tone="dark" src="/landing/company-report.png" width={2048} height={1506} route="/company/candidates/report"
                    alt="AI report for a candidate marked strong hire with an overall score of 86% and four sub-scores"
                  />
                }
              />

              <FeatureRow
                tone="dark"
                title="Proctored, not recorded"
                body="Candidates keep their camera on while the system takes still snapshots at random intervals. Nothing is filmed, and only your team sees the snapshots."
                points={["Timestamped webcam snapshots", "Clean or flagged record per interview", "No continuous video stored"]}
                visual={
                  <ScreenFrame
                    tone="dark" src="/landing/company-snapshots.png" width={2048} height={1116} route="/company/candidates/proctoring"
                    alt="Proctoring log with four timestamped webcam snapshots and a clean proctoring record"
                  />
                }
              />
            </div>
          </div>
        </section>

        {/* ============ How it works ============ */}
        <section id="how-it-works" className="scroll-mt-4 py-24 md:py-32">
          <div className="max-w-7xl mx-auto px-6 md:px-8">
            <h2 className="text-3xl md:text-[44px] font-semibold tracking-tight leading-[1.1] text-[#0E1430] max-w-2xl">
              From resume to shortlist in four steps
            </h2>
            <ol className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-[#0E1430]/[0.08] bg-[#0E1430]/[0.08] sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((s, i) => (
                <motion.li
                  key={s.n}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-60px" }}
                  transition={{ duration: 0.4, ease: EASE, delay: i * 0.06 }}
                  className="bg-white p-6 md:p-8"
                >
                  <span className={`${MONO} text-sm text-imperial`}>{s.n}</span>
                  <h3 className="mt-6 text-lg font-semibold text-[#0E1430]">{s.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-[#4B5168]">{s.body}</p>
                </motion.li>
              ))}
            </ol>
          </div>
        </section>

        {/* ============ FAQ ============ */}
        <section id="faq" className="scroll-mt-4 pb-24 md:pb-32">
          <div className="max-w-7xl mx-auto px-6 md:px-8 grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 className="text-3xl md:text-[44px] font-semibold tracking-tight leading-[1.1] text-[#0E1430]">
                Questions, answered
              </h2>
              <p className="mt-5 text-lg text-[#4B5168] leading-relaxed">
                What students and hiring teams ask before their first interview.
              </p>
            </div>
            <div className="lg:col-span-8">
              <Faq items={FAQ} />
            </div>
          </div>
        </section>

        {/* ============ Closing call to action ============ */}
        <section className="px-6 md:px-8 pb-24 md:pb-32">
          <div className="max-w-7xl mx-auto rounded-3xl bg-imperial text-convolvulus px-6 py-16 md:px-16 md:py-20 grid gap-10 lg:grid-cols-12 items-center">
            <div className="lg:col-span-7">
              <h2 className="text-3xl md:text-[44px] font-semibold tracking-tight leading-[1.1]">Start with your resume</h2>
              <p className="mt-5 text-lg text-convolvulus/75 leading-relaxed max-w-xl">
                Students get matched to roles and can practice before every interview. Companies get a scored shortlist for every role.
              </p>
            </div>
            <div className="lg:col-span-5 flex flex-col sm:flex-row lg:justify-end gap-3">
              <Link
                href="/auth/register/student"
                className="inline-flex items-center justify-center gap-2 bg-convolvulus text-imperial px-6 py-3.5 rounded-lg font-medium hover:bg-white transition-[background-color,transform] active:scale-[0.98]"
              >
                Apply as a candidate
              </Link>
              <Link
                href="/auth/register/company"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg font-medium border border-white/15 hover:bg-white/[0.06] transition-colors"
              >
                Register your company
              </Link>
            </div>
          </div>
        </section>

        {/* ============ Footer ============ */}
        <footer className="border-t border-[#0E1430]/[0.08]">
          <div className="max-w-7xl mx-auto px-6 md:px-8 py-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <Link href="/" className="inline-flex items-center gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-imperial">
                  <img src="/logo.png" alt="" className="h-6 w-6 object-contain" />
                </span>
                <span className="text-base font-semibold text-[#0E1430]">Interview Agent</span>
              </Link>
              <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-[#4B5168]">
                AI-run first-round interviews with resume matching and proctoring that never records video.
              </p>
            </div>
            <div className="lg:col-span-3">
              <p className="text-sm font-medium text-[#0E1430]">Product</p>
              <ul className="mt-4 space-y-3 text-[15px] text-[#4B5168]">
                {NAV.map((n) => (
                  <li key={n.href}>
                    <a href={n.href} className="hover:text-[#0E1430] transition-colors">{n.label}</a>
                  </li>
                ))}
              </ul>
            </div>
            <div className="lg:col-span-3">
              <p className="text-sm font-medium text-[#0E1430]">Account</p>
              <ul className="mt-4 space-y-3 text-[15px] text-[#4B5168]">
                <li><Link href="/auth/login" className="hover:text-[#0E1430] transition-colors">Sign in</Link></li>
                <li><Link href="/auth/register/student" className="hover:text-[#0E1430] transition-colors">Register as a student</Link></li>
                <li><Link href="/auth/register/company" className="hover:text-[#0E1430] transition-colors">Register your company</Link></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-[#0E1430]/[0.06]">
            <p className={`max-w-7xl mx-auto px-6 md:px-8 py-6 text-xs text-[#767C92] ${MONO}`}>
              © 2026 Interview Agent
            </p>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
