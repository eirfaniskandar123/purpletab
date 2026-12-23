import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact",
  description: "Quick answers to common problems with LocalTab, and what to know about your files and privacy.",
  alternates: { canonical: "/contact" },
};

export default function Contact() {
  return (
    <LegalPage title="Contact" updated={false}>
      <p>Something not working, or a question about privacy? Start here. The answer may already be on this page.</p>

      {CONTACT_EMAIL && (
        <section>
          <h2>Email</h2>
          <p>
            Write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> about problems, ideas, privacy or a mistake on a page. Replies usually take a few working days.
          </p>
        </section>
      )}

      <section>
        <h2>Quick fixes to try first</h2>
        <ul>
          <li>
            <strong>A file won&apos;t open.</strong> Check its real type with <Link href="/what-is-this-file">What is this file?</Link> A photo named .jpg can be a HEIC inside.
          </li>
          <li>
            <strong>A PDF is refused.</strong> It may have a password. Take it off with <Link href="/protect-pdf">Protect &amp; unlock PDF</Link>, using the password you know.
          </li>
          <li>
            <strong>A tool stops halfway.</strong> Large files need a lot of memory. Close other tabs, try fewer files at a time, or use a computer in place of a phone.
          </li>
          <li>
            <strong>A video won&apos;t load.</strong> Browsers support different kinds of video. Try the newest Chrome or Edge on a computer.
          </li>
          <li>
            <strong>The page looks old or broken.</strong> Reload it once while you&apos;re online, so your browser fetches the newest version.
          </li>
        </ul>
      </section>

      {CONTACT_EMAIL && (
        <>
          <section>
            <h2>Reporting a problem</h2>
            <p>These details make a problem much quicker to find:</p>
            <ul>
              <li>The name of the tool, or the address of the page.</li>
              <li>Your browser and device, such as Chrome on Windows or Safari on an iPhone.</li>
              <li>The kind and size of the file, for example a 12 MB PDF with 40 pages.</li>
              <li>What you did, what you expected, and the exact words of any message.</li>
            </ul>
            <p>Please don&apos;t send private files. A screenshot with the personal parts covered is enough.</p>
          </section>

          <section>
            <h2>Suggesting a tool</h2>
            <p>
              Describe the job rather than the tool: what you start with, what you need at the end, and what you use today. Tools here have to work inside a browser, without a
              server. That rules out a few ideas, such as downloading videos from other sites.
            </p>
          </section>
        </>
      )}

      <section>
        <h2>What nobody here can do</h2>
        <ul>
          <li>Your files are never uploaded, so nobody at LocalTab can see, recover or delete them.</li>
          <li>There are no accounts, so there is no password to reset and no subscription to cancel.</li>
          <li>A forgotten password on a PDF or an encrypted file can&apos;t be recovered.</li>
        </ul>
        <p>
          For how the site uses data, see the <Link href="/privacy">Privacy Policy</Link> and <Link href="/terms">Terms of Use</Link>. To learn how it all works, read{" "}
          <Link href="/about">About LocalTab</Link>.
        </p>
      </section>
    </LegalPage>
  );
}
