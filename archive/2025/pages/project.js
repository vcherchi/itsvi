// project.js — shared logic for all project pages

// Theme
(function () {
  const btn = document.getElementById("themeToggle");

  function getTheme() {
    return document.documentElement.dataset.theme || "light";
  }

  function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem("theme", theme); } catch (e) {}
    if (btn) {
      btn.textContent = theme === "dark" ? "Light" : "Dark";
      btn.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
    }
  }

  // Apply saved/system theme immediately
  (function () {
    try {
      const saved = localStorage.getItem("theme");
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      setTheme(saved || (prefersDark ? "dark" : "light"));
    } catch (e) {}
  })();

  if (btn) {
    btn.addEventListener("click", () => setTheme(getTheme() === "dark" ? "light" : "dark"));
  }

  try {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", e => {
      if (!localStorage.getItem("theme")) setTheme(e.matches ? "dark" : "light");
    });
  } catch (e) {}
})();

// Scroll reveal
(function () {
  const items = document.querySelectorAll(".reveal");
  if (!items.length) return;

  const io = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("in");
      io.unobserve(entry.target);
    });
  }, { threshold: 0.12 });

  items.forEach(el => io.observe(el));
})();
