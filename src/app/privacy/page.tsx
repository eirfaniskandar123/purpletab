import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How LocalTab handles your files and data: processed in your browser, never uploaded.",
  alternates: { canonical: "/privacy" },
};

const ext = { target: "_blank", rel: "noopener noreferrer" } as const;

export default function Privacy() {
  return (
    <LegalPage title="Privacy Policy" updated="23 December 2026">
      <p>
        LocalTab is designed so that <strong>your files never leave your device</strong>. This policy explains that, and the small
        amount of data involved in hosting the website, measuring visits and showing the advertising that keeps LocalTab free.
      </p>

      <section>
        <h2>1. Your images and files</h2>
        <ul>
          <li>
            Every tool processes files <strong>entirely inside your browser</strong> using standard web APIs (Canvas and Web Workers).
          </li>
          <li>
            Your files are <strong>not uploaded</strong> to any server and are <strong>never shared</strong> with us, advertisers or anyone
            else.
          </li>
          <li>
            Results are created on your device and saved directly to it. Files passed between tools (&quot;Continue with&quot;) stay in
            the open tab and are cleared when you close it.
          </li>
          <li>
            Remove metadata reads the hidden data in your photos (such as GPS location) only to show it to you on your screen. It is
            not stored or sent anywhere.
          </li>
          <li>
            iPhone photos (HEIC) are decoded by a converter that is part of LocalTab and runs in your browser. Remove background,
            Color palette, Blur &amp; pixelate, Image to PDF and the other tools work the same way: on your device only.
          </li>
          <li>
            The <strong>AI tools</strong> (Text from a picture, Upscale image, Voice cleanup and Remove background) each use small AI models. The
            first time you use one, your browser downloads its model from LocalTab, the same way it downloads the page. The AI then runs on
            your device. Your pictures and recordings are never sent anywhere, and never used to train AI. Thumbnail maker&apos;s{" "}
            <strong>Cut out the person</strong> and reading a scan in <strong>PDF to Excel</strong> work the same way.
          </li>
          <li>
            Screen &amp; voice recorder uses your screen, camera or microphone only after you allow it in your browser, and only while you
            record. Recordings stay in the open page until you download them. They are not uploaded, and closing the page deletes them.
          </li>
          <li>
            Citation generator&apos;s <strong>Look up</strong> button sends the DOI you typed, and nothing else, to{" "}
            <strong>Crossref</strong> (api.crossref.org), the non-profit that registers DOIs for publishers, to fetch that paper&apos;s
            details. Like any website, Crossref sees your IP address. Your reference list is never sent. You can fill in the details
            yourself instead.
          </li>
          <li>
            In the Markdown editor, a picture you link by its web address loads from that site when you look at the preview. Like any
            website, that site sees your IP address.
          </li>
        </ul>
      </section>

      <section>
        <h2>2. Data stored on your device</h2>
        <ul>
          <li>
            <strong>Icon Refactor</strong> keeps up to 5 of your recent images (under 1.5 MB each) so you can reopen them.
          </li>
          <li>
            <strong>Theme Builder</strong> keeps the themes you save (name, colours, font, shape and motion settings), and the component library remembers which theme, light or dark, and which code you chose. Themes made earlier in Theme Studio stay saved too.
          </li>
          <li>
            <strong>Citation generator</strong> keeps your reference list and the style you picked, so they&apos;re there next time.
          </li>
          <li>
            <strong>Equation editor</strong> keeps the equations you choose to keep. Remove them on its page.
          </li>
          <li>
            <strong>Pixel Profile Maker</strong> keeps your current drawing and recently used colours, so you can continue later.
          </li>
          <li>
            The home page remembers the <strong>tools you used recently</strong> (just their names), so you can open them again
            quickly. You can clear this list on the home page.
          </li>
          <li>
            The <strong>Docs builder</strong> keeps your documents and their pictures in this browser, so they are there when you come
            back. The Flowchart maker keeps your last chart, and the Markdown editor keeps your text until you clear it. Nothing is uploaded, not even to make a PDF or Word file. Delete a document
            from its My documents menu.
          </li>
          <li>
            The <strong>Feed planner</strong> keeps your plan in this browser: the photos you add, your captions and your posting days. Nothing is
            uploaded. <strong>Delete this plan</strong> on its page takes all of it out.
          </li>
          <li>
            For <strong>offline use</strong> and the installable app, your browser keeps a copy of LocalTab&apos;s own pages, code and
            icons. Your images are never part of this copy.
          </li>
        </ul>
        <p>
          All of this uses your browser&apos;s storage. This data stays on your device and is never sent to us. You can remove it at any
          time by clearing this site&apos;s data in your browser settings.
        </p>
      </section>

      <section>
        <h2>3. Visitor statistics (Cloudflare Web Analytics)</h2>
        <p>
          We use <strong>Cloudflare Web Analytics</strong> to count page views and see which tools are used, so we know what to improve.
        </p>
        <ul>
          <li>It does not use cookies or any other storage in your browser, and it does not follow you across other websites.</li>
          <li>
            It records the page address (without anything after a &quot;?&quot;), the site that linked you here, your country, your type
            of browser and device, and how fast the page loaded.
          </li>
          <li>We only see totals. It does not tell us who you are.</li>
          <li>
            Your files and anything you type into the tools are never included. Details:{" "}
            <a href="https://www.cloudflare.com/web-analytics/" {...ext}>
              Cloudflare Web Analytics
            </a>
            .
          </li>
        </ul>
      </section>

      <section>
        <h2>4. Advertising (Google AdSense)</h2>
        <p>
          LocalTab shows ads from <strong>Google AdSense</strong> to fund the free service. Ads appear only in clearly labelled
          &quot;Advertisement&quot; spaces.
        </p>
        <ul>
          <li>
            Google and its partners use cookies and similar technologies to serve ads based on your visits to this and other websites,
            to limit how often you see an ad, and to measure ad performance and prevent fraud.
          </li>
          <li>Ads may be personalised based on your interests, or non-personalised depending on your choices and location.</li>
          <li>
            Learn how Google uses information from sites that use its services:{" "}
            <a href="https://policies.google.com/technologies/partner-sites" {...ext}>
              policies.google.com/technologies/partner-sites
            </a>
            .
          </li>
          <li>
            You can turn off personalised ads in{" "}
            <a href="https://adssettings.google.com" {...ext}>
              Google Ad Settings
            </a>
            , or opt out of third-party vendors&apos; cookies at{" "}
            <a href="https://www.aboutads.info/choices" {...ext}>
              aboutads.info
            </a>
            .
          </li>
          <li>
            Visitors in the European Economic Area, the United Kingdom and Switzerland are asked for consent through Google&apos;s
            certified consent message before personalised ads or ad cookies are used, and can change their choice at any time.
          </li>
        </ul>
        <p>Ad providers never receive your files or anything you make with LocalTab.</p>
      </section>

      <section>
        <h2>5. Hosting</h2>
        <p>
          The website is hosted by Cloudflare, Inc. Like any web host, Cloudflare processes basic technical data needed to deliver the
          page, such as your IP address, browser type and request time, for security and operations. This data is handled under{" "}
          <a href="https://www.cloudflare.com/privacypolicy/" {...ext}>
            Cloudflare&apos;s Privacy Policy
          </a>
          .
        </p>
      </section>

      <section>
        <h2>6. What we do not do</h2>
        <ul>
          <li>We do not upload, store or look at your files.</li>
          <li>We do not ask for accounts, names or email addresses to use the tools.</li>
          <li>We do not sell personal information.</li>
        </ul>
      </section>

      <section>
        <h2>7. Children</h2>
        <p>LocalTab is not directed at children under 13 and does not knowingly collect personal information from them.</p>
      </section>

      <section>
        <h2>8. Changes and contact</h2>
        <p>
          If this policy changes, the &quot;Last updated&quot; date above will change. Questions are welcome through the{" "}
          <Link href="/contact">Contact</Link> page.
        </p>
        <p>
          If you write to the address there, your message and email address are used only to answer you and to fix what you reported. The mail is
          forwarded by Cloudflare and kept in a normal inbox. Ask for it to be deleted at any time.
        </p>
      </section>
    </LegalPage>
  );
}
