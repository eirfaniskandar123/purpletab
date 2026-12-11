export interface PasswordOptions {
  length: number;
  lower: boolean;
  upper: boolean;
  digits: boolean;
  symbols: boolean;
  /** Leave out characters that look alike: I l 1 O 0 o. */
  noLookAlikes: boolean;
}

const SETS = {
  lower: "abcdefghijklmnopqrstuvwxyz",
  upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  digits: "0123456789",
  symbols: "!@#$%^&*()-_=+[]{};:,.?/~",
};
const LOOK_ALIKES = /[Il1O0o]/g;

/** A whole number from 0 to n - 1, fair: random values that would favour low numbers are thrown away. */
export function randomBelow(n: number, random: (buf: Uint32Array) => Uint32Array = (b) => crypto.getRandomValues(b)): number {
  const limit = Math.floor(0x100000000 / n) * n;
  const buf = new Uint32Array(1);
  for (;;) {
    random(buf);
    if (buf[0] < limit) return buf[0] % n;
  }
}

export function charSets(o: PasswordOptions): string[] {
  return (["lower", "upper", "digits", "symbols"] as const).filter((k) => o[k]).map((k) => (o.noLookAlikes ? SETS[k].replace(LOOK_ALIKES, "") : SETS[k]));
}

/** A random password with at least one character from each chosen kind. */
export function generatePassword(o: PasswordOptions, random?: (buf: Uint32Array) => Uint32Array): string {
  const sets = charSets(o);
  if (!sets.length) return "";
  const all = sets.join("");
  const length = Math.max(o.length, sets.length);
  const chars = sets.map((s) => s[randomBelow(s.length, random)]);
  while (chars.length < length) chars.push(all[randomBelow(all.length, random)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomBelow(i + 1, random);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

/** Bits of randomness: how many guesses an attacker needs, as a power of 2. */
export function entropyBits(o: PasswordOptions): number {
  const pool = charSets(o).join("").length;
  return pool ? Math.max(o.length, charSets(o).length) * Math.log2(pool) : 0;
}

export function strength(bits: number): { label: string; level: 0 | 1 | 2 | 3 } {
  if (bits < 45) return { label: "Weak", level: 0 };
  if (bits < 70) return { label: "Fair", level: 1 };
  if (bits < 100) return { label: "Strong", level: 2 };
  return { label: "Very strong", level: 3 };
}
