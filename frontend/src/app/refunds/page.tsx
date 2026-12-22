import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { Grievances, Section } from "@/components/landing/LegalPage";
import { BUSINESS } from "@/components/landing/legal";

export const metadata: Metadata = {
  title: "Refund policy · Interview Agent",
  description: "When Interview Agent refunds a paid plan, and how to ask.",
};

const mail = <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a>;

export default function RefundsPage() {
  return (
    <LegalPage
      title="Refund policy"
      intro={`This policy covers payments for the ${BUSINESS.product} paid plan. The free week costs nothing, so there is nothing to refund.`}
    >
      <Section title="No refunds on paid plans">
        <p>Payments for a paid plan are not refundable once the plan is open, even if you use it only a little or stop using it. Your plan stays open until its end date. Use the free week first to see if {BUSINESS.product} suits you.</p>
      </Section>

      <Section title="Payment errors we do refund">
        <ul>
          <li>You paid twice. We refund the extra payment.</li>
          <li>You paid more than the price. We refund the difference.</li>
          <li>You paid but your paid plan was never opened. We refund the full amount.</li>
        </ul>
        <p>Nothing here limits any right to a refund that you have under Indian consumer law.</p>
      </Section>

      <Section title="Cancelling">
        <p>There is nothing to cancel. Plans do not renew by themselves and we never charge you automatically. See the <Link href="/terms">terms and conditions</Link>.</p>
      </Section>

      <Section title="How to ask">
        <p>Email {mail} from the address on your account with the payment date, the amount and the UPI or bank reference number. We send refunds to the account you paid from.</p>
      </Section>

      <Grievances />
    </LegalPage>
  );
}
