import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { Grievances, Section } from "@/components/landing/LegalPage";
import { BUSINESS } from "@/components/landing/legal";

export const metadata: Metadata = {
  title: "Privacy policy · Interview Agent",
  description: "What personal data Interview Agent collects, why, who it is shared with, and your rights.",
};

const mail = <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a>;

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      intro={`This policy explains what personal data ${BUSINESS.product} collects, why we collect it, who we share it with and what you can ask us to do with it. It is written to meet India's Digital Personal Data Protection Act, 2023.`}
    >
      <Section title="Who we are">
        <p>
          {BUSINESS.product} ({BUSINESS.site}) is a product of {BUSINESS.company} (&ldquo;we&rdquo;, &ldquo;us&rdquo;). We decide how your
          personal data is used, which makes us the data fiduciary under the DPDP Act. You can reach us at {mail}.
        </p>
      </Section>

      <Section title="What we collect">
        <ul>
          <li><strong>Account details:</strong> your name, email address, password (stored only as a one-way hash) and college. If you add them to your profile: phone number, degree, department, graduation year and location. You can also add a profile picture.</li>
          <li><strong>Company accounts:</strong> company name, official email address, phone number, company size and logo.</li>
          <li><strong>Your resume:</strong> the file you upload and the text we read from it.</li>
          <li><strong>Interview data:</strong> the questions you were asked, written transcripts of your answers, your scores and the AI feedback on them.</li>
          <li><strong>Webcam snapshots:</strong> still photos taken at random moments during an interview, with timestamps, used for proctoring. We do not record video.</li>
          <li><strong>Microphone audio:</strong> your spoken answers are sent to our server, turned into text, and the audio is deleted straight after. We keep the text, not the audio.</li>
          <li><strong>Activity:</strong> practice interviews, daily plans, notes, streaks, points and leaderboard position.</li>
          <li><strong>Plan and payment:</strong> whether you are on the free week or a paid plan, when it ends, and the payment details you send us when you pay by UPI or bank transfer. We never ask for card numbers, PINs or passwords.</li>
          <li><strong>Your consent:</strong> when you agreed to our terms and this policy, and which version.</li>
          <li><strong>Technical data:</strong> a sign-in token kept in your browser, and standard server logs such as IP address and request times.</li>
        </ul>
        <p>We do not ask for government ID numbers, health details or other sensitive data, and we ask you not to put them in your resume.</p>
      </Section>

      <Section title="Why we use it">
        <ul>
          <li>To create and secure your account and verify your email address.</li>
          <li>To score your resume and match you to open roles.</li>
          <li>To generate interview questions from the job description and your resume, and to score your answers.</li>
          <li>To proctor interviews so companies can trust the results.</li>
          <li>To run practice features such as mock interviews, daily plans and the leaderboard.</li>
          <li>To send you service emails, such as verification codes, password resets and application updates.</li>
          <li>To email you new job openings three times a week. You can turn this off in Settings or with the unsubscribe link in every email.</li>
          <li>To keep the service secure and fix problems.</li>
        </ul>
        <p>We use your data on the basis of the consent you give when you register and apply. We do not sell it and do not use it for advertising.</p>
      </Section>

      <Section title="Who we share it with">
        <ul>
          <li><strong>Companies you apply to:</strong> when you apply for a role, that company sees your profile, resume, interview transcript, scores, AI feedback, webcam snapshots and proctoring log for that application. Companies you have not applied to do not.</li>
          <li><strong>Other students:</strong> your name and points can appear on the leaderboard.</li>
          <li><strong>Anthropic (Claude API):</strong> resume text, job descriptions and answer transcripts are sent to Anthropic to generate questions, scores and feedback.</li>
          <li><strong>Cloudflare (Turnstile):</strong> checks that you are not a bot when you sign in, register or reset your password. It receives your IP address and technical details about your browser.</li>
          <li><strong>RapidAPI (JSearch):</strong> job search terms, such as a role and location, are sent to find job listings. Your name and contact details are not.</li>
          <li><strong>Google (sign-in):</strong> our sign-in and student sign-up pages load Google&apos;s sign-in button, so Google receives technical data such as your IP address. If you use the button, Google sends us your name, email address and Google account ID. We never see your Google password.</li>
          <li><strong>Hostinger:</strong> hosts our servers, where your data is stored, and sends our emails.</li>
          <li><strong>Authorities:</strong> when the law requires it.</li>
        </ul>
        <p>Some of these providers may process data outside India. We only share what each one needs to do its job.</p>
      </Section>

      <Section title="How long we keep it">
        <p>
          We keep your data while your account is open. You can delete it yourself in Settings, or ask us to.
          Deleting your account removes your profile, resumes, interview data, snapshots and notes straight away, except anything the law requires us to keep. Answer audio is never kept.
        </p>
      </Section>

      <Section title="Your rights">
        <p>Under the DPDP Act you can:</p>
        <ul>
          <li>Ask for a summary of the personal data we hold about you and who we have shared it with.</li>
          <li>Ask us to correct, complete or update it.</li>
          <li>Withdraw your consent and delete your data, in Settings or by emailing us. Some features, such as applying to roles, stop working without it.</li>
          <li>Nominate someone to exercise these rights for you if you die or become unable to.</li>
          <li>Raise a complaint with us, and if you are not satisfied with our answer, with the Data Protection Board of India.</li>
        </ul>
        <p>Email {mail} from the address on your account. We will reply as soon as we can and within the time the law requires.</p>
      </Section>

      <Section title="Children">
        <p>{BUSINESS.product} is meant for people aged 18 and over. If you are under 18, do not register. If we learn that a child has registered, we will delete the account.</p>
      </Section>

      <Section title="Security">
        <p>
          Passwords are hashed, traffic to the site is encrypted, resumes and snapshots open only through links that expire, and access to interview data is limited to you, the companies you
          apply to and the staff who run the service. No system is perfectly secure; if a breach affects your data we will tell you
          and the Data Protection Board as the law requires.
        </p>
      </Section>

      <Section title="Cookies">
        <p>We only use browser storage that the site needs to work. See the <Link href="/cookies">cookie policy</Link>.</p>
      </Section>

      <Section title="Changes to this policy">
        <p>If we change this policy we will update the date at the top, and tell you by email or in the app if the change is significant.</p>
      </Section>

      <Grievances />
    </LegalPage>
  );
}
