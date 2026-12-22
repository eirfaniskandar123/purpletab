import { type CalendarEvent, makeIcsMany, nextDay } from "@/lib/links/calendar";

/** A plan for a profile grid: which posts go up, in what order and on which days. */

export type PostKind = "photo" | "set" | "reel";
export const POST_KINDS: { value: PostKind; label: string }[] = [
  { value: "photo", label: "Photo" },
  { value: "set", label: "Carousel" },
  { value: "reel", label: "Reel" },
];
export interface Post {
  id: string;
  /** The picture's id in the store, or null for an empty spot. */
  pic: string | null;
  kind: PostKind;
  caption: string;
  posted: boolean;
  /** Which part shows when the grid cuts some of it off, 0 to 100. */
  part: number;
  /** The picture's main colour, or the colour of an empty spot. */
  colour: string;
}
export type GridShape = "3:4" | "1:1";
export interface Plan {
  /** Newest first, as on a profile. Planned posts come before the posted ones. */
  posts: Post[];
  /** Days of the week to post on: 0 is Sunday. */
  days: number[];
  /** "YYYY-MM-DD" */
  start: string;
  /** "HH:MM" */
  time: string;
  shape: GridShape;
}
export const MAX_POSTS = 60;
export const CAPTION_MAX = 2200;
/** About how much of a caption shows in the feed before "more". */
export const CAPTION_SHOWN = 125;

export const emptyPlan = (today: string): Plan => ({ posts: [], days: [1, 3, 5], start: today, time: "18:00", shape: "3:4" });
export const inOrder = (posts: Post[]) => [...posts.filter((p) => !p.posted), ...posts.filter((p) => p.posted)];

const weekday = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};

export interface Slot {
  n: number;
  date: string;
}
/**
 * The day each planned post goes up. The last planned post in the grid is the first to go up. Days that have passed
 * are skipped, so marking a post as posted doesn't put the next one on an old date.
 */
export function schedule(plan: Plan, today: string): Map<string, Slot> {
  const out = new Map<string, Slot>();
  const days = plan.days.length ? plan.days : [weekday(plan.start)];
  let date = plan.start > today ? plan.start : today;
  let n = 0;
  for (const p of plan.posts.filter((q) => !q.posted).reverse()) {
    while (!days.includes(weekday(date))) date = nextDay(date);
    out.set(p.id, { n: ++n, date });
    date = nextDay(date);
  }
  return out;
}

/** Moves a post, but never past the line between planned and posted. Null when it can't move there. */
export function movePost(posts: Post[], from: number, to: number): Post[] | null {
  if (from === to || !posts[from] || !posts[to] || posts[from].posted !== posts[to].posted) return null;
  const out = [...posts];
  out.splice(to, 0, ...out.splice(from, 1));
  return out;
}

/** Marks a post as posted, or puts it back in the plan. It goes next to the line between the two. */
export function setPosted(posts: Post[], id: string, posted: boolean): Post[] {
  const p = posts.find((q) => q.id === id);
  if (!p) return posts;
  const rest = posts.filter((q) => q !== p);
  return [...rest.filter((q) => !q.posted), { ...p, posted }, ...rest.filter((q) => q.posted)];
}

const kindName = (k: PostKind) => POST_KINDS.find((q) => q.value === k)!.label;
/** Planned posts, first to go up first. */
export const upNext = (plan: Plan, today: string) => {
  const slots = schedule(plan, today);
  return plan.posts
    .filter((p) => !p.posted)
    .reverse()
    .map((post) => ({ post, ...slots.get(post.id)! }));
};

/** "01-new-window.jpg": numbered in posting order, with the photo's own name. */
export const photoName = (n: number, total: number, name: string) => `${String(n).padStart(Math.max(2, String(total).length), "0")}-${name.replace(/[\\/:*?"<>|]+/g, "-")}`;

export function captionsText(plan: Plan, today: string, names: Map<string, string>, day: (iso: string) => string): string {
  return `${upNext(plan, today)
    .map(({ post, n, date }) =>
      [`${n}. ${day(date)}, ${plan.time}`, `${kindName(post.kind)}${post.pic ? `: ${names.get(post.pic) ?? "photo"}` : ", no photo yet"}`, "", post.caption.trim() || "(no caption yet)"].join("\r\n"),
    )
    .join(`\r\n\r\n${"-".repeat(40)}\r\n\r\n`)}\r\n`;
}

/** A calendar file with one event for each planned post. Loading it again updates the same events. */
export function planIcs(plan: Plan, today: string, timeZone: string, now = new Date()): string {
  return makeIcsMany(
    upNext(plan, today).map(({ post, date }) => {
      const [h, m] = plan.time.split(":").map(Number);
      const end = h * 60 + m + 15;
      const first = post.caption.trim().split("\n")[0];
      const event: CalendarEvent = {
        title: `Post: ${first ? (first.length > 60 ? `${first.slice(0, 60).trimEnd()}…` : first) : kindName(post.kind)}`,
        startDate: date,
        startTime: plan.time,
        endDate: end >= 1440 ? nextDay(date) : date,
        endTime: `${String(Math.floor(end / 60) % 24).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`,
        allDay: false,
        timeZone,
        location: "",
        details: post.caption.trim(),
        reminder: 0,
        repeat: "",
      };
      return { event, uid: `${post.id}@localtab.cc` };
    }),
    now,
    "Feed planner",
  );
}

// ---------- Reading a stored plan ----------

const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v);

/** A stored plan with anything odd taken out, or null when it can't be used. */
export function cleanPlan(v: unknown, today: string): Plan | null {
  if (!v || typeof v !== "object" || !Array.isArray((v as Plan).posts)) return null;
  const p = v as Partial<Record<keyof Plan, unknown>> & { posts: unknown[] };
  const seen = new Set<string>();
  const posts = p.posts.slice(0, MAX_POSTS).flatMap((q): Post[] => {
    if (!q || typeof q !== "object") return [];
    const o = q as Record<string, unknown>;
    if (typeof o.id !== "string" || !o.id || seen.has(o.id)) return [];
    seen.add(o.id);
    return [
      {
        id: o.id,
        pic: typeof o.pic === "string" ? o.pic : null,
        kind: POST_KINDS.some((k) => k.value === o.kind) ? (o.kind as PostKind) : "photo",
        caption: typeof o.caption === "string" ? o.caption : "",
        posted: o.posted === true,
        part: typeof o.part === "number" && o.part >= 0 && o.part <= 100 ? o.part : 50,
        colour: typeof o.colour === "string" && /^#[0-9a-f]{6}$/i.test(o.colour) ? o.colour : "#d9d5cc",
      },
    ];
  });
  const base = emptyPlan(today);
  const days = Array.isArray(p.days) ? [...new Set(p.days.filter((d): d is number => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6))] : [];
  return {
    posts: inOrder(posts),
    days: days.length ? days : base.days,
    start: isDate(p.start) ? p.start : base.start,
    time: typeof p.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(p.time) ? p.time : base.time,
    shape: p.shape === "1:1" ? "1:1" : "3:4",
  };
}
