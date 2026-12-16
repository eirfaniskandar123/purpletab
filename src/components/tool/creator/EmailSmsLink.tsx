"use client";

import { useState } from "react";
import { Input, Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { formatLink, type LinkFormat, mailtoLink, smsLink } from "@/lib/links/make";
import { Card, CopyMain, Field, LinkBox, Note, QrButton, SPLIT, TestLink } from "./parts";

type Kind = "email" | "sms";

export function EmailSmsLink() {
  const [kind, setKind] = useState<Kind>("email");
  const [to, setTo] = useState("");
  const [cc, setCc] = useState("");
  const [bcc, setBcc] = useState("");
  const [showCc, setShowCc] = useState(false);
  const [subject, setSubject] = useState("");
  const [phone, setPhone] = useState("");
  const [body, setBody] = useState("");
  const [format, setFormat] = useState<LinkFormat>("link");
  const [linkText, setLinkText] = useState("");

  const email = kind === "email";
  const ready = email ? to.trim() !== "" : phone.replace(/\D/g, "").length >= 3;
  const link = ready ? (email ? mailtoLink({ to, cc, bcc, subject, body }) : smsLink(phone, body)) : "";
  const label = linkText.trim() || (email ? "Email us" : "Text us");
  const out = link ? formatLink(link, label, format) : "";
  const badEmail = email && to.trim() !== "" && !to.split(/[\s,;]+/).filter(Boolean).every((a) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a));

  return (
    <div className={SPLIT}>
      <Card label="Details">
        <Segmented
          label="Kind of link"
          value={kind}
          options={[
            { value: "email", label: "Email" },
            { value: "sms", label: "Text message" },
          ]}
          onChange={setKind}
        />
        {email ? (
          <>
            <Field id="es-to" label="To" hint="Several addresses? Separate them with commas.">
              <Input id="es-to" type="email" multiple value={to} onChange={(e) => setTo(e.target.value)} placeholder="hello@example.com" autoComplete="off" spellCheck={false} className="text-[15px]" />
            </Field>
            {showCc ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="es-cc" label="Cc">
                  <Input id="es-cc" value={cc} onChange={(e) => setCc(e.target.value)} autoComplete="off" spellCheck={false} className="text-[15px]" />
                </Field>
                <Field id="es-bcc" label="Bcc">
                  <Input id="es-bcc" value={bcc} onChange={(e) => setBcc(e.target.value)} autoComplete="off" spellCheck={false} className="text-[15px]" />
                </Field>
              </div>
            ) : (
              <button type="button" className="self-start text-sm font-medium underline underline-offset-4 hover:decoration-cta" onClick={() => setShowCc(true)}>
                Add Cc and Bcc
              </button>
            )}
            <Field id="es-subject" label="Subject" note="optional">
              <Input id="es-subject" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Question about my order" className="text-[15px]" />
            </Field>
          </>
        ) : (
          <Field id="es-phone" label="Phone number" hint="With the country code, like +44 7700 900123, so it works from abroad too.">
            <Input id="es-phone" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="off" placeholder="+44 7700 900123" className="text-[15px] tabular-nums" />
          </Field>
        )}
        <Field id="es-body" label="Message" note="optional">
          <Textarea id="es-body" value={body} onChange={(e) => setBody(e.target.value)} placeholder={email ? "Hi, my order number is " : "Hi, I'd like to book "} className="min-h-28 font-sans text-[15px] leading-relaxed" />
        </Field>
      </Card>

      <Card label="Your link">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Your link</h2>
          <Segmented
            label="Format"
            value={format}
            className="w-auto sm:w-64"
            options={[
              { value: "link", label: "Link" },
              { value: "html", label: "HTML" },
              { value: "md", label: "Markdown" },
            ]}
            onChange={setFormat}
          />
        </div>
        {format !== "link" && (
          <Field id="es-text" label="Link text">
            <Input id="es-text" value={linkText} onChange={(e) => setLinkText(e.target.value)} placeholder={email ? "Email us" : "Text us"} className="text-[15px]" />
          </Field>
        )}
        <LinkBox id="es-out" empty={email ? "Type an email address to build the link." : "Type a phone number to build the link."}>
          {out}
        </LinkBox>
        {badEmail && <Note tone="warn">Check the address. It should look like name@example.com.</Note>}
        <div className="flex flex-wrap gap-2">
          <CopyMain text={out} label="Copy" />
          <TestLink href={link} />
          <QrButton text={link} />
        </div>
        <Note>
          {email
            ? "The link opens the person's own email app with this filled in. Nothing is sent until they press Send."
            : "Text message links work on phones. On a computer they may open nothing, so put an email link next to them."}
        </Note>
      </Card>
    </div>
  );
}
