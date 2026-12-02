"use strict";
const Desk = (function () {
  const iso = (d) =>
    [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-");
  const date = (s) => new Date(s + "T12:00:00");
  const next = (s, n) => {
    const d = date(s);
    d.setDate(d.getDate() + n);
    return iso(d);
  };
  const fmt = (s) =>
    date(s).toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  const stamp = () => new Date().toISOString();
  const id = () => crypto.randomUUID();
  function empty() {
    return {
      rules: [0, 0, 0, 0, 0, 0, 0],
      businesses: [],
      jobs: [],
      records: [],
    };
  }
  function example() {
    const s = empty();
    s.rules = [0, 6, 6, 6, 6, 6, 0];
    s.businesses = ["Rachel’s Ceramics", "Design Studio"];
    s.jobs = [
      ["2026-12-10", "Pack two custom orders", 6, 0, "Etsy"],
      ["2026-12-11", "Deliver the logo files", 4, 1, "Fiverr"],
      ["2026-12-14", "Pack wholesale samples", 2, 0, "Shopify"],
    ].map(([day, title, hours, b, source]) => ({
      id: id(),
      day,
      title,
      hours,
      business: s.businesses[b],
      source,
      at: stamp(),
    }));
    return s;
  }
  function work(s) {
    return s.jobs.concat(
      s.records.flatMap((r) =>
        (r.reserved || []).map((a) => ({
          ...a,
          title: r.q.title,
          business: r.q.business,
          source: "Accepted decision",
          at: r.events.find((e) => e.type === "Accepted")?.at,
        })),
      ),
    );
  }
  function capacity(s, day, entries) {
    let limit = s.rules[date(day).getDay()];
    let used = entries
      .filter((j) => j.day === day)
      .reduce((a, j) => a + Math.round(j.hours * 60), 0);
    return { limit: Math.round(limit * 60), used };
  }
  function assess(s, q, today) {
    const entries = work(s);
    let target =
      q.kind === "arrival" ? next(q.deadline, -q.transit) : q.deadline;
    let remain = Math.round(q.hours * 60),
      free = 0,
      allocated = [],
      over = [],
      required = remain;
    if (
      !Number.isFinite(required) ||
      required <= 0 ||
      !(date(target).getTime() > 0)
    )
      throw Error("Enter a valid deadline and work estimate.");
    for (let i = 0; i < 366; i++) {
      let day = next(today, i),
        c = capacity(s, day, entries),
        avail = Math.max(c.limit - c.used, 0);
      if (day <= target) free += avail;
      if (c.used > c.limit && (day <= target || remain > 0)) over.push(day);
      const take = Math.min(remain, avail);
      if (take > 0) {
        allocated.push({ day, hours: take / 60 });
        remain -= take;
      }
      if (!remain && day >= target) break;
    }
    const ready = remain ? null : allocated.at(-1).day;
    const blockers = [];
    if (!q.covered)
      blockers.push("Confirm the workload is current across your businesses.");
    if (over.length)
      blockers.push(
        "Existing work already exceeds capacity on " + fmt(over[0]) + ".",
      );
    if (!ready)
      blockers.push("There is too little available time in the next year.");
    const offered = ready ? (ready > target ? ready : target) : null;
    return {
      target,
      ready,
      offered,
      arrival:
        offered && q.kind === "arrival" ? next(offered, q.transit) : null,
      free,
      required,
      allocated,
      blockers,
      today,
      evidence: entries
        .filter((e) => e.day >= today && e.day <= (offered || target))
        .map((e) => ({ ...e })),
      limits: [...s.rules],
    };
  }
  function openRecord(s, q, day) {
    const result = assess(s, q, day);
    const r = {
      id: id(),
      q: { ...q },
      result,
      events: [{ type: "Checked", at: stamp() }],
      status: "Open",
    };
    s.records.unshift(r);
    return r;
  }
  function decide(s, r, action, day, note) {
    if (r.status !== "Open")
      throw Error("This request already has a decision.");
    if (action === "Accepted") {
      const a = assess(s, r.q, day);
      if (a.blockers.length || JSON.stringify(a) !== JSON.stringify(r.result))
        throw Error(
          "Capacity or inputs changed. Run a fresh check before accepting.",
        );
      r.reserved = a.allocated.map((x) => ({ ...x }));
    }
    r.status = action;
    r.events.push({ type: action, note, at: stamp() });
  }
  return {
    iso,
    date,
    next,
    fmt,
    stamp,
    id,
    empty,
    example,
    work,
    capacity,
    assess,
    openRecord,
    decide,
  };
})();
