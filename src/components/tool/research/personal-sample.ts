/** A made-up sleep study. Every person is invented, and the IC numbers use a place code that doesn't exist. */
const PEOPLE: [string, string, string, string, string, string, string, string, number, string][] = [
  ["Aina Sofea", "aina.s", "0101", "1995-04-12", "50480", "Kuala Lumpur", "F", "2026-09-03", 71, "Slept better this month."],
  ["Daniel Wong", "dwong", "0102", "1988-11-30", "50470", "Kuala Lumpur", "M", "2026-09-03", 64, "Please call me on 012-555 0102 after work."],
  ["Priya Nair", "priya.n", "0103", "1991-02-08", "47810", "Selangor", "F", "2026-09-04", 82, "No problems."],
  ["Farid Hakim", "farid.h", "0104", "1979-07-21", "47800", "Selangor", "M", "2026-09-04", 58, "Farid asked for a morning visit next time."],
  ["Tan Mei Ling", "meiling", "0105", "1993-09-15", "47820", "Selangor", "F", "2026-09-05", 77, "Send the results to meiling@example.com please."],
  ["Haziq Roslan", "haziq", "0106", "1996-01-27", "50450", "Kuala Lumpur", "M", "2026-09-05", 69, "Came with his mother, Kak Ros."],
  ["Grace Lim", "grace.l", "0107", "1984-06-02", "47301", "Selangor", "F", "2026-09-08", 74, "Feels tired in the afternoon."],
  ["Nurul Izzati", "izzati", "0108", "1998-12-19", "50490", "Kuala Lumpur", "F", "2026-09-08", 80, "No problems."],
  ["Kavin Raj", "kavin.r", "0109", "1990-05-05", "47830", "Selangor", "M", "2026-09-09", 66, "Missed two days."],
  ["Siti Hajar", "s.hajar", "0110", "1987-03-14", "47320", "Selangor", "F", "2026-09-09", 73, "Wants to join the next study."],
  ["Adam Lee", "adam.lee", "0111", "1972-08-09", "80100", "Johor", "M", "2026-09-10", 61, "Travelled from Johor for the visit."],
  ["Yusra Halim", "yusra", "0112", "1994-10-23", "50460", "Kuala Lumpur", "F", "2026-09-10", 79, "No problems."],
  ["Ben Chong", "ben.c", "0113", "1985-01-11", "50400", "Kuala Lumpur", "M", "2026-09-11", 68, "Slept badly in week two."],
  ["Aina Sofea", "aina.s", "0101", "1995-04-12", "50480", "Kuala Lumpur", "F", "2026-10-01", 76, "Second visit. Feeling well."],
];
export const SAMPLE_NAME = "sleep-study.csv";
export const sampleRows = (): (string | number)[][] => [
  ["Name", "Email", "Phone", "IC number", "Date of birth", "Postcode", "State", "Sex", "Visit date", "Score", "Comments"],
  ...PEOPLE.map(([name, mail, no, born, post, state, sex, visit, score, said]) => [name, `${mail}@example.com`, `012-555 ${no}`, `${born.slice(2).replace(/-/g, "")}-00-${no}`, born, post, state, sex, visit, score, said]),
];
