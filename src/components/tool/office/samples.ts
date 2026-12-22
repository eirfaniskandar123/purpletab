/** Made-up shop files for the Excel tools, with the kind of mess real ones have. */
import { type Book, fromTables } from "@/lib/match/table";
import { isoDay, readDay, readNumber, serialOf, typeTable } from "@/lib/office/values";

const money = (n: number) => n.toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const two = (n: number) => String(n).padStart(2, "0");

const book = (name: string, sheet: string, rows: string[][], typed = true): Book => {
  const b = fromTables(name, [[sheet, rows]]);
  if (typed) b.sheets = b.sheets.map((s) => typeTable(s).sheet);
  return b;
};

export function splitSample(): Book {
  const who = ["Harbour Books", "Green Leaf Café", "Maple Stationery", "Sunrise Bakery", "Blue Door Studio", "Corner Print Shop", "Lantern Café", "Riverside Clinic", "Old Mill Kitchen", "Paper Boat Toys"];
  const branch = ["North", "South", "City", "North", "East", "South", "North ", "City", "South", "north", "City", "North", "", "East", "South", "City", "North", "South", "City", "North", "East", "", "South", "City"];
  const amount = [166.8, 54, 248, 69, 378, 139, 1215, 57.5, 49.6, 278, 65.2, 88.5, 25.4, 310, 92, 18, 440, 27.5, 189, 61.2, 730, 15.4, 122, 36];
  return book("orders-2026.xlsx", "Orders", [
    ["Order no.", "Date", "Branch", "Customer", "Status", "Amount (RM)"],
    ...branch.map((b, i) => [String(1001 + i), `${two(3 + ((i * 5) % 25))}/0${1 + Math.floor(i / 8)}/2026`, b, who[(i * 7) % 10], ["Paid", "Paid", "Waiting", "Paid", "Returned"][i % 5], money(amount[i])]),
  ]);
}

export function combineSample(): Book[] {
  return [
    book("orders-north.xlsx", "Orders", [
      ["Order no.", "Date", "Customer", "Phone", "Qty", "Amount (RM)"],
      ["N-101", "05/01/2026", "Harbour Books", "012-555 0117", "12", "166.80"],
      ["N-102", "08/01/2026", "Green Leaf Café", "012-555 0118", "3", "54.00"],
      ["N-103", "12/01/2026", "Maple Stationery", "012-555 0119", "40", "248.00"],
      ["N-104", "19/01/2026", "Sunrise Bakery", "012-555 0120", "6", "69.00"],
      ["N-105", "27/01/2026", "Harbour Books", "012-555 0117", "2", "378.00"],
      ["Total", "", "", "", "63", "915.80"],
    ]),
    book("orders-south.xlsx", "Orders", [
      ["Orders from the south"],
      [],
      ["Order no", "Order date", "Customer name", "Phone no.", "Quantity", "Amount (RM)"],
      ["S-201", "06/01/2026", "Blue Door Studio", "012-555 0121", "10", "139.00"],
      ["S-202", "14/01/2026", "Corner Print Shop", "012-555 0122", "1", "1,215.00"],
      ["S-203", "15/01/2026", "Lantern Café", "012-555 0123", "5", "57.50"],
      ["S-204", "29/01/2026", "Blue Door Studio", "012-555 0121", "8", "49.60"],
      ["Total", "", "", "", "24", "1,461.10"],
    ]),
    book("orders-city.csv", "orders-city", [
      ["Order no.", "Date", "Customer", "Notes", "Qty", "Amount (RM)"],
      ["C-301", "07/01/2026", "Riverside Clinic", "Deliver to the back door", "20", "278.00"],
      ["C-302", "13/01/2026", "Old Mill Kitchen", "", "4", "65.20"],
      ["C-302", "13/01/2026", "Old Mill Kitchen", "", "4", "65.20"],
      ["C-303", "21/01/2026", "Paper Boat Toys", "Gift receipt", "15", "88.50"],
      ["C-304", "30/01/2026", "Riverside Clinic", "", "2", "25.40"],
    ]),
  ];
}

export function compareSample(): [Book, Book] {
  const old = [
    ["Code", "Item", "Category", "Price (RM)", "In stock"],
    ["00417", "A4 copy paper, 80 g", "Paper", "13.50", "310"],
    ["00418", "A3 copy paper, 80 g", "Paper", "27.50", "65"],
    ["00532", "Ballpoint pens, blue", "Writing", "18.00", "112"],
    ["00533", "Ballpoint pens, black", "Writing", "18.00", "98"],
    ["00547", "Whiteboard markers", "Writing", "9.60", "73"],
    ["00610", "Lever arch file, 75 mm", "Filing", "6.20", "310"],
    ["00611", "Lever arch file, 50 mm", "Filing", "5.90", "184"],
    ["00624", "Clear folders, A4", "Filing", "22.00", "41"],
    ["00702", "Stapler, full strip", "Desk", "14.90", "56"],
    ["00703", "Staples, no. 24/6", "Desk", "1.80", "520"],
    ["00718", "Sticky notes, yellow", "Desk", "11.50", "87"],
    ["00805", "Correction tape", "Desk", "3.20", "205"],
    ["00819", "Desk calculator", "Desk", "34.90", "22"],
    ["00911", "Tissue, 2 ply", "Pantry", "16.30", "134"],
    ["01004", "Printer toner, black", "Printing", "179.00", "15"],
  ];
  const now = [
    ["Code", "Item", "Category", "Price (RM)", "In stock", "Supplier"],
    ["00417", "A4 copy paper, 80 g", "Paper", "13.90", "240", "Harbour Paper"],
    ["00418", "A3 copy paper, 80 g", "Paper", "27.5", "65", "Harbour Paper"],
    ["00532", "Ballpoint pens, blue", "Writing", "18.00", "112", "Corner Stationery"],
    ["00547", "Whiteboard markers", "Writing", "9.60", "73", "Corner Stationery"],
    ["00610", "Lever arch file, 75 mm", "Filing", "6.20", "310", "Maple Filing"],
    ["00611", "Lever arch file, 50 mm", "Filing", "5.90", "160", "Maple Filing"],
    ["00624", "Clear folders, A4", "Filing", "22.00", "41", "Maple Filing"],
    ["00702", "Stapler, full strip", "Desk", "15.40", "56", "Corner Stationery"],
    ["00703", "Staples, no. 24/6", "Desk", "1.80", "520", "Corner Stationery"],
    ["00718", "Sticky notes, yellow", "Desk", "11.50", "87", "Corner Stationery"],
    ["00805", "Correction tape", "Desk", "3.20", "205", "Corner Stationery"],
    ["00819", "Desk calculator", "Electronics", "34.90", "19", "Bright Office"],
    ["00820", "Wall clock, 30 cm", "Electronics", "29.00", "18", "Bright Office"],
    ["00911", "tissue, 2 ply ", "Pantry", "16.30", "134", "Sunrise Supplies"],
    ["01004", "Printer toner, black", "Printing", "189.00", "15", "Bright Office"],
    ["01005", "Printer toner, colour", "Printing", "1,215.00", "4", "Bright Office"],
  ];
  return [book("price-list-january.xlsx", "Prices", old), book("price-list-february.xlsx", "Prices", now)];
}

/** A # marks a real number or date, the way Excel keeps one. Everything else is text. */
export function cleanSample(): Book {
  const b = book(
    "customers.xlsx",
    "Customers",
    [
      ["Code", "Customer", "Branch", "Joined", "Phone", "Orders", "Spent (RM)"],
      ["00417", "Harbour Books", "North", "#05/01/2026", "012-555 0117", "#12", "#1,668.00"],
      ["00418", "  Green Leaf  Café", "", "8 Jan 2026", "0125550118", "#3", "540.00"],
      ["00419", "MAPLE STATIONERY", "", "2026-01-12", "+60 12-555 0119", "#40", "2,480.00"],
      ["00420", "Sunrise Bakery ", "", "19.01.2026", "012 555 0120", "6", "RM 690.00"],
      ["", "", "", "", "", "", ""],
      ["00421", "Blue Door Studio", "South", "#27/01/2026", "012-555 0121", "#10", "#1,390.00"],
      ["00422", "Corner Print Shop", "", "03/04/2026", "012-555-0122", "#1", "#1,215.00"],
      ["00421", "Blue Door  Studio", "South", "#27/01/2026", "012-555 0121", "#10", "#1,390.00"],
      ["00423", "LANTERN CAFÉ", "", "2 Mar 2026", "60125550123", "#5", "575.00"],
      ["00424", "Riverside Clinic", "City", "#14/03/2026", "012-555 0124", "#20", "#2,780.00"],
      ["00425", " Old Mill Kitchen", "", "2026-03-21", "012-555 0125", "#4", "#652.00"],
      ["", "", "", "", "", "", ""],
      ["00426", "Paper Boat Toys", "", "#30/03/2026", "012-555 0126", "15", "#885.00"],
      ["00424", "Riverside Clinic", "City", "#14/03/2026", "012-555 0124", "#20", "#2,780.00"],
    ],
    false,
  );
  for (const r of b.sheets[0].rows)
    r.cells.forEach((c) => {
      if (!c) return;
      c.n = null;
      if (c.t[0] !== "#") return;
      const v = c.t.slice(1);
      const day = readDay(v, "dmy");
      Object.assign(c, day ? { t: isoDay(day), n: serialOf(day), fmt: "dd/mm/yyyy", show: v } : { t: String(readNumber(v)!.n), n: readNumber(v)!.n, ...(v.includes(".") && { fmt: "#,##0.00", show: v }) });
    });
  return b;
}
