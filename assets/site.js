// Small DOM helpers shared by every public page: theme, footer, toasts, saved
// essays, page transitions, the subscribe form and analytics.
import { firebaseConfig, SITE } from "/assets/firebase-config.js";

/* ---------- icons ---------- */
/** Markup for one icon from the inline sprite (see assets/icons.js). */
export function icon(name, className = "") {
  const cls = className ? `ic ${className}` : "ic";
  return `<svg class="${cls}" width="24" height="24" aria-hidden="true" focusable="false"><use href="#i-${name}"></use></svg>`;
}

/* ---------- theme ---------- */
const DARK_BG = "#121212";
const LIGHT_BG = "#FCE5CD";

function paintThemeMeta() {
  const dark = document.documentElement.classList.contains("dark-mode");
  const meta = document.getElementById("theme-color-meta");
  if (meta) meta.setAttribute("content", dark ? DARK_BG : LIGHT_BG);
}

export function initTheme() {
  const btn = document.getElementById("dark-mode-toggle");
  const root = document.documentElement;

  const sync = () => {
    if (!btn) return;
    const dark = root.classList.contains("dark-mode");
    btn.setAttribute("aria-pressed", String(dark));
    // Name the action, not the current state: screen readers announce this label.
    btn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
  };

  paintThemeMeta();

  if (btn) {
    sync();
    btn.addEventListener("click", () => {
      const dark = root.classList.toggle("dark-mode");
      try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch { /* private mode */ }
      paintThemeMeta();
      sync();
    });
  }

  // Follow the system setting when the reader has never chosen, and follow a
  // choice made in another tab. Both used to need a reload.
  const mq = matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", (e) => {
    let stored = null;
    try { stored = localStorage.getItem("theme"); } catch { /* ignore */ }
    if (stored) return;
    root.classList.toggle("dark-mode", e.matches);
    paintThemeMeta();
    sync();
  });

  addEventListener("storage", (e) => {
    if (e.key !== "theme") return;
    root.classList.toggle("dark-mode", e.newValue === "dark");
    paintThemeMeta();
    sync();
  });
}

/* ---------- footer ---------- */
export function setFooterYear() {
  const now = String(new Date().getFullYear());
  document.querySelectorAll("[data-year]").forEach((el) => { el.textContent = now; });
}

/* ---------- toast ---------- */
const TOAST_ICONS = { success: "check-circle", error: "x-circle", warning: "alert", info: "check-circle" };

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
  try { localStorage.setItem("savedNotes", JSON.stringify(list)); } catch { /* ignore */ }
}

/* ---------- page transitions ---------------------------------------------
   Cross-document view transitions handle this natively in Chrome 126+; the
   scripted fade is the fallback for every other browser. */
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const nativeTransitions = () => typeof document.startViewTransition === "function";

export function initPageTransitions() {
  addEventListener("pageshow", () => document.body.classList.remove("fade-out"));

  document.addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (!a) return;
    if (a.target === "_blank" || a.hasAttribute("download")) return;
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button) return;
    if (!a.href || a.protocol === "mailto:" || a.protocol === "tel:") return;
    if (a.hostname !== location.hostname) return;
    const u = new URL(a.href);
    if (u.pathname === location.pathname && u.search === location.search && u.hash) return;
    if (reducedMotion() || nativeTransitions()) return;
    e.preventDefault();
    document.body.classList.add("fade-out");
    setTimeout(() => { window.location.href = a.href; }, 180);
  });
}

/* ---------- offline shell ---------- */
export function initServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  if (location.protocol !== "https:" && location.hostname !== "localhost" && location.hostname !== "127.0.0.1") return;
  addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => { /* offline support is a bonus, never a requirement */ });
  });
}

/* ---------- lazy script / style loading (admin panel only) ---------- */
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

/* Pinned third-party libraries, served from this site instead of three CDNs. */
export const LIBS = {
  marked: "/assets/vendor/marked.min.js",
  purify: "/assets/vendor/purify.min.js",
  hljs: "/assets/vendor/highlight.min.js",
  hljsCss: "/assets/vendor/tokyo-night-dark.min.css",
};

/* ---------- analytics and App Check -------------------------------------- */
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

/**
 * App Check, only when a site key is configured. It makes scripted spam against
 * the contact form expensive without any server code of your own.
 */
export async function initAppCheck() {
  const key = (SITE.appCheckSiteKey || "").trim();
  if (!key) return null;
  try {
    const base = `https://www.gstatic.com/firebasejs/${SITE.firebaseVersion}`;
    const [appMod, checkMod] = await Promise.all([
      import(`${base}/firebase-app.js`),
      import(`${base}/firebase-app-check.js`),
    ]);
    const app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(firebaseConfig);
    return checkMod.initializeAppCheck(app, {
      provider: new checkMod.ReCaptchaEnterpriseProvider(key),
      isTokenAutoRefreshEnabled: true,
    });
  } catch {
    return null;   // never block the page on it
  }
}

/* ---------- subscribe -----------------------------------------------------
   Renders the newsletter box only when an endpoint is configured, and posts to
   it the way Buttondown and Mailchimp embed forms expect. */
export function initSubscribe() {
  const endpoint = (SITE.subscribeEndpoint || "").trim();
  const forms = document.querySelectorAll("[data-subscribe]");
  if (!forms.length) return;

  forms.forEach((form) => {
    const box = form.closest(".subscribe");
    if (!endpoint) { if (box) box.hidden = true; return; }
    form.action = endpoint;
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = form.querySelector('input[type="email"]');
      const btn = form.querySelector("button");
      if (!email || !email.value.trim() || !email.checkValidity()) {
        showToast("That email does not look right.", "warning");
        email && email.focus();
        return;
      }
      const label = btn ? btn.textContent : "";
      if (btn) { btn.disabled = true; btn.textContent = "Adding you…"; }
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ email: email.value.trim(), embed: "1" }),
        });
        if (!res.ok) throw new Error(String(res.status));
        form.reset();
        showToast("You're on the list. Check your inbox to confirm.", "success", 5000);
      } catch {
        showToast("Could not add you just now. Please try again later.", "error");
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = label; }
      }
    });
  });
}
