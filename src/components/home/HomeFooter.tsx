"use client";

import Link from "next/link";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { AdSlot } from "@/components/AdSlot";
import { GUIDES_HREF } from "@/guides/list";
import { REQUEST_MAX, requestMail } from "@/lib/request";
import { CONTACT_EMAIL } from "@/lib/site";
import { KIND, shadesOf } from "./folders";
import { HopName, ROUND } from "./HopName";
import type { PaperId } from "./loose";
import { PaperArt, PAPERS } from "./papers";
import "./footer.css";

const LINKS = [
  ["Guides", GUIDES_HREF],
  ["About", "/about"],
  ["Contact", "/contact"],
  ["Privacy", "/privacy"],
  ["Terms", "/terms"],
];
/** The papers that take turns, and the section whose colour the folder has meanwhile. */
const TURNS: [PaperId, string][] = [
  ["photo", "image"],
  ["sign", "pdf"],
  ["grid", "data"],
  ["film", "media"],
];
const STEP = 640;

/**
 * The homepage's footer: a request for a tool, and a folder with the name on its front. A square hops over the letters, and
 * each time it is back in its corner the next paper comes out. While someone writes, it waits, and their words stand on the
 * paper instead. It only moves while it is on the screen, and stays still with reduced motion.
 */
export function HomeFooter() {
  const box = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [seen, setSeen] = useState(false);
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState("");
  /** The email was opened with these words, so their paper went into the folder. */
  const [filed, setFiled] = useState(false);
  const [empty, setEmpty] = useState(false);
  const [copied, setCopied] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  const asking = !!text.trim() && !filed;
  const waits = asking || (writing && !filed);

  useEffect(() => {
    const see = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.3 });
    see.observe(box.current!);
    return () => see.disconnect();
  }, []);
  useEffect(() => {
    if (!seen || waits || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setStep((n) => n + 1), STEP);
    return () => clearInterval(timer);
  }, [seen, waits]);
  const now = Math.floor((step + 1) / ROUND) % TURNS.length;

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) {
      setEmpty(true);
      field.current?.focus();
      return;
    }
    setFiled(true);
    setCopied("");
    window.location.href = requestMail(text);
  };
  const copy = () =>
    navigator.clipboard.writeText(text.trim()).then(
      () => setCopied("Copied."),
      () => setCopied("Copying didn't work. Select the text above and copy it."),
    );

  return (
    <footer className="home-foot">
      <AdSlot id="footer" className="mt-10" />
      <div className="foot-row">
        <form className="foot-ask" onSubmit={send} noValidate>
          <h2>Missing a tool? Ask for it.</h2>
          <label htmlFor="ask">What should it do?</label>
          <div className="foot-field">
            <textarea
              ref={field}
              id="ask"
              rows={2}
              maxLength={REQUEST_MAX}
              value={text}
              placeholder="Turn my bank statement into an Excel sheet"
              aria-describedby="ask-note"
              aria-invalid={empty || undefined}
              onFocus={() => setWriting(true)}
              onBlur={() => setWriting(false)}
              onChange={(e) => {
                setText(e.target.value);
                setFiled(false);
                setEmpty(false);
              }}
            />
            <button type="submit">Request tool</button>
          </div>
          <div id="ask-note" className="foot-note" role="status">
            {empty ? (
              "Write what the tool should do first."
            ) : filed ? (
              <>
                Your email app opens with the request. Press Send there. If nothing opened,{" "}
                <button type="button" onClick={copy}>
                  copy the text
                </button>{" "}
                and email it to <span className="whitespace-nowrap">{CONTACT_EMAIL}.</span> {copied}
              </>
            ) : (
              "This opens your email app with the request filled in."
            )}
          </div>
        </form>
        <div ref={box} className="foot-folder" style={shadesOf(TURNS[now][1]) as CSSProperties} aria-hidden="true">
          <div className="foot-back" />
          {TURNS.map(([id, kind], i) => {
            const [w, h] = PAPERS[id].size;
            return (
              <div key={id} className="foot-paper" data-out={(i === now && !asking) || undefined} style={{ "--kind": KIND[kind], "--wide": Math.sqrt(w / h).toFixed(3), "--lean": `${[-5, 4, -3, 6][i]}deg` } as CSSProperties}>
                <PaperArt id={id} />
              </div>
            );
          })}
          <div className="foot-paper foot-words" data-out={asking || undefined} style={{ "--wide": 1.35, "--lean": "-3deg" } as CSSProperties}>
            <p>{text}</p>
          </div>
          <div className="foot-front">
            <HopName step={step} />
          </div>
        </div>
      </div>
      <div className="foot-fine">
        <nav aria-label="LocalTab">
          {LINKS.map(([name, href]) => (
            <Link key={href} href={href}>
              {name}
            </Link>
          ))}
        </nav>
        <p>© {new Date().getFullYear()} LocalTab</p>
      </div>
    </footer>
  );
}
