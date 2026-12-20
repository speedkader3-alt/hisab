/* ব্যবসার হিসাব — মূল স্ক্রিনসমূহ (screens-core.js) */
(function (root) {
  "use strict";
  var H = root.H, S = root.S, N = root.Native || {}, U = root.UI;
  if (!U) return;
  var t = U.t, esc = U.esc, fmt = U.fmt, money = U.money, num = U.num, D = U.D;
  var $ = U.$, $all = U.$all, val = U.val, numVal = U.numVal;
  var can = U.can, flag = U.flag, feat = U.feat, isOwner = U.isOwner;
  var go = U.go, screen = U.screen, toast = U.toast, showResult = U.showResult;
  var tableHTML = U.tableHTML, kv = U.kv;

  function delBtn(kind, id, label, after) {
    return '<button type="button" class="btn danger sm" data-del="' + kind + ":" + id + '">🗑 ' + (label || t("del")) + "</button>";
  }
  function bindDeletes(el, after) {
    $all("[data-del]", el).forEach(function (b) {
      b.onclick = function (e) {
        e.stopPropagation();
        var parts = b.getAttribute("data-del").split(":");
        U.confirmDlg(t("confirmDelete")).then(function (ok) {
          if (!ok) return;
          S.del(parts[0], parts[1]).then(function (res) {
            if (res && res.ok === false && res.error) { toast(res.error, true); return; }
            toast("মুছে ফেলা হয়েছে");
            if (after) after(); else U.rerender();
          }).catch(function (err) { toast(String(err && err.message || err), true); });
        });
      };
    });
  }

  /* ================= v1.0.7 সাধারণ হেল্পার ================= */
  var PAGE_SIZE = 50;
  /* স্টকের অবস্থা: "out" (স্টক নেই) / "low" (কম স্টক) / "ok" — ইঞ্জিনের
   * H.stockState থাকলে সেটাই; না থাকলে একই নিয়মে স্থানীয় হিসাব। */
  function stockStateOf(stock, lowAt) {
    if (H.stockState) return H.stockState(stock, lowAt);
    var s = num(stock), m = num(lowAt);
    if (s <= 0) return "out";
    if (m > 0 && s <= m) return "low";
    return "ok";
  }
  function stockBadgeHTML(stock, lowAt) {
    if (U.stockBadgeHTML) {
      var b = U.stockBadgeHTML(stock, lowAt);
      return b ? " " + b : "";
    }
    var st = stockStateOf(stock, lowAt);
    if (st === "out") return ' <span class="badge bad">স্টক নেই</span>';
    if (st === "low") return ' <span class="badge warn">' + t("lowStock") + "</span>";
    return "";
  }
  /* প্রতি-পেজ তারিখ পরিসর (app.js-এর U.getRange); পুরনো ভাগ-করা
   * App.range আর ব্যবহার হয় না। */
  function getRange(key) {
    if (U.getRange) return U.getRange(key) || { from: "", to: "" };
    return U.App.range || { from: "", to: "" };
  }
  function rangeActive(r) { return !!(r && (r.from || r.to)); }
  function rangeSubText(key) {
    if (U.rangeSub) return U.rangeSub(key);
    var r = getRange(key);
    return "সময়কাল: " + (r.from || "শুরু") + " → " + (r.to || "আজ");
  }
  /* ভবিষ্যৎ তারিখে নিশ্চিতকরণ (অডিট চ) */
  function confirmFuture(d) {
    if (!d || d <= U.today()) return Promise.resolve(true);
    return U.confirmDlg("তারিখ ভবিষ্যতের — ঠিক আছে?");
  }
  /* দামের সুরক্ষা (অডিট ১০): ঋণাত্মক একক দাম বন্ধ; দাম ০ হলে নিশ্চিতকরণ।
   * বিক্রয়ে কেনা-দামের-নিচে সতর্কতা ইতিমধ্যে থাকলে দ্বিগুণ নিশ্চিতকরণ নয়। */
  function priceGuard(items, saleLike) {
    var neg = (items || []).some(function (x) { return num(x.q) > 0 && num(x.u) < 0; });
    if (neg) { toast("একক দাম ঋণাত্মক হতে পারে না — দাম ঠিক করুন", true); return Promise.resolve(false); }
    var zero = (items || []).some(function (x) { return num(x.q) > 0 && num(x.u) === 0; });
    if (!zero) return Promise.resolve(true);
    if (saleLike && feat("belowCostWarn") && H.belowCostWarnings) {
      var warns = [];
      try { warns = H.belowCostWarnings(D(), { items: items }) || []; } catch (e) { warns = []; }
      if (warns.length) return Promise.resolve(true);
    }
    return U.confirmDlg("দাম ০ টাকা — নিশ্চিত?");
  }
  function is880(code) { return /^880\d{10}$/.test(String(code || "")); }
  function count880() {
    return (D().k || []).filter(function (p) { return is880(p.barcode); }).length;
  }
  function phoneKey(ph) {
    var dg = String(ph || "").replace(/\D/g, "");
    return dg.length > 11 ? dg.slice(-11) : dg;
  }

  /* ================= পণ্য ================= */
  screen("products", "products", function (el, params) {
    var canW = can("stock", 2);
    el.innerHTML =
      '<div class="fab-row">' + (canW ? '<button class="btn" id="prNew" type="button">＋ নতুন পণ্য</button>' : "") +
      (feat("barcode") ? '<button class="btn ghost" id="prScan" type="button">▦ ' + t("barcode") + "</button>" : "") +
      (canW ? '<button class="btn ghost" id="prImport" type="button">⬆ Excel/CSV</button>' : "") +
      /* v1.0.29 (গ১): ক্যাটাগরি/ব্র্যান্ড মাস্টার তালিকা */
      '<button class="btn ghost" id="prCatBrand" type="button">✎ ক্যাটাগরি/ব্র্যান্ড</button>' + "</div>" +
      /* v1.0.9: সব পণ্যের কোড একসাথে ছাপার বোতাম — তালিকার উপরেই বড় করে,
       * স্ক্রল না করেই চোখে পড়ে (মালিকের অনুরোধ)। */
      (feat("barcode") ? '<button class="btn accent block" id="prLabels" type="button" style="margin:8px 0;font-size:16px;padding:12px">🏷 সব প্রোডাক্টের কোড একসাথে ছাপুন</button>' : "") +
      /* v1.0.12: "সব কোড সিরিয়ালে সাজান" বোতাম সরানো হয়েছে (মালিকের নির্দেশ) — নতুন পণ্যের কোড এমনিতেই সিরিয়ালে বসে। */
      '<div id="prBanner"></div>' +
      '<label>পণ্য খুঁজুন (নাম / কোড CH0001 / বারকোড)<input id="prQ" type="search" value="' + esc(params.q || "") + '"></label>' +
      /* v1.0.27: ফিল্টার (অবস্থা params-এ থাকে — Back-এ ফিরে আসে) */
      '<div class="row"><label>স্টক অবস্থা<select id="prFSt">' +
      [["", "সব"], ["ok", "স্টকে আছে"], ["out", "স্টক আউট"], ["low", "স্টক কম"]].map(function (o) { return '<option value="' + o[0] + '"' + ((params.fSt || "") === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select></label>" +
      '<label>ক্যাটাগরি<select id="prFCat"><option value="">সব</option>' +
      H.productCategories(D()).map(function (c) { return '<option value="' + esc(c) + '"' + ((params.fCat || "") === c ? " selected" : "") + ">" + esc(c) + "</option>"; }).join("") + "</select></label>" +
      '<label>ব্র্যান্ড<select id="prFBrand"><option value="">সব</option>' +
      H.productBrands(D()).map(function (b) { return '<option value="' + esc(b) + '"' + ((params.fBrand || "") === b ? " selected" : "") + ">" + esc(b) + "</option>"; }).join("") + "</select></label></div>" +
      '<div id="prFilterLine"></div>' +
      '<div id="prList"></div>' +
      '<div id="prExport"></div>';
    var prLimit = PAGE_SIZE;
    function drawBanner() {
      var box = $("#prBanner", el);
      if (!box) return;
      var html = "";
      var n880 = count880();
      if (canW && n880) {
        html += '<div class="alert">⚠ ' + fmt(n880) + 'টি পণ্যের বারকোড পুরনো 880 দিয়ে বসানো (বাংলাদেশের প্রিফিক্স 894)।' +
          '<div class="acts"><button type="button" class="btn sm" id="prFix880">পুরনো 880 বারকোড 894-এ বদলান (' + fmt(n880) + "টি)</button></div></div>";
      }
      /* v1.0.9: বারকোড-ছাড়া পণ্য থাকলে এক চাপে সবগুলোতে বসানোর বোতাম */
      var nMiss = (feat("barcode") && H.missingBarcodeCount) ? H.missingBarcodeCount(D()) : 0;
      if (canW && nMiss) {
        html += '<div class="alert">⚠ ' + fmt(nMiss) + 'টি পণ্যে বারকোড নেই।' +
          '<div class="acts"><button type="button" class="btn sm" id="prAssignBc">সব পণ্যে বারকোড বসান (' + fmt(nMiss) + "টি)</button></div></div>";
      }
      /* v1.0.10: ভুল চেক অঙ্কের অটো বারকোড/ভুল প্যাকেট কোডের ব্যানার */
      var bcPlan = H.planBarcodeRepairs ? H.planBarcodeRepairs(D()) : { repairs: [], invalidPacket: [] };
      if (canW && bcPlan.repairs.length) {
        html += '<div class="alert">⚠ ' + fmt(bcPlan.repairs.length) + 'টি পণ্যের অটো বারকোডে চেক অঙ্ক মিলছে না — এই কোডের লেবেলে বার (দাগ) আসবে না।' +
          '<div class="acts"><button type="button" class="btn sm" id="prFixBc">বারকোড ঠিক করুন (' + fmt(bcPlan.repairs.length) + "টি)</button></div></div>";
      }
      if (bcPlan.invalidPacket.length) {
        html += '<div class="alert">⚠ ' + fmt(bcPlan.invalidPacket.length) + 'টি পণ্যের প্যাকেট বারকোড ঠিক নয় (EAN-13 নয়) — লেবেলে বার আসবে না। পণ্য এডিটে সঠিক কোড বসান: ' +
          esc(bcPlan.invalidPacket.slice(0, 5).map(function (x) { return x.n; }).join(", ")) + "</div>";
      }
      box.innerHTML = html;
      var fixBc = $("#prFixBc", box);
      if (fixBc) fixBc.onclick = function () {
        S.repairBarcodes().then(function (res) {
          toast(fmt((res.repairs || []).length) + "টি বারকোড ঠিক করা হয়েছে ✔");
          draw();
        }).catch(function (err) { toast(String(err && err.message || err), true); });
      };
      var asg = $("#prAssignBc", box);
      if (asg) asg.onclick = function () {
        U.confirmDlg(fmt(nMiss) + "টি পণ্যে ক্রমিক অনুযায়ী 894 বারকোড বসানো হবে। প্যাকেটের নিজের বারকোড থাকা পণ্য বদলানো হবে না। চলবে?").then(function (ok) {
          if (!ok) return;
          S.assignMissingBarcodes().then(function (res) {
            if (res && res.count) U.showBarcodeAssignSummary(res);
            else toast("বসানোর মতো পণ্য নেই");
            draw();
          }).catch(function (err) { toast(String(err && err.message || err), true); });
        });
      };
      var fix880 = $("#prFix880", box);
      if (!fix880) return;
      fix880.onclick = function () {
        U.confirmDlg(fmt(n880) + "টি বারকোড 894 দিয়ে নতুন করে বসানো হবে। লেবেল এখনো ছাপা না হলে বদলানো নিরাপদ; আগের ছাপা 880 লেবেলও স্ক্যানে চিনবে। চলবে?").then(function (ok) {
          if (!ok) return;
          /* ইঞ্জিনের পরিকল্পনা (ক্রমিক রেখে 894 + নতুন চেক অঙ্ক) নিয়ে
           * প্রতিটা পণ্যে স্টোর দিয়ে প্রয়োগ করা হয়। */
          var plan = H.regenerateBarcodes894 ? H.regenerateBarcodes894(D()) : [];
          if (!plan.length) { toast("বদলানোর মতো বৈধ 880 বারকোড পাওয়া যায়নি (চেক অঙ্ক মিলছে না বা নতুন কোড অন্য পণ্যে আছে)"); draw(); return; }
          var applied = [];
          plan.reduce(function (p, x) {
            return p.then(function () {
              var prod = (D().k || []).find(function (y) { return y.id === x.id; });
              if (!prod) return;
              var before = H.clone(prod);
              var rec = Object.assign({}, prod, { barcode: x.newCode });
              return S.put("k", rec).then(function () {
                applied.push({ n: prod.n, oldCode: x.oldCode, newCode: x.newCode });
                return S.logEdit ? S.logEdit("k", before, rec) : null;
              });
            });
          }, Promise.resolve()).then(function () {
            toast(fmt(applied.length) + "টি বারকোড 894-এ বদলানো হয়েছে ✔");
            if (applied.length) {
              U.openModal("<h3>বদলানো বারকোড (" + fmt(applied.length) + "টি)</h3>" +
                tableHTML([{ t: "পণ্য" }, { t: "আগের (880)" }, { t: "নতুন (894)" }],
                  applied.map(function (x) {
                    return "<tr><td>" + esc(x.n) + "</td><td>" + esc(x.oldCode) + "</td><td>" + esc(x.newCode) + "</td></tr>";
                  })) +
                '<p class="small muted">নতুন লেবেল ছাপতে পণ্য এডিট থেকে "লেবেল ছাপুন" চাপুন।</p>' +
                '<div class="acts"><button class="btn" id="bc894Ok" type="button">' + t("close") + "</button></div>",
                function (m) { $("#bc894Ok", m).onclick = U.closeModal; });
            }
            draw();
          }).catch(function (err) { toast(String(err && err.message || err), true); });
        });
      };
    }
    function draw() {
      drawBanner();
      var lblBtn = $("#prLabels", el);
      if (lblBtn) lblBtn.textContent = "🏷 সব প্রোডাক্টের কোড একসাথে ছাপুন (" + fmt(H.labelProducts(D()).length) + "টি পণ্য)";
      var q = val(el, "#prQ").trim();
      var rep = H.stockReport(D(), U.branchId());
      var byName = {};
      (rep.rows || []).forEach(function (r) { byName[r.name] = r; byName["nk:" + H.nk(r.name)] = r; });
      var list = (D().k || []).slice().sort(function (a, b) { return String(a.n).localeCompare(String(b.n), "bn"); });
      var totalProducts = list.length;
      /* v1.0.27: ফিল্টার — স্টক অবস্থা বর্তমান শাখা-দৃশ্যের স্টকে */
      var prFilter = { status: params.fSt || "", category: params.fCat || "", brand: params.fBrand || "" };
      if (H.stockFilterActive(prFilter)) {
        list = list.filter(function (p) {
          var r0 = byName[p.n] || byName["nk:" + H.nk(p.n)] || { left: 0 };
          return H.stockFilterMatch({ state: stockStateOf(r0.left, p.min), category: p.category || "", brand: p.brand || "" }, prFilter);
        });
      }
      var flBox = $("#prFilterLine", el);
      /* v1.0.29 (ক৩): ফিল্টার চালু থাকলে সারাংশ + এক চাপে মোছার বাটন */
      var prFilterOn = H.stockFilterActive(prFilter) || !!q;
      if (flBox) flBox.innerHTML = prFilterOn
        ? '<p class="small"><span class="badge warn">' + esc([H.stockFilterActive(prFilter) ? H.stockFilterText(prFilter) : "", q ? "খোঁজা: " + q : ""].filter(Boolean).join(" • ")) + '</span> ' +
          '<button type="button" class="btn ghost sm" id="prFClear">ফিল্টার মুছুন</button></p>'
        : "";
      if (q) {
        var byBc = H.findProductByBarcode(D(), q);
        list = list.filter(function (p) {
          /* v1.0.33: কোড দিয়েও খোঁজা (CH0007 / ch7 / 007 / 7) */
          return H.nz(p.n).indexOf(H.nz(q)) >= 0 || (p.barcode && String(p.barcode) === q) ||
            (byBc && byBc.id === p.id) || H.productCodeMatch(p.code, q) > 0;
        });
      }
      /* v1.0.16 (#4): মেয়াদের হিসাব একবারই — প্রতি সারিতে নয় */
      var exMap = {};
      H.expiryAlerts(D(), num(U.settings().expiryWarnDays) || 30).forEach(function (a) { if (!exMap[a.productId]) exMap[a.productId] = a; });
      var prodKeySet = {};
      (D().k || []).forEach(function (p) { prodKeySet[H.nk(p.n)] = 1; });
      var extra = H.prodNames(D()).filter(function (n) { return !prodKeySet[H.nk(n)]; });
      var shown = list.slice(0, prLimit);
      $("#prList", el).innerHTML =
        (list.length || totalProducts ? '<p class="small muted">মোট ' + fmt(totalProducts) + "টি" + (H.stockFilterActive(prFilter) || q ? " — ফিল্টারে " + fmt(list.length) + "টি" : " পণ্য") + (list.length > shown.length ? " — দেখাচ্ছে " + fmt(shown.length) + "টি" : "") + "</p>" : "") +
        (shown.length ? shown.map(function (p) {
          var r = byName[p.n] || byName["nk:" + H.nk(p.n)] || { left: 0, avg: 0, val: 0 };
          var exp = exMap[p.id] || null;
          return '<div class="card" data-prod="' + p.id + '" style="cursor:pointer"><div style="display:flex;gap:10px;align-items:center">' +
            (feat("productImage") && p.image ? '<img class="thumb" src="' + esc(p.image) + '" alt="">' : '<div class="thumb" style="display:flex;align-items:center;justify-content:center;font-size:24px">📦</div>') +
            '<div style="flex:1;min-width:0">' + (H.productCodeOf(p) ? '<span class="sg-code">' + esc(H.productCodeOf(p)) + "</span> " : "") + '<b>' + esc(p.n) + "</b>" + stockBadgeHTML(r.left, p.min) + (p.archived ? ' <span class="badge warn">লুকানো</span>' : "") +
            ((p.category || p.brand) ? '<div class="small muted">' + esc([p.category, p.brand].filter(Boolean).join(" • ")) + "</div>" : "") +
            '<div class="small muted">স্টক ' + fmt(r.left) + " " + esc(p.unit || "") + " • বিক্রয় মূল্য " + money(p.sp) +
            ((flag("cost") || isOwner()) ? " • গড় ক্রয় " + money(r.avg) : "") + (p.barcode ? " • ▦ " + esc(p.barcode) : "") + "</div>" +
            (exp ? '<span class="badge ' + (exp.expired ? "bad" : "warn") + '">' + (exp.expired ? "মেয়াদ শেষ" : "মেয়াদ " + fmt(exp.daysLeft) + " দিন") + ": " + esc(exp.expiryDate) + "</span>" : "") +
            U.batchLinesHTML(r.batches, p.unit) +
            "</div></div></div>";
        }).join("") : '<p class="empty">' + (prFilterOn
          ? "এই ফিল্টারে কোনো পণ্য মেলেনি — ফিল্টার বদলে দেখুন, বা ফিল্টার মুছে সব পণ্য দেখুন।"
          : totalProducts ? t("noData") : "এখনো কোনো পণ্য নেই — উপরে “＋ নতুন পণ্য” চাপুন।") + "</p>" +
          (prFilterOn ? '<div class="acts"><button type="button" class="btn ghost sm" id="prFClear2">ফিল্টার মুছুন</button></div>' : "")) +
        (list.length > prLimit ? '<button type="button" class="btn ghost block" id="prMore">আরো দেখুন (' + fmt(prLimit) + " / " + fmt(list.length) + ")</button>" : "") +
        (extra.length ? '<div class="card"><h3>ইনভয়েজে আছে কিন্তু পণ্য তালিকায় নেই</h3>' + extra.map(function (n) {
          return '<div class="list-item"><div class="grow">' + esc(n) + '</div>' + (canW ? '<button type="button" class="btn ghost sm" data-addprod="' + esc(n) + '">তালিকায় যোগ</button>' : "") + "</div>";
        }).join("") + "</div>" : "");
      var more = $("#prMore", el);
      if (more) more.onclick = function () { prLimit += PAGE_SIZE; draw(); };
      /* v1.0.29 (ক৩): ফিল্টার + খোঁজা এক চাপে মোছা (params-ও পরিষ্কার,
       * তাই Back-এ ফিরলেও পুরনো ফিল্টার ফিরে আসে না) */
      function clearPrFilter() {
        params.fSt = ""; params.fCat = ""; params.fBrand = ""; params.q = "";
        ["#prFSt", "#prFCat", "#prFBrand", "#prQ"].forEach(function (sel) { var n = $(sel, el); if (n) n.value = ""; });
        prLimit = PAGE_SIZE;
        draw();
      }
      var prClear = $("#prFClear", el);
      if (prClear) prClear.onclick = clearPrFilter;
      var prClear2 = $("#prFClear2", el);
      if (prClear2) prClear2.onclick = clearPrFilter;
      /* v1.0.27: ফিল্টার করা পণ্যের PDF/Excel */
      var expBox = $("#prExport", el);
      if (expBox) {
        expBox.innerHTML = '<div class="card"><h3>পণ্যের তালিকা নামান</h3>' +
          (H.stockFilterActive(prFilter) ? '<p class="small"><span class="badge warn">' + esc(H.stockFilterText(prFilter)) + "</span></p>" : '<p class="small muted">সব পণ্য যাবে। ফিল্টার বাছলে শুধু ফিল্টারের পণ্য যাবে।</p>') +
          U.reportActions("পণ্যের তালিকা", null, null, null, true) + "</div>";
        var exportRows = list.map(function (p) {
          var r0 = byName[p.n] || byName["nk:" + H.nk(p.n)] || { left: 0 };
          return { name: p.n, code: H.productCodeOf(p), category: p.category || "", brand: p.brand || "", unit: p.unit || "", left: r0.left, sp: p.sp, barcode: p.barcode || "" };
        });
        U.bindReportActions(expBox, "পণ্যের তালিকা", function () {
          var lines = [{ cols: [{ t: "পণ্য", w: 0.26 }, { t: "পণ্য কোড", w: 0.10 }, { t: "ক্যাটাগরি", w: 0.14 }, { t: "ব্র্যান্ড", w: 0.12 }, { t: "স্টক", w: 0.12, align: "right" }, { t: "বিক্রয় মূল্য", w: 0.12, align: "right" }, { t: "বারকোড", w: 0.14 }], bold: true }];
          if (H.stockFilterActive(prFilter)) lines.push({ l: H.stockFilterText(prFilter), r: "" });
          exportRows.forEach(function (r) {
            lines.push({ cols: [{ t: r.name, w: 0.26 }, { t: r.code, w: 0.10 }, { t: r.category, w: 0.14 }, { t: r.brand, w: 0.12 }, { t: fmt(r.left) + (r.unit ? " " + r.unit : ""), w: 0.12, align: "right" }, { t: money(r.sp), w: 0.12, align: "right" }, { t: r.barcode, w: 0.14 }] });
          });
          lines.push({ sep: true });
          lines.push({ l: "মোট " + fmt(exportRows.length) + "টি পণ্য", r: "", bold: true });
          return lines;
        }, function () {
          var head = [{ t: "পণ্য" }, { t: "পণ্য কোড" }, { t: "ক্যাটাগরি" }, { t: "ব্র্যান্ড" }, { t: "একক" }, { t: "স্টক", num: true }, { t: "বিক্রয় মূল্য", num: true }, { t: "বারকোড" }];
          var rows = exportRows.map(function (r) {
            return "<tr><td>" + esc(r.name) + "</td><td>" + esc(r.code) + "</td><td>" + esc(r.category) + "</td><td>" + esc(r.brand) + "</td><td>" + esc(r.unit) + '</td><td class="num">' + fmt(r.left) + '</td><td class="num">' + money(r.sp) + "</td><td>" + esc(r.barcode) + "</td></tr>";
          });
          return U.paperWrap("পণ্যের তালিকা", H.stockFilterActive(prFilter) ? H.stockFilterText(prFilter) : "", tableHTML(head, rows, '<tr class="total"><td colspan="8">মোট ' + fmt(exportRows.length) + "টি পণ্য</td></tr>"));
        }, "products.pdf", function () {
          var out = [[{ v: "পণ্যের তালিকা", bold: true }]];
          if (H.stockFilterActive(prFilter)) out.push([{ v: H.stockFilterText(prFilter) }]);
          /* v1.0.33: পণ্য কোডের কলামসহ — এই ফাইল আবার ইমপোর্ট করলেও
           * কোড মিলে যায় (round-trip) */
          out.push([], [{ v: "পণ্যের নাম", bold: true }, { v: "পণ্য কোড", bold: true }, { v: "ক্যাটাগরি", bold: true }, { v: "ব্র্যান্ড", bold: true }, { v: "একক", bold: true }, { v: "স্টক", bold: true }, { v: "বিক্রয় মূল্য", bold: true }, { v: "বারকোড", bold: true }]);
          exportRows.forEach(function (r) { out.push([r.name, r.code, r.category, r.brand, r.unit, num(r.left), num(r.sp), r.barcode]); });
          out.push([{ v: "মোট " + exportRows.length + "টি পণ্য", bold: true }]);
          return { filename: "products.xlsx", sheets: [{ name: "পণ্যের তালিকা", rows: out, widths: [34, 12, 16, 16, 10, 12, 14, 18] }] };
        });
      }
      $all("[data-prod]", el).forEach(function (n) {
        n.onclick = function () { productForm(n.getAttribute("data-prod")); };
      });
      $all("[data-addprod]", el).forEach(function (b) {
        b.onclick = function () { productForm(null, b.getAttribute("data-addprod")); };
      });
    }
    draw();
    $("#prQ", el).addEventListener("input", function () { prLimit = PAGE_SIZE; params.q = val(el, "#prQ"); draw(); });
    [["#prFSt", "fSt"], ["#prFCat", "fCat"], ["#prFBrand", "fBrand"]].forEach(function (pair) {
      var n = $(pair[0], el);
      if (n) n.addEventListener("change", function () { params[pair[1]] = n.value; prLimit = PAGE_SIZE; draw(); });
    });
    var nw = $("#prNew", el); if (nw) nw.onclick = function () { productForm(null); };
    var sc = $("#prScan", el); if (sc) sc.onclick = function () { U.scanBarcode(function (c) { U.openProductByBarcode(c, false); }); };
    /* v1.0.8: সব পণ্যের লেবেল একসাথে ছাপা। বারকোড-ছাড়া পণ্যে আগে
     * 894 বারকোড বসে (কয়টায় বসবে তা নিশ্চিতকরণে দেখায়), তারপর
     * লেবেল প্রিন্টার/A4 বাছাই করে ছাপা হয়। */
    function bulkLabels() {
      /* v1.0.17 (#6): লুকানো পণ্যের লেবেল "সব লেবেল"-এ ছাপা হয় না */
      var all = H.labelProducts(D());
      var hiddenCount = (D().k || []).filter(function (p) { return p.archived; }).length;
      if (!all.length) { toast("ছাপার মতো পণ্য নেই (লুকানো পণ্য বাদ)", true); return; }
      var missing = all.filter(function (p) { return !H.normBarcode(p.barcode || ""); });
      U.openModal("<h3>🏷 সব লেবেল ছাপুন</h3>" +
        '<p class="small">মোট <b>' + fmt(all.length) + "</b>টি পণ্য। বারকোড আছে <b>" + fmt(all.length - missing.length) + "</b>টির, বারকোড নেই <b>" + fmt(missing.length) + "</b>টির।</p>" +
        (hiddenCount ? '<p class="small muted">লুকানো ' + fmt(hiddenCount) + "টি পণ্যের লেবেল ছাপা হবে না (দরকার হলে পণ্য এডিট থেকে একক লেবেল ছাপুন)।</p>" : "") +
        (missing.length ? '<p class="small warn-t">⚠ বারকোড-ছাড়া ' + fmt(missing.length) + "টি পণ্যে ছাপার আগে 894 বারকোড বসানো হবে। প্যাকেটের নিজের বারকোড থাকা পণ্য বদলানো হবে না।</p>" : "") +
        '<label>কোন পণ্যের লেবেল<select id="blScope">' +
        '<option value="all">সব পণ্য (' + fmt(all.length) + "টি)</option>" +
        '<option value="missing">শুধু বারকোড-ছাড়া পণ্য (' + fmt(missing.length) + "টি)</option>" +
        "</select></label>" +
        '<div class="acts"><button class="btn" id="blGo" type="button">পরের ধাপ: মাপ বাছুন</button>' +
        '<button class="btn ghost" id="blCancel" type="button">' + t("cancel") + "</button></div>",
        function (m) {
          $("#blCancel", m).onclick = U.closeModal;
          $("#blGo", m).onclick = function () {
            var scope = val(m, "#blScope");
            var chosen = scope === "missing" ? missing : all;
            if (!chosen.length) { toast("এই বাছাইয়ে কোনো পণ্য নেই", true); return; }
            var needAssign = chosen.filter(function (p) { return !H.normBarcode(p.barcode || ""); });
            function proceed() {
              var ids = chosen.map(function (p) { return p.id; });
              var items = (D().k || []).filter(function (p) { return ids.indexOf(p.id) >= 0; })
                .sort(function (a, b) { return String(a.n).localeCompare(String(b.n), "bn"); })
                .map(function (p) { return { id: p.id, n: p.n, barcode: p.barcode, code: H.productCodeOf(p), sp: p.sp, priceText: money(p.sp) }; });
              U.closeModal();
              draw();
              U.printLabels(items);
            }
            if (!needAssign.length) { proceed(); return; }
            if (!canW) { toast("বারকোড বসাতে স্টক লেখার অধিকার লাগবে — শুধু বারকোডওয়ালা পণ্যের লেবেল ছাপা হবে", true); proceed(); return; }
            U.confirmDlg(fmt(needAssign.length) + "টি পণ্যে নতুন 894 বারকোড বসানো হবে, তারপর লেবেল ছাপা হবে। চলবে?").then(function (ok) {
              if (!ok) return;
              S.assignMissingBarcodes(chosen.map(function (p) { return p.id; })).then(function (res) {
                toast(fmt(res.count) + "টি পণ্যে বারকোড বসানো হয়েছে ✔");
                proceed();
              }).catch(function (err) { toast(String(err && err.message || err), true); });
            });
          };
        });
    }
    var bl = $("#prLabels", el); if (bl) bl.onclick = bulkLabels;
    /* v1.0.12: রিনাম্বার হ্যান্ডলার সরানো হয়েছে — বোতাম নেই, কোড/আলিয়াস আগের মতোই। */
    var im = $("#prImport", el); if (im) im.onclick = function () { go("importProducts", {}); };
    var cb = $("#prCatBrand", el); if (cb) cb.onclick = function () { go("catBrand", {}); };
    function productForm(id, presetName) {
      var p = id ? (D().k || []).find(function (x) { return x.id === id; }) : null;
      var canW2 = can("stock", 2), canD = canW2 && (flag("del") || isOwner());
      var rep = p ? (H.stockReport(D()).rows || []).find(function (r) { return r.name === p.n; }) : null;
      U.openModal("<h3>" + (p ? "পণ্য এডিট" : "নতুন পণ্য") + "</h3>" +
        (p && rep ? kv("বর্তমান স্টক", fmt(rep.left) + " " + esc(p.unit || "")) + kv("স্টকের মূল্য", money(rep.val)) : "") +
        /* v1.0.33: নিজস্ব কোড শুধু দেখা যায়, বদলানো যায় না */
        (p ? kv("পণ্য কোড", H.productCodeOf(p) ? '<b>' + esc(H.productCodeOf(p)) + "</b>" : "এখনো বসেনি — সেভ করলেই বসবে") : "") +
        '<label>পণ্যের নাম<input id="pfN" value="' + esc(p ? p.n : (presetName || "")) + '"></label>' +
        /* v1.0.27: ক্যাটাগরি/ব্র্যান্ড (আগের মান থেকে পরামর্শ) + ক্রয়মূল্য-রেফারেন্স
         * v1.0.29 (গ১): পরামর্শ মাস্টার তালিকা থেকে + প্রতি ঘরে “＋ নতুন” */
        '<div class="row"><label>ক্যাটাগরি<input id="pfCat" list="pfCatList" value="' + esc(p ? (p.category || "") : "") + '" placeholder="তালিকা থেকে বাছুন বা লিখুন" autocomplete="off">' +
        (canW2 ? '<button type="button" class="btn ghost sm" id="pfCatAdd">＋ নতুন ক্যাটাগরি</button>' : "") + "</label>" +
        '<label>ব্র্যান্ড<input id="pfBrand" list="pfBrandList" value="' + esc(p ? (p.brand || "") : "") + '" placeholder="তালিকা থেকে বাছুন বা লিখুন" autocomplete="off">' +
        (canW2 ? '<button type="button" class="btn ghost sm" id="pfBrandAdd">＋ নতুন ব্র্যান্ড</button>' : "") + "</label>" +
        '<label>ক্রয় মূল্য (৳, তথ্যের জন্য)<input id="pfCp" type="number" min="0" step="any" value="' + esc(p ? (p.cp || "") : "") + '"></label></div>' +
        '<datalist id="pfCatList">' + (H.masterList ? H.masterList(D(), "categories") : H.productCategories(D())).map(function (c) { return '<option value="' + esc(c) + '">'; }).join("") + "</datalist>" +
        '<datalist id="pfBrandList">' + (H.masterList ? H.masterList(D(), "brands") : H.productBrands(D())).map(function (b) { return '<option value="' + esc(b) + '">'; }).join("") + "</datalist>" +
        '<div class="row"><label>একক<input id="pfU" value="' + esc(p ? (p.unit || "") : "") + '" placeholder="কেজি / পিস" autocomplete="off"></label>' +
        '<label>সাধারণ বিক্রয় মূল্য (৳)<input id="pfSp" type="number" min="0" step="any" value="' + esc(p ? p.sp : "") + '"></label>' +
        '<label>কম স্টকের সীমা<input id="pfMin" type="number" min="0" step="any" value="' + esc(p ? p.min : "") + '"></label></div>' +
        '<div id="pfSpHint" class="small warn-t"></div>' +
        /* v1.0.13: শাখাভিত্তিক বিক্রয়মূল্য (খালি = সাধারণ দাম) */
        (H.hasBranches(D()) ? '<div class="small muted">শাখার আলাদা বিক্রয়মূল্য (খালি রাখলে সাধারণ দামই চলবে)</div><div class="row">' +
          H.branchesOf(D()).map(function (b) { return '<label>' + esc(b.name) + ' (৳)<input type="number" min="0" step="any" data-bp="' + b.id + '" value="' + esc(p && p.branchPrices && p.branchPrices[b.id] ? p.branchPrices[b.id] : "") + '"></label>'; }).join("") + "</div>" : "") +
        '<div class="row"><label>বারকোড<input id="pfBc" value="' + esc(p ? (p.barcode || "") : H.genBarcode(D())) + '"></label>' +
        (feat("barcode") ? '<label>&nbsp;<span class="acts" style="margin:0"><button type="button" class="btn ghost sm" id="pfScan">▦ স্ক্যান</button><button type="button" class="btn ghost sm" id="pfGen">নিজে বসাও</button><button type="button" class="btn ghost sm" id="pfLabel">🏷 লেবেল ছাপুন</button></span></label>' : "") + "</div>" +
        '<div id="pfBcPreview"></div>' +
        (feat("expiry") ? '<div class="row"><label>মেয়াদ শেষের তারিখ<input id="pfExp" type="date" value="' + esc(p ? (p.expiryDate || "") : "") + '"></label>' +
          '<label>ব্যাচ<input id="pfBatch" value="' + esc(p ? (p.batch || "") : "") + '"></label></div>' : "") +
        (feat("unitConversion") ? '<div class="row"><label>বিকল্প একক<input id="pfAlt" value="' + esc(p ? (p.altUnit || "") : "") + '" placeholder="যেমন: গ্রাম"></label>' +
          '<label>রূপান্তর (১ মূল একক = কত বিকল্প)<input id="pfConv" type="number" min="0" step="any" value="' + esc(p ? (p.conversion || "") : "") + '"></label></div>' : "") +
        (feat("productImage") ? '<div class="acts"><button type="button" class="btn ghost sm" id="pfImg">🖼 ছবি বাছুন</button><button type="button" class="btn ghost sm" id="pfCam">📷 ছবি তুলুন</button>' +
          /* v1.0.29 (খ৯): ছবি মোছা (ছবি থাকলেই দেখা যায়) */
          (canW2 ? '<button type="button" class="btn danger sm" id="pfImgDel"' + (p && p.image ? "" : ' style="display:none"') + ">✕ ছবি মুছুন</button>" : "") +
          '</div><div id="pfImgBox">' +
          (p && p.image ? '<img class="thumb" style="width:90px;height:90px" src="' + esc(p.image) + '">' : "") + "</div>" : "") +
        '<div class="acts">' +
        (canW2 ? '<button class="btn" id="pfSave" type="button">' + t("save") + "</button>" : "") +
        (p ? '<button class="btn ghost" id="pfDetail" type="button">স্টক বিবরণ</button>' : "") +
        (p && canW2 ? '<button class="btn ghost" id="pfArchive" type="button">' + (p.archived ? "আবার দেখান" : "লুকিয়ে রাখুন") + "</button>" : "") +
        (p && canD ? '<button class="btn danger" id="pfDel" type="button">' + t("del") + "</button>" : "") +
        '<button class="btn ghost" id="pfCancel" type="button">' + t("cancel") + "</button></div>",
        function (m) {
          var image = p ? (p.image || "") : "";
          var imgBtn = $("#pfImg", m), camBtn = $("#pfCam", m);
          /* v1.0.29 (খ৯): ছবির বাক্স + মোছার বাটন একসাথে হালনাগাদ —
           * ফর্মের বাকি বসানো মান অক্ষত থাকে */
          function drawImg() {
            var box = $("#pfImgBox", m);
            if (box) box.innerHTML = image ? '<img class="thumb" style="width:90px;height:90px" src="' + esc(image) + '">' : "";
            var delB = $("#pfImgDel", m);
            if (delB) delB.style.display = image ? "" : "none";
          }
          function pick(cam) {
            if (N.pickImage2) {
              N.pickImage2(cam).then(function (r) {
                if (r && r.ok) {
                  image = r.dataUrl;
                  drawImg();
                } else if (r && r.error) toast(r.error, true);
              });
            } else {
              N.pickImage(cam).then(function (dataUrl) {
                if (!dataUrl) return;
                image = dataUrl;
                drawImg();
              });
            }
          }
          if (imgBtn) imgBtn.onclick = function () { pick(false); };
          if (camBtn) camBtn.onclick = function () { pick(true); };
          var imgDel = $("#pfImgDel", m);
          if (imgDel) imgDel.onclick = function () {
            if (!image) return;
            U.confirmDlg("পণ্যের ছবিটা মুছবেন? মুছলে ফেরত আসবে না।").then(function (ok) {
              if (!ok) return;
              /* সেভ করা ছবি হলে স্টোর দিয়ে মোছা (সব ডিভাইসে যাবে);
               * সদ্য বাছা, এখনো সেভ হয়নি এমন ছবি শুধু ফর্ম থেকে সরে */
              if (p && p.image && image === p.image && S.deleteProductPhoto) {
                S.deleteProductPhoto(p.id).then(function (res) {
                  if (res && res.ok) { image = ""; if (p) p.image = ""; drawImg(); toast("ছবি মুছে ফেলা হয়েছে ✔"); }
                  else showResult(res);
                }).catch(function (err) { toast(String(err && err.message || err), true); });
              } else {
                image = "";
                drawImg();
                toast("ছবি সরানো হয়েছে — সেভ করলে ছবি ছাড়াই সেভ হবে");
              }
            });
          };
          /* v1.0.29 (গ১): ক্যাটাগরি/ব্র্যান্ডে “＋ নতুন” — মাস্টার তালিকায়
           * যোগ করে ঘরে তালিকার বানানটাই বসে; ফর্মের বাকি মান অক্ষত */
          function inlineAddMaster(kind, fieldSel, listSel, label) {
            var cur = val(m, fieldSel).trim();
            U.openModal("<h3>নতুন " + label + "</h3>" +
              '<label>' + label + 'র নাম<input id="pfMasterInp" value="' + esc(cur) + '" autocomplete="off"></label>' +
              '<div id="pfMasterMsg" class="bad small"></div>' +
              '<div class="acts"><button class="btn ghost" id="pfMasterC" type="button">' + t("cancel") + '</button><button class="btn" id="pfMasterGo" type="button">তালিকায় যোগ করুন</button></div>',
              function (mm) {
                $("#pfMasterC", mm).onclick = U.closeModal;
                function goAdd() {
                  var name = val(mm, "#pfMasterInp").trim();
                  if (!name) { $("#pfMasterMsg", mm).textContent = label + "র নাম লিখুন।"; return; }
                  S.addMaster(kind, name).then(function (res) {
                    if (res && res.ok) {
                      var fld = $(fieldSel, m);
                      if (fld) fld.value = res.name;
                      var dl = $(listSel, m);
                      if (dl && H.masterList) dl.innerHTML = H.masterList(D(), kind).map(function (x) { return '<option value="' + esc(x) + '">'; }).join("");
                      U.closeModal();
                      toast(res.created ? "«" + res.name + "» তালিকায় যোগ হয়েছে ✔" : "এই নাম আগেই আছে — তালিকার বানান বসানো হয়েছে: «" + res.name + "»");
                    } else {
                      $("#pfMasterMsg", mm).textContent = ((res && res.errors) || []).map(function (x) { return x.msg; }).join(" ") || "যোগ করা যায়নি।";
                    }
                  }).catch(function (err) { $("#pfMasterMsg", mm).textContent = String(err && err.message || err); });
                }
                $("#pfMasterGo", mm).onclick = goAdd;
                $("#pfMasterInp", mm).addEventListener("keydown", function (e) { if (e.key === "Enter") goAdd(); });
              });
          }
          var pfCatAdd = $("#pfCatAdd", m);
          if (pfCatAdd) pfCatAdd.onclick = function (e) { e.preventDefault(); inlineAddMaster("categories", "#pfCat", "#pfCatList", "ক্যাটাগরি"); };
          var pfBrandAdd = $("#pfBrandAdd", m);
          if (pfBrandAdd) pfBrandAdd.onclick = function (e) { e.preventDefault(); inlineAddMaster("brands", "#pfBrand", "#pfBrandList", "ব্র্যান্ড"); };
          U.bindSuggest($("#pfU", m), {
            getItems: function (q) {
              var units = ["কেজি", "গ্রাম", "পিস", "ডজন", "লিটার", "মিলি", "প্যাকেট", "বক্স", "বস্তা", "মিটার"];
              var qk = H.nk(q || "");
              return units.filter(function (u) { return !qk || H.nk(u).indexOf(qk) >= 0; }).map(function (u) { return { label: u, value: u }; });
            }
          });
          var scb = $("#pfScan", m);
          if (scb) scb.onclick = function () {
            U.scanBarcode(function (c) {
              /* v1.0.35: CH কোডের লেবেল স্ক্যান হলে বারকোড ঘরে বসবে না */
              if (/^ch\d+$/i.test(String(c || "").trim())) { toast("এটা পণ্যের CH কোড, বারকোড নয় — বারকোড ঘরে বসানো হয়নি", true); return; }
              var inp = $("#pfBc", m);
              if (inp) inp.value = c;
              drawBc();
            });
          };
          function drawBc() {
            /* v1.0.11: পূর্বরূপের ভুল কখনো ফর্মের বোতাম মেরে ফেলতে পারবে
             * না — পুরো অংশ try/catch-এ; BC-এর সঠিক মেথড ean13Valid
             * (v1.0.10-এ isValidEan13 লেখা ছিল — ওই নামে মেথড নেই বলে
             * drawBc ছুঁড়ে দিত, তার পরের সব হ্যান্ডলার বসত না)। */
            try {
              var code = val(m, "#pfBc").trim();
              var box = $("#pfBcPreview", m);
              if (!box) return;
              if (!code) { box.innerHTML = ""; return; }
              var repaired = H.repairAutoBarcode ? H.repairAutoBarcode(code) : null;
              var norm = H.normBarcode(code);
              var invalid = norm && root.BC && typeof root.BC.ean13Valid === "function" && !root.BC.ean13Valid(norm);
              box.innerHTML = (root.BC && typeof root.BC.ean13Svg === "function" ? '<div style="text-align:center;padding:6px">' + root.BC.ean13Svg(code, { unit: 2 }) + "</div>" : "") +
                (repaired ? '<div class="small warn-t">⚠ এই অটো বারকোডে চেক অঙ্ক মিলছে না — সেভ করলে ঠিক হয়ে যাবে: ' + esc(repaired) + "</div>"
                  : invalid ? '<div class="small warn-t">⚠ এই বারকোড ঠিক নয় (EAN-13 নয়) — লেবেলে বার (দাগ) আসবে না। প্যাকেটের সঠিক কোড বসান অথবা "নিজে বসাও" চাপুন।</div>' : "");
            } catch (e) { try { var b2 = $("#pfBcPreview", m); if (b2) b2.innerHTML = ""; } catch (e2) {} }
          }
          drawBc();
          var gen = $("#pfGen", m);
          if (gen) gen.onclick = function () { $("#pfBc", m).value = H.genBarcode(D()); drawBc(); };
          var bcInp = $("#pfBc", m);
          if (bcInp) bcInp.addEventListener("input", drawBc);
          var spInp = $("#pfSp", m);
          function spHint() {
            var hint = $("#pfSpHint", m);
            if (!hint || !spInp) return;
            var v = num(spInp.value);
            hint.textContent = v < 0 ? "⚠ দাম ঋণাত্মক হতে পারে না" : v === 0 ? "⚠ বিক্রয় মূল্য ০ — বিলে সতর্কতা আসবে" : "";
          }
          if (spInp) { spInp.addEventListener("input", spHint); spHint(); }
          var lab = $("#pfLabel", m);
          if (lab) lab.onclick = function () {
            /* v1.0.11: কোনো ভুল হলে নীরবে থামবে না — বার্তা দেখাবে। */
            try {
              var code = val(m, "#pfBc").trim();
              if (!code) { toast("আগে বারকোড বসান", true); return; }
              if (!root.BC) { toast("বারকোড তৈরি হয়নি", true); return; }
              /* v1.0.8: মাপ/ধরন বাছাইসহ লেবেল ছাপা (লেবেল প্রিন্টার বা A4) */
              var r = U.printLabels([{ id: p ? p.id : "", n: val(m, "#pfN"), barcode: code, sp: numVal(m, "#pfSp"), priceText: money(numVal(m, "#pfSp")) }]);
              if (r && typeof r.catch === "function") r.catch(function (err) { toast("লেবেল খুলতে সমস্যা: " + String(err && err.message || err), true); });
            } catch (err) { toast("লেবেল খুলতে সমস্যা: " + String(err && err.message || err), true); }
          };
          $("#pfCancel", m).onclick = U.closeModal;
          var det = $("#pfDetail", m);
          if (det) det.onclick = function () { U.closeModal(); go("stockDetail", { name: p.n }); };
          var del = $("#pfDel", m);
          if (del) del.onclick = function () {
            U.confirmDlg("পণ্যটি মুছবেন?").then(function (ok) {
              if (!ok) return;
              S.del("k", p.id).then(function (res) {
                /* v1.0.16 (#9): ইতিহাস থাকলে মোছা নয় — লুকানোর প্রস্তাব */
                if (res && res.ok === false && res.code === "product-has-history") {
                  U.confirmDlg(res.error + "\nএখন লুকিয়ে রাখবেন?").then(function (ok2) {
                    if (!ok2) return;
                    S.archiveProduct(p.id, true).then(function (r2) {
                      if (U.showResult(r2, "লুকিয়ে রাখা হয়েছে — তালিকা থেকে সরেছে, ইতিহাস ঠিক আছে")) { U.closeModal(); draw(); }
                    });
                  });
                  return;
                }
                if (U.showResult(res, "মুছে ফেলা হয়েছে")) { U.closeModal(); draw(); }
              });
            });
          };
          var arch = $("#pfArchive", m);
          if (arch) arch.onclick = function () {
            var toHide = !p.archived;
            U.confirmDlg(toHide ? "পণ্যটি লুকিয়ে রাখবেন? বাছাই থেকে সরবে, ইতিহাস ও স্টক রিপোর্ট ঠিক থাকবে।" : "পণ্যটি আবার দেখাবেন?").then(function (ok) {
              if (!ok) return;
              S.archiveProduct(p.id, toHide).then(function (r2) {
                if (U.showResult(r2, toHide ? "লুকিয়ে রাখা হয়েছে" : "আবার দেখানো হচ্ছে")) { U.closeModal(); draw(); }
              });
            });
          };
          var save = $("#pfSave", m);
          if (save) save.onclick = function () {
            if (numVal(m, "#pfSp") < 0) { toast("বিক্রয় মূল্য ঋণাত্মক হতে পারে না — দাম ঠিক করুন", true); return; }
            if (numVal(m, "#pfMin") < 0) { toast("কম স্টকের সীমা ঋণাত্মক হতে পারে না", true); return; }
            var bpObj = {};
            $all("[data-bp]", m).forEach(function (inp) { var v = num(inp.value); if (v > 0) bpObj[inp.getAttribute("data-bp")] = v; });
            /* v1.0.29 (গ১): হাতে লেখা নাম তালিকার বানানের সঙ্গে মিললে
             * (স্পেস/কেস উপেক্ষা করে) তালিকার বানানটাই বসে; একেবারে
             * নতুন নাম হলে সেভের পর মাস্টার তালিকায় নিজে থেকে যোগ হয় */
            function canonMaster(kind, v) {
              var nmv = H.nm(v || "");
              if (!nmv || !H.masterList) return nmv;
              return H.masterList(D(), kind).find(function (x) { return H.nk(x) === H.nk(nmv); }) || nmv;
            }
            var input = {
              id: p ? p.id : undefined,
              n: val(m, "#pfN"), unit: val(m, "#pfU"), sp: numVal(m, "#pfSp"), min: numVal(m, "#pfMin"), branchPrices: bpObj,
              category: canonMaster("categories", val(m, "#pfCat")), brand: canonMaster("brands", val(m, "#pfBrand")), cp: numVal(m, "#pfCp"),
              barcode: val(m, "#pfBc"), image: image,
              expiryDate: val(m, "#pfExp"), batch: val(m, "#pfBatch"),
              altUnit: val(m, "#pfAlt"), conversion: numVal(m, "#pfConv")
            };
            function finishSave(res) {
              var jobs = [];
              [["categories", input.category], ["brands", input.brand]].forEach(function (pair) {
                if (pair[1] && S.addMaster) jobs.push(S.addMaster(pair[0], pair[1]).catch(function () { return null; }));
              });
              return Promise.all(jobs).then(function () {
                U.closeModal();
                toast(res.autoBarcode ? "সেভ হয়েছে — বারকোড: " + res.autoBarcode : t("saved"));
                draw();
              });
            }
            S.saveProduct(input).then(function (res) {
              if (res.ok) { finishSave(res); return; }
              if (res.needsConfirm) {
                U.confirmDlg((res.errors || []).map(function (x) { return x.msg; }).join("\n") + "\nএকত্র (merge) করবেন?").then(function (ok) {
                  if (!ok) return;
                  input.confirmMerge = true;
                  S.saveProduct(input).then(function (r2) { if (r2 && r2.ok) finishSave(r2); else showResult(r2); });
                });
              } else showResult(res);
            });
          };
        });
    }
  });

  /* ================= স্টক রিপোর্ট ================= */
  screen("stock", "stockReport", function (el, params) {
    params = params || {};
    var canCost = flag("cost") || isOwner();
    var rep = null;
    /* v1.0.27: ফিল্টার — অবস্থা params-এ (Back-এ ফিরে আসে); মোট শুধু
     * দেখানো সারির যোগফল, ফিল্টার চালু থাকলে তা স্পষ্ট লেখা থাকে। */
    function stkFilter() { return { status: params.fSt || "", category: params.fCat || "", brand: params.fBrand || "" }; }
    function shownRows() { return H.filterStockRows(rep ? rep.rows : [], stkFilter()); }
    function shownTotals() {
      if (!H.stockFilterActive(stkFilter())) return rep;
      return H.stockRowsTotals(shownRows());
    }
    function totalOpening() {
      var t = shownTotals();
      if (t && t.totalOpening != null) return t.totalOpening;
      return shownRows().reduce(function (a, r) { return a + num(r.opening); }, 0);
    }
    function filterLineHTML(forPaper) {
      var f = stkFilter();
      if (!H.stockFilterActive(f)) return "";
      return '<p class="small"><span class="badge warn">' + esc(H.stockFilterText(f)) + "</span> — মোট শুধু দেখানো " + fmt(shownRows().length) + "টি পণ্যের (সব " + fmt((rep.rows || []).length) + "টির মধ্যে)" +
        /* v1.0.29 (ক৩): এক চাপে ফিল্টার মোছা (ছাপার কাগজে নয়) */
        (forPaper ? "" : ' <button type="button" class="btn ghost sm" data-stk-fclear="1">ফিল্টার মুছুন</button>') + "</p>";
    }
    function stockTableHTML(forPaper) {
      var ranged = rangeActive(getRange("stk"));
      var head = [{ t: t("productsHead") }];
      if (ranged) head.push({ t: "আগের জের", num: true });
      head.push({ t: "এসেছে", num: true }, { t: "গেছে", num: true }, { t: "আছে", num: true });
      if (canCost) head.push({ t: "গড় দাম", num: true }, { t: "মূল্য", num: true });
      var rows = shownRows().map(function (r) {
        var st = stockStateOf(r.left, r.min);
        return '<tr class="' + (st !== "ok" ? "low" : "") + '"' + (forPaper ? "" : ' data-stock="' + esc(r.name) + '" style="cursor:pointer"') + '><td><span class="cell-flex">' + U.thumbHTML(r.image, "thumb-sm") +
          '<span><b>' + esc(r.name) + "</b>" + stockBadgeHTML(r.left, r.min) + (forPaper ? "" : ' <span class="small muted">চলাচল ›</span>') + (r.inTransit ? ' <span class="badge">পথে ' + fmt(r.inTransit) + "</span>" : "") +
          ((r.category || r.brand) ? '<div class="small muted">' + esc([r.category, r.brand].filter(Boolean).join(" • ")) + "</div>" : "") +
          U.batchLinesHTML(r.batches, r.unit) + "</span></span></td>" +
          (ranged ? '<td class="num">' + fmt(num(r.opening)) + "</td>" : "") +
          '<td class="num">' + fmt(r.inQ) + '</td><td class="num">' + fmt(r.outQ) +
          '</td><td class="num"><b>' + fmt(r.left) + "</b> " + esc(r.unit || "") + "</td>" +
          (canCost ? '<td class="num">' + money(r.avg) + '</td><td class="num">' + money(r.val) + "</td>" : "") + "</tr>";
      });
      var tt = shownTotals();
      var foot = '<tr class="total"><td>মোট' + (H.stockFilterActive(stkFilter()) ? " (ফিল্টারে)" : "") + "</td>" + (ranged ? '<td class="num">' + fmt(totalOpening()) + "</td>" : "") +
        '<td class="num">' + fmt(tt.totalIn) + '</td><td class="num">' + fmt(tt.totalOut) + '</td><td class="num">' + fmt(tt.totalLeft) + "</td>" +
        (canCost ? '<td class="num"></td><td class="num">' + money(tt.totalVal) + "</td>" : "") + "</tr>";
      /* v1.0.29 (ক৩): ফিল্টারে কিছু না মিললে কারণ + মোছার বাটন */
      if (!rows.length) {
        return filterLineHTML(forPaper) + '<p class="empty">' + (H.stockFilterActive(stkFilter())
          ? "এই ফিল্টারে কোনো পণ্য মেলেনি — ফিল্টার বদলে দেখুন, বা ফিল্টার মুছে সব পণ্য দেখুন।"
          : "কোনো পণ্য নেই।") + "</p>" +
          (!forPaper && H.stockFilterActive(stkFilter()) ? '<div class="acts"><button type="button" class="btn ghost sm" data-stk-fclear="1">ফিল্টার মুছুন</button></div>' : "");
      }
      return filterLineHTML(forPaper) + tableHTML(head, rows, foot);
    }
    function draw() {
      var rng = getRange("stk");
      rep = H.stockReport(D(), U.branchId(), rng.from, rng.to);
      var hint = $("#stkHint", el);
      if (hint) hint.textContent = rangeActive(rng)
        ? "পণ্যের নামে চাপ দিলে সব চলাচল দেখা যাবে। আগের জের + এসেছে − গেছে = আছে (আছে = বেছে নেওয়া সময়কালের শেষ পর্যন্তের স্টক)। লাল ব্যাজ = স্টক নেই, হলুদ ব্যাজ = কম স্টক।"
        : "পণ্যের নামে চাপ দিলে সব চলাচল দেখা যাবে। এসেছে/গেছে/আছে সব সময়ের মোট। লাল ব্যাজ = স্টক নেই, হলুদ ব্যাজ = কম স্টক।";
      $("#stkBody", el).innerHTML = '<div class="card"><h3>' + t("stockReport") + "</h3>" + stockTableHTML(false) + "</div>" +
        suggestionsHTML() + combinedHTML();
      $all("[data-stock]", el).forEach(function (n) {
        n.onclick = function () { go("stockDetail", { name: n.getAttribute("data-stock") }); };
      });
      /* v1.0.29 (ক৩): ফিল্টার মোছা — params-ও পরিষ্কার (Back-এ পুরনো
       * ফিল্টার ফিরে আসে না) */
      $all("[data-stk-fclear]", el).forEach(function (b) {
        b.onclick = function () {
          params.fSt = ""; params.fCat = ""; params.fBrand = "";
          ["#stkFSt", "#stkFCat", "#stkFBrand"].forEach(function (sel) { var n = $(sel, el); if (n) n.value = ""; });
          draw();
        };
      });
      $all("[data-suggest]", el).forEach(function (b) {
        b.onclick = function () {
          var s = suggestions[+b.getAttribute("data-suggest")];
          go("transfers", { prefill: { from: s.fromBranch, to: s.toBranch, product: s.product, qty: s.qty } });
        };
      });
    }
    /* v1.0.13: কম-স্টকের পাঠানোর পরামর্শ */
    var suggestions = [];
    function suggestionsHTML() {
      suggestions = H.transferSuggestions(D(), { branchScope: S.allowedBranchIds() });
      if (!suggestions.length) return "";
      return '<div class="card"><h3>📦 শাখায় পাঠানোর পরামর্শ</h3>' +
        suggestions.map(function (s, i) {
          return '<div class="list-item"><div class="grow"><div class="t1">' + esc(s.product) + '</div><div class="t2">' + esc(s.toName) + " শাখায় আছে " + fmt(s.toQty) + " (সীমা " + fmt(s.threshold) + ") • " + esc(s.fromName) + " শাখায় আছে " + fmt(s.fromQty) + " — পাঠানোর পরামর্শ: " + fmt(s.qty) + '</div></div><button type="button" class="btn sm" data-suggest="' + i + '">পাঠান</button></div>';
        }).join("") + "</div>";
    }
    /* v1.0.13: মিলিত স্টক (সব শাখা একসাথে) */
    function combinedHTML(forPaper) {
      if (!H.hasBranches(D())) return "";
      var cs = H.combinedStock(D(), { branchScope: S.allowedBranchIds() });
      /* v1.0.16 (#1): নিজের শাখা একটাই হলে মিলিত টেবিল দরকার নেই */
      if (cs.branches.length < 2) return "";
      var head = [{ t: t("productsHead") }, { t: "মোট", num: true }].concat(cs.branches.map(function (b) { return { t: b.name, num: true }; }));
      if (canCost) head.push({ t: "মূল্য", num: true });
      var f2 = stkFilter();
      var csRows = H.stockFilterActive(f2) ? cs.rows.filter(function (r) {
        return H.stockFilterMatch({ state: stockStateOf(r.total, r.min), category: r.category || "", brand: r.brand || "" }, f2);
      }) : cs.rows;
      var rows = csRows.map(function (r) {
        return "<tr><td>" + esc(r.name) + stockBadgeHTML(r.total, r.min) + '</td><td class="num"><b>' + fmt(r.total) + "</b></td>" +
          cs.branches.map(function (b) { return '<td class="num">' + fmt(r.branches[b.id] || 0) + "</td>"; }).join("") +
          (canCost ? '<td class="num">' + money(r.val) + "</td>" : "") + "</tr>";
      });
      var foot = '<tr class="total"><td>মোট' + (H.stockFilterActive(f2) ? " (ফিল্টারে)" : "") + '</td><td class="num">' + fmt(csRows.reduce(function (a, r) { return a + r.total; }, 0)) + "</td>" +
        cs.branches.map(function (b) { return '<td class="num">' + fmt(csRows.reduce(function (a, r) { return a + (r.branches[b.id] || 0); }, 0)) + "</td>"; }).join("") +
        (canCost ? '<td class="num">' + money(H.stockFilterActive(f2) ? csRows.reduce(function (a, r) { return a + num(r.val); }, 0) : cs.totalVal) + "</td>" : "") + "</tr>";
      return (forPaper ? "<h3>সব শাখা একসাথে</h3>" : '<div class="card"><h3>সব শাখা একসাথে</h3>') + tableHTML(head, rows, foot) + (forPaper ? "" : "</div>");
    }
    el.innerHTML = U.rangeBar("stk") +
      /* v1.0.27: স্টক ফিল্টার */
      '<div class="row"><label>স্টক অবস্থা<select id="stkFSt">' +
      [["", "সব"], ["ok", "স্টকে আছে"], ["out", "স্টক আউট"], ["low", "স্টক কম"]].map(function (o) { return '<option value="' + o[0] + '"' + ((params.fSt || "") === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select></label>" +
      '<label>ক্যাটাগরি<select id="stkFCat"><option value="">সব</option>' +
      H.productCategories(D()).map(function (c) { return '<option value="' + esc(c) + '"' + ((params.fCat || "") === c ? " selected" : "") + ">" + esc(c) + "</option>"; }).join("") + "</select></label>" +
      '<label>ব্র্যান্ড<select id="stkFBrand"><option value="">সব</option>' +
      H.productBrands(D()).map(function (b) { return '<option value="' + esc(b) + '"' + ((params.fBrand || "") === b ? " selected" : "") + ">" + esc(b) + "</option>"; }).join("") + "</select></label></div>" +
      '<p class="small muted" id="stkHint"></p>' +
      '<div id="stkBody"></div>' + U.reportActions(t("stockReport"), null, null, null, true);
    draw();
    U.bindRange(el, "stk", draw);
    [["#stkFSt", "fSt"], ["#stkFCat", "fCat"], ["#stkFBrand", "fBrand"]].forEach(function (pair) {
      var n = $(pair[0], el);
      if (n) n.addEventListener("change", function () { params[pair[1]] = n.value; draw(); });
    });
    U.bindReportActions(el, t("stockReport"), function () {
      var ranged = rangeActive(getRange("stk"));
      var lines = ranged
        ? [{ cols: [{ t: "পণ্য", w: 0.26 }, { t: "আগের জের", w: 0.12, align: "right" }, { t: "এসেছে", w: 0.12, align: "right" }, { t: "গেছে", w: 0.12, align: "right" }, { t: "আছে", w: 0.14, align: "right" }, { t: "মূল্য", w: 0.24, align: "right" }], bold: true }]
        : [{ cols: [{ t: "পণ্য", w: 0.34 }, { t: "এসেছে", w: 0.14, align: "right" }, { t: "গেছে", w: 0.14, align: "right" }, { t: "আছে", w: 0.16, align: "right" }, { t: "মূল্য", w: 0.22, align: "right" }], bold: true }];
      if (H.stockFilterActive(stkFilter())) lines.push({ l: H.stockFilterText(stkFilter()) + " — শুধু ফিল্টারের পণ্য", r: "" });
      shownRows().forEach(function (r) {
        lines.push(ranged
          ? { cols: [{ t: r.name, w: 0.26 }, { t: fmt(num(r.opening)), w: 0.12, align: "right" }, { t: fmt(r.inQ), w: 0.12, align: "right" }, { t: fmt(r.outQ), w: 0.12, align: "right" }, { t: fmt(r.left) + (r.unit ? " " + r.unit : ""), w: 0.14, align: "right" }, { t: canCost ? money(r.val) : "", w: 0.24, align: "right" }] }
          : { cols: [{ t: r.name, w: 0.34 }, { t: fmt(r.inQ), w: 0.14, align: "right" }, { t: fmt(r.outQ), w: 0.14, align: "right" }, { t: fmt(r.left) + (r.unit ? " " + r.unit : ""), w: 0.16, align: "right" }, { t: canCost ? money(r.val) : "", w: 0.22, align: "right" }] });
        (r.batches || []).filter(function (b) { return b.expiryDate; }).forEach(function (b) {
          lines.push({ l: "    মেয়াদ " + b.expiryDate + (b.batch ? " (" + b.batch + ")" : ""), r: fmt(b.qty) + (r.unit ? " " + r.unit : "") });
        });
      });
      lines.push({ sep: true });
      var tt2 = shownTotals();
      lines.push({ l: "মোট" + (H.stockFilterActive(stkFilter()) ? " (ফিল্টারে)" : "") + " — " + (ranged ? "আগের জের " + fmt(totalOpening()) + " • " : "") + "এসেছে " + fmt(tt2.totalIn) + " • গেছে " + fmt(tt2.totalOut) + " • আছে " + fmt(tt2.totalLeft), r: canCost ? money(tt2.totalVal) : "", bold: true });
      if (H.hasBranches(D())) {
        var cs = H.combinedStock(D(), { branchScope: S.allowedBranchIds() });
        if (cs.branches.length < 2) cs = null;
        lines.push({ sep: true });
        if (cs) lines.push({ l: "সব শাখা একসাথে", r: "", bold: true });
        var csRows2 = cs ? (H.stockFilterActive(stkFilter()) ? cs.rows.filter(function (r) { return H.stockFilterMatch({ state: stockStateOf(r.total, r.min), category: r.category || "", brand: r.brand || "" }, stkFilter()); }) : cs.rows) : [];
        csRows2.forEach(function (r) {
          lines.push({ l: r.name + " (মোট " + fmt(r.total) + ")", r: cs.branches.map(function (b) { return b.name + ": " + fmt(r.branches[b.id] || 0); }).join(" • ") });
        });
      }
      return lines;
    }, function () {
      return U.paperWrap(t("stockReport"), rangeSubText("stk") + (H.stockFilterActive(stkFilter()) ? " • " + H.stockFilterText(stkFilter()) : ""), stockTableHTML(true) + combinedHTML(true));
    }, "stock-report.pdf", function () {
      var ranged = rangeActive(getRange("stk"));
      var head = [{ v: "পণ্য", bold: true }];
      if (ranged) head.push({ v: "আগের জের", bold: true });
      head.push({ v: "এসেছে", bold: true }, { v: "গেছে", bold: true }, { v: "আছে", bold: true }, { v: "একক", bold: true }, { v: "গড় দাম", bold: true }, { v: "মূল্য", bold: true }, { v: "ব্যাচ (মেয়াদ: পরিমাণ)", bold: true });
      var out = [[{ v: t("stockReport"), bold: true }], [{ v: rangeSubText("stk") + (H.stockFilterActive(stkFilter()) ? " • " + H.stockFilterText(stkFilter()) : "") }], [], head];
      shownRows().forEach(function (r) {
        var row = [r.name];
        if (ranged) row.push(num(r.opening));
        row.push(num(r.inQ), num(r.outQ), num(r.left), r.unit || "", canCost ? num(r.avg) : "", canCost ? num(r.val) : "",
          (r.batches || []).map(function (b) { return (b.expiryDate || "তারিখ ছাড়া") + ": " + b.qty; }).join("; "));
        out.push(row);
      });
      var tt3 = shownTotals();
      var tot = [{ v: "মোট" + (H.stockFilterActive(stkFilter()) ? " (ফিল্টারে)" : ""), bold: true }];
      if (ranged) tot.push({ v: num(totalOpening()), bold: true });
      tot.push({ v: num(tt3.totalIn), bold: true }, { v: num(tt3.totalOut), bold: true }, { v: num(tt3.totalLeft), bold: true }, "", "", canCost ? { v: num(tt3.totalVal), bold: true } : "", "");
      out.push(tot);
      var sheets = [{ name: "স্টক রিপোর্ট", rows: out, widths: ranged ? [34, 12, 12, 12, 12, 10, 14, 16, 36] : [34, 12, 12, 12, 10, 14, 16, 36] }];
      if (H.hasBranches(D()) && (S.allowedBranchIds() === null || S.allowedBranchIds().length > 1)) {
        var cs2 = H.combinedStock(D(), { branchScope: S.allowedBranchIds() });
        var out2 = [[{ v: "সব শাখা একসাথে", bold: true }], [], [{ v: "পণ্য", bold: true }, { v: "মোট", bold: true }].concat(cs2.branches.map(function (b) { return { v: b.name, bold: true }; })).concat([{ v: "মূল্য", bold: true }])];
        var cs2Rows = H.stockFilterActive(stkFilter()) ? cs2.rows.filter(function (r) { return H.stockFilterMatch({ state: stockStateOf(r.total, r.min), category: r.category || "", brand: r.brand || "" }, stkFilter()); }) : cs2.rows;
        cs2Rows.forEach(function (r) { out2.push([r.name, num(r.total)].concat(cs2.branches.map(function (b) { return num(r.branches[b.id] || 0); })).concat([canCost ? num(r.val) : ""])); });
        out2.push([{ v: "মোট" + (H.stockFilterActive(stkFilter()) ? " (ফিল্টারে)" : ""), bold: true }, { v: cs2Rows.reduce(function (a, r) { return a + r.total; }, 0), bold: true }].concat(cs2.branches.map(function (b) { return { v: cs2Rows.reduce(function (a, r) { return a + (r.branches[b.id] || 0); }, 0), bold: true }; })).concat([canCost ? { v: num(H.stockFilterActive(stkFilter()) ? cs2Rows.reduce(function (a, r) { return a + num(r.val); }, 0) : cs2.totalVal), bold: true } : ""]));
        sheets.push({ name: "মিলিত স্টক", rows: out2, widths: [34, 12].concat(cs2.branches.map(function () { return 14; })).concat([16]) });
      }
      return { filename: "stock-report.xlsx", sheets: sheets };
    });
  });
  screen("stockDetail", function (p) { return p.name || t("stockReport"); }, function (el, params) {
    var det = H.stockDetail(D(), params.name, U.branchId());
    if (!det) { el.innerHTML = '<div class="alert bad">পণ্য পাওয়া যায়নি</div>'; return; }
    var kindLb = { purchase: "ক্রয়", opening: "প্রাথমিক স্টক", sale: "বিক্রয়", saleReturn: "বিক্রয় রিটার্ন", purchaseReturn: "ক্রয় রিটার্ন", adjustment: "সমন্বয়", transferIn: "শাখা থেকে এসেছে", transferOut: "শাখায় গেছে" };
    var unit = det.unit ? " " + esc(det.unit) : "";
    var rows = (det.rows || []).map(function (r, i) {
      var clickable = ((r.kind === "purchase" || r.kind === "sale") && r.id) || ((r.kind === "saleReturn" || r.kind === "purchaseReturn") && r.ref);
      var party = r.w ? esc(r.w) : "—";
      var refNote = r.refno ? ' <span class="small muted">(' + esc(r.refno) + ")</span>" : "";
      return '<tr' + (clickable ? ' data-mv="' + i + '" style="cursor:pointer"' : "") + "><td>" + esc(r.d) + "</td><td>" + esc(kindLb[r.kind] || r.kind) + "</td><td><b>" + esc(r.no) + "</b>" + refNote + '<div class="small muted">' + party + "</div></td>" +
        '<td class="num">' + (r.inQ ? fmt(r.inQ) : "") + '</td><td class="num">' + (r.outQ ? fmt(r.outQ) : "") + '</td><td class="num">' + (r.u ? money(r.u) : "—") + '</td><td class="num"><b>' + fmt(r.balance) + "</b></td></tr>";
    });
    var bs = H.batchStock(D(), det.name, U.branchId());
    var prodRec = (D().k || []).find(function (x) { return H.nk(x.n) === H.nk(det.name); }) || null;
    /* v1.0.29 (খ৯): নিজের বসানো ব্যাচ-ভাগের সারি মোছা যায় — ভাগ শুধু
     * তারিখ-ছাড়া স্টককে তারিখের ব্যাচে সরায়, তাই সারি মুছলে পরিমাণ
     * তারিখ-ছাড়া স্টকে ফিরে যায়; মোট স্টক/টাকার হিসাব বদলায় না।
     * ক্রয়ের বিল থেকে আসা ব্যাচ এখানে মোছা যায় না (সেটা বিলের তথ্য)। */
    var splitEntries = (prodRec && Array.isArray(prodRec.batchSplits)) ? prodRec.batchSplits : [];
    var splitListHTML = splitEntries.length
      ? '<h3>আপনার বসানো ব্যাচ-ভাগ</h3>' + splitEntries.map(function (sp, si) {
          return '<div class="list-item"><div class="grow"><div class="t1">মেয়াদ ' + esc(sp.exp || "—") + (sp.bt ? " • ব্যাচ " + esc(sp.bt) : "") + " — " + fmt(sp.q) + unit + '</div>' +
            (sp.d ? '<div class="t2">বসানো: ' + esc(sp.d) + "</div>" : "") + "</div>" +
            ((can("stock", 2) && (flag("edit") || isOwner())) ? '<button type="button" class="btn danger sm" data-sd-splitdel="' + si + '">✕ মুছুন</button>' : "") + "</div>";
        }).join("") + '<p class="small muted">ভাগের সারি মুছলে ওই পরিমাণ তারিখ-ছাড়া স্টকে ফিরে যাবে — মোট স্টক বদলাবে না।</p>'
      : "";
    var batchCard = feat("expiry") ? '<div class="card"><h3>ব্যাচ অনুযায়ী স্টক (মেয়াদের তারিখ)</h3>' +
      (bs.batches.length ? tableHTML([{ t: "মেয়াদ শেষের তারিখ" }, { t: "ব্যাচ" }, { t: "আছে", num: true }],
        bs.batches.map(function (b) {
          var days = b.expiryDate ? H.daysBetween(U.today(), b.expiryDate) : null;
          return "<tr><td>" + (b.expiryDate ? esc(b.expiryDate) + (days != null && days < 0 ? ' <span class="badge bad">মেয়াদ শেষ</span>' : days != null && days <= (num(U.settings().expiryWarnDays) || 30) ? ' <span class="badge warn">মেয়াদ ' + fmt(days) + " দিন</span>" : "") : "তারিখ ছাড়া") +
            "</td><td>" + esc(b.batch || "—") + '</td><td class="num">' + fmt(b.qty) + unit + "</td></tr>";
        }),
        '<tr class="total"><td colspan="2">মোট</td><td class="num">' + fmt(bs.total) + unit + "</td></tr>")
        : '<p class="empty">স্টক নেই।</p>') + splitListHTML +
      (prodRec && can("stock", 2) ? '<button class="btn ghost block" id="sdSplit" type="button">✂ স্টক তারিখ অনুযায়ী ভাগ করুন</button><p class="small muted">আগের স্টকে মেয়াদের তারিখ বসাতে এখানে ভাগ করুন — যেমন ১০০ পিসের মধ্যে ৪০ পিসের মেয়াদ এক তারিখ, বাকির অন্য তারিখ।</p>' : "") +
      "</div>" : "";
    /* v1.0.27 (O): ক্রয়দামের ইতিহাস — তালিকা + রেখাচিত্র */
    var ph = H.purchasePriceHistory(D(), det.name, { scope: U.branchId() });
    var phChart = "";
    if (ph.chartPoints.length >= 2) {
      var pts = ph.chartPoints;
      var mn = Math.min.apply(null, pts.map(function (p) { return p.rate; }));
      var mx = Math.max.apply(null, pts.map(function (p) { return p.rate; }));
      if (mx === mn) { mx = mn + 1; }
      var W = 320, Hh = 90, pad = 8;
      var coords = pts.map(function (p, i) {
        var x = pad + (W - pad * 2) * (pts.length === 1 ? 0.5 : i / (pts.length - 1));
        var y = Hh - pad - (Hh - pad * 2) * ((p.rate - mn) / (mx - mn));
        return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, p: p };
      });
      phChart = '<svg viewBox="0 0 ' + W + " " + Hh + '" style="width:100%;height:auto;display:block" role="img" aria-label="ক্রয়দামের রেখাচিত্র">' +
        '<polyline fill="none" stroke="#1d4ed8" stroke-width="2" points="' + coords.map(function (c) { return c.x + "," + c.y; }).join(" ") + '"/>' +
        coords.map(function (c) { return '<circle cx="' + c.x + '" cy="' + c.y + '" r="3" fill="#f97316"><title>' + esc(c.p.d) + ": " + esc(money(c.p.rate)) + "</title></circle>"; }).join("") +
        '<text x="' + pad + '" y="12" font-size="9" fill="currentColor">সর্বোচ্চ ' + esc(money(mx === mn + 1 ? mn : mx)) + "</text>" +
        '<text x="' + pad + '" y="' + (Hh - 2) + '" font-size="9" fill="currentColor">সর্বনিম্ন ' + esc(money(mn)) + "</text></svg>";
    }
    var phCard = '<div class="card"><h3>ক্রয়দামের ইতিহাস</h3>' +
      (ph.entries.length
        ? '<div class="grid3"><div class="stat"><div class="lb">শেষ ক্রয়দাম</div><div class="vl">' + money(ph.summary.lastRate) + '</div><div class="sub">' + esc(ph.summary.lastDate) + '</div></div>' +
          '<div class="stat"><div class="lb">সর্বনিম্ন – সর্বোচ্চ</div><div class="vl">' + money(ph.summary.minRate) + " – " + money(ph.summary.maxRate) + '</div></div>' +
          '<div class="stat"><div class="lb">গড় ক্রয়দাম</div><div class="vl">' + money(ph.summary.avgRate) + '</div><div class="sub">' + fmt(ph.summary.count) + "টি ক্রয়</div></div></div>" +
          (ph.chartPoints.length >= 2 ? phChart : '<p class="small muted">রেখাচিত্রের জন্য অন্তত ২টি ক্রয় লাগবে — এখন শুধু তালিকা দেখানো হচ্ছে।</p>') +
          tableHTML([{ t: t("date") }, { t: "সরবরাহকারী" }, { t: "পরিমাণ", num: true }, { t: "দাম", num: true }],
            ph.entries.map(function (e, ei) {
              return "<tr" + (e.id ? ' data-ph="' + ei + '" style="cursor:pointer"' : "") + "><td>" + esc(e.d) + "</td><td>" + esc(e.supplier || "—") + (e.no ? ' <span class="small muted">(' + esc(e.no) + ")</span>" : "") + (e.id ? ' <span class="small muted">ইনভয়েজ ›</span>' : "") + '</td><td class="num">' + fmt(e.qty) + (e.receivedQty !== e.qty ? ' <span class="small muted">(পেয়েছি ' + fmt(e.receivedQty) + ")</span>" : "") + '</td><td class="num">' + money(e.rate) + "</td></tr>";
            })) +
          '<p class="small muted">সারিতে চাপ দিলে ওই ক্রয়ের ইনভয়েজ খুলবে।</p>'
        : '<p class="empty">এই পণ্যের কোনো ক্রয় পাওয়া যায়নি।</p>') + "</div>";
    el.innerHTML =
      '<div class="grid3"><div class="stat"><div class="lb">মোট এসেছে</div><div class="vl">' + fmt(det.totalIn) + unit + '</div></div>' +
      '<div class="stat"><div class="lb">মোট গেছে</div><div class="vl">' + fmt(det.totalOut) + unit + '</div></div>' +
      '<div class="stat accent"><div class="lb">বর্তমান স্টক</div><div class="vl">' + fmt(det.left) + unit + "</div></div></div>" + phCard + batchCard +
      '<div class="card"><h3><span class="cell-flex">' + U.prodThumbHTML(det.name, "thumb-sm") + "<span>স্টক বিবরণ: " + esc(det.name) + stockBadgeHTML(det.left, prodRec ? prodRec.min : 0) + '</span></span></h3><p class="small muted">প্রতিটা সারিতে তারিখ, ইনভয়েজ নম্বর ও পক্ষসহ পণ্য কিভাবে এসেছে-গেছে। ক্রয়/বিক্রয়ের সারিতে চাপ দিলে ইনভয়েজ খুলবে।</p>' +
      (rows.length ? tableHTML(
        [{ t: t("date") }, { t: "ধরন" }, { t: "ইনভয়েজ / পক্ষ" }, { t: "এসেছে", num: true }, { t: "গেছে", num: true }, { t: "একক দাম", num: true }, { t: "স্টক (জের)", num: true }],
        rows,
        '<tr class="total"><td colspan="3">মোট</td><td class="num">' + fmt(det.totalIn) + '</td><td class="num">' + fmt(det.totalOut) + '</td><td class="num"></td><td class="num">' + fmt(det.left) + "</td></tr>")
        : '<p class="empty">এই পণ্যের কোনো চলাচল পাওয়া যায়নি। ক্রয় ইনভয়েজে পণ্যটি থাকলে এখানে দেখা যাবে।</p>') + "</div>" +
      U.reportActions("স্টক বিবরণ — " + det.name, null, null, null, true) +
      '<button class="btn ghost block" id="sdBack" type="button">' + t("back") + "</button>";
    $all("[data-mv]", el).forEach(function (n) {
      n.onclick = function () {
        var r = det.rows[num(n.getAttribute("data-mv"))];
        if (!r) return;
        if ((r.kind === "purchase" || r.kind === "sale") && r.id) U.invoiceDetail(r.refKind, r.id);
        else if ((r.kind === "saleReturn" || r.kind === "purchaseReturn") && r.ref) U.invoiceDetail(r.refKind, r.ref);
      };
    });
    /* v1.0.29 (খ৬): দামের ইতিহাসের সারিতে চাপ দিলে ওই ক্রয়ের ইনভয়েজ */
    $all("[data-ph]", el).forEach(function (n) {
      n.onclick = function () {
        var e = (ph.entries || [])[num(n.getAttribute("data-ph"))];
        if (e && e.id) U.invoiceDetail("p", e.id);
      };
    });
    /* v1.0.29 (খ৯): ব্যাচ-ভাগের সারি মোছা (নিশ্চিতকরণসহ) */
    $all("[data-sd-splitdel]", el).forEach(function (b) {
      b.onclick = function () {
        var si = num(b.getAttribute("data-sd-splitdel"));
        var sp = splitEntries[si];
        if (!sp || !prodRec) return;
        U.confirmDlg("এই ব্যাচ-ভাগটা মুছবেন? (মেয়াদ " + (sp.exp || "—") + ", " + fmt(sp.q) + unit + ") মোট স্টক বদলাবে না — পরিমাণটা তারিখ-ছাড়া স্টকে ফিরে যাবে।").then(function (ok) {
          if (!ok) return;
          var before = H.clone(prodRec);
          var rec = Object.assign({}, prodRec, {
            batchSplits: splitEntries.filter(function (x, xi) { return xi !== si; })
          });
          S.put("k", rec).then(function () {
            return S.logEdit ? S.logEdit("k", before, rec) : null;
          }).then(function () {
            toast("ব্যাচ-ভাগ মুছে ফেলা হয়েছে ✔ — মোট স্টক আগের মতোই আছে");
            U.rerender();
          }).catch(function (err) { toast(String(err && err.message || err), true); });
        });
      };
    });
    function sdLines() {
      var lines = [{ l: "মোট এসেছে", r: fmt(det.totalIn) }, { l: "মোট গেছে", r: fmt(det.totalOut) }, { l: "বর্তমান স্টক", r: fmt(det.left), bold: true }, { sep: true }];
      bs.batches.forEach(function (b) { lines.push({ l: "ব্যাচ — " + (b.expiryDate ? "মেয়াদ " + b.expiryDate : "তারিখ ছাড়া") + (b.batch ? " (" + b.batch + ")" : ""), r: fmt(b.qty) + unit }); });
      lines.push({ sep: true });
      (det.rows || []).forEach(function (r) {
        lines.push({ l: r.d + " " + r.no + " " + (kindLb[r.kind] || r.kind) + (r.w ? " — " + r.w : ""), r: (r.inQ ? "+" + fmt(r.inQ) : "−" + fmt(r.outQ)) + " → " + fmt(r.balance) });
      });
      return lines;
    }
    function sdPaper() {
      return U.paperWrap("স্টক বিবরণ: " + det.name, "মোট এসেছে " + fmt(det.totalIn) + " · মোট গেছে " + fmt(det.totalOut) + " · বর্তমান স্টক " + fmt(det.left),
        (bs.batches.length ? "<h3>ব্যাচ অনুযায়ী স্টক</h3>" + tableHTML([{ t: "মেয়াদ শেষের তারিখ" }, { t: "ব্যাচ" }, { t: "আছে", num: true }],
          bs.batches.map(function (b) { return "<tr><td>" + esc(b.expiryDate || "তারিখ ছাড়া") + "</td><td>" + esc(b.batch || "—") + '</td><td class="num">' + fmt(b.qty) + unit + "</td></tr>"; }),
          '<tr class="total"><td colspan="2">মোট</td><td class="num">' + fmt(bs.total) + unit + "</td></tr>") : "") +
        "<h3>চলাচল</h3>" +
        tableHTML([{ t: t("date") }, { t: "ধরন" }, { t: "ইনভয়েজ / পক্ষ" }, { t: "এসেছে", num: true }, { t: "গেছে", num: true }, { t: "একক দাম", num: true }, { t: "স্টক", num: true }],
          (det.rows || []).map(function (r) {
            return "<tr><td>" + esc(r.d) + "</td><td>" + esc(kindLb[r.kind] || r.kind) + "</td><td><b>" + esc(r.no) + "</b>" + (r.w ? '<div class="small muted">' + esc(r.w) + "</div>" : "") + '</td><td class="num">' + (r.inQ ? fmt(r.inQ) : "") + '</td><td class="num">' + (r.outQ ? fmt(r.outQ) : "") + '</td><td class="num">' + (r.u ? money(r.u) : "") + '</td><td class="num">' + fmt(r.balance) + "</td></tr>";
          }),
          '<tr class="total"><td colspan="3">মোট</td><td class="num">' + fmt(det.totalIn) + '</td><td class="num">' + fmt(det.totalOut) + '</td><td class="num"></td><td class="num">' + fmt(det.left) + "</td></tr>"));
    }
    U.bindReportActions(el, "স্টক বিবরণ — " + det.name, sdLines, sdPaper, "stock-detail.pdf", function () {
      var out = [[{ v: "স্টক বিবরণ: " + det.name, bold: true }], [], [{ v: "ব্যাচ (মেয়াদ)", bold: true }, { v: "ব্যাচ নম্বর", bold: true }, { v: "আছে", bold: true }]];
      bs.batches.forEach(function (b) { out.push([b.expiryDate || "তারিখ ছাড়া", b.batch || "", num(b.qty)]); });
      out.push([], [{ v: "তারিখ", bold: true }, { v: "ধরন", bold: true }, { v: "ইনভয়েজ", bold: true }, { v: "পক্ষ", bold: true }, { v: "এসেছে", bold: true }, { v: "গেছে", bold: true }, { v: "একক দাম", bold: true }, { v: "স্টক", bold: true }]);
      (det.rows || []).forEach(function (r) { out.push([r.d, kindLb[r.kind] || r.kind, r.no, r.w || "", num(r.inQ), num(r.outQ), num(r.u), num(r.balance)]); });
      out.push([{ v: "মোট", bold: true }, "", "", "", { v: num(det.totalIn), bold: true }, { v: num(det.totalOut), bold: true }, "", { v: num(det.left), bold: true }]);
      return { filename: "stock-detail.xlsx", sheets: [{ name: "স্টক বিবরণ", rows: out, widths: [16, 16, 16, 24, 12, 12, 14, 12] }] };
    });
    var splitBtn = $("#sdSplit", el);
    if (splitBtn) splitBtn.onclick = function () {
      var rowsHtml = '<div class="row split-row"><label>মেয়াদ শেষের তারিখ<input type="date" data-sp="exp"></label><label>ব্যাচ (ঐচ্ছিক)<input data-sp="bt"></label><label>পরিমাণ<input type="number" min="0" step="any" data-sp="q"></label><label>&nbsp;<button type="button" class="btn ghost sm" data-sp-del="1">✕ সারি বাদ</button></label></div>';
      U.openModal("<h3>স্টক তারিখ অনুযায়ী ভাগ করুন — " + esc(det.name) + "</h3>" +
        '<p class="small muted">বর্তমান স্টক ' + fmt(bs.total) + unit + " (তারিখ ছাড়া " + fmt(bs.undated) + unit + ")। প্রতিটা সারিতে একটা মেয়াদের তারিখ ও সেই তারিখের পরিমাণ দিন। মোট ভাগ বর্তমান স্টকের বেশি হতে পারবে না।</p>" +
        '<div id="spRows">' + rowsHtml + "</div>" +
        '<button type="button" class="btn ghost sm" id="spAdd">＋ আরেকটা তারিখ</button>' +
        '<div id="spMsg" class="bad small"></div>' +
        '<div class="acts"><button class="btn ghost" id="spC" type="button">' + t("cancel") + '</button><button class="btn" id="spGo" type="button">' + t("save") + "</button></div>",
        function (m) {
          function bindSplitRow(row) {
            var delB = row.querySelector("[data-sp-del]");
            if (delB) delB.onclick = function () {
              if ($all(".split-row", m).length <= 1) { toast("কমপক্ষে একটা সারি থাকতে হবে", true); return; }
              row.remove();
            };
          }
          $all(".split-row", m).forEach(bindSplitRow);
          $("#spAdd", m).onclick = function () {
            var d = document.createElement("div"); d.innerHTML = rowsHtml;
            var row = d.firstChild;
            $("#spRows", m).appendChild(row);
            bindSplitRow(row);
          };
          $("#spC", m).onclick = U.closeModal;
          $("#spGo", m).onclick = function () {
            var splits = $all(".split-row", m).map(function (row) {
              return { exp: row.querySelector('[data-sp="exp"]').value, bt: row.querySelector('[data-sp="bt"]').value, q: num(row.querySelector('[data-sp="q"]').value) };
            }).filter(function (x) { return x.q > 0; });
            if (!splits.length) { $("#spMsg", m).textContent = "কমপক্ষে একটা তারিখ ও পরিমাণ দিন।"; return; }
            S.saveBatchSplits(prodRec.id, splits).then(function (res) {
              if (res.ok) { U.closeModal(); toast("ব্যাচ ভাগ সংরক্ষিত হয়েছে ✔"); U.rerender(); }
              else $("#spMsg", m).textContent = (res.errors || []).map(function (x) { return x.msg; }).join(" ");
            });
          };
        });
    };
    $("#sdBack", el).onclick = function () { U.back(); };
  });

  /* ================= স্টক সমন্বয় ================= */
  screen("adjust", "stockAdjust", function (el) {
    var canW = can("stock", 2);
    function prodOptions(br) {
      return H.prodNames(D()).map(function (n) { return '<option value="' + esc(n) + '">' + esc(n) + " (স্টক " + fmt(H.stockOf(D(), n, br)) + ")</option>"; }).join("");
    }
    el.innerHTML =
      (canW ? '<div class="card"><h3>স্টক সমন্বয় (নষ্ট / হারানো / নমুনা)</h3>' +
        '<div class="row"><label>' + t("date") + '<input type="date" id="aD" value="' + U.today() + '"></label>' +
        /* v1.0.26: কোন শাখার স্টক কমবে তা এখানেই বাছা হয় */
        U.branchFieldHTML("aBr", U.defaultBranch()) +
        '<label>পণ্য<select id="aI">' + prodOptions(U.defaultBranch()) + "</select></label>" +
        '<label>' + t("qty") + '<input type="number" id="aQ" min="0" step="any"></label>' +
        '<label>' + t("note") + '<input id="aN"></label></div>' +
        '<button class="btn block" id="aSave" type="button">সমন্বয় সংরক্ষণ</button>' +
        '<p class="small muted">এতে স্টক কমবে, আর গড় ক্রয়দামে ক্ষতি হিসেবে লাভ-ক্ষতিতে বাদ যাবে।</p></div>' : "") +
      '<div class="card"><h3>সমন্বয়ের তালিকা</h3><div id="aList"></div></div>';
    function draw() {
      /* v1.0.26: সীমাবদ্ধ সদস্য শুধু নিজের শাখার সমন্বয় দেখবেন */
      var list = (D().a || []).filter(function (a) { return S.canBranch(H.branchOf(a)); }).slice().sort(function (a, b) { return String(b.d).localeCompare(String(a.d)); });
      $("#aList", el).innerHTML = list.length ? list.map(function (a) {
        return '<div class="list-item"><div class="grow"><div class="t1">' + esc(a.i) + " — " + (a.open ? "+" : "") + fmt(a.q) + (a.open ? ' <span class="badge ok">প্রাথমিক স্টক</span>' : "") + '</div><div class="t2">' + esc(a.d) + " • " + esc(a.n || "") + (a.open && num(a.u) ? " • ক্রয়মূল্য " + money(a.u) : "") + (H.hasBranches(D()) ? ' <span class="badge">' + esc(H.branchName(D(), H.branchOf(a))) + "</span>" : "") + "</div></div>" +
          (canW && (flag("edit") || isOwner()) ? '<button type="button" class="btn ghost sm" data-aedit="' + a.id + '">' + t("edit") + "</button>" : "") +
          (canW && (flag("del") || isOwner()) ? delBtn("a", a.id) : "") + "</div>";
      }).join("") : '<p class="empty">' + t("noData") + "</p>";
      bindDeletes(el, draw);
      $all("[data-aedit]", el).forEach(function (b) {
        b.onclick = function () {
          var a = (D().a || []).find(function (x) { return x.id === b.getAttribute("data-aedit"); });
          if (!a) return;
          $("#aD", el).value = a.d; $("#aQ", el).value = a.q; $("#aN", el).value = a.n || "";
          /* v1.0.26: এডিটে রেকর্ডের নিজের শাখা বসে; বদলালে সমন্বয় সরে */
          var aBr = $("#aBr", el);
          if (aBr) { aBr.value = H.branchOf(a); $("#aI", el).innerHTML = prodOptions(aBr.value); }
          $("#aI", el).value = a.i;
          $("#aSave", el).textContent = a.open ? "প্রাথমিক স্টক হালনাগাদ" : "সমন্বয় হালনাগাদ";
          $("#aSave", el).onclick = function () {
            var input = { d: val(el, "#aD"), i: val(el, "#aI"), q: numVal(el, "#aQ"), n: val(el, "#aN"), branchId: U.branchVal(el, "#aBr", H.branchOf(a)) };
            confirmFuture(input.d).then(function (fok) {
              if (!fok) return;
              S.editAdjustment(a.id, input).then(function (res) { if (showResult(res)) U.rerender(); });
            });
          };
        };
      });
    }
    draw();
    var aBrSel = $("#aBr", el);
    if (aBrSel) aBrSel.addEventListener("change", function () {
      var cur = val(el, "#aI");
      $("#aI", el).innerHTML = prodOptions(aBrSel.value);
      if (cur) $("#aI", el).value = cur;
    });
    var save = $("#aSave", el);
    if (save) save.onclick = function () {
      confirmFuture(val(el, "#aD")).then(function (fok) {
        if (!fok) return;
        S.addAdjustment({ d: val(el, "#aD"), i: val(el, "#aI"), q: numVal(el, "#aQ"), n: val(el, "#aN"), branchId: U.branchVal(el, "#aBr") })
          .then(function (res) { if (showResult(res)) { $("#aQ", el).value = ""; $("#aN", el).value = ""; draw(); } });
      });
    };
  });

  /* ================= খরচ ================= */
  screen("expenses", "expenses", function (el) {
    var canW = can("expense", 2);
    el.innerHTML =
      (canW ? '<div class="card"><h3>নতুন খরচ (ভাড়া, বেতন, বিল ইত্যাদি)</h3>' +
        '<div class="row"><label>' + t("date") + '<input type="date" id="eD" value="' + U.today() + '"></label>' +
        '<label>খাত<select id="eC">' + U.headOptions("") + "</select></label>" +
        '<label>' + t("note") + '<input id="eN"></label>' +
        '<label>কোন মাধ্যমে দিলেন<select id="eM">' + U.mediumOptions("নগদ") + "</select></label>" +
        (H.hasBranches(D()) ? '<label>শাখা<select id="eBr">' + (S.allowedBranchIds() === null ? '<option value="">সাধারণ খরচ (কোনো শাখা নয়)</option>' : "") + U.branchOptions(U.writeBranch(), false) + "</select></label>" : "") +
        '<label>' + t("amount") + '<input type="number" id="eA" min="0" step="any"></label></div>' +
        '<button class="btn block" id="eSave" type="button">খরচ সংরক্ষণ</button></div>' +
        '<div class="card"><h3>খরচের খাত</h3><div class="row"><label>নতুন খাতের নাম<input id="hN"></label>' +
        '<label>&nbsp;<button class="btn ghost" id="hAdd" type="button">খাত যোগ</button></label></div><div id="hList"></div></div>' : "") +
      '<div class="card"><h3>খরচের তালিকা</h3><div id="eList"></div><div id="eTotals"></div></div>' +
      U.reportActions("খরচের তালিকা", null, null, null, true);
    function drawHeads() {
      var box = $("#hList", el); if (!box) return;
      box.innerHTML = (D().h || []).map(function (h) {
        return '<div class="list-item"><div class="grow">' + esc(h.n) + "</div>" +
          (canW ? '<button type="button" class="btn ghost sm" data-hren="' + h.id + '">নাম বদল</button>' : "") +
          (canW && (flag("del") || isOwner()) && !H.headUsed(D(), h.n) ? delBtn("h", h.id) : "") + "</div>";
      }).join("");
      bindDeletes(el, function () { drawHeads(); draw(); });
      $all("[data-hren]", el).forEach(function (b) {
        b.onclick = function () {
          var h = (D().h || []).find(function (x) { return x.id === b.getAttribute("data-hren"); });
          U.openModal("<h3>খাতের নাম বদল</h3>" + '<label>নতুন নাম<input id="hrN" value="' + esc(h.n) + '"></label>' +
            '<div class="acts"><button class="btn ghost" id="hrC" type="button">' + t("cancel") + '</button><button class="btn" id="hrGo" type="button">' + t("save") + "</button></div>",
            function (m) {
              $("#hrC", m).onclick = U.closeModal;
              $("#hrGo", m).onclick = function () {
                S.renameHead(h.n, val(m, "#hrN")).then(function (res) {
                  if (res.ok) { U.closeModal(); toast(t("saved")); U.rerender(); return; }
                  if (res.needsConfirm) {
                    U.confirmDlg((res.errors || []).map(function (x) { return x.msg; }).join("\n") + "\nএকত্র করবেন?").then(function (ok) {
                      if (!ok) return;
                      S.renameHead(h.n, val(m, "#hrN"), true).then(function (r2) { if (showResult(r2)) { U.closeModal(); U.rerender(); } });
                    });
                  } else showResult(res);
                });
              };
            });
        };
      });
    }
    /* v1.0.13: খরচের তালিকা শাখা-নির্বাচক অনুযায়ী (সাধারণ খরচ শুধু মিলিয়ে দৃশ্যে) */
    function expScope() { return U.branchId(); }
    function expScopeLabel() {
      var sc = expScope();
      if (!H.hasBranches(D())) return "";
      if (sc == null) return "সব শাখা মিলিয়ে";
      if (Array.isArray(sc)) return sc.map(function (id) { return H.branchName(D(), id); }).join(", ") + " মিলিয়ে";
      return H.branchName(D(), sc);
    }
    function expRows() { return (D().e || []).filter(function (e) { return H.expInScope(e, expScope()); }).slice().sort(function (a, b) { return String(b.d).localeCompare(String(a.d)); }); }
    function draw() {
      var list = expRows();
      var et = $("#eTotals", el);
      if (et) et.innerHTML = '<div class="totals-bar"><span>মোট ' + fmt(list.length) + 'টি খরচ</span><span>মোট খরচ: <b>' + money(list.reduce(function (a, e) { return a + num(e.a); }, 0)) + "</b></span></div>" +
        (expScopeLabel() ? '<div class="small muted">শাখা: ' + esc(expScopeLabel()) + "</div>" : "");
      $("#eList", el).innerHTML = list.length ? list.map(function (e) {
        var locked = !!e.fn;
        var brBadge = "";
        if (H.hasBranches(D()) && expScope() == null) brBadge = ' <span class="badge">' + esc(H.isCommonExpense(e) || (e.fx && !e.branchId) ? "সাধারণ" : H.branchName(D(), H.branchOf(e))) + "</span>";
        return '<div class="list-item"><div class="grow"><div class="t1">' + esc(e.c) + " — " + money(e.a) + '</div><div class="t2">' + esc(e.d) + " • " + esc(e.n || "") +
          (e.fx ? ' <span class="badge">স্থায়ী</span>' : "") + brBadge + (locked ? ' <span class="badge warn">সুদ</span>' : "") + "</div></div>" +
          (canW && !locked && (flag("edit") || isOwner()) ? '<button type="button" class="btn ghost sm" data-eedit="' + e.id + '">' + t("edit") + "</button>" : "") +
          (canW && !locked && (flag("del") || isOwner()) ? delBtn("e", e.id) : "") + "</div>";
      }).join("") : '<p class="empty">' + t("noData") + "</p>";
      bindDeletes(el, draw);
      $all("[data-eedit]", el).forEach(function (b) {
        b.onclick = function () {
          var e = (D().e || []).find(function (x) { return x.id === b.getAttribute("data-eedit"); });
          var tx = (D().t || []).find(function (x) { return x.ref === e.id && x.rk === "e"; });
          U.openModal("<h3>খরচ এডিট</h3>" +
            '<label>' + t("date") + '<input type="date" id="eeD" value="' + esc(e.d) + '"></label>' +
            '<label>খাত<select id="eeC">' + U.headOptions(e.c) + "</select></label>" +
            '<label>' + t("note") + '<input id="eeN" value="' + esc(e.n || "") + '"></label>' +
            '<label>' + t("medium") + '<select id="eeM">' + U.mediumOptions(tx ? tx.m : "নগদ") + "</select></label>" +
            (H.hasBranches(D()) ? '<label>শাখা<select id="eeBr">' + (S.allowedBranchIds() === null ? '<option value=""' + (e.branchId === "" ? " selected" : "") + ">সাধারণ খরচ (কোনো শাখা নয়)</option>" : "") + U.branchOptions(H.isCommonExpense(e) ? "" : H.branchOf(e), false) + "</select></label>" : "") +
            '<label>' + t("amount") + '<input type="number" id="eeA" min="0" step="any" value="' + esc(e.a) + '"></label>' +
            '<div class="acts"><button class="btn ghost" id="eeC2" type="button">' + t("cancel") + '</button><button class="btn" id="eeGo" type="button">' + t("save") + "</button></div>",
            function (m) {
              $("#eeC2", m).onclick = U.closeModal;
              $("#eeGo", m).onclick = function () {
                confirmFuture(val(m, "#eeD")).then(function (fok) {
                  if (!fok) return;
                  S.editExpense(e.id, { d: val(m, "#eeD"), c: val(m, "#eeC"), n: val(m, "#eeN"), medium: val(m, "#eeM"), a: numVal(m, "#eeA"), branchId: $("#eeBr", m) ? val(m, "#eeBr") : undefined })
                    .then(function (res) { if (showResult(res)) { U.closeModal(); draw(); } });
                });
              };
            });
        };
      });
    }
    U.bindReportActions(el, "খরচের তালিকা", function () {
      var list = expRows();
      var lines = [{ cols: [{ t: "তারিখ", w: 0.16 }, { t: "খাত", w: 0.3 }, { t: "নোট", w: 0.3 }, { t: "পরিমাণ", w: 0.24, align: "right" }], bold: true }];
      if (expScopeLabel()) lines.unshift("শাখা: " + expScopeLabel());
      list.forEach(function (e) { lines.push({ cols: [{ t: e.d, w: 0.16 }, { t: e.c, w: 0.3 }, { t: e.n || "", w: 0.3 }, { t: money(e.a), w: 0.24, align: "right" }] }); });
      lines.push({ sep: true });
      lines.push({ l: "মোট খরচ", r: money(list.reduce(function (a, e) { return a + num(e.a); }, 0)), bold: true });
      return lines;
    }, function () {
      var list = expRows();
      return U.paperWrap("খরচের তালিকা", expScopeLabel() ? "শাখা: " + expScopeLabel() : "",
        tableHTML([{ t: t("date") }, { t: "খাত" }, { t: t("note") }, { t: t("amount"), num: true }],
          list.map(function (e) { return "<tr><td>" + esc(e.d) + "</td><td>" + esc(e.c) + "</td><td>" + esc(e.n || "") + '</td><td class="num">' + money(e.a) + "</td></tr>"; }),
          '<tr class="total"><td colspan="3">মোট</td><td class="num">' + money(list.reduce(function (a, e) { return a + num(e.a); }, 0)) + "</td></tr>"));
    }, "expenses.pdf", function () {
      var list = expRows();
      var out = [[{ v: "খরচের তালিকা", bold: true }], [], [{ v: "তারিখ", bold: true }, { v: "খাত", bold: true }, { v: "নোট", bold: true }, { v: "পরিমাণ", bold: true }]];
      if (expScopeLabel()) out.splice(1, 0, [{ v: "শাখা: " + expScopeLabel() }]);
      list.forEach(function (e) { out.push([e.d, e.c, e.n || "", num(e.a)]); });
      out.push([{ v: "মোট", bold: true }, "", "", { v: list.reduce(function (a, e) { return a + num(e.a); }, 0), bold: true }]);
      return { filename: "expenses.xlsx", sheets: [{ name: "খরচ", rows: out, widths: [14, 26, 30, 16] }] };
    });
    drawHeads(); draw();
    var save = $("#eSave", el);
    if (save) save.onclick = function () {
      confirmFuture(val(el, "#eD")).then(function (fok) {
        if (!fok) return;
        S.addExpense({ d: val(el, "#eD"), c: val(el, "#eC"), n: val(el, "#eN"), medium: val(el, "#eM"), a: numVal(el, "#eA"), branchId: $("#eBr", el) ? val(el, "#eBr") : U.writeBranch() })
          .then(function (res) { if (showResult(res)) { $("#eA", el).value = ""; $("#eN", el).value = ""; draw(); } });
      });
    };
    var hadd = $("#hAdd", el);
    if (hadd) hadd.onclick = function () {
      S.addHead(val(el, "#hN")).then(function (res) { if (showResult(res)) { $("#hN", el).value = ""; U.rerender(); } });
    };
  });

  /* ================= স্থায়ী খরচ ================= */
  screen("fixed", "fixed", function (el) {
    var canW = can("expense", 2);
    var mon = U.today().slice(0, 7);
    el.innerHTML =
      (canW ? '<div class="card"><h3>স্থায়ী খরচ (প্রতি মাসে নির্ধারিত)</h3>' +
        '<div class="row"><label>খাত<select id="fC">' + U.headOptions("") + "</select></label>" +
        '<label>' + t("amount") + '<input type="number" id="fA" min="0" step="any"></label>' +
        '<label>প্রতি মাসের কত তারিখে<input type="number" id="fDay" min="1" max="31" value="1"></label>' +
        '<label>কোন মাধ্যমে দেন<select id="fM">' + U.mediumOptions("নগদ") + "</select></label>" +
        (H.hasBranches(D()) ? '<label>শাখা<select id="fBr">' + (S.allowedBranchIds() === null ? '<option value="">সব শাখা মিলিয়ে (সাধারণ খরচ)</option>' : "") + U.branchOptions(U.writeBranch(), false) + "</select></label>" : "") +
        '<label>' + t("note") + '<input id="fN" placeholder="যেমন: দোকান ভাড়া"></label></div>' +
        (H.hasBranches(D()) ? '<p class="small muted">শাখা বাছা না থাকলে এই খরচ শুধু "সব শাখা মিলিয়ে" দৃশ্যের লাভে ধরা হয়; শাখা বাছলে শুধু ওই শাখার লাভে ধরা হয়।</p>' : "") +
        '<div class="switch-row"><div class="grow">নির্ধারিত তারিখে নিজে থেকে খরচ হিসেবে যোগ হবে</div><label class="switch"><input type="checkbox" id="fAuto"><span class="tr"></span></label></div>' +
        '<button class="btn block" id="fSave" type="button">স্থায়ী খরচ সংরক্ষণ</button></div>' : "") +
      '<div class="card"><h3>চালু থাকা স্থায়ী খরচ</h3><div id="fList"></div></div>' +
      '<div class="card"><h3>মাসিক তালিকা</h3><label>মাস<input type="month" id="fMon" value="' + mon + '"></label><div id="fChk"></div>' +
      (canW ? '<div class="acts"><button class="btn" id="fAll" type="button">বাকি সব এখন দিন</button></div>' : "") + "</div>";
    function drawList() {
      /* v1.0.17 (#3): সীমাবদ্ধ সদস্য শুধু নিজের শাখার স্থায়ী খরচ দেখবেন */
      var list = (D().f || []).filter(function (f) { return f.branchId === "" ? S.allowedBranchIds() === null : S.canBranch(f.branchId); });
      $("#fList", el).innerHTML = list.length ? list.map(function (f) {
        return '<div class="list-item stack"><div class="grow"><div class="t1">' + esc(f.c) + " — " + money(f.a) + '</div><div class="t2">প্রতি মাসের ' + fmt(f.day) + " তারিখ • " + esc(f.m) + (f.auto ? " • অটো" : "") + (H.hasBranches(D()) ? ' <span class="badge">' + esc(f.branchId ? H.branchName(D(), f.branchId) : "সাধারণ") + "</span>" : "") + (f.on === false ? ' <span class="badge bad">বন্ধ</span>' : "") + "</div></div>" +
          (canW ? '<div class="row-acts"><button type="button" class="btn ghost sm" data-fedit="' + f.id + '">' + t("edit") + "</button>" +
          '<button type="button" class="btn ghost sm" data-ftoggle="' + f.id + '">' + (f.on === false ? "চালু" : "বন্ধ") + "</button>" +
          ((flag("del") || isOwner()) ? delBtn("f", f.id) : "") + "</div>" : "") + "</div>";
      }).join("") : '<p class="empty">' + t("noData") + "</p>";
      bindDeletes(el, function () { drawList(); drawChk(); });
      $all("[data-ftoggle]", el).forEach(function (b) {
        b.onclick = function () {
          var f = (D().f || []).find(function (x) { return x.id === b.getAttribute("data-ftoggle"); });
          S.saveFixed({ id: f.id, c: f.c, a: f.a, day: f.day, m: f.m, n: f.n, auto: f.auto, on: f.on === false, branchId: f.branchId || "" })
            .then(function (res) { if (showResult(res)) { drawList(); drawChk(); } });
        };
      });
      $all("[data-fedit]", el).forEach(function (b) {
        b.onclick = function () {
          var f = (D().f || []).find(function (x) { return x.id === b.getAttribute("data-fedit"); });
          $("#fC", el).value = f.c; $("#fA", el).value = f.a; $("#fDay", el).value = f.day; $("#fM", el).value = f.m; $("#fN", el).value = f.n || "";
          if ($("#fBr", el)) $("#fBr", el).value = f.branchId || "";
          $("#fAuto", el).checked = !!f.auto;
          $("#fSave", el).textContent = "স্থায়ী খরচ হালনাগাদ";
          $("#fSave", el).onclick = function () {
            S.saveFixed({ id: f.id, c: val(el, "#fC"), a: numVal(el, "#fA"), day: numVal(el, "#fDay"), m: val(el, "#fM"), n: val(el, "#fN"), auto: $("#fAuto", el).checked, on: f.on !== false, branchId: $("#fBr", el) ? val(el, "#fBr") : (f.branchId || "") })
              .then(function (res) { if (showResult(res)) U.rerender(); });
          };
          el.scrollTop = 0;
        };
      });
    }
    function drawChk() {
      var m = val(el, "#fMon") || mon;
      var st = H.fxMonthStatus(D(), m, undefined, S.allowedBranchIds());
      $("#fChk", el).innerHTML =
        tableHTML([{ t: "খাত" }, { t: "নির্ধারিত", num: true }, { t: t("amount"), num: true }, { t: "অবস্থা" }, { t: "" }],
          (st.rows || []).map(function (r) {
            return "<tr><td>" + esc(r.c) + (r.n ? '<div class="small muted">' + esc(r.n) + "</div>" : "") + '</td><td class="num">' + esc(r.dueDate) +
              '</td><td class="num">' + money(r.amount) + "</td><td>" +
              (r.paid ? '<span class="badge ok">দেওয়া হয়েছে</span>' : r.late ? '<span class="badge bad">বকেয়া</span>' : '<span class="badge warn">বাকি</span>') +
              "</td><td>" + (canW && !r.paid ? '<button type="button" class="btn sm" data-fpay="' + r.id + '">দিন</button>' : "") + "</td></tr>";
          })) +
        (st.pendingTotal ? kv("মোট বাকি", money(st.pendingTotal)) : "");
      $all("[data-fpay]", el).forEach(function (b) {
        b.onclick = function () {
          var r = (st.rows || []).find(function (x) { return x.id === b.getAttribute("data-fpay"); });
          U.openModal("<h3>স্থায়ী খরচ দিন — " + esc(r.c) + "</h3>" +
            '<label>' + t("date") + '<input type="date" id="fpD" value="' + (r.dueDate <= U.today() ? r.dueDate : U.today()) + '"></label>' +
            '<label>' + t("amount") + '<input type="number" id="fpA" min="0" step="any" value="' + esc(r.amount) + '"></label>' +
            '<label>' + t("medium") + '<select id="fpM">' + U.mediumOptions(r.medium) + "</select></label>" +
            '<div class="acts"><button class="btn ghost" id="fpC" type="button">' + t("cancel") + '</button><button class="btn" id="fpGo" type="button">' + t("save") + "</button></div>",
            function (mm) {
              $("#fpC", mm).onclick = U.closeModal;
              $("#fpGo", mm).onclick = function () {
                confirmFuture(val(mm, "#fpD")).then(function (fok) {
                  if (!fok) return;
                  S.fxPayMonth(r.id, m, { d: val(mm, "#fpD"), amount: numVal(mm, "#fpA"), medium: val(mm, "#fpM") })
                    .then(function (res) { if (showResult(res)) { U.closeModal(); drawChk(); } });
                });
              };
            });
        };
      });
    }
    drawList(); drawChk();
    $("#fMon", el).addEventListener("change", drawChk);
    var save = $("#fSave", el);
    if (save) save.onclick = function () {
      S.saveFixed({ c: val(el, "#fC"), a: numVal(el, "#fA"), day: numVal(el, "#fDay"), m: val(el, "#fM"), n: val(el, "#fN"), auto: $("#fAuto", el).checked, branchId: $("#fBr", el) ? val(el, "#fBr") : U.writeBranch() })
        .then(function (res) { if (showResult(res)) U.rerender(); });
    };
    var all = $("#fAll", el);
    if (all) all.onclick = function () {
      var m = val(el, "#fMon") || mon;
      var st = H.fxMonthStatus(D(), m, undefined, S.allowedBranchIds());
      var pending = (st.rows || []).filter(function (r) { return !r.paid; });
      if (!pending.length) { toast("বাকি কিছু নেই"); return; }
      U.confirmDlg(pending.length + "টি স্থায়ী খরচ এখন দেবেন?").then(function (ok) {
        if (!ok) return;
        pending.reduce(function (p, r) {
          return p.then(function () { return S.fxPayMonth(r.id, m, {}); });
        }, Promise.resolve()).then(function () { toast(t("saved")); drawChk(); });
      });
    };
  });

  /* ================= রিটার্ন ================= */
  screen("returns", "returns", function (el) {
    /* v1.0.16 (#1): রিটার্ন মূল বিলের শাখা অনুসরণ করে */
    var list = (D().r || []).filter(function (r) {
      var inv = (r.k === "s" ? D().s : D().p).find(function (x) { return x.id === r.ref; });
      return S.canBranch(inv ? H.branchOf(inv) : (r.branchId || H.MAIN_BRANCH));
    }).slice().sort(function (a, b) { return String(b.d).localeCompare(String(a.d)); });
    el.innerHTML = '<p class="small muted">নতুন রিটার্ন করতে ক্রয়/বিক্রয় ইনভয়েজ খুলে "রিটার্ন" চাপুন।</p>' +
      '<div class="card"><h3>রিটার্নের তালিকা</h3>' +
      (list.length ? list.map(function (r) {
        var v = (r.items || []).reduce(function (a, x) { return a + num(x.v); }, 0);
        return '<div class="list-item" data-ret="' + r.id + '"><div class="grow"><div class="t1">' + esc(r.no) + " — " + esc(r.who || "") + '</div><div class="t2">' +
          esc(r.d) + " • মূল " + esc(r.refno || "") + " • " + (r.items || []).map(function (x) { return esc(x.i) + " ×" + fmt(x.q); }).join(", ") + '</div></div><div class="amt">' + money(v) + "</div></div>";
      }).join("") : '<p class="empty">' + t("noData") + "</p>") + "</div>";
    $all("[data-ret]", el).forEach(function (n) {
      n.onclick = function () {
        var r = (D().r || []).find(function (x) { return x.id === n.getAttribute("data-ret"); });
        var rd = H.returnReceiptData(D(), r);
        U.openModal("<h3>" + esc(rd.title) + " — " + esc(r.no) + "</h3>" +
          kv("মূল ইনভয়েজ", esc(r.refno || "")) + kv(t("date"), esc(r.d)) + kv("পক্ষ", esc(r.who || "")) +
          tableHTML([{ t: t("productsHead") }, { t: t("qty"), num: true }, { t: "মূল্য", num: true }],
            (rd.lines || r.items || []).map(function (x) {
              return "<tr><td>" + esc(x.name || x.i) + '</td><td class="num">' + fmt(x.q) + '</td><td class="num">' + money(x.value != null ? x.value : x.v) + "</td></tr>";
            })) +
          kv(t("total"), money(rd.total != null ? rd.total : (r.items || []).reduce(function (a, x) { return a + num(x.v); }, 0))) +
          (r.note ? kv("কারণ", esc(r.note)) : "") +
          '<div class="acts">' +
          (can("ret", 2) && (flag("edit") || isOwner()) ? '<button class="btn ghost" id="rtEdit" type="button">' + t("edit") + "</button>" : "") +
          (can("ret", 2) && (flag("del") || isOwner()) ? '<button class="btn danger" id="rtDel" type="button">' + t("del") + "</button>" : "") +
          '<button class="btn ghost" id="rtClose" type="button">' + t("close") + "</button></div>",
          function (m) {
            $("#rtClose", m).onclick = U.closeModal;
            var e = $("#rtEdit", m);
            if (e) e.onclick = function () {
              var inv = (r.k === "s" ? D().s : D().p).find(function (x) { return x.id === r.ref; });
              U.closeModal();
              if (inv) U.returnDialog(r.k, inv, r); else toast("মূল ইনভয়েজ পাওয়া যায়নি", true);
            };
            var d = $("#rtDel", m);
            if (d) d.onclick = function () {
              U.confirmDlg(t("confirmDelete")).then(function (ok) {
                if (!ok) return;
                S.del("r", r.id).then(function () { U.closeModal(); toast("মুছে ফেলা হয়েছে"); U.rerender(); });
              });
            };
          });
      };
    });
  });

  /* ================= টাকার হিসাব ================= */
  screen("money", "money", function (el) {
    var canW = can("money", 2);
    var bal = H.allBalances(D(), U.branchId());
    var pos = H.businessPosition(D(), null, { branchId: U.branchId() });
    var dues = H.duesList(D(), U.branchId());
    el.innerHTML =
      '<div class="grid2">' + Object.keys(bal).filter(function (k) { return k !== "_total"; }).map(function (k) {
        return '<div class="stat"><div class="lb">' + esc(k) + '</div><div class="vl">' + money(bal[k]) + "</div></div>";
      }).join("") + "</div>" +
      '<div class="card"><h3>ব্যবসার অবস্থা (সংক্ষেপ)</h3>' +
      kv("মোট ক্যাশ", money(pos.cashTotal)) + kv("স্টক মূল্য", money(pos.stockVal)) + kv("সম্পদ মূল্য", money(pos.assetVal)) +
      kv("পাওনা", money(pos.receivable)) + kv("দেনা", money(pos.payable)) + kv("ঋণের বাকি", money(pos.loanOutstanding)) +
      kv("নিট সম্পদ", money(pos.netAssets)) + kv("সঞ্চিত লাভ/ক্ষতি", money(pos.result), pos.result >= 0 ? "ok" : "bad") +
      '<button class="btn ghost sm" id="mPos" type="button">বিস্তারিত রিপোর্ট</button></div>' +
      (canW ? '<div class="card"><h3>নতুন লেনদেন (জমা / উত্তোলন / ট্রান্সফার)</h3>' +
        '<div class="row"><label>' + t("date") + '<input type="date" id="tD" value="' + U.today() + '"></label>' +
        '<label>ধরন<select id="tK"><option value="inv">মালিকের বিনিয়োগ জমা (+)</option><option value="draw">মালিকের উত্তোলন / বিনিয়োগ ফেরত (−)</option><option value="in">অন্য জমা (+)</option><option value="out">অন্য উত্তোলন (−)</option><option value="tr">ট্রান্সফার</option></select></label>' +
        '<label>মাধ্যম / কোথা থেকে<select id="tM">' + U.mediumOptions("নগদ") + "</select></label>" +
        '<label>গন্তব্য (শুধু ট্রান্সফারে)<select id="tTo">' + U.mediumOptions("ব্যাংক") + "</select></label>" +
        '<label>' + t("amount") + '<input type="number" id="tA" min="0" step="any"></label>' +
        /* v1.0.26: কোন শাখার লেনদেন তা এখানেই বাছা হয় */
        U.branchFieldHTML("tBr", U.writeBranch()) +
        '<label>' + t("note") + '<input id="tN"></label></div>' +
        '<button class="btn block" id="tSave" type="button">লেনদেন সংরক্ষণ</button></div>' : "") +
      '<div class="card"><h3>ক্রেতার কাছে পাওনা</h3><div id="mRecv"></div></div>' +
      '<div class="card"><h3>সরবরাহকারীকে দেনা</h3><div id="mPay"></div></div>' +
      '<div class="card"><h3>সব লেনদেন</h3><div id="mTx"></div></div>';
    function dueList(box, items) {
      $(box, el).innerHTML = items.length ? items.map(function (x) {
        return '<div class="list-item" data-due="' + x.k + ":" + x.id + '"><div class="grow"><div class="t1">' + esc(x.who) + " (" + esc(x.no) + ')</div><div class="t2">' + esc(x.d) + (x.ph ? " • " + esc(x.ph) : "") + " • মোট " + money(x.total) + " • পরিশোধিত " + money(x.paid) + '</div></div><div class="amt warn-t">' + money(x.absDue) + "</div></div>";
      }).join("") : '<p class="empty">' + t("noData") + "</p>";
    }
    dueList("#mRecv", dues.receivable || []);
    dueList("#mPay", dues.payable || []);
    $all("[data-due]", el).forEach(function (n) {
      n.onclick = function () {
        var p = n.getAttribute("data-due").split(":");
        U.invoiceDetail(p[0], p[1]);
      };
    });
    var txLimit = 60;
    function drawTx() {
      /* v1.0.26: সীমাবদ্ধ সদস্য শুধু নিজের শাখার লেনদেন দেখবেন */
      var all = (D().t || []).filter(function (x) { return S.canBranch(x.branchId); }).slice().sort(function (a, b) { return String(b.d).localeCompare(String(a.d)); });
      var list = all.slice(0, txLimit);
      $("#mTx", el).innerHTML = (list.length ? list.map(function (x) {
        var ed = H.txEditable(x) && canW && (flag("edit") || isOwner());
        return '<div class="list-item"><div class="grow"><div class="t1">' + esc(x.n || "") + '</div><div class="t2">' + esc(x.d) + " • " + esc(x.m) + " • " + esc(H.RK_LABEL[x.rk] || x.rk) + '</div></div><div class="amt ' + (x.k === "in" ? "ok" : "bad") + '">' + (x.k === "in" ? "+" : "−") + money(x.a) + "</div>" +
          (ed ? '<button type="button" class="btn ghost sm" data-tedit="' + x.id + '">' + t("edit") + "</button>" : "") +
          (ed && (flag("del") || isOwner()) ? delBtn("t", x.id) : "") + "</div>";
      }).join("") : '<p class="empty">' + t("noData") + "</p>") +
        (all.length > txLimit ? '<button type="button" class="btn ghost block" data-txmore>আরো দেখুন (' + fmt(txLimit) + " / " + fmt(all.length) + ")</button>" : "");
      var more = $("[data-txmore]", el);
      if (more) more.onclick = function () { txLimit += 60; drawTx(); };
      bindDeletes(el, function () { U.rerender(); });
      $all("[data-tedit]", el).forEach(function (b) {
        b.onclick = function () {
          var x = (D().t || []).find(function (y) { return y.id === b.getAttribute("data-tedit"); });
          U.openModal("<h3>লেনদেন এডিট</h3>" +
            '<label>' + t("date") + '<input type="date" id="teD" value="' + esc(x.d) + '"></label>' +
            '<label>' + t("medium") + '<select id="teM">' + U.mediumOptions(x.m) + "</select></label>" +
            '<label>' + t("amount") + '<input type="number" id="teA" min="0" step="any" value="' + esc(x.a) + '"></label>' +
            /* v1.0.26: এডিটে শাখা বদলানো যায় (ট্রান্সফারের জোড়া একসঙ্গে সরে) */
            U.branchFieldHTML("teBr", H.branchOf(x)) +
            '<label>' + t("note") + '<input id="teN" value="' + esc(x.n || "") + '"></label>' +
            '<div class="acts"><button class="btn ghost" id="teC" type="button">' + t("cancel") + '</button><button class="btn" id="teGo" type="button">' + t("save") + "</button></div>",
            function (m) {
              $("#teC", m).onclick = U.closeModal;
              $("#teGo", m).onclick = function () {
                confirmFuture(val(m, "#teD")).then(function (fok) {
                  if (!fok) return;
                  S.editTx(x.id, { d: val(m, "#teD"), medium: val(m, "#teM"), a: numVal(m, "#teA"), n: val(m, "#teN"), branchId: U.branchVal(m, "#teBr", H.branchOf(x)) })
                    .then(function (res) { if (showResult(res)) { U.closeModal(); U.rerender(); } });
                });
              };
            });
        };
      });
    }
    drawTx();
    $("#mPos", el).onclick = function () { go("reportPosition", {}); };
    var save = $("#tSave", el);
    if (save) save.onclick = function () {
      confirmFuture(val(el, "#tD")).then(function (fok) {
        if (!fok) return;
        S.addManualTx({ d: val(el, "#tD"), kind: val(el, "#tK"), medium: val(el, "#tM"), to: val(el, "#tTo"), amount: numVal(el, "#tA"), n: val(el, "#tN"), branchId: U.branchVal(el, "#tBr") })
          .then(function (res) { if (showResult(res)) U.rerender(); });
      });
    };
  });

  /* ================= ক্যাশ বুক ================= */
  screen("cashbook", "cashbook", function (el) {
    /* v1.0.7: ক্যাশবুকও প্রতি-পেজ পরিসর (ডিফল্ট আজ, চালু বোতামে চিহ্ন + সতর্ক লাইন) */
    el.innerHTML = U.rangeBar("cash") +
      '<div class="card noprint"><label>' + t("medium") + '<select id="cbM"><option value="সব">' + t("all") + "</option>" + U.mediumOptions("") + "</select></label></div>" +
      '<div id="cbBody"></div>' + U.reportActions(t("cashbook"), null, null, null, true);
    var cb = null;
    function cbRange() { var r = U.getRange("cash"); return { from: r.from || "1900-01-01", to: r.to || U.today() }; }
    function draw() {
      var r = cbRange();
      cb = H.cashBook(D(), r.from, r.to, val(el, "#cbM"), { branchId: U.branchId() });
      $("#cbBody", el).innerHTML = '<div class="card">' +
        kv("পূর্বের জের", money(cb.opening)) + kv("মোট জমা", money(cb.totalIn)) + kv("মোট খরচ", money(cb.totalOut)) + kv("শেষ জের", money(cb.closing)) +
        tableHTML([{ t: t("date") }, { t: t("note") }, { t: t("medium") }, { t: "জমা", num: true }, { t: "খরচ", num: true }, { t: "জের", num: true }],
          (cb.rows || []).map(function (r) {
            return "<tr><td>" + esc(r.d) + "</td><td>" + esc(r.n) + "</td><td>" + esc(r.m) + '</td><td class="num">' + (r.in ? money(r.in) : "") + '</td><td class="num">' + (r.out ? money(r.out) : "") + '</td><td class="num">' + money(r.balance) + "</td></tr>";
          }),
          '<tr class="total"><td colspan="3">মোট</td><td class="num">' + money(cb.totalIn) + '</td><td class="num">' + money(cb.totalOut) + '</td><td class="num">' + money(cb.closing) + "</td></tr>") +
        (cb.byMedium ? "<h3>মাধ্যমভিত্তিক শেষ জের</h3>" + cb.byMedium.map(function (m) { return kv(m.medium, money(m.closing)); }).join("") : "") +
        "</div>";
    }
    draw();
    U.bindRange(el, "cash", draw);
    $("#cbM", el).addEventListener("change", draw);
    function cbLines() {
      var lines = [{ l: "পূর্বের জের", r: money(cb.opening) }, { sep: true },
        { cols: [{ t: "তারিখ", w: 0.14 }, { t: "নোট", w: 0.3 }, { t: "মাধ্যম", w: 0.14 }, { t: "জমা", w: 0.14, align: "right" }, { t: "খরচ", w: 0.14, align: "right" }, { t: "জের", w: 0.14, align: "right" }], bold: true }];
      (cb.rows || []).forEach(function (r) { lines.push({ cols: [{ t: r.d, w: 0.14 }, { t: r.n, w: 0.3 }, { t: r.m, w: 0.14 }, { t: r.in ? money(r.in) : "", w: 0.14, align: "right" }, { t: r.out ? money(r.out) : "", w: 0.14, align: "right" }, { t: money(r.balance), w: 0.14, align: "right" }] }); });
      lines.push({ sep: true });
      lines.push({ l: "মোট জমা " + money(cb.totalIn) + " • মোট খরচ " + money(cb.totalOut), r: money(cb.closing), bold: true });
      return lines;
    }
    function cbPaper() {
      return U.paperWrap(t("cashbook"), cbRange().from + " → " + cbRange().to,
        kv("পূর্বের জের", money(cb.opening)) + kv("মোট জমা", money(cb.totalIn)) + kv("মোট খরচ", money(cb.totalOut)) + kv("শেষ জের", money(cb.closing)) +
        tableHTML([{ t: t("date") }, { t: t("note") }, { t: t("medium") }, { t: "জমা", num: true }, { t: "খরচ", num: true }, { t: "জের", num: true }],
          (cb.rows || []).map(function (r) { return "<tr><td>" + esc(r.d) + "</td><td>" + esc(r.n) + "</td><td>" + esc(r.m) + '</td><td class="num">' + (r.in ? money(r.in) : "") + '</td><td class="num">' + (r.out ? money(r.out) : "") + '</td><td class="num">' + money(r.balance) + "</td></tr>"; }),
          '<tr class="total"><td colspan="3">মোট</td><td class="num">' + money(cb.totalIn) + '</td><td class="num">' + money(cb.totalOut) + '</td><td class="num">' + money(cb.closing) + "</td></tr>"));
    }
    U.bindReportActions(el, t("cashbook"), cbLines, cbPaper, "cashbook.pdf", function () {
      var out = [[{ v: t("cashbook"), bold: true }], [{ v: cbRange().from + " → " + cbRange().to }], [],
        [{ v: "তারিখ", bold: true }, { v: "নোট", bold: true }, { v: "মাধ্যম", bold: true }, { v: "জমা", bold: true }, { v: "খরচ", bold: true }, { v: "জের", bold: true }]];
      (cb.rows || []).forEach(function (r) { out.push([r.d, r.n, r.m, num(r.in), num(r.out), num(r.balance)]); });
      out.push([{ v: "মোট", bold: true }, "", "", { v: num(cb.totalIn), bold: true }, { v: num(cb.totalOut), bold: true }, { v: num(cb.closing), bold: true }]);
      return { filename: "cashbook.xlsx", sheets: [{ name: "ক্যাশ বই", rows: out, widths: [14, 34, 14, 16, 16, 16] }] };
    });
  });

  /* ================= দিনের ক্যাশ মেলানো (v1.0.13) ================= */
  screen("cashClose", "দিনের ক্যাশ মেলানো", function (el) {
    var canW = can("money", 2);
    el.innerHTML =
      '<div class="card"><h3>দিনের ক্যাশ মেলানো</h3>' +
      '<p class="small muted">দিন শেষে ক্যাশ গুনে বসান — হিসাবের নগদের সঙ্গে পার্থক্য দেখাবে। পার্থক্য নিজে থেকে ক্যাশ বদলায় না; চাইলে পরে "সমন্বয় এন্ট্রি" দিয়ে মেলাতে পারবেন।</p>' +
      '<div class="row"><label>' + t("date") + '<input type="date" id="ccD" value="' + U.today() + '"></label>' +
      (H.hasBranches(D()) ? '<label>শাখা<select id="ccBr">' + U.branchOptions(U.writeBranch(), false) + "</select></label>" : "") +
      '<label>গোনা নগদ (৳)<input type="number" id="ccCounted" min="0" step="any"></label></div>' +
      '<div id="ccPreview"></div>' +
      '<label>' + t("note") + '<input id="ccNote" placeholder="যেমন: রাত ৯টায় গোনা"></label>' +
      (canW ? '<button class="btn block" id="ccSave" type="button">মেলানো সংরক্ষণ</button>' : "") + "</div>" +
      '<div class="card"><h3>আগের মেলানো</h3><div id="ccList"></div></div>';
    function curBranch() { return $("#ccBr", el) ? val(el, "#ccBr") : H.MAIN_BRANCH; }
    function drawPreview() {
      var d = val(el, "#ccD") || U.today();
      var exp = H.expectedCash(D(), curBranch(), d);
      var counted = numVal(el, "#ccCounted");
      var diff = Math.round((counted - exp.expected) * 100) / 100;
      var hasCounted = $("#ccCounted", el).value !== "";
      $("#ccPreview", el).innerHTML =
        kv("হিসাবের নগদ (প্রত্যাশিত)", money(exp.expected)) +
        (hasCounted ? kv("পার্থক্য", diff === 0 ? "মিলেছে ✔" : (diff > 0 ? "বেশি " : "কম ") + money(Math.abs(diff)), diff === 0 ? "ok" : "bad") : "");
    }
    function drawList() {
      var list = (D().cashClosings || []).slice().sort(function (a, b) { return String(b.d).localeCompare(String(a.d)); });
      var sc = U.branchId();
      if (sc != null) list = list.filter(function (c) { return H.inBranchScope(c.branchId || H.MAIN_BRANCH, sc); });
      $("#ccList", el).innerHTML = list.length ? list.map(function (c) {
        var diffBadge = c.diff === 0 ? '<span class="badge ok">মিলেছে</span>' : '<span class="badge ' + (c.diff > 0 ? "ok" : "bad") + '">' + (c.diff > 0 ? "বেশি " : "কম ") + money(Math.abs(c.diff)) + "</span>";
        return '<div class="list-item stack"><div class="grow"><div class="t1">' + esc(c.d) + (H.hasBranches(D()) ? " • " + esc(H.branchName(D(), c.branchId)) : "") + " " + diffBadge + '</div><div class="t2">হিসাবের নগদ ' + money(c.expected) + " • গোনা " + money(c.counted) + (c.by ? " • " + esc(c.by) : "") + (c.note ? " • " + esc(c.note) : "") + (c.adjustedTxId ? ' <span class="badge">সমন্বয় দেওয়া হয়েছে</span>' : "") + "</div></div>" +
          '<div class="row-acts">' +
          (canW && (flag("edit") || isOwner()) ? '<button type="button" class="btn ghost sm" data-ccedit="' + c.id + '">' + t("edit") + "</button>" : "") +
          (canW && c.diff !== 0 && !c.adjustedTxId ? '<button type="button" class="btn ghost sm" data-ccadj="' + c.id + '">সমন্বয় এন্ট্রি</button>' : "") +
          (canW && (flag("del") || isOwner()) ? delBtn("cashClosings", c.id) : "") + "</div></div>";
      }).join("") : '<p class="empty">' + t("noData") + "</p>";
      bindDeletes(el, drawList);
      /* v1.0.26: মেলানো এডিট — শাখা ভুল হলে এখান থেকে সরানো যায় */
      $all("[data-ccedit]", el).forEach(function (b) {
        b.onclick = function () {
          var c = (D().cashClosings || []).find(function (x) { return x.id === b.getAttribute("data-ccedit"); });
          if (!c) return;
          U.openModal("<h3>ক্যাশ মেলানো এডিট</h3>" +
            '<label>' + t("date") + '<input type="date" id="ceD" value="' + esc(c.d) + '"></label>' +
            U.branchFieldHTML("ceBr", H.branchOf(c)) +
            '<label>গোনা নগদ (৳)<input type="number" id="ceCounted" min="0" step="any" value="' + esc(c.counted) + '"></label>' +
            '<label>' + t("note") + '<input id="ceNote" value="' + esc(c.note || "") + '"></label>' +
            '<p class="small muted">শাখা বা তারিখ বদলালে হিসাবের নগদ আবার হিসাব হবে; সমন্বয় এন্ট্রি থাকলে সেটাও নতুন হিসাব অনুযায়ী বদলাবে।</p>' +
            '<div class="acts"><button class="btn ghost" id="ceC" type="button">' + t("cancel") + '</button><button class="btn" id="ceGo" type="button">' + t("save") + "</button></div>",
            function (m) {
              $("#ceC", m).onclick = U.closeModal;
              $("#ceGo", m).onclick = function () {
                confirmFuture(val(m, "#ceD")).then(function (fok) {
                  if (!fok) return;
                  S.editCashClosing(c.id, { d: val(m, "#ceD"), branchId: U.branchVal(m, "#ceBr", H.branchOf(c)), counted: numVal(m, "#ceCounted"), note: val(m, "#ceNote") })
                    .then(function (res) { if (showResult(res)) { U.closeModal(); drawList(); drawPreview(); } });
                });
              };
            });
        };
      });
      $all("[data-ccadj]", el).forEach(function (b) {
        b.onclick = function () {
          var c = (D().cashClosings || []).find(function (x) { return x.id === b.getAttribute("data-ccadj"); });
          U.confirmDlg("সমন্বয় এন্ট্রি দেবেন? নগদে " + (c.diff > 0 ? "+" : "−") + money(Math.abs(c.diff)) + " যোগ/বাদ হবে (\"ক্যাশ মেলানো সমন্বয়\" নামে)।").then(function (ok) {
            if (!ok) return;
            S.cashClosingAdjustment(c.id).then(function (res) { if (showResult(res)) { toast("সমন্বয় এন্ট্রি হয়েছে"); drawList(); drawPreview(); } });
          });
        };
      });
    }
    drawPreview(); drawList();
    $("#ccD", el).addEventListener("change", drawPreview);
    var brSel = $("#ccBr", el); if (brSel) brSel.addEventListener("change", drawPreview);
    $("#ccCounted", el).addEventListener("input", drawPreview);
    var save = $("#ccSave", el);
    if (save) save.onclick = function () {
      if ($("#ccCounted", el).value === "") { toast("গোনা নগদ বসান", true); return; }
      S.addCashClosing({ d: val(el, "#ccD"), branchId: curBranch(), counted: numVal(el, "#ccCounted"), note: val(el, "#ccNote") })
        .then(function (res) { if (showResult(res)) { toast("মেলানো সংরক্ষণ হয়েছে"); $("#ccCounted", el).value = ""; $("#ccNote", el).value = ""; drawList(); drawPreview(); } });
    };
  });

  /* ================= লেজার ================= */
  screen("ledger", "ledger", function (el, params) {
    var kind = params.kind || "s";
    var currentName = "";
    el.innerHTML =
      U.rangeBar("led") +
      '<div class="card"><div class="seg"><button type="button" data-lk="s" class="' + (kind === "s" ? "on" : "") + '">ক্রেতা</button><button type="button" data-lk="p" class="' + (kind === "p" ? "on" : "") + '">সরবরাহকারী</button></div>' +
      (can("ledger", 2) ? '<div class="fab-row"><button class="btn" id="lAddParty" type="button">' + (kind === "s" ? "＋ নতুন ক্রেতা" : "＋ নতুন সরবরাহকারী") + "</button></div>" : "") +
      '<label>নাম বা মোবাইল দিয়ে খুঁজুন<input id="lQ" type="search" placeholder="নাম / 018…"></label><div id="lHits"></div></div>' +
      '<div id="lBody"></div>' +
      '<div class="card"><h3>সবার বাকির সারাংশ</h3>' +
      '<label>সাজানো<select id="lSort">' +
      '<option value="dueDesc">বকেয়া: বড় → ছোট</option>' +
      '<option value="dueAsc">বকেয়া: ছোট → বড়</option>' +
      '<option value="lastDesc">শেষ লেনদেন: নতুন → পুরনো</option>' +
      '<option value="lastAsc">শেষ লেনদেন: পুরনো → নতুন</option>' +
      "</select></label><div id=\"lSum\"></div></div>";
    var ledLimit = PAGE_SIZE;
    /* v1.0.12: সাজানোর পছন্দ সেটিংসে মনে থাকে */
    var ledSort = (U.settings && U.settings().ledgerSort) || "dueDesc";
    if (["dueDesc", "dueAsc", "lastDesc", "lastAsc"].indexOf(ledSort) < 0) ledSort = "dueDesc";
    $("#lSort", el).value = ledSort;
    $("#lSort", el).addEventListener("change", function () {
      ledSort = $("#lSort", el).value;
      ledLimit = PAGE_SIZE;
      if (S.updateSettings) S.updateSettings({ ledgerSort: ledSort });
      drawSum();
    });
    /* v1.0.13: লেজার শাখা-দৃশ্য — উপরের শাখা সিলেক্টর অনুযায়ী */
    function scopeLabel() {
      var sc = U.branchId();
      if (!sc) return "সব শাখা মিলিয়ে";
      if (Array.isArray(sc)) return sc.map(function (id) { return H.branchName(D(), id); }).join(", ") + " মিলিয়ে";
      return H.branchName(D(), sc);
    }
    function summaryRows() {
      var rows = H.partySummary(D(), kind, U.branchId());
      /* শুধু তালিকায় থাকা (এখনো লেনদেন হয়নি) পার্টিও সারাংশে দেখাবে —
       * নইলে লেজার থেকে যোগ করা নতুন পার্টি তালিকায় আসে না।
       * অন্য শাখায় লেনদেন থাকা পার্টিকে এই শাখায় ০ বকেয়া দেখানো হবে না। */
      var seen = {};
      rows.forEach(function (r) { seen[H.nk(r.n)] = 1; });
      var anywhere = {};
      H.partySummary(D(), kind).forEach(function (r) { anywhere[H.nk(r.n)] = 1; });
      (D().parties || []).forEach(function (p) {
        var pk = p.kind === "supplier" ? "p" : p.kind === "both" ? kind : "s";
        if (pk !== kind || !p.name || seen[H.nk(p.name)] || anywhere[H.nk(p.name)]) return;
        seen[H.nk(p.name)] = 1;
        rows.push({ k: kind, n: p.name, ph: p.ph || "", ad: p.ad || "", due: 0, tot: 0, count: 0, lastDate: "" });
      });
      return H.sortPartyRows ? H.sortPartyRows(rows, ledSort) : rows;
    }
    function drawSum() {
      var rows = summaryRows();
      var shown = rows.slice(0, ledLimit);
      $("#lSum", el).innerHTML = (H.hasBranches(D()) ? '<p class="small muted">শাখা: ' + esc(scopeLabel()) + "</p>" : "") + tableHTML(
        [{ t: t("name") }, { t: t("mobile") }, { t: "শেষ লেনদেন" }, { t: "মোট লেনদেন", num: true }, { t: t("due"), num: true }, { t: "" }],
        shown.map(function (r, i) {
          return "<tr><td>" + esc(r.n) + "</td><td>" + esc(r.ph || "") + "</td><td>" + esc(r.lastDate || "—") + '</td><td class="num">' + money(r.tot) + '</td><td class="num">' + money(r.due) +
            '</td><td><button type="button" class="btn ghost sm" data-led="' + i + '">লেজার</button>' +
            (feat("khataEntry") && can("ledger", 2) ? '<button type="button" class="btn ghost sm" data-khata="' + i + '">✍ এন্ট্রি</button>' : "") + "</td></tr>";
        }),
        '<tr class="total"><td colspan="3">মোট (' + fmt(rows.length) + ' জন)</td><td class="num">' + money(rows.reduce(function (a, r) { return a + num(r.tot); }, 0)) + '</td><td class="num">' + money(rows.reduce(function (a, r) { return a + num(r.due); }, 0)) + '</td><td></td></tr>') +
        (rows.length > ledLimit ? '<button type="button" class="btn ghost block" id="lMore">আরো দেখুন (' + fmt(ledLimit) + " / " + fmt(rows.length) + ")</button>" : "");
      var more = $("#lMore", el);
      if (more) more.onclick = function () { ledLimit += PAGE_SIZE; drawSum(); };
      $all("[data-led]", el).forEach(function (b) {
        b.onclick = function () { showLedger(rows[num(b.getAttribute("data-led"))].n, true); };
      });
      $all("[data-khata]", el).forEach(function (b) {
        b.onclick = function () {
          var r = rows[num(b.getAttribute("data-khata"))];
          go("khataForm", { k: kind, name: r.n, ph: r.ph || "" });
        };
      });
    }
    function findPartyByName(name) {
      var nk = H.nk(name || "");
      var sum = H.partySummary(D(), kind).find(function (r) { return H.nk(r.n) === nk; });
      if (sum) return { n: sum.n, ph: sum.ph || "" };
      var reg = (D().parties || []).find(function (p) { return H.nk(p.name || "") === nk; });
      if (reg) return { n: reg.name, ph: reg.ph || "", id: reg.id };
      return null;
    }
    function findPartyByPhone(ph) {
      if (H.partyByMobile) {
        var ex = H.partyByMobile(D(), ph, kind);
        return ex ? { n: ex.name, ph: ex.ph || "" } : null;
      }
      var key = phoneKey(ph);
      if (!key) return null;
      var sum = H.partySummary(D(), kind).find(function (r) { return r.ph && phoneKey(r.ph) === key; });
      if (sum) return { n: sum.n, ph: sum.ph || "" };
      var reg = (D().parties || []).find(function (p) { return p.ph && phoneKey(p.ph) === key; });
      if (reg) return { n: reg.name, ph: reg.ph || "", id: reg.id };
      return null;
    }
    function createParty(rec) {
      return S.put("parties", rec).then(function () { return { ok: true }; });
    }
    function addPartyForm() {
      var isS = kind === "s";
      U.openModal("<h3>" + (isS ? "নতুন ক্রেতা" : "নতুন সরবরাহকারী") + "</h3>" +
        '<label>নাম<input id="lpN" autocomplete="off"></label>' +
        '<div class="row"><label>' + t("mobile") + '<input id="lpPh" type="tel" inputmode="tel"></label>' +
        '<label>' + t("address") + '<input id="lpAd"></label></div>' +
        '<div class="row"><label>শুরুর বকেয়া (৳, থাকলে)<input id="lpOpen" type="number" min="0" step="any"></label>' +
        '<label>বকেয়ার তারিখ<input id="lpD" type="date" value="' + U.today() + '"></label>' +
        /* v1.0.26: শুরুর বকেয়া কোন শাখার তা এখানেই বাছা হয় */
        U.branchFieldHTML("lpBr", U.writeBranch()) + "</div>" +
        '<p class="small muted">' + (isS ? "ক্রেতা আগে থেকে যত টাকা দেনা আছেন, তা শুরুর বকেয়ায় দিন — লেজারে যোগ হয়ে যাবে।" : "সরবরাহকারীকে আগে থেকে যত দেনা আছে, তা শুরুর বকেয়ায় দিন — লেজারে যোগ হয়ে যাবে।") + "</p>" +
        '<div id="lpMsg" class="bad small"></div>' +
        '<div class="acts"><button class="btn ghost" id="lpC" type="button">' + t("cancel") + '</button><button class="btn" id="lpGo" type="button">' + t("save") + "</button></div>",
        function (m) {
          $("#lpC", m).onclick = U.closeModal;
          $("#lpGo", m).onclick = function () {
            var name = H.nm(val(m, "#lpN"));
            var ph = H.nm(val(m, "#lpPh")), ad = H.nm(val(m, "#lpAd"));
            var openAmt = numVal(m, "#lpOpen"), d = val(m, "#lpD") || U.today();
            var msg = $("#lpMsg", m);
            if (!name) { msg.textContent = "নাম দিন।"; return; }
            if (openAmt < 0) { msg.textContent = "শুরুর বকেয়া ঋণাত্মক হতে পারে না।"; return; }
            if (openAmt > 0 && H.isMonthLocked(D(), d)) { msg.textContent = H.monthOf(d) + " মাস লক করা আছে — বকেয়ার তারিখ বদলান।"; return; }
            confirmFuture(d).then(function (fok) {
              if (!fok) return;
              var existing = findPartyByName(name);
              var proceed = function (canonical, needCreate, separateParty) {
                var afterParty = function () {
                  if (!(openAmt > 0)) {
                    U.closeModal(); toast("পার্টি যোগ হয়েছে ✔"); drawSum(); showLedger(canonical, true);
                    return;
                  }
                  S.addKhataEntry({
                    k: kind, who: canonical, ph: ph, dir: isS ? "give" : "receive",
                    a: openAmt, d: d, n: "শুরুর বকেয়া", branchId: U.branchVal(m, "#lpBr"),
                    /* আলাদা পার্টিই চাইলে স্টোরের মোবাইল-ভিত্তিক অটো-মিল বন্ধ */
                    forceParty: !!separateParty
                  }).then(function (res) {
                    if (showResult(res, "পার্টি ও শুরুর বকেয়া যোগ হয়েছে ✔")) {
                      U.closeModal(); drawSum();
                      showLedger(res.entry && res.entry.who ? res.entry.who : canonical, true);
                    }
                  });
                };
                if (!needCreate) { afterParty(); return; }
                createParty({ id: H.uid(), name: canonical, ph: ph, ad: ad, kind: isS ? "customer" : "supplier" }).then(function (res) {
                  if (res && res.ok === false) { showResult(res); return; }
                  afterParty();
                }).catch(function (err) { toast(String(err && err.message || err), true); });
              };
              if (existing) {
                U.confirmDlg("এই নামে পার্টি আগেই আছে (" + existing.n + ") — ওই পার্টিতেই শুরুর বকেয়া যোগ হবে?").then(function (ok) {
                  if (!ok) { msg.textContent = "নাম বদলে দিন, অথবা আগের পার্টিতেই যোগ করুন।"; return; }
                  proceed(existing.n, false);
                });
                return;
              }
              var byPhone = ph ? findPartyByPhone(ph) : null;
              if (byPhone && H.nk(byPhone.n) !== H.nk(name)) {
                U.confirmDlg("এই মোবাইলে " + byPhone.n + " আছে — ওই পার্টিতেই যোগ হবে?").then(function (ok) {
                  if (ok) proceed(byPhone.n, false, false);
                  else proceed(name, true, true);
                });
                return;
              }
              proceed(name, true, false);
            });
          };
        });
    }
    var addBtn = $("#lAddParty", el);
    if (addBtn) addBtn.onclick = addPartyForm;
    function showLedger(name, scroll) {
      currentName = name;
      var rng = getRange("led");
      var scope = U.branchId();
      var led = H.partyLedger(D(), kind, name, rng.from, rng.to, scope);
      var branchNote = "";
      if (!led) {
        /* শুধু তালিকায় থাকা পার্টির খালি লেজার (এখনো লেনদেন হয়নি) */
        var reg = (D().parties || []).find(function (p) { return H.nk(p.name || "") === H.nk(name); });
        var combined = scope ? H.partyLedger(D(), kind, name, rng.from, rng.to) : null;
        if (!reg && !combined) { toast("লেজার পাওয়া যায়নি", true); return; }
        if (combined) branchNote = "এই শাখায় কোনো লেনদেন নেই — অন্য শাখায় লেনদেন আছে।";
        led = { k: kind, name: reg ? reg.name : combined.name, ph: reg ? (reg.ph || "") : combined.ph, ad: reg ? (reg.ad || "") : combined.ad, opening: 0, hasOpening: false, rows: [], balance: 0, label: H.dueLabel(kind, 0, U.settings()) };
      }
      var showBranchCol = !scope && H.hasBranches(D());
      function rowDesc(r) { return r.t + (showBranchCol ? " • " + H.branchName(D(), r.branch) : ""); }
      var msg = H.dueMessage(D(), { k: kind, n: led.name, ph: led.ph, due: led.balance }, { branchId: typeof U.branchId() === "string" ? U.branchId() : null });
      var html = '<div class="card"><h3>' + esc(led.name) + (led.ph ? " • " + esc(led.ph) : "") + "</h3>" +
        (H.hasBranches(D()) ? kv("শাখা", esc(scopeLabel())) : "") +
        (branchNote ? '<p class="small muted">' + esc(branchNote) + "</p>" : "") +
        (led.hasOpening ? kv("পূর্বের জের", money(led.opening)) : "") +
        tableHTML([{ t: t("date") }, { t: "বিবরণ" }, { t: "নম্বর" }, { t: "দেনা (+)", num: true }, { t: "জমা (−)", num: true }, { t: "জের", num: true }],
          (led.rows || []).map(function (r, i) {
            return '<tr data-ledrow="' + i + '"><td>' + esc(r.d) + "</td><td>" + esc(rowDesc(r)) + "</td><td>" + esc(r.no) + '</td><td class="num">' + (r.dr ? money(r.dr) : "") + '</td><td class="num">' + (r.cr ? money(r.cr) : "") + '</td><td class="num">' + money(r.balance) + "</td></tr>";
          }),
          '<tr class="total"><td colspan="3">মোট</td><td class="num">' + money((led.rows || []).reduce(function (a, r) { return a + num(r.dr); }, 0)) + '</td><td class="num">' + money((led.rows || []).reduce(function (a, r) { return a + num(r.cr); }, 0)) + '</td><td class="num">' + money(led.balance) + "</td></tr>") +
        ((led.rows || []).length ? '<p class="small muted">সারিতে চাপ দিলে ইনভয়েজ খুলবে।</p>' : "") +
        kv("শেষ অবস্থা", esc(led.label)) +
        '<div class="acts noprint">' +
        (feat("khataEntry") && can("ledger", 2) ? '<button class="btn accent sm" id="lKhata" type="button">✍ ' + t("khataEntry") + "</button>" : "") +
        (led.ph && feat("whatsappDue") ? '<button class="btn sm" id="lWa" type="button">📣 ' + t("tagada") + " (WhatsApp)</button>" : "") +
        (led.ph && feat("sms") ? '<button class="btn ghost sm" id="lSms" type="button">' + t("tagada") + " (SMS)</button>" : "") +
        '<button class="btn ghost sm" id="lShare" type="button">↗ ' + t("reportShare") + "</button>" +
        '<button class="btn ghost sm" id="lPrint" type="button">🖨 ' + t("print") + "</button>" +
        '<button class="btn ghost sm" id="lPdf" type="button">⬇ ' + t("pdf") + "</button>" +
        '<button class="btn ghost sm" id="lXlsx" type="button">⬇ Excel</button>' +
        (led.ph ? '<button class="btn ghost sm" id="lCall" type="button">📞 কল</button>' : "") + "</div></div>";
      /* v1.0.27 (Phase 2, G/I): সরবরাহকারীর পাতায় বিলের ছবি ও বাকি ঘাটতি-দাবি */
      if (kind === "p") {
        var claims = H.pendingShortageClaims(D(), led.name);
        if (claims.length) {
          html += '<div class="card"><h3>ঘাটতির দাবি বাকি</h3>' + claims.map(function (c) {
            return '<div class="line"><span><b>' + esc(c.no) + "</b> • " + esc(c.d) + " — " + esc(c.claimNote) + '</span>' +
              (can("purchase", 2) ? '<button type="button" class="btn ghost sm" data-claim="' + esc(c.id) + '">দাবি মিটেছে</button>' : "") + "</div>";
          }).join("") + "</div>";
        }
        var bills = H.supplierBillPhotos(D(), led.name);
        if (bills.length) {
          html += '<div class="card"><h3>বিলের ছবি</h3>' + bills.map(function (b, bi) {
            var isData = String(b.billPhoto).indexOf("data:") === 0;
            return '<div class="line"><span>' + (isData ? '<img class="thumb" style="width:56px;height:56px;vertical-align:middle" src="' + esc(b.billPhoto) + '" alt=""> ' : "") +
              "<b>" + esc(b.no) + "</b> • " + esc(b.d) + " • " + money(b.total) + '</span>' +
              (isData ? '<button type="button" class="btn ghost sm" data-billphoto="' + bi + '">ছবি দেখুন</button>' : '<span class="small muted">ছবি আসেনি</span>') +
              /* v1.0.29 (খ৭): আর্কাইভ থেকে সরাসরি ক্রয়ের ইনভয়েজ */
              '<button type="button" class="btn ghost sm" data-billinv="' + bi + '">ইনভয়েজ খুলুন</button>' + "</div>";
          }).join("") + "</div>";
        }
      }
      $("#lBody", el).innerHTML = html;
      if (kind === "p") {
        $all("[data-claim]", el).forEach(function (b) {
          b.onclick = function () {
            S.setClaimSettled(b.getAttribute("data-claim"), true).then(function (res) {
              if (showResult(res, "দাবি মিটেছে ✔")) showLedger(led.name);
            });
          };
        });
        $all("[data-billphoto]", el).forEach(function (b) {
          b.onclick = function () {
            var bills2 = H.supplierBillPhotos(D(), led.name);
            var bb = bills2[num(b.getAttribute("data-billphoto"))];
            if (bb) U.openPhotoViewer(bb.billPhoto, "বিলের ছবি — " + bb.no);
          };
        });
        $all("[data-billinv]", el).forEach(function (b) {
          b.onclick = function () {
            var bills3 = H.supplierBillPhotos(D(), led.name);
            var bb = bills3[num(b.getAttribute("data-billinv"))];
            if (bb && bb.id) U.invoiceDetail("p", bb.id);
          };
        });
      }
      $all("[data-ledrow]", el).forEach(function (tr) {
        tr.onclick = function () {
          var r = (led.rows || [])[num(tr.getAttribute("data-ledrow"))];
          if (!r || !r.id) return;
          if (r.kind === "khata") {
            var e = (D().khata || []).find(function (x) { return x.id === r.id; });
            if (!e) return;
            U.openModal("<h3>" + esc(H.khataLabel(e)) + "</h3>" +
              kv(t("date"), esc(e.d)) + kv(t("amount"), money(e.a)) +
              (H.khataCashMoves(e.k, e.dir) ? kv(t("medium"), esc(e.m || "")) : "") +
              (e.n ? kv(t("note"), esc(e.n)) : "") +
              (e.photo ? '<img class="thumb" style="width:160px;height:160px" src="' + esc(e.photo) + '" alt="">' : "") +
              '<div class="acts"><button class="btn ghost" id="keClose" type="button">' + t("close") + "</button>" +
              (can("ledger", 2) ? '<button class="btn" id="keEdit" type="button">' + t("edit") + "</button>" : "") +
              (can("ledger", 2) ? '<button class="btn danger" id="keDel" type="button">' + t("del") + "</button>" : "") + "</div>",
              function (m) {
                $("#keClose", m).onclick = U.closeModal;
                var ed = $("#keEdit", m);
                if (ed) ed.onclick = function () { U.closeModal(); go("khataForm", { editId: e.id }); };
                var dl = $("#keDel", m);
                if (dl) dl.onclick = function () {
                  U.confirmDlg(t("confirmDelete")).then(function (ok) {
                    if (!ok) return;
                    S.deleteKhataEntry(e.id).then(function (res) {
                      if (showResult(res, "মুছে ফেলা হয়েছে")) { U.closeModal(); U.rerender(); }
                    });
                  });
                };
              });
            return;
          }
          U.invoiceDetail(kind, r.id);
        };
      });
      var lk = $("#lKhata", el);
      if (lk) lk.onclick = function () { go("khataForm", { k: kind, name: led.name, ph: led.ph || "" }); };
      var lsh = $("#lShare", el);
      if (lsh) lsh.onclick = function () {
        U.pdfShare("লেজার — " + led.name, ledLines(), "ledger.pdf", led.name + " — " + led.label);
      };
      function ledTotals() {
        return { dr: (led.rows || []).reduce(function (a, r) { return a + num(r.dr); }, 0), cr: (led.rows || []).reduce(function (a, r) { return a + num(r.cr); }, 0) };
      }
      function ledPaper() {
        var tt = ledTotals();
        return U.paperWrap("লেজার — " + led.name, (led.ph ? led.ph + " • " : "") + (H.hasBranches(D()) ? "শাখা: " + scopeLabel() + " • " : "") + rangeSubText("led"),
          (led.hasOpening ? kv("পূর্বের জের", money(led.opening)) : "") +
          tableHTML([{ t: t("date") }, { t: "বিবরণ" }, { t: "নম্বর" }, { t: "দেনা (+)", num: true }, { t: "জমা (−)", num: true }, { t: "জের", num: true }],
            (led.rows || []).map(function (r) { return "<tr><td>" + esc(r.d) + "</td><td>" + esc(rowDesc(r)) + "</td><td>" + esc(r.no) + '</td><td class="num">' + (r.dr ? money(r.dr) : "") + '</td><td class="num">' + (r.cr ? money(r.cr) : "") + '</td><td class="num">' + money(r.balance) + "</td></tr>"; }),
            '<tr class="total"><td colspan="3">মোট</td><td class="num">' + money(tt.dr) + '</td><td class="num">' + money(tt.cr) + '</td><td class="num">' + money(led.balance) + "</td></tr>") +
          kv("শেষ অবস্থা", esc(led.label)));
      }
      function ledLines() {
        var tt = ledTotals();
        var lines = [{ l: led.name + (led.ph ? " • " + led.ph : ""), r: "", bold: true }];
        if (H.hasBranches(D())) lines.push({ l: "শাখা: " + scopeLabel(), r: "" });
        if (led.hasOpening) lines.push({ l: "পূর্বের জের", r: money(led.opening) });
        lines.push({ sep: true });
        lines.push({ cols: [{ t: "তারিখ", w: 0.14 }, { t: "বিবরণ", w: 0.26 }, { t: "নম্বর", w: 0.14 }, { t: "দেনা", w: 0.15, align: "right" }, { t: "জমা", w: 0.15, align: "right" }, { t: "জের", w: 0.16, align: "right" }], bold: true });
        (led.rows || []).forEach(function (r) { lines.push({ cols: [{ t: r.d, w: 0.14 }, { t: rowDesc(r), w: 0.26 }, { t: r.no, w: 0.14 }, { t: r.dr ? money(r.dr) : "", w: 0.15, align: "right" }, { t: r.cr ? money(r.cr) : "", w: 0.15, align: "right" }, { t: money(r.balance), w: 0.16, align: "right" }] }); });
        lines.push({ sep: true });
        lines.push({ l: "মোট — দেনা " + money(tt.dr) + " • জমা " + money(tt.cr), r: money(led.balance), bold: true });
        lines.push({ l: "শেষ অবস্থা", r: led.label, bold: true });
        return lines;
      }
      $("#lPrint", el).onclick = function () { U.printHTML(ledPaper()); };
      $("#lPdf", el).onclick = function () { U.pdfDownload("লেজার — " + led.name, ledLines(), "ledger.pdf"); };
      $("#lXlsx", el).onclick = function () {
        var tt = ledTotals();
        var out = [[{ v: "লেজার — " + led.name, bold: true }], [{ v: (H.hasBranches(D()) ? "শাখা: " + scopeLabel() + " • " : "") + rangeSubText("led") }], [],
          [{ v: "তারিখ", bold: true }, { v: "বিবরণ", bold: true }, { v: "নম্বর", bold: true }, { v: "দেনা", bold: true }, { v: "জমা", bold: true }, { v: "জের", bold: true }]];
        (led.rows || []).forEach(function (r) { out.push([r.d, rowDesc(r), r.no, num(r.dr), num(r.cr), num(r.balance)]); });
        out.push([{ v: "মোট", bold: true }, "", "", { v: tt.dr, bold: true }, { v: tt.cr, bold: true }, { v: num(led.balance), bold: true }]);
        U.xlsxDownload("ledger.xlsx", [{ name: "লেজার", rows: out, widths: [14, 26, 16, 16, 16, 16] }]);
      };
      var wa = $("#lWa", el);
      if (wa) wa.onclick = function () { root.open(H.whatsappLink(led.ph, msg), "_blank"); };
      var sms = $("#lSms", el);
      if (sms) sms.onclick = function () { root.location.href = "sms:" + H.phoneIntl(led.ph) + "?body=" + encodeURIComponent(msg); };
      var call = $("#lCall", el);
      if (call) call.onclick = function () { root.location.href = "tel:" + H.phoneIntl(led.ph); };
      if (scroll) { var lb = $("#lBody", el); if (lb && lb.scrollIntoView) lb.scrollIntoView({ block: "start" }); }
    }
    U.bindRange(el, "led", function () { if (currentName) showLedger(currentName); });
    drawSum();
    if (params.name) showLedger(params.name, true);
    $all("[data-lk]", el).forEach(function (b) {
      b.onclick = function () { go("ledger", { kind: b.getAttribute("data-lk") }, true); };
    });
    $("#lQ", el).addEventListener("input", function (e) {
      var q = e.target.value.trim();
      var hits = q ? H.searchParties(D(), q, { kind: kind, limit: 10, branchId: U.branchId() }) : [];
      $("#lHits", el).innerHTML = hits.map(function (p, i) {
        return '<button type="button" class="btn ghost sm" data-hit="' + i + '" style="margin:2px">' + esc(p.name) + (p.ph ? " • " + esc(p.ph) : "") + " • বকেয়া " + money(p.due) + "</button>";
      }).join("");
      $all("[data-hit]", el).forEach(function (b) {
        b.onclick = function () { showLedger(hits[num(b.getAttribute("data-hit"))].name, true); };
      });
    });
  });

  /* ================= খরচের লেজার ================= */
  screen("expenseLedger", "expenseLedger", function (el) {
    el.innerHTML = U.rangeBar("exp") +
      '<div class="card noprint"><div class="row">' +
      '<label>খাত<select id="elH"><option value="সব">' + t("all") + "</option>" + U.headOptions("") + "</select></label>" +
      '<label>গ্রুপ<select id="elG"><option value="none">গ্রুপ ছাড়া</option><option value="day">দিন অনুযায়ী</option><option value="week">সপ্তাহ অনুযায়ী</option><option value="month" selected>মাস অনুযায়ী</option></select></label></div></div>' +
      '<div id="elBody"></div>' + U.reportActions(t("expenseLedger"), null, null, null, true);
    var led = null;
    function elScopeLabel() {
      var sc = U.branchId();
      if (!H.hasBranches(D())) return "";
      if (sc == null) return "সব শাখা মিলিয়ে";
      if (Array.isArray(sc)) return sc.map(function (id) { return H.branchName(D(), id); }).join(", ") + " মিলিয়ে";
      return H.branchName(D(), sc);
    }
    function draw() {
      var rng = getRange("exp");
      led = H.expenseLedger(D(), rng.from || "1900-01-01", rng.to || U.today(), {
        head: val(el, "#elH"), group: val(el, "#elG"), branchId: U.branchId()
      });
      $("#elBody", el).innerHTML =
        '<div class="card">' + (elScopeLabel() ? kv("শাখা", esc(elScopeLabel())) : "") + kv("লাভ-ক্ষতিতে যাওয়া খরচ", money(led.plTotal)) + kv("ক্রয় খরচসহ মোট", money(led.total)) +
        "<h3>খাত অনুযায়ী</h3>" + tableHTML([{ t: "খাত" }, { t: t("amount"), num: true }],
          (led.byHead || []).map(function (h) { return "<tr><td>" + esc(h.head) + '</td><td class="num">' + money(h.total) + "</td></tr>"; })) +
        ((led.groups || []).length ? "<h3>গ্রুপ অনুযায়ী</h3>" + tableHTML([{ t: "গ্রুপ" }, { t: t("amount"), num: true }],
          led.groups.map(function (g) { return "<tr><td>" + esc(g.label) + '</td><td class="num">' + money(g.total) + "</td></tr>"; })) : "") + "</div>" +
        '<div class="card"><h3>বিস্তারিত</h3>' + tableHTML(
          [{ t: t("date") }, { t: "খাত" }, { t: "উৎস" }, { t: "বিবরণ" }, { t: t("amount"), num: true }],
          (led.entries || []).map(function (e) {
            return "<tr><td>" + esc(e.d) + "</td><td>" + esc(e.h) + "</td><td>" + esc(e.src) + (e.ref ? " " + esc(e.ref) : "") + "</td><td>" + esc(e.det || "") + '</td><td class="num">' + money(e.a) + "</td></tr>";
          })) + "</div>";
    }
    draw();
    U.bindRange(el, "exp", draw);
    ["#elH", "#elG"].forEach(function (s) { $(s, el).addEventListener("change", draw); });
    function elTables() {
      return "<h3>খাত অনুযায়ী</h3>" + tableHTML([{ t: "খাত" }, { t: t("amount"), num: true }],
        (led.byHead || []).map(function (h) { return "<tr><td>" + esc(h.head) + '</td><td class="num">' + money(h.total) + "</td></tr>"; }),
        '<tr class="total"><td>মোট</td><td class="num">' + money(led.total) + "</td></tr>") +
        ((led.groups || []).length ? "<h3>গ্রুপ অনুযায়ী</h3>" + tableHTML([{ t: "গ্রুপ" }, { t: t("amount"), num: true }],
          led.groups.map(function (g) { return "<tr><td>" + esc(g.label) + '</td><td class="num">' + money(g.total) + "</td></tr>"; }),
          '<tr class="total"><td>মোট</td><td class="num">' + money(led.total) + "</td></tr>") : "") +
        "<h3>বিস্তারিত</h3>" + tableHTML([{ t: t("date") }, { t: "খাত" }, { t: "উৎস" }, { t: "বিবরণ" }, { t: t("amount"), num: true }],
          (led.entries || []).map(function (e) { return "<tr><td>" + esc(e.d) + "</td><td>" + esc(e.h) + "</td><td>" + esc(e.src) + (e.ref ? " " + esc(e.ref) : "") + "</td><td>" + esc(e.det || "") + '</td><td class="num">' + money(e.a) + "</td></tr>"; }),
          '<tr class="total"><td colspan="4">মোট</td><td class="num">' + money(led.total) + "</td></tr>");
    }
    U.bindReportActions(el, t("expenseLedger"), function () {
      var lines = [{ l: "মোট খরচ", r: money(led.total), bold: true }, { sep: true },
        { cols: [{ t: "খাত", w: 0.6 }, { t: "পরিমাণ", w: 0.4, align: "right" }], bold: true }];
      (led.byHead || []).forEach(function (h) { lines.push({ cols: [{ t: h.head, w: 0.6 }, { t: money(h.total), w: 0.4, align: "right" }] }); });
      lines.push({ sep: true }, { cols: [{ t: "তারিখ", w: 0.16 }, { t: "খাত", w: 0.24 }, { t: "উৎস", w: 0.2 }, { t: "বিবরণ", w: 0.2 }, { t: "পরিমাণ", w: 0.2, align: "right" }], bold: true });
      (led.entries || []).forEach(function (e) { lines.push({ cols: [{ t: e.d, w: 0.16 }, { t: e.h, w: 0.24 }, { t: e.src + (e.ref ? " " + e.ref : ""), w: 0.2 }, { t: e.det || "", w: 0.2 }, { t: money(e.a), w: 0.2, align: "right" }] }); });
      return lines;
    }, function () { return U.paperWrap(t("expenseLedger"), elScopeLabel() ? "শাখা: " + elScopeLabel() : "", kv("মোট খরচ", money(led.total)) + elTables()); }, "expense-ledger.pdf", function () {
      var out = [[{ v: t("expenseLedger"), bold: true }], [], [{ v: "খাত", bold: true }, { v: "পরিমাণ", bold: true }]];
      (led.byHead || []).forEach(function (h) { out.push([h.head, num(h.total)]); });
      out.push([{ v: "মোট", bold: true }, { v: num(led.total), bold: true }], [],
        [{ v: "তারিখ", bold: true }, { v: "খাত", bold: true }, { v: "উৎস", bold: true }, { v: "বিবরণ", bold: true }, { v: "পরিমাণ", bold: true }]);
      (led.entries || []).forEach(function (e) { out.push([e.d, e.h, e.src + (e.ref ? " " + e.ref : ""), e.det || "", num(e.a)]); });
      out.push([{ v: "মোট", bold: true }, "", "", "", { v: num(led.total), bold: true }]);
      return { filename: "expense-ledger.xlsx", sheets: [{ name: "খরচের খাতা", rows: out, widths: [14, 26, 22, 30, 16] }] };
    });
  });

  /* ================= ঋণ-বিনিয়োগ ================= */
  screen("fund", "fund", function (el) {
    var canW = can("fund", 2);
    function partyOptions(sel) {
      return '<option value="">মালিক (নিজে)</option>' + (D().u || []).map(function (u) {
        return '<option value="' + esc(u.id) + '"' + (u.id === sel ? " selected" : "") + ">" + esc(u.n) + "</option>";
      }).join("") + '<option value="__new">＋ নতুন পক্ষ</option>';
    }
    el.innerHTML =
      (canW ? '<div class="card"><h3>ঋণ ও বিনিয়োগ গ্রহণ / ফেরত</h3>' +
        '<div class="row"><label>' + t("date") + '<input type="date" id="nD" value="' + U.today() + '"></label>' +
        '<label>পক্ষ<select id="nP">' + partyOptions("") + "</select></label>" +
        '<label>ধরন<select id="nTy"><option value="inv">বিনিয়োগ নিলাম</option><option value="loan">ঋণ নিলাম</option><option value="invr">বিনিয়োগ ফেরত দিলাম</option><option value="loanr">ঋণ ফেরত দিলাম</option></select></label>' +
        '<label>' + t("medium") + '<select id="nM">' + U.mediumOptions("নগদ") + "</select></label>" +
        '<label>' + t("amount") + '<input type="number" id="nA" min="0" step="any"></label>' +
        /* v1.0.26: ঋণ/বিনিয়োগ কোন শাখার তা এখানেই বাছা হয় */
        U.branchFieldHTML("nBr", U.writeBranch()) +
        '<label id="nIntWrap" class="hide">সুদ/অতিরিক্ত দিলে (৳, ঐচ্ছিক)<input type="number" id="nInt" min="0" step="any"></label></div>' +
        '<div id="nNew" class="hide"><div class="row"><label>নতুন পক্ষের নাম<input id="nPn"></label><label>' + t("mobile") + '<input id="nPp" type="tel"></label><label>' + t("address") + '<input id="nPa"></label></div></div>' +
        '<div id="nInstWrap"><div class="row"><label>কিস্তির সংখ্যা (ঐচ্ছিক)<input type="number" id="nInstCount" min="0" step="1"></label>' +
        '<label>কিস্তি শুরুর তারিখ<input type="date" id="nInstStart" value="' + U.today() + '"></label></div></div>' +
        '<label>' + t("note") + '<input id="nN"></label>' +
        '<button class="btn block" id="nSave" type="button">' + t("save") + "</button>" +
        '<p class="small muted">সুদ দিলে তা আলাদা খরচ হিসেবে লাভ-ক্ষতিতে যাবে। ঋণের বাকি ব্যবসার অবস্থায় দেনা হিসেবে আসে।</p></div>' : "") +
      '<div class="card"><h3>পক্ষভিত্তিক সারাংশ</h3><div id="nSum"></div></div>' +
      '<div class="card"><h3>লেনদেনের তালিকা</h3><div id="nList"></div></div>' +
      '<div id="nLedger"></div>';
    function draw() {
      /* v1.0.17 (#1): সারাংশ/বাকি/লেজার/তালিকা — সব শাখা-পরিধিতে */
      var scope = S.allowedBranchIds();
      var sum = H.fundSummary(D(), scope);
      var parties = [{ id: "", n: "মালিক (নিজে)" }].concat(D().u || []);
      var partyRows = parties.map(function (p) {
        var inv = H.fundBalance(D(), p.id, "inv", scope), loan = H.fundBalance(D(), p.id, "loan", scope);
        var intr = (D().n || []).filter(function (f) { return (f.pt || "") === p.id && (!scope || H.inBranchScope(H.branchOf(f), scope)); }).reduce(function (a, f) { return a + num(f.int); }, 0);
        return { p: p, inv: inv, loan: loan, intr: intr };
      }).filter(function (r) { return !scope || r.inv || r.loan || r.intr; });
      $("#nSum", el).innerHTML = tableHTML(
        [{ t: "পক্ষ" }, { t: "বিনিয়োগ বাকি", num: true }, { t: "ঋণ বাকি", num: true }, { t: "মোট সুদ", num: true }, { t: "" }],
        partyRows.map(function (r) {
          return "<tr><td>" + esc(r.p.n) + '</td><td class="num">' + money(r.inv) + '</td><td class="num">' + money(r.loan) + '</td><td class="num">' + money(r.intr) +
            '</td><td><button type="button" class="btn ghost sm" data-fled="' + esc(r.p.id) + '">লেজার</button></td></tr>';
        }));
      $all("[data-fled]", el).forEach(function (b) {
        b.onclick = function () {
          /* ফান্ড লেজার সব সময়ের সব লেনদেন দেখায় (পরিসর-ফিল্টার নেই) */
          var led = H.fundLedger(D(), b.getAttribute("data-fled"), "", "", S.allowedBranchIds());
          $("#nLedger", el).innerHTML = '<div class="card"><h3>লেজার — ' + esc(led.name) + "</h3>" +
            kv("বিনিয়োগ বাকি", money(led.invBalance)) + kv("ঋণ বাকি", money(led.loanBalance)) +
            tableHTML([{ t: t("date") }, { t: "বিবরণ" }, { t: t("amount"), num: true }, { t: "বিনিয়োগ জের", num: true }, { t: "ঋণ জের", num: true }],
              (led.rows || []).map(function (r) {
                return "<tr><td>" + esc(r.d) + "</td><td>" + esc(r.n || r.t || "") + '</td><td class="num">' + money(r.a) + '</td><td class="num">' + money(r.invBalance) + '</td><td class="num">' + money(r.loanBalance) + "</td></tr>";
              })) + "</div>";
          el.scrollTop = el.scrollHeight;
        };
      });
      var list = (D().n || []).filter(function (f) { return S.canBranch(H.branchOf(f)); }).slice().sort(function (a, b) { return String(b.d).localeCompare(String(a.d)); });
      $("#nList", el).innerHTML = list.length ? list.map(function (f) {
        var p = (D().u || []).find(function (x) { return x.id === f.pt; });
        return '<div class="list-item"><div class="grow"><div class="t1">' + esc(H.TYN[f.ty] || f.ty) + " — " + esc(p ? p.n : "মালিক") + '</div><div class="t2">' + esc(f.d) + " • " + esc(f.m) + (num(f.int) ? " • সুদ " + money(f.int) : "") + (f.n ? " • " + esc(f.n) : "") + (H.hasBranches(D()) ? ' <span class="badge">' + esc(H.branchName(D(), H.branchOf(f))) + "</span>" : "") + '</div></div><div class="amt">' + money(f.a) + "</div>" +
          (canW && (flag("edit") || isOwner()) ? '<button type="button" class="btn ghost sm" data-nedit="' + f.id + '">' + t("edit") + "</button>" : "") +
          (canW && (flag("del") || isOwner()) ? delBtn("n", f.id) : "") + "</div>";
      }).join("") : '<p class="empty">' + t("noData") + "</p>";
      bindDeletes(el, draw);
      $all("[data-nedit]", el).forEach(function (b) {
        b.onclick = function () {
          var f = (D().n || []).find(function (x) { return x.id === b.getAttribute("data-nedit"); });
          $("#nD", el).value = f.d; $("#nP", el).value = f.pt || ""; $("#nTy", el).value = f.ty; $("#nM", el).value = f.m;
          $("#nA", el).value = f.a; $("#nInt", el).value = f.int || ""; $("#nN", el).value = f.n || "";
          /* v1.0.26: এডিটে এন্ট্রির নিজের শাখা বসে — বদলে প্রধান শাখা করলেই সরে যাবে */
          var nBr = $("#nBr", el); if (nBr) nBr.value = H.branchOf(f);
          syncFundForm();
          $("#nSave", el).textContent = "হালনাগাদ";
          $("#nSave", el).onclick = function () { saveFund(f.id); };
          el.scrollTop = 0;
        };
      });
    }
    function syncFundForm() {
      var ty = val(el, "#nTy");
      $("#nIntWrap", el).className = /r$/.test(ty) ? "" : "hide";
      $("#nNew", el).className = val(el, "#nP") === "__new" ? "" : "hide";
    }
    function saveFund(id) {
      var ty = val(el, "#nTy");
      var editFund = id ? (D().n || []).find(function (x) { return x.id === id; }) : null;
      var input = {
        id: id || undefined, d: val(el, "#nD"), ty: ty, m: val(el, "#nM"), a: numVal(el, "#nA"),
        int: numVal(el, "#nInt"), n: val(el, "#nN"), branchId: U.branchVal(el, "#nBr", editFund ? H.branchOf(editFund) : U.writeBranch())
      };
      if (val(el, "#nP") === "__new") input.newParty = { n: val(el, "#nPn"), ph: val(el, "#nPp"), ad: val(el, "#nPa") };
      else input.pt = val(el, "#nP");
      var cnt = numVal(el, "#nInstCount");
      if (cnt > 0) input.inst = { count: cnt, start: val(el, "#nInstStart") || val(el, "#nD"), paid: (id ? ((D().n.find(function (x) { return x.id === id; }) || {}).inst || {}).paid : []) || [] };
      var bal = H.fundBalance(D(), input.pt || "", ty === "invr" ? "inv" : "loan", S.allowedBranchIds());
      var doSave = function () {
        S.saveFund(input).then(function (res) { if (showResult(res)) U.rerender(); });
      };
      confirmFuture(input.d).then(function (fok) {
        if (!fok) return;
        if (/r$/.test(ty) && input.a > bal + 0.005 && !id) {
          U.confirmDlg("ফেরতের অঙ্ক বাকির (" + money(bal) + ") চেয়ে বেশি। তবু সংরক্ষণ করবেন?").then(function (ok) { if (ok) doSave(); });
        } else doSave();
      });
    }
    draw();
    var tySel = $("#nTy", el), pSel = $("#nP", el);
    if (tySel) { tySel.addEventListener("change", syncFundForm); pSel.addEventListener("change", syncFundForm); syncFundForm(); }
    var save = $("#nSave", el);
    if (save) save.onclick = function () { saveFund(null); };
  });

  /* ================= স্থায়ী সম্পদ ================= */
  screen("assets", "assets", function (el) {
    var canW = can("asset", 2);
    el.innerHTML =
      (canW ? '<div class="card"><h3>স্থায়ী সম্পদ ক্রয় (অবচয় প্রতিদিন সমান হারে)</h3>' +
        '<div class="row"><label>সম্পদের নাম<input id="xN"></label><label>কেনার তারিখ<input type="date" id="xD" value="' + U.today() + '"></label>' +
        '<label>দাম (৳)<input type="number" id="xCost" min="0" step="any"></label>' +
        '<label>আয়ুষ্কাল (বছর)<input type="number" id="xLife" min="0" step="any"></label>' +
        '<label>শেষে অবশিষ্ট মূল্য (৳)<input type="number" id="xSalv" min="0" step="any"></label>' +
        '<label>কোন মাধ্যমে দিলেন<select id="xM">' + U.mediumOptions("নগদ") + "</select></label>" +
        /* v1.0.26: সম্পদ কোন শাখার তা এখানেই বাছা হয় */
        U.branchFieldHTML("xBr", U.writeBranch()) +
        '<label>' + t("note") + '<input id="xNote"></label></div>' +
        '<button class="btn block" id="xSave" type="button">সম্পদ সংরক্ষণ</button>' +
        '<p class="small muted">কেনার টাকা মাধ্যম থেকে বাদ যাবে; প্রতিদিনের অবচয় লাভ-ক্ষতিতে খরচ হবে।</p></div>' : "") +
      '<div class="card"><h3>সম্পদের সারাংশ</h3><div id="xSum"></div></div>' +
      '<div class="card"><h3>সম্পদের তালিকা</h3><div id="xList"></div></div>';
    function draw() {
      var sum = H.assetSummary(D(), null, U.branchId());
      $("#xSum", el).innerHTML = kv("মোট দাম", money(sum.cost)) + kv("জমা অবচয়", money(sum.accumulated)) + kv("বইমূল্য", money(sum.book)) + kv("প্রতিদিনের অবচয়", money(sum.perDay));
      $("#xList", el).innerHTML = (sum.assets || []).length ? sum.assets.map(function (a) {
        return '<div class="list-item stack"><div class="grow"><div class="t1">' + esc(a.n) + " — " + money(a.book) + '</div><div class="t2">' + esc(a.d) + " • দাম " + money(a.cost) +
          " • অবচয় " + money(a.accumulated) + " • মাসে " + money(a.perMonth) +
          (a.st === "sold" ? ' <span class="badge">বিক্রিত</span>' : a.st === "off" ? ' <span class="badge bad">বাতিল</span>' : a.fullyDepreciated ? ' <span class="badge warn">পুরো অবচয়</span>' : "") + "</div></div>" +
          (canW ? '<div class="row-acts">' +
          (a.st === "on" ? '<button type="button" class="btn ghost sm" data-xsell="' + a.id + '">বিক্রি</button><button type="button" class="btn ghost sm" data-xoff="' + a.id + '">বাতিল</button>' : '<button type="button" class="btn ghost sm" data-xre="' + a.id + '">আবার চালু</button>') +
          ((flag("edit") || isOwner()) ? '<button type="button" class="btn ghost sm" data-xedit="' + a.id + '">' + t("edit") + "</button>" : "") +
          ((flag("del") || isOwner()) ? delBtn("x", a.id) : "") + "</div>" : "") + "</div>";
      }).join("") : '<p class="empty">' + t("noData") + "</p>";
      bindDeletes(el, draw);
      $all("[data-xsell]", el).forEach(function (b) {
        b.onclick = function () {
          var a = (D().x || []).find(function (x) { return x.id === b.getAttribute("data-xsell"); });
          U.openModal("<h3>সম্পদ বিক্রি — " + esc(a.n) + "</h3>" +
            '<label>বিক্রির তারিখ<input type="date" id="xsD" value="' + U.today() + '"></label>' +
            '<label>বিক্রয়মূল্য (৳)<input type="number" id="xsP" min="0" step="any"></label>' +
            '<label>' + t("medium") + '<select id="xsM">' + U.mediumOptions(a.m) + "</select></label>" +
            '<div class="acts"><button class="btn ghost" id="xsC" type="button">' + t("cancel") + '</button><button class="btn" id="xsGo" type="button">' + t("save") + "</button></div>",
            function (m) {
              $("#xsC", m).onclick = U.closeModal;
              $("#xsGo", m).onclick = function () {
                confirmFuture(val(m, "#xsD")).then(function (fok) {
                  if (!fok) return;
                  S.assetDispose(a.id, "sold", { ed: val(m, "#xsD"), sp: numVal(m, "#xsP"), sm: val(m, "#xsM") })
                    .then(function (res) { if (showResult(res, "বিক্রি হয়েছে। লাভ/ক্ষতি " + money(res.gainLoss || 0))) { U.closeModal(); draw(); } });
                });
              };
            });
        };
      });
      $all("[data-xoff]", el).forEach(function (b) {
        b.onclick = function () {
          U.confirmDlg("সম্পদটি বাতিল করবেন? বাকি বইমূল্য ক্ষতি হবে।").then(function (ok) {
            if (!ok) return;
            S.assetDispose(b.getAttribute("data-xoff"), "off", { ed: U.today() }).then(function (res) { if (showResult(res)) draw(); });
          });
        };
      });
      $all("[data-xre]", el).forEach(function (b) {
        b.onclick = function () { S.assetDispose(b.getAttribute("data-xre"), "re", {}).then(function (res) { if (showResult(res)) draw(); }); };
      });
      $all("[data-xedit]", el).forEach(function (b) {
        b.onclick = function () {
          var a = (D().x || []).find(function (x) { return x.id === b.getAttribute("data-xedit"); });
          $("#xN", el).value = a.n; $("#xD", el).value = a.d; $("#xCost", el).value = a.cost; $("#xLife", el).value = a.life;
          $("#xSalv", el).value = a.salv || ""; $("#xM", el).value = a.m; $("#xNote", el).value = a.note || "";
          var xBr = $("#xBr", el); if (xBr) xBr.value = H.branchOf(a);
          $("#xSave", el).textContent = "সম্পদ হালনাগাদ";
          $("#xSave", el).onclick = function () { saveAsset(a.id); };
          el.scrollTop = 0;
        };
      });
    }
    function saveAsset(id) {
      confirmFuture(val(el, "#xD")).then(function (fok) {
        if (!fok) return;
        var editAsset = id ? (D().x || []).find(function (x) { return x.id === id; }) : null;
        S.saveAsset({
          id: id || undefined, n: val(el, "#xN"), d: val(el, "#xD"), cost: numVal(el, "#xCost"), life: numVal(el, "#xLife"),
          salv: numVal(el, "#xSalv"), m: val(el, "#xM"), note: val(el, "#xNote"), branchId: U.branchVal(el, "#xBr", editAsset ? H.branchOf(editAsset) : U.writeBranch())
        }).then(function (res) { if (showResult(res)) U.rerender(); });
      });
    }
    draw();
    var save = $("#xSave", el);
    if (save) save.onclick = function () { saveAsset(null); };
  });

  /* ================= দোকানের তথ্য ================= */
  screen("shopInfo", "shopInfo", function (el) {
    var shop = H.shopInfo(D());
    /* v1.0.27 (F-13): দোকানের তথ্য বদলানো মালিকের কাজ — কর্মী শুধু
     * দেখবেন, NID ঘর কর্মীর পর্দায় আসবে না। */
    if (!isOwner()) {
      el.innerHTML = '<div class="card"><h3>' + t("shopInfo") + "</h3>" +
        kv("ব্যবসার নাম", esc(shop.name || "")) + kv(t("mobile"), esc(shop.ph || "")) + kv(t("address"), esc(shop.addr || "")) +
        '<p class="small muted">দোকানের তথ্য বদলাতে মালিকের অনুমতি লাগবে।</p></div>';
      return;
    }
    var devUser = "";
    try { devUser = localStorage.getItem("hisab-user") || ""; } catch (e) {}
    el.innerHTML = '<div class="card"><h3>' + t("shopInfo") + "</h3>" +
      '<p class="small muted">নাম, মোবাইল ও ঠিকানা ইনভয়েস ও রিপোর্টের মাথায় ছাপা হবে। বাকি তথ্য ব্যবসার প্রোফাইলে থাকবে।</p>' +
      '<label>ব্যবসার নাম<input id="shN" value="' + esc(shop.name || "") + '"></label>' +
      '<label>' + t("mobile") + ' (ইনভয়েসে ছাপা হবে)<input id="shP" value="' + esc(shop.ph || "") + '"></label>' +
      '<label>মোবাইল নম্বর (প্রোফাইল)<input id="shM" type="tel" inputmode="tel" value="' + esc(shop.mobile || "") + '" placeholder="01XXXXXXXXX"></label>' +
      '<label>ব্যবসার ধরণ<input id="shT" value="' + esc(shop.type || "") + '" placeholder="যেমন: পেট ফুডের দোকান"></label>' +
      '<label>NID নম্বর<input id="shNid" value="' + esc(shop.nid || "") + '"></label>' +
      '<label>ব্যবসার বয়স<input id="shAge" value="' + esc(shop.age || "") + '" placeholder="যেমন: ৫ বছর"></label>' +
      '<label>' + t("address") + '<input id="shA" value="' + esc(shop.addr || "") + '"></label>' +
      '<label>এই ডিভাইসের ব্যবহারকারীর নাম (ইতিহাসে দেখাবে)<input id="shU" value="' + esc(devUser) + '"></label>' +
      '<button class="btn block" id="shSave" type="button">তথ্য সংরক্ষণ</button></div>' +
      '<div class="card"><h3>পূর্বরূপ</h3><div class="paper"><div class="paper-head"><img class="paper-logo" src="img/logo.png" alt=""><div><div class="paper-shop-name" id="shPrevN">' + esc(shop.name) + '</div><div class="paper-meta" id="shPrevA">' + esc(shop.addr || "") + '</div><div class="paper-meta" id="shPrevP">' + esc(shop.ph || "") + '</div></div></div><p class="small muted">ইনভয়েজ ও সব রিপোর্টের উপরে এই হেডার (লোগোসহ) ছাপা হবে।</p></div></div>';
    ["#shN", "#shP", "#shA"].forEach(function (s) {
      $(s, el).addEventListener("input", function () {
        $("#shPrevN", el).textContent = val(el, "#shN");
        $("#shPrevA", el).textContent = val(el, "#shA");
        $("#shPrevP", el).textContent = val(el, "#shP");
      });
    });
    $("#shSave", el).onclick = function () {
      try { localStorage.setItem("hisab-user", val(el, "#shU").trim() || "মালিক"); } catch (e) {}
      S.saveShopProfile({
        name: val(el, "#shN"), ph: val(el, "#shP"), addr: val(el, "#shA"),
        mobile: val(el, "#shM"), type: val(el, "#shT"), nid: val(el, "#shNid"), age: val(el, "#shAge")
      }).then(function (res) { if (showResult(res)) U.rerender(); });
    };
  });

  /* ================= ব্যাকআপ ও ক্লাউড ================= */
  function snapReasonText(r) {
    return r === "daily" ? "দৈনিক" : r === "presync" ? "সিঙ্কের আগে" : r === "prerestore" ? "ফেরত আনার আগে" : "হাতে নেওয়া";
  }
  function snapTotalsText(x) {
    if (x.biz == null) return "";
    if (!(x.biz > 0)) return " • ব্যবসার তথ্য নেই (শূন্য)";
    return " • ব্যবসার রেকর্ড " + fmt(x.biz) + "টি • বকেয়া " + money(x.recv || 0) + " • স্টক " + money(x.stock || 0);
  }
  function snapListHtml() {
    var list = (S.listSnapshots ? S.listSnapshots() : []);
    if (!list.length) return '<p class="small muted">এখনো কোনো স্ন্যাপশট নেই।</p>';
    return list.map(function (x) {
      return '<div class="row between"><div><b>' + esc(snapReasonText(x.reason)) + "</b>" + (x.biz > 0 ? ' <span class="badge ok">✔ তথ্যসহ</span>' : "") + " <span class=\"small muted\">" +
        esc(new Date(x.ts).toLocaleString("bn-BD")) + " • " + fmt(x.records || 0) + 'টি রেকর্ড' + esc(snapTotalsText(x)) + '</span></div>' +
        (isOwner() ? '<button class="btn ghost sm" data-snap="' + esc(x.id) + '" type="button">ফেরত আনুন</button>' : "") + "</div>";
    }).join("");
  }
  screen("backup", "backup", function (el) {
    var lastBk = "";
    try { lastBk = localStorage.getItem("hisab-lastbk") || ""; } catch (e) {}
    var code = "";
    try { code = S.connectionCode ? S.connectionCode() : ""; } catch (e) {}
    el.innerHTML =
      '<div class="card"><h3>ডাটা সুরক্ষা ও ব্যাকআপ</h3>' +
      "<p>একটি বাটনেই সব ডাটা (ক্রয়, বিক্রয়, খরচ, টাকার লেনদেন) একসাথে ব্যাকআপ হয়।</p>" +
      (lastBk ? "<p>শেষ ব্যাকআপ: " + esc(lastBk) + "</p>" : "") +
      '<p id="bkStatus" class="small">' + (S.MULTI ? "☁ ক্লাউড সিঙ্ক চালু আছে" : "⚠ শুধু এই ফোনে সেভ হচ্ছে — নিয়মিত ব্যাকআপ নিন") + "</p>" +
      (isOwner()
        ? '<div class="acts"><button class="btn" id="bkDown" type="button">ব্যাকআপ ফাইল নামান</button>' +
          '<button class="btn ghost" id="bkShare" type="button">ব্যাকআপ শেয়ার</button>' +
          '<button class="btn ghost" id="bkUp" type="button">ব্যাকআপ থেকে ফেরত আনুন</button></div>'
        : '<p class="small muted">ব্যাকআপ নামানো/শেয়ার/ফেরত আনা শুধু মালিক করতে পারেন।</p>') +
      '<input type="file" id="bkFile" accept=".json,application/json" class="hide"></div>' +
      '<div class="card"><h3>☁ ক্লাউড সিঙ্ক (একাধিক ফোন/কম্পিউটার)</h3>' +
      (S.MULTI
        ? "<p>সিঙ্ক চালু আছে। স্টাফকে যোগ করতে নিচের সংযোগ কোডটি দিন; তারপর সেটিংস → ব্যবহারকারী থেকে তার অ্যাকাউন্ট বানান।</p>" +
          '<label>স্টাফ সংযোগ কোড<textarea id="bkCode" readonly>' + esc(code) + '</textarea></label>' +
          '<div class="acts"><button class="btn ghost sm" id="bkCopy" type="button">কোড কপি</button>' +
          (isOwner() ? '<button class="btn ghost sm" id="bkRules" type="button">নিরাপত্তা নিয়ম দেখুন</button>' : "") + "</div>" +
          '<div class="acts"><button class="btn danger sm" id="bkLeave" type="button">ক্লাউড সংযোগ বন্ধ করুন</button></div>'
        : "<p>ক্লাউড সিঙ্ক বন্ধ। চালু করলে একই হিসাব একাধিক ফোন ও কম্পিউটারে চলবে।</p>" +
          '<div class="acts"><button class="btn" id="bkOwner" type="button">নতুন দোকান সেটআপ</button>' +
          '<button class="btn ghost" id="bkStaff" type="button">সংযোগ কোড দিয়ে যোগ দিন</button></div>') +
      "</div>" +
      '<div class="card"><h3>🛡 তথ্য-সুরক্ষা স্ন্যাপশট</h3>' +
      '<p class="small">প্রতিদিন ও বড় সিঙ্কের আগে ফোনে আগের অবস্থার কপি থাকে। ভুল হলে এখান থেকে আগের অবস্থায় ফেরত যাওয়া যায় (শুধু মালিক)।</p>' +
      (S.lastSyncAt && S.lastSyncAt() ? '<p class="small">শেষ ক্লাউড সিঙ্ক: ' + esc(new Date(S.lastSyncAt()).toLocaleString("bn-BD")) + "</p>" : "") +
      '<div id="snapList">' + snapListHtml() + "</div>" +
      '<div class="acts"><button class="btn ghost sm" id="snapNow" type="button">এখন স্ন্যাপশট নিন</button></div></div>' +
      '<div class="card"><h3>অফলাইন মোড</h3><p class="small">ইন্টারনেট না থাকলেও অ্যাপ চলবে — ডাটা ফোনে সেভ হবে, সংযোগ ফিরলে ক্লাউডে উঠবে (ক্লাউড চালু থাকলে)।</p></div>';
    var bkDownBtn = $("#bkDown", el);
    if (bkDownBtn) bkDownBtn.onclick = function () {
      var name = "hisab-backup-" + U.today() + ".json";
      N.saveFile(name, S.exportBackup(), "application/json").then(function (r) {
        toast(r.ok ? "ব্যাকআপ সেভ হয়েছে: " + r.name : "ব্যাকআপ সেভ হয়নি", !r.ok);
        if (U.markBackupDone) U.markBackupDone(); else { try { localStorage.setItem("hisab-lastbk", new Date().toLocaleString("bn-BD")); } catch (e) {} }
      });
    };
    var bkShareBtn = $("#bkShare", el);
    if (bkShareBtn) bkShareBtn.onclick = function () {
      var data = S.exportBackup();
      if (data == null) { toast("ব্যাকআপ শুধু মালিক নিতে পারেন", true); return; }
      N.shareFile("hisab-backup-" + U.today() + ".json", data, "application/json", "Confidence Hisab ব্যাকআপ", "");
    };
    var bkUpBtn = $("#bkUp", el);
    if (bkUpBtn) bkUpBtn.onclick = function () { $("#bkFile", el).click(); };
    var snapNow = $("#snapNow", el);
    if (snapNow) snapNow.onclick = function () {
      var id = S.takeSnapshot ? S.takeSnapshot("manual") : null;
      toast(id ? "স্ন্যাপশট নেওয়া হয়েছে ✔" : "স্ন্যাপশট নেওয়া যায়নি (জায়গা নেই বা ডাটা খালি)", !id);
      U.rerender();
    };
    $all("[data-snap]", el).forEach(function (b) {
      b.onclick = function () {
        var snapId = b.getAttribute("data-snap");
        var snaps = S.listSnapshots ? S.listSnapshots() : [];
        var chosen = snaps.find(function (x) { return x.id === snapId; }) || {};
        var hasGood = snaps.some(function (x) { return x.biz > 0; });
        var preview = chosen.biz != null ? (" এই স্ন্যাপশটে: ব্যবসার রেকর্ড " + fmt(chosen.biz || 0) + "টি, বকেয়া " + money(chosen.recv || 0) + ", স্টক " + money(chosen.stock || 0) + "।") : "";
        var zeroWarn = (!(chosen.biz > 0) && hasGood) ? " ⚠ এই স্ন্যাপশটে ব্যবসার তথ্য নেই (শূন্য), কিন্তু অন্য স্ন্যাপশটে তথ্য আছে — ভুল স্ন্যাপশট বাছছেন না তো?" : "";
        U.confirmDlg("এই স্ন্যাপশটে ফেরত গেলে বর্তমান তথ্য স্ন্যাপশটের অবস্থায় ফিরে যাবে এবং ক্লাউডেও তাই যাবে। ফেরত আনার আগের অবস্থার স্ন্যাপশটও রাখা হবে।" + preview + zeroWarn + " চলবে?").then(function (ok) {
          if (!ok) return;
          S.restoreSnapshot(snapId).then(function (r) {
            if (r && r.needsConfirm) {
              /* v1.0.20: গণ-মোছা হলে সংখ্যাসহ আলাদা নিশ্চিতকরণ */
              var bits = Object.keys(r.byKind || {}).map(function (k) { return (UNSENT_KIND_BN[k] || k) + " " + fmt(r.byKind[k]) + "টি"; }).join(" • ");
              var tp = r.totals ? (" ফেরতের পর দেখাবে: বকেয়া " + money(r.totals.recv || 0) + ", দেনা " + money(r.totals.pay || 0) + ", স্টক " + money(r.totals.stock || 0) + "।") : "";
              U.confirmDlg("⚠ সতর্কতা: এই ফেরতে " + fmt(r.delCount) + "টি রেকর্ড ক্লাউড থেকে মুছে যাবে (" + bits + ") এবং " + fmt(r.putCount) + "টি রেকর্ড স্ন্যাপশটের অবস্থায় যাবে।" + tp + " সত্যিই চলবে?").then(function (ok2) {
                if (!ok2) { toast("ফেরত আনা বাতিল হয়েছে — তথ্য আগের মতোই আছে"); return; }
                S.restoreSnapshot(snapId, { confirmed: true }).then(function (r2) {
                  if (r2.ok) toast("ফেরত এসেছে ✔ বকেয়া " + money((r2.totals || {}).recv || 0) + " • দেনা " + money((r2.totals || {}).pay || 0) + " • স্টক " + money((r2.totals || {}).stock || 0) + (r2.persistOk === false ? " — ⚠ ফোনে সেভ হয়নি (জায়গা ভরা), ব্যাকআপ ফাইল নামিয়ে রাখুন" : ""), r2.persistOk === false);
                  else toast(r2.error || "ফেরত আনা হয়নি", true);
                  U.rerender();
                });
              });
              return;
            }
            if (r.ok) toast("ফেরত এসেছে ✔ বকেয়া " + money((r.totals || {}).recv || 0) + " • দেনা " + money((r.totals || {}).pay || 0) + " • স্টক " + money((r.totals || {}).stock || 0) + (r.persistOk === false ? " — ⚠ ফোনে সেভ হয়নি (জায়গা ভরা), ব্যাকআপ ফাইল নামিয়ে রাখুন" : ""), r.persistOk === false);
            else toast(r.error || "ফেরত আনা হয়নি", true);
            U.rerender();
          });
        });
      };
    });
    $("#bkFile", el).addEventListener("change", function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      U.confirmDlg("ব্যাকআপ ফেরত আনলে একই আইডির রেকর্ড ব্যাকআপেরটা দিয়ে বদলে যাবে; কিছু মুছবে না। চলবে?").then(function (ok) {
        if (!ok) return;
        f.text().then(function (txt) {
          return S.importBackup(txt);
        }).then(function (res) {
          if (res.ok) { toast("ফেরত এসেছে ✔ যোগ " + fmt(res.added) + ", বদল " + fmt(res.replaced) + " • বকেয়া " + money((res.totals || {}).recv || 0) + " • স্টক " + money((res.totals || {}).stock || 0) + (res.persistOk === false ? " — ⚠ ফোনে সেভ হয়নি (জায়গা ভরা)" : ""), res.persistOk === false); U.rerender(); }
          else toast(res.error || "ফেরত আনা হয়নি", true);
        }).catch(function () { toast("ফাইল পড়া যায়নি", true); });
      });
    });
    var copy = $("#bkCopy", el);
    if (copy) copy.onclick = function () { N.copyText(code).then(function (ok) { toast(ok ? "কপি হয়েছে ✔" : "কপি হয়নি", !ok); }); };
    var rules = $("#bkRules", el);
    if (rules) rules.onclick = function () {
      var uid = (S.ME && S.ME.uid) || "";
      var meProf = S.myProfile ? S.myProfile() : null;
      var txt = "";
      try { txt = S.rulesText(uid); } catch (e) {}
      /* v1.0.27 (F-10): এই নিয়মে কে মালিক হচ্ছেন তা বড় করে দেখানো —
       * অন্যের অ্যাকাউন্ট থেকে কপি করা নিয়ম প্রকাশ করলে দখল বদলে যাবে। */
      U.openModal("<h3>Firestore নিরাপত্তা নিয়ম</h3>" +
        '<div class="alert"><b>⚠ এই নিয়মে মালিক হবেন: ' + esc(meProf ? (meProf.name || "") : "") + (meProf && meProf.email ? " (" + esc(meProf.email) + ")" : "") + "</b><br>uid: " + esc(uid) +
        "<br>শুধু মালিকের নিজের লগইন করা অ্যাকাউন্ট থেকে কপি করে Firebase Console-এ বসান। অন্য কারো পাঠানো বা অন্য অ্যাকাউন্টের কপি বসাবেন না — তাহলে ওই ব্যক্তি মালিক হয়ে যাবেন।</div>" +
        ((S.ME && S.ME.code) ? '<div class="alert bad">⚠ এই অ্যাকাউন্টটি কর্মী-তৈরি (কোড আছে) — এই কপি প্রকাশ করবেন না। মালিকের নিজের অ্যাকাউন্ট থেকে কপি নিন।</div>' : "") +
        '<code class="rules">' + esc(txt) + "</code>" +
        '<div class="acts"><button class="btn ghost" id="rlCopy" type="button">কপি</button><button class="btn" id="rlClose" type="button">' + t("close") + "</button></div>",
        function (m) {
          $("#rlClose", m).onclick = U.closeModal;
          $("#rlCopy", m).onclick = function () { N.copyText(txt).then(function (ok) { toast(ok ? "কপি হয়েছে ✔" : "কপি হয়নি", !ok); }); };
        });
    };
    var leave = $("#bkLeave", el);
    if (leave) leave.onclick = function () {
      U.confirmDlg("ক্লাউড সংযোগ বন্ধ করলে এই ফোনের ডাটা ফোনেই থাকবে। চলবে?").then(function (ok) {
        if (!ok) return;
        S.leaveMulti();
        try { location.reload(); } catch (e) { U.rerender(); }
      });
    };
    var owner = $("#bkOwner", el);
    if (owner) owner.onclick = function () {
      U.openModal("<h3>মালিক সেটআপ</h3>" +
        '<label>আপনার নাম<input id="boN"></label><label>' + t("email") + '<input id="boE" type="email"></label>' +
        '<label>' + t("password") + '<input id="boP" type="password"></label>' +
        '<label>Firebase কনফিগারেশন<textarea id="boC"></textarea></label><div id="boMsg" class="bad small"></div>' +
        '<div class="acts"><button class="btn ghost" id="boCancel" type="button">' + t("cancel") + '</button><button class="btn" id="boGo" type="button">সেটআপ</button></div>',
        function (m) {
          $("#boCancel", m).onclick = U.closeModal;
          $("#boGo", m).onclick = function () {
            S.ownerSetup({ name: val(m, "#boN"), email: val(m, "#boE"), pw: val(m, "#boP"), cfgText: val(m, "#boC") })
              .then(function (r) { if (!r.ok) $("#boMsg", m).textContent = r.error || t("failed"); });
          };
        });
    };
    var staff = $("#bkStaff", el);
    if (staff) staff.onclick = function () {
      U.openModal("<h3>স্টাফ সংযোগ</h3>" + '<label>সংযোগ কোড<textarea id="bsC"></textarea></label><div id="bsMsg" class="bad small"></div>' +
        '<div class="acts"><button class="btn ghost" id="bsCancel" type="button">' + t("cancel") + '</button><button class="btn" id="bsGo" type="button">সংযোগ</button></div>',
        function (m) {
          $("#bsCancel", m).onclick = U.closeModal;
          $("#bsGo", m).onclick = function () {
            var r = S.staffConnect(val(m, "#bsC"));
            if (r && r.then) r.then(function (x) { if (!x.ok) $("#bsMsg", m).textContent = x.error || t("failed"); });
            else if (r && !r.ok) $("#bsMsg", m).textContent = r.error || t("failed");
          };
        });
    };
  });

  /* ================= ক্লাউডে যায়নি এমন এন্ট্রি (v1.0.14) =================
   * কোন এন্ট্রি আটকে আছে, কেন আটকে আছে — তালিকা আকারে; একটা করে বা
   * সব একসাথে আবার পাঠানো যায়। এন্ট্রিতে চাপ দিলে মূল জায়গায় যায়। */
  var UNSENT_KIND_BN = {
    s: "বিক্রয় ইনভয়েজ", p: "ক্রয় ইনভয়েজ", r: "রিটার্ন", e: "খরচ", t: "টাকার লেনদেন",
    a: "স্টক সমন্বয়", f: "স্থায়ী খরচ", k: "পণ্য", n: "ঋণ-বিনিয়োগ", u: "পক্ষ", x: "স্থায়ী সম্পদ",
    h: "খরচের খাত", g: "পণ্যের গ্রুপ", l: "ইতিহাস", dsettle: "ডেলিভারি প্রাপ্তি",
    cashClosings: "ক্যাশ মেলানো", transfers: "শাখায় পাঠানো", branches: "শাখা",
    employees: "কর্মচারী", payroll: "বেতন", cheques: "চেক", quotations: "কোটেশন",
    challans: "ডেলিভারি চালান", purchaseOrders: "ক্রয় অর্ডার", stockCounts: "স্টক গণনা",
    webOrders: "ওয়েবসাইট অর্ডার", yearClosings: "বছর বন্ধ", parties: "ক্রেতা/সরবরাহকারী",
    bankRecons: "ব্যাংক মিলকরণ", khata: "খাতা এন্ট্রি", notes: "ব্যবসার নোট",
    settings: "সেটিংস", lockedMonths: "মাস লক"
  };
  function unsentSummary(en) {
    var rec = null;
    if (en.k !== "settings" && en.k !== "lockedMonths") {
      rec = (D()[en.k] || []).find(function (x) { return x.id === en.id; }) || null;
    }
    var bits = [];
    if (en.k === "s" || en.k === "p") {
      if (rec) {
        bits.push((rec.no || "") + (rec.who ? " — " + rec.who : ""));
        var tot = H.invoiceTotals(rec);
        bits.push(money(en.k === "s" ? tot.salePayable : tot.purchasePayable));
      }
    } else if (en.k === "dsettle" && rec) {
      bits.push((rec.no || "") + (rec.who ? " — " + rec.who : ""));
      bits.push(money(rec.amount) + (rec.accountLabel ? " (" + rec.accountLabel + ")" : ""));
    } else if (en.k === "cashClosings" && rec) {
      bits.push(H.branchName(D(), rec.branchId || "main"));
      bits.push("গোনা " + money(rec.counted) + " • পার্থক্য " + money(rec.diff));
    } else if (rec) {
      var nm = rec.who || rec.n || rec.name || rec.c || rec.no || "";
      if (nm) bits.push(String(nm));
      var amt = rec.a != null ? rec.a : (rec.amount != null ? rec.amount : null);
      if (amt != null) bits.push(money(amt));
    }
    var date = rec && rec.d ? rec.d : "";
    return { rec: rec, date: date, text: bits.filter(Boolean).join(" • ") };
  }
  function unsentOpen(en) {
    if (en.k === "s" || en.k === "p") { U.invoiceDetail(en.k, en.id); return; }
    if (en.k === "dsettle") { go("deliveryAccounts", {}); return; }
    if (en.k === "cashClosings") { go("cashClose", {}); return; }
    if (en.k === "t") { go("cashbook", {}); return; }
    if (en.k === "e" || en.k === "f" || en.k === "h") { go("expenses", {}); return; }
    if (en.k === "transfers") { go("transfers", {}); return; }
    if (en.k === "branches") { go("branches", {}); return; }
    if (en.k === "settings") { go("settings", {}); return; }
    if (en.k === "lockedMonths") { go("monthLock", {}); return; }
    if (en.k === "k") { go("products", {}); return; }
    if (en.k === "parties" || en.k === "khata") { go("ledger", {}); return; }
    go("dashboard", {});
  }
  function unsentReasonFallback(en) {
    if (en.reason) return en.reason;
    if (en.op === "del") return "কারণ লেখা নেই — স্ন্যাপশট/সিঙ্ক থেকে তৈরি হতে পারে; যাচাই করে সিদ্ধান্ত নিন";
    return "ক্লাউডে পাঠানো বাকি";
  }
  /* v1.0.34: কার এন্ট্রি যায়নি — নাম/ডিভাইস/সময়/টাকা স্পষ্ট করে */
  function entryAmountText(kind, rec) {
    if (!rec) return "";
    try {
      if (kind === "s" || kind === "p") { var tot = H.invoiceTotals(rec); return money(kind === "s" ? tot.salePayable : tot.purchasePayable); }
      if (kind === "transfers") return money(H.transferValue(D(), rec).total);
      var amt = rec.a != null ? rec.a : (rec.amount != null ? rec.amount : null);
      return amt != null ? money(amt) : "";
    } catch (e) { return ""; }
  }
  function whoLine(by, dev, at) {
    var bits = [];
    bits.push("👤 " + (by || "নাম লেখা নেই (পুরনো এন্ট্রি)"));
    if (dev) bits.push("📱 " + dev);
    if (at) bits.push("🕐 " + new Date(at).toLocaleString("bn-BD"));
    return bits.join(" • ");
  }
  screen("unsent", "unsent", function (el) {
    /* v1.0.31: মালিকের ডিভাইসে আটকানো এন্ট্রির রিপোর্ট ক্লাউড থেকে
     * পড়া হয় (কর্মীর পর্দায় এই রিপোর্ট আসে না)। */
    if (isOwner() && S.fetchBlocked && !el._blockedFetched) {
      el._blockedFetched = true;
      S.fetchBlocked().then(function (r) { if (r.ok) U.rerender(); });
    }
    var list = S.unsentList ? S.unsentList() : [];
    var held = S.heldDelInfo ? S.heldDelInfo() : { count: 0, held: false, byKind: {} };
    var rows = list.map(function (en, i) {
      var sm = unsentSummary(en);
      var isHeld = held.held && S.isHeldDel && S.isHeldDel(en);
      var label = (UNSENT_KIND_BN[en.k] || en.k) + (en.op === "del" ? " (মোছা)" : "") + (isHeld ? " ⛔ আটকানো" : "");
      return '<div class="list-item" data-uopen="' + i + '" style="cursor:pointer"><div class="grow">' +
        '<div class="t1">' + esc(label) + (sm.date ? ' <span class="muted">• ' + esc(sm.date) + "</span>" : "") + "</div>" +
        (sm.text ? '<div class="t2">' + esc(sm.text) + "</div>" : "") +
        '<div class="t2">' + esc(whoLine(en.by || (sm.rec && sm.rec.by), en.dev, en.at)) + "</div>" +
        '<div class="t2 warn-t">কারণ: ' + esc(unsentReasonFallback(en)) + "</div>" +
        '</div><button type="button" class="btn sm" data-uretry="' + i + '"' + (isHeld ? " disabled" : "") + ">আবার পাঠান</button></div>";
    }).join("");
    var heldHtml = "";
    if (held.held) {
      var kindBits = Object.keys(held.byKind).map(function (k) { return (UNSENT_KIND_BN[k] || k) + " " + fmt(held.byKind[k]) + "টি"; }).join(" • ");
      heldHtml = '<div class="card" style="border:2px solid #c62828"><h3>⛔ অস্বাভাবিক মোছা আটকানো হয়েছে (' + fmt(held.count) + "টি)</h3>" +
        '<p class="small">এই মোছাগুলো আপনার নিজের কাজ থেকে তৈরি হয়নি (স্ন্যাপশট/সিঙ্ক থেকে এসেছে মনে হচ্ছে) — তাই ক্লাউডে পাঠানো আটকে রাখা হয়েছে, তথ্য নিরাপদ আছে।<br>' + esc(kindBits) + "</p>" +
        (isOwner()
          ? '<div class="acts"><button type="button" class="btn danger" id="uHeldSend">যাচাই করেছি — মোছাগুলো পাঠান</button>' +
            '<button type="button" class="btn" id="uHeldDiscard">বাদ দিন — ক্লাউডের তথ্য ফিরিয়ে আনুন</button></div>'
          : '<p class="small muted">সিদ্ধান্ত শুধু মালিক নিতে পারবেন — মালিককে জানান।</p>') +
        "</div>";
    }
    /* v1.0.31: আটকানো এন্ট্রির রিপোর্ট — শুধু মালিক দেখেন ও সিদ্ধান্ত নেন */
    var blockedHtml = "";
    if (isOwner() && S.ownerBlockedList) {
      var blist = S.ownerBlockedList();
      if (blist.length) {
        blockedHtml = '<div class="card" style="border:2px solid #e65100"><h3>⛔ আটকানো এন্ট্রি — আপনার সিদ্ধান্ত বাকি (' + fmt(blist.length) + "টি)</h3>" +
          '<p class="small muted">এই এন্ট্রিগুলো সার্ভার নেয়নি (অনুমতির কারণে) — কর্মীর ফোনে আটকে নেই, বিবরণ এখানে এসেছে। প্রতিটার জন্য বাদ দিন, অথবা নিজে প্রয়োগ করুন (আপনার অ্যাকাউন্ট থেকে বদলটা বসবে)।</p>' +
          blist.map(function (b) {
            var when = b.at ? new Date(b.at).toLocaleString("bn-BD") : "";
            return '<div class="list-item"><div class="grow">' +
              '<div class="t1">' + esc(b.summary || (UNSENT_KIND_BN[b.k] || b.k)) + "</div>" +
              '<div class="t2">' + esc(whoLine(b.by, b.dev, b.at)) + "</div>" +
              '<div class="t2">ধরন: ' + esc(UNSENT_KIND_BN[b.k] || b.k) + (entryAmountText(b.k, b.attempt && b.attempt.record) ? " • টাকা: " + esc(entryAmountText(b.k, b.attempt && b.attempt.record)) : "") + "</div>" +
              '<div class="t2 warn-t">কারণ: ' + esc(b.reason || "সার্ভারের অনুমতি নেই") + "</div>" +
              (b.synced ? "" : '<div class="t2 muted">রিপোর্ট এখনো এই ডিভাইসেই আছে — নিরাপত্তা নিয়ম Publish হলে মালিকের সব ডিভাইসে যাবে।</div>') +
              '</div><div class="acts" style="flex-direction:column;gap:6px">' +
              '<button type="button" class="btn sm" data-bapply="' + esc(b.bid) + '">নিজে প্রয়োগ করুন</button>' +
              '<button type="button" class="btn sm danger" data-bdiscard="' + esc(b.bid) + '">বাদ দিন</button>' +
              "</div></div>";
          }).join("") + "</div>";
      }
    }
    el.innerHTML = heldHtml + blockedHtml +
      '<div class="card"><h3>' + (list.length ? "⚠ ক্লাউডে যায়নি এমন এন্ট্রি (" + fmt(list.length) + "টি)" : "✔ সব এন্ট্রি ক্লাউডে গেছে") + "</h3>" +
      '<p class="small muted">এই এন্ট্রিগুলো এই ফোনে সেভ আছে, কিন্তু ক্লাউডে ওঠেনি। ইন্টারনেট ঠিক থাকলে "আবার পাঠান" চাপুন। সার্ভার কখনো নেবে না এমন এন্ট্রি এখানে আটকে থাকে না — মালিকের কাছে রিপোর্ট যায়।</p>' +
      (list.length ? '<div class="acts"><button type="button" class="btn block" id="uRetryAll">সব আবার পাঠান</button></div>' : "") +
      "</div>" +
      '<div class="card">' + (list.length ? rows : '<p class="empty">সব এন্ট্রি ক্লাউডে গেছে ✔</p>') + "</div>";
    var hs = $("#uHeldSend", el);
    if (hs) hs.onclick = function () {
      U.confirmDlg("নিশ্চিত তো? এই " + held.count + "টি মোছা ক্লাউডে গেলে ওই রেকর্ডগুলো সব ডিভাইস থেকে মুছে যাবে।").then(function (ok) {
        if (!ok) return;
        hs.disabled = true; hs.textContent = "পাঠানো হচ্ছে…";
        S.confirmHeldDels().then(function () { toast("মোছাগুলো পাঠানো হয়েছে"); U.rerender(); });
      });
    };
    var hd = $("#uHeldDiscard", el);
    if (hd) hd.onclick = function () {
      U.confirmDlg("মোছাগুলো বাদ দিলে ক্লাউডের বর্তমান তথ্য এই ডিভাইসে ফিরে আসবে। বাদ দেওয়ার আগের অবস্থার স্ন্যাপশটও থাকবে। চলবে?").then(function (ok) {
        if (!ok) return;
        hd.disabled = true; hd.textContent = "ফিরিয়ে আনা হচ্ছে…";
        S.discardHeldDels().then(function (r) {
          toast(r.ok ? "মোছা বাদ দেওয়া হয়েছে — ক্লাউডের তথ্য ফিরে এসেছে ✔" : "ফিরিয়ে আনা যায়নি — ইন্টারনেট দেখুন", !r.ok);
          U.rerender();
        });
      });
    };
    $all("[data-uretry]", el).forEach(function (b) {
      b.onclick = function (ev) {
        ev.stopPropagation();
        var en = list[num(b.getAttribute("data-uretry"))];
        b.disabled = true; b.textContent = "পাঠানো হচ্ছে…";
        S.retryUnsentEntry(en).then(function (r) {
          toast(r.ok ? "এন্ট্রিটি ক্লাউডে গেছে ✔" : "এখনো যায়নি — কারণটা তালিকায় দেখুন", !r.ok);
          U.rerender();
        });
      };
    });
    $all("[data-uopen]", el).forEach(function (row) {
      row.onclick = function () { unsentOpen(list[num(row.getAttribute("data-uopen"))]); };
    });
    $all("[data-bapply]", el).forEach(function (b) {
      b.onclick = function () {
        U.confirmDlg("এই বদলটা আপনার (মালিকের) অ্যাকাউন্ট থেকে প্রয়োগ করবেন? বদলটা সব ডিভাইসে যাবে।").then(function (ok) {
          if (!ok) return;
          b.disabled = true; b.textContent = "প্রয়োগ হচ্ছে…";
          S.resolveBlocked(b.getAttribute("data-bapply"), "apply").then(function (r) {
            toast(r.ok ? "প্রয়োগ হয়েছে ✔" : (r.error || "হয়নি"), !r.ok);
            el._blockedFetched = false; U.rerender();
          });
        });
      };
    });
    $all("[data-bdiscard]", el).forEach(function (b) {
      b.onclick = function () {
        U.confirmDlg("এই আটকানো এন্ট্রি বাদ দেবেন? বদলটা কোথাও বসবে না — দরকার হলে পরে নিজে আবার করবেন।").then(function (ok) {
          if (!ok) return;
          b.disabled = true; b.textContent = "বাদ দেওয়া হচ্ছে…";
          S.resolveBlocked(b.getAttribute("data-bdiscard"), "discard").then(function (r) {
            toast(r.ok ? "বাদ দেওয়া হয়েছে" : (r.error || "হয়নি"), !r.ok);
            el._blockedFetched = false; U.rerender();
          });
        });
      };
    });
    var all = $("#uRetryAll", el);
    if (all) all.onclick = function () {
      all.disabled = true; all.textContent = "পাঠানো হচ্ছে…";
      S.retryUnsent({ manual: true }).then(function (r) {
        toast(r.remaining === 0 ? "সব এন্ট্রি ক্লাউডে গেছে ✔" : "এখনো " + r.remaining + "টি এন্ট্রি যায়নি — কারণটা তালিকায় দেখুন", r.remaining !== 0);
        U.rerender();
      });
    };
  });

  /* ================= সিঙ্ক-বাছাই (v1.0.22) =================
   * একই ঘরে দুই ডিভাইসে আলাদা বদল হলে কোনো বদলই নীরবে বাতিল
   * হয় না — দুটো মান এখানে আসে, মালিক যেটা রাখবেন সেটাই সব
   * ডিভাইসে যায়। আপাতত নতুন ছাপের মানটা চলছে (চিহ্নিত)। */
  screen("syncChoices", "syncChoices", function (el) {
    var list = S.syncChoices ? S.syncChoices() : [];
    function when(ts) { return ts ? new Date(ts).toLocaleString("bn-BD") : ""; }
    function sideHtml(c, side) {
      var v = side === "l" ? c.l : c.c;
      var dev = side === "l" ? c.ldev : c.cdev;
      var ts = side === "l" ? c.lt : c.ct;
      var isProv = c.prov === side;
      var photo = v.photo ? '<img src="' + esc(v.photo) + '" alt="" style="max-width:120px;max-height:120px;border-radius:8px;display:block;margin:6px 0">' : "";
      return '<button type="button" class="btn block" data-choice="' + esc(c.cid) + '" data-side="' + side + '" style="text-align:left;margin-top:8px">' +
        '<div class="t1">' + esc(v.text) + (isProv ? ' <span class="muted">(আপাতত এটা আছে)</span>' : "") + "</div>" + photo +
        '<div class="t2 muted">' + esc(dev) + (ts ? " • " + esc(when(ts)) : "") + "</div>" +
        '<div class="t2">এই মানটা রাখুন</div></button>';
    }
    var rows = list.map(function (c) {
      var kindBn = UNSENT_KIND_BN[c.k] || c.k;
      return '<div class="card"><h3>' + esc(kindBn) + (c.ref ? " — " + esc(c.ref) : "") + "</h3>" +
        '<p class="small"><b>' + esc(c.label) + '</b> ঘরে দুই ডিভাইসে আলাদা বদল হয়েছে। কোন মানটা থাকবে বাছুন:</p>' +
        sideHtml(c, "l") + sideHtml(c, "c") + "</div>";
    }).join("");
    el.innerHTML =
      '<div class="card"><h3>⚠ সিঙ্ক বাছাই বাকি (' + fmt(list.length) + "টি)</h3>" +
      '<p class="small muted">একই রেকর্ডের একই ঘরে দুই ডিভাইস থেকে আলাদা বদল এসেছে। কোনোটাই বাতিল হয়নি — আপনি যেটা বাছবেন সেটাই সব ডিভাইসে যাবে। আলাদা ঘরের বদল নিজে থেকেই মিলে যায়, এখানে আসে না।</p></div>' +
      (list.length ? rows : '<div class="card"><p class="empty">কোনো বাছাই বাকি নেই ✔</p></div>');
    $all("[data-choice]", el).forEach(function (b) {
      b.onclick = function () {
        var cid = b.getAttribute("data-choice"), side = b.getAttribute("data-side");
        b.disabled = true; b.textContent = "সংরক্ষণ হচ্ছে…";
        S.resolveSyncChoice(cid, side).then(function (r) {
          toast(r.ok ? "বাছাই সংরক্ষিত হয়েছে ✔" : (r.error || "বাছাই হয়নি"), !r.ok);
          U.rerender();
        });
      };
    });
  });

  /* ================= ইতিহাস ================= */
  screen("history", "history", function (el) {
    /* v1.0.16 (#1): সীমাবদ্ধ সদস্য শুধু নিজের শাখার ইতিহাস দেখবেন */
    var list = S.history().filter(function (h) { return h.branchId === "" ? S.allowedBranchIds() === null : S.canBranch(h.branchId); });
    var hLimit = 150;
    function drawH() {
      var choiceN = S.syncChoiceCount ? S.syncChoiceCount() : 0;
      el.innerHTML = (choiceN > 0
        ? '<div class="card"><h3>⚠ সিঙ্ক বাছাই বাকি (' + fmt(choiceN) + 'টি)</h3><p class="small muted">দুই ডিভাইসে একই ঘরে আলাদা বদল হয়েছে — কোন মান থাকবে বাছুন।</p><button type="button" class="btn block" id="hChoices">বাছাই করুন</button></div>'
        : "") +
        '<div class="card"><h3>পরিবর্তনের ইতিহাস (কে কখন কী বদলেছে)</h3>' +
        (list.length ? list.slice(0, hLimit).map(function (h) {
          var when = h.ts ? new Date(h.ts).toLocaleString("bn-BD") : "";
          return '<div class="list-item"><div class="grow"><div class="t1">' + esc(h.action) + " — " + esc(h.entity) + (h.ref ? " (" + esc(h.ref) + ")" : "") +
            '</div><div class="t2">' + esc(h.by) + " • " + esc(when) + (h.detail ? "<br>" + esc(h.detail) : "") + "</div></div></div>";
        }).join("") : '<p class="empty">' + t("noData") + "</p>") +
        (list.length > hLimit ? '<button type="button" class="btn ghost block" data-hmore>আরো দেখুন (' + fmt(hLimit) + " / " + fmt(list.length) + ")</button>" : "") + "</div>";
      var more = $("[data-hmore]", el);
      if (more) more.onclick = function () { hLimit += 150; drawH(); };
      var hc = $("#hChoices", el);
      if (hc) hc.onclick = function () { go("syncChoices", {}); };
    }
    drawH();
  });
})(typeof self !== "undefined" ? self : this);
