// Apply the saved theme before first paint without an inline script in index.html.
(function () {
  try {
    var t = localStorage.getItem('daftar.theme');
    var dark = t === 'dark' || (!t && window.matchMedia('(prefers-color-scheme: dark)').matches);
    if (dark) document.documentElement.classList.add('dark');
    // Android app: colour the system bars like the page straight away (no-op elsewhere).
    if (window.DaftarAndroid) window.DaftarAndroid.setDarkTheme(dark);
  } catch (e) {
    // Theme initialization must never prevent the application from starting.
  }
})();
