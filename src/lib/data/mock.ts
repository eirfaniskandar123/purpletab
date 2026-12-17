/**
 * Mock data: realistic fake rows for testing. Each row is one made-up person or thing, so the email
 * matches the name and the country matches the city. Emails use example.com/.org/.net and phone
 * numbers use 555-01xx, which are set aside for examples and never reach anyone.
 */

export type ColumnType =
  | "id"
  | "first"
  | "last"
  | "full"
  | "email"
  | "phone"
  | "job"
  | "company"
  | "street"
  | "city"
  | "country"
  | "postcode"
  | "number"
  | "price"
  | "date"
  | "datetime"
  | "bool"
  | "pick"
  | "words"
  | "sentence"
  | "product"
  | "uuid"
  | "username"
  | "password"
  | "url"
  | "ip"
  | "colour";

export interface ColumnOptions {
  /** ID: the first number. */
  start?: number;
  /** Number and price: the range. */
  min?: number;
  max?: number;
  /** Number: decimal places. */
  decimals?: number;
  /** Date: the range, as YYYY-MM-DD. */
  from?: string;
  to?: string;
  /** Pick from my list: the values, split by commas. */
  list?: string;
  /** Words: how many. */
  words?: number;
  /** The share of blank cells, 0 to 90. */
  blank?: number;
}

export interface Column {
  name: string;
  type: ColumnType;
  o: ColumnOptions;
}

export type Locale = "en" | "my";
export type Format = "csv" | "json" | "sql";
export type Value = string | number | boolean | null;

export const COLUMN_GROUPS: { label: string; items: [ColumnType, string][] }[] = [
  { label: "People", items: [["id", "ID number"], ["first", "First name"], ["last", "Last name"], ["full", "Full name"], ["email", "Email"], ["phone", "Phone number"], ["job", "Job title"], ["company", "Company"]] },
  { label: "Places", items: [["street", "Street address"], ["city", "City"], ["country", "Country"], ["postcode", "Postcode"]] },
  { label: "Numbers and dates", items: [["number", "Number"], ["price", "Price"], ["date", "Date"], ["datetime", "Date and time"], ["bool", "Yes or no"]] },
  { label: "Text", items: [["pick", "Pick from my list"], ["words", "Words"], ["sentence", "Sentence"], ["product", "Product name"]] },
  { label: "Internet", items: [["uuid", "UUID"], ["username", "Username"], ["password", "Password hash"], ["url", "Website"], ["ip", "IP address"], ["colour", "Colour (hex)"]] },
];
export const COLUMN_NAMES = Object.fromEntries(COLUMN_GROUPS.flatMap((g) => g.items)) as Record<ColumnType, string>;

/** Names as people really have them: a first name, a family name, and the order they're written in. */
type Person = [first: string, last: string, familyFirst?: 1];

const PEOPLE: Record<Locale, { people: Person[]; places: [string, string, string][]; streets: string[]; roads: string[] }> = {
  en: {
    people: ["Olivia", "Jack", "Emily", "Harry", "Sophie", "James", "Grace", "Oliver", "Lucy", "George", "Ella", "Thomas", "Amelia", "William", "Ruby", "Henry", "Chloe", "Daniel", "Hannah", "Samuel"].flatMap((f, i) =>
      [["Smith", "Jones", "Taylor", "Brown", "Williams", "Wilson", "Johnson", "Davies", "Robinson", "Wright", "Thompson", "Evans", "Walker", "White", "Roberts", "Green", "Hall", "Wood", "Clarke", "Hughes"][i], ["Patel", "Murphy", "Campbell", "Lewis", "Martin", "Scott", "Baker", "Adams", "Mitchell", "Turner", "Moore", "Cooper", "Ward", "King", "Price", "Bell", "Kelly", "Shaw", "Young", "Allen"][i]].map((l): Person => [f, l]),
    ),
    places: [
      ["London", "United Kingdom", "SW1A 1AA"],
      ["Manchester", "United Kingdom", "M1 1AE"],
      ["Bristol", "United Kingdom", "BS1 4DJ"],
      ["Edinburgh", "United Kingdom", "EH1 1YZ"],
      ["Dublin", "Ireland", "D02 X285"],
      ["New York", "United States", "10001"],
      ["Chicago", "United States", "60601"],
      ["Seattle", "United States", "98101"],
      ["Toronto", "Canada", "M5H 2N2"],
      ["Sydney", "Australia", "2000"],
      ["Melbourne", "Australia", "3000"],
      ["Auckland", "New Zealand", "1010"],
    ],
    streets: ["Main", "Park", "Hill", "Station", "Church", "River", "Garden", "Market", "Orchard", "Lake", "Mill", "Victoria"],
    roads: ["Street", "Road", "Avenue", "Lane", "Way", "Close"],
  },
  my: {
    people: [
      ["Ahmad Faiz", "bin Ismail"],
      ["Nurul Aina", "binti Abdullah"],
      ["Siti Hajar", "binti Yusof"],
      ["Muhammad Hafiz", "bin Hassan"],
      ["Farah", "binti Rahman"],
      ["Amirul", "bin Zakaria"],
      ["Nur Izzati", "binti Kamal"],
      ["Mohd Haziq", "bin Razak"],
      ["Aisyah", "binti Osman"],
      ["Danial", "bin Sulaiman"],
      ["Wei Jie", "Tan", 1],
      ["Mei Ling", "Lim", 1],
      ["Jia Hui", "Wong", 1],
      ["Kah Seng", "Lee", 1],
      ["Hui Min", "Ng", 1],
      ["Zi Xuan", "Chong", 1],
      ["Jun Hao", "Teoh", 1],
      ["Xin Yi", "Goh", 1],
      ["Kavitha", "a/p Ramasamy"],
      ["Arun", "a/l Subramaniam"],
      ["Rajesh", "a/l Krishnan"],
      ["Priya", "a/p Muthu"],
      ["Thinesh", "a/l Ganesan"],
      ["Daniel", "Chong"],
      ["Sarah", "Lee"],
      ["Melissa", "Jitom"],
    ],
    places: [
      ["Kuala Lumpur", "Malaysia", "50450"],
      ["Petaling Jaya", "Malaysia", "46100"],
      ["Shah Alam", "Malaysia", "40000"],
      ["George Town", "Malaysia", "10200"],
      ["Johor Bahru", "Malaysia", "80000"],
      ["Ipoh", "Malaysia", "30000"],
      ["Kota Kinabalu", "Malaysia", "88000"],
      ["Kuching", "Malaysia", "93000"],
      ["Melaka", "Malaysia", "75000"],
      ["Seremban", "Malaysia", "70000"],
      ["Kuantan", "Malaysia", "25000"],
      ["Putrajaya", "Malaysia", "62000"],
    ],
    streets: ["Jalan Ampang", "Jalan Bukit Bintang", "Jalan Tun Razak", "Jalan Sultan Ismail", "Jalan Merdeka", "Jalan Damai", "Jalan Mawar", "Jalan Melati", "Jalan Cempaka", "Jalan Kenanga", "Lorong Bunga Raya", "Persiaran Perdana"],
    roads: [""],
  },
};

const JOBS = ["Accountant", "Graphic designer", "Nurse", "Software engineer", "Teacher", "Sales manager", "Chef", "Data analyst", "Pharmacist", "Marketing lead", "Architect", "Support agent", "Project manager", "Electrician", "Lawyer", "Photographer"];
const CO = [
  ["North", "Blue", "Bright", "Green", "Silver", "Rapid", "Cedar", "Harbour", "Summit", "Maple", "Coral", "Golden"],
  ["wind", "peak", "leaf", "stone", "field", "bridge", "line", "path", "wave", "light"],
  ["Labs", "Foods", "Studio", "Logistics", "Health", "Partners", "Systems", "Trading", "Works", "Group"],
];
const PRODUCT = [
  ["Classic", "Organic", "Compact", "Deluxe", "Smart", "Everyday", "Travel", "Mini", "Pro", "Eco"],
  ["coffee beans", "water bottle", "desk lamp", "backpack", "notebook", "tea set", "phone stand", "yoga mat", "rice cooker", "headphones", "umbrella", "lunch box"],
];
const LOREM = "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim minim veniam quis nostrud exercitation ullamco laboris nisi aliquip commodo".split(" ");
const B64ISH = "./ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

/** A random number maker: the same seed gives the same numbers. */
export function seeded(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

const pad = (n: number, d: number) => String(n).padStart(d, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}`;
const day = (s: string | undefined, fallback: Date) => {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s ?? "");
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : fallback;
};
/** Letters only, without accents, for emails and usernames. */
const plain = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/^(bin|binti|a\/l|a\/p) /, "")
    .replace(/[^a-z]+/g, "");

/** Make `count` rows for these columns. */
export function makeRows(columns: Column[], count: number, locale: Locale, seed: string): Value[][] {
  const rnd = seeded(`${seed}|${locale}|${columns.map((c) => `${c.name}:${c.type}`).join(",")}`);
  const L = PEOPLE[locale];
  const pick = <T>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];
  const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  const rows: Value[][] = [];
  for (let r = 0; r < count; r++) {
    let person: { first: string; last: string; familyFirst: boolean; place: [string, string, string] } | undefined;
    let company: string | undefined;
    const who = () => {
      if (!person) {
        const [first, last, ff] = pick(L.people);
        person = { first, last, familyFirst: !!ff, place: pick(L.places) };
      }
      return person;
    };
    const co = () => (company ??= `${pick(CO[0])}${pick(CO[1])} ${pick(CO[2])}`);
    rows.push(
      columns.map((c): Value => {
        const o = c.o;
        if (o.blank && rnd() * 100 < o.blank) return null;
        switch (c.type) {
          case "id":
            return (Number.isFinite(o.start) ? o.start! : 1) + r;
          case "first":
            return who().first;
          case "last":
            return who().last;
          case "full": {
            const p = who();
            return p.familyFirst ? `${p.last} ${p.first}` : `${p.first} ${p.last}`;
          }
          case "email": {
            const p = who();
            return `${plain(p.first)}.${plain(p.last)}${int(0, 3) ? "" : int(1, 99)}@example.${pick(["com", "org", "net"])}`;
          }
          case "phone":
            // Only +1 555-0100 to 0199 is set aside for made-up numbers, so every locale uses it.
            return `+1 555-01${pad(int(0, 99), 2)}`;
          case "job":
            return pick(JOBS);
          case "company":
            return co();
          case "street":
            return locale === "my" ? `${int(1, 120)}, ${pick(L.streets)}` : `${int(1, 240)} ${pick(L.streets)} ${pick(L.roads)}`;
          case "city":
            return who().place[0];
          case "country":
            return who().place[1];
          case "postcode":
            return who().place[2];
          case "number": {
            const a = o.min ?? 0;
            const b = o.max ?? 100;
            const d = Math.max(0, Math.min(6, o.decimals ?? 0));
            return Number((Math.min(a, b) + rnd() * Math.abs(b - a)).toFixed(d));
          }
          case "price": {
            const a = Math.min(o.min ?? 1, o.max ?? 100);
            const b = Math.max(o.min ?? 1, o.max ?? 100);
            // Prices end in .99, .49 or .00, as shop prices do.
            const whole = int(Math.floor(a), Math.max(Math.floor(a), Math.floor(b) - 1));
            return Number((whole + pick([0.99, 0.49, 0.99, 0])).toFixed(2));
          }
          case "date":
          case "datetime": {
            const a = day(o.from, new Date(2025, 0, 1));
            const b = day(o.to, new Date(2026, 11, 1));
            const lo = Math.min(a.getTime(), b.getTime());
            const d = new Date(lo + rnd() * Math.abs(b.getTime() - a.getTime()));
            return c.type === "date" ? ymd(d) : `${ymd(d)} ${pad(int(7, 22), 2)}:${pad(int(0, 59), 2)}:${pad(int(0, 59), 2)}`;
          }
          case "bool":
            return rnd() < 0.7;
          case "pick": {
            const list = (o.list ?? "")
              .split(",")
              .map((x) => x.trim())
              .filter(Boolean);
            return list.length ? pick(list) : null;
          }
          case "words":
            return Array.from({ length: Math.max(1, Math.min(50, o.words ?? 3)) }, () => pick(LOREM)).join(" ");
          case "sentence": {
            const w = Array.from({ length: int(6, 12) }, () => pick(LOREM)).join(" ");
            return `${w[0].toUpperCase()}${w.slice(1)}.`;
          }
          case "product":
            return `${pick(PRODUCT[0])} ${pick(PRODUCT[1])}`;
          case "uuid": {
            const h = (n: number) => Array.from({ length: n }, () => "0123456789abcdef"[int(0, 15)]).join("");
            return `${h(8)}-${h(4)}-4${h(3)}-${"89ab"[int(0, 3)]}${h(3)}-${h(12)}`;
          }
          case "username":
            return `${plain(who().first)}_${int(10, 999)}`;
          case "password":
            return `$2b$10$${Array.from({ length: 53 }, () => pick(B64ISH.split(""))).join("")}`;
          case "url":
            return `https://${plain(co())}.example.com`;
          case "ip":
            // The three blocks set aside for examples, so no address belongs to anyone.
            return `${pick(["192.0.2", "198.51.100", "203.0.113"])}.${int(1, 254)}`;
          case "colour":
            return `#${int(0, 0xffffff).toString(16).padStart(6, "0")}`;
        }
        return null;
      }),
    );
  }
  return rows;
}

const csvCell = (v: Value) => (v == null ? "" : /[",\r\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const sqlValue = (v: Value) => (v == null ? "NULL" : typeof v === "number" ? String(v) : typeof v === "boolean" ? (v ? "TRUE" : "FALSE") : `'${v.replace(/'/g, "''")}'`);
/** A name that works unquoted in any SQL database. */
export const sqlName = (s: string) => s.trim().replace(/[^\w]+/g, "_").replace(/^(\d)/, "_$1") || "data";

/** The rows as a file. SQL goes 500 rows to an INSERT, which loads far faster than a row at a time. */
export function formatRows(columns: Column[], rows: Value[][], format: Format, table = "data"): string {
  const names = columns.map((c, i) => c.name.trim() || `column_${i + 1}`);
  if (format === "csv") return [names.map(csvCell).join(","), ...rows.map((r) => r.map(csvCell).join(","))].join("\r\n") + "\r\n";
  if (format === "json") return `[\n${rows.map((r) => `  ${JSON.stringify(Object.fromEntries(names.map((n, i) => [n, r[i]])))}`).join(",\n")}\n]\n`;
  const t = sqlName(table);
  const cols = names.map(sqlName).join(", ");
  const out: string[] = [];
  for (let i = 0; i < rows.length; i += 500)
    out.push(
      `INSERT INTO ${t} (${cols}) VALUES\n${rows
        .slice(i, i + 500)
        .map((r) => `  (${r.map(sqlValue).join(", ")})`)
        .join(",\n")};`,
    );
  return out.join("\n\n") + "\n";
}

export type Preset = "people" | "orders" | "products" | "accounts";

export const PRESETS: Record<Preset, { label: string; table: string; columns: Column[] }> = {
  people: {
    label: "People",
    table: "people",
    columns: [
      { name: "id", type: "id", o: {} },
      { name: "first_name", type: "first", o: {} },
      { name: "last_name", type: "last", o: {} },
      { name: "email", type: "email", o: {} },
      { name: "phone", type: "phone", o: { blank: 10 } },
      { name: "city", type: "city", o: {} },
      { name: "country", type: "country", o: {} },
      { name: "signed_up", type: "date", o: { from: "2024-01-01", to: "2026-12-01" } },
      { name: "plan", type: "pick", o: { list: "Free, Pro, Team" } },
      { name: "active", type: "bool", o: {} },
    ],
  },
  orders: {
    label: "Orders",
    table: "orders",
    columns: [
      { name: "order_id", type: "id", o: { start: 1001 } },
      { name: "customer", type: "full", o: {} },
      { name: "email", type: "email", o: {} },
      { name: "product", type: "product", o: {} },
      { name: "quantity", type: "number", o: { min: 1, max: 5, decimals: 0 } },
      { name: "price", type: "price", o: { min: 5, max: 250 } },
      { name: "ordered_at", type: "datetime", o: { from: "2026-10-01", to: "2026-12-15" } },
      { name: "status", type: "pick", o: { list: "Paid, Shipped, Delivered, Refunded" } },
    ],
  },
  products: {
    label: "Products",
    table: "products",
    columns: [
      { name: "sku", type: "id", o: { start: 5001 } },
      { name: "name", type: "product", o: {} },
      { name: "price", type: "price", o: { min: 3, max: 400 } },
      { name: "in_stock", type: "number", o: { min: 0, max: 500, decimals: 0 } },
      { name: "colour", type: "colour", o: {} },
      { name: "description", type: "sentence", o: { blank: 20 } },
    ],
  },
  accounts: {
    label: "Accounts",
    table: "accounts",
    columns: [
      { name: "user_id", type: "uuid", o: {} },
      { name: "username", type: "username", o: {} },
      { name: "email", type: "email", o: {} },
      { name: "password_hash", type: "password", o: {} },
      { name: "last_ip", type: "ip", o: {} },
      { name: "created_at", type: "datetime", o: { from: "2023-01-01", to: "2026-12-15" } },
      { name: "is_admin", type: "bool", o: {} },
    ],
  },
};
