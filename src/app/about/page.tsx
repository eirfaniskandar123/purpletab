import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";
import { ogImage } from "@/lib/seo";
import { CATEGORIES, TOOLS, toolsIn } from "@/tools/registry";

export const metadata: Metadata = {
  title: "About LocalTab",
  description: "LocalTab is a free set of image and design tools that run entirely in your browser. Here is how it works and why it is free.",
  alternates: { canonical: "/about" },
  openGraph: { images: [ogImage("home", "LocalTab")] },
};

export default function About() {
  return (
    <LegalPage title="About LocalTab" updated={false}>
      <p>
        LocalTab is a free set of {TOOLS.length} simple tools for everyday image jobs: making photos smaller, changing their size or
        format, hiding private details, removing backgrounds, turning images into a PDF, and making icons and pixel art. For
        developers it has a design kit: <Link href="/theme-builder">Theme Builder</Link> for your app&apos;s colours and look,{" "}
        <Link href="/components">components</Link> to copy that follow it, and <Link href="/icons">icons</Link>.
      </p>

      <section>
        <h2>Your files stay on your device</h2>
        <p>
          Most online image tools upload your photos to a server, process them there and send them back. LocalTab works differently:
          every tool runs inside your web browser, using the same technology that shows web pages. Your images are never uploaded, so
          they can&apos;t be stored, read or leaked by anyone. That matters for ID copies, contracts, family photos and unreleased work.
        </p>
        <p>
          It also makes LocalTab fast. There is no upload or download wait, and once a tool has loaded it keeps working even if your
          connection drops. You can install LocalTab as an app from your browser&apos;s menu.
        </p>
      </section>

      <section>
        <h2>The tools</h2>
        <ul>
          {CATEGORIES.map((c) => (
            <li key={c.id}>
              <strong>{c.label}:</strong>{" "}
              {toolsIn(c.id).map((t, i, all) => (
                <span key={t.slug}>
                  <Link href={`/${t.slug}`}>{t.name}</Link>
                  {i < all.length - 1 ? ", " : "."}
                </span>
              ))}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>How LocalTab is free</h2>
        <p>
          LocalTab has no accounts, no paid plan, no watermarks and no daily limits. Hosting is paid for by a small number of clearly
          labelled ads from Google AdSense. Ads never see your files. The <Link href="/privacy">Privacy Policy</Link> explains exactly what
          data the website and the ads use.
        </p>
      </section>
    </LegalPage>
  );
}
