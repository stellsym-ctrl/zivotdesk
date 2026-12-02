"use strict";
function parseCSV(text) {
  const rows = [];
  let row = [],
    cell = "",
    quoted = false;
  text = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && c === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (!quoted && (c === "\r" || c === "\n")) {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      cell = "";
      row = [];
    } else cell += c;
  }
  if (quoted) throw Error("A quoted field in the CSV is incomplete.");
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  if (rows.length < 2)
    throw Error("Include a header and at least one commitment.");
  const headers = rows.shift();
  if (new Set(headers).size !== headers.length || headers.includes(""))
    throw Error("Each column needs a unique header.");
  if (rows.some((r) => r.length !== headers.length))
    throw Error(
      "A row has a different number of columns. Quote text containing commas.",
    );
  return { headers, rows };
}
function mapCSV(table, indexes, business, source) {
  if (new Set(indexes).size !== 4)
    throw Error("Choose four different columns.");
  const seen = new Set();
  return table.rows.map((row, i) => {
    const [ref, title, day, value] = indexes.map((n) => row[n]);
    const hours = Number(value);
    if (
      !ref ||
      !title ||
      !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
      Desk.iso(Desk.date(day)) !== day ||
      !Number.isFinite(hours) ||
      hours <= 0 ||
      hours > 24 ||
      !Number.isInteger(hours * 60)
    )
      throw Error(
        `Check row ${i + 2}: enter an ID, title, YYYY-MM-DD work date and 1 minute to 24 hours.`,
      );
    if (seen.has(ref)) throw Error(`Duplicate source ID on row ${i + 2}.`);
    seen.add(ref);
    return { ref, title, day, hours, business, source, at: Desk.stamp() };
  });
}
