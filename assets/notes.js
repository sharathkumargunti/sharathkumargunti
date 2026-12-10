// Entry point for /notes: the essay list (pre-rendered by the build, enhanced here)
// and a fallback reader for essays that have not been built into /essays/<slug> yet.
import { initTheme, initHeader, initSpotlight, initPalette, setYear, startAnalytics, readSaved, loadScript, LIBS } from "/assets/site.js";
import { SITE } from "/assets/firebase-config.js";
import { getFirebase } from "/assets/firebase.js";
import {
  ESSAY_PATH, esc, tagsOf, toIso, bylineParts, readingMinutes, makeExcerpt, roughPlainFromMarkdown, stripHtml,
  baseSlug, assignSlugs, noteCardMarkup, articleMarkup, addHeadingIds, tocMarkup, purifyHook, relatedNotes, neighborsOf,
} from "/assets/util.js";
import { enhanceArticle, initArticleUi, initArticleExtras, syncBookmark } from "/assets/article.js";
import { icon } from "/assets/icons.js";

const $ = (id) => document.getElementById(id);
const singleNote = $("single-note");
const listEl = $("notes-list");
const filterBar = $("filter-bar");
const searchInput = $("note-search");
const searchWrap = searchInput.closest(".search-wrap");
const searchClear = $("search-clear");
const resultsMeta = $("results-meta");
const progressBox = $("progress-container");

initTheme();
initHeader();
initSpotlight();
initPalette();
setYear();
initArticleUi({ progress: true });
startAnalytics();

function readSsr() {
  try {
    const el = $("ssr-notes");
    const v = el ? JSON.parse(el.textContent) : null;
    return Array.isArray(v) && v.length ? v : null;
  } catch { return null; }
}
const ssr = readSsr();
const params = new URLSearchParams(location.search);

/* ======================================================================
   LIST
   ====================================================================== */
let notes = [];
let activeFilter = (params.get("tag") || params.get("topic") || "all").trim().toLowerCase() || "all";
let searchText = "";
let searchIndex = null;
let searchIndexPromise = null;
let saved = readSaved();

function emptyState(title, text) {
  return `<div class="empty-state"><strong>${esc(title)}</strong>${esc(text)}</div>`;
}

function toSummary(n, slug, plain) {
  return {
    id: n.id, slug,
    href: `/notes?id=${encodeURIComponent(n.id)}`,
    title: n.title || "Untitled",
    excerpt: (n.excerpt || "").trim() || makeExcerpt(plain, 240),
    tags: tagsOf(n),
    createdAt: toIso(n.createdAt),
    updatedAt: toIso(n.updatedAt),
    mins: readingMinutes(plain),
    _plain: plain.toLowerCase().slice(0, 20000),
  };
}

// Only used when the page was not pre-rendered (for example a local preview).
async function loadLiveSummaries() {
  const { db, collection, getDocs, query, orderBy } = await getFirebase();
  const snap = await getDocs(query(collection(db, "notes"), orderBy("createdAt", "desc")));
  const raw = [];
  snap.forEach((d) => raw.push({ id: d.id, ...d.data() }));
  const slugs = assignSlugs(raw);
  return raw.map((n) => toSummary(n, slugs.get(n.id), roughPlainFromMarkdown(n.content)));
}

function loadSearchIndex() {
  if (!searchIndexPromise) {
    searchIndexPromise = fetch("/search-index.json")
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => ({}))
      .then((j) => { searchIndex = j || {}; applyFilters(); });
  }
  return searchIndexPromise;
}

function buildFilters() {
  const counts = {};
  notes.forEach((n) => tagsOf(n).forEach((t) => { counts[t] = (counts[t] || 0) + 1; }));
  const tags = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || a.localeCompare(b));
  const savedCount = notes.filter((n) => saved.includes(n.id)).length;

  let html =
    `<button type="button" class="filter-tag" data-filter="all">All <span class="pill-count">${notes.length}</span></button>` +
    `<button type="button" class="filter-tag" data-filter="saved">${icon("bookmark")} Saved <span class="pill-count" id="saved-pill-count">${savedCount}</span></button>`;
  if (tags.length) {
    html += `<span class="filter-sep" aria-hidden="true"></span>` +
      tags.map((t) => `<button type="button" class="filter-tag" data-filter="${esc(t)}">${esc(t)} <span class="pill-count">${counts[t]}</span></button>`).join("");
  }
  filterBar.innerHTML = html;
  syncFilterPills();
}

function syncFilterPills() {
  let matched = false;
  filterBar.querySelectorAll(".filter-tag").forEach((btn) => {
    const on = (btn.dataset.filter || "").trim().toLowerCase() === activeFilter;
    btn.classList.toggle("active", on);
    btn.setAttribute("aria-pressed", String(on));
    if (on) matched = true;
  });
  if (!matched) {
    activeFilter = "all";
    const all = filterBar.querySelector('.filter-tag[data-filter="all"]');
    if (all) { all.classList.add("active"); all.setAttribute("aria-pressed", "true"); }
    if (location.search) history.replaceState(null, "", "/notes");
  }
}

function matches(n, terms) {
  let tagOk;
  if (activeFilter === "all") tagOk = true;
  else if (activeFilter === "saved") tagOk = saved.includes(n.id);
  else tagOk = tagsOf(n).some((t) => t.toLowerCase() === activeFilter);
  if (!tagOk) return false;
  if (!terms.length) return true;
  const body = (searchIndex && searchIndex[n.slug]) || n._plain || "";
  const hay = `${n.title || ""} ${n.excerpt || ""} ${tagsOf(n).join(" ")} ${body}`.toLowerCase();
  return terms.every((t) => hay.includes(t));
}

function applyFilters() {
  if (!notes.length) {
    listEl.innerHTML = emptyState("No essays yet.", "Check back soon.");
    listEl.setAttribute("aria-busy", "false");
    return;
  }
  const terms = searchText.split(/\s+/).filter(Boolean);
  const filtered = notes.filter((n) => matches(n, terms));

  if (!filtered.length) {
    if (activeFilter === "saved" && !searchText) listEl.innerHTML = emptyState("Nothing saved yet.", "Use the bookmark button under an essay to keep it here.");
    else if (searchText) listEl.innerHTML = emptyState("No matches.", `Nothing found for \u201c${searchText}\u201d. Try fewer or different words.`);
    else listEl.innerHTML = emptyState("Nothing in this topic yet.", "Try another topic.");
  } else {
    const featuredOn = activeFilter === "all" && !searchText;
    listEl.innerHTML = filtered
      .map((n, i) => noteCardMarkup(n, { featured: featuredOn && i === 0, terms }))
      .join("");
  }
  listEl.setAttribute("aria-busy", "false");

  if (resultsMeta) {
    const filtering = activeFilter !== "all" || !!searchText;
    resultsMeta.innerHTML = filtering
      ? `${filtered.length} of ${notes.length} ${notes.length === 1 ? "essay" : "essays"}<button type="button" id="clear-filters">Clear</button>`
      : "";
  }
  searchWrap.classList.toggle("has-text", !!searchInput.value);
}

function clearAll() {
  searchInput.value = "";
  searchText = "";
  activeFilter = "all";
  syncFilterPills();
  applyFilters();
  history.replaceState(null, "", "/notes");
}

async function openList() {
  progressBox.style.display = "none";
  try {
    notes = ssr || (await loadLiveSummaries());
  } catch (err) {
    console.error("Could not load notes:", err);
    listEl.innerHTML = emptyState("Could not load notes.", "Please refresh the page.");
    listEl.setAttribute("aria-busy", "false");
    return;
  }
  buildFilters();
  applyFilters();

  filterBar.addEventListener("click", (e) => {
    const btn = e.target.closest(".filter-tag");
    if (!btn) return;
    activeFilter = (btn.dataset.filter || "all").trim().toLowerCase();
    syncFilterPills();
    applyFilters();
    history.replaceState(null, "", activeFilter !== "all" ? `/notes?tag=${encodeURIComponent(activeFilter)}` : "/notes");
  });

  searchInput.addEventListener("input", () => {
    searchText = searchInput.value.trim().toLowerCase();
    if (searchText) loadSearchIndex();
    applyFilters();
  });
  searchClear.addEventListener("click", () => { searchInput.value = ""; searchText = ""; applyFilters(); searchInput.focus(); });
  resultsMeta.addEventListener("click", (e) => { if (e.target.closest("#clear-filters")) clearAll(); });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && document.activeElement === searchInput && searchInput.value) {
      searchInput.value = "";
      searchText = "";
      applyFilters();
    } else if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) {
      e.preventDefault();
      searchInput.focus();
    }
  });
}

/* ======================================================================
   FALLBACK READER (essays published since the last build)
   ====================================================================== */
function readerMessage(title, text) {
  singleNote.innerHTML =
    `<div class="empty-state"><strong>${esc(title)}</strong>${esc(text)}</div>` +
    `<p><a class="btn btn-ghost" href="/notes">Browse all essays</a></p>`;
}

async function fetchNote(id, slug) {
  const { db, collection, doc, getDoc, getDocs, query, where, limit } = await getFirebase();
  if (id) {
    const s = await getDoc(doc(db, "notes", id));
    if (s.exists()) return { id: s.id, ...s.data() };
  }
  if (slug) {
    const q = await getDocs(query(collection(db, "notes"), where("slug", "==", slug), limit(1)));
    if (!q.empty) { const d = q.docs[0]; return { id: d.id, ...d.data() }; }
  }
  return null;
}

async function renderReader(note) {
  await Promise.all([loadScript(LIBS.marked), loadScript(LIBS.purify)]);
  if (!window.__purifyHooked) {
    const host = new URL(SITE.url).hostname;
    window.DOMPurify.addHook("afterSanitizeAttributes", (n) => purifyHook(n, host));
    window.__purifyHooked = true;
  }
  const clean = window.DOMPurify.sanitize(window.marked.parse(String(note.content || "")));
  const { html: bodyHtml, headings } = addHeadingIds(clean);
  const mins = readingMinutes(stripHtml(clean));
  const tags = tagsOf(note);
  const title = note.title || "Untitled";
  const slug = note.slug || baseSlug(note);
  const { older, newer } = ssr ? neighborsOf(ssr, note.id) : { older: null, newer: null };

  singleNote.innerHTML = articleMarkup({
    id: note.id, title, tags,
    byline: bylineParts(note.createdAt, note.updatedAt, mins),
    bodyHtml, tocHtml: tocMarkup(headings),
    related: ssr ? relatedNotes(ssr, { id: note.id, tags }) : [],
    older, newer,
  });
  const canon = document.querySelector('link[rel="canonical"]');
  if (canon) canon.href = `${SITE.url}${ESSAY_PATH}/${encodeURIComponent(slug)}`;
  document.title = `${title} | Sharath Kumar Gunti`;
  enhanceArticle($("article-body"));
  initArticleExtras();
  syncBookmark();

  const h1 = $("article-title");
  if (h1) h1.focus({ preventScroll: true });
  const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (target) target.scrollIntoView(); else window.scrollTo(0, 0);
}

async function openReader(id, slug) {
  // The build already made a real page for this essay: go there.
  const hit = ssr && ssr.find((n) => (id && n.id === id) || (slug && n.slug === slug));
  if (hit) { location.replace(`${ESSAY_PATH}/${hit.slug}${location.hash}`); return; }

  document.body.classList.add("reading");
  progressBox.style.display = "";
  const sizeBtn = $("text-size-btn");
  if (sizeBtn) sizeBtn.hidden = false;
  document.title = "Loading essay | Sharath Kumar Gunti";
  const robots = document.createElement("meta");
  robots.name = "robots";
  robots.content = "noindex"; // the pre-rendered page is the one to index
  document.head.appendChild(robots);
  singleNote.innerHTML = `<div class="reader-loading" role="status"><div class="spinner"></div><p>Loading essay...</p></div>`;

  try {
    const note = await fetchNote(id, slug);
    if (!note) { document.title = "Essay not found | Sharath Kumar Gunti"; readerMessage("Essay not found.", "This essay could not be found."); return; }
    await renderReader(note);
  } catch (err) {
    console.error("Could not load essay:", err);
    readerMessage("Could not load this essay.", "Please try again in a moment.");
  }
}

/* ---------------- route ---------------- */
const wantId = params.get("id");
const wantSlug = params.get("slug");
if (wantId || wantSlug) openReader(wantId, wantSlug);
else openList();
