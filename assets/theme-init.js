(function () {
  try {
    var t = localStorage.getItem('theme');
    var dark = t === 'dark' || (!t && matchMedia('(prefers-color-scheme: dark)').matches);
    if (dark) {
      document.documentElement.classList.add('dark-mode');
      var m = document.getElementById('theme-color-meta');
      if (m) m.setAttribute('content', '#121212');
    }
  } catch (e) {}
})();
