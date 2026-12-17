// Behaviour shared by the generated essay pages and the in-browser reader:
// image lightbox, copy-code buttons, heading anchors, code highlighting,
// scroll progress, bookmark and share buttons.
import { showToast, readSaved, writeSaved, loadScript, loadStyle, LIBS, icon } from "/assets/site.js";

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

/* ---------------- article body enhancements ---------------- */
export function enhanceArticle(body) {
  if (!body) return;
  setupReader(body);

  body.querySelectorAll("h2[id], h3[id]").forEach((h) => {
    if (h.querySelector(".heading-anchor")) return;
    const anchor = document.createElement("a");
    anchor.className = "heading-anchor";
    anchor.href = `#${h.id}`;
    anchor.setAttribute("aria-label", `Copy link to section: ${h.textContent.trim()}`);
    anchor.title = "Copy section link";
    anchor.textContent = "#";
    anchor.addEventListener("click", (e) => {
      e.preventDefault();
      const base = (document.querySelector('link[rel="canonical"]')?.href || location.href).split("#")[0];
      const full = `${base}#${h.id}`;
      history.replaceState(null, "", `#${h.id}`);
      copyText(full).then((ok) => {
        if (ok) showToast("Section link copied!");
      });
    });
    h.appendChild(anchor);
  });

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

export function syncBookmark() {
  const buttons = document.querySelectorAll("#bookmark-btn, #save-at-top");
  const { id } = noteInfo();
  const on = !!id && readSaved().includes(id);
  for (const btn of buttons) {
    btn.classList.toggle("bookmarked", on);
    btn.setAttribute("aria-pressed", String(on));
    btn.setAttribute("aria-label", on ? "Remove from saved" : "Save for later");
    btn.title = on ? "Remove from saved" : "Save for later";
    btn.innerHTML = icon(on ? "bookmark-solid" : "bookmark");
  }
  const nativeBtn = document.getElementById("share-native-btn");
  if (nativeBtn && navigator.share) nativeBtn.hidden = false;
}

function onShareClick(e) {
  const btn = e.target.closest("#save-at-top, #bookmark-btn, #copy-link-btn, #share-x-btn, #share-wa-btn, #share-tg-btn, #share-native-btn");
  if (!btn) return;
  const { id, title, url } = noteInfo();
  switch (btn.id) {
    case "save-at-top":
    case "bookmark-btn": {
      if (!id) return;
      let list = readSaved();
      const removing = list.includes(id);
      if (removing) list = list.filter((x) => x !== id);
      else list.push(id);
      if (!writeSaved(list)) return showToast("Browser storage is unavailable.", "error");
      showToast(removing ? "Removed from saved notes" : "Saved for later");
      syncBookmark();
      break;
    }
    case "copy-link-btn":
      copyText(url).then((ok) => showToast(ok ? "Link copied to clipboard!" : "Could not copy the link", ok ? "info" : "error"));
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

  let queued = false;
  function paint() {
    queued = false;
    const y = window.scrollY || document.documentElement.scrollTop;
    const vh = window.innerHeight;
    let p = 0;
    if (progress) {
      // Measure the essay itself, not the whole page: 0 when its top sits near the top of the
      // screen, 1 when its last line is about halfway up. Falls back to the page on short content.
      const art = document.querySelector(".note-body");
      const r = art && art.getBoundingClientRect();
      const span = r ? r.height - vh * 0.35 : 0;
      const h = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      p = span > 0 ? (vh * 0.15 - r.top) / span : (h > 0 ? y / h : 0);
      p = Math.min(1, Math.max(0, p));
    }
    updatePosition?.(p);
    if (bar) bar.style.transform = "scaleX(" + p.toFixed(4) + ")";
    if (barBox) barBox.classList.toggle("on", p > 0.004);
    if (nav) nav.classList.toggle("scrolled", y > 50);
    if (top) top.classList.toggle("visible", y > 500);
  }
  function update() { if (!queued) { queued = true; requestAnimationFrame(paint); } }
  if (barBox) barBox.style.display = progress ? "" : "none";
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  paint();

  if (top) top.addEventListener("click", () => window.scrollTo({ top: 0 }));

  const box = document.getElementById("lightbox");
  if (box) box.addEventListener("click", closeLightbox);
  window.addEventListener("keydown", (e) => { if (e.key === "Escape") closeLightbox(); });

  document.addEventListener("click", onShareClick);
  return update;
}

// Remember the block crossing the reading line. The fraction also works when a
// paragraph wraps onto a different number of lines on a narrower screen.
const readingLine = 100;
function captureBlock(body) {
  const blocks = body.children;
  const line = readingLine;
  let lo = 0, hi = blocks.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (blocks[mid].getBoundingClientRect().bottom < line) lo = mid + 1;
    else hi = mid;
  }
  const block = blocks[lo];
  if (!block) return null;
  const rect = block.getBoundingClientRect();
  if (!rect.height || rect.top > innerHeight) return null;
  return {
    index: lo, prefix: block.textContent.trim().slice(0, 48),
    offset: (line - rect.top) / rect.height,
  };
}
function restoreBlock(body, marker) {
  const block = marker && body.children[marker.index];
  if (!block || !Number.isFinite(marker.offset) ||
      block.textContent.trim().slice(0, 48) !== marker.prefix) return null;
  const rect = block.getBoundingClientRect();
  return rect.top + marker.offset * rect.height - readingLine;
}

let updatePosition;
function setupReader(body) {
  const nav = document.querySelector('.nav-tools');
  if (!nav || nav.querySelector('#save-at-top')) return;
  // The inline table of contents is omitted for short pieces. Their headings
  // are still useful in the sticky section menu.
  let toc = document.querySelector('.toc-card ul');
  const headings = body.querySelectorAll('h2[id], h3[id]');
  if (!toc && headings.length) {
    toc = document.createElement('ul');
    for (const h of headings) {
      const link = document.createElement('a');
      link.href = '#' + h.id;
      link.textContent = h.textContent.trim();
      const item = document.createElement('li');
      item.append(link);
      toc.append(item);
    }
  }
  const id = noteInfo().id;
  const key = 'position:' + id;
  const blockKey = 'block:' + id;
  nav.insertAdjacentHTML('afterbegin', `
    ${toc ? `<details class="reader-menu"><summary aria-label="Jump to section" title="Jump to section">${icon('list')}</summary>
      <div class="menu-panel sections"></div></details>` : ''}
    <details class="reader-menu">
      <summary aria-label="Reading preferences" title="Reading preferences">Aa</summary>
      <div class="menu-panel preferences">
        <b>Text size</b>
        <div><button data-step="-1" aria-label="Smaller text">A−</button><output></output><button data-step="1" aria-label="Larger text">A+</button></div>
        <b>Typeface</b>
        <div><button data-face="serif">Serif</button><button data-face="sans">Sans</button></div>
      </div>
    </details>
    <button type="button" id="save-at-top" aria-label="Save for later">${icon('bookmark')}</button>`);
  if (toc) nav.querySelector('.sections').append(toc.cloneNode(true));

  const menus = [...nav.querySelectorAll('details')];
  document.addEventListener('click', e => {
    for (const menu of menus) {
      if (!menu.contains(e.target) || e.target.closest('a')) menu.open = false;
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    for (const menu of menus) {
      if (menu.open) { menu.open = false; menu.querySelector('summary').focus(); }
    }
  });

  const prefs = nav.querySelector('.preferences');
  let step = 0;
  let face = 'serif';
  try {
    const saved = JSON.parse(localStorage.getItem('reading-style'));
    if (Number.isInteger(saved?.step) && Math.abs(saved.step) <= 2) step = saved.step;
    if (saved?.face === 'sans') face = 'sans';
  } catch { /* use the default type */ }
  function paintPreferences() {
    body.style.setProperty('--text-step', String(step));
    body.classList.toggle('sans', face === 'sans');
    prefs.querySelector('output').textContent = (100 + step * 10) + '%';
    prefs.querySelectorAll('[data-face]').forEach(b => b.setAttribute('aria-pressed', b.dataset.face === face));
    prefs.querySelectorAll('[data-step]').forEach(b => b.disabled = Math.abs(step + Number(b.dataset.step)) > 2);
  }
  paintPreferences();
  prefs.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const anchor = document.elementFromPoint(innerWidth / 2, innerHeight / 3);
    const oldY = anchor?.getBoundingClientRect().top;
    if (b.dataset.face) face = b.dataset.face;
    else step += Number(b.dataset.step);
    paintPreferences();
    if (body.contains(anchor)) window.scrollBy({ top: anchor.getBoundingClientRect().top - oldY, behavior: 'instant' });
    try { localStorage.setItem('reading-style', JSON.stringify({ step, face })); } catch { /* private browsing */ }
  });

  // Retain the last meaningful position until the reader chooses to resume
  // or starts reading again. Deep links always take priority.
  let saved = 0;
  let marker;
  try {
    saved = Number(localStorage.getItem(key));
    marker = JSON.parse(localStorage.getItem(blockKey));
  } catch { /* storage unavailable */ }
  if (saved > .015 && saved < .985 && !location.hash) {
    const resumeReading = async () => {
      // Measure after the saved typeface, sticky bar and paragraph have laid out.
      body.getBoundingClientRect();
      await document.fonts.ready;
      await new Promise(resolve => requestAnimationFrame(resolve));
      if (!body.isConnected) return;
      const rect = body.getBoundingClientRect();
      const byProgress = rect.top - innerHeight * .15 + saved * (rect.height - innerHeight * .35);
      const byBlock = restoreBlock(body, marker);
      window.scrollTo({ top: scrollY + (byBlock ?? byProgress), behavior: 'instant' });
      if (byBlock === null) return;
      // Correct late font and image reflow only until the reader interacts.
      const events = new AbortController();
      const stop = () => events.abort();
      for (const event of ['pointerdown', 'touchstart', 'keydown', 'wheel']) {
        window.addEventListener(event, stop, { signal: events.signal, passive: true });
      }
      const align = () => {
        if (events.signal.aborted || !body.isConnected) return;
        const drift = restoreBlock(body, marker);
        if (drift !== null && Math.abs(drift) > 1) {
          window.scrollBy({ top: drift, behavior: 'instant' });
        }
      };
      requestAnimationFrame(align);
      if (typeof ResizeObserver !== 'undefined') {
        const observer = new ResizeObserver(align);
        observer.observe(body);
        events.signal.addEventListener('abort', () => observer.disconnect());
      }
      setTimeout(stop, 700);
    };
    const url = new URL(location.href);
    if (url.searchParams.has('resume')) {
      url.searchParams.delete('resume');
      history.replaceState(null, '', url);
      resumeReading();
    } else {
      const resume = document.createElement('button');
      resume.className = 'btn-inline resume';
      resume.innerHTML = `${icon('bookmark')} Continue reading · ${Math.round(saved * 100)}% ${icon('arrow-right')}`;
      body.before(resume);
      resume.onclick = () => {
        resume.remove();
        resumeReading();
      };
    }
  }
  const links = [...nav.querySelectorAll('.sections a')];
  const sections = links.map(a => document.getElementById(a.hash.slice(1)));
  let timer, pending = null, activeSection = -1;
  function persist() {
    if (pending === null) return;
    try {
      if (pending >= .985) {
        localStorage.removeItem(key);
        localStorage.removeItem(blockKey);
        if (localStorage.getItem('last-read') === id) localStorage.removeItem('last-read');
      } else {
        localStorage.setItem(key, pending.toFixed(5));
        localStorage.setItem('last-read', id);
        const block = captureBlock(body);
        if (block) localStorage.setItem(blockKey, JSON.stringify(block));
        else localStorage.removeItem(blockKey);
      }
    } catch { /* optional local position */ }
    pending = null;
  }
  updatePosition = p => {
    if (links.length) {
      const active = sections.findLastIndex(h => h && h.getBoundingClientRect().top <= Math.max(innerHeight * .25, 110));
      if (active !== activeSection) links.forEach((a,i) => {
        if (i === active) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
      activeSection = active;
    }
    if (p <= .015 || body.offsetHeight < innerHeight * 2) return;
    pending = p;
    clearTimeout(timer);
    timer = setTimeout(persist, 450);
  };
  window.addEventListener('pagehide', persist);
  document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); });
}
