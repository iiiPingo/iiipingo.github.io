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

// App previews: clicking a card drops its preview in under that row.
// Without JavaScript (or with Ctrl/middle click) the card is a normal link to GitHub.
(function () {
  var grid = document.querySelector(".apps");
  if (!grid) return;
  var cards = [].slice.call(grid.querySelectorAll(".card[data-app]"));
  var current = null;

  function panel(card) { return document.getElementById("p-" + card.dataset.app); }

  cards.forEach(function (c) {
    c.setAttribute("role", "button");
    c.setAttribute("aria-expanded", "false");
    c.setAttribute("aria-controls", "p-" + c.dataset.app);
  });

  // Put the panel after the last card in the picked card's row, however many columns there are.
  function place(card) {
    var cols = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
    var i = cards.indexOf(card);
    var last = cards[Math.min(cards.length - 1, i - (i % cols) + cols - 1)];
    var p = panel(card);
    if (last.nextElementSibling !== p) grid.insertBefore(p, last.nextElementSibling);
  }

  function close() {
    if (!current) return;
    var p = panel(current);
    current.setAttribute("aria-expanded", "false");
    p.classList.remove("open");
    p.hidden = true;
    current = null;
  }

  function open(card, scroll) {
    close();
    current = card;
    card.setAttribute("aria-expanded", "true");
    place(card);
    var p = panel(card);
    p.hidden = false;
    void p.offsetHeight; // let the closed state apply first, so it animates
    p.classList.add("open");
    if (scroll) {
      var calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      setTimeout(function () { card.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" }); }, calm ? 0 : 300);
    }
  }

  function toggle(card) {
    if (current === card) {
      close();
      history.replaceState(null, "", location.pathname + location.search);
    } else {
      open(card, true);
      history.replaceState(null, "", "#" + card.dataset.app);
    }
  }

  cards.forEach(function (c) {
    c.addEventListener("click", function (e) {
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      toggle(c);
    });
    c.addEventListener("keydown", function (e) {
      if (e.key === " ") { e.preventDefault(); toggle(c); }
    });
  });

  window.addEventListener("resize", function () { if (current) place(current); });

  // Links like iiipingo.dev/#juice open that preview
  function fromHash() {
    var card = cards.filter(function (c) { return "#" + c.dataset.app === location.hash; })[0];
    if (card && card !== current) open(card, true);
  }
  window.addEventListener("hashchange", fromHash);
  // on first load, wait until the page has settled or the scroll gets lost
  if (document.readyState === "complete") fromHash();
  else window.addEventListener("load", fromHash);
})();

// Minibar page tabs
(function () {
  var img = document.getElementById("tour-img");
  var dark = document.getElementById("tour-img-dark");
  var link = document.getElementById("tour-link");
  var text = document.getElementById("tour-text");
  if (!img || !dark || !link) return;
  var tabs = [].slice.call(document.querySelectorAll(".tour .tabs button"));
  tabs.forEach(function (b) {
    b.addEventListener("click", function () {
      var base = "assets/shots/" + b.dataset.shot;
      img.src = base + "-oled.webp";
      dark.src = base + "-dark.webp";
      img.alt = b.dataset.alt;
      link.href = img.getAttribute("src");
      if (text) text.textContent = b.dataset.text;
      tabs.forEach(function (t) { t.setAttribute("aria-pressed", String(t === b)); });
    });
  });
})();

// osu! Mode tabs inside the Pour preview
(function () {
  var tabs = [].slice.call(document.querySelectorAll(".mode .tabs button"));
  tabs.forEach(function (b) {
    b.addEventListener("click", function () {
      tabs.forEach(function (t) {
        t.setAttribute("aria-pressed", String(t === b));
        document.getElementById(t.dataset.pane).hidden = t !== b;
      });
    });
  });
})();

// Click a screenshot to see it full size, in the theme that is showing
(function () {
  var box = document.querySelector("dialog.zoom");
  if (!box || !box.showModal) return;
  var big = box.querySelector("img");
  document.addEventListener("click", function (e) {
    var a = e.target.closest ? e.target.closest(".shots a, .pane a, #tour-link") : null;
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    var shown = document.documentElement.dataset.theme === "dark" && a.querySelector(".t-dark");
    big.src = shown ? shown.getAttribute("src") : a.getAttribute("href");
    big.alt = a.querySelector("img").alt;
    box.showModal();
  });
  box.addEventListener("click", function () { box.close(); });
})();
