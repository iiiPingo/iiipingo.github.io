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

// Fade things in as they are scrolled into view
(function () {
  if (!("IntersectionObserver" in window)) return;
  var seen = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add("in");
      seen.unobserve(e.target);
    });
  }, { rootMargin: "0px 0px -8% 0px" });
  document.querySelectorAll(".reveal").forEach(function (el) { seen.observe(el); });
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

// Minibar page tabs: the next picture is loaded first, then swapped in with a short fade
(function () {
  var img = document.getElementById("tour-img");
  var dark = document.getElementById("tour-img-dark");
  var link = document.getElementById("tour-link");
  var text = document.getElementById("tour-text");
  if (!img || !dark || !link) return;
  var duo = link.querySelector(".duo");
  var tabs = [].slice.call(document.querySelectorAll(".tour .tabs button"));
  var turn = 0;

  function load(src) {
    var i = new Image();
    i.src = src;
    return i.decode ? i.decode().catch(function () {}) : Promise.resolve();
  }
  function pause(ms) { return new Promise(function (done) { setTimeout(done, ms); }); }

  tabs.forEach(function (b) {
    b.addEventListener("click", function () {
      var mine = ++turn;
      var base = "assets/shots/" + b.dataset.shot;
      tabs.forEach(function (t) { t.setAttribute("aria-pressed", String(t === b)); });
      duo.classList.add("swap");
      if (text) text.classList.add("swap");
      Promise.all([load(base + "-oled.webp"), load(base + "-dark.webp"), pause(180)]).then(function () {
        if (mine !== turn) return;
        img.src = base + "-oled.webp";
        dark.src = base + "-dark.webp";
        img.alt = b.dataset.alt;
        link.href = img.getAttribute("src");
        if (text) { text.textContent = b.dataset.text; text.classList.remove("swap"); }
        duo.classList.remove("swap");
      });
    });
  });
})();

// The Minibar window settles flat as it scrolls into view
(function () {
  var stage = document.querySelector(".stage");
  if (!stage || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var now = null, goal = 0, running = false;

  function measure() {
    var h = window.innerHeight;
    goal = Math.max(0, Math.min(1, (h - stage.getBoundingClientRect().top) / (h * 0.7)));
  }
  function step() {
    now += (goal - now) * 0.14; // ease towards the scroll position, so wheel steps don't show
    if (Math.abs(goal - now) < 0.002) now = goal;
    stage.style.setProperty("--p", now.toFixed(3));
    running = now !== goal;
    if (running) requestAnimationFrame(step);
  }
  function update() {
    measure();
    if (now === null) { now = goal; stage.style.setProperty("--p", now.toFixed(3)); }
    else if (!running) { running = true; requestAnimationFrame(step); }
  }
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  update();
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

// A highlight that slides to the picked tab
(function () {
  [].slice.call(document.querySelectorAll(".tabs")).forEach(function (bar) {
    var pill = document.createElement("span");
    pill.className = "pill";
    pill.setAttribute("aria-hidden", "true");
    bar.insertBefore(pill, bar.firstChild);
    bar.classList.add("has-pill");
    function move() {
      var b = bar.querySelector('button[aria-pressed="true"]');
      if (!b) return;
      pill.style.width = b.offsetWidth + "px";
      pill.style.height = b.offsetHeight + "px";
      pill.style.transform = "translate(" + b.offsetLeft + "px," + b.offsetTop + "px)";
    }
    bar.addEventListener("click", move);
    // also runs when a hidden preview opens and the bar gets its size
    if (window.ResizeObserver) new ResizeObserver(move).observe(bar);
    else window.addEventListener("resize", move);
    if (document.fonts) document.fonts.ready.then(move);
    move();
  });
})();

// The light on each app card follows the pointer
(function () {
  [].slice.call(document.querySelectorAll(".card")).forEach(function (c) {
    c.addEventListener("pointermove", function (e) {
      var r = c.getBoundingClientRect();
      c.style.setProperty("--mx", e.clientX - r.left + "px");
      c.style.setProperty("--my", e.clientY - r.top + "px");
    });
  });
})();
