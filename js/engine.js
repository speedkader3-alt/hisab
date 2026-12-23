/* ============================================================================
 * ব্যবসার হিসাব — হিসাব-ইঞ্জিন (engine.js)
 * ----------------------------------------------------------------------------
 * পুরনো একক-ফাইল PWA (hisab-src/index.html)-এর হিসাব-যুক্তি হুবহু পোর্ট করা
 * হয়েছে (বিশ্লেষণ: hisab-app/analysis.md)। এই ফাইলে DOM নেই; ব্রাউজারে
 * গ্লোবাল `H` অবজেক্ট হিসেবে এবং Node-এ CommonJS মডিউল হিসেবে চলবে।
 *
 * মূল নীতি (পুরনো অ্যাপের মতোই):
 *  - সব হিসাব ডিরাইভড: স্টক/গড় দাম/বকেয়া/ব্যালেন্স/লাভ সংরক্ষিত হয় না,
 *    প্রতিবার মূল এন্ট্রি থেকে হিসাব হয়।
 *  - টাকার সব চলাচল একটিমাত্র লেজার D.t দিয়ে যায়।
 *  - গড় ক্রয়দাম সর্বকালীন ওজনযুক্ত গড় (moving average/FIFO নয়)।
 *  - পণ্য/পক্ষ/খাত নাম-স্ট্রিং দিয়ে যুক্ত (nk নরমালাইজেশনসহ)।
 *
 * সচেতন সংশোধন (একটিমাত্র): পুরনো `today` ছিল UTC তারিখ; এখানে
 * todayStr() Asia/Dhaka স্থানীয় তারিখ দেয়। তারিখ-ভিত্তিক বাকি সব নিয়ম
 * (অবচয় ক্যাপ, স্থায়ী খরচ auto ইত্যাদি) আগের মতোই।
 *
 * এই ফাইলের ফাংশনগুলো পাস করা D অবজেক্টের উপর কাজ করে। হিসাব-ফাংশন
 * D বদলায় না; builder/apply ফাংশন শুধু মেমরিতে D বদলায় (সেভ/সিঙ্ক
 * store.js-এর কাজ)।
 * ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) module.exports = factory();
  else root.H = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* ---------------- ধ্রুবক (পুরনো অ্যাপের হুবহু) ---------------- */
  var AC_OLD = ["নগদ", "ব্যাংক", "বিকাশ"]; // পুরনো মাধ্যম (কোড বদলানো যাবে না)
  var EH = ["দোকান ভাড়া", "কর্মচারীর বেতন", "বিদ্যুৎ/পানি/গ্যাস", "মোবাইল/ইন্টারনেট", "বিপণন/বিজ্ঞাপন", "অন্যান্য ব্যয়", "ডেলিভারি চার্জ", "কমিশন", "প্যাকেজিং", "গাড়িভাড়া", "লোডিং/আনলোডিং", "ঋণের সুদ / অতিরিক্ত"];
  var DEPHEAD = "অবচয় (স্থায়ী সম্পদ)", INTHEAD = "ঋণের সুদ / অতিরিক্ত";
  var TYN = { inv: "বিনিয়োগ নিলাম", loan: "ঋণ নিলাম", invr: "বিনিয়োগ ফেরত দিলাম", loanr: "ঋণ ফেরত দিলাম" };
  var ENT = { p: "ক্রয় ইনভয়েজ", s: "বিক্রয় ইনভয়েজ", r: "রিটার্ন", e: "খরচ", t: "টাকার লেনদেন", a: "স্টক সমন্বয়", f: "স্থায়ী খরচ", k: "পণ্য", n: "ঋণ-বিনিয়োগ", u: "পক্ষ", x: "স্থায়ী সম্পদ", h: "খরচের খাত", khata: "খাতা এন্ট্রি", notes: "ব্যবসার নোট", dsettle: "ডেলিভারি প্রাপ্তি", categories: "ক্যাটাগরি", brands: "ব্র্যান্ড" };
  var OLD_KEYS = ["p", "s", "e", "t", "r", "a", "h", "k", "f", "g", "n", "u", "x", "l"];
  var EPS = { due: 0.004, money: 0.005, stock: 1e-9 }; // পুরনো থ্রেশহোল্ড হুবহু
  var MAIN_BRANCH = "main";

  /* নতুন ফিচারের কালেকশন (D-এর নতুন টপ-লেভেল কী) */
  var NEW_KEYS = ["branches", "transfers", "users", "history", "employees", "payroll",
    "cheques", "quotations", "challans", "purchaseOrders", "stockCounts",
    "webOrders", "lockedMonths", "yearClosings", "parties", "bankRecons",
    "khata", "notes", "dsettle", "cashClosings", "aliases",
    /* v1.0.29 (গ১): ক্যাটাগরি/ব্র্যান্ড মাস্টার তালিকা — রেকর্ড {id, name};
     * পণ্যের category/brand আগের মতোই নাম-স্ট্রিং (টাকা/ফিল্টার অপরিবর্তিত) */
    "categories", "brands"];

  /* মাধ্যমের সম্প্রসারিত তালিকা: পুরনো তিনটির স্ট্রিং-কোড অপরিবর্তিত।
   * Nagad-এর বাংলা বানানও "নগদ" — ক্যাশের সঙ্গে গুলিয়ে যাওয়া ঠেকাতে
   * আলাদা লেবেল "নগদ (Nagad)" ব্যবহার করা হয় (tx.m-তে এই স্ট্রিংই বসে)। */
  var DEFAULT_MEDIUMS = [
    { id: "cash", label: "নগদ" },
    { id: "bank", label: "ব্যাংক" },
    { id: "bkash", label: "বিকাশ" },
    { id: "nagad", label: "নগদ (Nagad)" },
    { id: "rocket", label: "রকেট" },
    { id: "upay", label: "উপায়" }
  ];

  /* ---------------- ছোট ইউটিলিটি ---------------- */
  function num(x) { var n = +x; return isFinite(n) ? n : 0; }
  function round2(x) { return Math.round(x * 100) / 100; } // পুরনো রাউন্ডিং হুবহু
  function clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function arr(D, k) { return (D && Array.isArray(D[k])) ? D[k] : []; }

  /* নাম নরমালাইজেশন — পুরনো nm/nk/canon হুবহু */
  function nm(s) { return String(s == null ? "" : s).trim().replace(/\s+/g, " "); }
  function nk(s) { return String(s == null ? "" : s).replace(/\s+/g, "").toLowerCase(); }
  function canon(s, list) { var t = nm(s), f = (list || []).find(function (x) { return nk(x) === nk(t); }); return f || t; }
  /* সার্চ নরমালাইজেশন — পুরনো nz হুবহু (বাংলা অঙ্ক→ইংরেজি, কমা বাদ, lowercase) */
  function nz(s) { return String(s == null ? "" : s).replace(/[০-৯]/g, function (c) { return "০১২৩৪৫৬৭৮৯".indexOf(c); }).replace(/,/g, "").toLowerCase(); }

  /* মোবাইল নম্বর স্বাভাবিকীকরণ: +880 / 880 / 0 prefix মিলিয়ে মূল অংশ।
   * ফেরত: শেষ ১০ অঙ্ক (1XXXXXXXXX) বা অঙ্ক না থাকলে ""। শুধু খোঁজার জন্য;
   * লেজার-গ্রুপিং আগের মতো নাম-ভিত্তিকই থাকে। */
  function normPhone(s) {
    var d = nz(s).replace(/\D/g, "");
    if (!d) return "";
    if (d.length > 10) d = d.slice(-10);
    return d;
  }
  function phoneIntl(s) { var d = normPhone(s); return d ? "880" + d : ""; }

  /* ---------------- তারিখ ---------------- */
  function p2(n) { return String(n).padStart(2, "0"); }
  /* পুরনো dn/fmtD হুবহু: UTC দিন-সংখ্যা */
  function dn(s) { var p = String(s).split("-").map(Number); return Date.UTC(p[0], p[1] - 1, p[2]) / 864e5; }
  function fmtD(n) { return new Date(n * 864e5).toISOString().slice(0, 10); }
  function isDateStr(s) { return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && fmtD(dn(s)) === s; }
  function addDays(s, n) { return fmtD(dn(s) + n); }
  function daysBetween(a, b) { return dn(b) - dn(a); }
  function monthOf(s) { return String(s || "").slice(0, 7); }
  function nextM(m) { var p = m.split("-").map(Number), y = p[0], o = p[1] + 1; if (o > 12) { o = 1; y++; } return y + "-" + p2(o); }
  function prevM(m) { var p = m.split("-").map(Number), y = p[0], o = p[1] - 1; if (o < 1) { o = 12; y--; } return y + "-" + p2(o); }
  function monthEnd(m) { return dueDate({ day: 31 }, m); }
  /* স্থায়ী খরচের নির্ধারিত তারিখ — পুরনো dueDate হুবহু (31→মাস-শেষ clamp) */
  function dueDate(t, m) { var p = m.split("-").map(Number), dm = new Date(p[0], p[1], 0).getDate(); return m + "-" + p2(Math.min((t && t.day) || 1, dm)); }
  /* সপ্তাহের শুরু (শনিবার) — পুরনো wkStart হুবহু */
  function wkStart(d) { var n = dn(d), dow = new Date(n * 864e5).getUTCDay(); return fmtD(n - ((dow + 1) % 7)); }
  function inRange(d, from, to) { return (!from || d >= from) && (!to || d <= to); }

  /* Asia/Dhaka স্থানীয় তারিখ (সচেতন সংশোধন; পুরনোটি ছিল UTC) */
  function dhakaToday(dateObj) {
    var d = dateObj || new Date();
    try {
      var parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d);
      var y, m, dd;
      parts.forEach(function (p) { if (p.type === "year") y = p.value; else if (p.type === "month") m = p.value; else if (p.type === "day") dd = p.value; });
      if (y && m && dd) return y + "-" + m + "-" + dd;
    } catch (e) { /* নিচের fallback */ }
    var t = new Date(d.getTime() + 6 * 3600 * 1000); // ঢাকা UTC+6 (DST নেই)
    return t.getUTCFullYear() + "-" + p2(t.getUTCMonth() + 1) + "-" + p2(t.getUTCDate());
  }
  function todayStr() { return dhakaToday(new Date()); }
  function todayUTC() { return new Date().toISOString().slice(0, 10); } // পুরনো আচরণ (তুলনার জন্য)

  /* দ্রুত তারিখ-পরিসর (পুরনো qa বোতামগুলোর সমতুল্য) */
  function dateRange(kind, today) {
    today = today || todayStr();
    if (kind === "today") return { from: today, to: today };
    if (kind === "week") { var s = wkStart(today); return { from: s, to: fmtD(dn(s) + 6) }; }
    if (kind === "month") { var m = monthOf(today); return { from: m + "-01", to: monthEnd(m) }; }
    if (kind === "lastMonth") { var pm = prevM(monthOf(today)); return { from: pm + "-01", to: monthEnd(pm) }; }
    if (kind === "year") { var y = today.slice(0, 4); return { from: y + "-01-01", to: y + "-12-31" }; }
    return { from: "", to: "" }; // সব সময়
  }

  /* ---------------- আইডি ও নম্বর ---------------- */
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); } // পুরনো uid হুবহু
  function newId(prefix) { return prefix ? String(prefix) + uid() : uid(); }
  /* নির্ণেয় লেনদেন-id — পুরনো প্যাটার্ন হুবহু */
  var IDS = {
    fxExpense: function (fxId, mon) { return "fx_" + fxId + "_" + mon; },
    fxTx: function (fxId, mon) { return "fxt_" + fxId + "_" + mon; },
    fundTx: function (fundId) { return "ft_" + fundId; },
    fundIntExpense: function (fundId) { return "fi_" + fundId; },
    fundIntTx: function (fundId) { return "fit_" + fundId; },
    assetTx: function (assetId) { return "fax_" + assetId; },
    assetSaleTx: function (assetId) { return "fas_" + assetId; },
    payrollExpense: function (id) { return "pr_" + id; },
    payrollTx: function (id) { return "prt_" + id; },
    khataTx: function (id) { return "kht_" + id; },
    headSeed: function (i) { return "hd" + i; }
  };
  function makeNo(prefix, n, code) { return prefix + "-" + (code || "") + String(n).padStart(4, "0"); } // পুরনো pad
  function seqMax(list, pre, code) {
    var re = new RegExp("^" + pre + "-" + (code || "") + "(\\d+)$");
    return (list || []).reduce(function (mx, x) { var m = re.exec((x && x.no) || ""); return Math.max(mx, m ? +m[1] : 0); }, 0);
  }
  /* MULTI মোডে কাউন্টার ডাটা থেকে ডিরাইভড — পুরনো seqCounters + নতুন কালেকশন */
  function seqCounters(D, code) {
    code = code || "";
    return {
      p: seqMax(arr(D, "p"), "P", code), s: seqMax(arr(D, "s"), "S", code),
      sr: seqMax(arr(D, "r").filter(function (r) { return r.k === "s"; }), "SR", code),
      pr: seqMax(arr(D, "r").filter(function (r) { return r.k === "p"; }), "PR", code),
      q: seqMax(arr(D, "quotations"), "Q", code), ch: seqMax(arr(D, "challans"), "CH", code),
      po: seqMax(arr(D, "purchaseOrders"), "PO", code), tr: seqMax(arr(D, "transfers"), "TR", code),
      sc: seqMax(arr(D, "stockCounts"), "SC", code)
    };
  }
  /* পরের নম্বর: single মোডে D.c বাড়িয়ে, MULTI-তে ডাটা থেকে (store সিদ্ধান্ত নেয়) */
  function nextNo(D, kind, code) {
    var map = { p: ["P", "p"], s: ["S", "s"], sr: ["SR", "sr"], pr: ["PR", "pr"], q: ["Q", "q"], ch: ["CH", "ch"], po: ["PO", "po"], tr: ["TR", "tr"], sc: ["SC", "sc"] };
    var e = map[kind]; if (!e) return "";
    D.c = D.c || {};
    var derived = seqCounters(D, code)[e[1]] || 0;
    var n = Math.max(D.c[e[1]] || 0, derived) + 1;
    D.c[e[1]] = n;
    return makeNo(e[0], n, code);
  }

  /* ---------------- সংখ্যা/টাকা ফরম্যাট (পুরনো N/T) ---------------- */
  function numLocaleOf(settings) {
    settings = settings || {};
    if (settings.numLocale) return settings.numLocale;
    if (settings.locale) return settings.locale;
    if (settings.digits === "bn" || settings.lang === "bn-num") return "bn-BD";
    return "en-IN"; // পুরনো ডিফল্ট
  }
  function fmtNum(n, settings) {
    var loc = numLocaleOf(settings);
    var maxF = settings && settings.maxFractionDigits != null ? settings.maxFractionDigits : 2;
    try { return Number(n || 0).toLocaleString(loc, { maximumFractionDigits: maxF }); }
    catch (e) { return Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: maxF }); }
  }
  function fmtMoney(n, settings) {
    var sym = settings && settings.symbol != null ? settings.symbol : "৳";
    return (n < 0 ? "−" : "") + sym + fmtNum(Math.abs(n), settings); // পুরনো T হুবহু (U+2212)
  }
  function settingsOf(D) { return (D && D.settings) || {}; }

  /* ---------------- শাখা (branch) ---------------- */
  function branchOf(rec) { return (rec && rec.branchId) || MAIN_BRANCH; }
  /* v1.0.12: শাখা-পরিধি — scope null = সব শাখা, string = একটি শাখা,
   * array = শুধু ওই শাখাগুলো (সীমাবদ্ধ সদস্যের "সব শাখা মিলিয়ে" দৃশ্য)। */
  function inBranchScope(id, scope) {
    if (!scope) return true;
    if (Array.isArray(scope)) return scope.indexOf(id || MAIN_BRANCH) >= 0;
    return (id || MAIN_BRANCH) === scope;
  }
  /* v1.0.12: সদস্যের অনুমোদিত শাখা — null = সব শাখা (মালিক/খালি তালিকা),
   * নইলে বিদ্যমান শাখাগুলোর মধ্যে সীমাবদ্ধ তালিকা। */
  function allowedBranches(D, user) {
    if (!user || user.role === "owner") return null;
    var bs = user.branches;
    if (!Array.isArray(bs) || !bs.length) return null;
    var valid = branchesOf(D).map(function (b) { return b.id; });
    var out = bs.filter(function (id) { return valid.indexOf(id) >= 0; });
    return out.length ? out : null;
  }
  function branchAllowed(D, user, id) {
    var a = allowedBranches(D, user);
    return !a || a.indexOf(id || MAIN_BRANCH) >= 0;
  }
  /* v1.0.13: খরচের শাখা-পরিধি — শাখা বাছা না-থাকা স্থায়ী খরচ (fx থেকে তৈরি,
   * branchId খালি) শুধু "সব শাখা মিলিয়ে" দৃশ্যে গণনা হয়; শাখা বাছা থাকলে
   * শুধু ওই শাখাতেই। branchId-ই না-থাকা পুরনো খরচ প্রধান শাখার (আগের নিয়ম)। */
  function expInScope(e, scope) {
    if (!scope) return true;
    /* v1.0.16 (#8): branchId স্পষ্ট খালি ("") = সাধারণ খরচ — কোনো শাখার
     * লাভে ঢোকে না, শুধু মিলিত হিসাবে ও আলাদা "সাধারণ খরচ" লাইনে থাকে।
     * branchId-ই না-থাকা পুরনো খরচ প্রধান শাখার (আগের নিয়ম)। */
    if (e && e.branchId === "") return false;
    return inBranchScope(branchOf(e), scope);
  }
  function isCommonExpense(e) { return !!(e && e.branchId === ""); }
  /* v1.0.17 (#2): ওয়েবসাইট অর্ডারের শাখা — branchId না থাকলে/খালি হলে
   * "শাখা বসানো হয়নি" (প্রধান শাখা ধরা হয় না)। শাখা-বসানো-হয়নি অর্ডার
   * শুধু মালিক/সব-শাখা সদস্য দেখবেন; সীমাবদ্ধ সদস্য শুধু নিজের শাখার। */
  function webOrderBranch(wo) { return (wo && wo.branchId) || ""; }
  function webOrderInScope(wo, scope) {
    if (!scope) return true;
    var b = webOrderBranch(wo);
    if (!b) return false;
    return inBranchScope(b, scope);
  }
  /* v1.0.13: লেনদেনের শাখা-পরিধি — branchId স্পষ্ট খালি ("") মানে সাধারণ
   * (শাখা-বাছা-না-থাকা স্থায়ী খরচের লেনদেন): শুধু মিলিয়ে দৃশ্যে। */
  function txInScope(t, scope) {
    if (!scope) return true;
    if (t && t.branchId === "") return false;
    return inBranchScope(branchOf(t), scope);
  }
  function branchesOf(D) {
    var b = arr(D, "branches");
    return b.length ? b : [{ id: MAIN_BRANCH, name: "প্রধান শাখা", main: true, active: true }];
  }
  function branchName(D, id) {
    /* v1.0.36: স্পষ্ট খালি ("") = সাধারণ (কোনো শাখা নয়) — আগে প্রধান
     * শাখা দেখাত বলে মালিক সাধারণ খরচ খুঁজে পাননি। undefined/null
     * পুরনো রেকর্ড আগের মতোই প্রধান শাখা। */
    if (id === "") return "সাধারণ";
    var b = branchesOf(D).find(function (x) { return x.id === (id || MAIN_BRANCH); });
    return b ? b.name : (id || MAIN_BRANCH);
  }
  function hasBranches(D) { return arr(D, "branches").length > 1; }
  /* v1.0.20: শাখা মিলকরণ — রিস্টোর/সিঙ্ক-ডাউনে শাখার id বদলে গেলে
   * রেকর্ডগুলো কোনো শাখাতেই মেলে না (শাখা কার্ডে সব শূন্য, শুধু মিলিত
   * দৃশ্যে দেখা যায়)। নিয়ম: (১) শাখা তালিকা = বর্তমান + বাড়তি (ক্লাউড)
   * তালিকার মিলন, id দিয়ে ডুপ্লিকেট বাদ; (২) একই নামের দুই শাখা থাকলে
   * একটাই থাকে (main-ওয়ালা/প্রথমটা), অন্যটার রেকর্ড ওই id-তে যায়;
   * (৩) ঠিক একটা main শাখা; (৪) রেকর্ডে এমন branchId থাকলে যা তালিকায়
   * নেই (পুরনো/অনাথ id), তা main শাখায় যায় — "" (সাধারণ খরচ/লেনদেন ও
   * শাখা-বসানো-হয়নি ওয়েব অর্ডার) অপরিবর্তিত। ফেরত: {remapped, orphans}। */
  var BRANCH_REF_KINDS = ["p", "s", "e", "t", "r", "a", "f", "n", "x", "quotations", "challans", "purchaseOrders", "stockCounts", "webOrders", "cheques", "payroll", "khata", "notes", "dsettle", "cashClosings"];
  function reconcileBranches(D, extraBranches) {
    var byId = {}, order = [];
    function addBranch(b, overwrite) {
      if (!b || !b.id) return;
      if (!byId[b.id]) { byId[b.id] = clone(b); order.push(b.id); }
      else if (overwrite) byId[b.id] = Object.assign({}, byId[b.id], clone(b));
    }
    arr(D, "branches").forEach(function (b) { addBranch(b, false); });
    (extraBranches || []).forEach(function (b) { addBranch(b, true); });
    /* একই নামের ডুপ্লিকেট শাখা এক করা */
    var byName = {}, remap = {};
    order.slice().forEach(function (id) {
      var b = byId[id], key = nk(b.name || "");
      if (!key) return;
      if (!byName[key]) { byName[key] = id; return; }
      var keepId = byName[key], keep = byId[keepId];
      if (b.main && !keep.main) { remap[keepId] = id; byName[key] = id; }
      else remap[id] = keepId;
    });
    Object.keys(remap).forEach(function (from) { delete byId[from]; });
    order = order.filter(function (id) { return byId[id]; });
    /* ঠিক একটা main: "main" id থাকলে সেটাই, নাহলে main:true-ওয়ালা, নাহলে প্রথমটা */
    var mainId = byId[MAIN_BRANCH] ? MAIN_BRANCH : (order.find(function (id) { return byId[id].main; }) || order[0] || MAIN_BRANCH);
    if (!byId[mainId]) { byId[mainId] = { id: mainId, name: "প্রধান শাখা", main: true, active: true }; order.unshift(mainId); }
    order.forEach(function (id) { byId[id].main = id === mainId; if (byId[id].active === undefined) byId[id].active = true; });
    D.branches = order.map(function (id) { return byId[id]; });
    /* রেকর্ডের branchId মেলানো */
    var remapped = 0, orphans = 0;
    function fixId(id) {
      if (id === undefined || id === null || id === "") return id;
      if (remap[id]) { remapped++; return remap[id]; }
      if (!byId[id]) { orphans++; return mainId; }
      return id;
    }
    BRANCH_REF_KINDS.forEach(function (k) {
      arr(D, k).forEach(function (o) { if (o && o.branchId !== undefined) o.branchId = fixId(o.branchId); });
    });
    arr(D, "transfers").forEach(function (tr) {
      if (!tr) return;
      if (tr.fromBranch !== undefined) tr.fromBranch = fixId(tr.fromBranch);
      if (tr.toBranch !== undefined) tr.toBranch = fixId(tr.toBranch);
    });
    return { remapped: remapped, orphans: orphans, mainId: mainId };
  }
  /* কোনো শাখায় মেলে না এমন রেকর্ড (সতর্কবার্তার জন্য) */
  function branchOrphans(D) {
    var ids = {};
    branchesOf(D).forEach(function (b) { ids[b.id] = 1; });
    var n = 0;
    BRANCH_REF_KINDS.forEach(function (k) {
      arr(D, k).forEach(function (o) {
        if (!o) return;
        var b = o.branchId;
        if (b === undefined || b === null || b === "") return;
        if (!ids[b]) n++;
      });
    });
    arr(D, "transfers").forEach(function (tr) {
      if (!tr) return;
      if (tr.fromBranch && !ids[tr.fromBranch]) n++;
      if (tr.toBranch && !ids[tr.toBranch]) n++;
    });
    return { count: n };
  }

  /* ---------------- মাধ্যম (medium) ---------------- */
  function mediums(D) {
    var s = settingsOf(D);
    var list = Array.isArray(s.mediums) && s.mediums.length ? s.mediums.slice() : DEFAULT_MEDIUMS.slice();
    /* লেনদেনে থাকা কিন্তু তালিকায় নেই এমন মাধ্যমও যোগ হয় (পুরনো ডাটা নিরাপদ) */
    var seen = {};
    list.forEach(function (m) { seen[typeof m === "string" ? m : m.label] = 1; });
    arr(D, "t").forEach(function (t) { if (t.m && !seen[t.m]) { seen[t.m] = 1; list.push({ id: t.m, label: t.m }); } });
    return list.map(function (m) { return typeof m === "string" ? { id: m, label: m } : m; });
  }
  function mediumLabel(D, m) {
    if (!m) return m;
    var f = mediums(D).find(function (x) { return x.id === m || x.label === m; });
    return f ? f.label : m;
  }
  function mediumKey(D, m) { return mediumLabel(D, m); } // tx.m-তে লেবেল-স্ট্রিংই সংরক্ষিত

  /* ---------------- ইনভয়েজের মৌলিক সূত্র (লাইন 363–369 হুবহু) ---------------- */
  /* v1.0.17 (#5): টাকার মাঝের হিসাবও 2dp — লাইনের মান রাউন্ড করে যোগ হয়,
   * তাই দেখানো লাইনের যোগফল আর দেখানো মোট হুবহু মেলে (ভগ্নাংশের ধুলো নেই)।
   * সূত্র একই; শুধু টাকার ফলাফল পয়সায় রাউন্ড হয়। */
  function lv(x) { return round2(x.q * x.u - (x.d || 0)); }
  function tv(o) { return round2((o.items || []).reduce(function (a, x) { return a + lv(x); }, 0)); }
  function tc(o) { return round2((o.costs || []).reduce(function (a, x) { return a + num(x.a); }, 0)); }
  function dc(o) { return round2(+o.dc || 0); }
  function st(o) { return round2(tv(o) - dc(o)); }
  function tdc(o) { return round2(dc(o) + (o.items || []).reduce(function (a, x) { return a + (x.d || 0); }, 0)); }
  function dlv(o) { return round2(+o.dlv || 0); } // নতুন: ক্রেতার কাছ থেকে নেওয়া ডেলিভারি চার্জ (পুরনো ইনভয়েজে নেই → 0)
  /* লাইন ডিসকাউন্ট — পুরনো lineD হুবহু: [0, q*u]-তে clamp, রাউন্ড ছাড়া */
  function lineDiscountRaw(q, u, v, isPct) { var g = num(q) * num(u); v = num(v); return Math.max(0, Math.min(g, isPct ? g * v / 100 : v)); }
  /* সংরক্ষিত লাইন ডিসকাউন্ট 2dp রাউন্ড (পুরনো read() হুবহু) */
  function makeLineItem(i, q, u, dv, isPct, extra) {
    var it = { i: i, q: num(q), u: num(u), d: round2(lineDiscountRaw(q, u, dv, isPct)) };
    if (extra && extra.exp) it.exp = String(extra.exp);
    if (extra && extra.bt) it.bt = nm(extra.bt);
    /* v1.0.27 (Phase 2, G): পেয়েছি (rq) — বিলের q-এর সমান হলে রাখা হয় না
     * (পুরনো রেকর্ডের আকার হুবহু থাকে)। */
    if (extra && extra.rq != null && num(extra.rq) !== num(q)) it.rq = Math.max(0, num(extra.rq));
    return it;
  }
  /* ইনভয়েজ ডিসকাউন্ট — পুরনো discOf হুবহু: রাউন্ড হয় না */
  function invoiceDiscount(v, isPct, sub) { v = num(v); sub = num(sub); return Math.max(0, isPct ? Math.min(sub, sub * v / 100) : Math.min(sub, v)); }
  /* পুরনো read()-এর ফিল্টার: আইটেম শুধু i && q>0; খরচ শুধু a>0 */
  function cleanItems(items, D) {
    var names = D ? prodNames(D) : null;
    return (items || []).map(function (x) {
      var it = { i: names ? canon(x.i, names) : nm(x.i), q: num(x.q), u: num(x.u), d: round2(num(x.d)) };
      if (x.rq != null && num(x.rq) !== num(x.q)) it.rq = Math.max(0, num(x.rq)); /* v1.0.27 G: পেয়েছি */
      if (x.exp) it.exp = String(x.exp);
      if (x.bt) it.bt = nm(x.bt);
      /* v1.0.7: বিক্রয়ের ব্যাচ-বরাদ্দ (ba) সংরক্ষণ — buildSale/editSale নতুন করে হিসাব করে বসায় */
      if (Array.isArray(x.ba)) {
        var ba = x.ba.filter(function (b) { return b && num(b.q) > 0; }).map(function (b) { return { exp: b.exp ? String(b.exp) : "", bt: nm(b.bt || ""), q: num(b.q) }; });
        if (ba.length) it.ba = ba;
      }
      return it;
    }).filter(function (x) { return x.i && x.q > 0; });
  }
  function cleanCosts(costs) {
    return (costs || []).map(function (x) { return { n: nm(x.n), a: round2(num(x.a)) }; }).filter(function (x) { return x.a > 0; });
  }
  /* v1.0.27 (Phase 2, G) — রিসিভিং ঘাটতির মডেল:
   * স্টক = পেয়েছি (rq; না থাকলে বিলের q), প্রদেয় = বিলের q×u (পুরো বিল),
   * গড় ক্রয়মূল্য = বিলের টাকা ÷ পেয়েছি পরিমাণ (প্রতি পাওয়া পণ্যের আসল খরচ)।
   * rq ছাড়া রেকর্ডে সব হিসাব v1.0.26-এর হুবহু (difftest-এ প্রমাণিত)। */
  function recvQtyOf(x) { return x && x.rq != null ? Math.max(0, num(x.rq)) : num(x && x.q); }
  function invoiceTotals(o) {
    var sub = tv(o), c = tc(o), d = dc(o), s = st(o);
    return {
      tv: sub, tc: c, dc: d, st: s, tdc: tdc(o), dlv: dlv(o),
      purchasePayable: round2(s + c),          // ক্রয়ে প্রদেয়
      salePayable: round2(s + dlv(o)),         // বিক্রয়ে ক্রেতার প্রদেয় (dlv থাকলে যোগ হয়)
      lineDiscountTotal: round2((o.items || []).reduce(function (a, x) { return a + (x.d || 0); }, 0))
    };
  }
  function prodNames(D) {
    var set = {};
    arr(D, "k").forEach(function (x) { if (x.n) set[x.n] = 1; });
    ["p", "s"].forEach(function (k) { arr(D, k).forEach(function (o) { (o.items || []).forEach(function (x) { if (x.i) set[x.i] = 1; }); }); });
    return Object.keys(set);
  }
  /* ================= v1.0.33: পণ্যের নিজস্ব কোড (CH0001, CH0002, …) =================
   * মডেল (মালিকের অনুমোদন 2026-12-16):
   * - কোড পণ্য-রেকর্ডেই থাকে (p.code) — বারকোড/EAN থেকে সম্পূর্ণ আলাদা।
   * - পুরনো পণ্যে প্রথমবার ক্রম অনুযায়ী বসে। ক্রম নির্ণেয় (deterministic):
   *   createdAt (থাকলে) → id → নাম; সব ডিভাইসে একই ডাটায় একই ক্রম,
   *   তাই দুই ডিভাইস আলাদা করে বসালেও একই কোড বসে। পুরনো পণ্যে
   *   createdAt নেই, id-র শুরুতে তৈরির সময় (base36) থাকে বলে id-ক্রম
   *   মোটামুটি তৈরির ক্রমই।
   * - নতুন পণ্য: পরের ফাঁকা নম্বর (high-water settings.productCodeNext)।
   *   মুছে ফেলা পণ্যের কোড আর কখনো ব্যবহৃত হয় না — মোছার সময় নম্বর
   *   settings.deletedProductCodes-এ জমা থাকে, counter-ও পেছায় না।
   * - দুই ডিভাইসে একই কোড দুই পণ্যে বসলে (অফলাইনে তৈরি): মিলের পর
   *   আগের তৈরি পণ্য কোড রাখে, পরেরটা পরের ফাঁকা কোড পায় এবং তা
   *   ইতিহাসে লেখা হয় (store.ensureProductCodes) — প্রতিষ্ঠিত কোড
   *   নীরবে বদলায় না, বদলালে সবসময় রিপোর্টসহ।
   * - ensureProductCodes idempotent: আবার চালালে কিছুই বদলায় না। */
  function productCodeNum(code) {
    var m = /^CH(\d+)$/i.exec(String(code == null ? "" : code).trim());
    return m ? parseInt(m[1], 10) : 0;
  }
  function formatProductCode(n) { return "CH" + String(Math.max(0, Math.floor(num(n)))).padStart(4, "0"); }
  function productCodeOf(p) { var n = productCodeNum(p && p.code); return n > 0 ? formatProductCode(n) : ""; }
  /* নির্ণেয় ক্রম: createdAt → id → নাম (কোডপয়েন্ট তুলনা, locale নয় —
   * locale ডিভাইসভেদে বদলাতে পারে, কোডপয়েন্ট বদলায় না) */
  function productOrderCmp(a, b) {
    var ca = String((a && a.createdAt) || ""), cb = String((b && b.createdAt) || "");
    if (ca !== cb) return ca < cb ? -1 : 1;
    var ia = String((a && a.id) || ""), ib = String((b && b.id) || "");
    if (ia !== ib) return ia < ib ? -1 : 1;
    var na = String((a && a.n) || ""), nb = String((b && b.n) || "");
    return na < nb ? -1 : na > nb ? 1 : 0;
  }
  function deletedCodeSet(D) {
    var set = {}, raw = settingsOf(D).deletedProductCodes;
    (Array.isArray(raw) ? raw : []).forEach(function (x) { var n = productCodeNum(x) || Math.floor(num(x)); if (n > 0) set[n] = 1; });
    return set;
  }
  /* সব পণ্যে কোড নিশ্চিত করা + ডুপ্লিকেট মেটানো। D বদলায় (রেকর্ড +
   * settings counter)। ফেরত: {changed:[{id,n,from,to,reason}],
   * conflicts:[{id,n,from,to,keptBy}], next} — changed-এর রেকর্ড
   * কলার সিঙ্ক করবে; conflicts ইতিহাসে যাবে। */
  function ensureProductCodes(D) {
    if (!D || typeof D !== "object") return { changed: [], conflicts: [], next: 1 };
    if (!Array.isArray(D.k)) D.k = [];
    if (!D.settings || typeof D.settings !== "object") D.settings = {};
    var changed = [], conflicts = [];
    var prods = D.k.filter(function (p) { return p && typeof p === "object"; });
    var deleted = deletedCodeSet(D);
    var used = {}, maxUsed = 0;
    prods.forEach(function (p) {
      var n = productCodeNum(p.code);
      if (n > 0) { (used[n] = used[n] || []).push(p); if (n > maxUsed) maxUsed = n; }
    });
    var counter = Math.floor(num(D.settings.productCodeNext)) || 0;
    /* পরের নম্বর: counter, ব্যবহৃত সর্বোচ্চ, মোছা সর্বোচ্চ — সবের উপরে।
     * তবে একদম প্রথমবার (কোনো কোড/counter/মোছা নেই) ১ থেকে শুরু। */
    var maxDeleted = Object.keys(deleted).reduce(function (a, k) { return Math.max(a, +k); }, 0);
    var next = Math.max(counter, maxUsed + 1, maxDeleted + 1, 1);
    function takeNext() {
      while (used[next] || deleted[next]) next++;
      var n = next; next++;
      used[n] = [1];
      return n;
    }
    /* ডুপ্লিকেট: আগের তৈরি পণ্য রাখে, বাকিরা পরের ফাঁকা কোড পায় */
    Object.keys(used).forEach(function (k) {
      var list = used[k];
      if (!Array.isArray(list) || list.length < 2) return;
      var sorted = list.slice().sort(productOrderCmp);
      sorted.slice(1).forEach(function (p) {
        var from = formatProductCode(+k), to = formatProductCode(takeNext());
        p.code = to;
        var entry = { id: p.id, n: p.n, from: from, to: to, reason: "duplicate", keptBy: sorted[0].n };
        changed.push(entry); conflicts.push(entry);
      });
      used[k] = [sorted[0]];
    });
    /* কোড-ছাড়া/ভুল-কোড পণ্য: নির্ণেয় ক্রমে পরের ফাঁকা নম্বর।
     * প্রথমবারের বসানোতে (counter ছিল না, কোনো কোডই ছিল না) এটাই
     * CH0001 থেকে ক্রমিক বসায়। */
    var missing = prods.filter(function (p) { return !(productCodeNum(p.code) > 0); }).sort(productOrderCmp);
    missing.forEach(function (p) {
      var from = p.code ? String(p.code) : "";
      p.code = formatProductCode(takeNext());
      changed.push({ id: p.id, n: p.n, from: from, to: p.code, reason: from ? "invalid" : "assigned" });
    });
    /* বানান স্বাভাবিক করা (ch7 → CH0007) — নম্বর একই, বদল বলে গোনা হয় */
    prods.forEach(function (p) {
      var canon = productCodeOf(p);
      if (canon && p.code !== canon) {
        changed.push({ id: p.id, n: p.n, from: String(p.code), to: canon, reason: "normalized" });
        p.code = canon;
      }
    });
    if (D.settings.productCodeNext !== next) D.settings.productCodeNext = next;
    return { changed: changed, conflicts: conflicts, next: next };
  }
  /* নতুন একটা পণ্যের জন্য পরের কোড (রেকর্ডে বসিয়ে counter এগিয়ে দেয়)।
   * আগে ensure চালিয়ে নেওয়া হয় যাতে ডুপ্লিকেট/ফাঁক না থাকে। */
  function assignNextProductCode(D, rec) {
    var res = ensureProductCodes(D);
    if (rec && productCodeNum(rec.code) > 0) return { code: productCodeOf(rec), ensure: res };
    var n = res.next;
    var deleted = deletedCodeSet(D), used = {};
    arr(D, "k").forEach(function (p) { var c = productCodeNum(p.code); if (c > 0) used[c] = 1; });
    while (used[n] || deleted[n]) n++;
    if (rec) rec.code = formatProductCode(n);
    if (D.settings) D.settings.productCodeNext = n + 1;
    return { code: formatProductCode(n), ensure: res };
  }
  /* পণ্য মোছার সময়: কোড চিরতরে অবসর (আর ব্যবহৃত হবে না) */
  function retireProductCode(D, code) {
    var n = productCodeNum(code);
    if (!n || !D) return false;
    if (!D.settings || typeof D.settings !== "object") D.settings = {};
    var list = Array.isArray(D.settings.deletedProductCodes) ? D.settings.deletedProductCodes.slice() : [];
    if (list.indexOf(n) < 0) list.push(n);
    list.sort(function (a, b) { return a - b; });
    D.settings.deletedProductCodes = list;
    if (!(Math.floor(num(D.settings.productCodeNext)) > n)) D.settings.productCodeNext = n + 1;
    return true;
  }
  /* কোড দিয়ে খোঁজা মিল কিনা: "CH0007"/"ch7"/"007"/"7" সবই CH0007-এ
   * মেলে। শুধু-অঙ্কের খোঁজে নম্বর হুবহু মিলতে হবে (7 → CH0007,
   * CH0017 নয় — নাহলে প্রতিটা অঙ্কে অনেক পণ্য আসত)। */
  function productCodeMatch(code, q) {
    var n = productCodeNum(code);
    if (!n) return 0;
    var raw = String(q == null ? "" : q).trim().toLowerCase().replace(/\s+/g, "");
    if (!raw) return 0;
    var canon = formatProductCode(n).toLowerCase();
    if (raw === canon) return 100;
    var m = /^ch(\d+)$/.exec(raw);
    if (m) return parseInt(m[1], 10) === n ? 98 : 0;
    if (/^\d+$/.test(raw)) return parseInt(raw, 10) === n ? 96 : 0;
    if (canon.indexOf(raw) === 0) return 90;
    return 0;
  }
  function findProductByCode(D, q) {
    var best = null, bestScore = 0;
    arr(D, "k").forEach(function (p) {
      var sc = productCodeMatch(p.code, q);
      if (sc > bestScore) { bestScore = sc; best = p; }
    });
    return best;
  }

  /* v1.0.12: পণ্য খোঁজা — সব পণ্য (তালিকার নতুন/কখনো ক্রয়-না-হওয়া পণ্যসহ)।
   * শব্দ ধরে ধরে মিল: "wanpy pouch" লিখলে নামে দুটি শব্দই থাকা পণ্য আগে আসে;
   * বারকোডের অঙ্ক দিয়েও খোঁজা যায়। ফলাফলে স্টক + গড় ক্রয় দাম + বিক্রয় দাম। */
  /* v1.0.33: খোঁজের ক্যাশ — একই ডাটা-ভার্সনে (opts.cacheKey, store-এর
   * dataVersion) একই খোঁজ আবার হিসাব হয় না। cacheKey না দিলে আগের
   * মতোই প্রতিবার হিসাব (টেস্ট/difftest-এ ক্যাশের প্রভাব নেই)। */
  var searchCache = typeof WeakMap !== "undefined" ? new WeakMap() : null;
  function searchProducts(D, q, opts) {
    opts = opts || {};
    var limit = opts.limit || 12;
    var cacheKey = null;
    if (searchCache && D && typeof D === "object" && opts.cacheKey != null) {
      cacheKey = opts.cacheKey + "|" + (opts.branchId || "") + "|" + limit + "|" +
        (opts.includeArchived ? 1 : 0) + "|" + String(q || "");
      var hitMap = searchCache.get(D);
      if (hitMap && hitMap.key === opts.cacheKey && hitMap.map[cacheKey]) return hitMap.map[cacheKey].slice();
    }
    var result = searchProductsInner(D, q, opts, limit);
    if (cacheKey) {
      var m2 = searchCache.get(D);
      if (!m2 || m2.key !== opts.cacheKey) { m2 = { key: opts.cacheKey, map: {} }; searchCache.set(D, m2); }
      if (Object.keys(m2.map).length > 200) m2.map = {};
      m2.map[cacheKey] = result;
    }
    return result.slice();
  }
  function searchProductsInner(D, q, opts, limit) {
    var names = prodNames(D);
    var qk = nk(q || "");
    /* nk স্পেস মুছে দেয় — শব্দগুলো কাঁচা query থেকে নিয়ে প্রতিটা nk করা হয় */
    var tokens = String(q || "").toLowerCase().split(/\s+/).map(function (t) { return nk(t); }).filter(Boolean);
    var qDigits = String(q || "").replace(/\D/g, "");
    var m = calc(D, { branchId: opts.branchId || null, cacheKey: opts.cacheKey });
    var byNk = {};
    arr(D, "k").forEach(function (x) { if (x.n) byNk[nk(x.n)] = x; });
    var scored = [];
    names.forEach(function (n) {
      var key = nk(n);
      var pr = byNk[key] || null;
      /* v1.0.16 (#9): লুকানো (archived) পণ্য বাছাইয়ের সাজেশনে আসে না */
      if (pr && pr.archived && !opts.includeArchived) return;
      var score = -1;
      if (!tokens.length) score = 10;
      else if (key === qk) score = 100;
      else if (key.indexOf(qk) === 0) score = 90;
      else if (tokens.every(function (t) { return key.indexOf(t) >= 0; })) score = 80;
      else if (key.indexOf(qk) >= 0) score = 70;
      else if (tokens.some(function (t) { return key.indexOf(t) >= 0; })) score = 40;
      if (pr && qDigits.length >= 3) {
        var bcDigits = String(pr.barcode || "").replace(/\D/g, "");
        if (bcDigits && bcDigits === qDigits) score = Math.max(score, 95);
        else if (bcDigits && bcDigits.indexOf(qDigits) >= 0) score = Math.max(score, 60);
      }
      /* v1.0.33: নিজস্ব কোড (CH0007) দিয়েও খোঁজা যায় — পুরো/আংশিক,
       * শুধু অঙ্ক দিলেও ("7"/"007")। হুবহু কোড নামের মিলের উপরে। */
      if (pr && pr.code) {
        var codeScore = productCodeMatch(pr.code, q);
        if (codeScore) score = Math.max(score, codeScore);
      }
      if (score < 0) return;
      var e = calcEntry(m, n);
      scored.push({
        n: n, product: pr, code: pr ? productCodeOf(pr) : "", score: score,
        left: e ? e.left : 0, avg: e ? e.avg : 0,
        sp: pr ? num(pr.sp) : 0, unit: pr ? (pr.unit || "") : "",
        purchased: !!(e && e.bq > 0)
      });
    });
    scored.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return String(a.n).localeCompare(String(b.n), "bn");
    });
    return scored.slice(0, limit);
  }
  /* v1.0.17 (#6): "সব লেবেল ছাপুন"-এর পণ্য — লুকানো (archived) পণ্য বাদ।
   * একক পণ্যের লেবেল (পণ্য এডিট থেকে) স্পষ্ট কাজ বলে লুকানো পণ্যেও চলবে। */
  function labelProducts(D) {
    return arr(D, "k").filter(function (p) { return !p.archived; })
      .slice().sort(function (a, b) { return String(a.n).localeCompare(String(b.n), "bn"); });
  }
  function partyNames(list) { var set = {}; (list || []).forEach(function (x) { if (x.who) set[x.who] = 1; }); return Object.keys(set); }
  function prod(D, n) { return arr(D, "k").find(function (x) { return x.n === n; }) || null; }
  function heads(D) { return arr(D, "h").map(function (x) { return x.n; }); }
  function shopInfo(D) { return Object.assign({ name: "Confidence Haat", addr: "", ph: "01898887811, 01892324247", type: "", nid: "", age: "", mobile: "" }, arr(D, "g")[0] || {}); }

  /* ---------------- রিটার্ন-সহায়ক (পুরনো rets/retV/retQ/retCg) ---------------- */
  function rets(D, o) { return arr(D, "r").filter(function (r) { return r.ref === o.id; }); }
  function retV(D, o) { return round2(rets(D, o).reduce(function (a, r) { return a + (r.items || []).reduce(function (b, x) { return b + num(x.v); }, 0); }, 0)); }
  function retQ(D, o, i) { return rets(D, o).reduce(function (a, r) { return a + (r.items || []).filter(function (x) { return x.i === i; }).reduce(function (b, x) { return b + num(x.q); }, 0); }, 0); }
  function retCg(D, o, m) { return rets(D, o).reduce(function (a, r) { return a + (r.items || []).reduce(function (b, x) { return b + num(x.q) * (m[x.i] ? m[x.i].avg : 0); }, 0); }, 0); }

  /* ---------------- বকেয়া ও ব্যালেন্স (পুরনো paidOf/dueOf/bal) ---------------- */
  function paidOf(D, o, k) {
    return round2(arr(D, "t").filter(function (t) { return t.ref === o.id && (t.rk === k || t.rk === k + "r"); })
      .reduce(function (a, t) { return a + (t.rk === k ? num(t.a) : -num(t.a)); }, 0));
  }
  /* dueOfInvoice: পুরনো dueOf হুবহু; বিক্রয়ে dlv (নতুন) প্রদেয়তে যোগ হয়।
   * pm===undefined = লেগ্যাসি ইনভয়েজ → ভিত্তি 0 (পরিশোধিত ধরা)। */
  function dueOfInvoice(D, k, o) {
    var base = o.pm === undefined ? 0 : (k === "s" ? st(o) + dlv(o) : st(o) + tc(o));
    return round2(base - retV(D, o) - paidOf(D, o, k));
  }
  function invoiceKind(D, o) {
    if (!o) return null;
    if (o.k === "s" || o.k === "p") return o.k;
    if (arr(D, "s").some(function (x) { return x.id === o.id; })) return "s";
    if (arr(D, "p").some(function (x) { return x.id === o.id; })) return "p";
    return null;
  }
  /* H.dueOf(D, party): party ইনভয়েজ অবজেক্ট হলে সেই ইনভয়েজের বকেয়া;
   * {k,o} হলে নির্দিষ্ট ধরনে; নাম-স্ট্রিং হলে ওই পক্ষের মোট বকেয়া
   * (নাম-ভিত্তিক গ্রুপিং, পুরনো লেজারের মতো)। dueOf(D,"s",o)-ও চলবে। */
  function dueOf(D, party, maybeInvoice) {
    if (typeof party === "string" && maybeInvoice && typeof maybeInvoice === "object") return dueOfInvoice(D, party, maybeInvoice);
    if (party && typeof party === "object") {
      if (party.o && party.k) return dueOfInvoice(D, party.k, party.o);
      var k = invoiceKind(D, party);
      if (k) return dueOfInvoice(D, k, party);
      if (party.name) party = party.name; else return 0;
    }
    if (typeof party === "string") {
      var key = nk(party), sum = 0;
      arr(D, "s").forEach(function (o) { if (nk(o.who || "") === key) sum += dueOfInvoice(D, "s", o); });
      arr(D, "p").forEach(function (o) { if (nk(o.who || "") === key) sum += dueOfInvoice(D, "p", o); });
      sum += khataNet(D, "s", party) + khataNet(D, "p", party);
      return round2(sum);
    }
    return 0;
  }
  function mediumBalance(D, medium, branchId) {
    var mk = mediumKey(D, medium);
    return round2(arr(D, "t").filter(function (t) { return t.m === mk && txInScope(t, branchId); })
      .reduce(function (a, t) { return a + (t.k === "in" ? num(t.a) : -num(t.a)); }, 0));
  }
  function allBalances(D, branchId) {
    var out = {}, tot = 0;
    mediums(D).forEach(function (m) { var v = mediumBalance(D, m.label, branchId); out[m.label] = v; tot += v; });
    out._total = round2(tot);
    return out;
  }
  /* পাওনা/দেনা তালিকা — পুরনো renderMoney-এর শ্রেণিবিভাগ হুবহু */
  function duesList(D, branchId) {
    var all = [];
    arr(D, "s").forEach(function (o) { if (!branchId || inBranchScope(branchOf(o), branchId)) all.push({ k: "s", o: o, d: dueOfInvoice(D, "s", o) }); });
    arr(D, "p").forEach(function (o) { if (!branchId || inBranchScope(branchOf(o), branchId)) all.push({ k: "p", o: o, d: dueOfInvoice(D, "p", o) }); });
    all = all.filter(function (x) { return Math.abs(x.d) > EPS.due; });
    var recv = all.filter(function (x) { return (x.k === "s") === (x.d > 0); });
    var pay = all.filter(function (x) { return (x.k === "s") !== (x.d > 0); });
    function enrich(x) {
      var o = x.o, k = x.k;
      return {
        k: k, o: o, id: o.id, no: o.no, d: o.d, who: o.who || "", ph: o.ph || "", branchId: branchOf(o),
        due: x.d, absDue: Math.abs(x.d),
        total: (k === "s" ? st(o) + dlv(o) : st(o) + tc(o)) - retV(D, o),
        paid: paidOf(D, o, k),
        direction: (k === "s") === (x.d > 0) ? "receive" : "pay",
        label: k === "s" ? (x.d > 0 ? "টাকা নিন" : "ফেরত দিন") : (x.d > 0 ? "টাকা দিন" : "ফেরত নিন")
      };
    }
    var rc = recv.reduce(function (a, x) { return a + Math.abs(x.d); }, 0);
    var py = pay.reduce(function (a, x) { return a + Math.abs(x.d); }, 0);
    /* খাতা এন্ট্রি (ইনভয়েস ছাড়া দিলাম/পেলাম): পক্ষভিত্তিক নিট ব্যালেন্স
     * ইনভয়েস-বকেয়ার একই শ্রেণিবিভাগে যোগ হয় — হোমের মোট পাবো/দেবো,
     * ড্যাশবোর্ড ও ব্যবসার অবস্থা সব একই অঙ্ক দেখায়। */
    var khataRows = [];
    khataPartyNets(D, branchId).forEach(function (pn) {
      if (Math.abs(pn.net) <= EPS.due) return;
      var recvSide = (pn.k === "s") === (pn.net > 0);
      var row = {
        k: pn.k, o: null, id: "khata:" + pn.k + ":" + nk(pn.name), no: "খাতা", d: pn.lastDate || "",
        who: pn.name, ph: pn.ph || "", branchId: branchId || MAIN_BRANCH,
        due: pn.net, absDue: Math.abs(pn.net), total: pn.net, paid: 0, khata: true,
        direction: recvSide ? "receive" : "pay",
        label: pn.k === "s" ? (pn.net > 0 ? "টাকা নিন" : "ফেরত দিন") : (pn.net > 0 ? "টাকা দিন" : "ফেরত নিন")
      };
      khataRows.push(row);
      if (recvSide) rc += Math.abs(pn.net); else py += Math.abs(pn.net);
    });
    var recvRows = recv.map(enrich).concat(khataRows.filter(function (r) { return r.direction === "receive"; }));
    var payRows = pay.map(enrich).concat(khataRows.filter(function (r) { return r.direction === "pay"; }));
    return { receivable: recvRows, payable: payRows, rc: rc, py: py, all: all.map(enrich).concat(khataRows) };
  }

  /* ======================================================================
   * খাতা এন্ট্রি (TallyKhata-ধাঁচের সহজ দিলাম/পেলাম, ইনভয়েস ছাড়া) — v1.0.3
   * ----------------------------------------------------------------------
   * মডেল: নতুন কালেকশন D.khata (Firestore-এ zz_khata_* ডক; পুরনো ওয়েব
   * অ্যাপ উপেক্ষা করে)। প্রতিটা এন্ট্রি: {id, d, k:"s"|"p", who, ph,
   * dir:"give"|"receive", a, n (বিবরণ), m (মাধ্যম), photo, branchId, txId}।
   *  - ক্রেতা (k=s): দিলাম/বেচা (give) = বাকি বেড়েছে, নগদ নড়েনি;
   *    পেলাম (receive) = টাকা পেয়েছি, বাকি কমেছে + ক্যাশে জমা।
   *  - সরবরাহকারী (k=p): পেলাম (receive) = মাল/বাকি নিয়েছি, দেনা বেড়েছে,
   *    নগদ নড়েনি; দিলাম (give) = পরিশোধ করেছি, দেনা কমেছে + ক্যাশ থেকে গেছে।
   * নগদ নড়লেই D.t-তে লেনদেন (rk:"kh", ref=এন্ট্রি id, নির্ণেয় id kht_<id>)
   * — তাই ক্যাশ বুক/ব্যালেন্স পুরনো নিয়মেই মেলে, আলাদা হিসাব তৈরি হয় না।
   * পক্ষের ব্যালেন্স = ইনভয়েস-বকেয়া + খাতা নিট (partyLedger/partySummary/
   * dueOf/duesList সবখানে একই সূত্র)। স্টক/লাভে খাতা এন্ট্রির প্রভাব নেই
   * (পণ্য বেচলে বিক্রয় ইনভয়েজই পথ)।
   * ==================================================================== */
  function khataSign(k, dir) {
    /* +1 = ওই পক্ষের বকেয়া (পাওনা/দেনা) বাড়ে, −1 = কমে */
    if (k === "s") return dir === "give" ? 1 : -1;
    return dir === "receive" ? 1 : -1;
  }
  function khataCashMoves(k, dir) {
    /* নগদ/ব্যাংক নড়ে কেবল: ক্রেতার কাছ থেকে পেলাম, সরবরাহকারীকে দিলাম */
    return (k === "s" && dir === "receive") || (k === "p" && dir === "give");
  }
  function khataEntries(D, k, name, branchId) {
    return arr(D, "khata").filter(function (e) {
      return e.k === k && nk(e.who || "") === nk(name || "") && (!branchId || inBranchScope(branchOf(e), branchId));
    }).slice().sort(function (a, b) { return String(a.d).localeCompare(String(b.d)) || String(a.id).localeCompare(String(b.id)); });
  }
  function khataNet(D, k, name, branchId) {
    return round2(khataEntries(D, k, name, branchId).reduce(function (a, e) { return a + khataSign(k, e.dir) * num(e.a); }, 0));
  }
  function khataPartyNets(D, branchId) {
    var g = {};
    arr(D, "khata").forEach(function (e) {
      if (branchId && !inBranchScope(branchOf(e), branchId)) return;
      if (!e.who) return;
      var key = e.k + "|" + nk(e.who);
      var pn = g[key] || (g[key] = { k: e.k, name: e.who, ph: "", net: 0, gross: 0, count: 0, lastDate: "" });
      pn.net += khataSign(e.k, e.dir) * num(e.a);
      if (khataSign(e.k, e.dir) > 0) pn.gross += num(e.a);
      if (e.ph) pn.ph = e.ph;
      pn.count++;
      if (String(e.d) > pn.lastDate) pn.lastDate = e.d;
    });
    return Object.keys(g).map(function (key) { return g[key]; });
  }
  function khataLabel(e) {
    var base = e.k === "s"
      ? (e.dir === "give" ? "দিলাম/বেচা (খাতা)" : "পেলাম (খাতা)")
      : (e.dir === "receive" ? "পেলাম (খাতা)" : "দিলাম/পরিশোধ (খাতা)");
    return base + (e.n ? " — " + e.n : "") + (khataCashMoves(e.k, e.dir) && e.m ? " (" + e.m + ")" : "");
  }
  function khataCashTx(D, e) {
    if (!khataCashMoves(e.k, e.dir)) return null;
    return {
      id: IDS.khataTx(e.id), d: e.d, k: e.k === "s" ? "in" : "out",
      m: mediumKey(D, e.m || "নগদ"), a: num(e.a), rk: "kh", ref: e.id,
      n: "খাতা: " + e.who + (e.n ? " — " + e.n : ""), branchId: branchOf(e)
    };
  }
  function khataPartyNames(D, k) {
    var set = {};
    partyNames(k === "s" ? arr(D, "s") : arr(D, "p")).forEach(function (n) { set[n] = 1; });
    arr(D, "khata").forEach(function (e) { if (e.k === k && e.who) set[e.who] = 1; });
    arr(D, "parties").forEach(function (p) { if (p.name) set[p.name] = 1; });
    return Object.keys(set);
  }
  function buildKhataEntry(D, input, opts) {
    opts = opts || {};
    var k = input.k === "p" ? "p" : "s";
    var dir = input.dir === "receive" ? "receive" : "give";
    var who = canon(input.who || "", khataPartyNames(D, k));
    var entry = {
      id: opts.id || uid(), d: input.d || todayStr(), k: k, who: who,
      ph: nm(input.ph || ""), dir: dir, a: num(input.a), n: nm(input.n || ""),
      m: mediumKey(D, input.m || "নগদ"), photo: input.photo || "",
      branchId: input.branchId || MAIN_BRANCH, txId: ""
    };
    var tx = khataCashTx(D, entry);
    if (tx) entry.txId = tx.id;
    D.khata = arr(D, "khata"); D.khata.push(entry);
    if (tx) { D.t = arr(D, "t"); D.t.push(tx); }
    return { entry: entry, tx: tx };
  }
  function applyKhataEdit(D, entry, input) {
    var removedTx = null;
    if (entry.txId) {
      var ti = arr(D, "t").findIndex(function (x) { return x.id === entry.txId; });
      if (ti >= 0) { removedTx = D.t[ti]; D.t.splice(ti, 1); }
    }
    entry.d = input.d || entry.d;
    entry.dir = input.dir === "receive" ? "receive" : "give";
    entry.a = num(input.a);
    entry.n = nm(input.n || "");
    if (input.ph !== undefined) entry.ph = nm(input.ph || "");
    if (input.m !== undefined) entry.m = mediumKey(D, input.m || "নগদ");
    if (input.photo !== undefined) entry.photo = input.photo || "";
    if (input.branchId) entry.branchId = input.branchId;
    var tx = khataCashTx(D, entry);
    entry.txId = tx ? tx.id : "";
    if (tx) D.t.push(tx);
    return { removedTx: removedTx, tx: tx };
  }
  function khataMessage(D, entry, newBalance) {
    var shop = shopInfo(D), S = settingsOf(D);
    var what = entry.k === "s"
      ? (entry.dir === "give" ? "বাকি দিলাম" : "টাকা পেলাম")
      : (entry.dir === "receive" ? "মাল/বাকি নিলাম" : "পরিশোধ দিলাম");
    var balTxt = entry.k === "s"
      ? (newBalance >= 0 ? "আপনার বর্তমান পাবো " + fmtMoney(newBalance, S) : "আপনার অগ্রিম জমা " + fmtMoney(-newBalance, S))
      : (newBalance >= 0 ? "আপনার বর্তমান পাবেন (আমাদের দেনা) " + fmtMoney(newBalance, S) : "আমাদের অগ্রিম জমা " + fmtMoney(-newBalance, S));
    var lines = [
      "আসসালামু আলাইকুম " + entry.who + ",",
      shop.name + " থেকে: " + entry.d + " তারিখে " + what + " " + fmtMoney(entry.a, S) + (entry.n ? " (" + entry.n + ")" : "") + "।",
      balTxt + "।",
      "ধন্যবাদ।"
    ];
    if (shop.ph) lines.push("যোগাযোগ: " + shop.ph);
    return lines.join("\n");
  }
  /* শাখার রেকর্ড-সংখ্যা (ডিলিট সুরক্ষার জন্য) ও পক্ষ-সংখ্যা */
  var BRANCH_COUNT_KEYS = ["p", "s", "e", "t", "r", "a", "f", "n", "x", "quotations", "challans", "purchaseOrders", "stockCounts", "webOrders", "cheques", "payroll", "khata", "notes", "employees", "dsettle"];
  function branchRecordCount(D, branchId) {
    var total = 0, byKind = {};
    BRANCH_COUNT_KEYS.forEach(function (k) {
      var c = arr(D, k).filter(function (o) { return inBranchScope(branchOf(o), branchId); }).length;
      if (c) { byKind[k] = c; total += c; }
    });
    var tr = arr(D, "transfers").filter(function (o) { return o.from === branchId || o.to === branchId; }).length;
    if (tr) { byKind.transfers = tr; total += tr; }
    return { total: total, byKind: byKind };
  }
  function branchPartyCounts(D, branchId) {
    function distinct(list, kind) {
      var set = {};
      list.forEach(function (o) { if (o.who && inBranchScope(branchOf(o), branchId)) set[nk(o.who)] = 1; });
      arr(D, "khata").forEach(function (o) { if (o.k === kind && o.who && inBranchScope(branchOf(o), branchId)) set[nk(o.who)] = 1; });
      return Object.keys(set).length;
    }
    return { customers: distinct(arr(D, "s"), "s"), suppliers: distinct(arr(D, "p"), "p") };
  }
  function primaryBranchId(D) {
    var b = branchesOf(D).find(function (x) { return x.main; });
    return b ? b.id : MAIN_BRANCH;
  }

  /* ======================================================================
   * calc() — পুরনো হিসাব হুবহু + শাখাভিত্তিক ভাগ
   * opts: {from, to, branchId}
   *  - from/to শুধু rq/rv/cogs/gp-কে প্রভাবিত করে (পুরনো inR-এর মতো)।
   *  - avg সবসময় সর্বকালীন বৈশ্বিক (সব শাখা মিলিয়ে) — পুরনো আচরণ।
   *  - branchId দিলে rq/rv ওই শাখার বিক্রয়/রিটার্নে সীমিত; left/val
   *    শাখার স্টক (avg বৈশ্বিক)। branchId ছাড়া ফল পুরনো calc-এর সমান।
   * প্রতিটা পণ্যের এন্ট্রিতে byBranch: {branchId:{bq,sq,xq,left,inTransit}}
   * ==================================================================== */
  /* v1.0.16 (#15): পাঠানো পণ্যের পাওয়া পরিমাণ — পুরনো "received" চালানে
   * receivedItems না থাকলে পুরোটাই পাওয়া ধরা হয়। */
  function transferReceivedQty(tr, name) {
    if (!tr) return 0;
    if (Array.isArray(tr.receivedItems)) {
      return tr.receivedItems.filter(function (x) { return x.i === name; }).reduce(function (a, x) { return a + num(x.q); }, 0);
    }
    if (tr.status === "received" || !tr.status) {
      var it = (tr.items || []).find(function (x) { return x.i === name; });
      return it ? num(it.q) : 0;
    }
    return 0;
  }
  function transferRemaining(tr, name) {
    var list = (tr.items || []).map(function (x) {
      var got = transferReceivedQty(tr, x.i);
      return { i: x.i, sent: num(x.q), received: got, remaining: Math.max(0, num(x.q) - got) };
    });
    if (name !== undefined) {
      var hit = list.find(function (r) { return nk(r.i) === nk(name); });
      return hit ? hit.remaining : 0;
    }
    return list;
  }
  function transferState(tr) {
    if (!tr || tr.kind !== "product") return tr ? tr.status : "";
    var rem = transferRemaining(tr);
    var anyGot = rem.some(function (r) { return r.received > 0; });
    var allGot = rem.length && rem.every(function (r) { return r.remaining <= 0; });
    if (allGot) return "received";
    if (anyGot) return "partial";
    return tr.status || "in-transit";
  }
  /* v1.0.33: calc ক্যাশ — opts.cacheKey (ডাটা-ভার্সন) থাকলে একই
   * ভার্সনে একই scope-এর হিসাব আবার হয় না (সাজেশনে প্রতি অক্ষরে
   * পুরো calc চলত)। cacheKey ছাড়া আগের মতোই সরাসরি হিসাব —
   * টাকার difftest-এ ক্যাশের কোনো প্রভাব নেই। */
  var calcCache = typeof WeakMap !== "undefined" ? new WeakMap() : null;
  function calc(D, opts) {
    opts = opts || {};
    if (calcCache && D && typeof D === "object" && opts.cacheKey != null) {
      var scope = (opts.from || "") + "|" + (opts.to || "") + "|" +
        (Array.isArray(opts.branchId) ? opts.branchId.join(",") : (opts.branchId || ""));
      var entry = calcCache.get(D);
      if (entry && entry.key === opts.cacheKey && entry.map[scope]) return entry.map[scope];
      var fresh = calcInner(D, opts);
      if (!entry || entry.key !== opts.cacheKey) { entry = { key: opts.cacheKey, map: {} }; calcCache.set(D, entry); }
      entry.map[scope] = fresh;
      return fresh;
    }
    return calcInner(D, opts);
  }
  function calcInner(D, opts) {
    opts = opts || {};
    var from = opts.from || "", to = opts.to || "", branchId = opts.branchId || null;
    var m = {};
    function g(i) {
      if (!m[i]) m[i] = { bq: 0, bc: 0, sq: 0, rq: 0, rv: 0, xq: 0, avg: 0, left: 0, val: 0, cogs: 0, gp: 0, byBranch: {} };
      return m[i];
    }
    function gb(o, b) {
      if (!o.byBranch[b]) o.byBranch[b] = { bq: 0, sq: 0, xq: 0, trIn: 0, trOut: 0, left: 0, inTransit: 0 };
      return o.byBranch[b];
    }
    /* ক্রয়: খরচ ও ডিসকাউন্ট লাইন-মূল্যের অনুপাতে (পুরনো সূত্র হুবহু) */
    arr(D, "p").forEach(function (p) {
      var t = tv(p), c = tc(p), tq = (p.items || []).reduce(function (a, x) { return a + num(x.q); }, 0);
      (p.items || []).forEach(function (x) {
        var o = g(x.i); var rq = recvQtyOf(x); o.bq += rq;
        o.bc += lv(x) * (t ? 1 - dc(p) / t : 1) + (t ? c * lv(x) / t : (tq ? c * num(x.q) / tq : 0));
        gb(o, branchOf(p)).bq += rq;
      });
    });
    /* বিক্রয় */
    arr(D, "s").forEach(function (s) {
      var t = tv(s), f = t ? 1 - dc(s) / t : 1, inR = inRange(s.d, from, to), sb = branchOf(s);
      (s.items || []).forEach(function (x) {
        var o = g(x.i); o.sq += num(x.q); gb(o, sb).sq += num(x.q);
        if (inR && (!branchId || inBranchScope(sb, branchId))) { o.rq += num(x.q); o.rv += lv(x) * f; }
      });
    });
    /* রিটার্ন: বিক্রয়-রিটার্ন sq কমায়; ক্রয়-রিটার্ন bq/bc কমায় (v-তে খরচ নেই — quirk হুবহু) */
    arr(D, "r").forEach(function (r) {
      var inR = inRange(r.d, from, to), rb = branchOf(r);
      (r.items || []).forEach(function (x) {
        var o = g(x.i);
        if (r.k === "s") {
          o.sq -= num(x.q); gb(o, rb).sq -= num(x.q);
          if (inR && (!branchId || inBranchScope(rb, branchId))) { o.rq -= num(x.q); o.rv -= num(x.v); }
        } else {
          o.bq -= num(x.q); o.bc -= num(x.v); gb(o, rb).bq -= num(x.q);
        }
      });
    });
    /* স্টক সমন্বয়; v1.0.27: প্রাথমিক স্টক (a.open) স্টকে ঢোকে ক্রয়মূল্যে
     * (u) — গড় দামে মেশে, কিন্তু কোনো ক্রয় বিল/দেনা তৈরি হয় না। */
    arr(D, "a").forEach(function (a) {
      var o = g(a.i);
      if (a.open) { o.bq += num(a.q); o.bc += num(a.q) * num(a.u); gb(o, branchOf(a)).bq += num(a.q); }
      else { o.xq += num(a.q); gb(o, branchOf(a)).xq += num(a.q); }
    });
    /* শাখা-পাঠানো (পণ্য): বৈশ্বিক স্টক বদলায় না; পথে থাকা মাল আলাদা */
    arr(D, "transfers").forEach(function (tr) {
      if (tr.kind !== "product" || tr.status === "cancelled") return;
      /* v1.0.16 (#15): আংশিক পাওয়া — পাওয়া পরিমাণই গন্তব্যে ঢোকে,
       * বাকিটা পথে থাকে। */
      (tr.items || []).forEach(function (x) {
        var o = g(x.i);
        var rq = transferReceivedQty(tr, x.i);
        gb(o, tr.fromBranch || MAIN_BRANCH).trOut += num(x.q);
        if (rq > 0) gb(o, tr.toBranch || MAIN_BRANCH).trIn += rq;
        var rem = num(x.q) - rq;
        if (rem > 0) gb(o, tr.fromBranch || MAIN_BRANCH).inTransit += rem;
      });
    });
    Object.keys(m).forEach(function (name) {
      var o = m[name];
      o.avg = o.bq ? o.bc / o.bq : 0;
      Object.keys(o.byBranch).forEach(function (b) {
        var e = o.byBranch[b];
        e.left = e.bq - e.sq - e.xq - e.trOut + e.trIn;
      });
      var globalLeft = o.bq - o.sq - o.xq;
      if (branchId) {
        /* v1.0.12: scope array হলে অনুমোদিত শাখাগুলোর স্টক যোগ হয় */
        var scopeIds = Array.isArray(branchId) ? branchId : [branchId];
        o.left = 0; o.inTransit = 0;
        scopeIds.forEach(function (bid) {
          var be = o.byBranch[bid] || { left: 0, inTransit: 0 };
          o.left += be.left; o.inTransit += be.inTransit || 0;
        });
      } else {
        o.left = globalLeft;
        o.inTransit = Object.keys(o.byBranch).reduce(function (a, b) { return a + (o.byBranch[b].inTransit || 0); }, 0);
      }
      o.globalLeft = globalLeft;
      o.val = o.left * o.avg;
      o.cogs = o.rq * o.avg;
      o.gp = o.rv - o.cogs;
    });
    return m;
  }
  function saleCogs(s, m) { return (s.items || []).reduce(function (a, x) { return a + num(x.q) * (m[x.i] ? m[x.i].avg : 0); }, 0); }
  function avgCost(D, product) { var m = calc(D); return m[product] ? m[product].avg : 0; }
  /* calc-এর কী থেকে পণ্য খোঁজা: হুবহু নাম না মিললে nk-মিল (স্পেস/কেস উপেক্ষা) —
   * পুরনো ডাটায় পণ্য-তালিকার নাম ও ইনভয়েজের নামে সামান্য ফারাক থাকলেও স্টক মেলে।
   * হিসাবের সূত্র বদলায় না, শুধু খোঁজার পথ। */
  function calcEntry(m, product) {
    if (!m || !product) return null;
    if (m[product]) return m[product];
    var key = nk(product), found = null;
    Object.keys(m).forEach(function (n) { if (!found && nk(n) === key) found = m[n]; });
    return found;
  }
  function stockOf(D, product, branchId, cacheKey) {
    var m = calc(D, { branchId: branchId || null, cacheKey: cacheKey });
    var e = calcEntry(m, product);
    return e ? e.left : 0;
  }
  function stockValTotal(D, branchId) {
    var m = calc(D, branchId ? { branchId: branchId } : {});
    return Object.keys(m).reduce(function (a, n) { return a + m[n].val; }, 0);
  }
  function inTransitOf(D, product) {
    var m = calc(D);
    if (product) return m[product] ? m[product].inTransit : 0;
    return Object.keys(m).reduce(function (a, n) { return a + (m[n].inTransit || 0); }, 0);
  }
  /* ইনভয়েজ-লাভ (রিটার্ন বাদে) — পুরনো invH/তালিকার সূত্র */
  function invoiceProfit(D, o, m) {
    m = m || calc(D);
    return st(o) + dlv(o) - retV(D, o) - (saleCogs(o, m) - retCg(D, o, m)) - tc(o);
  }
  /* বিক্রয় ইনভয়েজভিত্তিক আয়-ব্যয় (রিটার্ন বাদ নয়) — পুরনো salerep */
  /* v1.0.10: বিক্রয় ইনভয়েজে ডেলিভারির ধরন (বাধ্যতামূলক)।
   * অপশন সেটিংসে থাকে (মালিক যোগ/এডিট/মুছতে পারে); ইনভয়েজে id-এর
   * পাশাপাশি লেবেলের স্ন্যাপশট থাকে, তাই অপশন মুছলেও পুরনো ইনভয়েজে
   * নাম থেকে যায়। হিসাবের সূত্রে কোনো প্রভাব নেই (তথ্য-ক্ষেত্র মাত্র)। */
  var DEFAULT_DELIVERY_OPTIONS = [
    { id: "dman", label: "ডেলিভারি ম্যান", needsName: true, cod: true },
    { id: "sundarban", label: "সুন্দরবন কুরিয়ার", needsName: false, cod: true },
    { id: "steadfast", label: "স্টেডফাস্ট", needsName: false, cod: true },
    { id: "shop", label: "শপ সেল", needsName: false, cod: false }
  ];
  function deliveryOptionsOf(D) {
    var raw = settingsOf(D).deliveryOptions;
    if (!Array.isArray(raw) || !raw.length) return clone(DEFAULT_DELIVERY_OPTIONS);
    var out = [], seen = {};
    raw.forEach(function (o) {
      if (!o) return;
      var label = nm(o.label || "");
      if (!label) return;
      var id = String(o.id || "").trim() || ("d" + (out.length + 1));
      if (seen[id]) id = id + "-" + (out.length + 1);
      seen[id] = 1;
      /* cod: টাকা কুরিয়ার/ডেলিভারি ম্যানের কাছে আটকে থাকবে কিনা (ডেলিভারি
       * হিসাবের আওতায় আসবে)। শপ সেল ছাড়া বাকি সব ডিফল্টে cod। */
      var cod = o.cod !== undefined ? !!o.cod : !(id === "shop" || nk(label) === "শপসেল");
      out.push({ id: id, label: label, needsName: !!o.needsName, cod: cod });
    });
    return out.length ? out : clone(DEFAULT_DELIVERY_OPTIONS);
  }
  function deliveryOptionById(D, id) {
    var opts = deliveryOptionsOf(D);
    for (var i = 0; i < opts.length; i++) if (opts[i].id === String(id || "")) return opts[i];
    return null;
  }
  /* ইনভয়েজ/ইনপুট থেকে ডেলিভারির ধরন মেলানো: id → অপশন; না পেলে
   * স্ন্যাপশট লেবেল (মুছে ফেলা অপশনের পুরনো ইনভয়েজ) গ্রহণযোগ্য। */
  function resolveDelivery(D, src) {
    src = src || {};
    var opt = deliveryOptionById(D, src.deliveryMethod);
    if (opt) return { id: opt.id, label: opt.label, needsName: opt.needsName, cod: opt.cod, man: nm(src.deliveryMan || "") };
    if (src.deliveryMethod) {
      var byLabel = deliveryOptionsOf(D).find(function (o) { return nk(o.label) === nk(src.deliveryMethod); });
      if (byLabel) return { id: byLabel.id, label: byLabel.label, needsName: byLabel.needsName, cod: byLabel.cod, man: nm(src.deliveryMan || "") };
    }
    var label = nm(src.deliveryMethodLabel || "");
    if (label) return { id: String(src.deliveryMethod || ""), label: label, needsName: !!src.deliveryNeedsName, cod: src.deliveryCod !== undefined ? !!src.deliveryCod : !(String(src.deliveryMethod || "") === "shop" || nk(label) === "শপসেল"), man: nm(src.deliveryMan || "") };
    return null;
  }
  function deliveryLabelOf(D, sale) {
    var r = resolveDelivery(D, sale || {});
    return r ? r.label : "—";
  }
  function deliveryTextOf(D, sale) {
    var r = resolveDelivery(D, sale || {});
    if (!r) return "—";
    return r.label + (r.man ? " (" + r.man + ")" : "");
  }
  function applyDeliveryToSale(D, so, input) {
    var r = resolveDelivery(D, input || {});
    if (!r) { delete so.deliveryMethod; delete so.deliveryMethodLabel; delete so.deliveryMan; delete so.deliveryNeedsName; delete so.deliveryCod; return null; }
    so.deliveryMethod = r.id;
    so.deliveryMethodLabel = r.label;
    if (r.needsName) so.deliveryNeedsName = true; else delete so.deliveryNeedsName;
    if (r.cod) so.deliveryCod = true; else delete so.deliveryCod;
    if (r.man) so.deliveryMan = r.man; else delete so.deliveryMan;
    return r;
  }
  /* ======================================================================
   * ডেলিভারি হিসাব (v1.0.10, মালিকের চূড়ান্ত নিয়ম 2026-12-08 14:23):
   * ক্রেতার বকেয়া ক্রেতার কাছেই থাকে (স্বাভাবিক বকেয়া হিসাব অপরিবর্তিত)।
   * কুরিয়ার/ডেলিভারি ম্যানের হিসাব একই বকেয়ারই ট্র্যাকিং দৃশ্য — আলাদা
   * পাওনা হিসেবে যোগ হয় না, তাই কোথাও দ্বিগুণ গণনা নেই। কুরিয়ার থেকে
   * টাকা পেলে ("টাকা পেলাম", বিল ধরে ধরে) সেটা ওই বিলের প্রাপ্তি
   * (rk "s" লেনদেন) হিসেবে বসে: ক্রেতার বকেয়া কমে/মেলে, ক্যাশ বাড়ে।
   * প্রাপ্তির রেকর্ড D.dsettle-এ থাকে (ইতিহাস/মেলানো বিলের জন্য)।
   * ==================================================================== */
  function deliveryAccountOf(D, sale) {
    var r = resolveDelivery(D, sale || {});
    if (!r || !r.cod) return null;
    if (r.man) return { key: "man:" + nk(r.man), label: r.man, methodId: r.id, methodLabel: r.label, man: r.man, subtitle: r.label };
    return { key: "method:" + (r.id || nk(r.label)), label: r.label, methodId: r.id, methodLabel: r.label, man: "", subtitle: "কুরিয়ার" };
  }
  function deliverySettlementsOf(D, saleId) {
    return arr(D, "dsettle").filter(function (x) { return x.saleId === saleId; })
      .slice().sort(function (a, b) { return String(a.d).localeCompare(String(b.d)) || String(a.id).localeCompare(String(b.id)); });
  }
  function deliveryBillState(D, sale) {
    var account = deliveryAccountOf(D, sale);
    var due = dueOfInvoice(D, "s", sale);
    var settlements = deliverySettlementsOf(D, sale.id);
    var settled = settlements.reduce(function (a, x) { return a + num(x.amount); }, 0);
    var outstanding = account ? Math.max(due, 0) : 0;
    return {
      saleId: sale.id, account: account,
      total: st(sale) + dlv(sale) - retV(D, sale),
      paid: paidOf(D, sale, "s"), courierSettled: settled, settlements: settlements,
      due: due, outstanding: outstanding, refundDue: due < -EPS.due ? -due : 0,
      status: !account ? "none" : (due > EPS.due ? "pending" : (settled > EPS.due ? "settled" : "paid"))
    };
  }
  function deliveryAccounts(D, opts) {
    opts = opts || {};
    var branchId = opts.branchId || null;
    function bf(o) { return !branchId || inBranchScope(branchOf(o), branchId); }
    var map = {}, seenSettlement = {};
    function ensure(acct) {
      if (!acct || !acct.key) return null;
      if (!map[acct.key]) map[acct.key] = { key: acct.key, label: acct.label, methodId: acct.methodId || "", methodLabel: acct.methodLabel || acct.label, man: acct.man || "", subtitle: acct.subtitle || "", pendingAmount: 0, pendingCount: 0, settledAmount: 0, pending: [], settledBills: [], settlements: [] };
      return map[acct.key];
    }
    arr(D, "s").filter(bf).forEach(function (sale) {
      var stt = deliveryBillState(D, sale);
      if (!stt.account) return;
      if (stt.outstanding <= EPS.due && stt.courierSettled <= EPS.due) return;
      var acct = ensure(stt.account);
      if (stt.outstanding > EPS.due) {
        acct.pending.push({
          saleId: sale.id, id: sale.id, no: sale.no, d: sale.d, who: sale.who || "", ph: sale.ph || "",
          total: stt.total, paid: stt.paid, courierSettled: stt.courierSettled,
          outstanding: stt.outstanding, due: stt.due, deliveryText: deliveryTextOf(D, sale),
          accountKey: acct.key, branchId: branchOf(sale), settlements: stt.settlements
        });
      }
    });
    /* প্রাপ্তির ইতিহাস: বিলের ধরন পরে বদলালেও যে কুরিয়ার থেকে টাকা
     * এসেছে তার হিসাবেই ইতিহাস থাকে (স্ন্যাপশট)। */
    arr(D, "dsettle").filter(bf).forEach(function (x) {
      if (seenSettlement[x.id]) return;
      seenSettlement[x.id] = 1;
      var acct = ensure({ key: x.accountKey || ("method:" + (x.methodId || nk(x.methodLabel || ""))), label: x.accountLabel || x.man || x.methodLabel || "—", methodId: x.methodId || "", methodLabel: x.methodLabel || "", man: x.man || "", subtitle: x.man ? (x.methodLabel || "") : "কুরিয়ার" });
      if (acct) acct.settlements.push(x);
    });
    var accounts = Object.keys(map).map(function (k) { return map[k]; });
    accounts.forEach(function (acct) {
      acct.pending.sort(function (a, b) { return String(a.d).localeCompare(String(b.d)) || String(a.no).localeCompare(String(b.no)); });
      acct.pendingAmount = acct.pending.reduce(function (a, b) { return a + b.outstanding; }, 0);
      acct.pendingCount = acct.pending.length;
      acct.settlements.sort(function (a, b) { return String(b.d).localeCompare(String(a.d)) || String(b.id).localeCompare(String(a.id)); });
      acct.settledAmount = acct.settlements.reduce(function (a, x) { return a + num(x.amount); }, 0);
      /* মেলানো বিল: প্রাপ্তি আছে এবং বিলের বকেয়া আর নেই (আংশিক প্রাপ্তির
       * বিল pending-এই থাকে, বাকিসহ)। */
      var bySale = {};
      acct.settlements.forEach(function (x) { (bySale[x.saleId] = bySale[x.saleId] || []).push(x); });
      var settleIdx = {};
      arr(D, "dsettle").forEach(function (x, i) { settleIdx[x.id] = i; });
      acct.settledBills = Object.keys(bySale).map(function (saleId) {
        var list = bySale[saleId].slice().sort(function (a, b) { return String(a.d).localeCompare(String(b.d)) || ((settleIdx[a.id] || 0) - (settleIdx[b.id] || 0)); });
        var sale = arr(D, "s").find(function (s) { return s.id === saleId; }) || null;
        var due = sale ? dueOfInvoice(D, "s", sale) : 0;
        if (due > EPS.due) return null;
        var last = list[list.length - 1];
        return {
          saleId: saleId, id: saleId, no: sale ? sale.no : (last.no || ""), d: sale ? sale.d : (last.saleDate || ""),
          who: sale ? (sale.who || "") : (last.who || ""), ph: sale ? (sale.ph || "") : "",
          total: sale ? st(sale) + dlv(sale) - retV(D, sale) : 0,
          settledAmount: list.reduce(function (a, x) { return a + num(x.amount); }, 0),
          totalCourierSettled: deliverySettlementsOf(D, saleId).reduce(function (a, x) { return a + num(x.amount); }, 0),
          due: due, refundDue: due < -EPS.due ? -due : 0,
          lastDate: last.d, lastMedium: last.medium || "", settlements: list, accountKey: acct.key
        };
      }).filter(Boolean).sort(function (a, b) { return String(b.lastDate).localeCompare(String(a.lastDate)) || String(b.no).localeCompare(String(a.no)); });
    });
    accounts = accounts.filter(function (a) { return a.pendingCount > 0 || a.settlements.length > 0; });
    accounts.sort(function (a, b) { return b.pendingAmount - a.pendingAmount || String(a.label).localeCompare(String(b.label), "bn"); });
    return {
      accounts: accounts,
      totalStuck: accounts.reduce(function (a, x) { return a + x.pendingAmount; }, 0),
      totalPendingCount: accounts.reduce(function (a, x) { return a + x.pendingCount; }, 0),
      totalSettled: accounts.reduce(function (a, x) { return a + x.settledAmount; }, 0)
    };
  }
  function deliveryAccountDetail(D, key, opts) {
    var all = deliveryAccounts(D, opts);
    return all.accounts.find(function (a) { return a.key === key; }) || null;
  }
  function deliveryStuckTotal(D, opts) {
    opts = opts || {};
    var branchId = opts.branchId || null;
    return arr(D, "s").filter(function (s) { return !branchId || inBranchScope(branchOf(s), branchId); })
      .reduce(function (a, s) { var stt = deliveryBillState(D, s); return a + stt.outstanding; }, 0);
  }
  /* বিল ধরে প্রাপ্তি: কুরিয়ার/ডেলিভারি ম্যান থেকে পাওয়া টাকা ওই বিলের
   * প্রাপ্তি হিসেবে বসে (ক্রেতার বকেয়া কমে, ক্যাশ বাড়ে)। */
  function buildDeliverySettlement(D, input) {
    input = input || {};
    var sale = arr(D, "s").find(function (s) { return s.id === (input.saleId || input.id); }) || null;
    if (!sale) return { ok: false, error: "বিল পাওয়া যায়নি।" };
    var account = deliveryAccountOf(D, sale);
    if (!account) return { ok: false, error: "এই বিল কুরিয়ার হিসাবের আওতায় নেই (শপ সেল বা ডেলিভারির ধরন নেই)।" };
    var d = input.d || todayStr();
    if (!isDateStr(d)) return { ok: false, error: "তারিখ সঠিক নয়।" };
    var amount = round2(num(input.amount));
    if (!(amount > 0)) return { ok: false, error: "টাকার অঙ্ক দিন।" };
    var due = dueOfInvoice(D, "s", sale);
    if (due <= EPS.due) return { ok: false, error: "এই বিলে বকেয়া নেই — টাকা পাওয়ার এন্ট্রি লাগবে না।" };
    if (amount > due + EPS.due) return { ok: false, error: "বিলের বকেয়ার (" + fmtMoney(due, settingsOf(D)) + ") বেশি টাকা নেওয়া যাবে না।" };
    var sid = input.id || uid();
    var settlement = {
      id: sid, saleId: sale.id, no: sale.no, who: sale.who || "", saleDate: sale.d,
      d: d, amount: amount, medium: mediumKey(D, input.medium || "নগদ"),
      accountKey: account.key, accountLabel: account.label, methodId: account.methodId, methodLabel: account.methodLabel, man: account.man,
      note: nm(input.note || ""), branchId: branchOf(sale), txId: "dst_" + sid
    };
    var tx = buildTx("in", settlement.medium, amount, d, "s", sale.id,
      sale.no + " — কুরিয়ার থেকে প্রাপ্তি (" + account.label + ")",
      { id: settlement.txId, branchId: settlement.branchId, dsettle: sid, viaDelivery: true, deliveryAccount: account.key, deliveryLabel: account.label, deliveryMan: account.man });
    return { ok: true, settlement: settlement, tx: tx, dueBefore: due, dueAfter: round2(due - amount) };
  }
  /* একসাথে প্রাপ্তি: পুরনো বিল আগে মেলে (বিল ধরে ধরে ভাগ হয়)। */
  function planDeliveryLumpSettlement(D, accountKey, input) {
    input = input || {};
    var acct = deliveryAccountDetail(D, accountKey, { branchId: input.branchId || null });
    if (!acct) return { ok: false, error: "ডেলিভারি হিসাব পাওয়া যায়নি।" };
    var amount = round2(num(input.amount));
    if (!(amount > 0)) return { ok: false, error: "টাকার অঙ্ক দিন।" };
    if (amount > acct.pendingAmount + EPS.due) return { ok: false, error: "আটকে থাকা মোটের (" + fmtMoney(acct.pendingAmount, settingsOf(D)) + ") বেশি টাকা নেওয়া যাবে না।" };
    var remaining = amount, settlements = [], txs = [], allocations = [];
    for (var i = 0; i < acct.pending.length && remaining > EPS.due; i++) {
      var bill = acct.pending[i];
      var amt = round2(Math.min(bill.outstanding, remaining));
      if (!(amt > 0)) continue;
      var built = buildDeliverySettlement(D, { saleId: bill.saleId, amount: amt, d: input.d, medium: input.medium, note: input.note });
      if (!built.ok) return built;
      settlements.push(built.settlement); txs.push(built.tx);
      allocations.push({ saleId: bill.saleId, no: bill.no, amount: amt });
      remaining = round2(remaining - amt);
    }
    if (!settlements.length) return { ok: false, error: "মেলানোর মতো বিল নেই।" };
    return { ok: true, settlements: settlements, txs: txs, allocations: allocations, total: amount };
  }
  function saleReport(D, from, to, opts) {
    opts = opts || {};
    var m = calc(D, { from: from, to: to, branchId: opts.branchId });
    var sales = arr(D, "s").filter(function (s) { return inRange(s.d, from, to) && inBranchScope(branchOf(s), opts.branchId); });
    /* v1.0.10: ডেলিভারির ধরন অনুযায়ী ছাঁকনি ("__none" = ধরন ছাড়া পুরনো) */
    if (opts.deliveryMethod) {
      sales = sales.filter(function (s) {
        var r = resolveDelivery(D, s);
        if (opts.deliveryMethod === "__none") return !r;
        return r && (r.id === opts.deliveryMethod || nk(r.label) === nk(opts.deliveryMethod));
      });
    }
    var rows = sales.slice().sort(function (a, b) { return b.d.localeCompare(a.d); }).map(function (s) {
      /* v1.0.17 (#5): income/cost 2dp-পরিষ্কার; cogs গড়-খরচভিত্তিক
       * আসল ভগ্নাংশসহ থাকে (difftest-চুক্তি) — পর্দায় মোট স্ক্রিনে মেলে। */
      var a = st(s), cg = saleCogs(s, m), c = tc(s);
      var r = resolveDelivery(D, s);
      var dst = deliveryBillState(D, s);
      return { id: s.id, no: s.no, d: s.d, who: s.who || "", branchId: branchOf(s), income: a, dlv: dlv(s), cogs: cg, cost: c, totalCost: cg + c, profit: a - cg - c, deliveryMethod: r ? r.id : "", deliveryLabel: r ? r.label : "—", deliveryMan: r ? r.man : "", deliveryText: deliveryTextOf(D, s), deliveryCod: r ? !!r.cod : false, deliveryAccountKey: dst.account ? dst.account.key : "", deliveryAccountLabel: dst.account ? dst.account.label : "", courierSettled: round2(dst.courierSettled), stuck: round2(dst.outstanding) };
    });
    /* v1.0.10: ডেলিভারি অনুযায়ী মোট (কুরিয়ার/ডেলিভারি ম্যানভিত্তিক):
     * সংখ্যা, মোট বিক্রি, ডেলিভারি চার্জ, লাভ, আটকে থাকা ও প্রাপ্ত টাকা। */
    var byMap = {};
    rows.forEach(function (r) {
      var key = r.deliveryAccountLabel || r.deliveryLabel;
      if (!byMap[key]) byMap[key] = { id: r.deliveryAccountKey || r.deliveryMethod, label: key, count: 0, amount: 0, dlv: 0, profit: 0, stuck: 0, settled: 0 };
      byMap[key].count++;
      byMap[key].amount += r.income + r.dlv;
      byMap[key].dlv += r.dlv;
      byMap[key].profit += r.profit;
      byMap[key].stuck += r.stuck || 0;
      byMap[key].settled += r.courierSettled || 0;
    });
    var optOrder = deliveryOptionsOf(D).map(function (o) { return o.label; });
    var byDelivery = Object.keys(byMap).map(function (k) { return byMap[k]; }).sort(function (a, b) {
      var ia = optOrder.indexOf(a.label), ib = optOrder.indexOf(b.label);
      if (ia < 0) ia = 999; if (ib < 0) ib = 999;
      return ia - ib || String(a.label).localeCompare(String(b.label), "bn");
    });
    byDelivery.forEach(function (g) { g.amount = round2(g.amount); g.dlv = round2(g.dlv); g.profit = round2(g.profit); g.stuck = round2(g.stuck); g.settled = round2(g.settled); });
    return {
      rows: rows,
      byDelivery: byDelivery,
      rev: round2(rows.reduce(function (a, r) { return a + r.income; }, 0)),
      cogs: rows.reduce(function (a, r) { return a + r.cogs; }, 0),
      sc: round2(rows.reduce(function (a, r) { return a + r.cost; }, 0)),
      profit: rows.reduce(function (a, r) { return a + r.profit; }, 0)
    };
  }
  /* ক্রয় ইনভয়েজভিত্তিক রিপোর্ট (বিক্রয় রিপোর্ট থেকে আলাদা) — পুরনো সূত্রই:
   * পণ্য st, খরচ tc, মোট st+tc, পরিশোধিত paidOf, বকেয়া dueOfInvoice। */
  function purchaseReport(D, from, to, opts) {
    opts = opts || {};
    var purs = arr(D, "p").filter(function (p) { return inRange(p.d, from, to) && inBranchScope(branchOf(p), opts.branchId); });
    var rows = purs.slice().sort(function (a, b) { return String(b.d).localeCompare(String(a.d)) || String(b.no).localeCompare(String(a.no)); }).map(function (p) {
      var items = st(p), costs = tc(p), ret = retV(D, p);
      return {
        id: p.id, no: p.no, d: p.d, who: p.who || "", ph: p.ph || "", branchId: branchOf(p),
        items: items, costs: costs, total: round2(items + costs), returns: ret,
        paid: paidOf(D, p, "p"), due: dueOfInvoice(D, "p", p)
      };
    });
    var rets2 = arr(D, "r").filter(function (r) { return r.k === "p" && inRange(r.d, from, to) && inBranchScope(branchOf(r), opts.branchId); })
      .slice().sort(function (a, b) { return String(b.d).localeCompare(String(a.d)) || String(b.no).localeCompare(String(a.no)); })
      .map(function (r) { return { id: r.id, no: r.no, d: r.d, who: r.who || "", ref: r.ref || "", refno: r.refno || "", value: round2((r.items || []).reduce(function (a, x) { return a + num(x.v); }, 0)) }; });
    return {
      rows: rows, returns: rets2,
      count: rows.length,
      items: round2(rows.reduce(function (a, r) { return a + r.items; }, 0)),
      costs: round2(rows.reduce(function (a, r) { return a + r.costs; }, 0)),
      total: round2(rows.reduce(function (a, r) { return a + r.total; }, 0)),
      returnsTotal: round2(rets2.reduce(function (a, r) { return a + r.value; }, 0)),
      paid: round2(rows.reduce(function (a, r) { return a + r.paid; }, 0)),
      due: round2(rows.reduce(function (a, r) { return a + r.due; }, 0))
    };
  }
  function productProfit(D, from, to, opts) {
    opts = opts || {};
    var m = calc(D, { from: from, to: to, branchId: opts.branchId });
    var rows = Object.keys(m).sort().filter(function (n) { return m[n].rq > 0; }).map(function (n) {
      var o = m[n], pr = prod(D, n);
      /* v1.0.17 (#5): গড়-খরচভিত্তিক rv/cogs/gp আসল ভগ্নাংশসহ (difftest-চুক্তি) */
      var gp = o.rv - o.cogs;
      return { name: n, unit: pr ? (pr.unit || "") : "", rq: o.rq, rv: o.rv, cogs: o.cogs, gp: gp, avg: o.avg, left: o.left, val: o.val, margin: o.rv ? gp / o.rv * 100 : 0 };
    });
    return rows;
  }
  function topProducts(D, from, to, opts) {
    opts = opts || {};
    var rows = productProfit(D, from, to, opts);
    var by = opts.by === "gp" ? "gp" : (opts.by === "rv" ? "rv" : "rq");
    rows.sort(function (a, b) { return b[by] - a[by]; });
    return opts.limit ? rows.slice(0, opts.limit) : rows;
  }

  /* ======================================================================
   * স্থায়ী সম্পদ ও অবচয় (লাইন 1112–1124 হুবহু)
   * দৈনিক সরলরৈখিক, দুই প্রান্তসহ দিন, আয়ু round(বছর×365)
   * ==================================================================== */
  function aLife(a) { return Math.max(1, Math.round(num(a.life) * 365)); }
  function aDay(a) { return (num(a.cost) - (num(a.salv) || 0)) / aLife(a); }
  function aDep(a, f, t) {
    var s = dn(a.d), last = s + aLife(a) - 1, e0 = a.st !== "on" && a.ed ? dn(a.ed) : Infinity;
    var lo = Math.max(dn(f), s), hi = Math.min(dn(t), e0, last);
    return hi >= lo ? (hi - lo + 1) * aDay(a) : 0;
  }
  function aAcc(a, t) { return aDep(a, a.d, t); }
  function aBookAt(a, t) { return num(a.cost) - aAcc(a, t); }
  function dispGL(a) { return (a.st === "sold" ? num(a.sp) || 0 : 0) - aBookAt(a, a.ed); }
  function depRange(D, f, t, branchId) {
    return arr(D, "x").filter(function (a) { return !branchId || inBranchScope(branchOf(a), branchId); })
      .reduce(function (s, a) { return s + aDep(a, f, t); }, 0);
  }
  function dispRange(D, f, t, branchId) {
    return arr(D, "x").filter(function (a) { return a.st !== "on" && a.ed && a.ed >= f && a.ed <= t && (!branchId || inBranchScope(branchOf(a), branchId)); })
      .reduce(function (s, a) { return s + dispGL(a); }, 0);
  }
  /* H.depreciation(asset, date): date পর্যন্ত অবচয়ের পূর্ণ ছবি */
  function depreciation(asset, date) {
    date = date || todayStr();
    var acc = aAcc(asset, date), book = num(asset.cost) - acc, perDay = aDay(asset);
    var out = {
      lifeDays: aLife(asset), perDay: perDay, perWeek: perDay * 7, perMonth: perDay * 365 / 12,
      accumulated: acc, book: book, cost: num(asset.cost), salv: num(asset.salv) || 0,
      fullyDepreciated: book <= (num(asset.salv) || 0) + EPS.money,
      gainLoss: asset.st !== "on" && asset.ed ? dispGL(asset) : 0
    };
    return out;
  }
  function assetSummary(D, date, branchId) {
    date = date || todayStr();
    var list = arr(D, "x").filter(function (a) { return !branchId || inBranchScope(branchOf(a), branchId); });
    var on = list.filter(function (a) { return a.st === "on"; });
    return {
      cost: on.reduce(function (s, a) { return s + num(a.cost); }, 0),
      accumulated: on.reduce(function (s, a) { return s + aAcc(a, date); }, 0),
      book: on.reduce(function (s, a) { return s + num(a.cost) - aAcc(a, date); }, 0),
      perDay: on.reduce(function (s, a) { return s + (aDep(a, date, date) > 0 ? aDay(a) : 0); }, 0),
      assets: list.map(function (a) {
        var asof = a.st === "on" ? date : a.ed, dep = depreciation(a, asof);
        return { id: a.id, n: a.n, d: a.d, cost: num(a.cost), life: num(a.life), salv: num(a.salv) || 0, st: a.st, ed: a.ed || "", sp: num(a.sp) || 0, accumulated: dep.accumulated, book: a.st === "on" ? dep.book : 0, perDay: a.st === "on" && aDep(a, date, date) > 0 ? dep.perDay : 0, perWeek: dep.perWeek, perMonth: dep.perMonth, fullyDepreciated: dep.fullyDepreciated, gainLoss: dep.gainLoss, branchId: branchOf(a) };
      })
    };
  }

  /* ======================================================================
   * লাভ-ক্ষতি (পুরনো render() হুবহু)
   * dep আজ পর্যন্ত ক্যাপ; dg (সম্পদ বিক্রি) ক্যাপহীন — পুরনো আচরণ।
   * dlv (নতুন ডেলিভারি চার্জ আয়) আলাদা লাইনে যোগ হয়; পুরনো ডাটায় 0।
   * ==================================================================== */
  function profitLoss(D, from, to, opts) {
    opts = opts || {};
    from = from || ""; to = to || "";
    var today = opts.today || todayStr(), branchId = opts.branchId || null;
    var m = calc(D, { from: from, to: to, branchId: branchId, cacheKey: opts.cacheKey });
    var names = Object.keys(m);
    var bf = function (o) { return !branchId || inBranchScope(branchOf(o), branchId); };
    var sales = arr(D, "s").filter(function (s) { return inRange(s.d, from, to) && bf(s); });
    var purs = arr(D, "p").filter(function (p) { return inRange(p.d, from, to) && bf(p); });
    var ex = arr(D, "e").filter(function (e) { return inRange(e.d, from, to) && expInScope(e, branchId); });
    var sdc = sales.reduce(function (a, s) { return a + tdc(s); }, 0);
    var rev = sales.reduce(function (a, s) { return a + st(s); }, 0);
    var dlvIncome = sales.reduce(function (a, s) { return a + dlv(s); }, 0);
    var revN = names.reduce(function (a, n) { return a + m[n].rv; }, 0);
    var cogsN = names.reduce(function (a, n) { return a + m[n].cogs; }, 0);
    function rsum(k) { return arr(D, "r").filter(function (r) { return r.k === k && inRange(r.d, from, to) && bf(r); }).reduce(function (a, r) { return a + (r.items || []).reduce(function (b, x) { return b + num(x.v); }, 0); }, 0); }
    var srv = rsum("s"), prv = rsum("p");
    var loss = arr(D, "a").filter(function (a) { return !a.open && inRange(a.d, from, to) && bf(a); }).reduce(function (s, a) { return s + num(a.q) * (m[a.i] ? m[a.i].avg : 0); }, 0);
    var rf = from || "1900-01-01", rt = to && to < today ? to : today;
    var dep = depRange(D, rf, rt, branchId), dg = dispRange(D, rf, to || "2999-12-31", branchId);
    var gp = revN - cogsN;
    var sc = sales.reduce(function (a, s) { return a + tc(s); }, 0);
    var exTot = ex.reduce(function (a, e) { return a + num(e.a); }, 0);
    /* v1.0.16 (#8): সাধারণ খরচ আলাদা লাইনে — শাখা-দৃশ্যে exTot-এ নেই,
     * মিলিত দৃশ্যে exTot-এর ভেতরেই আছে (মোট বদলায় না)। */
    var commonExTot = arr(D, "e").filter(function (e) { return inRange(e.d, from, to) && isCommonExpense(e); })
      .reduce(function (a, e) { return a + num(e.a); }, 0);
    var byCat = {}; ex.forEach(function (e) { byCat[e.c] = (byCat[e.c] || 0) + num(e.a); });
    var net = gp + dlvIncome - loss - sc - exTot - dep + dg;
    var pItems = purs.reduce(function (a, p) { return a + st(p); }, 0) - prv;
    var pCosts = purs.reduce(function (a, p) { return a + tc(p); }, 0);
    var stockVal = names.reduce(function (a, n) { return a + m[n].val; }, 0);
    var sr = saleReport(D, from, to, { branchId: branchId });
    /* v1.0.17 (#5): বিল/খরচ থেকে আসা মোটগুলো 2dp (সারির যোগফলের সঙ্গে মেলে);
     * গড়-দাম/অবচয়ভিত্তিক মোট (cogsN/loss/dep/stockVal/net) পূর্ণ নির্ভুলতায়
     * থাকে — পুরনো অ্যাপের সূত্রের সঙ্গে হুবহু মিল (difftest) রক্ষায়। */
    Object.keys(byCat).forEach(function (k) { byCat[k] = round2(byCat[k]); });
    return {
      from: from, to: to, branchId: branchId,
      rev: round2(rev), sdc: round2(sdc), revN: revN, cogsN: cogsN, srv: round2(srv), prv: round2(prv),
      gp: gp, dlvIncome: round2(dlvIncome), loss: loss, sc: round2(sc), exTot: round2(exTot), commonExTot: round2(commonExTot), byCat: byCat,
      dep: dep, dg: dg, net: net,
      pItems: round2(pItems), pCosts: round2(pCosts), purchasesTotal: round2(pItems + pCosts), stockVal: stockVal,
      saleRep: sr, products: productProfit(D, from, to, { branchId: branchId }),
      purchases: purs.slice().sort(function (a, b) { return b.d.localeCompare(a.d); }).map(function (p) {
        return { id: p.id, no: p.no, d: p.d, who: p.who || "", items: st(p), costs: tc(p), total: round2(st(p) + tc(p)) };
      }),
      returns: arr(D, "r").filter(function (r) { return inRange(r.d, from, to) && bf(r); })
        .slice().sort(function (a, b) { return b.d.localeCompare(a.d) || String(b.no).localeCompare(String(a.no)); })
        .map(function (r) { return { id: r.id, no: r.no, d: r.d, k: r.k, refno: r.refno, who: r.who || "", value: round2((r.items || []).reduce(function (a, x) { return a + num(x.v); }, 0)) }; })
    };
  }
  /* মাসভিত্তিক তুলনা — পুরনো renderMore-এর monthly হুবহু */
  function monthlyComparison(D, from, to, opts) {
    opts = opts || {};
    var today = opts.today || todayStr(), branchId = opts.branchId || null;
    var m = calc(D, { branchId: branchId }), bf = function (o) { return !branchId || inBranchScope(branchOf(o), branchId); };
    var mm = {};
    function gm(d) { var k = monthOf(d); if (!mm[k]) mm[k] = { month: k, rev: 0, cg: 0, loss: 0, sc: 0, ex: 0, dep: 0, dg: 0, dlv: 0 }; return mm[k]; }
    arr(D, "s").filter(bf).forEach(function (s) { var e = gm(s.d); e.rev += st(s); e.cg += saleCogs(s, m); e.sc += tc(s); e.dlv += dlv(s); });
    arr(D, "r").filter(function (r) { return r.k === "s" && bf(r); }).forEach(function (r) {
      var e = gm(r.d);
      e.rev -= (r.items || []).reduce(function (x, y) { return x + num(y.v); }, 0);
      e.cg -= (r.items || []).reduce(function (x, y) { return x + num(y.q) * (m[y.i] ? m[y.i].avg : 0); }, 0);
    });
    arr(D, "a").filter(bf).forEach(function (x) { if (!x.open) gm(x.d).loss += num(x.q) * (m[x.i] ? m[x.i].avg : 0); });
    arr(D, "e").filter(bf).forEach(function (x) { gm(x.d).ex += num(x.a); });
    arr(D, "x").filter(bf).forEach(function (a) {
      for (var mo = monthOf(a.d), g = 0; mo <= monthOf(today) && g < 600; mo = nextM(mo), g++) {
        var ms = mo + "-01", me = monthEnd(mo);
        gm(ms).dep += aDep(a, ms, me > today ? today : me);
      }
      if (a.st !== "on" && a.ed) gm(a.ed).dg += dispGL(a);
    });
    var prev = null;
    return Object.keys(mm).sort().filter(function (k) { return (!from || k >= monthOf(from)) && (!to || k <= monthOf(to)); }).map(function (k) {
      var e = mm[k], net = e.rev + e.dlv - e.cg - e.loss - e.sc - e.ex - e.dep + e.dg, gp = e.rev - e.cg;
      var delta = prev === null ? null : net - prev; prev = net;
      return { month: k, rev: e.rev, dlv: e.dlv, cg: e.cg, gp: gp, loss: e.loss, sc: e.sc, ex: e.ex, dep: e.dep, dg: e.dg, depNet: e.dep - e.dg, net: net, delta: delta };
    });
  }

  /* ======================================================================
   * ব্যবসার অবস্থা (পুরনো renderMoney 1202 হুবহু)
   * date না দিলে আজকের অবস্থা (পুরনো আচরণ: সব ব্যালেন্স/বকেয়া সর্বকালীন,
   * সম্পদের মূল্য আজকে)। date অতীতের হলে ওই তারিখ পর্যন্ত হিসাব
   * (ঐতিহাসিক অবস্থা — বছর-শেষের জন্য)।
   * ==================================================================== */
  function businessPosition(D, date, opts) {
    opts = opts || {};
    var today = opts.today || todayStr(), branchId = opts.branchId || null;
    var historical = date && date < today;
    var asOf = date || today;
    var m, balances, tot, rc, py, stockV, assetV, inv, dr, ln, lr;
    if (!historical) {
      m = calc(D, branchId ? { branchId: branchId } : {});
      var bs = allBalances(D, branchId); tot = bs._total; balances = bs;
      var dl = duesList(D, branchId); rc = dl.rc; py = dl.py;
      stockV = Object.keys(m).reduce(function (a, n) { return a + m[n].val; }, 0);
      assetV = arr(D, "x").filter(function (a) { return a.st === "on" && (!branchId || inBranchScope(branchOf(a), branchId)); })
        .reduce(function (s, a) { return s + num(a.cost) - aAcc(a, asOf); }, 0);
      function S(rk) { return arr(D, "t").filter(function (t) { return t.rk === rk && (!branchId || inBranchScope(branchOf(t), branchId)); }).reduce(function (a, t) { return a + num(t.a); }, 0); }
      inv = S("inv"); dr = S("dr"); ln = S("loan"); lr = S("lr");
    } else {
      /* ঐতিহাসিক: asOf পর্যন্ত এন্ট্রি দিয়ে স্ন্যাপশট হিসাব */
      var sub = snapshotData(D, asOf);
      var pos = businessPosition(sub, asOf, { today: asOf, branchId: branchId });
      pos.asOf = asOf; pos.historical = true;
      return pos;
    }
    var na = tot + stockV + assetV + rc - py - (ln - lr), ni = inv - dr, res = na - ni;
    return {
      asOf: asOf, historical: false, branchId: branchId,
      balances: balances, cashTotal: tot, stockVal: stockV, assetVal: assetV,
      receivable: rc, payable: py,
      investmentIn: inv, investmentOut: dr, netInvestment: ni,
      loanIn: ln, loanOut: lr, loanOutstanding: ln - lr,
      netAssets: na, result: res
    };
  }
  /* v1.0.36: মালিকের মূলধন রিপোর্ট — মূলধন, সঞ্চিত লাভ/লস, প্রাপ্য
   * আলাদা লাইনে (লস মূলধন থেকে বাদ দিয়ে এক সংখ্যা নয়, মালিকের চাওয়া)।
   * বিনিয়োগ এন্ট্রি থাকলে মূলধন = এন্ট্রির যোগ; এন্ট্রি না থাকলে/আংশিক
   * হলে ঋণাত্মক ক্যাশ থেকে অনুমান (inferred) — এন্ট্রি দেওয়ার পরও
   * মোট মূলধন একই থাকে। উত্তোলন আলাদা লাইন, প্রাপ্য থেকে কমে। */
  function ownerCapital(D, opts) {
    opts = opts || {};
    var pos = businessPosition(D, null, { today: opts.today });
    var pl = profitLoss(D, "", "", { today: opts.today });
    var inferred = Math.max(0, -(pos.cashTotal + pos.investmentOut)); /* উত্তোলনে ক্যাশ ঋণাত্মক হলেও মূলধন বাড়বে না */
    var capital = pos.investmentIn + inferred;
    var result = pos.result;
    var due = capital - pos.investmentOut + result;
    return {
      capital: capital, investmentIn: pos.investmentIn, inferred: inferred,
      withdrawals: pos.investmentOut, result: result, due: due,
      cashTotal: pos.cashTotal, stockVal: pos.stockVal, assetVal: pos.assetVal,
      receivable: pos.receivable, payable: pos.payable, loanOutstanding: pos.loanOutstanding,
      charges: pl.exTot + pl.sc + pl.dep + pl.loss,
      expenses: pl.exTot, saleCosts: pl.sc, depreciation: pl.dep, stockLoss: pl.loss,
      covered: pl.gp + pl.dlvIncome + pl.dg, grossProfit: pl.gp, deliveryIncome: pl.dlvIncome
    };
  }
  /* নির্দিষ্ট তারিখ পর্যন্ত ডাটার স্ন্যাপশট (ঐতিহাসিক অবস্থা/বছর-শেষের জন্য) */
  function snapshotData(D, asOf) {
    var sub = emptyData();
    ["p", "s", "e", "r", "a", "n", "x"].forEach(function (k) { sub[k] = arr(D, k).filter(function (o) { return !o.d || o.d <= asOf; }); });
    sub.t = arr(D, "t").filter(function (t) { return t.d <= asOf; });
    sub.x = sub.x.map(function (a) {
      var c = clone(a);
      if (c.st !== "on" && c.ed && c.ed > asOf) { c.st = "on"; delete c.ed; delete c.sp; delete c.sm; }
      return c;
    });
    sub.h = arr(D, "h"); sub.k = arr(D, "k"); sub.f = arr(D, "f"); sub.g = arr(D, "g"); sub.u = arr(D, "u"); sub.l = arr(D, "l");
    sub.branches = arr(D, "branches"); sub.transfers = arr(D, "transfers").filter(function (t) { return !t.d || t.d <= asOf; });
    sub.khata = arr(D, "khata").filter(function (e) { return !e.d || e.d <= asOf; });
    sub.dsettle = arr(D, "dsettle").filter(function (e) { return !e.d || e.d <= asOf; });
    sub.notes = arr(D, "notes");
    sub.settings = D.settings; sub.c = D.c;
    return sub;
  }

  /* ======================================================================
   * ক্যাশ ফ্লো (নতুন): D.t থেকে পরিসরের জমা/খরচ, ধরন ও মাধ্যম অনুযায়ী
   * ==================================================================== */
  var RK_LABEL = { s: "বিক্রয় প্রাপ্তি", sr: "বিক্রয় রিটার্ন ফেরত", p: "ক্রয় পরিশোধ", pr: "ক্রয় রিটার্ন ফেরত প্রাপ্তি", c: "বিক্রির খরচ", e: "খরচ পরিশোধ", o: "অন্য জমা/উত্তোলন/ট্রান্সফার", inv: "বিনিয়োগ গ্রহণ", dr: "বিনিয়োগ ফেরত/উত্তোলন", loan: "ঋণ গ্রহণ", lr: "ঋণ ফেরত", fa: "সম্পদ ক্রয়", fas: "সম্পদ বিক্রি", kh: "খাতা এন্ট্রি" };
  function cashFlow(D, from, to, opts) {
    opts = opts || {};
    var branchId = opts.branchId || null, medium = opts.medium || null;
    var mk = medium ? mediumKey(D, medium) : null;
    function sel(t) { return (!branchId || inBranchScope(branchOf(t), branchId)) && (!mk || t.m === mk); }
    function sg(t) { return t.k === "in" ? num(t.a) : -num(t.a); }
    var opening = from ? arr(D, "t").filter(function (t) { return sel(t) && t.d < from; }).reduce(function (a, t) { return a + sg(t); }, 0) : 0;
    var rows = arr(D, "t").filter(function (t) { return sel(t) && inRange(t.d, from, to); });
    var totalIn = 0, totalOut = 0, byKind = {}, byMedium = {};
    rows.forEach(function (t) {
      var a = num(t.a);
      if (t.k === "in") totalIn += a; else totalOut += a;
      var bk = byKind[t.rk] || (byKind[t.rk] = { rk: t.rk, label: RK_LABEL[t.rk] || t.rk, in: 0, out: 0, net: 0, count: 0 });
      if (t.k === "in") bk.in += a; else bk.out += a; bk.net += sg(t); bk.count++;
      var bm = byMedium[t.m] || (byMedium[t.m] = { medium: t.m, in: 0, out: 0, net: 0, opening: 0, closing: 0 });
      if (t.k === "in") bm.in += a; else bm.out += a; bm.net += sg(t);
    });
    Object.keys(byMedium).forEach(function (md) {
      byMedium[md].opening = from ? arr(D, "t").filter(function (t) { return sel(t) && t.m === md && t.d < from; }).reduce(function (a, t) { return a + sg(t); }, 0) : 0;
      byMedium[md].closing = byMedium[md].opening + byMedium[md].net;
    });
    var operatingIn = 0, operatingOut = 0, investingIn = 0, investingOut = 0, financingIn = 0, financingOut = 0;
    rows.forEach(function (t) {
      var a = num(t.a), inn = t.k === "in";
      if (["s", "pr"].indexOf(t.rk) >= 0) { if (inn) operatingIn += a; }
      else if (["p", "sr", "c", "e"].indexOf(t.rk) >= 0) { if (!inn) operatingOut += a; }
      else if (t.rk === "fas") investingIn += a;
      else if (t.rk === "fa") investingOut += a;
      else if (["inv", "loan"].indexOf(t.rk) >= 0) financingIn += a;
      else if (["dr", "lr"].indexOf(t.rk) >= 0) financingOut += a;
    });
    return {
      from: from || "", to: to || "", branchId: branchId, medium: medium,
      opening: opening, totalIn: totalIn, totalOut: totalOut, net: totalIn - totalOut, closing: opening + totalIn - totalOut,
      byKind: Object.keys(byKind).sort().map(function (k) { return byKind[k]; }),
      byMedium: Object.keys(byMedium).sort().map(function (k) { return byMedium[k]; }),
      operating: { in: operatingIn, out: operatingOut, net: operatingIn - operatingOut },
      investing: { in: investingIn, out: investingOut, net: investingIn - investingOut },
      financing: { in: financingIn, out: financingOut, net: financingIn - financingOut },
      other: { net: (totalIn - totalOut) - (operatingIn - operatingOut) - (investingIn - investingOut) - (financingIn - financingOut) },
      rows: rows.map(function (t) { return { id: t.id, d: t.d, k: t.k, m: t.m, a: num(t.a), rk: t.rk, ref: t.ref || "", n: t.n || "", branchId: branchOf(t) }; })
    };
  }

  /* ======================================================================
   * ঋণ ও বিনিয়োগ (পুরনো fundBal/fundApply হুবহু)
   * ==================================================================== */
  /* v1.0.17 (#1): ঋণ-বিনিয়োগের হিসাবে শাখা-পরিধি (scope) — সীমাবদ্ধ
   * সদস্যের সারাংশ/বাকি/লেজারে শুধু নিজের শাখার এন্ট্রি। scope না দিলে
   * আগের মতো সব শাখা মিলিয়ে (difftest-এর fundBal-এর সঙ্গে মিল অক্ষুণ্ণ)। */
  function fundBalance(D, pt, kind, scope) {
    function S(rk) { return arr(D, "t").filter(function (t) { return t.rk === rk && (t.pt || "") === (pt || "") && (!scope || inBranchScope(branchOf(t), scope)); }).reduce(function (a, t) { return a + num(t.a); }, 0); }
    return round2(kind === "inv" ? S("inv") - S("dr") : S("loan") - S("lr"));
  }
  function fundSummary(D, scope) {
    function S(pt, rk) { return round2(arr(D, "t").filter(function (t) { return t.rk === rk && (t.pt || "") === pt && (!scope || inBranchScope(branchOf(t), scope)); }).reduce(function (a, t) { return a + num(t.a); }, 0)); }
    function I(pt) { return round2(arr(D, "n").filter(function (f) { return (f.pt || "") === pt && (!scope || inBranchScope(branchOf(f), scope)); }).reduce(function (a, f) { return a + (num(f.int) || 0); }, 0)); }
    var pts = [""].concat(arr(D, "u").map(function (u) { return u.id; }));
    var rows = pts.map(function (pt) {
      var u = arr(D, "u").find(function (x) { return x.id === pt; });
      var v = { pt: pt, name: u ? u.n : "মালিক (নিজে)", ph: u ? (u.ph || "") : "", invIn: S(pt, "inv"), invOut: S(pt, "dr"), loanIn: S(pt, "loan"), loanOut: S(pt, "lr"), interest: I(pt) };
      v.invBalance = round2(v.invIn - v.invOut); v.loanBalance = round2(v.loanIn - v.loanOut);
      return v;
    }).filter(function (v) { return v.pt || v.invIn || v.invOut || v.loanIn || v.loanOut || v.interest; });
    var tot = rows.reduce(function (a, v) {
      a.invIn += v.invIn; a.invOut += v.invOut; a.invBalance += v.invBalance; a.loanIn += v.loanIn; a.loanOut += v.loanOut; a.loanBalance += v.loanBalance; a.interest += v.interest; return a;
    }, { invIn: 0, invOut: 0, invBalance: 0, loanIn: 0, loanOut: 0, loanBalance: 0, interest: 0 });
    Object.keys(tot).forEach(function (k) { tot[k] = round2(tot[k]); });
    return { rows: rows, total: tot };
  }
  function fundLedger(D, pt, from, to, scope) {
    pt = pt || "";
    var u = arr(D, "u").find(function (x) { return x.id === pt; });
    var LB = { inv: "বিনিয়োগ নিলাম", dr: "বিনিয়োগ ফেরত", loan: "ঋণ নিলাম", lr: "ঋণ ফেরত" }, ev = [];
    arr(D, "t").filter(function (t) { return LB[t.rk] && (t.pt || "") === pt && (!scope || inBranchScope(branchOf(t), scope)); }).forEach(function (t) { ev.push({ d: t.d, t: LB[t.rk], m: t.m, a: num(t.a), rk: t.rk, n: t.n || "" }); });
    arr(D, "n").filter(function (f) { return (f.pt || "") === pt && num(f.int) > 0 && (!scope || inBranchScope(branchOf(f), scope)); }).forEach(function (f) { ev.push({ d: f.d, t: "সুদ/অতিরিক্ত দিলাম", m: f.m, a: num(f.int), rk: "i", n: "" }); });
    ev.sort(function (a, b) { return a.d.localeCompare(b.d); });
    var ib = 0, lb = 0;
    function step(e) { if (e.rk === "inv") ib += e.a; else if (e.rk === "dr") ib -= e.a; else if (e.rk === "loan") lb += e.a; else if (e.rk === "lr") lb -= e.a; }
    ev.filter(function (e) { return from && e.d < from; }).forEach(step);
    var opening = { invBalance: round2(ib), loanBalance: round2(lb) }, rows = [];
    ev.filter(function (e) { return inRange(e.d, from, to); }).forEach(function (e) { step(e); rows.push({ d: e.d, t: e.t, m: e.m, a: round2(e.a), rk: e.rk, invBalance: round2(ib), loanBalance: round2(lb) }); });
    return { pt: pt, name: u ? u.n : "মালিক (নিজে)", ph: u ? (u.ph || "") : "", ad: u ? (u.ad || "") : "", opening: opening, rows: rows, invBalance: round2(ib), loanBalance: round2(lb) };
  }

  /* ======================================================================
   * স্থায়ী খরচ (পুরনো fxPay/runAuto/fxOverdue হুবহু)
   * ==================================================================== */
  function fxPaidEntry(D, fxId, mon) { return arr(D, "e").find(function (x) { return x.fx === fxId && x.fm === mon; }) || null; }
  /* v1.0.17 (#3): স্থায়ী খরচের মাসিক অবস্থা শাখা-পরিধিতে — সাধারণ
   * (branchId "") স্থায়ী খরচ সীমাবদ্ধ সদস্যের তালিকা/মোটে আসে না। */
  function fxInScope(t, scope) { if (!scope) return true; if (t && t.branchId === "") return false; return inBranchScope(branchOf(t), scope); }
  function fxMonthStatus(D, mon, today, scope) {
    today = today || todayStr();
    var pend = 0;
    var rows = arr(D, "f").filter(function (t) { return t.on !== false && (t.from || mon) <= mon && fxInScope(t, scope); }).map(function (t) {
      var due = dueDate(t, mon), e = fxPaidEntry(D, t.id, mon), late = !e && due < today;
      if (!e) pend += num(t.a);
      return { id: t.id, c: t.c, n: t.n || "", amount: e ? num(e.a) : num(t.a), dueDate: due, paid: !!e, late: late, status: e ? "paid" : (late ? "overdue" : "pending"), medium: t.m, auto: !!t.auto, branchId: branchOf(t) };
    });
    return { month: mon, rows: rows, pendingTotal: round2(pend) };
  }
  function fxOverdue(D, today, scope) {
    today = today || todayStr();
    var out = [], cm = monthOf(today);
    arr(D, "f").filter(function (t) { return t.on !== false && fxInScope(t, scope); }).forEach(function (t) {
      for (var m = t.from || cm, g = 0; m <= cm && g < 60; m = nextM(m), g++) {
        if (!fxPaidEntry(D, t.id, m) && dueDate(t, m) < today) out.push({ t: t, mon: m, dueDate: dueDate(t, m) });
      }
    });
    return out;
  }
  /* runAuto-তে কোন কোন মাস তৈরি হবে (pure তালিকা; store প্রয়োগ করে) */
  function runAutoList(D, today) {
    today = today || todayStr();
    var out = [], cm = monthOf(today);
    arr(D, "f").filter(function (t) { return t.auto && t.on !== false; }).forEach(function (t) {
      for (var m = t.from || cm, g = 0; m <= cm && g < 60; m = nextM(m), g++) {
        var due = dueDate(t, m); if (due > today) break;
        if (!arr(D, "e").some(function (x) { return x.id === IDS.fxExpense(t.id, m); })) out.push({ fx: t, mon: m, amount: num(t.a), medium: t.m, date: due });
      }
    });
    return out;
  }

  /* ======================================================================
   * ক্যাশ বুক (পুরনো renderMore হুবহু)
   * ==================================================================== */
  function cashBook(D, from, to, medium, opts) {
    opts = opts || {};
    var today = opts.today || todayStr();
    from = from || today; to = to || from;
    var branchId = opts.branchId || null;
    var mk = medium && medium !== "সব" ? mediumKey(D, medium) : null;
    function sel(x) { return (!mk || x.m === mk) && (!branchId || inBranchScope(branchOf(x), branchId)); }
    function sg(x) { return x.k === "in" ? num(x.a) : -num(x.a); }
    var opening = arr(D, "t").filter(function (x) { return sel(x) && x.d < from; }).reduce(function (s, x) { return s + sg(x); }, 0);
    var tr = arr(D, "t").filter(function (x) { return sel(x) && x.d >= from && x.d <= to; }).sort(function (x, y) { return x.d.localeCompare(y.d); });
    var bl = opening, ti = 0, to2 = 0;
    var rows = tr.map(function (x) {
      bl += sg(x); if (x.k === "in") ti += num(x.a); else to2 += num(x.a);
      return { id: x.id, d: x.d, m: x.m, n: x.n || "", rk: x.rk, in: x.k === "in" ? num(x.a) : 0, out: x.k === "out" ? num(x.a) : 0, balance: bl, branchId: branchOf(x) };
    });
    var byMedium = null;
    if (!mk) {
      byMedium = mediums(D).map(function (md) {
        return { medium: md.label, closing: arr(D, "t").filter(function (x) { return x.m === md.label && x.d <= to && (!branchId || inBranchScope(branchOf(x), branchId)); }).reduce(function (s, x) { return s + sg(x); }, 0) };
      });
    }
    return { from: from, to: to, medium: medium || "সব", opening: opening, rows: rows, totalIn: ti, totalOut: to2, closing: bl, byMedium: byMedium };
  }

  /* ======================================================================
   * ক্রেতা/সরবরাহকারী লেজার (পুরনো ledgerHTML হুবহু, নাম-ভিত্তিক)
   * ==================================================================== */
  function dueLabel(k, d, settings) {
    return d >= 0 ? (k === "s" ? "পাওনা " : "দেনা ") + fmtMoney(d, settings) : (k === "s" ? "ফেরত দিতে হবে " : "ফেরত পাবেন ") + fmtMoney(-d, settings);
  }
  /* v1.0.13: branchId দিলে শুধু ওই শাখার লেজার — ইনভয়েজ তার শাখার,
   * পরিশোধ/ফেরত/রিটার্ন ইনভয়েজের শাখা অনুসরণ করে, খাতা এন্ট্রি নিজের শাখার।
   * branchId না দিলে আগের মতো সব শাখা মিলিয়ে (হুবহু একই ফল)। */
  function partyLedger(D, k, name, from, to, branchId) {
    var list = (k === "s" ? arr(D, "s") : arr(D, "p")).filter(function (o) { return nk(o.who || "") === nk(name) && (!branchId || inBranchScope(branchOf(o), branchId)); });
    var khataList = khataEntries(D, k, name, branchId);
    if (!list.length && !khataList.length) return null;
    var ev = [];
    list.forEach(function (o) {
      var tot = k === "s" ? st(o) + dlv(o) : st(o) + tc(o);
      ev.push({ d: o.d, o: 0, no: o.no, id: o.id, kind: "invoice", branch: branchOf(o), t: (k === "s" ? "বিক্রয়" : "ক্রয়") + " ইনভয়েজ", dr: tot, cr: 0 });
      if (o.pm === undefined) ev.push({ d: o.d, o: 1, no: o.no, id: o.id, kind: "legacy", branch: branchOf(o), t: "আগের হিসাব (পরিশোধিত ধরা)", dr: 0, cr: tot });
      arr(D, "r").filter(function (r) { return r.ref === o.id; }).forEach(function (r) { ev.push({ d: r.d, o: 2, no: r.no, id: o.id, kind: "return", branch: branchOf(o), t: "রিটার্ন", dr: 0, cr: (r.items || []).reduce(function (a, x) { return a + num(x.v); }, 0) }); });
      arr(D, "t").filter(function (t) { return t.ref === o.id && (t.rk === k || t.rk === k + "r"); }).forEach(function (t) {
        var nr = t.rk === k;
        var payLabel = nr && t.viaDelivery ? "কুরিয়ার থেকে প্রাপ্তি (" + (t.deliveryLabel || "") + ")" : (nr ? (k === "s" ? "টাকা প্রাপ্তি" : "পরিশোধ") : "ফেরত");
        ev.push({ d: t.d, o: 3, no: o.no, id: o.id, kind: nr ? "pay" : "refund", branch: branchOf(o), t: payLabel + " (" + t.m + ")", dr: nr ? 0 : num(t.a), cr: nr ? num(t.a) : 0 });
      });
    });
    khataList.forEach(function (e) {
      var inc = khataSign(k, e.dir) > 0;
      ev.push({ d: e.d, o: 4, no: "খাতা", id: e.id, kind: "khata", branch: branchOf(e), t: khataLabel(e), dr: inc ? num(e.a) : 0, cr: inc ? 0 : num(e.a) });
    });
    ev.sort(function (a, b) { return a.d.localeCompare(b.d) || a.o - b.o || String(a.no).localeCompare(String(b.no)); });
    var bl = 0;
    ev.filter(function (e) { return from && e.d < from; }).forEach(function (e) { bl = round2(bl + e.dr - e.cr); });
    var opening = bl, rows = [];
    ev.filter(function (e) { return inRange(e.d, from, to); }).forEach(function (e) { bl = round2(bl + e.dr - e.cr); rows.push({ d: e.d, no: e.no, id: e.id, kind: e.kind, branch: e.branch || MAIN_BRANCH, t: e.t, dr: round2(e.dr), cr: round2(e.cr), balance: bl }); });
    var ph = list.slice().reverse().find(function (o) { return o.ph; }), ad = list.slice().reverse().find(function (o) { return o.ad; });
    if (!ph) ph = khataList.slice().reverse().find(function (e) { return e.ph; });
    var dispName = list.length ? list[0].who : khataList[0].who;
    return {
      k: k, name: dispName, ph: ph ? ph.ph : "", ad: ad ? ad.ad : "",
      opening: from ? opening : 0, hasOpening: !!from, rows: rows, balance: bl,
      branchId: branchId || null,
      label: dueLabel(k, bl, settingsOf(D))
    };
  }
  /* সবার বাকির সারাংশ (পুরনো lsum হুবহু) */
  /* v1.0.13: branchId দিলে শুধু ওই শাখার বকেয়া/মোট (লেজার শাখা-দৃশ্য);
   * না দিলে সব শাখা মিলিয়ে — আগের ফল হুবহু। */
  function partySummary(D, kind, branchId) {
    var g = {};
    [["s", arr(D, "s")], ["p", arr(D, "p")]].forEach(function (pair) {
      var k = pair[0];
      pair[1].forEach(function (o) {
        if (!o.who) return;
        if (branchId && !inBranchScope(branchOf(o), branchId)) return;
        var key = k + "|" + nk(o.who);
        var e = g[key] || (g[key] = { k: k, n: o.who, ph: "", ad: "", due: 0, tot: 0, count: 0, lastDate: "" });
        e.due += dueOfInvoice(D, k, o);
        e.tot += (k === "s" ? st(o) + dlv(o) : st(o) + tc(o)) - retV(D, o);
        if (o.ph) e.ph = o.ph;
        if (o.ad) e.ad = o.ad;
        e.count++; if (o.d > e.lastDate) e.lastDate = o.d;
      });
    });
    khataPartyNets(D, branchId).forEach(function (pn) {
      var key = pn.k + "|" + nk(pn.name);
      var e = g[key] || (g[key] = { k: pn.k, n: pn.name, ph: "", ad: "", due: 0, tot: 0, count: 0, lastDate: "" });
      e.due += pn.net;
      e.tot += pn.gross;
      if (pn.ph && !e.ph) e.ph = pn.ph;
      e.count += pn.count;
      if (pn.lastDate > e.lastDate) e.lastDate = pn.lastDate;
    });
    var rows = Object.keys(g).map(function (key) { return g[key]; });
    if (kind) rows = rows.filter(function (e) { return e.k === kind; });
    rows.sort(function (x, y) { return Math.abs(y.due) - Math.abs(x.due); });
    return rows;
  }
  /* v1.0.12: লেজার সারাংশ সাজানো — dueDesc (বকেয়া বড়→ছোট, ডিফল্ট),
   * dueAsc (ছোট→বড়), lastDesc (শেষ লেনদেন নতুন→পুরনো), lastAsc (পুরনো→নতুন)।
   * লেনদেন-না-হওয়া পার্টি (lastDate খালি) তারিখ-সাজানোতে সবার শেষে থাকে। */
  function sortPartyRows(rows, mode) {
    var out = (rows || []).slice();
    function byName(a, b) { return String(a.n || "").localeCompare(String(b.n || ""), "bn"); }
    function dueDesc(a, b) {
      var d = Math.abs(num(b.due)) - Math.abs(num(a.due));
      if (d) return d;
      var ld = String(b.lastDate || "").localeCompare(String(a.lastDate || ""));
      return ld || byName(a, b);
    }
    if (mode === "dueAsc") {
      out.sort(function (a, b) {
        var d = Math.abs(num(a.due)) - Math.abs(num(b.due));
        if (d) return d;
        var ld = String(b.lastDate || "").localeCompare(String(a.lastDate || ""));
        return ld || byName(a, b);
      });
    } else if (mode === "lastDesc" || mode === "lastAsc") {
      var dir = mode === "lastDesc" ? -1 : 1;
      out.sort(function (a, b) {
        var ad = a.lastDate || "", bd = b.lastDate || "";
        if (!ad && !bd) return dueDesc(a, b);
        if (!ad) return 1;
        if (!bd) return -1;
        var c = ad.localeCompare(bd) * dir;
        return c || dueDesc(a, b);
      });
    } else {
      out.sort(dueDesc);
    }
    return out;
  }

  /* ======================================================================
   * খরচের লেজার (পুরনো exEntries হুবহু)
   * ==================================================================== */
  function exEntries(D, f, t, opts) {
    opts = opts || {};
    var today = opts.today || todayStr(), branchId = opts.branchId || null;
    var out = [];
    function inr(d) { return d >= f && d <= t; }
    function bf(o) { return !branchId || inBranchScope(branchOf(o), branchId); }
    arr(D, "e").forEach(function (e) { if (inr(e.d) && expInScope(e, branchId)) out.push({ d: e.d, h: e.c || "(নাম নেই)", src: "সাধারণ খরচ", ref: "", det: e.n || "", a: num(e.a), kd: "g", branch: e.branchId === "" ? "" : branchOf(e) }); });
    arr(D, "p").forEach(function (p) { if (inr(p.d) && bf(p)) (p.costs || []).forEach(function (x) { out.push({ d: p.d, h: x.n || "(নাম নেই)", src: "ক্রয় ইনভয়েজ", ref: p.no, det: p.who || "", a: num(x.a), kd: "p" }); }); });
    arr(D, "s").forEach(function (s) { if (inr(s.d) && bf(s)) (s.costs || []).forEach(function (x) { out.push({ d: s.d, h: x.n || "(নাম নেই)", src: "বিক্রয় ইনভয়েজ", ref: s.no, det: s.who || "", a: num(x.a), kd: "s" }); }); });
    arr(D, "x").filter(bf).forEach(function (a) {
      for (var m = f.slice(0, 7), g = 0; m <= t.slice(0, 7) && g < 600; m = nextM(m), g++) {
        var ms = m + "-01", me = monthEnd(m), lo = ms > f ? ms : f, hi = me < t ? me : t;
        var v = aDep(a, lo, hi > today ? today : hi);
        if (v > EPS.due) out.push({ d: lo > a.d ? lo : a.d, h: DEPHEAD, src: "অবচয়", ref: "", det: a.n, a: v, kd: "d" });
      }
    });
    return out.sort(function (x, y) { return x.d.localeCompare(y.d); });
  }
  function expenseLedger(D, f, t, opts) {
    opts = opts || {};
    var all = exEntries(D, f, t, opts);
    var head = opts.head || "সব";
    var L = head === "সব" ? all : all.filter(function (x) { return x.h === head; });
    function sum(kds) { return L.filter(function (x) { return kds.indexOf(x.kd) >= 0; }).reduce(function (s, x) { return s + x.a; }, 0); }
    var byHead = {};
    L.forEach(function (x) { byHead[x.h] = (byHead[x.h] || 0) + x.a; });
    var grp = opts.group || "none", groups = [];
    if (grp !== "none") {
      var G = {};
      L.forEach(function (x) { var key = grp === "day" ? x.d : grp === "week" ? wkStart(x.d) : monthOf(x.d); G[key] = (G[key] || 0) + x.a; });
      groups = Object.keys(G).sort().map(function (k) { return { key: k, label: grp === "week" ? k + " থেকে " + fmtD(dn(k) + 6) : k, total: G[k] }; });
    }
    return {
      from: f, to: t, head: head, entries: L,
      byKind: { g: sum("g"), s: sum("s"), p: sum("p"), d: sum("d") },
      plTotal: sum("gsd"), total: sum("gspd"),
      byHead: Object.keys(byHead).sort(function (a, b) { return byHead[b] - byHead[a]; }).map(function (k) { return { head: k, total: byHead[k] }; }),
      groups: groups,
      heads: Array.from(new Set(heads(D).concat(all.map(function (x) { return x.h; })))).sort()
    };
  }

  /* ======================================================================
   * স্টক রিপোর্ট ও চলাচল বিবরণী (পুরনো stockrep/stockDetail হুবহু)
   * ==================================================================== */
  /* তারিখ-পরিসরে পণ্যভিত্তিক এসেছে/গেছে (ক্রয়+বিক্রয় রিটার্ন+শাখা-আগমন = এসেছে;
   * বিক্রয়+ক্রয় রিটার্ন+সমন্বয়+শাখা-প্রস্থান = গেছে)। হিসাবের মূল সূত্র (calc) অপরিবর্তিত। */
  function stockFlow(D, branchId, from, to) {
    var out = {};
    function g(n) { if (!out[n]) out[n] = { inQ: 0, outQ: 0 }; return out[n]; }
    function bf(o) { return !branchId || inBranchScope(branchOf(o), branchId); }
    function inR(d) { return inRange(d, from || "", to || ""); }
    arr(D, "p").filter(bf).forEach(function (p) { if (!inR(p.d)) return; (p.items || []).forEach(function (x) { g(x.i).inQ += recvQtyOf(x); }); });
    arr(D, "s").filter(bf).forEach(function (s) { if (!inR(s.d)) return; (s.items || []).forEach(function (x) { g(x.i).outQ += num(x.q); }); });
    arr(D, "r").filter(bf).forEach(function (r) { if (!inR(r.d)) return; (r.items || []).forEach(function (x) { if (r.k === "s") g(x.i).inQ += num(x.q); else g(x.i).outQ += num(x.q); }); });
    arr(D, "a").filter(bf).forEach(function (a) { if (!inR(a.d)) return; if (a.open) g(a.i).inQ += num(a.q); else g(a.i).outQ += num(a.q); });
    arr(D, "transfers").forEach(function (tr) {
      if (tr.kind !== "product" || tr.status === "cancelled") return;
      var received = tr.status === "received" || !tr.status;
      (tr.items || []).forEach(function (x) {
        if ((!branchId || inBranchScope(tr.fromBranch, branchId)) && inR(tr.d)) g(x.i).outQ += num(x.q);
        if (received && (!branchId || inBranchScope(tr.toBranch, branchId)) && inR(tr.receivedDate || tr.d)) g(x.i).inQ += num(x.q);
      });
    });
    return out;
  }
  /* ব্যাচভিত্তিক স্টক (মেয়াদের তারিখ অনুযায়ী): সব চলাচল তারিখক্রমে চালিয়ে
   * ব্যাচের বাকি পরিমাণ বের করা হয়। ক্রয়ের লাইনে exp/bt থাকলে সেই ব্যাচে জমে;
   * বিক্রয়/ক্রয় রিটার্ন/সমন্বয়/শাখা-প্রস্থান আগের মেয়াদের ব্যাচ থেকে আগে কমে
   * (তারিখহীন ব্যাচ সবার শেষে)। মালিকের ব্যাচ-ভাগ (product.batchSplits)
   * তারিখহীন স্টক থেকে নির্দিষ্ট তারিখের ব্যাচে সরিয়ে দেয়। মোট সবসময়
   * stockDetail-এর left-এর সমান — মূল হিসাব (calc) বদলায় না। */
  var BATCH_ORD = { purchase: 0, opening: 0, transferIn: 0, saleReturn: 0, split: 1, sale: 2, purchaseReturn: 2, adjustment: 2, transferOut: 2 };
  function batchEventCmp(a, b) {
    return String(a.d || "").localeCompare(String(b.d || "")) || (BATCH_ORD[a.kind] - BATCH_ORD[b.kind]) || String(a.no).localeCompare(String(b.no)) || ((a.cand ? 1 : 0) - (b.cand ? 1 : 0));
  }
  /* একটি পণ্যের সব ব্যাচ-চলাচল (তারিখক্রমে সাজানো)। opts: {excludeSaleId, asOf} */
  function batchEvents(D, n, branchId, opts) {
    opts = opts || {};
    var key = nk(n);
    function bf(o) { return !branchId || inBranchScope(branchOf(o), branchId); }
    function isN(x) { return nk(x && x.i) === key; }
    var ev = [];
    arr(D, "p").filter(bf).forEach(function (p) { (p.items || []).filter(isN).forEach(function (x) { ev.push({ d: p.d, kind: "purchase", no: p.no, q: recvQtyOf(x), exp: x.exp || "", bt: x.bt || "" }); }); });
    arr(D, "s").filter(bf).forEach(function (s) {
      if (opts.excludeSaleId && s.id === opts.excludeSaleId) return;
      (s.items || []).filter(isN).forEach(function (x) { ev.push({ d: s.d, kind: "sale", no: s.no, q: num(x.q), saleId: s.id, ba: Array.isArray(x.ba) ? x.ba : null }); });
    });
    arr(D, "r").filter(bf).forEach(function (r) {
      if (opts.excludeSaleId && r.ref === opts.excludeSaleId) return;
      (r.items || []).filter(isN).forEach(function (x) { ev.push({ d: r.d, kind: r.k === "s" ? "saleReturn" : "purchaseReturn", no: r.no, q: num(x.q), ref: r.ref || "" }); });
    });
    arr(D, "a").filter(function (a) { return nk(a.i) === key && bf(a); }).forEach(function (a) { ev.push(a.open ? { d: a.d, kind: "opening", no: "প্রাথমিক স্টক", q: num(a.q), exp: "", bt: "" } : { d: a.d, kind: "adjustment", no: "সমন্বয়", q: num(a.q) }); });
    arr(D, "transfers").forEach(function (tr) {
      if (tr.kind !== "product" || tr.status === "cancelled") return;
      (tr.items || []).filter(isN).forEach(function (x) {
        if (!branchId || inBranchScope(tr.fromBranch, branchId)) ev.push({ d: tr.d, kind: "transferOut", no: tr.no || "", q: num(x.q), ba: Array.isArray(x.ba) ? x.ba : null });
        if ((tr.status === "received" || !tr.status) && (!branchId || inBranchScope(tr.toBranch, branchId))) ev.push({ d: tr.receivedDate || tr.d, kind: "transferIn", no: tr.no || "", q: num(x.q), exp: x.exp || "", bt: x.bt || "", ba: Array.isArray(x.ba) ? x.ba : null });
      });
    });
    var pr = prod(D, n) || arr(D, "k").find(function (x) { return nk(x.n) === key; }) || null;
    ((pr && pr.batchSplits) || []).forEach(function (sp) {
      if (num(sp.q) > 0 && sp.exp) ev.push({ d: sp.d || "9999-12-31", kind: "split", no: "", q: num(sp.q), exp: String(sp.exp), bt: sp.bt || "" });
    });
    if (opts.asOf) ev = ev.filter(function (e) { return String(e.d || "") <= opts.asOf; });
    ev.sort(batchEventCmp);
    return ev;
  }
  /* ব্যাচ-চলাচল চালানো: বিক্রয়ে লিখিত বরাদ্দ (ba) থাকলে সেখান থেকে কমে,
   * না থাকলে FIFO (আগের মেয়াদ আগে, তারিখহীন শেষে)। বিক্রয় রিটার্ন মূল
   * বিক্রয়ের বরাদ্দের ব্যাচেই ফেরত যায় — বরাদ্দের ক্রমে (আগের মেয়াদ আগে),
   * একাধিক আংশিক রিটার্নে আগের ফেরতের পর থেকে চলতে থাকে; বরাদ্দ না থাকলে
   * (পুরনো বিক্রয়) তারিখহীন ব্যাচে। transferIn-এ ব্যাচ-তথ্য (ba/exp/bt)
   * থাকলে সেটাই ব্যবহৃত হয়, নইলে তারিখহীন। মোট সবসময় স্টক-মোটের সমান।
   * onSale(ev, allocation) দিলে প্রতিটি বিক্রয়-চলাচলের বরাদ্দ জানানো হয়। */
  function replayBatches(D, ev, onSale) {
    var batches = [], seq = 0, restoredBySale = {};
    function findBatch(exp, bt) {
      for (var i = 0; i < batches.length; i++) if (batches[i].expiryDate === exp && batches[i].batch === bt) return batches[i];
      var b = { expiryDate: exp, batch: bt, qty: 0, seq: seq++ };
      batches.push(b); return b;
    }
    function addBatch(exp, bt, q) { findBatch(exp || "", bt || "").qty += q; }
    function byExpiry(a, b) {
      var ea = a.expiryDate || "9999-12-31", eb = b.expiryDate || "9999-12-31";
      return ea.localeCompare(eb) || a.seq - b.seq;
    }
    /* FIFO কমানো; কোন ব্যাচ থেকে কত গেল তা ফেরত দেয় (বরাদ্দ) */
    function deduct(q) {
      var rest = q, alloc = [];
      batches.slice().sort(byExpiry).forEach(function (b) {
        if (rest <= 0) return;
        var take = Math.min(Math.max(b.qty, 0), rest);
        if (take > 0) { b.qty -= take; rest -= take; alloc.push({ exp: b.expiryDate, bt: b.batch, q: take }); }
      });
      if (rest > 0) { findBatch("", "").qty -= rest; alloc.push({ exp: "", bt: "", q: rest }); } // স্টকের বেশি গেলে তারিখহীন ব্যাচ ঋণাত্মক (মোট মিল রাখতে)
      return alloc;
    }
    /* লিখিত বরাদ্দ অনুযায়ী কমানো: নির্দিষ্ট ব্যাচে যত আছে তত, ঘাটতি FIFO-তে
     * (ক্রয় পরে এডিট হলে ব্যাচ ঋণাত্মক না হয়ে মোট মিল থাকে) */
    function deductAlloc(alloc, q) {
      var rest = q, short = 0;
      (alloc || []).forEach(function (a) {
        if (rest <= 0) return;
        var want = Math.min(num(a.q), rest);
        if (want <= 0) return;
        var b = findBatch(a.exp || "", a.bt || "");
        var take = Math.min(Math.max(b.qty, 0), want);
        b.qty -= take; rest -= want; short += want - take;
      });
      if (rest > 0) short += rest;
      if (short > 0) deduct(short);
    }
    function moveToBatch(exp, bt, q) {
      var rest = q;
      /* আগে তারিখহীন ব্যাচ থেকে, তারপর সবচেয়ে দেরির মেয়াদের ব্যাচ থেকে */
      var src = batches.filter(function (b) { return b.qty > 0; }).sort(function (a, b) {
        var ea = a.expiryDate || "0000-00-00", eb = b.expiryDate || "0000-00-00";
        return ea.localeCompare(eb) || a.seq - b.seq;
      });
      src.forEach(function (b) {
        if (rest <= 0) return;
        if (b.expiryDate === exp && b.batch === bt) return;
        var take = Math.min(b.qty, rest);
        b.qty -= take; rest -= take;
      });
      addBatch(exp, bt, q - rest);
      return q - rest;
    }
    /* বিক্রয় রিটার্ন: মূল বিক্রয়ের বরাদ্দের ব্যাচে ফেরত (বরাদ্দের ক্রমে) */
    function restoreSaleReturn(e) {
      var sale = e.ref ? arr(D, "s").find(function (s) { return s.id === e.ref; }) : null;
      /* শুধু এই পণ্যের লাইনের বরাদ্দ (বিক্রয়ে অন্য পণ্যের লাইনও থাকতে পারে) */
      var alloc = [];
      if (sale) (sale.items || []).filter(function (x) { return !e.key || nk(x.i) === e.key; }).forEach(function (x) { if (Array.isArray(x.ba)) alloc = alloc.concat(x.ba); });
      if (!alloc.length) { addBatch("", "", e.q); return; }
      var done = restoredBySale[e.ref] || 0, skip = done, rest = e.q;
      alloc.forEach(function (a) {
        if (rest <= 0) return;
        var avail = num(a.q);
        if (skip >= avail) { skip -= avail; return; }
        avail -= skip; skip = 0;
        var take = Math.min(avail, rest);
        if (take > 0) { addBatch(a.exp || "", a.bt || "", take); rest -= take; }
      });
      if (rest > 0) addBatch("", "", rest);
      restoredBySale[e.ref] = done + e.q;
    }
    ev.forEach(function (e) {
      if (e.kind === "purchase" || e.kind === "opening") addBatch(e.exp, e.bt, e.q);
      else if (e.kind === "transferIn") {
        if (e.ba && e.ba.length) e.ba.forEach(function (a) { addBatch(a.exp || "", a.bt || "", num(a.q)); });
        else addBatch(e.exp || "", e.bt || "", e.q);
      }
      else if (e.kind === "saleReturn") restoreSaleReturn(e);
      else if (e.kind === "split") moveToBatch(e.exp, e.bt, e.q);
      else if (e.kind === "sale") {
        var alloc;
        if (e.ba && e.ba.length) { deductAlloc(e.ba, e.q); alloc = e.ba; }
        else alloc = deduct(e.q);
        if (onSale) onSale(e, alloc);
      }
      else if (e.kind === "transferOut" && e.ba && e.ba.length) deductAlloc(e.ba, e.q);
      else deduct(e.q);
    });
    return batches;
  }
  function batchStock(D, n, branchId, opts) {
    if (branchId && typeof branchId === "object" && !Array.isArray(branchId)) { opts = branchId; branchId = branchId.branchId || null; }
    opts = opts || {};
    var ev = batchEvents(D, n, branchId, opts);
    ev.forEach(function (e) { e.key = nk(n); });
    var batches = replayBatches(D, ev, null);
    function byExpiry(a, b) {
      var ea = a.expiryDate || "9999-12-31", eb = b.expiryDate || "9999-12-31";
      return ea.localeCompare(eb) || a.seq - b.seq;
    }
    var live = batches.filter(function (b) { return Math.abs(b.qty) > 0.0001; }).sort(byExpiry)
      .map(function (b) { return { expiryDate: b.expiryDate, batch: b.batch, qty: round2(b.qty) }; });
    var total = live.reduce(function (a, b) { return a + b.qty; }, 0);
    var undated = live.filter(function (b) { return !b.expiryDate; }).reduce(function (a, b) { return a + b.qty; }, 0);
    return { batches: live, total: round2(total), undated: round2(undated) };
  }
  /* বিক্রয়ের প্রতিটি লাইনের ব্যাচ-বরাদ্দ হিসাব (FIFO): বিক্রয়ের অবস্থান পর্যন্ত
   * চলাচল চালিয়ে বরাদ্দ বের করা হয়। sale D-তে থাকুক (এডিট) বা না থাকুক
   * (নতুন), ফল একই পথে — D-তে থাকলে ওই বিক্রয় ও তার রিটার্ন বাদ দিয়ে
   * প্রার্থী-চলাচল বসানো হয়। ফেরত: sale.items-এর ক্রমে ba অ্যারের তালিকা। */
  function computeSaleAllocations(D, sale) {
    var branchId = branchOf(sale);
    var byProduct = {};
    (sale.items || []).forEach(function (x, idx) {
      var key = nk(x.i);
      if (!byProduct[key]) byProduct[key] = [];
      byProduct[key].push(idx);
    });
    var out = (sale.items || []).map(function () { return []; });
    Object.keys(byProduct).forEach(function (key) {
      var idxs = byProduct[key];
      var name = sale.items[idxs[0]].i;
      var ev = batchEvents(D, name, branchId, { excludeSaleId: sale.id });
      var cands = idxs.map(function (idx) {
        return { d: sale.d, kind: "sale", no: sale.no || "", q: num(sale.items[idx].q), saleId: sale.id, cand: true, idx: idx };
      });
      var all = ev.concat(cands).sort(batchEventCmp);
      all.forEach(function (e) { e.key = key; });
      replayBatches(D, all, function (e, alloc) {
        if (e.cand) out[e.idx] = alloc.map(function (a) { return { exp: a.exp || "", bt: a.bt || "", q: a.q }; });
      });
    });
    return out;
  }
  /* বিক্রয়ের লাইনে ba বসানো (buildSale/editSale-এর সেভ-পথে ডাকা হয়) */
  function attachSaleAllocations(D, sale) {
    var allocs = computeSaleAllocations(D, sale);
    (sale.items || []).forEach(function (x, idx) { x.ba = allocs[idx] || []; });
    return sale;
  }
  /* স্টকের অবস্থা: ০ বা কম = "out" (স্টক নেই), সীমার মধ্যে = "low" (কম স্টক),
   * নইলে "ok"। lowAt পণ্যের min সীমা (lowStockAlerts-এর একই নিয়ম);
   * lowAt না দিলে/০ হলে শুধু out/ok। */
  function stockState(stock, lowAt) {
    var s = num(stock), lo = num(lowAt);
    if (s <= 0) return "out";
    if (lo > 0 && s <= lo) return "low";
    return "ok";
  }
  function stockReport(D, branchId, from, to) {
    var m = calc(D, branchId ? { branchId: branchId } : {});
    var flow = stockFlow(D, branchId || null, from || "", to || "");
    /* v1.0.7: তারিখ-পরিসর দিলে opening (পরিসরের আগের স্টক) + in − out = closing
     * (to পর্যন্তের স্টক) — left তখন closing-ই দেখায়, যাতে হিসাব মেলে।
     * পরিসর না দিলে (সব সময়) আগের হুবহু আচরণ: left = বর্তমান স্টক। */
    var ranged = !!(from || to);
    var openFlow = ranged && from ? stockFlow(D, branchId || null, "", addDays(from, -1)) : null;
    var rows = Object.keys(m).sort().map(function (n) {
      var o = m[n], pr = prod(D, n) || arr(D, "k").find(function (x) { return nk(x.n) === nk(n); }) || null;
      var f = flow[n] || { inQ: 0, outQ: 0 };
      var of = openFlow ? (openFlow[n] || { inQ: 0, outQ: 0 }) : { inQ: 0, outQ: 0 };
      var opening = ranged ? round2(of.inQ - of.outQ) : 0;
      var closing = ranged ? round2(opening + f.inQ - f.outQ) : o.left;
      var left = ranged ? closing : o.left;
      var min = pr ? num(pr.min) : 0;
      return {
        name: n, unit: pr ? (pr.unit || "") : "", bq: o.bq, sq: o.sq, xq: o.xq || 0,
        opening: opening, inQ: f.inQ, outQ: f.outQ, closing: closing,
        left: left, avg: o.avg, val: round2(ranged ? left * o.avg : o.val), inTransit: o.inTransit || 0,
        min: min, sp: pr ? num(pr.sp) : 0, cp: pr ? num(pr.cp) : 0,
        category: pr ? (pr.category || "") : "", brand: pr ? (pr.brand || "") : "",
        image: pr ? (pr.image || "") : "", barcode: pr ? (pr.barcode || "") : "",
        batches: batchStock(D, n, branchId || null, ranged && to ? { asOf: to } : {}).batches,
        low: left <= 0 || !!(pr && min > 0 && left <= min),
        state: stockState(left, min),
        byBranch: o.byBranch
      };
    });
    return {
      rows: rows, totalVal: round2(rows.reduce(function (a, r) { return a + r.val; }, 0)),
      totalOpening: round2(rows.reduce(function (a, r) { return a + r.opening; }, 0)),
      totalIn: round2(rows.reduce(function (a, r) { return a + r.inQ; }, 0)),
      totalOut: round2(rows.reduce(function (a, r) { return a + r.outQ; }, 0)),
      totalClosing: round2(rows.reduce(function (a, r) { return a + r.closing; }, 0)),
      totalLeft: round2(rows.reduce(function (a, r) { return a + r.left; }, 0))
    };
  }
  /* পণ্যের চলাচল বিবরণী — পুরনো stockDetail হুবহু (তারিখ, ইনভয়েজ নম্বর,
   * পক্ষ, এসেছে/গেছে, একক দাম, চলমান স্টক) + সারিতে উৎস ইনভয়েজের id
   * (চাপ দিলে ইনভয়েজ খোলার জন্য)। branchId অবজেক্ট আকারে এলেও চলবে
   * ({branchId: x}) এবং পণ্যের নাম nk-মিলে খোঁজা হয় যাতে পুরনো ডাটায়
   * নামের সামান্য ফারাক থাকলেও চলাচল দেখা যায়। হিসাবের সূত্র অপরিবর্তিত। */
  function stockDetail(D, n, branchId) {
    if (branchId && typeof branchId === "object" && !Array.isArray(branchId)) branchId = branchId.branchId || null;
    var ev = [];
    var key = nk(n);
    function bf(o) { return !branchId || inBranchScope(branchOf(o), branchId); }
    function isN(x) { return nk(x && x.i) === key; }
    arr(D, "p").filter(bf).forEach(function (p) { (p.items || []).filter(isN).forEach(function (x) { var rq3 = recvQtyOf(x); ev.push({ d: p.d, t: 0, no: p.no, w: p.who || "", q: rq3, u: rq3 > 0 ? round2(num(x.q) * num(x.u) / rq3) : num(x.u), kind: "purchase", id: p.id, refKind: "p" }); }); }); /* v1.0.27 G: চলাচলে পেয়েছি পরিমাণ, একক দাম = বিলের টাকা÷পেয়েছি */
    arr(D, "s").filter(bf).forEach(function (s) { (s.items || []).filter(isN).forEach(function (x) { ev.push({ d: s.d, t: 1, no: s.no, w: s.who || "", q: num(x.q), u: num(x.u), kind: "sale", id: s.id, refKind: "s" }); }); });
    arr(D, "r").filter(bf).forEach(function (r) { (r.items || []).filter(isN).forEach(function (x) { ev.push({ d: r.d, t: r.k === "s" ? 0 : 1, no: r.no, w: r.who || "", q: num(x.q), u: num(x.q) ? num(x.v) / num(x.q) : 0, kind: r.k === "s" ? "saleReturn" : "purchaseReturn", id: r.id, refKind: r.k === "s" ? "s" : "p", ref: r.ref || "", refno: r.refno || "" }); }); });
    arr(D, "a").filter(function (a) { return nk(a.i) === key && bf(a); }).forEach(function (a) { ev.push(a.open ? { d: a.d, t: 0, no: "প্রাথমিক স্টক", w: a.n || "প্রাথমিক স্টক", q: num(a.q), u: num(a.u), kind: "opening", id: a.id, refKind: "a" } : { d: a.d, t: 1, no: "সমন্বয়", w: a.n || "নষ্ট/হারানো", q: num(a.q), u: 0, kind: "adjustment", id: a.id, refKind: "a" }); });
    arr(D, "transfers").forEach(function (tr) {
      if (tr.kind !== "product" || tr.status === "cancelled") return;
      (tr.items || []).filter(isN).forEach(function (x) {
        if (!branchId || inBranchScope(tr.fromBranch, branchId)) ev.push({ d: tr.d, t: 1, no: tr.no || "পাঠানো", w: branchName(D, tr.toBranch) + "-এ পাঠানো", q: num(x.q), u: 0, kind: "transferOut", id: tr.id, refKind: "tr" });
        var rq2 = transferReceivedQty(tr, x.i);
        if (rq2 > 0 && (!branchId || inBranchScope(tr.toBranch, branchId))) ev.push({ d: tr.receivedDate || tr.partialDate || tr.d, t: 0, no: tr.no || "পাঠানো", w: branchName(D, tr.fromBranch) + " থেকে পাওয়া" + (rq2 < num(x.q) ? " (আংশিক)" : ""), q: rq2, u: 0, kind: "transferIn", id: tr.id, refKind: "tr" });
      });
    });
    ev.sort(function (a, b) { return String(a.d || "").localeCompare(String(b.d || "")) || a.t - b.t || String(a.no).localeCompare(String(b.no)); });
    var bal = 0, ti = 0, to2 = 0;
    var rows = ev.map(function (e) {
      if (e.t) { bal -= e.q; to2 += e.q; } else { bal += e.q; ti += e.q; }
      return { d: e.d, no: e.no, w: e.w, kind: e.kind, inQ: e.t ? 0 : e.q, outQ: e.t ? e.q : 0, u: e.u, value: round2(e.q * e.u), balance: round2(bal), id: e.id || "", refKind: e.refKind || "", ref: e.ref || "", refno: e.refno || "" };
    });
    var pr = prod(D, n) || arr(D, "k").find(function (x) { return nk(x.n) === key; }) || null;
    return { name: n, unit: pr ? (pr.unit || "") : "", rows: rows, totalIn: round2(ti), totalOut: round2(to2), left: round2(ti - to2) };
  }

  /* ======================================================================
   * রেকর্ড তৈরি/প্রয়োগ (পুরনো save-পথগুলোর যুক্তি, DOM ছাড়া)
   * builder ফাংশন রেকর্ড বানিয়ে ফেরত দেয়; apply ফাংশন মেমরিতে D বদলায়।
   * সেভ/Firestore সিঙ্ক store.js করবে (put/del দিয়ে)।
   * ==================================================================== */
  function buildTx(k, m, a, d, rk, ref, n, x) {
    /* v1.0.16 (#14): সংরক্ষিত টাকার অঙ্ক সবসময় 2dp — পয়সার ভগ্নাংশের ধুলো থাকে না */
    a = round2(num(a));
    if (!(a > 0)) return null; // পুরনো addTx: a<=0 হলে লেনদেন হয় না
    var t = { id: uid(), d: d, k: k, m: m, a: a, rk: rk, ref: ref || "", n: n || "" };
    if (x) Object.assign(t, x);
    return t;
  }
  function addTx(D, k, m, a, d, rk, ref, n, x) {
    var t = buildTx(k, m, a, d, rk, ref, n, x);
    if (t) { if (x && x.branchId) t.branchId = x.branchId; D.t.push(t); }
    return t;
  }
  function ensureHead(D, v) {
    v = nm(v || ""); if (!v) return "";
    var ex = heads(D).find(function (x) { return nk(x) === nk(v); });
    if (ex) return ex;
    var o = { id: uid(), n: v }; D.h.push(o); return v;
  }
  function seedHeads(D) {
    var g0 = arr(D, "g")[0] || { id: "main" };
    if (g0.seeded) return [];
    var added = [];
    EH.forEach(function (n, i) {
      if (!arr(D, "h").some(function (x) { return nk(x.n) === nk(n); })) { var o = { id: IDS.headSeed(i), n: n }; D.h.push(o); added.push(o); }
    });
    if (!D.g.length) D.g = [{ id: "main" }];
    D.g[0].seeded = 1;
    return added;
  }

  /* ক্রয় ইনভয়েজ তৈরি (পুরনো savePurchase-এর নতুন-পথ) */
  function buildPurchase(D, input, opts) {
    opts = opts || {};
    var items = cleanItems(input.items, D), costs = cleanCosts(input.costs);
    var draft = { items: items, costs: costs };
    var dcv = round2(input.dc != null ? num(input.dc) : invoiceDiscount(input.dv, input.du === "%", tv(draft))); /* v1.0.16 (#14) */
    var po = {
      id: input.id || uid(), no: input.no || nextNo(D, "p", opts.code || ""),
      d: input.d || todayStr(), who: canon(input.who || "", partyNames(arr(D, "p"))),
      ph: nm(input.ph || ""), ad: nm(input.ad || ""), items: items, costs: costs, pm: 1, dc: dcv,
      branchId: input.branchId || MAIN_BRANCH
    };
    /* v1.0.13: কে ইনভয়েজ বানালেন (কর্মীভিত্তিক বিক্রয় রিপোর্টের জন্য) */
    if (opts.byId) po.byId = opts.byId;
    if (opts.by) po.by = opts.by;
    if (input.dueDate) po.dueDate = input.dueDate;
    /* v1.0.27 (Phase 2, E/G/I): বিলের ছবি, ঘাটতির দাবি-নোট, উৎস */
    if (input.billPhoto) po.billPhoto = input.billPhoto;
    if (input.src) po.src = input.src;
    if (input.claimNote != null && nm(input.claimNote)) po.claimNote = nm(input.claimNote);
    else { var autoNote = shortageClaimNote(po); if (autoNote) po.claimNote = autoNote; }
    if (input.claimSettled) po.claimSettled = 1;
    var txs = [];
    var pay = Math.min(num(input.paid), st(po) + tc(po));
    var tx = buildTx("out", mediumKey(D, input.pm || "নগদ"), pay, po.d, "p", po.id, po.no + " এর পরিশোধ", { branchId: po.branchId });
    if (tx) txs.push(tx);
    return { invoice: po, txs: txs };
  }
  /* বিক্রয় ইনভয়েজ তৈরি (পুরনো saveSale-এর নতুন-পথ; স্টক-গার্ড validateEntry-তে) */
  function buildSale(D, input, opts) {
    opts = opts || {};
    var items = cleanItems(input.items, D), costs = cleanCosts(input.costs);
    var draft = { items: items, costs: costs };
    var dcv = round2(input.dc != null ? num(input.dc) : invoiceDiscount(input.dv, input.du === "%", tv(draft))); /* v1.0.16 (#14) */
    var so = {
      id: input.id || uid(), no: input.no || nextNo(D, "s", opts.code || ""),
      d: input.d || todayStr(), who: canon(input.who || "", partyNames(arr(D, "s"))),
      ph: nm(input.ph || ""), ad: nm(input.ad || ""), items: items, costs: costs, pm: 1, dc: dcv,
      branchId: input.branchId || MAIN_BRANCH
    };
    /* v1.0.13: কে ইনভয়েজ বানালেন (কর্মীভিত্তিক বিক্রয় রিপোর্টের জন্য) */
    if (opts.byId) so.byId = opts.byId;
    if (opts.by) so.by = opts.by;
    if (num(input.dlv) > 0) so.dlv = round2(num(input.dlv));
    if (input.dueDate) so.dueDate = input.dueDate;
    if (input.src) so.src = input.src;
    if (input.webOrderId) so.webOrderId = input.webOrderId;
    /* v1.0.10: ডেলিভারির ধরন + লেবেল স্ন্যাপশট (বাধ্যতামূলক — validateEntry যাচাই করে) */
    applyDeliveryToSale(D, so, input);
    /* v1.0.7: কোন ব্যাচ থেকে কত গেল তা লাইনে লিখে রাখা (ba) — রিটার্নে ওই ব্যাচেই ফেরত যাবে */
    attachSaleAllocations(D, so);
    var txs = [];
    var t1 = buildTx("in", mediumKey(D, input.spm || input.pm || "নগদ"), Math.min(num(input.paid), st(so) + dlv(so)), so.d, "s", so.id, so.no + " এর প্রাপ্তি", { branchId: so.branchId });
    if (t1) txs.push(t1);
    var t2 = buildTx("out", mediumKey(D, input.scm || "নগদ"), tc(so), so.d, "c", so.id, so.no + " এর বিক্রির খরচ", { branchId: so.branchId });
    if (t2) txs.push(t2);
    return { invoice: so, txs: txs };
  }
  /* বিক্রয় এডিটে বিক্রির-খরচ লেনদেন পুনঃতৈরি (পুরনো আচরণ) */
  function rebuildSaleCostTx(D, o, medium) {
    var removed = arr(D, "t").filter(function (t) { return t.ref === o.id && t.rk === "c"; });
    D.t = D.t.filter(function (t) { return !(t.ref === o.id && t.rk === "c"); });
    var tx = addTx(D, "out", mediumKey(D, medium || (removed[0] && removed[0].m) || "নগদ"), tc(o), o.d, "c", o.id, o.no + " এর বিক্রির খরচ", { branchId: branchOf(o) });
    return { removed: removed, tx: tx };
  }
  /* v1.0.16 (#7): পণ্যের প্রথম ক্রয়ের তারিখ ও পেছনের-তারিখের বিক্রি শনাক্ত।
   * নিয়ম (অডিটের ক্ষেত্র): বিক্রির তারিখ ওই পণ্যের প্রথম ক্রয়ের তারিখের
   * আগে হলে "পেছনের তারিখ" — বিক্রি চলবে, কিন্তু সতর্কতা + তালিকায় চিহ্ন। */
  function firstPurchaseDate(D, name) {
    var key = nk(name), best = "";
    arr(D, "p").forEach(function (p) {
      if ((p.items || []).some(function (x) { return nk(x.i) === key; })) {
        if (!best || String(p.d) < best) best = String(p.d || "");
      }
    });
    return best;
  }
  function saleBackdatedItems(D, sale) {
    if (!sale || !sale.d) return [];
    var out = [];
    (sale.items || []).forEach(function (x) {
      var fp = firstPurchaseDate(D, x.i);
      if (fp && String(sale.d) < fp) out.push({ i: x.i, firstPurchase: fp });
    });
    return out;
  }
  function isBackdatedSale(D, sale) { return saleBackdatedItems(D, sale).length > 0; }
  /* v1.0.27 (Phase 2, F): পণ্যের শেষ ক্রয়দর (তারিখ, তারপর তালিকার ক্রম) */
  function lastPurchaseRate(D, name, opts) {
    opts = opts || {};
    var key = nk(name), best = null;
    arr(D, "p").forEach(function (p, idx) {
      if (opts.excludeId && p.id === opts.excludeId) return;
      if (opts.beforeDate && String(p.d || "") > String(opts.beforeDate)) return;
      (p.items || []).forEach(function (x) {
        if (nk(x.i) !== key) return;
        var cand = { rate: num(x.u), d: p.d || "", no: p.no || "", id: p.id, idx: idx };
        if (!best || cand.d > best.d || (cand.d === best.d && cand.idx >= best.idx)) best = cand;
      });
    });
    return best;
  }
  function priceChangeAlerts(D, items, opts) {
    opts = opts || {};
    var out = [], seen = {};
    (items || []).forEach(function (x) {
      if (!x.i || seen[nk(x.i)]) return;
      seen[nk(x.i)] = 1;
      var last = lastPurchaseRate(D, x.i, opts);
      if (last && Math.abs(num(x.u) - last.rate) > 0.004) {
        out.push({ i: x.i, last: last.rate, now: num(x.u), lastDate: last.d, no: last.no,
          msg: "আগের বার " + fmtMoney(last.rate, settingsOf(D)) + ", এবার " + fmtMoney(num(x.u), settingsOf(D)) });
      }
    });
    return out;
  }
  /* v1.0.27 (Phase 2, E): একই সরবরাহকারী + একই তারিখ + একই মোটের পুরনো ক্রয় */
  function duplicatePurchase(D, q) {
    q = q || {};
    var total = num(q.total), whoKey = nk(q.who || "");
    if (!whoKey || !q.d || !(total > 0)) return null;
    var found = null;
    arr(D, "p").forEach(function (p) {
      if (found) return;
      if (q.excludeId && p.id === q.excludeId) return;
      if (String(p.d || "") !== String(q.d)) return;
      if (nk(p.who || "") !== whoKey) return;
      if (Math.abs(round2(st(p) + tc(p)) - total) <= 1) found = p;
    });
    return found;
  }
  /* v1.0.27 (Phase 2, G): ঘাটতির লাইন ও দাবি-নোট */
  function purchaseShortages(p) {
    var out = [];
    ((p && p.items) || []).forEach(function (x) {
      var rq = recvQtyOf(x), q = num(x.q);
      if (rq < q) out.push({ i: x.i, q: q, rq: rq, short: round2(q - rq), rate: num(x.u), amount: round2((q - rq) * num(x.u)) });
    });
    return out;
  }
  function shortageClaimNote(p) {
    var sh = purchaseShortages(p);
    if (!sh.length) return "";
    var S = settingsOf({});
    return "ঘাটতি: " + sh.map(function (x) {
      return x.i + " " + fmtNum(x.short, S) + "টি (বিল " + fmtNum(x.q, S) + ", পেয়েছি " + fmtNum(x.rq, S) + ")";
    }).join("; ") + " — দাবি বাকি";
  }
  function pendingShortageClaims(D, who) {
    var whoKey = who ? nk(who) : "";
    return arr(D, "p").filter(function (p) {
      if (p.claimSettled) return false;
      if (whoKey && nk(p.who || "") !== whoKey) return false;
      return purchaseShortages(p).length > 0;
    }).map(function (p) {
      return { id: p.id, no: p.no, d: p.d, who: p.who, branchId: branchOf(p), claimNote: p.claimNote || shortageClaimNote(p), shortages: purchaseShortages(p) };
    }).sort(function (a, b) { return String(b.d || "").localeCompare(String(a.d || "")); });
  }
  /* v1.0.27 (Phase 2, I): সরবরাহকারীর বিলের ছবি (নতুন আগে) */
  function supplierBillPhotos(D, who) {
    var whoKey = nk(who || "");
    return arr(D, "p").filter(function (p) { return p.billPhoto && (!whoKey || nk(p.who || "") === whoKey); })
      .map(function (p) { return { id: p.id, no: p.no, d: p.d, who: p.who, total: round2(st(p) + tc(p)), billPhoto: p.billPhoto, branchId: branchOf(p) }; })
      .sort(function (a, b) { return String(b.d || "").localeCompare(String(a.d || "")); });
  }
  /* পরবর্তী পেমেন্ট (পুরনো payDlg হুবহু) */
  function buildPayment(D, k, o, input) {
    input = input || {};
    var due = dueOfInvoice(D, k, o), ad = Math.abs(due);
    var inn = (k === "s") === (due > 0), rk = due > 0 ? k : k + "r";
    var ttl = k === "s" ? (due > 0 ? "টাকা গ্রহণ" : "ক্রেতাকে ফেরত") : (due > 0 ? "টাকা পরিশোধ" : "সরবরাহকারীর কাছ থেকে ফেরত");
    /* v1.0.16 (#5): বকেয়ার বেশি দিলে নীরবে কাটা হয় না — excess আলাদা করে
     * ফেরত যায়; স্টোর/UI নিশ্চিতকরণ ছাড়া সেভ করে না। */
    var entered = round2(num(input.amount));
    var a = Math.min(entered, ad);
    var excess = round2(entered - a);
    var tx = buildTx(inn ? "in" : "out", mediumKey(D, input.medium || "নগদ"), a, input.d || todayStr(), rk, o.id, o.no + " — " + ttl, { branchId: branchOf(o) });
    return { tx: tx, due: due, title: ttl, amount: a, entered: entered, excess: excess > 0 ? excess : 0, overpay: excess > 0.004 };
  }
  /* সাধারণ খরচ তৈরি (পুরনো esave হুবহু) */
  function buildExpense(D, input) {
    /* v1.0.16 (#8): branchId "" মানে সাধারণ খরচ (কোনো শাখার নয়); না দিলে প্রধান শাখা */
    var eo = { id: input.id || uid(), d: input.d || todayStr(), c: input.c, n: nm(input.n || ""), a: round2(num(input.a)), branchId: input.branchId !== undefined ? input.branchId : MAIN_BRANCH };
    var tx = buildTx("out", mediumKey(D, input.medium || "নগদ"), eo.a, eo.d, "e", eo.id, "খরচ: " + eo.c, { branchId: eo.branchId });
    return { expense: eo, tx: tx };
  }
  /* খরচ এডিট (পুরনো editExp: e ও তার লেনদেন একসঙ্গে বদলায়) */
  function editExpense(D, e, input) {
    if (e.fn) return { ok: false, error: "এটি ঋণ-বিনিয়োগের সুদ। ঋণ-বিনিয়োগ ট্যাব থেকে বদলান।" };
    var a = round2(num(input.a)); if (!(a > 0)) return { ok: false, error: "টাকার অঙ্ক দিন।" };
    var before = clone(e);
    e.d = input.d || e.d; e.c = input.c || e.c; e.a = a; e.n = nm(input.n || "");
    if (input.branchId !== undefined) e.branchId = input.branchId;
    var t = arr(D, "t").find(function (x) { return x.ref === e.id && x.rk === "e"; });
    if (t) { t.a = a; t.d = e.d; if (input.medium) t.m = mediumKey(D, input.medium); t.n = "খরচ: " + e.c; if (input.branchId !== undefined) t.branchId = input.branchId; }
    return { ok: true, before: before, expense: e, tx: t || null };
  }
  /* লেনদেন এডিট (পুরনো editTx: শুধু তারিখ/টাকা/মাধ্যম/বিবরণ) */
  function editTx(D, t, input) {
    var a = round2(num(input.a)); if (!(a > 0)) return { ok: false, error: "টাকার অঙ্ক দিন।" };
    var before = clone(t);
    t.d = input.d || t.d; t.a = a; if (input.medium) t.m = mediumKey(D, input.medium); t.n = nm(input.n || "");
    /* v1.0.26: শাখা বদল — ম্যানুয়াল লেনদেনের শাখা এডিটে সরানো যায় */
    if (input.branchId !== undefined) t.branchId = input.branchId;
    return { ok: true, before: before, tx: t };
  }
  function txEditable(t) {
    if (t && t.dsettle) return false; /* ডেলিভারি প্রাপ্তি ডেলিভারি হিসাব থেকেই বদলাতে/মুছতে হবে */
    return ((["inv", "dr", "o"].indexOf(t.rk) >= 0 && !t.ref) || ["s", "sr", "p", "pr"].indexOf(t.rk) >= 0);
  }
  /* ম্যানুয়াল লেনদেন (পুরনো tsave হুবহু) */
  function buildManualTx(D, input) {
    var a = round2(num(input.amount)), kind = input.kind, m = mediumKey(D, input.medium || "নগদ"), d = input.d || todayStr(), n = nm(input.n || "");
    var branchId = input.branchId || MAIN_BRANCH;
    if (!(a > 0)) return { txs: [], error: "টাকার অঙ্ক দিন।" };
    if (kind === "tr") {
      var to = mediumKey(D, input.to || "ব্যাংক");
      if (to === m) return { txs: [], error: "দুটি আলাদা মাধ্যম বাছুন।" };
      return { txs: [
        buildTx("out", m, a, d, "o", "", "ট্রান্সফার → " + to + (n ? ": " + n : ""), { branchId: branchId }),
        buildTx("in", to, a, d, "o", "", "ট্রান্সফার ← " + m + (n ? ": " + n : ""), { branchId: branchId })
      ], warning: null };
    }
    var mp = { inv: ["in", "inv", "মালিকের বিনিয়োগ"], draw: ["out", "dr", "মালিকের উত্তোলন"], in: ["in", "o", "জমা"], out: ["out", "o", "উত্তোলন"] }[kind];
    if (!mp) return { txs: [], error: "ধরন সঠিক নয়।" };
    var warning = mp[0] === "out" && mediumBalance(D, m, branchId) < a ? "এই মাধ্যমে এখন " + fmtMoney(mediumBalance(D, m, branchId), settingsOf(D)) + " আছে।" : null;
    return { txs: [buildTx(mp[0], m, a, d, mp[1], "", n || mp[2], { branchId: branchId })], warning: warning };
  }
  /* স্টক সমন্বয় তৈরি/এডিট গার্ড (পুরনো asave/editAdj) */
  function buildAdjustment(D, input) {
    var o = { id: input.id || uid(), d: input.d || todayStr(), i: input.i, q: num(input.q), n: nm(input.n || ""), branchId: input.branchId || MAIN_BRANCH };
    if (input.sc) o.sc = input.sc;
    /* v1.0.27: প্রাথমিক স্টক এন্ট্রি — open=1, u=একক ক্রয়মূল্য */
    if (input.open) { o.open = 1; o.u = num(input.u); }
    return o;
  }
  function adjustmentGuard(D, i, q, editing, branchId) {
    /* v1.0.27: প্রাথমিক স্টক ঢোকে — স্টকের সীমা প্রযোজ্য নয় */
    if (editing && editing.open) return "";
    var left;
    if (branchId !== undefined && branchId !== null) {
      /* v1.0.26: শাখা অনুযায়ী স্টক — একই শাখায় এডিট হলে আগের পরিমাণ
       * ফেরত ধরা হয়; শাখা বদলালে গন্তব্য শাখার স্টকেই মিলতে হবে */
      left = stockOf(D, i, branchId);
      if (editing && editing.i === i && branchOf(editing) === branchId) left += num(editing.q);
    } else {
      var m = calc(D); left = m[i] ? m[i].left : 0;
      if (editing && editing.i === i) left += num(editing.q);
    }
    if (num(q) > left) return "স্টকে মাত্র " + fmtNum(left, settingsOf(D)) + " আছে।";
    return "";
  }
  /* ইনভয়েজ এডিটের স্টক-গার্ড (পুরনো stockCheckEdit হুবহু)।
   * v1.0.32: শাখা-সচেতন — এডিটে শাখা বদলালে নতুন শাখার স্টকেই
   * মিলতে হবে (আগে শুধু মিলিত স্টক দেখত, ফলে অন্য শাখার স্টক
   * দিয়ে বিল সরানো যেত ও শাখার স্টক ঋণাত্মক হতো)। টাকার সূত্র
   * অপরিবর্তিত — এটা শুধু যাচাই। */
  function stockCheckEdit(D, k, o, items, newBranch) {
    var m = calc(D), oldQ = {}, newQ = {}, bad = [];
    var oldBranch = branchOf(o), nb = newBranch || oldBranch;
    var mNew = calc(D, { branchId: nb }), mOld = calc(D, { branchId: oldBranch });
    (o.items || []).forEach(function (x) { oldQ[x.i] = (oldQ[x.i] || 0) + (k === "p" ? recvQtyOf(x) : num(x.q)); });
    (items || []).forEach(function (x) { newQ[x.i] = (newQ[x.i] || 0) + (k === "p" ? recvQtyOf(x) : num(x.q)); });
    var keys = {};
    Object.keys(oldQ).forEach(function (i) { keys[i] = 1; }); Object.keys(newQ).forEach(function (i) { keys[i] = 1; });
    Object.keys(keys).forEach(function (i) {
      var oq = oldQ[i] || 0, nq = newQ[i] || 0, rq = retQ(D, o, i), left = m[i] ? m[i].left : 0;
      if (nq < rq) bad.push(i + ": " + fmtNum(rq, settingsOf(D)) + " ফেরত দেওয়া আছে, তাই এর কম করা যাবে না");
      var delta = k === "p" ? nq - oq : oq - nq;
      if (left + delta < -EPS.stock) bad.push(i + ": স্টক ঋণাত্মক হয়ে যাবে (এখন " + fmtNum(left, settingsOf(D)) + ")");
      if (hasBranches(D)) {
        var leftNew = mNew[i] ? mNew[i].left : 0;
        var afterNew = k === "p"
          ? leftNew - (oldBranch === nb ? oq : 0) + nq
          : leftNew + (oldBranch === nb ? oq : 0) - nq;
        if (afterNew < -EPS.stock) bad.push(i + ": " + branchName(D, nb) + " শাখায় স্টক ঋণাত্মক হয়ে যাবে (ওই শাখায় এখন " + fmtNum(leftNew, settingsOf(D)) + ")");
        if (oldBranch !== nb && k === "p") {
          var leftOld = mOld[i] ? mOld[i].left : 0;
          if (leftOld - oq < -EPS.stock) bad.push(i + ": বিল সরালে " + branchName(D, oldBranch) + " শাখায় স্টক ঋণাত্মক হয়ে যাবে (ওই শাখায় এখন " + fmtNum(leftOld, settingsOf(D)) + ")");
        }
      }
    });
    return bad.join("; ");
  }
  function saleStockGuard(D, items, branchId) {
    var m = calc(D, branchId ? { branchId: branchId } : {}), need = {};
    (items || []).forEach(function (x) { need[x.i] = (need[x.i] || 0) + num(x.q); });
    var bad = Object.keys(need).filter(function (i) { return !m[i] || need[i] > m[i].left; });
    if (!bad.length) return "";
    return "স্টক কম: " + bad.map(function (i) { return i + " (আছে " + fmtNum(m[i] ? m[i].left : 0, settingsOf(D)) + ")"; }).join(", ");
  }

  /* ---------------- রিটার্ন (পুরনো retDlg হুবহু) ---------------- */
  function returnUnitValues(o) {
    var t = tv(o), g = {};
    (o.items || []).forEach(function (x) {
      var e = g[x.i] || (g[x.i] = { q: 0, v: 0 });
      e.q += num(x.q); e.v += lv(x) * (t ? 1 - dc(o) / t : 1);
    });
    Object.keys(g).forEach(function (i) { g[i].u = g[i].q ? g[i].v / g[i].q : 0; });
    return g;
  }
  function returnRows(D, k, o, editingReturn) {
    /* v1.0.32: ক্রয় রিটার্নের সর্বোচ্চ বিলের শাখার স্টকেই সীমিত
     * (আগে মিলিত স্টক — অন্য শাখার মাল দিয়ে রিটার্ন হতো)। */
    var m = calc(D, { branchId: branchOf(o) }), g = returnUnitValues(o);
    function eq(i) { return editingReturn ? (editingReturn.items || []).filter(function (x) { return x.i === i; }).reduce(function (a, x) { return a + num(x.q); }, 0) : 0; }
    return Object.keys(g).map(function (i) {
      var e = g[i], done = retQ(D, o, i) - eq(i);
      var mx = Math.max(0, Math.min(e.q - done, k === "p" ? (m[i] ? m[i].left : 0) + eq(i) : 1e12));
      return { i: i, tot: e.q, done: done, mx: mx, u: e.u, q0: eq(i) };
    });
  }
  function returnCash(D, k, o, V) {
    var db = dueOfInvoice(D, k, o);
    var credit = Math.min(V, Math.max(db, 0));
    var need = round2(V - credit);
    return { dueBefore: db, credit: credit, need: need };
  }
  function buildReturn(D, k, o, input, opts) {
    opts = opts || {};
    var rows = returnRows(D, k, o, input.editingReturn || null);
    var byI = {}; rows.forEach(function (r) { byI[r.i] = r; });
    var items = [];
    (input.items || []).forEach(function (x) {
      var r = byI[x.i]; if (!r) return;
      var q = Math.min(r.mx, Math.max(0, num(x.q)));
      if (q > 0) items.push({ i: x.i, q: q, v: round2(q * r.u) });
    });
    if (!items.length) return { ok: false, error: "কমপক্ষে একটি পণ্যের ফেরত পরিমাণ দিন।" };
    var V = round2(items.reduce(function (a, x) { return a + x.q * byI[x.i].u; }, 0));
    if (input.editingReturn) {
      var er = input.editingReturn, before = clone(er);
      er.items = items; er.d = input.d || er.d; er.note = nm(input.note || "");
      return { ok: true, ret: er, before: before, tx: null, V: V, edited: true };
    }
    var cash = returnCash(D, k, o, V);
    var ret = {
      id: uid(), no: nextNo(D, k === "s" ? "sr" : "pr", opts.code || ""), k: k,
      ref: o.id, refno: o.no, who: o.who || "", ph: o.ph || "", ad: o.ad || "",
      d: input.d || todayStr(), note: nm(input.note || ""), items: items, branchId: branchOf(o)
    };
    var tx = buildTx(k === "s" ? "out" : "in", mediumKey(D, input.medium || "নগদ"),
      Math.min(num(input.cash), cash.need), ret.d, k === "s" ? "sr" : "pr", o.id,
      ret.no + (k === "s" ? " এর ফেরত টাকা" : " এর ফেরত প্রাপ্তি"), { rr: ret.id, branchId: ret.branchId });
    return { ok: true, ret: ret, tx: tx, V: V, credit: cash.credit, need: cash.need, dueBefore: cash.dueBefore };
  }

  /* ---------------- fund প্রয়োগ (পুরনো fundApply: মুছে পুনরায় তৈরি) ---------------- */
  function fundTxSet(D, f) {
    var rk = { inv: "inv", loan: "loan", invr: "dr", loanr: "lr" }[f.ty];
    var inn = f.ty === "inv" || f.ty === "loan";
    var p = arr(D, "u").find(function (x) { return x.id === f.pt; }), pn = p ? p.n : "মালিক";
    var txs = [], expense = null;
    var t1 = buildTx(inn ? "in" : "out", mediumKey(D, f.m), num(f.a), f.d, rk, f.id, TYN[f.ty] + ": " + pn, { id: IDS.fundTx(f.id), pt: f.pt || "", branchId: branchOf(f) });
    if (t1) txs.push(t1);
    if (num(f.int) > 0) {
      expense = { id: IDS.fundIntExpense(f.id), d: f.d, c: INTHEAD, n: "সুদ/অতিরিক্ত: " + pn, a: num(f.int), fn: f.id, branchId: branchOf(f) };
      var t2 = buildTx("out", mediumKey(D, f.m), num(f.int), f.d, "e", expense.id, "সুদ/অতিরিক্ত: " + pn, { id: IDS.fundIntTx(f.id), branchId: branchOf(f) });
      if (t2) txs.push(t2);
    }
    return { txs: txs, expense: expense, removeTxRefs: [f.id, IDS.fundIntExpense(f.id)], removeExpenseId: IDS.fundIntExpense(f.id) };
  }
  function applyFund(D, f) {
    var set = fundTxSet(D, f);
    var removedTx = arr(D, "t").filter(function (t) { return set.removeTxRefs.indexOf(t.ref) >= 0; });
    D.t = D.t.filter(function (t) { return set.removeTxRefs.indexOf(t.ref) < 0; });
    var removedExpense = null;
    if (arr(D, "e").some(function (x) { return x.id === set.removeExpenseId; })) {
      removedExpense = D.e.find(function (x) { return x.id === set.removeExpenseId; });
      D.e = D.e.filter(function (x) { return x.id !== set.removeExpenseId; });
    }
    if (set.expense) { ensureHead(D, INTHEAD); D.e.push(set.expense); }
    set.txs.forEach(function (t) { D.t.push(t); });
    return { removedTx: removedTx, removedExpense: removedExpense, txs: set.txs, expense: set.expense };
  }
  /* সম্পদের লেনদেন (পুরনো assetTx: মুছে পুনরায় তৈরি) */
  function assetTxSet(D, a) {
    var txs = [];
    var t1 = buildTx("out", mediumKey(D, a.m), num(a.cost), a.d, "fa", a.id, "স্থায়ী সম্পদ ক্রয়: " + a.n, { id: IDS.assetTx(a.id), branchId: branchOf(a) });
    if (t1) txs.push(t1);
    if (a.st === "sold" && num(a.sp) > 0) {
      var t2 = buildTx("in", mediumKey(D, a.sm || a.m), num(a.sp), a.ed, "fas", a.id, "স্থায়ী সম্পদ বিক্রি: " + a.n, { id: IDS.assetSaleTx(a.id), branchId: branchOf(a) });
      if (t2) txs.push(t2);
    }
    return txs;
  }
  function applyAssetTx(D, a) {
    var removed = arr(D, "t").filter(function (t) { return t.ref === a.id; });
    D.t = D.t.filter(function (t) { return t.ref !== a.id; });
    var txs = assetTxSet(D, a);
    txs.forEach(function (t) { D.t.push(t); });
    return { removed: removed, txs: txs };
  }
  /* স্থায়ী খরচ পরিশোধ (পুরনো fxPay হুবহু) */
  function fxPay(D, fx, mon, a, m, date) {
    var id = IDS.fxExpense(fx.id, mon);
    if (arr(D, "e").some(function (x) { return x.id === id; }) || !(num(a) > 0)) return null;
    /* v1.0.13: স্থায়ী খরচে শাখা বাছা না থাকলে branchId খালি থাকে —
     * ওই খরচ শুধু সব-শাখা-মিলিয়ে দৃশ্যে গণনা হয় (expInScope)। */
    var e = { id: id, d: date, c: fx.c, n: fx.n || "স্থায়ী খরচ", a: round2(num(a)), fx: fx.id, fm: mon, branchId: fx.branchId || "" };
    D.e.push(e);
    var tx = addTx(D, "out", mediumKey(D, m), num(a), date, "e", id, "খরচ: " + fx.c + " (" + mon + ")", { id: IDS.fxTx(fx.id, mon), branchId: e.branchId });
    return { expense: e, tx: tx };
  }
  function runAuto(D, today) {
    var created = [];
    runAutoList(D, today).forEach(function (it) {
      var r = fxPay(D, it.fx, it.mon, it.amount, it.medium, it.date);
      if (r) created.push(r);
    });
    return created;
  }

  /* ======================================================================
   * মোছার cascade (পুরনো delRec 1046 হুবহু + নতুন কালেকশন)
   * ফেরত: {ok, error?, removed:[{k,id}], records:[{k,record}]}
   * ==================================================================== */
  function deleteRecord(D, k, id) {
    var o = arr(D, k).find(function (x) { return x.id === id; });
    if (k === "e" && o && o.fn) return { ok: false, error: "এটি ঋণ-বিনিয়োগের সুদ। ঋণ-বিনিয়োগ ট্যাব থেকে বদলান বা মুছুন।" };
    if (k === "u" && arr(D, "n").some(function (f) { return f.pt === id; })) return { ok: false, error: "এই পক্ষের লেনদেন আছে, তাই মুছা যাবে না।" };
    if (k === "employees" && o && arr(D, "payroll").some(function (p) { return p.employeeId === id; })) {
      return { ok: false, error: "এই কর্মচারীর বেতনের রেকর্ড আছে, তাই মুছা যাবে না।" };
    }
    /* v1.0.16 (#9): ইতিহাস থাকা পণ্য মোছা যাবে না — লুকিয়ে (archive) রাখতে হবে,
     * যাতে পুরনো বিল/স্টক রিপোর্টের হিসাব না ভাঙে। */
    if (k === "k" && o && productUsed(D, o.n)) {
      var hc = productHistoryCounts(D, o.n);
      return { ok: false, code: "product-has-history", error: "«" + o.n + "» পণ্যের ইতিহাস আছে (ক্রয় " + hc.purchases + "টি, বিক্রয় " + hc.sales + "টি বিলে) — মোছা যাবে না। পণ্যটি লুকিয়ে রাখুন, তাহলে বাছাইয়ের তালিকায় আসবে না কিন্তু পুরনো হিসাব ঠিক থাকবে।" };
    }
    /* প্রথমে cascade-সহ মোছার তালিকা জোগাড় (D এখনো বদলানো হয়নি) */
    var targets = [];
    function tg(kk, rec) { if (rec && !targets.some(function (x) { return x.k === kk && x.record.id === rec.id; })) targets.push({ k: kk, record: rec }); }
    if (k === "payroll" && o) tg("e", arr(D, "e").find(function (x) { return x.id === IDS.payrollExpense(id); }));
    /* v1.0.10: ডেলিভারি প্রাপ্তি ↔ তার লেনদেন একসঙ্গে মোছে; বিল মুছলে
     * ওই বিলের প্রাপ্তির রেকর্ডও মোছে (লেনদেন ref=id প্যাটার্নেই পড়ে)। */
    if (k === "dsettle" && o) tg("t", arr(D, "t").find(function (x) { return x.id === o.txId; }));
    if (k === "t" && o && o.dsettle) tg("dsettle", arr(D, "dsettle").find(function (x) { return x.id === o.dsettle; }));
    if (k === "s") arr(D, "dsettle").filter(function (x) { return x.saleId === id; }).forEach(function (x) { tg("dsettle", x); });
    if (k === "cheques" && o && o.txId) tg("t", arr(D, "t").find(function (x) { return x.id === o.txId; }));
    if (k === "transfers" && o) arr(D, "t").filter(function (t) { return t.tr === id; }).forEach(function (t) { tg("t", t); });
    if (k === "stockCounts" && o) arr(D, "a").filter(function (a) { return a.sc === id; }).forEach(function (a) { tg("a", a); });
    var rs = k === "r" ? [id] : arr(D, "r").filter(function (r) { return r.ref === id; }).map(function (r) { return r.id; });
    rs.forEach(function (x) { tg("r", arr(D, "r").find(function (r) { return r.id === x; })); });
    var fi = IDS.fundIntExpense(id);
    arr(D, "t").filter(function (t) { return t.ref === id || t.ref === fi || rs.indexOf(t.rr) >= 0; }).forEach(function (t) { tg("t", t); });
    if (k === "n") tg("e", arr(D, "e").find(function (x) { return x.id === fi; }));
    if (k === "payroll") tg("t", arr(D, "t").find(function (t) { return t.id === IDS.payrollTx(id); })); /* বেতনের লেনদেন ref=pr_<id> উপরের প্যাটার্নে পড়ে না */
    if (k !== "r" && Array.isArray(D[k]) && o) tg(k, o);
    /* v1.0.7: মাস লক — মূল রেকর্ড বা cascade-এর যেকোনো রেকর্ড (পরিশোধ/রিটার্নসহ)
     * লক করা মাসে পড়লে মোছা আটকায় (এডিটের লক-বার্তার একই ধাঁচে) */
    var lockedHit = targets.find(function (x) { return x.record && x.record.d && isMonthLocked(D, x.record.d); });
    if (lockedHit) {
      return { ok: false, code: "month-locked", error: monthOf(lockedHit.record.d) + " মাস লক করা আছে — এই মাসের এন্ট্রি মোছা যাবে না।" };
    }
    /* এবার প্রয়োগ */
    var removed = targets.map(function (x) { return { k: x.k, id: x.record.id }; });
    var records = targets.slice();
    var byKind = {};
    targets.forEach(function (x) { (byKind[x.k] = byKind[x.k] || {})[x.record.id] = 1; });
    Object.keys(byKind).forEach(function (kk) {
      if (Array.isArray(D[kk])) D[kk] = D[kk].filter(function (x) { return !byKind[kk][x.id]; });
    });
    return { ok: true, removed: removed, records: records, record: o || null };
  }

  /* ======================================================================
   * নাম বদল (পুরনো renameProduct/renameHead + নতুন কালেকশনে cascade)
   * ==================================================================== */
  function renameProduct(D, old, nw, opts) {
    opts = opts || {};
    var ex = prodNames(D).find(function (x) { return nk(x) === nk(nw) && x !== old; });
    var tgt = ex || nm(nw);
    if (ex && !opts.confirmMerge) return { ok: false, needsConfirm: true, target: ex, error: "\"" + ex + "\" নামে পণ্য আছে। দুটি এক হয়ে যাবে (স্টক ও ইনভয়েজ মিলে যাবে)।" };
    var changed = [];
    function touch(kk, rec) { changed.push({ k: kk, record: rec }); }
    [["p", arr(D, "p")], ["s", arr(D, "s")], ["r", arr(D, "r")], ["quotations", arr(D, "quotations")], ["challans", arr(D, "challans")], ["purchaseOrders", arr(D, "purchaseOrders")], ["transfers", arr(D, "transfers")], ["webOrders", arr(D, "webOrders")]].forEach(function (pair) {
      pair[1].forEach(function (o) {
        var c = 0;
        (o.items || []).forEach(function (x) { if (x.i === old) { x.i = tgt; c = 1; } });
        if (c) touch(pair[0], o);
      });
    });
    arr(D, "a").forEach(function (a) { if (a.i === old) { a.i = tgt; touch("a", a); } });
    arr(D, "stockCounts").forEach(function (sc) {
      var c = 0;
      (sc.lines || []).forEach(function (l) { if (l.i === old) { l.i = tgt; c = 1; } });
      if (c) touch("stockCounts", sc);
    });
    return { ok: true, target: tgt, merged: !!ex, changed: changed };
  }
  function renameHead(D, old, nw, opts) {
    opts = opts || {};
    var ex = heads(D).find(function (x) { return nk(x) === nk(nw) && x !== old; });
    var tgt = ex || nm(nw);
    if (ex && !opts.confirmMerge) return { ok: false, needsConfirm: true, target: ex, error: "\"" + ex + "\" নামে খাত আছে। দুটি এক হয়ে যাবে।" };
    var changed = [], removedHeads = [];
    arr(D, "e").forEach(function (e) { if (e.c === old) { e.c = tgt; changed.push({ k: "e", record: e }); } });
    ["p", "s"].forEach(function (kk) {
      arr(D, kk).forEach(function (o) { var c = 0; (o.costs || []).forEach(function (x) { if (x.n === old) { x.n = tgt; c = 1; } }); if (c) changed.push({ k: kk, record: o }); });
    });
    arr(D, "f").forEach(function (f) { if (f.c === old) { f.c = tgt; changed.push({ k: "f", record: f }); } });
    var rec = arr(D, "h").find(function (x) { return x.n === old; });
    if (rec) {
      if (ex) { D.h = D.h.filter(function (x) { return x !== rec; }); removedHeads.push(rec); }
      else { rec.n = tgt; changed.push({ k: "h", record: rec }); }
    } else if (!ex) {
      var nh = { id: uid(), n: tgt }; D.h.push(nh); changed.push({ k: "h", record: nh });
    }
    return { ok: true, target: tgt, merged: !!ex, changed: changed, removedHeads: removedHeads };
  }
  function headUsed(D, n) {
    return arr(D, "e").some(function (e) { return e.c === n; }) ||
      ["p", "s"].some(function (k) { return arr(D, k).some(function (o) { return (o.costs || []).some(function (x) { return x.n === n; }); }); }) ||
      arr(D, "f").some(function (f) { return f.c === n; });
  }
  function productUsed(D, n) {
    var key = nk(n);
    function hasItems(list) { return (list || []).some(function (o) { return (o.items || []).some(function (x) { return nk(x.i) === key; }); }); }
    return hasItems(arr(D, "p")) || hasItems(arr(D, "s")) || hasItems(arr(D, "r")) ||
      arr(D, "a").some(function (a) { return nk(a.i) === key; }) ||
      hasItems(arr(D, "transfers")) || hasItems(arr(D, "quotations")) || hasItems(arr(D, "purchaseOrders")) ||
      arr(D, "stockCounts").some(function (sc) { return (sc.lines || []).some(function (l) { return nk(l.i) === key; }); });
  }
  function productHistoryCounts(D, n) {
    var key = nk(n);
    function cnt(list) { return (list || []).filter(function (o) { return (o.items || []).some(function (x) { return nk(x.i) === key; }); }).length; }
    return { purchases: cnt(arr(D, "p")), sales: cnt(arr(D, "s")), returns: cnt(arr(D, "r")) };
  }

  /* ---------------- ইতিহাসের snapshot (পুরনো snapOf হুবহু) ---------------- */
  function snapOf(D, k, o) {
    var S = settingsOf(D);
    function N(n) { return fmtNum(n, S); }
    function it(a) { return (a || []).map(function (x) { return x.i + "×" + N(x.q) + "@" + N(x.u) + (x.d ? "(−" + N(x.d) + ")" : ""); }).join("; "); }
    function cs(a) { return (a || []).map(function (x) { return (x.n || "?") + ":" + N(x.a); }).join("; "); }
    if (k === "p" || k === "s") {
      var snapPS = { "তারিখ": o.d, "পক্ষ": o.who || "", "মোবাইল": o.ph || "", "ঠিকানা": o.ad || "", "শাখা": branchName(D, branchOf(o)), "পণ্য": it(o.items), "খরচ": cs(o.costs), "ইনভয়েজ ডিসকাউন্ট": N(o.dc || 0) };
      if (k === "p") { snapPS["বিলের ছবি"] = o.billPhoto ? "আছে" : "নেই"; snapPS["ঘাটতির দাবি"] = (o.claimNote || "") + (o.claimSettled ? " (মিটেছে)" : ""); }
      return snapPS;
    }
    if (k === "e") return { "তারিখ": o.d, "খাত": o.c, "বিবরণ": o.n || "", "টাকা": N(o.a), "শাখা": o.branchId === "" ? "সাধারণ" : branchName(D, branchOf(o)) };
    if (k === "t") return { "তারিখ": o.d, "মাধ্যম": o.m, "টাকা": N(o.a), "শাখা": o.branchId === "" ? "সাধারণ" : branchName(D, branchOf(o)), "বিবরণ": o.n || "" };
    if (k === "r") return { "তারিখ": o.d, "শাখা": branchName(D, branchOf(o)), "পণ্য": (o.items || []).map(function (x) { return x.i + "×" + N(x.q); }).join("; "), "কারণ": o.note || "" };
    if (k === "a") return { "তারিখ": o.d, "পণ্য": o.i, "পরিমাণ": N(o.q), "ধরন": o.open ? "প্রাথমিক স্টক" : "সমন্বয়", "বিবরণ": o.n || "", "শাখা": branchName(D, branchOf(o)) };
    if (k === "f") return { "খাত": o.c, "টাকা": N(o.a), "প্রতি মাসের": String(o.day), "মাধ্যম": o.m, "বিবরণ": o.n || "", "অটো": o.auto ? "হ্যাঁ" : "না", "শাখা": o.branchId ? branchName(D, o.branchId) : "সাধারণ" };
    if (k === "k") return { "নাম": o.n, "পণ্য কোড": productCodeOf(o) || "",  "ক্যাটাগরি": o.category || "", "ব্র্যান্ড": o.brand || "", "একক": o.unit || "", "বিক্রয় মূল্য": N(o.sp || 0), "ক্রয় মূল্য": N(o.cp || 0), "কম স্টকের সীমা": N(o.min || 0) };
    if (k === "n") return { "তারিখ": o.d, "ধরন": TYN[o.ty], "টাকা": N(o.a), "সুদ/অতিরিক্ত": N(o.int || 0), "মাধ্যম": o.m, "বিবরণ": o.n || "", "শাখা": branchName(D, branchOf(o)) };
    if (k === "u") return { "নাম": o.n, "মোবাইল": o.ph || "", "ঠিকানা": o.ad || "" };
    if (k === "x") return { "নাম": o.n, "কেনার তারিখ": o.d, "দাম": N(o.cost), "আয়ুষ্কাল (বছর)": String(o.life), "অবশিষ্ট মূল্য": N(o.salv || 0), "অবস্থা": o.st === "on" ? "চালু" : o.st === "sold" ? "বিক্রি" : "বাতিল", "শাখা": branchName(D, branchOf(o)) };
    if (k === "khata") return { "তারিখ": o.d, "পক্ষ": o.who || "", "ধরন": o.k === "s" ? (o.dir === "give" ? "দিলাম/বেচা" : "পেলাম") : (o.dir === "receive" ? "পেলাম" : "দিলাম/পরিশোধ"), "টাকা": N(o.a), "মাধ্যম": o.m || "", "বিবরণ": o.n || "", "ছবি": o.photo ? "আছে" : "নেই", "শাখা": branchName(D, branchOf(o)) };
    /* v1.0.26: নতুন কালেকশনগুলোর ইতিহাসেও শাখা বদলের লাইন যাবে */
    if (k === "cheques") return { "তারিখ": o.d, "পক্ষ": o.party || "", "টাকা": N(o.amount), "অবস্থা": o.status || "", "শাখা": branchName(D, branchOf(o)), "বিবরণ": o.note || "" };
    if (k === "quotations" || k === "purchaseOrders") return { "তারিখ": o.d, "পক্ষ": o.who || "", "পণ্য": it(o.items), "শাখা": branchName(D, branchOf(o)), "বিবরণ": o.note || "" };
    if (k === "challans") return { "তারিখ": o.d, "পক্ষ": o.who || "", "শাখা": branchName(D, branchOf(o)), "বিবরণ": o.note || "" };
    if (k === "stockCounts") return { "তারিখ": o.d, "অবস্থা": o.status || "", "শাখা": branchName(D, branchOf(o)), "বিবরণ": o.note || "" };
    if (k === "employees") return { "নাম": o.name || "", "পদ": o.post || "", "বেতন": N(o.salary || 0), "শাখা": branchName(D, branchOf(o)) };
    if (k === "payroll") return { "তারিখ": o.d, "মাস": o.month || "", "টাকা": N(o.amount), "শাখা": branchName(D, branchOf(o)), "বিবরণ": o.note || "" };
    if (k === "cashClosings") return { "তারিখ": o.d, "গোনা টাকা": N(o.counted), "হিসাব অনুযায়ী": N(o.expected), "শাখা": branchName(D, branchOf(o)), "বিবরণ": o.note || "" };
    if (k === "bankRecons") return { "তারিখ": o.d, "মাধ্যম": o.medium || "", "শাখা": o.branchId ? branchName(D, o.branchId) : "সব শাখা মিলিয়ে" };
    if (k === "notes") return { "তারিখ": o.d, "শিরোনাম": o.title || "", "নোট": o.text || "", "শাখা": branchName(D, branchOf(o)) };
    return { "তথ্য": JSON.stringify(o) };
  }
  function refOf(k, o) { if (k === "khata") return (o && o.who) || ""; if (k === "notes") return (o && (o.title || o.d)) || ""; return (o && (o.no || o.n || o.c || o.i || o.d)) || ""; }
  function diffSnap(D, k, before, after) {
    var sb = snapOf(D, k, before), sa = snapOf(D, k, after), ch = [];
    Object.keys(sa).forEach(function (f) { if (sb[f] !== sa[f]) ch.push([f, sb[f], sa[f]]); });
    return ch;
  }

  /* ======================================================================
   * সার্চ: পক্ষ (মোবাইল + নাম), বিল নম্বর, গ্লোবাল (পুরনো gSearch ভিত্তি)
   * লেজার-গ্রুপিং নাম-ভিত্তিকই থাকে; মোবাইল শুধু খোঁজার জন্য।
   * ==================================================================== */
  function searchParties(D, query, opts) {
    opts = opts || {};
    var q = nz(query).trim();
    var qPhone = normPhone(query);
    var qWords = q.split(/\s+/).filter(Boolean);
    var rows = partySummary(D, opts.kind || null, opts.branchId || null).map(function (e) {
      return { k: e.k, kind: e.k === "s" ? "customer" : "supplier", name: e.n, ph: e.ph, ad: e.ad, due: e.due, total: e.tot, count: e.count, lastDate: e.lastDate, source: "invoice" };
    });
    arr(D, "u").forEach(function (u) {
      rows.push({ k: "u", kind: "fund", id: u.id, name: u.n, ph: u.ph || "", ad: u.ad || "", due: fundBalance(D, u.id, "loan") - fundBalance(D, u.id, "inv"), total: 0, count: arr(D, "n").filter(function (f) { return f.pt === u.id; }).length, lastDate: "", source: "fund" });
    });
    arr(D, "parties").forEach(function (p) {
      var ex = rows.find(function (r) { return nk(r.name) === nk(p.name) && (p.kind === "both" || r.kind === p.kind); });
      if (ex) { ex.partyId = p.id; if (!ex.ph && p.ph) ex.ph = p.ph; if (p.dueDate) ex.dueDate = p.dueDate; }
      else rows.push({ k: p.kind === "supplier" ? "p" : "s", kind: p.kind || "customer", partyId: p.id, name: p.name, ph: p.ph || "", ad: p.ad || "", due: 0, total: 0, count: 0, lastDate: "", dueDate: p.dueDate || "", source: "registry" });
    });
    if (!q && !qPhone) return rows;
    var scored = [];
    rows.forEach(function (r) {
      var rp = normPhone(r.ph);
      var phoneHit = qPhone && rp && (rp === qPhone || rp.indexOf(qPhone) === 0 || qPhone.indexOf(rp) === 0 || rp.indexOf(qPhone) >= 0);
      var hay = nz(r.name + " " + (r.ph || "") + " " + (r.ad || ""));
      var nameHit = qWords.length && qWords.every(function (w) { return hay.indexOf(w) >= 0; });
      if (phoneHit || nameHit) scored.push({ r: r, score: (rp && qPhone && rp === qPhone ? 100 : 0) + (phoneHit ? 50 : 0) + (nameHit ? 10 : 0) });
    });
    scored.sort(function (a, b) { return b.score - a.score || Math.abs(b.r.due) - Math.abs(a.r.due); });
    return scored.map(function (x) { return x.r; });
  }
  function sx(o) {
    return [o.no, o.d, o.who, o.ph, o.ad].concat((o.items || []).map(function (x) { return x.i + " " + x.q + " " + x.u; }))
      .concat((o.costs || []).map(function (x) { return (x.n || "") + " " + x.a; })).concat([st(o), tv(o)]).join(" ");
  }
  function searchBills(D, query, opts) {
    opts = opts || {};
    /* v1.0.16 (#1): শাখা-সীমা — opts.branchScope (array) বা opts.user থেকে;
     * সীমাবদ্ধ সদস্যের সার্চে অন্য শাখার বিল আসবে না। */
    var scope = opts.branchScope !== undefined ? opts.branchScope : (opts.user ? allowedBranches(D, opts.user) : null);
    function inScope(o) { return !scope || inBranchScope(branchOf(o), scope); }
    function trInScope(o) { return !scope || inBranchScope(o.fromBranch || MAIN_BRANCH, scope) || inBranchScope(o.toBranch || MAIN_BRANCH, scope); }
    var q = nz(query).trim(), qPhone = normPhone(query);
    var words = q.split(/\s+/).filter(Boolean);
    var out = [];
    function push(kind, o, total, due) {
      out.push({ kind: kind, id: o.id, no: o.no || "", d: o.d || "", who: o.who || "", ph: o.ph || "", total: total, due: due, branchId: branchOf(o), refno: o.refno || "" });
    }
    arr(D, "p").forEach(function (o) { if (inScope(o)) push("p", o, st(o) + tc(o), dueOfInvoice(D, "p", o)); });
    arr(D, "s").forEach(function (o) { if (inScope(o)) push("s", o, st(o) + dlv(o), dueOfInvoice(D, "s", o)); });
    arr(D, "r").forEach(function (o) { if (inScope(o)) push("r", o, (o.items || []).reduce(function (a, x) { return a + num(x.v); }, 0), null); });
    arr(D, "quotations").forEach(function (o) { if (inScope(o)) push("quotation", o, st(o), null); });
    arr(D, "challans").forEach(function (o) { if (inScope(o)) push("challan", o, num(o.total), null); });
    arr(D, "purchaseOrders").forEach(function (o) { if (inScope(o)) push("purchaseOrder", o, round2((o.items || []).reduce(function (a, x) { return a + lv(x); }, 0)), null); });
    arr(D, "transfers").forEach(function (o) { if (trInScope(o)) push("transfer", o, num(o.amount), null); });
    arr(D, "webOrders").forEach(function (o) { if (webOrderInScope(o, scope)) push("webOrder", o, round2(num(o.total)), null); });
    if (!words.length && !qPhone) return out.slice(0, opts.limit || 40);
    var res = out.filter(function (r) {
      var o = findBill(D, r.kind, r.id);
      var hay = nz((o ? sx(o) : "") + " " + r.no + " " + r.who + " " + r.ph + " " + r.d + " " + (r.refno || ""));
      var wordHit = words.every(function (w) { return hay.indexOf(w) >= 0; });
      var rp = normPhone(r.ph);
      var phoneHit = qPhone && rp && rp.indexOf(qPhone) >= 0;
      return wordHit || phoneHit;
    });
    return res.slice(0, opts.limit || 40);
  }
  function findBill(D, kind, id) {
    var map = { p: "p", s: "s", r: "r", quotation: "quotations", challan: "challans", purchaseOrder: "purchaseOrders", transfer: "transfers", webOrder: "webOrders" };
    var k = map[kind]; if (!k) return null;
    return arr(D, k).find(function (x) { return x.id === id; }) || null;
  }
  /* গ্লোবাল সার্চ — পুরনো gIndex/gSearch হুবহু (বহু-শব্দ AND, সর্বোচ্চ 40) */
  function searchAll(D, query, opts) {
    opts = opts || {};
    var S = settingsOf(D);
    function T(n) { return fmtMoney(n, S); }
    var r = [];
    arr(D, "p").forEach(function (o) { r.push({ k: "p", id: o.id, t: "ক্রয় ইনভয়েজ", l: o.no, s: o.d + " · " + (o.who || "—") + " · " + T(st(o) + tc(o)), x: sx(o) }); });
    arr(D, "s").forEach(function (o) { r.push({ k: "s", id: o.id, t: "বিক্রয় ইনভয়েজ", l: o.no, s: o.d + " · " + (o.who || "—") + " · " + T(st(o) + dlv(o)), x: sx(o) }); });
    arr(D, "r").forEach(function (o) { r.push({ k: "r", id: o.id, t: "রিটার্ন", l: o.no, s: o.d + " · " + (o.who || "—") + " · " + o.refno, x: [o.no, o.d, o.who, o.refno, o.note].concat((o.items || []).map(function (x) { return x.i + " " + x.q + " " + x.v; })).join(" ") }); });
    arr(D, "k").forEach(function (o) { r.push({ k: "k", id: o.id, t: "পণ্য", l: o.n, s: (o.unit || "") + (o.sp ? " · " + T(o.sp) : ""), x: [o.n, o.unit, o.sp, o.barcode || ""].join(" ") }); });
    arr(D, "e").forEach(function (o) { r.push({ k: "e", id: o.id, t: "খরচ", l: o.c, s: o.d + " · " + T(o.a) + (o.n ? " · " + o.n : ""), x: [o.c, o.n, o.d, o.a].join(" ") }); });
    arr(D, "t").forEach(function (o) { r.push({ k: "t", id: o.id, t: "টাকার লেনদেন", l: o.m + " " + (o.k === "in" ? "+" : "−") + T(o.a), s: o.d + (o.n ? " · " + o.n : ""), x: [o.m, o.n, o.d, o.a].join(" ") }); });
    arr(D, "a").forEach(function (o) { r.push({ k: "a", id: o.id, t: "স্টক সমন্বয়", l: o.i, s: o.d + " · " + fmtNum(o.q, S), x: [o.i, o.n, o.d, o.q].join(" ") }); });
    arr(D, "x").forEach(function (o) { r.push({ k: "x", id: o.id, t: "স্থায়ী সম্পদ", l: o.n, s: o.d + " · " + T(o.cost), x: [o.n, o.note, o.d, o.cost].join(" ") }); });
    arr(D, "n").forEach(function (o) { var p = arr(D, "u").find(function (u) { return u.id === o.pt; }); r.push({ k: "n", id: o.id, t: "ঋণ-বিনিয়োগ", l: (p ? p.n : "মালিক") + " — " + TYN[o.ty], s: o.d + " · " + T(o.a), x: [p ? p.n : "মালিক", p ? p.ph : "", TYN[o.ty], o.n, o.d, o.a].join(" ") }); });
    arr(D, "u").forEach(function (o) { r.push({ k: "u", id: o.id, t: "পক্ষ", l: o.n, s: o.ph || "", x: [o.n, o.ph, o.ad].join(" ") }); });
    arr(D, "f").forEach(function (o) { r.push({ k: "f", id: o.id, t: "স্থায়ী খরচ", l: o.c, s: T(o.a) + " · প্রতি মাসের " + o.day + " তারিখ", x: [o.c, o.n, o.a].join(" ") }); });
    arr(D, "quotations").forEach(function (o) { r.push({ k: "quotations", id: o.id, t: "কোটেশন", l: o.no, s: o.d + " · " + (o.who || "—"), x: sx(o) }); });
    arr(D, "challans").forEach(function (o) { r.push({ k: "challans", id: o.id, t: "চালান", l: o.no, s: o.d + " · " + (o.who || "—"), x: [o.no, o.d, o.who, o.ph, o.refNo].concat((o.items || []).map(function (x) { return x.i + " " + x.q; })).join(" ") }); });
    arr(D, "purchaseOrders").forEach(function (o) { r.push({ k: "purchaseOrders", id: o.id, t: "ক্রয় অর্ডার", l: o.no, s: o.d + " · " + (o.who || "—"), x: sx(o) }); });
    arr(D, "webOrders").forEach(function (o) { r.push({ k: "webOrders", id: o.id, t: "ওয়েবসাইট অর্ডার", l: String(o.extId || o.id), s: o.d + " · " + (o.who || "—"), x: [o.extId, o.d, o.who, o.ph].concat((o.items || []).map(function (x) { return x.i + " " + x.q; })).join(" ") }); });
    var q = nz(query).trim().split(/\s+/).filter(Boolean);
    if (!q.length) return [];
    var hits = r.filter(function (x) { return q.every(function (w) { return nz(x.x + " " + x.t + " " + x.l).indexOf(w) >= 0; }); });
    /* opts.user থাকলে শুধু ওই ব্যবহারকারীর দেখার অনুমতির kind (পুরনো kindV-এর মতো) */
    if (opts.user) hits = hits.filter(function (x) { return kindCanView(opts.user, x.k); });
    /* v1.0.16 (#1): শাখা-সীমা — সীমাবদ্ধ সদস্যের গ্লোবাল সার্চে অন্য শাখার
     * বিল/খরচ/লেনদেন আসবে না।
     * v1.0.17 (#1/#2/#3): ঋণ-বিনিয়োগ (n) ও স্থায়ী সম্পদ (x) ও স্থায়ী
     * খরচ (f)-ও শাখা-ছাঁকনিতে; সাধারণ খরচ (branchId "") সীমাবদ্ধ
     * সদস্যের সার্চে আসবে না (অঙ্ক দেখা যেত); ওয়েব অর্ডারে শাখা-বসানো-
     * হয়নি অর্ডার শুধু মালিক/সব-শাখার (webOrderInScope)। */
    var bScope = opts.branchScope !== undefined ? opts.branchScope : (opts.user ? allowedBranches(D, opts.user) : null);
    if (bScope) {
      var bMap = { p: "p", s: "s", r: "r", e: "e", t: "t", a: "a", n: "n", x: "x", f: "f", quotations: "quotations", challans: "challans", purchaseOrders: "purchaseOrders", webOrders: "webOrders" };
      hits = hits.filter(function (x) {
        var coll = bMap[x.k]; if (!coll) return true;
        var rec = arr(D, coll).find(function (o) { return o.id === x.id; });
        if (!rec) return true;
        if (x.k === "webOrders") return webOrderInScope(rec, bScope);
        if ((x.k === "e" || x.k === "t" || x.k === "f") && rec.branchId === "") return false; /* সাধারণ খরচ সীমাবদ্ধ সদস্যের নয় */
        return inBranchScope(branchOf(rec), bScope);
      });
    }
    return hits.slice(0, opts.limit || 40);
  }
  function findProductByBarcode(D, code) {
    /* v1.0.35: স্ক্যান/হাতে-লেখায় CH কোডও ধরে — শুধু CH-সহ কোড
     * (শুধু অঙ্ক নিলে বারকোডের ক্রমিকের সাথে গুলিয়ে যেত)। */
    var rawCh = String(code == null ? "" : code).trim();
    if (/^ch\d+$/i.test(rawCh)) return findProductByCode(D, rawCh);
    var c = normBarcode(code); if (!c) return null;
    var exact = arr(D, "k").find(function (p) { return p.barcode && normBarcode(p.barcode) === c; });
    if (exact) return exact;
    /* v1.0.10: সিরিয়ালে সাজানোর (renumber) আগের ছাপা লেবেল — পুরনো
     * কোডের alias (সেটিংসে সংরক্ষিত) দিয়ে সঠিক পণ্য খোলে। alias
     * ক্রমিক-মিলের আগে, কারণ সাজানোর পর ওই ক্রমিক অন্য পণ্যের হতে পারে। */
    var aliases = barcodeAliasesOf(D);
    var byAlias = function (pid) { return pid ? arr(D, "k").find(function (p) { return p.id === pid; }) || null : null; };
    var hit = byAlias(aliases[c]);
    if (hit) return hit;
    var info = autoBarcodeInfo(c);
    if (info) { hit = byAlias(aliases["ser:" + info.serial]); if (hit) return hit; }
    /* v1.0.7: পুরনো ছাপা 880 লেবেলও চলবে — 880/894-এর একই ক্রমিক মিললে সেই পণ্য */
    var ser = barcodeSerial(c);
    if (ser) return arr(D, "k").find(function (p) { return p.barcode && barcodeSerial(p.barcode) === ser; }) || null;
    return null;
  }
  /* v1.0.16 (#10): বারকোডের মালিক পণ্য (ডুপ্লিকেট আটকাতে) */
  function barcodeOwner(D, code, excludeId) {
    var c = normBarcode(code); if (!c) return null;
    return arr(D, "k").find(function (p) { return p.id !== excludeId && p.barcode && normBarcode(p.barcode) === c; }) || null;
  }
  function barcodeAliasesOf(D) {
    var a = settingsOf(D).barcodeAliases;
    return a && typeof a === "object" && !Array.isArray(a) ? a : {};
  }
  /* মোবাইল নম্বর দিয়ে পক্ষ খোঁজা (v1.0.7): kind "s"=ক্রেতা, "p"=সরবরাহকারী
   * ("customer"/"supplier"-ও চলবে)। খোঁজার ক্রম: parties রেকর্ড → ওই ধরনের
   * ইনভয়েজ → খাতা এন্ট্রি → ঋণ-বিনিয়োগের পক্ষ (u)। ফেরত {name, ph, ad, kind, source} বা null। */
  function partyByMobile(D, mobile, kind) {
    var target = normPhone(mobile);
    if (!target || target.length < 10) return null;
    var k = kind === "p" || kind === "supplier" ? "p" : kind === "s" || kind === "customer" ? "s" : "";
    var pKind = k === "p" ? "supplier" : "customer";
    function hit(name, ph, ad, source) { return { name: name, ph: ph || "", ad: ad || "", kind: k || pKind, source: source }; }
    /* লেজার-ইতিহাসওয়ালা পক্ষ (ইনভয়েজ/খাতা) আগে, তারপর শুধু parties রেকর্ড;
     * একই মোবাইলে একাধিক পক্ষ থাকলে (force করে তৈরি) সবচেয়ে আগেরটাই মূল */
    var kinds = k ? [k] : ["s", "p"];
    for (var i = 0; i < kinds.length; i++) {
      var inv = arr(D, kinds[i]).find(function (o) { return o.who && normPhone(o.ph) === target; });
      if (inv) return hit(inv.who, inv.ph, inv.ad, "invoice");
      var kh = arr(D, "khata").find(function (e) { return e.k === kinds[i] && e.who && normPhone(e.ph) === target; });
      if (kh) return hit(kh.who, kh.ph, "", "khata");
    }
    var pr = arr(D, "parties").find(function (p) { return p.name && (!k || !p.kind || p.kind === pKind) && normPhone(p.ph) === target; });
    if (pr) return hit(pr.name, pr.ph, pr.ad, "parties");
    var u = arr(D, "u").find(function (x) { return x.n && normPhone(x.ph) === target; });
    if (u) return { name: u.n, ph: u.ph || "", ad: u.ad || "", kind: "u", source: "fund", id: u.id };
    return null;
  }

  /* ======================================================================
   * সতর্কতা: কম স্টক, মেয়াদ, বকেয়া রিমাইন্ডার, স্থায়ী খরচ বকেয়া
   * ==================================================================== */
  function lowStockAlerts(D, opts) {
    opts = opts || {};
    var m = calc(D, opts.branchId ? { branchId: opts.branchId } : {});
    var out = [];
    Object.keys(m).sort().forEach(function (n) {
      var o = m[n], pr = prod(D, n), min = pr ? num(pr.min) : 0;
      if (min > 0 && o.left <= min) out.push({ name: n, left: o.left, min: min, unit: pr ? (pr.unit || "") : "", avg: o.avg, val: o.val, reason: "min" });
      else if (o.left <= 0 && o.bq > 0) out.push({ name: n, left: o.left, min: min, unit: pr ? (pr.unit || "") : "", avg: o.avg, val: o.val, reason: "out" });
    });
    return out;
  }
  function expiryAlerts(D, withinDays, opts) {
    opts = opts || {};
    var today = opts.today || todayStr();
    var within = withinDays == null ? (num(settingsOf(D).expiryWarnDays) || 30) : num(withinDays);
    var limit = addDays(today, within);
    var out = [];
    arr(D, "k").forEach(function (p) {
      var bs = batchStock(D, p.n, opts.branchId || null);
      var entries = bs.batches.filter(function (b) { return b.expiryDate && b.qty > 0; })
        .map(function (b) { return { expiryDate: b.expiryDate, batch: b.batch || "", qty: b.qty }; });
      if (!entries.length && p.expiryDate && bs.total > 0) entries.push({ expiryDate: p.expiryDate, batch: p.batch || "", qty: bs.total });
      entries.forEach(function (e) {
        if (e.expiryDate <= limit) {
          out.push({ name: p.n, productId: p.id, expiryDate: e.expiryDate, batch: e.batch, daysLeft: daysBetween(today, e.expiryDate), expired: e.expiryDate < today, left: e.qty, unit: p.unit || "" });
        }
      });
    });
    out.sort(function (a, b) { return a.expiryDate.localeCompare(b.expiryDate); });
    return out;
  }
  function dueReminders(D, opts) {
    opts = opts || {};
    var today = opts.today || todayStr();
    var within = opts.withinDays == null ? (num(settingsOf(D).dueWarnDays) || 0) : num(opts.withinDays);
    var limit = addDays(today, within);
    var parties = {};
    arr(D, "parties").forEach(function (p) { parties[nk(p.name) + "|" + (p.kind || "")] = p; parties[nk(p.name) + "|"] = p; });
    var out = [];
    [["s", arr(D, "s")], ["p", arr(D, "p")]].forEach(function (pair) {
      var k = pair[0];
      pair[1].forEach(function (o) {
        /* v1.0.13: শাখা-দৃশ্যে শুধু ওই শাখার বকেয়া */
        if (opts.branchId && !inBranchScope(branchOf(o), opts.branchId)) return;
        var due = dueOfInvoice(D, k, o);
        if (Math.abs(due) <= EPS.due) return;
        var party = parties[nk(o.who || "") + "|" + (k === "s" ? "customer" : "supplier")] || parties[nk(o.who || "") + "|"] || null;
        var dueDate = o.dueDate || (party && party.dueDate) || "";
        var reminderDate = o.reminderDate || "";
        if (dueDate && dueDate > limit && (!reminderDate || reminderDate > limit)) return;
        var refDate = dueDate || o.d;
        out.push({
          k: k, id: o.id, no: o.no, d: o.d, who: o.who || "", ph: o.ph || (party && party.ph) || "",
          due: due, absDue: Math.abs(due), dueDate: dueDate || null, reminderDate: reminderDate || null,
          daysOverdue: daysBetween(refDate, today), overdue: refDate < today,
          direction: (k === "s") === (due > 0) ? "receive" : "pay",
          label: dueLabel(k, due, settingsOf(D)), branchId: branchOf(o)
        });
      });
    });
    out.sort(function (a, b) { return (a.dueDate || a.d).localeCompare(b.dueDate || b.d) || b.absDue - a.absDue; });
    return {
      items: out,
      totalReceive: out.filter(function (x) { return x.direction === "receive"; }).reduce(function (a, x) { return a + x.absDue; }, 0),
      totalPay: out.filter(function (x) { return x.direction === "pay"; }).reduce(function (a, x) { return a + x.absDue; }, 0)
    };
  }
  function alerts(D, opts) {
    opts = opts || {};
    var today = opts.today || todayStr();
    return {
      lowStock: lowStockAlerts(D, opts),
      expiry: expiryAlerts(D, opts.expiryWithinDays, opts),
      fxOverdue: fxOverdue(D, today, opts.branchId || null).map(function (x) { return { id: x.t.id, c: x.t.c, mon: x.mon, dueDate: x.dueDate, amount: num(x.t.a) }; }),
      dues: dueReminders(D, opts),
      cheques: chequeSummary(D, opts)
    };
  }

  /* ======================================================================
   * কিস্তি (ঋণের সময়সূচি)
   * loan: fund এন্ট্রি (n) বা {a|principal, d, inst:{count, amount?,
   *       everyMonths?, start?, paid:[{d,a,m?}]}}
   * ==================================================================== */
  function installmentSchedule(loan, opts) {
    opts = opts || {};
    var today = opts.today || todayStr();
    var inst = (loan && loan.inst) || {};
    var principal = num(loan.principal != null ? loan.principal : loan.a);
    var count = Math.max(0, Math.floor(num(inst.count)));
    if (!count) return { rows: [], total: principal, paidTotal: 0, remaining: principal, nextDue: null };
    var start = inst.start || loan.d || today;
    var every = Math.max(1, Math.floor(num(inst.everyMonths) || 1));
    var base = inst.amount != null ? num(inst.amount) : round2(principal / count);
    var paidList = (inst.paid || []).slice().sort(function (a, b) { return String(a.d).localeCompare(String(b.d)); });
    var paidTotal = paidList.reduce(function (a, x) { return a + num(x.a); }, 0);
    if (opts.paidTotal != null) paidTotal = num(opts.paidTotal);
    var rows = [], allocated = 0, total = 0;
    for (var i = 0; i < count; i++) {
      var amt = i === count - 1 && inst.amount == null ? round2(principal - base * (count - 1)) : base;
      total += amt;
      var mon = monthOf(start);
      for (var j = 0; j < i * every; j++) mon = nextM(mon);
      var dd = dueDate({ day: +String(start).slice(8, 10) || 1 }, mon);
      var paidHere = Math.max(0, Math.min(amt, paidTotal - allocated));
      allocated += paidHere;
      var status = paidHere >= amt - EPS.money ? "paid" : (dd < today ? "overdue" : (dd === today ? "due" : "upcoming"));
      if (paidHere > 0 && paidHere < amt - EPS.money) status = dd < today ? "overdue" : "partial";
      rows.push({ n: i + 1, dueDate: dd, amount: amt, paid: round2(paidHere), remaining: round2(amt - paidHere), status: status });
    }
    var next = rows.find(function (r) { return r.status !== "paid"; }) || null;
    return { rows: rows, total: round2(total), paidTotal: round2(Math.min(paidTotal, total)), remaining: round2(total - Math.min(paidTotal, total)), nextDue: next, principal: principal, count: count };
  }
  function installmentSummary(D, opts) {
    opts = opts || {};
    var today = opts.today || todayStr();
    /* v1.0.17 (#1): কিস্তির তালিকাও শাখা-পরিধিতে */
    var rows = arr(D, "n").filter(function (f) { return f.inst && num(f.inst.count) > 0 && (!opts.branchScope || inBranchScope(branchOf(f), opts.branchScope)); }).map(function (f) {
      var sch = installmentSchedule(f, opts);
      var p = arr(D, "u").find(function (u) { return u.id === f.pt; });
      return { id: f.id, pt: f.pt || "", party: p ? p.n : "মালিক", ty: f.ty, d: f.d, schedule: sch, overdue: sch.rows.filter(function (r) { return r.status === "overdue"; }).length };
    });
    return {
      rows: rows,
      totalRemaining: round2(rows.reduce(function (a, r) { return a + r.schedule.remaining; }, 0)),
      overdueCount: rows.reduce(function (a, r) { return a + r.overdue; }, 0),
      today: today
    };
  }

  /* ======================================================================
   * চেকের হিসাব
   * cheques[]: {id, d, dueDate, amount, dir:'in'|'out', party, ph?, bank,
   *   no, status:'pending'|'cleared'|'bounced'|'cancelled', clearedDate?,
   *   medium?, refKind?, refId?, txId?, branchId, note}
   * ==================================================================== */
  function chequeSummary(D, opts) {
    opts = opts || {};
    var today = opts.today || todayStr(), within = opts.withinDays == null ? 7 : num(opts.withinDays);
    var limit = addDays(today, within);
    var list = arr(D, "cheques").filter(function (c) { return !opts.branchId || branchOf(c) === opts.branchId; });
    function sum(f) { return list.filter(f).reduce(function (a, c) { return a + num(c.amount); }, 0); }
    function isPending(c) { return !c.status || c.status === "pending"; }
    var pending = list.filter(isPending);
    return {
      today: today,
      pendingIn: sum(function (c) { return isPending(c) && c.dir === "in"; }),
      pendingOut: sum(function (c) { return isPending(c) && c.dir === "out"; }),
      clearedIn: sum(function (c) { return c.status === "cleared" && c.dir === "in"; }),
      clearedOut: sum(function (c) { return c.status === "cleared" && c.dir === "out"; }),
      bouncedIn: sum(function (c) { return c.status === "bounced" && c.dir === "in"; }),
      bouncedOut: sum(function (c) { return c.status === "bounced" && c.dir === "out"; }),
      overdue: pending.filter(function (c) { return c.dueDate && c.dueDate < today; }).sort(function (a, b) { return a.dueDate.localeCompare(b.dueDate); }),
      dueSoon: pending.filter(function (c) { return c.dueDate && c.dueDate >= today && c.dueDate <= limit; }).sort(function (a, b) { return a.dueDate.localeCompare(b.dueDate); }),
      pending: pending.slice().sort(function (a, b) { return String(a.dueDate || "").localeCompare(String(b.dueDate || "")); })
    };
  }
  /* চেক ক্লিয়ার হলে লেনদেন: ইনভয়েজ-সংযুক্ত হলে rk s/p, নইলে o */
  function buildChequeClearTx(D, cheque, input) {
    input = input || {};
    var date = input.d || cheque.dueDate || todayStr();
    var medium = mediumKey(D, input.medium || cheque.medium || "ব্যাংক");
    var inn = cheque.dir === "in";
    var rk = "o", ref = "";
    if (cheque.refId && (cheque.refKind === "s" || cheque.refKind === "p")) { rk = cheque.refKind; ref = cheque.refId; }
    return buildTx(inn ? "in" : "out", medium, num(cheque.amount), date, rk, ref,
      "চেক " + (inn ? "প্রাপ্তি" : "পরিশোধ") + (cheque.no ? " (" + cheque.no + ")" : "") + (cheque.party ? ": " + cheque.party : ""),
      { branchId: branchOf(cheque), chequeId: cheque.id });
  }

  /* ======================================================================
   * স্টক গণনা: হিসাবের স্টক বনাম আসল স্টক
   * ==================================================================== */
  function stockCountDiff(D, count) {
    var branchId = (count && count.branchId) || MAIN_BRANCH;
    var m = calc(D, { branchId: branchId });
    var lines = ((count && count.lines) || []).map(function (l) {
      var system = m[l.i] ? m[l.i].left : 0;
      var actual = num(l.actual);
      var diff = actual - system;
      var avg = m[l.i] ? m[l.i].avg : 0;
      return { i: l.i, system: system, actual: actual, diff: diff, avg: avg, value: diff * avg };
    });
    return {
      lines: lines,
      shortage: lines.filter(function (l) { return l.diff < 0; }),
      surplus: lines.filter(function (l) { return l.diff > 0; }),
      totalDiffValue: lines.reduce(function (a, l) { return a + l.value; }, 0)
    };
  }
  /* গণনা প্রয়োগ: কম হলে সমন্বয় (ক্ষতি), বেশি হলে ঋণাত্মক সমন্বয় (স্টক বাড়ে;
   * calc-এর xq যোগফলে ঋণাত্মক q স্টক বাড়ায় ও P&L-এ লাভ হিসেবে আসে) */
  function applyStockCount(D, count) {
    var diff = stockCountDiff(D, count);
    var created = [];
    diff.lines.forEach(function (l) {
      if (l.diff === 0) return;
      var a = buildAdjustment(D, {
        d: count.d || todayStr(), i: l.i, q: -l.diff,
        n: "স্টক গণনা: " + (l.diff < 0 ? "কম পাওয়া" : "বেশি পাওয়া") + (count.no ? " (" + count.no + ")" : ""),
        branchId: count.branchId || MAIN_BRANCH, sc: count.id
      });
      D.a.push(a); created.push(a);
    });
    count.status = "applied";
    return { adjustments: created, diff: diff };
  }

  /* ======================================================================
   * শাখা-পাঠানো (পণ্য ও টাকা)
   * ==================================================================== */
  function buildTransfer(D, input, opts) {
    opts = opts || {};
    var tr = {
      id: input.id || uid(), no: input.no || nextNo(D, "tr", opts.code || ""),
      d: input.d || todayStr(), fromBranch: input.fromBranch || MAIN_BRANCH, toBranch: input.toBranch || MAIN_BRANCH,
      kind: input.kind || "product", status: input.status || "received", note: nm(input.note || "")
    };
    var txs = [];
    if (tr.kind === "product") {
      tr.items = (input.items || []).map(function (x) { return { i: canon(x.i, prodNames(D)), q: num(x.q) }; }).filter(function (x) { return x.i && x.q > 0; });
      if (tr.status === "received") { tr.receivedDate = input.receivedDate || tr.d; tr.receivedItems = tr.items.map(function (x) { return { i: x.i, q: x.q }; }); }
    } else {
      tr.amount = round2(num(input.amount));
      tr.fromMedium = mediumKey(D, input.fromMedium || "নগদ");
      tr.toMedium = mediumKey(D, input.toMedium || input.fromMedium || "নগদ");
      /* v1.0.13: বড় টাকা পাঠানোতে মালিকের অনুমোদন লাগলে টাকা নড়ে না —
       * অনুমোদনের পর executeMoneyTransfer জোড়া লেনদেন বানায়। */
      if (opts.requireApproval) {
        tr.status = "pending-approval";
        tr.requestedBy = opts.by || "";
      } else {
        txs = executeMoneyTransfer(D, tr);
      }
    }
    return { transfer: tr, txs: txs };
  }
  /* টাকা পাঠানোর জোড়া লেনদেন (এক শাখা থেকে বের, অন্য শাখায় ঢোকা) */
  function executeMoneyTransfer(D, tr) {
    var txs = [];
    var t1 = buildTx("out", tr.fromMedium, tr.amount, tr.d, "o", "", "শাখা ট্রান্সফার → " + branchName(D, tr.toBranch) + (tr.note ? ": " + tr.note : ""), { branchId: tr.fromBranch, tr: tr.id });
    var t2 = buildTx("in", tr.toMedium, tr.amount, tr.d, "o", "", "শাখা ট্রান্সফার ← " + branchName(D, tr.fromBranch) + (tr.note ? ": " + tr.note : ""), { branchId: tr.toBranch, tr: tr.id });
    if (t1) txs.push(t1); if (t2) txs.push(t2);
    return txs;
  }
  /* v1.0.34: ট্রান্সফারের টাকার মূল্য — পণ্যের গড় ক্রয়মূল্যে (স্টক
   * মূল্যায়নের একই মডেল: calc-এর avg)। লাইন ধরে দর/মোট + সর্বমোট।
   * টাকা ট্রান্সফারে amount-ই মূল্য। হিসাবের সূত্র বদলায় না। */
  function transferValue(D, tr) {
    if (!tr) return { lines: [], itemCount: 0, totalQty: 0, total: 0 };
    if (tr.kind === "money") return { lines: [], itemCount: 0, totalQty: 0, total: round2(num(tr.amount)) };
    var m = calc(D);
    var lines = (tr.items || []).map(function (x) {
      var e = calcEntry(m, x.i);
      var rate = e ? e.avg : 0;
      return { i: x.i, q: num(x.q), rate: rate, amount: round2(num(x.q) * rate),
        received: transferReceivedQty(tr, x.i), remaining: transferRemaining(tr, x.i) };
    });
    return { lines: lines, itemCount: lines.length,
      totalQty: lines.reduce(function (a, l) { return a + l.q; }, 0),
      total: round2(lines.reduce(function (a, l) { return a + l.amount; }, 0)) };
  }
  function transferSummary(D, from, to) {
    var list = arr(D, "transfers").filter(function (t) { return inRange(t.d, from, to); });
    return {
      list: list,
      productCount: list.filter(function (t) { return t.kind === "product"; }).length,
      moneyTotal: list.filter(function (t) { return t.kind === "money" && t.status === "received"; }).reduce(function (a, t) { return a + num(t.amount); }, 0),
      pendingApproval: list.filter(function (t) { return t.kind === "money" && t.status === "pending-approval"; }),
      /* v1.0.13 সারানো: UI "in-transit" রাখে — আগে "sent" খোঁজায় পথে-থাকা তালিকা আসত না */
      /* v1.0.16 (#15): আংশিক পাওয়া চালানও পথে-থাকা তালিকায় (বাকি পরিমাণসহ) */
      inTransit: list.filter(function (t) { return t.kind === "product" && transferState(t) !== "received" && t.status !== "rejected" && t.status !== "pending-approval"; })
    };
  }

  /* ======================================================================
   * v1.0.13: শাখা তুলনা / কর্মী বিক্রয় / পাঠানোর পরামর্শ / মিলিত স্টক /
   * ক্যাশ মেলানো / শাখার বিক্রয়মূল্য / দিনের সারসংক্ষেপ লেখা
   * ==================================================================== */
  function branchComparison(D, from, to, opts) {
    opts = opts || {};
    /* v1.0.16 (#1): সীমাবদ্ধ সদস্য শুধু নিজের শাখার সারি দেখবেন; মোটও
     * শুধু দেখা-যাওয়া শাখার উপর। (#8) সাধারণ খরচ আলাদা কলামে। */
    var scope = opts.branchScope !== undefined ? opts.branchScope : (opts.user ? allowedBranches(D, opts.user) : null);
    var visBranches = branchesOf(D).filter(function (b) { return !scope || scope.indexOf(b.id) >= 0; });
    var rows = visBranches.map(function (b) {
      var pl = profitLoss(D, from, to, { branchId: b.id });
      var dues = duesList(D, b.id);
      var sales = arr(D, "s").filter(function (s) { return inRange(s.d, from, to) && branchOf(s) === b.id; });
      return {
        id: b.id, name: b.name,
        salesCount: sales.length,
        sales: round2(sales.reduce(function (a, s) { return a + st(s) + dlv(s); }, 0)),
        profit: round2(pl.net), expenses: pl.exTot,
        receivable: round2(dues.rc), payable: round2(dues.py),
        stockVal: round2(stockValTotal(D, b.id))
      };
    });
    var tpl = profitLoss(D, from, to, scope ? { branchId: scope } : {});
    var tdues = duesList(D, scope || null);
    var tsales = arr(D, "s").filter(function (s) { return inRange(s.d, from, to) && inBranchScope(branchOf(s), scope); });
    /* v1.0.16 (#8): সাধারণ খরচের আলাদা কলাম — কোনো শাখার লাভে ঢোকে না;
     * শাখার লাভের যোগ + সাধারণ খরচের প্রভাব = মিলিত লাভ। */
    var commonExp = tpl.commonExTot || 0;
    var branchProfitSum = round2(rows.reduce(function (a, r) { return a + r.profit; }, 0));
    /* v1.0.17 (#5): মোট লাভ দেখানো সারিগুলোর যোগফল থেকেই — সারির যোগ − সাধারণ খরচ = মোট */
    var totalProfit = scope ? branchProfitSum : round2(branchProfitSum - commonExp);
    return {
      from: from, to: to, rows: rows, branchScope: scope,
      common: {
        id: "__common", name: "সাধারণ খরচ",
        salesCount: 0, sales: 0,
        profit: scope ? 0 : -commonExp, expenses: scope ? 0 : commonExp,
        receivable: 0, payable: 0, stockVal: 0
      },
      branchProfitSum: branchProfitSum,
      total: {
        id: "__all", name: scope ? "আমার শাখা মিলিয়ে" : "সব শাখা মিলিয়ে",
        salesCount: tsales.length,
        sales: round2(tsales.reduce(function (a, s) { return a + st(s) + dlv(s); }, 0)),
        profit: totalProfit, expenses: tpl.exTot,
        receivable: round2(tdues.rc), payable: round2(tdues.py),
        stockVal: round2(stockValTotal(D, scope || null))
      }
    };
  }
  /* কর্মীভিত্তিক বিক্রয়: ইনভয়েজের byId/by (কে বানালেন); পুরনো ইনভয়েজে
   * রেকর্ড না থাকলে "—" দলে। লাভ = বিক্রয় − পণ্যের খরচ (গড় ক্রয়মূল্যে) − বিক্রির খরচ। */
  function employeeSales(D, from, to, opts) {
    opts = opts || {};
    var m = calc(D, { from: from, to: to, branchId: opts.branchId || null });
    var users = arr(D, "users"), emps = arr(D, "employees");
    function whoName(s) {
      if (s.byId) {
        var u = users.find(function (x) { return x.id === s.byId || x.uid === s.byId; });
        if (u) {
          var e = u.employeeId ? emps.find(function (x) { return x.id === u.employeeId; }) : null;
          return e ? e.name : u.name;
        }
      }
      return s.by || "";
    }
    var g = {};
    arr(D, "s").filter(function (s) { return inRange(s.d, from, to) && (!opts.branchId || inBranchScope(branchOf(s), opts.branchId)); }).forEach(function (s) {
      var name = whoName(s) || "—";
      var key = name + "|" + branchOf(s);
      var e = g[key] || (g[key] = { name: name, branchId: branchOf(s), branch: branchName(D, branchOf(s)), count: 0, total: 0, profit: 0 });
      e.count++;
      e.total += st(s) + dlv(s);
      e.profit += st(s) - saleCogs(s, m) - tc(s);
    });
    var rows = Object.keys(g).map(function (k) { return g[k]; }).sort(function (a, b) { return b.total - a.total; });
    return {
      from: from, to: to, rows: rows,
      total: {
        count: rows.reduce(function (a, r) { return a + r.count; }, 0),
        total: rows.reduce(function (a, r) { return a + r.total; }, 0),
        profit: rows.reduce(function (a, r) { return a + r.profit; }, 0)
      }
    };
  }
  /* কম-স্টকের পাঠানোর পরামর্শ: এক শাখায় স্টক সীমার নিচে/শেষ, অন্য শাখায় আছে */
  function transferSuggestions(D, opts) {
    opts = opts || {};
    if (!hasBranches(D)) return [];
    /* v1.0.16 (#1): সীমাবদ্ধ সদস্যের পরামর্শে অন্য শাখার স্টক দেখা যাবে না */
    var scope = opts.branchScope !== undefined ? opts.branchScope : (opts.user ? allowedBranches(D, opts.user) : null);
    var bs = branchesOf(D).filter(function (b) { return !scope || scope.indexOf(b.id) >= 0; });
    var perBranch = {};
    bs.forEach(function (b) { perBranch[b.id] = calc(D, { branchId: b.id }); });
    var out = [];
    arr(D, "k").forEach(function (p) {
      var threshold = num(p.min);
      var qty = {};
      bs.forEach(function (b) { var e = calcEntry(perBranch[b.id], p.n); qty[b.id] = e ? num(e.left) : 0; });
      bs.forEach(function (low) {
        if (qty[low.id] > threshold) return;
        var donor = null, donorAvail = 0;
        bs.forEach(function (b) {
          if (b.id === low.id) return;
          var avail = qty[b.id] - threshold;
          if (avail > donorAvail) { donorAvail = avail; donor = b; }
        });
        if (!donor || donorAvail <= 0) return;
        var target = threshold > 0 ? threshold * 2 : 1;
        var suggested = Math.min(donorAvail, target - qty[low.id]);
        if (suggested <= 0) return;
        out.push({
          product: p.n, fromBranch: donor.id, toBranch: low.id,
          fromName: donor.name, toName: low.name,
          fromQty: qty[donor.id], toQty: qty[low.id], threshold: threshold, qty: suggested
        });
      });
    });
    return out;
  }
  /* মিলিত স্টক: পণ্যভিত্তিক মোট + শাখাভিত্তিক পরিমাণ ও মূল্য */
  function combinedStock(D, opts) {
    opts = opts || {};
    /* v1.0.16 (#1): সীমাবদ্ধ সদস্যের মিলিত স্টকে শুধু অনুমোদিত শাখা */
    var scope = opts.branchScope !== undefined ? opts.branchScope : (opts.user ? allowedBranches(D, opts.user) : null);
    var bs = branchesOf(D).filter(function (b) { return !scope || scope.indexOf(b.id) >= 0; });
    var perBranch = {}, all = calc(D, scope ? { branchId: scope } : {});
    bs.forEach(function (b) { perBranch[b.id] = calc(D, { branchId: b.id }); });
    var names = {};
    arr(D, "k").forEach(function (p) { names[p.n] = p; });
    Object.keys(all).forEach(function (n) { if (!names[n]) names[n] = { n: n }; });
    var rows = Object.keys(names).map(function (n) {
      var p = names[n];
      var e = calcEntry(all, n);
      var bq = {}, total = 0;
      bs.forEach(function (b) { var be = calcEntry(perBranch[b.id], n); bq[b.id] = be ? num(be.left) : 0; total += bq[b.id]; });
      /* v1.0.16 (#1): মূল্য দেখা-যাওয়া শাখার স্টকের উপর (scope থাকলে) */
      var avg = e ? num(e.avg) : 0;
      return { name: n, total: total, branches: bq, val: scope ? total * avg : (e ? num(e.val) : 0), avg: avg, min: num(p.min), category: p.category || "", brand: p.brand || "", sp: num(p.sp), unit: p.unit || "", barcode: p.barcode || "" };
    }).filter(function (r) { return r.total !== 0 || r.val !== 0; })
      .sort(function (a, b) { return b.val - a.val; });
    return { branches: bs.map(function (b) { return { id: b.id, name: b.name }; }), rows: rows, totalVal: rows.reduce(function (a, r) { return a + r.val; }, 0) };
  }
  /* দিনের শেষে প্রত্যাশিত নগদ (শাখা অনুযায়ী, ওই তারিখ পর্যন্ত) */
  function expectedCash(D, branchId, date) {
    var mk = mediumKey(D, "নগদ");
    var sum = arr(D, "t").filter(function (t) { return t.m === mk && t.d <= date && txInScope(t, branchId || null); })
      .reduce(function (a, t) { return a + (t.k === "in" ? num(t.a) : -num(t.a)); }, 0);
    return { branchId: branchId || null, date: date, medium: "নগদ", expected: sum };
  }
  /* শাখার বিক্রয়মূল্য: শাখাভিত্তিক দাম থাকলে সেটা, নইলে পণ্যের সাধারণ দাম */
  function sellPriceFor(D, name, branchId) {
    var p = prod(D, name);
    if (!p) return 0;
    if (branchId && p.branchPrices && num(p.branchPrices[branchId]) > 0) return num(p.branchPrices[branchId]);
    return num(p.sp);
  }
  /* দিনের সারসংক্ষেপের লেখা (নোটিফিকেশন): এক শাখা হলে আগের লেখাই;
   * শাখা থাকলে মোটের পর শাখাভিত্তিক লাইন। */
  function daySummaryText(D, date, opts) {
    opts = opts || {};
    var ds = daySummary(D, date, { branchId: opts.branchId || null, today: opts.today });
    var head = "বিক্রি " + fmtMoney(ds.sales, settingsOf(D)) + " • লাভ " + fmtMoney(ds.net, settingsOf(D)) + " • পাওনা " + fmtMoney(ds.receivable, settingsOf(D));
    if (!hasBranches(D)) return head;
    var lines = [head];
    branchesOf(D).forEach(function (b) {
      var bd = daySummary(D, date, { branchId: b.id, today: opts.today });
      lines.push(b.name + ": বিক্রি " + fmtMoney(bd.sales, settingsOf(D)) + ", লাভ " + fmtMoney(bd.net, settingsOf(D)) + ", পাওনা " + fmtMoney(bd.receivable, settingsOf(D)));
    });
    return lines.join("\n");
  }

  /* ======================================================================
   * কোটেশন / চালান / ক্রয় অর্ডার / ওয়েবসাইট অর্ডার / বেতন
   * ==================================================================== */
  function quotationTotals(q) { return invoiceTotals(q); }
  function quotationStatus(q, today) {
    today = today || todayStr();
    if (q.status === "converted") return "converted";
    if (q.status === "rejected") return "rejected";
    if (q.validTill && q.validTill < today) return "expired";
    return q.status || "open";
  }
  function buildQuotation(D, input, opts) {
    opts = opts || {};
    var items = cleanItems(input.items, D), costs = cleanCosts(input.costs);
    var draft = { items: items, costs: costs };
    return {
      id: input.id || uid(), no: input.no || nextNo(D, "q", opts.code || ""),
      d: input.d || todayStr(), who: canon(input.who || "", partyNames(arr(D, "s"))),
      ph: nm(input.ph || ""), ad: nm(input.ad || ""), items: items, costs: costs,
      dc: round2(input.dc != null ? num(input.dc) : invoiceDiscount(input.dv, input.du === "%", tv(draft))),
      dlv: round2(num(input.dlv)) || 0, validTill: input.validTill || "", status: "open",
      note: nm(input.note || ""), branchId: input.branchId || MAIN_BRANCH
    };
  }
  function quotationToSaleInput(q) {
    return { who: q.who, ph: q.ph, ad: q.ad, items: clone(q.items || []), costs: clone(q.costs || []), dc: round2(num(q.dc)), dlv: round2(num(q.dlv)), branchId: branchOf(q) };
  }
  function buildChallan(D, input, opts) {
    opts = opts || {};
    var items = (input.items || []).map(function (x) { return { i: canon(x.i, prodNames(D)), q: num(x.q) }; }).filter(function (x) { return x.i && x.q > 0; });
    return {
      id: input.id || uid(), no: input.no || nextNo(D, "ch", opts.code || ""),
      d: input.d || todayStr(), who: nm(input.who || ""), ph: nm(input.ph || ""), ad: nm(input.ad || ""),
      items: items, refSaleId: input.refSaleId || "", refNo: input.refNo || "",
      status: input.status || "delivered", note: nm(input.note || ""), branchId: input.branchId || MAIN_BRANCH
    };
  }
  function poReceivedQty(po, i) {
    return (po.received || []).reduce(function (a, r) { return a + (r.items || []).filter(function (x) { return x.i === i; }).reduce(function (b, x) { return b + num(x.q); }, 0); }, 0);
  }
  function poPending(po) {
    return (po.items || []).map(function (x) {
      var got = poReceivedQty(po, x.i);
      return { i: x.i, ordered: num(x.q), received: got, pending: Math.max(0, num(x.q) - got) };
    });
  }
  function poStatus(po) {
    if (po.status === "cancelled") return "cancelled";
    var pend = poPending(po);
    if (pend.every(function (x) { return x.pending <= 0; })) return "received";
    if (pend.some(function (x) { return x.received > 0; })) return "partial";
    return "open";
  }
  function buildPurchaseOrder(D, input, opts) {
    opts = opts || {};
    var items = (input.items || []).map(function (x) { return { i: canon(x.i, prodNames(D)), q: num(x.q), u: num(x.u) }; }).filter(function (x) { return x.i && x.q > 0; });
    return {
      id: input.id || uid(), no: input.no || nextNo(D, "po", opts.code || ""),
      d: input.d || todayStr(), who: canon(input.who || "", partyNames(arr(D, "p"))),
      ph: nm(input.ph || ""), ad: nm(input.ad || ""), items: items,
      expectedDate: input.expectedDate || "", status: "open", received: [],
      note: nm(input.note || ""), branchId: input.branchId || MAIN_BRANCH
    };
  }
  /* ওয়েবসাইট অর্ডার ম্যাপার: WooCommerce আকার ও সাধারণ আকার দুটোই */
  function mapWebOrder(raw) {
    raw = raw || {};
    if (raw.line_items || raw.billing) {
      var b = raw.billing || {};
      return {
        extId: String(raw.id != null ? raw.id : (raw.number || "")),
        d: String(raw.date_created || raw.date || "").slice(0, 10) || todayStr(),
        who: nm([b.first_name, b.last_name].filter(Boolean).join(" ")) || nm(raw.who || ""),
        ph: nm(b.phone || raw.ph || ""), ad: nm([b.address_1, b.address_2, b.city].filter(Boolean).join(", ")),
        items: (raw.line_items || []).map(function (x) {
          var q = num(x.quantity) || 1;
          var total = num(x.total != null ? x.total : x.subtotal);
          return { i: nm(x.name), q: q, u: q ? total / q : 0, d: 0 };
        }).filter(function (x) { return x.i && x.q > 0; }),
        deliveryCharge: round2(num(raw.shipping_total)), total: round2(num(raw.total)),
        status: "new", source: "website", rawStatus: raw.status || ""
      };
    }
    return {
      extId: String(raw.extId != null ? raw.extId : (raw.id != null ? raw.id : "")),
      d: String(raw.d || raw.date || "").slice(0, 10) || todayStr(),
      who: nm(raw.who || raw.name || ""), ph: nm(raw.ph || raw.phone || ""), ad: nm(raw.ad || raw.address || ""),
      items: (raw.items || []).map(function (x) { return { i: nm(x.i || x.name), q: num(x.q || x.quantity), u: num(x.u || x.price), d: round2(num(x.d)) }; }).filter(function (x) { return x.i && x.q > 0; }),
      deliveryCharge: round2(num(raw.deliveryCharge)), total: round2(num(raw.total)),
      status: "new", source: raw.source || "website", rawStatus: raw.status || ""
    };
  }
  function webOrderSaleInput(wo) {
    return {
      who: wo.who, ph: wo.ph, ad: wo.ad, items: clone(wo.items || []), costs: [],
      dc: 0, dlv: round2(num(wo.deliveryCharge)), src: "web", webOrderId: wo.id, branchId: webOrderBranch(wo) || MAIN_BRANCH
    };
  }
  /* বেতন: খরচ (কর্মচারীর বেতন) + লেনদেন, নির্ণেয় id-সহ */
  function buildPayroll(D, input) {
    var emp = arr(D, "employees").find(function (e) { return e.id === input.employeeId; });
    var amount = round2(num(input.amount != null ? input.amount : (emp ? emp.salary : 0)) + num(input.bonus) - num(input.deduction));
    var pr = {
      id: input.id || uid(), month: input.month || monthOf(input.d || todayStr()), d: input.d || todayStr(),
      employeeId: input.employeeId || "", employeeName: emp ? emp.name : nm(input.employeeName || ""),
      amount: amount, bonus: round2(num(input.bonus)), deduction: round2(num(input.deduction)),
      medium: mediumKey(D, input.medium || "নগদ"), note: nm(input.note || ""), branchId: input.branchId || (emp ? branchOf(emp) : MAIN_BRANCH)
    };
    var expense = { id: IDS.payrollExpense(pr.id), d: pr.d, c: "কর্মচারীর বেতন", n: "বেতন: " + pr.employeeName + " (" + pr.month + ")", a: amount, pr: pr.id, branchId: pr.branchId };
    var tx = buildTx("out", pr.medium, amount, pr.d, "e", expense.id, "খরচ: কর্মচারীর বেতন", { id: IDS.payrollTx(pr.id), branchId: pr.branchId });
    return { payroll: pr, expense: expense, tx: tx };
  }
  function payrollSummary(D, month) {
    var list = arr(D, "payroll").filter(function (p) { return !month || p.month === month; });
    var byEmp = {};
    list.forEach(function (p) { byEmp[p.employeeId || p.employeeName] = (byEmp[p.employeeId || p.employeeName] || 0) + num(p.amount); });
    return {
      month: month || "", total: round2(list.reduce(function (a, p) { return a + num(p.amount); }, 0)),
      count: list.length, byEmployee: byEmp, rows: list,
      unpaid: arr(D, "employees").filter(function (e) { return e.active !== false && month && !list.some(function (p) { return p.employeeId === e.id; }); })
        .map(function (e) { return { id: e.id, name: e.name, salary: num(e.salary) }; })
    };
  }

  /* ======================================================================
   * একক রূপান্তর: পণ্যের unit (ভিত্তি) ও altUnit; 1 unit = conversion altUnit
   * ইনভয়েজে সবসময় ভিত্তি-এককের পরিমাণ সংরক্ষিত হয় (পুরনো আচরণ)।
   * ==================================================================== */
  function toBaseQty(product, qty, unit) {
    qty = num(qty);
    if (!product || !unit || unit === product.unit) return qty;
    if (unit === product.altUnit && num(product.conversion) > 0) return qty / num(product.conversion);
    return qty;
  }
  function fromBaseQty(product, qty, unit) {
    qty = num(qty);
    if (!product || !unit || unit === product.unit) return qty;
    if (unit === product.altUnit && num(product.conversion) > 0) return qty * num(product.conversion);
    return qty;
  }
  function convertQty(product, qty, fromUnit, toUnit) {
    return fromBaseQty(product, toBaseQty(product, qty, fromUnit), toUnit);
  }

  /* ======================================================================
   * মাস লক / বছর শেষ
   * ==================================================================== */
  function lockedMonthSet(D) {
    var s = {};
    arr(D, "lockedMonths").forEach(function (x) { s[typeof x === "string" ? x : x.m] = 1; });
    return s;
  }
  function isMonthLocked(D, dateStr) {
    if (!dateStr) return false;
    if (lockedMonthSet(D)[monthOf(dateStr)]) return true;
    var y = +String(dateStr).slice(0, 4);
    return arr(D, "yearClosings").some(function (c) { return +c.year === y; });
  }
  function isYearClosed(D, year) { return arr(D, "yearClosings").some(function (c) { return +c.year === +year; }); }
  function yearEndSummary(D, year, opts) {
    opts = opts || {};
    var y = String(year);
    return {
      year: +year,
      pl: profitLoss(D, y + "-01-01", y + "-12-31", { today: opts.today, branchId: opts.branchId }),
      position: businessPosition(D, y + "-12-31", { today: opts.today, branchId: opts.branchId }),
      monthly: monthlyComparison(D, y + "-01-01", y + "-12-31", { today: opts.today, branchId: opts.branchId })
    };
  }
  function buildYearClosing(D, year, by, opts) {
    opts = opts || {};
    var sum = yearEndSummary(D, year, opts), pos = sum.position;
    return {
      id: uid(), year: +year, closedAt: new Date().toISOString(), by: by || "",
      opening: {
        balances: pos.balances, cashTotal: pos.cashTotal, stockVal: pos.stockVal, assetVal: pos.assetVal,
        receivable: pos.receivable, payable: pos.payable, loanOutstanding: pos.loanOutstanding,
        netAssets: pos.netAssets, netInvestment: pos.netInvestment, result: pos.result
      },
      yearNet: sum.pl.net, note: opts.note || ""
    };
  }

  /* ======================================================================
   * কেনা-দামের-নিচে বিক্রি সতর্কতা ও এন্ট্রি যাচাই
   * ==================================================================== */
  function effectiveUnitPrice(o, x) {
    var t = tv(o), f = t ? 1 - dc(o) / t : 1;
    return num(x.q) ? lv(x) * f / num(x.q) : 0;
  }
  function belowCostWarnings(D, sale, m) {
    m = m || calc(D);
    var out = [];
    (sale.items || []).forEach(function (x) {
      var avg = m[x.i] ? m[x.i].avg : 0;
      var price = effectiveUnitPrice(sale, x);
      if (avg > 0 && price < avg - EPS.stock) out.push({ code: "below-cost", product: x.i, price: price, avg: avg, lossPerUnit: avg - price, q: num(x.q), msg: x.i + ": বিক্রয়মূল্য " + fmtMoney(price, settingsOf(D)) + " কেনা দামের (" + fmtMoney(avg, settingsOf(D)) + ") নিচে" });
    });
    return out;
  }
  /* v1.0.7: ০ টাকার লাইন সতর্কতা — কেনা দাম জানা থাকুক বা না থাকুক।
   * kind "s" হলে বিক্রয়মূল্য, "p" হলে কেনা দাম ০। কার্যকর দাম (ডিসকাউন্টসহ) ধরা হয়। */
  function zeroPriceWarnings(D, invoice, kind) {
    var out = [];
    (invoice.items || []).forEach(function (x) {
      var price = effectiveUnitPrice(invoice, x);
      if (price <= EPS.stock && num(x.u) >= 0) {
        out.push({ code: "zero-price", product: x.i, price: 0, q: num(x.q), msg: x.i + ": " + (kind === "p" ? "কেনা দাম" : "বিক্রয়মূল্য") + " ০ টাকা — নিশ্চিত করে সংরক্ষণ করুন।" });
      }
    });
    return out;
  }
  /* entry: {kind, d, items?, costs?, dc?, dlv?, editingId?, ...}
   * kind: s|p|e|t|r|a|n|x|f|transfer|payroll|cheque|quotation|challan|purchaseOrder */
  function validateEntry(D, entry, opts) {
    opts = opts || {};
    var errors = [], warnings = [];
    function err(code, msg) { errors.push({ code: code, msg: msg }); }
    function warn(code, msg, extra) { var w = { code: code, msg: msg }; if (extra) Object.assign(w, extra); warnings.push(w); }
    var kind = entry.kind || entry.k || "";
    var d = entry.d || "";
    if (d && !isDateStr(d)) err("bad-date", "তারিখ সঠিক নয়।");
    /* মাস লক: নতুন এন্ট্রির তারিখ ও এডিটের মূল তারিখ দুটোই */
    if (d && isMonthLocked(D, d)) err("month-locked", monthOf(d) + " মাস লক করা আছে; এই মাসে এন্ট্রি করা যাবে না।");
    var editing = null;
    if (entry.editingId) {
      var collMap = { s: "s", p: "p", e: "e", t: "t", r: "r", a: "a", n: "n", x: "x", f: "f" };
      var ck = collMap[kind];
      if (ck) editing = arr(D, ck).find(function (x) { return x.id === entry.editingId; }) || null;
      if (editing && editing.d && isMonthLocked(D, editing.d)) err("month-locked", monthOf(editing.d) + " মাস লক করা আছে; এই এন্ট্রি বদলানো যাবে না।");
    }
    if (opts.user && opts.user.branches && opts.user.branches.length && entry.branchId && opts.user.branches.indexOf(entry.branchId) < 0) {
      err("branch-access", "এই শাখায় কাজের অনুমতি নেই।");
    }
    var items = entry.items ? cleanItems(entry.items, D) : [];
    var costs = entry.costs ? cleanCosts(entry.costs) : [];
    if (kind === "s" || kind === "p") {
      if (!items.length) err("no-items", "কমপক্ষে একটি পণ্যের নাম ও পরিমাণ দিন।");
      if (costs.some(function (c) { return !c.n; })) err("cost-head", "প্রতিটি খরচের জন্য খাত বাছুন।");
      var draft = { items: items, costs: costs, dc: entry.dc != null ? num(entry.dc) : invoiceDiscount(entry.dv, entry.du === "%", tv({ items: items })), dlv: num(entry.dlv) };
      /* v1.0.7: ঋণাত্মক দাম আটকায় (একক দাম বা ডিসকাউন্টে কার্যকর দাম ঋণাত্মক হলে);
       * ০ দামে স্পষ্ট সতর্কতা — কেনা দাম জানা না থাকলেও (আগে নীরবে ০ টাকায় বিক্রি হতো)।
       * validateEntry difftest-তুলনায় নেই; হিসাবের সূত্র অপরিবর্তিত। */
      items.forEach(function (x) {
        if (num(x.u) < 0 || effectiveUnitPrice(draft, x) < -EPS.stock) err("negative-price", "«" + x.i + "» পণ্যের দাম ঋণাত্মক হতে পারে না।");
      });
      var zeroWarns = zeroPriceWarnings(D, draft, kind);
      zeroWarns.forEach(function (w) { warn(w.code, w.msg, w); });
      /* v1.0.16 (#6): ১০০%-এর বেশি ছাড় বাধা; ঠিক ১০০% (ফ্রি বিল) নিশ্চিতকরণ লাগবে */
      var rawItems = entry.items || [];
      var linePctOver = rawItems.some(function (x) { return (x.du === "%" || x.isPct) && num(x.dv) > 100; });
      if ((entry.du === "%" && num(entry.dv) > 100) || linePctOver) {
        err("discount-over-100", "ছাড় ১০০%-এর বেশি দেওয়া যাবে না। ছাড়ের শতাংশ ঠিক করুন।");
      } else {
        var grossTv = tv({ items: items }) + items.reduce(function (a, x) { return a + num(x.d); }, 0);
        var effDisc = tdc(draft);
        if (grossTv > 0 && effDisc >= grossTv - 0.004) {
          warn("discount-full", "ছাড়ে পুরো বিল ফ্রি (০ টাকা) হয়ে যাচ্ছে — সত্যিই ফ্রি দিতে চাইলে নিশ্চিত করুন।", { needsConfirm: true, confirmCode: "discount-full" });
        }
      }
      /* v1.0.16 (#7): ক্রয়ের আগের তারিখে বিক্রি — সতর্কতা (নিশ্চিতকরণ লাগবে)।
       * v1.0.17 (#4): নিশ্চিতকরণ শুধু তখনই, যখন বিলের তারিখ পেছনের তারিখ
       * "হয়ে যায়" — নতুন বিল, বা এডিটে তারিখ বদলে পেছনের পরিসরে যাওয়া।
       * আগেই পেছনের-তারিখের বিল তারিখ না বদলে এডিট করলে আবার জিজ্ঞাসা
       * করা হয় না (তালিকার চিহ্ন থাকে)। এডিটে নতুন পণ্য যোগ হয়ে বিল
       * প্রথমবার পেছনের-তারিখের হলে জিজ্ঞাসা করা হয়। */
      if (kind === "s" && d) {
        var bd = saleBackdatedItems(D, { d: d, items: items });
        var alreadyBackdatedSameDate = !!(editing && String(editing.d || "") === String(d) && isBackdatedSale(D, editing));
        if (bd.length && !alreadyBackdatedSameDate) {
          warn("backdated-sale", "বিক্রির তারিখ (" + d + ") «" + bd[0].i + "» পণ্যের প্রথম ক্রয়ের (" + bd[0].firstPurchase + ") আগের তারিখ — মাসভিত্তিক লাভের হিসাব মিলতে নাও পারে। তবুও সেভ করবেন?", { needsConfirm: true, confirmCode: "backdated-sale", items: bd });
        }
      }
      if (kind === "s") {
        if (editing) {
          var e1 = stockCheckEdit(D, "s", editing, items, entry.branchId || branchOf(editing));
          if (e1) err("stock", e1);
        } else {
          var e2 = saleStockGuard(D, items, entry.branchId || null);
          if (e2) err("stock", e2);
        }
        if (settingsOf(D).belowCostWarn !== false) {
          var zeroNames = {}; zeroWarns.forEach(function (w) { zeroNames[w.product] = 1; });
          belowCostWarnings(D, draft).forEach(function (w) { if (!zeroNames[w.product]) warn(w.code, w.msg, w); }); // ০ দামের লাইনে zero-price বার্তাই যথেষ্ট
        }
        /* v1.0.10: ডেলিভারির ধরন বাধ্যতামূলক (মালিকের নিয়ম) — নতুন ও
         * এডিট দুটোতেই; পুরনো ইনভয়েজ এডিট করলেও ধরন বাছতেই হবে। */
        var dlvOpt = resolveDelivery(D, entry);
        if (!dlvOpt) err("delivery-required", "ডেলিভারির ধরন বাছুন — বিক্রয় ইনভয়েজে ডেলিভারি কিভাবে হয়েছে তা দেওয়া বাধ্যতামূলক।");
        else if (dlvOpt.needsName && !dlvOpt.man) err("delivery-man-required", "ডেলিভারি ম্যানের নাম লিখুন।");
        /* v1.0.13: কর্মীর ছাড়ের সীমা — কার্যকর ছাড়ের % সীমা ছাড়ালে সেভ আটকায়।
         * মালিক ও cfg-অধিকারী ছাড় পান; সীমা বসানো না থাকলে (null) কোনো বাধা নেই। */
        var dUser = opts.user;
        if (dUser && dUser.role !== "owner" && !userFlag(dUser, "cfg") && dUser.discountLimit != null && dUser.discountLimit !== "") {
          var dLimit = num(dUser.discountLimit);
          var grossBase = tv(draft) + items.reduce(function (a, x) { return a + num(x.d); }, 0);
          var effPct = grossBase > 0 ? tdc(draft) / grossBase * 100 : 0;
          if (effPct > dLimit + 0.001) err("discount-limit", "ছাড়ের সীমা " + fmtNum(dLimit, settingsOf(D)) + "% — এর বেশি দিতে পারবেন না।");
        }
      } else {
        /* v1.0.6: ক্রয়ে মেয়াদের তারিখ বাধ্যতামূলক (মেয়াদ ফিচার চালু থাকলে)।
         * এডিটের ক্ষেত্রে আগের অপরিবর্তিত লাইনে তারিখ না থাকলে ছাড় — নতুন/বদলানো
         * লাইনে তারিখ লাগবেই। */
        if ((settingsOf(D).features || {}).expiry !== false) {
          var origKeys = {};
          if (editing) (editing.items || []).forEach(function (x) { origKeys[nk(x.i) + "|" + num(x.q) + "|" + num(x.u)] = x.exp || ""; });
          items.forEach(function (x) {
            if (x.exp) { if (!isDateStr(x.exp)) err("expiry-bad", "«" + x.i + "» পণ্যের মেয়াদের তারিখ সঠিক নয়।"); return; }
            var k2 = nk(x.i) + "|" + num(x.q) + "|" + num(x.u);
            if (editing && k2 in origKeys && !origKeys[k2]) return;
            err("expiry-required", "«" + x.i + "» পণ্যের মেয়াদের তারিখ দিন — ক্রয়ে মেয়াদ দেওয়া বাধ্যতামূলক।");
          });
        }
        if (editing) {
          var e3 = stockCheckEdit(D, "p", editing, items, entry.branchId || branchOf(editing));
          if (e3) err("stock", e3);
        }
      }
    } else if (kind === "r") {
      var inv = entry.invoice || arr(D, entry.refKind === "p" ? "p" : "s").find(function (x) { return x.id === entry.ref; });
      if (!inv) err("no-invoice", "মূল ইনভয়েজ পাওয়া যায়নি।");
      else {
        var rows = returnRows(D, entry.refKind === "p" ? "p" : "s", inv, editing && editing.k ? editing : null);
        var byI = {}; rows.forEach(function (r) { byI[r.i] = r; });
        var any = false;
        (entry.items || []).forEach(function (x) {
          var r = byI[x.i];
          if (!r || num(x.q) > r.mx + EPS.stock) err("return-max", x.i + ": সর্বোচ্চ " + fmtNum(r ? r.mx : 0, settingsOf(D)) + " ফেরত দেওয়া যায়।");
          if (num(x.q) > 0) any = true;
        });
        if (!any) err("no-items", "কমপক্ষে একটি পণ্যের ফেরত পরিমাণ দিন।");
      }
    } else if (kind === "a") {
      if (!entry.i) err("no-items", "পণ্য বাছুন।");
      else {
        var g = adjustmentGuard(D, entry.i, entry.q, editing, entry.branchId || (editing ? branchOf(editing) : MAIN_BRANCH)); /* v1.0.26: শাখার স্টকেই মেলে */
        if (g) err("stock", g);
        if (!(num(entry.q) > 0) && !(num(entry.q) < 0 && entry.allowSurplus)) err("bad-qty", "পরিমাণ দিন।");
      }
    } else if (kind === "e") {
      if (!(num(entry.a) > 0)) err("bad-amount", "টাকার অঙ্ক দিন।");
      if (!entry.c) err("cost-head", "খাত বাছুন।");
      if (editing && editing.fn) err("interest-locked", "এটি ঋণ-বিনিয়োগের সুদ। ঋণ-বিনিয়োগ ট্যাব থেকে বদলান।");
    } else if (kind === "t") {
      if (!(num(entry.amount != null ? entry.amount : entry.a) > 0)) err("bad-amount", "টাকার অঙ্ক দিন।");
      var amt = num(entry.amount != null ? entry.amount : entry.a);
      var mk = mediumKey(D, entry.medium || entry.m || "নগদ");
      var isOut = entry.k === "out" || entry.kind2 === "out" || ["draw", "out"].indexOf(entry.txKind) >= 0;
      if (isOut && mediumBalance(D, mk, entry.branchId || null) < amt) warn("low-balance", "এই মাধ্যমে এখন " + fmtMoney(mediumBalance(D, mk, entry.branchId || null), settingsOf(D)) + " আছে।");
    } else if (kind === "n") {
      if (!(num(entry.a) > 0)) err("bad-amount", "টাকার অঙ্ক দিন।");
      var rep = String(entry.ty || "").endsWith("r");
      if (rep && !editing) {
        /* v1.0.17 (#1): ফেরতের সতর্কতায় বাকি শুধু এন্ট্রির শাখার — অন্য শাখার অঙ্ক নয় */
        var out = fundBalance(D, entry.pt || "", entry.ty === "invr" ? "inv" : "loan", entry.branchId || (opts.user ? allowedBranches(D, opts.user) : null));
        if (num(entry.a) > out + EPS.money) warn("fund-overpay", "বাকির (" + fmtMoney(out, settingsOf(D)) + ") চেয়ে বেশি ফেরত দেওয়া হচ্ছে।");
        var balM = mediumBalance(D, mediumKey(D, entry.m || "নগদ"), entry.branchId || null);
        if (balM < num(entry.a) + num(entry.int)) warn("low-balance", "এই মাধ্যমে এখন " + fmtMoney(balM, settingsOf(D)) + " আছে।");
      }
    } else if (kind === "x") {
      if (!nm(entry.n || "")) err("no-name", "সম্পদের নাম দিন।");
      if (!(num(entry.cost) > 0) || !(num(entry.life) > 0)) err("bad-amount", "দাম ও আয়ুষ্কাল (বছর) দিন।");
      if (editing && editing.st !== "on" && editing.ed && d > editing.ed) err("bad-date", "কেনার তারিখ বিক্রি/বাতিলের তারিখের পরে হতে পারে না।");
    } else if (kind === "f") {
      if (!(num(entry.a) > 0)) err("bad-amount", "টাকার অঙ্ক দিন।");
      if (arr(D, "f").some(function (x) { return x.id !== (editing && editing.id) && x.c === entry.c && nk(x.n || "") === nk(entry.n || ""); })) err("duplicate", "এই স্থায়ী খরচ আগে থেকেই আছে।");
    } else if (kind === "transfer") {
      var fb = entry.fromBranch || MAIN_BRANCH, tb = entry.toBranch || MAIN_BRANCH;
      if (fb === tb) err("same-branch", "দুটি আলাদা শাখা বাছুন।");
      /* v1.0.12: সীমাবদ্ধ সদস্য শুধু নিজের অনুমোদিত শাখা থেকে পাঠাতে পারবেন */
      if (opts.user && !branchAllowed(D, opts.user, fb)) err("branch-denied", "এই শাখায় কাজের অনুমতি নেই।");
      if ((entry.transferKind || entry.kind2 || "product") === "product") {
        var g2 = saleStockGuard(D, items, fb);
        if (g2) err("stock", g2.replace("স্টক কম", "উৎস শাখায় স্টক কম"));
        if (!items.length) err("no-items", "কমপক্ষে একটি পণ্য দিন।");
      } else {
        if (!(num(entry.amount) > 0)) err("bad-amount", "টাকার অঙ্ক দিন।");
        var bm = mediumBalance(D, mediumKey(D, entry.fromMedium || "নগদ"), fb);
        if (bm < num(entry.amount)) warn("low-balance", "উৎস শাখার এই মাধ্যমে এখন " + fmtMoney(bm, settingsOf(D)) + " আছে।");
      }
    } else if (kind === "payroll") {
      if (!entry.employeeId) err("no-employee", "কর্মচারী বাছুন।");
      var pAmt = num(entry.amount != null ? entry.amount : 0);
      if (!(pAmt > 0) && !entry.employeeId) err("bad-amount", "বেতনের অঙ্ক দিন।");
      var mon = entry.month || monthOf(d);
      var dupPay = entry.employeeId ? arr(D, "payroll").find(function (p) { return p.employeeId === entry.employeeId && p.month === mon && p.id !== (editing && editing.id); }) : null;
      if (dupPay) warn("duplicate-payroll", "এই কর্মচারীর এই মাসের বেতন আগেই দেওয়া হয়েছে (" + (dupPay.d || "") + " তারিখে, " + fmtMoney(num(dupPay.amount) + num(dupPay.bonus) - num(dupPay.deduction), settingsOf(D)) + ")। আবার দিলে নগদ থেকে আবার কাটবে।", { needsConfirm: true, confirmCode: "duplicate-payroll", existing: { d: dupPay.d || "", amount: num(dupPay.amount) + num(dupPay.bonus) - num(dupPay.deduction), month: mon } });
    } else if (kind === "cheque") {
      if (!(num(entry.amount) > 0)) err("bad-amount", "চেকের অঙ্ক দিন।");
      if (entry.dueDate && !isDateStr(entry.dueDate)) err("bad-date", "চেকের তারিখ সঠিক নয়।");
    } else if (kind === "quotation" || kind === "purchaseOrder") {
      if (!items.length) err("no-items", "কমপক্ষে একটি পণ্যের নাম ও পরিমাণ দিন।");
      items.forEach(function (x) { if (num(x.u) < 0) err("negative-price", "«" + x.i + "» পণ্যের দাম ঋণাত্মক হতে পারে না।"); });
    } else if (kind === "challan") {
      if (!items.length) err("no-items", "কমপক্ষে একটি পণ্য দিন।");
    }
    return { ok: errors.length === 0, errors: errors, warnings: warnings };
  }

  /* ======================================================================
   * রসিদের ডাটা (PDF/প্রিন্টের জন্য; পুরনো invH-এর তথ্য হুবহু)
   * ==================================================================== */
  function receiptData(D, k, o, opts) {
    opts = opts || {};
    var m = calc(D), sub = tv(o), c = tc(o), isP = k === "p";
    var t = sub, tq = (o.items || []).reduce(function (a, x) { return a + num(x.q); }, 0);
    var lines = (o.items || []).map(function (x) {
      var share = isP ? (t ? c * lv(x) / t : (tq ? c * num(x.q) / tq : 0)) : 0;
      var pr = prod(D, x.i);
      return {
        name: x.i, q: num(x.q), unit: pr ? (pr.unit || "") : "", u: num(x.u), d: num(x.d) || 0, total: lv(x),
        withCostUnit: isP ? (num(x.q) ? (lv(x) * (t ? 1 - dc(o) / t : 1) + share) / num(x.q) : 0) : null,
        image: pr ? (pr.image || "") : "", barcode: pr ? (pr.barcode || "") : ""
      };
    });
    var brRec = branchesOf(D).find(function (b) { return b.id === branchOf(o); }) || null;
    var out = {
      shop: shopInfo(D), kind: k, title: isP ? "ক্রয় ইনভয়েজ" : "বিক্রয় ইনভয়েজ",
      /* v1.0.13: শাখা থাকলে ইনভয়েজে শাখার নাম/ঠিকানা/মোবাইল */
      branch: hasBranches(D) && brRec ? { id: brRec.id, name: brRec.name, addr: brRec.addr || "", ph: brRec.ph || "" } : null,
      no: o.no, d: o.d, who: o.who || "—", ph: o.ph || "—", ad: o.ad || "—",
      /* v1.0.10: ডেলিভারির ধরন (শুধু বিক্রয়ে; পুরনো ইনভয়েজে খালি) */
      deliveryMethod: isP ? "" : deliveryLabelOf(D, o) === "—" ? "" : deliveryLabelOf(D, o),
      deliveryMan: isP ? "" : nm(o.deliveryMan || ""),
      deliveryText: isP ? "" : deliveryTextOf(D, o) === "—" ? "" : deliveryTextOf(D, o),
      lines: lines, hasLineDiscount: lines.some(function (l) { return l.d > 0; }),
      subtotal: sub, discount: dc(o), dlv: dlv(o), costs: (o.costs || []).map(function (x) { return { n: x.n || "খরচ", a: round2(num(x.a)) }; }), costsTotal: c,
      returns: rets(D, o).map(function (r) { return { no: r.no, d: r.d, items: (r.items || []).map(function (x) { return { i: x.i, q: num(x.q) }; }), value: round2((r.items || []).reduce(function (a, x) { return a + num(x.v); }, 0)) }; }),
      retV: retV(D, o), receiptType: (settingsOf(D).receipt || {}).type || "a4"
    };
    if (isP) out.grandTotal = round2(sub - dc(o) + c - out.retV);
    else out.grandTotal = round2(sub - dc(o) + dlv(o));
    if (o.pm !== undefined) {
      var kk = isP ? "p" : "s";
      out.payment = { total: round2(isP ? sub - dc(o) + c : sub - dc(o) + dlv(o)), retV: out.retV, paid: paidOf(D, o, kk), due: dueOfInvoice(D, kk, o) };
      if (!isP) {
        var dst = deliveryBillState(D, o);
        out.payment.courierSettled = dst.courierSettled;
        out.payment.stuck = dst.outstanding;
        out.deliveryCod = dst.account ? true : false;
        out.deliveryAccountLabel = dst.account ? dst.account.label : "";
        out.deliveryAccountKey = dst.account ? dst.account.key : "";
      }
    }
    if (!isP && opts.internal) {
      var cg = round2(saleCogs(o, m) - retCg(D, o, m));
      var inc = round2(sub - dc(o) + dlv(o) - out.retV);
      out.internal = { income: inc, cogs: cg, costs: out.costs, totalCost: round2(cg + c), profit: round2(inc - cg - c) };
    }
    return out;
  }
  /* v1.0.15: বিক্রয় বিল থেকেই ডেলিভারি চালান — আলাদা চালান বানাতে হয় না।
   * চালানে দাম থাকে না (শুধু পণ্য ও পরিমাণ); দামসহ চাইলে withPrice। */
  function challanDataFromSale(D, o) {
    var rd = receiptData(D, "s", o, {});
    return {
      shop: rd.shop, branch: rd.branch, title: "ডেলিভারি চালান",
      no: rd.no, d: rd.d, who: rd.who, ph: rd.ph, ad: rd.ad,
      deliveryText: rd.deliveryText || "", deliveryMan: rd.deliveryMan || "",
      lines: rd.lines.map(function (l) { return { name: l.name, q: l.q, unit: l.unit || "", u: l.u, total: l.total }; }),
      totalQty: rd.lines.reduce(function (a, l) { return a + num(l.q); }, 0),
      subtotal: rd.subtotal, discount: rd.discount, dlv: rd.dlv, grandTotal: rd.grandTotal,
      /* v1.0.37: দামসহ চালানেও অ্যাডভান্স/পরিশোধযোগ্য (কাস্টমার কপি) */
      retV: rd.retV, paid: rd.payment ? rd.payment.paid : round2(rd.grandTotal - rd.retV),
      payable: rd.payment ? Math.max(0, rd.payment.due) : 0
    };
  }
  function returnReceiptData(D, r) {
    return {
      shop: shopInfo(D), title: r.k === "s" ? "বিক্রয় রিটার্ন (ক্রেডিট নোট)" : "ক্রয় রিটার্ন (ডেবিট নোট)",
      no: r.no, d: r.d, refno: r.refno, who: r.who || "—", ph: r.ph || "—", ad: r.ad || "—",
      lines: (r.items || []).map(function (x) { return { name: x.i, q: num(x.q), value: round2(num(x.v)) }; }),
      total: round2((r.items || []).reduce(function (a, x) { return a + num(x.v); }, 0)), note: r.note || ""
    };
  }
  /* বকেয়ার WhatsApp/SMS বার্তা */
  function dueMessage(D, party, opts) {
    opts = opts || {};
    var shop = shopInfo(D), S = settingsOf(D);
    var due = party.due != null ? party.due : dueOf(D, party.name || party);
    /* v1.0.13: শাখা-দৃশ্যে তাগাদায় শাখার নাম যোগ হয়; মিলিয়ে দৃশ্যে আগের লেখাই */
    var fromLine = (opts.branchId && hasBranches(D))
      ? shop.name + " (" + branchName(D, opts.branchId) + " শাখা) থেকে বলছি, আপনার বকেয়া " + fmtMoney(Math.abs(due), S) + "।"
      : shop.name + " থেকে জানানো যাচ্ছে, আপনার বকেয়া " + fmtMoney(Math.abs(due), S) + "।";
    var lines = [
      "আসসালামু আলাইকুম " + (party.name || party.who || party.n || "") + ",",
      fromLine
    ];
    if (party.no) lines.push("বিল নং: " + party.no);
    if (party.dueDate) lines.push("পরিশোধের শেষ তারিখ: " + party.dueDate);
    lines.push("অনুগ্রহ করে পরিশোধ করুন। ধন্যবাদ।");
    if (shop.ph) lines.push("যোগাযোগ: " + shop.ph);
    return lines.join("\n");
  }
  function whatsappLink(ph, text) {
    var p = phoneIntl(ph);
    return "https://wa.me/" + p + (text ? "?text=" + encodeURIComponent(text) : "");
  }

  /* ======================================================================
   * দিনের সারসংক্ষেপ, চার্টের ডাটা, ব্যাংক মিলকরণ
   * ==================================================================== */
  function daySummary(D, date, opts) {
    opts = opts || {};
    date = date || todayStr();
    var pl = profitLoss(D, date, date, { today: opts.today, branchId: opts.branchId, cacheKey: opts.cacheKey });
    var cf = cashFlow(D, date, date, { branchId: opts.branchId });
    var dues = duesList(D, opts.branchId);
    return {
      date: date, sales: pl.revN, grossSales: pl.rev, cogs: pl.cogsN, grossProfit: pl.gp,
      expenses: pl.exTot + pl.sc + pl.loss, net: pl.net,
      purchases: pl.purchasesTotal, cashIn: cf.totalIn, cashOut: cf.totalOut, cashNet: cf.net,
      receivable: dues.rc, payable: dues.py,
      lowStock: lowStockAlerts(D, opts).length, expiry: expiryAlerts(D, undefined, { today: date }).length,
      fxOverdue: fxOverdue(D, date, opts.branchId || null).length
    };
  }
  function chartData(D, opts) {
    opts = opts || {};
    var months = monthlyComparison(D, opts.from, opts.to, opts);
    return {
      monthly: months.map(function (m) { return { month: m.month, rev: m.rev, gp: m.gp, net: m.net, ex: m.ex }; }),
      topProducts: topProducts(D, opts.from, opts.to, { by: "rq", limit: opts.limit || 10, branchId: opts.branchId }),
      topProfit: topProducts(D, opts.from, opts.to, { by: "gp", limit: opts.limit || 10, branchId: opts.branchId }),
      balances: allBalances(D, opts.branchId)
    };
  }
  /* ব্যাংক মিলকরণ: মাধ্যমের লেনদেন বনাম স্টেটমেন্ট লাইন {d,a,k?} */
  function bankRecon(D, medium, statement, opts) {
    opts = opts || {};
    var mk = mediumKey(D, medium);
    var txs = arr(D, "t").filter(function (t) { return t.m === mk && inRange(t.d, opts.from, opts.to) && (!opts.branchId || branchOf(t) === opts.branchId); })
      .map(function (t) { return { id: t.id, d: t.d, a: num(t.a), k: t.k, n: t.n || "", signed: t.k === "in" ? num(t.a) : -num(t.a) }; });
    var lines = (statement || []).map(function (s, i) { return { idx: i, d: s.d, a: num(s.a), k: s.k || (num(s.a) >= 0 ? "in" : "out"), signed: s.signed != null ? num(s.signed) : (s.k === "out" ? -Math.abs(num(s.a)) : num(s.a)), n: s.n || "", matched: false }; });
    var matched = [], usedTx = {};
    lines.forEach(function (s) {
      var cand = txs.find(function (t) { return !usedTx[t.id] && Math.abs(t.signed - s.signed) < 0.005 && Math.abs(daysBetween(t.d, s.d)) <= (opts.windowDays == null ? 3 : opts.windowDays); });
      if (cand) { usedTx[cand.id] = 1; s.matched = true; s.txId = cand.id; matched.push({ statement: s, tx: cand }); }
    });
    var bookBalance = mediumBalance(D, mk, opts.branchId);
    var statementBalance = opts.statementBalance != null ? num(opts.statementBalance) : null;
    return {
      medium: mk, matched: matched,
      unmatchedTx: txs.filter(function (t) { return !usedTx[t.id]; }),
      unmatchedStatement: lines.filter(function (s) { return !s.matched; }),
      bookBalance: bookBalance, statementBalance: statementBalance,
      difference: statementBalance == null ? null : statementBalance - bookBalance
    };
  }
  /* অটো বারকোড (v1.0.7): EAN-13 — 894 (বাংলাদেশের GS1 প্রিফিক্স) + ৯ অঙ্কের ক্রমিক + চেক অঙ্ক।
   * v1.0.6-এ ভুল করে 880 (দক্ষিণ কোরিয়া) ছিল; ক্রমিক 880/894 দুটো মিলিয়েই এগোয়,
   * যাতে পুরনো 880 কোডের ক্রমিকের সঙ্গে সংঘর্ষ না হয়। */
  function ean13CheckDigit(code12) {
    var s2 = String(code12 || "");
    if (!/^\d{12}$/.test(s2)) return "";
    var sum = 0;
    for (var i = 0; i < 12; i++) sum += (+s2[i]) * (i % 2 === 0 ? 1 : 3);
    return String((10 - (sum % 10)) % 10);
  }
  function ean13Valid(code) {
    var c = String(code || "").trim();
    return /^\d{13}$/.test(c) && ean13CheckDigit(c.slice(0, 12)) === c[12];
  }
  /* বারকোড স্বাভাবিকীকরণ: বাংলা অঙ্ক→ইংরেজি, স্পেস/হাইফেন বাদ */
  function normBarcode(code) { return nz(code).replace(/[\s-]/g, ""); }
  /* 880/894 EAN-13 কোডের ৯ অঙ্কের ক্রমিক অংশ; না মিললে null */
  function barcodeSerial(code) {
    var m = /^(?:880|894)(\d{9})\d$/.exec(normBarcode(code));
    return m ? m[1] : null;
  }
  /* v1.0.9: পরের ক্রমিক — সেটিংসের সংরক্ষিত কাউন্টার ও বিদ্যমান কোডের
   * সর্বোচ্চ ক্রমিকের মধ্যে যেটা বড়, তার পরেরটা। ফলে সর্বোচ্চ পণ্য
   * মুছে ফেললেও ক্রমিক পুনরায় ব্যবহৃত হয় না। */
  function barcodeSerialNext(D) {
    var maxSerial = 0;
    arr(D, "k").forEach(function (p) {
      /* v1.0.10: শুধু আমাদের অটো কোডের ক্রমিক গণনা হয় — প্যাকেটের
       * বড় ক্রমিকের কোড (যেমন 8801234567893) কাউন্টার নষ্ট করবে না। */
      var info = autoBarcodeInfo(p.barcode || "");
      if (info) maxSerial = Math.max(maxSerial, info.serial);
    });
    var saved = Math.floor(num(settingsOf(D).barcodeSerialNext)) || 0;
    return Math.max(saved, maxSerial + 1, 1);
  }
  function genBarcode(D) {
    var used = {};
    arr(D, "k").forEach(function (p) { if (p.barcode) used[normBarcode(p.barcode)] = 1; });
    var serial = barcodeSerialNext(D);
    for (var guard = 0; guard < 100000; guard++) {
      var base = "894" + String(serial).padStart(9, "0");
      var code = base + ean13CheckDigit(base);
      if (!used[code]) return code;
      serial++;
    }
    return "";
  }
  /* অটো বারকোড চেনা (v1.0.10): 880/894 প্রিফিক্স + ছোট ক্রমিক
   * (আমাদের বসানো কোড)। প্যাকেটের আসল GS1 কোডে ক্রমিক অংশে এতগুলো
   * শূন্য থাকে না, তাই ক্রমিক < 100000 হলেই অটো ধরা হয় — প্যাকেটের
   * কোড কখনো ছোঁয়া হয় না। ১৪ অঙ্কের বিকৃত কোডও (মাঝে বাড়তি শূন্য)
   * ধরা পড়ে: ক্রমিক = প্রিফিক্স ও শেষ অঙ্কের মাঝের সংখ্যা। */
  function autoBarcodeInfo(code) {
    var c = normBarcode(code);
    var m = /^(880|894)(\d{10,11})$/.exec(c);
    if (!m) return null;
    var serial = parseInt(m[2].slice(0, -1), 10);
    if (!(serial >= 0) || serial >= 100000) return null;
    return { prefix: m[1], serial: serial, code: c, valid: ean13Valid(c) };
  }
  /* অবৈধ অটো কোডের মেরামত: ক্রমিক রেখে 894 + নতুন চেক অঙ্ক।
   * বৈধ কোড বা প্যাকেটের কোড হলে null (ছোঁয়া হয় না)। */
  function repairAutoBarcode(code) {
    var info = autoBarcodeInfo(code);
    if (!info || info.valid) return null;
    var base = "894" + String(info.serial).padStart(9, "0");
    return base + ean13CheckDigit(base);
  }
  /* বারকোড মেরামতের তালিকা (v1.0.10, pure — D বদলায় না): অবৈধ অটো
   * কোড ক্রমিক রেখে ঠিক হয় (সংঘর্ষে পরের ফাঁকা ক্রমিক); প্যাকেটের
   * কোড ছোঁয়া হয় না — বার ছাপা যাবে না এমন প্যাকেট কোড
   * invalidPacket-এ তালিকাভুক্ত হয় যাতে মালিককে সতর্ক করা যায়। */
  function planBarcodeRepairs(D) {
    var used = {};
    arr(D, "k").forEach(function (p) { if (p.barcode) used[normBarcode(p.barcode)] = p.id; });
    var repairs = [], invalidPacket = [];
    var serialNext = barcodeSerialNext(D);
    arr(D, "k").forEach(function (p) {
      var code = normBarcode(p.barcode || "");
      if (!code) return;
      var info = autoBarcodeInfo(code);
      if (info) {
        if (info.valid) return;
        var nw = repairAutoBarcode(code);
        if (used[nw] && used[nw] !== p.id) {
          var guard = 0;
          while (guard++ < 100000) {
            var base = "894" + String(serialNext).padStart(9, "0");
            nw = base + ean13CheckDigit(base);
            serialNext++;
            if (!used[nw]) break;
          }
        }
        used[nw] = p.id;
        repairs.push({ id: p.id, n: p.n, oldCode: code, newCode: nw, reason: code.length !== 13 ? "অঙ্কের সংখ্যা ঠিক নেই" : "চেক অঙ্ক মেলে না" });
        return;
      }
      if (!ean13Valid(code)) invalidPacket.push({ id: p.id, n: p.n, code: code });
    });
    return { repairs: repairs, invalidPacket: invalidPacket };
  }
  /* v1.0.10: সব অটো বারকোড সিরিয়ালে সাজানো (renumber) — মালিকের
   * অনুরোধ: ~৫৭টি পণ্যের ক্রমিক ৬০০+ হয়ে গেছে। পণ্য তালিকার ক্রমে
   * (নামের ক্রমে) অটো কোডগুলো ১, ২, ৩… হয়; প্যাকেটের কোড ছোঁয়া
   * হয় না; চেক অঙ্ক নতুন করে বসে; পরের নতুন পণ্য পাবে N+1।
   * পুরনো কোড alias-এ থাকে যাতে আগের ছাপা লেবেলও স্ক্যানে চেনে। */
  function planBarcodeRenumber(D) {
    var autos = arr(D, "k").filter(function (p) { return autoBarcodeInfo(p.barcode || ""); })
      .slice().sort(function (a, b) {
        var c = String(a.n || "").localeCompare(String(b.n || ""), "bn");
        return c || String(a.id).localeCompare(String(b.id));
      });
    var list = [], aliases = {};
    autos.forEach(function (p, i) {
      var serial = i + 1;
      var base = "894" + String(serial).padStart(9, "0");
      var newCode = base + ean13CheckDigit(base);
      var oldCode = normBarcode(p.barcode || "");
      var changed = oldCode !== newCode;
      list.push({ id: p.id, n: p.n, oldCode: oldCode, newCode: newCode, serial: serial, changed: changed });
      if (changed) {
        aliases[oldCode] = p.id;
        var oi = autoBarcodeInfo(oldCode);
        if (oi) aliases["ser:" + oi.serial] = p.id;
      }
    });
    return {
      list: list, count: list.length,
      changed: list.filter(function (x) { return x.changed; }),
      changedCount: list.filter(function (x) { return x.changed; }).length,
      nextSerial: list.length + 1, aliases: aliases
    };
  }
  /* পুরনো 880 বারকোড 894-এ বদলের তালিকা (pure — D বদলায় না):
   * ক্রমিক রেখে 894-এর নতুন চেক অঙ্ক। v1.0.10: চেক অঙ্ক ভুল থাকা
   * 880 কোডও বদলায় (আগে বাদ পড়ত — Brienne-এর লেবেলে বার আসত না)।
   * নতুন কোড অন্য পণ্যে আগে থেকে থাকলে সেই পণ্য বাদ (সংঘর্ষ এড়াতে)। */
  function regenerateBarcodes894(D) {
    var used = {};
    arr(D, "k").forEach(function (p) { if (p.barcode) used[normBarcode(p.barcode)] = p.id; });
    var out = [];
    arr(D, "k").forEach(function (p) {
      var info = autoBarcodeInfo(p.barcode || "");
      if (!info || info.prefix !== "880") return;
      var base = "894" + String(info.serial).padStart(9, "0");
      var nw = base + ean13CheckDigit(base);
      if (used[nw] && used[nw] !== p.id) return;
      out.push({ id: p.id, oldCode: normBarcode(p.barcode || ""), newCode: nw });
    });
    return out;
  }
  /* বারকোড-ছাড়া পণ্যে 894 বারকোড বসানোর তালিকা (v1.0.8, pure — D বদলায় না):
   * শুধু যাদের বারকোড ঘর খালি; প্যাকেটের নিজের বারকোড থাকলে ছোঁয়া হয় না।
   * ids দিলে শুধু ওই পণ্যগুলো। নতুন কোড আগের সব কোডের সঙ্গে অনন্য। */
  function planBulkBarcodes(D, ids) {
    var only = null;
    if (Array.isArray(ids) && ids.length) { only = {}; ids.forEach(function (id) { only[id] = 1; }); }
    var used = {};
    arr(D, "k").forEach(function (p) { if (p.barcode) used[normBarcode(p.barcode)] = 1; });
    var serial = barcodeSerialNext(D), out = [];
    arr(D, "k").forEach(function (p) {
      if (only && !only[p.id]) return;
      if (normBarcode(p.barcode || "")) return;
      var code = "";
      for (var guard = 0; guard < 100000; guard++) {
        var base = "894" + String(serial).padStart(9, "0");
        code = base + ean13CheckDigit(base);
        serial++;
        if (!used[code]) break;
        code = "";
      }
      if (!code) return;
      used[code] = 1;
      out.push({ id: p.id, n: p.n, newCode: code });
    });
    return out;
  }
  function missingBarcodeCount(D, ids) { return planBulkBarcodes(D, ids).length; }
  /* Excel/CSV থেকে পণ্য ইমপোর্টের সারি-ম্যাপিং (pure)
   * v1.0.27: নতুন ৯-কলাম (পণ্যের নাম, ক্যাটাগরি, ব্র্যান্ড, একক, বিক্রয়
   * মূল্য, ক্রয় মূল্য, প্রাথমিক স্টক, কম স্টকের সীমা, বারকোড) ও পুরনো
   * ৫-কলাম (নাম, একক, বিক্রয় মূল্য, কম স্টকের সীমা, বারকোড) দুটোই
   * চলবে। প্রথম সারিতে শিরোনাম থাকলে শিরোনামের নাম ধরে কলাম মেলে
   * (ক্রম বদলালেও); শিরোনাম না থাকলে পুরনো ৫-কলামের ক্রম ধরা হয়। */
  var IMPORT_HEADERS = [
    ["n", ["পণ্যের নাম", "নাম", "name", "product"]],
    ["category", ["ক্যাটাগরি", "category", "cat"]],
    ["brand", ["ব্র্যান্ড", "brand"]],
    ["unit", ["একক", "unit"]],
    ["sp", ["বিক্রয় মূল্য", "বিক্রয় মূল্য", "price", "sp", "sale price"]],
    ["cp", ["ক্রয় মূল্য", "ক্রয় মূল্য", "cost", "cp", "purchase price", "buy price"]],
    ["opening", ["প্রাথমিক স্টক", "opening", "opening stock", "stock"]],
    ["min", ["কম স্টকের সীমা", "min", "low stock", "সীমা"]],
    ["barcode", ["বারকোড", "barcode", "code"]],
    /* v1.0.33: নিজস্ব কোডের কলাম ("code" শিরোনাম পুরনো ফাইলে বারকোডই
     * বোঝায় — পেছনের সামঞ্জস্যের জন্য ওটা বারকোডেই থাকে) */
    ["code", ["পণ্য কোড", "কোড", "product code", "ch code", "chcode"]]
  ];
  function importHeaderMap(row) {
    if (!Array.isArray(row)) return null;
    var map = {}, hits = 0;
    row.forEach(function (cell, i) {
      var c = String(cell == null ? "" : cell).trim().toLowerCase();
      if (!c) return;
      IMPORT_HEADERS.forEach(function (h) {
        if (h[1].some(function (x) { return x.toLowerCase() === c; })) { map[h[0]] = i; hits++; }
      });
    });
    /* অন্তত নাম + আরেকটা শিরোনাম মিললেই শিরোনাম-সারি ধরা হয় */
    return (map.n !== undefined && hits >= 2) ? map : null;
  }
  function parseProductRows(rows) {
    var out = [], errors = [];
    var hmap = (rows && rows.length) ? importHeaderMap(rows[0]) : null;
    (rows || []).forEach(function (r, idx) {
      if (idx === 0 && hmap) return; /* শিরোনাম সারি */
      var o;
      if (Array.isArray(r)) {
        if (hmap) {
          o = {};
          Object.keys(hmap).forEach(function (f) { o[f] = r[hmap[f]]; });
        } else {
          o = { n: r[0], unit: r[1], sp: r[2], min: r[3], barcode: r[4] };
        }
      } else o = r || {};
      var n = nm(o.n || o.name || o["পণ্যের নাম"] || "");
      if (!n) { if (idx > 0) errors.push({ row: idx + 1, error: "পণ্যের নাম নেই" }); return; }
      var spRaw = o.sp != null ? o.sp : o.price;
      /* শিরোনাম-ম্যাপ ছাড়া পুরনো ফাইলের header সারি: দামের ঘর সংখ্যা
       * না হলে, অথবা নাম শিরোনামের মতো ও দাম খালি হলে বাদ। সংখ্যাসহ
       * আসল পণ্যের সারি (নামে "পণ্য" থাকলেও) বাদ যায় না। */
      if (idx === 0 && ((spRaw !== undefined && spRaw !== "" && isNaN(+spRaw)) || (/name|পণ্য|product|নাম/i.test(n) && (spRaw === undefined || spRaw === "")))) return;
      out.push({
        n: n, unit: nm(o.unit || o["একক"] || ""), sp: num(o.sp != null ? o.sp : o.price), min: num(o.min),
        category: nm(o.category || o["ক্যাটাগরি"] || ""), brand: nm(o.brand || o["ব্র্যান্ড"] || ""),
        cp: num(o.cp != null ? o.cp : o["ক্রয় মূল্য"]), opening: num(o.opening != null ? o.opening : o["প্রাথমিক স্টক"]),
        barcode: nm(o.barcode || o["বারকোড"] || ""), code: nm(o.code || o["পণ্য কোড"] || ""),
        expiryDate: o.expiryDate || "", altUnit: nm(o.altUnit || ""), conversion: num(o.conversion)
      });
    });
    return { products: out, errors: errors };
  }
  /* v1.0.27: প্রাথমিক স্টক মডেল — প্রতিটি পণ্য+শাখার জন্য একটি "প্রাথমিক
   * স্টক" এন্ট্রি (a kind, open=1, u=ক্রয়মূল্য)। calc-এ এটি ক্রয়ের মতো
   * স্টক ও গড়-দামে মেশে, কিন্তু কোনো ক্রয় বিল, দেনা বা টাকার লেনদেন
   * তৈরি হয় না। একই ফাইল আবার ইমপোর্ট করলে ওই এন্ট্রির পরিমাণ/দাম
   * হালনাগাদ হয় (দ্বিগুণ হয় না)। */
  function openingEntryFor(D, name, branchId) {
    var key = nk(name);
    return arr(D, "a").find(function (a) { return a.open && nk(a.i) === key && branchOf(a) === (branchId || MAIN_BRANCH); }) || null;
  }
  function importProducts(D, rows, opts) {
    opts = opts || {};
    var parsed = parseProductRows(rows), added = [], updated = [], skipped = [], openings = [];
    var branchId = opts.branchId || MAIN_BRANCH;
    var openDate = opts.date || todayStr();
    /* v1.0.9: বারকোড-ছাড়া নতুন পণ্যে ক্রমিক অনুযায়ী 894 বারকোড বসে;
     * হালনাগাদে খালি বারকোড আগের কোড মুছবে না। */
    var usedBc = {};
    arr(D, "k").forEach(function (p) { if (p.barcode) usedBc[normBarcode(p.barcode)] = 1; });
    var serial = barcodeSerialNext(D);
    /* v1.0.33: পণ্য কোড — আগে বিদ্যমান পণ্যের কোড নিশ্চিত (ডুপ্লিকেট
     * মেটানোসহ), তারপর আমদানির কোড: ফাঁকা থাকলে ফাইলের কোডই বসে,
     * অন্য পণ্যে থাকলে পরের ফাঁকা কোড + রিপোর্ট (errors-এ)। কোড-কলাম
     * ছাড়া পুরনো ফাইলে নিজে থেকে পরের কোড বসে। */
    var codeEnsure = ensureProductCodes(D);
    var codeReport = { assigned: [], conflicts: codeEnsure.conflicts.slice() };
    var usedCodes = {}, deletedCodes = deletedCodeSet(D);
    arr(D, "k").forEach(function (p) { var cn = productCodeNum(p.code); if (cn > 0) usedCodes[cn] = p; });
    var codeNext = codeEnsure.next;
    function takeCodeNum() {
      while (usedCodes[codeNext] || deletedCodes[codeNext]) codeNext++;
      return codeNext++;
    }
    function resolveImportCode(p, selfRec) {
      var want = productCodeNum(p.code);
      if (want > 0) {
        var owner = usedCodes[want];
        if (!owner || owner === selfRec) {
          if (selfRec) usedCodes[want] = selfRec;
          if (codeNext <= want) codeNext = want + 1;
          return formatProductCode(want);
        }
        var got = formatProductCode(takeCodeNum());
        if (selfRec) usedCodes[productCodeNum(got)] = selfRec;
        var msg = "«" + p.n + "»: পণ্য কোড " + formatProductCode(want) + " আগেই «" + owner.n + "» পণ্যে আছে — এই পণ্যে " + got + " বসানো হয়েছে।";
        parsed.errors.push(msg);
        codeReport.conflicts.push({ n: p.n, from: formatProductCode(want), to: got, keptBy: owner.n });
        return got;
      }
      if (p.code) {
        parsed.errors.push("«" + p.n + "»: পণ্য কোড «" + p.code + "» ঠিক নয় (CH0001 ধরনের হতে হবে) — নিজে থেকে কোড বসানো হয়েছে।");
      }
      var auto = formatProductCode(takeCodeNum());
      if (selfRec) usedCodes[productCodeNum(auto)] = selfRec;
      return auto;
    }
    function nextAutoCode() {
      for (var guard = 0; guard < 100000; guard++) {
        var base = "894" + String(serial).padStart(9, "0");
        var code = base + ean13CheckDigit(base);
        serial++;
        if (!usedBc[code]) { usedBc[code] = 1; return code; }
      }
      return "";
    }
    function applyOpening(prod) {
      var q = num(prod._openingQty);
      if (!(q > 0)) return;
      var u = num(prod.cp);
      var ex = openingEntryFor(D, prod.n, branchId);
      if (ex) {
        ex.q = q; ex.u = u; ex.d = openDate; ex.n = "প্রাথমিক স্টক (ইমপোর্ট)";
        openings.push({ record: ex, isNew: false, name: prod.n, q: q, u: u, value: round2(q * u) });
      } else {
        var rec = { id: uid(), d: openDate, i: prod.n, q: q, u: u, open: 1, n: "প্রাথমিক স্টক (ইমপোর্ট)", branchId: branchId };
        D.a.push(rec);
        openings.push({ record: rec, isNew: true, name: prod.n, q: q, u: u, value: round2(q * u) });
      }
    }
    /* v1.0.29 (গ১): আমদানি করা category/brand তালিকার বানানে মেলে
     * (nk এক হলে বিদ্যমান বানানই বসে — "wanpy" আর "Wanpy" দুটো হয় না);
     * নতুন নামের রেজিস্ট্রি রেকর্ড তৈরি হয় (নিচে addedMasters)। */
    var masterCanon = { categories: {}, brands: {} };
    Object.keys(MASTER_KINDS).forEach(function (kind) {
      masterList(D, kind).forEach(function (name) { masterCanon[kind][nk(name)] = name; });
    });
    function canonMaster(kind, value) {
      var v = nm(value || "");
      if (!v) return "";
      if (!masterCanon[kind][nk(v)]) masterCanon[kind][nk(v)] = v;
      return masterCanon[kind][nk(v)];
    }
    parsed.products.forEach(function (p) {
      p.category = canonMaster("categories", p.category);
      p.brand = canonMaster("brands", p.brand);
      var ex = arr(D, "k").find(function (x) { return nk(x.n) === nk(p.n); });
      if (ex) {
        if (opts.updateExisting) {
          var upd = Object.assign({}, p);
          var oq = upd.opening; delete upd.opening;
          if (!normBarcode(upd.barcode || "")) delete upd.barcode;
          /* v1.0.16 (#10): অন্য পণ্যের বারকোড বসানো যাবে না */
          if (upd.barcode && barcodeOwner(D, upd.barcode, ex.id)) {
            parsed.errors.push("«" + p.n + "»: বারকোড " + upd.barcode + " আগেই «" + barcodeOwner(D, upd.barcode, ex.id).n + "» পণ্যে আছে — বারকোড বদলানো হয়নি।");
            delete upd.barcode;
          }
          /* v1.0.33: প্রতিষ্ঠিত কোড বদলায় না — ফাইলে অন্য কোড থাকলে
           * রিপোর্টসহ আগেরটাই থাকে; পণ্যের কোড না থাকলে ফাইলেরটা/
           * পরের ফাঁকাটা বসে। */
          var fileCode = upd.code; delete upd.code;
          if (!(productCodeNum(ex.code) > 0)) {
            ex.code = resolveImportCode({ n: ex.n, code: fileCode }, ex);
            codeReport.assigned.push({ n: ex.n, code: ex.code });
          } else if (fileCode && productCodeNum(fileCode) !== productCodeNum(ex.code)) {
            parsed.errors.push("«" + ex.n + "»: ফাইলের পণ্য কোড " + fileCode + " বসানো হয়নি — আগের কোড " + productCodeOf(ex) + "-ই থাকল (কোড বদলানো যায় না)।");
            codeReport.conflicts.push({ n: ex.n, from: fileCode, to: productCodeOf(ex), keptBy: ex.n });
          }
          Object.assign(ex, upd, { n: ex.n });
          ex._openingQty = oq;
          applyOpening(ex); delete ex._openingQty;
          updated.push(ex);
        }
        else skipped.push(p);
      } else {
        var rec = Object.assign({ id: uid() }, p);
        var oq2 = rec.opening; delete rec.opening;
        if (!normBarcode(rec.barcode || "")) rec.barcode = nextAutoCode();
        else if (barcodeOwner(D, rec.barcode, rec.id)) {
          parsed.errors.push("«" + p.n + "»: বারকোড " + rec.barcode + " আগেই «" + barcodeOwner(D, rec.barcode, rec.id).n + "» পণ্যে আছে — পণ্যটি বাদ দেওয়া হয়েছে।");
          skipped.push(p); return;
        }
        else usedBc[normBarcode(rec.barcode)] = 1;
        rec.code = resolveImportCode(rec, rec);
        if (!rec.createdAt) rec.createdAt = new Date().toISOString();
        codeReport.assigned.push({ n: rec.n, code: rec.code });
        D.k.push(rec); added.push(rec);
        rec._openingQty = oq2;
        applyOpening(rec); delete rec._openingQty;
      }
    });
    if (D.settings) D.settings.barcodeSerialNext = Math.max(Math.floor(num(D.settings.barcodeSerialNext)) || 0, serial);
    if (D.settings) D.settings.productCodeNext = Math.max(Math.floor(num(D.settings.productCodeNext)) || 0, codeNext);
    /* v1.0.29 (গ১): যোগ/হালনাগাদ হওয়া পণ্যের নতুন category/brand নামের
     * রেজিস্ট্রি রেকর্ড D-তে বসে; addedMasters [{kind, record}] কলার
     * সিঙ্ক করবে (store.importProductsStore নিজেই put করে; সরাসরি
     * H.importProducts ডাকলে প্রতিটা S.put(kind, record) করতে হবে)।
     * বাদ-যাওয়া (skipped) সারির নাম রেজিস্ট্রিতে ঢোকে না। */
    var addedMasters = [];
    Object.keys(MASTER_KINDS).forEach(function (kind) {
      if (!Array.isArray(D[kind])) D[kind] = [];
      var field = MASTER_KINDS[kind].field, seen = {};
      added.concat(updated).forEach(function (prod) {
        var v = nm(prod[field] || "");
        if (!v || seen[nk(v)]) return;
        seen[nk(v)] = 1;
        if (masterRecordsOf(D, kind, v).length) return;
        var rec = { id: masterIdFor(D, kind, v), name: v };
        D[kind].push(rec);
        addedMasters.push({ kind: kind, record: rec });
      });
    });
    var openQty = openings.reduce(function (a, x) { return a + x.q; }, 0);
    var openVal = round2(openings.reduce(function (a, x) { return a + x.value; }, 0));
    return {
      added: added, updated: updated, skipped: skipped, errors: parsed.errors,
      codeReport: codeReport, codeEnsureChanged: codeEnsure.changed,
      openings: openings, openingBranchId: branchId, addedMasters: addedMasters,
      openingTotals: { count: openings.length, qty: round2(openQty), value: openVal }
    };
  }
  /* v1.0.29 (ক১): ইমপোর্টের পূর্বরূপ — D-র ক্লোনে importProducts চালিয়ে
   * ফল দেখায়; আসল D একদম বদলায় না (প্রাথমিক স্টক/বারকোড ক্রমিক/
   * রেজিস্ট্রিসহ সব পার্শ্ব-প্রভাব ক্লোনেই থাকে)। ফেরতের added/updated/
   * skipped/openings ক্লোনের রেকর্ড — শুধু দেখানোর জন্য, সেভ করা যাবে না।
   * counts: {added, updated, skipped, errors, openings, addedMasters} */
  function previewImport(D, rows, opts) {
    var copy = clone(D || {});
    OLD_KEYS.concat(NEW_KEYS).forEach(function (k) { if (!Array.isArray(copy[k])) copy[k] = []; });
    if (!copy.settings || typeof copy.settings !== "object") copy.settings = {};
    var res = importProducts(copy, rows, opts || {});
    res.counts = {
      added: res.added.length, updated: res.updated.length,
      skipped: res.skipped.length, errors: res.errors.length,
      openings: res.openings.length, addedMasters: (res.addedMasters || []).length,
      codeConflicts: res.codeReport ? res.codeReport.conflicts.length : 0
    };
    return res;
  }

  /* ===== v1.0.27: পণ্য ফিল্টার (ক্যাটাগরি/ব্র্যান্ড/স্টক-অবস্থা) ===== */
  function distinctField(D, field) {
    var seen = {}, out = [];
    arr(D, "k").forEach(function (p) {
      var v = nm(p[field] || "");
      if (v && !seen[nk(v)]) { seen[nk(v)] = 1; out.push(v); }
    });
    return out.sort(function (a, b) { return String(a).localeCompare(String(b), "bn"); });
  }
  function productCategories(D) { return distinctField(D, "category"); }
  function productBrands(D) { return distinctField(D, "brand"); }
  /* filter: {status: ""|"ok"|"low"|"out", category, brand} — খালি = সব */
  function stockFilterActive(f) { return !!(f && (f.status || f.category || f.brand)); }
  function stockFilterMatch(row, f) {
    if (!stockFilterActive(f)) return true;
    if (f.status && row.state !== f.status) return false;
    if (f.category && nk(row.category || "") !== nk(f.category)) return false;
    if (f.brand && nk(row.brand || "") !== nk(f.brand)) return false;
    return true;
  }
  function filterStockRows(rows, f) {
    return (rows || []).filter(function (r) { return stockFilterMatch(r, f); });
  }
  function stockRowsTotals(rows) {
    rows = rows || [];
    return {
      totalVal: round2(rows.reduce(function (a, r) { return a + num(r.val); }, 0)),
      totalOpening: round2(rows.reduce(function (a, r) { return a + num(r.opening); }, 0)),
      totalIn: round2(rows.reduce(function (a, r) { return a + num(r.inQ); }, 0)),
      totalOut: round2(rows.reduce(function (a, r) { return a + num(r.outQ); }, 0)),
      totalClosing: round2(rows.reduce(function (a, r) { return a + num(r.closing); }, 0)),
      totalLeft: round2(rows.reduce(function (a, r) { return a + num(r.left); }, 0))
    };
  }
  function stockFilterText(f) {
    if (!stockFilterActive(f)) return "";
    var bits = [];
    if (f.status) bits.push("স্টক: " + (f.status === "ok" ? "স্টকে আছে" : f.status === "low" ? "স্টক কম" : "স্টক আউট"));
    if (f.category) bits.push("ক্যাটাগরি: " + f.category);
    if (f.brand) bits.push("ব্র্যান্ড: " + f.brand);
    return "ফিল্টার চালু: " + bits.join(" • ");
  }

  /* ===== v1.0.29 (গ১): ক্যাটাগরি/ব্র্যান্ড মাস্টার তালিকা =====
   * রেজিস্ট্রি রেকর্ড {id, name} D.categories / D.brands-এ থাকে (zz_ ডক,
   * ঘরভিত্তিক মিল)। পণ্যের category/brand নাম-স্ট্রিংই থাকে — রেজিস্ট্রি
   * শুধু নামের তালিকা/বানান এক রাখার জন্য; টাকা, স্টক, ফিল্টার সব
   * আগের মতো পণ্যের স্ট্রিং দিয়েই চলে। রেজিস্ট্রি না থাকলেও (মাইগ্রেশনের
   * আগে/কর্মীর ডিভাইসে) তালিকা পণ্য থেকেই ডিরাইভ হয় (masterList union)।
   * id নির্ণেয়: nk(name)-এর দ্বৈত হ্যাশ — সব ডিভাইসে একই নামে একই id,
   * তাই একাধিক ডিভাইসে মাইগ্রেশন হলেও ডুপ্লিকেট জমে না। নাম বদলালে
   * রেকর্ডের id বদলায় না (শুধু name ঘর বদলায়, _fs ছাপসহ)। */
  var MASTER_KINDS = {
    categories: { field: "category", prefix: "cat_", label: "ক্যাটাগরি" },
    brands: { field: "brand", prefix: "br_", label: "ব্র্যান্ড" }
  };
  function masterInfo(kind) { return MASTER_KINDS[kind] || null; }
  /* FNV-1a + djb2 (দুটোই ৩২-বিট) — সংঘর্ষের সম্ভাবনা কার্যত শূন্য */
  function masterHash(s) {
    var h1 = 2166136261, h2 = 5381;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 16777619);
      h2 = ((h2 << 5) + h2 + c) | 0;
    }
    return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36);
  }
  /* নির্ণেয় id; হ্যাশ-সংঘর্ষে (একই id, অন্য নাম) _2/_3 প্রত্যয় —
   * ensureMasterLists নাম সাজিয়ে প্রসেস করে বলে মাইগ্রেশনে নির্ণেয়ই থাকে */
  function masterIdFor(D, kind, name) {
    var info = masterInfo(kind);
    if (!info) return "";
    var base = info.prefix + masterHash(nk(name)), id = base, n = 1;
    var taken = {};
    arr(D, kind).forEach(function (r) { if (r && r.id) taken[r.id] = nk(r.name || ""); });
    while (taken[id] !== undefined && taken[id] !== nk(name)) { n++; id = base + "_" + n; }
    return id;
  }
  function masterRecordsOf(D, kind, name) {
    var key = nk(name);
    return arr(D, kind).filter(function (r) { return r && nk(r.name || "") === key; });
  }
  /* তালিকার নাম: রেজিস্ট্রি ∪ পণ্যের মান (nk দিয়ে ডিডুপ, রেজিস্ট্রির
   * বানান প্রাধান্য পায়), বাংলা সাজানো */
  function masterList(D, kind) {
    var info = masterInfo(kind);
    if (!info) return [];
    var seen = {}, out = [];
    arr(D, kind).forEach(function (r) {
      var v = nm(r && r.name || "");
      if (v && !seen[nk(v)]) { seen[nk(v)] = 1; out.push(v); }
    });
    arr(D, "k").forEach(function (p) {
      var v = nm(p[info.field] || "");
      if (v && !seen[nk(v)]) { seen[nk(v)] = 1; out.push(v); }
    });
    return out.sort(function (a, b) { return String(a).localeCompare(String(b), "bn"); });
  }
  /* নাম + পণ্যের সংখ্যা (গ১ পর্দার জন্য) */
  function masterUsage(D, kind) {
    var info = masterInfo(kind);
    if (!info) return [];
    return masterList(D, kind).map(function (name) {
      var ids = arr(D, "k").filter(function (p) { return nk(p[info.field] || "") === nk(name); })
        .map(function (p) { return p.id; });
      return { name: name, count: ids.length, productIds: ids };
    });
  }
  /* মাইগ্রেশন: পণ্যের সব স্বতন্ত্র category/brand মানের জন্য রেজিস্ট্রি
   * রেকর্ড না থাকলে তৈরি করে D-তে বসায়; তৈরি হওয়া [{kind, record}]
   * ফেরত দেয় — কলার (store) প্রতিটা S.put(kind, record) করে সিঙ্ক করবে।
   * idempotent: আবার চালালে খালি তালিকা। */
  function ensureMasterLists(D) {
    var created = [];
    Object.keys(MASTER_KINDS).forEach(function (kind) {
      if (!Array.isArray(D[kind])) D[kind] = [];
      var info = MASTER_KINDS[kind];
      var have = {};
      arr(D, kind).forEach(function (r) { if (r && nm(r.name || "")) have[nk(r.name)] = 1; });
      var values = {};
      arr(D, "k").forEach(function (p) {
        var v = nm(p[info.field] || "");
        if (v && !values[nk(v)]) values[nk(v)] = v;
      });
      Object.keys(values).sort().forEach(function (key) {
        if (have[key]) return;
        var rec = { id: masterIdFor(D, kind, values[key]), name: values[key] };
        D[kind].push(rec);
        have[key] = 1;
        created.push({ kind: kind, record: rec });
      });
    });
    return created;
  }
  /* নাম বদলের পরিকল্পনা (pure — D বদলায় না; প্রয়োগ store-এর কাজ)।
   * অন্য বিদ্যমান নামে বদল = মিলিয়ে দেওয়া (merge) অনুমোদিত: পণ্য
   * লক্ষ্য নাম পায়, পুরনো রেজিস্ট্রি রেকর্ড মোছে। শুধু বানান/কেস
   * বদলও (sameName) চলবে। খালি নতুন নাম চলবে না — সব পণ্য থেকে
   * মুছতে হলে প্রতি পণ্যে আলাদা করে খালি করতে হবে (গ১ সিদ্ধান্ত)। */
  function planRenameMaster(D, kind, oldName, newName) {
    var info = masterInfo(kind);
    if (!info) return { ok: false, error: "অজানা তালিকা।" };
    var oldNm = nm(oldName || ""), newNm = nm(newName || "");
    if (!oldNm) return { ok: false, error: info.label + "র নাম দিন।" };
    if (!newNm) return { ok: false, error: "নতুন নাম খালি রাখা যাবে না।" };
    var list = masterList(D, kind);
    var oldCanon = list.find(function (x) { return nk(x) === nk(oldNm); }) || "";
    if (!oldCanon) return { ok: false, error: "«" + oldNm + "» নামে কোনো " + info.label + " পাওয়া যায়নি।" };
    var sameName = nk(newNm) === nk(oldCanon);
    var mergeTarget = sameName ? "" : (list.find(function (x) { return nk(x) === nk(newNm); }) || "");
    var target = mergeTarget || newNm;
    var affected = arr(D, "k")
      .filter(function (p) { return nk(p[info.field] || "") === nk(oldCanon); })
      .map(function (p) { return { id: p.id, n: p.n }; });
    var oldRecs = masterRecordsOf(D, kind, oldCanon);
    return {
      ok: true, kind: kind, field: info.field, label: info.label,
      oldName: oldCanon, newName: target, sameName: sameName, merge: !!mergeTarget,
      affected: affected, affectedCount: affected.length,
      /* merge: পুরনো রেজিস্ট্রি মোছে (লক্ষ্যের রেকর্ড না থাকলে তৈরি হয়);
       * নাহলে পুরনো রেকর্ডের name বদলায়, রেকর্ডই না থাকলে তৈরি হয় */
      registryUpdate: mergeTarget ? [] : oldRecs.map(function (r) { return r.id; }),
      registryRemove: mergeTarget ? oldRecs.map(function (r) { return r.id; }) : [],
      registryCreate: mergeTarget ? masterRecordsOf(D, kind, target).length === 0 : oldRecs.length === 0
    };
  }
  /* মোছার পরিকল্পনা (pure): পণ্যে ব্যবহৃত হলে আটকায় + পণ্যের তালিকা */
  function planDeleteMaster(D, kind, name) {
    var info = masterInfo(kind);
    if (!info) return { ok: false, error: "অজানা তালিকা।" };
    var nmName = nm(name || "");
    if (!nmName) return { ok: false, error: info.label + "র নাম দিন।" };
    var canon = masterList(D, kind).find(function (x) { return nk(x) === nk(nmName); }) || "";
    if (!canon) return { ok: false, error: "«" + nmName + "» নামে কোনো " + info.label + " পাওয়া যায়নি।" };
    var used = arr(D, "k")
      .filter(function (p) { return nk(p[info.field] || "") === nk(canon); })
      .map(function (p) { return { id: p.id, n: p.n }; });
    if (used.length) {
      return {
        ok: false, blocked: true, kind: kind, label: info.label, name: canon,
        count: used.length, products: used,
        error: "«" + canon + "» " + used.length + "টি পণ্যে ব্যবহৃত হচ্ছে — আগে ওই পণ্যগুলোর " + info.label + " বদলান বা নাম বদলে অন্য নামে মিলিয়ে দিন।"
      };
    }
    return {
      ok: true, blocked: false, kind: kind, label: info.label, name: canon,
      count: 0, products: [],
      registryRemove: masterRecordsOf(D, kind, canon).map(function (r) { return r.id; })
    };
  }
  /* স্ক্যান/প্যাকেট থেকে অনুমান করা নাম → তালিকার আসল বানান (বা "")।
   * প্রথমে nk-হুবহু মিল (স্পেস/কেস উপেক্ষা), তারপর টোকেন মিল:
   * অনুমানের সব টোকেন তালিকার নামে থাকলে (বা উল্টোটা) মিল —
   * যেমন অনুমান "Wanpy" → তালিকার "Wanpy BD"। সবচেয়ে কম বাড়তি
   * টোকেনের নামটি জেতে। */
  function matchMasterName(D, kind, guess) {
    var g = nm(guess || "");
    if (!g || !masterInfo(kind)) return "";
    var list = masterList(D, kind);
    var exact = list.find(function (x) { return nk(x) === nk(g); });
    if (exact) return exact;
    function tokens(s) {
      return String(s).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(function (t) { return t.length > 0; });
    }
    var gt = tokens(g);
    if (!gt.length) return "";
    var best = "", bestExtra = Infinity;
    list.forEach(function (x) {
      var xt = tokens(x);
      var gInX = gt.every(function (t) { return xt.indexOf(t) >= 0; });
      var xInG = xt.every(function (t) { return gt.indexOf(t) >= 0; });
      if (!gInX && !xInG) return;
      var extra = Math.abs(xt.length - gt.length);
      if (extra < bestExtra) { bestExtra = extra; best = x; }
    });
    return best;
  }

  /* ======================================================================
   * ডাটা কাঠামো: ডিফল্ট, সেটিংস, migration
   * পুরনো D কাঠামো অপরিবর্তিত; নতুন ফিল্ড শুধু যোগ হয় (backward compatible)।
   * ==================================================================== */
  function defaultSettings() {
    return {
      features: {
        branches: true, transfers: true, payroll: true, cheques: true, installments: true,
        quotations: true, challans: true, purchaseOrders: true, stockCount: true, expiry: true,
        barcode: true, productImage: true, webOrders: true, monthLock: true, yearClose: true,
        cashflow: true, charts: true, appLock: false, bankRecon: true, whatsappDue: true,
        sms: true, pdfShare: true, daySummary: true, unitConversion: true, deliveryCharge: true,
        multiUser: true, dueReminder: true, belowCostWarn: true,
        /* v1.0.4: এই চারটি অন্য অ্যাপের (Confidence Khata) ফিচার — ডিফল্ট বন্ধ;
         * মালিক চাইলে সেটিংস থেকে চালু করতে পারবেন। কোড/ডাটা/হিসাব অপরিবর্তিত। */
        khataEntry: false, bizNotes: false, groupTagada: false, payQR: false
      },
      payQR: { bkash: "", nagad: "" },
      deliveryOptions: clone(DEFAULT_DELIVERY_OPTIONS),
      mediums: clone(DEFAULT_MEDIUMS),
      numLocale: "en-IN", lang: "bn",
      receipt: { type: "a4", showLogo: true, footerText: "" },
      autoBackup: { on: false, freq: "daily", lastAt: "" },
      webApi: { url: "", key: "" },
      customRoles: [],
      expiryWarnDays: 30, dueWarnDays: 3, belowCostWarn: true,
      /* v1.0.13: এই অঙ্কের বেশি টাকা পাঠালে মালিকের অনুমোদন লাগবে (0 = লাগবে না) */
      transferApprovalThreshold: 0,
      theme: "system"
    };
  }
  function emptyData() {
    var D = { p: [], s: [], e: [], t: [], r: [], a: [], h: [], k: [], f: [], g: [], n: [], u: [], x: [], l: [], c: { p: 0, s: 0, sr: 0, pr: 0, q: 0, ch: 0, po: 0, tr: 0, sc: 0 } };
    NEW_KEYS.forEach(function (k) { D[k] = []; });
    D.settings = defaultSettings();
    D.branches = [{ id: MAIN_BRANCH, name: "প্রধান শাখা", addr: "", ph: "", main: true, active: true }];
    D.schema = 2;
    return D;
  }
  function deepMergeDefaults(target, defaults) {
    Object.keys(defaults).forEach(function (k) {
      var dv = defaults[k];
      if (dv && typeof dv === "object" && !Array.isArray(dv)) {
        if (!target[k] || typeof target[k] !== "object" || Array.isArray(target[k])) target[k] = {};
        deepMergeDefaults(target[k], dv);
      } else if (target[k] === undefined) target[k] = clone(dv);
    });
    return target;
  }
  /* পুরনো ইতিহাস (l) → নতুন history আকার */
  function historyFromLog(entry) {
    return {
      id: entry.id, ts: entry.ts, by: entry.by || "", byId: entry.byId || "",
      action: entry.act || "", entity: entry.ent || "", k: entry.k || "", ref: entry.ref || "",
      detail: entry.ch ? entry.ch.map(function (c) { return c[0] + ": " + (c[1] || "—") + " → " + (c[2] || "—"); }).join("; ") : (entry.snap ? entry.snap.map(function (c) { return c[0] + ": " + c[1]; }).join(" | ") : ""),
      ch: entry.ch || null, snap: entry.snap || null, branchId: entry.branchId !== undefined ? entry.branchId : MAIN_BRANCH /* v1.0.17 (#3): "" = সাধারণ */
    };
  }
  /* migration: পুরনো D-তে নতুন ফিল্ড default দিয়ে পূরণ (কিছু মোছে না)।
   * opts: {numLocale, shopName} */
  function migrateData(D, opts) {
    opts = opts || {};
    if (!D || typeof D !== "object") D = {};
    OLD_KEYS.forEach(function (k) { if (!Array.isArray(D[k])) D[k] = []; });
    if (!D.c || typeof D.c !== "object") D.c = { p: 0, s: 0 };
    ["p", "s", "sr", "pr", "q", "ch", "po", "tr", "sc"].forEach(function (k) { if (D.c[k] == null) D.c[k] = 0; });
    NEW_KEYS.forEach(function (k) { if (!Array.isArray(D[k])) D[k] = []; });
    if (!D.settings || typeof D.settings !== "object") D.settings = {};
    var hadLocale = !!D.settings.numLocale;
    deepMergeDefaults(D.settings, defaultSettings());
    /* v1.0.4 সংশোধন (একবার): v1.0.3-এ ডিফল্ট-চালু থাকা খাতা এন্ট্রি/গ্রুপ
     * তাগাদা/ব্যবসার নোট/পেমেন্ট QR বন্ধ করা হয় — এগুলো অন্য অ্যাপের ফিচার।
     * মার্কার বসার পর মালিক সেটিংস থেকে আবার চালু করলে তা থাকবে (মার্কার
     * থাকলে এই ব্লক আর চলে না)। ডাটা ও হিসাব (ব্যালান্স = ইনভয়েজ বকেয়া +
     * খাতা নেট) অপরিবর্তিত — ফিচার লুকালেও পুরনো খাতা এন্ট্রি হিসাবে ধরে। */
    if (!D.settings.v104KhataOffApplied) {
      if (!D.settings.features || typeof D.settings.features !== "object") D.settings.features = {};
      ["khataEntry", "bizNotes", "groupTagada", "payQR"].forEach(function (k) { D.settings.features[k] = false; });
      D.settings.v104KhataOffApplied = true;
    }
    if (opts.numLocale && !hadLocale) D.settings.numLocale = opts.numLocale;
    if (!Array.isArray(D.settings.mediums) || !D.settings.mediums.length) D.settings.mediums = clone(DEFAULT_MEDIUMS);
    /* প্রধান শাখা */
    if (!D.branches.length) {
      var shop = arr(D, "g")[0] || {};
      D.branches = [{ id: MAIN_BRANCH, name: shop.name || "প্রধান শাখা", addr: shop.addr || "", ph: shop.ph || "", main: true, active: true }];
    }
    if (!D.branches.some(function (b) { return b.id === MAIN_BRANCH; })) {
      D.branches.unshift({ id: MAIN_BRANCH, name: "প্রধান শাখা", addr: "", ph: "", main: true, active: true });
    }
    /* রেকর্ডে branchId না থাকলে প্রধান শাখা (স্ট্যাম্প; হিসাব বদলায় না)।
     * v1.0.16 (#8): branchId "" মানে সাধারণ খরচ — সেটা মুছে প্রধান করা যাবে না। */
    ["p", "s", "e", "t", "r", "a", "f", "n", "x", "quotations", "challans", "purchaseOrders", "stockCounts", "webOrders", "cheques", "payroll", "khata", "notes", "dsettle"].forEach(function (k) {
      arr(D, k).forEach(function (o) { if (o && o.branchId === undefined) o.branchId = MAIN_BRANCH; });
    });
    /* পণ্যের নতুন ফিল্ড */
    arr(D, "k").forEach(function (p) {
      if (p.barcode === undefined) p.barcode = "";
      if (p.image === undefined) p.image = "";
      if (p.expiryDate === undefined) p.expiryDate = "";
      if (p.batch === undefined) p.batch = "";
      if (!Array.isArray(p.batches)) p.batches = [];
      if (!Array.isArray(p.batchSplits)) p.batchSplits = [];
      if (p.altUnit === undefined) p.altUnit = "";
      if (p.conversion === undefined) p.conversion = 0;
      /* v1.0.27: ক্যাটাগরি/ব্র্যান্ড/ক্রয়মূল্য-রেফারেন্স (পুরনো পণ্যে খালি) */
      if (p.category === undefined) p.category = "";
      if (p.brand === undefined) p.brand = "";
      if (p.cp === undefined) p.cp = 0;
      /* v1.0.33: নিজস্ব কোড (CH0001…) — বসানোর কাজ store-এর
       * ensureProductCodes-এ (সিঙ্ক/ইতিহাসসহ); এখানে শুধু ঘরটা থাকে */
      if (p.code === undefined) p.code = "";
    });
    /* ইনভয়েজের ঐচ্ছিক ফিল্ড (engine ||0 দিয়ে পড়ে; এখানে শুধু dueDate ফাঁকা রাখা হয় না) */
    /* ইতিহাস: l থেকে history তৈরি (আগে থেকে থাকলে id মিলিয়ে মেশানো) */
    var histById = {};
    arr(D, "history").forEach(function (h) { if (h && h.id) histById[h.id] = h; });
    arr(D, "l").forEach(function (e) { if (e && e.id && !histById[e.id]) histById[e.id] = historyFromLog(e); });
    D.history = Object.keys(histById).map(function (id) { return histById[id]; })
      .sort(function (a, b) { return String(a.ts || "").localeCompare(String(b.ts || "")); });
    /* v1.0.17 (#3): পুরনো ইতিহাসে সাধারণ খরচের এন্ট্রি ভুল করে প্রধান
     * শাখা হয়ে আছে (logHistory-র "" → প্রধান বাগ)। একমাত্র মিল থাকলে
     * (খাত+তারিখে একটাই রেকর্ড ও সেটা সাধারণ) এন্ট্রিটা সাধারণে ফেরে। */
    function snapVal(snap, key) {
      if (!snap) return "";
      if (Array.isArray(snap)) { for (var i = 0; i < snap.length; i++) if (snap[i] && snap[i][0] === key) return snap[i][1]; return ""; }
      return snap[key] || "";
    }
    function reclassifyHist(h) {
      if (!h || h.branchId !== MAIN_BRANCH) return;
      var coll = h.k === "e" ? "e" : h.k === "t" ? "t" : h.k === "f" ? "f" : null;
      if (!coll) return;
      var d = snapVal(h.snap, "তারিখ"), ref = h.ref || "";
      var cands = arr(D, coll).filter(function (o) {
        if (coll === "e") return o.c === ref && (!d || o.d === d);
        if (coll === "f") return o.c === ref;
        return (o.n === ref || o.d === ref) && (!d || o.d === d);
      });
      if (cands.length === 1 && cands[0].branchId === "") h.branchId = "";
    }
    arr(D, "history").forEach(reclassifyHist);
    arr(D, "l").forEach(reclassifyHist);
    D.schema = 2;
    return D;
  }
  /* ব্যাকআপ merge (পুরনো নিয়ম: একই id-তে ব্যাকআপ জেতে, কিছু মোছে না)।
   * id-বিহীন রেকর্ড বাদ যায় (পুরনো দুর্বলতা ঠিক করা হয়েছে)। */
  function mergeBackup(D, b) {
    var added = 0, replaced = 0, skipped = 0;
    var keys = OLD_KEYS.concat(NEW_KEYS.filter(function (k) { return k !== "history"; }));
    keys.forEach(function (k) {
      if (!Array.isArray(D[k])) D[k] = [];
      (Array.isArray(b[k]) ? b[k] : []).forEach(function (o) {
        if (!o || !o.id) { skipped++; return; }
        var i = D[k].findIndex(function (x) { return x.id === o.id; });
        if (i < 0) { D[k].push(o); added++; } else { D[k][i] = o; replaced++; }
      });
    });
    if (b.settings && typeof b.settings === "object") {
      D.settings = deepMergeDefaults(clone(b.settings), D.settings || {});
      /* ব্যাকআপের সেটিংস প্রাধান্য পায়, অনুপস্থিত কী বর্তমান থেকে */
      var cur = D.settings;
      D.settings = clone(b.settings);
      deepMergeDefaults(D.settings, cur);
      /* v1.0.3-এর (মার্কারবিহীন) ব্যাকআপ ইমপোর্টে বর্তমান মার্কার ধার করা
       * যাবে না — নইলে পুরনো চালু-টগল ফিরে আসবে। মার্কার মুছে দিলে
       * migrateData v1.0.4 সংশোধন আবার প্রয়োগ করে (চারটি বন্ধ)। */
      if (!b.settings.v104KhataOffApplied) delete D.settings.v104KhataOffApplied;
    }
    D.c = D.c || {};
    ["p", "s", "sr", "pr", "q", "ch", "po", "tr", "sc"].forEach(function (k) {
      D.c[k] = Math.max(D.c[k] || 0, (b.c && b.c[k]) || 0);
    });
    /* v1.0.33: কোড counter/মোছা-তালিকা কখনো পেছায় না (পুরনো ব্যাকআপ
     * ফেরত আনলেও মোছা কোড আবার ব্যবহৃত হবে না) */
    if (b.settings && D.settings) {
      var curNext = Math.floor(num(D.settings.productCodeNext)) || 0;
      var bkNext = Math.floor(num(b.settings.productCodeNext)) || 0;
      if (Math.max(curNext, bkNext) > 0) D.settings.productCodeNext = Math.max(curNext, bkNext);
      var delSet = {};
      [D.settings.deletedProductCodes, b.settings.deletedProductCodes].forEach(function (list) {
        (Array.isArray(list) ? list : []).forEach(function (x) { var dn2 = productCodeNum(x) || Math.floor(num(x)); if (dn2 > 0) delSet[dn2] = 1; });
      });
      var delList = Object.keys(delSet).map(Number).sort(function (a, b2) { return a - b2; });
      if (delList.length) D.settings.deletedProductCodes = delList;
    }
    migrateData(D);
    return { added: added, replaced: replaced, skipped: skipped };
  }

  /* ======================================================================
   * অনুমতি মডেল (পুরনো AREAS/FLAGS/PRESETS/AREA_W + নতুন এলাকা)
   * স্তর: 0=নেই, 1=শুধু দেখা, 2=দেখা+লেখা
   * ==================================================================== */
  var AREAS = [["sale", "বিক্রয়"], ["purchase", "ক্রয়"], ["ret", "রিটার্ন"], ["stock", "পণ্য ও স্টক"], ["expense", "খরচ (সাধারণ ও স্থায়ী)"], ["money", "টাকার হিসাব ও ক্যাশ বুক"], ["fund", "ঋণ-বিনিয়োগ"], ["asset", "স্থায়ী সম্পদ"], ["ledger", "ক্রেতা/সরবরাহকারীর লেজার"], ["report", "রিপোর্ট ও খরচের লেজার"], ["branch", "শাখা ও পাঠানো"], ["hr", "বেতন ও কর্মচারী"], ["orders", "কোটেশন/চালান/অর্ডার"]];
  var FLAGS = [["edit", "এডিট করতে পারবে"], ["del", "মুছতে পারবে"], ["cost", "ক্রয়মূল্য ও লাভ দেখতে পারবে"], ["hist", "ইতিহাস দেখতে পারবে"], ["cfg", "অনুমোদন ও সেটিংসের কাজ করতে পারবে"]];
  var PRESETS = {
    "CEO": { role: "ceo", p: { sale: 2, purchase: 2, ret: 2, stock: 2, expense: 2, money: 2, fund: 2, asset: 2, ledger: 2, report: 2, branch: 2, hr: 2, orders: 2 }, f: { cost: true, hist: true, edit: true, del: true } },
    "COO": { role: "coo", p: { sale: 2, purchase: 2, ret: 2, stock: 2, expense: 2, money: 1, fund: 1, asset: 1, ledger: 2, report: 2, branch: 2, hr: 2, orders: 2 }, f: { cost: true, hist: true, edit: true } },
    "বিক্রয়কর্মী": { role: "sales", p: { sale: 2, stock: 1, ledger: 1, orders: 2, branch: 1 }, f: {} },
    "ক্যাশিয়ার": { role: "cashier", p: { sale: 2, ret: 2, money: 2, stock: 1, ledger: 1, orders: 1, branch: 1 }, f: {} },
    "ক্রয় কর্মী": { role: "purchase", p: { purchase: 2, ret: 2, stock: 2, ledger: 1, orders: 2, branch: 1 }, f: { cost: true } },
    "হিসাবরক্ষক": { role: "accountant", p: { sale: 1, purchase: 1, ret: 1, stock: 1, expense: 2, money: 2, fund: 2, asset: 2, ledger: 2, report: 1, branch: 1, hr: 2, orders: 1 }, f: { cost: true, hist: true, edit: true } },
    "ম্যানেজার": { role: "manager", p: { sale: 2, purchase: 2, ret: 2, stock: 2, expense: 2, money: 2, fund: 2, asset: 2, ledger: 2, report: 2, branch: 2, hr: 2, orders: 2 }, f: { cost: true, hist: true, edit: true, del: true } },
    "শুধু দেখা": { role: "viewer", p: { sale: 1, purchase: 1, ret: 1, stock: 1, expense: 1, money: 1, fund: 1, asset: 1, ledger: 1, report: 1, branch: 1, hr: 1, orders: 1 }, f: { cost: true } }
  };
  var ROLES = [
    { id: "owner", label: "মালিক" }, { id: "ceo", label: "CEO" }, { id: "coo", label: "COO" }, { id: "manager", label: "ম্যানেজার" }, { id: "cashier", label: "ক্যাশিয়ার" },
    { id: "sales", label: "বিক্রয়কর্মী" }, { id: "purchase", label: "ক্রয় কর্মী" }, { id: "accountant", label: "হিসাবরক্ষক" },
    { id: "viewer", label: "শুধু দেখা" }, { id: "staff", label: "কর্মী" }
  ];
  /* area → লেখাযোগ্য kind (পুরনো AREA_W + নতুন kind) */
  var AREA_W = {
    sale: ["s", "t", "dsettle"], purchase: ["p", "t", "aliases"], ret: ["r", "t"], expense: ["e", "t", "h", "f"],
    money: ["t", "cheques", "bankRecons", "dsettle", "cashClosings"], fund: ["n", "u", "t", "e"], asset: ["x", "t"],
    /* v1.0.29 (গ১): categories/brands স্টক-লেখার অধিকারে; "stock" নিজেও
     * w-তে থাকে যাতে Firestore নিয়মে me().w.get('stock') মেলে */
    stock: ["k", "a", "stockCounts", "categories", "brands", "stock"], branch: ["branches", "transfers"], hr: ["employees", "payroll", "e", "t"],
    orders: ["quotations", "challans", "purchaseOrders", "webOrders"], ledger: ["parties", "khata", "notes", "t", "dsettle"], report: ["yearClosings"]
  };
  function wmap(p) {
    var w = { l: true };
    Object.keys(AREA_W).forEach(function (a) { if ((p[a] || 0) >= 2) AREA_W[a].forEach(function (k) { w[k] = true; }); });
    return w;
  }
  function ownerPerms() {
    var p = {};
    AREAS.forEach(function (a) { p[a[0]] = 2; });
    return { p: p, f: { edit: true, del: true, cost: true, hist: true, cfg: true }, canEdit: true, canDel: true, w: wmap(p) };
  }
  function permLevel(user, area) {
    if (!user) return 0;
    if (user.role === "owner") return 2;
    return (user.p && user.p[area]) || 0;
  }
  function userCan(user, area, level) { return permLevel(user, area) >= (level == null ? 1 : level); }
  function userFlag(user, f) { return !!user && (user.role === "owner" || !!(user.f && user.f[f])); }
  /* কাস্টম রোল (v1.0.6): মালিক নিজে রোল বানাতে পারেন; settings.customRoles-এ
   * থাকে (ক্লাউডে সিঙ্ক হয়)। তৈরি প্রিসেটের রোল বদলানো/মোছা যায় না। */
  function customRoles(D) {
    var c = settingsOf(D).customRoles;
    return Array.isArray(c) ? c.filter(function (r) { return r && r.id && r.label; }) : [];
  }
  function allRoles(D) {
    return ROLES.map(function (r) { return { id: r.id, label: r.label, name: r.label, custom: false }; })
      .concat(customRoles(D).map(function (r) { return { id: r.id, label: r.label, name: r.label, custom: true }; }));
  }
  function roleLabel(D, roleId) {
    var r = allRoles(D).find(function (x) { return x.id === roleId; });
    return r ? r.label : (roleId || "");
  }
  function rolePresetOf(D, roleId) {
    var cr = customRoles(D).find(function (r) { return r.id === roleId; });
    if (cr) return { p: clone(cr.p || {}), f: clone(cr.f || {}) };
    var found = null;
    Object.keys(PRESETS).forEach(function (k) { if (PRESETS[k].role === roleId) found = PRESETS[k]; });
    if (found) return { p: clone(found.p || {}), f: clone(found.f || {}) };
    if (roleId === "staff") return { p: { sale: 1, stock: 1, ledger: 1, orders: 1 }, f: {} };
    return { p: {}, f: {} };
  }
  function upsertCustomRole(D, role) {
    role = role || {};
    var label = nm(role.label || role.name || "");
    if (!label) return { ok: false, error: "রোলের নাম দিন।" };
    var dup = allRoles(D).some(function (r) { return r.id !== role.id && nk(r.label) === nk(label); });
    if (dup) return { ok: false, error: "এই নামে আগেই রোল আছে।" };
    if (!D.settings) D.settings = {};
    if (!Array.isArray(D.settings.customRoles)) D.settings.customRoles = [];
    var rec = { id: role.id || ("cr_" + uid()), label: label, p: clone(role.p || {}), f: clone(role.f || {}) };
    var idx = D.settings.customRoles.findIndex(function (r) { return r.id === rec.id; });
    if (idx >= 0) D.settings.customRoles[idx] = rec; else D.settings.customRoles.push(rec);
    return { ok: true, role: rec };
  }
  function deleteCustomRole(D, id, members) {
    var used = (members || []).filter(function (m) { return m && m.role === id; });
    if (used.length) return { ok: false, error: "এই রোল " + used.length + " জন ব্যবহার করছেন — আগে তাঁদের রোল বদলান।" };
    if (!D.settings || !Array.isArray(D.settings.customRoles)) return { ok: false, error: "রোল পাওয়া যায়নি।" };
    var before = D.settings.customRoles.length;
    D.settings.customRoles = D.settings.customRoles.filter(function (r) { return r.id !== id; });
    return D.settings.customRoles.length < before ? { ok: true } : { ok: false, error: "রোল পাওয়া যায়নি।" };
  }
  var KIND_AREA = { p: ["purchase"], s: ["sale"], r: ["ret"], e: ["expense", "fund", "hr"], t: ["money", "sale", "purchase", "expense", "fund", "asset", "ret", "hr"], a: ["stock"], f: ["expense"], k: ["stock"], n: ["fund"], u: ["fund"], x: ["asset"], h: ["expense"], branches: ["branch"], transfers: ["branch"], employees: ["hr"], payroll: ["hr"], cheques: ["money"], bankRecons: ["money"], quotations: ["orders"], challans: ["orders"], purchaseOrders: ["orders"], webOrders: ["orders"], stockCounts: ["stock"], parties: ["ledger"], yearClosings: ["report"], khata: ["ledger"], notes: ["ledger"], dsettle: ["money", "ledger", "sale"], cashClosings: ["money"], aliases: ["purchase"], categories: ["stock"], brands: ["stock"], l: [], history: [] };
  function kindCanWrite(user, kind) {
    if (!user) return false;
    if (user.role === "owner") return true;
    return (KIND_AREA[kind] || []).some(function (a) { return userCan(user, a, 2); });
  }
  function kindCanView(user, kind) {
    if (!user) return false;
    if (user.role === "owner") return true;
    var viewMap = { p: ["purchase"], s: ["sale"], r: ["ret", "sale", "purchase"], e: ["expense", "report"], t: ["money", "sale", "purchase"], a: ["stock"], f: ["expense"], k: ["stock"], n: ["fund"], u: ["fund"], x: ["asset"], branches: ["branch"], transfers: ["branch"], employees: ["hr"], payroll: ["hr"], cheques: ["money"], bankRecons: ["money"], quotations: ["orders"], challans: ["orders"], purchaseOrders: ["orders"], webOrders: ["orders"], stockCounts: ["stock"], parties: ["ledger"], yearClosings: ["report"], khata: ["ledger"], notes: ["ledger"], dsettle: ["money", "ledger", "report", "sale"], cashClosings: ["money", "report"] };
    return (viewMap[kind] || []).some(function (a) { return userCan(user, a, 1); });
  }

  /* ======================================================================
   * v1.0.27 Phase 3 (K–O) — অর্ডারের তালিকা, দ্রুত/ধীর বিক্রি,
   * স্ক্যান-গণনার রিডিউসার, ক্রয়দামের ইতিহাস। সবই বিশুদ্ধ পাঠ-ভিত্তিক;
   * টাকার কোনো সূত্র বদলায় না।
   * ==================================================================== */
  function phase3StockMap(D, scope) {
    var rep = stockReport(D, scope || null);
    var map = {};
    /* hasFlow: ওই পরিধিতে আসল চলাচল (calc-এর চাবি সব শাখা মিলিয়ে থাকে,
     * তাই scope-ভিত্তিক inQ/outQ দিয়েই বোঝা হয়) */
    (rep.rows || []).forEach(function (r) { r.hasFlow = num(r.inQ) > 0 || num(r.outQ) > 0 || num(r.left) !== 0; map[r.name] = r; });
    arr(D, "k").forEach(function (p) {
      if (!map[p.n]) map[p.n] = { name: p.n, left: 0, min: num(p.min), unit: p.unit || "", category: p.category || "", brand: p.brand || "", sp: num(p.sp), cp: num(p.cp), barcode: p.barcode || "", avg: 0, hasFlow: false };
    });
    return map;
  }
  function phase3LastPurchase(D, scope) {
    /* প্রতি পণ্যের সবচেয়ে সাম্প্রতিক ক্রয় (তারিখ, তারপর নম্বর অনুযায়ী) */
    var out = {};
    var ps = arr(D, "p").filter(function (p) { return inBranchScope(branchOf(p), scope); })
      .slice().sort(function (a, b) { return String(a.d).localeCompare(String(b.d)) || String(a.no).localeCompare(String(b.no)); });
    ps.forEach(function (p) {
      (p.items || []).forEach(function (x) {
        out[x.i] = { qty: num(x.q), rate: num(x.u), supplier: p.who || "", ph: p.ph || "", d: p.d, no: p.no };
      });
    });
    return out;
  }
  function phase3LastSale(D, scope) {
    var out = {};
    arr(D, "s").filter(function (s) { return inBranchScope(branchOf(s), scope); }).forEach(function (s) {
      (s.items || []).forEach(function (x) { if (!out[x.i] || String(s.d) > out[x.i]) out[x.i] = s.d; });
    });
    return out;
  }
  function phase3SupplierPhone(D, supplierName, fallbackPh) {
    var target = nk(supplierName || "");
    if (target) {
      var pr = arr(D, "parties").find(function (p) { return p.name && nk(p.name) === target && (!p.kind || p.kind === "supplier") && normPhone(p.ph); })
        || arr(D, "parties").find(function (p) { return p.name && nk(p.name) === target && normPhone(p.ph); });
      if (pr) return pr.ph || "";
      var inv = arr(D, "p").filter(function (p) { return nk(p.who || "") === target && normPhone(p.ph); })
        .sort(function (a, b) { return String(b.d).localeCompare(String(a.d)); })[0];
      if (inv) return inv.ph || "";
    }
    return normPhone(fallbackPh) ? fallbackPh : "";
  }
  /* K: অর্ডারের তালিকা। scope: null = সব শাখা, string = একটি শাখা, array = অনুমোদিত শাখা।
   * অন্তর্ভুক্তি: (min>0 ও স্টক ≤ min) অথবা (স্টক ≤ 0 ও শেষ ৯০ দিনে বিক্রি হয়েছে)।
   * প্রস্তাবিত পরিমাণ: min>0 হলে max(min×2 − স্টক, শেষ ক্রয়ের পরিমাণ); নইলে শেষ ক্রয়ের পরিমাণ (না থাকলে ১)। */
  function reorderList(D, scope, opts) {
    opts = opts || {};
    var today = opts.today || todayStr();
    var recentFrom = addDays(today, -89);
    var stock = phase3StockMap(D, scope || null);
    var lastP = phase3LastPurchase(D, scope || null);
    var lastS = phase3LastSale(D, scope || null);
    /* শাখা-দৃশ্যে: ওই শাখায় কখনো চলাচল না-থাকা পণ্য শুধু তখনই আসবে
     * যখন কোনো শাখাতেই তার চলাচল নেই (একদম নতুন পণ্য) — অন্য শাখার
     * পণ্য এই শাখার তালিকায় ঢুকবে না। */
    var globalFlow = scope ? phase3StockMap(D, null) : stock;
    var rows = [];
    Object.keys(stock).forEach(function (n) {
      var r = stock[n], left = num(r.left), min = num(r.min);
      var lp = lastP[n] || null, ls = lastS[n] || "";
      var lowMin = min > 0 && left <= min;
      var zeroRecent = left <= 0 && ls && ls >= recentFrom && ls <= today;
      if (!lowMin && !zeroRecent) return;
      if (scope && !r.hasFlow && globalFlow[n] && globalFlow[n].hasFlow && !zeroRecent) return;
      var lastQty = lp ? num(lp.qty) : 0;
      var suggested = min > 0 ? Math.max(round2(min * 2 - left), lastQty) : (lastQty > 0 ? lastQty : 1);
      if (!(suggested > 0)) suggested = 1;
      rows.push({
        name: n, category: r.category || "", brand: r.brand || "", unit: r.unit || "",
        stock: left, min: min, suggested: round2(suggested),
        lastRate: lp ? num(lp.rate) : 0, lastPurchaseQty: lastQty,
        lastPurchaseDate: lp ? lp.d : "", lastSaleDate: ls,
        supplier: lp ? (lp.supplier || "") : "",
        reason: lowMin ? "low" : "zero-recent"
      });
    });
    rows.sort(function (a, b) { return String(a.supplier).localeCompare(String(b.supplier)) || String(a.name).localeCompare(String(b.name)); });
    var groups = [], gmap = {};
    rows.forEach(function (r) {
      var key = r.supplier || "";
      if (!gmap[key]) {
        gmap[key] = { supplier: key, label: key || "সরবরাহকারী ঠিক হয়নি", ph: key ? phase3SupplierPhone(D, key, (lastP[r.name] || {}).ph) : "", rows: [] };
        groups.push(gmap[key]);
      }
      gmap[key].rows.push(r);
    });
    groups.sort(function (a, b) { return (a.supplier ? 0 : 1) - (b.supplier ? 0 : 1) || String(a.supplier).localeCompare(String(b.supplier)); });
    return { rows: rows, groups: groups, today: today, scope: scope || null };
  }
  /* সরবরাহকারীর জন্য শেয়ার-যোগ্য লেখা (মালিক নিজে পাঠাবেন — অটো পাঠানো নয়) */
  function reorderText(D, group, sel, opts) {
    opts = opts || {};
    var shop = shopInfo(D);
    var today = opts.today || todayStr();
    var lines = [(shop.name || "দোকান") + " — অর্ডারের তালিকা", "তারিখ: " + today, "সরবরাহকারী: " + (group.label || group.supplier || "সরবরাহকারী ঠিক হয়নি"), ""];
    (group.rows || []).forEach(function (r) {
      var s = sel && sel[r.name];
      if (s && s.include === false) return;
      var q = s && s.qty != null ? num(s.qty) : num(r.suggested);
      if (!(q > 0)) return;
      lines.push(r.name + " — " + fmtNum(q, settingsOf(D)) + (r.unit ? " " + r.unit : ""));
    });
    return lines.join("\n");
  }
  /* L: দ্রুত/ধীর বিক্রি। window: শেষ `days` দিন (আজসহ)। পরিমাণ = বিক্রি − বিক্রয় রিটার্ন;
   * আয় = লাইনের মূল্য − রিটার্নের মূল্য। বিক্রি-না-হওয়া পণ্যও থাকে (লুকানো হয় না)। */
  function productVelocity(D, scope, days, opts) {
    opts = opts || {};
    days = num(days) > 0 ? num(days) : 30;
    var today = opts.today || todayStr();
    var from = addDays(today, -(days - 1));
    var stock = phase3StockMap(D, scope || null);
    var agg = {};
    function slot(n) {
      if (!agg[n]) agg[n] = { name: n, qty: 0, revenue: 0, lastSaleDate: "" };
      return agg[n];
    }
    arr(D, "s").filter(function (s) { return inBranchScope(branchOf(s), scope); }).forEach(function (s) {
      (s.items || []).forEach(function (x) {
        var a = slot(x.i);
        if (!a.lastSaleDate || String(s.d) > a.lastSaleDate) a.lastSaleDate = s.d;
        if (s.d >= from && s.d <= today) { a.qty += num(x.q); a.revenue += lv(x); }
      });
    });
    arr(D, "r").filter(function (r) { return r.k === "s" && inBranchScope(branchOf(r), scope) && r.d >= from && r.d <= today; }).forEach(function (r) {
      (r.items || []).forEach(function (x) { var a = slot(x.i); a.qty -= num(x.q); a.revenue -= num(x.v); });
    });
    Object.keys(stock).forEach(function (n) { slot(n); });
    var rows = Object.keys(agg).map(function (n) {
      var a = agg[n], st = stock[n] || { left: 0, category: "", brand: "", unit: "" };
      var rate = days > 0 ? a.qty / days : 0;
      return {
        name: n, category: st.category || "", brand: st.brand || "", unit: st.unit || "",
        qty: round2(a.qty), revenue: round2(a.revenue), lastSaleDate: a.lastSaleDate,
        stock: num(st.left), dailyRate: round2(rate * 10000) / 10000,
        daysOfStock: rate > 0 ? Math.round(num(st.left) / rate) : null,
        zeroSale: !(a.qty > 0)
      };
    });
    rows.sort(function (a, b) { return b.qty - a.qty || b.revenue - a.revenue || String(a.name).localeCompare(String(b.name)); });
    return { rows: rows, days: days, from: from, to: today, scope: scope || null };
  }
  /* O: ক্রয়দামের ইতিহাস — নতুন আগে; সারাংশ: শেষ দাম, সর্বনিম্ন/সর্বোচ্চ,
   * পরিমাণ-ওজনযুক্ত গড়। chartPoints পুরনো→নতুন (রেখাচিত্রের জন্য)। */
  function purchasePriceHistory(D, nameOrId, opts) {
    opts = opts || {};
    var scope = opts.scope || null;
    var name = String(nameOrId || "");
    var byId = arr(D, "k").find(function (p) { return p.id && p.id === name; });
    if (byId) name = byId.n;
    var key = nk(name);
    var entries = [];
    arr(D, "p").filter(function (p) { return inBranchScope(branchOf(p), scope); }).forEach(function (p) {
      (p.items || []).forEach(function (x) {
        if (nk(x.i) !== key) return;
        var rq = recvQtyOf(x);
        entries.push({
          d: p.d, no: p.no || "", supplier: p.who || "", qty: num(x.q), receivedQty: rq,
          rate: num(x.u), effRate: rq > 0 ? round2(num(x.q) * num(x.u) / rq) : num(x.u), id: p.id
        });
      });
    });
    entries.sort(function (a, b) { return String(b.d).localeCompare(String(a.d)) || String(b.no).localeCompare(String(a.no)); });
    var rates = entries.map(function (e) { return e.rate; }).filter(function (v) { return v > 0; });
    var wSum = 0, wQty = 0;
    entries.forEach(function (e) { if (e.rate > 0 && e.qty > 0) { wSum += e.rate * e.qty; wQty += e.qty; } });
    var summary = {
      count: entries.length,
      lastRate: entries.length ? entries[0].rate : 0,
      lastDate: entries.length ? entries[0].d : "",
      minRate: rates.length ? Math.min.apply(null, rates) : 0,
      maxRate: rates.length ? Math.max.apply(null, rates) : 0,
      avgRate: wQty > 0 ? round2(wSum / wQty) : 0
    };
    var chartPoints = entries.slice().reverse().map(function (e) { return { d: e.d, rate: e.rate }; });
    return { name: name, entries: entries, summary: summary, chartPoints: chartPoints };
  }
  /* M: স্ক্যান-গণনার বিশুদ্ধ রিডিউসার।
   * state: {counts:{নাম:পরিমাণ}, order:[নাম], unknown:[কোড], lastCode, lastAt, guard}
   * scan ইভেন্ট: {type:"scan", code, productName|null, at} — একই কোড ১৫০০ms-এর
   * মধ্যে আবার এলে (guard চালু থাকলে) উপেক্ষা; অজানা কোড তালিকায় জমে। */
  function scanCountInit(opts) {
    opts = opts || {};
    return { counts: {}, order: [], unknown: [], lastCode: "", lastAt: 0, guard: opts.guard !== false, scans: 0 };
  }
  function scanCountReduce(state, ev) {
    var s = {
      counts: Object.assign({}, (state && state.counts) || {}),
      order: ((state && state.order) || []).slice(),
      unknown: ((state && state.unknown) || []).slice(),
      lastCode: (state && state.lastCode) || "", lastAt: (state && state.lastAt) || 0,
      guard: !state || state.guard !== false, scans: (state && state.scans) || 0
    };
    ev = ev || {};
    if (ev.type === "guard") { s.guard = !!ev.on; return { state: s, action: "guard" }; }
    if (ev.type === "adjust" || ev.type === "set" || ev.type === "remove") {
      var nm2 = String(ev.name || "");
      if (!nm2) return { state: s, action: "noop" };
      if (ev.type === "remove") { delete s.counts[nm2]; s.order = s.order.filter(function (x) { return x !== nm2; }); return { state: s, action: "removed" }; }
      var next = ev.type === "set" ? num(ev.qty) : num(s.counts[nm2]) + num(ev.delta);
      if (next <= 0) { delete s.counts[nm2]; s.order = s.order.filter(function (x) { return x !== nm2; }); return { state: s, action: "removed" }; }
      if (s.counts[nm2] == null) s.order.push(nm2);
      s.counts[nm2] = round2(next);
      return { state: s, action: "adjusted", name: nm2, qty: s.counts[nm2] };
    }
    if (ev.type === "scan") {
      var code = String(ev.code || "").trim();
      var at = num(ev.at) || 0;
      if (!code) return { state: s, action: "noop" };
      if (s.guard && code === s.lastCode && at - s.lastAt < 1500) return { state: s, action: "ignored-duplicate", code: code };
      s.lastCode = code; s.lastAt = at; s.scans++;
      var pname = ev.productName ? String(ev.productName) : "";
      if (!pname) {
        if (s.unknown.indexOf(code) < 0) s.unknown.push(code);
        return { state: s, action: "unknown", code: code };
      }
      if (s.counts[pname] == null) s.order.push(pname);
      s.counts[pname] = round2(num(s.counts[pname]) + 1);
      return { state: s, action: "added", name: pname, qty: s.counts[pname], code: code };
    }
    return { state: s, action: "noop" };
  }
  function scanCountLines(state) {
    var s = state || {};
    return ((s.order) || []).filter(function (n) { return num((s.counts || {})[n]) > 0; })
      .map(function (n) { return { i: n, actual: num(s.counts[n]) }; });
  }

  /* ======================================================================
   * H অবজেক্ট (API চুক্তি)
   * ==================================================================== */
  var H = {
    /* ধ্রুবক ও ইউটিলিটি */
    AC_OLD: AC_OLD, EH: EH, DEPHEAD: DEPHEAD, INTHEAD: INTHEAD, TYN: TYN, ENT: ENT,
    OLD_KEYS: OLD_KEYS, NEW_KEYS: NEW_KEYS, EPS: EPS, MAIN_BRANCH: MAIN_BRANCH,
    DEFAULT_MEDIUMS: DEFAULT_MEDIUMS, IDS: IDS, RK_LABEL: RK_LABEL,
    AREAS: AREAS, FLAGS: FLAGS, PRESETS: PRESETS, ROLES: ROLES, AREA_W: AREA_W, KIND_AREA: KIND_AREA,
    num: num, round2: round2, clone: clone, nm: nm, nk: nk, canon: canon, nz: nz,
    normPhone: normPhone, phoneIntl: phoneIntl,
    dn: dn, fmtD: fmtD, isDateStr: isDateStr, addDays: addDays, daysBetween: daysBetween,
    monthOf: monthOf, nextM: nextM, prevM: prevM, monthEnd: monthEnd, dueDate: dueDate, wkStart: wkStart,
    inRange: inRange, dhakaToday: dhakaToday, todayStr: todayStr, todayUTC: todayUTC, dateRange: dateRange,
    uid: uid, newId: newId, makeNo: makeNo, seqMax: seqMax, seqCounters: seqCounters, nextNo: nextNo,
    fmtNum: fmtNum, fmtMoney: fmtMoney, numLocaleOf: numLocaleOf, settingsOf: settingsOf,
    branchOf: branchOf, branchesOf: branchesOf, inBranchScope: inBranchScope, allowedBranches: allowedBranches, branchAllowed: branchAllowed, branchName: branchName, hasBranches: hasBranches, reconcileBranches: reconcileBranches, branchOrphans: branchOrphans,
    mediums: mediums, mediumLabel: mediumLabel, mediumKey: mediumKey,
    /* ইনভয়েজ সূত্র */
    lv: lv, tv: tv, tc: tc, dc: dc, st: st, tdc: tdc, dlv: dlv,
    lineDiscountRaw: lineDiscountRaw, makeLineItem: makeLineItem, invoiceDiscount: invoiceDiscount,
    cleanItems: cleanItems, cleanCosts: cleanCosts, invoiceTotals: invoiceTotals,
    prodNames: prodNames, searchProducts: searchProducts, partyNames: partyNames, prod: prod, heads: heads, shopInfo: shopInfo,
    /* v1.0.33: পণ্যের নিজস্ব কোড */
    productCodeNum: productCodeNum, formatProductCode: formatProductCode, productCodeOf: productCodeOf,
    productOrderCmp: productOrderCmp, ensureProductCodes: ensureProductCodes,
    assignNextProductCode: assignNextProductCode, retireProductCode: retireProductCode,
    productCodeMatch: productCodeMatch, findProductByCode: findProductByCode,
    /* বকেয়া/ব্যালেন্স */
    rets: rets, retV: retV, retQ: retQ, retCg: retCg, paidOf: paidOf,
    dueOf: dueOf, dueOfInvoice: dueOfInvoice, invoiceKind: invoiceKind,
    mediumBalance: mediumBalance, allBalances: allBalances, duesList: duesList,
    /* খাতা এন্ট্রি (v1.0.3) */
    khataSign: khataSign, khataCashMoves: khataCashMoves, khataEntries: khataEntries,
    khataNet: khataNet, khataPartyNets: khataPartyNets, khataLabel: khataLabel,
    khataCashTx: khataCashTx, khataPartyNames: khataPartyNames,
    buildKhataEntry: buildKhataEntry, applyKhataEdit: applyKhataEdit, khataMessage: khataMessage,
    branchRecordCount: branchRecordCount, branchPartyCounts: branchPartyCounts, primaryBranchId: primaryBranchId,
    /* মূল হিসাব */
    calc: calc, saleCogs: saleCogs, avgCost: avgCost, stockOf: stockOf, stockValTotal: stockValTotal,
    inTransitOf: inTransitOf, invoiceProfit: invoiceProfit, saleReport: saleReport, purchaseReport: purchaseReport, calcEntry: calcEntry,
    productProfit: productProfit, topProducts: topProducts,
    profitLoss: profitLoss, monthlyComparison: monthlyComparison, businessPosition: businessPosition, ownerCapital: ownerCapital,
    snapshotData: snapshotData, cashFlow: cashFlow,
    /* অবচয় */
    aLife: aLife, aDay: aDay, aDep: aDep, aAcc: aAcc, aBookAt: aBookAt, dispGL: dispGL,
    depRange: depRange, dispRange: dispRange, depreciation: depreciation, assetSummary: assetSummary,
    /* ঋণ-বিনিয়োগ */
    fundBalance: fundBalance, fundSummary: fundSummary, fundLedger: fundLedger, fundTxSet: fundTxSet, applyFund: applyFund,
    /* স্থায়ী খরচ */
    fxPaidEntry: fxPaidEntry, fxMonthStatus: fxMonthStatus, fxOverdue: fxOverdue, runAutoList: runAutoList, fxPay: fxPay, runAuto: runAuto,
    /* লেজার/রিপোর্ট */
    cashBook: cashBook, dueLabel: dueLabel, partyLedger: partyLedger, partySummary: partySummary, sortPartyRows: sortPartyRows,
    exEntries: exEntries, expenseLedger: expenseLedger, stockReport: stockReport, stockDetail: stockDetail,
    reorderList: reorderList, reorderText: reorderText, productVelocity: productVelocity,
    purchasePriceHistory: purchasePriceHistory, scanCountInit: scanCountInit, scanCountReduce: scanCountReduce, scanCountLines: scanCountLines,
    /* রেকর্ড তৈরি */
    buildTx: buildTx, addTx: addTx, ensureHead: ensureHead, seedHeads: seedHeads,
    buildPurchase: buildPurchase, buildSale: buildSale, rebuildSaleCostTx: rebuildSaleCostTx,
    recvQtyOf: recvQtyOf, lastPurchaseRate: lastPurchaseRate, priceChangeAlerts: priceChangeAlerts,
    duplicatePurchase: duplicatePurchase, purchaseShortages: purchaseShortages, shortageClaimNote: shortageClaimNote,
    pendingShortageClaims: pendingShortageClaims, supplierBillPhotos: supplierBillPhotos,
    buildPayment: buildPayment, buildExpense: buildExpense, editExpense: editExpense, editTx: editTx, txEditable: txEditable,
    buildManualTx: buildManualTx, buildAdjustment: buildAdjustment, adjustmentGuard: adjustmentGuard,
    stockCheckEdit: stockCheckEdit, saleStockGuard: saleStockGuard,
    returnUnitValues: returnUnitValues, returnRows: returnRows, returnCash: returnCash, buildReturn: buildReturn,
    assetTxSet: assetTxSet, applyAssetTx: applyAssetTx,
    deleteRecord: deleteRecord, renameProduct: renameProduct, renameHead: renameHead,
    headUsed: headUsed, productUsed: productUsed, snapOf: snapOf, refOf: refOf, diffSnap: diffSnap,
    /* সার্চ */
    searchParties: searchParties, searchBills: searchBills, searchAll: searchAll, findBill: findBill,
    isCommonExpense: isCommonExpense, webOrderBranch: webOrderBranch, webOrderInScope: webOrderInScope, labelProducts: labelProducts, barcodeOwner: barcodeOwner,
    firstPurchaseDate: firstPurchaseDate, saleBackdatedItems: saleBackdatedItems, isBackdatedSale: isBackdatedSale,
    transferReceivedQty: transferReceivedQty, transferRemaining: transferRemaining, transferState: transferState,
    productHistoryCounts: productHistoryCounts,
    findProductByBarcode: findProductByBarcode, partyByMobile: partyByMobile, sx: sx,
    /* সতর্কতা */
    lowStockAlerts: lowStockAlerts, expiryAlerts: expiryAlerts, dueReminders: dueReminders, alerts: alerts,
    batchStock: batchStock, stockFlow: stockFlow, stockState: stockState,
    computeSaleAllocations: computeSaleAllocations, attachSaleAllocations: attachSaleAllocations,
    ean13CheckDigit: ean13CheckDigit, ean13Valid: ean13Valid, genBarcode: genBarcode,
    normBarcode: normBarcode, barcodeSerial: barcodeSerial, barcodeSerialNext: barcodeSerialNext, regenerateBarcodes894: regenerateBarcodes894,
    autoBarcodeInfo: autoBarcodeInfo, repairAutoBarcode: repairAutoBarcode, planBarcodeRepairs: planBarcodeRepairs,
    planBarcodeRenumber: planBarcodeRenumber, barcodeAliasesOf: barcodeAliasesOf,
    /* ডেলিভারির ধরন (v1.0.10) */
    DEFAULT_DELIVERY_OPTIONS: DEFAULT_DELIVERY_OPTIONS, deliveryOptionsOf: deliveryOptionsOf,
    deliveryOptionById: deliveryOptionById, resolveDelivery: resolveDelivery,
    deliveryLabelOf: deliveryLabelOf, deliveryTextOf: deliveryTextOf, applyDeliveryToSale: applyDeliveryToSale,
    deliveryAccountOf: deliveryAccountOf, deliverySettlementsOf: deliverySettlementsOf, deliveryBillState: deliveryBillState,
    deliveryAccounts: deliveryAccounts, deliveryAccountDetail: deliveryAccountDetail, deliveryStuckTotal: deliveryStuckTotal,
    buildDeliverySettlement: buildDeliverySettlement, planDeliveryLumpSettlement: planDeliveryLumpSettlement,
    planBulkBarcodes: planBulkBarcodes, missingBarcodeCount: missingBarcodeCount,
    customRoles: customRoles, allRoles: allRoles, roleLabel: roleLabel, rolePresetOf: rolePresetOf,
    upsertCustomRole: upsertCustomRole, deleteCustomRole: deleteCustomRole,
    /* কিস্তি/চেক/গণনা */
    installmentSchedule: installmentSchedule, installmentSummary: installmentSummary,
    chequeSummary: chequeSummary, buildChequeClearTx: buildChequeClearTx,
    stockCountDiff: stockCountDiff, applyStockCount: applyStockCount,
    /* শাখা-পাঠানো */
    buildTransfer: buildTransfer, transferSummary: transferSummary, transferValue: transferValue, executeMoneyTransfer: executeMoneyTransfer,
    /* v1.0.13: শাখা তুলনা/কর্মী বিক্রয়/পাঠানোর পরামর্শ/মিলিত স্টক/ক্যাশ মেলানো/শাখার দাম */
    branchComparison: branchComparison, employeeSales: employeeSales,
    transferSuggestions: transferSuggestions, combinedStock: combinedStock,
    expectedCash: expectedCash, sellPriceFor: sellPriceFor, daySummaryText: daySummaryText,
    expInScope: expInScope, txInScope: txInScope,
    /* নতুন ডকুমেন্ট */
    quotationTotals: quotationTotals, quotationStatus: quotationStatus, buildQuotation: buildQuotation, quotationToSaleInput: quotationToSaleInput,
    buildChallan: buildChallan, poReceivedQty: poReceivedQty, poPending: poPending, poStatus: poStatus, buildPurchaseOrder: buildPurchaseOrder,
    mapWebOrder: mapWebOrder, webOrderSaleInput: webOrderSaleInput,
    buildPayroll: buildPayroll, payrollSummary: payrollSummary,
    /* একক/লক/বছর */
    toBaseQty: toBaseQty, fromBaseQty: fromBaseQty, convertQty: convertQty,
    lockedMonthSet: lockedMonthSet, isMonthLocked: isMonthLocked, isYearClosed: isYearClosed,
    yearEndSummary: yearEndSummary, buildYearClosing: buildYearClosing,
    /* যাচাই */
    effectiveUnitPrice: effectiveUnitPrice, belowCostWarnings: belowCostWarnings, zeroPriceWarnings: zeroPriceWarnings, validateEntry: validateEntry,
    /* রসিদ/বার্তা/সারসংক্ষেপ */
    receiptData: receiptData, challanDataFromSale: challanDataFromSale, returnReceiptData: returnReceiptData, dueMessage: dueMessage, whatsappLink: whatsappLink,
    daySummary: daySummary, chartData: chartData, bankRecon: bankRecon,
    parseProductRows: parseProductRows, importProducts: importProducts, previewImport: previewImport, openingEntryFor: openingEntryFor,
    productCategories: productCategories, productBrands: productBrands,
    /* v1.0.29 (গ১): ক্যাটাগরি/ব্র্যান্ড মাস্টার তালিকা */
    MASTER_KINDS: MASTER_KINDS, masterIdFor: masterIdFor, masterList: masterList,
    masterUsage: masterUsage, ensureMasterLists: ensureMasterLists,
    planRenameMaster: planRenameMaster, planDeleteMaster: planDeleteMaster,
    matchMasterName: matchMasterName,
    stockFilterActive: stockFilterActive, stockFilterMatch: stockFilterMatch, filterStockRows: filterStockRows,
    stockRowsTotals: stockRowsTotals, stockFilterText: stockFilterText,
    /* ডাটা কাঠামো */
    defaultSettings: defaultSettings, emptyData: emptyData, migrateData: migrateData, mergeBackup: mergeBackup,
    historyFromLog: historyFromLog, deepMergeDefaults: deepMergeDefaults,
    /* অনুমতি */
    wmap: wmap, ownerPerms: ownerPerms, permLevel: permLevel, userCan: userCan, userFlag: userFlag,
    kindCanWrite: kindCanWrite, kindCanView: kindCanView
  };
  return H;
});
