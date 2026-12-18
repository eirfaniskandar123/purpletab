/** A made-up order list, with the kind of answers people really type, and the two lists it goes with. */

const OUTLETS: (string | number)[][] = [
  ["Outlet", "Code", "Region", "Delivery fee"],
  ["Johor (Store)", "JH-01", "South", 12],
  ["Johor (Warehouse)", "JH-02", "South", 8],
  ["Penang (Store)", "PG-01", "North", 14],
  ["Penang (Warehouse)", "PG-02", "North", 9],
  ["Singapore (Store)", "SG-01", "South", 25],
  ["Singapore (Warehouse)", "SG-02", "South", 18],
  ["Kuala Lumpur HQ", "KL-01", "Central", 6],
  ["Online Shop", "ON-01", "All", 10],
];
const TYPES: (string | number)[][] = [
  ["Product type", "Account", "Manager"],
  ["Home & Kitchen", 4100, "Priya Nair"],
  ["Office Supplies", 4200, "Daniel Lim"],
  ["Electronics", 4300, "Aina Rahman"],
  ["Toys", 4400, "Grace Wong"],
];
const typedOutlets: [string, number][] = [
  ["Johor (Store)", 11],
  ["Johor Store", 24],
  ["JOHOR STORE ", 9],
  ["Johor(Store)", 5],
  ["Johor Warehouse", 12],
  ["Jhor Store", 3],
  ["Johor", 7],
  ["Penang (Warehouse)", 10],
  ["Penang - Warehouse", 8],
  ["Penang Store", 19],
  ["Pennag Store", 2],
  ["Penang Shop", 4],
  ["Singapore Store", 16],
  ["SINGAPORE (STORE)", 8],
  ["Singapore warehouse", 6],
  ["Kuala Lumpur HQ", 8],
  ["K.L. HQ", 5],
  ["KL", 6],
  ["Online", 9],
  ["On-line shop", 6],
  ["Bangkok", 2],
];
const typedTypes: [string, number][] = [
  ["Home & Kitchen", 26],
  ["Home and kitchen", 24],
  ["Office Supplies", 31],
  ["office supplies", 12],
  ["Office Suplies", 5],
  ["Electronics", 38],
  ["ELECTRONICS", 14],
  ["Electronic", 9],
  ["Toys", 21],
];
const FIRST = "Aina Hafiz Mei Rajesh Siti Daniel Farah Jason Nurul Kumar Grace Azlan Priya Wei Melissa Amir Joanna Marcus Hana Tom".split(" ");
const LAST = "Rahman Tan Osman Nair Lim Yusof Gomez Wong Ismail Pillai Chong Hamid Lee Salleh Majid Raj Clark Ong".split(" ");

export const SAMPLE_NAME = "sample-orders.xlsx";

export function sampleTables(): [string, (string | number)[][]][] {
  // The same list every time.
  let x = 77;
  const rnd = (n: number) => Math.floor(((x = (x * 16807) % 2147483647) / 2147483647) * n);
  const mix = (list: [string, number][]) => {
    const out = list.flatMap(([t, n]) => Array<string>(n).fill(t));
    for (let i = out.length - 1; i > 0; i--) {
      const j = rnd(i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  const types = mix(typedTypes);
  const rows = mix(typedOutlets).map((outlet, i) => [`A${1001 + i}`, `${FIRST[rnd(FIRST.length)]} ${LAST[rnd(LAST.length)]}`, outlet, types[i], 20 + rnd(480)]);
  return [
    ["Orders", [["Order no", "Customer", "Outlet", "Product type", "Total"], ...rows]],
    ["Outlets", OUTLETS],
    ["Product types", TYPES],
  ];
}
