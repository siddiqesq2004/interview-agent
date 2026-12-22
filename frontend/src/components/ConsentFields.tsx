import { BUSINESS } from "./landing/legal";

export type Consent = { terms: boolean; privacy: boolean };
export const NO_CONSENT: Consent = { terms: false, privacy: false };

type Props = {
  value: Consent;
  onChange: (value: Consent) => void;
  /** Companies are asked about their contact details, students about their interview data. */
  account: "student" | "company";
};

const link = "text-imperial underline underline-offset-4";

function LegalLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noopener" className={link}>
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

/** The two boxes needed before an account is created. Both start unticked. */
export default function ConsentFields({ value, onChange, account }: Props) {
  const box = "mt-0.5 h-5 w-5 shrink-0 rounded border-slate-400 accent-imperial";
  return (
    <fieldset className="space-y-3">
      <legend className="sr-only">Your agreement</legend>
      <label className="flex items-start gap-3 text-sm text-slate-700">
        <input
          type="checkbox"
          required
          checked={value.terms}
          onChange={(e) => onChange({ ...value, terms: e.target.checked })}
          className={box}
        />
        <span>
          I am 18 or older and I accept the <LegalLink href="/terms">terms and conditions</LegalLink> and{" "}
          <LegalLink href="/refunds">refund policy</LegalLink>.
        </span>
      </label>
      <label className="flex items-start gap-3 text-sm text-slate-700">
        <input
          type="checkbox"
          required
          checked={value.privacy}
          onChange={(e) => onChange({ ...value, privacy: e.target.checked })}
          className={box}
        />
        <span>
          {account === "student"
            ? `I agree to ${BUSINESS.company} using my account details, resume, interview answers and webcam snapshots to run and score my interviews and match me to jobs, as set out in the `
            : `I agree to ${BUSINESS.company} using my name and contact details to set up and run this company account, as set out in the `}
          <LegalLink href="/privacy">privacy policy</LegalLink>. I can withdraw this at any time.
        </span>
      </label>
    </fieldset>
  );
}
