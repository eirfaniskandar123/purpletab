import { describe, expect, it } from "vitest";
import { CONTACT_EMAIL } from "./site";
import { REQUEST_MAX, requestMail } from "./request";

describe("requestMail", () => {
  it("addresses the email and keeps the words as they were typed", () => {
    const url = new URL(requestMail("  50% off & more?\nTwo lines  "));
    expect(url.pathname).toBe(CONTACT_EMAIL);
    expect(url.searchParams.get("subject")).toBe("Tool request");
    expect(url.searchParams.get("body")).toBe("50% off & more?\r\nTwo lines");
  });
  it("stays short enough for a link", () => {
    expect(new URL(requestMail("a".repeat(5000))).searchParams.get("body")).toHaveLength(REQUEST_MAX);
  });
});
