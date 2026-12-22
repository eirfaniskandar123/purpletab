"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, ArrowRight, CalendarDays, Copy, Download, Image as ImageIcon, LoaderCircle, Plus, SquarePlay, Trash2 } from "lucide-react";
import { type PointerEvent as ReactPointerEvent, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Dropzone } from "@/components/tool/Dropzone";
import { checkImages } from "@/components/tool/file-check";
import { Main, Range, Settings, SwitchRow } from "@/components/tool/design/parts";
import { useFiles } from "@/components/tool/design/use-files";
import { Button } from "@/components/ui/button";
import { DatePicker, fromIso, TimePicker, toIso } from "@/components/ui/date-picker";
import { Textarea } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { averageColour, canvas, cover, inkOn, scene, type SceneName } from "@/lib/creator/art";
import { CAPTION_MAX, CAPTION_SHOWN, captionsText, emptyPlan, type GridShape, inOrder, MAX_POSTS, movePost, photoName, type Plan, planIcs, type Post, POST_KINDS, type PostKind, schedule, setPosted, upNext } from "@/lib/creator/feed";
import { clearPlan, type FeedPic, loadPlan, savePlan } from "@/lib/creator/feed-store";
import { siteFont, siteFontReady } from "@/lib/design/samples";
import { makeZip } from "@/lib/file/zip";
import { canvasToBlob, fileToCanvas } from "@/lib/image/decode";
import { downloadBlob } from "@/lib/image/process";
import { useHandoff } from "@/lib/store/use-handoff";
import { cn } from "@/lib/utils";
import { Section } from "@/tools/image-tools";
import { STILL_IMAGES } from "@/tools/registry";
import { Field, Note } from "./parts";

const MAX_BYTES = 50 * 1024 * 1024;
/** The longest side of the copies shown in the grid. */
const SMALL = 900;
const RATIO: Record<GridShape, number> = { "3:4": 3 / 4, "1:1": 1 };
const SPOTS = ["#f3e3d3", "#7da87b", "#12372a", "#e39a6f"];
const WEEK: [number, string][] = [
  [1, "Monday"],
  [2, "Tuesday"],
  [3, "Wednesday"],
  [4, "Thursday"],
  [5, "Friday"],
  [6, "Saturday"],
  [0, "Sunday"],
];
type Shown = FeedPic & { url: string };
const newId = () => crypto.randomUUID().replace(/-/g, "").slice(0, 16);
const shortDay = (iso: string) => fromIso(iso)?.toLocaleDateString(undefined, { day: "numeric", month: "short" }) ?? iso;
const longDay = (iso: string) => fromIso(iso)?.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }) ?? iso;
/** The time as the person writes it, like the time picker does. */
const clock = (time: string) => new Date(`2000-01-01T${time}`).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

const SAMPLE: [SceneName, string[], PostKind, string][] = [
  ["words", ["#12372a", "#ffd166", "5 plants you can’t kill"], "set", "Save this one for the garden centre. Which would you start with?"],
  ["arch", ["#f3e3d3", "#e39a6f", "#fdf6e6", "#1f6b3f", "#2f8f57"], "photo", "New in the window this week. The pots are made ten minutes away."],
  ["cup", ["#dfe7dc", "#fbfaf5", "#ffffff", "#6b4226", "#e8cfa9"], "photo", ""],
  ["sun", ["#fbd9a5", "#f6a86b", "#fff3cf", "#7da87b", "#4c8059", "#28573c"], "reel", "Early start at the grower’s."],
  ["plant", ["#fdf3df", "#f4d9ae", "#d79a5b", "#c4572d"], "photo", "Snake plants like being ignored. Water every two weeks."],
  ["leaf", ["#0f3d2a", "#1f6b3f", "#2f8f57", "#6fb27f"], "photo", "Dust the leaves once a month. They grow faster."],
  ["shelf", ["#efe9dd", "#b98a5e", "#c4572d", "#fdf6e6", "#12372a"], "photo", "Shelves are full again."],
  ["words", ["#e39a6f", "#2a130a", "Repot in spring"], "photo", "Roots out of the bottom? Time for a bigger pot."],
  ["arch", ["#dfe7dc", "#7da87b", "#c4572d", "#12372a", "#1f6b3f"], "photo", ""],
  ["plant", ["#d8e6ef", "#a9c8dc", "#6f97b3", "#fdf6e6"], "reel", "Two years apart."],
  ["cup", ["#c4572d", "#f3e3d3", "#fdf6e6", "#3c2415", "#e8cfa9"], "photo", "Tea and a look round. You’re welcome any Saturday."],
  ["sun", ["#cfe3ee", "#f3e3d3", "#ffffff", "#9dbf9e", "#5f936d", "#2c6245"], "photo", "Walk to work."],
];
/** How many of the sample's posts are still to come. */
const SAMPLE_NEXT = 6;

async function picFrom(c: HTMLCanvasElement, file: Blob, name: string): Promise<{ pic: Shown; colour: string }> {
  const k = Math.min(1, SMALL / Math.max(c.width, c.height));
  const s = canvas(c.width * k, c.height * k);
  const x = s.getContext("2d")!;
  x.imageSmoothingQuality = "high";
  // A see-through picture is shown on white, as the apps do.
  x.fillStyle = "#ffffff";
  x.fillRect(0, 0, s.width, s.height);
  x.drawImage(c, 0, 0, s.width, s.height);
  const small = await canvasToBlob(s, "image/jpeg", 0.86);
  return { pic: { id: newId(), file, name, small, ratio: c.width / c.height, url: URL.createObjectURL(small) }, colour: averageColour(s) };
}

async function makeSample(today: string): Promise<{ plan: Plan; pics: Shown[] }> {
  await siteFontReady();
  const made = await Promise.all(
    SAMPLE.map(async ([name, colours, kind, caption], i) => {
      const c = scene(name, colours);
      const { pic, colour } = await picFrom(c, await canvasToBlob(c, "image/jpeg", 0.9), `sample-${i + 1}.jpg`);
      const post: Post = { id: newId(), pic: pic.id, kind, caption, posted: i >= SAMPLE_NEXT, part: 50, colour };
      return { pic, post };
    }),
  );
  return { plan: { ...emptyPlan(today), posts: made.map((m) => m.post) }, pics: made.map((m) => m.pic) };
}

/** The part of a picture the grid shows, in % of the picture. */
function cropOf(ratio: number, shape: GridShape, part: number) {
  const r = RATIO[shape];
  const w = Math.min(1, r / ratio);
  const h = Math.min(1, ratio / r);
  return { left: (1 - w) * part, top: (1 - h) * part, width: w * 100, height: h * 100, cuts: w < 0.99 || h < 0.99 };
}

export function FeedPlanner() {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [today, setToday] = useState("");
  const [sample, setSample] = useState(false);
  const [pics, setPics] = useState<Map<string, Shown>>(new Map());
  const [see, setSee] = useState<"grid" | "tone" | "order">("grid");
  const [sel, setSel] = useState("");
  const [kept, setKept] = useState(true);
  const [notes, setNotes] = useState<string[]>([]);
  const [said, setSaid] = useState("");
  const [undo, setUndo] = useState<{ post: Post; at: number } | null>(null);
  const [busy, setBusy] = useState<"" | "add" | "zip" | "grid">("");
  const [asking, setAsking] = useState(false);
  const [held, setHeld] = useState("");
  /** Photos that aren't in the store yet. */
  const fresh = useRef<FeedPic[]>([]);
  const now = useRef<{ plan: Plan | null; sample: boolean; pics: Map<string, Shown> }>({ plan, sample, pics });
  const loaded = useRef<{ promise: Promise<void>; done: () => void } | null>(null);
  if (!loaded.current) {
    let done = () => {};
    loaded.current = { promise: new Promise<void>((r) => (done = r)), done };
  }
  // Before the effects below clean up, so they can tell a change from leaving the page.
  useLayoutEffect(() => {
    now.current = { plan, sample, pics };
  }, [plan, sample, pics]);

  // The stored plan, or a sample to try. The plan can only be saved once it has been read.
  useEffect(() => {
    let alive = true;
    (async () => {
      const day = toIso(new Date());
      const found = await loadPlan(day).catch(() => {
        if (alive) setKept(false);
        return null;
      });
      const start = found ? { plan: found.plan, pics: found.pics.map((p) => ({ ...p, url: URL.createObjectURL(p.small) })) } : await makeSample(day);
      if (!alive) return;
      setToday(day);
      setPlan(start.plan);
      setPics(new Map(start.pics.map((p) => [p.id, p])));
      setSample(!found);
      setSel(start.plan.posts[found ? 0 : 1]?.id ?? "");
      loaded.current!.done();
    })();
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    const onShow = () => setToday((d) => (d && document.visibilityState === "visible" ? toIso(new Date()) : d));
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, []);

  // Keep every change in this browser, a moment after it's made. The sample isn't kept.
  useEffect(() => {
    if (!plan || sample) return;
    let waiting = true;
    const save = () => {
      if (!waiting) return;
      waiting = false;
      const sent = fresh.current;
      savePlan(plan, sent)
        .then(() => {
          fresh.current = fresh.current.filter((p) => !sent.includes(p));
          setKept(true);
        })
        .catch(() => setKept(false));
    };
    const t = setTimeout(save, 300);
    const onHide = () => document.visibilityState === "hidden" && save();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      clearTimeout(t);
      document.removeEventListener("visibilitychange", onHide);
      // Leaving the page before the moment is up still saves. A newer change saves itself.
      if (now.current.plan === plan) save();
    };
  }, [plan, sample]);

  const change = useCallback((f: (p: Plan) => Plan) => setPlan((p) => (p ? f(p) : p)), []);
  const edit = (id: string, more: Partial<Post>) => change((p) => ({ ...p, posts: p.posts.map((q) => (q.id === id ? { ...q, ...more } : q)) }));
  const say = (text: string, back: { post: Post; at: number } | null = null) => {
    setSaid(text);
    setUndo(back);
  };

  const add = useCallback(async (files: File[], into?: string) => {
    await loaded.current!.promise;
    setBusy("add");
    setSaid("");
    try {
      const bad = files.filter((f) => f.size > MAX_BYTES).map((f) => `${f.name}: bigger than 50 MB`);
      const { ok, skipped } = await checkImages(
        files.filter((f) => f.size <= MAX_BYTES),
        STILL_IMAGES,
      );
      bad.push(...skipped);
      const have = now.current.sample || into ? 0 : now.current.plan!.posts.length;
      const room = into ? 1 : MAX_POSTS - have;
      if (ok.length > room) bad.push(into ? "One photo goes in each spot, so only the first was used" : `A plan holds ${MAX_POSTS} posts, so ${ok.length - room} were left out`);
      const made: { pic: Shown; colour: string }[] = [];
      for (const f of ok.slice(0, room)) {
        try {
          // Straight to a small copy, so sixty large photos don't fill the memory.
          made.push(await picFrom(await fileToCanvas(f, SMALL), f, f.name));
        } catch {
          bad.push(`${f.name}: couldn't read this image`);
        }
      }
      setNotes(bad);
      if (!made.length) return;
      fresh.current = [...fresh.current, ...made.map((m) => m.pic)];
      setPics((all) => new Map([...all, ...made.map((m) => [m.pic.id, m.pic] as const)]));
      if (into) {
        setPlan((p) => p && { ...p, posts: p.posts.map((q) => (q.id === into ? { ...q, pic: made[0].pic.id, colour: made[0].colour, part: 50 } : q)) });
        return;
      }
      const posts = made.map((m): Post => ({ id: newId(), pic: m.pic.id, kind: "photo", caption: "", posted: false, part: 50, colour: m.colour }));
      const was = now.current.sample;
      setPlan((p) => p && { ...p, posts: [...posts, ...(was ? [] : p.posts)] });
      setSample(false);
      setSel(posts[0].id);
      setSee((v) => (v === "tone" ? v : "grid"));
    } finally {
      setBusy("");
    }
  }, []);
  /** The post that "Change photo" was pressed for. */
  const target = useRef<string | undefined>(undefined);
  const empty = !!plan && !plan.posts.length;
  const { open, input } = useFiles({
    accept: [...STILL_IMAGES, ".svg", ".heic", ".heif"].join(","),
    multiple: true,
    on: !empty,
    onFiles: (files, at) => {
      const into = at ? undefined : target.current;
      target.current = undefined;
      add(files, into);
    },
  });
  useHandoff(add);
  const choose = (into?: string) => {
    target.current = into;
    open();
  };

  const spot = () => {
    const post: Post = { id: newId(), pic: null, kind: "photo", caption: "", posted: false, part: 50, colour: SPOTS[(plan?.posts.length ?? 0) % SPOTS.length] };
    change((p) => ({ ...p, posts: [post, ...(sample ? [] : p.posts)] }));
    if (sample) say("The sample is gone. This plan is yours.");
    setSample(false);
    setSel(post.id);
    setSee("grid");
    requestAnimationFrame(() => document.getElementById("fp-caption")?.focus({ preventScroll: true }));
  };
  const startOwn = () => {
    say("");
    change((p) => ({ ...p, posts: [] }));
    setSample(false);
    setSel("");
  };
  const trySample = async () => {
    const s = await makeSample(today);
    setPics((all) => new Map([...all, ...s.pics.map((p) => [p.id, p] as const)]));
    say("");
    setPlan(s.plan);
    setSample(true);
    setSel(s.plan.posts[1].id);
    await clearPlan().catch(() => {});
  };
  const wipe = async () => {
    setAsking(false);
    fresh.current = [];
    const none = emptyPlan(today);
    setPlan(none);
    setPics(new Map());
    setSel("");
    say("Your plan is deleted from this browser.");
    // Saved now, in one step that also drops every photo. A quick reload then shows the empty plan, not the sample.
    await savePlan(none, []).catch(() => setKept(false));
  };

  const at = plan?.posts.findIndex((p) => p.id === sel) ?? -1;
  const cur = at >= 0 ? plan!.posts[at] : undefined;
  const slots = useMemo(() => (plan ? schedule(plan, today) : new Map<string, never>()), [plan, today]);
  const go = (by: number) => {
    const next = plan && movePost(plan.posts, at, at + by);
    if (next) {
      setSaid("");
      change((p) => ({ ...p, posts: next }));
    } else say(cur?.posted ? "The posts before this one aren't up yet." : "The posts after this one are already up.");
  };
  const remove = () => {
    if (!plan || !cur) return;
    const rest = plan.posts.filter((p) => p !== cur);
    change((p) => ({ ...p, posts: rest }));
    setSel(rest[Math.min(at, rest.length - 1)]?.id ?? "");
    say("Removed from the plan.", { post: cur, at });
  };
  const putBack = () => {
    if (!undo || !plan) return;
    if (plan.posts.length >= MAX_POSTS) return say(`A plan holds ${MAX_POSTS} posts. Remove one to make room.`);
    const { post, at: was } = undo;
    // Its photo may already be out of the store, so it's saved again.
    const pic = post.pic && pics.get(post.pic);
    if (pic) fresh.current = [...fresh.current, pic];
    // Only this post goes back. Anything changed since it was removed stays.
    change((p) => (p.posts.some((q) => q.id === post.id) ? p : { ...p, posts: inOrder(p.posts.toSpliced(Math.min(was, p.posts.length), 0, post)) }));
    setSel(post.id);
    say("");
  };

  // ---------- Dragging ----------
  const grid = useRef<HTMLDivElement | null>(null);
  const dragging = useRef(false);
  // A phone decides at the first touch whether the page may scroll, so this has to be there before a drag starts.
  const gridRef = useCallback((el: HTMLDivElement | null) => {
    grid.current = el;
    const still = (e: TouchEvent) => {
      if (dragging.current && e.cancelable) e.preventDefault();
    };
    el?.addEventListener("touchmove", still, { passive: false });
    return () => {
      grid.current = null;
      el?.removeEventListener("touchmove", still);
    };
  }, []);
  const ghost = useRef<HTMLDivElement>(null);
  const dragged = useRef(false);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  const onDown = (e: ReactPointerEvent<HTMLButtonElement>, id: string) => {
    if (e.button || !e.isPrimary) return;
    stop.current?.();
    const touch = e.pointerType === "touch";
    const from = { x: e.clientX, y: e.clientY };
    const last = { ...from };
    const pointer = e.pointerId;
    let active = false;
    let frame = 0;
    const place = () => {
      if (ghost.current) ghost.current.style.transform = `translate(${last.x}px, ${last.y}px) translate(-50%, -50%) rotate(2deg)`;
    };
    const over = () => {
      const tile = document.elementsFromPoint(last.x, last.y).find((n) => n instanceof HTMLElement && n.dataset.post && grid.current?.contains(n)) as HTMLElement | undefined;
      const to = tile?.dataset.post;
      if (!to || to === id) return;
      change((p) => {
        const next = movePost(
          p.posts,
          p.posts.findIndex((q) => q.id === id),
          p.posts.findIndex((q) => q.id === to),
        );
        return next ? { ...p, posts: next } : p;
      });
    };
    // Near the top or bottom of the screen, the page moves along.
    const roll = () => {
      const edge = 70;
      const by = last.y < edge ? last.y - edge : last.y > innerHeight - edge ? last.y - innerHeight + edge : 0;
      if (by) {
        window.scrollBy(0, by / 5);
        over();
      }
      frame = requestAnimationFrame(roll);
    };
    const begin = () => {
      active = true;
      dragging.current = dragged.current = true;
      setSel(id);
      setHeld(id);
      setSaid("");
      requestAnimationFrame(place);
      frame = requestAnimationFrame(roll);
    };
    const hold = touch ? setTimeout(begin, 350) : 0;
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointer) return;
      last.x = ev.clientX;
      last.y = ev.clientY;
      if (!active) {
        const far = Math.hypot(last.x - from.x, last.y - from.y);
        if (touch) {
          // Moving before the hold is up is a scroll.
          if (far > 10) end();
          return;
        }
        if (far < 6) return;
        begin();
      }
      place();
      over();
    };
    const noMenu = (ev: Event) => touch && ev.preventDefault();
    const onKey = (ev: KeyboardEvent) => ev.key === "Escape" && end();
    const end = () => {
      clearTimeout(hold);
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      window.removeEventListener("contextmenu", noMenu);
      window.removeEventListener("keydown", onKey);
      stop.current = null;
      dragging.current = false;
      setHeld("");
      // The click that follows a drag isn't a click on another post.
      setTimeout(() => (dragged.current = false), 0);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    window.addEventListener("contextmenu", noMenu);
    window.addEventListener("keydown", onKey);
    stop.current = end;
  };
  const pick = (id: string) => {
    if (!dragged.current) setSel(id);
  };

  // ---------- Downloads ----------
  const files = async (what: "zip" | "grid" | "ics") => {
    if (!plan) return;
    setNotes([]);
    if (what === "ics") {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      return downloadBlob(new Blob([planIcs(plan, today, tz)], { type: "text/calendar;charset=utf-8" }), "posting-days.ics");
    }
    setBusy(what);
    try {
      if (what === "zip") {
        const next = upNext(plan, today);
        const names = new Map<string, string>();
        const out: { name: string; data: Blob }[] = [];
        for (const { post, n } of next) {
          const p = post.pic && pics.get(post.pic);
          if (!p) continue;
          const name = photoName(n, next.length, p.name);
          names.set(p.id, name);
          out.push({ name, data: p.file });
        }
        const day = (iso: string) => fromIso(iso)!.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
        // The mark at the start tells Notepad and others that this is UTF-8.
        out.push({ name: "captions.txt", data: new Blob([`\ufeff${captionsText(plan, today, names, day)}`], { type: "text/plain;charset=utf-8" }) });
        downloadBlob(await makeZip(out), "posts.zip");
      } else {
        await siteFontReady();
        const [gap, w] = [4, 1080];
        const tw = (w - gap * 2) / 3;
        const th = Math.round(tw / RATIO[plan.shape]);
        const rows = Math.ceil(plan.posts.length / 3);
        const c = canvas(w, rows * th + (rows - 1) * gap);
        const x = c.getContext("2d")!;
        x.fillStyle = "#ffffff";
        x.fillRect(0, 0, c.width, c.height);
        x.imageSmoothingQuality = "high";
        for (const [i, post] of plan.posts.entries()) {
          const [a, b] = [(i % 3) * (tw + gap), Math.floor(i / 3) * (th + gap)];
          const p = post.pic && pics.get(post.pic);
          if (p) {
            const bmp = await createImageBitmap(p.small);
            cover(x, bmp, a, b, tw, th, post.part / 100, post.part / 100);
            bmp.close();
          } else {
            x.fillStyle = post.colour;
            x.fillRect(a, b, tw, th);
            x.fillStyle = inkOn(post.colour);
            x.font = siteFont(600, 24);
            x.textAlign = "center";
            x.fillText(post.caption.trim().split("\n")[0].slice(0, 26) || "Empty spot", a + tw / 2, b + th / 2, tw - 30);
          }
        }
        downloadBlob(await canvasToBlob(c, "image/png"), "feed-grid.png");
      }
    } catch {
      setNotes(["That didn't work. Your browser may be short of memory. Close some tabs and try again."]);
    } finally {
      setBusy("");
    }
  };

  if (!plan) return <div aria-busy="true" aria-label="Opening your plan" className="min-h-[700px] rounded-2xl border border-border bg-card" />;

  const left = plan.posts.filter((p) => !p.posted).length;
  const slot = cur && slots.get(cur.id);
  const curPic = cur?.pic ? pics.get(cur.pic) : undefined;
  const crop = curPic && cur && cropOf(curPic.ratio, plan.shape, cur.part);
  const heldPost = held ? plan.posts.find((p) => p.id === held) : undefined;
  const face = (p: Post, flat = false) => {
    const pic = p.pic ? pics.get(p.pic) : undefined;
    return pic && !flat ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={pic.url} alt="" draggable={false} className="pointer-events-none size-full object-cover" style={{ objectPosition: `${p.part}% ${p.part}%` }} />
    ) : (
      <span className="flex size-full items-center justify-center overflow-hidden p-2 text-center text-[13px] font-medium leading-snug wrap-anywhere" style={{ background: p.colour, color: inkOn(p.colour) }}>
        {!pic && <span className="line-clamp-4">{p.caption || "Empty spot"}</span>}
      </span>
    );
  };
  const KindIcon = ({ kind }: { kind: PostKind }) => (kind === "set" ? <Copy className="size-4" /> : kind === "reel" ? <SquarePlay className="size-4" /> : null);

  return (
    <div className="flex flex-wrap items-start gap-6">
      {input}
      <Main label="Feed">
        {!empty && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Segmented
              label="Show"
              className="w-full sm:w-auto sm:min-w-[290px] [&_button]:px-1"
              value={see}
              onChange={setSee}
              options={[
                { value: "grid", label: "Grid" },
                { value: "tone", label: "Colours" },
                { value: "order", label: "Posting order" },
              ]}
            />
            <div className="flex flex-wrap gap-2 [&>button]:px-3">
              <Button variant="outline" disabled={busy === "add"} onClick={() => choose()}>
                {busy === "add" ? <LoaderCircle className="animate-spin" /> : <Plus />} Add photos
              </Button>
              <Button variant="outline" onClick={spot} disabled={!sample && plan.posts.length >= MAX_POSTS}>
                Add an empty spot
              </Button>
            </div>
          </div>
        )}
        {sample && (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl bg-surface px-3.5 py-2.5 text-[13.5px]">
            <span>This is a sample, so changes to it aren&apos;t kept. Your own photos take its place.</span>
            <button type="button" onClick={startOwn} className="font-semibold underline underline-offset-4">
              Start with an empty plan
            </button>
          </div>
        )}
        {!kept && !sample && <Note tone="warn">This browser can&apos;t keep your plan. It may be full or in a private window. Download your posts before you close the page.</Note>}
        {notes.length > 0 && (
          <div role="alert">
            <Note tone="warn">{notes.length === 1 ? `${notes[0].replace(/\.$/, "")}.` : `${notes.length} things to know. ${notes.slice(0, 5).join(". ").replace(/\.\./g, ".")}.`}</Note>
          </div>
        )}
        <div aria-live="polite" className="empty:hidden">
          {said && (
            <p className="flex flex-wrap items-center gap-3 rounded-xl bg-surface px-3.5 py-2.5 text-[13.5px]">
              {said}
              {undo && (
                <button type="button" onClick={putBack} className="font-semibold underline underline-offset-4">
                  Undo
                </button>
              )}
            </p>
          )}
        </div>

        {empty ? (
          <div className="flex flex-col items-center gap-4">
            <div className="w-full">
              <Dropzone accept={STILL_IMAGES} onFiles={(f) => add(f)} title="Drop your photos here" noun={["photos", "photos"]} hint={`Up to ${MAX_POSTS}, in any order. You can move them after.`} />
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="outline" size="sm" onClick={spot}>
                Add an empty spot
              </Button>
              <Button variant="outline" size="sm" onClick={trySample}>
                Try a sample
              </Button>
            </div>
          </div>
        ) : see === "order" ? (
          left ? (
            <ol className="flex flex-col gap-2">
              {upNext(plan, today).map(({ post, n, date }) => (
                <li key={post.id}>
                  <button
                    type="button"
                    aria-pressed={post.id === sel}
                    onClick={() => setSel(post.id)}
                    className="flex w-full items-center gap-4 rounded-xl border border-border p-2.5 pr-4 text-left transition hover:border-input aria-pressed:border-foreground aria-pressed:shadow-[inset_0_0_0_1px_var(--foreground)]"
                  >
                    <b className="w-6 shrink-0 text-center tabular-nums">{n}</b>
                    <span className="h-16 w-12 shrink-0 overflow-hidden rounded-md">{face(post, !post.pic)}</span>
                    <span className="min-w-0 flex-1">
                      <b className="block text-sm font-semibold">
                        {longDay(date)}, {clock(plan.time)}
                      </b>
                      <span className="line-clamp-2 text-[13px] text-muted-foreground wrap-anywhere">{post.caption.trim() || "No caption yet"}</span>
                    </span>
                    <span className="shrink-0 text-[13px] text-muted-foreground">{POST_KINDS.find((k) => k.value === post.kind)!.label}</span>
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <p className="py-10 text-center text-sm text-muted-foreground">Every post here is marked as posted.</p>
          )
        ) : (
          <div className="mx-auto w-full max-w-[560px] overflow-hidden rounded-2xl border border-border">
            <div aria-hidden="true" className="flex items-center gap-4 bg-surface p-4">
              <span className="size-14 shrink-0 rounded-full bg-accent" />
              <span>
                <b className="text-[15px] font-semibold">Your profile</b>
                <span className="mt-2.5 flex gap-2">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="h-2 w-12 rounded-full bg-accent" />
                  ))}
                </span>
              </span>
            </div>
            <div ref={gridRef} role="group" aria-label="Posts" className="grid grid-cols-3 gap-[3px] select-none [-webkit-touch-callout:none]">
              {plan.posts.map((p) => {
                const s = slots.get(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    data-post={p.id}
                    aria-pressed={p.id === sel}
                    aria-label={`${s ? `Post ${s.n}, ${longDay(s.date)}` : "Posted"}${p.caption.trim() ? `: ${p.caption.trim().slice(0, 60)}` : ""}${p.pic ? "" : ", empty spot"}`}
                    onPointerDown={(e) => onDown(e, p.id)}
                    onClick={() => pick(p.id)}
                    className={cn(
                      "group relative cursor-grab touch-manipulation overflow-hidden focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
                      p.id === held && "opacity-30",
                    )}
                    style={{ aspectRatio: RATIO[plan.shape] }}
                  >
                    <span className={cn("block size-full", p.posted && see === "grid" && "opacity-45")}>{face(p, see === "tone")}</span>
                    {see === "grid" && (
                      <span aria-hidden="true" className="pointer-events-none absolute inset-0 text-white">
                        <span className="absolute right-1.5 top-1.5 drop-shadow-[0_1px_2px_rgb(0_0_0/.7)]">
                          <KindIcon kind={p.kind} />
                        </span>
                        {s && <span className="absolute bottom-1.5 left-1.5 rounded-[5px] bg-black/75 px-1.5 py-1 text-xs font-semibold leading-none">{shortDay(s.date)}</span>}
                      </span>
                    )}
                    {p.id === sel && <span aria-hidden="true" className="pointer-events-none absolute inset-0 shadow-[inset_0_0_0_4px_var(--cta),inset_0_0_0_6px_#fff]" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {!empty && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="min-w-0 flex-1 basis-60 text-[13px] leading-relaxed text-muted-foreground">
              {see === "tone" ? (
                "Each post as its main colour, so you can see if the mix feels even."
              ) : see === "order" ? (
                "Number 1 goes up first. The newest post sits at the top left of a profile."
              ) : (
                <>
                  <span className="pointer-coarse:hidden">Drag a post to move it.</span>
                  <span className="hidden pointer-coarse:inline">Press and hold a post to move it.</span> Faded posts are already up.
                </>
              )}
            </p>
            {see !== "order" && (
              <Segmented
                label="Grid shape"
                className="w-32"
                value={plan.shape}
                onChange={(shape) => change((p) => ({ ...p, shape }))}
                options={[
                  { value: "3:4", label: "3:4" },
                  { value: "1:1", label: "1:1" },
                ]}
              />
            )}
          </div>
        )}
      </Main>

      <Settings label="Plan settings">
        {cur && (
          <Section title={slot ? `Post ${slot.n}, ${longDay(slot.date)}` : "Already posted"}>
            <div className="grid grid-cols-[112px_minmax(0,1fr)] gap-3.5">
              <div className="grid h-[150px] place-items-center overflow-hidden rounded-lg bg-surface">
                {curPic && crop ? (
                  <div className="relative max-h-[150px] overflow-hidden" style={{ aspectRatio: curPic.ratio, ...(curPic.ratio > 112 / 150 ? { width: 112 } : { height: 150 }) }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={curPic.url} alt="The whole photo. The light part shows in the grid." className="size-full" />
                    <span aria-hidden="true" className="absolute shadow-[0_0_0_999px_rgb(0_0_0/.55)]" style={{ left: `${crop.left}%`, top: `${crop.top}%`, width: `${crop.width}%`, height: `${crop.height}%` }} />
                  </div>
                ) : (
                  <span className="size-full" style={{ background: cur.colour }} />
                )}
              </div>
              <div className="flex flex-col gap-1.5 [&>button]:h-[33px] [&>button]:justify-start [&>button]:px-2.5">
                <Button variant="outline" size="sm" disabled={at === 0} onClick={() => go(-1)}>
                  <ArrowLeft /> Move left
                </Button>
                <Button variant="outline" size="sm" disabled={at === plan.posts.length - 1} onClick={() => go(1)}>
                  <ArrowRight /> Move right
                </Button>
                <Button variant="outline" size="sm" onClick={() => choose(cur.id)}>
                  <ImageIcon /> {cur.pic ? "Change photo" : "Add a photo"}
                </Button>
                <Button variant="outline" size="sm" onClick={remove}>
                  <Trash2 /> Remove
                </Button>
              </div>
            </div>
            {crop?.cuts && <Range label="Part shown in the grid" value={cur.part} min={0} max={100} step={5} unit="%" onChange={(part) => edit(cur.id, { part })} />}
            <Segmented label="Kind of post" value={cur.kind} onChange={(kind) => edit(cur.id, { kind })} options={POST_KINDS} />
            <Field
              id="fp-caption"
              label={cur.pic ? "Caption" : "Idea"}
              hint={`${cur.caption.length.toLocaleString("en")} of ${CAPTION_MAX.toLocaleString("en")} characters.${cur.caption.length > CAPTION_MAX ? " That's too long for Instagram." : cur.caption.length > CAPTION_SHOWN ? ` Feeds cut it off after about ${CAPTION_SHOWN}.` : ""}`}
            >
              <Textarea id="fp-caption" rows={4} maxLength={5000} value={cur.caption} onChange={(e) => edit(cur.id, { caption: e.target.value })} className="min-h-24 font-sans" />
            </Field>
            <SwitchRow id="fp-posted" label="Already posted" hint="Keeps it in the grid, out of the plan" checked={cur.posted} onChange={(posted) => change((p) => ({ ...p, posts: setPosted(p.posts, cur.id, posted) }))} />
          </Section>
        )}
        <Section title="Posting days">
          <div role="group" aria-label="Posting days" className="grid grid-cols-7 gap-1.5">
            {WEEK.map(([d, name]) => (
              <button
                key={d}
                type="button"
                aria-label={name}
                aria-pressed={plan.days.includes(d)}
                // A plan needs at least one day.
                onClick={() => change((p) => ({ ...p, days: p.days.includes(d) ? (p.days.length > 1 ? p.days.filter((q) => q !== d) : p.days) : [...p.days, d] }))}
                className="h-10 rounded-lg border border-border bg-card text-sm font-medium transition hover:border-input aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background"
              >
                {name[0]}
              </button>
            ))}
          </div>
          <Field label="Start on">
            <DatePicker label="Start on" value={plan.start} onChange={(start) => start && change((p) => ({ ...p, start }))} className="w-full" />
          </Field>
          <Field label="Time">
            <TimePicker label="Time" value={plan.time} onChange={(time) => time && change((p) => ({ ...p, time }))} className="w-full" />
          </Field>
        </Section>
        {!empty && (
          <Section title="Take it with you">
            <Button onClick={() => files("zip")} disabled={!!busy || !left}>
              {busy === "zip" ? <LoaderCircle className="animate-spin" /> : <Download />} {left ? `Download ${left} ${left === 1 ? "post" : "posts"}` : "Nothing left to post"}
            </Button>
            <Button variant="outline" onClick={() => files("grid")} disabled={!!busy}>
              <ImageIcon /> Save the grid as a picture
            </Button>
            <Button variant="outline" onClick={() => files("ics")} disabled={!left}>
              <CalendarDays /> Add the days to your calendar
            </Button>
            <p className="text-[13px] leading-relaxed text-muted-foreground">You get the photos numbered in posting order, with every caption in one text file.</p>
            {!sample && (
              <div className="flex flex-col items-start gap-2 border-t border-border pt-3">
                {kept && <p className="text-[13px] leading-relaxed text-muted-foreground">Your plan and its photos are kept in this browser, on this device only.</p>}
                <Button variant="outline" size="sm" onClick={() => setAsking(true)}>
                  <Trash2 /> Delete this plan
                </Button>
              </div>
            )}
          </Section>
        )}
      </Settings>

      {heldPost &&
        createPortal(
          <div ref={ghost} aria-hidden="true" className="pointer-events-none fixed left-0 top-0 z-[60] w-28 overflow-hidden rounded-lg shadow-2xl ring-2 ring-white" style={{ aspectRatio: RATIO[plan.shape], transform: "translate(-999px, 0)" }}>
            {face(heldPost, see === "tone")}
          </div>,
          document.body,
        )}

      <Dialog.Root open={asking} onOpenChange={setAsking}>
        <Dialog.Portal>
          <Dialog.Overlay className="sheet-overlay fixed inset-0 z-[70] bg-black/60" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[71] flex w-[min(420px,calc(100vw-24px))] -translate-x-1/2 -translate-y-1/2 flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-2xl">
            <Dialog.Title className="text-base font-semibold">Delete this plan?</Dialog.Title>
            <Dialog.Description className="text-sm text-muted-foreground">The posts, captions and photos are taken out of this browser. Your own files stay where they are. You can&apos;t undo this.</Dialog.Description>
            <div className="mt-2 flex justify-end gap-2">
              <Dialog.Close asChild>
                <Button variant="outline">Keep it</Button>
              </Dialog.Close>
              <Button variant="outline" className="border-destructive/40 text-destructive hover:bg-destructive/10" onClick={wipe}>
                <Trash2 /> Delete
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
