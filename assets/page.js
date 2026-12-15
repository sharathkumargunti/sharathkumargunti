import { initTheme, startAnalytics, setFooterYear } from "/assets/site.js";

initTheme();
setFooterYear();
startAnalytics();

const nav = document.getElementById("main-nav");
if (nav) {
  const onScroll = () => nav.classList.toggle("scrolled", (window.scrollY || document.documentElement.scrollTop) > 50);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}
