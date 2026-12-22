import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import SiteFooter from "./SiteFooter";
import CookieNotice from "./CookieNotice";
import { MONO } from "./ScreenFrame";
import { BUSINESS, BUSINESS_DETAILS, LEGAL_LINKS } from "./legal";

/** One numbered-free section of a legal page: heading plus body copy. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-xl md:text-2xl font-semibold tracking-tight">{title}</h2>
      <div className="mt-4 space-y-4 text-base leading-relaxed text-[#4B5168] [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5 [&_strong]:font-medium [&_strong]:text-[#0E1430] [&_a]:text-imperial [&_a]:underline [&_a]:underline-offset-4">
        {children}
      </div>
    </section>
  );
}

/** Who to write to about a complaint, and how long we take. Same wording on every legal page. */
export function Grievances() {
  return (
    <Section title="Contact and grievances">
      <p>
        {BUSINESS.product} is a product of <strong>{BUSINESS.company}</strong>. For questions, requests or complaints, email{" "}
        <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a>. We acknowledge complaints within 48 hours and aim to resolve
        them within one month.
      </p>
      {BUSINESS_DETAILS.length > 0 && (
        <ul>
          {BUSINESS_DETAILS.map((d) => (
            <li key={d.label}><strong>{d.label}:</strong> {d.value}</li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/** Shared shell for the privacy, terms, cookie and refund pages. */
export default function LegalPage({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-convolvulus font-sans text-[#0E1430]">
      <header className="border-b border-[#0E1430]/[0.08]">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 px-6 md:px-8 py-5">
          <Link href="/" className="inline-flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-imperial">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.png" alt="" className="h-6 w-6 object-contain" />
            </span>
            <span className="text-base font-semibold">{BUSINESS.product}</span>
          </Link>
          <Link href="/" className="inline-flex items-center gap-2 text-sm text-[#4B5168] hover:text-[#0E1430] transition-colors">
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            Back to home
          </Link>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 md:px-8 py-16 md:py-24 grid gap-12 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <nav aria-label="Legal pages" className="lg:sticky lg:top-8">
            <ul className="flex flex-wrap gap-x-5 gap-y-2 lg:block lg:space-y-3 text-[15px]">
              {LEGAL_LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-[#4B5168] hover:text-[#0E1430] transition-colors">{l.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        <article className="min-w-0 lg:col-span-8 max-w-3xl">
          <p className={`${MONO} text-sm text-[#5F6478]`}>Last updated {BUSINESS.updated}</p>
          <h1 className="mt-4 text-3xl md:text-[44px] font-semibold tracking-tight leading-[1.1]">{title}</h1>
          <p className="mt-5 text-lg leading-relaxed text-[#4B5168]">{intro}</p>
          <div className="mt-12 space-y-10">{children}</div>
        </article>
      </main>

      <SiteFooter />
      <CookieNotice />
    </div>
  );
}
