import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { Section } from "@/components/landing/LegalPage";
import { BUSINESS } from "@/components/landing/legal";

export const metadata: Metadata = {
  title: "Refund policy · Interview Agent",
  description: "Interview Agent's refund policy.",
};

export default function RefundsPage() {
  return (
    <LegalPage
      title="Refund policy"
      intro={`${BUSINESS.product} has no paid plans at the moment, so there is nothing to refund.`}
    >
      <Section title="Current pricing">
        <p>Students can register and use {BUSINESS.product} without paying. We do not collect card or bank details and do not charge you.</p>
      </Section>

      <Section title="If paid plans are introduced">
        <p>
          Before anyone is charged, we will publish the prices, billing terms and the refund rules on this page and in the{" "}
          <Link href="/terms">terms and conditions</Link>. Existing users will be told by email, and no one will be moved to a paid plan
          without choosing it.
        </p>
      </Section>

      <Section title="Unexpected charges">
        <p>If you see a charge that mentions {BUSINESS.product} or {BUSINESS.company}, email <a href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a> with the details and we will look into it.</p>
      </Section>
    </LegalPage>
  );
}
