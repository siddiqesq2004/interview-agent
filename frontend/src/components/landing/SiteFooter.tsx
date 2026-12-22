import Link from "next/link";
import { MONO } from "./ScreenFrame";
import { BUSINESS, BUSINESS_DETAILS, LEGAL_LINKS } from "./legal";

const PRODUCT_LINKS = [
  { href: "/#students", label: "For students" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#faq", label: "FAQ" },
];

const ACCOUNT_LINKS = [
  { href: "/auth/login", label: "Sign in" },
  { href: "/auth/register/student", label: "Register as a student" },
];

function Column({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <nav aria-label={title}>
      <p className="text-sm font-medium text-[#0E1430]">{title}</p>
      <ul className="mt-4 space-y-3 text-[15px] text-[#4B5168]">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="hover:text-[#0E1430] transition-colors">{l.label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default function SiteFooter() {
  return (
    <footer className="border-t border-[#0E1430]/[0.08] bg-convolvulus">
      <div className="max-w-7xl mx-auto px-6 md:px-8 py-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-12">
        <div className="sm:col-span-2 lg:col-span-5">
          <Link href="/" className="inline-flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-imperial">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.png" alt="" className="h-6 w-6 object-contain" />
            </span>
            <span className="text-base font-semibold text-[#0E1430]">{BUSINESS.product}</span>
          </Link>
          <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-[#4B5168]">
            AI-run first-round interviews with resume matching and proctoring that never records video.
          </p>
          <p className="mt-4 text-[15px] text-[#4B5168]">
            {BUSINESS.product} is a product of <span className="font-medium text-[#0E1430]">{BUSINESS.company}</span>.
          </p>
          <p className="mt-2 text-[15px] text-[#4B5168]">
            Support and grievances:{" "}
            <a href={`mailto:${BUSINESS.email}`} className="underline underline-offset-4 hover:text-[#0E1430]">
              {BUSINESS.email}
            </a>
          </p>
          {BUSINESS_DETAILS.length > 0 && (
            <dl className="mt-4 max-w-sm space-y-1 text-sm text-[#4B5168]">
              {BUSINESS_DETAILS.map((d) => (
                <div key={d.label}>
                  <dt className="inline font-medium text-[#0E1430]">{d.label}: </dt>
                  <dd className="inline">{d.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        <div className="lg:col-span-2"><Column title="Product" links={PRODUCT_LINKS} /></div>
        <div className="lg:col-span-2"><Column title="Account" links={ACCOUNT_LINKS} /></div>
        <div className="lg:col-span-3"><Column title="Legal" links={LEGAL_LINKS} /></div>
      </div>
      <div className="border-t border-[#0E1430]/[0.06]">
        <p className={`max-w-7xl mx-auto px-6 md:px-8 py-6 text-xs text-[#5F6478] ${MONO}`}>
          © 2026 {BUSINESS.company}. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
