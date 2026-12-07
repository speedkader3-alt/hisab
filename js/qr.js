/* ============================================================================
 * Confidence Hisab — QR কোড তৈরি (qr.js)
 * ----------------------------------------------------------------------------
 * বাইরের সার্ভিস/লাইব্রেরি ছাড়া স্থানীয়ভাবে QR কোড বানানো হয় (byte মোড,
 * ত্রুটি-সংশোধন স্তর M, সংস্করণ 1–10)। পেমেন্ট QR স্ক্রিনে bKash/Nagad
 * নম্বরের QR দেখাতে ব্যবহৃত হয়। ব্রাউজারে গ্লোবাল `QR`, Node-এ CommonJS।
 * ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) module.exports = factory();
  else root.QR = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* সংস্করণ 1–10, ECC স্তর M-এর টেবিল */
  var TOTAL_CW = [0, 26, 44, 70, 100, 134, 172, 196, 242, 292, 346];
  var ECC_PER_BLOCK = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
  var NUM_BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  var ALIGN_POS = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
  var MAX_VERSION = 10;

  /* ---- GF(256) ---- */
  var GF_EXP = new Array(512), GF_LOG = new Array(256);
  (function () {
    var x = 1;
    for (var i = 0; i < 255; i++) { GF_EXP[i] = x; GF_LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
    for (var j = 255; j < 512; j++) GF_EXP[j] = GF_EXP[j - 255];
  })();
  function gfMul(a, b) { return (a === 0 || b === 0) ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]]; }

  function rsDivisor(deg) {
    var result = new Array(deg).fill(0);
    result[deg - 1] = 1;
    var root = 1;
    for (var i = 0; i < deg; i++) {
      for (var j = 0; j < result.length; j++) {
        result[j] = gfMul(result[j], root);
        if (j + 1 < result.length) result[j] ^= result[j + 1];
      }
      root = gfMul(root, 0x02);
    }
    return result;
  }
  function rsRemainder(data, divisor) {
    var result = new Array(divisor.length).fill(0);
    data.forEach(function (b) {
      var factor = b ^ result.shift();
      result.push(0);
      divisor.forEach(function (coef, i) { result[i] ^= gfMul(coef, factor); });
    });
    return result;
  }

  function utf8Bytes(str) {
    var out = [];
    var enc = unescape(encodeURIComponent(String(str)));
    for (var i = 0; i < enc.length; i++) out.push(enc.charCodeAt(i));
    return out;
  }

  function dataCapacityBits(version) {
    var dataCw = TOTAL_CW[version] - ECC_PER_BLOCK[version] * NUM_BLOCKS[version];
    return dataCw * 8;
  }
  function encodeDataCodewords(bytes, version) {
    var capBits = dataCapacityBits(version);
    var bits = [];
    function push(val, len) { for (var i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
    push(0x4, 4); /* byte মোড */
    push(bytes.length, version <= 9 ? 8 : 16);
    bytes.forEach(function (b) { push(b, 8); });
    if (bits.length > capBits) return null;
    /* টার্মিনেটর + বাইট-সীমানা + প্যাড */
    var term = Math.min(4, capBits - bits.length);
    for (var i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    var pads = [0xec, 0x11], pi = 0;
    while (bits.length < capBits) { push(pads[pi % 2], 8); pi++; }
    var cw = [];
    for (var j = 0; j < bits.length; j += 8) {
      var v = 0;
      for (var k = 0; k < 8; k++) v = (v << 1) | bits[j + k];
      cw.push(v);
    }
    return cw;
  }
  function addEccAndInterleave(dataCw, version) {
    var numBlocks = NUM_BLOCKS[version], eccLen = ECC_PER_BLOCK[version];
    var total = TOTAL_CW[version];
    var shortBlockLen = Math.floor(total / numBlocks);
    var numLong = total % numBlocks;
    var numShort = numBlocks - numLong;
    var divisor = rsDivisor(eccLen);
    var blocks = [], k = 0;
    for (var i = 0; i < numBlocks; i++) {
      var datLen = shortBlockLen - eccLen + (i >= numShort ? 1 : 0);
      var dat = dataCw.slice(k, k + datLen); k += datLen;
      blocks.push({ dat: dat, ecc: rsRemainder(dat, divisor) });
    }
    /* ইন্টারলিভ: আগে সব ব্লকের ডাটা (ছোট ব্লকে শেষ ঘর নেই), তারপর ECC */
    var result = [];
    var maxDat = Math.max.apply(null, blocks.map(function (b) { return b.dat.length; }));
    for (var j = 0; j < maxDat; j++) {
      blocks.forEach(function (b) { if (j < b.dat.length) result.push(b.dat[j]); });
    }
    for (var e = 0; e < eccLen; e++) {
      blocks.forEach(function (b) { result.push(b.ecc[e]); });
    }
    return result;
  }

  /* ---- ম্যাট্রিক্স ---- */
  function makeMatrix(version) {
    var size = version * 4 + 17;
    var modules = [], isFunc = [];
    for (var y = 0; y < size; y++) { modules.push(new Array(size).fill(false)); isFunc.push(new Array(size).fill(false)); }
    return { size: size, modules: modules, isFunc: isFunc };
  }
  function setFunc(m, x, y, dark) {
    if (x < 0 || x >= m.size || y < 0 || y >= m.size) return;
    m.modules[y][x] = !!dark; m.isFunc[y][x] = true;
  }
  function drawFunctionPatterns(m, version) {
    var size = m.size;
    /* টাইমিং */
    for (var i = 0; i < size; i++) {
      setFunc(m, 6, i, i % 2 === 0);
      setFunc(m, i, 6, i % 2 === 0);
    }
    /* ফাইন্ডার প্যাটার্ন */
    function finder(x, y) {
      for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
        var dist = Math.max(Math.abs(dx), Math.abs(dy));
        setFunc(m, x + dx, y + dy, dist !== 2 && dist !== 4);
      }
    }
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    /* অ্যালাইনমেন্ট */
    var pos = ALIGN_POS[version];
    pos.forEach(function (y) {
      pos.forEach(function (x) {
        var corner = (x === pos[0] && y === pos[0]) || (x === pos[0] && y === pos[pos.length - 1]) || (x === pos[pos.length - 1] && y === pos[0]);
        if (corner) return;
        for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) {
          setFunc(m, x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      });
    });
    /* ফরম্যাট তথ্যের জায়গা (পরে বসে) + ডার্ক মডিউল */
    drawFormatBits(m, 0);
    /* সংস্করণ তথ্য (v>=7) */
    if (version >= 7) {
      var rem = version;
      for (var i2 = 0; i2 < 12; i2++) rem = (rem << 1) ^ (((rem >>> 11) & 1) * 0x1f25);
      var bits = (version << 12) | rem;
      for (var j = 0; j < 18; j++) {
        var bit = ((bits >>> j) & 1) === 1;
        setFunc(m, Math.floor(j / 3), size - 11 + (j % 3), bit);
        setFunc(m, size - 11 + (j % 3), Math.floor(j / 3), bit);
      }
    }
  }
  function drawFormatBits(m, mask) {
    var size = m.size;
    var data = mask; /* ECC M-এর ফরম্যাট বিট 00 → (00<<3)|mask */
    var rem = data;
    for (var i = 0; i < 10; i++) rem = (rem << 1) ^ (((rem >>> 9) & 1) * 0x537);
    var bits = ((data << 10) | rem) ^ 0x5412;
    function bit(j) { return ((bits >>> j) & 1) === 1; }
    for (var i2 = 0; i2 <= 5; i2++) setFunc(m, 8, i2, bit(i2));
    setFunc(m, 8, 7, bit(6));
    setFunc(m, 8, 8, bit(7));
    setFunc(m, 7, 8, bit(8));
    for (var i3 = 9; i3 < 15; i3++) setFunc(m, 14 - i3, 8, bit(i3));
    for (var i4 = 0; i4 < 8; i4++) setFunc(m, size - 1 - i4, 8, bit(i4));
    for (var i5 = 8; i5 < 15; i5++) setFunc(m, 8, size - 15 + i5, bit(i5));
    setFunc(m, 8, size - 8, true);
  }
  function placeData(m, codewords) {
    var size = m.size, i = 0;
    var totalBits = codewords.length * 8;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) {
        for (var j = 0; j < 2; j++) {
          var x = right - j;
          var upward = ((right + 1) & 2) === 0;
          var y = upward ? size - 1 - vert : vert;
          if (!m.isFunc[y][x]) {
            var dark = false;
            if (i < totalBits) dark = ((codewords[i >>> 3] >>> (7 - (i & 7))) & 1) === 1;
            m.modules[y][x] = dark;
            i++;
          }
        }
      }
    }
  }
  function applyMask(m, mask) {
    for (var y = 0; y < m.size; y++) for (var x = 0; x < m.size; x++) {
      if (m.isFunc[y][x]) continue;
      var invert = false;
      switch (mask) {
        case 0: invert = (x + y) % 2 === 0; break;
        case 1: invert = y % 2 === 0; break;
        case 2: invert = x % 3 === 0; break;
        case 3: invert = (x + y) % 3 === 0; break;
        case 4: invert = (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0; break;
        case 5: invert = ((x * y) % 2 + (x * y) % 3) === 0; break;
        case 6: invert = (((x * y) % 2 + (x * y) % 3) % 2) === 0; break;
        case 7: invert = (((x + y) % 2 + (x * y) % 3) % 2) === 0; break;
      }
      if (invert) m.modules[y][x] = !m.modules[y][x];
    }
  }
  function penaltyScore(m) {
    var size = m.size, score = 0, x, y;
    /* নিয়ম 1: একই রঙের ধারাবাহিক সারি/কলাম */
    for (y = 0; y < size; y++) {
      var run = 1, color = m.modules[y][0];
      for (x = 1; x < size; x++) {
        if (m.modules[y][x] === color) { run++; if (run === 5) score += 3; else if (run > 5) score += 1; }
        else { color = m.modules[y][x]; run = 1; }
      }
    }
    for (x = 0; x < size; x++) {
      var run2 = 1, color2 = m.modules[0][x];
      for (y = 1; y < size; y++) {
        if (m.modules[y][x] === color2) { run2++; if (run2 === 5) score += 3; else if (run2 > 5) score += 1; }
        else { color2 = m.modules[y][x]; run2 = 1; }
      }
    }
    /* নিয়ম 2: 2×2 ব্লক */
    for (y = 0; y < size - 1; y++) for (x = 0; x < size - 1; x++) {
      var c = m.modules[y][x];
      if (c === m.modules[y][x + 1] && c === m.modules[y + 1][x] && c === m.modules[y + 1][x + 1]) score += 3;
    }
    /* নিয়ম 3: ফাইন্ডার-সদৃশ প্যাটার্ন */
    for (y = 0; y < size; y++) for (x = 0; x < size; x++) {
      if (x + 6 < size && m.modules[y][x] && !m.modules[y][x + 1] && m.modules[y][x + 2] && m.modules[y][x + 3] && m.modules[y][x + 4] && !m.modules[y][x + 5] && m.modules[y][x + 6]) {
        if ((x >= 4 && !m.modules[y][x - 1] && !m.modules[y][x - 2] && !m.modules[y][x - 3] && !m.modules[y][x - 4]) ||
            (x + 10 < size && !m.modules[y][x + 7] && !m.modules[y][x + 8] && !m.modules[y][x + 9] && !m.modules[y][x + 10])) score += 40;
      }
      if (y + 6 < size && m.modules[y][x] && !m.modules[y + 1][x] && m.modules[y + 2][x] && m.modules[y + 3][x] && m.modules[y + 4][x] && !m.modules[y + 5][x] && m.modules[y + 6][x]) {
        if ((y >= 4 && !m.modules[y - 1][x] && !m.modules[y - 2][x] && !m.modules[y - 3][x] && !m.modules[y - 4][x]) ||
            (y + 10 < size && !m.modules[y + 7][x] && !m.modules[y + 8][x] && !m.modules[y + 9][x] && !m.modules[y + 10][x])) score += 40;
      }
    }
    /* নিয়ম 4: কালো মডিউলের অনুপাত */
    var dark = 0;
    m.modules.forEach(function (row) { row.forEach(function (v) { if (v) dark++; }); });
    var total = size * size;
    var k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
    score += Math.max(0, k) * 10;
    return score;
  }
  function cloneMatrix(m) {
    return { size: m.size, modules: m.modules.map(function (r) { return r.slice(); }), isFunc: m.isFunc };
  }

  function encode(text) {
    var bytes = utf8Bytes(text);
    if (!bytes.length) return null;
    for (var version = 1; version <= MAX_VERSION; version++) {
      var dataCw = encodeDataCodewords(bytes, version);
      if (!dataCw) continue;
      var allCw = addEccAndInterleave(dataCw, version);
      var best = null, bestScore = Infinity, bestMask = 0;
      for (var mask = 0; mask < 8; mask++) {
        var m = makeMatrix(version);
        drawFunctionPatterns(m, version);
        placeData(m, allCw);
        applyMask(m, mask);
        drawFormatBits(m, mask);
        var sc = penaltyScore(m);
        if (sc < bestScore) { bestScore = sc; best = m; bestMask = mask; }
      }
      return { version: version, size: best.size, mask: bestMask, modules: best.modules };
    }
    return null; /* খুব লম্বা লেখা */
  }

  function draw(canvas, text, opts) {
    opts = opts || {};
    var qr = encode(text);
    if (!qr) return false;
    var border = opts.border != null ? opts.border : 4;
    var scale = opts.scale || 8;
    var dim = (qr.size + border * 2) * scale;
    canvas.width = dim; canvas.height = dim;
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = opts.light || "#FFFFFF";
    ctx.fillRect(0, 0, dim, dim);
    ctx.fillStyle = opts.dark || "#0B2A5B";
    for (var y = 0; y < qr.size; y++) for (var x = 0; x < qr.size; x++) {
      if (qr.modules[y][x]) ctx.fillRect((x + border) * scale, (y + border) * scale, scale, scale);
    }
    return true;
  }

  return { encode: encode, draw: draw, _internals: { rsDivisor: rsDivisor, rsRemainder: rsRemainder, TOTAL_CW: TOTAL_CW, ECC_PER_BLOCK: ECC_PER_BLOCK, NUM_BLOCKS: NUM_BLOCKS, makeMatrix: makeMatrix, drawFunctionPatterns: drawFunctionPatterns, encodeDataCodewords: encodeDataCodewords, addEccAndInterleave: addEccAndInterleave, utf8Bytes: utf8Bytes } };
});
