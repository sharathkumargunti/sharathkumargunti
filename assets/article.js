// Behaviour shared by the generated essay pages and the in-browser reader:
// image lightbox, copy-code buttons, section navigation, code highlighting,
// scroll progress, bookmark and share buttons.
import { showToast, readSaved, writeSaved, loadScript, loadStyle, LIBS, icon } from "/assets/site.js";
import { readingProgress, trackReading } from "/assets/reading.js";

/** Clipboard write with a fallback for in-app browsers that block the Clipboard API. */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;opacity:0;top:0;left:0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { /* ignore */ }
    ta.remove();
    return ok;
  }
}

/* ---------------- lightbox ---------------- */
let lastFocus = null;
function openLightbox(img) {
  const box = document.getElementById("lightbox");
  const big = document.getElementById("lightbox-img");
  if (!box || !big) return;
  lastFocus = document.activeElement;
  big.src = img.currentSrc || img.src;
  big.alt = img.alt || "Enlarged image";
  box.classList.add("active");
  box.setAttribute("aria-hidden", "false");
  box.focus();
}
function closeLightbox() {
  const box = document.getElementById("lightbox");
  if (!box || !box.classList.contains("active")) return false;
  box.classList.remove("active");
  box.setAttribute("aria-hidden", "true");
  if (lastFocus && lastFocus.focus) lastFocus.focus();
  return true;
}
export { closeLightbox };

/* ---------------- section menu ---------------- */
function initContents() {
  const menu = document.querySelector(".top-nav .toc-menu");
  if (!menu) return;
  const list = menu.querySelector("ul");
  const links = Array.from(list.querySelectorAll("a"));

  menu.addEventListener("toggle", () => {
    if (!menu.open) return;
    let current;
    for (const link of links) {
      link.removeAttribute("aria-current");
      const heading = document.getElementById(link.hash.slice(1));
      if (heading && heading.getBoundingClientRect().top <= Math.max(110, innerHeight * 0.2)) current = link;
    }
    if (current) current.setAttribute("aria-current", "location");
    list.scrollTop = current ? current.offsetTop - list.clientHeight / 3 : 0;
  });

  function dismiss(e) {
    if (menu.open && !menu.contains(e.target)) menu.open = false;
  }
  document.addEventListener("click", dismiss);
  document.addEventListener("focusin", dismiss);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menu.open) {
      menu.open = false;
      menu.querySelector("summary").focus({ preventScroll: true });
    }
  });
  list.addEventListener("click", (e) => {
    if (e.target.closest("a")) menu.open = false;
  });
}

/* ---------------- article body enhancements ---------------- */
function initNotesLink() {
  // Keep a real, shareable link. History.back() could land on an earlier heading.
  if (!document.referrer) return;
  const from = new URL(document.referrer);
  if (from.origin !== location.origin || !/^\/notes(?:\.html)?\/?$/.test(from.pathname)) return;
  const params = from.searchParams;
  if (params.has("id") || params.has("slug")) return;
  if (params.has("tag") || params.has("topic") || params.has("q")) {
    document.getElementById("back-link").href = from.pathname + from.search;
    document.getElementById("back-text").textContent = "Back to results";
  }
}

export function enhanceArticle(body) {
  if (!body) return;
  initNotesLink();
  initContents();

  // Let keyboard focus follow a section link without adding anything to the heading.
  body.querySelectorAll("h2[id], h3[id]").forEach((h) => { h.tabIndex = -1; });
  trackReading(body, noteInfo().id);

  body.querySelectorAll("img").forEach((img) => {
    img.tabIndex = 0;
    img.setAttribute("role", "button");
    img.setAttribute("aria-label", "Enlarge image" + (img.alt ? ": " + img.alt : ""));
    img.addEventListener("click", () => openLightbox(img));
    img.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openLightbox(img); }
    });
  });

  body.querySelectorAll("pre").forEach((pre) => {
    if (pre.querySelector(".copy-code-btn")) return;
    const btn = document.createElement("button");
    btn.className = "copy-code-btn";
    btn.type = "button";
    const label = (name, text) => { btn.innerHTML = `${icon(name)} ${text}`; };
    label("copy", "Copy");
    btn.addEventListener("click", async () => {
      const code = pre.querySelector("code");
      const raw = code
        ? code.innerText
        : Array.from(pre.childNodes).filter((n) => n !== btn).map((n) => n.textContent).join("");
      if (await copyText(raw)) {
        label("check", "Copied");
        setTimeout(() => label("copy", "Copy"), 2000);
      } else {
        showToast("Could not copy. Select the code and copy it manually.", "error");
      }
    });
    pre.appendChild(btn);
  });

  // Only download the highlighter when an essay actually contains code.
  if (body.querySelector("pre code")) {
    loadStyle(LIBS.hljsCss);
    loadScript(LIBS.hljs)
      .then(() => body.querySelectorAll("pre code").forEach((b) => window.hljs && window.hljs.highlightElement(b)))
      .catch(() => { /* plain code blocks are fine */ });
  }
}

/* ---------------- bookmark + share (event delegation: survives re-renders) ---------------- */
function article() { return document.querySelector(".article"); }
function noteInfo() {
  const a = article();
  const canon = document.querySelector('link[rel="canonical"]');
  return {
    id: a ? a.dataset.noteId || "" : "",
    title: a ? a.dataset.title || document.title : document.title,
    url: (canon && canon.href) || location.href,
  };
}

function setBookmark(btn, on, title = "") {
  const action = on ? "Remove from saved" : "Save for later";
  btn.classList.toggle("bookmarked", on);
  btn.setAttribute("aria-pressed", String(on));
  btn.setAttribute("aria-label", title ? `${action} — ${title}` : action);
  btn.title = action;
  btn.innerHTML = icon(on ? "bookmark-solid" : "bookmark");
  btn.hidden = false;
}

export function syncCardBookmarks(root, saved) {
  const ids = new Set(saved);
  for (const btn of root.querySelectorAll(".card-save")) {
    const card = btn.closest(".note-card");
    const on = ids.has(card.dataset.id);
    if (btn.getAttribute("aria-pressed") !== String(on)) {
      setBookmark(btn, on, card.querySelector(".note-link").textContent);
    }
  }
}

export function syncBookmark() {
  const btn = document.getElementById("bookmark-btn");
  if (!btn) return;
  const saved = readSaved();
  setBookmark(btn, saved.includes(noteInfo().id));
  const related = document.getElementById("read-next-grid");
  if (related) syncCardBookmarks(related, saved);
  const nativeBtn = document.getElementById("share-native-btn");
  if (nativeBtn && navigator.share) nativeBtn.hidden = false;
}

export function toggleBookmark(id) {
  if (!id) return false;
  const list = readSaved();
  return writeSaved(list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
}

let copyTimer;
async function copyArticleLink(btn, url) {
  if (!await copyText(url)) {
    showToast("Could not copy the link", "error");
    return;
  }
  clearTimeout(copyTimer);
  btn.innerHTML = icon("check");
  btn.setAttribute("aria-label", "Link copied");
  btn.title = "Link copied";
  btn.classList.add("copied");
  copyTimer = setTimeout(() => {
    btn.innerHTML = icon("link");
    btn.setAttribute("aria-label", "Copy link");
    btn.title = "Copy link";
    btn.classList.remove("copied");
  }, 1800);
}

function onShareClick(e) {
  const card = e.target.closest("#read-next-grid .card-save");
  if (card) {
    if (toggleBookmark(card.closest(".note-card").dataset.id)) syncBookmark();
    return;
  }
  const btn = e.target.closest("#bookmark-btn, #copy-link-btn, #share-x-btn, #share-wa-btn, #share-tg-btn, #share-native-btn");
  if (!btn) return;
  const { id, title, url } = noteInfo();
  switch (btn.id) {
    case "bookmark-btn": {
      if (!toggleBookmark(id)) return;
      syncBookmark();
      showToast(btn.classList.contains("bookmarked") ? "Saved for later" : "Removed from saved notes");
      break;
    }
    case "copy-link-btn":
      copyArticleLink(btn, url);
      break;
    case "share-wa-btn":
      window.open(`https://wa.me/?text=${encodeURIComponent(title + " " + url)}`, "_blank", "noopener");
      break;
    case "share-x-btn":
      window.open(`https://x.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`, "_blank", "noopener");
      break;
    case "share-tg-btn":
      window.open(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`, "_blank", "noopener");
      break;
    case "share-native-btn":
      if (navigator.share) navigator.share({ title, url }).catch(() => { /* user cancelled */ });
      break;
  }
}

/* ---------------- page chrome: progress bar, sticky nav, scroll-to-top, lightbox close ---------------- */
let started = false;
export function initArticleUi({ progress = true } = {}) {
  if (started) return;
  started = true;
  const bar = document.getElementById("progress-bar");
  const barBox = document.getElementById("progress-container");
  const nav = document.getElementById("main-nav");
  const top = document.getElementById("scroll-top");

  let footerVisible = false;
  const footer = document.querySelector(".site-footer");
  if (top && footer && "IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      footerVisible = entry.isIntersecting;
      update();
    }).observe(footer);
  }
  let queued = false;
  function paint() {
    queued = false;
    const y = window.scrollY || document.documentElement.scrollTop;
    const body = progress && document.getElementById("article-body");
    const p = body ? readingProgress(body) : 0;
    if (bar) bar.style.transform = "scaleX(" + p.toFixed(4) + ")";
    if (barBox) barBox.classList.toggle("on", p > 0.004);
    if (nav) nav.classList.toggle("scrolled", y > 50);
    if (top) top.classList.toggle("visible", y > 500 && !footerVisible);
  }
  function update() { if (!queued) { queued = true; requestAnimationFrame(paint); } }
  if (barBox) barBox.style.display = progress ? "" : "none";
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  paint();

  if (top) top.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

  const box = document.getElementById("lightbox");
  if (box) box.addEventListener("click", closeLightbox);
  window.addEventListener("keydown", (e) => { if (e.key === "Escape") closeLightbox(); });

  document.addEventListener("click", onShareClick);
  window.addEventListener("storage", (e) => {
    if (!e.key || e.key === "savedNotes") syncBookmark();
  });
  window.addEventListener("pageshow", (e) => { if (e.persisted) syncBookmark(); });
  return update;
}
