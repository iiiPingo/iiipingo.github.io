// Theme toggle (Dark / OLED), saved in localStorage
(function () {
  var root = document.documentElement;
  var meta = document.querySelector('meta[name="theme-color"]');
  var buttons = document.querySelectorAll(".toggle button");

  function apply(theme) {
    root.dataset.theme = theme;
    if (meta) meta.content = theme === "dark" ? "#202020" : "#000000";
    buttons.forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.set === theme));
    });
  }

  buttons.forEach(function (b) {
    b.addEventListener("click", function () {
      apply(b.dataset.set);
      try { localStorage.setItem("theme", b.dataset.set); } catch (e) {}
    });
  });

  apply(root.dataset.theme === "dark" ? "dark" : "oled");
})();

// Latest Minibar version from GitHub's public API, cached for an hour.
// If the release has a Minibar-Setup-*.exe, the button downloads it directly.
// If the request fails or is rate-limited, the button just says "Download Minibar"
// and links to the releases page.
(function () {
  var el = document.getElementById("ver");
  if (!el) return;
  var btn = el.parentNode;
  var KEY = "minibar-rel";
  var HOUR = 3600 * 1000;

  function show(tag, url) {
    if (!tag) return;
    if (url) btn.href = url;
    el.textContent = tag.charAt(0) === "v" ? tag : "v" + tag;
    el.hidden = false;
  }

  try {
    var cached = JSON.parse(localStorage.getItem(KEY) || "null");
    if (cached && Date.now() - cached.t < HOUR) { show(cached.tag, cached.url); return; }
  } catch (e) {}

  fetch("https://api.github.com/repos/iiiPingo/minibar/releases/latest", {
    headers: { Accept: "application/vnd.github+json" }
  })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) {
      if (!data || !data.tag_name) return;
      var tag = String(data.tag_name).replace(/^minibar[-_ ]?/i, "");
      if (!/^v?\d+(\.\d+)*$/.test(tag)) return;
      var url = null;
      (data.assets || []).forEach(function (a) {
        if (!url && /^Minibar-Setup-.*\.exe$/i.test(a.name)) url = a.browser_download_url;
      });
      show(tag, url);
      try { localStorage.setItem(KEY, JSON.stringify({ tag: tag, url: url, t: Date.now() })); } catch (e) {}
    })
    .catch(function () {});
})();
