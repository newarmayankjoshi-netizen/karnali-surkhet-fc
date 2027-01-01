/* matches-calendar.js: the List / Calendar switch on matches.html.
   The calendar is drawn from the "Our matches" list on the page (.fx-ours), so a changed
   date or time only needs correcting there. Without JavaScript the list simply stays.
   After changing a match, also run: npm run build:fixtures (the "Add to my calendar" file). */
(() => {
  const list = document.querySelector(".fx-ours");
  const view = document.getElementById("fx-calendar");
  const group = document.querySelector(".fx-switch");
  if (!list || !view || !group) return;
  const [listBtn, calBtn] = group.querySelectorAll("button");
  const DAY = 86400000;
  // Nepali months, read from Hamro Patro (hamropatro.com), never calculated. Add the next ones for later matches.
  const NE_MONTHS = [
    { name: "फागुन २०८३", start: "2027-02-13", days: 30 },
    { name: "चैत २०८३", start: "2027-03-15", days: 30 },
  ];
  const WEEK = {
    en: [["Sun", "Sunday"], ["Mon", "Monday"], ["Tue", "Tuesday"], ["Wed", "Wednesday"], ["Thu", "Thursday"], ["Fri", "Friday"], ["Sat", "Saturday"]],
    ne: [["आइत", "आइतबार"], ["सोम", "सोमबार"], ["मंगल", "मंगलबार"], ["बुध", "बुधबार"], ["बिही", "बिहीबार"], ["शुक्र", "शुक्रबार"], ["शनि", "शनिबार"]],
  };
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const digits = (n, ne) => ne ? String(n).replace(/\d/g, (d) => "०१२३४५६७८९"[d]) : String(n);
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };

  // Each match day -> the opponent and the kick-off, as written in the list.
  const matches = new Map([...list.children].map((li) => {
    const [date, clock] = li.querySelector("time").getAttribute("datetime").split("T");
    const them = li.querySelector(".fx-team:not(.fx-us)");
    return [date, { hour: Number(clock.slice(0, 2)), minute: clock.slice(3, 5), img: them.querySelector("img"), name: them.querySelector("span"), home: !!li.querySelector(".fx-ha-home") }];
  }));
  const dates = [...matches.keys()].sort();

  function monthsFor(ne) {
    if (ne) return NE_MONTHS.filter((m) => {
      const from = Date.parse(m.start);
      return dates.some((d) => Date.parse(d) >= from && Date.parse(d) < from + m.days * DAY);
    });
    return [...new Set(dates.map((d) => d.slice(0, 7)))].map((ym) => {
      const [y, m] = ym.split("-").map(Number);
      return { name: `${MONTHS[m - 1]} ${y}`, start: `${ym}-01`, days: new Date(Date.UTC(y, m, 0)).getUTCDate() };
    });
  }

  function kickOff(m, ne) {
    const h = m.hour % 12 || 12;
    const t = digits(m.minute === "00" ? h : `${h}:${m.minute}`, ne);
    return ne ? `${t} बजे` : `${t} ${m.hour < 12 ? "AM" : "PM"}`;
  }

  function monthTable(month, ne) {
    const table = el("table", "fx-month");
    table.append(el("caption", "", month.name));
    const head = el("tr");
    WEEK[ne ? "ne" : "en"].forEach(([short, full]) => {
      const th = el("th", "", short);
      th.scope = "col";
      th.abbr = full;
      head.append(th);
    });
    const thead = el("thead");
    thead.append(head);
    const body = el("tbody");
    const first = Date.parse(month.start);
    const lead = new Date(first).getUTCDay();
    let row;
    for (let i = 0; i < Math.ceil((lead + month.days) / 7) * 7; i++) {
      if (i % 7 === 0) { row = el("tr"); body.append(row); }
      const n = i - lead + 1;
      const td = el("td");
      row.append(td);
      if (n < 1 || n > month.days) { td.className = "fx-blank"; continue; }
      td.append(el("span", "fx-day", digits(n, ne)));
      const m = matches.get(new Date(first + (n - 1) * DAY).toISOString().slice(0, 10));
      if (!m) continue;
      td.className = "fx-match";
      const img = m.img.cloneNode();
      img.loading = "eager";
      td.append(img, el("span", "fx-opponent", m.name.textContent), el("span", "fx-ko", kickOff(m, ne)),
        el("span", `fx-ha ${m.home ? "fx-ha-home" : "fx-ha-away"}`, m.home ? (ne ? "घरेलु" : "Home") : (ne ? "अवे" : "Away")));
    }
    table.append(thead, body);
    return table;
  }

  function draw() {
    const ne = document.documentElement.lang === "ne";
    view.replaceChildren(...monthsFor(ne).map((m) => monthTable(m, ne)));
  }
  function choose(calendar) {
    if (calendar) draw();
    view.hidden = !calendar;
    list.hidden = calendar;
    calBtn.setAttribute("aria-pressed", String(calendar));
    listBtn.setAttribute("aria-pressed", String(!calendar));
  }
  listBtn.addEventListener("click", () => choose(false));
  calBtn.addEventListener("click", () => choose(true));
  document.addEventListener("ksfc:lang-applied", () => { if (!view.hidden) draw(); });
  group.hidden = false;
})();
