import Link from "next/link";
import { BUSINESS, LEGAL_LINKS } from "./legal";

/** One-line footer for sign-in pages and dashboards: who runs the product, plus the legal links. */
export default function LegalStrip({ className = "" }: { className?: string }) {
  return (
    <footer className={`px-6 py-6 text-center text-sm text-[#4B5168] ${className}`}>
      <p>
        {BUSINESS.product} is a product of {BUSINESS.company}.
      </p>
      <ul className="mt-2 flex flex-wrap justify-center gap-x-5 gap-y-1">
        {LEGAL_LINKS.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="underline underline-offset-4 hover:text-[#0E1430]">{l.label}</Link>
          </li>
        ))}
      </ul>
    </footer>
  );
}
