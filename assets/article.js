// Behaviour shared by the generated essay pages and the in-browser reader:
// image lightbox, copy-code buttons, code highlighting, heading links, scroll progress,
// contents scroll-spy, reading settings (text size, print), bookmark and share buttons.
import { showToast, readSaved, writeSaved, loadScript, loadStyle, LIBS, copyText } from "/assets/site.js";
import { icon } from "/assets/icons.js";

export { copyText };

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

/* ---------------- article body enhancements ---------------- */
export function enhanceArticle(body) {
  if (!body) return;

  body.querySelectorAll("img").forEach((img) => {
    img.tabIndex = 0;
    img.setAttribute("role", "button");
    img.setAttribute("aria-label", "Enlarge image" + (img.alt ? ": " + img.alt : ""));
    img.addEventListener("click", () => openLightbox(img));
    img.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openLightbox(img); }
    });
  });

  // A small link beside each heading that copies a direct address to that section
  body.querySelectorAll("h2[id], h3[id], h4[id]").forEach((h) => {
    if (h.querySelector(".anchor")) return;
    const a = document.createElement("a");
    a.className = "anchor";
    a.href = `#${h.id}`;
    a.textContent = "#";
    a.setAttribute("aria-label", "Link to this section");
    a.addEventListener("click", () => {
      const base = (document.querySelector('link[rel="canonical"]') || {}).href || location.href.split("#")[0];
      copyText(`${base.split("#")[0]}#${h.id}`).then((ok) => { if (ok) showToast("Section link copied"); });
    });
    h.append(a);
  });

  body.querySelectorAll("pre").forEach((pre) => {
    if (pre.querySelector(".copy-code-btn")) return;
    const btn = document.createElement("button");
    btn.className = "copy-code-btn";
    btn.type = "button";
    const label = (ico, text) => { btn.innerHTML = `${icon(ico)} ${text}`; };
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

export function syncBookmark() {
  const btn = document.getElementById("bookmark-btn");
  if (!btn) return;
  const { id } = noteInfo();
  const on = !!id && readSaved().includes(id);
  btn.classList.toggle("bookmarked", on);
  btn.setAttribute("aria-pressed", String(on));
  btn.setAttribute("aria-label", on ? "Remove from saved" : "Save for later");
  btn.title = on ? "Remove from saved" : "Save for later";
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
      else { list.push(id); showToast("Saved for later", "success"); }
      writeSaved(list);
      syncBookmark();
      break;
    }
    case "copy-link-btn":
      copyText(url).then((ok) => showToast(ok ? "Link copied" : "Could not copy the link", ok ? "success" : "error"));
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

/* ---------------- reading settings: text size + print ---------------- */
const SIZE_STEPS = [0.9, 1, 1.12, 1.25, 1.4];
const DEFAULT_STEP = 1;

function readStep() {
  try {
    const v = parseInt(localStorage.getItem("readerStep"), 10);
    return Number.isInteger(v) && v >= 0 && v < SIZE_STEPS.length ? v : DEFAULT_STEP;
  } catch { return DEFAULT_STEP; }
}

function initReaderMenu() {
  const btn = document.getElementById("text-size-btn");
  const menu = document.getElementById("reader-menu");
  if (!btn || !menu || btn.dataset.ready) return;
  btn.dataset.ready = "1";
  const down = document.getElementById("size-down");
  const up = document.getElementById("size-up");
  const value = document.getElementById("size-value");
  const print = document.getElementById("print-btn");
  let step = readStep();

  const apply = () => {
    document.documentElement.style.setProperty("--read-scale", String(SIZE_STEPS[step]));
    value.textContent = `${Math.round(SIZE_STEPS[step] * 100)}%`;
    down.disabled = step === 0;
    up.disabled = step === SIZE_STEPS.length - 1;
    try { localStorage.setItem("readerStep", String(step)); } catch { /* private mode */ }
  };
  apply();

  const setOpen = (open, { restoreFocus = true } = {}) => {
    menu.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    if (open) (up.disabled ? down : up).focus();
    else if (restoreFocus) btn.focus();
  };
  btn.addEventListener("click", () => setOpen(menu.hidden));
  down.addEventListener("click", () => { if (step > 0) { step -= 1; apply(); } });
  up.addEventListener("click", () => { if (step < SIZE_STEPS.length - 1) { step += 1; apply(); } });
  print.addEventListener("click", () => { setOpen(false, { restoreFocus: false }); setTimeout(() => window.print(), 60); });
  document.addEventListener("click", (e) => {
    if (!menu.hidden && !menu.contains(e.target) && !btn.contains(e.target)) setOpen(false, { restoreFocus: false });
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !menu.hidden) { e.preventDefault(); setOpen(false); }
  });
}

/* ---------------- contents list: collapsible on phones, scroll-spy everywhere ---------------- */
function initToc() {
  const toc = document.getElementById("toc");
  if (!toc || toc.dataset.ready) return;
  toc.dataset.ready = "1";
  const details = toc.querySelector("details");
  const wide = matchMedia("(min-width: 1100px)");
  const fit = () => { details.open = wide.matches; };
  fit();
  wide.addEventListener("change", fit);
  details.addEventListener("toggle", () => { if (wide.matches && !details.open) details.open = true; });

  const links = [...toc.querySelectorAll("a[href^='#']")];
  const targets = links
    .map((a) => document.getElementById(decodeURIComponent(a.getAttribute("href").slice(1))))
    .map((el, i) => (el ? { el, link: links[i] } : null))
    .filter(Boolean);
  if (!targets.length) return;

  let ticking = false;
  const spy = () => {
    ticking = false;
    const line = window.innerHeight * 0.28;
    let current = null;
    for (const t of targets) {
      if (t.el.getBoundingClientRect().top <= line) current = t; else break;
    }
    links.forEach((a) => a.removeAttribute("aria-current"));
    if (current) current.link.setAttribute("aria-current", "location");
  };
  window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(spy); } }, { passive: true });
  window.addEventListener("hashchange", spy);
  spy();
}

/* ---------------- page chrome: progress bar, scroll-to-top, lightbox close ---------------- */
let started = false;
export function initArticleUi({ progress = true } = {}) {
  if (started) return;
  started = true;
  const bar = document.getElementById("progress-bar");
  const barBox = document.getElementById("progress-container");
  const top = document.getElementById("scroll-top");

  function update() {
    const y = window.scrollY || document.documentElement.scrollTop;
    const h = document.documentElement.scrollHeight - document.documentElement.clientHeight;
    if (bar) bar.style.width = (progress && h > 0 ? Math.min(100, Math.max(0, (y / h) * 100)) : 0) + "%";
    if (top) top.classList.toggle("visible", y > 500);
  }
  if (barBox) barBox.style.display = progress ? "" : "none";
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  update();

  if (top) top.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

  const box = document.getElementById("lightbox");
  if (box) box.addEventListener("click", closeLightbox);
  window.addEventListener("keydown", (e) => { if (e.key === "Escape") closeLightbox(); });

  document.addEventListener("click", onShareClick);
  return update;
}

/* ---------------- the essay title appears in the top bar once the page title has scrolled away ---------------- */
function initHeaderTitle() {
  const ht = document.getElementById("header-title");
  const h1 = document.getElementById("article-title");
  if (!ht || !h1 || ht.dataset.ready) return;
  ht.dataset.ready = "1";
  ht.textContent = h1.textContent;
  new IntersectionObserver(([e]) => {
    ht.classList.toggle("show", !e.isIntersecting && e.boundingClientRect.top < 0);
  }, { rootMargin: "-76px 0px 0px 0px" }).observe(h1);
}

/* ---------------- select text to copy a quote, or a link that highlights that passage ---------------- */
function fragmentFor(text) {
  const enc = (t) => encodeURIComponent(t).replace(/-/g, "%2D");
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= 90) return enc(clean);
  const words = clean.split(" ");
  return `${enc(words.slice(0, 5).join(" "))},${enc(words.slice(-5).join(" "))}`;
}

function initQuoteShare() {
  const body = document.getElementById("article-body");
  if (!body || body.dataset.quote || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  body.dataset.quote = "1";
  const pop = document.createElement("div");
  pop.className = "quote-pop";
  pop.hidden = true;
  pop.setAttribute("role", "toolbar");
  pop.setAttribute("aria-label", "Selected text");
  pop.innerHTML =
    `<button type="button" data-q="copy">${icon("copy")} Copy quote</button>` +
    `<button type="button" data-q="link">${icon("link")} Link to this passage</button>` +
    `<button type="button" data-q="x" aria-label="Share the quote on X" title="Share on X">${icon("x-twitter")}</button>`;
  document.body.appendChild(pop);

  let current = "", timer = 0;
  const hide = () => { pop.hidden = true; current = ""; };
  const update = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return hide();
    const range = sel.getRangeAt(0);
    if (!body.contains(range.commonAncestorContainer)) return hide();
    const text = sel.toString().replace(/\s+/g, " ").trim();
    if (text.length < 12 || text.length > 1500) return hide();
    current = text;
    const rect = range.getBoundingClientRect();
    pop.hidden = false;
    const w = pop.offsetWidth, h = pop.offsetHeight;
    const left = Math.max(8, Math.min(rect.left + rect.width / 2 - w / 2, window.innerWidth - w - 8));
    const above = rect.top - h - 12;
    const top = above > 84 ? above : rect.bottom + 12; // below the selection when the top bar is in the way
    pop.style.left = `${Math.round(left + window.scrollX)}px`;
    pop.style.top = `${Math.round(top + window.scrollY)}px`;
  };
  document.addEventListener("selectionchange", () => { clearTimeout(timer); timer = setTimeout(update, 140); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") hide(); });
  pop.addEventListener("mousedown", (e) => e.preventDefault());
  pop.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-q]");
    if (!b || !current) return;
    const { title, url } = noteInfo();
    const base = url.split("#")[0];
    const link = `${base}#:~:text=${fragmentFor(current)}`;
    if (b.dataset.q === "copy") {
      const ok = await copyText(`\u201c${current}\u201d\n${title}\n${base}`);
      showToast(ok ? "Quote copied" : "Could not copy", ok ? "success" : "error");
    } else if (b.dataset.q === "link") {
      const ok = await copyText(link);
      showToast(ok ? "Link to this passage copied" : "Could not copy", ok ? "success" : "error");
    } else {
      const quote = current.length > 200 ? `${current.slice(0, 197)}...` : current;
      window.open(`https://x.com/intent/tweet?text=${encodeURIComponent(`\u201c${quote}\u201d`)}&url=${encodeURIComponent(link)}`, "_blank", "noopener");
    }
    hide();
  });
}

/** Call once an article is in the page (static essay page, or after the reader renders one). */
export function initArticleExtras() {
  initReaderMenu();
  initToc();
  initHeaderTitle();
  initQuoteShare();
}
