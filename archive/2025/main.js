// main.js

(function () {

  // =====================
  // SCROLL FIX
  // Rail links use href="#section" which writes the hash to the URL.
  // On reload or back-navigation that hash causes the browser to jump
  // straight to that section, bypassing the hero. Intercept the clicks
  // and scroll manually instead, keeping the URL clean.
  // =====================

  document.querySelectorAll('#railLinks a[href^="#"]').forEach(function (link) {
    link.addEventListener("click", function (e) {
      e.preventDefault();
      const target = document.querySelector(this.getAttribute("href"));
      if (target) target.scrollIntoView({ behavior: "smooth" });
    });
  });

  // Belt-and-braces: also strip any hash that survived from a previous visit
  if (window.location.hash) {
    history.replaceState(null, "", window.location.pathname + window.location.search);
    window.scrollTo(0, 0);
  }


  // =====================
  // THEME TOGGLE
  // =====================

  const btn = document.getElementById("themeToggle");

  function getTheme() {
    return document.documentElement.dataset.theme || "light";
  }

  function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem("theme", theme); } catch (e) {}

    if (btn) {
      btn.textContent = theme === "dark" ? "Light" : "Dark";
      // FIX: aria-pressed communicates toggle state to screen readers
      btn.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
    }

    document.dispatchEvent(new Event("themechanged"));
  }

  if (btn) {
    setTheme(getTheme());
    btn.addEventListener("click", function () {
      setTheme(getTheme() === "dark" ? "light" : "dark");
    });
  }

  // Follow system changes only if no saved preference
  try {
    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    mql.addEventListener("change", function (e) {
      const saved = localStorage.getItem("theme");
      if (saved) return;
      setTheme(e.matches ? "dark" : "light");
    });
  } catch (e) {}


  // =====================
  // RAIL ACTIVE STATE
  // =====================

  const sections = [
    { id: "hero",    rail: null },
    { id: "work",    rail: "work" },
    { id: "about",   rail: "about" },
    { id: "contact", rail: "contact" },
  ];

  const railLinks = document.querySelectorAll('#railLinks a[data-rail]');

  function clearActive() {
    railLinks.forEach(a => a.removeAttribute("data-active"));
  }

  // FIX: sort by getBoundingClientRect().top instead of intersectionRatio —
  // more reliable when multiple sections cross the threshold simultaneously.
  const observer = new IntersectionObserver((entries) => {
    const visible = entries
      .filter(e => e.isIntersecting)
      .sort((a, b) => a.target.getBoundingClientRect().top - b.target.getBoundingClientRect().top)[0];

    if (!visible) return;

    const match = sections.find(s => s.id === visible.target.id);
    if (!match || !match.rail) { clearActive(); return; }

    clearActive();
    const link = document.querySelector(`#railLinks a[data-rail="${match.rail}"]`);
    if (link) link.setAttribute("data-active", "true");
  }, { threshold: [0.1, 0.5] });

  sections.forEach(s => {
    const el = document.getElementById(s.id);
    if (el) observer.observe(el);
  });

})();


// =====================
// HELPERS
// =====================

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}



/* ==============================
   INTERLUDE 01 - ILLUSTRATIONS ARCHIVE
============================== */

(function () {

  const svg = document.getElementById("interludeSvg");
  const nextBtn = document.getElementById("generateCrest");
  const downloadBtn = document.getElementById("downloadCrest");

  if (!svg || !nextBtn) return;

  // -only variants: standalone illustrations without the character layer.
  const motifs = [
    "images/ill/mountain-only.svg",
    "images/ill/wave-only.svg",
    "images/ill/compass-only.svg",
    "images/ill/gears-only.svg",
    "images/ill/anchor-only.svg",
    "images/ill/star-only.svg",    
    "images/ill/mountain.svg",
    "images/ill/wave.svg",
    "images/ill/compass.svg",
    "images/ill/gears.svg",
    "images/ill/anchor.svg",
    "images/ill/star.svg"
  ];

  let currentIndex = 0;

  async function renderCurrent() {
    const motif = motifs[currentIndex];

    try {
      const response = await fetch(motif);
      if (!response.ok) {
        console.error("Failed to load illustration:", motif, response.status);
        return;
      }

      const text = await response.text();
      const parser = new DOMParser();
      const doc = parser.parseFromString(text, "image/svg+xml");
      const sourceSvg = doc.querySelector("svg");

      if (!sourceSvg) {
        console.error("No <svg> element found inside:", motif);
        return;
      }

      svg.innerHTML = "";

      const viewBox = sourceSvg.getAttribute("viewBox") || "0 0 600 600";
      svg.setAttribute("viewBox", viewBox);

      const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
      group.innerHTML = sourceSvg.innerHTML;

      svg.appendChild(group);

      // Wipe-in reveal on the HTML wrapper (not the SVG element —
      // clip-path: inset() uses SVG user-coords on <svg> but CSS box-coords on HTML divs)
      if (!prefersReducedMotion()) {
        const stage = document.getElementById("interludeStage");
        if (stage) {
          stage.classList.remove("revealing");
          void stage.offsetWidth; // reflow restarts the animation
          stage.classList.add("revealing");
        }
      }

    } catch (err) {
      console.error("Illustration archive error:", err);
    }
  }

  function showNext() {
    currentIndex = (currentIndex + 1) % motifs.length;
    renderCurrent();
  }

  function downloadCurrent() {
    try {
      const serializer = new XMLSerializer();
      const source = serializer.serializeToString(svg);
      const blob = new Blob([source], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = url;
      a.download = motifs[currentIndex].split("/").pop() || "illustration.svg";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Download error:", err);
    }
  }

  nextBtn.addEventListener("click", showNext);
  if (downloadBtn) downloadBtn.addEventListener("click", downloadCurrent);

  renderCurrent();

})();

/* ==============================
   TIMELINE SCROLL REVEAL
============================== */

(function () {

  const items = document.querySelectorAll("li[data-timelineitem]");
  if (!items.length) return;

  const io = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.setAttribute("data-in", "true");
      io.unobserve(entry.target);
    });
  }, { threshold: 0.2 });

  items.forEach(item => io.observe(item));

})();


/* ==============================
   PHOTO SHOWER
============================== */

(function () {

  const container    = document.getElementById("photoShower");
  const aboutSection = document.getElementById("about");
  const timeline     = document.getElementById("timeline");

  if (!container || !aboutSection || !timeline) return;

  const photos = [
    "images/photos/fam.svg",
    "images/photos/fam1.svg",
    "images/photos/guitar.svg",
    "images/photos/mar.svg",
    "images/photos/me-adv.svg",
    "images/photos/me.svg",
    "images/photos/painting.svg",
    "images/photos/skate.svg",
    "images/photos/surf.svg",
    "images/photos/1.jpeg",
    "images/photos/2.jpeg",
    "images/photos/3.jpeg",
    "images/photos/4.jpeg",
    "images/photos/5.jpeg",
    "images/photos/6.jpeg",
    "images/photos/7.jpeg",
    "images/photos/8.jpeg",
    "images/photos/9.jpeg",
    "images/photos/10.jpeg",
    "images/photos/11.jpeg",
  ];

  function spawnSparkle(left, top) {
    if (prefersReducedMotion()) return;

    const burst = document.createElement("div");
    burst.className = "sparkle-burst";
    burst.style.left = (left + 60) + "px";
    burst.style.top  = (top  + 20) + "px";

    const count = 8;
    for (let s = 0; s < count; s++) {
      const sp = document.createElement("span");
      sp.className = "sparkle";

      const angle  = (s / count) * 360;
      const radius = 28 + Math.random() * 22;
      const sx = Math.round(Math.cos(angle * Math.PI / 180) * radius);
      const sy = Math.round(Math.sin(angle * Math.PI / 180) * radius);

      sp.style.setProperty("--sx", sx + "px");
      sp.style.setProperty("--sy", sy + "px");
      sp.style.animationDelay = (s * 30) + "ms";

      burst.appendChild(sp);
    }

    container.appendChild(burst);
    setTimeout(() => burst.remove(), 900);
  }

  function createPhotos() {
    const aboutRect = aboutSection.getBoundingClientRect();
    // 700px matches the single-column timeline breakpoint where gap:90px is applied
    const isMobile  = window.matchMedia("(max-width: 700px)").matches;

    // Shared observer — same logic for both layouts.
    // rootMargin brings the trigger point up so each photo appears
    // just as it enters the bottom of the viewport, not after.
    const photoObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;

        const el   = entry.target;
        const left = parseFloat(el.style.left);
        const top  = parseFloat(el.style.top);

        // Small random delay so nearby photos don't all pop at the exact same frame
        setTimeout(() => {
          el.setAttribute("data-in", "true");
          spawnSparkle(left, top);
        }, Math.random() * 120);

        photoObserver.unobserve(el);
      });
    }, { rootMargin: "0px 0px -80px 0px", threshold: 0 });

    // Helper: stamp out one photo at (left, top) and hand it to the observer
    function placePhoto(src, left, top, width) {
      const img = document.createElement("img");
      img.src   = src;
      img.alt   = "";

      const rot = (Math.random() * 20 - 10).toFixed(2) + "deg";
      img.style.setProperty("--rot", rot);
      img.style.left = Math.round(left) + "px";
      img.style.top  = Math.round(top)  + "px";
      if (width) img.style.width = width + "px";

      container.appendChild(img);
      photoObserver.observe(img);
    }

    if (isMobile) {
      // Mobile: one photo per gap between consecutive timeline items,
      // centred horizontally in the section.
      const items   = [...document.querySelectorAll("li[data-timelineitem]")];
      const photoW  = 90;
      const shuffled = [...photos].sort(() => Math.random() - 0.5);
      let idx = 0;

      for (let i = 0; i < items.length - 1 && idx < shuffled.length; i++) {
        const aRect = items[i].getBoundingClientRect();
        const bRect = items[i + 1].getBoundingClientRect();

        const gapTop = aRect.bottom - aboutRect.top;
        const gapH   = (bRect.top  - aboutRect.top) - gapTop;

        if (gapH < 40) continue; // gap too tight, skip

        // Centre in the section width, with a small random nudge
        const left = aboutRect.width / 2 - photoW / 2 + (Math.random() * 40 - 20);
        const top  = gapTop + (gapH - photoW) / 2;

        placePhoto(shuffled[idx++], left, top, photoW);
      }
      return;
    }

    // Desktop: scatter in the safe zone to the right of the timeline
    const timelineRect = timeline.getBoundingClientRect();
    const safeLeftPx   = (timelineRect.right - aboutRect.left) + 40;
    const safeRightPx  = aboutRect.width - 40;
    const safeWidthPx  = Math.max(180, safeRightPx - safeLeftPx);

    const topMin = 140;
    const topMax = Math.max(260, aboutSection.offsetHeight - 260);
    const band   = (topMax - topMin) / photos.length;

    photos.forEach((src, i) => {
      const left = safeLeftPx + Math.random() * (safeWidthPx - 140);
      const top  = topMin + i * band + (Math.random() * 60 - 30);
      placePhoto(src, left, top, null);
    });
  }

  // Still use a section-level observer to defer the DOM work until
  // #about is actually close to the viewport
  const sectionObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        createPhotos();
        sectionObserver.disconnect();
      }
    });
  }, { rootMargin: "0px 0px -10% 0px", threshold: 0 });

  sectionObserver.observe(aboutSection);

})();


/* ==============================
   CONTACT — COPY TEMPLATE
============================== */

(function () {

  const copyBtn = document.getElementById("copyTemplate");
  const textBox = document.getElementById("templateText");
  const status  = document.getElementById("copyStatus");

  if (!copyBtn || !textBox) return;

  copyBtn.addEventListener("click", async function () {
    const text = textBox.value.trim();

    // FIX: removed deprecated document.execCommand fallback.
    // Modern Clipboard API with graceful degradation.
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        if (status) status.textContent = "Copied. Paste into your email app.";
      } catch (err) {
        // Clipboard write was blocked (permissions/focus) — tell the user
        if (status) status.textContent = "Couldn't copy automatically — select the text and copy manually.";
        console.warn("Clipboard write failed:", err);
      }
    } else {
      // Fallback for very old browsers: select + copy
      textBox.removeAttribute("class"); // briefly make accessible to select
      textBox.select();
      try {
        document.execCommand("copy"); // eslint-disable-line no-deprecated
        if (status) status.textContent = "Copied. Paste into your email app.";
      } catch (e) {
        if (status) status.textContent = "Couldn't copy — please copy manually.";
      }
      textBox.classList.add("sr-only");
    }

    // Clear status after a few seconds so it doesn't linger
    setTimeout(() => {
      if (status) status.textContent = "";
    }, 5000);
  });

})();


/* ==============================
   ANCHOR PENDULUM
   Swings on page load and on every mouseenter of the work section.
============================== */

(function () {
  if (prefersReducedMotion()) return;

  const section = document.getElementById("work");
  const art     = document.getElementById("workArt");
  if (!section || !art) return;

  function swing() {
    art.classList.remove("swinging");
    void art.offsetWidth; // reflow — restarts the CSS animation
    art.classList.add("swinging");
  }

  // Swing once on load
  swing();

  // Swing again every time the cursor enters the work section
  if (window.matchMedia("(hover: hover)").matches) {
    section.addEventListener("mouseenter", swing);
  }

  // Clean up class when animation ends so no stale state lingers
  art.addEventListener("animationend", (e) => {
    if (e.animationName === "anchor-swing") {
      art.classList.remove("swinging");
    }
  });
})();


/* ==============================
   GRAIN CANVAS OVERLAY
   Draws random pixel noise once onto a small canvas, tiles it as a
   fixed overlay, then lets CSS handle the subtle movement via transform.
   Static generation = zero flicker. CSS animation = organic feel.
============================== */

(function () {
  if (prefersReducedMotion()) return;

  const SIZE   = 200;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const ctx    = canvas.getContext("2d");

  const overlay = document.createElement("div");
  overlay.id = "grain-overlay";
  overlay.setAttribute("aria-hidden", "true");
  document.body.appendChild(overlay);

  // Generate once — CSS animation drifts the static tile so it
  // never looks completely frozen without any per-frame JS cost.
  const img = ctx.createImageData(SIZE, SIZE);
  const d   = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v  = (Math.random() * 255) | 0;
    d[i]     = v;
    d[i + 1] = v;
    d[i + 2] = v;
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  overlay.style.backgroundImage = "url(" + canvas.toDataURL() + ")";
})();


/* ==============================
   HERO TEXT SCRAMBLE
   Scrambles #line2 and #line3 on load, resolving letter-by-letter.
   Only runs once; respects prefers-reduced-motion.
============================== */

(function () {
  if (prefersReducedMotion()) return;

  const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

  function scramble(el, delay, duration) {
    if (!el) return;
    const final = el.textContent.trim();
    const t0    = performance.now() + delay;

    function frame(now) {
      if (now < t0) { requestAnimationFrame(frame); return; }
      const progress = Math.min((now - t0) / duration, 1);
      const revealed = Math.floor(progress * final.length);
      let out = "";
      for (let i = 0; i < final.length; i++) {
        if (final[i] === " ") { out += " "; continue; }
        out += i < revealed
          ? final[i]
          : CHARS[Math.floor(Math.random() * CHARS.length)];
      }
      el.textContent = out;
      if (progress < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  // Stagger: line2 ("DIGITAL") starts first, line3 ("SPACES") follows
  scramble(document.getElementById("line2"), 120,  780);
  scramble(document.getElementById("line3"), 420,  780);
})();


/* ==============================
   HERO PARALLAX
   The wave illustration subtly follows the cursor inside the hero,
   giving it a floating / dimensional quality.
============================== */

(function () {
  if (prefersReducedMotion()) return;
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

  const hero = document.getElementById("hero");
  const art  = document.getElementById("heroArt");
  if (!hero || !art) return;

  let tx = 0, ty = 0, cx = 0, cy = 0, raf = null;

  hero.addEventListener("mousemove", (e) => {
    const r = hero.getBoundingClientRect();
    tx = ((e.clientX - r.left) / r.width  - 0.5) * 24;
    ty = ((e.clientY - r.top)  / r.height - 0.5) * 14;
    if (!raf) raf = requestAnimationFrame(step);
  }, { passive: true });

  hero.addEventListener("mouseleave", () => { tx = ty = 0; });

  function step() {
    cx += (tx - cx) * 0.07;
    cy += (ty - cy) * 0.07;
    art.style.transform = `translateY(-50%) translate(${cx.toFixed(2)}px, ${cy.toFixed(2)}px)`;
    raf = (Math.abs(tx - cx) > 0.05 || Math.abs(ty - cy) > 0.05)
      ? requestAnimationFrame(step)
      : null;
  }
})();


/* ==============================
   CURSOR INK TRAIL
   Leaves small fading ink dots as the cursor moves.
   Pool of reusable elements keeps DOM churn to zero.
   Only on fine-pointer (mouse) devices.
============================== */

(function () {
  if (prefersReducedMotion()) return;
  if (!window.matchMedia("(pointer: fine)").matches) return;

  const POOL = 28;
  const pool = Array.from({ length: POOL }, () => {
    const d = document.createElement("div");
    d.className = "ink-dot";
    document.body.appendChild(d);
    return d;
  });

  let idx = 0, lx = 0, ly = 0;

  document.addEventListener("mousemove", (e) => {
    if (Math.hypot(e.clientX - lx, e.clientY - ly) < 12) return;
    lx = e.clientX;
    ly = e.clientY;

    const dot = pool[idx++ % POOL];
    dot.style.left = e.clientX + "px";
    dot.style.top  = e.clientY + "px";
    dot.classList.remove("pop");
    void dot.offsetWidth; // reflow restarts the animation
    dot.classList.add("pop");
  }, { passive: true });
})();