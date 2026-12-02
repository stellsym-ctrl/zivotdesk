const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const path = require("node:path");
const api = vm.runInNewContext(
  ["engine.js", "import.js"]
    .map((f) => fs.readFileSync(path.join(__dirname, f), "utf8"))
    .join("\n") + "\n;({...Desk,parseCSV,mapCSV})",
  { crypto: require("node:crypto").webcrypto },
);
const store = api.example();
const day = "2026-12-10";
const request = {
  business: store.businesses[0],
  title: "Harbour mugs",
  deadline: "2026-12-11",
  kind: "ship",
  hours: 8,
  transit: 0,
  covered: true,
};
const r = api.openRecord(store, request, day);
assert.equal(r.result.offered, "2026-12-15");
assert.equal(r.result.free, 120);
const second = api.openRecord(store, request, day);
api.decide(store, r, "Accepted", day, "Owner checked");
assert.throws(() => api.decide(store, r, "Accepted", day, ""));
assert.throws(() => api.decide(store, second, "Accepted", day, ""), /changed/);
assert.equal(
  api.assess(store, { ...request, covered: false }, day).blockers.length,
  1,
);
assert.equal(
  api.assess(api.example(), { ...request, kind: "arrival", transit: 2 }, day)
    .arrival,
  "2026-12-17",
);
const csv = api.parseCSV(
  'id,title,work,hours\r\n42,"Pack, label",2026-12-11,2',
);
assert.equal(
  api.mapCSV(csv, [0, 1, 2, 3], "Shop", "Airtable")[0].title,
  "Pack, label",
);
assert.throws(() =>
  api.mapCSV(
    api.parseCSV("id,title,date,h\n1,test,2026-02-30,2"),
    [0, 1, 2, 3],
    "Shop",
    "Manual",
  ),
);
console.log(
  "Decision, reservation, stale check, incomplete inputs, transit and CSV checks passed.",
);
