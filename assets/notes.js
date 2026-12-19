// Entry point for /notes: the essay list (pre-rendered by the build, enhanced here)
// and a fallback reader for essays that have not been built into /essays/<slug> yet.
import { initTheme, startAnalytics, readSaved, loadScript, LIBS, icon, setFooterYear } from "/assets/site.js";
import { SITE } from "/assets/firebase-config.js";
import { getFirebase } from "/assets/firebase.js";
import {
  ESSAY_PATH, esc, tagsOf, toIso, bylineDate, readingMinutes, makeExcerpt, roughPlainFromMarkdown, stripHtml,
  baseSlug, assignSlugs, noteCardMarkup, filterBarMarkup, articleMarkup, addHeadingIds, tocMarkup, purifyHook, relatedNotes,
} from "/assets/util.js";
import { enhanceArticle, initArticleUi, syncBookmark, syncCardBookmarks, toggleBookmark } from "/assets/article.js";
import { readPositions, READING_KEY, RESUME_HASH } from "/assets/reading.js";

const $ = (id) => document.getElementById(id);
const gridView = $("grid-view");
const singleNote = $("single-note");
const listEl = $("notes-list");
const filterBar = $("filter-bar");
const searchInput = $("note-search");
const searchClear = $("search-clear");
const resultsMeta = $("results-meta");
const backLink = $("back-link");
const backText = $("back-text");
const progressBox = $("progress-container");

initTheme();
initArticleUi({ progress: true });
setFooterYear();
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
let rawQuery = (params.get("q") || "").trim();
let searchText = rawQuery.toLowerCase();
let searchIndex = null;
let searchIndexPromise = null;
let saved = readSaved();

function emptyState(name, text, extra = "") {
  return `<div class="empty-state">${icon(name)}<p>${esc(text)}</p>${extra}</div>`;
}

function syncUrl() {
  const next = new URLSearchParams();
  if (activeFilter && activeFilter !== "all") next.set("tag", activeFilter);
  if (rawQuery) next.set("q", rawQuery);
  const qs = next.toString();
  history.replaceState(null, "", qs ? `/notes?${qs}` : "/notes");
}

function syncSearchClear() {
  if (searchClear) searchClear.hidden = !searchInput.value;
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
    _plain: plain.toLowerCase().slice(0, 8000),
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
      .then((j) => { searchIndex = j || {}; applyFilters(false); });
  }
  return searchIndexPromise;
}

function buildFilters() {
  filterBar.innerHTML = filterBarMarkup(notes, saved, activeFilter);
  syncFilterPills();
}

function syncFilterEdges() {
  const { scrollLeft, scrollWidth, clientWidth } = filterBar;
  filterBar.classList.toggle("more-left", scrollLeft > 1);
  filterBar.classList.toggle("more-right", scrollWidth - clientWidth - scrollLeft > 1);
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
    syncUrl();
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

function syncContinueReading() {
  const link = $("continue-reading");
  if (!link) return;
  link.hidden = true;
  if (searchText) return;
  for (const { id, progress } of readPositions()) {
    const note = notes.find((n) => n.id === id);
    if (!note || !matches(note, [])) continue;
    link.href = (note.href || `${ESSAY_PATH}/${note.slug}`) + RESUME_HASH;
    link.title = note.title;
    link.querySelector(".continue-title").textContent = note.title;
    link.querySelector(".continue-percent").textContent = Math.min(99, Math.round(progress * 100)) + "%";
    link.hidden = false;
    break;
  }
}

function applyFilters(animate = true) {
  syncContinueReading();
  // First paint enters; later filter/search re-renders swap quietly
  listEl.dataset.motion = listEl.dataset.ready ? "swap" : "enter";
  listEl.dataset.ready = "1";
  if (!notes.length) {
    listEl.innerHTML = emptyState("pen", "No essays are published yet. The first ones are on their way.",
      `<div class="empty-actions"><a class="btn-inline" href="/">Back home</a></div>`);
    listEl.setAttribute("aria-busy", "false");
    return;
  }
  const terms = searchText.split(/\s+/).filter(Boolean);
  const filtered = notes.filter((n) => matches(n, terms));

  if (!filtered.length) {
    const msg = activeFilter === "saved" && !searchText
      ? "You have not saved any essays yet."
      : searchText ? `No essays match "${rawQuery}".` : "No essays in this topic yet.";
    listEl.innerHTML = emptyState(activeFilter === "saved" ? "bookmark" : "search", msg,
      activeFilter === "saved" || searchText
        ? `<div class="empty-actions"><button type="button" class="btn-inline" id="clear-filters">Show all essays</button></div>`
        : "");
  } else {
    const featuredOn = activeFilter === "all" && !searchText;
    listEl.innerHTML = filtered
      .map((n, i) => noteCardMarkup(n, { featured: featuredOn && i === 0, index: i, animate }))
      .join("");
    syncCardBookmarks(listEl, saved);
  }
  listEl.setAttribute("aria-busy", "false");

  if (resultsMeta) {
    resultsMeta.textContent = activeFilter === "all" && !searchText
      ? ""
      : `${filtered.length} of ${notes.length} ${notes.length === 1 ? "essay" : "essays"}`;
  }
}

function loadErrorState(err) {
  const offline = navigator.onLine === false;
  const msg = offline
    ? "You seem to be offline. Reconnect, then try again."
    : "The essays could not be loaded just now.";
  listEl.innerHTML = emptyState("alert", msg,
    `<div class="empty-actions">` +
    `<button type="button" class="btn-inline solid" id="retry-btn">${icon("retry")} Try again</button>` +
    `<a class="btn-inline" href="/">Back home</a></div>`);
  listEl.setAttribute("aria-busy", "false");
  if (resultsMeta) resultsMeta.textContent = "";
  console.error("Could not load notes:", err);
  const retry = $("retry-btn");
  if (retry) {
    retry.addEventListener("click", () => {
      listEl.setAttribute("aria-busy", "true");
      listEl.innerHTML = `<div class="skeleton-card"></div><div class="skeleton-card"></div><div class="skeleton-card"></div>`;
      openList();
    }, { once: true });
  }
}

let listBound = false;

// Keep the selected card in place even if Continue reading appeared or disappeared.
// History covers browser Back. The header link opens a new document in this tab.
function rememberView(e) {
  const link = e.target.closest(".note-link, #continue-reading");
  if (!link || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button) return;
  const card = link.closest(".note-card");
  const view = {
    target: link.href.split("#")[0], list: location.pathname + location.search,
    y: scrollY, x: filterBar.scrollLeft, id: card?.dataset.id, offset: card && card.offsetTop - scrollY,
  };
  history.replaceState({ ...history.state, notesView: view }, "");
  try { sessionStorage.setItem("notesView", JSON.stringify(view)); } catch { /* storage disabled */ }
}

function previousView() {
  let view = history.state?.notesView;
  if (view) {
    const { notesView, ...rest } = history.state;
    history.replaceState(rest, "");
  }
  try {
    const last = JSON.parse(sessionStorage.getItem("notesView"));
    sessionStorage.removeItem("notesView");
    if (!view && last?.target === document.referrer) view = last;
  } catch { /* storage disabled */ }
  return view?.list === location.pathname + location.search ? view : null;
}

async function restoreView(view) {
  const initialY = scrollY;
  await Promise.all([searchIndexPromise, document.fonts.ready]);
  if (view) filterBar.scrollLeft = view.x;
  else {
    // A topic opened from the homepage may start beyond the right edge on mobile.
    const pill = filterBar.querySelector(".filter-tag.active");
    if (pill && filterBar.scrollWidth > filterBar.clientWidth) {
      const right = pill.getBoundingClientRect().right - filterBar.getBoundingClientRect().right;
      if (right > -16) filterBar.scrollLeft += right + 32;
    }
  }
  syncFilterEdges();
  if (!view || view.y <= 0 || (scrollY !== initialY && scrollY !== view.y)) return;
  const nav = $("main-nav");
  nav.style.transition = "none";
  nav.classList.toggle("scrolled", view.y > 50);
  const card = view.id && Array.from(listEl.children).find((el) => el.dataset.id === view.id);
  const top = card && view.y > 50 ? card.offsetTop - view.offset : view.y;
  window.scrollTo({ top, behavior: "instant" });
  nav.style.transition = "";
}

async function openList() {
  progressBox.style.display = "none";
  if (rawQuery) {
    searchInput.value = rawQuery;
    syncSearchClear();
    loadSearchIndex();
  }
  try {
    notes = ssr || (await loadLiveSummaries());
  } catch (err) {
    loadErrorState(err);
    return;
  }
  buildFilters();
  const view = previousView();
  // The build already painted these cards and they are still animating in. Keep them:
  // swapping the DOM would restart the entrance and make the cards flash twice.
  const keepSsrCards = ssr && activeFilter === "all" && !searchText && listEl.querySelector(".note-card");
  if (keepSsrCards) {
    syncCardBookmarks(listEl, saved);
    listEl.dataset.motion = view ? "return" : "enter";
    listEl.dataset.ready = "1";
    listEl.setAttribute("aria-busy", "false");
    syncContinueReading();
  } else applyFilters(!view);
  if (listBound) return;
  listBound = true;

  gridView.addEventListener("click", rememberView);
  restoreView(view);
  syncFilterEdges();
  filterBar.addEventListener("scroll", syncFilterEdges, { passive: true });
  window.addEventListener("resize", syncFilterEdges);

  // A reader may bookmark or finish an essay in another tab or before pressing Back.
  function syncReadingList() {
    saved = readSaved();
    const count = $("saved-pill-count");
    if (count) count.textContent = notes.filter((n) => saved.includes(n.id)).length;
    if (activeFilter === "saved") applyFilters(false);
    else {
      syncCardBookmarks(listEl, saved);
      syncContinueReading();
    }
  }
  window.addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    syncReadingList();
    restoreView(previousView());
  });
  window.addEventListener("storage", (e) => {
    if (e.key === "savedNotes" || e.key === null) syncReadingList();
    else if (e.key === READING_KEY) syncContinueReading();
  });

  filterBar.addEventListener("click", (e) => {
    const btn = e.target.closest(".filter-tag");
    if (!btn) return;
    activeFilter = (btn.dataset.filter || "all").trim().toLowerCase();
    syncFilterPills();
    applyFilters(true);
    syncUrl();
  });

  listEl.addEventListener("click", (e) => {
    const bookmark = e.target.closest(".card-save");
    if (bookmark) {
      const card = bookmark.closest(".note-card");
      const index = Array.prototype.indexOf.call(listEl.children, card);
      if (!toggleBookmark(card.dataset.id)) return;
      syncReadingList();
      if (activeFilter === "saved") {
        // Removing a saved card should leave keyboard focus on a useful control.
        const next = listEl.children[index] || listEl.lastElementChild;
        next?.querySelector(".card-save, #clear-filters")?.focus({ preventScroll: true });
      }
      return;
    }
    if (!e.target.closest("#clear-filters")) return;
    activeFilter = "all";
    rawQuery = "";
    searchText = "";
    searchInput.value = "";
    syncSearchClear();
    syncFilterPills();
    applyFilters(true);
    syncUrl();
    searchInput.focus();
  });

  searchInput.addEventListener("input", () => {
    rawQuery = searchInput.value.trim();
    searchText = rawQuery.toLowerCase();
    syncSearchClear();
    if (searchText) loadSearchIndex();
    applyFilters(true);
    syncUrl();
  });

  if (searchClear) {
    searchClear.addEventListener("click", () => {
      rawQuery = "";
      searchText = "";
      searchInput.value = "";
      syncSearchClear();
      applyFilters(true);
      syncUrl();
      searchInput.focus();
    });
  }

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && document.activeElement === searchInput && searchInput.value) {
      searchInput.value = "";
      rawQuery = "";
      searchText = "";
      syncSearchClear();
      applyFilters(true);
      syncUrl();
      searchInput.blur();
    } else if (e.key === "/" && document.activeElement !== searchInput && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) {
      e.preventDefault();
      searchInput.focus();
    }
  });
}

/* ======================================================================
   FALLBACK READER (essays published since the last build)
   ====================================================================== */
function readerMessage(name, text) {
  singleNote.innerHTML =
    `<div class="reader-status">${icon(name)}<p>${esc(text)}</p>` +
    `<p><a href="/notes">Browse all essays</a></p></div>`;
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
  await Promise.all([
    loadScript(LIBS.marked, LIBS.markedCdn),
    loadScript(LIBS.purify, LIBS.purifyCdn),
  ]);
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

  singleNote.innerHTML = articleMarkup({
    id: note.id, title, tags,
    dateLine: bylineDate(note.createdAt, note.updatedAt, mins),
    bodyHtml, headings,
    related: ssr ? relatedNotes(ssr, { id: note.id, tags }) : [],
  });
  $("dark-mode-toggle").insertAdjacentHTML("beforebegin", tocMarkup(headings));
  const canon = document.querySelector('link[rel="canonical"]');
  if (canon) canon.href = `${SITE.url}${ESSAY_PATH}/${encodeURIComponent(slug)}`;
  document.title = `${title} | Sharath Kumar Gunti`;
  const h1 = $("article-title");
  if (h1) h1.focus({ preventScroll: true });
  enhanceArticle($("article-body"));
  syncBookmark();
  const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (target) target.scrollIntoView();
}

async function openReader(id, slug) {
  // The build already made a real page for this essay: go there.
  const hit = ssr && ssr.find((n) => (id && n.id === id) || (slug && n.slug === slug));
  if (hit) { location.replace(`${ESSAY_PATH}/${hit.slug}${location.hash}`); return; }

  gridView.style.display = "none";
  singleNote.style.display = "block";
  progressBox.style.display = "";
  backLink.href = "/notes";
  backText.textContent = "All Notes";
  document.title = "Loading essay | Sharath Kumar Gunti";
  const robots = document.createElement("meta");
  robots.name = "robots";
  robots.content = "noindex"; // the pre-rendered page is the one to index
  document.head.appendChild(robots);
  singleNote.innerHTML = `<div class="reader-status" role="status"><div class="spin"></div><p>Loading essay...</p></div>`;

  try {
    const note = await fetchNote(id, slug);
    if (!note) { document.title = "Essay not found | Sharath Kumar Gunti"; readerMessage("alert", "This essay could not be found."); return; }
    await renderReader(note);
  } catch (err) {
    console.error("Could not load essay:", err);
    readerMessage("alert", "Could not load this essay. Please try again.");
  }
}

/* ---------------- route ---------------- */
const wantId = params.get("id");
const wantSlug = params.get("slug");
if (wantId || wantSlug) openReader(wantId, wantSlug);
else openList();
