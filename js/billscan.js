/* Confidence Hisab v1.0.27 (Phase 2) — বিল স্ক্যান: OCR পাঠ্য পার্সার + পণ্য মিল
 * বিশুদ্ধ (pure) JS — কোনো DOM/স্টোর নির্ভরতা নেই, node-এ পরীক্ষাযোগ্য।
 * ইনপুট: OCR পাঠ্য বা {text, blocks:[{text, lines:[{text}|string]}]}।
 * আউটপুট: {supplierName, date, items:[{rawName, qty, rate, lineTotal,
 *          batch, expiry, warnings}], billTotal, warnings}
 * সীমা (সৎ নোট): ML Kit Latin মডেল ইংরেজি ছাপা বিল পড়ে; বাংলা লিপি
 * পড়ে না — বাংলা বিলে হাতে এন্ট্রি লাগবে। হাতে লেখা টিক/দাগ OCR
 * শব্দ হিসেবে আসে — সংখ্যা-অক্ষর প্যাটার্নহীন লাইন বাদ দেওয়া হয়। */
(function (root) {
  "use strict";

  var BN_DIGITS = "০১২৩৪৫৬৭৮৯";
  function enDigits(s) {
    return String(s == null ? "" : s).replace(/[০-৯]/g, function (c) { return String(BN_DIGITS.indexOf(c)); });
  }
  function num(x) { var n = parseFloat(String(x == null ? "" : x).replace(/,/g, "")); return isFinite(n) ? n : 0; }
  function round2(x) { return Math.round(x * 100) / 100; }
  function nm(s) { return String(s == null ? "" : s).replace(/\s+/g, " ").trim(); }

  /* ---------------- তারিখ ---------------- */
  function isoDate(y, m, d) {
    y = +y; m = +m; d = +d;
    if (y < 100) y += 2000;
    if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31 && y >= 2000 && y <= 2100)) return "";
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return y + "-" + p(m) + "-" + p(d);
  }
  function findDateInLine(line) {
    var s = enDigits(line);
    var m = s.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
    if (m) return isoDate(m[1], m[2], m[3]);
    m = s.match(/\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\b/);
    if (m) return isoDate(m[3], m[2], m[1]);
    return "";
  }
  /* মেয়াদ: dd/mm/yyyy বা mm/yyyy (mm/yyyy → ওই মাসের শেষ দিন) */
  function findExpiryInLine(line) {
    var s = enDigits(line);
    var m = s.match(/(?:exp(?:iry)?|মেয়াদ|best before|use by)[^0-9]{0,12}(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/i);
    if (m) return isoDate(m[3], m[2], m[1]);
    m = s.match(/(?:exp(?:iry)?|মেয়াদ|best before|use by)[^0-9]{0,12}(\d{1,2})[\/\-.](\d{4})/i);
    if (m) {
      var y = +m[2], mo = +m[1];
      if (mo >= 1 && mo <= 12) {
        var last = new Date(Date.UTC(y, mo, 0)).getUTCDate();
        return isoDate(y, mo, last);
      }
    }
    return "";
  }
  function findBatchInLine(line) {
    var m = String(line || "").match(/(?:batch|lot|ব্যাচ)\s*(?:no\.?|#)?\s*[:\-]?\s*([A-Za-z0-9][A-Za-z0-9\-]{0,19})/i);
    return m ? m[1] : "";
  }

  /* ---------------- লাইন পরিষ্কার ---------------- */
  function hasLetter(s) { return /[A-Za-z\u0980-\u09FF]/.test(s); }
  function isNoiseLine(s) {
    var t = nm(s);
    if (!t) return true;
    if (!hasLetter(t)) return true;               /* শুধু দাগ/টিক/চিহ্ন */
    if (/^[\s✓✔✗xX\-_=~•·.,:;|/\\]+$/.test(t)) return true;
    return false;
  }
  var SKIP_RE = /^(invoice|bill|cash memo|memo|receipt|tax invoice|challan|quotation|estimate|order form)\b/i;
  var META_RE = /\b(phone|mobile|tel|email|e-mail|address|ঠিকানা|মোবাইল|ফোন|page|www\.|http)/i;
  var HEADER_RE = /\b(qty|quantity|rate|price|amount|particulars|description|item|unit)\b/i;

  function numbersIn(s) {
    var out = [], re = /\d[\d,]*\.?\d*/g, m;
    while ((m = re.exec(s)) !== null) out.push({ v: num(m[0]), i: m.index, len: m[0].length, raw: m[0] });
    return out;
  }

  /* একটি লাইন থেকে আইটেম বের করা। ফেরত null হলে আইটেম নয়। */
  function parseItemLine(rawLine) {
    var line = enDigits(String(rawLine || ""));
    var expiry = findExpiryInLine(line), batch = findBatchInLine(line);
    /* মেয়াদ/ব্যাচ অংশ নাম ও সংখ্যা থেকে সরিয়ে রাখা (তারিখের সংখ্যা qty নয়) */
    var work = line
      .replace(/(?:exp(?:iry)?|মেয়াদ|best before|use by)[^0-9]{0,12}\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}/ig, " ")
      .replace(/(?:exp(?:iry)?|মেয়াদ|best before|use by)[^0-9]{0,12}\d{1,2}[\/\-.]\d{4}/ig, " ")
      .replace(/(?:batch|lot|ব্যাচ)\s*(?:no\.?|#)?\s*[:\-]?\s*[A-Za-z0-9][A-Za-z0-9\-]{0,19}/ig, " ");
    work = work.replace(/^\s*\d{1,3}\s*[.)]\s*/, "");   /* ক্রমিক নম্বর */
    var nums = numbersIn(work);
    if (nums.length < 2) return null;
    var qty, rate, total, nameEnd;
    var last3 = nums.slice(-3), last2 = nums.slice(-2);
    if (nums.length >= 3) {
      qty = last3[0].v; rate = last3[1].v; total = last3[2].v; nameEnd = last3[0].i;
      /* qty×rate ≈ total না মিললে হয়তো শেষ দুটোই rate/total (qty নামের ভিতরে) */
      if (Math.abs(round2(qty * rate) - total) > 1 && nums.length >= 3) {
        var q2 = last2[0].v, t2 = last2[1].v;
        if (q2 > 0 && t2 > q2) { /* rate×1? qty অজানা — qty=1 ধরে rate=প্রথমটি */ }
      }
    } else {
      qty = last2[0].v; rate = last2[1].v; total = round2(qty * rate); nameEnd = last2[0].i;
    }
    if (!(qty > 0) || !(rate >= 0) || !(total >= 0)) return null;
    var name = nm(work.slice(0, nameEnd).replace(/[\s\-–—:;|xX@*]+$/, "").replace(/\b(pcs|pc|piece|pieces|qty|nos?)\.?$/i, ""));
    if (!name || !hasLetter(name)) return null;
    if (HEADER_RE.test(name) && nums.length < 3) return null;
    var warnings = [];
    if (Math.abs(round2(qty * rate) - total) > 1) warnings.push("line-total-mismatch");
    return { rawName: name, qty: qty, rate: rate, lineTotal: round2(total), batch: batch, expiry: expiry, warnings: warnings };
  }

  function parseBill(input) {
    var lines = [];
    if (typeof input === "string") lines = input.split(/\r?\n/);
    else if (input && Array.isArray(input.blocks) && input.blocks.length) {
      input.blocks.forEach(function (b) {
        if (b && Array.isArray(b.lines) && b.lines.length) b.lines.forEach(function (l) { lines.push(typeof l === "string" ? l : (l && l.text) || ""); });
        else if (b && b.text) String(b.text).split(/\r?\n/).forEach(function (l) { lines.push(l); });
      });
    } else if (input && input.text) lines = String(input.text).split(/\r?\n/);

    var supplierName = "", date = "", billTotal = 0, items = [], warnings = [];
    var totalCandidates = [];
    var pendingMeta = null; /* পরের লাইনে ব্যাচ/মেয়াদ থাকলে আগের আইটেমে বসে */

    lines.forEach(function (raw) {
      var line = nm(raw);
      var low = enDigits(line).toLowerCase();
      /* তারিখ আগে বের করা হয় (শুধু-তারিখের লাইন noise হলেও) */
      if (!date) { var d0 = findDateInLine(line); if (d0) date = d0; }
      if (isNoiseLine(line)) return;
      /* তারিখের লাইন পণ্যের লাইন নয় ("Date: 03/12/2026" → qty 3, rate 12 নয়) */
      if (findDateInLine(line) && (/date|তারিখ/i.test(line) || !hasLetter(line.replace(/\d/g, "")) || line.replace(/[^A-Za-z\u0980-\u09FF]/g, "").length <= 4)) return;

      /* মোটের লাইন */
      if (/(grand\s*total|net\s*total|total\s*amount|সর্বমোট|মোট\s*টাকা)/i.test(low) || /^total\b/i.test(low) || /\btotal\s*[:\-]/i.test(low)) {
        var ns = numbersIn(enDigits(line));
        if (ns.length) totalCandidates.push({ v: ns[ns.length - 1].v, grand: /grand|সর্বমোট/.test(low) });
        return;
      }
      if (/\bsub\s*-?\s*total\b/i.test(low)) {
        var ns2 = numbersIn(enDigits(line));
        if (ns2.length) totalCandidates.push({ v: ns2[ns2.length - 1].v, grand: false, sub: true });
        return;
      }
      if (/\b(total qty|total quantity|মোট পরিমাণ)\b/i.test(low)) return;

      /* শুধু ব্যাচ/মেয়াদের লাইন → আগের আইটেমে */
      var expOnly = findExpiryInLine(line), batchOnly = findBatchInLine(line);
      var item = parseItemLine(line);
      if (!item && (expOnly || batchOnly) && items.length) {
        var prev = items[items.length - 1];
        if (expOnly && !prev.expiry) prev.expiry = expOnly;
        if (batchOnly && !prev.batch) prev.batch = batchOnly;
        return;
      }
      if (item) { items.push(item); return; }

      /* সরবরাহকারীর নাম: প্রথম অর্থবহ লাইন */
      if (!supplierName && !SKIP_RE.test(line) && !META_RE.test(line) && !HEADER_RE.test(line) && !findDateInLine(line)) {
        var sup = line.replace(/^(supplier|from|m\/s|messrs\.?)\s*[:\-]?\s*/i, "");
        if (hasLetter(sup) && numbersIn(enDigits(sup)).length <= 1) supplierName = nm(sup);
      }
    });

    if (totalCandidates.length) {
      var grand = totalCandidates.filter(function (c) { return c.grand; });
      var plain = totalCandidates.filter(function (c) { return !c.sub; });
      billTotal = (grand[0] || plain[plain.length - 1] || totalCandidates[totalCandidates.length - 1]).v;
    }
    var lineSum = round2(items.reduce(function (a, x) { return a + x.lineTotal; }, 0));
    if (billTotal > 0 && Math.abs(lineSum - billTotal) > 1) warnings.push("total-mismatch");
    if (!items.length) warnings.push("no-items");
    if (!date) warnings.push("no-date");
    items.forEach(function (x) { if (x.warnings.indexOf("line-total-mismatch") >= 0) warnings.push("line-total-mismatch"); });
    return { supplierName: supplierName, date: date, items: items, billTotal: round2(billTotal), lineSum: lineSum, warnings: warnings };
  }

  /* ---------------- নাম স্বাভাবিকীকরণ ও মিল ---------------- */
  function extractSize(s) {
    var t = enDigits(String(s || "")).toLowerCase();
    var m = t.match(/(\d+(?:\.\d+)?)\s*(kg|kilograms?)\b/);
    if (m) return { kind: "g", v: round2(num(m[1]) * 1000) };
    m = t.match(/(\d+(?:\.\d+)?)\s*(g|gm|gms|grams?)\b/);
    if (m) return { kind: "g", v: num(m[1]) };
    m = t.match(/(\d+(?:\.\d+)?)\s*(litres?|liters?|l)\b/);
    if (m) return { kind: "ml", v: round2(num(m[1]) * 1000) };
    m = t.match(/(\d+(?:\.\d+)?)\s*(ml|millilitres?|milliliters?)\b/);
    if (m) return { kind: "ml", v: num(m[1]) };
    return null;
  }
  function normName(s) {
    var t = enDigits(String(s == null ? "" : s)).toLowerCase();
    t = t.replace(/(\d+(?:\.\d+)?)\s*(kg|kilograms?)\b/g, function (_, n) { return round2(num(n) * 1000) + "g"; });
    t = t.replace(/(\d+(?:\.\d+)?)\s*(gms?|grams?)\b/g, "$1g");
    t = t.replace(/(\d+(?:\.\d+)?)\s*(litres?|liters?)\b/g, function (_, n) { return round2(num(n) * 1000) + "ml"; });
    t = t.replace(/(\d+(?:\.\d+)?)\s*(millilitres?|milliliters?)\b/g, "$1ml");
    t = t.replace(/[^a-z0-9\u0980-\u09FF]+/g, " ");
    return nm(t);
  }
  var STOP = { the: 1, and: 1, for: 1, pack: 1, packet: 1, pcs: 1, pc: 1, piece: 1, pieces: 1, qty: 1, nos: 1, no: 1 };
  function tokens(s) {
    return normName(s).split(" ").filter(function (t) { return t && !STOP[t]; });
  }
  function tokenSet(s) { var o = {}; tokens(s).forEach(function (t) { o[t] = 1; }); return o; }

  function scoreMatch(rawName, product) {
    var rn = normName(rawName), pn = normName(product.n || product.name || "");
    if (!rn || !pn) return { score: 0, sizeMismatch: false, exact: false };
    var rs = extractSize(rawName), ps = extractSize(product.n || product.name || "");
    var sizeMismatch = !!(rs && ps && (rs.kind !== ps.kind || Math.abs(rs.v - ps.v) > 0.001));
    if (rn === pn) return { score: sizeMismatch ? 0.6 : 1, sizeMismatch: sizeMismatch, exact: !sizeMismatch };
    var rt = tokenSet(rawName), pt = tokenSet(product.n || product.name || "");
    var rk = Object.keys(rt), pk = Object.keys(pt);
    if (!rk.length || !pk.length) return { score: 0, sizeMismatch: sizeMismatch, exact: false };
    var inter = rk.filter(function (t) { return pt[t]; }).length;
    var containment = inter / Math.min(rk.length, pk.length);
    var jaccard = inter / (rk.length + pk.length - inter);
    var score = round2(0.65 * containment + 0.35 * jaccard);
    /* ব্র্যান্ড টোকেন মিললে বোনাস */
    var brand = normName(product.brand || "");
    if (brand && rt[brand.split(" ")[0]]) score = Math.min(1, round2(score + 0.08));
    /* আকার দুই পাশেই থাকলে মিল আবশ্যক — অমিলে অটো-মিল কখনো নয় */
    if (rs && ps && !sizeMismatch) score = Math.min(1, round2(score + 0.05));
    if (sizeMismatch) score = Math.min(score, 0.6);
    return { score: score, sizeMismatch: sizeMismatch, exact: false };
  }

  function supplierKeyOf(name, partyId) {
    return partyId ? "party:" + partyId : "name:" + normName(name || "");
  }
  function findAlias(aliases, supplierKey, rawName) {
    var rn = normName(rawName);
    var list = aliases || [];
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      if (a && a.rawName === rn && (a.supplierKey === supplierKey)) return a;
    }
    return null;
  }
  /* products: [{id, n, brand}] ; aliases: [{supplierKey, rawName, productId, productName}] */
  function matchLine(rawName, products, aliases, supplierKey) {
    var list = products || [];
    var byId = {}, byName = {};
    list.forEach(function (p) { if (p.id) byId[p.id] = p; byName[normName(p.n || p.name || "")] = p; });
    var alias = findAlias(aliases, supplierKey, rawName);
    if (alias) {
      var ap = (alias.productId && byId[alias.productId]) || byName[normName(alias.productName || "")];
      if (ap) return { status: "matched", via: "alias", productId: ap.id || "", productName: ap.n || ap.name, score: 1, sizeMismatch: false, suggestions: [] };
    }
    var scored = list.map(function (p) {
      var s = scoreMatch(rawName, p);
      return { productId: p.id || "", productName: p.n || p.name || "", score: s.score, sizeMismatch: s.sizeMismatch, exact: s.exact };
    }).filter(function (x) { return x.score >= 0.5; }).sort(function (a, b) { return b.score - a.score; });
    if (scored.length && scored[0].score >= 0.85 && !scored[0].sizeMismatch) {
      return { status: "matched", via: scored[0].exact ? "exact" : "fuzzy", productId: scored[0].productId, productName: scored[0].productName, score: scored[0].score, sizeMismatch: false, suggestions: scored.slice(1, 4) };
    }
    if (scored.length) {
      return { status: "suggest", via: "fuzzy", productId: "", productName: "", score: scored[0].score, sizeMismatch: scored[0].sizeMismatch, suggestions: scored.slice(0, 4) };
    }
    return { status: "new", via: "", productId: "", productName: "", score: 0, sizeMismatch: false, suggestions: [] };
  }
  function matchSupplier(supplierName, parties) {
    var rn = normName(supplierName || "");
    if (!rn) return null;
    var best = null;
    (parties || []).forEach(function (p) {
      var name = typeof p === "string" ? p : (p.name || p.n || "");
      var s = scoreMatch(supplierName, { n: name });
      if (normName(name) === rn) s = { score: 1 };
      if (!best || s.score > best.score) best = { name: name, id: (p && p.id) || "", score: s.score };
    });
    return best && best.score >= 0.6 ? best : null;
  }
  /* শেখার জন্য alias রেকর্ড (স্টোরে zz_aliases_ ডক হিসেবে যায়) */
  function makeAlias(supplierKey, rawName, product, by, byId, at) {
    return {
      supplierKey: supplierKey, rawName: normName(rawName), rawText: nm(rawName),
      productId: (product && product.id) || "", productName: (product && (product.n || product.name)) || "",
      by: by || "", byId: byId || "", at: at || ""
    };
  }

  /* ---------------- প্যাকেটের ছবি থেকে পণ্যের পরামর্শ (J) ---------------- */
  function packetSuggest(ocr, brands) {
    var lines = [];
    if (typeof ocr === "string") lines = ocr.split(/\r?\n/);
    else if (ocr && ocr.blocks) ocr.blocks.forEach(function (b) { (b.lines || []).forEach(function (l) { lines.push(typeof l === "string" ? l : (l && l.text) || ""); }); });
    else if (ocr && ocr.text) lines = String(ocr.text).split(/\r?\n/);
    lines = lines.map(nm).filter(function (l) { return hasLetter(l) && !isNoiseLine(l); });
    var brand = "", brandKey = "";
    (brands || []).forEach(function (b) {
      var bk = normName(b).split(" ")[0];
      if (!bk) return;
      lines.forEach(function (l) { if (tokenSet(l)[bk]) { brand = b; brandKey = bk; } });
    });
    var size = null;
    lines.forEach(function (l) { if (!size) size = extractSize(l); });
    /* নাম: সবচেয়ে বড় (অক্ষর বেশি) লাইনগুলো — ব্র্যান্ড লাইন আগে */
    var scored = lines.map(function (l) {
      var letters = (l.match(/[A-Za-z]/g) || []).length;
      var s = letters + (brandKey && tokenSet(l)[brandKey] ? 20 : 0);
      if (/net\s*(wt|weight)|ingredients|nutrition|manufactured|imported|best before|exp/i.test(l)) s -= 15;
      return { l: l, s: s };
    }).sort(function (a, b) { return b.s - a.s; });
    var nameLines = scored.slice(0, 2).map(function (x) { return x.l; });
    var name = nm(nameLines.join(" ").replace(/[|•·]+/g, " "));
    if (name.length > 80) name = name.slice(0, 80).trim();
    return { name: name, brand: brand, size: size, lines: lines };
  }

  var api = {
    parseBill: parseBill, parseItemLine: parseItemLine,
    normName: normName, extractSize: extractSize, scoreMatch: scoreMatch,
    matchLine: matchLine, matchSupplier: matchSupplier, findAlias: findAlias,
    makeAlias: makeAlias, supplierKeyOf: supplierKeyOf, packetSuggest: packetSuggest,
    enDigits: enDigits
  };
  root.BillScan = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof self !== "undefined" ? self : this);
