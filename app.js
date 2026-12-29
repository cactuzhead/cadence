const STORAGE_KEY = "cadence_static_v1";

const toISO = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const seed = () => ({
  activeId: "ev1",
  events: [
    { id: "ev1", name: "Workout", color: "#34d399", logs: {} },
    { id: "ev2", name: "Reading", color: "#60a5fa", logs: {} }
  ]
});

let state = (() => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || seed();
  } catch {
    return seed();
  }
})();

const save = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
const getActive = () => state.events.find((e) => e.id === state.activeId) || state.events[0];

let viewDate = new Date();
viewDate.setDate(1);

let heatmapYear = new Date().getFullYear();

function calcStreaks(logs) {
  let cur = 0;
  let best = 0;
  let run = 0;
  const d = new Date();
  for (let i = 0; i < 365; i++) {
    const iso = toISO(d);
    if (logs[iso]) {
      run++;
      if (i === cur) cur++;
      if (run > best) best = run;
    } else {
      run = 0;
    }
    d.setDate(d.getDate() - 1);
  }
  return { cur, best };
}

function toggleDate(iso) {
  const ev = getActive();
  if (!ev) return;
  ev.logs[iso] = !ev.logs[iso];
  if (!ev.logs[iso]) delete ev.logs[iso];
  save();
  render();
}

function renameActiveEvent() {
  const ev = getActive();
  if (!ev) return;

  const nextName = window.prompt("Rename event:", ev.name);
  if (nextName === null) return;

  const trimmed = nextName.trim();
  if (!trimmed) return;

  ev.name = trimmed;
  save();
  render();
}

function renderHeatmap(ev) {
  const hm = document.getElementById("heatmap");
  const label = document.getElementById("heatmapLabel");
  hm.innerHTML = "";
  label.textContent = `${heatmapYear} Heatmap`;

  const jan1 = new Date(heatmapYear, 0, 1);
  const dec31 = new Date(heatmapYear, 11, 31);
  const todayISO = toISO(new Date());

  // Pad leading days so Jan 1 lands on its actual weekday row (0 = Sun)
  for (let i = 0; i < jan1.getDay(); i++) {
    const pad = document.createElement("div");
    pad.className = "hm-cell empty";
    hm.appendChild(pad);
  }

  const cursor = new Date(jan1);
  while (cursor <= dec31) {
    const iso = toISO(cursor);
    const cell = document.createElement("button");
    cell.className = "hm-cell";
    const done = !!ev.logs[iso];
    cell.title = `${iso}: ${done ? "Done" : "Not done"}`;
    if (done) cell.style.background = ev.color;
    if (iso === todayISO) cell.style.outline = "1px solid #93c5fd";
    cell.onclick = () => toggleDate(iso);
    hm.appendChild(cell);
    cursor.setDate(cursor.getDate() + 1);
  }
}

function render() {
  const ev = getActive();
  if (!ev) return;
  state.activeId = ev.id;

  // Sidebar
  const list = document.getElementById("eventList");
  list.innerHTML = "";
  state.events.forEach((item) => {
    const { cur } = calcStreaks(item.logs);
    const btn = document.createElement("button");
    btn.className = "event-item" + (item.id === ev.id ? " active" : "");

    const row = document.createElement("div");
    row.className = "row";

    const dot = document.createElement("span");
    dot.className = "dot";
    dot.style.background = item.color;

    const label = document.createElement("span");
    label.className = "truncate";
    label.textContent = item.name;

    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = `${cur}d`;

    row.append(dot, label);
    btn.append(row, badge);
    btn.onclick = () => {
      state.activeId = item.id;
      save();
      render();
    };
    list.appendChild(btn);
  });

  document.getElementById("activeTitle").textContent = ev.name;
  const todayISO = toISO(new Date());
  const { cur, best } = calcStreaks(ev.logs);
  let last30 = 0;
  const t = new Date();
  for (let i = 0; i < 30; i++) {
    if (ev.logs[toISO(t)]) last30++;
    t.setDate(t.getDate() - 1);
  }

  const colorInput = document.getElementById("eventColorBtn");
  if (colorInput) {
    colorInput.value = ev.color;
  }
  
  document.getElementById("kpiStreak").textContent = `${cur}d`;
  document.getElementById("kpiBest").textContent = `${best}d`;
  document.getElementById("kpi30").textContent = `${Math.round((last30 / 30) * 100)}%`;
  document.getElementById("kpiTotal").textContent = Object.keys(ev.logs).length;
  const sinceLast = daysSinceLast(ev.logs);
  document.getElementById("kpiSince").textContent =
    sinceLast === null ? "—" : sinceLast === 0 ? "Today" : `${sinceLast}d`;

  // Calendar
  const grid = document.getElementById("calGrid");
  grid.innerHTML = "";
  document.getElementById("monthLabel").textContent = viewDate.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric"
  });

  ["S", "M", "T", "W", "T", "F", "S"].forEach((w) => {
    const el = document.createElement("div");
    el.className = "dow";
    el.textContent = w;
    grid.appendChild(el);
  });

  const firstDay = viewDate.getDay();
  const daysInMonth = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 0).getDate();
  for (let i = 0; i < firstDay; i++) {
    const e = document.createElement("div");
    e.className = "day empty";
    grid.appendChild(e);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(viewDate.getFullYear(), viewDate.getMonth(), day);
    const iso = toISO(d);
    const el = document.createElement("button");
    el.className = "day" + (ev.logs[iso] ? " done" : "") + (iso === todayISO ? " today" : "");
    el.textContent = day;
    if (ev.logs[iso]) el.style.background = ev.color;
    el.onclick = () => toggleDate(iso);
    grid.appendChild(el);
  }

  // Weekly bars (8 weeks)
  const bars = document.getElementById("weeklyBars");
  bars.innerHTML = "";
  for (let w = 7; w >= 0; w--) {
    let count = 0;
    const end = new Date();
    end.setDate(end.getDate() - w * 7);
    for (let i = 0; i < 7; i++) {
      const d = new Date(end);
      d.setDate(end.getDate() - i);
      if (ev.logs[toISO(d)]) count++;
    }
    const wrap = document.createElement("div");
    wrap.className = "bar-wrap";
    const bar = document.createElement("div");
    bar.className = "bar";
    bar.style.height = `${(count / 7) * 100}%`;
    if (count > 0) bar.style.background = ev.color;
    bar.title = `${count}/7 days`;
    const lbl = document.createElement("div");
    lbl.className = "bar-label";
    lbl.textContent = w === 0 ? "Now" : `-${w}w`;
    wrap.append(bar, lbl);
    bars.appendChild(wrap);
  }

  // Full-year heatmap
  renderHeatmap(ev);
}

document.getElementById("addBtn").onclick = () => {
  const name = document.getElementById("newName").value.trim();
  if (!name) return;
  const color = document.getElementById("newColor").value;
  const id = "ev_" + Date.now();
  state.events.push({ id, name, color, logs: {} });
  state.activeId = id;
  document.getElementById("newName").value = "";
  save();
  render();
};

document.getElementById("toggleTodayBtn").onclick = () => toggleDate(toISO(new Date()));
document.getElementById("renameBtn").onclick = renameActiveEvent;

document.getElementById("deleteBtn").onclick = () => {
  if (state.events.length <= 1) return;
  state.events = state.events.filter((e) => e.id !== state.activeId);
  state.activeId = state.events[0].id;
  save();
  render();
};

document.getElementById("prevMonth").onclick = () => {
  viewDate.setMonth(viewDate.getMonth() - 1);
  render();
};

document.getElementById("nextMonth").onclick = () => {
  viewDate.setMonth(viewDate.getMonth() + 1);
  render();
};

document.getElementById("prevYear").onclick = () => {
  heatmapYear -= 1;
  render();
};

document.getElementById("thisYearBtn").onclick = () => {
  heatmapYear = new Date().getFullYear();
  render();
};

document.getElementById("nextYear").onclick = () => {
  heatmapYear += 1;
  render();
};

document.getElementById("todayBtn").onclick = () => {
  const now = new Date();
  viewDate = new Date(now.getFullYear(), now.getMonth(), 1);
  render();
};

const eventColorBtn = document.getElementById("eventColorBtn");
eventColorBtn.oninput = (e) => updateActiveEventColor(e.target.value);
eventColorBtn.onchange = (e) => updateActiveEventColor(e.target.value);

document.getElementById("exportBtn").onclick = () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "cadence-backup.json";
  a.click();
};

document.getElementById("importBtn").onclick = () => document.getElementById("importFile").click();

document.getElementById("importFile").onchange = (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const parsed = JSON.parse(r.result);
      if (!parsed || !Array.isArray(parsed.events) || parsed.events.length === 0) return;
      state = parsed;
      save();
      render();
    } catch {
      // Ignore malformed JSON files
    }
  };
  r.readAsText(file);
};

render();

function parseISOLocal(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function daysSinceLast(logs) {
  const keys = Object.keys(logs);
  if (keys.length === 0) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let latestMs = -Infinity;
  for (const iso of keys) {
    if (!logs[iso]) continue;
    const ms = parseISOLocal(iso).getTime();
    if (ms > latestMs) latestMs = ms;
  }

  if (!Number.isFinite(latestMs)) return null;
  const diffDays = Math.round((today.getTime() - latestMs) / 86400000);
  return Math.max(0, diffDays);
}

function renderHeatmap(ev) {
  const hm = document.getElementById("heatmap");
  const label = document.getElementById("heatmapLabel");
  const countEl = document.getElementById("heatmapCount");
  hm.innerHTML = "";
  label.textContent = `${heatmapYear} Heatmap`;

  const jan1 = new Date(heatmapYear, 0, 1);
  const dec31 = new Date(heatmapYear, 11, 31);
  const todayISO = toISO(new Date());
  const yearPrefix = `${heatmapYear}-`;

  let yearTotal = 0;
  for (const [iso, done] of Object.entries(ev.logs)) {
    if (done && iso.startsWith(yearPrefix)) {
      yearTotal++;
    }
  }
  if (countEl) {
    countEl.textContent = `${yearTotal} logged`;
  }

  // Pad leading days so Jan 1 lands on its actual weekday row (0 = Sun)
  for (let i = 0; i < jan1.getDay(); i++) {
    const pad = document.createElement("div");
    pad.className = "hm-cell empty";
    hm.appendChild(pad);
  }

  const cursor = new Date(jan1);
  while (cursor <= dec31) {
    const iso = toISO(cursor);
    const cell = document.createElement("button");
    cell.className = "hm-cell";
    const done = !!ev.logs[iso];
    cell.title = `${iso}: ${done ? "Done" : "Not done"}`;
    if (done) cell.style.background = ev.color;
    if (iso === todayISO) cell.style.outline = "1px solid #93c5fd";
    cell.onclick = () => toggleDate(iso);
    hm.appendChild(cell);
    cursor.setDate(cursor.getDate() + 1);
  }
}

function updateActiveEventColor(nextColor) {
  const ev = getActive();
  if (!ev || !/^#[0-9a-fA-F]{6}$/.test(nextColor)) return;
  ev.color = nextColor;
  save();
  render();
}
