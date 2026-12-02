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
// If the request fails or is rate-limited, the button just says "Download Minibar".
(function () {
  var el = document.getElementById("ver");
  if (!el) return;
  var KEY = "minibar-tag";
  var HOUR = 3600 * 1000;

  function show(tag) {
    if (!tag) return;
    el.textContent = tag.charAt(0) === "v" ? tag : "v" + tag;
    el.hidden = false;
  }

  try {
    var cached = JSON.parse(localStorage.getItem(KEY) || "null");
    if (cached && Date.now() - cached.t < HOUR) { show(cached.tag); return; }
  } catch (e) {}

  fetch("https://api.github.com/repos/iiiPingo/minibar/releases/latest", {
    headers: { Accept: "application/vnd.github+json" }
  })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) {
      if (!data || !data.tag_name) return;
      var tag = String(data.tag_name).replace(/^minibar[-_ ]?/i, "");
      if (!/^v?\d+(\.\d+)*$/.test(tag)) return;
      show(tag);
      try { localStorage.setItem(KEY, JSON.stringify({ tag: tag, t: Date.now() })); } catch (e) {}
    })
    .catch(function () {});
})();
