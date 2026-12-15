"use client";

import { Download, Shuffle, Users } from "lucide-react";
import { useState } from "react";
import { CopyButton } from "@/components/ui-library/Code";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { downloadBlob } from "@/lib/image/process";
import { groupCount, groupsToCsv, groupsToText, makeGroups, parseNames, type SplitBy } from "@/lib/research/groups";
import { useHandoffText } from "@/lib/store/use-handoff";

export function RandomGroups() {
  const [text, setText] = useState("");
  const [by, setBy] = useState<SplitBy>("groups");
  const [n, setN] = useState("4");
  const [groups, setGroups] = useState<string[][]>([]);
  useHandoffText(setText);
  const names = parseNames(text);
  const num = Math.floor(Number(n));
  const k = groupCount(names.length, by, num);
  const sizes = k ? [Math.floor(names.length / k), Math.ceil(names.length / k)] : [0, 0];
  const plan = !names.length
    ? "Add some names first."
    : names.length < 2
      ? "Add at least two names."
      : !num || num < 1
        ? "Pick how many."
        : `${names.length} names into ${k} ${k === 1 ? "group" : "groups"} of ${sizes[0] === sizes[1] ? sizes[0] : `${sizes[0]} or ${sizes[1]}`}.`;
  const ready = names.length >= 2 && k > 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start gap-6">
        <section aria-label="Names" className="motion-enter flex min-w-0 flex-[999_1_480px] flex-col gap-2 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="rg-names" className="font-semibold">
              Names
            </label>
            <span className="flex items-center gap-2">
              <span className="text-xs tabular-nums text-muted-foreground">{names.length}</span>
              <Button variant="ghost" size="sm" disabled={!text} onClick={() => (setText(""), setGroups([]))}>
                Clear
              </Button>
            </span>
          </div>
          <Textarea
            id="rg-names"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={"One name a line, or paste a list separated by commas.\n\nAisha\nBen\nChen\nDiego"}
            className="min-h-72 font-sans text-[15px] leading-relaxed"
          />
          <p className="text-xs text-muted-foreground">Paste a column from a spreadsheet, or a class list. The names stay in this tab.</p>
        </section>

        <aside aria-label="Settings" className="motion-enter flex min-w-0 flex-[1_1_300px] flex-col overflow-hidden rounded-2xl border border-border bg-card">
          <div className="flex flex-col gap-3 px-5 py-4">
            <h2 className="text-sm font-semibold">Split by</h2>
            <Segmented
              label="Split by"
              value={by}
              options={[
                { value: "groups", label: "Number of groups" },
                { value: "size", label: "People per group" },
              ]}
              onChange={setBy}
            />
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="rg-n" className="text-sm font-medium">
                {by === "groups" ? "Groups" : "At most in each group"}
              </label>
              <Input
                id="rg-n"
                inputMode="numeric"
                value={n}
                onChange={(e) => setN(e.target.value.replace(/\D/g, "").slice(0, 4))}
                className="h-9 w-24 text-right tabular-nums"
              />
            </div>
            <p className="text-xs text-muted-foreground" aria-live="polite">
              {plan}
            </p>
          </div>
          <div className="flex flex-col gap-3 border-t border-border p-5">
            <Button size="lg" disabled={!ready} onClick={() => setGroups(makeGroups(names, by, num))}>
              {groups.length ? <Shuffle /> : <Users />} {groups.length ? "Shuffle again" : "Make groups"}
            </Button>
            <p className="text-xs text-muted-foreground">Shuffled with your browser&apos;s secure random numbers, so every split is equally likely.</p>
          </div>
        </aside>
      </div>

      {groups.length > 0 && (
        <section aria-labelledby="rg-result" className="motion-enter flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="rg-result" className="text-lg font-semibold">
              {groups.length} groups
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <CopyButton text={groupsToText(groups)} label="Copy the groups" className="h-9 px-3 text-sm" />
              <Button variant="outline" size="sm" onClick={() => downloadBlob(new Blob([groupsToCsv(groups)], { type: "text/csv" }), "random-groups.csv")}>
                <Download /> CSV
              </Button>
            </div>
          </div>
          <ol className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3">
            {groups.map((g, i) => (
              <li key={i} aria-label={`Group ${i + 1}`} className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">Group {i + 1}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">{g.length}</span>
                </span>
                <ul className="flex flex-col gap-1 text-sm">
                  {g.map((name, j) => (
                    <li key={j} className="truncate" title={name}>
                      {name}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
