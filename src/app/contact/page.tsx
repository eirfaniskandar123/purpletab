import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact",
  description: "How to get in touch about LocalTab, and what to know before you write.",
  alternates: { canonical: "/contact" },
};

export default function Contact() {
  return (
    <LegalPage title="Contact" updated={false}>
      <p>Found a problem, have an idea for a new tool, or a question about privacy? Here&apos;s what to know.</p>

      {CONTACT_EMAIL && (
        <section>
          <h2>Email</h2>
          <p>
            For privacy questions and anything else, email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. We usually reply within a
            few working days.
          </p>
        </section>
      )}

      <section>
        <h2>Before you write</h2>
        <ul>
          <li>
            Your files are never uploaded, so we can&apos;t see, recover or delete them. Everything happens in your browser.
          </li>
          <li>
            For how the site uses data, see the <Link href="/privacy">Privacy Policy</Link> and <Link href="/terms">Terms of Use</Link>.
          </li>
        </ul>
      </section>
    </LegalPage>
  );
}
