(function () {
  try {
    var colour = localStorage.getItem('siteColour');
    if (['lilac','ocean','sage','peach','rose'].includes(colour)) document.documentElement.dataset.colour = colour;
    var t = localStorage.getItem('theme');
    var dark = t === 'dark' || (!t && matchMedia('(prefers-color-scheme: dark)').matches);
    if (dark) {
      document.documentElement.classList.add('dark-mode');
      var m = document.getElementById('theme-color-meta');
      if (m) m.setAttribute('content', '#18161d');
    }
  } catch (e) {}
})();
