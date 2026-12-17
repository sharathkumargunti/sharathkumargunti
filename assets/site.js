// Small DOM helpers shared by the public pages.
import { firebaseConfig, SITE } from "/assets/firebase-config.js";

/* ---------- icons ---------- */
/** Markup for one icon from the inline sprite (see assets/icons.js). */
export function icon(name, className = "") {
  const cls = className ? `ic ${className}` : "ic";
  return `<svg class="${cls}" width="24" height="24" aria-hidden="true" focusable="false"><use href="#i-${name}"></use></svg>`;
}

/* ---------- theme ---------- */
export function initTheme() {
  const btn = document.getElementById("dark-mode-toggle");
  if (!btn) return;
  const root = document.documentElement;
  const meta = document.getElementById("theme-color-meta");
  const palette = document.querySelector("details.palette");
  const colours = palette?.querySelectorAll("button[data-colour]") || [];
  const sync = () => {
    for (const option of colours) {
      option.setAttribute("aria-pressed", String(option.dataset.colour === (root.dataset.colour || "lilac")));
    }
    if (meta) meta.content = getComputedStyle(root).getPropertyValue("--base").trim();
    const dark = root.classList.contains("dark-mode");
    btn.setAttribute("aria-pressed", String(dark));
    btn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
  };
  if (palette) {
    for (const option of colours) option.addEventListener("click", () => {
      root.dataset.colour = option.dataset.colour;
      try { localStorage.setItem("siteColour", root.dataset.colour); } catch { /* private mode */ }
      sync();
    });
    const close = (e) => { if (!palette.contains(e.target)) palette.open = false; };
    document.addEventListener("click", close);
    document.addEventListener("focusin", close);
    palette.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        palette.open = false;
        palette.querySelector("summary").focus();
      }
    });
  }
  sync();
  btn.addEventListener("click", () => {
    const dark = root.classList.toggle("dark-mode");
    try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch { /* private mode */ }
    sync();
  });
}

/* ---------- footer year ---------- */
export function setFooterYear() {
  const now = String(new Date().getFullYear());
  document.querySelectorAll("[data-year]").forEach((el) => { el.textContent = now; });
}

/* ---------- toast ---------- */
const TOAST_ICONS = {
  success: "check-circle",
  error: "x-circle",
  warning: "alert",
  info: "check-circle",
};

export function showToast(message, type = "info", ms = 3000) {
  const box = document.getElementById("toast-container");
  if (!box) return;
  const t = document.createElement("div");
  t.className = `toast ${type}`;
  const text = document.createElement("span");
  text.textContent = message;
  t.insertAdjacentHTML("afterbegin", icon(TOAST_ICONS[type] || TOAST_ICONS.info));
  t.append(text);
  box.appendChild(t);
  setTimeout(() => t.remove(), ms);
}

/* ---------- saved essays (ids in localStorage, shared by every page) ---------- */
export function readSaved() {
  try {
    const v = JSON.parse(localStorage.getItem("savedNotes") || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch { return []; }
}
export function writeSaved(list) {
  try { localStorage.setItem("savedNotes", JSON.stringify(list)); return true; } catch { return false; }
}

/* ---------- lazy script / style loading ---------- */
const loaded = new Map();
export function loadScript(src, fallbackSrc = "") {
  if (!loaded.has(src)) {
    loaded.set(src, new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = resolve;
      s.onerror = () => {
        loaded.delete(src);
        if (fallbackSrc) {
          loadScript(fallbackSrc).then(resolve, reject);
        } else {
          reject(new Error("Could not load " + src));
        }
      };
      document.head.appendChild(s);
    }));
  }
  return loaded.get(src);
}
export function loadStyle(href) {
  if (document.querySelector(`link[href="${href}"]`)) return;
  const l = document.createElement("link");
  l.rel = "stylesheet";
  l.href = href;
  document.head.appendChild(l);
}

/* Vendored during build with CDN fallback for local unbuilt previews */
export const LIBS = {
  marked: "/assets/vendor/marked.min.js",
  markedCdn: "https://cdn.jsdelivr.net/npm/marked@12.0.2/marked.min.js",
  purify: "/assets/vendor/purify.min.js",
  purifyCdn: "https://cdn.jsdelivr.net/npm/dompurify@3.5.0/dist/purify.min.js",
  hljs: "https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/highlight.min.js",
  hljsCss: "https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/tokyo-night-dark.min.css",
};

/* ---------- analytics (public pages only, after the page is idle) ---------- */
export function startAnalytics() {
  if (!SITE.analytics || location.hostname !== new URL(SITE.url).hostname) return;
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
