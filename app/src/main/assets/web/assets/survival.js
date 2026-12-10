/* Survival Sandbox – core: needs, resources, backpack, crafting, autosave (+ extension API for later stages) */
(function () {
  "use strict";
  var KEY = "sb_save_v1";
  var FA = function (n) { return String(Math.round(n)).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; }); };
  var RES = {
    wood:  { n: "چوب", i: "🪵", w: 1,   p: 4 },
    stone: { n: "سنگ", i: "🪨", w: 1.5, p: 5 },
    iron:  { n: "آهن", i: "🔩", w: 1.5, p: 12 },
    cloth: { n: "پارچه", i: "🧵", w: 0.4, p: 8 },
    elec:  { n: "قطعهٔ الکترونیکی", i: "🔌", w: 0.4, p: 25 },
    fuel:  { n: "باروت", i: "🧨", w: 1,   p: 15 },
    dirt:  { n: "خاک", i: "🟫", w: 0.3, p: 1 },
    coal:  { n: "زغال‌سنگ", i: "⬛", w: 0.8, p: 9 },
    food:  { n: "کنسرو و خوراکی", i: "🥫", w: 0.5, p: 6, use: { hunger: 30 } },
    water: { n: "بطری آب", i: "💧", w: 0.8, p: 5, use: { thirst: 35 } },
    meds:  { n: "دارو", i: "💊", w: 0.2, p: 20, use: { hp: 35 } },
    bandage: { n: "باند", i: "🩹", w: 0.2, p: 14, use: { hp: 25 } },
    medkit:  { n: "کیت درمان", i: "🧰", w: 0.6, p: 60, use: { hp: 80 } },
    meal:    { n: "غذای پخته", i: "🍲", w: 0.6, p: 22, use: { hunger: 65, energy: 10 } },
    drink:   { n: "نوشیدنی انرژی‌زا", i: "🧃", w: 0.5, p: 18, use: { energy: 40, thirst: 15 } },
    repair:  { n: "کیت تعمیر خودرو", i: "🔧", w: 1.5, p: 45, use: { car: 55 } }
  };
  var TOOLS = {
    axe:  { n: "تبر", i: "🪓", d: "چوب دو برابر، قطع سریع درخت" },
    pick: { n: "کلنگ", i: "⛏️", d: "سنگ و آهن دو برابر" },
    bag1: { n: "کولهٔ بزرگ", i: "🎒", d: "ظرفیت حمل +۴۰" },
    bag2: { n: "کولهٔ نظامی", i: "🪖", d: "ظرفیت حمل +۸۰", need: "bag1" },
    bed:  { n: "کیسه‌خواب", i: "🛏️", d: "امکان خوابیدن و بازیابی انرژی" },
    filt: { n: "فیلتر آب", i: "🚰", d: "آب بیشتر از چاه و بشکه" }
  };
  var RECIPES = [
    { id: "bandage", out: { bandage: 1 }, cost: { cloth: 2 } },
    { id: "medkit", out: { medkit: 1 }, cost: { cloth: 2, meds: 1, elec: 1 } },
    { id: "meal", out: { meal: 1 }, cost: { food: 2, wood: 1 } },
    { id: "drink", out: { drink: 1 }, cost: { food: 1, water: 1 } },
    { id: "repair", out: { repair: 1 }, cost: { iron: 3, elec: 1 } },
    { id: "ammo_sg", out: { _ammo: ["shotgun", 6] }, cost: { iron: 2, fuel: 1 }, n: "۶ فشنگ شاتگان", i: "🔴" },
    { id: "ammo_smg", out: { _ammo: ["smg", 30] }, cost: { iron: 3, fuel: 1 }, n: "۳۰ فشنگ مسلسل", i: "🟡" },
    { id: "axe", tool: "axe", cost: { wood: 3, stone: 2 } },
    { id: "pick", tool: "pick", cost: { wood: 2, iron: 3 } },
    { id: "bed", tool: "bed", cost: { cloth: 5, wood: 2 } },
    { id: "filt", tool: "filt", cost: { cloth: 2, stone: 2, elec: 1 } },
    { id: "bag1", tool: "bag1", cost: { cloth: 6, iron: 2 } },
    { id: "bag2", tool: "bag2", cost: { cloth: 10, iron: 4, elec: 2 } }
  ];
  /* world resource nodes */
  var NODES = {
    tree:   { n: "درخت", hp: 4, give: [["wood", 2, 3]], tool: "axe" },
    rock:   { n: "صخره", hp: 4, give: [["stone", 2, 3], ["iron", 0, 1]], tool: "pick" },
    scrap:  { n: "تودهٔ آهن‌قراضه", hp: 3, give: [["iron", 1, 2], ["elec", 0, 1]], tool: "pick" },
    wreck:  { n: "ماشین اوراقی", hp: 3, give: [["iron", 1, 2], ["fuel", 0, 1], ["cloth", 0, 1]] },
    bush:   { n: "بوتهٔ تمشک", hp: 2, give: [["food", 1, 2]] },
    barrel: { n: "بشکهٔ آب باران", hp: 2, give: [["water", 1, 2]], tool: "filt" },
    locker: { n: "کمد رهاشده", hp: 2, give: [["cloth", 1, 2], ["meds", 0, 1], ["food", 0, 1]] },
    box:    { n: "جعبهٔ برق", hp: 2, give: [["elec", 1, 2], ["iron", 0, 1]] }
  };

  var S = load();
  function fresh() {
    return { v: 1, hunger: 90, thirst: 90, energy: 100, inv: { food: 3, water: 3, meds: 1, bandage: 1 }, tools: {}, stats: { gathered: 0, crafted: 0, days: 1 }, clock: 8 * 60, tt: 0 };
  }
  function load() {
    try { var s = JSON.parse(localStorage.getItem(KEY) || "null"); if (s && s.v === 1) { s.inv = s.inv || {}; s.tools = s.tools || {}; s.stats = s.stats || { gathered: 0, crafted: 0, days: 1 }; if (s.clock == null) s.clock = 480; return s; } } catch (e) {}
    return fresh();
  }
  var dirty = false, lastSave = 0;
  function save(force) {
    var now = Date.now();
    if (!force && (!dirty || now - lastSave < 4000)) return;
    try { localStorage.setItem(KEY, JSON.stringify(S)); dirty = false; lastSave = now; } catch (e) {}
  }
  document.addEventListener("visibilitychange", function () { if (document.hidden) save(true); });
  window.addEventListener("pagehide", function () { save(true); });

  var MOD = { decay: 1, carry: 0, yieldP: 0, drain: 1, regen: 1 };
  function cap() { return 50 + (S.tools.bag1 ? 40 : 0) + (S.tools.bag2 ? 80 : 0) + MOD.carry; }
  function load_() { var t = 0; for (var k in S.inv) if (RES[k]) t += (S.inv[k] || 0) * RES[k].w; return t; }
  function add(k, n) { S.inv[k] = (S.inv[k] || 0) + n; if (S.inv[k] <= 0) delete S.inv[k]; dirty = true; }
  function emit(ev, a, b) { for (var i = 0; i < SBL.length; i++) { try { SBL[i](ev, a, b); } catch (e) {} } }
  var SBL = [];
  function clamp(v) { return Math.max(0, Math.min(100, v)); }

  /* ---------- per-run world nodes ---------- */
  var G = null, run = null;
  function rnd(seed) { var x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function newRun(o) {
    run = { o: o, seed: Math.random() * 1000, nodes: [], nextK: 1, dead: false, sleepT: 0, tick: 0 };
  }
  function genNodes(o, focusX) {
    var SEG = 13;
    while (run.nextK * SEG < focusX + 70) {
      var k = run.nextK++, r = rnd(k + run.seed);
      if (r > 0.62) continue;
      var x = k * SEG + 2 + rnd(k * 3.1 + run.seed) * 8, q = rnd(k * 7.7 + run.seed), type, Z = ZONES[zoneAt(x)].w, acc = 0, tot = 0;
      for (var zk in Z) tot += Z[zk];
      q *= tot; for (var zk2 in Z) { acc += Z[zk2]; if (q < acc) { type = zk2; break; } }
      if (!type) type = "rock";
      var blocked = false;
      if (o.obst) for (var i = 0; i < o.obst.length; i++) { var ob = o.obst[i]; if (ob.alive && Math.abs(ob.x - x) < ob.w * 0.5 + 1.2) { blocked = true; break; } }
      if (blocked) continue;
      run.nodes.push({ t: type, x: x, hp: NODES[type].hp, max: NODES[type].hp, s: rnd(k * 1.37 + run.seed), shk: 0 });
    }
    var lo = focusX - 70;
    if (run.nodes.length && run.nodes[0].x < lo) run.nodes = run.nodes.filter(function (n) { return n.x > lo; });
  }

  var ZONES = [
    { n: "حومهٔ جنگلی", to: 450, w: { tree: 30, bush: 16, rock: 14, scrap: 8, wreck: 8, barrel: 9, locker: 8, box: 7 } },
    { n: "شهر متروکه", to: 1050, w: { tree: 10, bush: 7, rock: 10, scrap: 14, wreck: 16, barrel: 10, locker: 20, box: 13 } },
    { n: "منطقهٔ صنعتی", to: 1800, w: { tree: 5, bush: 4, rock: 18, scrap: 24, wreck: 14, barrel: 8, locker: 9, box: 18 } },
    { n: "سرزمین سوخته", to: 1e9, w: { tree: 3, bush: 3, rock: 22, scrap: 20, wreck: 22, barrel: 6, locker: 12, box: 12 } }
  ];
  function zoneAt(x) { for (var i = 0; i < ZONES.length; i++) if (x < ZONES[i].to) return i; return ZONES.length - 1; }

  /* ---------- drawing (inside the game's side view) ---------- */
  function drawNode(c, nd, X, Y, s, night) {
    var sx = X(nd.x + (nd.shk > 0 ? Math.sin(nd.shk * 60) * 0.06 : 0)), gy = Y(run.o.height(nd.x)), u = s, dep = nd.hp <= 0, sd = nd.s;
    c.save();
    c.globalAlpha = 1;
    // contact shadow
    c.fillStyle = "rgba(0,0,0,0.28)"; c.beginPath(); c.ellipse(sx, gy + u * 0.05, u * 0.9, u * 0.14, 0, 0, 6.283); c.fill();
    if (nd.t === "tree") {
      var h = (2.6 + sd * 1.4) * u;
      c.fillStyle = "#3b2a1e"; c.beginPath(); c.moveTo(sx - u * 0.16, gy); c.lineTo(sx - u * 0.09, gy - (dep ? u * 0.5 : h * 0.62)); c.lineTo(sx + u * 0.09, gy - (dep ? u * 0.5 : h * 0.62)); c.lineTo(sx + u * 0.18, gy); c.fill();
      if (dep) { c.fillStyle = "#6d4c33"; c.beginPath(); c.ellipse(sx, gy - u * 0.5, u * 0.1, u * 0.04, 0, 0, 6.283); c.fill(); }
      else {
        var cols = ["#1f3b2a", "#2a4d33", "#355c3a"];
        for (var i = 0; i < 3; i++) { c.fillStyle = cols[i]; c.beginPath(); c.moveTo(sx - u * (1.05 - i * 0.22), gy - h * (0.38 + i * 0.2)); c.lineTo(sx, gy - h * (0.78 + i * 0.12)); c.lineTo(sx + u * (1.05 - i * 0.22), gy - h * (0.38 + i * 0.2)); c.fill(); }
        c.fillStyle = "rgba(255,140,60,0.18)"; c.beginPath(); c.moveTo(sx, gy - h * 1.02); c.lineTo(sx + u * 0.6, gy - h * 0.62); c.lineTo(sx + u * 0.1, gy - h * 0.66); c.fill();
      }
    } else if (nd.t === "rock") {
      var k = dep ? 0.45 : 1;
      c.fillStyle = "#5d5a57"; c.beginPath(); c.moveTo(sx - u * 0.9 * k, gy); c.lineTo(sx - u * 0.6 * k, gy - u * 0.75 * k); c.lineTo(sx + u * 0.1 * k, gy - u * 0.95 * k); c.lineTo(sx + u * 0.75 * k, gy - u * 0.5 * k); c.lineTo(sx + u * 0.85 * k, gy); c.fill();
      c.fillStyle = "#7d7873"; c.beginPath(); c.moveTo(sx - u * 0.6 * k, gy - u * 0.75 * k); c.lineTo(sx + u * 0.1 * k, gy - u * 0.95 * k); c.lineTo(sx, gy - u * 0.45 * k); c.fill();
      if (!dep) { c.fillStyle = "#a0623a"; c.fillRect(sx + u * 0.25, gy - u * 0.42, u * 0.12, u * 0.08); }
    } else if (nd.t === "scrap") {
      var k2 = dep ? 0.4 : 1;
      c.fillStyle = "#3a3633"; c.beginPath(); c.moveTo(sx - u * 1.1 * k2, gy); c.quadraticCurveTo(sx - u * 0.2, gy - u * 1.1 * k2, sx + u * 1.1 * k2, gy); c.fill();
      c.strokeStyle = "#8a4b2a"; c.lineWidth = Math.max(1, u * 0.08); c.beginPath(); c.moveTo(sx - u * 0.6 * k2, gy - u * 0.3 * k2); c.lineTo(sx + u * 0.5 * k2, gy - u * 0.7 * k2); c.moveTo(sx - u * 0.1, gy - u * 0.2); c.lineTo(sx + u * 0.3 * k2, gy - u * 0.55 * k2); c.stroke();
      c.fillStyle = "#6b6560"; c.fillRect(sx - u * 0.3 * k2, gy - u * 0.62 * k2, u * 0.5 * k2, u * 0.16 * k2);
    } else if (nd.t === "wreck") {
      c.fillStyle = dep ? "#2b2420" : "#5a3a28"; c.beginPath(); c.moveTo(sx - u * 1.5, gy - u * 0.25); c.lineTo(sx - u * 1.4, gy - u * 0.75); c.lineTo(sx - u * 0.6, gy - u * 0.85); c.lineTo(sx - u * 0.3, gy - u * 1.3); c.lineTo(sx + u * 0.7, gy - u * 1.3); c.lineTo(sx + u * 1.1, gy - u * 0.8); c.lineTo(sx + u * 1.55, gy - u * 0.7); c.lineTo(sx + u * 1.5, gy - u * 0.2); c.fill();
      c.fillStyle = "#1b1b1d"; c.fillRect(sx - u * 0.15, gy - u * 1.2, u * 0.7, u * 0.35);
      c.fillStyle = "#151515"; c.beginPath(); c.arc(sx - u * 0.9, gy - u * 0.15, u * 0.3, 0, 6.283); c.arc(sx + u * 0.95, gy - u * 0.15, u * 0.3, 0, 6.283); c.fill();
      c.fillStyle = "rgba(160,80,40,0.55)"; c.fillRect(sx - u * 1.2, gy - u * 0.7, u * 0.5, u * 0.12);
    } else if (nd.t === "bush") {
      c.fillStyle = "#263f27"; c.beginPath(); c.arc(sx - u * 0.35, gy - u * 0.35, u * 0.42, 0, 6.283); c.arc(sx + u * 0.3, gy - u * 0.4, u * 0.46, 0, 6.283); c.arc(sx, gy - u * 0.62, u * 0.4, 0, 6.283); c.fill();
      if (!dep) { c.fillStyle = "#b8283a"; for (var b = 0; b < 7; b++) { c.beginPath(); c.arc(sx + (rnd(b + sd * 9) - 0.5) * u * 1.1, gy - u * (0.25 + rnd(b * 2 + sd) * 0.6), u * 0.07, 0, 6.283); c.fill(); } }
    } else if (nd.t === "barrel") {
      c.fillStyle = dep ? "#30404a" : "#2f5d7a"; c.fillRect(sx - u * 0.38, gy - u * 1.05, u * 0.76, u * 1.05);
      c.fillStyle = "rgba(0,0,0,0.3)"; c.fillRect(sx - u * 0.38, gy - u * 0.75, u * 0.76, u * 0.07); c.fillRect(sx - u * 0.38, gy - u * 0.35, u * 0.76, u * 0.07);
      c.fillStyle = "rgba(255,255,255,0.12)"; c.fillRect(sx - u * 0.3, gy - u * 1.0, u * 0.1, u * 0.95);
      if (!dep) { c.fillStyle = "#7cc4e8"; c.beginPath(); c.ellipse(sx, gy - u * 1.05, u * 0.36, u * 0.08, 0, 0, 6.283); c.fill(); }
    } else if (nd.t === "locker") {
      c.fillStyle = "#4a5249"; c.fillRect(sx - u * 0.45, gy - u * 1.6, u * 0.9, u * 1.6);
      c.strokeStyle = "#2b302a"; c.lineWidth = Math.max(1, u * 0.04); c.strokeRect(sx - u * 0.45, gy - u * 1.6, u * 0.9, u * 1.6); c.beginPath(); c.moveTo(sx, gy - u * 1.6); c.lineTo(sx, gy); c.stroke();
      c.fillStyle = "#8a8f86"; for (var v = 0; v < 3; v++) c.fillRect(sx - u * 0.35, gy - u * (1.45 - v * 0.1), u * 0.25, u * 0.04);
      if (dep) { c.fillStyle = "#1c1f1b"; c.fillRect(sx + u * 0.02, gy - u * 1.56, u * 0.4, u * 1.52); }
    } else if (nd.t === "box") {
      c.fillStyle = "#3f4650"; c.fillRect(sx - u * 0.12, gy - u * 1.2, u * 0.24, u * 1.2);
      c.fillStyle = "#59616b"; c.fillRect(sx - u * 0.5, gy - u * 1.9, u * 1.0, u * 0.75);
      c.fillStyle = dep ? "#333" : "#e6b422"; c.beginPath(); c.moveTo(sx, gy - u * 1.78); c.lineTo(sx - u * 0.12, gy - u * 1.52); c.lineTo(sx + u * 0.02, gy - u * 1.52); c.lineTo(sx - u * 0.06, gy - u * 1.3); c.lineTo(sx + u * 0.14, gy - u * 1.6); c.lineTo(sx, gy - u * 1.6); c.fill();
    }
    if (night) { c.fillStyle = "rgba(20,14,30,0.18)"; }
    c.restore();
  }

  var SB = {
    hold: false,
    back: function (c, o, X, Y, x0, x1, s, W, H) {
      try {
        if (!run || run.o !== o) return;
        for (var i = 0; i < run.nodes.length; i++) { var nd = run.nodes[i]; if (nd.x > x0 - 2 && nd.x < x1 + 2) drawNode(c, nd, X, Y, s); }
        // night tint follows the survival clock (dusk/dawn)
        var hr = S.clock / 60, dark = hr >= 20 || hr < 5 ? 0.34 : hr >= 18 ? (hr - 18) / 2 * 0.34 : hr < 7 ? (7 - hr) / 2 * 0.34 : 0;
        run.dark = dark;
        for (var j = 0; j < EXT.length; j++) if (EXT[j].back) EXT[j].back(c, o, X, Y, x0, x1, s, W, H);
      } catch (e) {}
    },
    crate: function (o, p) {
      try {
        var pool = ["cloth", "food", "water", "meds", "iron", "elec", "fuel", "wood"], got = [];
        var n = p.big ? 3 : 2;
        for (var i = 0; i < n; i++) { var k = pool[(Math.random() * pool.length) | 0], q = 1 + ((Math.random() * 2) | 0); if (tryAdd(k, q)) got.push("+" + FA(q) + " " + RES[k].n); }
        if (got.length) toast("📦 صندوق: " + got.join("، "));
      } catch (e) {}
    },
    frame: function (o, dt, live, W, H, ctx) {
      try { frame(o, dt, live, W, H); if (ctx && run && run.dark > 0.01) { ctx.fillStyle = 'rgba(8,10,28,' + run.dark.toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); } } catch (e) { if (!SB._err) { SB._err = 1; console.warn("SB", e); } }
      for (var j = 0; j < EXT.length; j++) { try { EXT[j].frame && EXT[j].frame(o, dt, live, W, H, ctx); } catch (e) { if (!EXT[j]._err) { EXT[j]._err = 1; console.warn("SBX", e); } } }
    }
  };
  window.__SB = SB;
  var EXT = [], ACTS = [], TABS = [];

  function tryAdd(k, q) {
    var room = cap() - load_();
    var fit = Math.min(q, Math.floor(room / RES[k].w + 1e-6));
    if (fit <= 0) { toast("کوله‌پشتی پر است! وسایل را مصرف یا سبک کن"); return 0; }
    add(k, fit); S.stats.gathered += fit; emit("gain", k, fit);
    if (fit < q) toast("کوله‌پشتی پر شد");
    return fit;
  }

  /* ---------- simulation ---------- */
  var lastSeen = 0, hudOn = false;
  function nearNode(o) {
    if (!o.svOnFoot || !run) return null;
    var P = o.pl, best = null, bd = 1.9;
    for (var i = 0; i < run.nodes.length; i++) { var nd = run.nodes[i]; if (nd.hp <= 0) continue; var d = Math.abs(nd.x - P.x); if (d < bd && Math.abs(P.y - o.height(nd.x)) < 2.6) { bd = d; best = nd; } }
    return best;
  }
  function frame(o, dt, live, W, H) {
    lastSeen = performance.now();
    if (!run || run.o !== o) { newRun(o); ensureUI(); }
    if (!o.onEvent || !o.onEvent.__sb) {
      var orig = o.onEvent, w = function (ev, a) { try { if (ev === "zombie_kill") onKill(o); } catch (e) {} return orig ? orig.apply(this, arguments) : void 0; };
      w.__sb = 1; o.onEvent = w;
    }
    showHud(true);
    var vis = live || SB.hold; if (root._vis !== vis) { root._vis = vis; root.style.visibility = vis ? 'visible' : 'hidden'; }
    var P = o.pl, foc = o.svOnFoot ? P.x : o.chassis.getPosition().x;
    genNodes(o, foc);
    dt = Math.min(dt || 0, 0.1);
    if (live && !o.ended && !SB.hold) {
      for (var i = 0; i < run.nodes.length; i++) if (run.nodes[i].shk > 0) run.nodes[i].shk -= dt;
      advClock(dt);
      var moving = o.svOnFoot && Math.abs(P.vx) > 2.4, inp = o.input || {};
      needs(dt, moving ? 0.55 : o.svOnFoot ? 0.16 : 0.1, (inp.punch || inp.kick) ? 1.2 : 0);
      run.tick += dt;
      if (run.tick >= 1 && !SB.scene) {
        run.tick -= 1; dirty = true;
        var dmg = (S.hunger <= 0 ? 1.2 : 0) + (S.thirst <= 0 ? 1.8 : 0) + (S.energy <= 0 ? 0.4 : 0);
        if (dmg > 0 && !P.dead) o.svHurtPlayer(dmg, 0, 1);
        else if (S.hunger > 60 && S.thirst > 60 && S.energy > 25 && P.hp < P.max && !P.dead) P.hp = Math.min(P.max, P.hp + 0.6 * MOD.regen);
        if (S.hunger <= 0) warn("گرسنه‌ای! غذا بخور");
        else if (S.thirst <= 0) warn("تشنه‌ای! آب بنوش");
        else if (S.energy <= 0) warn("خسته‌ای! بخواب یا نوشیدنی انرژی‌زا بخور");
        else if (S.thirst < 20) warn("آب کم داری");
        else if (S.hunger < 20) warn("غذای بدنت کم شده");
      }
      // exhaustion slows the survivor on foot
      if (o.svOnFoot && S.energy < 15) { var mx = 1.6 + S.energy * 0.12; if (P.vx > mx) P.vx = mx; if (P.vx < -mx) P.vx = -mx; }
    }
    if (o.ended === "dead" && !run.dead) {
      run.dead = true;
      S.hunger = Math.max(S.hunger, 55); S.thirst = Math.max(S.thirst, 55); S.energy = Math.max(S.energy, 60);
      // lose a third of raw resources on death (tools and consumables stay)
      ["wood", "stone", "iron", "cloth", "fuel", "elec"].forEach(function (k) { if (S.inv[k]) { S.inv[k] = Math.floor(S.inv[k] * 0.67); if (!S.inv[k]) delete S.inv[k]; } });
      save(true);
    }
    if (run.sleepT > 0) { run.sleepT -= dt; if (run.sleepT <= 0) { SB.hold = !!SB.scene; sleepEl.style.opacity = 0; setTimeout(function () { sleepEl.style.display = "none"; }, 400); } }
    updateHud(o);
    save(false);
  }
  function advClock(dt) { S.clock += dt; S.tt = (S.tt || 0) + dt; if (S.clock >= 1440) { S.clock -= 1440; S.stats.days++; toast("روز " + FA(S.stats.days) + " بقا"); emit("day", S.stats.days); } }
  function needs(dt, drain, extra) {
    var m = MOD.decay * (SB.rain ? 0.85 : 1);
    S.hunger = clamp(S.hunger - dt * (100 / 480) * m);
    S.thirst = clamp(S.thirst - dt * (100 / 330) * m * (SB.rain ? 0.6 : 1));
    S.energy = clamp(S.energy - dt * (drain * MOD.drain + (extra || 0)));
  }
  function onKill(o) {
    emit("kill", o);
    var r = Math.random();
    if (r < 0.22) { if (tryAdd("cloth", 1)) toast("زامبی پارچه انداخت: +۱ پارچه"); }
    else if (r < 0.3) { if (tryAdd("meds", 1)) toast("زامبی دارو انداخت: +۱ دارو"); }
  }
  var curAct = null;
  function gather() {
    var o = run && run.o; if (!o || o.ended || SB.hold) return;
    if (curAct) { try { curAct.fn(o); } catch (e) { console.warn(e); } return; }
    var nd = nearNode(o); if (!nd) return;
    var D = NODES[nd.t], hasTool = D.tool && S.tools[D.tool];
    if (S.energy < 3) { toast("انرژی نداری؛ استراحت کن"); return; }
    nd.hp -= hasTool && D.tool !== "filt" ? 2 : 1; nd.shk = 0.25;
    S.energy = clamp(S.energy - 1.2);
    o.pl.face = nd.x >= o.pl.x ? 1 : -1;
    var gy = o.height(nd.x), got = [];
    for (var i = 0; i < D.give.length; i++) {
      var g = D.give[i], q = g[1] + Math.floor(Math.random() * (g[2] - g[1] + 1));
      if (hasTool) q = q * 2;
      if (q > 0 && Math.random() < MOD.yieldP) q++;
      if (q > 0) { var f = tryAdd(g[0], q); if (f) got.push("+" + FA(f) + " " + RES[g[0]].n); }
    }
    var col = { tree: "#6d4c33", rock: "#8a8580", scrap: "#6b4a35", wreck: "#7a4a2a", bush: "#2f5a33", barrel: "#7cc4e8", locker: "#6a7268", box: "#e6b422" }[nd.t];
    if (o.burst) o.burst(nd.x, gy + 0.7, 8, col, 2.6, 0.08);
    if (got.length && nd.hp > 0) toast(got.join("، "));
    o.onEvent && o.onEvent(nd.hp <= 0 ? "sv_pickup" : "sv_melee");
    if (nd.hp <= 0) toast(D.n + " تمام شد" + (got.length ? " · " + got.join("، ") : ""));
    emit("hit", nd.t, nd.hp <= 0);
    dirty = true; renderPanelIfOpen();
  }
  function use(k) {
    var o = run && run.o, R = RES[k]; if (!R || !R.use || !(S.inv[k] > 0)) return;
    var u = R.use;
    if (u.car) {
      if (!o) { toast("فقط داخل بازی"); return; }
      if (o.svWrecked) { toast("ماشین کاملاً نابود شده؛ کیت تعمیر جواب نمی‌دهد"); return; }
      if (o.carHp >= o.carMaxHp) { toast("ماشین سالم است"); return; }
      if (o.svOnFoot) { var cp = o.chassis.getPosition(); if (Math.abs(cp.x - o.pl.x) > 4) { toast("برای تعمیر کنار ماشین برو"); return; } }
      o.carHp = Math.min(o.carMaxHp, o.carHp + u.car * (MOD.repair || 1));
    }
    if (u.hp) { if (!o) { toast("فقط داخل بازی"); return; } if (o.pl.hp >= o.pl.max && !u.hunger) { toast("سلامتی کامل است"); return; } o.pl.hp = Math.min(o.pl.max, o.pl.hp + u.hp); }
    if (u.hunger) S.hunger = clamp(S.hunger + u.hunger);
    if (u.thirst) S.thirst = clamp(S.thirst + u.thirst);
    if (u.energy) S.energy = clamp(S.energy + u.energy);
    add(k, -1);
    o && o.onEvent && o.onEvent("sv_pickup");
    toast(R.i + " " + R.n + " مصرف شد");
    save(true); renderPanel();
  }
  function sell(k) {
    var o = run && run.o, R = RES[k]; if (!o || !(S.inv[k] > 0)) return;
    add(k, -1); o.runCoins += R.p; o.onEvent && o.onEvent("coin"); toast(R.i + " فروخته شد: +" + FA(R.p) + " سکه"); save(true); renderPanel();
  }
  function canCraft(r) {
    if (r.bench && !SB.hasBench()) return false;
    if (r.ok && !r.ok()) return false;
    for (var k in r.cost) if ((S.inv[k] || 0) < r.cost[k]) return false;
    if (r.tool) { if (S.tools[r.tool]) return false; var nd = TOOLS[r.tool].need; if (nd && !S.tools[nd]) return false; }
    return true;
  }
  function craft(id) {
    var r = RECIPES.filter(function (x) { return x.id === id; })[0], o = run && run.o; if (!r || !canCraft(r)) return;
    if (r.out && r.out._ammo) { if (!o || !o.pl || !o.pl.ammo) { toast("فقط داخل بازی"); return; } }
    for (var k in r.cost) add(k, -r.cost[k]);
    if (r.fn) r.fn(o);
    else if (r.tool) { S.tools[r.tool] = 1; toast(TOOLS[r.tool].i + " " + TOOLS[r.tool].n + " ساخته شد!"); }
    else if (r.out._ammo) { o.pl.ammo[r.out._ammo[0]][1] += r.out._ammo[1]; toast(r.n + " ساخته شد"); }
    else for (var kk in r.out) { add(kk, r.out[kk]); toast(RES[kk].i + " " + RES[kk].n + " ساخته شد"); }
    S.stats.crafted++; emit("craft", id);
    o && o.onEvent && o.onEvent("sv_buy");
    save(true); renderPanel();
  }
  function sleep() {
    var o = run && run.o; if (!o || o.ended) return;
    var inBase = SB.scene === "base";
    if (inBase && SB.canSleepBase && !SB.canSleepBase()) return;
    if (!inBase && !S.tools.bed) { toast("اول کیسه‌خواب بساز (یا در پناهگاه روی تخت بخواب)"); return; }
    if (!inBase && !o.svOnFoot) { toast("برای خوابیدن از ماشین پیاده شو"); return; }
    var P = o.pl;
    if (!inBase && (o.zombies || []).some(function (z) { return z.alive && Math.abs(z.x - P.x) < 22; })) { toast("زامبی نزدیک است! نمی‌توانی بخوابی"); return; }
    if (S.energy > 85) { toast("خسته نیستی"); return; }
    closePanel();
    SB.hold = true; run.sleepT = 2.2;
    S.energy = 100; S.hunger = clamp(S.hunger - 12); S.thirst = clamp(S.thirst - 16); P.hp = Math.min(P.max, P.hp + 30);
    advClock(8 * 60); emit("sleep");
    sleepEl.style.display = "flex"; requestAnimationFrame(function () { sleepEl.style.opacity = 1; });
    save(true);
  }

  /* ---------- UI ---------- */
  var root, bars = {}, packBtn, actBtn, toastEl, panel, sleepEl, clockEl, panelTab = "inv", warnT = 0;
  function el(tag, css, html) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (html != null) e.innerHTML = html; return e; }
  function ensureUI() {
    if (root) return;
    var st = el("style", null, ".sbb{pointer-events:auto;touch-action:manipulation;-webkit-tap-highlight-color:transparent;user-select:none;cursor:pointer}" +
      ".sbglass{background:rgba(20,22,28,.42);border:1px solid rgba(255,255,255,.28);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);box-shadow:0 4px 14px rgba(0,0,0,.35)}" +
      ".sbtab{flex:1;padding:8px 4px;border-radius:10px;border:0;background:transparent;color:#cfd3da;font:inherit;font-weight:800;font-size:13px}.sbtab.on{background:#f5b632;color:#2a1d05}" +
      ".sbrow{display:flex;align-items:center;gap:8px;padding:7px 8px;border-radius:10px;background:rgba(255,255,255,.06);margin-bottom:6px}" +
      ".sbsm{border:0;border-radius:8px;padding:6px 10px;font:inherit;font-weight:800;font-size:12px;color:#1d1406;background:#f5b632}.sbsm.g{background:#6fd38a}.sbsm.d{background:#5c6068;color:#bbb}.sbsm.b{background:#7ab8ff}");
    document.head.appendChild(st);
    root = el("div", "position:fixed;inset:0;pointer-events:none;z-index:40;display:none;font-family:inherit;direction:rtl");
    // need bars (top centre, under the health bar)
    var wrap = el("div", "position:absolute;top:80px;left:50%;transform:translateX(-50%);display:flex;gap:6px;align-items:center");
    [["hunger", "🍖", "#f39a3d"], ["thirst", "💧", "#4fb4ff"], ["energy", "⚡", "#f3dc4a"]].forEach(function (d) {
      var b = el("div", "display:flex;align-items:center;gap:3px;padding:2px 6px 2px 4px;border-radius:9px", "<span style='font-size:11px'>" + d[1] + "</span><div style='width:44px;height:6px;border-radius:4px;background:rgba(0,0,0,.45);overflow:hidden'><div class='sbf' style='height:100%;width:100%;background:" + d[2] + ";border-radius:4px;transition:width .3s'></div></div>");
      b.className = "sbglass"; wrap.appendChild(b); bars[d[0]] = { box: b, fill: b.querySelector(".sbf") };
    });
    clockEl = el("div", "direction:ltr;font-size:10px;color:#fff;padding:2px 6px;border-radius:9px;font-weight:800"); clockEl.className = "sbglass"; wrap.appendChild(clockEl);
    root.appendChild(wrap);
    packBtn = el("button", "position:absolute;top:68px;right:16px;width:44px;height:44px;border-radius:50%;font-size:22px;display:flex;align-items:center;justify-content:center;padding:0;color:#fff", "🎒");
    packBtn.className = "sbb sbglass"; packBtn.setAttribute("aria-label", "کوله‌پشتی");
    packBtn.addEventListener("click", function (e) { e.stopPropagation(); openPanel(); });
    SB.ui = { root: root, wrap: wrap };
    root.appendChild(packBtn);
    actBtn = el("button", "position:absolute;bottom:62px;left:50%;transform:translateX(-50%);padding:9px 16px;border-radius:14px;color:#fff;font:inherit;font-weight:900;font-size:14px;display:none;white-space:nowrap");
    actBtn.className = "sbb sbglass"; actBtn.setAttribute("aria-label", "جمع‌آوری");
    actBtn.addEventListener("pointerdown", function (e) { e.preventDefault(); e.stopPropagation(); gather(); });
    root.appendChild(actBtn);
    toastEl = el("div", "position:absolute;top:104px;left:50%;transform:translateX(-50%);padding:5px 12px;border-radius:10px;color:#fff;font-size:12px;font-weight:800;opacity:0;transition:opacity .25s;white-space:nowrap");
    toastEl.className = "sbglass"; root.appendChild(toastEl);
    panel = el("div", "position:absolute;inset:0;background:rgba(5,6,10,.55);display:none;align-items:center;justify-content:center;pointer-events:auto");
    panel.addEventListener("click", function (e) { if (e.target === panel) closePanel(); });
    root.appendChild(panel);
    sleepEl = el("div", "position:absolute;inset:0;background:#05060b;display:none;align-items:center;justify-content:center;color:#cfd8ff;font-size:20px;font-weight:900;opacity:0;transition:opacity .4s;pointer-events:auto", "😴 در حال خوابیدن…");
    root.appendChild(sleepEl);
    document.body.appendChild(root);
  }
  function showHud(on) { if (!root) return; if (on !== hudOn) { hudOn = on; root.style.display = on ? "block" : "none"; if (!on) closePanel(); } }
  function toast(t) { if (!toastEl) return; toastEl.textContent = t; toastEl.style.opacity = 1; clearTimeout(toast._t); toast._t = setTimeout(function () { toastEl.style.opacity = 0; }, 1900); }
  function warn(t) { var n = performance.now(); if (n - warnT > 9000) { warnT = n; toast("⚠️ " + t); } }
  var hudCache = "";
  function updateHud(o) {
    var key = (S.hunger | 0) + "," + (S.thirst | 0) + "," + (S.energy | 0) + "," + ((S.clock / 10) | 0);
    if (key !== hudCache) {
      hudCache = key;
      ["hunger", "thirst", "energy"].forEach(function (k) { var v = S[k]; bars[k].fill.style.width = v + "%"; bars[k].box.style.borderColor = v < 20 ? "rgba(255,80,80,.9)" : "rgba(255,255,255,.28)"; });
      var h = Math.floor(S.clock / 60), m = Math.floor(S.clock % 60);
      clockEl.textContent = FA(h) + ":" + (m < 10 ? "۰" : "") + FA(m) + (h >= 6 && h < 19 ? " ☀️" : " 🌙");
    }
    curAct = null;
    if (!o.ended && !SB.hold) for (var ai = 0; ai < ACTS.length; ai++) { var a = ACTS[ai](o); if (a) { curAct = a; break; } }
    var nd = !curAct && !o.ended && !SB.hold ? nearNode(o) : null;
    if (curAct) { if (actBtn._t !== curAct.t) { actBtn._t = curAct.t; actBtn.textContent = curAct.t; } actBtn.style.display = "block"; }
    else if (nd) {
      var D = NODES[nd.t], t = (D.tool && S.tools[D.tool] ? TOOLS[D.tool].i : "✋") + " " + D.n + " (" + FA(nd.hp) + ")";
      if (actBtn._t !== t) { actBtn._t = t; actBtn.textContent = t; }
      actBtn.style.display = "block";
    } else actBtn.style.display = "none";
  }
  function openPanel(tab) { if (!run || run.o.ended) return; if (typeof tab === "string") panelTab = tab; SB.hold = true; panel.style.display = "flex"; renderPanel(); }
  function closePanel() { if (!panel) return; panel.style.display = "none"; if (!run || run.sleepT <= 0) SB.hold = !!SB.scene; }
  function renderPanelIfOpen() { if (panel && panel.style.display === "flex") renderPanel(); }
  function costTxt(c) { var a = []; for (var k in c) { var have = S.inv[k] || 0; a.push("<span style='color:" + (have >= c[k] ? "#9be3ae" : "#ff8a8a") + "'>" + RES[k].i + FA(c[k]) + "</span>"); } return a.join(" "); }
  function renderPanel() {
    if (!panel) return;
    var o = run && run.o, P = o && o.pl, h = "";
    h += "<div style='width:min(94vw,620px);max-height:88vh;display:flex;flex-direction:column;border-radius:18px;padding:10px;color:#fff;background:rgba(24,26,32,.92);border:1px solid rgba(255,255,255,.18);box-shadow:0 10px 40px rgba(0,0,0,.6)'>";
    h += "<div style='display:flex;align-items:center;gap:6px;margin-bottom:8px'><div style='display:flex;flex:1;gap:3px;background:rgba(255,255,255,.07);padding:3px;border-radius:12px;overflow-x:auto'>";
    [["inv", "🎒 کوله"], ["craft", "🛠️ ساخت"], ["me", "❤️ وضعیت"]].concat(TABS.filter(function (t) { return !t.show || t.show(); }).map(function (t) { return [t.id, t.label]; })).forEach(function (t) { h += "<button class='sbb sbtab" + (panelTab === t[0] ? " on" : "") + "' data-tab='" + t[0] + "'>" + t[1] + "</button>"; });
    h += "</div><button class='sbb sbsm d' data-close='1' style='font-size:16px;padding:6px 12px'>✕</button></div>";
    h += "<div style='overflow:auto;flex:1;padding-left:2px'>";
    var L = load_(), C = cap(), XT = TABS.filter(function (t) { return t.id === panelTab; })[0];
    if (XT) h += XT.render(o);
    else if (panelTab === "inv") {
      h += "<div style='font-size:12px;margin-bottom:6px;color:#cfd3da'>ظرفیت حمل: " + FA(L) + " / " + FA(C) + "<div style='height:6px;background:rgba(0,0,0,.5);border-radius:4px;margin-top:3px;overflow:hidden'><div style='height:100%;width:" + Math.min(100, L / C * 100) + "%;background:" + (L / C > 0.9 ? "#ff6b6b" : "#6fd38a") + "'></div></div></div>";
      var keys = Object.keys(RES).filter(function (k) { return S.inv[k] > 0; });
      if (!keys.length) h += "<div style='text-align:center;color:#aaa;padding:20px;font-size:13px'>کوله‌پشتی خالی است. پیاده شو و از درخت، صخره، ماشین اوراقی و کمدها منابع جمع کن.</div>";
      keys.forEach(function (k) {
        var R = RES[k];
        h += "<div class='sbrow'><span style='font-size:20px'>" + R.i + "</span><div style='flex:1;font-size:13px;font-weight:800'>" + R.n + " <span style='color:#f5b632'>×" + FA(S.inv[k]) + "</span>";
        if (R.use) { var u = R.use, e = []; if (u.hp) e.push("سلامتی +" + FA(u.hp)); if (u.hunger) e.push("سیری +" + FA(u.hunger)); if (u.thirst) e.push("آب +" + FA(u.thirst)); if (u.energy) e.push("انرژی +" + FA(u.energy)); if (u.car) e.push("ماشین +" + FA(u.car)); h += "<div style='font-size:10px;color:#aab'>" + e.join(" · ") + "</div>"; }
        h += "</div>";
        if (R.use) h += "<button class='sbb sbsm g' data-use='" + k + "'>مصرف</button>";
        h += "<button class='sbb sbsm' data-sell='" + k + "'>فروش " + FA(R.p) + "🪙</button></div>";
      });
    } else if (panelTab === "craft") {
      RECIPES.forEach(function (r) {
        if (r.hide && r.hide()) return;
        var T = r.tool ? TOOLS[r.tool] : null, R = !T && !r.n ? RES[Object.keys(r.out)[0]] : null;
        var name = T ? T.n : r.n || R.n, icon = T ? T.i : r.i || R.i, owned = T && S.tools[r.tool], locked = T && T.need && !S.tools[T.need], ok = canCraft(r);
        h += "<div class='sbrow' style='" + (owned ? "opacity:.6" : "") + "'><span style='font-size:20px'>" + icon + "</span><div style='flex:1;font-size:13px;font-weight:800'>" + name;
        h += "<div style='font-size:11px;margin-top:2px'>" + (T || r.d ? "<span style='color:#aab'>" + (r.d || T.d) + "</span> · " : "") + costTxt(r.cost) + "</div></div>";
        if (r.bench && !SB.hasBench()) { h += "<span style='font-size:11px;color:#aaa'>🔨 نیاز به میز کار</span></div>"; return; }
        h += owned ? "<span style='font-size:11px;color:#9be3ae;font-weight:800'>ساخته شده ✓</span>" : locked ? "<span style='font-size:11px;color:#aaa'>اول " + TOOLS[T.need].n + "</span>" : "<button class='sbb sbsm " + (ok ? "g" : "d") + "' data-craft='" + r.id + "'>ساخت</button>";
        h += "</div>";
      });
    } else {
      var hp = P ? Math.round(P.hp) : 100;
      [["❤️ سلامتی", hp, "#ff5d5d"], ["🍖 سیری", S.hunger, "#f39a3d"], ["💧 آب بدن", S.thirst, "#4fb4ff"], ["⚡ انرژی", S.energy, "#f3dc4a"]].forEach(function (b) {
        h += "<div class='sbrow'><div style='width:84px;font-size:13px;font-weight:800'>" + b[0] + "</div><div style='flex:1;height:10px;background:rgba(0,0,0,.5);border-radius:6px;overflow:hidden'><div style='height:100%;width:" + b[1] + "%;background:" + b[2] + "'></div></div><div style='width:34px;font-size:12px;text-align:left'>" + FA(b[1]) + "</div></div>";
      });
      if (o) h += "<div class='sbrow'><div style='width:84px;font-size:13px;font-weight:800'>🚙 ماشین</div><div style='flex:1;height:10px;background:rgba(0,0,0,.5);border-radius:6px;overflow:hidden'><div style='height:100%;width:" + Math.max(0, o.carHp / o.carMaxHp * 100) + "%;background:#8fd36f'></div></div><div style='width:34px;font-size:12px;text-align:left'>" + FA(Math.max(0, o.carHp / o.carMaxHp * 100)) + "</div></div>";
      h += "<div class='sbrow' style='justify-content:space-between'><div style='font-size:12px'>🛏️ خواب: انرژی کامل، سلامتی +۳۰، ۸ ساعت می‌گذرد</div><button class='sbb sbsm b' data-sleep='1'>بخواب</button></div>";
      h += "<div style='font-size:11px;color:#aab;line-height:1.9;padding:4px 6px'>روز " + FA(S.stats.days) + " بقا · منابع جمع‌شده: " + FA(S.stats.gathered) + " · وسایل ساخته‌شده: " + FA(S.stats.crafted) + "<br>ابزارها: " + (Object.keys(S.tools).map(function (t) { return TOOLS[t].i + " " + TOOLS[t].n; }).join("، ") || "هنوز ابزاری نساختی") + "<br>اگر سیری یا آب بدن صفر شود سلامتی کم می‌شود؛ با شکم سیر سلامتی آرام برمی‌گردد. پیشرفت خودکار ذخیره می‌شود.</div>";
    }
    h += "</div></div>";
    panel.innerHTML = h;
    panel.querySelectorAll("[data-tab]").forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); panelTab = b.getAttribute("data-tab"); renderPanel(); }; });
    panel.querySelectorAll("[data-close]").forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); closePanel(); }; });
    panel.querySelectorAll("[data-use]").forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); use(b.getAttribute("data-use")); }; });
    panel.querySelectorAll("[data-sell]").forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); sell(b.getAttribute("data-sell")); }; });
    panel.querySelectorAll("[data-craft]").forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); craft(b.getAttribute("data-craft")); }; });
    panel.querySelectorAll("[data-sleep]").forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); sleep(); }; });
    if (XT && XT.bind) XT.bind(panel);
  }
  // hide the survival HUD whenever the game loop is not running (menus)
  (function watch() { if (hudOn && performance.now() - lastSeen > 400) { showHud(false); SB.hold = false; save(true); } requestAnimationFrame(watch); })();
  SB.hasBench = function () { return false; };
  SB.api = { S: function () { return S; }, RES: RES, TOOLS: TOOLS, RECIPES: RECIPES, NODES: NODES, ZONES: ZONES, zoneAt: zoneAt, MOD: MOD, FA: FA, el: el,
    add: add, tryAdd: tryAdd, cap: cap, load: load_, clamp: clamp, toast: toast, save: function (f) { dirty = true; save(f); }, run: function () { return run; },
    needs: needs, advClock: advClock, on: function (f) { SBL.push(f); }, emit: emit, ext: function (x) { EXT.push(x); }, act: function (f) { ACTS.push(f); },
    tab: function (t) { TABS.push(t); }, open: openPanel, close: closePanel, render: renderPanelIfOpen, sleep: sleep, ensureUI: ensureUI,
    reset: function () { S = fresh(); SB._dbg.S = S; save(true); } };
  SB._dbg = { S: S, gather: gather, craft: craft, use: use, sleep: sleep, open: openPanel, near: function () { return run && nearNode(run.o); }, run: function () { return run; } };
})();
