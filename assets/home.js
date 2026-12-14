// Entry point for the home page.
import { initTheme, showToast, startAnalytics, readSaved, setFooterYear, icon } from "/assets/site.js";
import { SITE } from "/assets/firebase-config.js";
import { getFirebase } from "/assets/firebase.js";
import { latestWidgetMarkup } from "/assets/util.js";

initTheme();
setFooterYear();
startAnalytics();

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

// bfcache fix: coming back with the Back button must not show a faded-out page
window.addEventListener("pageshow", () => document.body.classList.remove("fade-out"));

// Cross-document view transitions (Chrome 126+) animate the whole navigation in CSS,
// so the scripted fade is only needed where they are not supported.
const nativeTransitions = typeof document.startViewTransition === "function";

function navigateWithFade(url) {
  if (reducedMotion || nativeTransitions) { window.location.href = url; return; }
  document.body.classList.add("fade-out");
  setTimeout(() => { window.location.href = url; }, 180);
}

// Smooth fade for internal links (delegated so dynamically injected links work too)
document.addEventListener("click", (e) => {
  const a = e.target.closest("a");
  if (!a) return;
  if (a.target === "_blank" || a.hasAttribute("download") || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
  if (!a.href || a.protocol === "mailto:" || a.hostname !== location.hostname) return;
  const u = new URL(a.href);
  if (u.pathname === location.pathname && u.search === location.search && u.hash) return;
  e.preventDefault();
  navigateWithFade(a.href);
});

// Optional contact email icon driven by SITE.contactEmail
if (SITE.contactEmail && SITE.contactEmail.trim()) {
  const icons = document.querySelector(".social-icons");
  if (icons) {
    const a = document.createElement("a");
    a.href = `mailto:${SITE.contactEmail.trim()}`;
    a.setAttribute("aria-label", "Email");
    a.title = "Email";
    a.innerHTML = icon("mail");
    icons.appendChild(a);
  }
}

/* ---------- build-time data (essay ids, latest essay) ---------- */
let ssrHome = null;
try { ssrHome = JSON.parse(document.getElementById("ssr-home").textContent); } catch { /* not built yet */ }

// Saved pill: only count essays that still exist
try {
  const ids = ssrHome && Array.isArray(ssrHome.ids) ? new Set(ssrHome.ids) : null;
  const saved = readSaved().filter((id) => !ids || ids.has(id));
  const pill = document.getElementById("saved-topic-pill");
  const text = document.getElementById("saved-count-text");
  if (saved.length && pill && text) {
    text.textContent = `Saved (${saved.length})`;
    pill.hidden = false;
  }
} catch { /* ignore */ }

// Latest essay: normally written into the page by the build. Fallback for local previews.
try { localStorage.removeItem("cachedLatestEssay"); } catch { /* ignore */ }
const widget = document.getElementById("latest-note-widget");
if (widget && !widget.querySelector(".latest-link")) {
  fetch("/notes-index.json")
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => {
      const n = j && j.notes && j.notes[0];
      if (!n) return;
      widget.classList.add("clickable");
      widget.innerHTML = latestWidgetMarkup(n);
    })
    .catch(() => { /* keep the static text */ });
}

/* ---------- contact form ---------- */
const contactForm = document.getElementById("contact-form");
const submitBtn = document.getElementById("submit-btn");
const nameInput = document.getElementById("visitor-name");
const messageInput = document.getElementById("visitor-message");
const honeypotInput = document.getElementById("website-url");
const charCounter = document.getElementById("char-counter");
const fallbackNote = document.getElementById("contact-fallback");

const SUBMIT_HTML = `${icon("send")} Send message`;

const fields = [
  { input: nameInput, error: document.getElementById("name-error"), empty: (v) => !v },
  { input: messageInput, error: document.getElementById("message-error"), empty: (v) => !v },
];

/** Show or hide one field's inline error, and tell assistive tech about it. */
function setFieldError(field, invalid) {
  field.input.classList.toggle("error", invalid);
  field.input.setAttribute("aria-invalid", String(invalid));
  if (field.error) field.error.hidden = !invalid;
}

for (const field of fields) {
  field.input.addEventListener("input", () => setFieldError(field, false));
}

// Start loading the database library as soon as someone touches the form
contactForm.addEventListener("focusin", () => { getFirebase().catch(() => {}); }, { once: true });

messageInput.addEventListener("input", () => {
  const len = messageInput.value.length;
  if (len > 0) { charCounter.hidden = false; charCounter.textContent = `${len} / 2000`; }
  else charCounter.hidden = true;
});

messageInput.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); contactForm.requestSubmit(); }
});

/** Only shown when SITE.contactEmail is filled in: a way out if the database is down. */
function showFallback() {
  if (!fallbackNote) return;
  const email = (SITE.contactEmail || "").trim();
  if (email) {
    fallbackNote.innerHTML = `Not working? Email me at <a href="mailto:${email}">${email}</a>.`;
  } else {
    fallbackNote.textContent = "Not working? Please try again in a little while.";
  }
  fallbackNote.hidden = false;
}

/** Popup shown while a message sends. Tap or Esc closes it. */
function sendingPopup() {
  const d = document.createElement("dialog");
  d.className = "send-pop";
  d.innerHTML = `<div class="send-orb"><img src="/profile_photo.jpg" alt=""><span class="send-check"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 8.5 3.5 3.5L13 4.5"/></svg></span></div><p class="send-text dots" role="status">Sending</p>`;
  d.addEventListener("click", () => d.close());
  d.addEventListener("close", () => d.remove());
  document.body.appendChild(d);
  if (d.showModal) d.showModal();
  return d;
}

contactForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  // Silent honeypot check
  if (honeypotInput && honeypotInput.value.trim() !== "") {
    showToast("Message sent successfully!", "success");
    contactForm.reset();
    charCounter.hidden = true;
    return;
  }

  const name = nameInput.value.trim();
  const message = messageInput.value.trim();
  let firstInvalid = null;
  for (const field of fields) {
    const invalid = field.empty(field.input.value.trim());
    setFieldError(field, invalid);
    if (invalid && !reducedMotion && field.input.animate) {
      field.input.animate([0, -5, 5, -5, 5, 0].map((x) => ({ transform: `translateX(${x}px)` })), 400);
    }
    if (invalid && !firstInvalid) firstInvalid = field.input;
  }
  if (firstInvalid) {
    showToast("Please fill out the highlighted fields.", "warning");
    firstInvalid.focus();
    return;
  }

  let lastMsgAt = 0;
  try { lastMsgAt = parseInt(localStorage.getItem("lastMsgAt") || "0", 10); } catch { /* ignore */ }
  if (Date.now() - lastMsgAt < 30000) {
    showToast("Please wait a moment before sending another message.", "warning");
    return;
  }

  const popup = sendingPopup();
  submitBtn.innerHTML = `${icon("loader", "ic-spin")} Sending...`;
  submitBtn.disabled = true;
  if (fallbackNote) fallbackNote.hidden = true;

  try {
    const { db, collection, addDoc, serverTimestamp } = await getFirebase();
    await addDoc(collection(db, "messages"), { name, message, timestamp: serverTimestamp() });
    if (popup.open) {
      popup.classList.add("done");
      const text = popup.querySelector(".send-text");
      text.classList.remove("dots");
      text.textContent = "Message sent";
      setTimeout(() => popup.close(), 1500);
    } else {
      popup.remove();
      showToast("Message sent successfully!", "success");
    }
    try { localStorage.setItem("lastMsgAt", Date.now().toString()); } catch { /* ignore */ }
    contactForm.reset();
    charCounter.hidden = true;
  } catch (error) {
    console.error("Error adding document:", error);
    popup.remove();
    showToast("Could not send that message. Please try again.", "error");
    showFallback();
  } finally {
    submitBtn.innerHTML = SUBMIT_HTML;
    submitBtn.disabled = false;
  }
});
