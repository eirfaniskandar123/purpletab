"use client";

import { Upload } from "lucide-react";
import { type ReactNode, useRef } from "react";
import { DropVeil, FileDialog } from "@/components/site/FileStart";
import { S } from "../image-tools";
import type { Own } from "../use-own-photo";
import { Ground } from "./Ground";
import "./ideas.css";

/** What every design starts with: a short title, and one button for a photo. */
export function Top({ own, children }: { own: Own; children: ReactNode }) {
  const input = useRef<HTMLInputElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const { files, photo, what, error } = own;
  return (
    <div className="fi" style={own.vars}>
      <Ground id={S.id} />
      <div className="fi-head">
        <div>
          <h1>{S.title}</h1>
          <p role="status">{!files.length ? S.line : photo ? `Pick what to do with your ${what}.` : `Opening your ${what}…`}</p>
        </div>
        <div className="fi-pick">
          <input
            ref={input}
            type="file"
            multiple
            accept="image/*,.heic,.heif"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              own.take(Array.from(e.target.files ?? []), "");
              e.target.value = "";
            }}
          />
          <button ref={button} type="button" className="fp-go" onClick={() => input.current?.click()}>
            <Upload aria-hidden="true" />
            {files.length ? "Choose another" : "Choose a photo"}
          </button>
          {files.length ? (
            <>
              {photo && <i className="fp-photo fi-mine" aria-hidden="true" />}
              <button type="button" className="fp-undo" onClick={() => own.setAsking(files)}>
                All {own.fits!.count} tools
              </button>
              <button
                type="button"
                className="fp-undo"
                onClick={() => {
                  own.clear();
                  button.current?.focus();
                }}
              >
                Remove
              </button>
            </>
          ) : (
            <span>It stays on your device.</span>
          )}
          {error && (
            <p role="alert" className="fp-error">
              {error}
            </p>
          )}
        </div>
      </div>
      {children}
      <DropVeil over={own.over} />
      <FileDialog files={own.asking} section={S.id} onClose={() => own.setAsking([])} onReturn={() => button.current?.focus({ preventScroll: true })} />
    </div>
  );
}
