"use strict";
const D = DATA, DAY = D.dayHours, WEEK = 5 * DAY, NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const $ = id => document.getElementById(id);
const eur = n => "EUR " + Math.round(n).toLocaleString("en");
const kg = n => Math.round(n).toLocaleString("en") + " kg";
const clock = s => String(D.dayStart + s % DAY).padStart(2, "0") + ":00";
const SHORT = { "Heat treatment": "Heat", "Heavy machining": "Heavy", "Light machining": "Light", "Testing": "Test", "Maintenance": "Service" };

// the player gets exactly the same blocks as the planner
const TYPES = [];
for (const b of D.planner) if (!TYPES.some(t => t.job === b.job)) TYPES.push({ job: b.job, hours: b.hours, kW: b.kW });
TYPES.sort((a, b) => b.kW - a.kW);
const tiles = D.planner.map((b, i) => ({ id: i, job: b.job, hours: b.hours, kW: b.kW, start: null }))
  .sort((a, b) => b.kW - a.kW);

let metric = "price", selected = null, cursor = null, running = false, revealed = false, drag = null, skipClick = false;

/* ---------- rules and sums ---------- */
function fits(tile, start) {
  if (start < 0 || start >= WEEK || start % DAY + tile.hours > DAY) return false;
  return !tiles.some(t => t !== tile && t.start !== null && start < t.start + t.hours && t.start < start + tile.hours);
}
function nearest(tile, start) {                       // snap to a free place up to 2 hours away, same day
  const day = Math.floor(start / DAY);
  for (const d of [0, 1, -1, 2, -2]) {
    const s = start + d;
    if (s >= 0 && Math.floor(s / DAY) === day && fits(tile, s)) return s;
  }
  return null;
}
function totals(list) {
  let cost = 0, co2 = 0;
  for (const t of list) if (t.start !== null)
    for (let h = t.start; h < t.start + t.hours; h++) { cost += t.kW * D.price[h] / 1000; co2 += t.kW * D.co2[h] / 1000; }
  return { cost, co2 };
}
function hoursBeforeService() {
  const m = tiles.find(t => t.job === "Maintenance");
  return tiles.filter(t => t !== m && t.start !== null && (m.start === null || t.start < m.start))
    .reduce((sum, t) => sum + t.hours, 0);
}
function riskText(ran) {                              // from similar cases in notebook 05
  const left = D.machine.predicted - ran;
  for (const m of [40, 30, 20, 10, 0]) if (left >= m) {
    const p = D.tooLate[m];
    return p === 0 ? "about 0%" : "up to " + p + "%";
  }
  return "more than " + D.tooLate[0] + "%";
}

/* ---------- drawing ---------- */
function tileButton(t, count) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "tile k" + t.kW + (selected === t ? " sel" : "");
  b.style.setProperty("--h", t.hours);
  const power = t.kW ? t.kW + " kW" : "machine off";
  b.innerHTML = `${count === undefined && t.hours < 3 ? SHORT[t.job] : t.job}<small>${t.hours} h, ${power}</small>`;
  b.setAttribute("aria-label", `${t.job}, ${t.hours} hours, ${power}` +
    (t.start === null ? `, ${count} left to place` : `, placed ${NAMES[Math.floor(t.start / DAY)]} ${clock(t.start)}`));
  return b;
}
function draw() {
  const focusId = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.tile : undefined;
  $("tray").replaceChildren(...TYPES.map(type => {
    const left = tiles.filter(t => t.job === type.job && t.start === null), row = document.createElement("div");
    row.className = "stack";
    const b = tileButton(left[0] || { ...type, start: null }, left.length);
    if (left.length) b.dataset.tile = left[0].id; else { b.disabled = true; b.classList.add("empty"); }
    const n = document.createElement("em");
    n.textContent = "× " + left.length;
    row.append(b, n);
    return row;
  }));
  document.querySelectorAll(".lane").forEach((lane, d) => {
    lane.replaceChildren(...tiles.filter(t => t.start !== null && Math.floor(t.start / DAY) === d).map(t => {
      const b = tileButton(t);
      b.dataset.tile = t.id;
      b.style.setProperty("--s", t.start % DAY);
      return b;
    }));
    if (cursor !== null && selected && Math.floor(cursor / DAY) === d) lane.append(ghost(selected, cursor));
  });
  const { cost, co2 } = totals(tiles), ran = hoursBeforeService(), left = tiles.filter(t => t.start === null).length;
  $("eur").textContent = eur(cost);
  $("kg").textContent = kg(co2);
  $("ran").textContent = ran;
  $("gaugefill").style.width = Math.min(100, ran / 60 * 100) + "%";
  const serviced = tiles.find(t => t.job === "Maintenance").start !== null;
  $("risk").textContent = `Model predicts failure at about ${Math.round(D.machine.predicted)}. ` +
    (ran || serviced ? `Risk of failing first: ${riskText(ran)}${serviced ? "" : " (no maintenance planned yet)"}` : "It can be too optimistic.");
  $("left").textContent = left ? `(${left})` : "(all placed)";
  $("run").disabled = left > 0 || running;
  for (const id of ["fill", "reset"]) $(id).disabled = running;
  if (focusId !== undefined) { const el = document.querySelector(`[data-tile="${focusId}"]`); if (el) el.focus({ preventScroll: true }); }
}
function ghost(t, start) {
  const g = document.createElement("div");
  g.className = "ghost";
  g.style.setProperty("--s", start % DAY);
  g.style.setProperty("--h", t.hours);
  return g;
}
function drawBars() {
  const v = D[metric], max = Math.max(...v), unit = metric === "price" ? "EUR/MWh" : "g CO₂/kWh";
  document.querySelectorAll(".bars").forEach((bars, d) => {
    bars.replaceChildren(...v.slice(d * DAY, (d + 1) * DAY).map((x, h) => {
      const c = document.createElement("div"), i = document.createElement("i");
      i.style.height = Math.max(0, x / max * 100) + "%";
      c.dataset.hour = d * DAY + h;
      c.append(i);
      return c;
    }));
  });
  $("scale").textContent = `Bars: ${metric === "price" ? "electricity price" : "CO₂ per kWh"} each hour, from ${Math.round(Math.min(...v))} to ${Math.round(max)} ${unit}. Lower is better.`;
}
function buildBoard() {
  $("board").innerHTML = NAMES.map((n, d) => `<div class="day"><b>${n}<span class="plantag">Planner</span></b>
    <div class="plot" data-day="${d}"><div class="bars"></div><div class="lane"></div><div class="planner" aria-hidden="true"></div></div></div>`).join("") +
    `<div class="axis"><span></span><div>${[6, 10, 14, 18, 22].map(h => `<span>${String(h).padStart(2, "0")}:00</span>`).join("")}</div></div>`;
  document.querySelectorAll(".planner").forEach((lane, d) => {
    for (const b of D.planner) if (Math.floor(b.start / DAY) === d) {
      const s = document.createElement("div");
      s.className = "tile k" + b.kW;
      s.style.setProperty("--s", b.start % DAY);
      s.style.setProperty("--h", b.hours);
      s.textContent = b.hours < 3 ? SHORT[b.job] : b.job;
      lane.append(s);
    }
  });
}

/* ---------- placing blocks ---------- */
const say = text => { $("msg").textContent = text; };
function changed() { $("result").hidden = true; document.querySelectorAll(".head").forEach(x => x.remove()); document.body.classList.remove("running"); }
function place(tile, start) {
  const s = nearest(tile, start);
  if (s === null) { say("No room there. Try another hour, or move a block first."); return false; }
  tile.start = s; selected = null; cursor = null; changed();
  say(`${tile.job} placed ${NAMES[Math.floor(s / DAY)]} ${clock(s)}.`);
  draw();
  return true;
}
function spotAt(x, y, grab, tile) {                   // screen position -> hour of the week
  const under = document.elementFromPoint(x, y);
  if (under && under.closest("#tray, .hud")) return null;
  for (const plot of document.querySelectorAll(".plot")) {
    const r = plot.getBoundingClientRect();
    if (y >= r.top && y <= r.bottom && x >= r.left - 20 && x <= r.right + 20) {
      const h = Math.round((x - grab - r.left) / (r.width / DAY));
      return +plot.dataset.day * DAY + Math.max(0, Math.min(DAY - tile.hours, h));
    }
  }
  return null;
}
document.addEventListener("pointerdown", e => {
  const el = e.target.closest("button[data-tile]");
  if (!el || running || e.button) return;
  const tile = tiles.find(t => t.id === +el.dataset.tile), cell = document.querySelector(".lane").clientWidth / DAY;
  const r = el.getBoundingClientRect(), width = tile.hours * cell;
  drag = { tile, source: el, x: e.clientX, y: e.clientY, grab: Math.min(1, (e.clientX - r.left) / r.width) * width, width, el: null, pointer: e.pointerId };
});
document.addEventListener("pointermove", e => {
  if (!drag || e.pointerId !== drag.pointer) return;
  if (!drag.el) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    selected = null; cursor = null;
    // keep the touched block on the page: phones stop following the finger if it is removed
    document.querySelectorAll(".sel").forEach(x => x.classList.remove("sel"));
    drag.source.classList.add("lifted");
    drag.el = tileButton(drag.tile);
    drag.el.classList.add("drag");
    drag.el.style.setProperty("--w", drag.width);
    document.body.append(drag.el);
    requestAnimationFrame(edgeScroll);
  }
  drag.px = e.clientX; drag.py = e.clientY;
  moveDrag();
});
function moveDrag() {
  const e = { clientX: drag.px, clientY: drag.py };
  drag.el.style.left = e.clientX - drag.grab + "px";
  drag.el.style.top = e.clientY - 21 + "px";
  document.querySelectorAll(".ghost").forEach(g => g.remove());
  const spot = spotAt(e.clientX, e.clientY, drag.grab, drag.tile), s = spot === null ? null : nearest(drag.tile, spot);
  if (s !== null) document.querySelectorAll(".lane")[Math.floor(s / DAY)].append(ghost(drag.tile, s));
}
function edgeScroll() {                               // scroll the week when a block is held near the edge
  if (!drag || !drag.el) return;
  const board = $("board").getBoundingClientRect(), tray = $("tray"), top = Math.max(0, document.querySelector(".hud").getBoundingClientRect().bottom);
  const bottom = getComputedStyle(tray).position === "sticky" ? Math.min(innerHeight, tray.getBoundingClientRect().top) : innerHeight;
  const y = drag.py;
  let step = 0;
  if (y > top - 20 && y < top + 36 && board.top < top) step = -7;
  if (y > bottom - 36 && y < bottom + 10 && board.bottom > bottom) step = 7;
  if (!step) drag.edgeSince = null;                  // only after holding still there, not when passing through
  else if (!drag.edgeSince) drag.edgeSince = performance.now();
  if (step && performance.now() - drag.edgeSince > 350) { scrollBy({ top: step, behavior: "instant" }); moveDrag(); }
  requestAnimationFrame(edgeScroll);
}
document.addEventListener("pointerup", e => {
  if (!drag || e.pointerId !== drag.pointer) return;
  const d = drag;
  drag = null;
  if (!d.el) return;                                  // a tap: the click handler deals with it
  d.el.remove();
  skipClick = true; setTimeout(() => { skipClick = false; }, 0);
  const spot = spotAt(e.clientX, e.clientY, d.grab, d.tile);
  if (spot !== null) { if (!place(d.tile, spot)) draw(); }
  else { if (d.tile.start !== null) { d.tile.start = null; changed(); say(`${d.tile.job} is back with the blocks to place.`); } draw(); }
});
document.addEventListener("pointercancel", () => { if (drag && drag.el) drag.el.remove(); drag = null; draw(); });

document.addEventListener("click", e => {
  if (skipClick || running) return;
  const el = e.target.closest("button[data-tile]");
  if (el) {
    const tile = tiles.find(t => t.id === +el.dataset.tile);
    selected = selected === tile ? null : tile;
    cursor = null;
    if (selected && e.detail === 0)                   // chosen with the keyboard: show where it would go
      cursor = tile.start !== null ? tile.start : [...Array(WEEK).keys()].find(s => fits(tile, s)) ?? null;
    say(selected ? `${tile.job} chosen. Pick an hour.` : "");
    draw();
    return;
  }
  const plot = e.target.closest(".plot");
  if (plot && selected) {
    const r = plot.getBoundingClientRect(), h = Math.floor((e.clientX - r.left) / (r.width / DAY));
    place(selected, +plot.dataset.day * DAY + Math.max(0, Math.min(DAY - selected.hours, h)));
  }
});
document.addEventListener("keydown", e => {
  if (!selected || running) return;
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -DAY, ArrowDown: DAY }[e.key];
  if (e.key === "Escape") { selected = null; cursor = null; say(""); draw(); }
  else if (step && cursor !== null) {
    e.preventDefault();
    let s = cursor + step;
    while (s >= 0 && s < WEEK && !fits(selected, s)) s += Math.sign(step);
    if (s >= 0 && s < WEEK) cursor = s;
    draw();
    say(`${NAMES[Math.floor(cursor / DAY)]} ${clock(cursor)}: ${Math.round(D.price[cursor])} EUR/MWh. Enter to place.`);
  } else if (e.key === "Enter" && cursor !== null) { e.preventDefault(); place(selected, cursor); }
});

/* ---------- buttons ---------- */
$("fill").onclick = () => {
  selected = null; cursor = null;
  const jobs = tiles.filter(t => t.start === null && t.kW);
  for (let i = jobs.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [jobs[i], jobs[j]] = [jobs[j], jobs[i]]; }
  let stuck = 0;
  for (const t of jobs) {
    const s = [...Array(WEEK).keys()].find(h => fits(t, h));
    if (s === undefined) stuck++; else t.start = s;
  }
  changed(); draw();
  const service = tiles.find(t => !t.kW).start === null;
  say(stuck ? `${stuck} did not fit. Move a block to make room.` :
    "Jobs filled in at random, ignoring energy. Improve it by moving blocks" + (service ? ", and place maintenance yourself." : "."));
};
$("reset").onclick = () => { for (const t of tiles) t.start = null; selected = null; cursor = null; changed(); setReveal(false); say(""); draw(); };
function setReveal(on) {
  revealed = on;
  $("board").classList.toggle("showplan", on);
  $("reveal").setAttribute("aria-pressed", on);
  $("reveal").textContent = on ? "Hide the planner's solution" : "Show the planner's solution";
}
$("reveal").onclick = () => setReveal(!revealed);
document.querySelectorAll("[data-metric]").forEach(b => b.onclick = () => {
  metric = b.dataset.metric;
  document.querySelectorAll("[data-metric]").forEach(x => x.setAttribute("aria-pressed", x === b));
  drawBars();
});

/* ---------- running the week ---------- */
$("run").onclick = async () => {
  running = true; selected = null; cursor = null; changed(); say("Running…"); draw();
  document.body.classList.add("running");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, line = document.createElement("div");
  line.className = "head";
  let ran = 0, serviced = false, failedAt = null;
  for (let h = 0; h < WEEK; h++) {
    const t = tiles.find(x => x.start <= h && h < x.start + x.hours);
    if (h % DAY === 0) document.querySelectorAll(".plot")[h / DAY].append(line);
    line.style.left = (h % DAY + 1) / DAY * 100 + "%";
    if (t) {
      const el = document.querySelector(`.lane [data-tile="${t.id}"]`);
      if (el) el.classList.add("done");
      if (!t.kW) serviced = true;
      else if (!serviced && ++ran >= D.machine.actual) { failedAt = h; break; }
    }
    if (!calm) await new Promise(r => setTimeout(r, 40));
  }
  if (failedAt === null) line.remove();
  running = false;
  draw();
  document.body.classList.remove("running");
  say("");
  showResult(failedAt);
};
function showResult(failedAt) {
  const you = totals(tiles), ran = hoursBeforeService(), box = $("result"), saved = (D.naive.eur - you.cost) / (D.naive.eur - D.smart.eur);
  let title, text;
  if (failedAt !== null) {
    title = `The machine broke on ${NAMES[Math.floor(failedAt / DAY)]} at ${String(D.dayStart + failedAt % DAY + 1).padStart(2, "0")}:00`;
    text = `It lasted ${D.machine.actual} running hours and had not been serviced. A breakdown costs EUR ${D.breakdownCost.toLocaleString("en")} in this example, far more than any electricity saving. Move maintenance earlier and try again.`;
  } else {
    const late = ran > D.machine.limit;
    if (you.cost <= D.smart.eur * 1.002) title = late ? "Cheaper than the planner, but you took a bigger risk" : "You matched the planner";
    else if (saved > 0) title = `You found ${Math.min(99, Math.floor(saved * 100))}% of the possible saving`;
    else title = "The machine survived, but the energy bill is high";
    text = late
      ? `You serviced the machine after ${ran} running hours. It survived this time, but in similar cases the risk of failing first was ${riskText(ran)}. The planner never goes past ${D.machine.limit}.`
      : `You serviced the machine after ${ran} running hours, within the planner's safe limit of ${D.machine.limit}.`;
    if (saved <= 0.8) text += " To save more, move the darkest blocks under the lowest bars.";
  }
  const row = (name, c, k, cls = "") => `<tr class="${cls}"><th scope="row">${name}</th><td>${c}</td><td>${k}</td></tr>`;
  box.className = "result" + (failedAt !== null ? " fail" : "");
  box.innerHTML = `<h2>${title}</h2><p>${text}</p><table><thead><tr><th scope="col">Plan</th><th scope="col">Electricity</th><th scope="col">CO₂</th></tr></thead><tbody>` +
    row("Average plan that ignores energy", eur(D.naive.eur), kg(D.naive.kg)) +
    (failedAt !== null ? row("You", "not finished", "not finished", "you") : row("You", eur(you.cost), kg(you.co2), "you")) +
    row("The planner", eur(D.smart.eur), kg(D.smart.kg)) + "</tbody></table>";
  box.hidden = false;
  box.focus({ preventScroll: true });
  box.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" });
}

/* ---------- tooltip on the bars ---------- */
document.addEventListener("pointermove", e => {
  const c = !drag && e.target.closest && e.target.closest(".bars div"), tip = $("tip");
  tip.hidden = !c;
  if (!c) return;
  const h = +c.dataset.hour;
  tip.textContent = `${NAMES[Math.floor(h / DAY)]} ${clock(h)}: ${D.price[h].toFixed(0)} EUR/MWh, ${D.co2[h].toFixed(0)} g CO₂/kWh`;
  tip.style.left = Math.min(e.clientX + 12, innerWidth - tip.offsetWidth - 8) + "px";
  tip.style.top = e.clientY - 36 + "px";
});

/* ---------- start ---------- */
{ const p = totals(D.planner); D.smart = { eur: p.cost, kg: p.co2 }; }   // same sums for the planner and the player
$("weektitle").textContent = "Week of " + new Date(D.monday + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
$("gaugemark").style.left = D.machine.predicted / 60 * 100 + "%";
$("pred").textContent = "about " + Math.round(D.machine.predicted);
$("margin").textContent = D.machine.margin;
$("limit").textContent = D.machine.limit;
$("bcost").textContent = D.breakdownCost.toLocaleString("en");
$("rcost").textContent = D.year.cost + "%";
$("rco2").textContent = D.year.co2 + "%";
$("rmaint").textContent = D.maintenance.join("–") + "%";
{                                                     // picture at the top: one pixel per hour of 2024
  const c = $("heat"), g = c.getContext("2d");
  c.width = 366; c.height = 24;
  const low = [16, 25, 30], mid = [125, 42, 6], high = [255, 170, 105];
  [...D.heatmap].forEach((ch, i) => {
    const v = parseInt(ch, 36) / 35, [p, q, f] = v < 0.6 ? [low, mid, v / 0.6] : [mid, high, (v - 0.6) / 0.4];
    g.fillStyle = `rgb(${p.map((x, k) => Math.round(x + (q[k] - x) * f))})`;
    g.fillRect(Math.floor(i / 24), i % 24, 1, 1);
  });
}
$("table").innerHTML = ["price", "co2"].map(m => `<table><caption>${m === "price" ? "Price, EUR/MWh" : "CO₂, g/kWh"}</caption><tr><th></th>` +
  [...Array(DAY).keys()].map(h => `<th scope="col">${clock(h)}</th>`).join("") + "</tr>" +
  NAMES.map((n, d) => `<tr><th scope="row">${n}</th>` + D[m].slice(d * DAY, (d + 1) * DAY).map(x => `<td>${Math.round(x)}</td>`).join("") + "</tr>").join("") + "</table>").join("");
buildBoard(); drawBars(); draw();
