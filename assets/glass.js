// Pointer-driven light for the glass surfaces. Pure enhancement: nothing depends on it.
const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

if (fine && !calm) {
  const root = document.documentElement;
  let frame = 0;
  let last = null;

  addEventListener("pointermove", (e) => {
    last = e;
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const { clientX: x, clientY: y, target } = last;
      // The globe grid drifts a few pixels against the pointer
      root.style.setProperty("--gx", ((x / innerWidth - 0.5) * -26).toFixed(1));
      root.style.setProperty("--gy", ((y / innerHeight - 0.5) * -26).toFixed(1));
      // The tile under the pointer catches the light
      const tile = target && target.closest ? target.closest(".bento-card, .note-card") : null;
      if (tile) {
        const r = tile.getBoundingClientRect();
        tile.style.setProperty("--mx", `${x - r.left}px`);
        tile.style.setProperty("--my", `${y - r.top}px`);
      }
    });
  }, { passive: true });
}
