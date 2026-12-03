/* =====================================================================
   THE ROAD: the playable hero for Vi builds digital spaces
   Vanilla JavaScript and Canvas 2D. No engines, no libraries.

   The canvas is a visual layer. Every character, skill and date it shows
   is also written out as real HTML in <main>, so nothing here is the only
   copy of anything. Dialogue, the HUD and the end screen are HTML too:
   real text, real buttons, real focus.

   Sections:
     1. Setup and preferences
     2. Palette and pixel sprites
     3. World data: characters, skills, platforms, hazards
     4. Scenery, generated once from a fixed seed
     5. State
     6. Input (keyboard, touch)
     7. Dialogue and the end screen
     8. Update (physics, collisions, pickups)
     9. Draw
    10. Loop, visibility, boot
    11. Page extras: portraits, copy template, reveal fallback
   ===================================================================== */
(function () {
  "use strict";

  /* ---------- 1. Setup and preferences ---------- */
  const root = document.documentElement;
  root.dataset.js = "";

  const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const coarse      = window.matchMedia("(hover: none) and (pointer: coarse)").matches;

  // Reduced motion removes every auto-playing movement.
  // "Pause motion" in the HUD does the same on demand.
  function reduced() { return reduceQuery.matches; }
  function ambient() { return !reduced() && root.dataset.motion !== "paused"; }

  /* ---------- 2. Palette and pixel sprites ---------- */
  const PAL = {
    B: "#3fa9f5", b: "#1f7fc4",   // Vi's hair
    S: "#f2b48f", s: "#d9916b",   // skin
    e: "#0b0b0e",                 // eyes
    Y: "#ffd23f", y: "#e0ad1f",   // Vi's hoodie
    J: "#3b4a8c", j: "#2a3566",   // jeans
    K: "#0b0b0e", N: "#0b0b0e",   // shoes, ink
    W: "#ffffff",
    R: "#ff4d5a", r: "#c42b36",   // brand red
    G: "#9aa3ad", g: "#5f6873",   // robot body
    M: "#c9d1d9",                 // metal
    O: "#8a5a2b", o: "#5c3a1a",   // owl brown, tumbleweed
    T: "#e9c48a",                 // owl chest and beak
    L: "#4caf50", l: "#2e7d32"    // Alf's jersey
  };

  // A sprite is a list of strings. One character per pixel, "." is empty.
  function sprite(rows) {
    const h = rows.length;
    const w = rows[0].length;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    rows.forEach(function (row, y) {
      for (let x = 0; x < w; x++) {
        const k = row[x];
        if (k === ".") continue;
        g.fillStyle = PAL[k];
        g.fillRect(x, y, 1, 1);
      }
    });
    return c;
  }

  // Vi: blue hair, yellow hoodie, jeans. Same character as the illustrations.
  const VI_TOP = [
    "....BBBB....",
    "...BBBBBB...",
    "..BBBBBBBB..",
    "..BBbBBbBB..",
    "..BSSSSSSB..",
    "..BSeSSeSB..",
    "...SSSSSS...",
    "...sSSSSs...",
    "....SSSS....",
    "...YYYYYY...",
    "..YYYYYYYY..",
    ".YYYYYYYYYY.",
    ".SyYYYYYYyS.",
    "..yYYYYYYy.."
  ];
  const LEGS_STAND  = ["...JJJJJJ...", "...JJJJJJ...", "...JJ..JJ...", "...jJ..Jj...", "...KK..KK...", "..KKK..KKK.."];
  const LEGS_STRIDE = ["...JJJJJJ...", "..JJJ.JJJ...", ".JJ....JJJ..", ".jJ.....Jj..", ".KK.....KK..", "KKK.....KKK."];
  const LEGS_PASS   = ["...JJJJJJ...", "...JJJJJJ...", "....JJJJ....", "....jJJj....", "....KKKK....", "...KKKKKK..."];
  const LEGS_JUMP   = ["...JJJJJJ...", "..JJJJJJJ...", "..JJ...JJ...", "..jJ...Jj...", "..KK...KK...", ".KKK...KKK.."];

  const VI_STAND  = sprite(VI_TOP.concat(LEGS_STAND));
  const VI_STRIDE = sprite(VI_TOP.concat(LEGS_STRIDE));
  const VI_PASS   = sprite(VI_TOP.concat(LEGS_PASS));
  const VI_JUMP   = sprite(VI_TOP.concat(LEGS_JUMP));
  const WALK_CYCLE = [VI_STRIDE, VI_STAND, VI_PASS, VI_STAND];

  const ROBOT = sprite([
    ".....R......", ".....M......", "..MMMMMMMM..", ".MMMMMMMMMM.", ".MgRMMMMRgM.",
    ".MMMMMMMMMM.", ".MMggggggMM.", "..MMMMMMMM..", "....MMMM....", "..GGGGGGGG..",
    ".GGGGRGGGGG.", ".MGGGGGGGGM.", ".MGGGGGGGGM.", ".MGGGGGGGGM.", "..GGGGGGGG..",
    "...GG..GG...", "...GG..GG...", "...gg..gg...", "..MMM..MMM..", "..MMM..MMM.."
  ]);

  const OWL = sprite([
    "..O......O..", ".OOO....OOO.", ".OOOOOOOOOO.", ".OWWWOOWWWO.", ".OWeWOOWeWO.",
    ".OWWWOOWWWO.", ".OOOOTTOOOO.", ".OOOOOOOOOO.", ".OTTTTTTTTO.", ".OTOTTTTOTO.",
    ".OTTTTTTTTO.", ".OOTTTTTTOO.", "..OOTTTTOO..", "..OOOOOOOO..", "...OOOOOO...",
    "....TT.TT...", "...TTT.TTT.."
  ]);

  const ALF = sprite([
    "....RRRR....", "...RRRRRR...", "..RRRRRRRR..", "..RrRRRRrR..", "..SSSSSSSS..",
    "..SeSSSSeS..", "...SSSSSS...", "...sSSSSs...", "....SSSS....", "...LLLLLL...",
    "..LLLLLLLL..", ".LLLLLLLLLL.", ".SlLLLLLLlS.", "..lLLLLLLl..", "...JJJJJJ...",
    "...JJJJJJ...", "...JJ..JJ...", "...jJ..Jj...", "...KK..KK...", "..KKK..KKK.."
  ]);

  const BIKE = sprite([
    "......MM....MMMM..", "......M.......M...", "......M......M....", "...MMMMMMMMMMM....",
    "..NNN.M.....MNNN..", ".N...NM....MN...N.", "N..N..NM..MN..N..N", "N.NNN.NMMM.N.NNN.N",
    "N..N..N....N..N..N", ".N...N......N...N.", "..NNN........NNN.."
  ]);

  const REBEL = sprite([
    "....NNNN....", "...NNNNNN...", "..RRRRRRRR..", "..RRRRRRRRr.", "..SSSSSSSS..",
    "..SeSSSSeS..", "...SSSSSS...", "...sSSSSs...", "....SSSS....", "...NNNNNN...",
    "..NNNNNNNN..", ".NNNNNNNNNN.", ".SNNNRRNNNS.", "..NNNNNNNN..", "...JJJJJJ...",
    "...JJJJJJ...", "...JJ..JJ...", "...jJ..Jj...", "...KK..KK...", "..KKK..KKK.."
  ]);

  const WEED = sprite([
    "...oooo...", "..o....o..", ".o.o..o.o.", "o...oo...o", "o..o..o..o",
    "o...oo...o", ".o.o..o.o.", "..o....o..", "...oooo..."
  ]);

  /* ---------- 3. World data ---------- */
  const WORLD_W = 2800;
  const FLAG_X  = 2640;
  const PAGES   = "pages/";

  const GRAVITY  = 620;
  const JUMP_V   = 212;
  const SPRING_V = 340;
  const WALK_V   = 90;

  const NPCS = [
    {
      name: "Bolt", x: 440, sprite: ROBOT,
      cta: "Read the project", href: PAGES + "project-itsvi.html",
      text: "Beep. I am the studio: a static index, a blog rendered from data, a lab for experiments. HTML, CSS and vanilla JavaScript, no frameworks, no build tools, no dependencies. Vi handles every layer herself, so nothing is hidden and nothing is magic."
    },
    {
      name: "Serif", x: 920, sprite: OWL,
      cta: "Read the project", href: PAGES + "project-how-and-why.html",
      text: "Hoot. I care about reading. How & Why sets a chapter of Frank Chimero with typography, spacing and colour alone. No images, no scripts. Dense columns when the text is about doing, open margins when it is about thinking."
    },
    {
      name: "Alf", x: 1400, sprite: ALF, prop: "bike",
      cta: "Read the project", href: PAGES + "project-alfs-cycles.html",
      text: "Alright! I sell bikes and Vi built my site. Five pages, mobile first, zero friction. Where we are and when we open come first, because that is what people actually came for. Accessible too, so nobody gets stuck on the way."
    },
    {
      name: "Riot", x: 1880, sprite: REBEL, prop: "flag",
      cta: "Enter youdidntdesignthis.com", href: "https://youdidntdesignthis.com",
      text: "You already know what this page should look like. A hero, a headline that says nothing, a button that says learn more. The Web Rebellion Project is a live argument against all of that: five experiments, a teletext service, a talking console, every one of them WCAG 2.2 AA. It started as Vi's MA major project. It got a First. It never stopped."
    }
  ];

  // Skills. yOff is the coin centre, measured up from the ground.
  const COINS = [
    { x: 240,  yOff: -30, label: "HTML" },
    { x: 630,  yOff: -42, label: "CSS" },
    { x: 1145, yOff: -64, label: "JS" },
    { x: 1560, yOff: -86, label: "UX" },
    { x: 2140, yOff: -30, label: "A11y" },
    { x: 1260, yOff: -56, label: "Curiosity", secret: true }
  ];
  const SKILL_TOTAL = COINS.length;

  // Things to stand on. top is measured up from the ground.
  const PLATFORMS = [
    { x: 600,  w: 60, top: -26 },
    { x: 1040, w: 50, top: -24 },
    { x: 1120, w: 50, top: -48 },
    { x: 2380, w: 56, top: -28 },
    { x: 1555, w: 10, top: -6, spring: true, t: 0 }
  ];

  // Hit it from below.
  const BLOCK = { x: 1260, w: 10, bottom: -34, top: -44, used: false, bump: 0 };

  // Gaps in the road. Fall in and you start again at the edge, no fuss.
  const PITS = [
    { x: 740,  w: 36 },
    { x: 1700, w: 40 }
  ];

  const PUDDLE = { x: 560, w: 22 };
  const SIGN_X = 95;

  const WEED_ZONE = { from: 2000, to: 2330 };
  const weed = { x: WEED_ZONE.to, vx: -70, active: false, cooldown: 0 };

  /* ---------- 4. Scenery, generated once from a fixed seed ---------- */
  function rng(seed) {
    return function () {
      seed |= 0;
      seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const R = rng(2026);

  // Keep the road clear where something is happening.
  const KEEP_CLEAR = []
    .concat(NPCS.map(function (n) { return n.x; }))
    .concat(COINS.map(function (c) { return c.x; }))
    .concat(PLATFORMS.map(function (p) { return p.x + p.w / 2; }))
    .concat(PITS.map(function (p) { return p.x + p.w / 2; }))
    .concat([FLAG_X, 36, SIGN_X, BLOCK.x, PUDDLE.x + 11]);

  function clearOf(x, pad) {
    return KEEP_CLEAR.every(function (k) { return Math.abs(k - x) > pad; });
  }

  function inPit(x) {
    for (let i = 0; i < PITS.length; i++) {
      if (x > PITS[i].x + 3 && x < PITS[i].x + PITS[i].w - 3) return PITS[i];
    }
    return null;
  }

  const CLOUD_SPAN = WORLD_W * 0.15 + 1200;
  const clouds = Array.from({ length: 18 }, function () {
    return { x: R() * CLOUD_SPAN, yf: R(), w: 18 + Math.round(R() * 30) };
  });

  const birds = Array.from({ length: 4 }, function (_, i) {
    return { x: i * 300 + R() * 200, yf: R(), speed: 14 + R() * 10 };
  });

  const hills = Array.from({ length: 20 }, function (_, i) {
    return { x: i * 100 + R() * 50, w: 110 + R() * 140, h: 18 + R() * 24, dark: R() > 0.5 };
  });

  const backTrees = Array.from({ length: 56 }, function (_, i) {
    return { x: i * 44 + R() * 30, h: 26 + R() * 18, pine: R() > 0.45 };
  });

  const frontTrees = Array.from({ length: 78 }, function (_, i) {
    return { x: i * 44 + R() * 30, h: 34 + R() * 26, pine: R() > 0.5 };
  }).filter(function (t) { return clearOf(t.x, 28); });

  // Three trees in Riot's stretch carry posters.
  let posters = 0;
  frontTrees.forEach(function (t) {
    if (t.x > 1760 && t.x < 2000 && posters < 3) { t.poster = true; posters++; }
  });

  const bushes = Array.from({ length: 52 }, function () {
    return { x: R() * (WORLD_W + 200), r: 4 + Math.round(R() * 4) };
  }).filter(function (b) { return clearOf(b.x, 18) && !inPit(b.x); });

  const pebbles = [];
  for (let x = 0; x < WORLD_W + 400; x += 7) {
    const px = x + Math.round(R() * 5);
    if (inPit(px)) continue;
    pebbles.push({ x: px, y: Math.round(R() * 11), w: 1 + Math.round(R()), light: R() > 0.4 });
  }

  const tufts = Array.from({ length: 170 }, function () {
    return { x: Math.round(R() * (WORLD_W + 200)), h: 2 + Math.round(R() * 2) };
  }).filter(function (t) { return !inPit(t.x); });

  /* ---------- 5. State ---------- */
  const game   = document.getElementById("game");
  const canvas = document.getElementById("stage");
  if (!game || !canvas || !canvas.getContext) return;
  const ctx = canvas.getContext("2d", { alpha: false });

  const hud      = document.getElementById("hud");
  const touch    = document.getElementById("touch");
  const speech   = document.getElementById("speech");
  const complete = document.getElementById("complete");
  const countEl  = hud.querySelector("[data-count]");
  const promptEl = hud.querySelector("[data-prompt]");
  const pauseBtn = hud.querySelector("[data-pause]");
  const nameEl   = document.getElementById("speechName");
  const fullEl   = speech.querySelector("[data-full]");
  const typedEl  = speech.querySelector("[data-typed]");
  const linkEl   = speech.querySelector("[data-link]");
  const closeBtn = speech.querySelector("[data-close]");
  const foundEl  = complete.querySelector("[data-found]");
  const missEl   = complete.querySelector("[data-missing]");
  const skillsEl = complete.querySelector("[data-skills]");
  const againBtn = complete.querySelector("[data-again]");
  const contLink = complete.querySelector("a");

  let W = 480, H = 240, G = H - 36;   // logical viewport and ground line
  let cam = 0;
  let clock = 0;                      // ambient clock, only advances when ambient() is true
  let last = 0, raf = 0, visible = true;

  const player = {
    x: 36, y: 0, vy: 0, dir: 1,
    walking: false, grounded: true, landed: false,
    frame: 0, animT: 0, squash: 0, dust: 0, blink: 0, lock: 0, jumping: false
  };
  const keys = { left: false, right: false };
  let jumpHeld = false, jumpQueued = false, jumpedOnce = false;

  const particles = [];

  let gameFocused = false;
  let hasMoved = false;
  let nearNpc = null;
  let found = 0;
  let speechOpen = false;
  let doneOpen = false;
  let done = false;
  let typing = false;
  let typeTimer = 0;
  let flashUntil = 0;
  let flashText = "";
  let promptText = "";
  let splashT = 0;

  function placePlayer() {
    player.x = 36;
    player.vy = 0;
    player.dir = 1;
    player.squash = 0;
    player.dust = 0;
    player.blink = 0;
    player.grounded = false;
    // Drop in from the sky, unless motion is reduced: then she is already here.
    if (ambient()) {
      player.y = -(G + 30);
      player.landed = false;
    } else {
      player.y = 0;
      player.landed = true;
      player.grounded = true;
    }
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    // Integer scale keeps the pixels square. Wide enough to see the road ahead.
    let scale = Math.max(2, Math.min(4, Math.floor(r.height / 220)));
    while (scale > 2 && r.width / scale < 180) scale--;
    W = Math.max(160, Math.round(r.width / scale));
    H = Math.round(r.height / scale);
    // Keep the road above the HUD (and the touch buttons), so nothing sits on top of the character.
    const reserve = (hud.offsetHeight + touch.offsetHeight + 40) / scale;
    G = H - Math.max(36, Math.round(reserve));
    canvas.width = W;
    canvas.height = H;
    ctx.imageSmoothingEnabled = false;
    if (!player.landed && player.y < -(G + 30)) player.y = -(G + 30);
  }

  /* ---------- 6. Input ---------- */
  function queueJump() {
    if (!jumpHeld) jumpQueued = true;
    jumpHeld = true;
  }

  function onKeyDown(e) {
    // Inside a button, link or dialog the keys keep their native job.
    const onControl = e.target !== game && e.target.closest("a, button, [role='dialog']");
    switch (e.key) {
      case "ArrowRight": case "d": case "D":
        if (!onControl) { keys.right = true; e.preventDefault(); }
        break;
      case "ArrowLeft": case "a": case "A":
        if (!onControl) { keys.left = true; e.preventDefault(); }
        break;
      case "ArrowUp": case "w": case "W": case " ":
        if (!onControl) { queueJump(); e.preventDefault(); }
        break;
      case "e": case "E":
        if (!onControl || e.target.closest("[role='dialog']")) { talk(); e.preventDefault(); }
        break;
      case "Enter":
        if (e.target === game) { talk(); e.preventDefault(); }
        break;
      case "Escape":
        if (speechOpen) closeSpeech();
        else if (doneOpen) closeComplete();
        break;
    }
  }

  function onKeyUp(e) {
    switch (e.key) {
      case "ArrowRight": case "d": case "D": keys.right = false; break;
      case "ArrowLeft":  case "a": case "A": keys.left = false; break;
      case "ArrowUp": case "w": case "W": case " ": jumpHeld = false; break;
    }
  }

  game.addEventListener("keydown", onKeyDown);
  game.addEventListener("keyup", onKeyUp);
  game.addEventListener("focusin", function () { gameFocused = true; });
  game.addEventListener("focusout", function (e) {
    if (!game.contains(e.relatedTarget)) {
      gameFocused = false;
      keys.left = keys.right = false;
      jumpHeld = false;
    }
  });

  // Touch buttons hold a direction while pressed.
  touch.querySelectorAll("[data-dir]").forEach(function (btn) {
    const dir = btn.dataset.dir;
    function press(e) { keys[dir] = true; e.preventDefault(); }
    function release() { keys[dir] = false; }
    btn.addEventListener("pointerdown", press);
    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointercancel", release);
    btn.addEventListener("pointerleave", release);
    btn.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  });
  const jumpBtn = touch.querySelector("[data-jump]");
  jumpBtn.addEventListener("pointerdown", function (e) { queueJump(); e.preventDefault(); });
  jumpBtn.addEventListener("pointerup", function () { jumpHeld = false; });
  jumpBtn.addEventListener("pointercancel", function () { jumpHeld = false; });
  jumpBtn.addEventListener("pointerleave", function () { jumpHeld = false; });
  touch.querySelector("[data-talk]").addEventListener("click", talk);

  closeBtn.addEventListener("click", closeSpeech);
  againBtn.addEventListener("click", reset);
  contLink.addEventListener("click", closeComplete);

  pauseBtn.addEventListener("click", function () {
    const paused = root.dataset.motion === "paused";
    if (paused) delete root.dataset.motion;
    else root.dataset.motion = "paused";
    pauseBtn.setAttribute("aria-pressed", String(!paused));
    pauseBtn.textContent = paused ? "Pause motion" : "Resume motion";
  });

  reduceQuery.addEventListener("change", function () {
    if (reduced() && !player.landed) { player.y = 0; player.landed = true; player.grounded = true; }
  });

  /* ---------- 7. Dialogue and the end screen ---------- */
  function talk() {
    if (doneOpen) return;
    if (speechOpen) {
      if (typing) finishTyping();
      else closeSpeech();
      return;
    }
    if (nearNpc && player.landed) openSpeech(nearNpc);
  }

  function openSpeech(npc) {
    speechOpen = true;
    keys.left = keys.right = false;
    nameEl.textContent = npc.name;
    fullEl.textContent = npc.text;          // screen readers get the whole line at once
    linkEl.href = npc.href;
    linkEl.textContent = npc.cta;
    typedEl.textContent = "";
    speech.hidden = false;

    if (ambient()) {
      // Typewriter: two characters a tick. E skips to the end.
      let i = 0;
      typing = true;
      window.clearInterval(typeTimer);
      typeTimer = window.setInterval(function () {
        i += 2;
        typedEl.textContent = npc.text.slice(0, i);
        if (i >= npc.text.length) finishTyping();
      }, 18);
    } else {
      typedEl.textContent = npc.text;
    }
    speech.focus();
  }

  function finishTyping() {
    window.clearInterval(typeTimer);
    typedEl.textContent = fullEl.textContent;
    typing = false;
  }

  function closeSpeech() {
    if (!speechOpen) return;
    finishTyping();
    speech.hidden = true;
    speechOpen = false;
    game.focus();
  }

  function openComplete() {
    done = true;
    doneOpen = true;
    keys.left = keys.right = false;
    foundEl.textContent = String(found);
    const left = SKILL_TOTAL - found;
    missEl.textContent = left === 0 ? "Full inventory." : left === 1 ? "One is hiding on the road." : left + " are still out there.";
    skillsEl.textContent = "";
    COINS.filter(function (c) { return c.got; }).forEach(function (c) {
      const li = document.createElement("li");
      li.textContent = c.label;
      skillsEl.appendChild(li);
    });
    complete.hidden = false;
    complete.focus();
  }

  function closeComplete() {
    if (!doneOpen) return;
    complete.hidden = true;
    doneOpen = false;
    game.focus();
  }

  function reset() {
    COINS.forEach(function (c) { c.got = false; c.pop = 0; c.rise = 0; });
    BLOCK.used = false;
    BLOCK.bump = 0;
    weed.active = false;
    weed.cooldown = 0;
    particles.length = 0;
    found = 0;
    countEl.textContent = "0";
    done = false;
    hasMoved = false;
    jumpedOnce = false;
    cam = 0;
    placePlayer();
    closeComplete();
  }

  function flash(text, ms) {
    flashText = text;
    flashUntil = performance.now() + (ms || 1200);
  }

  function setPrompt(text) {
    if (text === promptText) return;
    promptText = text;
    promptEl.textContent = text;
  }

  function nearAirCoin() {
    for (let i = 0; i < COINS.length; i++) {
      const c = COINS[i];
      if (!c.got && !c.secret && c.yOff < -20 && Math.abs(player.x - c.x) < 28) return true;
    }
    return false;
  }

  function updatePrompt(now) {
    if (speechOpen || doneOpen || !player.landed) { setPrompt(""); return; }
    if (flashUntil > now) { setPrompt(flashText); return; }
    if (nearNpc) { setPrompt((coarse ? "Talk to " : "E: talk to ") + nearNpc.name); return; }
    if (!hasMoved) {
      setPrompt(coarse ? "Walk, jump and talk with the buttons" : gameFocused
        ? "← → walk · Space jump · E talk"
        : "Click here, then ← → walk · Space jump");
      return;
    }
    if (!jumpedOnce && nearAirCoin()) { setPrompt(coarse ? "Jump for it" : "Space: jump for it"); return; }
    setPrompt("");
  }

  /* ---------- 8. Update ---------- */
  function spawn(x, y, n, color, speed) {
    if (!ambient()) return;
    for (let i = 0; i < n; i++) {
      if (particles.length > 40) particles.shift();
      particles.push({
        x: x + (Math.random() * 6 - 3), y: y,
        vx: (Math.random() * 2 - 1) * speed, vy: -(20 + Math.random() * speed),
        life: 0.5, color: color
      });
    }
  }

  function collect(c, now) {
    c.got = true;
    c.pop = 1;
    found += 1;
    countEl.textContent = String(found);
    flash("+ " + c.label, 1400);
    spawn(c.x, G + c.yOff, 6, "#ffd23f", 40);
  }

  function respawn(pit) {
    player.x = pit.x - 16;
    player.y = 0;
    player.vy = 0;
    player.grounded = true;
    player.blink = 1;
    flash("Mind the gap", 1200);
  }

  function update(dt, now) {
    const canMove = !speechOpen && !doneOpen;

    if (!player.landed) {
      // Intro drop.
      player.vy += GRAVITY * dt;
      player.y += player.vy * dt;
      if (player.y >= 0) {
        player.y = 0;
        player.vy = 0;
        player.landed = true;
        player.grounded = true;
        player.squash = 1;
        player.dust = 1;
      }
    } else {
      player.squash = Math.max(0, player.squash - dt * 7);
      player.dust   = Math.max(0, player.dust - dt * 3);
      player.blink  = Math.max(0, player.blink - dt * 1.2);

      // Horizontal (a spring launch holds you straight up for a moment)
      player.lock = Math.max(0, player.lock - dt);
      let vx = 0;
      if (canMove && player.lock <= 0) {
        if (keys.right) vx += 1;
        if (keys.left)  vx -= 1;
      }
      player.walking = vx !== 0;
      if (vx) {
        player.dir = vx;
        player.x += vx * WALK_V * dt;
        hasMoved = true;
      }
      player.x = Math.max(8, Math.min(WORLD_W - 8, player.x));

      // Jump
      if (jumpQueued && player.grounded && canMove) {
        player.vy = -JUMP_V;
        player.grounded = false;
        player.jumping = true;
        jumpedOnce = true;
      }
      jumpQueued = false;
      // Let go early for a short hop. Only for jumps you started yourself, never for a spring.
      if (player.jumping && !jumpHeld && player.vy < -70) player.vy = -70;

      // Vertical
      const prevY = player.y;
      player.vy += GRAVITY * dt;
      player.y += player.vy * dt;
      player.grounded = false;

      // Land on platforms (feet cross the top while falling).
      // A spring also fires when you simply walk onto it.
      for (let i = 0; i < PLATFORMS.length; i++) {
        const p = PLATFORMS[i];
        const over = player.x > p.x - 5 && player.x < p.x + p.w + 5;
        const landed = player.vy >= 0 && prevY <= p.top + 0.01 && player.y >= p.top;
        const walkedOn = p.spring && player.vy >= 0 && player.y >= p.top && player.y <= 0.5;
        if (over && (landed || walkedOn)) {
          player.y = p.top;
          player.vy = 0;
          player.grounded = true;
          if (p.spring) {
            player.vy = -SPRING_V;
            player.grounded = false;
            player.jumping = false;
            player.lock = 0.32;
            player.x = p.x + p.w / 2;   // launched straight up from the middle of the spring
            p.t = 1;
            flash("Boing", 800);
          }
        }
        if (p.spring && p.t > 0) p.t = Math.max(0, p.t - dt * 3);
      }

      // The block: stand on it, or hit it from below
      if (player.x > BLOCK.x - 6 && player.x < BLOCK.x + BLOCK.w + 6) {
        if (player.vy >= 0 && prevY <= BLOCK.top + 0.01 && player.y >= BLOCK.top) {
          player.y = BLOCK.top; player.vy = 0; player.grounded = true;
        } else if (player.vy < 0 && prevY - 20 >= BLOCK.bottom && player.y - 20 <= BLOCK.bottom) {
          player.y = BLOCK.bottom + 20;
          player.vy = 0;
          BLOCK.bump = 1;
          if (!BLOCK.used) {
            BLOCK.used = true;
            const secret = COINS[COINS.length - 1];
            secret.rise = 1;
            collect(secret, now);
          }
        }
      }
      if (BLOCK.bump > 0) BLOCK.bump = Math.max(0, BLOCK.bump - dt * 6);

      // Ground, or a pit
      if (player.y >= 0) {
        const pit = inPit(player.x);
        if (pit) {
          if (player.y > 48) respawn(pit);
        } else {
          if (!player.grounded && player.vy > 160) { player.squash = 0.6; player.dust = 0.6; }
          player.y = 0;
          player.vy = 0;
          player.grounded = true;
        }
      }

      // Walk cycle
      if (player.walking && player.grounded) {
        player.animT += dt;
        if (player.animT > 0.1) { player.animT = 0; player.frame = (player.frame + 1) % WALK_CYCLE.length; }
      } else {
        player.frame = 0;
        player.animT = 0;
      }

      // Puddle splash
      if (player.grounded && player.walking && Math.abs(player.x - (PUDDLE.x + PUDDLE.w / 2)) < PUDDLE.w / 2) {
        splashT += dt;
        if (splashT > 0.08) { splashT = 0; spawn(player.x, G + 2, 2, "#dff3ff", 30); }
      }
    }

    // Who is nearby
    nearNpc = null;
    for (let i = 0; i < NPCS.length; i++) {
      if (Math.abs(player.x - NPCS[i].x) < 22) { nearNpc = NPCS[i]; break; }
    }

    // Coins: inside the body box, with a little grace
    const feet = player.y;
    COINS.forEach(function (c) {
      if (!c.got && !c.secret && player.landed &&
          Math.abs(player.x - c.x) < 9 && c.yOff >= feet - 23 && c.yOff <= feet + 3) {
        collect(c, now);
      }
      if (c.got && c.pop > 0) c.pop = Math.max(0, c.pop - dt * 2.2);
    });

    // Tumbleweed
    if (player.landed && canMove) {
      if (!weed.active) {
        if (weed.cooldown > 0) weed.cooldown -= dt;
        else if (player.x > WEED_ZONE.from && player.x < WEED_ZONE.to - 60) { weed.active = true; weed.x = WEED_ZONE.to; }
      } else {
        weed.x += weed.vx * dt;
        if (weed.x < WEED_ZONE.from - 40) { weed.active = false; weed.cooldown = 2.5; }
        if (Math.abs(weed.x - player.x) < 9 && player.y > -12 && player.blink <= 0) {
          player.x = Math.max(8, player.x - 22);
          player.vy = -120;
          player.grounded = false;
          player.blink = 0.9;
          flash("Oof", 900);
        }
      }
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vy += 260 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    if (!done && player.landed && player.x >= FLAG_X - 6) openComplete();

    const target = Math.max(0, Math.min(WORLD_W - W, player.x - W * 0.38));
    cam = reduced() ? target : cam + (target - cam) * Math.min(1, dt * 7);

    updatePrompt(now);
  }

  /* ---------- 9. Draw ---------- */
  const TREE = {
    front: { trunk: "#7a4a2b", c1: "#2f7d32", c2: "#256628", c3: "#5ab35a" },
    back:  { trunk: "#4f3a2a", c1: "#3b7a4a", c2: "#2f6a3e", c3: "#4e9460" }
  };

  function layer(factor, fn) {
    ctx.save();
    ctx.translate(-Math.round(cam * factor), 0);
    fn(Math.round(cam * factor));
    ctx.restore();
  }

  function blob(cx, cy, r, color) {
    ctx.fillStyle = color;
    for (let yy = -r; yy <= r; yy += 2) {
      const hw = Math.round(Math.sqrt(Math.max(0, r * r - yy * yy)));
      if (hw) ctx.fillRect(cx - hw, cy + yy, hw * 2, 2);
    }
  }

  function drawCloud(x, y, w) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x, y + 4, w, 5);
    ctx.fillRect(x + 4, y + 1, Math.round(w * 0.55), 3);
    ctx.fillRect(x + Math.round(w * 0.5), y, Math.round(w * 0.3), 4);
    ctx.fillStyle = "#dcefff";
    ctx.fillRect(x + 2, y + 9, w - 4, 2);
  }

  function drawBird(x, y, flap) {
    ctx.fillStyle = "#2b3a4a";
    if (flap) {
      ctx.fillRect(x, y, 1, 1); ctx.fillRect(x + 1, y + 1, 1, 1); ctx.fillRect(x + 2, y + 2, 1, 1);
      ctx.fillRect(x + 3, y + 1, 1, 1); ctx.fillRect(x + 4, y, 1, 1);
    } else {
      ctx.fillRect(x + 1, y + 1, 1, 1); ctx.fillRect(x + 2, y + 2, 1, 1); ctx.fillRect(x + 3, y + 1, 1, 1);
    }
  }

  function drawHill(h) {
    ctx.fillStyle = h.dark ? "#6a9c57" : "#7fb069";
    const top = G - 10;
    for (let yy = 0; yy < h.h; yy += 2) {
      const hw = Math.round((h.w / 2) * Math.sqrt(1 - (yy / h.h) * (yy / h.h)));
      ctx.fillRect(Math.round(h.x - hw), top - yy, hw * 2, 2);
    }
  }

  function drawPine(x, base, h, P) {
    ctx.fillStyle = P.trunk;
    ctx.fillRect(x - 2, base - 7, 4, 7);
    const tierH = Math.round(h / 3.2);
    const maxW  = Math.round(h * 0.62);
    let y = base - 6;
    for (let i = 0; i < 3; i++) {
      const tw = maxW - i * Math.round(maxW * 0.22);
      ctx.fillStyle = i % 2 ? P.c2 : P.c1;
      for (let s = 0; s < tierH; s += 2) {
        const sw = Math.max(2, Math.round(tw * (1 - s / tierH)));
        ctx.fillRect(Math.round(x - sw / 2), y - s - 2, sw, 2);
      }
      y -= tierH - 4;
    }
  }

  function drawRound(x, base, h, P) {
    const trunkH = Math.round(h * 0.38);
    ctx.fillStyle = P.trunk;
    ctx.fillRect(x - 3, base - trunkH, 6, trunkH);
    const r  = Math.round(h * 0.34);
    const cy = base - trunkH - Math.round(r * 0.7);
    blob(x - Math.round(r * 0.55), cy + Math.round(r * 0.25), Math.round(r * 0.8), P.c2);
    blob(x + Math.round(r * 0.55), cy + Math.round(r * 0.25), Math.round(r * 0.8), P.c2);
    blob(x, cy, r, P.c1);
    blob(x - Math.round(r * 0.3), cy - Math.round(r * 0.3), Math.round(r * 0.45), P.c3);
  }

  function drawPoster(x, y) {
    ctx.fillStyle = "#ff4d5a"; ctx.fillRect(x, y, 5, 7);
    ctx.fillStyle = "#0b0b0e"; ctx.fillRect(x + 1, y + 2, 3, 1); ctx.fillRect(x + 1, y + 4, 3, 1);
  }

  function drawTree(t, base, P) {
    const x = Math.round(t.x), h = Math.round(t.h);
    if (t.pine) drawPine(x, base, h, P);
    else drawRound(x, base, h, P);
    if (t.poster) drawPoster(x - 2, base - (t.pine ? 7 : Math.round(h * 0.38)) + 1);
  }

  function drawGround(offset) {
    const x0 = offset - 8;
    const w  = W + 16;
    ctx.fillStyle = "#2e7d32"; ctx.fillRect(x0, G - 10, w, 2);     // far verge edge
    ctx.fillStyle = "#4caf50"; ctx.fillRect(x0, G - 8, w, 4);      // grass verge
    ctx.fillStyle = "#a67c52"; ctx.fillRect(x0, G - 4, w, 18);     // the pebble road
    ctx.fillStyle = "#6b4226"; ctx.fillRect(x0, G + 14, w, H - G); // earth below

    // Pits cut through everything
    for (let i = 0; i < PITS.length; i++) {
      const p = PITS[i];
      if (p.x + p.w < x0 || p.x > x0 + w) continue;
      ctx.fillStyle = "#1a1008"; ctx.fillRect(p.x, G - 10, p.w, H - G + 10);
      ctx.fillStyle = "#2b1a10"; ctx.fillRect(p.x + 2, G - 10, p.w - 4, 14);
      ctx.fillStyle = "#c4b59c"; ctx.fillRect(p.x - 2, G - 5, 3, 2); ctx.fillRect(p.x + p.w - 1, G - 6, 3, 2);
    }

    for (let i = 0; i < pebbles.length; i++) {
      const p = pebbles[i];
      if (p.x < x0 || p.x > x0 + w) continue;
      ctx.fillStyle = p.light ? "#d9cdb8" : "#c4b59c";
      ctx.fillRect(p.x, G - 2 + p.y, p.w + 1, 2);
    }
    ctx.fillStyle = "#2e7d32";
    for (let i = 0; i < tufts.length; i++) {
      const tf = tufts[i];
      if (tf.x < x0 || tf.x > x0 + w) continue;
      ctx.fillRect(tf.x, G - 8 - tf.h, 1, tf.h);
    }

    // Puddle
    ctx.fillStyle = "#9fd3f0"; ctx.fillRect(PUDDLE.x, G + 1, PUDDLE.w, 5);
    ctx.fillStyle = "#dff3ff"; ctx.fillRect(PUDDLE.x + 3, G + 2, 7, 1);

    // Signpost
    ctx.fillStyle = "#7a4a2b"; ctx.fillRect(SIGN_X, G - 16, 2, 16);
    ctx.fillStyle = "#0b0b0e"; ctx.fillRect(SIGN_X - 8, G - 27, 18, 12);
    ctx.fillStyle = "#e9c48a"; ctx.fillRect(SIGN_X - 7, G - 26, 16, 10);
    ctx.fillStyle = "#0b0b0e";
    ctx.fillRect(SIGN_X - 4, G - 22, 8, 2);
    ctx.fillRect(SIGN_X + 2, G - 24, 2, 2); ctx.fillRect(SIGN_X + 4, G - 22, 2, 2); ctx.fillRect(SIGN_X + 2, G - 20, 2, 2);
  }

  function drawPlatform(p) {
    if (p.spring) {
      const squash = Math.round(p.t * 3);
      ctx.fillStyle = "#0b0b0e"; ctx.fillRect(p.x - 1, G - 3, p.w + 2, 3);
      ctx.fillStyle = "#c9d1d9";
      ctx.fillRect(p.x + 2, G - 6 + squash, 2, 3 - squash + 1); ctx.fillRect(p.x + 6, G - 6 + squash, 2, 3 - squash + 1);
      ctx.fillStyle = "#ff4d5a"; ctx.fillRect(p.x - 1, G - 9 + squash, p.w + 2, 3);
      ctx.fillStyle = "#ffd23f"; ctx.fillRect(p.x + 1, G - 8 + squash, 2, 1);
      return;
    }
    const y = G + p.top;
    ctx.fillStyle = "#2e7d32"; ctx.fillRect(p.x, y, p.w, 2);
    ctx.fillStyle = "#4caf50"; ctx.fillRect(p.x, y + 2, p.w, 3);
    ctx.fillStyle = "#8a5a2b"; ctx.fillRect(p.x, y + 5, p.w, 6);
    ctx.fillStyle = "#5c3a1a"; ctx.fillRect(p.x, y + 11, p.w, 2);
    ctx.fillStyle = "#d9cdb8";
    for (let x = p.x + 3; x < p.x + p.w - 2; x += 9) ctx.fillRect(x, y + 7, 2, 2);
  }

  function drawBlock() {
    const y = G + BLOCK.top - Math.round(BLOCK.bump * 4);
    ctx.fillStyle = "#0b0b0e"; ctx.fillRect(BLOCK.x - 1, y - 1, BLOCK.w + 2, 12);
    ctx.fillStyle = BLOCK.used ? "#9aa3ad" : "#ffd23f"; ctx.fillRect(BLOCK.x, y, BLOCK.w, 10);
    ctx.fillStyle = BLOCK.used ? "#5f6873" : "#e0ad1f";
    ctx.fillRect(BLOCK.x, y, 1, 1); ctx.fillRect(BLOCK.x + BLOCK.w - 1, y, 1, 1);
    ctx.fillRect(BLOCK.x, y + 9, 1, 1); ctx.fillRect(BLOCK.x + BLOCK.w - 1, y + 9, 1, 1);
    if (!BLOCK.used) {
      // a question mark
      ctx.fillStyle = "#0b0b0e";
      ctx.fillRect(BLOCK.x + 3, y + 2, 4, 1); ctx.fillRect(BLOCK.x + 6, y + 3, 1, 2);
      ctx.fillRect(BLOCK.x + 5, y + 5, 1, 1); ctx.fillRect(BLOCK.x + 4, y + 6, 1, 1); ctx.fillRect(BLOCK.x + 4, y + 8, 1, 1);
    }
  }

  function drawFlag() {
    const x = FLAG_X;
    ctx.fillStyle = "#0b0b0e"; ctx.fillRect(x - 3, G - 2, 8, 3);
    ctx.fillStyle = "#c9d1d9"; ctx.fillRect(x, G - 46, 2, 44);
    ctx.fillStyle = "#ffd23f"; ctx.fillRect(x - 1, G - 49, 4, 3);
    const wave = ambient() ? Math.floor(clock * 3) % 2 : 0;
    ctx.fillStyle = "#ff4d5a";
    ctx.fillRect(x + 2, G - 46, 10, 8);
    ctx.fillRect(x + 12, G - 46 + wave, 3, 8);
    ctx.fillStyle = "#c42b36";
    ctx.fillRect(x + 2, G - 39, 13, 1);
  }

  function drawProp(n, bob) {
    if (n.prop === "bike") {
      ctx.drawImage(BIKE, Math.round(n.x + 8), G - BIKE.height + 1);
    } else if (n.prop === "flag") {
      const px = Math.round(n.x + 9);
      ctx.fillStyle = "#c9d1d9"; ctx.fillRect(px, G - 36 + bob, 2, 36 - bob);
      ctx.fillStyle = "#ff4d5a"; ctx.fillRect(px + 2, G - 36 + bob, 11, 7);
      ctx.fillStyle = "#0b0b0e"; ctx.fillRect(px + 4, G - 34 + bob, 7, 1); ctx.fillRect(px + 4, G - 32 + bob, 5, 1);
    }
  }

  function drawBubble(x, y) {
    const lift = ambient() ? Math.round(Math.sin(clock * 6) * 1.5) : 0;
    y += lift;
    ctx.fillStyle = "#0b0b0e";
    ctx.fillRect(x - 6, y - 13, 12, 12);
    ctx.fillRect(x - 1, y - 1, 3, 2);
    ctx.fillStyle = "#f6f1e8";
    ctx.fillRect(x - 5, y - 12, 10, 10);
    ctx.fillStyle = "#ff4d5a";
    ctx.fillRect(x - 1, y - 10, 2, 5);
    ctx.fillRect(x - 1, y - 4, 2, 2);
  }

  function drawCoin(c) {
    if (c.secret && !c.got) return;
    if (c.got && !(c.pop > 0)) return;
    const bob = ambient() ? Math.round(Math.sin(clock * 3 + c.x) * 2) : 0;
    let y = G + c.yOff + 4 + bob;
    let a = 1;
    if (c.got) { y -= Math.round((1 - c.pop) * 18); a = c.pop; }
    ctx.globalAlpha = a;
    ctx.fillStyle = "#e0ad1f";
    ctx.fillRect(c.x - 3, y - 8, 6, 8);
    ctx.fillRect(c.x - 4, y - 7, 8, 6);
    ctx.fillStyle = "#ffd23f";
    ctx.fillRect(c.x - 2, y - 7, 4, 6);
    ctx.fillRect(c.x - 3, y - 6, 6, 4);
    ctx.fillStyle = "#fff4b8";
    ctx.fillRect(c.x - 2, y - 6, 2, 2);
    ctx.fillStyle = "#e0ad1f";
    ctx.fillRect(c.x, y - 5, 1, 3);
    ctx.globalAlpha = 1;
  }

  function drawNpc(n) {
    const s   = n.sprite;
    const bob = ambient() && Math.sin(clock * 2.2 + n.x) > 0.6 ? -1 : 0;
    drawProp(n, bob);
    ctx.drawImage(s, Math.round(n.x - s.width / 2), G - s.height + bob);
    if (nearNpc === n && !speechOpen && !doneOpen) drawBubble(Math.round(n.x), G - s.height - 6 + bob);
  }

  function drawButterflies() {
    const base = NPCS[1].x + 22;
    for (let i = 0; i < 2; i++) {
      const bx = Math.round(base + Math.sin(clock * 1.3 + i * 2) * 12 + i * 10);
      const by = Math.round(G - 26 + Math.cos(clock * 2.1 + i) * 5);
      const open = Math.floor(clock * 8 + i) % 2 === 0;
      ctx.fillStyle = i ? "#ff4d5a" : "#ffd23f";
      if (open) { ctx.fillRect(bx - 2, by, 2, 2); ctx.fillRect(bx + 1, by, 2, 2); }
      else { ctx.fillRect(bx - 1, by, 1, 2); ctx.fillRect(bx + 1, by, 1, 2); }
      ctx.fillStyle = "#0b0b0e"; ctx.fillRect(bx, by, 1, 2);
    }
  }

  function drawWeed() {
    if (!weed.active) return;
    const x = Math.round(weed.x);
    const flip = ambient() ? Math.floor(clock * 10) % 2 : 0;
    ctx.save();
    ctx.translate(x, G - 1);
    ctx.scale(flip ? -1 : 1, 1);
    ctx.drawImage(WEED, -5, -WEED.height);
    ctx.restore();
  }

  function drawPlayer() {
    let s = VI_STAND;
    if (!player.grounded && player.landed) s = VI_JUMP;
    else if (player.walking) s = WALK_CYCLE[player.frame];
    const px = Math.round(player.x);
    const py = Math.round(G + player.y);

    if (!player.landed) {
      const sw = Math.max(2, Math.round(10 - Math.min(8, -player.y / 10)));
      ctx.fillStyle = "rgba(11, 11, 14, 0.25)";
      ctx.fillRect(px - Math.round(sw / 2), G - 2, sw, 2);
    }

    // Blink after a knock or a fall
    if (player.blink > 0 && Math.floor(player.blink * 12) % 2 === 1) return;

    const sq = player.squash;
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(player.dir * (1 + 0.2 * sq), 1 - 0.2 * sq);
    ctx.drawImage(s, -Math.round(s.width / 2), -s.height);
    ctx.restore();

    if (player.dust > 0) {
      const d = Math.round((1 - player.dust) * 10);
      ctx.globalAlpha = player.dust;
      ctx.fillStyle = "#d9cdb8";
      ctx.fillRect(px - 8 - d, py - 3, 3, 2);
      ctx.fillRect(px + 5 + d, py - 3, 3, 2);
      ctx.fillRect(px - 1, py - 5 - Math.round(d / 2), 2, 2);
      ctx.globalAlpha = 1;
    }
  }

  function drawParticles() {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      ctx.globalAlpha = Math.max(0, p.life * 2);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  function draw() {
    // Sky in three flat bands.
    ctx.fillStyle = "#6ec6ff"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#8fd3ff"; ctx.fillRect(0, G - 78, W, 78);
    ctx.fillStyle = "#bfe8ff"; ctx.fillRect(0, G - 40, W, 40);

    layer(0.15, function (offset) {
      const drift = ambient() ? clock * 3 : 0;
      for (let i = 0; i < clouds.length; i++) {
        const c = clouds[i];
        const x = Math.round(((c.x + drift) % CLOUD_SPAN) - 100);
        if (x + c.w < offset - 4 || x > offset + W + 4) continue;
        drawCloud(x, Math.round(12 + c.yf * Math.max(20, G - 130)), c.w);
      }
    });

    layer(0.4, function (offset) {
      const span = WORLD_W * 0.4 + W + 300;
      for (let i = 0; i < birds.length; i++) {
        const b = birds[i];
        const x = Math.round(((b.x + (ambient() ? clock * b.speed : 0)) % span) - 60);
        if (x < offset - 6 || x > offset + W + 6) continue;
        drawBird(x, Math.round(G - 100 - b.yf * 50), ambient() ? Math.floor(clock * 6 + i) % 2 : 0);
      }
    });

    layer(0.3, function (offset) {
      for (let i = 0; i < hills.length; i++) {
        const h = hills[i];
        if (h.x + h.w < offset || h.x - h.w > offset + W) continue;
        drawHill(h);
      }
      ctx.fillStyle = "#7fb069";
      ctx.fillRect(offset - 8, G - 12, W + 16, 4);
    });

    layer(0.6, function (offset) {
      for (let i = 0; i < backTrees.length; i++) {
        const t = backTrees[i];
        if (t.x < offset - 40 || t.x > offset + W + 40) continue;
        drawTree(t, G - 9, TREE.back);
      }
    });

    layer(1, function (offset) {
      drawGround(offset);
      for (let i = 0; i < frontTrees.length; i++) {
        const t = frontTrees[i];
        if (t.x < offset - 50 || t.x > offset + W + 50) continue;
        drawTree(t, G - 6, TREE.front);
      }
      for (let i = 0; i < bushes.length; i++) {
        const b = bushes[i];
        if (b.x < offset - 20 || b.x > offset + W + 20) continue;
        blob(Math.round(b.x), G - 6 - b.r + 2, b.r, "#2f7d32");
        blob(Math.round(b.x) - 2, G - 6 - b.r, Math.max(2, b.r - 2), "#5ab35a");
      }
      for (let i = 0; i < PLATFORMS.length; i++) drawPlatform(PLATFORMS[i]);
      drawBlock();
      drawFlag();
      if (ambient()) drawButterflies();
      for (let i = 0; i < COINS.length; i++) drawCoin(COINS[i]);
      for (let i = 0; i < NPCS.length; i++) {
        const n = NPCS[i];
        if (n.x < offset - 40 || n.x > offset + W + 40) continue;
        drawNpc(n);
      }
      drawWeed();
      drawPlayer();
      drawParticles();
    });
  }

  /* ---------- 10. Loop, visibility, boot ---------- */
  function loop(now) {
    raf = 0;
    if (!visible) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    if (ambient()) clock += dt;
    update(dt, now);
    draw();
    raf = window.requestAnimationFrame(loop);
  }

  function start() {
    if (raf) return;
    last = performance.now();
    raf = window.requestAnimationFrame(loop);
  }

  // Stop drawing while the game is scrolled out of view.
  new IntersectionObserver(function (entries) {
    visible = entries[0].isIntersecting;
    if (visible) start();
  }, { threshold: 0.05 }).observe(game);

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  ro.observe(hud);
  ro.observe(touch);

  resize();
  placePlayer();
  hud.hidden = false;
  touch.hidden = false;
  start();

  /* ---------- 11. Page extras ---------- */

  // Character portraits on the cards: the same sprites, a slice of the same world.
  const PORTRAITS = { bolt: NPCS[0], serif: NPCS[1], alf: NPCS[2], riot: NPCS[3] };
  document.querySelectorAll("[data-portrait]").forEach(function (fig) {
    const n = PORTRAITS[fig.dataset.portrait];
    if (!n) return;
    const c = document.createElement("canvas");
    c.width = 50; c.height = 30;
    c.setAttribute("aria-hidden", "true");
    const g = c.getContext("2d");
    const ground = 24;
    g.fillStyle = "#6ec6ff"; g.fillRect(0, 0, 50, 30);
    g.fillStyle = "#bfe8ff"; g.fillRect(0, ground - 10, 50, 10);
    g.fillStyle = "#ffffff"; g.fillRect(4, 4, 12, 3); g.fillRect(7, 2, 5, 2); g.fillRect(34, 7, 10, 3);
    g.fillStyle = "#2e7d32"; g.fillRect(0, ground - 2, 50, 2);
    g.fillStyle = "#4caf50"; g.fillRect(0, ground, 50, 6);
    const cx = n.prop ? 18 : 25;
    if (n.prop === "bike") g.drawImage(BIKE, cx + 8, ground - BIKE.height + 1);
    if (n.prop === "flag") {
      g.fillStyle = "#c9d1d9"; g.fillRect(cx + 9, ground - 23, 2, 23);
      g.fillStyle = "#ff4d5a"; g.fillRect(cx + 11, ground - 23, 11, 6);
    }
    g.drawImage(n.sprite, cx - Math.round(n.sprite.width / 2), ground - n.sprite.height);
    fig.insertBefore(c, fig.firstChild);
  });

  // The contact form. Posts JSON to Web3Forms, exactly as their docs describe.
  // If the service cannot be reached, the visitor's mail app opens with both
  // addresses and every part already filled in, so nothing is ever lost.
  const form = document.querySelector("#contact form");
  if (form) {
    const status = form.querySelector("[data-status]");
    const button = form.querySelector("button[type='submit']");
    const key = form.elements.access_key ? form.elements.access_key.value : "";
    const configured = key && key.indexOf("YOUR_") !== 0;

    function mailFallback() {
      const f = form.elements;
      const body = [
        "From: " + f.name.value + " <" + f.email.value + ">", "",
        "01 What I'm building: " + f.building.value,
        "02 My deadline: " + f.deadline.value,
        "03 \"Done\" means: " + f.done.value
      ].join("\n");
      window.location.href = "mailto:vi@vitek.digital?cc=viowhite92@gmail.com&subject=" +
        encodeURIComponent("New message from the road") + "&body=" + encodeURIComponent(body);
    }

    form.addEventListener("submit", function (e) {
      if (!configured) {
        e.preventDefault();
        mailFallback();
        status.textContent = "Opening your mail app with everything filled in.";
        return;
      }
      if (!window.fetch || !window.FormData) return;   // plain POST, then the redirect page
      e.preventDefault();

      const data = {};
      new FormData(form).forEach(function (value, name) { data[name] = value; });
      delete data.redirect;    // only for the non-JS submission
      delete data.botcheck;    // the honeypot stays empty

      function post(payload) {
        return window.fetch(form.action, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Accept": "application/json" },
          body: JSON.stringify(payload)
        }).then(function (r) {
          return r.json().then(function (d) { return { ok: r.ok && d.success, message: d.message || ("HTTP " + r.status) }; });
        });
      }

      status.textContent = "Sending";
      button.disabled = true;

      // One post per inbox: the vitek key, then the Gmail key when it is set.
      const copyKey = form.dataset.copyKey;
      const sends = [post(data)];
      if (copyKey) sends.push(post(Object.assign({}, data, { access_key: copyKey })).catch(function () { return { ok: false }; }));

      Promise.all(sends)
        .then(function (results) {
          if (!results[0].ok) throw new Error(results[0].message);
          status.textContent = "Sent. Vi reads everything.";
          form.reset();
        })
        .catch(function (err) {
          status.textContent = "The mail service said: " + (err && err.message ? err.message : "no answer") + ". Opening your mail app instead.";
          mailFallback();
        })
        .then(function () { button.disabled = false; });
    });
  }

  // Scroll reveal fallback for browsers without scroll-driven animations.
  if (!(window.CSS && CSS.supports && CSS.supports("animation-timeline: view()"))) {
    const targets = document.querySelectorAll("#work article, #about ol li, #skills ul li, #archive li, #contact > div");
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.dataset.seen = ""; io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    targets.forEach(function (t) { io.observe(t); });
  }
})();
