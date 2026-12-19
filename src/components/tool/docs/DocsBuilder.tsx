"use client";

/**
 * The Docs builder: pages with headings, text, lists, notes, code, tables, screenshots with numbered
 * notes, flowcharts and charts. Everything is changed in the page itself, with a toolbar over it that
 * follows what you're on. Kept in this browser (IndexedDB) as you type; downloads as a PDF with a
 * contents page, a web page, Markdown or Word. Nothing is uploaded.
 */
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowDown, ArrowUp, Check, ChevronDown, Code2, Download, FileDown, FilePlus, FileText, FileType, FolderArchive, FolderOpen, GripVertical, ImageIcon, List, LoaderCircle, Maximize2, Minimize2, Pencil, Plus, Save, Trash2, TriangleAlert, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ActionMenu, type MenuEntry } from "@/components/ui/action-menu";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { emptyMarks, type Marks } from "@/lib/annot/annot";
import { SAMPLE_MARKS, sampleScreenshot } from "@/lib/annot/paint";
import { decode } from "@/lib/image/decode";
import { downloadBlob } from "@/lib/image/process";
import { type Fig, History, newFig, PICKED_NOTHING, whereChanged } from "@/lib/docs/editing";
import { DOC_EXT, DocFileError, packDoc, unpackDoc } from "@/lib/docs/file";
import { docFigures, docPdf, todayText } from "@/lib/docs/figures";
import { type Block, cleanDoc, type Doc, type DocSettings, fileName, freshBlock, newDoc, numbering, outline, picsOf, sampleDoc, TEMPLATES, type TemplateId, uid } from "@/lib/docs/model";
import { type DocSummary, deleteDoc, getPic, lastDocId, listDocs, loadDoc, putPic, saveDoc, setLastDocId, tidyPics } from "@/lib/docs/store";
import { takeTextFor } from "@/lib/store/handoff";
import { useHandoff } from "@/lib/store/use-handoff";
import { cn } from "@/lib/utils";
import { DocPages } from "./DocPages";
import { DocSetup } from "./DocSetup";
import { DocToolbar } from "./DocToolbar";
import { DocWrite, type Focus, type WriteApi } from "./DocWrite";

const MAX_PIC = 50 * 1024 * 1024;
const MAX_SIDE = 16000;
const KEEP_AS_IS = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);

type Msg = { text: string; fail?: boolean; undo?: boolean };

const ago = (t: number) => {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

export function DocsBuilder() {
  const [doc, setDoc] = useState<Doc | null>(null);
  const [pi, setPi] = useState(0);
  const [cur, setCurState] = useState<string | null>(null);
  const [fig, setFigState] = useState<Fig>(newFig);
  const [full, setFull] = useState(false);
  const [steps, setSteps] = useState({ undo: false, redo: false, n: 0 });
  const [view, setView] = useState<"write" | "pages">("write");
  const [rev, setRev] = useState(0);
  const [msg, setMsg] = useState<Msg | null>(null);
  const [saving, setSaving] = useState<"saved" | "saving" | "failed">("saved");
  const [docs, setDocs] = useState<DocSummary[]>([]);
  const [menu, setMenu] = useState<{ kind: "docs" | "download" | "page"; anchor: Element; page?: number } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [jump, setJump] = useState<{ page: number; n: number } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const focusRef = useRef<Focus | null>(null);
  const openFile = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const nameWant = useRef(false);
  const dirty = useRef(false);
  const docRef = useRef<Doc | null>(null);
  const piRef = useRef(0);
  piRef.current = pi;
  const curRef = useRef<string | null>(null);
  const hist = useRef(new History<Doc>());
  const card = useRef<HTMLDivElement>(null);
  const say = useCallback((text: string, undo?: boolean) => setMsg({ text, undo }), []);
  const fail = useCallback((text: string) => setMsg({ text, fail: true }), []);

  // What's picked inside a figure belongs to the block you're on, so moving on lets go of it.
  const setCur = useCallback((id: string | null) => {
    if (curRef.current === id) return;
    curRef.current = id;
    setCurState(id);
    setFigState((f) => ({ ...f, ...PICKED_NOTHING, tool: "select", text: false }));
  }, []);
  const setFig = useCallback((p: Partial<Fig>) => setFigState((f) => ({ ...f, ...p })), []);

  // A message goes after a while; a problem stays until the next one.
  useEffect(() => {
    if (!msg || msg.fail) return;
    const t = setTimeout(() => setMsg(null), msg.undo ? 10_000 : 7000);
    return () => clearTimeout(t);
  }, [msg]);

  /* ---------- open the last document, or make the sample ---------- */

  const show = useCallback((d: Doc) => {
    docRef.current = d;
    hist.current.clear();
    setSteps((s) => ({ undo: false, redo: false, n: s.n + 1 }));
    setDoc(d);
    setPi(0);
    setCur(null);
    setRev((r) => r + 1);
    setLastDocId(d.id);
    dirty.current = false;
  }, [setCur]);

  useEffect(() => {
    let gone = false;
    (async () => {
      try {
        await tidyPics().catch(() => undefined);
        const list = await listDocs();
        let d: Doc | null = null;
        const last = lastDocId();
        if (last && list.some((x) => x.id === last)) d = await loadDoc(last);
        if (!d && list.length) d = await loadDoc(list[0].id);
        if (!d) {
          const c = sampleScreenshot();
          const blob = await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("PNG"))), "image/png"));
          const pic = await putPic(blob, c.width, c.height);
          d = sampleDoc(pic, structuredClone(SAMPLE_MARKS));
          await saveDoc(d);
        }
        if (gone) return;
        setDocs(await listDocs());
        show(d);
      } catch {
        if (gone) return;
        // Private windows in some browsers have no storage: work on a document that isn't kept.
        show(newDoc("blank"));
        fail("This browser isn't letting the page keep documents (a private window?). Use Save a copy as a file before you close it.");
      }
    })();
    return () => {
      gone = true;
    };
  }, [show, fail]);

  // A new blank document starts in its name.
  const docId = doc?.id;
  useEffect(() => {
    if (!nameWant.current || !docId) return;
    nameWant.current = false;
    nameRef.current?.focus();
  }, [docId]);

  /* ---------- keep it saved ---------- */

  const flush = useCallback(async () => {
    const d = docRef.current;
    if (!d || !dirty.current) return;
    dirty.current = false;
    try {
      await saveDoc(d);
      setSaving("saved");
    } catch {
      setSaving("failed");
    }
  }, []);

  useEffect(() => {
    if (!doc || !dirty.current) return;
    setSaving("saving");
    const t = setTimeout(() => void flush(), 600);
    return () => clearTimeout(t);
  }, [doc, flush]);

  useEffect(() => {
    const away = () => void flush();
    const onHide = () => document.visibilityState === "hidden" && away();
    window.addEventListener("pagehide", away);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", away);
      document.removeEventListener("visibilitychange", onHide);
      away();
    };
  }, [flush]);

  const countSteps = useCallback((n = 0) => {
    const { canUndo: undo, canRedo: redo } = hist.current;
    setSteps((s) => (s.undo === undo && s.redo === redo && !n ? s : { undo, redo, n: s.n + n }));
  }, []);

  const change = useCallback(
    (fn: (d: Doc) => Doc) => {
      const was = docRef.current;
      if (!was) return;
      hist.current.push(was);
      dirty.current = true;
      docRef.current = { ...fn(was), edited: Date.now() };
      setDoc(docRef.current);
      // "Undo" in a message means the change it's about, so it goes once you change something else.
      setMsg((m) => (m?.undo ? null : m));
      countSteps();
    },
    [countSteps],
  );

  const restructure = useCallback(
    (fn: (blocks: Block[]) => Block[], focus?: Focus | null) => {
      if (focus !== undefined) focusRef.current = focus;
      const at = piRef.current;
      const was = docRef.current?.pages[at]?.blocks;
      const next = was && fn(was);
      if (next && next !== was) {
        hist.current.seal();
        change((d) => ({ ...d, pages: d.pages.map((p, k) => (k === at ? { ...p, blocks: next } : p)) }));
      }
      setRev((r) => r + 1);
    },
    [change],
  );

  const setFigure = useCallback((b: Block) => change((d) => ({ ...d, pages: d.pages.map((p) => (p.blocks.some((x) => x.id === b.id) ? { ...p, blocks: p.blocks.map((x) => (x.id === b.id ? b : x)) } : p)) })), [change]);

  const travel = useCallback(
    (back: boolean) => {
      const was = docRef.current;
      if (!was) return;
      const to = back ? hist.current.undo(was) : hist.current.redo(was);
      if (!to) return;
      const at = whereChanged(was, to);
      docRef.current = to;
      dirty.current = true;
      setDoc(to);
      setMsg(null);
      const page = Math.max(0, Math.min(at?.pi ?? piRef.current, to.pages.length - 1));
      setPi(page);
      setCur(at?.id ?? null);
      setFig(PICKED_NOTHING);
      focusRef.current = at?.id && at.at !== null ? { id: at.id, at: at.at } : null;
      setRev((r) => r + 1);
      countSteps(1);
    },
    [countSteps, setCur, setFig],
  );

  // Undo and redo work on the whole document, so the browser's own undo (one text box at a time) is stopped.
  const loaded = !!doc;
  useEffect(() => {
    const mine = (t: EventTarget | null) => t === document.body || (t instanceof Node && !!card.current?.contains(t));
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || !mine(e.target)) return;
      const k = e.key.toLowerCase();
      if (k !== "z" && k !== "y") return;
      e.preventDefault();
      e.stopPropagation();
      travel(k === "z" && !e.shiftKey);
    };
    const onNative = (e: InputEvent) => {
      if (e.inputType !== "historyUndo" && e.inputType !== "historyRedo") return;
      e.preventDefault();
      travel(e.inputType === "historyUndo");
    };
    const el = card.current;
    window.addEventListener("keydown", onKey, true);
    el?.addEventListener("beforeinput", onNative);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      el?.removeEventListener("beforeinput", onNative);
    };
  }, [travel, loaded]);

  /* ---------- full screen ---------- */

  useLayoutEffect(() => {
    if (!full) return;
    const was = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !e.defaultPrevented && setFull(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflow = was;
      window.removeEventListener("keydown", onKey);
    };
  }, [full]);

  /* ---------- pictures ---------- */

  const storePicture = useCallback(async (f: File): Promise<{ pic: string; marks: Marks } | string> => {
    if (!f.type.startsWith("image/") && !/\.(heic|heif|svg)$/i.test(f.name)) return "That isn't a picture. Use a PNG, JPG or WebP screenshot.";
    if (f.size > MAX_PIC) return "That picture is over 50 MB. Try a smaller one.";
    try {
      const d = await decode(f);
      if (d.width > MAX_SIDE || d.height > MAX_SIDE) return `That picture is ${d.width} × ${d.height} pixels, too big for the browser to draw on. Crop it first.`;
      let blob: Blob = f;
      const w = Math.round(d.width);
      const h = Math.round(d.height);
      if (d.vector || !KEEP_AS_IS.has(f.type)) {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        c.getContext("2d")!.drawImage(d.source as CanvasImageSource, 0, 0, w, h);
        blob = await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("PNG"))), "image/png"));
      }
      return { pic: await putPic(blob, w, h), marks: emptyMarks(w, h) };
    } catch {
      return "This picture couldn't be read. Try a PNG or JPG.";
    }
  }, []);

  const addPictures = useCallback(
    async (files: File[], o: { into?: string; after?: string | null }) => {
      const list = files.slice(0, 20);
      if (!list.length) return;
      const made: Extract<Block, { t: "shot" }>[] = [];
      for (const f of list) {
        const r = await storePicture(f);
        if (typeof r === "string") {
          fail(r);
          continue;
        }
        made.push({ id: uid(), t: "shot", pic: r.pic, marks: r.marks, caption: "", showNotes: true });
      }
      if (!made.length) return;
      const into = o.into;
      restructure((bl) => {
        if (into && bl.some((b) => b.id === into)) {
          const [first, ...rest] = made;
          const i = bl.findIndex((b) => b.id === into);
          return [...bl.slice(0, i), { ...first, id: into, caption: (bl[i] as Extract<Block, { t: "shot" }>).caption ?? "" }, ...rest, ...bl.slice(i + 1)];
        }
        const i = o.after ? bl.findIndex((b) => b.id === o.after) : bl.length - 1;
        const at = i < 0 ? bl.length - 1 : i;
        // Pasting into an empty line puts the picture in its place.
        const there = bl[at];
        const empty = there?.t === "p" && !there.text.length;
        return empty ? [...bl.slice(0, at), ...made, ...bl.slice(at + 1)] : [...bl.slice(0, at + 1), ...made, ...bl.slice(at + 1)];
      });
      const first = into ?? made[0].id;
      setCur(first);
      const m = made[0].marks!;
      if (made.length > 1) return say(`Added ${made.length} pictures at full size. Click one to draw on it.`);
      setFig({ tool: "num" });
      say(`Added at full size, ${m.W.toLocaleString("en")} × ${m.H.toLocaleString("en")}. Click a spot on the picture to number it, then type the note.`);
    },
    [storePicture, restructure, say, fail, setCur, setFig],
  );

  // Paste a screenshot anywhere on the page, not only in the editor.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (e.defaultPrevented || view !== "write" || !doc) return;
      if (e.target instanceof Element && e.target.closest("input,textarea,[contenteditable],[role=dialog]")) return;
      const files = Array.from(e.clipboardData?.files ?? []).filter((f) => f.type.startsWith("image/"));
      if (!files.length) return;
      e.preventDefault();
      void addPictures(files, { after: cur });
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [view, doc, cur, addPictures]);

  /* ---------- documents ---------- */

  const refreshList = useCallback(async () => setDocs(await listDocs().catch(() => [])), []);

  const switchTo = async (id: string) => {
    await flush();
    const d = await loadDoc(id);
    if (d) {
      show(d);
      setView("write");
      setMsg(null);
    }
  };

  const fromTemplate = async (t: TemplateId) => {
    await flush();
    const d = newDoc(t);
    await saveDoc(d).catch(() => undefined);
    show(d);
    setView("write");
    if (t === "blank") nameWant.current = true;
    else focusRef.current = { id: "title", at: "end" };
    say("New document. It's saved in this browser as you type.");
    void refreshList();
  };

  const saveFile = async () => {
    if (!doc) return;
    setBusy("Saving a copy…");
    try {
      const pics = new Map<string, { blob: Blob; w: number; h: number }>();
      for (const id of picsOf(doc)) {
        const p = await getPic(id);
        if (p) pics.set(id, p);
      }
      const name = `${fileName(doc.title)}${DOC_EXT}`;
      downloadBlob(await packDoc(doc, pics), name);
      say(`Saved ${name} with every picture inside. Open it here or on another computer to carry on.`);
    } catch {
      fail("The copy couldn't be made. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const openSaved = async (f: File) => {
    setBusy("Opening…");
    try {
      const { doc: d, pics } = await unpackDoc(new Uint8Array(await f.arrayBuffer()));
      const ids = new Map<string, string>();
      for (const p of pics) ids.set(p.id, await putPic(new Blob([p.bytes as BlobPart], { type: p.type }), p.w, p.h));
      const fresh: Doc = {
        ...d,
        id: uid(),
        pages: d.pages.map((p) => ({ ...p, blocks: p.blocks.map((b) => (b.t === "shot" && b.pic ? { ...b, pic: ids.get(b.pic) ?? null, marks: ids.has(b.pic) ? b.marks : null } : b)) })),
      };
      await flush();
      await saveDoc(fresh);
      show(fresh);
      setView("write");
      say(`Opened “${fresh.title || "Untitled document"}”. It's kept in this browser now.`);
      void refreshList();
    } catch (e) {
      fail(e instanceof DocFileError ? e.message : "This file couldn't be opened.");
    } finally {
      setBusy(null);
    }
  };

  const removeDoc = async () => {
    if (!doc) return;
    const gone = doc;
    await deleteDoc(gone.id).catch(() => undefined);
    const list = await listDocs().catch(() => []);
    setDocs(list);
    const next = list[0] ? await loadDoc(list[0].id) : null;
    if (next) show(next);
    else {
      const d = newDoc("blank");
      await saveDoc(d).catch(() => undefined);
      show(d);
      void refreshList();
    }
    setView("write");
    say(`Deleted “${gone.title || "Untitled document"}”.`);
  };

  // A saved document dropped on another page and sent here opens once the list is loaded.
  const [handed, setHanded] = useState<File | null>(null);
  useHandoff(useCallback((files: File[]) => setHanded(files.find((x) => x.name.toLowerCase().endsWith(DOC_EXT)) ?? null), []));
  /** Text sent here by the Markdown editor becomes a new document. */
  const openMarkdown = async (text: string) => {
    setBusy("Opening…");
    try {
      const { markdownToDoc } = await import("@/lib/text/markdown");
      const fresh = cleanDoc(markdownToDoc(text));
      if (!fresh) throw new Error("empty");
      await flush();
      await saveDoc(fresh);
      show(fresh);
      setView("write");
      say(`Made “${fresh.title || "Untitled document"}” from your Markdown. It's kept in this browser now.`);
      void refreshList();
    } catch {
      fail("This text couldn't be opened.");
    } finally {
      setBusy(null);
    }
  };
  const sent = useRef<string | null>(null);
  useEffect(() => {
    sent.current ??= takeTextFor("docs-builder");
  }, []);
  const markdownRef = useRef(openMarkdown);
  markdownRef.current = openMarkdown;
  useEffect(() => {
    if (!loaded || sent.current === null) return;
    const text = sent.current;
    sent.current = null;
    void markdownRef.current(text);
  }, [loaded]);

  const openRef = useRef(openSaved);
  openRef.current = openSaved;
  useEffect(() => {
    if (!doc || !handed) return;
    setHanded(null);
    void openRef.current(handed);
  }, [doc, handed]);

  /* ---------- downloads ---------- */

  const download = async (kind: "pdf" | "html" | "md" | "docx") => {
    if (!doc) return;
    await flush();
    const name = fileName(doc.title);
    setBusy(kind === "pdf" ? "Making the PDF…" : "Making the file…");
    try {
      const today = todayText();
      if (kind === "pdf") {
        const { bytes, layout } = await docPdf(doc, today);
        downloadBlob(new Blob([bytes as BlobPart], { type: "application/pdf" }), `${name}.pdf`);
        say(`Saved ${name}.pdf: ${layout.sheets.length} ${layout.sheets.length === 1 ? "sheet" : "sheets"}${doc.settings.contents ? ", with a contents page you can click" : ""}.`);
        return;
      }
      const { figs } = await docFigures(doc);
      const ex = await import("@/lib/docs/export");
      if (kind === "html") {
        downloadBlob(new Blob([ex.toHtml(doc, figs, today)], { type: "text/html;charset=utf-8" }), `${name}.html`);
        say(`Saved ${name}.html: one file with the pictures inside. It opens in any browser.`);
      } else if (kind === "md") {
        downloadBlob(await ex.markdownZip(doc, figs, name), `${name}.zip`);
        say(`Saved ${name}.zip: ${name}.md and an images folder.`);
      } else {
        downloadBlob(await ex.toDocx(doc, figs, today), `${name}.docx`);
        say(`Saved ${name}.docx.${doc.settings.contents ? " Word asks to update the contents when it opens: say Yes to fill in the page numbers." : ""}`);
      }
    } catch {
      fail("The file couldn't be made. Try again, or try a smaller document.");
    } finally {
      setBusy(null);
    }
  };

  /* ---------- pages ---------- */

  const pageMenu = (i: number): MenuEntry[] => [
    { value: "ren", label: "Rename", icon: <Pencil /> },
    { value: "up", label: "Move up", icon: <ArrowUp />, disabled: i === 0 },
    { value: "down", label: "Move down", icon: <ArrowDown />, disabled: !doc || i === doc.pages.length - 1 },
    { value: "del", label: "Delete page", icon: <Trash2 />, danger: true },
  ];
  const onPageMenu = (i: number, v: string) => {
    if (!doc) return;
    if (v === "ren") {
      setPi(i);
      setView("write");
      setCur(null);
      focusRef.current = { id: "title", at: "end" };
      setRev((r) => r + 1);
      return;
    }
    if (v === "up" || v === "down") {
      const j = v === "up" ? i - 1 : i + 1;
      change((d) => {
        const p = [...d.pages];
        [p[i], p[j]] = [p[j], p[i]];
        return { ...d, pages: p };
      });
      setPi((x) => (x === i ? j : x === j ? i : x));
      setRev((r) => r + 1);
      return;
    }
    if (v === "del") {
      if (doc.pages.length === 1) return fail("A document needs at least one page.");
      const gone = doc.pages[i];
      change((d) => ({ ...d, pages: d.pages.filter((_, k) => k !== i) }));
      setPi((x) => Math.max(0, Math.min(x > i ? x - 1 : x, doc.pages.length - 2)));
      setCur(null);
      setRev((r) => r + 1);
      say(`Deleted the page “${gone.title || "Untitled page"}”.`, true);
    }
  };

  const addPage = () => {
    if (!doc) return;
    const p = { id: uid(), title: "", blocks: [freshBlock("p")] };
    change((d) => ({ ...d, pages: [...d.pages.slice(0, pi + 1), p, ...d.pages.slice(pi + 1)] }));
    setPi(pi + 1);
    setCur(null);
    setView("write");
    focusRef.current = { id: "title", at: "end" };
    setRev((r) => r + 1);
  };

  const goTo = (i: number, block?: string) => {
    setNavOpen(false);
    if (view === "pages") {
      setPi(i);
      setJump({ page: i, n: Date.now() });
      return;
    }
    setPi(i);
    setCur(block ?? null);
    if (block) focusRef.current = { id: block, at: "end" };
    setRev((r) => r + 1);
    if (!block) requestAnimationFrame(() => document.getElementById("doc-sheet")?.scrollIntoView({ block: "nearest" }));
  };

  const N = useMemo(() => (doc ? numbering(doc) : null), [doc]);
  const toc = useMemo(() => (doc ? outline(doc) : []), [doc]);

  /* ---------- the editor's handle ---------- */

  const api: WriteApi | null = doc
    ? {
        doc,
        pi,
        cur,
        rev,
        setCur,
        typed: change,
        restructure,
        setPageTitle: (t) => change((d) => ({ ...d, pages: d.pages.map((p, k) => (k === pi ? { ...p, title: t } : p)) })),
        fig,
        setFig,
        setFigure,
        seal: () => hist.current.seal(),
        hold: (on) => hist.current.hold(on),
        addPictures: (files, o) => void addPictures(files, o),
        focusRef,
        say,
      }
    : null;

  if (!doc || !api || !N)
    return (
      <div className="flex min-h-[420px] items-center justify-center gap-2 rounded-xl border border-border bg-card text-sm text-muted-foreground">
        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> Opening your documents…
      </div>
    );

  const page = doc.pages[Math.min(pi, doc.pages.length - 1)];
  const nums = doc.settings.numbers;

  const docEntries: MenuEntry[] = [
    { heading: "Your documents" },
    ...docs.map((d) => ({ value: `d:${d.id}`, label: (d.id === doc.id ? doc.title : d.title) || "Untitled document", icon: <FileText />, hint: `${d.pages} ${d.pages === 1 ? "page" : "pages"} · edited ${d.id === doc.id ? "just now" : ago(d.edited)}`, current: d.id === doc.id })),
    { heading: "New document" },
    ...TEMPLATES.map((t) => ({ value: `t:${t.id}`, label: t.name, icon: t.id === "blank" ? <FilePlus /> : t.id === "review" ? <ImageIcon /> : t.id === "notes" ? <List /> : <FileText />, hint: t.hint })),
    { heading: "Move to another computer" },
    { value: "save", label: "Save a copy as a file", icon: <Save />, hint: `${DOC_EXT}, with the pictures inside` },
    { value: "open", label: "Open a saved file", icon: <FolderOpen /> },
    { heading: " " },
    { value: "delete", label: "Delete this document", icon: <Trash2 />, danger: true },
  ];

  const nav = (
    <nav aria-label="Pages and contents" className="flex flex-col gap-1">
      <p className="px-2 pb-1 text-[12px] font-medium text-muted-foreground">Pages and contents</p>
      <ol className="flex flex-col gap-0.5">
        {doc.pages.map((p, i) => {
          const heads = toc.filter((t) => t.page === i && t.level > 1);
          return (
            <li key={p.id}>
              <div className={cn("group/pg flex items-center rounded-md", i === pi && "bg-muted")}>
                <button type="button" onClick={() => goTo(i)} aria-current={i === pi ? "page" : undefined} className="flex min-w-0 flex-1 items-baseline gap-2 px-2 py-1.5 text-left text-sm font-medium">
                  {nums && <span className="shrink-0 text-muted-foreground tabular-nums">{i + 1}</span>}
                  <span className="truncate">{p.title || "Untitled page"}</span>
                </button>
                <button
                  type="button"
                  aria-label={`Page ${i + 1}: rename, move or delete`}
                  title="Rename, move or delete"
                  onClick={(e) => setMenu({ kind: "page", anchor: e.currentTarget, page: i })}
                  className="mr-1 grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground opacity-60 hover:bg-background hover:text-foreground hover:opacity-100 focus-visible:opacity-100 group-hover/pg:opacity-100 [&_svg]:size-4"
                >
                  <GripVertical />
                </button>
              </div>
              {heads.length > 0 && (
                <ol className="mb-1 flex flex-col">
                  {heads.map((h) => (
                    <li key={h.id}>
                      <button type="button" onClick={() => goTo(i, h.id)} className={cn("flex w-full min-w-0 items-baseline gap-2 rounded-md py-1 pr-2 text-left text-[13px] text-muted-foreground hover:bg-muted hover:text-foreground", h.level === 2 ? "pl-5" : "pl-8")}>
                        {nums && <span className="shrink-0 tabular-nums">{h.num}</span>}
                        <span className="truncate">{h.text}</span>
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </li>
          );
        })}
      </ol>
      <Button variant="outline" size="sm" className="mt-2 justify-start" onClick={addPage}>
        <Plus aria-hidden="true" /> Add a page
      </Button>
      <p className="mt-2 px-1 text-xs leading-relaxed text-muted-foreground">The contents list is made from your page names and headings.</p>
    </nav>
  );

  return (
    <div className="flex flex-col gap-3">
      <div ref={card} className={cn("@container border-border bg-card", full ? "fixed inset-0 z-[60] flex flex-col overflow-hidden" : "overflow-clip rounded-xl border")}>
        <div className="relative z-30 flex shrink-0 flex-wrap items-center gap-2 border-b border-border bg-card p-2.5 sm:gap-2.5 sm:p-3">
          <Button variant="outline" aria-label="My documents" onClick={(e) => (void refreshList(), setMenu({ kind: "docs", anchor: e.currentTarget }))} aria-haspopup="menu" aria-expanded={menu?.kind === "docs"}>
            <FolderOpen aria-hidden="true" /> <span className="hidden sm:inline">My documents</span>
            <ChevronDown className="text-muted-foreground" aria-hidden="true" />
          </Button>
          <input
            key={`${doc.id}-${steps.n}`}
            ref={nameRef}
            aria-label="Document name"
            defaultValue={doc.title}
            placeholder="Untitled document"
            spellCheck={false}
            maxLength={300}
            onChange={(e) => {
              const title = e.target.value;
              change((d) => ({ ...d, title }));
            }}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              setView("write");
              focusRef.current = { id: "title", at: "end" };
              setRev((r) => r + 1);
            }}
            className="h-10 min-w-0 flex-1 basis-40 rounded-md bg-transparent px-2 text-[16px] font-semibold outline-none placeholder:text-muted-foreground hover:bg-muted/60 focus-visible:bg-muted/60"
          />
          <span role="status" className="hidden items-center gap-1.5 whitespace-nowrap text-[13px] text-muted-foreground md:inline-flex [&_svg]:size-3.5">
            {saving === "failed" ? (
              <span className="text-destructive">Couldn’t save in this browser</span>
            ) : saving === "saving" ? (
              "Saving…"
            ) : (
              <>
                <Check aria-hidden="true" /> Saved in this browser
              </>
            )}
          </span>
          <Segmented
            label="View"
            className="w-auto"
            value={view}
            options={[
              { value: "write", label: "Write" },
              { value: "pages", label: "Pages" },
            ]}
            onChange={(v) => {
              setView(v);
              setCur(null);
              if (v === "write") setRev((r) => r + 1);
            }}
          />
          <DocSetup
            settings={doc.settings}
            onChange={(s: DocSettings) => {
              hist.current.seal();
              change((d) => ({ ...d, settings: s }));
            }}
          />
          <Button variant="outline" className="hidden w-10 px-0 sm:inline-flex" aria-label={full ? "Leave full screen" : "Full screen"} title={full ? "Leave full screen (Esc)" : "Full screen"} aria-pressed={full} onClick={() => setFull((x) => !x)}>
            {full ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}
          </Button>
          <Button onClick={(e) => setMenu({ kind: "download", anchor: e.currentTarget })} disabled={!!busy} aria-haspopup="menu" aria-expanded={menu?.kind === "download"}>
            {busy ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Download aria-hidden="true" />} Download
          </Button>
        </div>

        <div className={cn("grid", full ? "min-h-0 flex-1 overflow-y-auto @3xl:grid-cols-[240px_minmax(0,1fr)]" : "@3xl:grid-cols-[200px_minmax(0,1fr)]")}>
          <div className="border-b border-border p-2 @3xl:hidden">
            <button type="button" onClick={() => setNavOpen((o) => !o)} aria-expanded={navOpen} aria-controls="doc-nav" className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted [&_svg]:size-4">
              <FileText className="shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">
                Page {pi + 1} of {doc.pages.length}: <b className="font-semibold">{page.title || "Untitled page"}</b>
              </span>
              <ChevronDown className={cn("shrink-0 text-muted-foreground transition-transform", navOpen && "rotate-180")} aria-hidden="true" />
            </button>
            <div id="doc-nav" hidden={!navOpen} className="pt-2">
              {navOpen && nav}
            </div>
          </div>
          <div className="hidden border-r border-border bg-muted/30 @3xl:block">
            <div className="sticky top-0 max-h-dvh overflow-y-auto p-2.5 pt-3">{nav}</div>
          </div>

          <div id="doc-sheet" className="min-w-0 bg-muted/40">
            {view === "write" && <DocToolbar api={api} undo={steps.undo ? () => travel(true) : null} redo={steps.redo ? () => travel(false) : null} />}
            <div className="p-2.5 pb-10 sm:p-5 sm:pb-12">{view === "write" ? <DocWrite api={api} /> : <DocPages doc={doc} jump={jump} />}</div>
          </div>
        </div>
      </div>

      {(msg || busy) && (
        <div className="pointer-events-none fixed inset-x-3 bottom-4 z-[65] flex justify-center">
          <p role="status" className="pointer-events-auto flex max-w-xl items-center gap-x-3 rounded-xl bg-foreground px-4 py-2.5 text-sm text-background shadow-lg motion-safe:animate-[pop-in_.12s_ease-out]">
            {busy ? <LoaderCircle className="size-4 shrink-0 animate-spin" aria-hidden="true" /> : msg?.fail && <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />}
            <span className="min-w-0">{busy ?? msg?.text}</span>
            {!busy && msg?.undo && (
              <button type="button" className="shrink-0 font-semibold underline underline-offset-4" onClick={() => travel(true)}>
                Undo
              </button>
            )}
            {!busy && msg && !msg.undo && (
              <button type="button" aria-label="Close this message" className="-mr-1.5 grid size-6 shrink-0 place-items-center rounded-md opacity-70 hover:opacity-100 [&_svg]:size-4" onClick={() => setMsg(null)}>
                <X aria-hidden="true" />
              </button>
            )}
          </p>
        </div>
      )}

      <input ref={openFile} type="file" accept={`${DOC_EXT},.zip,application/zip`} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => (e.target.files?.[0] && void openSaved(e.target.files[0]), (e.target.value = ""))} />

      {menu && (
        <ActionMenu
          label={menu.kind === "docs" ? "My documents" : menu.kind === "download" ? "Download" : "Page"}
          anchor={menu.anchor}
          align={menu.kind === "download" ? "end" : "start"}
          width={menu.kind === "page" ? 210 : 310}
          entries={
            menu.kind === "docs"
              ? docEntries
              : menu.kind === "download"
                ? [
                    { value: "pdf", label: "PDF", icon: <FileDown />, hint: "For sharing and printing" },
                    { value: "docx", label: "Word (.docx)", icon: <FileType />, hint: "To keep editing in Word" },
                    { value: "html", label: "Web page (.html)", icon: <Code2 />, hint: "One file, with the pictures inside" },
                    { value: "md", label: "Markdown (.zip)", icon: <FolderArchive />, hint: "The text, plus an images folder" },
                  ]
                : pageMenu(menu.page!)
          }
          onClose={() => setMenu(null)}
          onPick={(v) => {
            if (menu.kind === "download") return void download(v as "pdf" | "html" | "md" | "docx");
            if (menu.kind === "page") return onPageMenu(menu.page!, v);
            if (v.startsWith("d:")) return void switchTo(v.slice(2));
            if (v.startsWith("t:")) return void fromTemplate(v.slice(2) as TemplateId);
            if (v === "save") return void saveFile();
            if (v === "open") return openFile.current?.click();
            if (v === "delete") setConfirm(true);
          }}
        />
      )}

      <Dialog.Root open={confirm} onOpenChange={setConfirm}>
        <Dialog.Portal>
          <Dialog.Overlay className="sheet-overlay fixed inset-0 z-[70] bg-black/60" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[71] flex w-[min(420px,calc(100vw-24px))] -translate-x-1/2 -translate-y-1/2 flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-2xl">
            <Dialog.Title className="text-base font-semibold">Delete “{doc.title || "Untitled document"}”?</Dialog.Title>
            <Dialog.Description className="text-sm text-muted-foreground">It’s taken out of this browser, with its pictures. Save a copy as a file first if you might want it again.</Dialog.Description>
            <div className="mt-2 flex justify-end gap-2">
              <Dialog.Close asChild>
                <Button variant="outline">Keep it</Button>
              </Dialog.Close>
              <Button
                variant="outline"
                className="border-destructive/40 text-destructive hover:bg-destructive/10"
                onClick={() => {
                  setConfirm(false);
                  void removeDoc();
                }}
              >
                <Trash2 aria-hidden="true" /> Delete
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

    </div>
  );
}
