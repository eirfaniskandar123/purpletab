"use client";

import { useEffect, useState } from "react";
import { Input, Textarea } from "@/components/ui/input";
import { SelectMenu } from "@/components/ui/select-menu";
import { COUNTRIES, deviceRegion } from "@/lib/links/countries";
import { whatsappLink, whatsappNumber } from "@/lib/links/make";
import { Card, CopyMain, Field, LinkBox, Note, QrButton, SPLIT, TestLink, Toggle } from "./parts";

const ITEMS = COUNTRIES.map(([value, name, code]) => ({ value, label: `${name} +${code}` }));

export function WhatsappLink() {
  const [region, setRegion] = useState("US");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [anyone, setAnyone] = useState(false);
  useEffect(() => setRegion(deviceRegion()), []);

  const code = COUNTRIES.find((c) => c[0] === region)?.[2] ?? "1";
  const number = anyone ? "" : whatsappNumber(code, phone);
  const typedPlus = /^\s*(\+|00)/.test(phone);
  const tooShort = !anyone && phone.trim() !== "" && number.length < 8;
  const ready = anyone ? message.trim() !== "" : number.length >= 8;
  const link = ready ? whatsappLink(number, message) : "";

  return (
    <div className={SPLIT}>
      <Card label="Number and message">
        <Toggle id="wa-any" label="Let people pick who to send it to" hint="No number: the link opens WhatsApp with your message ready, and they choose the chat." checked={anyone} onChange={setAnyone} />
        {!anyone && (
          <Field id="wa-phone" label="Phone number" hint={typedPlus ? "Your number starts with a country code, so that one is used." : "Spaces, dashes and the 0 at the start are removed for you."}>
            <div className="grid gap-2 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
              <SelectMenu label="Country code" value={region} onChange={setRegion} items={ITEMS} search="Search countries" className="h-10 w-full" disabled={typedPlus} />
              <Input id="wa-phone" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="off" placeholder="7700 900123" className="text-[15px] tabular-nums" />
            </div>
          </Field>
        )}
        <Field id="wa-msg" label="Message" note={anyone ? "" : "optional"} aside={message ? <span className="text-xs text-muted-foreground">{[...message].length} characters</span> : undefined}>
          <Textarea id="wa-msg" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Hi! I'd like to ask about…" className="min-h-32 font-sans text-[15px] leading-relaxed" />
        </Field>
      </Card>

      <Card label="Your chat link">
        <h2 className="font-semibold">Your chat link</h2>
        <LinkBox id="wa-out" empty={anyone ? "Type the message to build the link." : "Type your number to build the link."}>
          {link && (
            <>
              <b className="font-semibold">https://wa.me/{number}</b>
              <span className="text-muted-foreground">{link.slice(`https://wa.me/${number}`.length)}</span>
            </>
          )}
        </LinkBox>
        {tooShort && <Note tone="warn">That number looks too short. Check it, with the area code.</Note>}
        <div className="flex flex-wrap gap-2">
          <CopyMain text={link} label="Copy link" />
          <TestLink href={link} />
          <QrButton text={link} />
        </div>
        <Note>Put it in your bio, on a poster as a QR code, or behind a button on your website. People tap it and the chat opens.</Note>
      </Card>
    </div>
  );
}
