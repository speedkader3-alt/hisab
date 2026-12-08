/* ============================================================================
 * Confidence Hisab — Excel ফাইল তৈরি (xlsx.js)
 * ----------------------------------------------------------------------------
 * আসল .xlsx ফাইল স্থানীয়ভাবে বানানো হয় (ZIP "stored" পদ্ধতি + XML) —
 * বাইরের লাইব্রেরি/সার্ভিস নয়। বাংলা লেখা UTF-8-তে ঠিক থাকে, সংখ্যা
 * সংখ্যা হিসেবেই যায় (Excel-এ যোগ-বিয়োগ করা যায়)।
 * ব্রাউজারে গ্লোবাল `XLSXW`, Node-এ CommonJS।
 * ব্যবহার: XLSXW.makeXlsx([{ name, rows: [[cell,...]], widths: [n,...] }])
 *   cell: সংখ্যা → numeric; {v, bold:true} → মোটা; বাকি সব → লেখা।
 * ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) module.exports = factory();
  else root.XLSXW = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* ---- CRC32 ---- */
  var CRC_TABLE = null;
  function crc32(bytes) {
    if (!CRC_TABLE) {
      CRC_TABLE = [];
      for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        CRC_TABLE[n] = c >>> 0;
      }
    }
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function enc(str) { return new TextEncoder().encode(str); }

  /* ZIP (stored, কোনো compression নয় — Excel সব পাঠকেই পড়ে) */
  function zipStore(files) {
    var chunks = [], central = [], offset = 0;
    function u16(v) { return [v & 0xFF, (v >>> 8) & 0xFF]; }
    function u32(v) { return [v & 0xFF, (v >>> 8) & 0xFF, (v >>> 16) & 0xFF, (v >>> 24) & 0xFF]; }
    files.forEach(function (f) {
      var nameB = enc(f.name), data = f.data, crc = crc32(data);
      var local = [].concat(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21),
        u32(crc), u32(data.length), u32(data.length), u16(nameB.length), u16(0));
      chunks.push(new Uint8Array(local), nameB, data);
      var cen = [].concat(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21),
        u32(crc), u32(data.length), u32(data.length), u16(nameB.length), u16(0), u16(0), u16(0), u16(0),
        u32(0), u32(offset));
      central.push(new Uint8Array(cen), nameB);
      offset += local.length + nameB.length + data.length;
    });
    var centralSize = central.reduce(function (a, c) { return a + c.length; }, 0);
    var end = new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length),
      u32(centralSize), u32(offset), u16(0)));
    var all = chunks.concat(central, [end]);
    var total = all.reduce(function (a, c) { return a + c.length; }, 0);
    var out = new Uint8Array(total), pos = 0;
    all.forEach(function (c) { out.set(c, pos); pos += c.length; });
    return out;
  }

  function xmlEsc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&apos;");
  }
  function colName(i) {
    var s = "";
    i = i + 1;
    while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); }
    return s;
  }
  function sheetXml(sheet) {
    var rows = sheet.rows || [];
    var cols = "";
    if (sheet.widths && sheet.widths.length) {
      cols = "<cols>" + sheet.widths.map(function (w, i) {
        return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>';
      }).join("") + "</cols>";
    }
    var body = rows.map(function (row, r) {
      var cells = (row || []).map(function (cell, ci) {
        var ref = colName(ci) + (r + 1);
        var v = cell, bold = false;
        if (cell && typeof cell === "object") { v = cell.v; bold = !!cell.bold; }
        var style = bold ? ' s="1"' : "";
        if (v == null || v === "") return "";
        if (typeof v === "number" && isFinite(v)) return '<c r="' + ref + '"' + style + "><v>" + v + "</v></c>";
        return '<c r="' + ref + '" t="inlineStr"' + style + "><is><t xml:space=\"preserve\">" + xmlEsc(v) + "</t></is></c>";
      }).join("");
      return '<row r="' + (r + 1) + '">' + cells + "</row>";
    }).join("");
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' + cols +
      "<sheetData>" + body + "</sheetData></worksheet>";
  }

  function makeXlsx(sheets) {
    sheets = (sheets && sheets.length) ? sheets : [{ name: "Sheet1", rows: [] }];
    var files = [];
    var ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      sheets.map(function (_, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join("") +
      "</Types>";
    files.push({ name: "[Content_Types].xml", data: enc(ct) });
    files.push({ name: "_rels/.rels", data: enc('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>') });
    var wbSheets = sheets.map(function (sh, i) {
      var name = String(sh.name || ("Sheet" + (i + 1))).replace(/[\[\]:*?\/\\]/g, " ").slice(0, 31) || ("Sheet" + (i + 1));
      return '<sheet name="' + xmlEsc(name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>';
    }).join("");
    files.push({ name: "xl/workbook.xml", data: enc('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + wbSheets + "</sheets></workbook>") });
    var wbRels = sheets.map(function (_, i) {
      return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>';
    }).join("") + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>';
    files.push({ name: "xl/_rels/workbook.xml.rels", data: enc('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + wbRels + "</Relationships>") });
    files.push({ name: "xl/styles.xml", data: enc('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellXfs count="2"><xf fontId="0" fillId="0" borderId="0"/><xf fontId="1" fillId="0" borderId="0" applyFont="1"/></cellXfs></styleSheet>') });
    sheets.forEach(function (sh, i) {
      files.push({ name: "xl/worksheets/sheet" + (i + 1) + ".xml", data: enc(sheetXml(sh)) });
    });
    var bytes = zipStore(files);
    if (typeof Blob !== "undefined") return new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    return bytes;
  }

  return { makeXlsx: makeXlsx, crc32: crc32, zipStore: zipStore };
});
