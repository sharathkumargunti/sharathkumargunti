// Entry point for the home page.
import { initTheme, showToast, startAnalytics, readSaved } from "/assets/site.js";
import { getFirebase } from "/assets/firebase.js";
import { latestWidgetMarkup } from "/assets/util.js";
import { icon } from "/assets/icons.js";

initTheme();
startAnalytics();

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

// bfcache fix: returning with the Back button must not show a faded-out page
window.addEventListener("pageshow", () => document.body.classList.remove("fade-out"));

function navigateWithFade(url) {
  if (reducedMotion) { window.location.href = url; return; }
  document.body.classList.add("fade-out");
  setTimeout(() => { window.location.href = url; }, 180);
}

// Smooth fade for internal HTML navigation links
document.addEventListener("click", (e) => {
  const a = e.target.closest("a");
  if (!a) return;
  if (a.target === "_blank" || a.hasAttribute("download") || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
  if (!a.href || a.hostname !== location.hostname) return;
  const u = new URL(a.href);
  if (u.pathname.endsWith(".xml") || u.pathname.endsWith(".json")) return;
  if (u.pathname === location.pathname && u.search === location.search && u.hash) return;
  e.preventDefault();
  navigateWithFade(a.href);
});

/* ---------- build-time data (essay ids, latest essay) ---------- */
let ssrHome = null;
try { ssrHome = JSON.parse(document.getElementById("ssr-home").textContent); } catch { /* not built yet */ }

function syncSavedPill() {
  try {
    const ids = ssrHome && Array.isArray(ssrHome.ids) ? new Set(ssrHome.ids) : null;
    const saved = readSaved().filter((id) => !ids || ids.has(id));
    const pill = document.getElementById("saved-topic-pill");
    const text = document.getElementById("saved-count-text");
    if (!pill || !text) return;
    if (saved.length) {
      text.textContent = `Saved (${saved.length})`;
      pill.hidden = false;
    } else {
      pill.hidden = true;
    }
  } catch { /* ignore */ }
}
syncSavedPill();
window.addEventListener("storage", (e) => { if (e.key === "savedNotes") syncSavedPill(); });

// Latest essay: written into the page by the build. Fallback for local previews.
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
    .catch(() => { /* keep static fallback text */ });
}

/* ---------- contact form (name + message only) ---------- */
const contactForm = document.getElementById("contact-form");
const submitBtn = document.getElementById("submit-btn");
const nameInput = document.getElementById("visitor-name");
const messageInput = document.getElementById("visitor-message");
const honeypotInput = document.getElementById("website-url");
const charCounter = document.getElementById("char-counter");

// Lazy-load Firestore SDK as soon as someone interacts with the form
contactForm.addEventListener("focusin", () => { getFirebase().catch(() => {}); }, { once: true });

nameInput.addEventListener("input", () => nameInput.classList.remove("error"));

messageInput.addEventListener("input", () => {
  messageInput.classList.remove("error");
  const len = messageInput.value.length;
  if (len > 0) { charCounter.hidden = false; charCounter.textContent = `${len} / 2000`; }
  else charCounter.hidden = true;
});

messageInput.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); contactForm.requestSubmit(); }
});

contactForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  // Silent honeypot check
  if (honeypotInput && honeypotInput.value.trim() !== "") {
    showToast("Message sent successfully.", "success");
    contactForm.reset();
    charCounter.hidden = true;
    return;
  }

  const name = nameInput.value.trim();
  const message = messageInput.value.trim();
  let hasError = false;
  nameInput.classList.remove("error");
  messageInput.classList.remove("error");
  if (!name) { nameInput.classList.add("error"); hasError = true; }
  if (!message) { messageInput.classList.add("error"); hasError = true; }
  if (hasError) { showToast("Please fill out the highlighted fields.", "warning"); return; }

  let lastMsgAt = 0;
  try { lastMsgAt = parseInt(localStorage.getItem("lastMsgAt") || "0", 10); } catch { /* ignore */ }
  if (Date.now() - lastMsgAt < 30000) {
    showToast("Please wait a moment before sending another message.", "warning");
    return;
  }

  submitBtn.innerHTML = `${icon("spinner", "ico-spin")} Sending...`;
  submitBtn.disabled = true;

  try {
    const { db, collection, addDoc, serverTimestamp } = await getFirebase();
    await addDoc(collection(db, "messages"), { name, message, timestamp: serverTimestamp() });
    showToast("Message sent successfully.", "success");
    try { localStorage.setItem("lastMsgAt", Date.now().toString()); } catch { /* ignore */ }
    contactForm.reset();
    charCounter.hidden = true;
  } catch (error) {
    console.error("Error adding document:", error);
    showToast("Could not reach the database. Please try again.", "error");
  } finally {
    submitBtn.innerHTML = `${icon("paperPlane")} Send Message`;
    submitBtn.disabled = false;
  }
});
