/* ============================================================================
 * Confidence Hisab — বারকোড ছবি (barcode.js)
 * ----------------------------------------------------------------------------
 * EAN-13 বারকোডের ছবি (SVG) স্থানীয়ভাবে বানানো হয় — বাইরের সার্ভিস নয়।
 * লেবেল প্রিন্টে পণ্যের নাম, দাম ও বারকোড একসাথে ছাপা যায়।
 * ব্রাউজারে গ্লোবাল `BC`, Node-এ CommonJS।
 * ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) module.exports = factory();
  else root.BC = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* EAN-13 কোড টেবিল: L (বাম-বিজোড়), G (বাম-জোড়), R (ডান) */
  var L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
  var G = ["0100111", "0110011", "0011011", "0100001", "0011101", "0111001", "0000101", "0010001", "0001001", "0010111"];
  var R = ["1110010", "1100110", "1101100", "1000010", "1011100", "1001110", "1010000", "1000100", "1001000", "1110100"];
  /* প্রথম অঙ্ক অনুযায়ী বাম ছয় অঙ্কের L/G বিন্যাস */
  var PARITY = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"];

  function ean13Bits(code) {
    var c = String(code || "").trim();
    if (!/^\d{13}$/.test(c)) return null;
    var bits = "101";
    var par = PARITY[+c[0]];
    for (var i = 1; i <= 6; i++) bits += (par[i - 1] === "L" ? L : G)[+c[i]];
    bits += "01010";
    for (var j = 7; j <= 12; j++) bits += R[+c[j]];
    bits += "101";
    return bits;
  }

  /* EAN-13 SVG: গার্ড বার লম্বা, নিচে অঙ্ক। opts: {w: প্রস্থ px, h: বার উচ্চতা,
   * widthMm: ছাপার প্রস্থ (mm) — দিলে SVG ওই মাপেই ছাপা হয়}।
   * v1.0.8: দুই পাশে quiet zone (বামে 11, ডানে 7 মডিউল সাদা জায়গা) —
   * স্ক্যানার বারকোড ঠিকমতো ধরতে এই ফাঁকা জায়গা লাগে। */
  var QUIET_L = 11, QUIET_R = 7;
  function ean13Svg(code, opts) {
    opts = opts || {};
    var bits = ean13Bits(code);
    if (!bits) return "";
    var c = String(code).trim();
    var modules = QUIET_L + bits.length + QUIET_R; /* 113 */
    var unit = opts.unit || 2;
    if (opts.widthMm) unit = (Number(opts.widthMm) * 96 / 25.4) / modules;
    var barH = opts.h || Math.round(unit * (opts.barUnits || 22));
    var guardExtra = Math.round(barH * 0.14);
    var fontSize = Math.max(6.5, unit * 4.6);
    var totalW = modules * unit;
    var totalH = barH + guardExtra + fontSize + 4;
    var rects = "";
    var run = 0;
    function isGuard(idx) {
      return idx < 3 || (idx >= 45 && idx < 50) || idx >= 92;
    }
    for (var i = 0; i <= bits.length; i++) {
      if (i < bits.length && bits[i] === "1") { run++; continue; }
      if (run > 0) {
        var start = i - run;
        var h = isGuard(start) || isGuard(i - 1) ? barH + guardExtra : barH;
        /* প্রতিটা বারে সরাসরি fill — প্রিন্ট পথে উত্তরাধিকার-ভিত্তিক রঙ হারালেও বার কালো থাকবে */
        rects += '<rect x="' + (QUIET_L + start) * unit + '" y="0" width="' + run * unit + '" height="' + h + '" fill="#000000"/>';
        run = 0;
      }
    }
    var ty = barH + guardExtra + fontSize;
    var texts =
      '<text x="' + (QUIET_L - 3.5) * unit + '" y="' + ty + '" text-anchor="middle">' + c[0] + "</text>" +
      '<text x="' + (QUIET_L + 24) * unit + '" y="' + ty + '" text-anchor="middle">' + c.slice(1, 7) + "</text>" +
      '<text x="' + (QUIET_L + 71) * unit + '" y="' + ty + '" text-anchor="middle">' + c.slice(7) + "</text>";
    var wAttr = opts.widthMm ? ' width="' + Number(opts.widthMm) + 'mm" height="' + (Number(opts.widthMm) * totalH / totalW).toFixed(2) + 'mm"' : ' width="' + totalW + '" height="' + totalH + '"';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + totalW + " " + totalH + '"' + wAttr + ' role="img" aria-label="বারকোড ' + c + '">' +
      '<rect x="0" y="0" width="' + totalW + '" height="' + totalH + '" fill="#FFFFFF"/>' +
      '<g fill="#000000">' + rects + "</g>" +
      '<g font-family="monospace" font-size="' + fontSize + '" fill="#000000">' + texts + "</g></svg>";
  }

  /* ---- ছাপার বারকোড PNG (v1.0.9) ----
   * মালিকের v1.0.8 ফোন টেস্টে দেখা গেছে Android WebView-এর প্রিন্ট পথে
   * SVG-র বারগুলো আসে না (লেখা/অঙ্ক আসে, বার আসে না)। তাই ছাপার
   * ডকুমেন্টে বারকোড এখন PNG ছবি (data-URL <img>) — ছবি প্রিন্ট পথে
   * সবসময় আঁকা হয়। PNG এখানেই খাঁটি JS-এ বানানো হয় (canvas নয়,
   * Node টেস্টেও একই বাইট মেলে): 1-bit grayscale, stored deflate।
   * পর্দার পূর্বরূপে আগের SVG-ই থাকে। */
  var DIGIT_FONT = {
    "0": ["111", "101", "101", "101", "111"], "1": ["010", "110", "010", "010", "111"],
    "2": ["111", "001", "111", "100", "111"], "3": ["111", "001", "111", "001", "111"],
    "4": ["101", "101", "111", "001", "001"], "5": ["111", "100", "111", "001", "111"],
    "6": ["111", "100", "111", "101", "111"], "7": ["111", "001", "010", "010", "010"],
    "8": ["111", "101", "111", "101", "111"], "9": ["111", "101", "111", "001", "111"]
  };
  var CRC_TABLE = null;
  function crc32(bytes, start, len) {
    if (!CRC_TABLE) {
      CRC_TABLE = [];
      for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        CRC_TABLE[n] = c >>> 0;
      }
    }
    var crc = 0xFFFFFFFF;
    for (var i = start; i < start + len; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  function adler32(bytes) {
    var a = 1, b = 0;
    for (var i = 0; i < bytes.length; i++) { a = (a + bytes[i]) % 65521; b = (b + a) % 65521; }
    return ((b << 16) | a) >>> 0;
  }
  function pngChunk(type, data) {
    var out = new Uint8Array(12 + data.length);
    var dv = new DataView(out.buffer);
    dv.setUint32(0, data.length);
    for (var i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    out.set(data, 8);
    dv.setUint32(8 + data.length, crc32(out, 4, 4 + data.length));
    return out;
  }
  /* rows: প্রতি সারিতে {black: [x0,x1,...] কালো পিক্সেলের x তালিকা} নয় —
   * সরাসরি পিক্সেল ফাংশন দিয়ে 1-bit সারি বানানো হয়। */
  function encodePng1Bit(width, height, isBlack) {
    var rowBytes = Math.ceil(width / 8);
    var raw = new Uint8Array(height * (1 + rowBytes));
    for (var y = 0; y < height; y++) {
      var base = y * (1 + rowBytes);
      raw[base] = 0; /* filter: None */
      for (var x = 0; x < width; x++) {
        if (!isBlack(x, y)) raw[base + 1 + (x >> 3)] |= (0x80 >> (x & 7)); /* 1 = সাদা */
      }
    }
    /* zlib: stored ব্লক (সর্বোচ্চ 65535 বাইট করে) */
    var blocks = Math.ceil(raw.length / 65535) || 1;
    var z = new Uint8Array(2 + raw.length + blocks * 5 + 4);
    var zp = 0;
    z[zp++] = 0x78; z[zp++] = 0x01;
    var off = 0;
    for (var b = 0; b < blocks; b++) {
      var len = Math.min(65535, raw.length - off);
      z[zp++] = (b === blocks - 1) ? 1 : 0;
      z[zp++] = len & 0xFF; z[zp++] = (len >> 8) & 0xFF;
      var nlen = (~len) & 0xFFFF;
      z[zp++] = nlen & 0xFF; z[zp++] = (nlen >> 8) & 0xFF;
      z.set(raw.subarray(off, off + len), zp); zp += len; off += len;
    }
    var ad = adler32(raw);
    z[zp++] = (ad >>> 24) & 0xFF; z[zp++] = (ad >>> 16) & 0xFF; z[zp++] = (ad >>> 8) & 0xFF; z[zp++] = ad & 0xFF;
    var ihdr = new Uint8Array(13);
    var dv2 = new DataView(ihdr.buffer);
    dv2.setUint32(0, width); dv2.setUint32(4, height);
    ihdr[8] = 1; /* bit depth 1 */ ihdr[9] = 0; /* grayscale */
    var sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    var c1 = pngChunk("IHDR", ihdr), c2 = pngChunk("IDAT", z), c3 = pngChunk("IEND", new Uint8Array(0));
    var png = new Uint8Array(sig.length + c1.length + c2.length + c3.length);
    png.set(sig, 0); png.set(c1, sig.length); png.set(c2, sig.length + c1.length); png.set(c3, sig.length + c1.length + c2.length);
    return png;
  }
  var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  function bytesToBase64(bytes) {
    var out = "";
    for (var i = 0; i < bytes.length; i += 3) {
      var a = bytes[i], b = i + 1 < bytes.length ? bytes[i + 1] : 0, c = i + 2 < bytes.length ? bytes[i + 2] : 0;
      out += B64[a >> 2] + B64[((a & 3) << 4) | (b >> 4)] +
        (i + 1 < bytes.length ? B64[((b & 15) << 2) | (c >> 6)] : "=") +
        (i + 2 < bytes.length ? B64[c & 63] : "=");
    }
    return out;
  }
  /* EAN-13 PNG: বার + নিচে অঙ্ক (3×5 ফন্ট)। opts: {scale: প্রতি মডিউলে px (ডিফল্ট 4),
   * widthMm: ছাপার প্রস্থ mm}। ফেরত: {bytes, dataUrl, width, height, modulePx,
   * modules, quietL, barTop, barBottom, widthMm, heightMm} বা null। */
  function ean13Png(code, opts) {
    opts = opts || {};
    var bits = ean13Bits(code);
    if (!bits) return null;
    var c = String(code).trim();
    var mp = Math.max(2, Math.floor(opts.scale || 4));
    var modules = QUIET_L + bits.length + QUIET_R;
    var width = modules * mp;
    var barH = mp * (opts.barUnits || 22);
    var guardExtra = Math.round(barH * 0.14);
    var digitScale = mp; /* ফন্ট পিক্সেল = মডিউল px */
    var digitH = 5 * digitScale;
    var digitGap = Math.max(2, Math.round(mp * 0.8));
    var height = barH + guardExtra + digitGap + digitH + 2;
    function isGuard(idx) { return idx < 3 || (idx >= 45 && idx < 50) || idx >= 92; }
    /* অঙ্কের অবস্থান: প্রথম অঙ্ক বামে, তারপর প্রতি ৭-মডিউল ঘরে একটা করে */
    var digitBoxes = [];
    function digitBox(ch, centerX) {
      digitBoxes.push({ ch: ch, x: Math.round(centerX - (3 * digitScale) / 2), y: barH + guardExtra + digitGap });
    }
    digitBox(c[0], (QUIET_L - 3.5) * mp);
    for (var i = 1; i <= 6; i++) digitBox(c[i], (QUIET_L + 3 + (i - 1) * 7 + 3.5) * mp);
    for (var j = 7; j <= 12; j++) digitBox(c[j], (QUIET_L + 50 + (j - 7) * 7 + 3.5) * mp);
    function isBlack(x, y) {
      if (y < barH + guardExtra) {
        var m = Math.floor(x / mp) - QUIET_L;
        if (m >= 0 && m < bits.length && bits[m] === "1") {
          return y < barH || isGuard(m);
        }
        return false;
      }
      for (var d = 0; d < digitBoxes.length; d++) {
        var box = digitBoxes[d];
        var fx = Math.floor((x - box.x) / digitScale), fy = Math.floor((y - box.y) / digitScale);
        if (fx >= 0 && fx < 3 && fy >= 0 && fy < 5 && DIGIT_FONT[box.ch][fy][fx] === "1") return true;
      }
      return false;
    }
    var bytes = encodePng1Bit(width, height, isBlack);
    var widthMm = opts.widthMm ? Number(opts.widthMm) : null;
    return {
      bytes: bytes,
      dataUrl: "data:image/png;base64," + bytesToBase64(bytes),
      width: width, height: height, modulePx: mp, modules: modules, quietL: QUIET_L,
      barTop: 0, barBottom: barH, guardBottom: barH + guardExtra,
      widthMm: widthMm, heightMm: widthMm ? +(widthMm * height / width).toFixed(2) : null
    };
  }
  /* ছাপার জন্য <img> ট্যাগ: mm মাপ স্পষ্ট, pixelated যাতে বার ধারালো থাকে */
  function ean13PngImg(code, opts) {
    opts = opts || {};
    var p = ean13Png(code, opts);
    if (!p) return "";
    var c = String(code).trim();
    /* v1.0.9: mm মাপ style-এ (HTML width অ্যাট্রিবিউটে "46mm" দিলে ব্রাউজার
     * 46px ধরে — বারকোড ছোট হয়ে যায়; রেন্ডার যাচাইয়ে ধরা পড়েছে)। */
    var dims = p.widthMm
      ? ' width="' + p.width + '" height="' + p.height + '" style="width:' + p.widthMm + 'mm;height:' + p.heightMm + 'mm;image-rendering:pixelated"'
      : ' width="' + p.width + '" height="' + p.height + '" style="image-rendering:pixelated"';
    return '<img class="bc-img" src="' + p.dataUrl + '"' + dims + ' alt="বারকোড ' + c + '">';
  }

  /* ---- লেবেলের মাপ ও সাজানো (v1.0.8) ----
   * লেবেল প্রিন্টারে প্রতিটা লেবেল নিজের মাপের পেজ; A4-তে সারি সাজিয়ে
   * কেটে লাগানো। A4: 210×297mm, চারদিকে 10mm মার্জিন, লেবেলের মাঝে 2mm ফাঁক। */
  var LABEL_SIZES = {
    "40x30": { w: 40, h: 30 },
    "50x30": { w: 50, h: 30 },
    "38x25": { w: 38, h: 25 }
  };
  function labelSizeOf(key) {
    var k = String(key || "50x30");
    return LABEL_SIZES[k] ? { key: k, w: LABEL_SIZES[k].w, h: LABEL_SIZES[k].h } : { key: "50x30", w: 50, h: 30 };
  }
  function mmToMils(mm) { return Math.round(Number(mm) * 1000 / 25.4); }
  /* Android PrintAttributes-এর জন্য কাগজের মাপ (mils = 1/1000 inch) */
  function labelMedia(key) {
    var s = labelSizeOf(key);
    return { key: s.key, widthMm: s.w, heightMm: s.h, widthMils: mmToMils(s.w), heightMils: mmToMils(s.h), name: "Label " + s.w + "x" + s.h + "mm" };
  }
  function a4LabelLayout(key) {
    var s = labelSizeOf(key);
    var pageW = 210, pageH = 297, margin = 10, gap = 2;
    var usableW = pageW - margin * 2, usableH = pageH - margin * 2;
    var cols = Math.max(1, Math.floor((usableW + gap) / (s.w + gap)));
    var rows = Math.max(1, Math.floor((usableH + gap) / (s.h + gap)));
    return { key: s.key, w: s.w, h: s.h, pageW: pageW, pageH: pageH, margin: margin, gap: gap, usableW: usableW, usableH: usableH, cols: cols, rows: rows, perPage: cols * rows };
  }
  function labelPageCount(count, key, mode) {
    var n = Math.max(0, Math.floor(Number(count) || 0));
    if (!n) return 0;
    if (mode === "a4") return Math.ceil(n / a4LabelLayout(key).perPage);
    return n; /* লেবেল প্রিন্টার: প্রতি পেজে ১টা */
  }

  /* ছাপানোর লেবেল: নাম + দাম + বারকোড (কমপ্যাক্ট)।
   * opts.size: "40x30"|"50x30"|"38x25" — বারকোড লেবেলের প্রস্থ অনুযায়ী বড় হয়। */
  function labelHTML(product, opts) {
    opts = opts || {};
    var p = product || {};
    var code = String(p.barcode || "").trim();
    var esc = opts.esc || function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]; }); };
    var price = opts.priceText != null ? opts.priceText : (p.sp ? "৳" + p.sp : "");
    var shop = opts.shopName || "";
    var s = labelSizeOf(opts.size);
    var bcW = Math.max(20, s.w - 4); /* দুই পাশে 2mm করে জায়গা */
    /* v1.0.9: ছাপার শিটে (opts.png) বারকোড PNG ছবি — Android প্রিন্ট পথে
     * SVG-র বার আসে না বলে; পর্দার পূর্বরূপে SVG-ই থাকে। */
    /* v1.0.35: লেবেলে বারকোডের নিচে CH কোড (মালিকের বাছাই খ)।
     * জায়গা করতে বারের উচ্চতা 22→17 মডিউল-একক; বারের প্রস্থ
     * (মডিউল) হুবহু আগের মতো — স্ক্যানের মূল শর্ত অক্ষত। */
    var chCode = String(p.code || opts.code || "").trim().toUpperCase();
    var bcOpts = { widthMm: bcW, barUnits: chCode ? 17 : 22 };
    var bc = opts.png ? ean13PngImg(code, bcOpts) : ean13Svg(code, bcOpts);
    /* v1.0.10: ছাপার শিটে চেক অঙ্ক ভুল কোডের বার আঁকা হবে না — স্ক্যানার
     * ওই বার পড়বে না; তার বদলে নিচের সতর্ক লাইন আসবে। (অটো কোড
     * ছাপার আগেই মেরামত হয়; এটা ভুল প্যাকেট কোডের জন্য।) */
    if (opts.png && code && !ean13Valid(code)) bc = "";
    return '<div class="bc-label">' +
      (shop ? '<div class="bc-shop">' + esc(shop) + "</div>" : "") +
      '<div class="bc-name">' + esc(p.n || "") + "</div>" +
      (price ? '<div class="bc-price">' + esc(price) + "</div>" : "") +
      /* v1.0.10: বার তৈরি না হলে (অবৈধ কোড) লেবেলে স্পষ্ট সতর্ক লাইন —
       * বার ছাড়া লেবেল কখনো নীরবে ছাপা হবে না। */
      (code ? (bc || '<div class="bc-code">' + esc(code) + '</div><div class="bc-warn">⚠ বারকোড ঠিক নয় — বার ছাপা হয়নি</div>') : '<div class="bc-code">' + esc(code) + "</div>") +
      (chCode ? '<div class="bc-chcode">' + esc(chCode) + "</div>" : "") +
      "</div>";
  }

  /* লেবেলের শিট: mode "printer" = প্রতি পেজে একটা লেবেল (লেবেল প্রিন্টার);
   * mode "a4" = A4 পেজে সারি সাজানো (কাটার দাগসহ), পেজ ভাগ করা।
   * items: [{n, barcode, sp, priceText?, shopName?}] */
  function labelSheetHTML(items, opts) {
    opts = opts || {};
    var s = labelSizeOf(opts.size);
    var mode = opts.mode === "a4" ? "a4" : "printer";
    var list = (items || []).filter(function (x) { return x && String(x.barcode || "").trim(); });
    var labels = list.map(function (p) { return labelHTML(p, { esc: opts.esc, shopName: p.shopName || opts.shopName || "", priceText: p.priceText, size: s.key, png: true, code: p.code || "" }); });
    if (mode === "printer") {
      return '<div class="lbl-wrap lbl-' + s.key + ' lbl-mode-printer">' +
        labels.map(function (h) { return '<div class="lbl-page">' + h + "</div>"; }).join("") + "</div>";
    }
    var lay = a4LabelLayout(s.key);
    /* v1.0.9: A4 পেজ টেবিল-ভিত্তিক সাজানো — Android WebView-এর প্রিন্ট পথে
     * flex-wrap গ্রিডে শুধু একটা লেবেল দেখাচ্ছিল (মালিকের রিপোর্ট);
     * টেবিল প্রিন্টে নির্ভরযোগ্যভাবে পুরো গ্রিড আঁকে। */
    var pages = [];
    for (var i = 0; i < labels.length; i += lay.perPage) {
      var chunk = labels.slice(i, i + lay.perPage);
      var rowsHtml = "";
      for (var r = 0; r < chunk.length; r += lay.cols) {
        rowsHtml += "<tr>" + chunk.slice(r, r + lay.cols).map(function (h) { return '<td class="lbl-cell">' + h + "</td>"; }).join("") + "</tr>";
      }
      pages.push('<div class="lbl-a4page"><table class="lbl-a4table">' + rowsHtml + "</table></div>");
    }
    if (!pages.length) pages.push('<div class="lbl-a4page"></div>');
    return '<div class="lbl-wrap lbl-' + s.key + ' lbl-mode-a4">' + pages.join("") + "</div>";
  }

  /* ---- স্ক্যান যাচাই (v1.0.7): ভুল পড়া আটকানো ----
   * BC.scanAccept(state, code, format) — pure ফাংশন; state আগের ফলাফলের
   * state (প্রথমে {} বা null)। নিয়ম:
   *  - ১৩ অঙ্কের কোড হলে EAN-13 চেক অঙ্ক মিলতেই হবে; না মিললে বাতিল
   *    ({accept:false, reason:"bad-check"}, state রিসেট)।
   *  - একই কোড পরপর ২ বার পড়লে তবেই গ্রহণ ({accept:true}); প্রথমবার
   *    {accept:false, reason:"confirm", hint:"আবার ধরুন"}।
   *  - ১৩ অঙ্ক নয় এমন কোডে চেক অঙ্ক নেই, কিন্তু ২ বার পড়ার নিয়ম একই।
   *  - গ্রহণের পর পরের পণ্যের জন্য নতুন state ({}) থেকে শুরু করুন।
   * ফেরত: {accept, code (স্বাভাবিকীকৃত), reason?, hint?, state} */
  function ean13CheckDigit(code12) {
    var s = String(code12 || "");
    if (!/^\d{12}$/.test(s)) return "";
    var sum = 0;
    for (var i = 0; i < 12; i++) sum += (+s[i]) * (i % 2 === 0 ? 1 : 3);
    return String((10 - (sum % 10)) % 10);
  }
  function ean13Valid(code) {
    var c = String(code || "").trim();
    return /^\d{13}$/.test(c) && ean13CheckDigit(c.slice(0, 12)) === c[12];
  }
  function normalizeCode(code) {
    return String(code == null ? "" : code)
      .replace(/[০-৯]/g, function (ch) { return "০১২৩৪৫৬৭৮৯".indexOf(ch); })
      .replace(/[\s-]/g, "");
  }
  function scanAccept(state, code, format) {
    state = state || {};
    var c = normalizeCode(code);
    if (!c) return { accept: false, reason: "empty", code: "", hint: "বারকোড ফ্রেমের ভেতরে সোজা ধরুন", state: { last: "", count: 0 } };
    if (/^\d{13}$/.test(c) && !ean13Valid(c)) {
      return { accept: false, reason: "bad-check", code: c, hint: "ভুল পড়া হয়েছে — আবার ধরুন", state: { last: "", count: 0 } };
    }
    if (state.last === c && (state.count || 0) >= 1) {
      return { accept: true, code: c, state: { last: c, count: (state.count || 0) + 1 } };
    }
    return { accept: false, reason: "confirm", code: c, hint: "আবার ধরুন", state: { last: c, count: 1 } };
  }

  return { ean13Bits: ean13Bits, ean13Svg: ean13Svg, ean13Png: ean13Png, ean13PngImg: ean13PngImg, labelHTML: labelHTML, labelSheetHTML: labelSheetHTML, ean13CheckDigit: ean13CheckDigit, ean13Valid: ean13Valid, normalizeCode: normalizeCode, scanAccept: scanAccept, LABEL_SIZES: LABEL_SIZES, labelSizeOf: labelSizeOf, mmToMils: mmToMils, labelMedia: labelMedia, a4LabelLayout: a4LabelLayout, labelPageCount: labelPageCount };
});
