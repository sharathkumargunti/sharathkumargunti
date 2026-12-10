// Entry point for the home page.
import { initTheme, initHeader, initSpotlight, initPalette, setYear, showToast, startAnalytics, readSaved } from "/assets/site.js";
import { SITE } from "/assets/firebase-config.js";
import { getFirebase } from "/assets/firebase.js";
import { latestWidgetMarkup, recentListMarkup, topicsMarkup } from "/assets/util.js";
import { icon } from "/assets/icons.js";

initTheme();
initHeader();
initSpotlight();
initPalette();
setYear();
startAnalytics();

/* ---------- optional contact email icon driven by SITE.contactEmail ---------- */
if (SITE.contactEmail && SITE.contactEmail.trim()) {
  const row = document.getElementById("social-row");
  if (row) {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.className = "social-btn";
    a.href = `mailto:${SITE.contactEmail.trim()}`;
    a.innerHTML = `${icon("mail")}<span>Email</span>`;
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

/* ---------- latest + recent essays: normally written into the page by the build; fallback for local previews ---------- */
try { localStorage.removeItem("cachedLatestEssay"); } catch { /* ignore */ }
const latestBox = document.getElementById("latest-content");
if (latestBox && !latestBox.querySelector(".latest-link")) {
  fetch("/notes-index.json")
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => {
      const list = j && Array.isArray(j.notes) ? j.notes : [];
      if (!list.length) return;
      latestBox.innerHTML = latestWidgetMarkup(list[0]);
      const recent = document.getElementById("recent-content");
      if (recent) recent.innerHTML = recentListMarkup(list.slice(1));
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
