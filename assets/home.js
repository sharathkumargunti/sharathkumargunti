import { initTheme, startAnalytics, setFooterYear } from "/assets/site.js";
import { getFirebase } from "/assets/firebase.js";

initTheme();
setFooterYear();
startAnalytics();

// Use the same local time on both faces even when visitors are in other time zones.
const zone = "Asia/Kolkata";
const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: zone, hour: "numeric", minute: "2-digit", second: "2-digit", hourCycle: "h23",
});
const calendar = new Intl.DateTimeFormat("en-GB", {
  timeZone: zone, weekday: "long", day: "numeric", month: "long",
});
const el = id => document.getElementById(id);
const rotate = (id, angle) => el(id).setAttribute("transform", `rotate(${angle} 80 80)`);
let tick;
function updateTime() {
  clearTimeout(tick);
  if (document.hidden) return;
  const now = new Date();
  const {hour, minute, second} = Object.fromEntries(clock.formatToParts(now).map(p => [p.type, p.value]));
  const time = el("local-hour");
  if (time.dateTime !== hour + ":" + minute) {
    time.dateTime = hour + ":" + minute;
    time.textContent = (hour % 12 || 12) + ":" + minute;
    el("local-period").textContent = hour < 12 ? "AM" : "PM";
    el("local-date").textContent = calendar.format(now);
    rotate("hour-hand", hour * 30 + minute / 2);
    rotate("minute-hand", minute * 6);
  }
  rotate("second-hand", second * 6);
  tick = setTimeout(updateTime, 1010 - now.getMilliseconds());
}
updateTime();
document.addEventListener("visibilitychange", updateTime);
window.addEventListener("pageshow", updateTime);

const preview = document.body.hasAttribute("data-preview");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const contact = el("contact");
const form = el("contact-form");
const nameInput = el("visitor-name");
const message = el("visitor-message");
const counter = el("char-counter");
const fallback = el("contact-fallback");
const delivery = contact.querySelector(".delivery");
const again = el("again");
const fields = [[nameInput, el("name-error")], [message, el("message-error")]];

function focusForm() {
  const target = contact.dataset.state === "ready" ? nameInput : again;
  target.focus({preventScroll: true});
}
document.querySelectorAll('a[href="/#contact"]').forEach(link => link.addEventListener("click", e => {
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  if (location.hash !== "#contact") history.pushState(null, "", "#contact");
  contact.scrollIntoView({ block: "center" });
  focusForm();
}));
if (location.hash === "#contact") focusForm();

function setInvalid(input, error, invalid) {
  input.setAttribute("aria-invalid", String(invalid));
  error.hidden = !invalid;
}
for (const [input, error] of fields) {
  input.addEventListener("input", () => setInvalid(input, error, false));
}
form.addEventListener("focusin", () => getFirebase().catch(() => {}), {once: true});
message.addEventListener("input", () => {
  counter.hidden = message.value.length < message.maxLength - 200;
  counter.textContent = `${message.value.length} / ${message.maxLength}`;
});
message.addEventListener("keydown", e => {
  if (!e.isComposing && (e.ctrlKey || e.metaKey) && e.key === "Enter") {
    e.preventDefault();
    form.requestSubmit();
  }
});

function setState(state, title = "", text = "") {
  contact.dataset.state = state;
  form.inert = state !== "ready";
  delivery.hidden = state === "ready";
  again.hidden = state !== "sent";
  el("delivery-title").textContent = title;
  el("delivery-text").textContent = text;
}
function failure(note) {
  fallback.hidden = false;
  fallback.textContent = note;
}
again.addEventListener("click", () => {
  setState("ready");
  focusForm();
});

el("submit-btn").disabled = false;
form.addEventListener("submit", async e => {
  e.preventDefault();
  if (contact.dataset.state !== "ready" || el("website-url").value.trim()) return;
  fallback.hidden = true;
  let firstInvalid;
  for (const [input, error] of fields) {
    const invalid = !input.value.trim();
    setInvalid(input, error, invalid);
    if (invalid) firstInvalid ??= input;
  }
  if (firstInvalid) return firstInvalid.focus();
  const name = nameInput.value.trim();
  const text = message.value.trim();
  if (!preview) {
    let lastSent;
    try { lastSent = Number(localStorage.getItem("lastMsgAt")); } catch {}
    if (Date.now() - lastSent < 30000) return failure("Please wait a few seconds before sending another message.");
    if (!navigator.onLine) return failure("You're offline. Reconnect and send your message again.");
  }
  setState("sending", "Sending…");
  const pending = setTimeout(() => {
    el("delivery-text").textContent = "Still waiting for confirmation. Check your connection.";
  }, 9000);
  try {
    const flight = new Promise(done => setTimeout(done, reduced.matches ? 0 : 720));
    const { db, collection, addDoc, serverTimestamp } = await getFirebase();
    await addDoc(collection(db, "messages"), { name, message: text, timestamp: serverTimestamp() });
    await flight;
    if (!preview) {
      try { localStorage.setItem("lastMsgAt", String(Date.now())); } catch {}
    }
    form.reset();
    counter.hidden = true;
    counter.textContent = "";
    setState("sent", "Message sent", preview ? "Preview only. Nothing was delivered." : "Thanks for reaching out!");
    if (document.activeElement === document.body) again.focus({ preventScroll: true });
  } catch {
    setState("ready");
    failure("Your message couldn’t be sent. Please try again.");
    if (document.activeElement === document.body) message.focus({ preventScroll: true });
  } finally {
    clearTimeout(pending);
  }
});
