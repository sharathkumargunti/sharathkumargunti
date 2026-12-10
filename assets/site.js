// Small DOM helpers shared by the public pages.
import { firebaseConfig, SITE } from "/assets/firebase-config.js";
import { icon } from "/assets/icons.js";

const THEME_COLORS = { light: "#FCE5CD", dark: "#111113" };

/* ---------- theme (with a circular reveal from the button where the browser supports it) ---------- */
export function initTheme() {
  const root = document.documentElement;
  const meta = document.getElementById("theme-color-meta");
  const btn = document.getElementById("dark-mode-toggle");
  const sync = () => {
    const dark = root.classList.contains("dark-mode");
    if (btn) btn.setAttribute("aria-pressed", String(dark));
    if (meta) meta.setAttribute("content", dark ? THEME_COLORS.dark : THEME_COLORS.light);
  };
  const apply = (dark) => {
    root.classList.toggle("dark-mode", dark);
    try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch { /* private mode */ }
    sync();
  };
  sync();
  if (btn) {
    btn.addEventListener("click", () => {
      const dark = !root.classList.contains("dark-mode");
      const animate = typeof document.startViewTransition === "function" && !matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!animate) return apply(dark);
      const r = btn.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      try {
        root.classList.add("theme-switching");
        const t = document.startViewTransition(() => apply(dark));
        t.ready.then(() => {
          root.animate(
            { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
            { duration: 650, easing: "cubic-bezier(0.22, 0.8, 0.24, 1)", pseudoElement: "::view-transition-new(root)" }
          );
        }).catch(() => {});
        t.finished.finally(() => root.classList.remove("theme-switching"));
      } catch {
        root.classList.remove("theme-switching");
        apply(dark);
      }
    });
  }
  // Follow the system setting until the visitor makes their own choice
  try {
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (e) => {
      if (localStorage.getItem("theme")) return;
      root.classList.toggle("dark-mode", e.matches);
      sync();
    });
  } catch { /* old browsers */ }
}

/* ---------- cards glow where the cursor is (fine pointers only) ---------- */
export function initSpotlight() {
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let raf = 0, last = null;
  document.addEventListener("pointermove", (e) => {
    const el = e.target.closest && e.target.closest(".card, .note-card, .pager a");
    if (!el) return;
    last = { el, x: e.clientX, y: e.clientY };
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const r = last.el.getBoundingClientRect();
      last.el.style.setProperty("--mx", `${(last.x - r.left).toFixed(0)}px`);
      last.el.style.setProperty("--my", `${(last.y - r.top).toFixed(0)}px`);
    });
  }, { passive: true });
}

/* ---------- search palette: the module loads only when someone opens it ---------- */
export function initPalette() {
  const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || "");
  document.querySelectorAll("[data-kbd]").forEach((k) => { k.textContent = mac ? "\u2318 K" : "Ctrl K"; });
  let mod = null;
  const open = async () => {
    try {
      mod = mod || (await import("/assets/palette.js"));
      mod.openPalette();
    } catch { /* offline: nothing to open */ }
  };
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-open-palette]")) { e.preventDefault(); open(); }
  });
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "k") { e.preventDefault(); open(); }
  });
  // warm the module up when the browser is idle so the first open is instant
  if ("requestIdleCallback" in window) requestIdleCallback(() => { import("/assets/palette.js").then((m) => { mod = mod || m; }).catch(() => {}); }, { timeout: 6000 });
}

/* ---------- header: glass background once the page scrolls ---------- */
export function initHeader() {
  const header = document.getElementById("main-nav");
  if (!header) return;
  let ticking = false;
  const update = () => {
    ticking = false;
    header.classList.toggle("scrolled", window.scrollY > 8);
  };
  update();
  window.addEventListener("scroll", () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) document.documentElement.classList.add("smooth");
}

/** Keeps the footer year current without waiting for the next build. */
export function setYear() {
  const y = String(new Date().getFullYear());
  document.querySelectorAll(".year").forEach((el) => { el.textContent = y; });
}

/* ---------- toast ---------- */
const TOAST_ICONS = {
  success: "check-circle",
  error: "x-circle",
  warning: "alert",
  info: "info",
};

export function showToast(message, type = "info", ms = 3200) {
  const box = document.getElementById("toast-container");
  if (!box) return;
  const t = document.createElement("div");
  t.className = `toast ${type}`;
  t.insertAdjacentHTML("afterbegin", icon(TOAST_ICONS[type] || TOAST_ICONS.info));
  const text = document.createElement("span");
  text.textContent = message;
  t.append(text);
  box.appendChild(t);
  setTimeout(() => t.remove(), ms);
}

/* ---------- clipboard (with a fallback for older / embedded browsers) ---------- */
export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* fall through */ }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;top:-1000px;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch { return false; }
}

/* ---------- saved essays (ids in localStorage, shared by every page) ---------- */
export function readSaved() {
  try {
    const v = JSON.parse(localStorage.getItem("savedNotes") || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch { return []; }
}
export function writeSaved(list) {
  try { localStorage.setItem("savedNotes", JSON.stringify(list)); } catch { /* ignore */ }
}

/* ---------- lazy script / style loading ---------- */
const loaded = new Map();
export function loadScript(src, integrity = "") {
  if (!loaded.has(src)) {
    loaded.set(src, new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      if (integrity) { s.integrity = integrity; s.crossOrigin = "anonymous"; }
      s.onload = resolve;
      s.onerror = () => { loaded.delete(src); reject(new Error("Could not load " + src)); };
      document.head.appendChild(s);
    }));
  }
  return loaded.get(src);
}
export function loadStyle(href, integrity = "") {
  if (document.querySelector(`link[href="${href}"]`)) return;
  const l = document.createElement("link");
  l.rel = "stylesheet";
  l.href = href;
  if (integrity) { l.integrity = integrity; l.crossOrigin = "anonymous"; }
  document.head.appendChild(l);
}

/* Pinned third-party libraries (only fetched where needed) */
export const LIBS = {
  marked: "https://cdn.jsdelivr.net/npm/marked@12.0.2/marked.min.js",
  purify: "https://cdn.jsdelivr.net/npm/dompurify@3.5.0/dist/purify.min.js",
  hljs: "https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/highlight.min.js",
  hljsCss: "https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/tokyo-night-dark.min.css",
};

/* ---------- analytics (public pages only, after the page is idle) ---------- */
export function startAnalytics() {
  if (!SITE.analytics) return;
  const dnt = navigator.doNotTrack === "1" || window.doNotTrack === "1" || navigator.globalPrivacyControl === true;
  if (dnt) return;
  const run = async () => {
    try {
      const base = `https://www.gstatic.com/firebasejs/${SITE.firebaseVersion}`;
      const appMod = await import(`${base}/firebase-app.js`);
      const an = await import(`${base}/firebase-analytics.js`);
      if (!(await an.isSupported())) return;
      const app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(firebaseConfig);
      an.getAnalytics(app);
    } catch { /* analytics must never break the page */ }
  };
  if ("requestIdleCallback" in window) requestIdleCallback(run, { timeout: 5000 });
  else setTimeout(run, 3000);
}
