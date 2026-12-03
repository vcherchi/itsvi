/* Reading switch: remembers the choice across pages.
   The switch itself is a checkbox and works without this file. */
(function () {
  "use strict";
  const box = document.getElementById("readableToggle");
  if (!box) return;
  const KEY = "readable-font";

  function apply(on) {
    if (on) document.documentElement.dataset.readable = "";
    else delete document.documentElement.dataset.readable;
  }

  let saved = null;
  try { saved = window.localStorage.getItem(KEY); } catch (e) { /* private mode: fine */ }
  if (saved === "on") box.checked = true;
  apply(box.checked);

  box.addEventListener("change", function () {
    apply(box.checked);
    try { window.localStorage.setItem(KEY, box.checked ? "on" : "off"); } catch (e) { /* fine */ }
  });
})();
