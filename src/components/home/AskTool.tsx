"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { PencilLine, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { REQUEST_MAX, requestMail } from "@/lib/request";
import { CONTACT_EMAIL } from "@/lib/site";

const OPEN_EVENT = "localtab:ask-tool";

/** Goes to the footer and opens its request form. Used by "Missing a tool?" higher up the page. */
export function openAskTool() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

/**
 * "Request a tool": a button, and a small form that opens above it. `onWords` gets what is being written while the form is
 * open, and an empty text once the email has opened or the form is closed.
 */
export function AskTool({ onWords, onOpen }: { onWords: (text: string) => void; onOpen: (open: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  /** The email was opened with these words. */
  const [filed, setFiled] = useState(false);
  const [empty, setEmpty] = useState(false);
  const [copied, setCopied] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);

  const turn = (on: boolean) => {
    setOpen(on);
    onOpen(on);
    setEmpty(false);
    // What isn't sent yet is still there next time.
    if (on && filed) {
      setText("");
      setFiled(false);
      setCopied("");
    }
    onWords(on && !filed ? text : "");
  };
  const box = useRef<HTMLDivElement>(null);
  const latest = useRef(turn);
  useEffect(() => {
    latest.current = turn;
  });
  useEffect(() => {
    const onAsk = () => {
      box.current!.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      latest.current(true);
    };
    window.addEventListener(OPEN_EVENT, onAsk);
    return () => window.removeEventListener(OPEN_EVENT, onAsk);
  }, []);
  const send = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) {
      setEmpty(true);
      field.current?.focus();
      return;
    }
    setFiled(true);
    setCopied("");
    onWords("");
    window.location.href = requestMail(text);
  };
  const copy = () =>
    navigator.clipboard.writeText(text.trim()).then(
      () => setCopied("Copied."),
      () => setCopied("Copying didn't work. Select the text above and copy it."),
    );

  return (
    <Dialog.Root open={open} onOpenChange={turn} modal={false}>
      <div ref={box} className="ask">
        <Dialog.Trigger className="ask-button">
          <PencilLine aria-hidden="true" />
          Request a tool
        </Dialog.Trigger>
        <Dialog.Content
          className="ask-pop"
          aria-describedby="ask-note"
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            field.current?.focus({ preventScroll: true });
          }}
        >
          <Dialog.Title className="ask-tab">Tool request</Dialog.Title>
          <form onSubmit={send} noValidate>
            <label htmlFor="ask">What should it do?</label>
            <textarea
              ref={field}
              id="ask"
              rows={3}
              maxLength={REQUEST_MAX}
              value={text}
              placeholder="Make a shopping list from my recipes"
              aria-describedby="ask-note"
              aria-invalid={empty || undefined}
              onChange={(e) => {
                setText(e.target.value);
                setFiled(false);
                setEmpty(false);
                onWords(e.target.value);
              }}
            />
            <div id="ask-note" className="ask-note" role="status">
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
            <button type="submit" className="ask-send">
              Write the email
            </button>
          </form>
          <Dialog.Close className="ask-close" aria-label="Close">
            <X aria-hidden="true" />
          </Dialog.Close>
        </Dialog.Content>
      </div>
    </Dialog.Root>
  );
}
