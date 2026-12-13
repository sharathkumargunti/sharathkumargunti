// Behaviour shared by the generated essay pages and the in-browser reader:
// image lightbox with captions, copy-code buttons, heading section links,
// sticky TOC active-heading tracking, scroll progress, bookmark and share buttons.
import { showToast, readSaved, writeSaved, loadScript, loadStyle, LIBS, LIB_INTEGRITY } from "/assets/site.js";
import { icon } from "/assets/icons.js";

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
  const cap = document.getElementById("lightbox-caption");
  const closeBtn = document.getElementById("lightbox-close");
  if (!box || !big) return;
  lastFocus = document.activeElement;
  big.src = img.currentSrc || img.src;
  big.alt = img.alt || "Enlarged image";
  if (cap) {
    const txt = (img.alt || "").trim();
    cap.textContent = txt;
    cap.hidden = !txt;
  }
  box.classList.add("active");
  box.setAttribute("aria-hidden", "false");
  (closeBtn || box).focus();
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

/* ---------------- TOC active section tracker ---------------- */
let tocObserver = null;
function initTocTracking(body) {
  if (tocObserver) { tocObserver.disconnect(); tocObserver = null; }
  const toc = document.getElementById("toc-card");
  if (!toc || !body) return;

  // Collapse TOC by default on small screens so essay text starts immediately.
  if (window.innerWidth < 768) toc.removeAttribute("open");
  else toc.setAttribute("open", "");

  const links = Array.from(toc.querySelectorAll('a[href^="#"]'));
  if (!links.length || !("IntersectionObserver" in window)) return;

  const byId = new Map(links.map((a) => [decodeURIComponent(a.getAttribute("href").slice(1)), a]));
  const targets = Array.from(body.querySelectorAll("h2[id], h3[id]")).filter((h) => byId.has(h.id));
  if (!targets.length) return;

  const setActive = (id) => {
    links.forEach((a) => a.classList.remove("toc-active"));
    const match = byId.get(id);
    if (match) match.classList.add("toc-active");
  };

  tocObserver = new IntersectionObserver((entries) => {
    const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
    if (visible.length) setActive(visible[0].target.id);
  }, { rootMargin: "-80px 0px -65% 0px", threshold: 0 });

  targets.forEach((el) => tocObserver.observe(el));
}

/* ---------------- article body enhancements ---------------- */
export function enhanceArticle(body) {
  if (!body) return;

  // Heading anchor copy buttons
  body.querySelectorAll("h2[id], h3[id]").forEach((h) => {
    if (h.querySelector(".heading-anchor")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "heading-anchor";
    btn.setAttribute("aria-label", `Copy link to section: ${h.textContent.trim()}`);
    btn.title = "Copy section link";
    btn.innerHTML = icon("hash");
    btn.addEventListener("click", async () => {
      const base = noteInfo().url.split("#")[0];
      const sectionUrl = `${base}#${encodeURIComponent(h.id)}`;
      history.replaceState(null, "", `#${h.id}`);
      const ok = await copyText(sectionUrl);
      showToast(ok ? "Section link copied" : "Could not copy section link", ok ? "info" : "error");
    });
    h.appendChild(btn);
  });

  // Image lightbox triggers
  body.querySelectorAll("img").forEach((img) => {
    img.tabIndex = 0;
    img.setAttribute("role", "button");
    img.setAttribute("aria-label", "Enlarge image" + (img.alt ? ": " + img.alt : ""));
    img.addEventListener("click", () => openLightbox(img));
    img.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openLightbox(img); }
    });
  });

  // Code copy buttons
  body.querySelectorAll("pre").forEach((pre) => {
    if (pre.querySelector(".copy-code-btn")) return;
    const btn = document.createElement("button");
    btn.className = "copy-code-btn";
    btn.type = "button";
    const label = (icoName, text) => { btn.innerHTML = `${icon(icoName)} ${text}`; };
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

  // Only download syntax highlighter when an essay actually contains code blocks.
  if (body.querySelector("pre code")) {
    loadStyle(LIBS.hljsCss, LIB_INTEGRITY.hljsCss);
    loadScript(LIBS.hljs, LIB_INTEGRITY.hljs)
      .then(() => body.querySelectorAll("pre code").forEach((b) => window.hljs && window.hljs.highlightElement(b)))
      .catch(() => { /* plain code blocks are fine */ });
  }

  initTocTracking(body);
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

export function syncBookmark() {
  const btn = document.getElementById("bookmark-btn");
  if (!btn) return;
  const { id } = noteInfo();
  const on = !!id && readSaved().includes(id);
  btn.classList.toggle("bookmarked", on);
  btn.setAttribute("aria-pressed", String(on));
  btn.setAttribute("aria-label", on ? "Remove from saved" : "Save for later");
  btn.title = on ? "Remove from saved" : "Save for later";
  btn.innerHTML = icon(on ? "bookmarkSolid" : "bookmark");
  const nativeBtn = document.getElementById("share-native-btn");
  if (nativeBtn && navigator.share) nativeBtn.hidden = false;
}

function onShareClick(e) {
  const btn = e.target.closest("#bookmark-btn, #copy-link-btn, #share-x-btn, #share-wa-btn, #share-tg-btn, #share-native-btn");
  if (!btn) return;
  const { id, title, url } = noteInfo();
  switch (btn.id) {
    case "bookmark-btn": {
      if (!id) return;
      let list = readSaved();
      if (list.includes(id)) { list = list.filter((x) => x !== id); showToast("Removed from saved notes"); }
      else { list.push(id); showToast("Saved for later"); }
      writeSaved(list);
      syncBookmark();
      break;
    }
    case "copy-link-btn":
      copyText(url).then((ok) => showToast(ok ? "Link copied to clipboard" : "Could not copy the link", ok ? "info" : "error"));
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

/* ---------------- page chrome: progress bar, sticky nav, scroll-to-top, lightbox, cross-tab sync ---------------- */
let started = false;
export function initArticleUi({ progress = true } = {}) {
  if (started) return;
  started = true;
  const bar = document.getElementById("progress-bar");
  const barBox = document.getElementById("progress-container");
  const nav = document.getElementById("main-nav");
  const top = document.getElementById("scroll-top");

  function update() {
    const y = window.scrollY || document.documentElement.scrollTop;
    const h = document.documentElement.scrollHeight - document.documentElement.clientHeight;
    if (bar) bar.style.width = (progress && h > 0 ? Math.min(100, Math.max(0, (y / h) * 100)) : 0) + "%";
    if (nav) nav.classList.toggle("scrolled", y > 50);
    if (top) top.classList.toggle("visible", y > 500);
  }
  if (barBox) barBox.style.display = progress ? "" : "none";
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  update();

  if (top) top.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

  const box = document.getElementById("lightbox");
  const closeBtn = document.getElementById("lightbox-close");
  if (box) {
    box.addEventListener("click", (e) => {
      if (e.target === box) closeLightbox();
    });
  }
  if (closeBtn) closeBtn.addEventListener("click", closeLightbox);
  window.addEventListener("keydown", (e) => { if (e.key === "Escape") closeLightbox(); });
  window.addEventListener("storage", (e) => { if (e.key === "savedNotes") syncBookmark(); });

  document.addEventListener("click", onShareClick);
  return update;
}
