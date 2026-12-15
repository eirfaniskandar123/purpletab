import { describe, expect, it } from "vitest";
import { groupCount, groupsToCsv, makeGroups, parseNames, shuffle } from "./groups";
import { compareSample, normalQuantile, surveySample, zFor } from "./sample";

/** A repeatable stand-in for crypto randomness. */
function seeded(seed = 1) {
  let s = seed;
  return () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
}

describe("random groups", () => {
  it("reads one name a line, or a single comma list", () => {
    expect(parseNames(" Ana \n\nBen\r\nCai ")).toEqual(["Ana", "Ben", "Cai"]);
    expect(parseNames("Ana, Ben ,Cai")).toEqual(["Ana", "Ben", "Cai"]);
    expect(parseNames("Smith, Ana\nLee, Ben")).toEqual(["Smith, Ana", "Lee, Ben"]);
  });

  it("keeps every name exactly once", () => {
    const names = Array.from({ length: 23 }, (_, i) => `P${i}`);
    const groups = makeGroups(names, "groups", 4, seeded());
    expect(groups.flat().sort()).toEqual(names.slice().sort());
  });

  it("keeps groups as even as possible", () => {
    const names = Array.from({ length: 10 }, (_, i) => `P${i}`);
    expect(makeGroups(names, "groups", 3, seeded()).map((g) => g.length)).toEqual([4, 3, 3]);
    // Groups of at most 3 from 10 people: 4 groups of 3, 3, 2, 2, not 3, 3, 3, 1.
    expect(makeGroups(names, "size", 3, seeded()).map((g) => g.length)).toEqual([3, 3, 2, 2]);
    expect(groupCount(5, "groups", 9)).toBe(5);
    expect(groupCount(0, "size", 3)).toBe(0);
  });

  it("shuffles fairly: each item lands in each place about equally often", () => {
    const rand = seeded(7);
    const counts = [0, 0, 0, 0];
    for (let i = 0; i < 8000; i++) counts[shuffle(["a", "b", "c", "d"], rand).indexOf("a")]++;
    for (const c of counts) expect(Math.abs(c - 2000)).toBeLessThan(200);
  });

  it("writes CSV with quoted names where needed", () => {
    expect(groupsToCsv([["Ana", 'Ben "B"'], ["Lee, Cai"]])).toBe('Group,Name\r\n1,Ana\r\n1,"Ben ""B"""\r\n2,"Lee, Cai"\r\n');
  });
});

describe("sample size", () => {
  it("knows the usual z-scores", () => {
    expect(zFor(0.95)).toBeCloseTo(1.96, 2);
    expect(zFor(0.99)).toBeCloseTo(2.5758, 3);
    expect(normalQuantile(0.8)).toBeCloseTo(0.8416, 3);
  });

  it("matches the standard survey numbers", () => {
    expect(surveySample({ confidence: 0.95, margin: 0.05, proportion: 0.5 }).sample).toBe(385);
    expect(surveySample({ confidence: 0.95, margin: 0.03, proportion: 0.5 }).sample).toBe(1068);
    expect(surveySample({ confidence: 0.99, margin: 0.05, proportion: 0.5 }).sample).toBe(664);
    expect(surveySample({ confidence: 0.95, margin: 0.05, proportion: 0.5, population: 1000 }).sample).toBe(278);
  });

  it("needs fewer answers when the expected answer is lopsided", () => {
    expect(surveySample({ confidence: 0.95, margin: 0.05, proportion: 0.1 }).sample).toBe(139);
  });

  it("asks more people when not everyone answers, but never more than there are", () => {
    expect(surveySample({ confidence: 0.95, margin: 0.05, proportion: 0.5, responseRate: 0.25 }).invite).toBe(1540);
    expect(surveySample({ confidence: 0.95, margin: 0.05, proportion: 0.5, population: 500, responseRate: 0.2 }).invite).toBe(500);
  });

  it("works out an A/B test per group", () => {
    // 10% now, find a rise to 12%, 95% confidence, 80% power.
    expect(compareSample({ baseline: 0.1, lift: 0.02, confidence: 0.95, power: 0.8 })).toBe(3841);
    expect(compareSample({ baseline: 0.1, lift: 0.02, confidence: 0.95, power: 0.9 })).toBeGreaterThan(3841);
    expect(compareSample({ baseline: 0.1, lift: 0, confidence: 0.95, power: 0.8 })).toBe(Infinity);
  });
});
