import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { Section } from "@/components/landing/LegalPage";
import { BUSINESS } from "@/components/landing/legal";

export const metadata: Metadata = {
  title: "Cookie policy · Interview Agent",
  description: "What Interview Agent stores in your browser and why.",
};

const ROWS = [
  { name: "token", kind: "Local storage", purpose: "Keeps you signed in.", lasts: "Until you sign out or it expires (8 days)" },
  { name: "profile_pic", kind: "Local storage", purpose: "Shows your profile picture without loading it again.", lasts: "Until you sign out" },
  { name: "daily_plan, daily_plan_date", kind: "Local storage", purpose: "Keeps today's prep plan ready on your dashboard.", lasts: "Until you clear your browser data or delete your account" },
  { name: "cookie-notice-dismissed", kind: "Local storage", purpose: "Remembers that you closed the cookie notice.", lasts: "Until you clear your browser data" },
];

export default function CookiesPage() {
  return (
    <LegalPage
      title="Cookie policy"
      intro={`${BUSINESS.product} stores only what it needs to work. There are no analytics, advertising or tracking cookies, and two third parties on our sign-in pages: Cloudflare, which keeps bots out, and Google, for people who sign in with Google.`}
    >
      <Section title="What we store">
        <div className="overflow-x-auto rounded-xl border border-[#0E1430]/[0.08] bg-white">
          <table className="w-full text-left text-[15px]">
            <thead className="text-[#0E1430]">
              <tr className="border-b border-[#0E1430]/[0.08]">
                <th scope="col" className="px-4 py-3 font-medium">Name</th>
                <th scope="col" className="px-4 py-3 font-medium">Type</th>
                <th scope="col" className="px-4 py-3 font-medium">Purpose</th>
                <th scope="col" className="px-4 py-3 font-medium">How long</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r) => (
                <tr key={r.name} className="border-b border-[#0E1430]/[0.06] last:border-0 align-top">
                  <td className="px-4 py-3 font-mono text-sm text-[#0E1430]">{r.name}</td>
                  <td className="px-4 py-3">{r.kind}</td>
                  <td className="px-4 py-3">{r.purpose}</td>
                  <td className="px-4 py-3">{r.lasts}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>These are all needed for the site to work, so we tell you about them but do not ask for consent before setting them.</p>
      </Section>

      <Section title="Third parties">
        <p>
          The sign-in, registration and forgot password pages load Cloudflare Turnstile, a security check that keeps bots out.
          Cloudflare may read technical details about your browser and store what it needs to run the check. It is not used for
          advertising. See <a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noopener noreferrer">Cloudflare&apos;s privacy policy</a>.
        </p>
        <p>
          The sign-in and student sign-up pages also load the &ldquo;Sign in with Google&rdquo; button from Google. Google may read
          or set its own cookies there. See <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Google&apos;s privacy policy</a>.
          You can sign in with your email and password instead.
        </p>
        <p>There are no embedded videos, maps, social media widgets or externally hosted fonts.</p>
      </Section>

      <Section title="Camera and microphone">
        <p>During interviews and device checks your browser asks for permission to use your camera and microphone. That permission is managed by your browser, not by cookies, and you can withdraw it in your browser settings. See the <Link href="/privacy">privacy policy</Link> for what we do with snapshots and audio.</p>
      </Section>

      <Section title="Removing stored data">
        <p>Signing out removes the sign-in token. You can also clear site data for {BUSINESS.site} in your browser settings at any time.</p>
      </Section>

      <Section title="Changes">
        <p>If we ever add analytics or other optional cookies, we will update this page and ask for your consent first.</p>
      </Section>

      <Section title="Contact">
        <p>Questions: <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a>.</p>
      </Section>
    </LegalPage>
  );
}
