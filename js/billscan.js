/* Confidence Hisab v1.0.28 — বিল স্ক্যান: OCR পাঠ্য পার্সার + পণ্য মিল
 * বিশুদ্ধ (pure) JS — কোনো DOM/স্টোর নির্ভরতা নেই, node-এ পরীক্ষাযোগ্য।
 * ইনপুট: OCR পাঠ্য বা {text, blocks:[{text, frame?, lines:[{text, frame?,
 *        elements?:[{text, frame?}]}]}]} — frame থাকলে কলাম-সচেতন পড়া হয়।
 * আউটপুট: {supplierName, date, items:[{rawName, qty, rate, lineTotal,
 *          batch, expiry, warnings}], billTotal, lineSum, warnings}
 *
 * v1.0.28 (Katabon বিলের গার্বেজ-লাইন ফিক্স): কোনো লাইনই অনুমানে বসে না।
 *  - qty/rate যুক্তিসংগত সীমায় (qty ≤10000, rate ≤10,00,000, দুটোই >0)
 *    এবং qty×rate ≈ লাইন-মোট না হলে লাইন বাদ (কাছাকাছি অমিলে সতর্কতাসহ
 *    থাকে, যাতে OCR-এর এক অঙ্কের ভুল মালিক ঠিক করতে পারেন)।
 *  - ফোন/ইনভয়েস নম্বর, তারিখ, হেডার/লেবেল লাইন (Address, Invoice,
 *    Customer Name, Mobile, Grand Total…) কখনো পণ্যের লাইন নয়।
 *  - হেডার সারি পেলে কলামের x-অবস্থান ধরে qty/rate/total বসে; Type/
 *    Weight/Box কলাম qty-তে মেশে না (ওজন নামের সঙ্গে থাকে)।
 *  - সরবরাহকারী = উপরের প্রধান নাম; "Customer Name"-এর মান বা নিজের
 *    দোকানের নাম নয়। তারিখ DD-MM-YYYY (বাংলাদেশের ধরন) আগে।
 * সীমা (সৎ নোট): ML Kit Latin মডেল ইংরেজি ছাপা বিল পড়ে; বাংলা লিপি
 * পড়ে না। স্ক্রিনের ছবি/ঝাপসা ছবিতে ভুল বাড়ে — তখন লাইন বাদ যাবে,
 * গার্বেজ বসবে না; মালিক আবার ছবি তুলবেন। */
(function (root) {
  "use strict";

  var BN_DIGITS = "০১২৩৪৫৬৭৮৯";
  function enDigits(s) {
    return String(s == null ? "" : s).replace(/[০-৯]/g, function (c) { return String(BN_DIGITS.indexOf(c)); });
  }
  function num(x) { var n = parseFloat(String(x == null ? "" : x).replace(/,/g, "")); return isFinite(n) ? n : 0; }
  function round2(x) { return Math.round(x * 100) / 100; }
  function nm(s) { return String(s == null ? "" : s).replace(/\s+/g, " ").trim(); }
  function hasLetter(s) { return /[A-Za-z\u0980-\u09FF]/.test(String(s || "")); }
  function letterCount(s) { return (String(s || "").match(/[A-Za-z\u0980-\u09FF]/g) || []).length; }

  /* ---------------- তারিখ ---------------- */
  function isoDate(y, m, d) {
    y = +y; m = +m; d = +d;
    if (y < 100) y += 2000;
    if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31 && y >= 2000 && y <= 2100)) return "";
    var dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return "";
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return y + "-" + p(m) + "-" + p(d);
  }
  /* বাংলাদেশের ধরন আগে: DD-MM-YYYY / DD/MM/YYYY। প্রথম অংশ >12 হলে
   * নিশ্চিত দিন; দুটোই ≤12 হলেও দিন-মাস ধরা হয় (07-12-2026 = ৭ ডিসেম্বর)। */
  function findDateInLine(line) {
    var s = enDigits(line);
    var m = s.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
    if (m) return isoDate(m[1], m[2], m[3]);
    m = s.match(/\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\b/);
    if (m) {
      var a = +m[1], b = +m[2];
      if (a > 12 && b <= 12) return isoDate(m[3], b, a);
      if (b > 12 && a <= 12) return isoDate(m[3], a, b); /* MM/DD লেখা থাকলে */
      return isoDate(m[3], b, a);
    }
    return "";
  }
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

  /* ---------------- লেবেল/মেটা লাইন (কখনো পণ্য নয়) ---------------- */
  var LABEL_WORDS = ["address", "invoice", "customer", "mobile", "phone", "tel", "call", "email", "date",
    "status", "grand", "subtotal", "sub-total", "discount", "payment", "due", "total", "type", "weight",
    "box", "qut", "qty", "quantity", "price", "rate", "amount", "particulars", "description", "item",
    "product", "unit", "sl", "memo", "receipt", "challan", "quotation", "estimate", "manufacturer",
    "wholesaler", "wholeseler", "importer", "retailer", "hotline", "bkash", "nagad", "page", "name"];
  function isLabelName(name) {
    var t = nm(name).toLowerCase().replace(/[^a-z\u0980-\u09FF ]/g, " ").trim();
    if (!t) return true;
    var words = t.split(" ").filter(Boolean);
    if (!words.length) return true;
    /* নামের সব শব্দই লেবেল-শব্দ হলে পণ্য নয় ("Address", "Invoice",
     * "Customer Name", "Grand Total") */
    return words.every(function (w) { return LABEL_WORDS.indexOf(w) >= 0; });
  }
  var META_LINE_RE = /^(customer\s*(name|address)|customar\s*address|mobile|phone|tel|call|e-?mail|address|ঠিকানা|মোবাইল|ফোন|invoice\s*(no|number|#)|bill\s*(no|number|#)|status|date|তারিখ|hotline|b\s?kash|nagad)\b/i;
  var OWN_SHOP_RE = /confidence\s*haat/i;

  function isNoiseLine(s) {
    var t = nm(s);
    if (!t) return true;
    if (!hasLetter(t)) return true;
    if (/^[\s✓✔✗xX\-_=~•·.,:;|/\\]+$/.test(t)) return true;
    return false;
  }

  /* ফোন/ইনভয়েস/তারিখের সংখ্যা লাইন থেকে সরানো — এগুলো qty/rate নয় */
  function stripMetaNumbers(s) {
    return String(s || "")
      .replace(/\+?880[\s\-]?\d[\d\s\-]{7,}\d/g, " ")
      .replace(/\b01[3-9]\d{8}\b/g, " ")
      .replace(/\b01[3-9][\s\-]\d{4}[\s\-]\d{4}\b/g, " ")
      .replace(/\b\d{4}-\d{1,2}-\d{1,2}\b/g, " ")
      .replace(/\b\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}\b/g, " ");
  }
  function numbersIn(s) {
    var out = [], re = /\d[\d,]*\.?\d*/g, m;
    while ((m = re.exec(s)) !== null) out.push({ v: num(m[0]), i: m.index, len: m[0].length, raw: m[0] });
    return out;
  }

  /* ---------------- যুক্তিসংগত সীমা ---------------- */
  var QTY_MAX = 10000, RATE_MAX = 1000000, TOTAL_MAX = 100000000;
  function plausibleQty(q) { return q > 0 && q <= QTY_MAX; }
  function plausibleRate(r) { return r > 0 && r <= RATE_MAX; }
  function plausibleTotal(t) { return t > 0 && t <= TOTAL_MAX; }
  function totalConsistent(qty, rate, total) {
    var calc = round2(qty * rate);
    return Math.abs(calc - total) <= Math.max(1, total * 0.01);
  }
  /* কাছাকাছি অমিল (OCR অঙ্ক-ভুল হতে পারে) — সতর্কতাসহ রাখা যায়;
   * বন্য অমিল গার্বেজ, বাদ। */
  function totalNearMiss(qty, rate, total) {
    var calc = qty * rate;
    if (!(calc > 0) || !(total > 0)) return false;
    var ratio = calc / total;
    return ratio >= 0.5 && ratio <= 2;
  }

  function cleanItemName(name) {
    var n = nm(name)
      .replace(/^[\s✓✔✗\-–—:;|]+/, "")
      .replace(/[\s\-–—:;|xX@*]+$/, "")
      .replace(/\b(pcs|pc|piece|pieces|qty|nos?)\.?$/i, "")
      /* শেষে পড়ে থাকা Box-কলামের দশমিক (যেমন "… 400 gm 1.0") */
      .replace(/\s+\d+\.\d{1,2}$/, "")
      .trim();
    return n;
  }
  function validItemName(name) {
    if (!name || letterCount(name) < 3) return false;
    if (isLabelName(name)) return false;
    if (META_LINE_RE.test(name)) return false;
    if (OWN_SHOP_RE.test(name) && letterCount(name) <= 16) return false;
    return true;
  }

  /* একটি পাঠ্য-লাইন থেকে আইটেম। কলাম-তথ্য ছাড়া পথ (fallback)।
   * সংখ্যার শেষাংশে qty×rate≈total ত্রয়ী খোঁজা হয় — মাঝের Weight/Box/
   * ক্রমিক সংখ্যা এড়িয়ে। ত্রয়ী না মিললে শেষ দুই সংখ্যা qty/rate
   * (শুধু কঠোর সীমা + লেবেল-মুক্ত নাম হলে)। */
  function parseItemLine(rawLine) {
    var line = enDigits(String(rawLine || ""));
    if (META_LINE_RE.test(nm(line))) return null;
    var expiry = findExpiryInLine(line), batch = findBatchInLine(line);
    var work = line
      .replace(/(?:exp(?:iry)?|মেয়াদ|best before|use by)[^0-9]{0,12}\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}/ig, " ")
      .replace(/(?:exp(?:iry)?|মেয়াদ|best before|use by)[^0-9]{0,12}\d{1,2}[\/\-.]\d{4}/ig, " ")
      .replace(/(?:batch|lot|ব্যাচ)\s*(?:no\.?|#)?\s*[:\-]?\s*[A-Za-z0-9][A-Za-z0-9\-]{0,19}/ig, " ");
    work = stripMetaNumbers(work);
    work = work.replace(/^\s*\d{1,3}\s*[.)]\s*/, "");   /* ক্রমিক নম্বর */
    work = work.replace(/^\s*\d{1,3}\s+(?=[A-Za-z\u0980-\u09FF])/, ""); /* "1 Smart Heart…" */
    var nums = numbersIn(work);
    if (nums.length < 2) return null;

    var best = null;
    /* ত্রয়ী: শেষ সংখ্যাটাই লাইন-মোট হতে হবে (বিলের ধরন) */
    var totalTok = nums[nums.length - 1];
    if (plausibleTotal(totalTok.v)) {
      for (var j = nums.length - 2; j >= 1 && !best; j--) {
        for (var i = j - 1; i >= 0; i--) {
          var q = nums[i].v, r = nums[j].v;
          if (!plausibleQty(q) || !plausibleRate(r)) continue;
          if (totalConsistent(q, r, totalTok.v)) {
            best = { qty: q, rate: r, total: totalTok.v, nameEnd: nums[i].i, exact: true };
            break;
          }
        }
      }
      /* কাছাকাছি অমিলের ত্রয়ী (শেষ তিন সংখ্যা) — সতর্কতাসহ */
      if (!best && nums.length >= 3) {
        var q3 = nums[nums.length - 3].v, r3 = nums[nums.length - 2].v;
        if (plausibleQty(q3) && plausibleRate(r3) && totalNearMiss(q3, r3, totalTok.v)) {
          best = { qty: q3, rate: r3, total: totalTok.v, nameEnd: nums[nums.length - 3].i, exact: false };
        }
      }
    }
    if (!best) {
      /* জোড়া: qty + rate, মোট হিসাব করা — কঠোর গার্ড। আগের সংখ্যা
       * থাকলে সেগুলো শুধু আকার (450gm/1.2kg) হতে হবে; নাহলে এটা
       * ত্রয়ী-ব্যর্থ গার্বেজ (যেমন qty 20000 বা বন্য অমিল) — বাদ। */
      var earlier = nums.slice(0, nums.length - 2);
      var earlierOk = earlier.every(function (n) {
        var after = work.slice(n.i + n.len, n.i + n.len + 8);
        return /^\s*(kg|g|gm|gms|grams?|l|litres?|liters?|ml)\b/i.test(after);
      });
      if (!earlierOk) return null;
      var q2 = nums[nums.length - 2].v, r2 = nums[nums.length - 1].v;
      if (!plausibleQty(q2) || !plausibleRate(r2)) return null;
      /* বছরের মতো qty (2026) বা ফোন-খণ্ড rate গার্বেজ */
      if (q2 >= 1900 && q2 <= 2100 && Math.floor(q2) === q2) return null;
      best = { qty: q2, rate: r2, total: round2(q2 * r2), nameEnd: nums[nums.length - 2].i, exact: true, computedTotal: true };
    }
    var name = cleanItemName(work.slice(0, best.nameEnd));
    if (!validItemName(name)) return null;
    var warnings = [];
    if (!best.exact) warnings.push("line-total-mismatch");
    return { rawName: name, qty: best.qty, rate: best.rate, lineTotal: round2(best.total), batch: batch, expiry: expiry, warnings: warnings };
  }

  /* ---------------- OCR সারি গঠন (frame থাকলে) ---------------- */
  function frameOf(o) {
    var f = o && o.frame;
    if (!f) return null;
    var l = +f.left, t = +f.top, r = +f.right, b = +f.bottom;
    if (![l, t, r, b].every(isFinite) || r <= l || b <= t) return null;
    return { left: l, top: t, right: r, bottom: b, cx: (l + r) / 2, cy: (t + b) / 2, h: b - t };
  }
  /* ইনপুট থেকে সারি: [{text, segs:[{text,frame}], frame}] — frame না
   * থাকলে পাঠ্য-লাইনই সারি। frame থাকলে একই y-এর খণ্ড এক সারিতে। */
  function rowsFromInput(input) {
    var frags = [];
    function pushFrag(text, frame) {
      var t = nm(text);
      if (t) frags.push({ text: t, frame: frame || null });
    }
    if (typeof input === "string") {
      input.split(/\r?\n/).forEach(function (l) { pushFrag(l, null); });
      return frags.map(function (f) { return { text: f.text, segs: [f], frame: null }; });
    }
    var blocks = (input && input.blocks) || [];
    if (blocks.length) {
      blocks.forEach(function (b) {
        var lines = (b && b.lines) || [];
        if (lines.length) {
          lines.forEach(function (l) {
            if (typeof l === "string") { pushFrag(l, null); return; }
            var els = (l && l.elements) || [];
            var elFrags = els.filter(function (e) { return e && nm(e.text) && frameOf(e); });
            if (elFrags.length >= 2) {
              /* শব্দ-স্তরের খণ্ড — কলাম মেলাতে সবচেয়ে ভালো */
              elFrags.forEach(function (e) { pushFrag(e.text, frameOf(e)); });
            } else {
              pushFrag(l && l.text, frameOf(l));
            }
          });
        } else if (b && b.text) {
          String(b.text).split(/\r?\n/).forEach(function (l) { pushFrag(l, frameOf(b)); });
        }
      });
    }
    if (!frags.length && input && input.text) {
      String(input.text).split(/\r?\n/).forEach(function (l) { pushFrag(l, null); });
    }
    var framed = frags.filter(function (f) { return f.frame; });
    if (framed.length < Math.max(2, frags.length * 0.5)) {
      return frags.map(function (f) { return { text: f.text, segs: [f], frame: f.frame }; });
    }
    /* y-কেন্দ্র ধরে সারি: খণ্ডের উচ্চতার অর্ধেকের মধ্যে থাকলে এক সারি */
    var sorted = frags.slice().sort(function (a, b) {
      var ay = a.frame ? a.frame.cy : 0, by = b.frame ? b.frame.cy : 0;
      return ay - by || ((a.frame ? a.frame.left : 0) - (b.frame ? b.frame.left : 0));
    });
    var rows = [];
    sorted.forEach(function (f) {
      if (!f.frame) { rows.push({ text: f.text, segs: [f], frame: null }); return; }
      var row = null;
      for (var i = rows.length - 1; i >= 0; i--) {
        var r = rows[i];
        if (!r.frame) continue;
        if (Math.abs(r.frame.cy - f.frame.cy) <= Math.max(r.frame.h, f.frame.h) * 0.6) { row = r; break; }
        if (r.frame.cy < f.frame.cy - Math.max(r.frame.h, f.frame.h)) break;
      }
      if (!row) {
        row = { segs: [], frame: { left: f.frame.left, top: f.frame.top, right: f.frame.right, bottom: f.frame.bottom, cx: f.frame.cx, cy: f.frame.cy, h: f.frame.h } };
        rows.push(row);
      }
      row.segs.push(f);
      row.frame.left = Math.min(row.frame.left, f.frame.left);
      row.frame.right = Math.max(row.frame.right, f.frame.right);
      row.frame.top = Math.min(row.frame.top, f.frame.top);
      row.frame.bottom = Math.max(row.frame.bottom, f.frame.bottom);
      row.frame.cy = (row.frame.top + row.frame.bottom) / 2;
      row.frame.h = row.frame.bottom - row.frame.top;
    });
    rows.forEach(function (r) {
      r.segs.sort(function (a, b) { return (a.frame ? a.frame.left : 0) - (b.frame ? b.frame.left : 0); });
      r.text = nm(r.segs.map(function (s) { return s.text; }).join(" "));
    });
    rows.sort(function (a, b) { return (a.frame ? a.frame.cy : 0) - (b.frame ? b.frame.cy : 0); });
    return rows.filter(function (r) { return r.text; });
  }

  /* ---------------- হেডার/কলাম শনাক্তকরণ ---------------- */
  var COL_PATTERNS = [
    ["name", /^(product|item|particulars|description)(\s*name)?$/i],
    ["type", /^type$/i],
    ["weight", /^(weight|size|wt\.?)$/i],
    ["box", /^(box|cartons?|ctn)$/i],
    ["qty", /^(qut|qty|quantity|pcs|nos?\.?)$/i],
    ["rate", /^(price|rate|unit\s*price|mrp)$/i],
    ["total", /^(total|amount|total\s*price|net\s*amount)$/i],
    ["sl", /^(sl|s\.?l\.?|no\.?|#)$/i]
  ];
  function headerColumns(row) {
    /* সারির শব্দগুলো x-অবস্থানসহ; frame না থাকলে পাঠ্য-ক্রমেই কলাম-নাম */
    var words = [];
    row.segs.forEach(function (seg) {
      var parts = seg.text.split(/\s+/).filter(Boolean);
      parts.forEach(function (p, idx) {
        var cx = null;
        if (seg.frame) {
          var w = seg.frame.right - seg.frame.left;
          cx = seg.frame.left + w * (idx + 0.5) / parts.length;
        }
        words.push({ w: p, cx: cx });
      });
    });
    var cols = {}, hits = 0;
    for (var i = 0; i < words.length; i++) {
      var two = i + 1 < words.length ? words[i].w + " " + words[i + 1].w : "";
      var matched = null, span = 1;
      COL_PATTERNS.forEach(function (cp) {
        if (matched) return;
        if (two && cp[1].test(two)) { matched = cp[0]; span = 2; }
        else if (cp[1].test(words[i].w)) { matched = cp[0]; span = 1; }
      });
      if (matched && !cols[matched]) {
        var cx = words[i].cx;
        if (span === 2 && words[i + 1].cx != null && cx != null) cx = (cx + words[i + 1].cx) / 2;
        cols[matched] = { cx: cx, idx: i };
        hits++;
        i += span - 1;
      }
    }
    var isHeader = !!(cols.qty && cols.rate && (cols.total || cols.name)) || hits >= 4;
    return isHeader ? cols : null;
  }

  /* কলাম ধরে একটি সারি থেকে আইটেম (frame-সহ সারি)। সংখ্যা-কলাম
   * (qty/rate/total/box/weight) কেন্দ্রের নৈকট্যে বসে; qty কলামের বামের
   * সব লেখা নামে যায় (Type/Weight-সহ — মিলের জন্য ক্ষতি নেই, Box-এর
   * দশমিক ও ক্রমিক বাদ)। */
  function parseColumnRow(row, cols) {
    var expiry = findExpiryInLine(row.text), batch = findBatchInLine(row.text);
    if (!cols.qty || cols.qty.cx == null) return null;
    var numCols = ["qty", "rate", "total", "box", "weight"].filter(function (c) { return cols[c] && cols[c].cx != null; });
    var vals = {}, nameParts = [];
    row.segs.forEach(function (seg) {
      if (!seg.frame) return;
      var text = enDigits(seg.text);
      var nums = numbersIn(stripMetaNumbers(text));
      var isPureNum = nums.length === 1 && nm(text.replace(/[\d,.]/g, "")) === "";
      if (isPureNum) {
        var best = null, bd = Infinity;
        numCols.forEach(function (c) {
          var d = Math.abs(cols[c].cx - seg.frame.cx);
          if (d < bd) { bd = d; best = c; }
        });
        if (best === "weight") nameParts.push(seg.text);
        else if (best && vals[best] == null) vals[best] = nums[0].v;
        return;
      }
      if (seg.frame.cx < cols.qty.cx) nameParts.push(seg.text);
    });
    var qty = vals.qty, rate = vals.rate, total = vals.total;
    if (qty == null || rate == null) return null;
    if (!plausibleQty(qty) || !plausibleRate(rate)) return null;
    var warnings = [];
    if (total == null) total = round2(qty * rate);
    else {
      if (!plausibleTotal(total)) return null;
      if (!totalConsistent(qty, rate, total)) {
        if (!totalNearMiss(qty, rate, total)) return null;
        warnings.push("line-total-mismatch");
      }
    }
    var name = cleanItemName(nm(nameParts.join(" ")));
    name = name.replace(/^\d{1,3}\s+/, "");
    if (!validItemName(name)) return null;
    return { rawName: name, qty: qty, rate: rate, lineTotal: round2(total), batch: batch, expiry: expiry, warnings: warnings };
  }

  /* ---------------- মোটের লাইন ---------------- */
  function totalLineKind(text) {
    var low = enDigits(nm(text)).toLowerCase();
    if (/^(grand\s*total|net\s*(total|amount)|total\s*amount)\b/.test(low)) return "grand";
    if (/^(সর্বমোট|মোট\s*টাকা)/.test(low)) return "grand";
    if (/^sub\s*-?\s*total\b/.test(low)) return "sub";
    if (/^total\b/.test(low) && !/^total\s*(price|qty|quantity)\b/.test(low)) return "total";
    if (/^due\b/.test(low)) return "due";
    if (/^discount\b/.test(low)) return "discount";
    if (/^(payment|paid|advance)\b/.test(low)) return "payment";
    return "";
  }

  /* ---------------- সরবরাহকারী শনাক্তকরণ ---------------- */
  var SUPPLIER_BONUS_RE = /\b(gallery|traders?|enterprise|distribution|distributors?|agency|pet|shop|store|bangladesh|limited|ltd|company|corporation|international|suppliers?)\b/i;
  var ADDRESS_RE = /\b(road|house|block|section|floor|dhaka|mirpur|pallabi|katabon\s*more|elephant|avenue|lane|district|upazila)\b/i;
  function pickSupplier(rows, headerIdx) {
    var best = null;
    var limit = headerIdx >= 0 ? headerIdx : Math.min(rows.length, 12);
    for (var i = 0; i < limit; i++) {
      var row = rows[i];
      var line = nm(row.text);
      if (isNoiseLine(line) || META_LINE_RE.test(line)) continue;
      if (/^(invoice|bill|cash memo|memo|receipt|tax invoice|challan|quotation|estimate)\b/i.test(line)) continue;
      if (/manufacturer|wholesaler|wholeseler|importer|retailer/i.test(line)) continue;
      if (findDateInLine(line)) continue;
      if (OWN_SHOP_RE.test(line)) continue;
      if (letterCount(line) < 3) continue;
      var nums = numbersIn(stripMetaNumbers(enDigits(line)));
      if (nums.length > 1) continue;
      if (isLabelName(line)) continue;
      var score = 0;
      if (SUPPLIER_BONUS_RE.test(line)) score += 40;
      if (ADDRESS_RE.test(line)) score -= 50;
      if (row.frame) score += Math.min(30, row.frame.h); /* বড় লেখা = প্রধান নাম */
      score += Math.max(0, 12 - i * 2);                  /* উপরের দিকে */
      var words = line.split(" ").length;
      if (words >= 2 && words <= 5) score += 10;
      if (line.length > 45) score -= 15;
      if (!best || score > best.score) best = { name: line, score: score };
    }
    if (!best) return "";
    return nm(best.name.replace(/^(supplier|from|m\/s|messrs\.?)\s*[:\-]?\s*/i, ""));
  }

  function parseBill(input, opts) {
    opts = opts || {};
    var rows = rowsFromInput(input);
    var warnings = [], items = [];
    var headerIdx = -1, cols = null;
    for (var hi = 0; hi < rows.length; hi++) {
      var c = headerColumns(rows[hi]);
      if (c) { headerIdx = hi; cols = c; break; }
    }
    var supplierName = pickSupplier(rows, headerIdx);

    /* তারিখ: "Date" লেবেলের লাইন আগে, তারপর যেকোনো তারিখ */
    var date = "", dateWarn = "";
    var dateRows = rows.filter(function (r) { return /\bdate\b|তারিখ/i.test(r.text) && findDateInLine(r.text); });
    var anyDateRows = rows.filter(function (r) { return findDateInLine(r.text) && !/exp|মেয়াদ/i.test(r.text); });
    var datePick = dateRows[0] || anyDateRows[0];
    if (datePick) date = findDateInLine(datePick.text);
    var today = opts.today || "";
    if (date && today) {
      var diffDays = Math.round((Date.parse(date) - Date.parse(today)) / 86400000);
      if (diffDays > 3) { dateWarn = "date-future"; date = today; }
    }
    if (!date) warnings.push("no-date");
    if (dateWarn) warnings.push(dateWarn);

    var totals = {};
    var inItems = headerIdx < 0; /* হেডার না পেলে সব সারিই প্রার্থী (গার্ডসহ) */
    var pendingName = "";
    rows.forEach(function (row, idx) {
      var line = nm(row.text);
      if (idx === headerIdx) { inItems = true; return; }
      if (!inItems) return;
      if (isNoiseLine(line)) return;
      var kind = totalLineKind(line);
      if (kind) {
        var ns = numbersIn(stripMetaNumbers(enDigits(line)));
        if (ns.length && plausibleTotal(ns[ns.length - 1].v)) totals[kind] = ns[ns.length - 1].v;
        else if (ns.length && ns[ns.length - 1].v === 0) totals[kind] = 0;
        return;
      }
      if (META_LINE_RE.test(line)) return;
      /* কলাম-পথ আগে (frame থাকলে), নাহলে পাঠ্য-পথ */
      var item = null;
      if (cols && row.frame) item = parseColumnRow(row, cols);
      if (!item) item = parseItemLine(line);
      if (item) {
        if (pendingName && !item.rawName.toLowerCase().startsWith(pendingName.toLowerCase())) {
          item.rawName = cleanItemName(pendingName + " " + item.rawName);
        }
        pendingName = "";
        items.push(item);
        return;
      }
      /* ব্যাচ/মেয়াদের আলাদা লাইন → আগের আইটেমে */
      var expOnly = findExpiryInLine(line), batchOnly = findBatchInLine(line);
      if ((expOnly || batchOnly) && items.length) {
        var prev = items[items.length - 1];
        if (expOnly && !prev.expiry) prev.expiry = expOnly;
        if (batchOnly && !prev.batch) prev.batch = batchOnly;
        return;
      }
      /* মোড়ানো নামের ধারাবাহিক লাইন (সংখ্যাহীন, লেবেল নয়) */
      if (headerIdx >= 0 && letterCount(line) >= 3 && !isLabelName(line) &&
          numbersIn(stripMetaNumbers(enDigits(line))).length === 0 &&
          !/thank|welcome|signature|received/i.test(line)) {
        if (items.length) {
          var last = items[items.length - 1];
          if (last.rawName.toLowerCase().indexOf(line.toLowerCase()) < 0) {
            last.rawName = cleanItemName(last.rawName + " " + line);
          }
        } else {
          pendingName = nm(pendingName + " " + line);
        }
      }
    });

    var billTotal = 0;
    if (totals.grand > 0) billTotal = totals.grand;
    else if (totals.total > 0) billTotal = totals.total;
    else if (totals.due > 0) billTotal = round2(totals.due + (totals.payment || 0));
    else if (totals.sub > 0) billTotal = totals.sub;
    var lineSum = round2(items.reduce(function (a, x) { return a + x.lineTotal; }, 0));
    if (billTotal > 0 && items.length && Math.abs(lineSum - billTotal) > 1) warnings.push("total-mismatch");
    if (!items.length) warnings.push("no-items");
    items.forEach(function (x) {
      if (x.warnings.indexOf("line-total-mismatch") >= 0 && warnings.indexOf("line-total-mismatch") < 0) {
        warnings.push("line-total-mismatch");
      }
    });
    return {
      supplierName: supplierName, date: date, items: items,
      billTotal: round2(billTotal), lineSum: lineSum, warnings: warnings,
      discount: totals.discount || 0, payment: totals.payment || 0, due: totals.due || 0
    };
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
