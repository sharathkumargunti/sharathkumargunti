// Entry point for the home page.
import {
  initTheme, showToast, startAnalytics, readSaved, setFooterYear, icon,
  initPageTransitions, initSubscribe, initAppCheck, initServiceWorker,
} from "/assets/site.js";
import { SITE } from "/assets/firebase-config.js";
import { getFirebase } from "/assets/firebase.js";
import { latestRowsMarkup } from "/assets/util.js";

initTheme();
setFooterYear();
startAnalytics();
initPageTransitions();
initServiceWorker();
initSubscribe();

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- build-time data (essay ids, latest essays) ---------- */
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

// The latest list is written into the page by the build. When the page is opened
// straight from disk (or before a first build), fill it from the JSON index.
const list = document.getElementById("latest-list-host");
if (list && !list.querySelector(".latest-row")) {
  fetch("/notes-index.json")
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => {
      if (j && j.notes && j.notes.length) list.innerHTML = latestRowsMarkup(j.notes, 3);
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

// Start loading the database library (and App Check, if configured) as soon as
// someone touches the form.
contactForm.addEventListener("focusin", () => {
  getFirebase().catch(() => {});
  initAppCheck();
}, { once: true });

messageInput.addEventListener("input", () => {
  const len = messageInput.value.length;
  if (len > 0) { charCounter.hidden = false; charCounter.textContent = `${len} / 2000`; }
  else charCounter.hidden = true;
});

messageInput.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); contactForm.requestSubmit(); }
});

/** Only shown when the send fails: a way out that is not "try again later". */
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
  d.innerHTML = `<div class="send-orb"><img src="/profile-264.jpg" alt=""><span class="send-check"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 8.5 3.5 3.5L13 4.5"/></svg></span></div><p class="send-text dots" role="status">Sending</p>`;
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
