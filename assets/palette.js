// Search palette for the public pages (Ctrl/Cmd+K). Loaded on demand by site.js.
import { icon } from "/assets/icons.js";
import { esc, highlightText, tagCounts, ESSAY_PATH } from "/assets/util.js";
import { readSaved } from "/assets/site.js";

const PAGES = [
  { title: "Home", sub: "Introduction and latest essay", href: "/", ico: "home" },
  { title: "Notes & essays", sub: "Everything I have written", href: "/notes", ico: "book-open" },
  { title: "Write to me", sub: "Leave a message", href: "/#hello", ico: "mail" },
  { title: "RSS feed", sub: "Follow along in a feed reader", href: "/rss.xml", ico: "rss" },
];

let dlg = null, input = null, list = null;
let rows = [], active = 0, notes = [], bodies = null, ready = null, bodiesAsked = false;

const hrefOf = (n) => `${ESSAY_PATH}/${n.slug}`;
const ACTIONS = [
  { title: "Switch theme", sub: "Light or dark", ico: "moon", run: () => document.getElementById("dark-mode-toggle")?.click() },
  { title: "Copy link to this page", sub: location.pathname, ico: "link", run: () => navigator.clipboard && navigator.clipboard.writeText(location.href).catch(() => {}) },
];

function load() {
  if (!ready) {
    ready = fetch("/notes-index.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { notes = j && Array.isArray(j.notes) ? j.notes : []; })
      .catch(() => { notes = []; });
  }
  return ready;
}
function loadBodies() {
  if (bodiesAsked) return;
  bodiesAsked = true;
  fetch("/search-index.json").then((r) => (r.ok ? r.json() : {})).then((j) => { bodies = j || {}; render(); }).catch(() => { bodies = {}; });
}

function score(n, terms) {
  const title = (n.title || "").toLowerCase();
  const tags = (n.tags || []).join(" ").toLowerCase();
  const excerpt = (n.excerpt || "").toLowerCase();
  const body = (bodies && bodies[n.slug]) || "";
  let total = 0;
  for (const t of terms) {
    let s = 0;
    if (title.includes(t)) s += title.startsWith(t) ? 6 : 4;
    if (tags.includes(t)) s += 3;
    if (excerpt.includes(t)) s += 2;
    if (body.includes(t)) s += 1;
    if (!s) return 0;
    total += s;
  }
  return total;
}

function build(q) {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const groups = [];
  const essayItem = (n) => ({ title: n.title || "Untitled", sub: `${(n.tags || [])[0] || "Essay"}, ${n.mins} min read`, href: hrefOf(n), ico: "file-text" });
  if (!terms.length) {
    groups.push({ name: "Pages", items: PAGES.map((p) => ({ ...p })) });
    const saved = new Set(readSaved());
    const mine = notes.filter((n) => saved.has(n.id)).slice(0, 4).map((n) => ({ ...essayItem(n), ico: "bookmark" }));
    if (mine.length) groups.push({ name: "Saved", items: mine });
    if (notes.length) groups.push({ name: "Latest essays", items: notes.slice(0, 5).map(essayItem) });
    return groups;
  }
  const found = notes.map((n) => ({ n, s: score(n, terms) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 7);
  if (found.length) groups.push({ name: "Essays", items: found.map((x) => essayItem(x.n)) });
  const topics = tagCounts(notes).filter((t) => terms.every((w) => t.name.toLowerCase().includes(w))).slice(0, 3);
  if (topics.length) groups.push({ name: "Topics", items: topics.map((t) => ({ title: t.name, sub: `${t.count} ${t.count === 1 ? "essay" : "essays"}`, href: `/notes?tag=${encodeURIComponent(t.name)}`, ico: "tag" })) });
  const pages = PAGES.filter((p) => terms.every((w) => `${p.title} ${p.sub}`.toLowerCase().includes(w)));
  if (pages.length) groups.push({ name: "Pages", items: pages });
  const acts = ACTIONS.filter((a) => terms.every((w) => `${a.title} ${a.sub}`.toLowerCase().includes(w)));
  if (acts.length) groups.push({ name: "Actions", items: acts });
  return groups;
}

function render() {
  if (!dlg) return;
  const q = input.value.trim();
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const groups = build(q);
  rows = [];
  let html = "";
  for (const g of groups) {
    html += `<li class="cmdk-group" role="presentation">${esc(g.name)}</li>`;
    for (const it of g.items) {
      const i = rows.length;
      rows.push(it);
      html += `<li class="cmdk-item" role="option" id="cmdk-${i}" data-i="${i}" aria-selected="${i === active}">` +
        `<span class="card-icon">${icon(it.ico)}</span>` +
        `<span class="cmdk-main"><span class="cmdk-title">${highlightText(it.title, terms)}</span><span class="cmdk-sub">${esc(it.sub || "")}</span></span>` +
        `<span class="cmdk-go">${icon("corner-down-left")}</span></li>`;
    }
  }
  if (!rows.length) html = `<li class="cmdk-empty" role="presentation">Nothing found for &ldquo;${esc(q)}&rdquo;.</li>`;
  list.innerHTML = html;
  if (active >= rows.length) active = Math.max(0, rows.length - 1);
  mark();
  input.setAttribute("aria-activedescendant", rows.length ? `cmdk-${active}` : "");
}

function mark() {
  list.querySelectorAll(".cmdk-item").forEach((el) => el.setAttribute("aria-selected", String(Number(el.dataset.i) === active)));
  const cur = list.querySelector(`#cmdk-${active}`);
  if (cur) cur.scrollIntoView({ block: "nearest" });
  input.setAttribute("aria-activedescendant", rows.length ? `cmdk-${active}` : "");
}

function go(i) {
  const it = rows[i];
  if (!it) return;
  dlg.close();
  if (it.run) setTimeout(it.run, 30);
  else if (it.href) location.href = it.href;
}

function create() {
  dlg = document.createElement("dialog");
  dlg.className = "cmdk";
  dlg.setAttribute("aria-label", "Search");
  dlg.innerHTML =
    `<div class="cmdk-input">${icon("search")}<input type="text" placeholder="Search essays, topics and pages" aria-label="Search" role="combobox" aria-expanded="true" aria-controls="cmdk-list" autocomplete="off" spellcheck="false"></div>` +
    `<ul class="cmdk-list" id="cmdk-list" role="listbox" aria-label="Results"></ul>` +
    `<div class="cmdk-foot"><span><kbd>\u2191</kbd> <kbd>\u2193</kbd> to move</span><span><kbd>Enter</kbd> to open</span><span><kbd>Esc</kbd> to close</span></div>`;
  document.body.appendChild(dlg);
  input = dlg.querySelector("input");
  list = dlg.querySelector(".cmdk-list");
  input.addEventListener("input", () => {
    active = 0;
    if (input.value.trim().length >= 3) loadBodies();
    render();
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); active = Math.min(rows.length - 1, active + 1); mark(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); active = Math.max(0, active - 1); mark(); }
    else if (e.key === "Home") { e.preventDefault(); active = 0; mark(); }
    else if (e.key === "End") { e.preventDefault(); active = Math.max(0, rows.length - 1); mark(); }
    else if (e.key === "Enter") { e.preventDefault(); go(active); }
  });
  list.addEventListener("click", (e) => { const li = e.target.closest("[data-i]"); if (li) go(Number(li.dataset.i)); });
  list.addEventListener("pointermove", (e) => {
    const li = e.target.closest("[data-i]");
    if (li && Number(li.dataset.i) !== active) { active = Number(li.dataset.i); mark(); }
  });
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
}

export async function openPalette() {
  if (!dlg) create();
  if (dlg.open) { dlg.close(); return; }
  input.value = "";
  active = 0;
  render();
  dlg.showModal();
  input.focus();
  await load();
  if (dlg.open) render();
}
