/* Survival Sandbox – stages 2-5: underground base, raids & defence, map/minimap, NPC camps & missions,
   equipment, XP & skills, car trunk & upgrades, weather. Plugs into window.__SB.api (survival.js). */
(function () {
  "use strict";
  var SB = window.__SB; if (!SB || !SB.api) return;
  var A = SB.api, FA = A.FA, RES = A.RES, el = A.el, toast = A.toast;
  function S() { return A.S(); }
  function has(c) { var I = S().inv; for (var k in c) if ((I[k] || 0) < c[k]) return false; return true; }
  function pay(c) { for (var k in c) A.add(k, -c[k]); }
  function costTxt(c) { var a = [], I = S().inv; for (var k in c) a.push("<span style='color:" + ((I[k] || 0) >= c[k] ? "#9be3ae" : "#ff8a8a") + "'>" + RES[k].i + FA(c[k]) + "</span>"); return a.join(" "); }
  function coins(o) { return o ? (o.totalCoins || 0) + (o.runCoins || 0) : 0; }
  function spend(o, c) { if (!o || coins(o) < c) { toast("سکه کافی نیست"); return false; } o.runCoins -= c; o.onEvent && o.onEvent("coin"); return true; }
  function earn(o, c) { if (o) { o.runCoins += c; o.onEvent && o.onEvent("coin"); } }
  function ev(o, e) { try { o && o.onEvent && o.onEvent(e); } catch (x) {} }

  /* ================= persistent state ================= */
  function st() {
    var s = S();
    if (!s.x2) s.x2 = { xp: 0, lvl: 1, sp: 0, sk: {}, eq: {}, own: {}, ms: [], msDone: 0, far: 0, zones: [0], trunk: {}, car: {}, kills: 0, raids: 0, rec: 0 };
    var x = s.x2; x.sk = x.sk || {}; x.eq = x.eq || {}; x.own = x.own || {}; x.ms = x.ms || []; x.trunk = x.trunk || {}; x.car = x.car || {}; x.zones = x.zones || [0];
    return x;
  }

  /* ================= XP & skills ================= */
  var SKILLS = {
    meta: { n: "متابولیسم", i: "🍖", d: "گرسنگی و تشنگی ۸٪ کندتر (هر سطح)" },
    str:  { n: "قدرت", i: "💪", d: "ظرفیت حمل +۱۲ و ضربهٔ سرد +۱۵٪" },
    gat:  { n: "جمع‌آوری", i: "🪓", d: "۱۵٪ شانس منبع اضافه و حفاری سریع‌تر" },
    vit:  { n: "سرسختی", i: "❤️", d: "سلامتی بیشینه +۱۰ و بازیابی سریع‌تر" },
    mech: { n: "مکانیک", i: "🔧", d: "تعمیر +۲۰٪، بدنهٔ ماشین +۱۰، آسیب ماشین کمتر" }
  };
  var SKMAX = 5;
  function xpNeed(l) { return 60 + (l - 1) * 45; }
  function gainXp(n, o) {
    var x = st(); x.xp += n;
    while (x.xp >= xpNeed(x.lvl)) { x.xp -= xpNeed(x.lvl); x.lvl++; x.sp++; toast("⭐ سطح " + FA(x.lvl) + "! یک امتیاز مهارت گرفتی (کوله ← مهارت)"); ev(o || cur(), "sv_buy"); }
    A.save();
  }
  function lv(k) { return st().sk[k] || 0; }

  /* ================= equipment ================= */
  var EQ = {
    hat1:  { s: "head", n: "کلاه پارچه‌ای", i: "🧢", ar: 4, cost: { cloth: 3 } },
    hat2:  { s: "head", n: "کلاه ایمنی", i: "⛑️", ar: 10, cost: { iron: 3, cloth: 1 }, bench: 1 },
    hat3:  { s: "head", n: "کلاه‌خود نظامی", i: "🪖", ar: 16, cost: { iron: 5, elec: 1, cloth: 2 }, bench: 1 },
    body1: { s: "body", n: "کاپشن لایه‌دار", i: "🧥", ar: 8, cost: { cloth: 5 } },
    body2: { s: "body", n: "جلیقهٔ فلزی", i: "🦺", ar: 18, cost: { iron: 6, cloth: 2 }, bench: 1 },
    body3: { s: "body", n: "زره تاکتیکی", i: "🛡️", ar: 28, cost: { iron: 8, elec: 2, cloth: 4 }, bench: 1 },
    glove: { s: "hands", n: "دستکش کار", i: "🧤", ar: 2, yieldP: 0.12, dig: 0.85, cost: { cloth: 3 } },
    boot1: { s: "feet", n: "پوتین کوهنوردی", i: "🥾", ar: 3, drain: 0.75, cost: { cloth: 3, iron: 1 } },
    club:  { s: "weap", n: "چماق میخ‌دار", i: "🏏", dmg: 7, cost: { wood: 3, iron: 1 } },
    mach:  { s: "weap", n: "قمه", i: "🔪", dmg: 13, cost: { iron: 4, wood: 1 }, bench: 1 },
    waxe:  { s: "weap", n: "تبر جنگی", i: "🪓", dmg: 21, cost: { iron: 6, wood: 2, elec: 1 }, bench: 1 }
  };
  var SLOTS = [["head", "سر"], ["body", "بدن"], ["hands", "دست"], ["feet", "پا"], ["weap", "سلاح سرد"]];
  function armor() { var a = 0, e = st().eq; for (var s in e) if (EQ[e[s]]) a += EQ[e[s]].ar || 0; return Math.min(0.5, a / 100); }
  function weapDmg() { var w = EQ[st().eq.weap]; return (w ? w.dmg : 0); }
  function applyMods() {
    var M = A.MOD, e = st().eq;
    M.decay = 1 - 0.08 * lv("meta");
    M.carry = 12 * lv("str");
    M.yieldP = 0.15 * lv("gat") + (EQ[e.hands] && EQ[e.hands].yieldP || 0);
    M.drain = EQ[e.feet] && EQ[e.feet].drain || 1;
    M.regen = 1 + 0.25 * lv("vit");
    M.repair = 1 + 0.2 * lv("mech");
  }

  /* ================= missions ================= */
  var MT = [
    function () { var k = ["wood", "stone", "iron", "cloth", "elec"][(Math.random() * 5) | 0], n = { wood: 12, stone: 12, iron: 8, cloth: 6, elec: 3 }[k]; return { t: "gain", k: k, need: n, txt: "جمع‌آوری " + FA(n) + " " + RES[k].n, rw: n * (RES[k].p + 4) }; },
    function () { var n = 6 + ((Math.random() * 3) | 0) * 4; return { t: "kill", need: n, txt: "کشتن " + FA(n) + " زامبی", rw: n * 18 }; },
    function () { var d = 300 + ((Math.random() * 5) | 0) * 150; return { t: "far", need: d, txt: "رسیدن به " + FA(d) + " متری در یک سفر", rw: Math.round(d * 0.35) }; },
    function () { var n = 2 + ((Math.random() * 3) | 0); return { t: "craft", need: n, txt: "ساختن " + FA(n) + " وسیله", rw: n * 30 }; },
    function () { var n = 10 + ((Math.random() * 3) | 0) * 5; return { t: "build", need: n, txt: "گذاشتن " + FA(n) + " بلوک در پناهگاه", rw: n * 6 }; },
    function () { var n = 15 + ((Math.random() * 3) | 0) * 10; return { t: "dig", need: n, txt: "حفاری " + FA(n) + " خانهٔ زیرزمین", rw: n * 4 }; },
    function () { return { t: "raid", need: 1, txt: "دفع یک حملهٔ شبانه به پناهگاه", rw: 220 }; },
    function () { var k = ["food", "water", "meds"][(Math.random() * 3) | 0], n = k === "meds" ? 2 : 4; return { t: "give", k: k, need: n, txt: "تحویل " + FA(n) + " " + RES[k].n + " به اردوگاه", rw: n * (RES[k].p + 14) }; }
  ];
  function newMission() { var m = MT[(Math.random() * MT.length) | 0](); m.p = 0; m.id = Math.random().toString(36).slice(2, 8); m.xp = Math.round(m.rw * 0.25) + 10; return m; }
  function offers() { if (!SB._offers || SB._offers.length < 3) { SB._offers = SB._offers || []; while (SB._offers.length < 3) SB._offers.push(newMission()); } return SB._offers; }
  function prog(t, k, n) {
    var x = st(), ch = false;
    x.ms.forEach(function (m) { if (m.t === t && (!m.k || m.k === k) && m.p < m.need) { m.p = t === "far" ? Math.max(m.p, n) : Math.min(m.need, m.p + n); if (m.p >= m.need) toast("📜 مأموریت انجام شد: " + m.txt + " (در اردوگاه یا با رادیو تحویل بده)"); ch = true; } });
    if (ch) A.save();
  }
  function msDone(m) { if (m.t === "give") return (S().inv[m.k] || 0) >= m.need; return m.p >= m.need; }
  function claim(id, o) {
    var x = st(), m = x.ms.filter(function (q) { return q.id === id; })[0]; if (!m || !msDone(m)) return;
    if (m.t === "give") A.add(m.k, -m.need);
    x.ms = x.ms.filter(function (q) { return q !== m; }); x.msDone++;
    earn(o, m.rw); gainXp(m.xp, o); toast("🏆 پاداش: +" + FA(m.rw) + " سکه، +" + FA(m.xp) + " تجربه"); ev(o, "sv_buy"); A.save(true);
  }
  A.on(function (e, a, b) {
    if (e === "gain") { prog("gain", a, b); SB._gx = (SB._gx || 0) + b; if (SB._gx >= 3) { gainXp(Math.floor(SB._gx / 3)); SB._gx %= 3; } }
    else if (e === "kill") { st().kills++; prog("kill", null, 1); gainXp(4); }
    else if (e === "craft") { prog("craft", null, 1); gainXp(5); }
    else if (e === "hit" && b) gainXp(2);
  });

  /* ================= underground base ================= */
  var BW = 56, BH = 36, SURF = 5, HX = 10;
  // tile codes
  var T = {
    s: { n: "هوا" }, ".": { n: "تونل" },
    g: { n: "چمن", solid: 1, zs: 1, hard: 0.35, zhp: 30, drop: [["dirt", 1, 1]], c: ["#4f7a35", "#5e3f27"] },
    d: { n: "خاک", solid: 1, zs: 1, hard: 0.35, zhp: 30, drop: [["dirt", 1, 1]], c: ["#6a4a30", "#5a3d27"] },
    r: { n: "سنگ", solid: 1, zs: 1, hard: 0.95, drop: [["stone", 1, 1]], c: ["#5f5c59", "#4c4a48"] },
    c: { n: "رگهٔ زغال", solid: 1, zs: 1, hard: 1.0, drop: [["coal", 1, 2]], c: ["#55524f", "#1b1b1b"] },
    i: { n: "رگهٔ آهن", solid: 1, zs: 1, hard: 1.3, drop: [["iron", 1, 2]], c: ["#5f5c59", "#c27b4a"] },
    e: { n: "کابل و قطعهٔ مدفون", solid: 1, zs: 1, hard: 1.1, drop: [["elec", 1, 1], ["iron", 0, 1]], c: ["#5a4a3a", "#e6b422"] },
    b: { n: "سنگ بستر", solid: 1, zs: 1, hard: 1e9, c: ["#26242a", "#1a181d"] },
    w: { n: "دیوار چوبی", solid: 1, zs: 1, hard: 0.5, zhp: 45, drop: [["wood", 1, 1]], cost: { wood: 1 }, i: "🪵", c: ["#8a5a32", "#6b4424"] },
    k: { n: "دیوار آجری", solid: 1, zs: 1, hard: 0.9, zhp: 110, drop: [["stone", 1, 1]], cost: { stone: 2 }, i: "🧱", c: ["#8b8580", "#6d6762"] },
    m: { n: "دیوار فلزی", solid: 1, zs: 1, hard: 1.6, zhp: 260, drop: [["iron", 1, 1]], cost: { iron: 2 }, i: "🔩", c: ["#7d8794", "#5a636e"] },
    l: { n: "نردبان", ladder: 1, hard: 0.2, drop: [["wood", 1, 1]], cost: { wood: 1 }, i: "🪜" },
    t: { n: "مشعل", light: 1, hard: 0.2, drop: [["wood", 1, 1]], cost: { wood: 1, coal: 1 }, i: "🔥" },
    o: { n: "در چوبی", zs: 1, hard: 0.5, zhp: 70, drop: [["wood", 2, 2]], cost: { wood: 3 }, i: "🚪" },
    h: { n: "دریچهٔ فلزی", zs: 1, ladder: 1, hard: 1.2, zhp: 200, drop: [["iron", 2, 2]], cost: { iron: 3 }, i: "🛡️" },
    x: { n: "تلهٔ میخی", trap: 1, hard: 0.3, drop: [["iron", 1, 1]], cost: { iron: 2 }, i: "🔺" },
    D: { n: "خاک ریخته", solid: 1, zs: 1, hard: 0.3, zhp: 30, drop: [["dirt", 1, 1]], cost: { dirt: 1 }, i: "🟫", c: ["#6a4a30", "#5a3d27"] }
  };
  var STN = {
    bench:  { n: "میز کار", i: "🔨", cost: { wood: 5, stone: 3 }, d: "ساخت تجهیزات و وسایل پیشرفته" },
    chest:  { n: "صندوق انبار", i: "🗃️", cost: { wood: 4, iron: 1 }, d: "انبار بی‌سقف؛ وقتی بمیری از بین نمی‌رود" },
    bed:    { n: "تخت", i: "🛏️", cost: { wood: 4, cloth: 4 }, d: "خواب امن و بازیابی بیشتر سلامتی" },
    garden: { n: "باغچهٔ زیرزمینی", i: "🌱", cost: { wood: 3, dirt: 6, food: 1 }, d: "هر ۲٫۵ ساعت بازی ۱ خوراکی (حداکثر ۶)" },
    water:  { n: "جمع‌کن آب", i: "🚰", cost: { iron: 2, cloth: 2, stone: 2 }, d: "هر ۲ ساعت ۱ بطری آب؛ زیر باران دوبرابر" },
    gen:    { n: "ژنراتور", i: "⚙️", cost: { iron: 6, elec: 3 }, d: "با زغال‌سنگ برق برجک‌ها را تأمین می‌کند" },
    turret: { n: "برجک دفاعی", i: "🗼", cost: { iron: 6, elec: 2, fuel: 2 }, d: "به زامبی‌های نزدیک شلیک می‌کند (برق ژنراتور)" },
    radio:  { n: "بی‌سیم", i: "📻", cost: { iron: 3, elec: 4 }, d: "دریافت و تحویل مأموریت از داخل پناهگاه" },
    lift:   { n: "جک تعمیرگاه", i: "🛠️", cost: { iron: 8, elec: 2 }, d: "ماشینِ پارک‌شده کنار پناهگاه کامل تعمیر می‌شود" },
    bunk:   { n: "تخت دوطبقه", i: "🛌", cost: { wood: 6, cloth: 3 }, d: "جای خواب ۲ بازمانده (برای عضوگیری)" },
    medbay: { n: "تخت درمان", i: "🏥", cost: { iron: 4, cloth: 4, meds: 2 }, d: "کنارش سلامتی سریع برمی‌گردد" }
  };
  function base() {
    var x = st();
    if (!x.base || x.base.v !== 2) x.base = genBase();
    return x.base;
  }
  function hash(a, b) { var h = Math.sin(a * 127.1 + b * 311.7 + 17.3) * 43758.5453; return h - Math.floor(h); }
  function genBase() {
    var g = [], seed = Math.random() * 999;
    for (var y = 0; y < BH; y++) for (var x = 0; x < BW; x++) {
      var t;
      if (y < SURF) t = "s";
      else if (y === SURF) t = "g";
      else if (y === BH - 1 || x === 0 || x === BW - 1) t = "b";
      else {
        var dep = y - SURF, n = hash(x * 0.37 + seed, y * 0.41), n2 = hash(Math.floor(x / 3) + seed, Math.floor(y / 3));
        var stoneP = Math.min(0.85, Math.max(0, (dep - 4) / 16)) + (n2 - 0.5) * 0.35;
        t = n < stoneP ? "r" : "d";
        var q = hash(x + seed * 3, y * 1.7);
        if (dep > 3 && q < 0.055) t = "c";
        else if (dep > 7 && q > 0.95) t = "i";
        else if (dep > 13 && q > 0.915 && q < 0.93) t = "e";
        else if (dep > 20 && q > 0.93) t = "i";
      }
      g.push(t);
    }
    var B = { v: 2, g: g.join(""), st: [], chest: { wood: 4, stone: 2 }, res: [], raid: 0, seed: seed };
    var set = function (x, y, t) { B.g = B.g.substr(0, y * BW + x) + t + B.g.substr(y * BW + x + 1); };
    set(HX, SURF, "l");
    for (var yy = SURF + 1; yy <= SURF + 5; yy++) set(HX, yy, "l");
    for (var ry = SURF + 4; ry <= SURF + 6; ry++) for (var rx = HX - 4; rx <= HX + 6; rx++) if (!(rx === HX && ry <= SURF + 5)) set(rx, ry, ".");
    set(HX, SURF + 6, ".");
    set(HX - 4, SURF + 4, "t"); set(HX + 6, SURF + 4, "t");
    B.st.push({ t: "chest", x: HX + 4, y: SURF + 6 });
    return B;
  }
  var GR = null; // live grid array
  function G(x, y) { if (x < 0 || y < 0 || x >= BW || y >= BH) return "b"; return GR[y * BW + x]; }
  function setG(x, y, t) { GR[y * BW + x] = t; lightDirty = true; pathDirty = true; }
  function commitGrid() { base().g = GR.join(""); A.save(); }
  function solidP(x, y) { var t = T[G(x, y)]; return !!(t && t.solid); }
  function solidZ(x, y) { var t = T[G(x, y)]; return !!(t && t.zs); }
  function stAt(x, y) { var L = base().st; for (var i = 0; i < L.length; i++) if (L[i].x === x && L[i].y === y) return L[i]; return null; }
  function hasSt(t) { return base().st.some(function (s) { return s.t === t; }); }
  SB.hasBench = function () { return SB.scene === "base" && hasSt("bench"); };

  /* ---- scene state ---- */
  var B = { on: false }, cv, cx, ui = {}, TS = 32, DPR = 1, VW = 0, VH = 0, lightDirty = true, pathDirty = true, LM = null, sprites = {};
  var pl = { x: HX + 0.5, y: SURF + 7, vx: 0, vy: 0, w: 0.62, h: 1.55, face: 1, gr: false, anim: 0, atk: 0, cd: 0, hurt: 0 };
  var keys = { l: 0, r: 0, u: 0, d: 0 }, tool = "dig", digT = null, zs = [], fx = [], raid = null, camX = 0, camY = 0, lastF = 0, accT = 0, tick1 = 0;

  function buildSprites() {
    sprites = {};
    for (var k in T) {
      var D = T[k]; if (!D.c) continue;
      var c = document.createElement("canvas"); c.width = c.height = Math.ceil(TS * DPR); var g = c.getContext("2d"); g.scale(DPR, DPR);
      g.fillStyle = D.c[0]; g.fillRect(0, 0, TS, TS);
      for (var i = 0; i < 9; i++) { var px = hash(i, k.charCodeAt(0)) * TS, py = hash(k.charCodeAt(0), i * 3) * TS, r = TS * (0.06 + hash(i * 7, 1) * 0.1); g.fillStyle = i % 3 === 0 ? D.c[1] : "rgba(0,0,0,.14)"; g.beginPath(); g.arc(px, py, (k === "c" || k === "i" || k === "e") && i % 3 === 0 ? r * 1.8 : r, 0, 6.283); g.fill(); }
      if (k === "w") { g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(0, TS * 0.32, TS, 2); g.fillRect(0, TS * 0.66, TS, 2); }
      if (k === "k") { g.fillStyle = "rgba(0,0,0,.3)"; g.fillRect(0, TS / 2 - 1, TS, 2); g.fillRect(TS / 2, 0, 2, TS / 2); g.fillRect(TS / 4, TS / 2, 2, TS / 2); g.fillRect(TS * 0.75, TS / 2, 2, TS / 2); }
      if (k === "m") { g.fillStyle = "rgba(255,255,255,.18)"; g.fillRect(2, 2, TS - 4, 2); g.fillStyle = "#3a414a"; [[4, 4], [TS - 7, 4], [4, TS - 7], [TS - 7, TS - 7]].forEach(function (p) { g.fillRect(p[0], p[1], 3, 3); }); }
      if (k === "g") { g.fillStyle = "#5e3f27"; g.fillRect(0, TS * 0.35, TS, TS * 0.65); g.fillStyle = "#6fa04a"; for (var j = 0; j < 6; j++) g.fillRect(j * TS / 6, 0, 2, TS * 0.2); }
      g.strokeStyle = "rgba(0,0,0,.25)"; g.lineWidth = 1; g.strokeRect(0.5, 0.5, TS - 1, TS - 1);
      sprites[k] = c;
    }
    var mk = function (id, fn) { var c = document.createElement("canvas"); c.width = c.height = Math.ceil(TS * DPR); var g = c.getContext("2d"); g.scale(DPR, DPR); fn(g); sprites[id] = c; };
    mk("l", function (g) { g.strokeStyle = "#a0703f"; g.lineWidth = Math.max(2, TS * 0.09); g.beginPath(); g.moveTo(TS * 0.22, 0); g.lineTo(TS * 0.22, TS); g.moveTo(TS * 0.78, 0); g.lineTo(TS * 0.78, TS); for (var i = 0; i < 3; i++) { g.moveTo(TS * 0.22, TS * (0.17 + i * 0.33)); g.lineTo(TS * 0.78, TS * (0.17 + i * 0.33)); } g.stroke(); });
    mk("o", function (g) { g.fillStyle = "#7a4a26"; g.fillRect(TS * 0.12, 0, TS * 0.76, TS); g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(TS * 0.2, TS * 0.1, TS * 0.25, TS * 0.8); g.fillRect(TS * 0.55, TS * 0.1, TS * 0.25, TS * 0.8); g.fillStyle = "#e0b04a"; g.fillRect(TS * 0.68, TS * 0.48, TS * 0.08, TS * 0.08); });
    mk("h", function (g) { g.fillStyle = "#5a636e"; g.fillRect(0, TS * 0.2, TS, TS * 0.6); g.fillStyle = "#7d8794"; for (var i = 0; i < 4; i++) g.fillRect(i * TS / 4 + 1, TS * 0.24, TS / 4 - 3, TS * 0.52); g.fillStyle = "#e6b422"; g.fillRect(0, TS * 0.2, TS, 2); });
    mk("x", function (g) { g.fillStyle = "#9aa0a8"; for (var i = 0; i < 4; i++) { g.beginPath(); g.moveTo(i * TS / 4, TS); g.lineTo(i * TS / 4 + TS / 8, TS * 0.45); g.lineTo((i + 1) * TS / 4, TS); g.fill(); } g.fillStyle = "#6b2a22"; g.fillRect(0, TS * 0.9, TS, TS * 0.1); });
    mk("t", function (g) { g.fillStyle = "#6b4424"; g.fillRect(TS * 0.44, TS * 0.4, TS * 0.12, TS * 0.55); });
    for (var s in STN) (function (s) { mk("S_" + s, function (g) { g.font = Math.round(TS * 0.82) + "px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(STN[s].i, TS / 2, TS * 0.56); }); })(s);
  }

  /* ---- light ---- */
  function computeLight() {
    var n = BW * BH, hr = S().clock / 60, sky = hr >= 6 && hr < 19 ? 1 : hr >= 5 && hr < 6 ? 0.4 + (hr - 5) * 0.6 : hr >= 19 && hr < 20.5 ? 1 - (hr - 19) / 1.5 * 0.6 : 0.4;
    if (!LM || LM.length !== n) LM = new Float32Array(n);
    var px = Math.floor(pl.x), py = Math.floor(pl.y - 0.8);
    for (var y = 0; y < BH; y++) for (var x = 0; x < BW; x++) { var i = y * BW + x, t = GR[i]; LM[i] = t === "s" ? sky : t === "t" ? 1 : 0; }
    base().st.forEach(function (s) { if (s.t === "gen" || s.t === "medbay" || s.t === "radio") LM[s.y * BW + s.x] = Math.max(LM[s.y * BW + s.x], 0.75); });
    var pli = py * BW + px; if (pli >= 0 && pli < n) LM[pli] = Math.max(LM[pli], 0.78);
    for (var pass = 0; pass < 3; pass++) {
      for (var y1 = 1; y1 < BH; y1++) for (var x1 = 1; x1 < BW; x1++) { var j = y1 * BW + x1, dc = T[GR[j]].solid ? 0.26 : 0.085; var v = Math.max(LM[j - 1], LM[j - BW]) - dc; if (v > LM[j]) LM[j] = v; }
      for (var y2 = BH - 2; y2 >= 0; y2--) for (var x2 = BW - 2; x2 >= 0; x2--) { var k = y2 * BW + x2, dk = T[GR[k]].solid ? 0.26 : 0.085; var v2 = Math.max(LM[k + 1], LM[k + BW]) - dk; if (v2 > LM[k]) LM[k] = v2; }
    }
    lightDirty = false;
  }

  /* ---- player physics (tile units, y grows downward, pl.y = feet) ---- */
  function collides(x, y, w, h) {
    var x0 = Math.floor(x - w / 2), x1 = Math.floor(x + w / 2 - 1e-4), y0 = Math.floor(y - h), y1 = Math.floor(y - 1e-4);
    for (var yy = y0; yy <= y1; yy++) for (var xx = x0; xx <= x1; xx++) if (solidP(xx, yy)) return true;
    return false;
  }
  function onLadder(e) { var t = T[G(Math.floor(e.x), Math.floor(e.y - 0.3))], t2 = T[G(Math.floor(e.x), Math.floor(e.y - 1))]; return !!((t && t.ladder) || (t2 && t2.ladder)); }
  function stepPlayer(dt, o) {
    var sp = 4.6 * (S().energy < 15 ? 0.6 : 1), lad = onLadder(pl);
    var want = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
    pl.vx = want * sp; if (want) pl.face = want;
    if (lad) { pl.vy = keys.u ? -3.8 : keys.d ? 3.8 : 0; }
    else { pl.vy = Math.min(16, pl.vy + 30 * dt); if (keys.u && pl.gr) { pl.vy = -9.6; pl.gr = false; } }
    var nx = pl.x + pl.vx * dt;
    if (!collides(nx, pl.y, pl.w, pl.h)) pl.x = nx;
    else if (pl.gr && want && !collides(nx, pl.y - 1.02, pl.w, pl.h)) { pl.x = nx; pl.y -= 1.02; } // auto step up 1 tile
    else pl.vx = 0;
    var ny = pl.y + pl.vy * dt;
    if (!collides(pl.x, ny, pl.w, pl.h)) { pl.y = ny; pl.gr = false; }
    else { if (pl.vy > 0) { pl.y = Math.floor(ny - 1e-4) + 0; pl.gr = true; if (pl.vy > 14) o.svHurtPlayer((pl.vy - 14) * 4, 0, 1); } pl.vy = 0; }
    if (lad) pl.gr = true;
    pl.x = Math.max(1.4, Math.min(BW - 1.4, pl.x)); pl.y = Math.max(1.6, Math.min(BH - 1, pl.y));
    pl.anim += Math.abs(pl.vx) * dt;
    if (pl.cd > 0) pl.cd -= dt; if (pl.atk > 0) pl.atk -= dt; if (pl.hurt > 0) pl.hurt -= dt;
  }
  function reach(tx, ty) { var dx = tx + 0.5 - pl.x, dy = ty + 0.5 - (pl.y - 0.8); return dx * dx + dy * dy <= 4.6 * 4.6; }
  function occupied(tx, ty) {
    var hit = function (e, w, h) { return tx + 1 > e.x - w / 2 && tx < e.x + w / 2 && ty + 1 > e.y - h && ty < e.y; };
    if (hit(pl, pl.w, pl.h)) return true;
    for (var i = 0; i < zs.length; i++) if (zs[i].hp > 0 && hit(zs[i], 0.6, 1.5)) return true;
    return false;
  }

  /* ---- dig / place ---- */
  function digSpeed() { var e = EQ[st().eq.hands]; return (S().tools.pick ? 0.5 : 1) * (e && e.dig || 1) * (1 - 0.06 * lv("gat")); }
  function tryDig(tx, ty, dt, o) {
    var t = G(tx, ty), D = T[t], s = stAt(tx, ty);
    if (s && (t === "." || t === "s")) { return false; }
    if (!D || !D.hard || D.hard > 1e6) { if (t === "b") hint("سنگ بستر شکستنی نیست"); return false; }
    if (!digT || digT.x !== tx || digT.y !== ty) digT = { x: tx, y: ty, p: 0 };
    if (S().energy < 2) { hint("انرژی نداری؛ استراحت کن"); return false; }
    digT.p += dt / (D.hard * digSpeed());
    if (Math.random() < dt * 10) fx.push({ x: tx + Math.random(), y: ty + Math.random(), vx: (Math.random() - 0.5) * 3, vy: -2 - Math.random() * 2, l: 0.4, c: D.c ? D.c[0] : "#a0703f" });
    if (digT.p >= 1) {
      var got = [];
      (D.drop || []).forEach(function (d) { var q = d[1] + Math.floor(Math.random() * (d[2] - d[1] + 1)); if (q > 0 && Math.random() < A.MOD.yieldP) q++; if (q > 0) { var f = A.tryAdd(d[0], q); if (f) got.push("+" + FA(f) + " " + RES[d[0]].n); } });
      setG(tx, ty, ty < SURF ? "s" : ".");
      S().energy = A.clamp(S().energy - (D.hard > 0.8 ? 0.8 : 0.4));
      if (!D.cost) { prog("dig", null, 1); SB._dg = (SB._dg || 0) + 1; if (SB._dg >= 2) { SB._dg = 0; gainXp(1, o); } }
      if (got.length) hint(got.join("، "));
      ev(o, "sv_melee"); digT = null; commitGrid(); A.render();
    }
    return true;
  }
  function tryPlace(tx, ty, o) {
    var t = G(tx, ty);
    if (t !== "." && t !== "s") return;
    if (!reach(tx, ty)) { hint("خیلی دور است"); return; }
    if (tool.indexOf("S_") === 0) {
      var k = tool.slice(2), D = STN[k];
      if (stAt(tx, ty)) { hint("اینجا پر است"); return; }
      if (!solidP(tx, ty + 1)) { hint("وسایل باید روی زمین سفت قرار بگیرند"); return; }
      if (!has(D.cost)) { hint("منابع کافی نیست: " + D.n); return; }
      pay(D.cost); base().st.push({ t: k, x: tx, y: ty, a: S().tt || 0, f: 0 });
      hint(D.i + " " + D.n + " ساخته شد"); prog("build", null, 1); gainXp(8, o); ev(o, "sv_buy"); lightDirty = true; A.save(true); A.render();
      return;
    }
    var D2 = T[tool]; if (!D2 || !D2.cost) return;
    if ((D2.solid || D2.zs) && occupied(tx, ty)) { hint("جای کسی را گرفته‌ای"); return; }
    if (stAt(tx, ty)) { hint("اینجا یک وسیله هست"); return; }
    if (!has(D2.cost)) { hint("منابع کافی نیست: " + costPlain(D2.cost)); return; }
    pay(D2.cost); setG(tx, ty, tool); prog("build", null, 1);
    SB._bd = (SB._bd || 0) + 1; if (SB._bd >= 3) { SB._bd = 0; gainXp(1, o); }
    ev(o, "sv_pickup"); commitGrid(); A.render();
  }
  function costPlain(c) { var a = []; for (var k in c) a.push(FA(c[k]) + " " + RES[k].n); return a.join(" + "); }
  function removeStation(s, o) {
    var L = base().st; L.splice(L.indexOf(s), 1);
    var D = STN[s.t]; for (var k in D.cost) A.add(k, Math.ceil(D.cost[k] / 2));
    hint(D.n + " جمع شد (نیمی از منابع برگشت)"); ev(o, "sv_pickup"); A.save(true); lightDirty = true;
  }
  var hintEl, hintT = 0;
  function hint(t) { toast(t); }

  /* ---- stations ---- */
  function stProduce(s) {
    var tt = S().tt || 0;
    if (s.t === "garden") { var n = Math.floor((tt - s.a) / 150); return Math.max(0, Math.min(6, n)); }
    if (s.t === "water") { var n2 = Math.floor((tt - s.a) / 120); return Math.max(0, Math.min(6, n2)); }
    return 0;
  }
  function useStation(s, o) {
    var D = STN[s.t];
    if (s.t === "garden" || s.t === "water") {
      var n = stProduce(s), k = s.t === "garden" ? "food" : "water";
      if (!n) { var left = (s.t === "garden" ? 150 : 120) - ((S().tt || 0) - s.a) % (s.t === "garden" ? 150 : 120); hint(D.i + " هنوز آماده نیست (" + FA(Math.ceil(left / 60)) + " ساعت دیگر)"); return; }
      var f = A.tryAdd(k, n); if (f) { s.a = s.a + (s.t === "garden" ? 150 : 120) * f; hint(D.i + " +" + FA(f) + " " + RES[k].n); ev(o, "sv_pickup"); A.save(true); }
      return;
    }
    if (s.t === "chest") { A.open("chest"); return; }
    if (s.t === "bench") { A.open("craft"); return; }
    if (s.t === "bed") { A.sleep(); return; }
    if (s.t === "radio") { A.open("ms"); return; }
    if (s.t === "bunk") { A.open("crew"); return; }
    if (s.t === "gen") {
      var have = S().inv.coal || 0, room = 20 - (s.f || 0);
      if (room <= 0) { hint("⚙️ ژنراتور پر است"); return; }
      if (!have) { hint("⚙️ برای روشن ماندن زغال‌سنگ لازم است (" + FA(s.f || 0) + "/۲۰)"); return; }
      var put = Math.min(have, Math.ceil(room)); A.add("coal", -put); s.f = (s.f || 0) + put; hint("⚙️ " + FA(put) + " زغال در ژنراتور (" + FA(s.f) + "/۲۰)"); ev(o, "sv_reload"); A.save(true); return;
    }
    if (s.t === "turret") { hint("🗼 " + (power() > 0 ? "برجک آماده است" : "برجک برق ندارد؛ ژنراتور بساز و زغال بریز")); return; }
    if (s.t === "lift") { hint("🛠️ ماشین را کنار دریچهٔ پناهگاه پارک کن تا موقع خروج تعمیر شده باشد"); return; }
    if (s.t === "medbay") { hint("🏥 کنار تخت درمان سلامتی سریع برمی‌گردد"); return; }
  }
  function power() { var p = 0; base().st.forEach(function (s) { if (s.t === "gen") p += s.f || 0; }); return p; }
  function usePower(a) { var L = base().st; for (var i = 0; i < L.length; i++) if (L[i].t === "gen" && L[i].f > 0) { L[i].f = Math.max(0, L[i].f - a); return true; } return false; }

  /* ---- raids ---- */
  var ZT = {
    walk:  { n: "زامبی", hp: 34, sp: 1.35, dmg: 8, bd: 12, col: "#5d7a4a", h: 1.5 },
    run:   { n: "دونده", hp: 22, sp: 2.7, dmg: 6, bd: 7, col: "#7a8a4a", h: 1.4 },
    brute: { n: "غول", hp: 130, sp: 0.95, dmg: 18, bd: 40, col: "#4a5a3a", h: 1.85 },
    dig:   { n: "حفار", hp: 45, sp: 1.1, dmg: 9, bd: 30, col: "#6a5a3a", h: 1.35 }
  };
  function raidKey() { var hr = S().clock / 60, d = S().stats.days; return hr >= 21 ? d : hr < 4 ? d - 1 : -1; }
  function maybeRaid(o) {
    if (raid) return;
    var k = raidKey(); if (k < 0 || base().raid === k) return;
    var d = S().stats.days, n = Math.min(4 + (d - 1) * 2, 20);
    raid = { n: n, left: n, t: 1.5, k: k, spawned: 0 };
    base().raid = k; A.save(true);
    hint("🧟 حملهٔ شبانه! " + FA(n) + " زامبی به پناهگاه نزدیک می‌شوند"); ev(o, "sv_wreck");
  }
  function spawnZ() {
    var d = S().stats.days, r = Math.random(), type = d >= 3 && r < 0.14 ? "brute" : d >= 2 && r < 0.3 ? "dig" : r < 0.55 ? "run" : "walk", Z = ZT[type], side = Math.random() < 0.5;
    var hpk = 1 + (d - 1) * 0.08;
    zs.push({ type: type, x: side ? 1.6 : BW - 1.6, y: SURF, vx: 0, vy: 0, hp: Z.hp * hpk, max: Z.hp * hpk, cd: 0, face: side ? 1 : -1, anim: Math.random() * 6, hit: 0, slow: 0 });
  }
  var DIST = null;
  function buildPath() {
    var n = BW * BH; if (!DIST || DIST.length !== n) DIST = new Float32Array(n);
    for (var i = 0; i < n; i++) DIST[i] = 1e9;
    var sx = Math.floor(pl.x), sy = Math.floor(pl.y - 0.5), q = [[sy * BW + sx, 0]];
    DIST[sy * BW + sx] = 0;
    // small binary-heap dijkstra
    var heap = [sy * BW + sx], pr = {}; pr[sy * BW + sx] = 0;
    var push = function (id, c) { heap.push(id); pr[id] = c; var i = heap.length - 1; while (i > 0) { var p = (i - 1) >> 1; if (pr[heap[p]] <= pr[heap[i]]) break; var tmp = heap[p]; heap[p] = heap[i]; heap[i] = tmp; i = p; } };
    var pop = function () { var top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; var i = 0; for (;;) { var l = i * 2 + 1, r = l + 1, m = i; if (l < heap.length && pr[heap[l]] < pr[heap[m]]) m = l; if (r < heap.length && pr[heap[r]] < pr[heap[m]]) m = r; if (m === i) break; var tmp = heap[m]; heap[m] = heap[i]; heap[i] = tmp; i = m; } } return top; };
    var guard = 0;
    while (heap.length && guard++ < 20000) {
      var cur = pop(), cd = pr[cur]; if (cd > DIST[cur]) continue;
      var x = cur % BW, y = (cur / BW) | 0;
      for (var k = 0; k < 4; k++) {
        var nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0);
        if (nx < 1 || ny < 0 || nx >= BW - 1 || ny >= BH - 1) continue;
        var t = T[G(nx, ny)], c;
        if (t.zs) { if (!t.zhp) continue; var cell = blockHp(nx, ny); c = 2 + cell / 9; } else c = t.trap ? 3 : 1;
        var nid = ny * BW + nx, nc = cd + c;
        if (nc < DIST[nid]) { DIST[nid] = nc; push(nid, nc); }
      }
    }
    pathDirty = false;
  }
  var BHP = {};
  function blockHp(x, y) { var k = y * BW + x; if (BHP[k] == null) BHP[k] = T[G(x, y)].zhp || 0; return BHP[k]; }
  function stepZ(z, dt, o) {
    var Z = ZT[z.type], cxI = Math.floor(z.x), cyI = Math.floor(z.y - 0.5);
    z.anim += dt * 6; if (z.cd > 0) z.cd -= dt; if (z.hit > 0) z.hit -= dt;
    var trap = T[G(cxI, cyI)].trap; if (trap) { z.hp -= 12 * dt; z.slow = 0.3; if (Math.random() < dt * 4) fx.push({ x: z.x, y: z.y - 0.6, vx: (Math.random() - 0.5) * 2, vy: -2, l: 0.4, c: "#8a1a1a" }); }
    if (z.slow > 0) z.slow -= dt;
    var sp = Z.sp * (z.slow > 0 ? 0.5 : 1);
    // attack player
    var dx = pl.x - z.x, dy = (pl.y - 0.7) - (z.y - 0.7);
    if (Math.abs(dx) < 0.8 && Math.abs(dy) < 1.2) { z.face = dx >= 0 ? 1 : -1; if (z.cd <= 0) { z.cd = 1; o.svHurtPlayer(Z.dmg, z.face, 0); pl.hurt = 0.3; pl.vx += z.face * 2; } return; }
    // falling unless climbing
    var below = solidZ(cxI, Math.floor(z.y + 0.05)) || T[G(cxI, Math.floor(z.y + 0.05))].ladder, wallAdj = solidZ(cxI - 1, cyI) || solidZ(cxI + 1, cyI) || T[G(cxI, cyI)].ladder;
    // choose next cell
    var best = null, bv = DIST[cyI * BW + cxI];
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var v = DIST[(cyI + d[1]) * BW + cxI + d[0]]; if (v < bv - 1e-3) { bv = v; best = d; } });
    if (!below && !wallAdj && (!best || best[1] !== -1)) { z.vy = Math.min(14, z.vy + 28 * dt); var ny = z.y + z.vy * dt; if (!solidZ(cxI, Math.floor(ny))) { z.y = ny; return; } z.y = Math.floor(ny); z.vy = 0; return; }
    z.vy = 0;
    if (!best) return;
    var tx = cxI + best[0], ty = cyI + best[1], tt = T[G(tx, ty)];
    if (tt.zs) {
      // attack the block in the way
      z.face = best[0] || z.face;
      var k = ty * BW + tx; BHP[k] = blockHp(tx, ty) - Z.bd * dt;
      if (Math.random() < dt * 5) fx.push({ x: tx + 0.5, y: ty + 0.5, vx: (Math.random() - 0.5) * 3, vy: -2, l: 0.35, c: T[G(tx, ty)].c ? T[G(tx, ty)].c[0] : "#7a4a26" });
      if (BHP[k] <= 0) { delete BHP[k]; setG(tx, ty, ty < SURF ? "s" : "."); commitGrid(); ev(o, "sv_carhit"); }
      return;
    }
    var gx = tx + 0.5, gy = ty + 1;
    if (best[1] === -1) { z.y -= sp * 0.7 * dt; if (z.y < gy) z.y = gy; z.x += Math.sign(cxI + 0.5 - z.x) * Math.min(Math.abs(cxI + 0.5 - z.x), sp * dt); }
    else if (best[1] === 1) { z.y += sp * 1.6 * dt; z.x += Math.sign(cxI + 0.5 - z.x) * Math.min(Math.abs(cxI + 0.5 - z.x), sp * dt); }
    else { z.face = best[0]; z.x += best[0] * sp * dt; var c2 = Math.floor(z.y - 0.5); if (Math.abs(z.y - (c2 + 1)) > 0.02) z.y += Math.sign(c2 + 1 - z.y) * Math.min(Math.abs(c2 + 1 - z.y), sp * dt); }
  }
  function killZ(z, o) {
    z.hp = 0; earn(o, 6); st().kills++; prog("kill", null, 1); gainXp(4, o);
    for (var i = 0; i < 10; i++) fx.push({ x: z.x, y: z.y - 0.8, vx: (Math.random() - 0.5) * 5, vy: -Math.random() * 4, l: 0.6, c: i % 2 ? "#6a1414" : ZT[z.type].col });
    if (Math.random() < 0.25) { var k = ["cloth", "meds", "fuel", "iron"][(Math.random() * 4) | 0]; if (A.tryAdd(k, 1)) hint("زامبی " + RES[k].n + " انداخت"); }
    ev(o, "sv_pickup");
  }
  function attack(o) {
    if (pl.cd > 0) return; pl.cd = 0.42; pl.atk = 0.18; S().energy = A.clamp(S().energy - 0.6);
    var dmg = (10 + weapDmg()) * (1 + 0.15 * lv("str")), hitAny = false;
    zs.forEach(function (z) { if (z.hp <= 0) return; var dx = z.x - pl.x; if (Math.abs(dx) < 1.6 && dx * pl.face > -0.3 && Math.abs((z.y - 0.7) - (pl.y - 0.7)) < 1.3) { z.hp -= dmg; z.hit = 0.15; z.x += pl.face * 0.35; hitAny = true; for (var i = 0; i < 5; i++) fx.push({ x: z.x, y: z.y - 1, vx: pl.face * Math.random() * 4, vy: -Math.random() * 3, l: 0.4, c: "#7a1010" }); if (z.hp <= 0) killZ(z, o); } });
    ev(o, hitAny ? "sv_melee" : "sv_swing");
  }
  var shots = [];
  function turrets(dt, o) {
    var resd = (st().res || []).length;
    base().st.forEach(function (s) {
      if (s.t !== "turret") return;
      s.cd = (s.cd || 0) - dt; if (s.cd > 0) return;
      var best = null, bd = 64;
      zs.forEach(function (z) { if (z.hp <= 0) return; var dx = z.x - (s.x + 0.5), dy = (z.y - 0.8) - (s.y + 0.3), d = dx * dx + dy * dy; if (d < bd && los(s.x + 0.5, s.y + 0.3, z.x, z.y - 0.8)) { bd = d; best = z; } });
      if (!best) return;
      if (!usePower(0.04)) { s.cd = 1; return; }
      s.cd = 0.5; best.hp -= 9; best.hit = 0.12; shots.push({ x0: s.x + 0.5, y0: s.y + 0.25, x1: best.x, y1: best.y - 0.8, l: 0.08 });
      ev(o, "sv_shot"); if (best.hp <= 0) killZ(best, o);
    });
    // recruited survivors help defend
    if (resd) { SB._rd = (SB._rd || 0) - dt; if (SB._rd <= 0) { SB._rd = 1.4 / resd; var z = zs.filter(function (q) { return q.hp > 0 && Math.abs(q.x - pl.x) < 9; })[0]; if (z) { z.hp -= 5; z.hit = 0.1; shots.push({ x0: pl.x - 1.2, y0: pl.y - 1, x1: z.x, y1: z.y - 0.8, l: 0.06 }); if (z.hp <= 0) killZ(z, o); } } }
  }
  function los(x0, y0, x1, y1) { var n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2); for (var i = 1; i < n; i++) { var x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (solidZ(Math.floor(x), Math.floor(y))) return false; } return true; }

  /* ---- scene UI ---- */
  var HOT = [["dig", "⛏️", "حفاری / استفاده"], ["D", "🟫"], ["w", "🪵"], ["k", "🧱"], ["m", "🔩"], ["l", "🪜"], ["t", "🔥"], ["o", "🚪"], ["h", "🛡️"], ["x", "🔺"], ["stn", "🏗️", "وسایل"]];
  function btn(txt, css, label) { var b = el("button", "position:absolute;border-radius:14px;color:#fff;font:inherit;font-weight:900;display:flex;align-items:center;justify-content:center;padding:0;" + css, txt); b.className = "sbb sbglass"; if (label) b.setAttribute("aria-label", label); ui.root.appendChild(b); return b; }
  function hold(b, k) {
    var on = function (e) { e.preventDefault(); e.stopPropagation(); keys[k] = 1; b.style.background = "rgba(245,182,50,.45)"; }, off = function (e) { e && e.preventDefault(); keys[k] = 0; b.style.background = ""; };
    b.addEventListener("pointerdown", on); b.addEventListener("pointerup", off); b.addEventListener("pointercancel", off); b.addEventListener("pointerleave", off);
  }
  function makeUI() {
    if (ui.root) return;
    ui.root = el("div", "position:fixed;inset:0;z-index:39;display:none;background:#0b0a0d;touch-action:none;direction:rtl");
    cv = el("canvas", "position:absolute;inset:0;width:100%;height:100%;touch-action:none"); ui.root.appendChild(cv); cx = cv.getContext("2d");
    var L = btn("◀", "left:14px;bottom:18px;width:62px;height:62px;font-size:26px", "چپ"), Rr = btn("▶", "left:84px;bottom:18px;width:62px;height:62px;font-size:26px", "راست");
    hold(L, "l"); hold(Rr, "r");
    var J = btn("⤒", "right:14px;bottom:86px;width:58px;height:58px;font-size:24px", "پرش / بالا"), Dn = btn("⤓", "right:14px;bottom:18px;width:58px;height:58px;font-size:24px", "پایین");
    hold(J, "u"); hold(Dn, "d");
    ui.atk = btn("⚔️", "right:80px;bottom:18px;width:62px;height:62px;font-size:26px", "ضربه");
    ui.atk.addEventListener("pointerdown", function (e) { e.preventDefault(); e.stopPropagation(); attack(cur()); });
    ui.exit = btn("⬆️ خروج", "left:14px;top:14px;height:40px;padding:0 14px;font-size:13px", "خروج از پناهگاه");
    ui.exit.addEventListener("click", function (e) { e.stopPropagation(); exitBase(); });
    ui.info = el("div", "position:absolute;left:14px;top:60px;color:#fff;font-size:11px;font-weight:800;padding:4px 8px;border-radius:10px;line-height:1.6;pointer-events:none"); ui.info.className = "sbglass"; ui.root.appendChild(ui.info);
    ui.hot = el("div", "position:absolute;bottom:10px;left:50%;transform:translateX(-50%);display:flex;gap:3px;padding:4px;border-radius:14px;max-width:calc(100vw - 320px);overflow-x:auto;direction:ltr"); ui.hot.className = "sbglass"; ui.root.appendChild(ui.hot);
    HOT.forEach(function (h) {
      var b = el("button", "flex:none;width:36px;height:42px;border-radius:10px;border:0;background:rgba(255,255,255,.08);color:#fff;font-size:20px;position:relative;padding:0", h[1] + "<span style='position:absolute;bottom:1px;left:0;right:0;font-size:8px;font-weight:800;color:#f5d68a' data-c='" + h[0] + "'></span>");
      b.className = "sbb"; b.setAttribute("aria-label", h[2] || (T[h[0]] && T[h[0]].n) || h[0]); b.dataset.k = h[0];
      b.addEventListener("click", function (e) { e.stopPropagation(); if (h[0] === "stn") { openStations(); return; } tool = h[0]; refreshHot(); var D = T[h[0]]; if (D && D.cost) hint(D.i + " " + D.n + " · " + costPlain(D.cost)); else hint("⛏️ روی خاک نگه دار تا حفاری شود؛ روی وسایل بزن تا استفاده شوند"); });
      ui.hot.appendChild(b);
    });
    ui.pick = el("div", "position:absolute;inset:0;background:rgba(5,6,10,.6);display:none;align-items:center;justify-content:center;z-index:2"); ui.root.appendChild(ui.pick);
    ui.pick.addEventListener("click", function (e) { if (e.target === ui.pick) ui.pick.style.display = "none"; });
    // canvas input: hold to dig, tap to place/use
    var act = function (e, first) {
      var r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, tx = Math.floor((mx + camX) / TS), ty = Math.floor((my + camY) / TS);
      ui.tgt = { x: tx, y: ty };
      if (!first) return;
      var o = cur(); if (!o) return;
      var s = stAt(tx, ty);
      if (tool === "dig") {
        // tap a zombie = attack it
        var zt = zs.filter(function (z) { return z.hp > 0 && tx + 0.5 > z.x - 0.7 && tx + 0.5 < z.x + 0.7 && ty + 0.5 > z.y - 1.8 && ty + 0.5 < z.y + 0.2; })[0];
        if (zt) { pl.face = zt.x >= pl.x ? 1 : -1; attack(o); ui.down = false; return; }
        if (s && (G(tx, ty) === "." || G(tx, ty) === "s")) { if (!reach(tx, ty)) { hint("نزدیک‌تر برو"); ui.down = false; return; } ui.down = false; ui.press = { s: s, t: performance.now() }; return; }
        if (!reach(tx, ty)) { hint("خیلی دور است؛ نزدیک‌تر برو"); ui.down = false; }
      } else { tryPlace(tx, ty, o); ui.down = false; }
    };
    cv.addEventListener("pointerdown", function (e) { e.preventDefault(); ui.down = true; ui.press = null; act(e, true); });
    cv.addEventListener("pointermove", function (e) { if (ui.down) act(e, false); });
    var up = function () { ui.down = false; digT = null; if (ui.press) { var p = ui.press; ui.press = null; if (performance.now() - p.t > 650) { if (confirm("«" + STN[p.s.t].n + "» جمع شود؟ نیمی از منابع برمی‌گردد.")) removeStation(p.s, cur()); } else useStation(p.s, cur()); } };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    document.body.appendChild(ui.root);
    window.addEventListener("resize", function () { if (B.on) resize(); });
  }
  function refreshHot() {
    var I = S().inv;
    ui.hot.querySelectorAll("button").forEach(function (b) {
      var k = b.dataset.k, on = k === tool || (k === "stn" && tool.indexOf("S_") === 0);
      b.style.background = on ? "rgba(245,182,50,.55)" : "rgba(255,255,255,.08)";
      var c = b.querySelector("[data-c]"), D = T[k];
      if (D && D.cost) { var n = 1e9; for (var r in D.cost) n = Math.min(n, Math.floor((I[r] || 0) / D.cost[r])); c.textContent = FA(n); b.style.opacity = n > 0 ? 1 : 0.5; }
      else if (k === "stn" && tool.indexOf("S_") === 0) c.textContent = STN[tool.slice(2)].i;
    });
  }
  function openStations() {
    var h = "<div style='width:min(94vw,600px);max-height:86vh;overflow:auto;border-radius:18px;padding:10px;color:#fff;background:rgba(24,26,32,.95);border:1px solid rgba(255,255,255,.18)'><div style='display:flex;justify-content:space-between;align-items:center;margin-bottom:8px'><b>🏗️ ساخت وسایل پناهگاه</b><button class='sbb sbsm d' data-x='1'>✕</button></div>";
    h += "<div style='font-size:11px;color:#aab;margin-bottom:6px'>یکی را انتخاب کن، بعد روی یک خانهٔ خالی که زیرش زمین سفت است بزن. برای جمع کردن یک وسیله، رویش انگشت را نگه دار.</div>";
    for (var k in STN) { var D = STN[k], ok = has(D.cost), cnt = base().st.filter(function (s) { return s.t === k; }).length; h += "<div class='sbrow'><span style='font-size:22px'>" + D.i + "</span><div style='flex:1;font-size:13px;font-weight:800'>" + D.n + (cnt ? " <span style='color:#9be3ae;font-size:11px'>(" + FA(cnt) + " عدد)</span>" : "") + "<div style='font-size:11px;font-weight:400;color:#aab'>" + D.d + " · " + costTxt(D.cost) + "</div></div><button class='sbb sbsm " + (ok ? "g" : "d") + "' data-s='" + k + "'>انتخاب</button></div>"; }
    h += "</div>";
    ui.pick.innerHTML = h; ui.pick.style.display = "flex";
    ui.pick.querySelector("[data-x]").onclick = function () { ui.pick.style.display = "none"; };
    ui.pick.querySelectorAll("[data-s]").forEach(function (b) { b.onclick = function () { var k = b.getAttribute("data-s"); if (!has(STN[k].cost)) { hint("منابع کافی نیست"); return; } tool = "S_" + k; ui.pick.style.display = "none"; refreshHot(); hint(STN[k].i + " حالا روی یک جای خالی بزن"); }; });
  }
  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1); VW = window.innerWidth; VH = window.innerHeight;
    cv.width = Math.round(VW * DPR); cv.height = Math.round(VH * DPR);
    var nt = Math.max(24, Math.min(46, Math.round(VH / 12.5)));
    if (nt !== TS || !sprites.d) { TS = nt; buildSprites(); }
  }
  function cur() { var r = A.run(); return r && r.o; }

  /* ---- enter / exit ---- */
  function enterBase(o) {
    makeUI(); GR = base().g.split(""); BHP = {}; zs = []; fx = []; shots = []; raid = null; digT = null; tool = "dig";
    pl.x = HX + 0.5; pl.y = SURF + 4; pl.vx = pl.vy = 0;
    // car parked near the hatch?
    var cp = o.chassis && o.chassis.getPosition(); B.carNear = !!(cp && !o.svWrecked && Math.abs(cp.x - W.hatchX) < 22);
    B.on = true; SB.scene = "base"; SB.hold = true; lightDirty = pathDirty = true;
    ui.root.style.display = "block"; resize(); refreshHot(); camX = pl.x * TS - VW / 2; camY = pl.y * TS - VH / 2;
    A.close(); ev(o, "sv_pickup");
    hint("🏠 پناهگاه — حفاری کن، بساز و از خودت دفاع کن");
    if (B.carNear && hasSt("lift")) hint("🛠️ ماشین روی جک تعمیرگاه است");
  }
  function exitBase(force) {
    var o = cur();
    if (!force && raid && zs.some(function (z) { return z.hp > 0; })) { hint("وسط حمله نمی‌شود بیرون رفت! اول زامبی‌ها را دفع کن"); return; }
    if (GR) commitGrid();
    B.on = false; SB.scene = null; SB.hold = false; if (ui.root) ui.root.style.display = "none"; ui.pick && (ui.pick.style.display = "none");
    keys.l = keys.r = keys.u = keys.d = 0;
    if (o && !o.ended) {
      o.pl.x = W.hatchX + 1.2; o.pl.y = o.height(o.pl.x); o.pl.vx = 0; o.pl.vy = 0;
      if (B.carNear && hasSt("lift") && !o.svWrecked) { var cp = o.chassis.getPosition(); if (Math.abs(cp.x - W.hatchX) < 22) { o.carHp = o.carMaxHp; hint("🛠️ ماشین کامل تعمیر شد"); } }
    }
    A.save(true);
  }

  /* ---- per-frame ---- */
  function baseFrame(o, dt, live) {
    if (!B.on) return;
    if (o.ended) { exitBase(true); return; }
    dt = Math.min(dt, 0.05);
    if (live) {
      A.advClock(dt); var moving = Math.abs(pl.vx) > 1; A.needs(dt, moving ? 0.4 : 0.12, 0);
      tick1 += dt;
      if (tick1 >= 1) {
        tick1 -= 1; var s = S(), P = o.pl;
        var dmg = (s.hunger <= 0 ? 1.2 : 0) + (s.thirst <= 0 ? 1.8 : 0) + (s.energy <= 0 ? 0.4 : 0);
        if (dmg > 0) o.svHurtPlayer(dmg, 0, 1);
        else if (s.hunger > 40 && s.thirst > 40 && P.hp < P.max) { var near = base().st.some(function (q) { return q.t === "medbay" && Math.abs(q.x + 0.5 - pl.x) < 4 && Math.abs(q.y - pl.y) < 3; }); P.hp = Math.min(P.max, P.hp + (near ? 3 : 0.8) * A.MOD.regen); }
        if ((S().clock | 0) % 30 === 0) lightDirty = true;
        maybeRaid(o);
        crewTick(o);
        refreshHot();
      }
      stepPlayer(dt, o);
      if (ui.down && tool === "dig" && ui.tgt) { if (reach(ui.tgt.x, ui.tgt.y)) tryDig(ui.tgt.x, ui.tgt.y, dt, o); }
      if (raid) {
        raid.t -= dt;
        if (raid.spawned < raid.n && raid.t <= 0) { spawnZ(); raid.spawned++; raid.t = 2.2 + Math.random() * 1.5; }
        if (pathDirty || (SB._pt = (SB._pt || 0) + dt) > 0.45) { SB._pt = 0; buildPath(); }
        for (var i = 0; i < zs.length; i++) if (zs[i].hp > 0) { stepZ(zs[i], dt, o); if (zs[i].hp <= 0) killZ(zs[i], o); }
        zs = zs.filter(function (z) { return z.hp > 0; });
        turrets(dt, o);
        if (raid.spawned >= raid.n && !zs.length) {
          var rw = 30 * raid.n; earn(o, rw); st().raids++; prog("raid", null, 1); gainXp(25 + raid.n * 2, o);
          hint("🏆 حمله دفع شد! +" + FA(rw) + " سکه"); ev(o, "sv_buy"); raid = null; A.save(true);
        }
      }
      for (var f = fx.length - 1; f >= 0; f--) { var p = fx[f]; p.l -= dt; p.vy += 12 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.l <= 0) fx.splice(f, 1); }
      for (var q = shots.length - 1; q >= 0; q--) { shots[q].l -= dt; if (shots[q].l <= 0) shots.splice(q, 1); }
    }
    if (lightDirty || (SB._lt = (SB._lt || 0) + dt) > 0.12) { SB._lt = 0; computeLight(); }
    render(o);
  }
  function render(o) {
    var c = cx; c.setTransform(DPR, 0, 0, DPR, 0, 0);
    var tcx = pl.x * TS - VW / 2, tcy = (pl.y - 0.8) * TS - VH / 2;
    camX += (tcx - camX) * 0.18; camY += (tcy - camY) * 0.18;
    camX = Math.max(0, Math.min(BW * TS - VW, camX)); camY = Math.max(-TS * 2, Math.min(BH * TS - VH, camY));
    if (BW * TS < VW) camX = (BW * TS - VW) / 2;
    camX = Math.round(camX); camY = Math.round(camY);
    var hr = S().clock / 60, day = hr >= 6 && hr < 19;
    var sg = c.createLinearGradient(0, -camY - TS * 2, 0, SURF * TS - camY);
    sg.addColorStop(0, day ? "#6aa7d8" : "#0b1430"); sg.addColorStop(1, day ? "#c9b08a" : "#2a2238");
    c.fillStyle = "#120e0c"; c.fillRect(0, 0, VW, VH);
    c.fillStyle = sg; c.fillRect(0, 0, VW, SURF * TS - camY + 1);
    var x0 = Math.max(0, Math.floor(camX / TS)), x1 = Math.min(BW - 1, Math.ceil((camX + VW) / TS)), y0 = Math.max(0, Math.floor(camY / TS)), y1 = Math.min(BH - 1, Math.ceil((camY + VH) / TS));
    // distant silhouettes on surface
    if (y0 < SURF) { c.fillStyle = day ? "rgba(60,70,60,.55)" : "rgba(20,20,35,.8)"; for (var bx = 0; bx < BW; bx += 3) { var bh = 1 + hash(bx, 3) * 2.5; c.fillRect(bx * TS - camX, (SURF - bh) * TS - camY, TS * 2.6, bh * TS); } }
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
      var t = G(x, y), sx = x * TS - camX, sy = y * TS - camY;
      if (y >= SURF && !T[t].solid) { c.fillStyle = (x + y) % 2 ? "#2b211a" : "#2f241c"; c.fillRect(sx, sy, TS, TS); }
      var sp = sprites[t]; if (sp) c.drawImage(sp, sx, sy, TS, TS);
      if (t === "t") { var fl = 0.8 + Math.sin(performance.now() / 90 + x) * 0.2; c.fillStyle = "#ffb43a"; c.beginPath(); c.ellipse(sx + TS / 2, sy + TS * 0.32, TS * 0.12 * fl, TS * 0.2 * fl, 0, 0, 6.283); c.fill(); c.fillStyle = "#fff2b0"; c.beginPath(); c.arc(sx + TS / 2, sy + TS * 0.36, TS * 0.06, 0, 6.283); c.fill(); }
      var bk = BHP[y * BW + x]; if (bk != null && T[t].zhp) { c.fillStyle = "rgba(0,0,0," + (0.55 * (1 - bk / T[t].zhp)).toFixed(2) + ")"; c.fillRect(sx, sy, TS, TS); }
    }
    // hatch frame on the surface
    c.fillStyle = "#3a414a"; c.fillRect(HX * TS - camX - 4, SURF * TS - camY - 6, TS + 8, 6);
    // stations
    base().st.forEach(function (s) { if (s.x < x0 - 1 || s.x > x1 + 1 || s.y < y0 - 1 || s.y > y1 + 1) return; var sx = s.x * TS - camX, sy = s.y * TS - camY; c.drawImage(sprites["S_" + s.t], sx, sy, TS, TS);
      var n = stProduce(s); if (n) { c.fillStyle = "#6fd38a"; c.beginPath(); c.arc(sx + TS * 0.85, sy + TS * 0.15, TS * 0.17, 0, 6.283); c.fill(); c.fillStyle = "#08210f"; c.font = "bold " + Math.round(TS * 0.25) + "px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(FA(n), sx + TS * 0.85, sy + TS * 0.16); }
      if (s.t === "gen") { c.fillStyle = "rgba(0,0,0,.5)"; c.fillRect(sx + 3, sy - 4, TS - 6, 3); c.fillStyle = "#f3dc4a"; c.fillRect(sx + 3, sy - 4, (TS - 6) * Math.min(1, (s.f || 0) / 20), 3); } });
    // residents
    (st().res || []).forEach(function (r, i) { var rx = ((r.x == null) ? (r.x = HX + 2 + i) : r.x); drawMan(c, rx * TS - camX, (r.y || SURF + 7) * TS - camY, r.face || 1, r.anim || 0, r.col || "#4a6a8a", false, 0, true); });
    // zombies
    zs.forEach(function (z) { var Z = ZT[z.type]; drawZombie(c, z.x * TS - camX, z.y * TS - camY, z, Z); });
    // player
    drawMan(c, pl.x * TS - camX, pl.y * TS - camY, pl.face, pl.anim, "#3e6b8f", pl.hurt > 0, pl.atk, false, st().eq);
    shots.forEach(function (s) { c.strokeStyle = "rgba(255,230,140,.9)"; c.lineWidth = 2; c.beginPath(); c.moveTo(s.x0 * TS - camX, s.y0 * TS - camY); c.lineTo(s.x1 * TS - camX, s.y1 * TS - camY); c.stroke(); });
    fx.forEach(function (p) { c.fillStyle = p.c; c.fillRect(p.x * TS - camX - 2, p.y * TS - camY - 2, 4, 4); });
    // darkness
    for (var yy = y0; yy <= y1; yy++) for (var xx = x0; xx <= x1; xx++) { var lv2 = LM[yy * BW + xx], a = (1 - Math.min(1, lv2 * 1.25)) * 0.94; if (a > 0.02) { c.fillStyle = "rgba(4,3,8," + a.toFixed(2) + ")"; c.fillRect(xx * TS - camX, yy * TS - camY, TS + 0.5, TS + 0.5); } }
    // target highlight + dig progress
    if (ui.tgt && (ui.down || tool !== "dig")) { var tx = ui.tgt.x, ty = ui.tgt.y, ok = reach(tx, ty); c.strokeStyle = ok ? "rgba(255,255,255,.8)" : "rgba(255,90,90,.8)"; c.lineWidth = 2; c.strokeRect(tx * TS - camX + 1, ty * TS - camY + 1, TS - 2, TS - 2); }
    if (digT) { c.fillStyle = "rgba(0,0,0,.6)"; c.fillRect(digT.x * TS - camX + 3, digT.y * TS - camY + TS - 7, TS - 6, 4); c.fillStyle = "#f5b632"; c.fillRect(digT.x * TS - camX + 3, digT.y * TS - camY + TS - 7, (TS - 6) * Math.min(1, digT.p), 4); }
    // info
    var P = o.pl, tx2 = "❤️ " + FA(Math.max(0, P.hp)) + "/" + FA(P.max) + "  🛡️ " + FA(armor() * 100) + "٪";
    if (raid) tx2 += "<br><span style='color:#ff8a8a'>🧟 حمله: " + FA(raid.n - raid.spawned + zs.length) + " زامبی</span>";
    else { var hrs = S().clock / 60; tx2 += "<br><span style='color:#cfd3da'>" + (hrs >= 17 && hrs < 21 ? "⚠️ ساعت ۲۱ حملهٔ شبانه شروع می‌شود" : "عمق: " + FA(Math.max(0, Math.floor(pl.y - SURF))) + " متر") + "</span>"; }
    if (hasSt("gen")) tx2 += "<br>⚡ برق: " + FA(power());
    if (ui.info._h !== tx2) { ui.info._h = tx2; ui.info.innerHTML = tx2; }
  }
  function drawMan(c, sx, sy, face, anim, col, hurt, atk, npc, eq) {
    var u = TS, k = Math.sin(anim * 3);
    c.save(); c.translate(sx, sy);
    c.fillStyle = "rgba(0,0,0,.3)"; c.beginPath(); c.ellipse(0, 0, u * 0.32, u * 0.07, 0, 0, 6.283); c.fill();
    c.strokeStyle = "#2a2a30"; c.lineWidth = u * 0.13; c.lineCap = "round";
    c.beginPath(); c.moveTo(-u * 0.08, -u * 0.62); c.lineTo(-u * 0.1 + k * u * 0.14, -u * 0.02); c.moveTo(u * 0.08, -u * 0.62); c.lineTo(u * 0.1 - k * u * 0.14, -u * 0.02); c.stroke();
    var bc = hurt ? "#c94a4a" : (eq && EQ[eq.body] ? ({ body1: "#6b5a3a", body2: "#7d8794", body3: "#3b4a3a" })[eq.body] : col);
    c.fillStyle = bc; c.fillRect(-u * 0.2, -u * 1.22, u * 0.4, u * 0.64);
    c.strokeStyle = bc; c.lineWidth = u * 0.11; c.beginPath(); c.moveTo(0, -u * 1.12); c.lineTo(face * u * (atk > 0 ? 0.55 : 0.28), -u * (atk > 0 ? 1.02 : 0.78)); c.stroke();
    if (atk > 0 || (eq && eq.weap)) { c.strokeStyle = "#b9bec6"; c.lineWidth = u * 0.06; c.beginPath(); c.moveTo(face * u * (atk > 0 ? 0.55 : 0.28), -u * (atk > 0 ? 1.02 : 0.78)); c.lineTo(face * u * (atk > 0 ? 0.95 : 0.36), -u * (atk > 0 ? 1.12 : 1.18)); c.stroke(); }
    c.fillStyle = "#e0b48a"; c.beginPath(); c.arc(0, -u * 1.38, u * 0.17, 0, 6.283); c.fill();
    if (eq && EQ[eq.head]) { c.fillStyle = ({ hat1: "#8a5a3a", hat2: "#e6b422", hat3: "#4a5a3a" })[eq.head]; c.beginPath(); c.arc(0, -u * 1.42, u * 0.19, 3.14, 6.283); c.fill(); c.fillRect(-u * 0.22 * (face < 0 ? 1 : 0.6), -u * 1.43, u * 0.42, u * 0.05); }
    else if (npc) { c.fillStyle = "#5a3a2a"; c.beginPath(); c.arc(0, -u * 1.44, u * 0.17, 3.14, 6.283); c.fill(); }
    c.fillStyle = "#111"; c.fillRect(face * u * 0.07 - u * 0.02, -u * 1.41, u * 0.04, u * 0.04);
    c.restore();
  }
  function drawZombie(c, sx, sy, z, Z) {
    var u = TS * (Z.h / 1.5), k = Math.sin(z.anim), f = z.face;
    c.save(); c.translate(sx, sy);
    c.fillStyle = "rgba(0,0,0,.3)"; c.beginPath(); c.ellipse(0, 0, u * 0.32, u * 0.07, 0, 0, 6.283); c.fill();
    c.strokeStyle = "#33302a"; c.lineWidth = u * 0.13; c.lineCap = "round";
    c.beginPath(); c.moveTo(-u * 0.08, -u * 0.6); c.lineTo(-u * 0.12 + k * u * 0.12, 0); c.moveTo(u * 0.08, -u * 0.6); c.lineTo(u * 0.12 - k * u * 0.12, 0); c.stroke();
    c.fillStyle = z.hit > 0 ? "#fff" : "#4a3a30"; c.fillRect(-u * 0.21, -u * 1.2, u * 0.42, u * 0.64);
    c.strokeStyle = z.hit > 0 ? "#fff" : Z.col; c.lineWidth = u * 0.11; c.beginPath(); c.moveTo(0, -u * 1.1); c.lineTo(f * u * 0.55, -u * (1.05 + k * 0.05)); c.stroke();
    c.fillStyle = z.hit > 0 ? "#fff" : Z.col; c.beginPath(); c.arc(f * u * 0.05, -u * 1.36, u * 0.18, 0, 6.283); c.fill();
    c.fillStyle = "#ff3b2a"; c.fillRect(f * u * 0.12 - u * 0.02, -u * 1.4, u * 0.05, u * 0.05);
    if (z.hp < z.max) { c.fillStyle = "rgba(0,0,0,.6)"; c.fillRect(-u * 0.3, -u * 1.75, u * 0.6, 4); c.fillStyle = "#e04a3a"; c.fillRect(-u * 0.3, -u * 1.75, u * 0.6 * Math.max(0, z.hp / z.max), 4); }
    c.restore();
  }

  /* ---- residents (recruited survivors) ---- */
  var NAMES = ["رضا", "مریم", "کاوه", "نیلوفر", "بهرام", "سارا", "آرش", "لیلا", "جواد", "پریسا", "امید", "شیرین"];
  var JOBS = { scav: { n: "جست‌وجوگر", i: "🎒", d: "هر ۴ ساعت یک منبع خام می‌آورد" }, farm: { n: "کشاورز", i: "🌾", d: "هر ۴ ساعت یک خوراکی می‌آورد" }, guard: { n: "نگهبان", i: "🔫", d: "در حمله‌ها شلیک می‌کند و پاداش دفاع بیشتر" } };
  function crewCap() { return base().st.filter(function (s) { return s.t === "bunk"; }).length * 2; }
  function crewTick(o) {
    var R = st().res || [], tt = S().tt || 0;
    R.forEach(function (r) {
      // wander inside the base
      if (r.x == null) { r.x = HX + 2; r.y = SURF + 7; }
      r.tw = (r.tw || 0) - 1; if (r.tw <= 0) { r.tw = 3 + Math.random() * 5; r.dir = Math.random() < 0.5 ? -1 : 1; }
      var nx = r.x + r.dir * 0.6; if (!solidP(Math.floor(nx), Math.floor(r.y - 0.5)) && solidP(Math.floor(nx), Math.floor(r.y + 0.05))) { r.x = nx; r.face = r.dir; r.anim = (r.anim || 0) + 0.6; }
      if (r.job !== "guard" && tt - (r.a || 0) >= 240) {
        r.a = tt; var k = r.job === "farm" ? "food" : ["wood", "stone", "iron", "cloth", "coal", "elec"][(Math.random() * 6) | 0];
        base().chest[k] = (base().chest[k] || 0) + 1; hint(r.n + " یک " + RES[k].n + " در صندوق گذاشت");
      }
    });
  }

  /* ================= surface world: hatch, camps, minimap ================= */
  var W = { run: null, hatchX: 14, camps: [], nextCamp: 0, zone: -1, mm: null, rain: 0, rainT: 120 + Math.random() * 120, drops: null, flash: 0 };
  var CAMP = [
    { t: "trader", n: "تاجر", i: "🧑‍💼", tent: "#7a5a2a" },
    { t: "soldier", n: "سرباز بازمانده", i: "💂", tent: "#4a5a3a" },
    { t: "refugee", n: "پناهنده", i: "🧕", tent: "#5a4a6a" }
  ];
  function newWorld(o) {
    W.run = A.run(); var sx = o.chassis ? o.chassis.getPosition().x : 0;
    W.hatchX = sx + 11; W.camps = []; W.nextCamp = sx + 150 + Math.random() * 60; W.zone = -1; W.talk = null;
    SB._offers = null; W.init = false;
  }
  function genCamps(fx) {
    while (W.nextCamp < fx + 160) {
      var k = W.camps.length, C = CAMP[k === 0 ? 0 : (Math.random() * 3) | 0];
      W.camps.push({ x: W.nextCamp, t: C.t, C: C, name: NAMES[(Math.random() * NAMES.length) | 0], seed: Math.random(), rec: false, stock: null });
      W.nextCamp += 330 + Math.random() * 160;
    }
  }
  function runStart(o) {
    // per-run setup: armour, skills, car upgrades
    applyMods();
    var P = o.pl, x = st();
    if (P) { var mx = 100 + 10 * lv("vit"); if (P.max !== mx) { P.max = mx; P.hp = mx; } }
    var cb = (x.car.armor ? 45 : 0) + 10 * lv("mech");
    if (cb && o.carMaxHp && !o.__sbcar) { o.__sbcar = 1; o.carMaxHp += cb; o.carHp += cb; }
    if (o.svHurtPlayer && !o.__sbhp) {
      o.__sbhp = 1; var oh = o.svHurtPlayer;
      o.svHurtPlayer = function (d, dir, quiet) { if (!quiet) d *= 1 - armor(); return oh.call(this, d, dir, quiet); };
    }
    if (o.svCarDmg && !o.__sbcd) {
      o.__sbcd = 1; var oc = o.svCarDmg;
      o.svCarDmg = function (d) { d *= (st().car.ram ? 0.65 : 1) * (1 - 0.05 * lv("mech")); return oc.call(this, d); };
    }
    W.init = true;
  }
  function drawHatch(c, o, X, Y, s) {
    var x = W.hatchX, sx = X(x), gy = Y(o.height(x)), u = s;
    c.save();
    c.fillStyle = "#4a4d52"; c.fillRect(sx - u * 1.6, gy - u * 0.35, u * 3.2, u * 0.45);
    c.fillStyle = "#2f3237"; c.fillRect(sx - u * 1.1, gy - u * 0.5, u * 2.2, u * 0.2);
    c.fillStyle = "#6d747c"; c.fillRect(sx - u * 0.9, gy - u * 0.62, u * 1.8, u * 0.16);
    c.fillStyle = "#e6b422"; for (var i = 0; i < 5; i++) c.fillRect(sx - u * 1.5 + i * u * 0.66, gy - u * 0.3, u * 0.3, u * 0.08);
    // antenna & lamp
    c.strokeStyle = "#3a3d42"; c.lineWidth = Math.max(1, u * 0.07); c.beginPath(); c.moveTo(sx + u * 1.3, gy - u * 0.35); c.lineTo(sx + u * 1.3, gy - u * 2.6); c.moveTo(sx + u * 1.05, gy - u * 2.2); c.lineTo(sx + u * 1.55, gy - u * 2.2); c.stroke();
    var bl = (performance.now() / 600 | 0) % 2; c.fillStyle = bl ? "#ff4a3a" : "#7a2a22"; c.beginPath(); c.arc(sx + u * 1.3, gy - u * 2.65, u * 0.1, 0, 6.283); c.fill();
    // sign
    c.fillStyle = "#2a2d31"; c.fillRect(sx - u * 2.4, gy - u * 1.5, u * 0.08, u * 1.2); c.fillStyle = "#c9a14a"; c.fillRect(sx - u * 2.95, gy - u * 1.75, u * 1.15, u * 0.5);
    c.fillStyle = "#2a1d05"; c.font = "bold " + Math.max(8, Math.round(u * 0.3)) + "px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("پناهگاه", sx - u * 2.37, gy - u * 1.5);
    c.restore();
  }
  function drawCamp(c, o, X, Y, s, cp) {
    var sx = X(cp.x), gy = Y(o.height(cp.x)), u = s, t = performance.now() / 1000;
    c.save();
    // tent
    c.fillStyle = cp.C.tent; c.beginPath(); c.moveTo(sx - u * 3.4, gy); c.lineTo(sx - u * 1.9, gy - u * 2.1); c.lineTo(sx - u * 0.4, gy); c.fill();
    c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.moveTo(sx - u * 2.2, gy); c.lineTo(sx - u * 1.9, gy - u * 1.2); c.lineTo(sx - u * 1.6, gy); c.fill();
    // crates
    c.fillStyle = "#6b4a2a"; c.fillRect(sx + u * 1.4, gy - u * 0.7, u * 0.8, u * 0.7); c.fillRect(sx + u * 2.25, gy - u * 0.5, u * 0.55, u * 0.5);
    c.strokeStyle = "#3a2810"; c.lineWidth = 1; c.strokeRect(sx + u * 1.4, gy - u * 0.7, u * 0.8, u * 0.7);
    // fire glow
    var fl = 0.85 + Math.sin(t * 9 + cp.seed * 10) * 0.15;
    var gr = c.createRadialGradient(sx, gy - u * 0.3, 0, sx, gy - u * 0.3, u * 3.2); gr.addColorStop(0, "rgba(255,160,60,.35)"); gr.addColorStop(1, "rgba(255,120,40,0)");
    c.fillStyle = gr; c.beginPath(); c.arc(sx, gy - u * 0.3, u * 3.2, 0, 6.283); c.fill();
    c.fillStyle = "#3a2810"; c.fillRect(sx - u * 0.4, gy - u * 0.12, u * 0.8, u * 0.12);
    c.fillStyle = "#ff8a1f"; c.beginPath(); c.moveTo(sx - u * 0.28, gy - u * 0.1); c.quadraticCurveTo(sx, gy - u * 0.95 * fl, sx + u * 0.28, gy - u * 0.1); c.fill();
    c.fillStyle = "#ffe08a"; c.beginPath(); c.moveTo(sx - u * 0.12, gy - u * 0.1); c.quadraticCurveTo(sx, gy - u * 0.5 * fl, sx + u * 0.12, gy - u * 0.1); c.fill();
    // npc
    if (!cp.rec) {
      var nx = sx + u * 0.95, b = Math.sin(t * 2 + cp.seed * 5) * u * 0.03;
      c.strokeStyle = "#2a2a30"; c.lineWidth = u * 0.13; c.lineCap = "round"; c.beginPath(); c.moveTo(nx - u * 0.08, gy - u * 0.62); c.lineTo(nx - u * 0.1, gy); c.moveTo(nx + u * 0.08, gy - u * 0.62); c.lineTo(nx + u * 0.1, gy); c.stroke();
      c.fillStyle = cp.t === "soldier" ? "#4a5a3a" : cp.t === "trader" ? "#7a4a2a" : "#6a4a7a"; c.fillRect(nx - u * 0.2, gy - u * 1.22 + b, u * 0.4, u * 0.64);
      c.fillStyle = "#e0b48a"; c.beginPath(); c.arc(nx, gy - u * 1.38 + b, u * 0.17, 0, 6.283); c.fill();
      c.fillStyle = cp.t === "soldier" ? "#3a4a2a" : "#4a2a1a"; c.beginPath(); c.arc(nx, gy - u * 1.43 + b, u * 0.18, 3.14, 6.283); c.fill();
      // quest marker
      var done = st().ms.some(msDone), mk = done ? "?" : "!";
      c.fillStyle = done ? "#6fd38a" : "#f5b632"; c.font = "900 " + Math.round(u * 0.55) + "px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(mk, nx, gy - u * 2.05 + Math.sin(t * 3) * u * 0.08);
      c.fillStyle = "#fff"; c.font = "bold " + Math.max(9, Math.round(u * 0.3)) + "px sans-serif"; c.fillText(cp.name + " · " + cp.C.n, nx, gy - u * 1.72);
    }
    c.restore();
  }
  A.ext({
    back: function (c, o, X, Y, x0, x1, s) {
      if (!W.run || W.run !== A.run()) return;
      if (W.hatchX > x0 - 4 && W.hatchX < x1 + 4) drawHatch(c, o, X, Y, s);
      W.camps.forEach(function (cp) { if (cp.x > x0 - 6 && cp.x < x1 + 6) drawCamp(c, o, X, Y, s, cp); });
    },
    frame: function (o, dt, live, Wd, Hd, ctx) {
      SB._seen = performance.now();
      if (W.run !== A.run()) newWorld(o);
      if (!W.init) runStart(o);
      if (B.on) { baseFrame(o, dt, live); return; }
      var fx = o.svFX ? o.svFX() : o.chassis.getPosition().x;
      genCamps(fx);
      if (live && !o.ended && !SB.hold) {
        var x = st(), d = Math.max(0, fx - (W.hatchX - 11));
        if (d > x.far) x.far = d;
        prog("far", null, Math.floor(d));
        var z = A.zoneAt(fx); if (z !== W.zone) { if (W.zone >= 0) { toast("📍 " + A.ZONES[z].n); } W.zone = z; if (x.zones.indexOf(z) < 0) { x.zones.push(z); gainXp(15, o); } }
        weather(dt, o);
      }
      drawWeather(ctx, Wd, Hd, dt);
      minimap(o, fx);
    }
  });
  // context actions on the road
  A.act(function (o) {
    if (B.on || !o.svOnFoot || !W.run) return null;
    var P = o.pl;
    if (Math.abs(P.x - W.hatchX) < 1.9) return { t: "🚪 ورود به پناهگاه", fn: function () { enterBase(o); } };
    for (var i = 0; i < W.camps.length; i++) { var cp = W.camps[i]; if (!cp.rec && Math.abs(P.x - (cp.x + 0.95)) < 2.2) return { t: "💬 گفتگو با " + cp.name, fn: function () { talk(o, cp); } }; }
    return null;
  });
  function talk(o, cp) { W.talk = cp; if (!cp.stock) cp.stock = stock(cp); A.open("npc"); }
  function stock(cp) {
    var base0 = [["food", 2], ["water", 2], ["bandage", 1], ["meds", 1], ["cloth", 3], ["elec", 1], ["coal", 3], ["fuel", 2]];
    if (cp.t === "soldier") base0 = base0.concat([["medkit", 1], ["iron", 4]]);
    if (cp.t === "trader") base0 = base0.concat([["repair", 1], ["meal", 2], ["drink", 2], ["iron", 4]]);
    var L = {}; base0.forEach(function (p) { L[p[0]] = (L[p[0]] || 0) + p[1] + ((Math.random() * 3) | 0); }); return L;
  }

  /* ---- minimap ---- */
  var mmC, mmX, mapBtn;
  function minimap(o, fx) {
    if (!SB.ui) return;
    if (!mmC) {
      mmC = el("canvas", "position:absolute;top:62px;left:14px;width:156px;height:38px;border-radius:10px;pointer-events:auto"); mmC.className = "sbglass";
      mmC.width = 312; mmC.height = 76; mmX = mmC.getContext("2d"); SB.ui.root.insertBefore(mmC, SB.ui.root.firstChild);
      mmC.addEventListener("click", function (e) { e.stopPropagation(); A.open("map"); });
      mapBtn = el("button", "position:absolute;top:68px;right:66px;width:44px;height:44px;border-radius:50%;font-size:20px;display:flex;align-items:center;justify-content:center;padding:0;color:#fff", "🗺️");
      mapBtn.className = "sbb sbglass"; mapBtn.setAttribute("aria-label", "نقشه"); mapBtn.addEventListener("click", function (e) { e.stopPropagation(); A.open("map"); });
      SB.ui.root.insertBefore(mapBtn, SB.ui.root.firstChild);
    }
    if ((SB._mf = (SB._mf || 0) + 1) % 4) return;
    var c = mmX, w = 312, h = 76, span = 300, l = fx - span * 0.35, k = w / span;
    c.clearRect(0, 0, w, h);
    var hs = [], mn = 1e9, mx = -1e9; for (var i = 0; i <= 52; i++) { var x = l + i * span / 52, y = o.height(x); hs.push(y); if (y < mn) mn = y; if (y > mx) mx = y; }
    var rg = Math.max(8, mx - mn), Yh = function (y) { return h - 10 - (y - mn) / rg * (h - 30); };
    c.fillStyle = "rgba(120,160,90,.55)"; c.beginPath(); c.moveTo(0, h); hs.forEach(function (y, i) { c.lineTo(i * w / 52, Yh(y)); }); c.lineTo(w, h); c.fill();
    var dot = function (x, col, r, txt) { if (x < l || x > l + span) return; var px = (x - l) * k, py = Yh(o.height(x)); if (txt) { c.font = "22px sans-serif"; c.textAlign = "center"; c.textBaseline = "bottom"; c.fillText(txt, px, py + 2); } else { c.fillStyle = col; c.beginPath(); c.arc(px, py - r, r, 0, 6.283); c.fill(); } };
    (o.zombies || []).forEach(function (z) { if (z.alive) dot(z.x, "#ff4a3a", 3); });
    (o.props || []).forEach(function (p) { if (p.kind === "crate" && !p.open) dot(p.x, "#f5b632", 3); if (p.kind === "abcar") dot(p.x, "#7ab8ff", 4); });
    dot(W.hatchX, 0, 0, "🏠"); W.camps.forEach(function (cp) { dot(cp.x, 0, 0, "⛺"); });
    if (!o.svOnFoot || o.svWrecked) { } var cpx = o.chassis.getPosition().x; dot(cpx, "#ffffff", 5);
    if (o.svOnFoot) dot(o.pl.x, "#6fd38a", 5);
    c.fillStyle = "#fff"; c.font = "bold 18px sans-serif"; c.textAlign = "right"; c.textBaseline = "top"; c.fillText(A.ZONES[A.zoneAt(fx)].n, w - 8, 4);
  }

  /* ---- weather ---- */
  function weather(dt, o) {
    if (W.rain > 0) { W.rain -= dt; if (W.rain <= 0) { SB.rain = false; W.rainT = 150 + Math.random() * 240; toast("🌤️ باران بند آمد"); } if (Math.random() < dt / 14) { W.flash = 1; ev(o, "sv_thunder"); } }
    else { W.rainT -= dt; if (W.rainT <= 0) { W.rain = 50 + Math.random() * 90; SB.rain = true; toast("🌧️ باران گرفت — تشنگی کندتر و جمع‌کن آب دوبرابر"); } }
  }
  function drawWeather(ctx, w, h, dt) {
    if (!ctx) return;
    if (W.rain > 0) {
      if (!W.drops) { W.drops = []; for (var i = 0; i < 90; i++) W.drops.push([Math.random(), Math.random(), 0.6 + Math.random() * 0.6]); }
      ctx.save(); ctx.fillStyle = "rgba(20,30,50,.18)"; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(190,210,255,.45)"; ctx.lineWidth = 1.2; ctx.beginPath();
      W.drops.forEach(function (d) { d[1] += dt * 1.6 * d[2]; d[0] -= dt * 0.25 * d[2]; if (d[1] > 1) { d[1] -= 1; d[0] = Math.random() * 1.2; } if (d[0] < 0) d[0] += 1.2; var x = d[0] * w, y = d[1] * h; ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 14 * d[2]); });
      ctx.stroke(); ctx.restore();
    }
    if (W.flash > 0) { ctx.fillStyle = "rgba(230,235,255," + (W.flash * 0.5).toFixed(2) + ")"; ctx.fillRect(0, 0, w, h); W.flash -= dt * 3; }
  }
  (function watch() { if (B.on && performance.now() - (SB._seen || 0) > 600) { B.on = false; SB.scene = null; SB.hold = false; if (ui.root) ui.root.style.display = "none"; } if (mmC) { var vis = !B.on; if (mmC._v !== vis) { mmC._v = vis; mmC.style.display = vis ? "block" : "none"; mapBtn.style.display = vis ? "flex" : "none"; } } requestAnimationFrame(watch); })();

  /* ================= panel tabs ================= */
  function row(icon, title, sub, btns, dim) { return "<div class='sbrow' style='" + (dim ? "opacity:.6" : "") + "'><span style='font-size:20px'>" + icon + "</span><div style='flex:1;font-size:13px;font-weight:800'>" + title + (sub ? "<div style='font-size:11px;font-weight:400;color:#aab;margin-top:2px'>" + sub + "</div>" : "") + "</div>" + (btns || "") + "</div>"; }
  function b(cls, attr, txt) { return "<button class='sbb sbsm " + cls + "' " + attr + ">" + txt + "</button>"; }
  function bar(v, col) { return "<div style='height:7px;background:rgba(0,0,0,.5);border-radius:4px;overflow:hidden;margin-top:3px'><div style='height:100%;width:" + Math.max(0, Math.min(100, v)) + "%;background:" + col + "'></div></div>"; }
  function bindAll(p, sel, fn) { p.querySelectorAll("[" + sel + "]").forEach(function (e) { e.onclick = function (ev2) { ev2.stopPropagation(); fn(e.getAttribute(sel)); A.render(); refreshIf(); }; }); }
  function refreshIf() { if (ui.hot && B.on) refreshHot(); }
  function msList(o, canClaim) {
    var x = st(), h = "";
    if (!x.ms.length) h += "<div style='color:#aab;font-size:12px;padding:6px'>مأموریت فعالی نداری.</div>";
    x.ms.forEach(function (m) { var dn = msDone(m), pv = m.t === "give" ? Math.min(m.need, S().inv[m.k] || 0) : m.p; h += row(dn ? "✅" : "📜", m.txt, FA(pv) + " / " + FA(m.need) + " · پاداش " + FA(m.rw) + "🪙 + " + FA(m.xp) + " تجربه" + bar(pv / m.need * 100, dn ? "#6fd38a" : "#f5b632"), (canClaim && dn ? b("g", "data-claim='" + m.id + "'", "تحویل") : "") + b("d", "data-drop='" + m.id + "'", "✕")); });
    if (canClaim && x.ms.length < 3) {
      h += "<div style='font-size:12px;font-weight:800;margin:10px 0 6px'>مأموریت‌های جدید</div>";
      offers().forEach(function (m) { h += row("🗒️", m.txt, "پاداش " + FA(m.rw) + "🪙 + " + FA(m.xp) + " تجربه", b("g", "data-take='" + m.id + "'", "قبول")); });
    } else if (!canClaim) h += "<div style='font-size:11px;color:#aab;padding:6px'>برای گرفتن یا تحویل مأموریت به یک اردوگاه ⛺ برو، یا در پناهگاه 📻 بی‌سیم بساز.</div>";
    return h;
  }
  function msBind(p, o) {
    bindAll(p, "data-claim", function (id) { claim(id, o); });
    bindAll(p, "data-drop", function (id) { var x = st(); x.ms = x.ms.filter(function (m) { return m.id !== id; }); A.save(true); });
    bindAll(p, "data-take", function (id) { var m = SB._offers.filter(function (q) { return q.id === id; })[0]; if (!m || st().ms.length >= 3) return; st().ms.push(m); SB._offers = SB._offers.filter(function (q) { return q !== m; }); toast("📜 مأموریت گرفتی: " + m.txt); A.save(true); });
  }
  var PRICE = function (k) { return Math.round(RES[k].p * 2.2 + 4); };
  A.tab({ id: "npc", label: "💬 گفتگو", show: function () { var o = cur(); return !!(W.talk && o && o.svOnFoot && Math.abs(o.pl.x - W.talk.x) < 6); },
    render: function (o) {
      var cp = W.talk, h = "<div style='font-size:13px;margin-bottom:8px;line-height:1.8'><b>" + cp.C.i + " " + cp.name + "</b> <span style='color:#aab'>(" + cp.C.n + ")</span><br><span style='color:#cfd3da;font-size:12px'>" +
        (cp.t === "trader" ? "«خوش اومدی! جنس خوب دارم، سکه داری؟ کار هم برات دارم.»" : cp.t === "soldier" ? "«این جاده پر از مُرده‌ست. اگه دست به اسلحه‌ای، کار هست.»" : "«خدا رو شکر یه آدم زنده! کمکم کن، تو پناهگاهت جام بده…»") + "</span></div>";
      h += "<div style='font-size:12px;font-weight:800;margin:4px 0 6px'>📜 مأموریت‌ها</div>" + msList(o, true);
      h += "<div style='font-size:12px;font-weight:800;margin:10px 0 6px'>🛒 خرید (سکه: " + FA(coins(o)) + ")</div>";
      for (var k in cp.stock) if (cp.stock[k] > 0) h += row(RES[k].i, RES[k].n + " <span style='color:#f5b632'>×" + FA(cp.stock[k]) + "</span>", "", b(coins(o) >= PRICE(k) ? "g" : "d", "data-buy='" + k + "'", FA(PRICE(k)) + "🪙"));
      h += row("🔥", "استراحت کنار آتش", "انرژی +۳۰ و سلامتی +۲۰ · ۳۰ سکه", b(coins(o) >= 30 ? "b" : "d", "data-rest='1'", "استراحت"));
      if (cp.t === "refugee") { var cap2 = crewCap(), n = (st().res || []).length; h += row("🤝", "عضوگیری " + cp.name + " برای پناهگاه", "۲۵۰ سکه + ۳ خوراکی · جای خالی: " + FA(Math.max(0, cap2 - n)) + (cap2 <= n ? " (اول در پناهگاه 🛌 تخت دوطبقه بساز)" : ""), b(cap2 > n && coins(o) >= 250 && (S().inv.food || 0) >= 3 ? "g" : "d", "data-rec='1'", "دعوت")); }
      return h;
    },
    bind: function (p) {
      var o = cur(), cp = W.talk; msBind(p, o);
      bindAll(p, "data-buy", function (k) { if (!(cp.stock[k] > 0)) return; if (A.load() + RES[k].w > A.cap()) { toast("کوله‌پشتی پر است"); return; } if (!spend(o, PRICE(k))) return; A.add(k, 1); cp.stock[k]--; toast("خریدی: " + RES[k].i + " " + RES[k].n); A.save(true); });
      bindAll(p, "data-rest", function () { if (!spend(o, 30)) return; S().energy = A.clamp(S().energy + 30); o.pl.hp = Math.min(o.pl.max, o.pl.hp + 20); A.advClock(60); toast("🔥 کمی استراحت کردی"); A.save(true); });
      bindAll(p, "data-rec", function () { var R = st().res = st().res || []; if (R.length >= crewCap() || (S().inv.food || 0) < 3 || !spend(o, 250)) { toast("شرایط عضوگیری فراهم نیست"); return; } A.add("food", -3); R.push({ n: cp.name, job: "scav", a: S().tt || 0, col: ["#4a6a8a", "#8a4a6a", "#6a8a4a", "#8a6a3a"][R.length % 4] }); cp.rec = true; st().rec++; toast("🤝 " + cp.name + " به پناهگاهت آمد!"); gainXp(30, o); A.close(); A.save(true); });
    } });
  A.tab({ id: "ms", label: "📜 مأموریت", render: function (o) { var radio = B.on && hasSt("radio"); return (radio ? "<div style='font-size:11px;color:#9be3ae;margin-bottom:6px'>📻 از طریق بی‌سیم وصل هستی</div>" : "") + msList(o, radio) + "<div style='font-size:11px;color:#aab;padding:6px'>مأموریت‌های تمام‌شده: " + FA(st().msDone) + "</div>"; }, bind: function (p) { msBind(p, cur()); } });
  A.tab({ id: "map", label: "🗺️ نقشه", render: function (o) {
    var x = st(), fx = o ? (o.svFX ? o.svFX() : 0) - (W.hatchX - 11) : 0, max = 2400, h = "<div style='font-size:12px;color:#cfd3da;margin-bottom:8px'>مسیر از پناهگاه 🏠 به سمت راست می‌رود. هر منطقه منابع و خطرات خودش را دارد.</div>";
    h += "<div style='position:relative;height:56px;border-radius:10px;overflow:hidden;display:flex;margin-bottom:6px;direction:ltr'>";
    var cols = ["#2f5a33", "#5a5048", "#4a4f58", "#6a3a26"], prev = 0;
    A.ZONES.forEach(function (z, i) { var to = Math.min(max, z.to), wpc = (to - prev) / max * 100, seen = x.zones.indexOf(i) >= 0; h += "<div style='width:" + wpc + "%;background:" + cols[i] + ";opacity:" + (seen ? 1 : 0.35) + ";display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:800;text-align:center;padding:2px'>" + (seen ? z.n : "؟؟؟") + "</div>"; prev = to; });
    var mark = function (d, t, top) { return "<div style='position:absolute;top:" + top + "px;left:" + Math.min(98, Math.max(0, d / max * 100)) + "%;transform:translateX(-50%);font-size:15px'>" + t + "</div>"; };
    h += mark(0, "🏠", 2) + mark(x.far, "🚩", 30); if (o) h += mark(fx, "📍", 30); W.camps.forEach(function (cp) { h += mark(cp.x - (W.hatchX - 11), "⛺", 4); });
    h += "</div><div style='display:flex;justify-content:space-between;font-size:10px;color:#aab;direction:ltr'><span>0</span><span>600</span><span>1200</span><span>1800</span><span>2400 m</span></div>";
    A.ZONES.forEach(function (z, i) { var seen = x.zones.indexOf(i) >= 0; h += row(["🌲", "🏚️", "🏭", "🔥"][i], seen ? z.n : "منطقهٔ ناشناخته", seen ? ["درخت و بوتهٔ فراوان، زامبی کمتر", "کمد، جعبهٔ برق و ماشین اوراقی زیاد", "آهن‌قراضه و قطعهٔ برقی زیاد", "خطرناک‌ترین منطقه؛ منابع کمیاب"][i] : "تا " + FA(i ? A.ZONES[i - 1].to : 0) + " متر برو تا کشف شود", "", !seen); });
    h += "<div style='font-size:11px;color:#aab;line-height:1.9;padding:4px 6px'>🚩 دورترین فاصله: " + FA(x.far) + " متر · ⛺ اردوگاه‌های این سفر: " + FA(W.camps.length) + " · 🧟 زامبی‌های کشته: " + FA(x.kills) + " · 🛡️ حمله‌های دفع‌شده: " + FA(x.raids) + "</div>";
    return h; } });
  A.tab({ id: "gear", label: "🎽 تجهیزات", render: function (o) {
    var x = st(), h = "<div style='font-size:12px;color:#cfd3da;margin-bottom:6px'>🛡️ زره کل: " + FA(armor() * 100) + "٪ (حداکثر ۵۰٪) · ⚔️ ضربهٔ سرد: " + FA(10 + weapDmg()) + "</div>";
    SLOTS.forEach(function (sl) { var id = x.eq[sl[0]], E = EQ[id]; h += row(E ? E.i : "▫️", sl[1] + ": " + (E ? E.n : "خالی"), E ? eqDesc(E) : "", E ? b("d", "data-uneq='" + sl[0] + "'", "درآوردن") : ""); });
    h += "<div style='font-size:12px;font-weight:800;margin:10px 0 6px'>ساخت و پوشیدن" + (SB.hasBench() ? "" : " <span style='color:#aab;font-weight:400'>(بعضی‌ها نیاز به 🔨 میز کار در پناهگاه دارند)</span>") + "</div>";
    for (var id in EQ) { var E2 = EQ[id], own = x.own[id], worn = x.eq[E2.s] === id, can = has(E2.cost) && (!E2.bench || SB.hasBench());
      h += row(E2.i, E2.n, eqDesc(E2) + (own ? "" : " · " + costTxt(E2.cost)), worn ? "<span style='font-size:11px;color:#9be3ae;font-weight:800'>پوشیده ✓</span>" : own ? b("b", "data-eq='" + id + "'", "پوشیدن") : (E2.bench && !SB.hasBench()) ? "<span style='font-size:11px;color:#aaa'>🔨 میز کار</span>" : b(can ? "g" : "d", "data-mk='" + id + "'", "ساخت")); }
    return h; },
    bind: function (p) {
      var o = cur();
      bindAll(p, "data-uneq", function (s) { delete st().eq[s]; applyMods(); A.save(true); });
      bindAll(p, "data-eq", function (id) { st().eq[EQ[id].s] = id; applyMods(); toast(EQ[id].i + " " + EQ[id].n + " پوشیده شد"); A.save(true); });
      bindAll(p, "data-mk", function (id) { var E = EQ[id]; if (!has(E.cost) || (E.bench && !SB.hasBench())) { toast("منابع یا میز کار کافی نیست"); return; } pay(E.cost); st().own[id] = 1; st().eq[E.s] = id; applyMods(); A.emit("craft", id); toast(E.i + " " + E.n + " ساخته و پوشیده شد"); ev(o, "sv_buy"); A.save(true); });
    } });
  function eqDesc(E) { var a = []; if (E.ar) a.push("زره +" + FA(E.ar) + "٪"); if (E.dmg) a.push("ضربه +" + FA(E.dmg)); if (E.yieldP) a.push("منبع اضافه"); if (E.dig) a.push("حفاری سریع‌تر"); if (E.drain) a.push("خستگی کمتر"); return a.join(" · "); }
  A.tab({ id: "skill", label: "⭐ مهارت", render: function () {
    var x = st(), h = "<div class='sbrow' style='display:block'><div style='font-size:14px;font-weight:900'>⭐ سطح " + FA(x.lvl) + " <span style='font-size:12px;color:#f5b632'>· امتیاز آزاد: " + FA(x.sp) + "</span></div><div style='font-size:11px;color:#aab'>تجربه " + FA(x.xp) + " / " + FA(xpNeed(x.lvl)) + "</div>" + bar(x.xp / xpNeed(x.lvl) * 100, "#f5b632") + "</div>";
    h += "<div style='font-size:11px;color:#aab;margin:4px 0 6px'>با جمع‌آوری، ساختن، کشتن زامبی، حفاری، مأموریت و دفع حمله تجربه می‌گیری.</div>";
    for (var k in SKILLS) { var K = SKILLS[k], l = lv(k); h += row(K.i, K.n + " <span style='color:#f5b632'>" + "●".repeat(l) + "<span style='color:#555'>" + "●".repeat(SKMAX - l) + "</span></span>", K.d, l >= SKMAX ? "<span style='font-size:11px;color:#9be3ae'>حداکثر</span>" : b(x.sp > 0 ? "g" : "d", "data-up='" + k + "'", "+")); }
    return h; },
    bind: function (p) { bindAll(p, "data-up", function (k) { var x = st(); if (x.sp <= 0 || lv(k) >= SKMAX) return; x.sp--; x.sk[k] = lv(k) + 1; applyMods(); var o = cur(); if (k === "vit" && o) { o.pl.max = 100 + 10 * lv("vit"); o.pl.hp = Math.min(o.pl.max, o.pl.hp + 10); } toast(SKILLS[k].i + " " + SKILLS[k].n + " ارتقا یافت"); A.save(true); }); } });
  function stashTab(id, label, title, get, capf, show) {
    A.tab({ id: id, label: label, show: show, render: function () {
      var box = get(), I = S().inv, h = "<div style='font-size:12px;color:#cfd3da;margin-bottom:6px'>" + title + "</div>";
      var tot = 0; for (var k0 in box) tot += (box[k0] || 0) * (RES[k0] ? RES[k0].w : 1);
      if (capf) h += "<div style='font-size:11px;color:#aab'>ظرفیت: " + FA(tot) + " / " + FA(capf()) + "</div>" + bar(tot / capf() * 100, "#7ab8ff");
      h += "<div style='display:flex;gap:6px;margin:6px 0'>" + b("b", "data-all='in'", "⬇️ گذاشتن همهٔ منابع خام") + b("g", "data-all='out'", "⬆️ برداشتن همه") + "</div>";
      var keys = Object.keys(RES).filter(function (k) { return (box[k] || 0) > 0 || (I[k] || 0) > 0; });
      if (!keys.length) h += "<div style='color:#aab;font-size:12px;padding:10px;text-align:center'>خالی است</div>";
      keys.forEach(function (k) { h += row(RES[k].i, RES[k].n, "کوله: " + FA(I[k] || 0) + " · اینجا: " + FA(box[k] || 0), ((I[k] || 0) > 0 ? b("b", "data-in='" + k + "'", "⬇️") : "") + ((box[k] || 0) > 0 ? b("g", "data-out='" + k + "'", "⬆️") : "")); });
      return h; },
      bind: function (p) {
        var box = get(), I = S().inv;
        var room = function (k, n) { if (!capf) return n; var tot = 0; for (var q in box) tot += (box[q] || 0) * RES[q].w; return Math.max(0, Math.min(n, Math.floor((capf() - tot) / RES[k].w + 1e-6))); };
        var put = function (k, n) { n = room(k, Math.min(n, I[k] || 0)); if (!n) { toast("جا نیست"); return; } A.add(k, -n); box[k] = (box[k] || 0) + n; };
        var take = function (k, n) { n = Math.min(n, box[k] || 0); var f = n ? A.tryAdd(k, n) : 0; if (f) { box[k] -= f; if (!box[k]) delete box[k]; } };
        bindAll(p, "data-in", function (k) { put(k, k in { food: 1, water: 1, meds: 1, bandage: 1, medkit: 1, meal: 1, drink: 1, repair: 1 } ? 1 : 99); A.save(true); });
        bindAll(p, "data-out", function (k) { take(k, 99); A.save(true); });
        bindAll(p, "data-all", function (d) { if (d === "in") ["wood", "stone", "iron", "cloth", "elec", "fuel", "dirt", "coal"].forEach(function (k) { if (I[k]) put(k, I[k]); }); else Object.keys(box).forEach(function (k) { take(k, box[k]); }); A.save(true); });
      } });
  }
  stashTab("chest", "🗃️ انبار", "🗃️ صندوق انبار پناهگاه — بی‌سقف و امن؛ با مرگ از بین نمی‌رود.", function () { return base().chest; }, null, function () { return B.on && hasSt("chest"); });
  stashTab("trunk", "🚙 صندوق ماشین", "🚙 صندوق عقب ماشین — منابع اضافه را این‌جا نگه دار.", function () { return st().trunk; }, function () { return 30 + (st().car.rack ? 40 : 0); }, function () { var o = cur(); if (!o || B.on || o.svWrecked || !o.chassis) return false; return !o.svOnFoot || Math.abs(o.chassis.getPosition().x - o.pl.x) < 4; });
  A.tab({ id: "crew", label: "🛌 ساکنان", show: function () { return B.on; }, render: function () {
    var R = st().res || [], h = "<div style='font-size:12px;color:#cfd3da;margin-bottom:6px'>ساکنان پناهگاه: " + FA(R.length) + " / " + FA(crewCap()) + " (هر 🛌 تخت دوطبقه = ۲ نفر). پناهنده‌ها را در اردوگاه‌های ⛺ پیدا کن.</div>";
    if (!R.length) h += "<div style='color:#aab;font-size:12px;padding:10px;text-align:center'>هنوز کسی به پناهگاهت نیامده.</div>";
    R.forEach(function (r, i) { var J = JOBS[r.job]; h += row("🧑", r.n + " · " + J.i + " " + J.n, J.d, Object.keys(JOBS).filter(function (j) { return j !== r.job; }).map(function (j) { return b("b", "data-job='" + i + ":" + j + "'", JOBS[j].i); }).join("")); });
    return h; },
    bind: function (p) { bindAll(p, "data-job", function (v) { var a = v.split(":"), r = st().res[+a[0]]; r.job = a[1]; toast(r.n + " حالا " + JOBS[a[1]].n + " است"); A.save(true); }); } });

  /* ---- extra recipes: gunpowder, torches, car upgrades ---- */
  A.RECIPES.push(
    { id: "powder", out: { fuel: 2 }, cost: { coal: 2, stone: 1 }, n: "۲ باروت", i: "🧨", d: "برای ساخت فشنگ" },
    { id: "car_armor", cost: { iron: 10, elec: 2 }, bench: 1, n: "زره بدنهٔ ماشین", i: "🛡️", d: "بدنهٔ ماشین +۴۵ (از سفر بعد)", hide: function () { return st().car.armor; }, fn: function () { st().car.armor = 1; toast("🛡️ زره بدنه نصب شد؛ از سفر بعد فعال است"); } },
    { id: "car_ram", cost: { iron: 8, wood: 4 }, bench: 1, n: "سپر ضربه‌گیر", i: "🦏", d: "آسیب به ماشین ۳۵٪ کمتر", hide: function () { return st().car.ram; }, fn: function () { st().car.ram = 1; toast("🦏 سپر ضربه‌گیر نصب شد"); } },
    { id: "car_rack", cost: { iron: 5, cloth: 4 }, bench: 1, n: "باربند سقف", i: "🧳", d: "ظرفیت صندوق ماشین +۴۰", hide: function () { return st().car.rack; }, fn: function () { st().car.rack = 1; toast("🧳 باربند نصب شد"); } }
  );
  A.on(function (e) { if (e === "sleep" && B.on) lightDirty = true; });
  SB.canSleepBase = function () { if (!hasSt("bed")) { toast("در پناهگاه 🛏️ تخت بساز تا بتوانی بخوابی"); return false; } if (raid) { toast("وسط حمله نمی‌شود خوابید!"); return false; } return true; };
  applyMods();
  SB._x2 = { st: st, base: base, enter: function () { enterBase(cur()); }, exit: exitBase, W: W, B: B, pl: pl, keys: keys, zs: function () { return zs; }, raid: function () { return raid; },
    startRaid: function () { base().raid = -9; S().clock = 21 * 60 + 5; maybeRaid(cur()); }, dig: function (x, y) { var o = cur(); for (var i = 0; i < 60; i++) if (!tryDig(x, y, 0.05, o)) break; }, place: function (t, x, y) { tool = t; tryPlace(x, y, cur()); tool = "dig"; },
    G: G, gainXp: gainXp, talk: function (i) { talk(cur(), W.camps[i]); }, useSt: function (i) { useStation(base().st[i], cur()); } };
})();
