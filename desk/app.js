"use strict";
(function app() {
  const {
    iso,
    fmt,
    next,
    date,
    id,
    stamp,
    empty,
    example,
    work,
    capacity,
    openRecord,
    decide,
  } = Desk;
  const $ = (q) => document.querySelector(q),
    h = (s) =>
      String(s ?? "").replace(
        /[&<>"']/g,
        (c) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          })[c],
      );
  const labels = {
    check: "Check a request",
    week: "This week",
    bank: "Decision bank",
    settings: "Workspace",
  };
  const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  let space = "demo",
    tab = "check",
    current = "",
    s,
    raw = null,
    weekOffset = 0,
    timer,
    importTable = null,
    revising = "";
  const key = () => `zivotdesk.1.${space}`,
    day = () => (space === "demo" ? "2026-12-10" : iso(new Date())),
    hrs = (m) => `${+(m / 60).toFixed(2)} h`;
  function load() {
    raw = localStorage.getItem(key());
    s = raw ? JSON.parse(raw) : space === "demo" ? example() : empty();
    if (
      !Array.isArray(s.records) ||
      !Array.isArray(s.jobs) ||
      s.rules.length !== 7
    )
      throw Error("Workspace data could not be read.");
  }
  function notify(msg) {
    $("#message").textContent = msg;
    clearTimeout(timer);
    timer = setTimeout(() => ($("#message").textContent = ""), 5800);
  }
  function save() {
    if (localStorage.getItem(key()) !== raw) {
      load();
      current = "";
      render();
      throw Error(
        "This workspace changed in another window. Check the latest data and try again.",
      );
    }
    const json = JSON.stringify(s);
    try {
      localStorage.setItem(key(), json);
      raw = json;
    } catch (e) {
      load();
      current = "";
      render();
      throw Error(
        "The device could not save this change. Check available storage.",
      );
    }
  }
  function run(fn) {
    try {
      fn();
    } catch (e) {
      notify(e.message);
    }
  }
  const btn = (a, label, primary = false) =>
    `<button type="button" data-action="${h(a)}" class="${primary ? "primary" : ""}">${h(label)}</button>`;
  const field = (label, ctrl) =>
    `<label class="field">${h(label)}${ctrl}</label>`;
  const input = (name, type, value = "", extra = "") =>
    `<input required name="${name}" type="${type}" value="${h(value)}" ${extra}>`;
  const selectB = () =>
    `<select required name="business">${s.businesses.map((b) => `<option>${h(b)}</option>`).join("")}</select>`;
  const head = (title, sub) =>
    `<div class="head"><h1>${h(title)}</h1><p class="intro">${h(sub)}</p></div>`;
  const list = (entries) =>
    entries.length
      ? `<ul class="items">${entries.map((e) => `<li><strong>${h(e.title)}</strong><small>${h(fmt(e.day))} · ${h(e.business)} · ${h(e.source)} · ${hrs(Math.round(e.hours * 60))}</small></li>`).join("")}</ul>`
      : `<p class="meta">No commitments entered for these dates.</p>`;
  function weekChart(start) {
    const entries = work(s);
    return `<div class="days">${Array.from({ length: 7 }, (_, i) => {
      const d = next(start, i),
        { used, limit } = capacity(s, d, entries);
      return `<div class="day" title="${h(fmt(d))}: ${hrs(used)} booked of ${hrs(limit)}"><span>${names[date(d).getDay()]}</span><div class="track"><div class="fill ${used > limit ? "over" : ""}" style="height:${Math.min(100, (used / (limit || 1)) * 100)}%"></div></div><b>${+(used / 60).toFixed(1)} / ${+(limit / 60).toFixed(1)}</b></div>`;
    }).join("")}</div>`;
  }
  function side() {
    return `<aside><section class="card"><h2>Hours already promised</h2><small>Booked / available hours · ${h(fmt(day()))} onward</small>${weekChart(day())}<div class="chips">${s.businesses.map((b) => `<span class="chip">${h(b)}</span>`).join("")}</div></section><section class="card"><h2>Coming up</h2>${list(
      work(s)
        .filter((j) => j.day >= day())
        .sort((a, b) => a.day.localeCompare(b.day))
        .slice(0, 3),
    )}${btn("week", "View commitments")}</section></aside>`;
  }
  function requestForm() {
    if (!s.businesses.length || !s.rules.some((v) => v > 0))
      return `<section class="card"><h2>Set up your working week</h2><p>Add your first business and the hours you can work before checking a request.</p>${btn("settings", "Set up workspace", true)}</section>`;
    const demo = space === "demo",
      deadline = next(day(), 1);
    return `<section class="card"><h2>New request</h2><form id="request">${field("What did the customer ask for?", input("title", "text", demo ? "40 stoneware mugs for Harbour & Co." : "", "maxlength=180 placeholder='Order, project or prospect request'"))}${field("Business", selectB())}<div class="pair">${field("Requested date", input("deadline", "date", deadline, `min="${day()}" max="${next(day(), 330)}"`))}${field("What does the date mean?", `<select name="kind" id="kind"><option value="ship">Ship by</option><option value="arrival">Arrive by</option><option value="finish">Finish by</option></select>`)}</div><div id="transit" hidden>${field("Transit estimate in calendar days", input("transit", "number", "2", "min=0 max=60 step=1"))}</div>${field("Hours of your work needed", input("hours", "number", demo ? "8" : "", "min=0.25 max=2000 step=0.25 placeholder='Include prep and packing'"))}<label class="check"><input type="checkbox" name="covered">I checked the work already promised across my businesses.</label><button class="primary">Check capacity</button></form></section>`;
  }
  function result(r) {
    const a = r.result,
      q = r.q,
      isOpen = r.status === "Open",
      blocked = a.blockers.length > 0,
      shift = a.ready > a.target;
    const verb = q.kind === "finish" ? "Finish" : "Ship";
    const answer = blocked
      ? "One more check needed"
      : `${verb} ${fmt(a.offered)}`;
    const reply = blocked ? "I’m checking the remaining commitments before I confirm a date." : `Thanks for checking. We can ${verb.toLowerCase()} by ${fmt(a.offered)}. Would that work for you?`;
    return `<div class="detail"><div class="sender"><b class="avatar">↗</b><div><strong>${h(q.title)}</strong><small>${h(q.business)} · Requested ${h(fmt(q.deadline))}</small></div></div>
    ${blocked ? `<div class="hint">${a.blockers.map(x=>h(x)).join(" ")}</div>` : ""}
    <section class="card"><span class="tag ${blocked ? "warn" : ""}">${blocked ? "△ Incomplete evidence" : shift ? "✓ Yes, with a date change" : "✓ Fits recorded capacity"}</span>
    <h2 class="result">${h(answer)}</h2><p>The request needs <strong>${hrs(a.required)}</strong>. There are <strong>${hrs(a.free)}</strong> available through ${h(fmt(a.target))}.</p>
    ${q.kind==="arrival" ? `<p>Estimated transit: ${q.transit} calendar days. ${a.arrival?"Arrival "+h(fmt(a.arrival)):""}</p>` : ""}
    <details><summary>Where the work fits</summary>${a.allocated.map(i=>`<p>${h(fmt(i.day))} · ${hrs(Math.round(i.hours*60))}</p>`).join("") || "No capacity found."}</details></section>
    <section class="card"><h3>What the request overlaps</h3><div class="evidence">${a.evidence.map(e=>`<div><small>${h(fmt(e.day))}</small><strong>${h(e.title)}</strong><span class="chip">${h(e.source)}</span><small>${hrs(Math.round(e.hours*60))}</small></div>`).join("") || "No commitments entered for these dates."}</div></section>
    <section class="card"><h3>Reply draft</h3><textarea id="reply" aria-label="Reply draft" rows="2">${h(reply)}</textarea><div class="actions">${btn("copy","Copy reply")}</div></section>
    <section class="card">${isOpen ? `<h3>Your decision</h3>${field("Decision note (optional)", `<input id="note" maxlength="400" placeholder="Anything that changed your call?">`)}<div class="actions">${!blocked ? btn("accept", "Accept and reserve hours", true) : ""}${btn("override", "Record my own decision")}${btn("decline", "Decline request")}${btn("recheck", "Revise request")}${btn("bank", "Leave open")}</div>` : `<p class="tag">${h(r.status)}</p>`}${["Accepted", "Owner decision"].includes(r.status) && !r.events.some((e) => e.type === "Outcome") ? `<form id="outcome">${field("What happened?", input("outcome", "text", "", "maxlength=450 placeholder='Shipped Tuesday; buyer confirmed receipt'"))}<button>Record outcome</button></form>` : ""}
 <details ${isOpen ? "" : "open"}><summary>Decision history</summary><ul class="items">${r.events.map((e) => `<li>${h(e.type)}<small>${h(new Date(e.at).toLocaleString())}${e.note ? " · " + h(e.note) : ""}</small></li>`).join("")}</ul></details><div class="actions">${btn("new", "New request")}</div></section></div>`;
  }
  function bank(filter = "") {
    let rows = s.records.filter((r) =>
      `${r.q.title} ${r.q.business} ${r.status}`
        .toLowerCase()
        .includes(filter.toLowerCase()),
    );
    return rows.length
      ? rows
          .map(
            (r) =>
              `<button class="record" data-action="view:${r.id}">${h(r.q.title)}<small>${h(r.status)} · ${h(r.q.business)} · ${h(fmt(r.q.deadline))}</small></button>`,
          )
          .join("")
      : `<p class="meta">${filter ? "No matching records." : "Your first capacity check will open a dated record here."}</p>`;
  }
  function week() {
    const start = next(day(), weekOffset),
      end = next(start, 6);
    return `${head("This week", "Review the hours you’ve promised across your businesses.")}<div class="layout"><section class="card"><div class="row"><h2>${h(fmt(start))} – ${h(fmt(end))}</h2><div>${btn("prev", "Earlier")} ${btn("next", "Later")}</div></div><small>Booked / available hours</small>${weekChart(start)}${list(
      work(s)
        .filter((j) => j.day >= start && j.day <= end)
        .sort((a, b) => a.day.localeCompare(b.day)),
    )}</section><section class="card"><h2>Add a commitment</h2>${s.businesses.length ? `<form id="job">${field("Commitment", input("title", "text", "", "maxlength=180"))}${field("Business", selectB())}${field("Source", input("source", "text", "", "maxlength=70 placeholder='Calendar, email, order number…'"))}<div class="pair">${field("Work date", input("day", "date", day()))}${field("Hours booked", input("hours", "number", "", "min=0.25 max=24 step=0.25"))}</div><button class="primary">Add to week</button></form>` : btn("settings", "Add a business")}</section></div>`;
  }
  function importSection() {
    if (!s.businesses.length) return "";
    return `<section class="card" style="margin-top:16px"><h2>Import commitments</h2><p class="meta">Paste a CSV export from your order or project tracker. Each row needs a stable ID, title, work date (YYYY-MM-DD) and estimated hours. Import only work that is already promised.</p>${field("CSV with column headers", '<textarea id="csv" rows="4" placeholder="Order ID,Description,Work date,Hours"></textarea>')}${btn("import", "Preview columns")}<div id="map"></div></section>`;
  }
  function readTable() {
    const table = parseCSV($("#csv").value);
    importTable = table;
    const names = ["ref", "title", "day", "hours"],
      labels = ["Record ID", "Commitment title", "Work date", "Hours"];
    if (table.headers.length < 4)
      throw Error("Choose an export containing at least four columns.");
    $("#map").innerHTML =
      `<form id="mapping"><h3>Map ${table.rows.length} commitment(s)</h3><p class="meta">First row: ${h(table.rows[0].join(" · "))}</p>${field("Business", selectB())}${field("Source name", input("source", "text", "", "maxlength=70 placeholder='Airtable orders'"))}<div class="pair">${names.map((name, i) => field(labels[i], `<select name="${name}">${table.headers.map((hname, k) => `<option value="${k}" ${k === i ? "selected" : ""}>${h(hname)}</option>`).join("")}</select>`)).join("")}</div><p class="meta">Matching IDs update within this business and source. Other rows stay as entered.</p><button class="primary">Import commitments</button></form>`;
  }
  function settings() {
    return `${head("Workspace", "Set the hours you can promise across all your businesses combined.")}<div class="layout"><section class="card"><h2>Working capacity</h2><form id="rules"><div class="limits">${[1, 2, 3, 4, 5, 6, 0].map((i) => field(names[i], input("d" + i, "number", s.rules[i], "min=0 max=24 step=0.25"))).join("")}</div><p class="meta">Hours per day, repeated weekly. Enter 0 for a day off.</p><button class="primary">Save weekly hours</button></form></section><section class="card"><h2>Businesses</h2><div class="chips">${s.businesses.map((b) => `<span class="chip">${h(b)}</span>`).join("")}</div><form id="business">${field("Business name", input("name", "text", "", "maxlength=72"))}<button>Add business</button></form></section></div>`;
  }
  function inbox(decided){
    const rows=s.records.filter(r=>decided ? r.status!=="Open" : r.status==="Open");
    return rows.map(r=>`<button class="record ${r.id===current?"selected":""}" data-action="view:${r.id}">${h(r.q.title)}<small>${h(fmt(r.q.deadline))} · ${h(r.status)}</small></button>`).join("") || '<p class="meta">No requests here yet.</p>';
  }
  function render() {
    importTable = null;
    $("#space").value = space;
    $("#tabs").innerHTML = Object.entries(labels)
      .map(
        ([k, v]) =>
          `<button data-action="${k}" class="${k === tab ? "active" : ""}" ${k === tab ? 'aria-current="page"' : ""}>${v}</button>`,
      )
      .join("");
    const r = s.records.find((x) => x.id === current);
    const content =
      tab === "settings"
        ? settings() + importSection()
        : tab === "week"
          ? week()
          : tab === "bank"
            ? `${head("Decision bank", "Review the evidence, your decision and the outcome.")}<section class="card">${field("Search records", `<input type="search" id="find" placeholder="Request, business or status">`)}<div id="rows">${bank()}</div><div class="actions">${btn("export", "Export decision bank")}</div></section>`
            : `<div class="deskgrid"><aside class="inbox"><h2>Requests</h2><label class="field"><span class="sr">Filter requests</span><select id="filter"><option>Open</option><option>Decided</option></select></label><div id="inboxrows">${inbox(false)}</div></aside><article><div class="toolbar"><strong>Requests / ${r?"Decision check":"New request"}</strong>${btn("new","New check",true)}</div><div class="workpane">${r ? result(r) : requestForm()}</div></article></div>`;
    document.body.dataset.tab=tab;
    document.body.classList.toggle("incheck", tab==="check" && Boolean(r));
    $("#sources").innerHTML=s.jobs.length ? "<h3>Commitment sources</h3>"+[...new Set(s.jobs.map(j=>j.source))].map(n=>`<p>○ &nbsp;${h(n)}</p>`).join("") : "";
    $("#main").innerHTML =
      content +
      `<p class="meta local">${space === "demo" ? "Fictional sample workspace · Planning date Dec 10, 2026." : "Private workspace on this device."} Manual inputs · No messages sent to customers.</p>`;
  }
  function submit(e) {
    e.preventDefault();
    const f = e.target,
      v = Object.fromEntries(new FormData(f));
    run(() => {
      if (f.id === "mapping") {
        const indexes = ["ref", "title", "day", "hours"].map((k) =>
          Number(v[k]),
        );
        const imported = mapCSV(
          importTable,
          indexes,
          v.business,
          v.source.trim(),
        );
        if (!v.source.trim()) throw Error("Name the source.");
        for (const j of imported) {
          const old = s.jobs.find(
            (x) =>
              x.ref === j.ref &&
              x.source === j.source &&
              x.business === j.business,
          );
          if (old) Object.assign(old, j);
          else s.jobs.push({ ...j, id: id() });
        }
        importTable = null;
      }
      if (f.id === "request") {
        const q = {
          title: v.title.trim(),
          business: v.business,
          deadline: v.deadline,
          hours: Number(v.hours),
          kind: v.kind,
          transit: v.kind === "arrival" ? Number(v.transit) : 0,
          covered: !!v.covered,
        };
        if (!q.title) throw Error("Enter a request.");
        const original = s.records.find(
          (x) => x.id === revising && x.status === "Open",
        );
        const r = openRecord(s, q, day());
        if (original) {
          r.revises = original.id;
          original.status = "Revised";
          original.events.push({
            type: "Revised",
            at: stamp(),
            note: "Replaced by a fresh check.",
            recordId: r.id,
          });
        }
        current = r.id;
        revising = "";
      }
      if (f.id === "job") {
        if (!v.title.trim() || !v.source.trim())
          throw Error("Enter a title and source.");
        s.jobs.push({
          ...v,
          title: v.title.trim(),
          hours: Number(v.hours),
          id: id(),
          at: stamp(),
        });
        weekOffset =
          Math.floor((Date.parse(v.day) - Date.parse(day())) / 86400000 / 7) *
          7;
      }
      if (f.id === "rules") s.rules = names.map((_, i) => Number(v["d" + i]));
      if (f.id === "business") {
        let n = v.name.trim();
        if (!n || s.businesses.some((b) => b.toLowerCase() === n.toLowerCase()))
          throw Error("Enter a new business name.");
        s.businesses.push(n);
      }
      if (f.id === "outcome") {
        let r = s.records.find((x) => x.id === current);
        if (!v.outcome.trim()) throw Error("Describe the outcome.");
        r.events.push({ type: "Outcome", at: stamp(), note: v.outcome.trim() });
      }
      save();
      render();
      notify(
        f.id === "request"
          ? "Decision record opened."
          : "Saved on this device.",
      );
    });
  }
  function click(e) {
    const a = e.target.closest("[data-action]")?.dataset.action;
    if (!a) return;
    run(() => {
      const r = s.records.find((x) => x.id === current);
      if(a==="copy"){const box=$("#reply");box.select();if(document.execCommand("copy"))notify("Draft copied.");else notify("Select Copy to copy this draft.");return}
      if (a in labels) {
        revising = "";
        tab = a;
        current = "";
      } else if (a.startsWith("view:")) {
        current = a.slice(5);
        tab = "check";
      } else if (a === "import") {
        readTable();
        return;
      } else if (a === "new") {
        revising = "";
        tab = "check";
        current = "";
      } else if (a === "recheck") {
        const q = r.q;
        revising = r.id;
        tab = "check";
        current = "";
        render();
        let f = $("#request");
        if (!f) {
          notify("Update workspace capacity to check again.");
          return;
        }
        for (let k of [
          "title",
          "business",
          "kind",
          "deadline",
          "hours",
          "transit",
        ])
          f.elements[k].value = q[k];
        $("#transit").hidden = q.kind !== "arrival";
        notify("Review the inputs. Checking opens a new dated record.");
        return;
      } else if (a === "prev" || a === "next") {
        weekOffset += a === "prev" ? -7 : 7;
      } else if (a === "override") {
        const note = $("#note")?.value.trim();
        if (!note)
          throw Error(
            "Add your decision and reason in the note. Add any new hours under This week.",
          );
        decide(s, r, "Owner decision", day(), note);
        save();
        notify("Decision saved. Add any new hours under This week.");
      } else if (a === "accept" || a === "decline") {
        decide(
          s,
          r,
          a === "accept" ? "Accepted" : "Declined",
          day(),
          $("#note")?.value || "",
        );
        save();
        notify("Decision saved.");
      } else if (a === "export") {
        const data = JSON.stringify(
          { version: 1, workspace: space, records: s.records },
          null,
          2,
        );
        if (window.webkit?.messageHandlers?.exportBank) {
          window.webkit.messageHandlers.exportBank.postMessage(data);
          return;
        }
        const url = URL.createObjectURL(
          new Blob([data], { type: "application/json" }),
        );
        const link = document.createElement("a");
        link.href = url;
        link.download = "zivot-decision-bank.json";
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        return;
      }
      render();
      window.scrollTo(0, 0);
    });
  }
  document.addEventListener("submit", submit);
  document.addEventListener("click", click);
  document.addEventListener("input", (e) => {
    if (e.target.id === "csv" && $("#map")) {
      $("#map").innerHTML = "";
      importTable = null;
    }
    if (e.target.id === "find") $("#rows").innerHTML = bank(e.target.value);
  });
  document.addEventListener("change", (e) => {
    if(e.target.id==="filter")$("#inboxrows").innerHTML=inbox(e.target.value==="Decided");
    if (e.target.id === "kind")
      $("#transit").hidden = e.target.value !== "arrival";
    if (e.target.id === "space") {
      space = e.target.value;
      try {
        localStorage.setItem("zivotdesk.space", space);
      } catch {}
      revising = "";
      tab = "check";
      current = "";
      weekOffset = 0;
      start();
    }
  });
  function start() {
    try {
      load();
      render();
    } catch (e) {
      $("#main").textContent =
        "Could not read the local workspace. Check that browser storage is enabled before continuing.";
      $("#tabs").innerHTML = "";
    }
  }
  try {
    if (localStorage.getItem("zivotdesk.space") === "own") space = "own";
  } catch {}
  start();
})();
