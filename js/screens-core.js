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
      (canW ? '<button class="btn ghost" id="prImport" type="button">⬆ Excel/CSV</button>' : "") + "</div>" +
      /* v1.0.9: সব পণ্যের কোড একসাথে ছাপার বোতাম — তালিকার উপরেই বড় করে,
       * স্ক্রল না করেই চোখে পড়ে (মালিকের অনুরোধ)। */
      (feat("barcode") ? '<button class="btn accent block" id="prLabels" type="button" style="margin:8px 0;font-size:16px;padding:12px">🏷 সব প্রোডাক্টের কোড একসাথে ছাপুন</button>' : "") +
      (feat("barcode") && canW ? '<button class="btn ghost block" id="prRenumber" type="button">🔢 সব কোড সিরিয়ালে সাজান (১, ২, ৩…)</button>' : "") +
      '<div id="prBanner"></div>' +
      '<label>পণ্য খুঁজুন (নাম / বারকোড)<input id="prQ" type="search" value="' + esc(params.q || "") + '"></label>' +
      '<div id="prList"></div>';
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
      if (lblBtn) lblBtn.textContent = "🏷 সব প্রোডাক্টের কোড একসাথে ছাপুন (" + fmt((D().k || []).length) + "টি পণ্য)";
      var q = val(el, "#prQ").trim();
      var rep = H.stockReport(D(), U.branchId());
      var byName = {};
      (rep.rows || []).forEach(function (r) { byName[r.name] = r; byName["nk:" + H.nk(r.name)] = r; });
      var list = (D().k || []).slice().sort(function (a, b) { return String(a.n).localeCompare(String(b.n), "bn"); });
      if (q) {
        var byBc = H.findProductByBarcode(D(), q);
        list = list.filter(function (p) {
          return H.nz(p.n).indexOf(H.nz(q)) >= 0 || (p.barcode && String(p.barcode) === q) || (byBc && byBc.id === p.id);
        });
      }
      var extra = H.prodNames(D()).filter(function (n) { return !(D().k || []).some(function (p) { return H.nk(p.n) === H.nk(n); }); });
      var shown = list.slice(0, prLimit);
      $("#prList", el).innerHTML =
        (list.length ? '<p class="small muted">মোট ' + fmt(list.length) + "টি পণ্য" + (list.length > shown.length ? " — দেখাচ্ছে " + fmt(shown.length) + "টি" : "") + "</p>" : "") +
        (shown.length ? shown.map(function (p) {
          var r = byName[p.n] || byName["nk:" + H.nk(p.n)] || { left: 0, avg: 0, val: 0 };
          var exp = H.expiryAlerts(D(), num(U.settings().expiryWarnDays) || 30).find(function (x) { return x.productId === p.id; });
          return '<div class="card" data-prod="' + p.id + '" style="cursor:pointer"><div style="display:flex;gap:10px;align-items:center">' +
            (feat("productImage") && p.image ? '<img class="thumb" src="' + esc(p.image) + '" alt="">' : '<div class="thumb" style="display:flex;align-items:center;justify-content:center;font-size:24px">📦</div>') +
            '<div style="flex:1;min-width:0"><b>' + esc(p.n) + "</b>" + stockBadgeHTML(r.left, p.min) +
            '<div class="small muted">স্টক ' + fmt(r.left) + " " + esc(p.unit || "") + " • বিক্রয় মূল্য " + money(p.sp) +
            ((flag("cost") || isOwner()) ? " • গড় ক্রয় " + money(r.avg) : "") + (p.barcode ? " • ▦ " + esc(p.barcode) : "") + "</div>" +
            (exp ? '<span class="badge ' + (exp.expired ? "bad" : "warn") + '">' + (exp.expired ? "মেয়াদ শেষ" : "মেয়াদ " + fmt(exp.daysLeft) + " দিন") + ": " + esc(exp.expiryDate) + "</span>" : "") +
            U.batchLinesHTML(r.batches, p.unit) +
            "</div></div></div>";
        }).join("") : '<p class="empty">' + t("noData") + "</p>") +
        (list.length > prLimit ? '<button type="button" class="btn ghost block" id="prMore">আরো দেখুন (' + fmt(prLimit) + " / " + fmt(list.length) + ")</button>" : "") +
        (extra.length ? '<div class="card"><h3>ইনভয়েজে আছে কিন্তু পণ্য তালিকায় নেই</h3>' + extra.map(function (n) {
          return '<div class="list-item"><div class="grow">' + esc(n) + '</div>' + (canW ? '<button type="button" class="btn ghost sm" data-addprod="' + esc(n) + '">তালিকায় যোগ</button>' : "") + "</div>";
        }).join("") + "</div>" : "");
      var more = $("#prMore", el);
      if (more) more.onclick = function () { prLimit += PAGE_SIZE; draw(); };
      $all("[data-prod]", el).forEach(function (n) {
        n.onclick = function () { productForm(n.getAttribute("data-prod")); };
      });
      $all("[data-addprod]", el).forEach(function (b) {
        b.onclick = function () { productForm(null, b.getAttribute("data-addprod")); };
      });
    }
    draw();
    $("#prQ", el).addEventListener("input", function () { prLimit = PAGE_SIZE; draw(); });
    var nw = $("#prNew", el); if (nw) nw.onclick = function () { productForm(null); };
    var sc = $("#prScan", el); if (sc) sc.onclick = function () { U.scanBarcode(function (c) { U.openProductByBarcode(c, false); }); };
    /* v1.0.8: সব পণ্যের লেবেল একসাথে ছাপা। বারকোড-ছাড়া পণ্যে আগে
     * 894 বারকোড বসে (কয়টায় বসবে তা নিশ্চিতকরণে দেখায়), তারপর
     * লেবেল প্রিন্টার/A4 বাছাই করে ছাপা হয়। */
    function bulkLabels() {
      var all = (D().k || []).slice().sort(function (a, b) { return String(a.n).localeCompare(String(b.n), "bn"); });
      if (!all.length) { toast("পণ্য তালিকা খালি", true); return; }
      var missing = all.filter(function (p) { return !H.normBarcode(p.barcode || ""); });
      U.openModal("<h3>🏷 সব লেবেল ছাপুন</h3>" +
        '<p class="small">মোট <b>' + fmt(all.length) + "</b>টি পণ্য। বারকোড আছে <b>" + fmt(all.length - missing.length) + "</b>টির, বারকোড নেই <b>" + fmt(missing.length) + "</b>টির।</p>" +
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
                .map(function (p) { return { id: p.id, n: p.n, barcode: p.barcode, sp: p.sp, priceText: money(p.sp) }; });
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
    /* v1.0.10: সব অটো কোড সিরিয়ালে সাজানো (ক্রমিক ৬০০+ হয়ে গেলে) */
    var rn = $("#prRenumber", el);
    if (rn) rn.onclick = function () {
      var plan = H.planBarcodeRenumber ? H.planBarcodeRenumber(D()) : null;
      if (!plan || !plan.count) { toast("সাজানোর মতো অটো বারকোড নেই", true); return; }
      if (!plan.changedCount) { toast("কোড ইতিমধ্যে সিরিয়ালে সাজানো আছে ✔"); return; }
      U.confirmDlg(fmt(plan.count) + "টি পণ্যের বারকোড ১, ২, ৩… সিরিয়ালে সাজানো হবে (" + fmt(plan.changedCount) + "টির কোড বদলাবে)।\n\n" +
        "• প্যাকেটের নিজের বারকোড বদলাবে না।\n" +
        "• পরের নতুন পণ্য পাবে " + fmt(plan.nextSerial) + " নম্বর কোড।\n" +
        "• আগের ছাপা লেবেল স্ক্যানে চিনবে (পুরনো কোড মনে রাখা হবে), তবে নতুন লেবেল ছাপিয়ে নেওয়া ভালো — আগের লেবেল আর মিলবে না।\n\nচলবে?").then(function (ok) {
        if (!ok) return;
        S.renumberBarcodes().then(function (res) {
          if (!res || !res.ok) { toast("সাজানো হয়নি", true); return; }
          toast(fmt(res.changedCount) + "টি কোড সিরিয়ালে সাজানো হয়েছে ✔");
          U.openModal("<h3>🔢 সিরিয়ালে সাজানো হয়েছে (" + fmt(res.count) + "টি পণ্য)</h3>" +
            '<p class="small">পরের নতুন পণ্য পাবে <b>' + fmt(res.nextSerial) + "</b> নম্বর কোড। আগের ছাপা লেবেল স্ক্যানে চিনবে, তবে নতুন লেবেল ছাপিয়ে নিন। পুরনো→নতুন তালিকা ইতিহাসেও আছে।</p>" +
            tableHTML([{ t: "পণ্য" }, { t: "আগের কোড" }, { t: "নতুন কোড" }],
              (res.changed || []).slice(0, 60).map(function (x) {
                return "<tr><td>" + esc(x.n || "") + "</td><td>" + esc(x.oldCode) + "</td><td>" + esc(x.newCode) + "</td></tr>";
              })) +
            ((res.changed || []).length > 60 ? '<p class="small muted">আরো ' + fmt(res.changed.length - 60) + "টি… (পুরো তালিকা ইতিহাসে)</p>" : "") +
            '<div class="acts"><button class="btn" id="rnOk" type="button">' + t("close") + '</button><button class="btn accent" id="rnPrint" type="button">🏷 নতুন লেবেল ছাপুন</button></div>',
            function (m) {
              $("#rnOk", m).onclick = U.closeModal;
              $("#rnPrint", m).onclick = function () { U.closeModal(); bulkLabels(); };
            });
          draw();
        }).catch(function (err) { toast(String(err && err.message || err), true); });
      });
    };
    var im = $("#prImport", el); if (im) im.onclick = function () { go("importProducts", {}); };
    function productForm(id, presetName) {
      var p = id ? (D().k || []).find(function (x) { return x.id === id; }) : null;
      var canW2 = can("stock", 2), canD = canW2 && (flag("del") || isOwner());
      var rep = p ? (H.stockReport(D()).rows || []).find(function (r) { return r.name === p.n; }) : null;
      U.openModal("<h3>" + (p ? "পণ্য এডিট" : "নতুন পণ্য") + "</h3>" +
        (p && rep ? kv("বর্তমান স্টক", fmt(rep.left) + " " + esc(p.unit || "")) + kv("স্টকের মূল্য", money(rep.val)) : "") +
        '<label>পণ্যের নাম<input id="pfN" value="' + esc(p ? p.n : (presetName || "")) + '"></label>' +
        '<div class="row"><label>একক<input id="pfU" value="' + esc(p ? (p.unit || "") : "") + '" placeholder="কেজি / পিস" autocomplete="off"></label>' +
        '<label>সাধারণ বিক্রয় মূল্য (৳)<input id="pfSp" type="number" min="0" step="any" value="' + esc(p ? p.sp : "") + '"></label>' +
        '<label>কম স্টকের সীমা<input id="pfMin" type="number" min="0" step="any" value="' + esc(p ? p.min : "") + '"></label></div>' +
        '<div id="pfSpHint" class="small warn-t"></div>' +
        '<div class="row"><label>বারকোড<input id="pfBc" value="' + esc(p ? (p.barcode || "") : H.genBarcode(D())) + '"></label>' +
        (feat("barcode") ? '<label>&nbsp;<span class="acts" style="margin:0"><button type="button" class="btn ghost sm" id="pfScan">▦ স্ক্যান</button><button type="button" class="btn ghost sm" id="pfGen">নিজে বসাও</button><button type="button" class="btn ghost sm" id="pfLabel">🏷 লেবেল ছাপুন</button></span></label>' : "") + "</div>" +
        '<div id="pfBcPreview"></div>' +
        (feat("expiry") ? '<div class="row"><label>মেয়াদ শেষের তারিখ<input id="pfExp" type="date" value="' + esc(p ? (p.expiryDate || "") : "") + '"></label>' +
          '<label>ব্যাচ<input id="pfBatch" value="' + esc(p ? (p.batch || "") : "") + '"></label></div>' : "") +
        (feat("unitConversion") ? '<div class="row"><label>বিকল্প একক<input id="pfAlt" value="' + esc(p ? (p.altUnit || "") : "") + '" placeholder="যেমন: গ্রাম"></label>' +
          '<label>রূপান্তর (১ মূল একক = কত বিকল্প)<input id="pfConv" type="number" min="0" step="any" value="' + esc(p ? (p.conversion || "") : "") + '"></label></div>' : "") +
        (feat("productImage") ? '<div class="acts"><button type="button" class="btn ghost sm" id="pfImg">🖼 ছবি বাছুন</button><button type="button" class="btn ghost sm" id="pfCam">📷 ছবি তুলুন</button></div><div id="pfImgBox">' +
          (p && p.image ? '<img class="thumb" style="width:90px;height:90px" src="' + esc(p.image) + '">' : "") + "</div>" : "") +
        '<div class="acts">' +
        (canW2 ? '<button class="btn" id="pfSave" type="button">' + t("save") + "</button>" : "") +
        (p ? '<button class="btn ghost" id="pfDetail" type="button">স্টক বিবরণ</button>' : "") +
        (p && canD ? '<button class="btn danger" id="pfDel" type="button">' + t("del") + "</button>" : "") +
        '<button class="btn ghost" id="pfCancel" type="button">' + t("cancel") + "</button></div>",
        function (m) {
          var image = p ? (p.image || "") : "";
          var imgBtn = $("#pfImg", m), camBtn = $("#pfCam", m);
          function pick(cam) {
            N.pickImage(cam).then(function (dataUrl) {
              if (!dataUrl) return;
              image = dataUrl;
              $("#pfImgBox", m).innerHTML = '<img class="thumb" style="width:90px;height:90px" src="' + esc(dataUrl) + '">';
            });
          }
          if (imgBtn) imgBtn.onclick = function () { pick(false); };
          if (camBtn) camBtn.onclick = function () { pick(true); };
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
            U.confirmDlg("পণ্যটি মুছবেন? ইনভয়েজের ইতিহাস থাকবে।").then(function (ok) {
              if (!ok) return;
              S.del("k", p.id).then(function () { U.closeModal(); toast("মুছে ফেলা হয়েছে"); draw(); });
            });
          };
          var save = $("#pfSave", m);
          if (save) save.onclick = function () {
            if (numVal(m, "#pfSp") < 0) { toast("বিক্রয় মূল্য ঋণাত্মক হতে পারে না — দাম ঠিক করুন", true); return; }
            if (numVal(m, "#pfMin") < 0) { toast("কম স্টকের সীমা ঋণাত্মক হতে পারে না", true); return; }
            var input = {
              id: p ? p.id : undefined,
              n: val(m, "#pfN"), unit: val(m, "#pfU"), sp: numVal(m, "#pfSp"), min: numVal(m, "#pfMin"),
              barcode: val(m, "#pfBc"), image: image,
              expiryDate: val(m, "#pfExp"), batch: val(m, "#pfBatch"),
              altUnit: val(m, "#pfAlt"), conversion: numVal(m, "#pfConv")
            };
            S.saveProduct(input).then(function (res) {
              if (res.ok) { U.closeModal(); toast(res.autoBarcode ? "সেভ হয়েছে — বারকোড: " + res.autoBarcode : t("saved")); draw(); return; }
              if (res.needsConfirm) {
                U.confirmDlg((res.errors || []).map(function (x) { return x.msg; }).join("\n") + "\nএকত্র (merge) করবেন?").then(function (ok) {
                  if (!ok) return;
                  input.confirmMerge = true;
                  S.saveProduct(input).then(function (r2) { if (showResult(r2)) { U.closeModal(); draw(); } });
                });
              } else showResult(res);
            });
          };
        });
    }
  });

  /* ================= স্টক রিপোর্ট ================= */
  screen("stock", "stockReport", function (el) {
    var canCost = flag("cost") || isOwner();
    var rep = null;
    function totalOpening() {
      if (rep.totalOpening != null) return rep.totalOpening;
      return (rep.rows || []).reduce(function (a, r) { return a + num(r.opening); }, 0);
    }
    function stockTableHTML(forPaper) {
      var ranged = rangeActive(getRange("stk"));
      var head = [{ t: t("productsHead") }];
      if (ranged) head.push({ t: "আগের জের", num: true });
      head.push({ t: "এসেছে", num: true }, { t: "গেছে", num: true }, { t: "আছে", num: true });
      if (canCost) head.push({ t: "গড় দাম", num: true }, { t: "মূল্য", num: true });
      var rows = (rep.rows || []).map(function (r) {
        var st = stockStateOf(r.left, r.min);
        return '<tr class="' + (st !== "ok" ? "low" : "") + '"' + (forPaper ? "" : ' data-stock="' + esc(r.name) + '" style="cursor:pointer"') + '><td><span class="cell-flex">' + U.thumbHTML(r.image, "thumb-sm") +
          '<span><b>' + esc(r.name) + "</b>" + stockBadgeHTML(r.left, r.min) + (forPaper ? "" : ' <span class="small muted">চলাচল ›</span>') + (r.inTransit ? ' <span class="badge">পথে ' + fmt(r.inTransit) + "</span>" : "") +
          U.batchLinesHTML(r.batches, r.unit) + "</span></span></td>" +
          (ranged ? '<td class="num">' + fmt(num(r.opening)) + "</td>" : "") +
          '<td class="num">' + fmt(r.inQ) + '</td><td class="num">' + fmt(r.outQ) +
          '</td><td class="num"><b>' + fmt(r.left) + "</b> " + esc(r.unit || "") + "</td>" +
          (canCost ? '<td class="num">' + money(r.avg) + '</td><td class="num">' + money(r.val) + "</td>" : "") + "</tr>";
      });
      var foot = '<tr class="total"><td>মোট</td>' + (ranged ? '<td class="num">' + fmt(totalOpening()) + "</td>" : "") +
        '<td class="num">' + fmt(rep.totalIn) + '</td><td class="num">' + fmt(rep.totalOut) + '</td><td class="num">' + fmt(rep.totalLeft) + "</td>" +
        (canCost ? '<td class="num"></td><td class="num">' + money(rep.totalVal) + "</td>" : "") + "</tr>";
      return tableHTML(head, rows, foot);
    }
    function draw() {
      var rng = getRange("stk");
      rep = H.stockReport(D(), U.branchId(), rng.from, rng.to);
      var hint = $("#stkHint", el);
      if (hint) hint.textContent = rangeActive(rng)
        ? "পণ্যের নামে চাপ দিলে সব চলাচল দেখা যাবে। আগের জের + এসেছে − গেছে = আছে (আছে = বেছে নেওয়া সময়কালের শেষ পর্যন্তের স্টক)। লাল ব্যাজ = স্টক নেই, হলুদ ব্যাজ = কম স্টক।"
        : "পণ্যের নামে চাপ দিলে সব চলাচল দেখা যাবে। এসেছে/গেছে/আছে সব সময়ের মোট। লাল ব্যাজ = স্টক নেই, হলুদ ব্যাজ = কম স্টক।";
      $("#stkBody", el).innerHTML = '<div class="card"><h3>' + t("stockReport") + "</h3>" + stockTableHTML(false) + "</div>";
      $all("[data-stock]", el).forEach(function (n) {
        n.onclick = function () { go("stockDetail", { name: n.getAttribute("data-stock") }); };
      });
    }
    el.innerHTML = U.rangeBar("stk") +
      '<p class="small muted" id="stkHint"></p>' +
      '<div id="stkBody"></div>' + U.reportActions(t("stockReport"), null, null, null, true);
    draw();
    U.bindRange(el, "stk", draw);
    U.bindReportActions(el, t("stockReport"), function () {
      var ranged = rangeActive(getRange("stk"));
      var lines = ranged
        ? [{ cols: [{ t: "পণ্য", w: 0.26 }, { t: "আগের জের", w: 0.12, align: "right" }, { t: "এসেছে", w: 0.12, align: "right" }, { t: "গেছে", w: 0.12, align: "right" }, { t: "আছে", w: 0.14, align: "right" }, { t: "মূল্য", w: 0.24, align: "right" }], bold: true }]
        : [{ cols: [{ t: "পণ্য", w: 0.34 }, { t: "এসেছে", w: 0.14, align: "right" }, { t: "গেছে", w: 0.14, align: "right" }, { t: "আছে", w: 0.16, align: "right" }, { t: "মূল্য", w: 0.22, align: "right" }], bold: true }];
      (rep.rows || []).forEach(function (r) {
        lines.push(ranged
          ? { cols: [{ t: r.name, w: 0.26 }, { t: fmt(num(r.opening)), w: 0.12, align: "right" }, { t: fmt(r.inQ), w: 0.12, align: "right" }, { t: fmt(r.outQ), w: 0.12, align: "right" }, { t: fmt(r.left) + (r.unit ? " " + r.unit : ""), w: 0.14, align: "right" }, { t: canCost ? money(r.val) : "", w: 0.24, align: "right" }] }
          : { cols: [{ t: r.name, w: 0.34 }, { t: fmt(r.inQ), w: 0.14, align: "right" }, { t: fmt(r.outQ), w: 0.14, align: "right" }, { t: fmt(r.left) + (r.unit ? " " + r.unit : ""), w: 0.16, align: "right" }, { t: canCost ? money(r.val) : "", w: 0.22, align: "right" }] });
        (r.batches || []).filter(function (b) { return b.expiryDate; }).forEach(function (b) {
          lines.push({ l: "    মেয়াদ " + b.expiryDate + (b.batch ? " (" + b.batch + ")" : ""), r: fmt(b.qty) + (r.unit ? " " + r.unit : "") });
        });
      });
      lines.push({ sep: true });
      lines.push({ l: "মোট — " + (ranged ? "আগের জের " + fmt(totalOpening()) + " • " : "") + "এসেছে " + fmt(rep.totalIn) + " • গেছে " + fmt(rep.totalOut) + " • আছে " + fmt(rep.totalLeft), r: canCost ? money(rep.totalVal) : "", bold: true });
      return lines;
    }, function () {
      return U.paperWrap(t("stockReport"), rangeSubText("stk"), stockTableHTML(true));
    }, "stock-report.pdf", function () {
      var ranged = rangeActive(getRange("stk"));
      var head = [{ v: "পণ্য", bold: true }];
      if (ranged) head.push({ v: "আগের জের", bold: true });
      head.push({ v: "এসেছে", bold: true }, { v: "গেছে", bold: true }, { v: "আছে", bold: true }, { v: "একক", bold: true }, { v: "গড় দাম", bold: true }, { v: "মূল্য", bold: true }, { v: "ব্যাচ (মেয়াদ: পরিমাণ)", bold: true });
      var out = [[{ v: t("stockReport"), bold: true }], [{ v: rangeSubText("stk") }], [], head];
      (rep.rows || []).forEach(function (r) {
        var row = [r.name];
        if (ranged) row.push(num(r.opening));
        row.push(num(r.inQ), num(r.outQ), num(r.left), r.unit || "", canCost ? num(r.avg) : "", canCost ? num(r.val) : "",
          (r.batches || []).map(function (b) { return (b.expiryDate || "তারিখ ছাড়া") + ": " + b.qty; }).join("; "));
        out.push(row);
      });
      var tot = [{ v: "মোট", bold: true }];
      if (ranged) tot.push({ v: num(totalOpening()), bold: true });
      tot.push({ v: num(rep.totalIn), bold: true }, { v: num(rep.totalOut), bold: true }, { v: num(rep.totalLeft), bold: true }, "", "", canCost ? { v: num(rep.totalVal), bold: true } : "", "");
      out.push(tot);
      return { filename: "stock-report.xlsx", sheets: [{ name: "স্টক রিপোর্ট", rows: out, widths: ranged ? [34, 12, 12, 12, 12, 10, 14, 16, 36] : [34, 12, 12, 12, 10, 14, 16, 36] }] };
    });
  });
  screen("stockDetail", function (p) { return p.name || t("stockReport"); }, function (el, params) {
    var det = H.stockDetail(D(), params.name, U.branchId());
    if (!det) { el.innerHTML = '<div class="alert bad">পণ্য পাওয়া যায়নি</div>'; return; }
    var kindLb = { purchase: "ক্রয়", sale: "বিক্রয়", saleReturn: "বিক্রয় রিটার্ন", purchaseReturn: "ক্রয় রিটার্ন", adjustment: "সমন্বয়", transferIn: "শাখা থেকে এসেছে", transferOut: "শাখায় গেছে" };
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
    var batchCard = feat("expiry") ? '<div class="card"><h3>ব্যাচ অনুযায়ী স্টক (মেয়াদের তারিখ)</h3>' +
      (bs.batches.length ? tableHTML([{ t: "মেয়াদ শেষের তারিখ" }, { t: "ব্যাচ" }, { t: "আছে", num: true }],
        bs.batches.map(function (b) {
          var days = b.expiryDate ? H.daysBetween(U.today(), b.expiryDate) : null;
          return "<tr><td>" + (b.expiryDate ? esc(b.expiryDate) + (days != null && days < 0 ? ' <span class="badge bad">মেয়াদ শেষ</span>' : days != null && days <= (num(U.settings().expiryWarnDays) || 30) ? ' <span class="badge warn">মেয়াদ ' + fmt(days) + " দিন</span>" : "") : "তারিখ ছাড়া") +
            "</td><td>" + esc(b.batch || "—") + '</td><td class="num">' + fmt(b.qty) + unit + "</td></tr>";
        }),
        '<tr class="total"><td colspan="2">মোট</td><td class="num">' + fmt(bs.total) + unit + "</td></tr>")
        : '<p class="empty">স্টক নেই।</p>') +
      (prodRec && can("stock", 2) ? '<button class="btn ghost block" id="sdSplit" type="button">✂ স্টক তারিখ অনুযায়ী ভাগ করুন</button><p class="small muted">আগের স্টকে মেয়াদের তারিখ বসাতে এখানে ভাগ করুন — যেমন ১০০ পিসের মধ্যে ৪০ পিসের মেয়াদ এক তারিখ, বাকির অন্য তারিখ।</p>' : "") +
      "</div>" : "";
    el.innerHTML =
      '<div class="grid3"><div class="stat"><div class="lb">মোট এসেছে</div><div class="vl">' + fmt(det.totalIn) + unit + '</div></div>' +
      '<div class="stat"><div class="lb">মোট গেছে</div><div class="vl">' + fmt(det.totalOut) + unit + '</div></div>' +
      '<div class="stat accent"><div class="lb">বর্তমান স্টক</div><div class="vl">' + fmt(det.left) + unit + "</div></div></div>" + batchCard +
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
      var rowsHtml = '<div class="row split-row"><label>মেয়াদ শেষের তারিখ<input type="date" data-sp="exp"></label><label>ব্যাচ (ঐচ্ছিক)<input data-sp="bt"></label><label>পরিমাণ<input type="number" min="0" step="any" data-sp="q"></label></div>';
      U.openModal("<h3>স্টক তারিখ অনুযায়ী ভাগ করুন — " + esc(det.name) + "</h3>" +
        '<p class="small muted">বর্তমান স্টক ' + fmt(bs.total) + unit + " (তারিখ ছাড়া " + fmt(bs.undated) + unit + ")। প্রতিটা সারিতে একটা মেয়াদের তারিখ ও সেই তারিখের পরিমাণ দিন। মোট ভাগ বর্তমান স্টকের বেশি হতে পারবে না।</p>" +
        '<div id="spRows">' + rowsHtml + "</div>" +
        '<button type="button" class="btn ghost sm" id="spAdd">＋ আরেকটা তারিখ</button>' +
        '<div id="spMsg" class="bad small"></div>' +
        '<div class="acts"><button class="btn ghost" id="spC" type="button">' + t("cancel") + '</button><button class="btn" id="spGo" type="button">' + t("save") + "</button></div>",
        function (m) {
          $("#spAdd", m).onclick = function () {
            var d = document.createElement("div"); d.innerHTML = rowsHtml; $("#spRows", m).appendChild(d.firstChild);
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
    el.innerHTML =
      (canW ? '<div class="card"><h3>স্টক সমন্বয় (নষ্ট / হারানো / নমুনা)</h3>' +
        '<div class="row"><label>' + t("date") + '<input type="date" id="aD" value="' + U.today() + '"></label>' +
        '<label>পণ্য<select id="aI">' + H.prodNames(D()).map(function (n) { return '<option value="' + esc(n) + '">' + esc(n) + " (স্টক " + fmt(H.stockOf(D(), n, U.writeBranch())) + ")</option>"; }).join("") + "</select></label>" +
        '<label>' + t("qty") + '<input type="number" id="aQ" min="0" step="any"></label>' +
        '<label>' + t("note") + '<input id="aN"></label></div>' +
        '<button class="btn block" id="aSave" type="button">সমন্বয় সংরক্ষণ</button>' +
        '<p class="small muted">এতে স্টক কমবে, আর গড় ক্রয়দামে ক্ষতি হিসেবে লাভ-ক্ষতিতে বাদ যাবে।</p></div>' : "") +
      '<div class="card"><h3>সমন্বয়ের তালিকা</h3><div id="aList"></div></div>';
    function draw() {
      var list = (D().a || []).slice().sort(function (a, b) { return String(b.d).localeCompare(String(a.d)); });
      $("#aList", el).innerHTML = list.length ? list.map(function (a) {
        return '<div class="list-item"><div class="grow"><div class="t1">' + esc(a.i) + " — " + fmt(a.q) + '</div><div class="t2">' + esc(a.d) + " • " + esc(a.n || "") + "</div></div>" +
          (canW && (flag("edit") || isOwner()) ? '<button type="button" class="btn ghost sm" data-aedit="' + a.id + '">' + t("edit") + "</button>" : "") +
          (canW && (flag("del") || isOwner()) ? delBtn("a", a.id) : "") + "</div>";
      }).join("") : '<p class="empty">' + t("noData") + "</p>";
      bindDeletes(el, draw);
      $all("[data-aedit]", el).forEach(function (b) {
        b.onclick = function () {
          var a = (D().a || []).find(function (x) { return x.id === b.getAttribute("data-aedit"); });
          if (!a) return;
          $("#aD", el).value = a.d; $("#aI", el).value = a.i; $("#aQ", el).value = a.q; $("#aN", el).value = a.n || "";
          $("#aSave", el).textContent = "সমন্বয় হালনাগাদ";
          $("#aSave", el).onclick = function () {
            var input = { d: val(el, "#aD"), i: val(el, "#aI"), q: numVal(el, "#aQ"), n: val(el, "#aN") };
            confirmFuture(input.d).then(function (fok) {
              if (!fok) return;
              var chk = H.adjustmentGuard ? H.adjustmentGuard(D(), input, a.id) : null;
              if (chk) { toast(chk, true); return; }
              if (H.isMonthLocked(D(), input.d) || H.isMonthLocked(D(), a.d)) { toast("লক করা মাসের সমন্বয় বদলানো যাবে না", true); return; }
              var before = H.clone(a);
              Object.assign(a, { d: input.d, i: H.canon(input.i, H.prodNames(D())), q: input.q, n: H.nm(input.n) });
              S.put("a", a).then(function () { return S.logEdit("a", before, a); }).then(function () {
                toast(t("saved")); U.rerender();
              });
            });
          };
        };
      });
    }
    draw();
    var save = $("#aSave", el);
    if (save) save.onclick = function () {
      confirmFuture(val(el, "#aD")).then(function (fok) {
        if (!fok) return;
        S.addAdjustment({ d: val(el, "#aD"), i: val(el, "#aI"), q: numVal(el, "#aQ"), n: val(el, "#aN"), branchId: U.writeBranch() })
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
    function expRows() { return (D().e || []).slice().sort(function (a, b) { return String(b.d).localeCompare(String(a.d)); }); }
    function draw() {
      var list = expRows();
      var et = $("#eTotals", el);
      if (et) et.innerHTML = '<div class="totals-bar"><span>মোট ' + fmt(list.length) + 'টি খরচ</span><span>মোট খরচ: <b>' + money(list.reduce(function (a, e) { return a + num(e.a); }, 0)) + "</b></span></div>";
      $("#eList", el).innerHTML = list.length ? list.map(function (e) {
        var locked = !!e.fn;
        return '<div class="list-item"><div class="grow"><div class="t1">' + esc(e.c) + " — " + money(e.a) + '</div><div class="t2">' + esc(e.d) + " • " + esc(e.n || "") +
          (e.fx ? ' <span class="badge">স্থায়ী</span>' : "") + (locked ? ' <span class="badge warn">সুদ</span>' : "") + "</div></div>" +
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
            '<label>' + t("amount") + '<input type="number" id="eeA" min="0" step="any" value="' + esc(e.a) + '"></label>' +
            '<div class="acts"><button class="btn ghost" id="eeC2" type="button">' + t("cancel") + '</button><button class="btn" id="eeGo" type="button">' + t("save") + "</button></div>",
            function (m) {
              $("#eeC2", m).onclick = U.closeModal;
              $("#eeGo", m).onclick = function () {
                confirmFuture(val(m, "#eeD")).then(function (fok) {
                  if (!fok) return;
                  S.editExpense(e.id, { d: val(m, "#eeD"), c: val(m, "#eeC"), n: val(m, "#eeN"), medium: val(m, "#eeM"), a: numVal(m, "#eeA") })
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
      list.forEach(function (e) { lines.push({ cols: [{ t: e.d, w: 0.16 }, { t: e.c, w: 0.3 }, { t: e.n || "", w: 0.3 }, { t: money(e.a), w: 0.24, align: "right" }] }); });
      lines.push({ sep: true });
      lines.push({ l: "মোট খরচ", r: money(list.reduce(function (a, e) { return a + num(e.a); }, 0)), bold: true });
      return lines;
    }, function () {
      var list = expRows();
      return U.paperWrap("খরচের তালিকা", "",
        tableHTML([{ t: t("date") }, { t: "খাত" }, { t: t("note") }, { t: t("amount"), num: true }],
          list.map(function (e) { return "<tr><td>" + esc(e.d) + "</td><td>" + esc(e.c) + "</td><td>" + esc(e.n || "") + '</td><td class="num">' + money(e.a) + "</td></tr>"; }),
          '<tr class="total"><td colspan="3">মোট</td><td class="num">' + money(list.reduce(function (a, e) { return a + num(e.a); }, 0)) + "</td></tr>"));
    }, "expenses.pdf", function () {
      var list = expRows();
      var out = [[{ v: "খরচের তালিকা", bold: true }], [], [{ v: "তারিখ", bold: true }, { v: "খাত", bold: true }, { v: "নোট", bold: true }, { v: "পরিমাণ", bold: true }]];
      list.forEach(function (e) { out.push([e.d, e.c, e.n || "", num(e.a)]); });
      out.push([{ v: "মোট", bold: true }, "", "", { v: list.reduce(function (a, e) { return a + num(e.a); }, 0), bold: true }]);
      return { filename: "expenses.xlsx", sheets: [{ name: "খরচ", rows: out, widths: [14, 26, 30, 16] }] };
    });
    drawHeads(); draw();
    var save = $("#eSave", el);
    if (save) save.onclick = function () {
      confirmFuture(val(el, "#eD")).then(function (fok) {
        if (!fok) return;
        S.addExpense({ d: val(el, "#eD"), c: val(el, "#eC"), n: val(el, "#eN"), medium: val(el, "#eM"), a: numVal(el, "#eA"), branchId: U.writeBranch() })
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
        '<label>' + t("note") + '<input id="fN" placeholder="যেমন: দোকান ভাড়া"></label></div>' +
        '<div class="switch-row"><div class="grow">নির্ধারিত তারিখে নিজে থেকে খরচ হিসেবে যোগ হবে</div><label class="switch"><input type="checkbox" id="fAuto"><span class="tr"></span></label></div>' +
        '<button class="btn block" id="fSave" type="button">স্থায়ী খরচ সংরক্ষণ</button></div>' : "") +
      '<div class="card"><h3>চালু থাকা স্থায়ী খরচ</h3><div id="fList"></div></div>' +
      '<div class="card"><h3>মাসিক তালিকা</h3><label>মাস<input type="month" id="fMon" value="' + mon + '"></label><div id="fChk"></div>' +
      (canW ? '<div class="acts"><button class="btn" id="fAll" type="button">বাকি সব এখন দিন</button></div>' : "") + "</div>";
    function drawList() {
      var list = D().f || [];
      $("#fList", el).innerHTML = list.length ? list.map(function (f) {
        return '<div class="list-item"><div class="grow"><div class="t1">' + esc(f.c) + " — " + money(f.a) + '</div><div class="t2">প্রতি মাসের ' + fmt(f.day) + " তারিখ • " + esc(f.m) + (f.auto ? " • অটো" : "") + (f.on === false ? ' <span class="badge bad">বন্ধ</span>' : "") + "</div></div>" +
          (canW ? '<button type="button" class="btn ghost sm" data-fedit="' + f.id + '">' + t("edit") + "</button>" : "") +
          (canW ? '<button type="button" class="btn ghost sm" data-ftoggle="' + f.id + '">' + (f.on === false ? "চালু" : "বন্ধ") + "</button>" : "") +
          (canW && (flag("del") || isOwner()) ? delBtn("f", f.id) : "") + "</div>";
      }).join("") : '<p class="empty">' + t("noData") + "</p>";
      bindDeletes(el, function () { drawList(); drawChk(); });
      $all("[data-ftoggle]", el).forEach(function (b) {
        b.onclick = function () {
          var f = (D().f || []).find(function (x) { return x.id === b.getAttribute("data-ftoggle"); });
          S.saveFixed({ id: f.id, c: f.c, a: f.a, day: f.day, m: f.m, n: f.n, auto: f.auto, on: f.on === false })
            .then(function (res) { if (showResult(res)) { drawList(); drawChk(); } });
        };
      });
      $all("[data-fedit]", el).forEach(function (b) {
        b.onclick = function () {
          var f = (D().f || []).find(function (x) { return x.id === b.getAttribute("data-fedit"); });
          $("#fC", el).value = f.c; $("#fA", el).value = f.a; $("#fDay", el).value = f.day; $("#fM", el).value = f.m; $("#fN", el).value = f.n || "";
          $("#fAuto", el).checked = !!f.auto;
          $("#fSave", el).textContent = "স্থায়ী খরচ হালনাগাদ";
          $("#fSave", el).onclick = function () {
            S.saveFixed({ id: f.id, c: val(el, "#fC"), a: numVal(el, "#fA"), day: numVal(el, "#fDay"), m: val(el, "#fM"), n: val(el, "#fN"), auto: $("#fAuto", el).checked, on: f.on !== false })
              .then(function (res) { if (showResult(res)) U.rerender(); });
          };
          el.scrollTop = 0;
        };
      });
    }
    function drawChk() {
      var m = val(el, "#fMon") || mon;
      var st = H.fxMonthStatus(D(), m);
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
      S.saveFixed({ c: val(el, "#fC"), a: numVal(el, "#fA"), day: numVal(el, "#fDay"), m: val(el, "#fM"), n: val(el, "#fN"), auto: $("#fAuto", el).checked, branchId: U.writeBranch() })
        .then(function (res) { if (showResult(res)) U.rerender(); });
    };
    var all = $("#fAll", el);
    if (all) all.onclick = function () {
      var m = val(el, "#fMon") || mon;
      var st = H.fxMonthStatus(D(), m);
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
    var list = (D().r || []).slice().sort(function (a, b) { return String(b.d).localeCompare(String(a.d)); });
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
      var all = (D().t || []).slice().sort(function (a, b) { return String(b.d).localeCompare(String(a.d)); });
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
            '<label>' + t("note") + '<input id="teN" value="' + esc(x.n || "") + '"></label>' +
            '<div class="acts"><button class="btn ghost" id="teC" type="button">' + t("cancel") + '</button><button class="btn" id="teGo" type="button">' + t("save") + "</button></div>",
            function (m) {
              $("#teC", m).onclick = U.closeModal;
              $("#teGo", m).onclick = function () {
                confirmFuture(val(m, "#teD")).then(function (fok) {
                  if (!fok) return;
                  S.editTx(x.id, { d: val(m, "#teD"), medium: val(m, "#teM"), a: numVal(m, "#teA"), n: val(m, "#teN") })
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
        S.addManualTx({ d: val(el, "#tD"), kind: val(el, "#tK"), medium: val(el, "#tM"), to: val(el, "#tTo"), amount: numVal(el, "#tA"), n: val(el, "#tN"), branchId: U.writeBranch() })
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
      '<div class="card"><h3>সবার বাকির সারাংশ</h3><div id="lSum"></div></div>';
    var ledLimit = PAGE_SIZE;
    function summaryRows() {
      var rows = H.partySummary(D(), kind);
      /* শুধু তালিকায় থাকা (এখনো লেনদেন হয়নি) পার্টিও সারাংশে দেখাবে —
       * নইলে লেজার থেকে যোগ করা নতুন পার্টি তালিকায় আসে না। */
      var seen = {};
      rows.forEach(function (r) { seen[H.nk(r.n)] = 1; });
      (D().parties || []).forEach(function (p) {
        var pk = p.kind === "supplier" ? "p" : p.kind === "both" ? kind : "s";
        if (pk !== kind || !p.name || seen[H.nk(p.name)]) return;
        seen[H.nk(p.name)] = 1;
        rows.push({ k: kind, n: p.name, ph: p.ph || "", ad: p.ad || "", due: 0, tot: 0, count: 0, lastDate: "" });
      });
      return rows;
    }
    function drawSum() {
      var rows = summaryRows();
      var shown = rows.slice(0, ledLimit);
      $("#lSum", el).innerHTML = tableHTML(
        [{ t: t("name") }, { t: t("mobile") }, { t: "মোট লেনদেন", num: true }, { t: t("due"), num: true }, { t: "" }],
        shown.map(function (r, i) {
          return "<tr><td>" + esc(r.n) + "</td><td>" + esc(r.ph || "") + '</td><td class="num">' + money(r.tot) + '</td><td class="num">' + money(r.due) +
            '</td><td><button type="button" class="btn ghost sm" data-led="' + i + '">লেজার</button>' +
            (feat("khataEntry") && can("ledger", 2) ? '<button type="button" class="btn ghost sm" data-khata="' + i + '">✍ এন্ট্রি</button>' : "") + "</td></tr>";
        }),
        '<tr class="total"><td colspan="2">মোট (' + fmt(rows.length) + ' জন)</td><td class="num">' + money(rows.reduce(function (a, r) { return a + num(r.tot); }, 0)) + '</td><td class="num">' + money(rows.reduce(function (a, r) { return a + num(r.due); }, 0)) + '</td><td></td></tr>') +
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
        '<label>বকেয়ার তারিখ<input id="lpD" type="date" value="' + U.today() + '"></label></div>' +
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
                    a: openAmt, d: d, n: "শুরুর বকেয়া", branchId: U.writeBranch(),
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
      var led = H.partyLedger(D(), kind, name, rng.from, rng.to);
      if (!led) {
        /* শুধু তালিকায় থাকা পার্টির খালি লেজার (এখনো লেনদেন হয়নি) */
        var reg = (D().parties || []).find(function (p) { return H.nk(p.name || "") === H.nk(name); });
        if (!reg) { toast("লেজার পাওয়া যায়নি", true); return; }
        led = { k: kind, name: reg.name, ph: reg.ph || "", ad: reg.ad || "", opening: 0, hasOpening: false, rows: [], balance: 0, label: H.dueLabel(kind, 0, U.settings()) };
      }
      var msg = H.dueMessage(D(), { k: kind, n: led.name, ph: led.ph, due: led.balance });
      var html = '<div class="card"><h3>' + esc(led.name) + (led.ph ? " • " + esc(led.ph) : "") + "</h3>" +
        (led.hasOpening ? kv("পূর্বের জের", money(led.opening)) : "") +
        tableHTML([{ t: t("date") }, { t: "বিবরণ" }, { t: "নম্বর" }, { t: "দেনা (+)", num: true }, { t: "জমা (−)", num: true }, { t: "জের", num: true }],
          (led.rows || []).map(function (r, i) {
            return '<tr data-ledrow="' + i + '"><td>' + esc(r.d) + "</td><td>" + esc(r.t) + "</td><td>" + esc(r.no) + '</td><td class="num">' + (r.dr ? money(r.dr) : "") + '</td><td class="num">' + (r.cr ? money(r.cr) : "") + '</td><td class="num">' + money(r.balance) + "</td></tr>";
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
      $("#lBody", el).innerHTML = html;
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
        return U.paperWrap("লেজার — " + led.name, (led.ph ? led.ph + " • " : "") + rangeSubText("led"),
          (led.hasOpening ? kv("পূর্বের জের", money(led.opening)) : "") +
          tableHTML([{ t: t("date") }, { t: "বিবরণ" }, { t: "নম্বর" }, { t: "দেনা (+)", num: true }, { t: "জমা (−)", num: true }, { t: "জের", num: true }],
            (led.rows || []).map(function (r) { return "<tr><td>" + esc(r.d) + "</td><td>" + esc(r.t) + "</td><td>" + esc(r.no) + '</td><td class="num">' + (r.dr ? money(r.dr) : "") + '</td><td class="num">' + (r.cr ? money(r.cr) : "") + '</td><td class="num">' + money(r.balance) + "</td></tr>"; }),
            '<tr class="total"><td colspan="3">মোট</td><td class="num">' + money(tt.dr) + '</td><td class="num">' + money(tt.cr) + '</td><td class="num">' + money(led.balance) + "</td></tr>") +
          kv("শেষ অবস্থা", esc(led.label)));
      }
      function ledLines() {
        var tt = ledTotals();
        var lines = [{ l: led.name + (led.ph ? " • " + led.ph : ""), r: "", bold: true }];
        if (led.hasOpening) lines.push({ l: "পূর্বের জের", r: money(led.opening) });
        lines.push({ sep: true });
        lines.push({ cols: [{ t: "তারিখ", w: 0.14 }, { t: "বিবরণ", w: 0.26 }, { t: "নম্বর", w: 0.14 }, { t: "দেনা", w: 0.15, align: "right" }, { t: "জমা", w: 0.15, align: "right" }, { t: "জের", w: 0.16, align: "right" }], bold: true });
        (led.rows || []).forEach(function (r) { lines.push({ cols: [{ t: r.d, w: 0.14 }, { t: r.t, w: 0.26 }, { t: r.no, w: 0.14 }, { t: r.dr ? money(r.dr) : "", w: 0.15, align: "right" }, { t: r.cr ? money(r.cr) : "", w: 0.15, align: "right" }, { t: money(r.balance), w: 0.16, align: "right" }] }); });
        lines.push({ sep: true });
        lines.push({ l: "মোট — দেনা " + money(tt.dr) + " • জমা " + money(tt.cr), r: money(led.balance), bold: true });
        lines.push({ l: "শেষ অবস্থা", r: led.label, bold: true });
        return lines;
      }
      $("#lPrint", el).onclick = function () { U.printHTML(ledPaper()); };
      $("#lPdf", el).onclick = function () { U.pdfDownload("লেজার — " + led.name, ledLines(), "ledger.pdf"); };
      $("#lXlsx", el).onclick = function () {
        var tt = ledTotals();
        var out = [[{ v: "লেজার — " + led.name, bold: true }], [{ v: rangeSubText("led") }], [],
          [{ v: "তারিখ", bold: true }, { v: "বিবরণ", bold: true }, { v: "নম্বর", bold: true }, { v: "দেনা", bold: true }, { v: "জমা", bold: true }, { v: "জের", bold: true }]];
        (led.rows || []).forEach(function (r) { out.push([r.d, r.t, r.no, num(r.dr), num(r.cr), num(r.balance)]); });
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
      var hits = q ? H.searchParties(D(), q, { kind: kind, limit: 10 }) : [];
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
    function draw() {
      var rng = getRange("exp");
      led = H.expenseLedger(D(), rng.from || "1900-01-01", rng.to || U.today(), {
        head: val(el, "#elH"), group: val(el, "#elG"), branchId: U.branchId()
      });
      $("#elBody", el).innerHTML =
        '<div class="card">' + kv("লাভ-ক্ষতিতে যাওয়া খরচ", money(led.plTotal)) + kv("ক্রয় খরচসহ মোট", money(led.total)) +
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
    }, function () { return U.paperWrap(t("expenseLedger"), "", kv("মোট খরচ", money(led.total)) + elTables()); }, "expense-ledger.pdf", function () {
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
      var sum = H.fundSummary(D());
      var parties = [{ id: "", n: "মালিক (নিজে)" }].concat(D().u || []);
      $("#nSum", el).innerHTML = tableHTML(
        [{ t: "পক্ষ" }, { t: "বিনিয়োগ বাকি", num: true }, { t: "ঋণ বাকি", num: true }, { t: "মোট সুদ", num: true }, { t: "" }],
        parties.map(function (p) {
          var inv = H.fundBalance(D(), p.id, "inv"), loan = H.fundBalance(D(), p.id, "loan");
          var intr = (D().n || []).filter(function (f) { return (f.pt || "") === p.id; }).reduce(function (a, f) { return a + num(f.int); }, 0);
          return "<tr><td>" + esc(p.n) + '</td><td class="num">' + money(inv) + '</td><td class="num">' + money(loan) + '</td><td class="num">' + money(intr) +
            '</td><td><button type="button" class="btn ghost sm" data-fled="' + esc(p.id) + '">লেজার</button></td></tr>';
        }));
      $all("[data-fled]", el).forEach(function (b) {
        b.onclick = function () {
          /* ফান্ড লেজার সব সময়ের সব লেনদেন দেখায় (পরিসর-ফিল্টার নেই) */
          var led = H.fundLedger(D(), b.getAttribute("data-fled"), "", "");
          $("#nLedger", el).innerHTML = '<div class="card"><h3>লেজার — ' + esc(led.name) + "</h3>" +
            kv("বিনিয়োগ বাকি", money(led.invBalance)) + kv("ঋণ বাকি", money(led.loanBalance)) +
            tableHTML([{ t: t("date") }, { t: "বিবরণ" }, { t: t("amount"), num: true }, { t: "বিনিয়োগ জের", num: true }, { t: "ঋণ জের", num: true }],
              (led.rows || []).map(function (r) {
                return "<tr><td>" + esc(r.d) + "</td><td>" + esc(r.n || r.t || "") + '</td><td class="num">' + money(r.a) + '</td><td class="num">' + money(r.invBalance) + '</td><td class="num">' + money(r.loanBalance) + "</td></tr>";
              })) + "</div>";
          el.scrollTop = el.scrollHeight;
        };
      });
      var list = (D().n || []).slice().sort(function (a, b) { return String(b.d).localeCompare(String(a.d)); });
      $("#nList", el).innerHTML = list.length ? list.map(function (f) {
        var p = (D().u || []).find(function (x) { return x.id === f.pt; });
        return '<div class="list-item"><div class="grow"><div class="t1">' + esc(H.TYN[f.ty] || f.ty) + " — " + esc(p ? p.n : "মালিক") + '</div><div class="t2">' + esc(f.d) + " • " + esc(f.m) + (num(f.int) ? " • সুদ " + money(f.int) : "") + (f.n ? " • " + esc(f.n) : "") + '</div></div><div class="amt">' + money(f.a) + "</div>" +
          (canW && (flag("edit") || isOwner()) ? '<button type="button" class="btn ghost sm" data-nedit="' + f.id + '">' + t("edit") + "</button>" : "") +
          (canW && (flag("del") || isOwner()) ? delBtn("n", f.id) : "") + "</div>";
      }).join("") : '<p class="empty">' + t("noData") + "</p>";
      bindDeletes(el, draw);
      $all("[data-nedit]", el).forEach(function (b) {
        b.onclick = function () {
          var f = (D().n || []).find(function (x) { return x.id === b.getAttribute("data-nedit"); });
          $("#nD", el).value = f.d; $("#nP", el).value = f.pt || ""; $("#nTy", el).value = f.ty; $("#nM", el).value = f.m;
          $("#nA", el).value = f.a; $("#nInt", el).value = f.int || ""; $("#nN", el).value = f.n || "";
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
      var input = {
        id: id || undefined, d: val(el, "#nD"), ty: ty, m: val(el, "#nM"), a: numVal(el, "#nA"),
        int: numVal(el, "#nInt"), n: val(el, "#nN"), branchId: U.writeBranch()
      };
      if (val(el, "#nP") === "__new") input.newParty = { n: val(el, "#nPn"), ph: val(el, "#nPp"), ad: val(el, "#nPa") };
      else input.pt = val(el, "#nP");
      var cnt = numVal(el, "#nInstCount");
      if (cnt > 0) input.inst = { count: cnt, start: val(el, "#nInstStart") || val(el, "#nD"), paid: (id ? ((D().n.find(function (x) { return x.id === id; }) || {}).inst || {}).paid : []) || [] };
      var bal = H.fundBalance(D(), input.pt || "", ty === "invr" ? "inv" : "loan");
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
        '<label>' + t("note") + '<input id="xNote"></label></div>' +
        '<button class="btn block" id="xSave" type="button">সম্পদ সংরক্ষণ</button>' +
        '<p class="small muted">কেনার টাকা মাধ্যম থেকে বাদ যাবে; প্রতিদিনের অবচয় লাভ-ক্ষতিতে খরচ হবে।</p></div>' : "") +
      '<div class="card"><h3>সম্পদের সারাংশ</h3><div id="xSum"></div></div>' +
      '<div class="card"><h3>সম্পদের তালিকা</h3><div id="xList"></div></div>';
    function draw() {
      var sum = H.assetSummary(D(), null, U.branchId());
      $("#xSum", el).innerHTML = kv("মোট দাম", money(sum.cost)) + kv("জমা অবচয়", money(sum.accumulated)) + kv("বইমূল্য", money(sum.book)) + kv("প্রতিদিনের অবচয়", money(sum.perDay));
      $("#xList", el).innerHTML = (sum.assets || []).length ? sum.assets.map(function (a) {
        return '<div class="list-item"><div class="grow"><div class="t1">' + esc(a.n) + " — " + money(a.book) + '</div><div class="t2">' + esc(a.d) + " • দাম " + money(a.cost) +
          " • অবচয় " + money(a.accumulated) + " • মাসে " + money(a.perMonth) +
          (a.st === "sold" ? ' <span class="badge">বিক্রিত</span>' : a.st === "off" ? ' <span class="badge bad">বাতিল</span>' : a.fullyDepreciated ? ' <span class="badge warn">পুরো অবচয়</span>' : "") + "</div></div>" +
          (canW && a.st === "on" ? '<button type="button" class="btn ghost sm" data-xsell="' + a.id + '">বিক্রি</button><button type="button" class="btn ghost sm" data-xoff="' + a.id + '">বাতিল</button>' : "") +
          (canW && a.st !== "on" ? '<button type="button" class="btn ghost sm" data-xre="' + a.id + '">আবার চালু</button>' : "") +
          (canW && (flag("edit") || isOwner()) ? '<button type="button" class="btn ghost sm" data-xedit="' + a.id + '">' + t("edit") + "</button>" : "") +
          (canW && (flag("del") || isOwner()) ? delBtn("x", a.id) : "") + "</div>";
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
          $("#xSave", el).textContent = "সম্পদ হালনাগাদ";
          $("#xSave", el).onclick = function () { saveAsset(a.id); };
          el.scrollTop = 0;
        };
      });
    }
    function saveAsset(id) {
      confirmFuture(val(el, "#xD")).then(function (fok) {
        if (!fok) return;
        S.saveAsset({
          id: id || undefined, n: val(el, "#xN"), d: val(el, "#xD"), cost: numVal(el, "#xCost"), life: numVal(el, "#xLife"),
          salv: numVal(el, "#xSalv"), m: val(el, "#xM"), note: val(el, "#xNote"), branchId: U.writeBranch()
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
      '<div class="acts"><button class="btn" id="bkDown" type="button">ব্যাকআপ ফাইল নামান</button>' +
      '<button class="btn ghost" id="bkShare" type="button">ব্যাকআপ শেয়ার</button>' +
      '<button class="btn ghost" id="bkUp" type="button">ব্যাকআপ থেকে ফেরত আনুন</button></div>' +
      '<input type="file" id="bkFile" accept=".json,application/json" class="hide"></div>' +
      '<div class="card"><h3>☁ ক্লাউড সিঙ্ক (একাধিক ফোন/কম্পিউটার)</h3>' +
      (S.MULTI
        ? "<p>সিঙ্ক চালু আছে। স্টাফকে যোগ করতে নিচের সংযোগ কোডটি দিন; তারপর সেটিংস → ব্যবহারকারী থেকে তার অ্যাকাউন্ট বানান।</p>" +
          '<label>স্টাফ সংযোগ কোড<textarea id="bkCode" readonly>' + esc(code) + '</textarea></label>' +
          '<div class="acts"><button class="btn ghost sm" id="bkCopy" type="button">কোড কপি</button>' +
          (isOwner() ? '<button class="btn ghost sm" id="bkRules" type="button">নিরাপত্তা নিয়ম দেখুন</button>' : "") + "</div>" +
          '<div class="acts"><button class="btn danger sm" id="bkLeave" type="button">ক্লাউড সংযোগ বন্ধ করুন</button></div>'
        : "<p>ক্লাউড সিঙ্ক বন্ধ। চালু করলে একই হিসাব একাধিক ফোন ও কম্পিউটারে চলবে।</p>" +
          '<div class="acts"><button class="btn" id="bkOwner" type="button">মালিক হিসেবে সেটআপ</button>' +
          '<button class="btn ghost" id="bkStaff" type="button">স্টাফ সংযোগ কোড</button></div>') +
      "</div>" +
      '<div class="card"><h3>অফলাইন মোড</h3><p class="small">ইন্টারনেট না থাকলেও অ্যাপ চলবে — ডাটা ফোনে সেভ হবে, সংযোগ ফিরলে ক্লাউডে উঠবে (ক্লাউড চালু থাকলে)।</p></div>';
    $("#bkDown", el).onclick = function () {
      var name = "hisab-backup-" + U.today() + ".json";
      N.saveFile(name, S.exportBackup(), "application/json").then(function (r) {
        toast(r.ok ? "ব্যাকআপ সেভ হয়েছে: " + r.name : "ব্যাকআপ সেভ হয়নি", !r.ok);
        if (U.markBackupDone) U.markBackupDone(); else { try { localStorage.setItem("hisab-lastbk", new Date().toLocaleString("bn-BD")); } catch (e) {} }
      });
    };
    $("#bkShare", el).onclick = function () {
      N.shareFile("hisab-backup-" + U.today() + ".json", S.exportBackup(), "application/json", "Confidence Hisab ব্যাকআপ", "");
    };
    $("#bkUp", el).onclick = function () { $("#bkFile", el).click(); };
    $("#bkFile", el).addEventListener("change", function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      U.confirmDlg("ব্যাকআপ ফেরত আনলে একই আইডির রেকর্ড ব্যাকআপেরটা দিয়ে বদলে যাবে; কিছু মুছবে না। চলবে?").then(function (ok) {
        if (!ok) return;
        f.text().then(function (txt) {
          return S.importBackup(txt);
        }).then(function (res) {
          if (res.ok) { toast("ফেরত আনা হয়েছে: যোগ " + fmt(res.added) + ", বদল " + fmt(res.replaced)); U.rerender(); }
          else toast(res.error || "ফেরত আনা হয়নি", true);
        }).catch(function () { toast("ফাইল পড়া যায়নি", true); });
      });
    });
    var copy = $("#bkCopy", el);
    if (copy) copy.onclick = function () { N.copyText(code).then(function (ok) { toast(ok ? "কপি হয়েছে ✔" : "কপি হয়নি", !ok); }); };
    var rules = $("#bkRules", el);
    if (rules) rules.onclick = function () {
      var uid = (S.ME && S.ME.uid) || "";
      var txt = "";
      try { txt = S.rulesText(uid); } catch (e) {}
      U.openModal("<h3>Firestore নিরাপত্তা নিয়ম</h3>" + '<code class="rules">' + esc(txt) + "</code>" +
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

  /* ================= ইতিহাস ================= */
  screen("history", "history", function (el) {
    var list = S.history();
    var hLimit = 150;
    function drawH() {
      el.innerHTML = '<div class="card"><h3>পরিবর্তনের ইতিহাস (কে কখন কী বদলেছে)</h3>' +
        (list.length ? list.slice(0, hLimit).map(function (h) {
          var when = h.ts ? new Date(h.ts).toLocaleString("bn-BD") : "";
          return '<div class="list-item"><div class="grow"><div class="t1">' + esc(h.action) + " — " + esc(h.entity) + (h.ref ? " (" + esc(h.ref) + ")" : "") +
            '</div><div class="t2">' + esc(h.by) + " • " + esc(when) + (h.detail ? "<br>" + esc(h.detail) : "") + "</div></div></div>";
        }).join("") : '<p class="empty">' + t("noData") + "</p>") +
        (list.length > hLimit ? '<button type="button" class="btn ghost block" data-hmore>আরো দেখুন (' + fmt(hLimit) + " / " + fmt(list.length) + ")</button>" : "") + "</div>";
      var more = $("[data-hmore]", el);
      if (more) more.onclick = function () { hLimit += 150; drawH(); };
    }
    drawH();
  });
})(typeof self !== "undefined" ? self : this);
