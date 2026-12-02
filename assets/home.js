// Entry point for the home page.
import { initTheme, initHeader, setYear, showToast, startAnalytics, readSaved } from "/assets/site.js";
import { SITE } from "/assets/firebase-config.js";
import { getFirebase } from "/assets/firebase.js";
import { homeWritingMarkup, topicsMarkup } from "/assets/util.js";
import { icon } from "/assets/icons.js";

initTheme();
initHeader();
setYear();
startAnalytics();

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- the contour map follows the pointer a little (desktop only) ---------- */
const field = document.querySelector(".field");
if (field && !reducedMotion && matchMedia("(hover: hover) and (pointer: fine)").matches) {
  let raf = 0;
  window.addEventListener("pointermove", (e) => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const x = e.clientX / innerWidth - 0.5;
      const y = e.clientY / innerHeight - 0.5;
      field.style.transform = `translate3d(${(-x * 22).toFixed(1)}px, ${(-y * 16).toFixed(1)}px, 0)`;
    });
  }, { passive: true });
}

/* ---------- optional contact email icon driven by SITE.contactEmail ---------- */
if (SITE.contactEmail && SITE.contactEmail.trim()) {
  const row = document.getElementById("social-row");
  if (row) {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.className = "social-link";
    a.href = `mailto:${SITE.contactEmail.trim()}`;
    a.setAttribute("aria-label", "Email");
    a.title = "Email";
    a.innerHTML = icon("mail");
    li.append(a);
    row.append(li);
  }
}

/* ---------- build-time data (essay ids) ---------- */
let ssrHome = null;
try { ssrHome = JSON.parse(document.getElementById("ssr-home").textContent); } catch { /* not built yet */ }

function showSavedPill() {
  try {
    const ids = ssrHome && Array.isArray(ssrHome.ids) ? new Set(ssrHome.ids) : null;
    const saved = readSaved().filter((id) => !ids || ids.has(id));
    const item = document.getElementById("saved-topic-item");
    const text = document.getElementById("saved-count-text");
    if (saved.length && item && text) {
      text.textContent = `Saved (${saved.length})`;
      item.hidden = false;
    }
  } catch { /* ignore */ }
}
showSavedPill();

/* ---------- notes block: normally written into the page by the build; fallback for local previews ---------- */
try { localStorage.removeItem("cachedLatestEssay"); } catch { /* ignore */ }
const writing = document.getElementById("writing-content");
if (writing && !writing.querySelector(".latest-link")) {
  fetch("/notes-index.json")
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => {
      const list = j && Array.isArray(j.notes) ? j.notes : [];
      if (!list.length) return;
      writing.innerHTML = homeWritingMarkup(list);
      const topics = document.getElementById("topic-list");
      if (topics) { topics.outerHTML = topicsMarkup(list); showSavedPill(); }
      const all = document.getElementById("all-notes-link");
      if (all) all.textContent = `All ${list.length} ${list.length === 1 ? "essay" : "essays"}`;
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
const done = document.getElementById("hello-done");
const again = document.getElementById("send-another");

const SEND_LABEL = `${icon("send")} Send message`;

function showDone() {
  contactForm.hidden = true;
  done.hidden = false;
  done.querySelector("h3").focus();
}

// Start loading the database library as soon as someone touches the form
contactForm.addEventListener("focusin", () => { getFirebase().catch(() => {}); }, { once: true });

nameInput.addEventListener("input", () => nameInput.classList.remove("error"));

messageInput.addEventListener("input", () => {
  messageInput.classList.remove("error");
  const len = messageInput.value.length;
  charCounter.textContent = len > 0 ? `${len} / 2000` : "";
});

messageInput.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); contactForm.requestSubmit(); }
});

again.addEventListener("click", () => {
  done.hidden = true;
  contactForm.hidden = false;
  nameInput.focus();
});

contactForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  // Silent honeypot check: bots see a success screen and nothing is saved
  if (honeypotInput && honeypotInput.value.trim() !== "") {
    contactForm.reset();
    charCounter.textContent = "";
    showDone();
    return;
  }

  const name = nameInput.value.trim();
  const message = messageInput.value.trim();
  let hasError = false;
  nameInput.classList.remove("error");
  messageInput.classList.remove("error");
  if (!name) { nameInput.classList.add("error"); hasError = true; }
  if (!message) { messageInput.classList.add("error"); hasError = true; }
  if (hasError) {
    showToast("Please fill out the highlighted fields.", "warning");
    (name ? messageInput : nameInput).focus();
    return;
  }

  let lastMsgAt = 0;
  try { lastMsgAt = parseInt(localStorage.getItem("lastMsgAt") || "0", 10); } catch { /* ignore */ }
  if (Date.now() - lastMsgAt < 30000) {
    showToast("Please wait a moment before sending another message.", "warning");
    return;
  }

  submitBtn.textContent = "Sending...";
  submitBtn.disabled = true;

  try {
    const { db, collection, addDoc, serverTimestamp } = await getFirebase();
    await addDoc(collection(db, "messages"), { name, message, timestamp: serverTimestamp() });
    try { localStorage.setItem("lastMsgAt", Date.now().toString()); } catch { /* ignore */ }
    contactForm.reset();
    charCounter.textContent = "";
    showDone();
  } catch (error) {
    console.error("Error adding document:", error);
    showToast("Something went wrong connecting to the database. Please try again.", "error");
  } finally {
    submitBtn.innerHTML = SEND_LABEL;
    submitBtn.disabled = false;
  }
});
