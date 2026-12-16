import { describe, expect, it } from "vitest";
import { FANCY_STYLES } from "../text/fancy";
import { type CalendarEvent, checkEvent, googleLink, icsName, makeIcs, nextDay, outlookLink, zonedToUtc } from "./calendar";
import { cleanText, cleanUrl, findLinks } from "./clean";
import { extractLinks, linksToCsv } from "./extract";
import { buildUtm, formatLink, mailtoLink, smsLink, whatsappLink, whatsappNumber } from "./make";

describe("link cleaner", () => {
  it("removes utm_ tags and click ids, and keeps the rest", () => {
    const c = cleanUrl("https://example.com/guide?utm_source=news&utm_medium=email&id=42&fbclid=IwAR2");
    expect(c?.to).toBe("https://example.com/guide?id=42");
    expect(c?.removed).toEqual(["utm_source", "utm_medium", "fbclid"]);
  });

  it("keeps a YouTube start time but drops the share code", () => {
    expect(cleanUrl("https://www.youtube.com/watch?v=aBcD1234xyz&si=Ab12&t=30")?.to).toBe("https://www.youtube.com/watch?v=aBcD1234xyz&t=30");
    expect(cleanUrl("https://youtu.be/aBcD1234xyz?si=Ab12")?.to).toBe("https://youtu.be/aBcD1234xyz");
  });

  it("only removes site share codes on that site", () => {
    expect(cleanUrl("https://example.com/search?s=shoes&t=2")?.removed).toEqual([]);
    expect(cleanUrl("https://x.com/someone/status/1?s=20&t=abc")?.to).toBe("https://x.com/someone/status/1");
  });

  it("opens Google and Facebook redirect links", () => {
    const g = cleanUrl("https://www.google.com/url?q=https://example.net/recipes?gclid=Cj0&sa=D");
    expect(g?.to).toBe("https://example.net/recipes");
    expect(g?.removed).toEqual(["redirect", "gclid"]);
    expect(cleanUrl("https://l.facebook.com/l.php?u=https%3A%2F%2Fexample.org%2Fa%3Fb%3D1&h=AT0")?.to).toBe("https://example.org/a?b=1");
    expect(cleanUrl("https://www.google.com/url?q=https://example.net/", { unwrap: false, all: false })?.to).toBe("https://www.google.com/url?q=https://example.net/");
  });

  it("can remove everything after ?", () => {
    expect(cleanUrl("https://shop.example.org/item/7?color=blue&size=m", { unwrap: true, all: true })?.to).toBe("https://shop.example.org/item/7");
  });

  it("shortens Amazon product links", () => {
    expect(cleanUrl("https://www.amazon.co.uk/Some-Thing/dp/B0ABC12345/ref=sr_1_3?keywords=lamp&qid=17&sr=8-3")?.to).toBe("https://www.amazon.co.uk/Some-Thing/dp/B0ABC12345?keywords=lamp");
  });

  it("leaves a clean link exactly as written, and ignores text that isn't a link", () => {
    expect(cleanUrl("https://example.com")?.to).toBe("https://example.com");
    expect(cleanUrl("mailto:hi@example.com")).toBeNull();
  });

  it("finds links in text without the punctuation after them", () => {
    expect(findLinks("See https://example.com/a. And (https://en.wikipedia.org/wiki/Foo_(bar)), or www.example.org!").map((f) => f.url)).toEqual([
      "https://example.com/a",
      "https://en.wikipedia.org/wiki/Foo_(bar)",
      "https://www.example.org",
    ]);
  });

  it("cleans every link in a message and keeps the words", () => {
    const r = cleanText("Guide: https://example.com/g?utm_source=x&id=1, video https://youtu.be/abc?si=z and www.example.org/ok");
    expect(r.text).toBe("Guide: https://example.com/g?id=1, video https://youtu.be/abc and www.example.org/ok");
    expect(r.links).toHaveLength(3);
    expect(r.parts).toBe(2);
  });
});

describe("UTM link builder", () => {
  it("adds tags after the query and before the anchor", () => {
    const r = buildUtm("https://example.com/sale?id=4#top", { source: "Newsletter", medium: "email", campaign: "Winter Sale 2026" });
    expect(r.link).toBe("https://example.com/sale?id=4&utm_source=newsletter&utm_medium=email&utm_campaign=winter_sale_2026#top");
  });

  it("adds https:// and replaces tags the link already had", () => {
    const r = buildUtm("example.com/page?utm_source=old", { source: "flyer", medium: "qr" }, "-", false);
    expect(r.link).toBe("https://example.com/page?utm_source=flyer&utm_medium=qr");
    expect(r.replaced).toEqual(["source"]);
  });

  it("encodes spaces as %20 when asked, and says when the link is wrong", () => {
    expect(buildUtm("https://example.com", { campaign: "Open Day" }, "%20", false).link).toBe("https://example.com/?utm_campaign=Open%20Day");
    expect(buildUtm("not a link", { source: "x" }).ok).toBe(false);
  });
});

describe("WhatsApp, email and text message links", () => {
  it("drops spaces and the leading 0, or keeps a number typed with +", () => {
    expect(whatsappNumber("44", "07700 900-123")).toBe("447700900123");
    expect(whatsappNumber("44", "+60 12 345 6789")).toBe("60123456789");
    expect(whatsappNumber("44", "0060 12 345")).toBe("6012345");
    expect(whatsappLink("447700900123", "Hi! Table for 2?")).toBe("https://wa.me/447700900123?text=Hi!%20Table%20for%202%3F");
    expect(whatsappLink("", "Hi")).toBe("https://wa.me/?text=Hi");
  });

  it("makes mailto: and sms: links", () => {
    expect(mailtoLink({ to: "a@example.com; b@example.com", subject: "Order & refund", body: "Line 1\nLine 2" })).toBe(
      "mailto:a@example.com,b@example.com?subject=Order%20%26%20refund&body=Line%201%0D%0ALine%202",
    );
    expect(smsLink("+44 7700 900123", "Hi there")).toBe("sms:+447700900123?body=Hi%20there");
  });

  it("formats a link as HTML or Markdown", () => {
    expect(formatLink('mailto:a@b.co?subject="x"', "Email us", "html")).toBe('<a href="mailto:a@b.co?subject=&quot;x&quot;">Email us</a>');
    expect(formatLink("mailto:a@b.co", "Email [us]", "md")).toBe("[Email \\[us\\]](mailto:a@b.co)");
  });
});

const EVENT: CalendarEvent = {
  title: "Open studio, evening",
  startDate: "2027-01-14",
  startTime: "18:30",
  endDate: "2027-01-14",
  endTime: "21:00",
  allDay: false,
  timeZone: "Europe/London",
  location: "12 Mill Lane; Bristol",
  details: "Drinks\nand a talk",
  reminder: 60,
  repeat: "",
};

describe("calendar events", () => {
  it("reads wall-clock times in the event's time zone", () => {
    expect(zonedToUtc("2027-01-14", "18:30", "Europe/London").toISOString()).toBe("2027-01-14T18:30:00.000Z");
    expect(zonedToUtc("2027-07-14", "18:30", "Europe/London").toISOString()).toBe("2027-07-14T17:30:00.000Z");
    expect(zonedToUtc("2027-01-14", "09:00", "Asia/Kuala_Lumpur").toISOString()).toBe("2027-01-14T01:00:00.000Z");
    expect(nextDay("2027-02-28")).toBe("2027-03-01");
  });

  it("makes a valid .ics file with escaped text and a reminder", () => {
    const ics = makeIcs(EVENT, "abc@localtab.cc", new Date("2026-12-16T10:00:00Z"));
    expect(ics).toContain("DTSTART:20270114T183000Z\r\nDTEND:20270114T210000Z");
    expect(ics).toContain("SUMMARY:Open studio\\, evening");
    expect(ics).toContain("LOCATION:12 Mill Lane\\; Bristol");
    expect(ics).toContain("DESCRIPTION:Drinks\\nand a talk");
    expect(ics).toContain("TRIGGER:-PT60M");
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    for (const line of ics.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });

  it("keeps the time zone for repeating events, and uses dates for all-day ones", () => {
    expect(makeIcs({ ...EVENT, repeat: "WEEKLY" }, "x")).toContain("DTSTART;TZID=Europe/London:20270114T183000\r\nDTEND;TZID=Europe/London:20270114T210000");
    const day = makeIcs({ ...EVENT, allDay: true, endDate: "2027-01-15", reminder: 0 }, "x");
    expect(day).toContain("DTSTART;VALUE=DATE:20270114\r\nDTEND;VALUE=DATE:20270116");
    expect(day).not.toContain("VALARM");
  });

  it("folds long lines", () => {
    const ics = makeIcs({ ...EVENT, details: "é".repeat(100) }, "x");
    expect(ics).toMatch(/\r\n é/);
  });

  it("says when an event ends before it starts", () => {
    expect(checkEvent({ ...EVENT, endTime: "17:00" }).ok).toBe(false);
  });

  it("makes Google Calendar and Outlook links, and a file name", () => {
    const g = googleLink(EVENT);
    expect(g).toContain("dates=20270114T183000Z%2F20270114T210000Z");
    expect(g).toContain("text=Open%20studio%2C%20evening");
    expect(g).toContain("ctz=Europe%2FLondon");
    expect(outlookLink(EVENT)).toContain("startdt=2027-01-14T18%3A30%3A00Z");
    expect(icsName("Café night: 2027!")).toBe("cafe-night-2027.ics");
  });
});

describe("link extractor", () => {
  const TEXT = `<a href="https://example.com/a?x=1&amp;y=2">A</a> https://example.com/a?x=1&y=2
  https://shop.example.org/7?fbclid=1 and https://shop.example.org/7?fbclid=2, mail hello@example.com or https://docs.example.net/start.`;

  it("finds links in HTML and text and removes duplicates", () => {
    const r = extractLinks(TEXT);
    expect(r.total).toBe(5);
    expect(r.links.map((l) => [l.url, l.count])).toEqual([
      ["https://example.com/a?x=1&y=2", 2],
      ["https://shop.example.org/7?fbclid=1", 1],
      ["https://shop.example.org/7?fbclid=2", 1],
      ["https://docs.example.net/start", 1],
    ]);
  });

  it("can clean tracking, add emails, keep one site and sort", () => {
    const o = { dedupe: true, clean: true, emails: true, only: "", sort: "site" as const };
    expect(extractLinks(TEXT, o).links.map((l) => l.url)).toEqual([
      "https://docs.example.net/start",
      "https://example.com/a?x=1&y=2",
      "https://shop.example.org/7",
      "mailto:hello@example.com",
    ]);
    expect(extractLinks(TEXT, { ...o, only: "www.example.org" }).links.map((l) => l.url)).toEqual(["https://shop.example.org/7"]);
    expect(linksToCsv(extractLinks(TEXT).links.slice(0, 1))).toBe('Link,Site,Times found\r\nhttps://example.com/a?x=1&y=2,example.com,2\r\n');
  });
});

describe("fancy text", () => {
  const style = (id: string) => FANCY_STYLES.find((s) => s.id === id)!.make;
  it("swaps letters and digits for look-alikes", () => {
    expect([...style("bold")("Ab1")].map((c) => c.codePointAt(0))).toEqual([0x1d400, 0x1d41b, 0x1d7cf]);
    expect(style("outline")("CR")).toBe(String.fromCodePoint(0x2102, 0x211d));
    expect(style("wide")("a b")).toBe(String.fromCodePoint(0xff41, 0x3000, 0xff42));
    expect(style("upside-down")("ab!")).toBe(String.fromCodePoint(0xa1, 0x71, 0x250));
  });

  it("leaves accents and other scripts alone", () => {
    for (const s of FANCY_STYLES.filter((x) => !["strike", "underline", "upside-down", "small-caps"].includes(x.id))) expect(s.make("é ü 中"), s.id).toContain("é");
  });
});
