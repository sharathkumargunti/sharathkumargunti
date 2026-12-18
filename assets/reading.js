// Local to this browser. Keep only recent unfinished positions, never article text.
export const READING_KEY = "readingPositions";
export const RESUME_HASH = "#resume=1";

export function readPositions() {
  try {
    const entries = JSON.parse(localStorage.getItem(READING_KEY));
    return Array.isArray(entries) ? entries.filter((p) =>
      typeof p?.id === "string" && Number.isFinite(p.progress) && p.progress > 0 && p.progress < 1
    ) : [];
  } catch { return []; }
}

// Use the same reading line for the progress bar, the percentage and the jump.
function measure(body) {
  const rect = body.getBoundingClientRect();
  const line = Math.max(90, window.innerHeight * 0.15);
  const start = window.scrollY + rect.top - line;
  const end = Math.min(
    window.scrollY + rect.bottom - window.innerHeight * 0.5,
    document.documentElement.scrollHeight - window.innerHeight
  );
  return { line, start, span: end - start };
}

export function readingProgress(body) {
  const { start, span } = measure(body);
  if (window.scrollY <= 0) return 0;
  if (window.scrollY >= start + span - 1) return 1;
  return window.scrollY <= start ? 0 : (window.scrollY - start) / span;
}

function savePosition(body, id) {
  const progress = readingProgress(body);
  if (progress < 0.005) return;
  const entries = readPositions().filter((p) => p.id !== id);
  if (progress < 1) {
    // Remember a point within a paragraph so line wrapping can change between visits.
    const { line } = measure(body);
    const blocks = body.children;
    const index = Array.from(blocks).findIndex((el) => el.getBoundingClientRect().bottom > line);
    const rect = blocks[index]?.getBoundingClientRect();
    const offset = rect?.height ? (line - rect.top) / rect.height : 0;
    entries.unshift({ id, progress, index, offset, count: blocks.length });
  }
  try { localStorage.setItem(READING_KEY, JSON.stringify(entries.slice(0, 10))); } catch { /* storage disabled */ }
}

function restorePosition(body, position) {
  const { line, start, span } = measure(body);
  const { index, offset, count, progress } = position;
  const block = count === body.children.length && Number.isInteger(index) && body.children[index];
  let top = start + progress * span;
  if (block && Number.isFinite(offset)) {
    const rect = block.getBoundingClientRect();
    top = window.scrollY + rect.top + offset * rect.height - line;
  }
  window.scrollTo({ top, behavior: "instant" });
}

export function trackReading(body, id) {
  if (!id) return;
  if (location.hash === RESUME_HASH) {
    history.replaceState(history.state, "", location.pathname + location.search);
    const position = readPositions().find((p) => p.id === id);
    if (position) {
      body.classList.add("resumed");
      // Let the sticky header take its compact height before measuring the page.
      const nav = document.getElementById("main-nav");
      nav.style.transition = "none";
      nav.classList.add("scrolled");
      let lastY = window.scrollY;
      function align() {
        // A late font or image can reflow the text. Never pull a reader back after scrolling.
        if (window.scrollY !== lastY) return;
        restorePosition(body, position);
        lastY = window.scrollY;
      }
      align();
      nav.style.transition = "";
      document.fonts.ready.then(align);
      for (const img of body.querySelectorAll("img")) {
        if (!img.complete) img.addEventListener("load", align, { once: true });
      }
    }
  }

  // A plain visit to the top must not overwrite an unfinished position.
  let pending;
  function flush() {
    if (!pending) return;
    clearTimeout(pending);
    pending = null;
    savePosition(body, id);
  }
  window.addEventListener("scroll", () => {
    clearTimeout(pending);
    pending = setTimeout(flush, 250);
  }, { passive: true });
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); });
}
