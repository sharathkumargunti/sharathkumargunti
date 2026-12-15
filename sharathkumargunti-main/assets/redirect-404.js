(function () {
  var m = location.pathname.match(/^\/essays\/([^\/]+?)\/?$/);
  if (m) {
    var slug = m[1];
    try { slug = decodeURIComponent(slug); } catch (e) {}
    location.replace('/notes?slug=' + encodeURIComponent(slug));
  }
})();
