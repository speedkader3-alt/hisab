/* Confidence Hisab v1.0.27 (Phase 3, N) — ভয়েস এন্ট্রির পাঠ্য পার্সার
 * বিশুদ্ধ (pure) JS — DOM/স্টোর নির্ভরতা নেই, node-এ পরীক্ষাযোগ্য।
 * ইনপুট: চেনা পাঠ্য (bn-BD), পণ্যের তালিকা [{id,n,brand}]।
 * আউটপুট: {raw, qty, qtyFound, unitWord, productPhrase, status, match}
 *   status: "ok" (পণ্য+পরিমাণ মিলেছে) | "uncertain" (পরামর্শ আছে/পরিমাণ নেই)
 *           | "unparsed" (কিছুই মেলেনি — হাতে ঠিক করতে হবে)
 * পণ্য মিল Phase 2-এর BillScan.matchLine দিয়েই (আকারের নিয়মসহ)।
 * সীমা (সৎ নোট): পণ্যের নাম ইংরেজিতে থাকলে বাংলা উচ্চারণে চেনা পাঠ্য
 * (যেমন "মি-ও টুনা") ইংরেজি নামের ("Me-O Tuna") সঙ্গে সবসময় মিলবে না —
 * তখন পরামর্শ/হাতে বাছাই লাগবে। ইনভয়েজ কখনো নিজে থেকে সেভ হয় না। */
(function (root) {
  "use strict";

  var BN_DIGITS = "০১২৩৪৫৬৭৮৯";
  function enDigits(s) {
    return String(s == null ? "" : s).replace(/[০-৯]/g, function (c) { return String(BN_DIGITS.indexOf(c)); });
  }
  function nm(s) { return String(s == null ? "" : s).replace(/\s+/g, " ").trim(); }

  /* ---- সংখ্যা-শব্দ (বাংলা) ---- */
  var BN_WORDS = {
    "শূন্য": 0, "এক": 1, "দুই": 2, "তিন": 3, "চার": 4, "পাঁচ": 5, "ছয়": 6, "সাত": 7, "আট": 8, "নয়": 9,
    "দশ": 10, "এগারো": 11, "এগার": 11, "বারো": 12, "তেরো": 13, "চৌদ্দ": 14, "পনেরো": 15, "পনের": 15,
    "ষোলো": 16, "ষোল": 16, "সতেরো": 17, "আঠারো": 18, "উনিশ": 19, "বিশ": 20,
    "একুশ": 21, "বাইশ": 22, "তেইশ": 23, "চব্বিশ": 24, "পঁচিশ": 25, "ছাব্বিশ": 26, "সাতাশ": 27, "আঠাশ": 28, "উনত্রিশ": 29,
    "ত্রিশ": 30, "একত্রিশ": 31, "বত্রিশ": 32, "তেত্রিশ": 33, "চৌত্রিশ": 34, "পঁয়ত্রিশ": 35, "ছত্রিশ": 36, "সাঁইত্রিশ": 37, "আটত্রিশ": 38, "উনচল্লিশ": 39,
    "চল্লিশ": 40, "একচল্লিশ": 41, "বিয়াল্লিশ": 42, "তেতাল্লিশ": 43, "চুয়াল্লিশ": 44, "পঁয়তাল্লিশ": 45, "ছেচল্লিশ": 46, "সাতচল্লিশ": 47, "আটচল্লিশ": 48, "উনপঞ্চাশ": 49,
    "পঞ্চাশ": 50, "একান্ন": 51, "বায়ান্ন": 52, "তিপ্পান্ন": 53, "চুয়ান্ন": 54, "পঞ্চান্ন": 55, "ছাপ্পান্ন": 56, "সাতান্ন": 57, "আটান্ন": 58, "উনষাট": 59,
    "ষাট": 60, "একষট্টি": 61, "বাষট্টি": 62, "তেষট্টি": 63, "চৌষট্টি": 64, "পঁয়ষট্টি": 65, "ছেষট্টি": 66, "সাতষট্টি": 67, "আটষট্টি": 68, "উনসত্তর": 69,
    "সত্তর": 70, "একাত্তর": 71, "বাহাত্তর": 72, "তিয়াত্তর": 73, "চুয়াত্তর": 74, "পঁচাত্তর": 75, "ছিয়াত্তর": 76, "সাতাত্তর": 77, "আটাত্তর": 78, "উনআশি": 79,
    "আশি": 80, "একাশি": 81, "বিরাশি": 82, "তিরাশি": 83, "চুরাশি": 84, "পঁচাশি": 85, "ছিয়াশি": 86, "সাতাশি": 87, "আটাশি": 88, "উননব্বই": 89,
    "নব্বই": 90, "একানব্বই": 91, "বিরানব্বই": 92, "তিরানব্বই": 93, "চুরানব্বই": 94, "পঁচানব্বই": 95, "ছিয়ানব্বই": 96, "সাতানব্বই": 97, "আটানব্বই": 98, "নিরানব্বই": 99,
    "শত": 100, "একশো": 100, "একশ": 100, "হাজার": 1000,
    "দেড়": 1.5, "আড়াই": 2.5, "অর্ধেক": 0.5, "আধা": 0.5
  };
  var BN_HUNDREDS = { "দুইশো": 200, "তিনশো": 300, "চারশো": 400, "পাঁচশো": 500, "ছয়শো": 600, "সাতশো": 700, "আটশো": 800, "নয়শো": 900 };
  var EN_WORDS = {
    zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
    ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
    seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50,
    sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100, thousand: 1000, dozen: 12, half: 0.5
  };

  /* পরিমাণের একক-শব্দ (নাম থেকে বাদ যায়) */
  var QTY_UNITS = ["টা", "টি", "পিস", "পিসি", "প্যাকেট", "প্যাক", "বস্তা", "কার্টন", "বাক্স", "ডজন", "pcs", "pc", "piece", "pieces", "pack", "packet", "carton", "box", "dozen"];
  /* আকারের একক — এগুলোর আগের সংখ্যা প্যাকেটের আকার, পরিমাণ নয় */
  var SIZE_UNITS = ["গ্রাম", "কেজি", "লিটার", "মিলি", "kg", "g", "gm", "gram", "grams", "ml", "l", "litre", "liter", "litres", "liters"];

  function isQtyUnit(t) { return QTY_UNITS.indexOf(t) >= 0; }
  function isSizeUnit(t) { return SIZE_UNITS.indexOf(t) >= 0; }

  /* টোকেন: "৫টা" → {n:5, unit:"টা"} ; "450g" → size ; "1.5" → সংখ্যা */
  function parseToken(tok) {
    var t = enDigits(tok).toLowerCase();
    var m = t.match(/^(\d+(?:\.\d+)?)(টা|টি|পিস|পিসি|প্যাকেট|প্যাক|বস্তা|কার্টন|বাক্স|ডজন|pcs?|pieces?|packets?|pack|cartons?|box|dozen)$/);
    if (m) return { kind: "qty", v: parseFloat(m[1]), unit: m[2] };
    m = t.match(/^(\d+(?:\.\d+)?)(kg|g|gm|grams?|ml|l|litres?|liters?)$/);
    if (m) return { kind: "size", v: parseFloat(m[1]), unit: m[2] };
    m = t.match(/^(\d+(?:\.\d+)?)$/);
    if (m) return { kind: "num", v: parseFloat(m[1]) };
    /* শব্দ+একক একসাথে ("পাঁচটা", "দুইটি", "তিনপিস") */
    var suf = t.match(/^(.*?)(টা|টি|পিস|পিসি|প্যাকেট|প্যাক|বস্তা|কার্টন|বাক্স|ডজন)$/);
    if (suf && suf[1]) {
      var base = suf[1];
      if (BN_HUNDREDS[base] != null) return { kind: "qtyword", v: BN_HUNDREDS[base], unit: suf[2] };
      if (BN_WORDS[base] != null) return { kind: "qtyword", v: BN_WORDS[base], unit: suf[2], hundred: base === "শত" || base === "একশো" || base === "একশ", thousand: base === "হাজার" };
    }
    if (BN_HUNDREDS[t] != null) return { kind: "word", v: BN_HUNDREDS[t], hundred: true };
    if (BN_WORDS[t] != null) return { kind: "word", v: BN_WORDS[t], hundred: t === "শত" || t === "একশো" || t === "একশ", thousand: t === "হাজার" };
    if (EN_WORDS[t] != null) return { kind: "word", v: EN_WORDS[t], hundred: t === "hundred", thousand: t === "thousand" };
    return null;
  }

  /* সংখ্যা-শব্দের ধারা ("দুই শত পঞ্চাশ" → 250, "সাড়ে তিন" → 3.5) */
  function wordNumberAt(toks, i) {
    var p = parseToken(toks[i]);
    if (!p || p.kind !== "word") return null;
    if (toks[i] === "সাড়ে" || toks[i] === "সারে") return null;
    var total = 0, cur = p.v, j = i + 1, used = 1;
    if (p.hundred && cur === 100) { total = 100; cur = 0; }
    if (p.thousand) { total = 1000; cur = 0; }
    var unit = "";
    while (j < toks.length) {
      var q = parseToken(toks[j]);
      if (!q || (q.kind !== "word" && q.kind !== "qtyword")) break;
      if (q.thousand) { total += (cur || 1) * 1000; cur = 0; }
      else if (q.hundred && q.v === 100) { total += (cur || 1) * 100; cur = 0; }
      else if (q.hundred) { total += q.v; }
      else cur += q.v;
      if (q.kind === "qtyword") { unit = q.unit; used++; j++; break; }
      used++; j++;
    }
    return { v: total + cur, used: used, unit: unit };
  }

  /* উচ্চারণ থেকে পরিমাণ + পণ্যের বাক্যাংশ বের করা।
   * অগ্রাধিকার: (১) সংখ্যা+পরিমাণ-একক (৫টা/পাঁচটা/5 pcs)
   * (২) আকার-এককের আগে নয় এমন সংখ্যা-শব্দ
   * (৩) আকার নয় এমন আলাদা সংখ্যা (সাধারণত শেষে) */
  function extractQty(text) {
    var raw = nm(text);
    var toks = enDigits(raw).replace(/[,;:|/\\]+/g, " ").split(/\s+/).filter(Boolean);
    var low = toks.map(function (t) { return t.toLowerCase(); });
    var qty = null, unitWord = "", qtyIdx = -1, qtyUsed = 0;

    function sizeAt(i) {
      var p = parseToken(low[i]);
      if (p && p.kind === "size") return true;
      if (p && (p.kind === "num" || p.kind === "word") && i + 1 < low.length && isSizeUnit(low[i + 1])) return true;
      return false;
    }
    /* (১) সংখ্যা + পরিমাণ-একক */
    for (var i = 0; i < low.length && qty == null; i++) {
      var p = parseToken(low[i]);
      if (p && (p.kind === "qty" || p.kind === "qtyword")) { qty = p.v; unitWord = p.unit; qtyIdx = i; qtyUsed = 1; break; }
      var wn = wordNumberAt(low, i);
      if (wn && wn.unit) { qty = wn.v; unitWord = wn.unit; qtyIdx = i; qtyUsed = wn.used; break; }
      var nextI = i + (wn ? wn.used : 1);
      if ((p && p.kind === "num") || wn) {
        if (nextI < low.length && isQtyUnit(low[nextI])) {
          qty = wn ? wn.v : p.v; unitWord = low[nextI]; qtyIdx = i; qtyUsed = nextI - i + 1; break;
        }
        /* "দশ কেজি চাল" — পূর্ণ সংখ্যা + কেজি/লিটার = পরিমাণ (দশমিক হলে আকার) */
        if (nextI < low.length && (low[nextI] === "কেজি" || low[nextI] === "লিটার" || low[nextI] === "kg" || low[nextI] === "l")) {
          var vv = wn ? wn.v : p.v;
          if (vv === Math.floor(vv)) { qty = vv; unitWord = low[nextI]; qtyIdx = i; qtyUsed = nextI - i + 1; break; }
        }
      }
      /* "সাড়ে তিনটা" / "সাড়ে তিন কেজি" */
      if ((low[i] === "সাড়ে" || low[i] === "সারে") && i + 1 < low.length) {
        var wn2 = wordNumberAt(low, i + 1);
        var nx = i + 1 + (wn2 ? wn2.used : 0);
        if (wn2 && nx < low.length && (isQtyUnit(low[nx]) || low[nx] === "কেজি" || low[nx] === "লিটার")) { qty = wn2.v + 0.5; unitWord = low[nx]; qtyIdx = i; qtyUsed = nx - i + 1; break; }
      }
    }
    /* (২) সংখ্যা-শব্দ (আকারের আগে নয়) */
    if (qty == null) {
      for (var a = 0; a < low.length; a++) {
        if (sizeAt(a)) continue;
        if ((low[a] === "সাড়ে" || low[a] === "সারে") && a + 1 < low.length && wordNumberAt(low, a + 1)) {
          var w3 = wordNumberAt(low, a + 1);
          qty = w3.v + 0.5; qtyIdx = a; qtyUsed = 1 + w3.used; break;
        }
        var w = wordNumberAt(low, a);
        if (w) { qty = w.v; qtyIdx = a; qtyUsed = w.used; break; }
      }
    }
    /* (৩) আলাদা সংখ্যা (আকার নয়) — শেষেরটি আগে */
    if (qty == null) {
      for (var b = low.length - 1; b >= 0; b--) {
        var pb = parseToken(low[b]);
        if (pb && pb.kind === "num" && !sizeAt(b)) { qty = pb.v; qtyIdx = b; qtyUsed = 1; break; }
      }
    }
    if (qty != null && unitWord === "ডজন" || qty != null && unitWord === "dozen") qty = qty * 12;
    var phraseToks = toks.filter(function (_, idx) { return !(qtyIdx >= 0 && idx >= qtyIdx && idx < qtyIdx + qtyUsed); });
    /* পণ্যের বাক্যাংশ থেকে বাকি পরিমাণ-একক সরানো (আকার থাকে — মিলের জন্য) */
    phraseToks = phraseToks.filter(function (t) { return !isQtyUnit(enDigits(t).toLowerCase()); });
    return { qty: qty, unitWord: unitWord, phrase: nm(phraseToks.join(" ")) };
  }

  function getMatcher() {
    if (typeof module !== "undefined" && module.exports) {
      try { return require("./billscan.js"); } catch (e) { /* ব্রাউজার পথ */ }
    }
    return root.BillScan || null;
  }

  /* বাংলা উচ্চারণ → ইংরেজি নামের টোকেন (সাধারণ ব্র্যান্ড/শব্দ) */
  var TRANSLIT = {
    "মি-ও": "me-o", "মিও": "me-o", "মি": "me", "টুনা": "tuna", "চিকেন": "chicken", "কিটেন": "kitten",
    "স্মার্টহার্ট": "smartheart", "স্মার্ট": "smart", "হার্ট": "heart", "ওয়ানপি": "wanpy", "ওয়ানপী": "wanpy",
    "মারসি": "mercy", "মার্সি": "mercy", "ক্যাট": "cat", "ফুড": "food", "ডগ": "dog", "পাউচ": "pouch",
    "ক্যান": "can", "ড্রাই": "dry", "গ্রেইন": "grain", "ফ্রি": "free", "স্যামন": "salmon", "ম্যাকেরেল": "mackerel",
    "বিফ": "beef", "ল্যাম্ব": "lamb", "শ্রিম্প": "shrimp", "চিংড়ি": "shrimp", "মাছ": "fish", "চাল": "rice",
    "বেলি": "belly", "প্রিমিয়াম": "premium", "অ্যাডাল্ট": "adult", "কিটেনের": "kitten"
  };
  /* মিলের জন্য বাক্যাংশ: সংখ্যা-শব্দ+আকার-একক → অঙ্ক ("পাঁচশো গ্রাম"→"500g"),
   * বাংলা টোকেন → ইংরেজি রূপ। মূল বাক্যাংশ দেখানোর জন্য আলাদা থাকে। */
  function matchPhraseOf(phrase) {
    var toks = enDigits(phrase).split(/\s+/).filter(Boolean);
    var out = [];
    for (var i = 0; i < toks.length; i++) {
      var t = toks[i], lt = t.toLowerCase();
      var wn = wordNumberAt(toks.map(function (x) { return x.toLowerCase(); }), i);
      var nx = toks[i + (wn ? wn.used : 1)];
      var numTok = parseToken(lt);
      if (!wn && numTok && numTok.kind === "num" && nx && isSizeUnit(nx.toLowerCase())) {
        var u2 = nx.toLowerCase();
        out.push(numTok.v + (u2 === "গ্রাম" || u2 === "g" || u2 === "gm" ? "g" : u2 === "কেজি" || u2 === "kg" ? "kg" : u2 === "মিলি" || u2 === "ml" ? "ml" : "l"));
        i += 1;
        continue;
      }
      if (wn && nx && isSizeUnit(nx.toLowerCase())) {
        var u = nx.toLowerCase();
        out.push(wn.v + (u === "গ্রাম" || u === "g" || u === "gm" ? "g" : u === "কেজি" || u === "kg" ? "kg" : u === "মিলি" || u === "ml" ? "ml" : "l"));
        i += wn.used;
        continue;
      }
      out.push(TRANSLIT[lt] || t);
    }
    return nm(out.join(" "));
  }

  function parseVoiceUtterance(text, products, opts) {
    opts = opts || {};
    var raw = nm(text);
    var ex = extractQty(raw);
    var out = {
      raw: raw, qty: ex.qty, qtyFound: ex.qty != null && ex.qty > 0,
      unitWord: ex.unitWord, productPhrase: ex.phrase, matchPhrase: ex.phrase ? matchPhraseOf(ex.phrase) : "",
      status: "unparsed", match: null
    };
    if (!ex.phrase) return out;
    var BS = opts.matcher || getMatcher();
    if (!BS || typeof BS.matchLine !== "function") return out;
    /* মূল বাক্যাংশ ও ইংরেজি-রূপ দুটোই চেষ্টা — যেটা ভালো মেলে সেটাই */
    var m = BS.matchLine(out.matchPhrase, products || [], opts.aliases || [], opts.supplierKey || "");
    if (out.matchPhrase !== ex.phrase) {
      var m2 = BS.matchLine(ex.phrase, products || [], opts.aliases || [], opts.supplierKey || "");
      var rank = function (x) { return x.status === "matched" ? 2 : x.status === "suggest" ? 1 : 0; };
      if (rank(m2) > rank(m) || (rank(m2) === rank(m) && (m2.score || 0) > (m.score || 0))) m = m2;
    }
    out.match = m;
    if (m.status === "matched" && out.qtyFound) out.status = "ok";
    else if (m.status === "matched" || m.status === "suggest") out.status = "uncertain";
    else out.status = "unparsed";
    return out;
  }

  /* ---- v1.0.29 (ক৬): শোনা শুরু/বন্ধ ----
   * ওয়েব পথে SpeechRecognition ধরে রাখা হয়, stop() চাপলে rec.stop()
   * — তখন পর্যন্ত শোনা পাঠ্য থাকলে সেটাই ফেরত আসে। ফোনে (native)
   * HisabSpeech প্লাগইনের stop থাকলে Native.speechStop() ডাকা হয়;
   * প্লাগইনে stop না থাকলে শোনা নিজে শেষ হওয়া পর্যন্ত অপেক্ষা করতে
   * হবে (সৎ সীমা — ফোনে পরীক্ষায় প্রমাণ হবে)। */
  var activeRec = null, activePartial = "", stopRequested = false;
  function listen(onPartial) {
    stopRequested = false; activePartial = "";
    if (root.Native && root.Native.isNative && root.Native.isNative()) {
      return root.Native.speechListen("bn-BD", function (p) {
        activePartial = p || activePartial;
        if (onPartial) onPartial(p);
      }).then(function (r) {
        var txt = (r && r.text) || (stopRequested ? activePartial : "");
        return { text: String(txt || "").trim() };
      });
    }
    var SR = root.SpeechRecognition || root.webkitSpeechRecognition;
    if (!SR) return Promise.reject(new Error("NOT_AVAILABLE"));
    return new Promise(function (resolve, reject) {
      var rec = new SR();
      activeRec = rec;
      rec.lang = "bn-BD"; rec.interimResults = true; rec.maxAlternatives = 1;
      var done = false;
      function finish(fn, v) { if (!done) { done = true; if (activeRec === rec) activeRec = null; fn(v); } }
      rec.onresult = function (ev) {
        var txt = "", fin = false;
        for (var i = 0; i < ev.results.length; i++) { txt += ev.results[i][0].transcript; if (ev.results[i].isFinal) fin = true; }
        if (txt) activePartial = txt;
        if (onPartial && txt) onPartial(txt);
        if (fin) finish(resolve, { text: txt.trim() });
      };
      rec.onerror = function (ev) {
        var code = String((ev && ev.error) || "FAILED").toUpperCase();
        if (stopRequested && activePartial) finish(resolve, { text: activePartial.trim() });
        else finish(reject, new Error(code));
      };
      rec.onend = function () {
        if (activePartial) finish(resolve, { text: activePartial.trim() });
        else finish(reject, new Error(stopRequested ? "STOPPED" : "NO_MATCH"));
      };
      try { rec.start(); } catch (e) { finish(reject, new Error("FAILED")); }
    });
  }
  function stop() {
    stopRequested = true;
    if (activeRec) { try { activeRec.stop(); } catch (e) { /* ইতিমধ্যে থেমেছে */ } return true; }
    if (root.Native && root.Native.speechStop) { root.Native.speechStop(); return true; }
    return false;
  }
  function isListening() { return !!activeRec; }

  var api = { parseVoiceUtterance: parseVoiceUtterance, extractQty: extractQty, BN_WORDS: BN_WORDS, enDigits: enDigits, listen: listen, stop: stop, isListening: isListening };
  root.Voice = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof self !== "undefined" ? self : this);
