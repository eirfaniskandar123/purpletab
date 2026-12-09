import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: "The terms for using PurpleTab, a free set of image tools and developer resources.",
  alternates: { canonical: "/terms" },
};

export default function Terms() {
  return (
    <LegalPage title="Terms of Use" updated="3 December 2026">
      <p>
        These terms apply to your use of PurpleTab (&quot;the Service&quot;), a free set of image tools and developer resources
        made by Eirfan. By using the Service you agree to these terms. If you do not agree, do not use it.
      </p>

      <section>
        <h2>1. What the Service does</h2>
        <p>
          PurpleTab provides tools that work on files you choose: compressing, resizing, cropping, converting and cleaning images,
          making icons, and generating colour themes as code. All processing happens in your own web browser. Your files are not
          uploaded to or stored on our servers. See the{" "}
          <Link href="/privacy">Privacy Policy</Link>.
        </p>
      </section>

      <section>
        <h2>2. Your content and responsibility</h2>
        <ul>
          <li>
            You keep all rights to the files you use and the files and code you generate. We claim no ownership of them.
          </li>
          <li>
            You must only use images you own or have permission to use. You are responsible for making sure your use,
            including any logos, trademarks or brand assets, does not infringe anyone else&apos;s rights.
          </li>
          <li>You must not use the Service for anything unlawful, harmful or misleading.</li>
        </ul>
      </section>

      <section>
        <h2>3. Acceptable use</h2>
        <p>
          Do not attempt to disrupt, overload or gain unauthorised access to the Service or its hosting infrastructure,
          or use automated means to access it in a way that degrades it for others.
        </p>
      </section>

      <section>
        <h2>4. Code you copy</h2>
        <p>
          You may use the components, theme files (ui.css), icon code and other code you copy or download from the Service in
          your own projects, personal or commercial, with or without changes, and without credit. The icons come from Lucide and Phosphor
          and stay under their licences (ISC and MIT). The website itself, including its design, text and source code, is not open source.
        </p>
      </section>

      <section>
        <h2>5. Trademarks</h2>
        <p>
          Apple, iOS, iPadOS and Xcode are trademarks of Apple Inc. Android and Google Play are trademarks of Google LLC.
          Other names may be trademarks of their respective owners. PurpleTab is not affiliated with, endorsed or
          sponsored by any of them, nor by the makers of Bootstrap. Platform names are used only to describe compatibility.
        </p>
      </section>

      <section>
        <h2>6. Advertising</h2>
        <p>
          The Service is free and is supported by advertising provided by Google AdSense and its partners. Ads are shown
          in labelled spaces and are the responsibility of the advertiser. We do not endorse advertised products or
          services. How ad data is handled is described in the <Link href="/privacy">Privacy Policy</Link>.
        </p>
      </section>

      <section>
        <h2>7. No warranty</h2>
        <p>
          The Service is provided <strong>&quot;as is&quot; and &quot;as available&quot;</strong>, without warranties of
          any kind, express or implied, including fitness for a particular purpose, accuracy or non-infringement. Platform
          requirements (for example App Store or Google Play icon rules) change over time. Always check generated files
          against the current official guidelines before publishing.
        </p>
      </section>

      <section>
        <h2>8. Limitation of liability</h2>
        <p>
          To the maximum extent permitted by law, PurpleTab and its maker are not liable for any
          indirect, incidental or consequential damages, or for any loss of data, revenue or business, arising from your
          use of or inability to use the Service or the files it produces.
        </p>
      </section>

      <section>
        <h2>9. Changes</h2>
        <p>
          We may update the Service or these terms at any time. The &quot;Last updated&quot; date shows the latest
          version. Continued use after a change means you accept the updated terms.
        </p>
      </section>

      <section>
        <h2>10. Contact</h2>
        <p>
          Questions about these terms: use the <Link href="/contact">Contact</Link> page.
        </p>
      </section>
    </LegalPage>
  );
}
