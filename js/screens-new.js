/* ব্যবসার হিসাব — নতুন ফিচারের স্ক্রিনসমূহ (screens-new.js) */
(function (root) {
  "use strict";
  var H = root.H, S = root.S, N = root.Native || {}, U = root.UI;
  if (!U) return;
  var t = U.t, esc = U.esc, fmt = U.fmt, money = U.money, num = U.num, D = U.D;
  var $ = U.$, $all = U.$all, val = U.val, numVal = U.numVal;
  var can = U.can, flag = U.flag, feat = U.feat, isOwner = U.isOwner;
  var go = U.go, screen = U.screen, toast = U.toast, showResult = U.showResult;
  var tableHTML = U.tableHTML, kv = U.kv;

  function delBtn(kind, id) {
    return '<button type="button" class="btn danger sm" data-del="' + kind + ":" + id + '">🗑 ' + t("del") + "</button>";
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
  function getRange(key) {
    if (U.getRange) return U.getRange(key) || { from: "", to: "" };
    return U.App.range || { from: "", to: "" };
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
  function guardItemsAndDate(items, saleLike, dateStr) {
    return priceGuard(items, saleLike).then(function (ok) {
      return ok ? confirmFuture(dateStr) : false;
    });
  }
  function simpleItemsEditor(prefix, withPrice, items, withExp) {
    items = items && items.length ? items : [{ i: "", q: "", u: "" }];
    function rowHTML(it, i) {
      var lt0 = withPrice ? "লাইন মোট: " + money(H.lv(H.makeLineItem(it.i || "", num(it.q), num(it.u), 0, false)))
        : "মোট পরিমাণ: " + fmt(num(it.q));
      return '<div class="item-row" data-sitem="' + i + '">' + U.lineHeadHTML(i, lt0) + '<div class="row">' +
        '<span data-thumb>' + U.prodThumbHTML(it.i || "", "thumb-sm") + "</span>" +
        '<label style="flex:2 1 160px">পণ্য<input data-f="i" value="' + esc(it.i || "") + '" autocomplete="off"></label>' +
        '<label>' + t("qty") + '<input data-f="q" type="number" min="0" step="any" value="' + esc(it.q != null ? it.q : "") + '"></label>' +
        (withPrice ? '<label>' + t("unitPrice") + '<input data-f="u" type="number" min="0" step="any" value="' + esc(it.u != null ? it.u : "") + '"></label>' : "") +
        (withExp ? '<label>মেয়াদ শেষ<input data-f="exp" type="date" value="' + esc(it.exp || "") + '"></label>' : "") +
        '<button type="button" class="btn ghost sm rm" data-rm="1">✕</button></div>' +
        '<div class="small" data-smeta="1"></div><div class="small bad" data-swarn="1"></div></div>';
    }
    return '<div id="' + prefix + 'Items">' + items.map(rowHTML).join("") + "</div>" +
      '<button type="button" class="btn ghost sm" id="' + prefix + 'Add">＋ পণ্য যোগ</button>';
  }
  /* v1.0.32: opts.branchIdFn = ফর্মে বাছা শাখা (সাজেশন + লাইন-স্টক
   * ওই শাখার); opts.transferToFn থাকলে শাখায়-পাঠানোর রূপ: উৎস ও
   * গন্তব্য দুই শাখার স্টক, পাঠানোর পর উৎসে বাকি, বেশি হলে সতর্কতা। */
  function bindSimpleItems(el, prefix, withPrice, withExp, kind, opts) {
    opts = opts || {};
    var box = $("#" + prefix + "Items", el);
    function formBranch() { return opts.branchIdFn ? opts.branchIdFn() : U.writeBranch(); }
    /* "প্রধান শাখা শাখায়" নয় — নামে শাখা থাকলে আবার নয় */
    function brIn(id) { var n = H.branchName(D(), id); return (/শাখা$/.test(n) ? n : n + " শাখা") + "য়"; }
    /* v1.0.30: সিরিয়াল + লাইন মোট লাইভ (যোগ/বাদে আবার নম্বর) */
    function renumber() {
      $all("[data-sitem]", box).forEach(function (row, idx) {
        var ser = row.querySelector("[data-serial]");
        if (ser) ser.textContent = fmt(idx + 1) + ".";
        var lt = row.querySelector("[data-linetotal]");
        if (lt) {
          var qv = num((row.querySelector('[data-f="q"]') || {}).value);
          lt.textContent = withPrice
            ? "লাইন মোট: " + money(H.lv(H.makeLineItem("", qv, num((row.querySelector('[data-f="u"]') || {}).value), 0, false)))
            : "মোট পরিমাণ: " + fmt(qv);
        }
      });
      refreshMeta();
    }
    function refreshMeta() {
      var rows = $all("[data-sitem]", box);
      /* একই পণ্য একাধিক লাইনে থাকলে মোট পরিমাণেই বাকি/সতর্কতা */
      var totals = {};
      rows.forEach(function (row) {
        var n0 = (row.querySelector('[data-f="i"]') || {}).value || "";
        var q0 = num((row.querySelector('[data-f="q"]') || {}).value);
        if (n0) totals[H.nk(n0)] = (totals[H.nk(n0)] || 0) + q0;
      });
      rows.forEach(function (row) {
        var meta = row.querySelector("[data-smeta]"), warn = row.querySelector("[data-swarn]");
        if (!meta) return;
        var name = (row.querySelector('[data-f="i"]') || {}).value || "";
        /* v1.0.33: বাছার পর লাইনেও ছবি থাকে (ট্রান্সফার/PO/কোটেশন/চালান) */
        var th2 = row.querySelector("[data-thumb]");
        if (th2) th2.innerHTML = U.prodThumbHTML(name, "thumb-sm");
        var known = name && H.prodNames(D()).some(function (n) { return H.nk(n) === H.nk(name); });
        if (!known) { meta.textContent = ""; if (warn) warn.textContent = ""; return; }
        var canon = H.canon(name, H.prodNames(D()));
        var pr = H.prod(D(), canon);
        var unit = pr && pr.unit ? " " + pr.unit : "";
        var q = num((row.querySelector('[data-f="q"]') || {}).value);
        var tot = totals[H.nk(name)] || q;
        var ver2 = S.dataVersion ? S.dataVersion() : null;
        var codeTxt = pr && H.productCodeOf(pr) ? H.productCodeOf(pr) + " • " : "";
        if (opts.transferToFn) {
          var fromB = formBranch(), toB = opts.transferToFn();
          var src = H.stockOf(D(), canon, fromB, ver2), dst = H.stockOf(D(), canon, toB, ver2);
          meta.textContent = codeTxt + brIn(fromB) + " স্টক: " + fmt(src) + unit +
             " • " + brIn(toB) + " স্টক: " + fmt(dst) + unit +
            (tot > 0 ?  " • পাঠানোর পর " + brIn(fromB) + " বাকি থাকবে: " + fmt(src - tot) + unit : "");
          if (warn) warn.textContent = tot > src ? "⚠ উৎস শাখায় স্টক কম: আছে " + fmt(src) + unit + ", পাঠাতে চাইছেন " + fmt(tot) + unit + " — পরিমাণ কমান, না হলে সেভ হবে না" : "";
        } else {
          var left = H.stockOf(D(), canon, formBranch(), ver2);
          meta.textContent = codeTxt + (H.hasBranches(D()) ? brIn(formBranch()) + " স্টক: " : "স্টক: ") + fmt(left) + unit +
            (kind === "s" && tot > 0 ? " • এই পরিমাণের পর বাকি থাকবে: " + fmt(left - tot) + unit : "");
          if (warn) warn.textContent = kind === "s" && tot > left ? "⚠ স্টক কম: আছে " + fmt(left) + unit : "";
        }
      });
    }
    function bindRow(row) {
      $all("input", row).forEach(function (inp) { inp.addEventListener("input", renumber); });
      var rm = row.querySelector("[data-rm]");
      if (rm) rm.onclick = function () { row.remove(); renumber(); };
      var nameInp = row.querySelector('[data-f="i"]');
      if (nameInp) U.bindProductSuggest(nameInp, {
        kind: kind || "",
        branchIdFn: formBranch,
        hideStockOut: !!opts.transferToFn,
        /* v1.0.33: শাখায় পাঠানোয় এক পণ্য এক লাইনেই — অন্য লাইনে
         * বসানো পণ্য সাজেশনে আর দেখাবে না (লাইন মুছলে ফিরে আসবে;
         * নিজের লাইনের পণ্য বদলানো যাবে)। ক্রয় অর্ডার/কোটেশন/
         * চালানে বাদ নয় — সেখানে একই পণ্য দুই লাইনে হতে পারে। */
        excludeNamesFn: opts.transferToFn ? function (inp) {
          return $all("[data-sitem]", box).filter(function (r) { return r !== row; })
            .map(function (r) { var n = r.querySelector('[data-f="i"]'); return n ? n.value : ""; });
        } : null,
        onPick: function (it) {
          var th = row.querySelector("[data-thumb]");
          if (th) th.innerHTML = U.prodThumbHTML(it.n, "thumb-sm");
          renumber();
          if (!withPrice) return;
          var u = row.querySelector('[data-f="u"]');
          var pickPrice = kind === "s" ? H.sellPriceFor(D(), it.n, formBranch()) : (it.product ? num(it.product.sp) : 0);
          if (u && !num(u.value) && pickPrice) u.value = pickPrice;
        }
      });
    }
    $all("[data-sitem]", box).forEach(bindRow);
    $("#" + prefix + "Add", el).onclick = function () {
      var div = document.createElement("div");
      div.innerHTML = '<div class="item-row" data-sitem="x">' + U.lineHeadHTML($all("[data-sitem]", box).length, withPrice ? "লাইন মোট: " + money(0) : "মোট পরিমাণ: " + fmt(0)) + '<div class="row">' +
        '<span data-thumb>' + U.thumbHTML("", "thumb-sm") + "</span>" +
        '<label style="flex:2 1 160px">পণ্য<input data-f="i" autocomplete="off"></label>' +
        '<label>' + t("qty") + '<input data-f="q" type="number" min="0" step="any"></label>' +
        (withPrice ? '<label>' + t("unitPrice") + '<input data-f="u" type="number" min="0" step="any"></label>' : "") +
        (withExp ? '<label>মেয়াদ শেষ<input data-f="exp" type="date"></label>' : "") +
        '<button type="button" class="btn ghost sm rm" data-rm="1">✕</button></div>' +
        '<div class="small" data-smeta="1"></div><div class="small bad" data-swarn="1"></div></div>';
      var row = div.firstChild; box.appendChild(row); bindRow(row); renumber();
    };
    renumber();
    function read() {
      return $all("[data-sitem]", box).map(function (row) {
        var g = function (f) { var n = row.querySelector('[data-f="' + f + '"]'); return n ? n.value : ""; };
        var o = { i: H.nm(g("i")), q: num(g("q")) };
        if (withPrice) o.u = num(g("u"));
        if (withExp && g("exp")) o.exp = g("exp");
        return o;
      }).filter(function (x) { return x.i && x.q > 0; });
    }
    read.refresh = renumber;
    return read;
  }

  /* ================= ক্রয় অর্ডার ================= */
  screen("purchaseOrders", "purchaseOrders", function (el) {
    var canW = can("orders", 2);
    var list = (D().purchaseOrders || []).filter(function (x) { return S.canBranch(H.branchOf(x)); }).slice().sort(function (a, b) { return String(b.d).localeCompare(String(a.d)); });
    var stLb = { open: "খোলা", partial: "আংশিক পাওয়া", received: "পাওয়া হয়েছে", cancelled: "বাতিল" };
    el.innerHTML =
      '<div class="fab-row">' + (canW ? '<button class="btn" id="poNew" type="button">＋ নতুন ক্রয় অর্ডার</button>' : "") + "</div>" +
      '<div class="card"><h3>' + t("purchaseOrders") + "</h3>" +
      (list.length ? list.map(function (po) {
        var st = H.poStatus(po);
        var pend = H.poPending(po);
        return '<div class="list-item" data-po="' + po.id + '"><div class="grow"><div class="t1">' + esc(po.no) + " — " + esc(po.who || "") + '</div><div class="t2">' +
          esc(po.d) + (po.expectedDate ? " • প্রত্যাশিত " + esc(po.expectedDate) : "") + " • বাকি " + fmt(pend.reduce(function (a, x) { return a + x.pending; }, 0)) +
          '</div></div><span class="badge ' + (st === "received" ? "ok" : st === "cancelled" ? "bad" : "warn") + '">' + esc(stLb[st] || st) + "</span></div>";
      }).join("") : '<p class="empty">' + t("noData") + "</p>") + "</div>";
    var nw = $("#poNew", el); if (nw) nw.onclick = function () { go("poForm", {}); };
    $all("[data-po]", el).forEach(function (n) {
      n.onclick = function () {
        var po = (D().purchaseOrders || []).find(function (x) { return x.id === n.getAttribute("data-po"); });
        var pend = H.poPending(po);
        U.openModal("<h3>" + esc(po.no) + " — " + esc(po.who || "") + "</h3>" +
          kv(t("date"), esc(po.d)) + (po.expectedDate ? kv("প্রত্যাশিত তারিখ", esc(po.expectedDate)) : "") +
          tableHTML([{ t: t("productsHead") }, { t: "অর্ডার", num: true }, { t: "পাওয়া", num: true }, { t: "বাকি", num: true }],
            pend.map(function (x) {
              return "<tr><td>" + esc(x.i) + '</td><td class="num">' + fmt(x.ordered) + '</td><td class="num">' + fmt(x.received) + '</td><td class="num">' + fmt(x.pending) + "</td></tr>";
            })) +
          (H.hasBranches(D()) ? kv(t("branch"), esc(H.branchName(D(), H.branchOf(po)))) : "") +
          '<div class="acts">' +
          (canW && (flag("edit") || isOwner()) ? '<button class="btn ghost" id="poEdit" type="button">' + t("edit") + "</button>" : "") +
          (canW && H.poStatus(po) !== "received" && H.poStatus(po) !== "cancelled" ? '<button class="btn" id="poRecv" type="button">মাল পাওয়া → ক্রয় করুন</button>' : "") +
          (canW && H.poStatus(po) !== "cancelled" ? '<button class="btn ghost" id="poCancel" type="button">অর্ডার বাতিল</button>' : "") +
          '<button class="btn ghost" id="poClose" type="button">' + t("close") + "</button></div>",
          function (m) {
            $("#poClose", m).onclick = U.closeModal;
            var pe = $("#poEdit", m);
            if (pe) pe.onclick = function () { U.closeModal(); go("poForm", { editId: po.id }); };
            var rv = $("#poRecv", m);
            if (rv) rv.onclick = function () {
              U.closeModal();
              var items = pend.filter(function (x) { return x.pending > 0; }).map(function (x) {
                var orig = (po.items || []).find(function (y) { return y.i === x.i; }) || {};
                return { i: x.i, q: x.pending, u: orig.u || 0, d: 0 };
              });
              go("purchaseForm", {
                prefill: { who: po.who, ph: po.ph, ad: po.ad, items: items, branchId: H.branchOf(po) },
                onDone: function (res) {
                  if (res && res.invoice) {
                    po.received = po.received || [];
                    po.received.push({ purchaseId: res.invoice.id, d: res.invoice.d, items: res.invoice.items.map(function (x) { return { i: x.i, q: x.q }; }) });
                    po.status = H.poStatus(po);
                    S.put("purchaseOrders", po).then(function () { toast("ক্রয় অর্ডারে মাল পাওয়া লেখা হয়েছে"); });
                  }
                }
              });
            };
            var cn = $("#poCancel", m);
            if (cn) cn.onclick = function () {
              U.confirmDlg("অর্ডারটি বাতিল করবেন?").then(function (ok) {
                if (!ok) return;
                po.status = "cancelled";
                S.put("purchaseOrders", po).then(function () { U.closeModal(); toast(t("saved")); U.rerender(); });
              });
            };
          });
      };
    });
  });
  screen("poForm", "purchaseOrders", function (el, params) {
    params = params || {};
    var editing = params.editId ? (D().purchaseOrders || []).find(function (x) { return x.id === params.editId; }) : null;
    el.innerHTML = '<div class="card"><h3>' + (editing ? "ক্রয় অর্ডার এডিট — " + esc(editing.no) : "নতুন ক্রয় অর্ডার") + "</h3>" +
      '<div class="row"><label>' + t("date") + '<input type="date" id="poD" value="' + esc(editing ? editing.d : U.today()) + '"></label>' +
      '<label>মাল পাওয়ার প্রত্যাশিত তারিখ<input type="date" id="poExp" value="' + esc(editing ? (editing.expectedDate || "") : "") + '"></label>' +
      /* v1.0.26: কোন শাখার অর্ডার তা এখানেই বাছা হয় */
      U.branchFieldHTML("poBr", editing ? H.branchOf(editing) : U.defaultBranch()) + "</div>" +
      U.partyPickerHTML("po", "p", editing ? { who: editing.who, ph: editing.ph || "", ad: editing.ad || "" } : {}) +
      "<h3>" + t("productsHead") + "</h3>" + simpleItemsEditor("po", true, editing ? editing.items : [], true) +
      '<label>' + t("note") + '<input id="poN" value="' + esc(editing ? (editing.note || "") : "") + '"></label>' +
      '<button class="btn block" id="poSave" type="button">' + t("save") + "</button>" +
      '<div class="acts"><button class="btn ghost" id="poCancel" type="button">' + t("cancel") + "</button></div></div>";
    U.bindPartyPicker(el, "po", "p");
    var read = bindSimpleItems(el, "po", true, true, "p", { branchIdFn: function () { return U.branchVal(el, "#poBr", editing ? H.branchOf(editing) : U.defaultBranch()); } });
    var poBrSel = $("#poBr", el); if (poBrSel) poBrSel.addEventListener("change", read.refresh);
    $("#poCancel", el).onclick = function () { U.back(); };
    $("#poSave", el).onclick = function () {
      var items = read();
      guardItemsAndDate(items, false, val(el, "#poD")).then(function (ok) {
        if (!ok) return;
        var input = {
          d: val(el, "#poD"), who: val(el, "#poWho"), ph: val(el, "#poPh"), ad: val(el, "#poAd"),
          items: items, expectedDate: val(el, "#poExp"), note: val(el, "#poN"),
          branchId: U.branchVal(el, "#poBr", editing ? H.branchOf(editing) : U.defaultBranch())
        };
        var p = editing ? S.editPurchaseOrder(editing.id, input) : S.addPurchaseOrder(input);
        p.then(function (res) { if (showResult(res)) go("purchaseOrders", {}, true); });
      });
    };
  });

  /* ================= কোটেশন ================= */
  screen("quotations", "quotations", function (el) {
    var canW = can("orders", 2);
    var list = (D().quotations || []).filter(function (x) { return S.canBranch(H.branchOf(x)); }).slice().sort(function (a, b) { return String(b.d).localeCompare(String(a.d)); });
    var stLb = { open: "খোলা", converted: "বিক্রয় হয়েছে", expired: "মেয়াদ শেষ", cancelled: "বাতিল" };
    el.innerHTML =
      '<div class="fab-row">' + (canW ? '<button class="btn accent" id="qNew" type="button">＋ নতুন কোটেশন</button>' : "") + "</div>" +
      '<div class="card"><h3>' + t("quotations") + "</h3>" +
      (list.length ? list.map(function (q) {
        var st = H.quotationStatus(q);
        var tot = H.quotationTotals(q);
        return '<div class="list-item" data-q="' + q.id + '"><div class="grow"><div class="t1">' + esc(q.no) + " — " + esc(q.who || "") + '</div><div class="t2">' +
          esc(q.d) + (q.validTill ? " • বৈধ " + esc(q.validTill) + " পর্যন্ত" : "") + " • " + money(tot.salePayable) +
          '</div></div><span class="badge ' + (st === "converted" ? "ok" : st === "expired" || st === "cancelled" ? "bad" : "warn") + '">' + esc(stLb[st] || st) + "</span></div>";
      }).join("") : '<p class="empty">' + t("noData") + "</p>") + "</div>";
    var nw = $("#qNew", el); if (nw) nw.onclick = function () { go("quoteForm", {}); };
    $all("[data-q]", el).forEach(function (n) {
      n.onclick = function () {
        var q = (D().quotations || []).find(function (x) { return x.id === n.getAttribute("data-q"); });
        var tot = H.quotationTotals(q);
        U.openModal("<h3>" + esc(q.no) + " — " + esc(q.who || "") + "</h3>" +
          tableHTML([{ t: t("productsHead") }, { t: t("qty"), num: true }, { t: t("unitPrice"), num: true }, { t: t("lineTotal"), num: true }],
            (q.items || []).map(function (x) {
              return "<tr><td>" + esc(x.i) + '</td><td class="num">' + fmt(x.q) + '</td><td class="num">' + money(x.u) + '</td><td class="num">' + money(H.lv(x)) + "</td></tr>";
            })) +
          kv(t("total"), money(tot.salePayable)) +
          (H.hasBranches(D()) ? kv(t("branch"), esc(H.branchName(D(), H.branchOf(q)))) : "") +
          '<div class="acts">' +
          (canW && (flag("edit") || isOwner()) && H.quotationStatus(q) !== "converted" ? '<button class="btn ghost" id="qEdit" type="button">' + t("edit") + "</button>" : "") +
          (canW && H.quotationStatus(q) !== "converted" ? '<button class="btn accent" id="qConv" type="button">বিক্রয়ে রূপান্তর</button>' : "") +
          '<button class="btn ghost" id="qPdf" type="button">⬇ ' + t("pdf") + "</button>" +
          '<button class="btn ghost" id="qPrint" type="button">🖨 ' + t("print") + "</button>" +
          (q.ph ? '<button class="btn ghost" id="qWa" type="button">WhatsApp</button>' : "") +
          (canW && (flag("del") || isOwner()) ? '<button class="btn danger" id="qDel" type="button">' + t("del") + "</button>" : "") +
          '<button class="btn ghost" id="qClose" type="button">' + t("close") + "</button></div>",
          function (m) {
            $("#qClose", m).onclick = U.closeModal;
            var qe = $("#qEdit", m);
            if (qe) qe.onclick = function () { U.closeModal(); go("quoteForm", { editId: q.id }); };
            var cv = $("#qConv", m);
            if (cv) cv.onclick = function () {
              U.closeModal();
              go("saleForm", {
                prefill: H.quotationToSaleInput(q),
                onDone: function (res) {
                  if (res && res.invoice) {
                    q.status = "converted"; q.convertedSaleId = res.invoice.id;
                    S.put("quotations", q);
                  }
                }
              });
            };
            function qPaper() {
              return U.paperWrap("কোটেশন " + q.no, q.d || "",
                (H.hasBranches(D()) ? kv("শাখা", esc(H.branchName(D(), H.branchOf(q)))) : "") +
                kv("ক্রেতা", esc(q.who || "")) + (q.ph ? kv(t("mobile"), esc(q.ph)) : "") +
                tableHTML([{ t: t("productsHead") }, { t: t("qty"), num: true }, { t: t("unitPrice"), num: true }, { t: t("amount"), num: true }],
                  (q.items || []).map(function (x) { return '<tr><td><span class="cell-flex">' + U.prodThumbHTML(x.i, "thumb-xs") + "<span>" + esc(x.i) + '</span></span></td><td class="num">' + fmt(x.q) + '</td><td class="num">' + money(x.u) + '</td><td class="num">' + money(H.lv(x)) + "</td></tr>"; }),
                  '<tr class="total"><td colspan="3">' + t("total") + '</td><td class="num">' + money(tot.salePayable) + "</td></tr>") +
                (q.validTill ? kv("বৈধ", esc(q.validTill) + " পর্যন্ত") : ""));
            }
            var qPrint = $("#qPrint", m);
            if (qPrint) qPrint.onclick = function () { U.printHTML(qPaper()); };
            $("#qPdf", m).onclick = function () {
              var lines = [{ l: "কোটেশন " + q.no, r: q.d, bold: true }, { l: "ক্রেতা: " + (q.who || ""), r: q.ph || "" }, { sep: true }];
              if (H.hasBranches(D())) lines.splice(1, 0, "শাখা: " + H.branchName(D(), H.branchOf(q)));
              (q.items || []).forEach(function (x) { lines.push({ l: x.i + " ×" + fmt(x.q), r: money(H.lv(x)) }); });
              lines.push({ sep: true }, { l: t("total"), r: money(tot.salePayable), bold: true });
              if (q.validTill) lines.push("বৈধ: " + q.validTill + " পর্যন্ত");
              U.pdfDownload(q.no, lines, q.no + ".pdf");
            };
            var wa = $("#qWa", m);
            if (wa) wa.onclick = function () {
              root.open(H.whatsappLink(q.ph, "কোটেশন " + q.no + "\nসর্বমোট: " + money(tot.salePayable) + (q.validTill ? "\nবৈধ: " + q.validTill + " পর্যন্ত" : "")), "_blank");
            };
            var del = $("#qDel", m);
            if (del) del.onclick = function () {
              U.confirmDlg(t("confirmDelete")).then(function (ok) {
                if (!ok) return;
                S.del("quotations", q.id).then(function () { U.closeModal(); toast("মুছে ফেলা হয়েছে"); U.rerender(); });
              });
            };
          });
      };
    });
  });
  screen("quoteForm", "quotations", function (el, params) {
    params = params || {};
    var editing = params.editId ? (D().quotations || []).find(function (x) { return x.id === params.editId; }) : null;
    el.innerHTML = '<div class="card"><h3>' + (editing ? "কোটেশন এডিট — " + esc(editing.no) : "নতুন কোটেশন") + "</h3>" +
      '<div class="row"><label>' + t("date") + '<input type="date" id="qD" value="' + esc(editing ? editing.d : U.today()) + '"></label>' +
      '<label>বৈধ থাকবে (তারিখ)<input type="date" id="qValid" value="' + esc(editing ? (editing.validTill || "") : "") + '"></label>' +
      /* v1.0.26: কোন শাখার কোটেশন তা এখানেই বাছা হয় */
      U.branchFieldHTML("qBr", editing ? H.branchOf(editing) : U.defaultBranch()) + "</div>" +
      U.partyPickerHTML("q", "s", editing ? { who: editing.who, ph: editing.ph || "", ad: editing.ad || "" } : {}) +
      "<h3>" + t("productsHead") + "</h3>" + simpleItemsEditor("q", true, editing ? editing.items : []) +
      '<div class="row"><label>' + t("discount") + '<input type="number" id="qDv" min="0" step="any" value="' + (editing ? esc(editing.dc || "") : "") + '"></label>' +
      '<label>' + t("discountType") + '<select id="qDu"><option value="৳">' + t("taka") + '</option><option value="%">' + t("percent") + "</option></select></label>" +
      '<label>' + t("deliveryCharge") + '<input type="number" id="qDlv" min="0" step="any" value="' + (editing ? esc(editing.dlv || "") : "") + '"></label></div>' +
      '<label>' + t("note") + '<input id="qN" value="' + esc(editing ? (editing.note || "") : "") + '"></label>' +
      '<div class="sumbox" id="qSum"></div>' +
      '<button class="btn block accent" id="qSave" type="button">' + t("save") + "</button>" +
      '<div class="acts"><button class="btn ghost" id="qCancel" type="button">' + t("cancel") + "</button></div></div>";
    U.bindPartyPicker(el, "q", "s");
    var read = bindSimpleItems(el, "q", true, false, "s", { branchIdFn: function () { return U.branchVal(el, "#qBr", editing ? H.branchOf(editing) : U.defaultBranch()); } });
    var qBrSel = $("#qBr", el); if (qBrSel) qBrSel.addEventListener("change", function () { read.refresh(); refresh(); });
    $("#qCancel", el).onclick = function () { U.back(); };
    function refresh() {
      var box = $("#qSum", el);
      if (!box) return;
      var items = read().map(function (x) { return H.makeLineItem(x.i, x.q, x.u, 0, false); });
      var dc = H.invoiceDiscount(numVal(el, "#qDv"), val(el, "#qDu") === "%", H.tv({ items: items }));
      var tot = H.invoiceTotals({ items: items, costs: [], dc: dc, dlv: numVal(el, "#qDlv") });
      var html = '<div class="line"><span>পণ্যের মোট</span><b>' + money(tot.tv) + '</b></div><div class="line grand"><span>সর্বমোট</span><b>' + money(tot.salePayable) + "</b></div>";
      if (feat("belowCostWarn") && H.belowCostWarnings) {
        var warns = [];
        try { warns = H.belowCostWarnings(D(), { items: items }) || []; } catch (e) { warns = []; }
        if (warns.length) html += warns.map(function (w) { return '<div class="line"><span class="warn-t">⚠ ' + esc(w.msg) + "</span></div>"; }).join("");
      }
      if (items.some(function (x) { return num(x.q) > 0 && num(x.u) < 0; })) html += '<div class="line"><span class="warn-t">⚠ একক দাম ঋণাত্মক হতে পারে না</span></div>';
      box.innerHTML = html;
    }
    var qCard = el.querySelector(".card");
    if (qCard) qCard.addEventListener("input", refresh);
    refresh();
    $("#qSave", el).onclick = function () {
      var items = read().map(function (x) { return H.makeLineItem(x.i, x.q, x.u, 0, false); });
      guardItemsAndDate(items, true, val(el, "#qD")).then(function (ok) {
        if (!ok) return;
        var input = {
          d: val(el, "#qD"), who: val(el, "#qWho"), ph: val(el, "#qPh"), ad: val(el, "#qAd"),
          items: items,
          dv: numVal(el, "#qDv"), du: val(el, "#qDu"), dlv: numVal(el, "#qDlv"),
          validTill: val(el, "#qValid"), note: val(el, "#qN"),
          branchId: U.branchVal(el, "#qBr", editing ? H.branchOf(editing) : U.defaultBranch())
        };
        var p = editing ? S.editQuotation(editing.id, input) : S.addQuotation(input);
        p.then(function (res) { if (showResult(res)) go("quotations", {}, true); });
      });
    };
  });

  /* ================= চালান ================= */
  screen("challans", "challans", function (el) {
    var canW = can("orders", 2);
    var list = (D().challans || []).filter(function (x) { return S.canBranch(H.branchOf(x)); }).slice().sort(function (a, b) { return String(b.d).localeCompare(String(a.d)); });
    el.innerHTML =
      '<div class="fab-row">' + (canW ? '<button class="btn" id="chNew" type="button">＋ নতুন চালান</button>' : "") + "</div>" +
      '<div class="card"><h3>' + t("challans") + "</h3>" +
      (list.length ? list.map(function (c) {
        return '<div class="list-item" data-ch="' + c.id + '"><div class="grow"><div class="t1">' + esc(c.no) + " — " + esc(c.who || "") + '</div><div class="t2">' +
          esc(c.d) + (c.refNo ? " • বিক্রয় " + esc(c.refNo) : "") + " • " + (c.items || []).map(function (x) { return esc(x.i) + " ×" + fmt(x.q); }).join(", ") +
          '</div></div><span class="badge">' + esc(c.status || "delivered") + "</span></div>";
      }).join("") : '<p class="empty">' + t("noData") + "</p>") + "</div>";
    var nw = $("#chNew", el); if (nw) nw.onclick = function () { go("challanForm", {}); };
    $all("[data-ch]", el).forEach(function (n) {
      n.onclick = function () {
        var c = (D().challans || []).find(function (x) { return x.id === n.getAttribute("data-ch"); });
        U.openModal("<h3>চালান " + esc(c.no) + "</h3>" +
          kv("গ্রহীতা", esc(c.who || "")) + kv(t("mobile"), esc(c.ph || "")) + kv(t("address"), esc(c.ad || "")) + kv(t("date"), esc(c.d)) +
          tableHTML([{ t: t("productsHead") }, { t: t("qty"), num: true }],
            (c.items || []).map(function (x) { return '<tr><td><span class="cell-flex">' + U.prodThumbHTML(x.i, "thumb-xs") + "<span>" + esc(x.i) + '</span></span></td><td class="num">' + fmt(x.q) + "</td></tr>"; })) +
          (H.hasBranches(D()) ? kv(t("branch"), esc(H.branchName(D(), H.branchOf(c)))) : "") +
          '<div class="acts">' +
          (canW && (flag("edit") || isOwner()) ? '<button class="btn ghost" id="chEdit" type="button">' + t("edit") + "</button>" : "") +
          '<button class="btn" id="chPdf" type="button">⬇ ' + t("pdf") + "</button>" +
          '<button class="btn ghost" id="chPrint" type="button">🖨 ' + t("print") + "</button>" +
          (canW && (flag("del") || isOwner()) ? '<button class="btn danger" id="chDel" type="button">' + t("del") + "</button>" : "") +
          '<button class="btn ghost" id="chClose" type="button">' + t("close") + "</button></div>",
          function (m) {
            $("#chClose", m).onclick = U.closeModal;
            var ce = $("#chEdit", m);
            if (ce) ce.onclick = function () { U.closeModal(); go("challanForm", { editId: c.id }); };
            function lines() {
              var ls = [{ l: "ডেলিভারি চালান " + c.no, r: c.d, bold: true }, { l: "গ্রহীতা: " + (c.who || ""), r: c.ph || "" }, { sep: true }];
              if (H.hasBranches(D())) ls.splice(1, 0, "শাখা: " + H.branchName(D(), H.branchOf(c)));
              (c.items || []).forEach(function (x) { ls.push({ l: x.i, r: "×" + fmt(x.q) }); });
              ls.push({ sep: true }, "গ্রহণকারীর স্বাক্ষর: ________________");
              return ls;
            }
            $("#chPdf", m).onclick = function () { U.pdfDownload(c.no, lines(), c.no + ".pdf"); };
            $("#chPrint", m).onclick = function () {
              U.printHTML(U.paperWrap("ডেলিভারি চালান " + c.no, c.d || "", (H.hasBranches(D()) ? kv("শাখা", esc(H.branchName(D(), H.branchOf(c)))) : "") + kv("গ্রহীতা", esc(c.who || "")) + (c.ph ? kv(t("mobile"), esc(c.ph)) : "") +
                tableHTML([{ t: t("productsHead") }, { t: t("qty"), num: true }],
                  (c.items || []).map(function (x) { return '<tr><td><span class="cell-flex">' + U.prodThumbHTML(x.i, "thumb-xs") + "<span>" + esc(x.i) + '</span></span></td><td class="num">' + fmt(x.q) + "</td></tr>"; }),
                  '<tr class="total"><td>মোট</td><td class="num">' + fmt((c.items || []).reduce(function (a, x) { return a + num(x.q); }, 0)) + "</td></tr>") +
                "<p>গ্রহণকারীর স্বাক্ষর: ________________</p>"));
            };
            var del = $("#chDel", m);
            if (del) del.onclick = function () {
              U.confirmDlg(t("confirmDelete")).then(function (ok) {
                if (!ok) return;
                S.del("challans", c.id).then(function () { U.closeModal(); toast("মুছে ফেলা হয়েছে"); U.rerender(); });
              });
            };
          });
      };
    });
  });
  screen("challanForm", "challans", function (el, params) {
    params = params || {};
    var editing = params.editId ? (D().challans || []).find(function (x) { return x.id === params.editId; }) : null;
    var sale = editing ? (D().s || []).find(function (x) { return x.id === editing.refSaleId; })
      : (params.saleId ? (D().s || []).find(function (x) { return x.id === params.saleId; }) : null);
    var who0 = editing ? editing.who : (sale ? sale.who : "");
    var ph0 = editing ? (editing.ph || "") : (sale ? sale.ph : "");
    var ad0 = editing ? (editing.ad || "") : (sale ? sale.ad : "");
    el.innerHTML = '<div class="card"><h3>' + (editing ? "চালান এডিট — " + esc(editing.no) : "নতুন ডেলিভারি চালান") + "</h3>" +
      '<div class="row"><label>' + t("date") + '<input type="date" id="chD" value="' + esc(editing ? editing.d : U.today()) + '"></label>' +
      '<label>সংযুক্ত বিক্রয় ইনভয়েজ<select id="chSale"><option value="">— নেই —</option>' +
      (D().s || []).filter(function (s) { return S.canBranch(H.branchOf(s)); }).slice().sort(function (a, b) { return String(b.d).localeCompare(String(a.d)); }).map(function (s) {
        return '<option value="' + s.id + '"' + (sale && sale.id === s.id ? " selected" : "") + ">" + esc(s.no) + " — " + esc(s.who) + "</option>";
      }).join("") + "</select></label>" +
      /* v1.0.26: চালান কোন শাখার তা এখানেই বাছা হয় (বিল বাছলে বিলের শাখা বসে) */
      U.branchFieldHTML("chBr", editing ? H.branchOf(editing) : (sale ? H.branchOf(sale) : U.defaultBranch())) + "</div>" +
      '<label>গ্রহীতার নাম<input id="chWho" value="' + esc(who0) + '"></label>' +
      '<div class="row"><label>' + t("mobile") + '<input id="chPh" type="tel" value="' + esc(ph0) + '"></label>' +
      '<label>' + t("address") + '<input id="chAd" value="' + esc(ad0) + '"></label></div>' +
      "<h3>" + t("productsHead") + "</h3>" + simpleItemsEditor("ch", false, editing ? editing.items : (sale ? sale.items : [])) +
      '<label>অবস্থা<select id="chSt"><option value="delivered"' + (editing && editing.status === "pending" ? "" : " selected") + '>পৌঁছে দেওয়া হয়েছে</option><option value="pending"' + (editing && editing.status === "pending" ? " selected" : "") + ">পথে আছে</option></select></label>" +
      '<label>' + t("note") + '<input id="chN" value="' + esc(editing ? (editing.note || "") : "") + '"></label>' +
      '<button class="btn block" id="chSave" type="button">' + t("save") + "</button>" +
      '<div class="acts"><button class="btn ghost" id="chCancel" type="button">' + t("cancel") + "</button></div></div>";
    var read = bindSimpleItems(el, "ch", false, false, "s", { branchIdFn: function () { return U.branchVal(el, "#chBr", editing ? H.branchOf(editing) : U.defaultBranch()); } });
    var chBrSel = $("#chBr", el); if (chBrSel) chBrSel.addEventListener("change", read.refresh);
    $("#chCancel", el).onclick = function () { U.back(); };
    $("#chSale", el).addEventListener("change", function (e) {
      var s = (D().s || []).find(function (x) { return x.id === e.target.value; });
      if (s) {
        $("#chWho", el).value = s.who || ""; $("#chPh", el).value = s.ph || ""; $("#chAd", el).value = s.ad || "";
        var br = $("#chBr", el); if (br) { br.value = H.branchOf(s); read.refresh(); }
      }
    });
    $("#chSave", el).onclick = function () {
      confirmFuture(val(el, "#chD")).then(function (fok) {
        if (!fok) return;
        var s = (D().s || []).find(function (x) { return x.id === val(el, "#chSale"); });
        var input = {
          d: val(el, "#chD"), who: val(el, "#chWho"), ph: val(el, "#chPh"), ad: val(el, "#chAd"),
          items: read(), refSaleId: s ? s.id : "", refNo: s ? s.no : "",
          status: val(el, "#chSt"), note: val(el, "#chN"),
          branchId: U.branchVal(el, "#chBr", editing ? H.branchOf(editing) : U.defaultBranch())
        };
        var p = editing ? S.editChallan(editing.id, input) : S.addChallan(input);
        p.then(function (res) { if (showResult(res)) go("challans", {}, true); });
      });
    };
  });

  /* ================= ওয়েবসাইটের অর্ডার ================= */
  screen("webOrders", "webOrders", function (el) {
    var canW = can("orders", 2);
    var wa = U.settings().webApi || {};
    /* v1.0.17 (#2): সীমাবদ্ধ সদস্য শুধু নিজের শাখার অর্ডার দেখবেন;
     * শাখা-বসানো-হয়নি অর্ডার শুধু মালিক/সব-শাখা সদস্যের তালিকায়। */
    var list = (D().webOrders || []).filter(function (o) { return H.webOrderInScope(o, S.allowedBranchIds()); }).slice().sort(function (a, b) { return String(b.d).localeCompare(String(a.d)); });
    el.innerHTML =
      '<div class="card"><h3>ওয়েবসাইট থেকে অর্ডার আনুন</h3>' +
      (wa.url ? '<p class="small muted">API: ' + esc(wa.url) + "</p>" : '<div class="alert">সেটিংসে ওয়েবসাইটের অর্ডার API ঠিকানা দেওয়া হয়নি। সেটিংস → ওয়েবসাইট অর্ডার সেটিংসে দিন।</div>') +
      '<div class="acts"><button class="btn" id="woFetch" type="button">🌐 অর্ডার টেনে আনুন</button>' +
      '<button class="btn ghost" id="woManual" type="button">হাতে অর্ডার যোগ</button>' +
      '<button class="btn ghost" id="woSettings" type="button">' + t("settings") + "</button></div>" +
      '<div id="woMsg"></div></div>' +
      '<div class="card"><h3>' + t("webOrders") + "</h3><div id=\"woList\">" +
      (list.length ? list.map(function (o) {
        return '<div class="list-item" data-wo="' + o.id + '"><div class="grow"><div class="t1">#' + esc(o.extId || o.id) + " — " + esc(o.who || "") + '</div><div class="t2">' +
          esc(o.d) + (o.ph ? " • " + esc(o.ph) : "") + " • " + money(o.total || 0) + (H.hasBranches(D()) ? " • " + esc(H.webOrderBranch(o) ? H.branchName(D(), H.webOrderBranch(o)) : "শাখা বসানো হয়নি") : "") + " • " + (o.items || []).map(function (x) { return esc(x.i) + " ×" + fmt(x.q); }).join(", ") +
          '</div></div><span class="badge ' + (o.status === "converted" ? "ok" : "warn") + '">' + (o.status === "converted" ? "বিক্রয় হয়েছে" : "নতুন") + "</span></div>";
      }).join("") : '<p class="empty">' + t("noData") + "</p>") + "</div></div>";
    $("#woSettings", el).onclick = function () { go("settings", {}); };
    $("#woFetch", el).onclick = function () {
      var msg = $("#woMsg", el);
      msg.innerHTML = '<p class="muted">' + t("loading") + "</p>";
      S.fetchWebOrders().then(function (res) {
        if (res.ok) {
          msg.innerHTML = '<div class="alert info">নতুন অর্ডার এসেছে: ' + fmt(res.added) + " (মোট " + fmt(res.total) + ")</div>";
          U.rerender();
        } else {
          msg.innerHTML = '<div class="alert bad">অর্ডার আনা যায়নি: ' + esc(res.error || "") + "<br>সাইটের API ঠিকানা ও ইন্টারনেট পরীক্ষা করুন, অথবা হাতে অর্ডার যোগ করুন।</div>";
        }
      }).catch(function (e) {
        msg.innerHTML = '<div class="alert bad">অর্ডার আনা যায়নি: ' + esc(String(e && e.message || e)) + "</div>";
      });
    };
    $("#woManual", el).onclick = function () {
      U.openModal("<h3>হাতে ওয়েবসাইট অর্ডার যোগ</h3>" +
        '<label>অর্ডার নম্বর<input id="wmExt"></label>' +
        '<div class="row"><label>' + t("date") + '<input type="date" id="wmD" value="' + U.today() + '"></label>' +
        '<label>ক্রেতার নাম<input id="wmWho"></label></div>' +
        '<div class="row"><label>' + t("mobile") + '<input id="wmPh" type="tel"></label><label>' + t("address") + '<input id="wmAd"></label></div>' +
        "<h3>" + t("productsHead") + "</h3>" + simpleItemsEditor("wm", true, []) +
        '<div class="row"><label>ডেলিভারি চার্জ (৳)<input type="number" id="wmDlv" min="0" step="any"></label>' +
        '<label>মোট (৳)<input type="number" id="wmTotal" min="0" step="any"></label>' +
        (H.hasBranches(D()) ? '<label>কোন শাখা থেকে যাবে<select id="wmBr">' + (S.allowedBranchIds() === null ? '<option value="">পরে বসাবো (শাখা ছাড়া)</option>' : "") + U.branchOptions(U.defaultBranch(), false) + "</select></label>" : "") + "</div>" +
        '<div class="acts"><button class="btn ghost" id="wmC" type="button">' + t("cancel") + '</button><button class="btn" id="wmGo" type="button">' + t("save") + "</button></div>",
        function (m) {
          var read = bindSimpleItems(m, "wm", true);
          $("#wmC", m).onclick = U.closeModal;
          $("#wmGo", m).onclick = function () {
            var raw = read();
            if (!raw.length) { toast("কমপক্ষে একটি পণ্য দিন", true); return; }
            guardItemsAndDate(raw, true, val(m, "#wmD") || U.today()).then(function (ok) {
              if (!ok) return;
              var rec = {
                id: H.uid(), extId: val(m, "#wmExt").trim(), d: val(m, "#wmD") || U.today(),
                who: val(m, "#wmWho").trim(), ph: val(m, "#wmPh").trim(), ad: val(m, "#wmAd").trim(),
                items: raw.map(function (x) { return H.makeLineItem(x.i, x.q, x.u, 0, false); }),
                deliveryCharge: numVal(m, "#wmDlv"), total: numVal(m, "#wmTotal"),
                status: "new", source: "website", branchId: $("#wmBr", m) ? val(m, "#wmBr") : U.defaultBranch()
              };
              S.put("webOrders", rec).then(function () { U.closeModal(); toast(t("saved")); U.rerender(); });
            });
          };
        });
    };
    $all("[data-wo]", el).forEach(function (n) {
      n.onclick = function () {
        var o = (D().webOrders || []).find(function (x) { return x.id === n.getAttribute("data-wo"); });
        if (!o || !H.webOrderInScope(o, S.allowedBranchIds())) { toast("এই অর্ডার আপনার শাখার নয়", true); return; }
        U.openModal("<h3>ওয়েবসাইট অর্ডার #" + esc(o.extId || "") + "</h3>" +
          kv("ক্রেতা", esc(o.who || "")) + kv(t("mobile"), esc(o.ph || "")) + kv(t("address"), esc(o.ad || "")) + kv(t("date"), esc(o.d)) +
          tableHTML([{ t: t("productsHead") }, { t: t("qty"), num: true }, { t: t("unitPrice"), num: true }],
            (o.items || []).map(function (x) {
              return "<tr><td>" + esc(x.i) + '</td><td class="num">' + fmt(x.q) + '</td><td class="num">' + money(x.u) + "</td></tr>";
            })) +
          kv("ডেলিভারি চার্জ", money(o.deliveryCharge || 0)) + kv(t("total"), money(o.total || 0)) +
          /* v1.0.13: কোন শাখা থেকে এই অর্ডার যাবে */
          (H.hasBranches(D()) ? (o.status !== "converted" ? '<label>কোন শাখা থেকে যাবে<select id="woBr">' + U.branchOptions(H.webOrderBranch(o) || U.defaultBranch(), false) + "</select></label>" +
            /* v1.0.17 (#2): শাখা বসানো শুধু মালিক/সব-শাখা সদস্যের */
            (S.allowedBranchIds() === null ? '<div class="acts"><button class="btn ghost" id="woAssign" type="button">এই শাখা বসান</button></div>' : "") : kv("শাখা", esc(H.webOrderBranch(o) ? H.branchName(D(), H.webOrderBranch(o)) : "বসানো হয়নি"))) : "") +
          '<div class="acts">' +
          (canW && o.status !== "converted" ? '<button class="btn accent" id="woConv" type="button">বিক্রয়ে আনুন</button>' : "") +
          (o.ph ? '<button class="btn ghost" id="woWa" type="button">WhatsApp</button>' : "") +
          (canW && (flag("del") || isOwner()) ? '<button class="btn danger" id="woDel" type="button">' + t("del") + "</button>" : "") +
          '<button class="btn ghost" id="woClose" type="button">' + t("close") + "</button></div>",
          function (m) {
            $("#woClose", m).onclick = U.closeModal;
            var asg = $("#woAssign", m);
            if (asg) asg.onclick = function () {
              S.assignWebOrderBranch(o.id, val(m, "#woBr")).then(function (res) {
                if (res.ok) { toast("শাখা বসানো হয়েছে ✔"); U.closeModal(); U.rerender(); } else showResult(res);
              });
            };
            var cv = $("#woConv", m);
            if (cv) cv.onclick = function () {
              var brPick = $("#woBr", m) ? val(m, "#woBr") : null;
              U.closeModal();
              var input = H.webOrderSaleInput(o);
              if (brPick) { input.branchId = brPick; o.branchId = brPick; }
              input.webOrderId = o.id; input.src = "web";
              input.dlv = num(o.deliveryCharge);
              go("saleForm", {
                prefill: input,
                onDone: function (res) {
                  if (res && res.invoice) {
                    o.status = "converted"; o.saleId = res.invoice.id; o.branchId = res.invoice.branchId;
                    S.put("webOrders", o).then(function () { toast("ওয়েবসাইট অর্ডার বিক্রয়ে এসেছে"); });
                  }
                }
              });
            };
            var wa2 = $("#woWa", m);
            if (wa2) wa2.onclick = function () { root.open(H.whatsappLink(o.ph, "আপনার অর্ডার #" + (o.extId || "") + " পেয়েছি। ধন্যবাদ!"), "_blank"); };
            var del = $("#woDel", m);
            if (del) del.onclick = function () {
              U.confirmDlg(t("confirmDelete")).then(function (ok) {
                if (!ok) return;
                S.del("webOrders", o.id).then(function () { U.closeModal(); toast("মুছে ফেলা হয়েছে"); U.rerender(); });
              });
            };
          });
      };
    });
  });

  /* ================= ক্যাটাগরি ও ব্র্যান্ড (v1.0.29 গ১) =================
   * মাস্টার তালিকা: নামের পাশে পণ্যের সংখ্যা; নাম বদলালে সব পণ্যে
   * বদলায় (অন্য বিদ্যমান নামে বদল = মিলিয়ে দেওয়া), পণ্যে ব্যবহৃত
   * নাম মোছা যায় না। অনুমতি: যোগে স্টক-লেখা; নাম বদলে মালিক বা
   * (স্টক-লেখা + এডিট অধিকার — সার্ভারে পণ্য-আপডেটে canEdit লাগে);
   * মোছায় মালিক বা মোছার অধিকার (স্টোরও একই নিয়ম ধরে)। */
  screen("catBrand", function () { return "ক্যাটাগরি ও ব্র্যান্ড"; }, function (el) {
    var canW = can("stock", 2);
    var canRename = isOwner() || (canW && flag("edit"));
    var canDelete = isOwner() || flag("del");
    var KINDS = [
      { kind: "categories", label: "ক্যাটাগরি" },
      { kind: "brands", label: "ব্র্যান্ড" }
    ];
    var lastUsage = { categories: [], brands: [] };
    el.innerHTML =
      '<div class="card"><p class="small muted" style="margin:0">নাম বদলালে ওই নামের সব পণ্যে একসাথে বদলে যাবে। অন্য বিদ্যমান নামে বদলালে দুটো নাম মিলিয়ে দেওয়া হবে। যে নাম পণ্যে ব্যবহৃত হচ্ছে তা মোছা যাবে না — আগে পণ্যগুলোর নাম বদলান বা অন্য নামে মিলিয়ে দিন।</p>' +
      (!canW ? '<p class="small warn-t">আপনার স্টক লেখার অধিকার নেই — তালিকা শুধু দেখা যাবে, যোগ/বদল করা যাবে না।</p>' : "") +
      (canW && !canRename ? '<p class="small warn-t">নাম বদলাতে এডিট অধিকার লাগবে — মালিকের কাছে অধিকার চান।</p>' : "") +
      (!canDelete ? '<p class="small warn-t">নাম মুছতে মালিক বা মোছার অধিকার লাগবে।</p>' : "") +
      "</div><div id=\"cbBody\"></div>";
    function sectionHTML(info) {
      var usage = H.masterUsage(D(), info.kind);
      lastUsage[info.kind] = usage;
      var rows = usage.length ? usage.map(function (u, i) {
        return '<div class="list-item"><div class="grow"><div class="t1">' + esc(u.name) + '</div><div class="t2">' + fmt(u.count) + "টি পণ্য</div></div>" +
          '<button type="button" class="btn ghost sm" data-cb-ren="' + info.kind + ":" + i + '"' + (canRename ? "" : ' disabled title="নাম বদলাতে এডিট অধিকার লাগবে"') + ">✎ বদলান</button>" +
          '<button type="button" class="btn danger sm" data-cb-del="' + info.kind + ":" + i + '"' + (canDelete ? "" : ' disabled title="মুছতে মালিক বা মোছার অধিকার লাগবে"') + ">✕ মুছুন</button></div>";
      }).join("") : '<p class="empty">এখনো কোনো ' + info.label + " নেই — নিচে নাম লিখে “＋ নতুন " + info.label + "” চাপুন, অথবা পণ্য এডিটে " + info.label + " বসালে এখানে নিজে থেকে আসবে।</p>";
      return '<div class="card"><h3>' + info.label + " (" + fmt(usage.length) + "টি)</h3>" + rows +
        '<div class="row" style="margin-top:8px"><label style="flex:2 1 160px">নতুন ' + info.label + 'র নাম<input id="cbAdd-' + info.kind + '" autocomplete="off" placeholder="নাম লিখুন"' + (canW ? "" : " disabled") + "></label>" +
        '<label>&nbsp;<button type="button" class="btn" data-cb-add="' + info.kind + '"' + (canW ? "" : ' disabled title="স্টক লেখার অধিকার লাগবে"') + ">＋ নতুন " + info.label + "</button></label></div></div>";
    }
    function draw() {
      var box = $("#cbBody", el);
      if (!box) return;
      box.innerHTML = KINDS.map(sectionHTML).join("");
      $all("[data-cb-add]", box).forEach(function (b) {
        b.onclick = function () { addMaster(b.getAttribute("data-cb-add")); };
      });
      KINDS.forEach(function (info) {
        var inp = $("#cbAdd-" + info.kind, box);
        if (inp) inp.addEventListener("keydown", function (e) { if (e.key === "Enter") addMaster(info.kind); });
      });
      $all("[data-cb-ren]", box).forEach(function (b) {
        b.onclick = function () {
          var parts = b.getAttribute("data-cb-ren").split(":");
          var u = lastUsage[parts[0]][num(parts[1])];
          if (u) renameDlg(parts[0], u.name);
        };
      });
      $all("[data-cb-del]", box).forEach(function (b) {
        b.onclick = function () {
          var parts = b.getAttribute("data-cb-del").split(":");
          var u = lastUsage[parts[0]][num(parts[1])];
          if (u) deleteDlg(parts[0], u.name);
        };
      });
    }
    function labelOf(kind) { return kind === "categories" ? "ক্যাটাগরি" : "ব্র্যান্ড"; }
    function addMaster(kind) {
      var inp = $("#cbAdd-" + kind, el);
      var name = inp ? inp.value.trim() : "";
      if (!name) { toast(labelOf(kind) + "র নাম লিখুন", true); if (inp) inp.focus(); return; }
      S.addMaster(kind, name).then(function (res) {
        if (res && res.ok) {
          toast(res.created ? "«" + res.name + "» যোগ হয়েছে ✔" : "এই নাম আগেই আছে — তালিকার বানান: «" + res.name + "»");
          draw();
        } else showResult(res);
      }).catch(function (err) { toast(String(err && err.message || err), true); });
    }
    function renameDlg(kind, oldName) {
      var label = labelOf(kind);
      U.openModal("<h3>" + label + "র নাম বদলান</h3>" +
        kv("এখনকার নাম", esc(oldName)) +
        '<label>নতুন নাম<input id="cbRenInp" value="' + esc(oldName) + '" autocomplete="off"></label>' +
        '<div id="cbRenPlan" class="small"></div>' +
        '<div id="cbRenMsg" class="bad small"></div>' +
        '<div class="acts"><button class="btn ghost" id="cbRenC" type="button">' + t("cancel") + '</button><button class="btn" id="cbRenGo" type="button">নাম বদলান</button></div>',
        function (m) {
          var inp = $("#cbRenInp", m);
          function planText() {
            var plan = H.planRenameMaster(D(), kind, oldName, inp.value);
            var box = $("#cbRenPlan", m);
            if (!plan.ok) { box.innerHTML = '<span class="warn-t">⚠ ' + esc(plan.error) + "</span>"; return plan; }
            if (plan.sameName && plan.newName === plan.oldName) {
              box.textContent = "এখন " + fmt(plan.affectedCount) + "টি পণ্যে এই নাম আছে — বদলাতে নতুন নাম লিখুন।";
            } else if (plan.merge) {
              box.innerHTML = '<span class="warn-t">⚠ «' + esc(plan.newName) + "» নামে ইতিমধ্যে আছে — দুটো মিলিয়ে দেওয়া হবে, " + fmt(plan.affectedCount) + "টি পণ্য বদলাবে।</span>";
            } else {
              box.textContent = fmt(plan.affectedCount) + "টি পণ্যে «" + plan.oldName + "» বদলে «" + plan.newName + "» হবে।";
            }
            return plan;
          }
          planText();
          inp.addEventListener("input", planText);
          $("#cbRenC", m).onclick = U.closeModal;
          $("#cbRenGo", m).onclick = function () {
            var plan = planText();
            if (!plan.ok) { $("#cbRenMsg", m).textContent = plan.error; return; }
            if (plan.sameName && plan.newName === plan.oldName) { $("#cbRenMsg", m).textContent = "নাম একই আছে — নতুন নাম লিখুন।"; return; }
            var q = plan.merge
              ? "«" + plan.newName + "» নামে ইতিমধ্যে আছে — দুটো মিলিয়ে দেওয়া হবে, " + fmt(plan.affectedCount) + "টি পণ্য বদলাবে। চলবে?"
              : "«" + plan.oldName + "» বদলে «" + plan.newName + "» হবে — " + fmt(plan.affectedCount) + "টি পণ্য বদলাবে। চলবে?";
            U.confirmDlg(q).then(function (ok) {
              if (!ok) return;
              S.renameMaster(kind, oldName, inp.value).then(function (res) {
                if (res && res.ok) {
                  U.closeModal();
                  toast("নাম বদল হয়েছে ✔ — " + fmt(res.affectedCount) + "টি পণ্যে «" + res.newName + "» বসেছে" + (res.merge ? " (মিলিয়ে দেওয়া হয়েছে)" : ""));
                  draw();
                } else showResult(res);
              }).catch(function (err) { toast(String(err && err.message || err), true); });
            });
          };
        });
    }
    function deleteDlg(kind, name) {
      var label = labelOf(kind);
      var plan = H.planDeleteMaster(D(), kind, name);
      if (!plan.ok) {
        if (plan.blocked) {
          var names = (plan.products || []).slice(0, 5).map(function (p) { return p.n; }).join(", ");
          U.openModal("<h3>মোছা যাবে না</h3>" +
            '<p class="small">«' + esc(plan.name) + "» " + fmt(plan.count) + "টি পণ্যে ব্যবহৃত হচ্ছে" + (names ? ": " + esc(names) + (plan.count > 5 ? " …" : "") : "") + "।</p>" +
            '<p class="small muted">আগে ওই পণ্যগুলোর ' + label + " বদলান, অথবা “✎ বদলান” দিয়ে নামটা অন্য নামে মিলিয়ে দিন — তারপর মোছা যাবে।</p>" +
            '<div class="acts"><button class="btn" id="cbDelBlockedOk" type="button">' + t("close") + "</button></div>",
            function (m) { $("#cbDelBlockedOk", m).onclick = U.closeModal; });
        } else toast(plan.error || "মোছা যায়নি", true);
        return;
      }
      U.confirmDlg("«" + plan.name + "» " + label + " মুছবেন? কোনো পণ্যে এই নাম নেই।").then(function (ok) {
        if (!ok) return;
        S.deleteMaster(kind, name).then(function (res) {
          if (res && res.ok) { toast("«" + plan.name + "» মুছে ফেলা হয়েছে ✔"); draw(); }
          else showResult(res);
        }).catch(function (err) { toast(String(err && err.message || err), true); });
      });
    }
    draw();
  });

  /* ================= স্টক গণনা ================= */
  screen("stockCount", "stockCount", function (el) {
    var canW = can("stock", 2);
    /* v1.0.26: সীমাবদ্ধ সদস্য শুধু নিজের শাখার গণনা দেখবেন */
    var list = (D().stockCounts || []).filter(function (sc) { return S.canBranch(H.branchOf(sc)); }).slice().sort(function (a, b) { return String(b.d).localeCompare(String(a.d)); });
    el.innerHTML =
      (canW ? '<div class="card"><h3>নতুন স্টক গণনা</h3>' +
        '<div class="row"><label>' + t("date") + '<input type="date" id="scD" value="' + U.today() + '"></label>' +
        /* v1.0.26: কোন শাখার স্টক গুনছেন তা এখানেই বাছা হয় */
        U.branchFieldHTML("scBr", U.defaultBranch()) +
        '<label>' + t("note") + '<input id="scN"></label></div>' +
        '<div id="scLines"></div>' +
        '<div class="acts"><button class="btn ghost sm" id="scAll" type="button">সব পণ্য আনুন</button>' +
        '<button class="btn ghost sm" id="scAdd" type="button">＋ পণ্য যোগ</button>' +
        '<button class="btn ghost sm" id="scScanCount" type="button">📷 স্ক্যান করে গণনা</button></div>' +
        '<div id="scUnknown"></div>' +
        '<div class="sumbox" id="scSum"></div>' +
        '<button class="btn block" id="scSave" type="button">গণনা সংরক্ষণ (খসড়া)</button></div>' : "") +
      '<div class="card"><h3>আগের গণনা</h3><div id="scList">' +
      (list.length ? list.map(function (sc) {
        return '<div class="list-item" data-sc="' + sc.id + '"><div class="grow"><div class="t1">' + esc(sc.no) + " — " + esc(sc.d) + '</div><div class="t2">' + fmt((sc.lines || []).length) + "টি পণ্য" + (sc.by ? " • " + esc(sc.by) : "") + (H.hasBranches(D()) ? ' <span class="badge">' + esc(H.branchName(D(), H.branchOf(sc))) + "</span>" : "") +
          '</div></div><span class="badge ' + (sc.status === "applied" ? "ok" : "warn") + '">' + (sc.status === "applied" ? "প্রয়োগ করা" : "খসড়া") + "</span></div>";
      }).join("") : '<p class="empty">' + t("noData") + "</p>") + "</div></div>";
    var lines = [];
    function scBranch() { return U.branchVal(el, "#scBr"); }
    function drawLines() {
      var box = $("#scLines", el);
      if (!box) return;
      box.innerHTML = lines.map(function (l, i) {
        var sys = H.stockOf(D(), l.i, scBranch(), S.dataVersion ? S.dataVersion() : null);
        var diff = num(l.actual) - sys;
        var avg0 = (H.calc(D(), { branchId: scBranch() })[l.i] || {}).avg || 0;
        return '<div class="item-row">' + U.lineHeadHTML(i, "পার্থক্যের মূল্য: " + money(H.round2(diff * avg0))) + '<div class="row"><span data-thumb>' + U.prodThumbHTML(l.i || "", "thumb-sm") + '</span><label style="flex:2 1 150px">পণ্য<input data-sci="' + i + '" value="' + esc(l.i) + '" autocomplete="off"></label>' +
          '<label>হিসাবের স্টক<input value="' + fmt(sys) + '" disabled></label>' +
          '<label>আসল স্টক<input type="number" min="0" step="any" data-sca="' + i + '" value="' + esc(l.actual) + '"></label>' +
          '<button type="button" class="btn ghost sm rm" data-scr="' + i + '">✕</button></div>' +
          '<div class="small ' + (diff === 0 ? "ok" : "bad") + '" data-scdiff="' + i + '">পার্থক্য: ' + fmt(diff) + "</div></div>";
      }).join("");
      $all("[data-sci]", box).forEach(function (inp) {
        var sciIdx = num(inp.getAttribute("data-sci"));
        U.bindProductSuggest(inp, {
          branchIdFn: scBranch,
          /* v1.0.33: স্টক গণনায় এক পণ্য এক লাইনেই */
          excludeNamesFn: function () {
            return lines.filter(function (l, li) { return li !== sciIdx; }).map(function (l) { return l.i; });
          },
          /* v1.0.33: বাছলে তালিকা বন্ধ + ফোকাস আসল-স্টকের ঘরে
           * (change-এ লাইন আবার আঁকা হয় বলে নতুন ঘরটাই ধরা হয়) */
          focusNext: function () { return box.querySelector('[data-sca="' + sciIdx + '"]'); }
        });
        inp.addEventListener("change", function () { lines[sciIdx].i = inp.value; drawLines(); });
      });
      $all("[data-sca]", box).forEach(function (inp) {
        inp.addEventListener("input", function () { lines[num(inp.getAttribute("data-sca"))].actual = inp.value; drawSum(); });
        inp.addEventListener("change", drawLines);
      });
      $all("[data-scr]", box).forEach(function (b) {
        b.onclick = function () { lines.splice(num(b.getAttribute("data-scr")), 1); drawLines(); };
      });
      drawSum();
    }
    function drawSum() {
      var box = $("#scSum", el); if (!box) return;
      var diff = H.stockCountDiff(D(), { branchId: scBranch(), lines: lines.map(function (l) { return { i: l.i, actual: num(l.actual) }; }) });
      /* v1.0.30: প্রতি লাইনের পার্থক্য/মূল্য টাইপের সঙ্গে সঙ্গে */
      diff.lines.forEach(function (dl, di) {
        var rowEl = $all("#scLines .item-row", el)[di];
        if (!rowEl) return;
        var lt = rowEl.querySelector("[data-linetotal]");
        if (lt) lt.textContent = "পার্থক্যের মূল্য: " + money(H.round2(dl.value));
        var dd = rowEl.querySelector("[data-scdiff]");
        if (dd) { dd.textContent = "পার্থক্য: " + fmt(dl.diff); dd.className = "small " + (dl.diff === 0 ? "ok" : "bad"); }
      });
      box.innerHTML = '<div class="line"><span>কম পাওয়া পণ্য</span><b>' + fmt(diff.shortage.length) + '</b></div>' +
        '<div class="line"><span>বেশি পাওয়া পণ্য</span><b>' + fmt(diff.surplus.length) + '</b></div>' +
        '<div class="line grand"><span>পার্থক্যের মূল্য</span><b>' + money(diff.totalDiffValue) + "</b></div>";
    }
    if (canW) {
      drawLines();
      $("#scAdd", el).onclick = function () { lines.push({ i: "", actual: "" }); drawLines(); };
      $("#scAll", el).onclick = function () {
        lines = H.stockReport(D(), scBranch()).rows.map(function (r) { return { i: r.name, actual: r.left }; });
        drawLines();
      };
      var scBrSel = $("#scBr", el);
      if (scBrSel) scBrSel.addEventListener("change", drawLines);
      /* v1.0.27 (M): স্ক্যান করে গণনা — ক্যামেরা খোলা থাকে, প্রতি স্ক্যানে +১;
       * শেষ করলে গণনা আগের খসড়া/প্রয়োগের পথেই যায় (পার্থক্য দেখে প্রয়োগ)। */
      var sccBtn = $("#scScanCount", el);
      if (sccBtn) sccBtn.onclick = function () {
        var state = H.scanCountInit();
        var stopScan = null;
        var sccBeforeClose = null;
        U.openModal("<h3>📷 স্ক্যান করে গণনা</h3>" +
          '<div class="cam-wrap"><video id="sccVideo" playsinline muted></video><div class="scan-frame" aria-hidden="true"></div></div>' +
          '<p class="small scan-guide">বারকোড ফ্রেমের ভেতরে সোজা করে ধরুন — প্রতি স্ক্যানে ১ করে যোগ হবে</p>' +
          '<p class="small muted" id="sccHint">ক্যামেরা চালু হচ্ছে…</p>' +
          '<div class="acts"><button type="button" class="btn ghost sm" id="sccPause">⏸ ক্যামেরা থামান</button></div>' +
          '<div class="switch-row"><div class="grow">একই কোড বারবার গুনুন <span class="small muted">(বন্ধ থাকলে একই কোড ১.৫ সেকেন্ডের মধ্যে আবার গোনা হবে না)</span></div><label class="switch"><input type="checkbox" id="sccRepeat"><span class="tr"></span></label></div>' +
          '<div class="row"><label style="flex:2 1 160px">বারকোড / CH কোড লিখে গুনুন (ক্যামেরা না থাকলে)<input id="sccManual" autocomplete="off" placeholder="894… বা CH0007"></label>' +
          '<label>&nbsp;<button type="button" class="btn ghost sm" id="sccManualGo">গুনুন</button></label></div>' +
          '<div id="sccList"></div><div id="sccUnknown"></div>' +
          '<div class="acts"><button class="btn ghost" id="sccCancel" type="button">বাতিল</button><button class="btn danger" id="sccClearAll" type="button">সব মুছুন</button><button class="btn accent" id="sccFinish" type="button">শেষ করুন — গণনায় বসান</button></div>',
          function (m) {
            var hint = $("#sccHint", m);
            var paused = false;
            function feed(code) {
              var p = H.findProductByBarcode(D(), code);
              var res = H.scanCountReduce(state, { type: "scan", code: code, productName: p ? p.n : null, at: Date.now() });
              state = res.state;
              if (res.action === "added") { U.scanFeedback(true); if (hint) hint.textContent = "✔ " + res.name + " — গোনা হয়েছে " + fmt(res.qty) + "টি"; }
              else if (res.action === "ignored-duplicate") { if (hint) hint.textContent = "একই কোড — ১.৫ সেকেন্ডের মধ্যে আবার গোনা হয়নি (বারবার গুনতে উপরের সুইচ চালু করুন)"; }
              else if (res.action === "unknown") { U.scanFeedback(false); if (hint) hint.textContent = "⚠ এই বারকোডের পণ্য নেই: " + code + " — তালিকায় রাখা হলো, পরে পণ্য যোগ করা যাবে"; }
              drawScc();
            }
            /* ক্যামেরার স্ক্যান আলাদা পথে — থামানো থাকলে গোনা হবে না;
             * বারকোড লিখে গোনা থামানো অবস্থাতেও চলবে। */
            function cameraFeed(code) { if (!paused) feed(code); }
            function drawScc() {
              var box = $("#sccList", m);
              var ls = H.scanCountLines(state);
              box.innerHTML = ls.length ? '<div class="card"><h3>গোনা হচ্ছে (' + fmt(ls.length) + "টি পণ্য)</h3>" + ls.map(function (l, li2) {
                return '<div class="list-item"><span class="item-serial">' + fmt(li2 + 1) + '.</span><div class="grow"><div class="t1">' + esc(l.i) + '</div><div class="t2">গোনা পরিমাণ সরাসরি লিখতেও পারবেন (০ লিখলে লাইন সরে যাবে)</div></div>' +
                  '<button type="button" class="btn ghost sm" data-scc-minus="' + esc(l.i) + '">−</button>' +
                  '<input type="number" min="0" step="any" data-scc-qty="' + esc(l.i) + '" value="' + esc(l.actual) + '" style="width:76px;text-align:center" aria-label="গোনা পরিমাণ">' +
                  '<button type="button" class="btn ghost sm" data-scc-plus="' + esc(l.i) + '">＋</button>' +
                  '<button type="button" class="btn ghost sm" data-scc-rm="' + esc(l.i) + '">✕</button></div>';
              }).join("") + "</div>" : '<p class="small muted">এখনো কিছু গোনা হয়নি।</p>';
              $all("[data-scc-plus]", box).forEach(function (b) { b.onclick = function () { state = H.scanCountReduce(state, { type: "adjust", name: b.getAttribute("data-scc-plus"), delta: 1 }).state; drawScc(); }; });
              $all("[data-scc-minus]", box).forEach(function (b) { b.onclick = function () { state = H.scanCountReduce(state, { type: "adjust", name: b.getAttribute("data-scc-minus"), delta: -1 }).state; drawScc(); }; });
              $all("[data-scc-rm]", box).forEach(function (b) { b.onclick = function () { state = H.scanCountReduce(state, { type: "remove", name: b.getAttribute("data-scc-rm") }).state; drawScc(); }; });
              /* খ৪: পরিমাণ সরাসরি টাইপ */
              $all("[data-scc-qty]", box).forEach(function (inp) {
                inp.addEventListener("change", function () {
                  state = H.scanCountReduce(state, { type: "set", name: inp.getAttribute("data-scc-qty"), qty: num(inp.value) }).state;
                  drawScc();
                });
                inp.addEventListener("keydown", function (e) { if (e.key === "Enter") inp.blur(); });
              });
              var ub = $("#sccUnknown", m);
              ub.innerHTML = state.unknown.length ? '<div class="alert">⚠ চেনা যায়নি এমন বারকোড (' + fmt(state.unknown.length) + "টি) — গণনা শেষে এগুলো দেখানো হবে, পরে পণ্য যোগ করে আবার গুনতে পারবেন।" +
                state.unknown.map(function (code, ui2) {
                  return '<div class="list-item"><div class="grow">' + esc(code) + '</div><button type="button" class="btn ghost sm" data-scc-unkdel="' + ui2 + '">✕ মুছুন</button></div>';
                }).join("") + "</div>" : "";
              $all("[data-scc-unkdel]", ub).forEach(function (b) {
                b.onclick = function () {
                  var idx = num(b.getAttribute("data-scc-unkdel"));
                  state = Object.assign({}, state, { unknown: state.unknown.filter(function (c, ci) { return ci !== idx; }) });
                  drawScc();
                };
              });
              var ca = $("#sccClearAll", m);
              if (ca) ca.disabled = !(ls.length || state.unknown.length);
            }
            drawScc();
            var rep = $("#sccRepeat", m);
            rep.onchange = function () { state = H.scanCountReduce(state, { type: "guard", on: !rep.checked }).state; };
            var manGo = $("#sccManualGo", m);
            function manualFeed() { var v = val(m, "#sccManual").trim(); if (v) { feed(v); $("#sccManual", m).value = ""; } }
            manGo.onclick = manualFeed;
            $("#sccManual", m).addEventListener("keydown", function (e) { if (e.key === "Enter") manualFeed(); });
            stopScan = U.startContinuousScan($("#sccVideo", m), hint, cameraFeed);
            var pauseBtn = $("#sccPause", m);
            if (!stopScan) {
              if (hint) hint.textContent = "এই ডিভাইসে ক্যামেরা স্ক্যান চালু নেই (PC-তে ক্যামেরা স্ক্যান হয় না) — বারকোড নম্বর লিখে গুনুন, বা ফোনের অ্যাপে স্ক্যান করুন। হাতে গণনাও আগের মতোই আছে।";
              if (pauseBtn) { pauseBtn.disabled = true; pauseBtn.title = "এই ডিভাইসে ক্যামেরা স্ক্যান চালু নেই"; }
            }
            /* খ৪: ক্যামেরা থামান/চালু করুন — থামালে স্ক্যানার বন্ধ, চালু
             * করলে নতুন করে শুরু (গোনা তালিকা অক্ষত থাকে)। */
            if (pauseBtn) pauseBtn.onclick = function () {
              if (!paused) {
                paused = true;
                if (stopScan) stopScan();
                stopScan = null;
                stopCameraTracks();
                pauseBtn.textContent = "▶ ক্যামেরা চালু করুন";
                if (hint) hint.textContent = "ক্যামেরা থামানো আছে — গোনা তালিকা ঠিক আছে। আবার স্ক্যান করতে “ক্যামেরা চালু করুন” চাপুন; বারকোড লিখে গোনা এখনো চলবে।";
              } else {
                paused = false;
                stopScan = U.startContinuousScan($("#sccVideo", m), hint, cameraFeed);
                pauseBtn.textContent = "⏸ ক্যামেরা থামান";
                if (!stopScan) {
                  pauseBtn.disabled = true;
                  if (hint) hint.textContent = "ক্যামেরা আবার চালু হয়নি — বারকোড নম্বর লিখে গুনুন।";
                } else if (hint) hint.textContent = "ক্যামেরা চালু হয়েছে — বারকোড ফ্রেমের ভেতরে ধরুন।";
              }
            };
            function stopCameraTracks() {
              var v = $("#sccVideo", m);
              if (v && v.srcObject) {
                try { v.srcObject.getTracks().forEach(function (tr) { tr.stop(); }); } catch (e) {}
                v.srcObject = null;
              }
            }
            function closeScc() { if (stopScan) stopScan(); stopScan = null; stopCameraTracks(); U.closeModal(true); }
            /* v1.0.29: Escape/Back/বাইরে চাপেও ক্যামেরা বন্ধ + গোনা থাকলে প্রশ্ন */
            sccBeforeClose = function (done) {
              var n = H.scanCountLines(state).length, un = state.unknown.length;
              if (!n && !un) { if (stopScan) stopScan(); stopScan = null; stopCameraTracks(); done(); return; }
              U.confirmDlg("গোনা তথ্য সেভ হবে না (" + fmt(n) + "টি পণ্য গোনা হয়েছে" + (un ? ", " + fmt(un) + "টি অচেনা কোড" : "") + "), চলবে?").then(function (ok) {
                if (!ok) { done(false); return; }
                if (stopScan) stopScan(); stopScan = null; stopCameraTracks(); done();
              });
            };
            /* খ৪: গোনা অবস্থায় বাতিলে নিশ্চিতকরণ */
            $("#sccCancel", m).onclick = function () {
              var n = H.scanCountLines(state).length, un = state.unknown.length;
              if (!n && !un) { closeScc(); return; }
              U.confirmDlg("গোনা তথ্য সেভ হবে না (" + fmt(n) + "টি পণ্য গোনা হয়েছে" + (un ? ", " + fmt(un) + "টি অচেনা কোড" : "") + "), চলবে?").then(function (ok) {
                if (ok) closeScc();
              });
            };
            /* খ৪: সব মুছুন (নিশ্চিতকরণসহ) — নতুন করে শুরু */
            $("#sccClearAll", m).onclick = function () {
              var n = H.scanCountLines(state).length, un = state.unknown.length;
              if (!n && !un) return;
              U.confirmDlg("গোনা সব মুছে যাবে (" + fmt(n) + "টি পণ্য" + (un ? ", " + fmt(un) + "টি অচেনা কোড" : "") + ")। চলবে?").then(function (ok) {
                if (!ok) return;
                var guardOn = state.guard !== false;
                state = H.scanCountReduce(H.scanCountInit(), { type: "guard", on: guardOn }).state;
                if (hint) hint.textContent = "সব মোছা হয়েছে — আবার গোনা শুরু করুন।";
                drawScc();
              });
            };
            $("#sccFinish", m).onclick = function () {
              var ls = H.scanCountLines(state);
              var unknown = state.unknown.slice();
              if (!ls.length) { toast("কিছু গোনা হয়নি — গণনা বসানো হয়নি", true); return; }
              closeScc();
              /* ক২/গ৪: স্ক্যানের ফল হাতে বসানো লাইনের সঙ্গে যোগ হয় —
               * একই পণ্য হলে পরিমাণ যোগ, হাতের লাইন কখনো নীরবে মোছে না। */
              var hadManual = lines.some(function (l) { return H.nm(l.i || ""); });
              var merged = lines.map(function (l) { return { i: l.i, actual: l.actual }; });
              ls.forEach(function (l) {
                var ex = merged.find(function (x) { return H.nm(x.i || "") && H.nk(x.i) === H.nk(l.i); });
                if (ex) ex.actual = H.round2(num(ex.actual) + num(l.actual));
                else merged.push({ i: l.i, actual: l.actual });
              });
              lines = merged;
              drawLines();
              var ub2 = $("#scUnknown", el);
              if (ub2) ub2.innerHTML = unknown.length ? '<div class="alert">⚠ স্ক্যানে চেনা যায়নি (' + fmt(unknown.length) + "টি বারকোড): " + unknown.map(esc).join(", ") + ' — এই পণ্যগুলো গণনায় আসেনি। <button type="button" class="btn ghost sm" id="scAddProd">পণ্য যোগ করতে যান</button></div>' : "";
              var ap = $("#scAddProd", el);
              if (ap) ap.onclick = function () { go("products", {}); };
              toast(hadManual
                ? "স্ক্যানের গণনা হাতে বসানো লাইনের সঙ্গে যোগ হয়েছে ✔ — পার্থক্য দেখে খসড়া সংরক্ষণ করুন"
                : "স্ক্যানের গণনা বসেছে ✔ — পার্থক্য দেখে খসড়া সংরক্ষণ করুন");
            };
          }, { beforeClose: function (done) { if (sccBeforeClose) sccBeforeClose(done); else done(); } });
      };
      $("#scSave", el).onclick = function () {
        confirmFuture(val(el, "#scD")).then(function (fok) {
          if (!fok) return;
          S.addStockCount({ d: val(el, "#scD"), note: val(el, "#scN"), lines: lines, branchId: scBranch() })
            .then(function (res) { if (showResult(res)) U.rerender(); });
        });
      };
    }
    $all("[data-sc]", el).forEach(function (n) {
      n.onclick = function () {
        var sc = (D().stockCounts || []).find(function (x) { return x.id === n.getAttribute("data-sc"); });
        var diff = H.stockCountDiff(D(), sc);
        U.openModal("<h3>" + esc(sc.no) + " — " + esc(sc.d) + "</h3>" +
          tableHTML([{ t: t("productsHead") }, { t: "হিসাবের", num: true }, { t: "আসল", num: true }, { t: "পার্থক্য", num: true }, { t: "মূল্য", num: true }],
            diff.lines.map(function (l) {
              return "<tr><td>" + esc(l.i) + '</td><td class="num">' + fmt(l.system) + '</td><td class="num">' + fmt(l.actual) + '</td><td class="num">' + fmt(l.diff) + '</td><td class="num">' + money(l.value) + "</td></tr>";
            })) +
          kv("মোট পার্থক্যের মূল্য", money(diff.totalDiffValue)) +
          (H.hasBranches(D()) ? kv(t("branch"), esc(H.branchName(D(), H.branchOf(sc)))) : "") +
          /* v1.0.26: গণনার শাখা বদল (প্রয়োগ করা হলে সমন্বয়ও সরে) */
          (canW && H.hasBranches(D()) ? '<div class="row">' + U.branchFieldHTML("scMoveBr", H.branchOf(sc)) +
            '<label>&nbsp;<button class="btn ghost" id="scMove" type="button">শাখা বদলান</button></label></div>' : "") +
          '<div class="acts">' +
          (canW && sc.status !== "applied" ? '<button class="btn accent" id="scApply" type="button">প্রয়োগ করুন (স্টক মেলান)</button>' : "") +
          (canW && (flag("del") || isOwner()) ? '<button class="btn danger" id="scDel" type="button">' + t("del") + "</button>" : "") +
          '<button class="btn ghost" id="scClose" type="button">' + t("close") + "</button></div>",
          function (m) {
            $("#scClose", m).onclick = U.closeModal;
            var mv = $("#scMove", m);
            if (mv) mv.onclick = function () {
              var nb = val(m, "#scMoveBr");
              if (!nb || nb === H.branchOf(sc)) { toast("আগের শাখাই আছে — অন্য শাখা বাছুন", true); return; }
              U.confirmDlg("গণনাটি " + H.branchName(D(), nb) + " শাখায় সরাবেন?" + (sc.status === "applied" ? " এই গণনা থেকে তৈরি স্টক সমন্বয়ও সঙ্গে সরবে।" : " পার্থক্য ওই শাখার স্টকে আবার হিসাব হবে।")).then(function (ok) {
                if (!ok) return;
                S.moveStockCountBranch(sc.id, nb).then(function (res) { if (showResult(res)) { U.closeModal(); U.rerender(); } });
              });
            };
            var ap = $("#scApply", m);
            if (ap) ap.onclick = function () {
              U.confirmDlg("প্রয়োগ করলে কম পাওয়া পণ্য স্টক সমন্বয় হিসেবে বাদ যাবে। চলবে?").then(function (ok) {
                if (!ok) return;
                S.applyStockCount(sc.id).then(function (res) { if (showResult(res)) { U.closeModal(); U.rerender(); } });
              });
            };
            var del = $("#scDel", m);
            if (del) del.onclick = function () {
              U.confirmDlg(t("confirmDelete")).then(function (ok) {
                if (!ok) return;
                S.del("stockCounts", sc.id).then(function () { U.closeModal(); toast("মুছে ফেলা হয়েছে"); U.rerender(); });
              });
            };
          });
      };
    });
  });

  /* ================= মোবাইল ব্যাংকিং খাতা ================= */
  screen("wallets", "wallets", function (el) {
    var bal = H.allBalances(D(), U.branchId());
    el.innerHTML = '<div class="grid2">' + Object.keys(bal).filter(function (k) { return k !== "_total"; }).map(function (k) {
      var icon = k === "নগদ" ? "💵" : k === "ব্যাংক" ? "🏦" : k === "বিকাশ" ? "📱" : "📲";
      return '<div class="stat" data-wallet="' + esc(k) + '" style="cursor:pointer"><div class="lb">' + icon + " " + esc(k) + '</div><div class="vl">' + money(bal[k]) + "</div></div>";
    }).join("") + "</div>" +
      '<div class="card"><h3>মাধ্যমভিত্তিক লেনদেন</h3><div id="wBody"><p class="muted">উপরে একটি মাধ্যমে চাপ দিন।</p></div></div>' +
      '<div class="card"><h3>মাধ্যম যোগ/বদল</h3><div id="wList"></div>' +
      (isOwner() ? '<div class="row"><label>নতুন মাধ্যমের নাম<input id="wNew"></label><label>&nbsp;<button class="btn ghost" id="wAdd" type="button">যোগ করুন</button></label></div>' : "") + "</div>";
    function drawList() {
      $("#wList", el).innerHTML = H.mediums(D()).map(function (m) {
        return '<div class="list-item"><div class="grow">' + esc(m.label) + '</div><div class="amt">' + money(bal[m.label] || 0) + "</div></div>";
      }).join("");
    }
    drawList();
    $all("[data-wallet]", el).forEach(function (n) {
      n.onclick = function () {
        var med = n.getAttribute("data-wallet");
        var cb = H.cashBook(D(), H.addDays(U.today(), -30), U.today(), med, { branchId: U.branchId() });
        $("#wBody", el).innerHTML = "<h3>" + esc(med) + " — শেষ ৩০ দিন</h3>" +
          kv("পূর্বের জের", money(cb.opening)) + kv("জমা", money(cb.totalIn)) + kv("খরচ", money(cb.totalOut)) + kv("শেষ জের", money(cb.closing)) +
          tableHTML([{ t: t("date") }, { t: t("note") }, { t: "জমা", num: true }, { t: "খরচ", num: true }, { t: "জের", num: true }],
            (cb.rows || []).map(function (r) {
              return "<tr><td>" + esc(r.d) + "</td><td>" + esc(r.n) + '</td><td class="num">' + (r.in ? money(r.in) : "") + '</td><td class="num">' + (r.out ? money(r.out) : "") + '</td><td class="num">' + money(r.balance) + "</td></tr>";
            })) +
          '<div class="acts"><button class="btn ghost sm" id="wRecon" type="button">🏦 ' + t("bankRecon") + '</button><button class="btn ghost sm" id="wCb" type="button">📖 ' + t("cashbook") + "</button></div>";
        $("#wRecon", el).onclick = function () { go("bankRecon", { medium: med }); };
        $("#wCb", el).onclick = function () { go("cashbook", {}); };
      };
    });
    var add = $("#wAdd", el);
    if (add) add.onclick = function () {
      var name = val(el, "#wNew").trim();
      if (!name) { toast("নাম দিন", true); return; }
      var meds = (U.settings().mediums || H.mediums(D())).slice();
      if (meds.some(function (m) { return H.nk(m.label) === H.nk(name); })) { toast("এই মাধ্যম আগে থেকেই আছে", true); return; }
      meds.push({ id: H.uid(), label: name });
      S.updateSettings({ mediums: meds }).then(function () { toast(t("saved")); U.rerender(); });
    };
  });

  /* ================= ব্যাংক মিলকরণ ================= */
  screen("bankRecon", "bankRecon", function (el, params) {
    el.innerHTML = U.rangeBar("bank") +
      '<div class="card"><h3>' + t("bankRecon") + "</h3>" +
      '<p class="small muted">ব্যাংক/মোবাইল ব্যাংকিং স্টেটমেন্টের লাইনগুলো দিন — অ্যাপের লেনদেনের সঙ্গে মেলানো হবে। প্রতি লাইনে: তারিখ, টাকা (জমা ধনাত্মক, খরচ ঋণাত্মক)। উপরের তারিখ পরিসরের লেনদেন মেলানো হবে।</p>' +
      '<div class="row"><label>' + t("medium") + '<select id="brM">' + U.mediumOptions(params.medium || "ব্যাংক") + "</select></label>" +
      /* v1.0.26: কোন শাখার লেনদেন মেলাবেন তা এখানেই বাছা হয় */
      (H.hasBranches(D()) ? '<label>' + t("branch") + '<select id="brBr">' + (S.allowedBranchIds() === null ? '<option value="">সব শাখা মিলিয়ে</option>' : "") + U.branchOptions(U.branchId() == null ? "" : U.branchId(), false) + "</select></label>" : "") +
      '<label>স্টেটমেন্টের শেষ জের (৳)<input type="number" id="brBal" step="any"></label></div>' +
      '<label>স্টেটমেন্ট লাইন (CSV: তারিখ,টাকা,বিবরণ)<textarea id="brLines" placeholder="2026-12-01,5000,জমা&#10;2026-12-02,-1200,খরচ"></textarea></label>' +
      '<div class="acts"><button class="btn" id="brGo" type="button">মেলান</button>' +
      '<button class="btn ghost" id="brFile" type="button">CSV ফাইল থেকে আনুন</button></div>' +
      '<input type="file" id="brCsv" accept=".csv,text/csv" class="hide"><div id="brOut"></div></div>';
    U.bindRange(el, "bank", function () { /* পরিসর বদলালে "মেলান" চাপলেই নতুন পরিসরে চলবে */ });
    function run() {
      var lines = val(el, "#brLines").split(/\n/).map(function (ln) {
        var parts = ln.split(",");
        return { d: (parts[0] || "").trim(), a: num(parts[1]), n: (parts[2] || "").trim() };
      }).filter(function (x) { return x.d && x.a !== 0; });
      if (!lines.length) { toast("স্টেটমেন্ট লাইন দিন", true); return; }
      var rng = getRange("bank");
      var brSel = $("#brBr", el);
      var reconBranch = brSel ? (brSel.value || null) : U.branchId();
      var res = H.bankRecon(D(), val(el, "#brM"), lines, {
        from: rng.from || "", to: rng.to || U.today(), branchId: reconBranch,
        statementBalance: val(el, "#brBal") === "" ? null : numVal(el, "#brBal")
      });
      $("#brOut", el).innerHTML =
        kv("অ্যাপের জের (" + res.medium + ")", money(res.bookBalance)) +
        (res.statementBalance != null ? kv("স্টেটমেন্টের জের", money(res.statementBalance)) + kv("পার্থক্য", money(res.difference), Math.abs(res.difference) < 0.005 ? "ok" : "bad") : "") +
        "<h3>মিলেছে (" + fmt(res.matched.length) + ")</h3>" +
        tableHTML([{ t: "স্টেটমেন্ট" }, { t: "অ্যাপের লেনদেন" }],
          res.matched.map(function (m) {
            return "<tr><td>" + esc(m.statement.d) + " • " + money(m.statement.signed) + "</td><td>" + esc(m.tx.d) + " • " + esc(m.tx.n) + "</td></tr>";
          })) +
        "<h3>স্টেটমেন্টে আছে, অ্যাপে নেই (" + fmt(res.unmatchedStatement.length) + ")</h3>" +
        tableHTML([{ t: t("date") }, { t: t("amount"), num: true }, { t: t("note") }],
          res.unmatchedStatement.map(function (s) {
            return "<tr><td>" + esc(s.d) + '</td><td class="num">' + money(s.signed) + "</td><td>" + esc(s.n || "") + "</td></tr>";
          })) +
        "<h3>অ্যাপে আছে, স্টেটমেন্টে নেই (" + fmt(res.unmatchedTx.length) + ")</h3>" +
        tableHTML([{ t: t("date") }, { t: t("note") }, { t: t("amount"), num: true }],
          res.unmatchedTx.map(function (tx) {
            return "<tr><td>" + esc(tx.d) + "</td><td>" + esc(tx.n) + '</td><td class="num">' + money(tx.signed) + "</td></tr>";
          })) +
        '<div class="acts"><button class="btn ghost" id="brSave" type="button">মিলকরণ সংরক্ষণ</button></div>';
      $("#brSave", el).onclick = function () {
        S.saveBankRecon({
          d: U.today(), medium: res.medium, from: rng.from || "", to: rng.to || U.today(),
          bookBalance: res.bookBalance, statementBalance: res.statementBalance, difference: res.difference,
          matched: res.matched.length, unmatchedStatement: res.unmatchedStatement.length, unmatchedTx: res.unmatchedTx.length,
          branchId: reconBranch || ""
        }).then(function (r2) { if (showResult(r2)) toast("মিলকরণ সংরক্ষিত হয়েছে"); });
      };
    }
    $("#brGo", el).onclick = run;
    $("#brFile", el).onclick = function () { $("#brCsv", el).click(); };
    $("#brCsv", el).addEventListener("change", function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      f.text().then(function (txt) { $("#brLines", el).value = txt; run(); });
    });
    /* v1.0.26: সীমাবদ্ধ সদস্য শুধু নিজের শাখার মিলকরণ দেখবেন */
    var saved = (D().bankRecons || []).filter(function (r) { return r.branchId ? S.canBranch(r.branchId) : S.allowedBranchIds() === null; }).slice().sort(function (a, b) { return String(b.d).localeCompare(String(a.d)); });
    if (saved.length) {
      el.innerHTML += '<div class="card"><h3>আগের মিলকরণ</h3>' + saved.map(function (r) {
        return '<div class="list-item"><div class="grow"><div class="t1">' + esc(r.medium) + " — " + esc(r.d) + '</div><div class="t2">মিলেছে ' + fmt(r.matched) + " • পার্থক্য " + money(r.difference || 0) + (H.hasBranches(D()) ? ' <span class="badge">' + esc(r.branchId ? H.branchName(D(), r.branchId) : "সব শাখা মিলিয়ে") + "</span>" : "") + "</div></div>" +
          (can("money", 2) && H.hasBranches(D()) ? '<button type="button" class="btn ghost sm" data-brmove="' + r.id + '">শাখা</button>' : "") +
          (flag("del") || isOwner() ? delBtn("bankRecons", r.id) : "") + "</div>";
      }).join("") + "</div>";
      bindDeletes(el);
      $all("[data-brmove]", el).forEach(function (b) {
        b.onclick = function () {
          var r = (D().bankRecons || []).find(function (x) { return x.id === b.getAttribute("data-brmove"); });
          if (!r) return;
          U.openModal("<h3>মিলকরণের শাখা বদল</h3>" +
            '<label>' + t("branch") + '<select id="brmBr">' + (S.allowedBranchIds() === null ? '<option value="">সব শাখা মিলিয়ে</option>' : "") + U.branchOptions(r.branchId || "", false) + "</select></label>" +
            '<div class="acts"><button class="btn ghost" id="brmC" type="button">' + t("cancel") + '</button><button class="btn" id="brmGo" type="button">' + t("save") + "</button></div>",
            function (m) {
              $("#brmC", m).onclick = U.closeModal;
              $("#brmGo", m).onclick = function () {
                S.moveBankReconBranch(r.id, val(m, "#brmBr")).then(function (res) { if (showResult(res)) { U.closeModal(); U.rerender(); } });
              };
            });
        };
      });
    }
  });

  /* ================= বকেয়া রিমাইন্ডার ================= */
  screen("dueReminders", "dueReminders", function (el) {
    var dr = H.dueReminders(D(), { branchId: U.branchId() });
    el.innerHTML =
      '<div class="grid2"><div class="stat"><div class="lb">মোট পাওনা</div><div class="vl">' + money(dr.totalReceive) + '</div></div>' +
      '<div class="stat"><div class="lb">মোট দেনা</div><div class="vl">' + money(dr.totalPay) + "</div></div></div>" +
      '<div class="card"><h3>' + t("dueReminders") + "</h3>" +
      ((dr.items || []).length ? dr.items.map(function (x, i) {
        return '<div class="list-item"><div class="grow"><div class="t1">' + esc(x.who) + " (" + esc(x.no) + ')</div><div class="t2">' +
          esc(x.label) + " • " + esc(x.d) + (H.hasBranches(D()) && U.branchId() == null ? ' <span class="badge">' + esc(H.branchName(D(), x.branchId)) + "</span>" : "") + (x.dueDate ? " • শেষ তারিখ " + esc(x.dueDate) : "") +
          (x.overdue ? ' <span class="badge bad">' + fmt(x.daysOverdue) + " দিন পার</span>" : "") + "</div></div>" +
          '<button type="button" class="btn ghost sm" data-dpay="' + i + '">' + (x.direction === "receive" ? t("receiveMoney") : t("payMoney")) + "</button>" +
          (x.ph && feat("whatsappDue") ? '<button type="button" class="btn ghost sm" data-dwa="' + i + '">WhatsApp</button>' : "") +
          (x.ph && feat("sms") ? '<button type="button" class="btn ghost sm" data-dsms="' + i + '">SMS</button>' : "") + "</div>";
      }).join("") : '<p class="empty">কোনো বকেয়া নেই ✔</p>') + "</div>" +
      '<div class="card"><h3>নোটিফিকেশন</h3><p class="small muted">বকেয়া রিমাইন্ডার ও দিনের সারসংক্ষেপ ফোনে নোটিফিকেশন হিসেবে আসবে (সেটিংসে সময় বদলানো যাবে)।</p>' +
      '<button class="btn ghost" id="drNotif" type="button">এখন নোটিফিকেশন পাঠান</button></div>';
    $all("[data-dpay]", el).forEach(function (b) {
      b.onclick = function () {
        var x = dr.items[num(b.getAttribute("data-dpay"))];
        var inv = (x.k === "s" ? D().s : D().p).find(function (y) { return y.id === x.id; });
        if (inv) U.paymentDialog(x.k, inv);
      };
    });
    $all("[data-dwa]", el).forEach(function (b) {
      b.onclick = function () {
        var x = dr.items[num(b.getAttribute("data-dwa"))];
        root.open(H.whatsappLink(x.ph, H.dueMessage(D(), { k: x.k, n: x.who, ph: x.ph, due: x.due }, { branchId: typeof U.branchId() === "string" ? U.branchId() : null })), "_blank");
      };
    });
    $all("[data-dsms]", el).forEach(function (b) {
      b.onclick = function () {
        var x = dr.items[num(b.getAttribute("data-dsms"))];
        root.location.href = "sms:" + H.phoneIntl(x.ph) + "?body=" + encodeURIComponent(H.dueMessage(D(), { k: x.k, n: x.who, ph: x.ph, due: x.due }, { branchId: typeof U.branchId() === "string" ? U.branchId() : null }));
      };
    });
    $("#drNotif", el).onclick = function () {
      U.scheduleReminders();
      if (N.notifyNow) N.notifyNow("বকেয়া রিমাইন্ডার", "পাওনা " + money(dr.totalReceive) + " • দেনা " + money(dr.totalPay));
      toast("নোটিফিকেশন সাজানো হয়েছে");
    };
  });

  /* ================= কিস্তি ================= */
  screen("installments", "installments", function (el) {
    var sum = H.installmentSummary(D(), { branchScope: S.allowedBranchIds() });
    el.innerHTML =
      '<div class="grid2"><div class="stat"><div class="lb">মোট বাকি কিস্তি</div><div class="vl">' + money(sum.totalRemaining) + '</div></div>' +
      '<div class="stat"><div class="lb">মেয়াদ পার কিস্তি</div><div class="vl">' + fmt(sum.overdueCount) + "</div></div></div>" +
      ((sum.rows || []).length ? sum.rows.map(function (r) {
        var sch = r.schedule;
        return '<div class="card"><h3>' + esc(r.party) + " — " + (r.ty === "loan" ? "ঋণ" : "বিনিয়োগ") + " (" + esc(r.d) + ")</h3>" +
          kv("বাকি", money(sch.remaining)) + (sch.nextDue ? kv("পরের কিস্তি", esc(sch.nextDue.dueDate) + " • " + money(sch.nextDue.remaining)) : "") +
          tableHTML([{ t: "#" }, { t: "তারিখ" }, { t: t("amount"), num: true }, { t: "দেওয়া", num: true }, { t: "অবস্থা" }],
            sch.rows.map(function (x) {
              return "<tr><td>" + fmt(x.n) + "</td><td>" + esc(x.dueDate) + '</td><td class="num">' + money(x.amount) + '</td><td class="num">' + money(x.paid) +
                '</td><td><span class="badge ' + (x.status === "paid" ? "ok" : x.status === "overdue" ? "bad" : "warn") + '">' +
                (x.status === "paid" ? "দেওয়া" : x.status === "overdue" ? "মেয়াদ পার" : x.status === "due" ? "আজ" : "আসছে") + "</span></td></tr>";
            })) +
          (can("fund", 2) ? '<button class="btn accent" data-inst="' + r.id + '" type="button">কিস্তি পরিশোধ লিখুন</button>' : "") + "</div>";
      }).join("") : '<div class="card"><p class="empty">কিস্তিওয়ালা ঋণ নেই। ঋণ-বিনিয়োগে কিস্তির সংখ্যা দিয়ে এন্ট্রি করুন।</p></div>');
    $all("[data-inst]", el).forEach(function (b) {
      b.onclick = function () {
        var f = (D().n || []).find(function (x) { return x.id === b.getAttribute("data-inst"); });
        var sch = H.installmentSchedule(f);
        U.openModal("<h3>কিস্তি পরিশোধ</h3>" + kv("বাকি", money(sch.remaining)) +
          /* v1.0.26: কিস্তির শাখা মূল এন্ট্রির শাখাই */
          (H.hasBranches(D()) ? kv(t("branch"), esc(H.branchName(D(), H.branchOf(f)))) : "") +
          '<label>' + t("date") + '<input type="date" id="ipD" value="' + U.today() + '"></label>' +
          '<label>' + t("amount") + '<input type="number" id="ipA" min="0" step="any" value="' + (sch.nextDue ? sch.nextDue.remaining : "") + '"></label>' +
          '<label>সুদ/অতিরিক্ত (ঐচ্ছিক)<input type="number" id="ipInt" min="0" step="any"></label>' +
          '<label>' + t("medium") + '<select id="ipM">' + U.mediumOptions(f.m) + "</select></label>" +
          '<div class="acts"><button class="btn ghost" id="ipC" type="button">' + t("cancel") + '</button><button class="btn" id="ipGo" type="button">' + t("save") + "</button></div>",
          function (m) {
            $("#ipC", m).onclick = U.closeModal;
            $("#ipGo", m).onclick = function () {
              confirmFuture(val(m, "#ipD")).then(function (fok) {
                if (!fok) return;
                S.recordInstallmentPayment(f.id, { d: val(m, "#ipD"), a: numVal(m, "#ipA"), int: numVal(m, "#ipInt"), m: val(m, "#ipM") })
                  .then(function (res) { if (showResult(res)) { U.closeModal(); U.rerender(); } });
              });
            };
          });
      };
    });
  });

  /* ================= চেক ================= */
  screen("cheques", "cheques", function (el) {
    var canW = can("money", 2);
    var sum = H.chequeSummary(D());
    /* v1.0.26: সীমাবদ্ধ সদস্য শুধু নিজের শাখার চেক দেখবেন */
    var list = (D().cheques || []).filter(function (c) { return S.canBranch(H.branchOf(c)); }).slice().sort(function (a, b) { return String(a.dueDate || a.d).localeCompare(String(b.dueDate || b.d)); });
    var stLb = { pending: "বাকি", cleared: "ক্লিয়ার", bounced: "বাউন্স" };
    el.innerHTML =
      '<div class="grid2"><div class="stat"><div class="lb">পাওয়া চেক বাকি</div><div class="vl">' + money(sum.pendingIn) + '</div></div>' +
      '<div class="stat"><div class="lb">দেওয়া চেক বাকি</div><div class="vl">' + money(sum.pendingOut) + "</div></div></div>" +
      ((sum.overdue || []).length ? '<div class="alert bad">⚠ ' + fmt(sum.overdue.length) + "টি চেকের তারিখ পার হয়ে গেছে</div>" : "") +
      (canW ? '<div class="card"><h3>নতুন চেক</h3>' +
        '<div class="row"><label>ধরন<select id="cDir"><option value="in">পাওয়া চেক</option><option value="out">দেওয়া চেক</option></select></label>' +
        '<label>পক্ষের নাম<input id="cParty"></label>' +
        '<label>' + t("mobile") + '<input id="cPh" type="tel"></label>' +
        '<label>ব্যাংক<input id="cBank"></label><label>চেক নম্বর<input id="cNo"></label>' +
        '<label>' + t("amount") + '<input type="number" id="cA" min="0" step="any"></label>' +
        '<label>চেকের তারিখ<input type="date" id="cD" value="' + U.today() + '"></label>' +
        '<label>ক্লিয়ারের তারিখ<input type="date" id="cDue"></label>' +
        /* v1.0.26: চেক কোন শাখার তা এখানেই বাছা হয় */
        U.branchFieldHTML("cBr", U.writeBranch()) +
        '<label>' + t("note") + '<input id="cN"></label></div>' +
        '<button class="btn block" id="cSave" type="button">' + t("save") + "</button></div>" : "") +
      '<div class="card"><h3>চেকের তালিকা</h3>' +
      (list.length ? list.map(function (c) {
        var late = c.status === "pending" && c.dueDate && c.dueDate < U.today();
        return '<div class="list-item"><div class="grow"><div class="t1">' + (c.dir === "in" ? "পাওয়া" : "দেওয়া") + " — " + esc(c.party || "") + " • " + money(c.amount) +
          '</div><div class="t2">' + esc(c.bank || "") + (c.no ? " • নং " + esc(c.no) : "") + " • ক্লিয়ার " + esc(c.dueDate || "—") +
          (late ? ' <span class="badge bad">তারিখ পার</span>' : "") + (H.hasBranches(D()) ? ' <span class="badge">' + esc(H.branchName(D(), H.branchOf(c))) + "</span>" : "") + '</div></div><span class="badge ' + (c.status === "cleared" ? "ok" : c.status === "bounced" ? "bad" : "warn") + '">' + esc(stLb[c.status] || c.status) + "</span>" +
          (canW && (flag("edit") || isOwner()) ? '<button type="button" class="btn ghost sm" data-cedit="' + c.id + '">' + t("edit") + "</button>" : "") +
          (canW && c.status !== "cleared" ? '<button type="button" class="btn ghost sm" data-cclear="' + c.id + '">ক্লিয়ার</button>' : "") +
          (canW && c.status !== "bounced" ? '<button type="button" class="btn ghost sm" data-cbounce="' + c.id + '">বাউন্স</button>' : "") +
          (canW && (flag("del") || isOwner()) ? delBtn("cheques", c.id) : "") + "</div>";
      }).join("") : '<p class="empty">' + t("noData") + "</p>") + "</div>";
    bindDeletes(el);
    var save = $("#cSave", el);
    if (save) save.onclick = function () {
      S.addCheque({
        dir: val(el, "#cDir"), party: val(el, "#cParty"), ph: val(el, "#cPh"), bank: val(el, "#cBank"), no: val(el, "#cNo"),
        amount: numVal(el, "#cA"), d: val(el, "#cD"), dueDate: val(el, "#cDue"), note: val(el, "#cN"), branchId: U.branchVal(el, "#cBr")
      }).then(function (res) { if (showResult(res)) U.rerender(); });
    };
    /* v1.0.26: চেক এডিট — শাখা বদলসহ (ক্লিয়ারিং লেনদেন সঙ্গে সরে) */
    $all("[data-cedit]", el).forEach(function (b) {
      b.onclick = function () {
        var c = (D().cheques || []).find(function (x) { return x.id === b.getAttribute("data-cedit"); });
        if (!c) return;
        U.openModal("<h3>চেক এডিট</h3>" +
          '<div class="row"><label>ধরন<select id="ceDir"><option value="in"' + (c.dir === "in" ? " selected" : "") + '>পাওয়া চেক</option><option value="out"' + (c.dir === "out" ? " selected" : "") + ">দেওয়া চেক</option></select></label>" +
          '<label>পক্ষের নাম<input id="ceParty" value="' + esc(c.party || "") + '"></label>' +
          '<label>' + t("mobile") + '<input id="cePh" type="tel" value="' + esc(c.ph || "") + '"></label>' +
          '<label>ব্যাংক<input id="ceBank" value="' + esc(c.bank || "") + '"></label><label>চেক নম্বর<input id="ceNo" value="' + esc(c.no || "") + '"></label>' +
          '<label>' + t("amount") + '<input type="number" id="ceA" min="0" step="any" value="' + esc(c.amount) + '"></label>' +
          '<label>চেকের তারিখ<input type="date" id="ceD" value="' + esc(c.d) + '"></label>' +
          '<label>ক্লিয়ারের তারিখ<input type="date" id="ceDue" value="' + esc(c.dueDate || "") + '"></label>' +
          U.branchFieldHTML("ceBr", H.branchOf(c)) +
          '<label>' + t("note") + '<input id="ceN" value="' + esc(c.note || "") + '"></label></div>' +
          (c.status === "cleared" ? '<p class="small muted">চেকটি ক্লিয়ার হয়েছে — শাখা বা অঙ্ক বদলালে ক্লিয়ারিং লেনদেনও সঙ্গে বদলাবে।</p>' : "") +
          '<div class="acts"><button class="btn ghost" id="ceC" type="button">' + t("cancel") + '</button><button class="btn" id="ceGo" type="button">' + t("save") + "</button></div>",
          function (m) {
            $("#ceC", m).onclick = U.closeModal;
            $("#ceGo", m).onclick = function () {
              S.editCheque(c.id, {
                dir: val(m, "#ceDir"), party: val(m, "#ceParty"), ph: val(m, "#cePh"), bank: val(m, "#ceBank"), no: val(m, "#ceNo"),
                amount: numVal(m, "#ceA"), d: val(m, "#ceD"), dueDate: val(m, "#ceDue"), note: val(m, "#ceN"),
                branchId: U.branchVal(m, "#ceBr", H.branchOf(c))
              }).then(function (res) { if (showResult(res)) { U.closeModal(); U.rerender(); } });
            };
          });
      };
    });
    $all("[data-cclear]", el).forEach(function (b) {
      b.onclick = function () {
        var c = (D().cheques || []).find(function (x) { return x.id === b.getAttribute("data-cclear"); });
        U.openModal("<h3>চেক ক্লিয়ার</h3>" + kv("পক্ষ", esc(c.party || "")) + kv(t("amount"), money(c.amount)) +
          '<label>ক্লিয়ারের তারিখ<input type="date" id="ccD" value="' + (c.dueDate || U.today()) + '"></label>' +
          '<label>' + t("medium") + '<select id="ccM">' + U.mediumOptions("ব্যাংক") + "</select></label>" +
          '<p class="small muted">ক্লিয়ার হলে টাকা ওই মাধ্যমে জমা/বাদ হবে।</p>' +
          '<div class="acts"><button class="btn ghost" id="ccC" type="button">' + t("cancel") + '</button><button class="btn" id="ccGo" type="button">ক্লিয়ার করুন</button></div>',
          function (m) {
            $("#ccC", m).onclick = U.closeModal;
            $("#ccGo", m).onclick = function () {
              confirmFuture(val(m, "#ccD")).then(function (fok) {
                if (!fok) return;
                S.clearCheque(c.id, { d: val(m, "#ccD"), medium: val(m, "#ccM") })
                  .then(function (res) { if (showResult(res)) { U.closeModal(); U.rerender(); } });
              });
            };
          });
      };
    });
    $all("[data-cbounce]", el).forEach(function (b) {
      b.onclick = function () {
        U.confirmDlg("চেকটি বাউন্স হিসেবে লিখবেন? ক্লিয়ার হয়ে থাকলে সেই লেনদেন ফেরত নেওয়া হবে।").then(function (ok) {
          if (!ok) return;
          S.bounceCheque(b.getAttribute("data-cbounce")).then(function (res) { if (showResult(res)) U.rerender(); });
        });
      };
    });
  });

  /* ================= বেতন ================= */
  screen("payroll", "payroll", function (el) {
    var canW = can("hr", 2);
    var mon = U.today().slice(0, 7);
    el.innerHTML =
      '<div class="card"><h3>কর্মচারী</h3><div id="empList"></div>' +
      (canW ? '<div class="row"><label>নাম<input id="empN"></label><label>' + t("mobile") + '<input id="empPh" type="tel"></label>' +
        '<label>' + t("email") + ' (অ্যাক্সেসের লগইন, ঐচ্ছিক)<input id="empEmail" type="email"></label>' +
        '<label>পদবি<input id="empRole"></label><label>মাসিক বেতন (৳)<input type="number" id="empSal" min="0" step="any"></label>' +
        '<label>যোগদানের তারিখ<input type="date" id="empJoin"></label>' +
        /* v1.0.26: কর্মচারী কোন শাখার তা এখানেই বাছা হয় */
        U.branchFieldHTML("empBr", U.writeBranch()) + "</div>" +
        '<p class="small muted">অ্যাপ অ্যাক্সেস দিতে হলে আগে এখানে কর্মচারী যোগ করুন — তারপর ব্যবহারকারী পেজ থেকে এই কর্মীর জন্য অ্যাক্সেস বানানো যাবে।</p>' +
        '<button class="btn" id="empSave" type="button">কর্মচারী যোগ</button>' : "") + "</div>" +
      (canW ? '<div class="card"><h3>বেতন / অগ্রিম দিন</h3>' +
        '<div class="row"><label>কর্মচারী<select id="prEmp"></select></label>' +
        '<label>মাস<input type="month" id="prMon" value="' + mon + '"></label>' +
        '<label>' + t("date") + '<input type="date" id="prD" value="' + U.today() + '"></label>' +
        '<label>বেতন (৳)<input type="number" id="prA" min="0" step="any"></label>' +
        '<label>বোনাস (৳)<input type="number" id="prB" min="0" step="any"></label>' +
        '<label>কাটা/অগ্রিম সমন্বয় (৳)<input type="number" id="prDed" min="0" step="any"></label>' +
        '<label>' + t("medium") + '<select id="prM">' + U.mediumOptions("নগদ") + "</select></label>" +
        /* v1.0.26: বেতন কোন শাখা থেকে যাবে (কর্মচারীর শাখা আগে থেকে বসে) */
        U.branchFieldHTML("prBr", U.writeBranch()) +
        '<label>' + t("note") + '<input id="prN"></label></div>' +
        '<div class="sumbox" id="prSum"></div>' +
        '<button class="btn block" id="prSave" type="button">বেতন সংরক্ষণ</button></div>' : "") +
      '<div class="card"><h3>মাসের বেতন তালিকা</h3><label>মাস<input type="month" id="prListMon" value="' + mon + '"></label><div id="prList"></div></div>';
    function accessBadge(e) {
      if (!S.MULTI) return "";
      var info = S.employeeAccessInfo(e.id);
      if (!info) return ' <span class="badge">অ্যাপ অ্যাক্সেস নেই</span>';
      return info.enabled
        ? ' <span class="badge ok">অ্যাপ অ্যাক্সেস: চালু (' + esc(info.role) + ")</span>"
        : ' <span class="badge bad">অ্যাপ অ্যাক্সেস: বন্ধ (' + esc(info.role) + ")</span>";
    }
    function drawEmps() {
      /* v1.0.26: সীমাবদ্ধ সদস্য শুধু নিজের শাখার কর্মচারী দেখবেন */
      var emps = (D().employees || []).filter(function (e) { return S.canBranch(H.branchOf(e)); });
      $("#empList", el).innerHTML = emps.length ? emps.map(function (e) {
        return '<div class="list-item stack"><div class="grow"><div class="t1">' + esc(e.name) + accessBadge(e) + '</div><div class="t2">' + esc(e.role || "") + (e.ph ? " • " + esc(e.ph) : "") + (e.email ? " • " + esc(e.email) : "") + " • বেতন " + money(e.salary) + (H.hasBranches(D()) ? ' <span class="badge">' + esc(H.branchName(D(), H.branchOf(e))) + "</span>" : "") + (e.active === false ? ' <span class="badge bad">বন্ধ</span>' : "") + "</div></div>" +
          (canW ? '<div class="row-acts"><button type="button" class="btn ghost sm" data-empedit="' + e.id + '">' + t("edit") + "</button>" +
          '<button type="button" class="btn ghost sm" data-empactive="' + e.id + '">' + (e.active === false ? "চালু করুন" : "বন্ধ করুন") + "</button>" +
          ((flag("del") || isOwner()) ? '<button type="button" class="btn danger sm" data-empdel="' + e.id + '">🗑 ' + t("del") + "</button>" : "") + "</div>" : "") + "</div>";
      }).join("") : '<p class="empty">' + t("noData") + "</p>";
      var sel = $("#prEmp", el);
      if (sel) sel.innerHTML = emps.filter(function (e) { return e.active !== false; }).map(function (e) {
        return '<option value="' + e.id + '">' + esc(e.name) + " (" + money(e.salary) + ")</option>";
      }).join("");
      bindDeletes(el, function () { drawEmps(); drawList(); });
      /* v1.0.5 (#14b): কর্মী বন্ধ/মুছলে সংযুক্ত অ্যাক্সেসও বন্ধ — আগেই সতর্কবার্তা */
      $all("[data-empactive]", el).forEach(function (b) {
        b.onclick = function () {
          var e = emps.find(function (x) { return x.id === b.getAttribute("data-empactive"); });
          if (!e) return;
          var info = S.MULTI ? S.employeeAccessInfo(e.id) : null;
          var turningOff = e.active !== false;
          var msg = turningOff
            ? (info && info.enabled ? "এই কর্মীকে বন্ধ করলে এই কর্মীর অ্যাপ অ্যাক্সেসও বন্ধ হয়ে যাবে। চলবে?" : "এই কর্মীকে বন্ধ করবেন?")
            : "এই কর্মীকে আবার চালু করবেন? অ্যাপ অ্যাক্সেস থাকলে ব্যবহারকারী পেজ থেকে চালু করতে হবে।";
          U.confirmDlg(msg).then(function (ok) {
            if (!ok) return;
            S.setEmployeeActive(e.id, !turningOff).then(function (res) {
              if (showResult(res)) { if (res.accessDisabled) toast("কর্মীর অ্যাপ অ্যাক্সেসও বন্ধ হয়েছে"); drawEmps(); drawList(); }
            });
          });
        };
      });
      $all("[data-empdel]", el).forEach(function (b) {
        b.onclick = function (ev) {
          ev.stopPropagation();
          var e = emps.find(function (x) { return x.id === b.getAttribute("data-empdel"); });
          if (!e) return;
          var info = S.MULTI ? S.employeeAccessInfo(e.id) : null;
          var msg = info && info.enabled
            ? "এই কর্মীকে মুছলে এই কর্মীর অ্যাপ অ্যাক্সেসও বন্ধ হয়ে যাবে (বেতনের ইতিহাস থাকবে)। চলবে?"
            : t("confirmDelete");
          U.confirmDlg(msg).then(function (ok) {
            if (!ok) return;
            S.del("employees", e.id).then(function (res) {
              if (res && res.ok === false && res.error) { toast(res.error, true); return; }
              toast(res && res.accessDisabled ? "মুছে ফেলা হয়েছে — অ্যাপ অ্যাক্সেসও বন্ধ হয়েছে" : "মুছে ফেলা হয়েছে");
              drawEmps(); drawList();
            }).catch(function (err) { toast(String(err && err.message || err), true); });
          });
        };
      });
      $all("[data-empedit]", el).forEach(function (b) {
        b.onclick = function () {
          var e = emps.find(function (x) { return x.id === b.getAttribute("data-empedit"); });
          $("#empN", el).value = e.name; $("#empPh", el).value = e.ph || ""; $("#empEmail", el).value = e.email || ""; $("#empRole", el).value = e.role || "";
          $("#empSal", el).value = e.salary; $("#empJoin", el).value = e.joinDate || "";
          var empBr = $("#empBr", el); if (empBr) empBr.value = H.branchOf(e);
          $("#empSave", el).textContent = "হালনাগাদ";
          $("#empSave", el).onclick = function () {
            S.addEmployee({ id: e.id, name: val(el, "#empN"), ph: val(el, "#empPh"), email: val(el, "#empEmail"), role: val(el, "#empRole"), salary: numVal(el, "#empSal"), joinDate: val(el, "#empJoin"), active: e.active !== false, branchId: U.branchVal(el, "#empBr", H.branchOf(e)) })
              .then(function (res) { if (showResult(res)) U.rerender(); });
          };
        };
      });
    }
    function drawList() {
      var m = val(el, "#prListMon") || mon;
      var sum = H.payrollSummary(D(), m);
      /* v1.0.26: সীমাবদ্ধ সদস্য শুধু নিজের শাখার বেতন দেখবেন */
      var rows = (sum.rows || []).filter(function (p) { return S.canBranch(H.branchOf(p)); });
      $("#prList", el).innerHTML = kv("মোট বেতন (" + m + ")", money(rows.reduce(function (a, p) { return a + num(p.amount); }, 0))) +
        tableHTML([{ t: "কর্মচারী" }, { t: t("date") }, { t: t("amount"), num: true }, { t: t("medium") }, { t: "" }],
          rows.map(function (p) {
            return "<tr><td>" + esc(p.employeeName) + (H.hasBranches(D()) ? ' <span class="badge">' + esc(H.branchName(D(), H.branchOf(p))) + "</span>" : "") + "</td><td>" + esc(p.d) + '</td><td class="num">' + money(p.amount) + "</td><td>" + esc(p.medium) + "</td><td>" +
              (canW && (flag("edit") || isOwner()) ? '<button type="button" class="btn ghost sm" data-predit="' + p.id + '">' + t("edit") + "</button>" : "") + "</td></tr>";
          })) +
        ((sum.unpaid || []).length ? '<div class="alert">এই মাসে বেতন বাকি: ' + sum.unpaid.map(function (e) { return esc(e.name || e.employeeName || ""); }).join(", ") + "</div>" : "");
      /* v1.0.26: বেতন এডিট — শাখা বদলসহ */
      $all("[data-predit]", el).forEach(function (b) {
        b.onclick = function () {
          var p = (D().payroll || []).find(function (x) { return x.id === b.getAttribute("data-predit"); });
          if (!p) return;
          var base = num(p.amount) - num(p.bonus) + num(p.deduction);
          U.openModal("<h3>বেতন এডিট — " + esc(p.employeeName || "") + "</h3>" +
            '<label>মাস<input type="month" id="peMon" value="' + esc(p.month || "") + '"></label>' +
            '<label>' + t("date") + '<input type="date" id="peD" value="' + esc(p.d) + '"></label>' +
            '<label>বেতন (৳)<input type="number" id="peA" min="0" step="any" value="' + esc(base) + '"></label>' +
            '<label>বোনাস (৳)<input type="number" id="peB" min="0" step="any" value="' + esc(p.bonus || "") + '"></label>' +
            '<label>কাটা/অগ্রিম সমন্বয় (৳)<input type="number" id="peDed" min="0" step="any" value="' + esc(p.deduction || "") + '"></label>' +
            '<label>' + t("medium") + '<select id="peM">' + U.mediumOptions(p.medium) + "</select></label>" +
            U.branchFieldHTML("peBr", H.branchOf(p)) +
            '<label>' + t("note") + '<input id="peN" value="' + esc(p.note || "") + '"></label>' +
            '<div class="acts"><button class="btn ghost" id="peC" type="button">' + t("cancel") + '</button><button class="btn" id="peGo" type="button">' + t("save") + "</button></div>",
            function (mm) {
              $("#peC", mm).onclick = U.closeModal;
              $("#peGo", mm).onclick = function () {
                confirmFuture(val(mm, "#peD")).then(function (fok) {
                  if (!fok) return;
                  S.editPayroll(p.id, {
                    month: val(mm, "#peMon"), d: val(mm, "#peD"), amount: numVal(mm, "#peA"),
                    bonus: numVal(mm, "#peB"), deduction: numVal(mm, "#peDed"), medium: val(mm, "#peM"),
                    note: val(mm, "#peN"), branchId: U.branchVal(mm, "#peBr", H.branchOf(p))
                  }).then(function (res) { if (showResult(res)) { U.closeModal(); drawList(); } });
                });
              };
            });
        };
      });
    }
    function refreshSum() {
      var box = $("#prSum", el); if (!box) return;
      var total = numVal(el, "#prA") + numVal(el, "#prB") - numVal(el, "#prDed");
      box.innerHTML = '<div class="line grand"><span>দিতে হবে</span><b>' + money(total) + "</b></div>";
    }
    drawEmps(); drawList(); refreshSum();
    var empSel = $("#prEmp", el);
    function syncPrBranch() {
      var e = (D().employees || []).find(function (x) { return x.id === val(el, "#prEmp"); });
      var br = $("#prBr", el);
      if (e && br) br.value = H.branchOf(e);
    }
    if (empSel) empSel.addEventListener("change", function () {
      var e = (D().employees || []).find(function (x) { return x.id === empSel.value; });
      if (e) $("#prA", el).value = e.salary;
      syncPrBranch();
      refreshSum();
    });
    syncPrBranch();
    ["#prA", "#prB", "#prDed"].forEach(function (s) { var n = $(s, el); if (n) n.addEventListener("input", refreshSum); });
    $("#prListMon", el).addEventListener("change", drawList);
    var es = $("#empSave", el);
    if (es) es.onclick = function () {
      S.addEmployee({ name: val(el, "#empN"), ph: val(el, "#empPh"), email: val(el, "#empEmail"), role: val(el, "#empRole"), salary: numVal(el, "#empSal"), joinDate: val(el, "#empJoin"), branchId: U.branchVal(el, "#empBr") })
        .then(function (res) { if (showResult(res)) U.rerender(); });
    };
    var ps = $("#prSave", el);
    if (ps) ps.onclick = function () {
      confirmFuture(val(el, "#prD")).then(function (fok) {
        if (!fok) return;
        var prInput = {
          employeeId: val(el, "#prEmp"), month: val(el, "#prMon"), d: val(el, "#prD"),
          amount: numVal(el, "#prA"), bonus: numVal(el, "#prB"), deduction: numVal(el, "#prDed"),
          medium: val(el, "#prM"), note: val(el, "#prN"), branchId: U.branchVal(el, "#prBr")
        };
        S.addPayroll(prInput).then(function (res) {
          /* v1.0.16 (#11): একই মাসে দ্বিতীয় বেতনে কঠিন নিশ্চিতকরণ */
          if (res && res.needsConfirm && res.confirmCode === "duplicate-payroll") {
            var ex = res.existing || {};
            U.openModal("<h3>⚠ এই মাসে বেতন ইতিমধ্যে দেওয়া হয়েছে</h3>" +
              U.kv("আগের বেতন", esc(ex.d || "") + " • " + money(ex.amount)) + U.kv("এখন দিচ্ছেন", money(prInput.amount)) +
              '<p class="small muted">দ্বিতীয়বার দিলে ক্যাশ থেকে আবার টাকা কাটবে। ভুল হলে বাতিল করুন।</p>' +
              '<div class="acts"><button class="btn ghost" id="pyDupCancel" type="button">' + t("cancel") + '</button><button class="btn danger" id="pyDupGo" type="button">তবুও দিন</button></div>',
              function (m) {
                $("#pyDupCancel", m).onclick = U.closeModal;
                $("#pyDupGo", m).onclick = function () {
                  prInput.confirmDuplicatePayroll = true;
                  S.addPayroll(prInput).then(function (r2) { if (showResult(r2)) { U.closeModal(); drawList(); } });
                };
              });
            return;
          }
          if (showResult(res)) { drawList(); }
        });
      });
    };
  });

  /* ================= শাখা ================= */
  screen("branches", "branches", function (el) {
    var canW = can("branch", 2);
    var branches = H.branchesOf(D());
    el.innerHTML =
      (H.hasBranches(D()) ? "" : '<div class="alert info">এখন একটি দোকান হিসেবেই চলছে। শাখা বানালে শাখার অপশন চালু হবে।</div>') +
      '<div class="card"><h3>' + t("branches") + "</h3>" +
      branches.map(function (b) {
        var pos = H.businessPosition(D(), null, { branchId: b.id });
        var st = H.stockReport(D(), b.id);
        var pc = H.branchPartyCounts(D(), b.id);
        var isPrimary = H.primaryBranchId(D()) === b.id;
        /* v1.0.13: কার্ড বিন্যাস — তথ্য পুরো প্রস্থে, বোতাম নিচের সারিতে
         * (আগে বোতামের পাশে চাপা পড়ে ঠিকানা এক শব্দ করে ভাঙত) */
        var addrLine = [b.addr, b.ph].filter(Boolean).map(esc).join(" • ");
        return '<div class="branch-card"><div class="bc-head"><span class="t1">' + esc(b.name) + "</span>" + (isPrimary ? '<span class="badge ok">প্রাইমারি</span>' : "") + "</div>" +
          (addrLine ? '<div class="bc-addr">' + addrLine + "</div>" : "") +
          '<div class="bc-stats"><span>ক্রেতা <b>' + fmt(pc.customers) + '</b></span><span>সরবরাহকারী <b>' + fmt(pc.suppliers) + '</b></span><span>ক্যাশ <b>' + money(pos.cashTotal) + '</b></span><span>স্টক <b>' + money(st.totalVal) + "</b></span></div>" +
          '<div class="acts bc-acts"><button type="button" class="btn ghost sm" data-buse="' + b.id + '">এই শাখায় কাজ করুন</button>' +
          (canW && !isPrimary ? '<button type="button" class="btn ghost sm" data-bprimary="' + b.id + '">প্রাইমারি করুন</button>' : "") +
          (canW ? '<button type="button" class="btn ghost sm" data-bedit="' + b.id + '">' + t("edit") + "</button>" : "") +
          (canW && !isPrimary ? '<button type="button" class="btn danger sm" data-bdel="' + b.id + '">' + t("del") + "</button>" : "") + "</div></div>";
      }).join("") + "</div>" +
      (canW ? '<div class="card"><h3>নতুন শাখা</h3>' +
        '<label>শাখার নাম<input id="bN"></label><label>' + t("address") + '<input id="bA"></label><label>' + t("mobile") + '<input id="bP" type="tel"></label>' +
        '<button class="btn block" id="bSave" type="button">শাখা বানান</button></div>' : "") +
      (H.hasBranches(D()) && feat("transfers") ? '<button class="btn block ghost" id="bTr" type="button">🚚 ' + t("transfers") + "</button>" : "");
    $all("[data-buse]", el).forEach(function (b) {
      b.onclick = function () {
        S.setBranch(b.getAttribute("data-buse"));
        U.App.branchFilter = b.getAttribute("data-buse");
        toast("শাখা বদলানো হয়েছে");
        U.rerender();
      };
    });
    $all("[data-bprimary]", el).forEach(function (b) {
      b.onclick = function () {
        S.setPrimaryBranch(b.getAttribute("data-bprimary")).then(function (res) {
          if (showResult(res, "প্রাইমারি শাখা বদলানো হয়েছে ✔")) { U.App.branchFilter = b.getAttribute("data-bprimary"); U.rerender(); }
        });
      };
    });
    $all("[data-bdel]", el).forEach(function (b) {
      b.onclick = function () {
        var br = branches.find(function (x) { return x.id === b.getAttribute("data-bdel"); });
        var counts = H.branchRecordCount(D(), br.id);
        U.openModal("<h3>শাখা মুছবেন?</h3><p>“" + esc(br.name) + "” মুছে ফেলা হবে।</p>" +
          (counts.total > 0
            ? '<p class="bad">এই শাখায় ' + fmt(counts.total) + "টি রেকর্ড আছে — ডাটা বাঁচাতে মোছা যাবে না। আগে রেকর্ডগুলো অন্য শাখায় সরান।</p>"
            : "<p>এই শাখায় কোনো রেকর্ড নেই। তবু আগে একটা ব্যাকআপ নিয়ে রাখুন।</p>") +
          '<div class="acts"><button class="btn ghost" id="bdBk" type="button">ব্যাকআপ নিন</button>' +
          '<button class="btn ghost" id="bdC" type="button">' + t("cancel") + "</button>" +
          (counts.total > 0 ? "" : '<button class="btn danger" id="bdGo" type="button">মুছুন</button>') + "</div>",
          function (m) {
            $("#bdC", m).onclick = U.closeModal;
            $("#bdBk", m).onclick = function () {
              N.saveFile("hisab-backup-" + U.today() + ".json", S.exportBackup(), "application/json")
                .then(function (r) { toast(r.ok ? "ব্যাকআপ সেভ হয়েছে: " + r.name : "ব্যাকআপ সেভ হয়নি", !r.ok); });
            };
            var go2 = $("#bdGo", m);
            if (go2) go2.onclick = function () {
              S.deleteBranch(br.id).then(function (res) {
                if (showResult(res, "শাখা মুছে ফেলা হয়েছে")) { U.closeModal(); U.rerender(); }
              });
            };
          });
      };
    });
    $all("[data-bedit]", el).forEach(function (b) {
      b.onclick = function () {
        var br = branches.find(function (x) { return x.id === b.getAttribute("data-bedit"); });
        U.openModal("<h3>শাখা এডিট</h3>" +
          '<label>নাম<input id="beN" value="' + esc(br.name) + '"></label><label>' + t("address") + '<input id="beA" value="' + esc(br.addr || "") + '"></label>' +
          '<label>' + t("mobile") + '<input id="beP" value="' + esc(br.ph || "") + '"></label>' +
          '<div class="acts"><button class="btn ghost" id="beC" type="button">' + t("cancel") + '</button><button class="btn" id="beGo" type="button">' + t("save") + "</button></div>",
          function (m) {
            $("#beC", m).onclick = U.closeModal;
            $("#beGo", m).onclick = function () {
              S.updateBranch(br.id, { name: val(m, "#beN"), addr: val(m, "#beA"), ph: val(m, "#beP") })
                .then(function (res) { if (showResult(res)) { U.closeModal(); U.rerender(); } });
            };
          });
      };
    });
    var save = $("#bSave", el);
    if (save) save.onclick = function () {
      S.addBranch({ name: val(el, "#bN"), addr: val(el, "#bA"), ph: val(el, "#bP") })
        .then(function (res) { if (showResult(res, "শাখা তৈরি হয়েছে ✔")) U.rerender(); });
    };
    var tr = $("#bTr", el);
    if (tr) tr.onclick = function () { go("transfers", {}); };
  });

  /* ================= শাখায় পাঠানো ================= */
  screen("transfers", "transfers", function (el, params) {
    if (!H.hasBranches(D())) {
      el.innerHTML = '<div class="alert info">শাখা না থাকলে পাঠানোর অপশন দেখা যাবে না। আগে শাখা বানান।</div>' +
        '<button class="btn block" id="trBranch" type="button">' + t("branches") + "</button>";
      $("#trBranch", el).onclick = function () { go("branches", {}); };
      return;
    }
    var canW = can("branch", 2);
    var sum = H.transferSummary(D());
    /* v1.0.13: পরামর্শ থেকে আসা আগাম-ভরা পাঠানো */
    var pf = params && params.prefill ? params.prefill : null;
    var canApprove = S.canApproveTransfer();
    /* v1.0.32: উৎস ডিফল্ট প্রধান শাখা; গন্তব্য উৎস ছাড়া প্রথম শাখা
     * (আগে গন্তব্যে প্রথম শাখাই বসত — উৎসও প্রধান হলে একই শাখা)। */
    var trFrom0 = pf ? pf.from : U.defaultBranch();
    var trTo0 = pf ? pf.to : ((H.branchesOf(D()).find(function (b) { return b.id !== trFrom0; }) || {}).id || "");
    el.innerHTML =
      (canW ? '<div class="card"><h3>নতুন পাঠানো</h3>' +
        (pf ? '<div class="alert info">পরামর্শ অনুযায়ী ভরা হয়েছে — পরিমাণ বদলাতে পারেন।</div>' : "") +
        '<div class="seg"><button type="button" data-trk="product" class="on">পণ্য পাঠানো</button><button type="button" data-trk="money">টাকা পাঠানো</button></div>' +
        '<div class="row"><label>' + t("date") + '<input type="date" id="trD" value="' + U.today() + '"></label>' +
        '<label>কোন শাখা থেকে<select id="trFrom">' + U.branchOptions(trFrom0, false) + "</select></label>" +
        '<label>কোন শাখায়<select id="trTo">' + U.branchOptions(trTo0, false, true) + "</select></label></div>" +
        '<div id="trMsg" class="bad small"></div>' +
        '<div id="trProduct">' + simpleItemsEditor("tr", false, pf ? [{ i: pf.product, q: pf.qty }] : []) + "</div>" +
        '<div id="trMoney" class="hide"><div class="row"><label>' + t("amount") + '<input type="number" id="trA" min="0" step="any"></label>' +
        '<label>কোন মাধ্যম থেকে<select id="trFm">' + U.mediumOptions("নগদ") + "</select></label>" +
        '<label>কোন মাধ্যমে<select id="trTm">' + U.mediumOptions("নগদ") + "</select></label></div></div>" +
        '<div class="switch-row"><div class="grow">সাথে সাথে পৌঁছেছে (না হলে পথে থাকবে)</div><label class="switch"><input type="checkbox" id="trRecv" checked><span class="tr"></span></label></div>' +
        '<label>' + t("note") + '<input id="trN"></label>' +
        '<button class="btn block" id="trSave" type="button">পাঠান</button></div>' : "") +
      ((sum.inTransit || []).length ? '<div class="alert">🚚 পথে আছে: ' + sum.inTransit.map(function (x) { var xv = H.transferValue(D(), x); return esc(x.no) + " (" + fmt(xv.itemCount) + " আইটেম, " + money(xv.total) + ")"; }).join(", ") + " — বিস্তারিত দেখতে নিচের তালিকায় চাপ দিন</div>" : "") +
      ((sum.pendingApproval || []).length ? '<div class="card"><h3>অনুমোদনের অপেক্ষায় টাকা পাঠানো</h3>' +
        sum.pendingApproval.map(function (tr) {
          return '<div class="list-item stack"><div class="grow"><div class="t1">' + esc(tr.no) + " — " + esc(H.branchName(D(), tr.fromBranch)) + " → " + esc(H.branchName(D(), tr.toBranch)) + ' <span class="badge warn">অনুমোদনের অপেক্ষায়</span></div><div class="t2">' + esc(tr.d) + " • " + money(tr.amount) + " (" + esc(tr.fromMedium) + " → " + esc(tr.toMedium) + ")" + (tr.requestedBy ? " • পাঠাতে চেয়েছেন: " + esc(tr.requestedBy) : "") + "</div></div>" +
            (canApprove ? '<div class="row-acts"><button type="button" class="btn sm" data-trapprove="' + tr.id + '">অনুমোদন দিন</button><button type="button" class="btn danger sm" data-trreject="' + tr.id + '">বাতিল করুন</button></div>' : '<div class="small muted">মালিক অনুমোদন দিলে টাকা যাবে।</div>') + "</div>";
        }).join("") + "</div>" : "") +
      '<div class="card"><h3>পাঠানোর তালিকা</h3><div id="trList">' +
      ((sum.list || []).length ? sum.list.map(function (tr) {
        var tState = H.transferState(tr);
        var stBadge = tState === "received" ? '<span class="badge ok">পৌঁছেছে</span>'
          : tState === "partial" ? '<span class="badge warn">আংশিক পৌঁছেছে</span>'
          : tr.status === "pending-approval" ? '<span class="badge warn">অনুমোদনের অপেক্ষায়</span>'
          : tr.status === "rejected" ? '<span class="badge bad">বাতিল</span>' : '<span class="badge warn">পথে</span>';
        /* v1.0.34: তালিকায় শুধু নম্বর/আইটেম সংখ্যা/মোট টাকা —
         * পুরো পণ্যের লাইন বিস্তারিত পর্দায় (চাপ দিলে খোলে)। */
        var tvv = H.transferValue(D(), tr);
        var summary = tr.kind === "money"
          ? money(tr.amount) + " (" + esc(tr.fromMedium) + " → " + esc(tr.toMedium) + ")"
          : fmt(tvv.itemCount) + " আইটেম • মোট " + fmt(tvv.totalQty) + " পিস • " + money(tvv.total);
        return '<div class="list-item stack" data-tropen="' + tr.id + '" style="cursor:pointer"><div class="grow"><div class="t1">' + esc(tr.no) + " — " + esc(H.branchName(D(), tr.fromBranch)) + " → " + esc(H.branchName(D(), tr.toBranch)) +
          " " + stBadge + '</div><div class="t2">' + esc(tr.d) + " • " + summary +
          (tr.status === "rejected" && tr.rejectedBy ? " • বাতিল করেছেন: " + esc(tr.rejectedBy) : "") +
          ' <span class="muted">বিস্তারিত ›</span></div></div>' +
          (canW && tr.kind === "product" && tState !== "received" && tr.status !== "rejected" && tr.status !== "pending-approval" && S.canBranch(tr.toBranch || H.MAIN_BRANCH) ? '<div class="row-acts"><button type="button" class="btn ghost sm" data-trrecv="' + tr.id + '">' + (tState === "partial" ? "বাকিটা পেয়েছি" : "পাওয়া গেছে") + "</button></div>" : "") + "</div>";
      }).join("") : '<p class="empty">' + t("noData") + "</p>") + "</div></div>";
    var kind = "product";
    var read = canW ? bindSimpleItems(el, "tr", false, false, "", {
      branchIdFn: function () { return val(el, "#trFrom") || trFrom0; },
      transferToFn: function () { return val(el, "#trTo") || trTo0; }
    }) : null;
    if (canW && read) {
      ["#trFrom", "#trTo"].forEach(function (sel) {
        var n = $(sel, el);
        if (n) n.addEventListener("change", function () {
          var msg = $("#trMsg", el);
          if (msg) msg.textContent = val(el, "#trFrom") === val(el, "#trTo") ? "⚠ দুটি আলাদা শাখা বাছুন — একই শাখায় পাঠানো যাবে না।" : "";
          read.refresh();
        });
      });
    }
    $all("[data-trk]", el).forEach(function (b) {
      b.onclick = function () {
        kind = b.getAttribute("data-trk");
        $all("[data-trk]", el).forEach(function (x) { x.className = x === b ? "on" : ""; });
        $("#trProduct", el).className = kind === "product" ? "" : "hide";
        $("#trMoney", el).className = kind === "money" ? "" : "hide";
      };
    });
    var save = $("#trSave", el);
    if (save) save.onclick = function () {
      var input = {
        d: val(el, "#trD"), fromBranch: val(el, "#trFrom"), toBranch: val(el, "#trTo"), kind: kind,
        status: $("#trRecv", el).checked ? "received" : "in-transit", note: val(el, "#trN")
      };
      if (kind === "product") {
        input.items = read();
        /* v1.0.32: উৎস স্টকের বেশি হলে সেভের আগেই স্পষ্ট বাধা
         * (ইঞ্জিনের saleStockGuard-ও একই বাধা দেয় — দ্বিতীয় সুরক্ষা)। */
        var trMsg = $("#trMsg", el);
        if (input.fromBranch === input.toBranch) {
          if (trMsg) trMsg.textContent = "⚠ দুটি আলাদা শাখা বাছুন — একই শাখায় পাঠানো যাবে না।";
          toast("দুটি আলাদা শাখা বাছুন", true); return;
        }
        var need = {};
        input.items.forEach(function (x) { var cn = H.canon(x.i, H.prodNames(D())); need[cn] = (need[cn] || 0) + num(x.q); });
        var over = Object.keys(need).filter(function (n) { return need[n] > H.stockOf(D(), n, input.fromBranch); });
        if (over.length) {
          var overTxt = over.map(function (n) { return n + " (আছে " + fmt(H.stockOf(D(), n, input.fromBranch)) + ", পাঠাতে চাইছেন " + fmt(need[n]) + ")"; }).join(", ");
          if (trMsg) trMsg.textContent = "⚠ উৎস শাখায় স্টক কম: " + overTxt + " — পরিমাণ কমান।";
          toast("উৎস শাখায় স্টক কম — পরিমাণ কমান", true);
          read.refresh();
          return;
        }
        if (trMsg) trMsg.textContent = "";
      }
      else { input.amount = numVal(el, "#trA"); input.fromMedium = val(el, "#trFm"); input.toMedium = val(el, "#trTm"); }
      confirmFuture(input.d).then(function (fok) {
        if (!fok) return;
        S.addTransfer(input).then(function (res) {
          if (showResult(res)) { if (res.pendingApproval) toast("অনুমোদনের অপেক্ষায় পাঠানো হয়েছে — মালিক অনুমোদন দিলে টাকা যাবে"); U.rerender(); }
        });
      });
    };
    $all("[data-tropen]", el).forEach(function (row) {
      row.onclick = function (ev) {
        if (ev.target && ev.target.closest && ev.target.closest("[data-trrecv]")) return;
        go("transferDetail", { id: row.getAttribute("data-tropen") });
      };
    });
    $all("[data-trrecv]", el).forEach(function (b) {
      b.onclick = function () {
        var tr = (D().transfers || []).find(function (x) { return x.id === b.getAttribute("data-trrecv"); });
        if (!tr) return;
        /* v1.0.16 (#15): আংশিক প্রাপ্তি — প্রতি পণ্যে কত পেয়েছি */
        var rows = (tr.items || []).map(function (x) {
          var rem = H.transferRemaining(tr, x.i), got = H.transferReceivedQty(tr, x.i);
          return '<label>' + esc(x.i) + " (পাঠানো " + fmt(x.q) + (got ? ", আগে পেয়েছি " + fmt(got) : "") + ", বাকি " + fmt(rem) + ')<input type="number" min="0" step="any" data-recv="' + esc(x.i) + '" value="' + rem + '"></label>';
        }).join("");
        U.openModal("<h3>পণ্য পাওয়া গেছে</h3>" + rows +
          '<label>' + t("date") + '<input type="date" id="trRecvD" value="' + U.today() + '"></label>' +
          '<p class="small muted">কম পেলে সংখ্যা কমিয়ে দিন — বাকিটা পথে থাকবে, পরে আবার পাওয়া যাবে। স্টক শুধু পাওয়া পরিমাণেই যোগ হবে।</p>' +
          '<div class="acts"><button class="btn" id="trRecvGo" type="button">পাওয়া গেছে</button><button class="btn ghost" id="trRecvCancel" type="button">' + t("cancel") + "</button></div>",
          function (m) {
            $("#trRecvCancel", m).onclick = U.closeModal;
            $("#trRecvGo", m).onclick = function () {
              var items = [];
              $all("[data-recv]", m).forEach(function (inp) {
                var q = num(inp.value);
                if (q > 0) items.push({ i: inp.getAttribute("data-recv"), q: q });
              });
              if (!items.length) { toast("কত পেয়েছেন লিখুন", true); return; }
              S.receiveTransfer(tr.id, val(m, "#trRecvD") || U.today(), items).then(function (res) {
                if (showResult(res, res.partial ? "আংশিক পৌঁছেছে — বাকিটা পথে আছে" : "পৌঁছেছে ✔")) { U.closeModal(); U.rerender(); }
              });
            };
          });
      };
    });
    $all("[data-trapprove]", el).forEach(function (b) {
      b.onclick = function () {
        U.confirmDlg("এই টাকা পাঠানো অনুমোদন দেবেন? অনুমোদন দিলে টাকা সরে যাবে।").then(function (ok) {
          if (!ok) return;
          S.approveTransfer(b.getAttribute("data-trapprove")).then(function (res) { if (showResult(res)) { toast("অনুমোদন হয়েছে"); U.rerender(); } });
        });
      };
    });
    $all("[data-trreject]", el).forEach(function (b) {
      b.onclick = function () {
        U.confirmDlg("এই টাকা পাঠানো বাতিল করবেন? টাকা সরবে না।").then(function (ok) {
          if (!ok) return;
          S.rejectTransfer(b.getAttribute("data-trreject")).then(function (res) { if (showResult(res)) { toast("বাতিল হয়েছে"); U.rerender(); } });
        });
      };
    });
  });


  /* ================= v1.0.34: ট্রান্সফার বিস্তারিত + রিপোর্ট ================= */
  function transferStateBadge(tr) {
    var st = H.transferState(tr);
    return st === "received" ? '<span class="badge ok">পৌঁছেছে</span>'
      : st === "partial" ? '<span class="badge warn">আংশিক পৌঁছেছে</span>'
      : tr.status === "pending-approval" ? '<span class="badge warn">অনুমোদনের অপেক্ষায়</span>'
      : tr.status === "rejected" ? '<span class="badge bad">বাতিল</span>' : '<span class="badge warn">পথে</span>';
  }
  function transferLines(tr) {
    var tvv = H.transferValue(D(), tr);
    var shop = H.shopInfo(D());
    var lines = [{ l: shop.name, r: "শাখা ট্রান্সফার রিপোর্ট", bold: true }];
    if (shop.addr) lines.push(shop.addr);
    if (shop.ph) lines.push("মোবাইল: " + shop.ph);
    lines.push({ sep: true });
    lines.push({ l: "ট্রান্সফার নং: " + tr.no, r: "তারিখ: " + tr.d });
    lines.push({ l: H.branchName(D(), tr.fromBranch) + " → " + H.branchName(D(), tr.toBranch), r: tr.kind === "money" ? "টাকা পাঠানো" : "পণ্য পাঠানো" });
    lines.push({ sep: true });
    if (tr.kind === "money") {
      lines.push({ l: "মাধ্যম: " + tr.fromMedium + " → " + tr.toMedium, r: money(tr.amount) });
    } else {
      tvv.lines.forEach(function (l, i) {
        lines.push({ l: fmt(i + 1) + ". " + l.i + "  ×" + fmt(l.q) + "  @" + money(l.rate), r: money(l.amount) });
        if (H.transferState(tr) === "partial") lines.push({ l: "   পেয়েছি " + fmt(l.received) + ", বাকি " + fmt(l.remaining), r: "" });
      });
      lines.push({ sep: true });
      lines.push({ l: "আইটেম: " + fmt(tvv.itemCount) + " • মোট পরিমাণ: " + fmt(tvv.totalQty) + " পিস", r: "" });
    }
    lines.push({ l: "সর্বমোট মূল্য", r: money(tvv.total), bold: true });
    if (tr.note) lines.push("নোট: " + tr.note);
    lines.push({ sep: true });
    lines.push({ l: "গ্রহণকারীর স্বাক্ষর", r: "পাঠালেন" });
    lines.push("______________________          ______________________");
    return lines;
  }
  function transferPaperHTML(tr) {
    var tvv = H.transferValue(D(), tr);
    var inner = kv("ট্রান্সফার নং", esc(tr.no)) + kv(t("date"), esc(tr.d)) +
      kv("কোন শাখা থেকে", esc(H.branchName(D(), tr.fromBranch))) +
      kv("কোন শাখায়", esc(H.branchName(D(), tr.toBranch))) +
      kv("অবস্থা", transferStateBadge(tr));
    if (tr.kind === "money") {
      inner += kv("মাধ্যম", esc(tr.fromMedium) + " → " + esc(tr.toMedium));
    } else {
      inner += tableHTML(
        [{ t: "সিরিয়াল", num: true }, { t: t("productsHead") }, { t: t("qty"), num: true }, { t: "ক্রয়মূল্য (গড়)", num: true }, { t: t("lineTotal"), num: true }],
        tvv.lines.map(function (l, i) {
          return '<tr><td class="num">' + fmt(i + 1) + '</td><td><span class="cell-flex">' + U.prodThumbHTML(l.i, "thumb-xs") + "<span>" + esc(l.i) + '</span></span>' +
            (H.transferState(tr) === "partial" ? '<div class="small muted">পেয়েছি ' + fmt(l.received) + ", বাকি " + fmt(l.remaining) + "</div>" : "") +
            '</td><td class="num">' + fmt(l.q) + '</td><td class="num">' + money(l.rate) + '</td><td class="num">' + money(l.amount) + "</td></tr>";
        }),
        '<tr class="total"><td></td><td>' + fmt(tvv.itemCount) + ' আইটেম</td><td class="num">' + fmt(tvv.totalQty) + '</td><td></td><td class="num">' + money(tvv.total) + "</td></tr>");
    }
    inner += '<div class="kv"><span><b>সর্বমোট মূল্য</b></span><b>' + money(tvv.total) + "</b></div>" +
      (tr.note ? kv(t("note"), esc(tr.note)) : "") +
      '<div class="sign-row"><div class="sign-box"><div class="sign-line">গ্রহণকারীর স্বাক্ষর</div></div>' +
      '<div class="sign-box"><div class="sign-line">পাঠালেন</div></div></div>';
    return U.paperWrap("শাখা ট্রান্সফার রিপোর্ট", tr.no, inner);
  }
  screen("transferDetail", "transfers", function (el, params) {
    var tr = (D().transfers || []).find(function (x) { return x.id === params.id; });
    if (!tr) { el.innerHTML = '<div class="alert bad">ট্রান্সফার পাওয়া যায়নি</div>'; return; }
    el.innerHTML = transferPaperHTML(tr) +
      '<p class="small muted noprint">মূল্য গড় ক্রয়মূল্যে হিসাব করা — স্টক মূল্যের একই মডেল।</p>' +
      '<div class="acts noprint">' +
      '<button class="btn" id="trdPdf" type="button">⬇ ' + t("pdf") + "</button>" +
      '<button class="btn ghost" id="trdPrint" type="button">🖨 ' + t("print") + "</button>" +
      (feat("pdfShare") ? '<button class="btn accent" id="trdShare" type="button">↗ ' + t("share") + "</button>" : "") +
      '<button class="btn ghost" id="trdBack" type="button">' + t("back") + "</button></div>";
    $("#trdPdf", el).onclick = function () { U.pdfDownload(tr.no + " — ট্রান্সফার রিপোর্ট", transferLines(tr), tr.no + "-transfer.pdf"); };
    $("#trdPrint", el).onclick = function () { U.printHTML(transferPaperHTML(tr), { title: tr.no + " — ট্রান্সফার রিপোর্ট", linesFn: function () { return transferLines(tr); }, filename: tr.no + "-transfer.pdf" }); };
    var sh = $("#trdShare", el);
    if (sh) sh.onclick = function () { U.pdfShare(tr.no + " — ট্রান্সফার রিপোর্ট", transferLines(tr), tr.no + "-transfer.pdf", tr.no + " — " + H.branchName(D(), tr.fromBranch) + " → " + H.branchName(D(), tr.toBranch)); };
    $("#trdBack", el).onclick = function () { U.back(); };
  });

  /* ================= মাস লক ================= */
  screen("monthLock", "monthLock", function (el) {
    var locked = H.lockedMonthSet(D());
    var months = [];
    var cur = U.today().slice(0, 7);
    for (var i = 0; i < 18; i++) { months.push(cur); cur = H.prevM(cur); }
    var canCfg = S.canWriteCfg ? S.canWriteCfg() : (isOwner() || flag("cfg"));
    el.innerHTML = '<div class="card"><h3>' + t("monthLock") + "</h3>" +
      '<p class="small muted">লক করা মাসের এন্ট্রি বদলানো বা নতুন এন্ট্রি করা যাবে না।</p>' +
      (canCfg ? "" : '<p class="small warn-t">মাস লক শুধু মালিক বদলাতে পারবেন।</p>') +
      months.map(function (m) {
        var isL = !!locked[m];
        var yc = H.isYearClosed(D(), num(m.slice(0, 4)));
        return '<div class="switch-row"><div class="grow"><b>' + esc(m) + "</b>" + (yc ? ' <span class="badge bad">বছর বন্ধ</span>' : isL ? ' <span class="badge warn">লক</span>' : "") + "</div>" +
          (canCfg && !yc ? '<button type="button" class="btn ' + (isL ? "ghost" : "") + ' sm" data-lock="' + m + '">' + (isL ? "আনলক" : "লক করুন") + "</button>" : "") + "</div>";
      }).join("") + "</div>";
    $all("[data-lock]", el).forEach(function (b) {
      b.onclick = function () {
        var m = b.getAttribute("data-lock");
        var isL = !!locked[m];
        U.confirmDlg(isL ? m + " আনলক করবেন?" : m + " লক করবেন? এই মাসের হিসাব আর বদলানো যাবে না।").then(function (ok) {
          if (!ok) return;
          (isL ? S.unlockMonth(m) : S.lockMonth(m)).then(function (res) { if (showResult(res)) U.rerender(); });
        });
      };
    });
  });

  /* ================= বছর শেষ ================= */
  screen("yearClose", "yearClose", function (el) {
    var curYear = num(U.today().slice(0, 4));
    var years = [curYear - 1, curYear - 2, curYear - 3, curYear];
    var canCfg = S.canWriteCfg ? S.canWriteCfg() : (isOwner() || flag("cfg"));
    el.innerHTML = years.map(function (y) {
      var closed = H.isYearClosed(D(), y);
      var sum = H.yearEndSummary(D(), y, { branchId: U.branchId() });
      var closing = (D().yearClosings || []).find(function (c) { return num(c.year) === y; });
      return '<div class="card"><h3>' + fmt(y) + " সাল " + (closed ? '<span class="badge bad">বন্ধ</span>' : '<span class="badge ok">খোলা</span>') + "</h3>" +
        kv("বছরের নিট লাভ/ক্ষতি", money(sum.pl.net), sum.pl.net >= 0 ? "ok" : "bad") +
        kv("বছর শেষে নিট সম্পদ", money(sum.position.netAssets)) +
        kv("সঞ্চিত লাভ/ক্ষতি", money(sum.position.result)) +
        (closing ? kv("বন্ধ করেছেন", esc(closing.by || "")) + kv("পরের বছরের শুরুর ক্যাশ", money(closing.opening.cashTotal)) + kv("শুরুর স্টক মূল্য", money(closing.opening.stockVal)) : "") +
        '<div class="acts"><button class="btn ghost sm" data-yrep="' + y + '" type="button">বছরের রিপোর্ট (PDF)</button>' +
        (canCfg && !closed && y < curYear ? '<button class="btn danger sm" data-yclose="' + y + '" type="button">বছর বন্ধ করুন</button>' : "") + "</div></div>";
    }).join("");
    $all("[data-yrep]", el).forEach(function (b) {
      b.onclick = function () {
        var y = num(b.getAttribute("data-yrep"));
        var sum = H.yearEndSummary(D(), y, { branchId: U.branchId() });
        var lines = [{ l: fmt(y) + " সালের হিসাব", r: "", bold: true }, { sep: true },
          { l: "মোট বিক্রয়", r: money(sum.pl.revN) }, { l: "গ্রস মুনাফা", r: money(sum.pl.gp) },
          { l: "নিট লাভ/ক্ষতি", r: money(sum.pl.net), bold: true }, { sep: true },
          { l: "নিট সম্পদ", r: money(sum.position.netAssets) }, { l: "সঞ্চিত লাভ/ক্ষতি", r: money(sum.position.result) }];
        (sum.monthly || []).forEach(function (m) { lines.push({ l: m.month, r: money(m.net) }); });
        U.pdfDownload("বছর " + y, lines, "year-" + y + ".pdf");
      };
    });
    $all("[data-yclose]", el).forEach(function (b) {
      b.onclick = function () {
        var y = num(b.getAttribute("data-yclose"));
        U.confirmDlg(y + " সাল বন্ধ করবেন? ওই বছরের সব মাস লক হয়ে যাবে এবং ব্যালেন্স পরের বছরে এগিয়ে যাবে।").then(function (ok) {
          if (!ok) return;
          S.closeYear(y, {}).then(function (res) { if (showResult(res, "বছর বন্ধ হয়েছে ✔")) U.rerender(); });
        });
      };
    });
  });

  /* ================= ব্যবহারকারী ও রোল ================= */
  /* v1.0.5 (#14): আগে কর্মী এন্ট্রি (বেতন পেজ), তারপর অ্যাক্সেস।
   * মালিকের অ্যাকাউন্ট এই নিয়মের বাইরে। */
  screen("users", "users", function (el) {
    if (!S.MULTI) {
      el.innerHTML = '<div class="card"><h3>' + t("users") + '</h3><p>একাধিক ব্যবহারকারী ব্যবহার করতে আগে ক্লাউড সিঙ্ক চালু করুন (ব্যাকআপ ও ক্লাউড)।</p>' +
        '<button class="btn block" id="uBackup" type="button">' + t("backup") + "</button></div>" +
        '<div class="card"><h3>এই ফোনের ব্যবহারকারী</h3>' + kv("নাম", esc((S.currentUser() || {}).name || "মালিক")) + kv("রোল", "মালিক") + "</div>";
      $("#uBackup", el).onclick = function () { go("backup", {}); };
      return;
    }
    if (!isOwner()) {
      el.innerHTML = '<div class="alert bad">ব্যবহারকারী বদলাতে মালিকের অনুমতি লাগবে।</div>' +
        '<div class="card">' + kv("আপনার নাম", esc((S.currentUser() || {}).name || "")) + kv("রোল", esc((S.currentUser() || {}).role || "")) + "</div>";
      return;
    }
    /* v1.0.14: পুরনো সদস্য ডকের লেখার তালিকা (w) একবার হালনাগাদ —
     * নতুন kind যোগ হলে স্টাফের ফোন থেকে লেখা আটকে যেত। */
    if (!U.App.wmapRefreshed && S.refreshMemberWmaps) {
      U.App.wmapRefreshed = true;
      S.refreshMemberWmaps().then(function (r) {
        if (r && r.refreshed > 0) toast(r.refreshed + " জন ব্যবহারকারীর অধিকার হালনাগাদ হয়েছে ✔");
      });
    }
    function permEditor(p, f, prefix) {
      return "<h3>অধিকার</h3>" + H.AREAS.map(function (a) {
        var lv = (p && p[a[0]]) || 0;
        return '<div class="switch-row"><div class="grow">' + esc(a[1]) + '</div><select data-perm="' + a[0] + '" style="width:auto;min-height:40px">' +
          '<option value="0"' + (lv === 0 ? " selected" : "") + '>দেখবে না</option><option value="1"' + (lv === 1 ? " selected" : "") + '>শুধু দেখবে</option><option value="2"' + (lv === 2 ? " selected" : "") + ">দেখবে + লিখবে</option></select></div>";
      }).join("") + H.FLAGS.map(function (fl) {
        var warn = fl[0] === "cfg" ? '<div class="small warn-t">⚠ cfg মানে সেটিংসের প্রায় মালিক-ক্ষমতা: ফিচার, মাস-লক, সংস্করণ-গেট ও ওয়েবসাইট সেটিংস বদলাতে পারবেন। বিশ্বস্ত ব্যক্তিকেই দিন।</div>' : "";
        return '<div class="switch-row"><div class="grow">' + esc(fl[1]) + warn + '</div><label class="switch"><input type="checkbox" data-flag="' + fl[0] + '"' + (f && f[fl[0]] ? " checked" : "") + '><span class="tr"></span></label></div>';
      }).join("");
    }
    function readPerms(box) {
      var p = {}, f = {};
      $all("[data-perm]", box).forEach(function (s) { p[s.getAttribute("data-perm")] = num(s.value); });
      $all("[data-flag]", box).forEach(function (c) { f[c.getAttribute("data-flag")] = c.checked; });
      return { p: p, f: f };
    }
    /* v1.0.12: শাখা অনুমতি — "সব শাখা" অথবা নির্দিষ্ট শাখা(গুলো)।
     * খালি তালিকা = সব শাখা (ভবিষ্যতে বানানো শাখাসহ)। */
    function branchPickerHTML(selected) {
      if (!H.hasBranches(D())) return "";
      var sel = Array.isArray(selected) ? selected : [];
      var all = sel.length === 0;
      var rows = H.branchesOf(D()).map(function (b) {
        return '<div class="switch-row"><div class="grow">🏬 ' + esc(b.name) + '</div><label class="switch"><input type="checkbox" data-brpick="' + esc(b.id) + '"' + ((all || sel.indexOf(b.id) >= 0) ? " checked" : "") + (all ? " disabled" : "") + '><span class="tr"></span></label></div>';
      }).join("");
      return "<h3>শাখা অনুমতি</h3>" +
        '<div class="switch-row"><div class="grow"><b>সব শাখা</b><div class="small muted">চালু থাকলে সব শাখায় কাজ করতে পারবেন</div></div><label class="switch"><input type="checkbox" data-brall="1"' + (all ? " checked" : "") + '><span class="tr"></span></label></div>' +
        rows +
        '<p class="small muted">নির্দিষ্ট শাখা বাছলে এই ব্যবহারকারী শুধু ওই শাখার হিসাব দেখবেন ও ওই শাখাতেই এন্ট্রি দিতে পারবেন।</p>';
    }
    function bindBranchPicker(box) {
      var allBox = box.querySelector("[data-brall]");
      if (!allBox) return;
      allBox.addEventListener("change", function () {
        $all("[data-brpick]", box).forEach(function (c) { c.checked = allBox.checked ? true : c.checked; c.disabled = allBox.checked; });
      });
    }
    function readBranchPicker(box) {
      var allBox = box.querySelector("[data-brall]");
      if (!allBox || allBox.checked) return [];
      var out = [];
      $all("[data-brpick]", box).forEach(function (c) { if (c.checked) out.push(c.getAttribute("data-brpick")); });
      return out;
    }
    function empOptions(selectedId) {
      return S.employeesWithoutAccess().map(function (e) {
        return '<option value="' + esc(e.id) + '"' + (e.id === selectedId ? " selected" : "") + ">" + esc(e.name) + (e.role ? " (" + esc(e.role) + ")" : "") + "</option>";
      }).join("");
    }
    function linkOptions() {
      return S.employeesWithoutAccess().map(function (e) {
        return '<option value="' + esc(e.id) + '">' + esc(e.name) + (e.role ? " (" + esc(e.role) + ")" : "") + "</option>";
      }).join("");
    }
    function memberRow(m) {
      var st = S.memberLinkState(m);
      var emp = m.employeeId ? S.employeeById(m.employeeId) : null;
      var linkLine = "";
      if (st === "owner") linkLine = '<div class="t2">মালিকের অ্যাকাউন্ট — কর্মী এন্ট্রি লাগে না</div>';
      else if (st === "linked") linkLine = '<div class="t2">কর্মী: ' + esc(emp.name) + "</div>";
      else if (st === "emp-inactive") linkLine = '<div class="t2"><span class="badge bad">কর্মী বন্ধ</span> ' + esc(emp.name) + " — অ্যাক্সেস বন্ধ করা উচিত</div>";
      else linkLine = '<div class="t2"><span class="badge bad">কর্মী তালিকায় নেই</span> — কর্মী এন্ট্রি ছাড়া অ্যাক্সেস দেওয়া হয়েছে</div>';
      var actions = "";
      if (st === "unlinked") {
        var opts = linkOptions();
        actions = '<div class="acts" style="flex-wrap:wrap">' +
          (opts ? '<select data-linksel="' + esc(m.uid) + '" style="width:auto;min-height:40px">' + opts + "</select>" +
            '<button type="button" class="btn ghost sm" data-linkgo="' + esc(m.uid) + '">কর্মীর সঙ্গে সংযোগ দিন</button>' : '<span class="small muted">সংযোগ দেওয়ার মতো কর্মী নেই — আগে বেতন পেজে কর্মচারী যোগ করুন, অথবা নিচের বোতামে কর্মী বানান।</span>') +
          '<button type="button" class="btn ghost sm" data-mkemp="' + esc(m.uid) + '">কর্মী হিসেবে যোগ করে সংযোগ দিন</button>' +
          (m.enabled ? '<button type="button" class="btn danger sm" data-mdisable="' + esc(m.uid) + '">অ্যাক্সেস বন্ধ করুন</button>' : "") +
          "</div>";
      } else if (st === "emp-inactive" && m.enabled) {
        actions = '<div class="acts"><button type="button" class="btn danger sm" data-mdisable="' + esc(m.uid) + '">অ্যাক্সেস বন্ধ করুন</button></div>';
      }
      var brLine = "";
      if (H.hasBranches(D()) && m.role !== "owner") {
        var mBr = Array.isArray(m.branches) ? m.branches : [];
        brLine = '<div class="t2">শাখা: ' + (mBr.length ? esc(mBr.map(function (id) { return H.branchName(D(), id); }).join(", ")) : "সব শাখা") + "</div>";
      }
      var desigLine = '<div class="t2">' + t("designation") + ": " + esc(S.designationOf ? S.designationOf(m) : H.roleLabel(D(), m.role)) + "</div>";
      if (m.role === "owner" && m.uid !== S.ME_UID) desigLine += '<div class="t2"><span class="badge warn">⚠ মালিকের সমান ক্ষমতা</span></div>';
      if (m.mustChangePw) desigLine += '<div class="t2"><span class="badge warn">প্রথম লগইনে পাসওয়ার্ড বদল বাকি</span></div>';
      return '<div class="list-item" data-member="' + esc(m.uid) + '"><div class="grow"><div class="t1">' + esc(m.name) + " — " + esc(H.roleLabel(D(), m.role)) + '</div><div class="t2">' + esc(m.email || "") + (m.code ? " • কোড " + esc(m.code) : "") + (m.discountLimit != null ? " • ছাড়ের সীমা " + fmt(m.discountLimit) + "%" : "") + "</div>" + desigLine + brLine + linkLine + actions + '</div><span class="badge ' + (m.enabled ? "ok" : "bad") + '">' + (m.enabled ? "চালু" : "বন্ধ") + "</span></div>";
    }
    function drawUsers() {
      var box = $("#uList", el);
      if (!box) return;
      var members = S.MEMBERS || [];
      box.innerHTML = members.length ? members.map(memberRow).join("") : '<p class="empty">' + t("noData") + "</p>";
      bindMemberRows();
    }
    function drawCreateBox() {
      var box = $("#uCreateBox", el);
      if (!box) return;
      var emps = D().employees || [];
      var free = S.employeesWithoutAccess();
      if (!emps.length) {
        box.innerHTML = '<div class="alert">আগে বেতন পেজে কর্মচারী যোগ করুন — কর্মী এন্ট্রি ছাড়া অ্যাক্সেস দেওয়া যাবে না।</div>' +
          '<button class="btn block" id="uGoPayroll" type="button">বেতন পেজে যান — কর্মচারী যোগ করুন</button>';
        $("#uGoPayroll", box).onclick = function () { go("payroll", {}); };
        return;
      }
      if (!free.length) {
        box.innerHTML = '<div class="alert info">সব কর্মীর আগেই অ্যাক্সেস আছে। নতুন অ্যাক্সেস দিতে আগে বেতন পেজে নতুন কর্মচারী যোগ করুন।</div>' +
          '<button class="btn block" id="uGoPayroll" type="button">বেতন পেজে যান — কর্মচারী যোগ করুন</button>';
        $("#uGoPayroll", box).onclick = function () { go("payroll", {}); };
        return;
      }
      box.innerHTML =
        '<label>কর্মচারী বাছুন (বেতন তালিকা থেকে)<select id="uEmp">' + empOptions(free[0].id) + "</select></label>" +
        '<label>নাম<input id="uN"></label><label>' + t("email") + ' (লগইন)<input id="uE" type="email"></label>' +
        '<label>' + t("password") + ' (কমপক্ষে ৮ অক্ষর; কর্মী প্রথম লগইনেই বদলাবেন)<input id="uP" type="password"></label>' +
        '<label>রোল<select id="uPreset">' + H.allRoles(D()).filter(function (r) { return r.id !== "owner"; }).map(function (r) { return '<option value="' + esc(r.id) + '">' + esc(r.name) + "</option>"; }).join("") + "</select></label>" +
        '<label>' + t("designation") + ' (প্রোফাইলে দেখাবে)<input id="uDesig" placeholder="যেমন: ম্যানেজার / বিক্রয়কর্মী"></label>' +
        '<div id="uPerms"></div>' +
        '<label>ছাড়ের সীমা (%) — খালি রাখলে সীমা নেই<input type="number" id="uDisc" min="0" max="100" step="any" placeholder="যেমন: 5"></label>' +
        '<div id="uBranches">' + branchPickerHTML([]) + "</div>" +
        '<button class="btn block" id="uCreate" type="button">ব্যবহারকারী বানান</button>' +
        '<p class="small muted">ব্যবহারকারীকে আগে স্টাফ সংযোগ কোড দিয়ে এই দোকানে যোগ হতে হবে, তারপর এই ইমেইল-পাসওয়ার্ডে লগইন করবেন।</p>';
      function drawPerms() {
        var preset = H.rolePresetOf(D(), val(el, "#uPreset")) || { p: {}, f: {} };
        $("#uPerms", el).innerHTML = permEditor(preset.p, preset.f, "u");
      }
      function fillFromEmployee() {
        var emp = S.employeeById(val(el, "#uEmp"));
        if (!emp) return;
        $("#uN", el).value = emp.name || "";
        $("#uE", el).value = emp.email || "";
        var ud = $("#uDesig", el); if (ud) ud.value = emp.role || "";
      }
      drawPerms(); fillFromEmployee();
      bindBranchPicker($("#uBranches", el));
      $("#uPreset", el).addEventListener("change", drawPerms);
      $("#uEmp", el).addEventListener("change", fillFromEmployee);
      $("#uCreate", el).onclick = function () {
        var pf = readPerms($("#uPerms", el));
        var brBox = $("#uBranches", el);
        var allBox = brBox.querySelector("[data-brall]");
        var brSel = readBranchPicker(brBox);
        if (allBox && !allBox.checked && !brSel.length) { toast("কমপক্ষে একটি শাখা বাছুন, অথবা সব শাখা চালু করুন", true); return; }
        var doCreate = function (confirmWeak) {
          S.createStaffUser({
            employeeId: val(el, "#uEmp"),
            name: val(el, "#uN"), email: val(el, "#uE"), pw: val(el, "#uP"), confirmWeak: !!confirmWeak,
            role: val(el, "#uPreset") || "staff", p: pf.p, f: pf.f, branches: brSel, designation: val(el, "#uDesig"),
            discountLimit: val(el, "#uDisc") === "" ? null : numVal(el, "#uDisc")
          }).then(function (res) {
            if (res.ok) {
              toast("ব্যবহারকারী তৈরি হয়েছে ✔ প্রথম লগইনে পাসওয়ার্ড বদলাতে হবে।");
              var pw = $("#uP", el); if (pw) pw.value = "";
              drawUsers(); drawCreateBox();
            } else if (res.needsConfirm) {
              U.confirmDlg(res.error + "\nতবুও এই পাসওয়ার্ড দেবেন?").then(function (ok2) { if (ok2) doCreate(true); });
            } else toast(res.error || t("failed"), true);
          });
        };
        if (pf.f && pf.f.cfg) {
          U.confirmDlg("⚠ এই ব্যবহারকারীকে cfg (সেটিংসের প্রায় মালিক-ক্ষমতা) দেওয়া হচ্ছে। তিনি ফিচার, মাস-লক ও সংস্করণ-গেট বদলাতে পারবেন। নিশ্চিত?").then(function (ok3) { if (ok3) doCreate(false); });
        } else doCreate(false);
      };
    }
    function openMember(m) {
      var isOwnerMember = m.role === "owner";
      var isSelf = m.uid === S.ME_UID;
      var st = S.memberLinkState(m);
      var emp = m.employeeId ? S.employeeById(m.employeeId) : null;
      var linkHtml = "";
      if (isOwnerMember) linkHtml = '<p class="small muted">মালিকের অ্যাকাউন্ট — কর্মী এন্ট্রি লাগে না। মালিকের অধিকার বদলানো যায় না।</p>';
      else if (st === "linked") linkHtml = kv("কর্মী", esc(emp.name));
      else if (st === "emp-inactive") linkHtml = '<div class="alert">কর্মী বন্ধ আছেন (' + esc(emp.name) + ") — এই অ্যাক্সেস বন্ধ করা উচিত।</div>";
      else linkHtml = '<div class="alert">কর্মী তালিকায় নেই — এই ব্যবহারকারীর কর্মী এন্ট্রি নেই। তালিকা থেকে কর্মীর সঙ্গে সংযোগ দিন, কর্মী হিসেবে যোগ করুন, অথবা অ্যাক্সেস বন্ধ করুন।</div>';
      U.openModal("<h3>" + esc(m.name) + "</h3>" + kv(t("email"), esc(m.email || "")) + kv("রোল", esc(H.roleLabel(D(), m.role))) + linkHtml +
        '<label>নাম<input id="mName" value="' + esc(m.name || "") + '"></label>' +
        '<label>' + t("designation") + ' (প্রোফাইলে দেখাবে; খালি রাখলে রোলের নাম)<input id="mDesig" value="' + esc(m.designation || "") + '" placeholder="যেমন: ম্যানেজার / বিক্রয়কর্মী / হিসাবরক্ষক"></label>' +
        (isOwnerMember ? "" : '<label>রোল বাছুন (বাছলেই সেই রোলের অধিকার বসবে; পরে নিচে নিজের মতো বদলানো যাবে)<select id="mRole">' +
          H.allRoles(D()).filter(function (r) { return r.id !== "owner"; }).map(function (r) {
            return '<option value="' + esc(r.id) + '"' + (m.role === r.id ? " selected" : "") + ">" + esc(r.name) + "</option>";
          }).join("") + '</select></label><div id="mPerms">' + permEditor(m.p || {}, m.f || {}, "m") + "</div>" +
          '<label>ছাড়ের সীমা (%) — খালি রাখলে সীমা নেই<input type="number" id="mDisc" min="0" max="100" step="any" value="' + esc(m.discountLimit != null ? m.discountLimit : "") + '"></label>' +
          '<div id="mBranches">' + branchPickerHTML(m.branches || []) + "</div>") +
        (isOwnerMember && !isSelf ? '<div class="alert">⚠ এই ব্যক্তি মালিকের সমান ক্ষমতা পেয়েছেন — ব্যবহারকারী বানানো/বন্ধ করা, সব সেটিংস ও সব হিসাব বদলাতে পারেন।</div>' : "") +
        '<div class="acts">' +
        '<button class="btn" id="mSave" type="button">' + (isOwnerMember ? t("save") : "অধিকার সংরক্ষণ") + "</button>" +
        (!isOwnerMember && m.mustChangePw ? '<button class="btn ghost" id="mMustPwOff" type="button">পাসওয়ার্ড বদলের নির্দেশ তুলে নিন</button>' : "") +
        (!isOwnerMember && !m.mustChangePw ? '<button class="btn ghost" id="mMustPw" type="button">পরের লগইনে পাসওয়ার্ড বদলাতে বলুন</button>' : "") +
        (isSelf ? '<span class="small muted">নিজের অ্যাক্সেস বন্ধ করা যাবে না।</span>' : '<button class="btn ' + (m.enabled ? "danger" : "") + '" id="mToggle" type="button">' + (m.enabled ? "বন্ধ করুন" : "চালু করুন") + "</button>") +
        '<button class="btn ghost" id="mClose" type="button">' + t("close") + "</button></div>",
        function (mm) {
          $("#mClose", mm).onclick = U.closeModal;
          var mBr = $("#mBranches", mm); if (mBr) bindBranchPicker(mBr);
          var mRole = $("#mRole", mm);
          if (mRole) mRole.addEventListener("change", function () {
            var preset = H.rolePresetOf(D(), mRole.value) || { p: {}, f: {} };
            $("#mPerms", mm).innerHTML = permEditor(preset.p, preset.f, "m");
          });
          var mpwOff = $("#mMustPwOff", mm);
          if (mpwOff) mpwOff.onclick = function () {
            U.confirmDlg(m.name + " আর পাসওয়ার্ড বদলাতে বাধ্য থাকবেন না — আগের পাসওয়ার্ডেই ঢুকতে পারবেন। চলবে?").then(function (ok) {
              if (!ok) return;
              S.setMustChangePw(m.uid, false).then(function (r) {
                if (r.ok) { toast("নির্দেশ তুলে নেওয়া হয়েছে ✔"); U.closeModal(); drawUsers(); }
                else toast(r.error || t("failed"), true);
              });
            });
          };
          var mpw = $("#mMustPw", mm);
          if (mpw) mpw.onclick = function () {
            U.confirmDlg(m.name + " পরের লগইনে পাসওয়ার্ড বদলাতে বাধ্য থাকবেন। চলবে?").then(function (ok) {
              if (!ok) return;
              S.setMustChangePw(m.uid, true).then(function (r) {
                if (r.ok) { toast("নির্দেশ দেওয়া হয়েছে ✔"); U.closeModal(); drawUsers(); }
                else toast(r.error || t("failed"), true);
              });
            });
          };
          $("#mSave", mm).onclick = function () {
            var patch = { name: val(mm, "#mName"), designation: val(mm, "#mDesig") };
            if (!isOwnerMember) {
              var pf = readPerms(mm); patch.p = pf.p; patch.f = pf.f; patch.role = val(mm, "#mRole") || m.role;
              patch.discountLimit = val(mm, "#mDisc") === "" ? "" : numVal(mm, "#mDisc");
              var mBr2 = $("#mBranches", mm);
              if (mBr2) {
                var allBox2 = mBr2.querySelector("[data-brall]");
                var brSel2 = readBranchPicker(mBr2);
                if (allBox2 && !allBox2.checked && !brSel2.length) { toast("কমপক্ষে একটি শাখা বাছুন, অথবা সব শাখা চালু করুন", true); return; }
                patch.branches = brSel2;
              }
            }
            var doSave = function () {
              S.updateMember(m.uid, patch).then(function (res) {
                if (res.ok) { U.closeModal(); toast(t("saved")); drawUsers(); } else toast(res.error || t("failed"), true);
              });
            };
            if (patch.f && patch.f.cfg && !(m.f && m.f.cfg)) {
              U.confirmDlg("⚠ এই ব্যবহারকারীকে cfg (সেটিংসের প্রায় মালিক-ক্ষমতা) দেওয়া হচ্ছে। তিনি ফিচার, মাস-লক ও সংস্করণ-গেট বদলাতে পারবেন। নিশ্চিত?").then(function (ok) { if (ok) doSave(); });
            } else doSave();
          };
          var tg = $("#mToggle", mm);
          if (tg) tg.onclick = function () {
            var doToggle = function () {
              S.setMemberEnabled(m.uid, !m.enabled).then(function (res) {
                if (res.ok) { U.closeModal(); toast(t("saved")); drawUsers(); } else toast(res.error || t("failed"), true);
              });
            };
            if (isOwnerMember && m.enabled) {
              U.confirmDlg("এই মালিক অ্যাকাউন্ট বন্ধ করলে এই ইমেইল দিয়ে আর লগইন করা যাবে না। চলবে?").then(function (ok) { if (ok) doToggle(); });
            } else doToggle();
          };
        });
    }
    function bindMemberRows() {
      $all("[data-member]", el).forEach(function (n) {
        n.onclick = function (ev) {
          if (ev.target && ev.target.closest && (ev.target.closest("button") || ev.target.closest("select"))) return;
          var m = (S.MEMBERS || []).find(function (x) { return x.uid === n.getAttribute("data-member"); });
          if (m) openMember(m);
        };
      });
      $all("[data-linkgo]", el).forEach(function (b) {
        b.onclick = function () {
          var uid = b.getAttribute("data-linkgo");
          var sel = el.querySelector('[data-linksel="' + uid + '"]');
          if (!sel || !sel.value) { toast("কর্মচারী বাছুন", true); return; }
          S.linkMemberToEmployee(uid, sel.value).then(function (res) {
            if (res.ok) { toast("সংযোগ দেওয়া হয়েছে ✔"); drawUsers(); drawCreateBox(); } else toast(res.error || t("failed"), true);
          });
        };
      });
      $all("[data-mkemp]", el).forEach(function (b) {
        b.onclick = function () {
          var uid = b.getAttribute("data-mkemp");
          var m = (S.MEMBERS || []).find(function (x) { return x.uid === uid; });
          if (!m) return;
          U.confirmDlg(m.name + "-কে কর্মচারী হিসেবে যোগ করে এই অ্যাক্সেসের সঙ্গে সংযোগ দেওয়া হবে। চলবে?").then(function (ok) {
            if (!ok) return;
            S.createEmployeeForMember(uid, {}).then(function (res) {
              if (res.ok) { toast("কর্মী যোগ + সংযোগ হয়েছে ✔"); drawUsers(); drawCreateBox(); } else toast(res.error || t("failed"), true);
            });
          });
        };
      });
      $all("[data-mdisable]", el).forEach(function (b) {
        b.onclick = function () {
          var uid = b.getAttribute("data-mdisable");
          var m = (S.MEMBERS || []).find(function (x) { return x.uid === uid; });
          U.confirmDlg((m ? m.name : "এই ব্যবহারকারীর") + " অ্যাক্সেস বন্ধ করবেন? ডাটা ও ইতিহাস থাকবে, শুধু লগইন বন্ধ হবে।").then(function (ok) {
            if (!ok) return;
            S.setMemberEnabled(uid, false).then(function (res) {
              if (res.ok) { toast("অ্যাক্সেস বন্ধ হয়েছে"); drawUsers(); } else toast(res.error || t("failed"), true);
            });
          });
        };
      });
    }
    function drawRoles() {
      var box = $("#uRoles", el);
      if (!box) return;
      var all = H.allRoles(D());
      box.innerHTML = tableHTML([{ t: "রোলের নাম" }, { t: "ধরন" }, { t: "ব্যবহারকারী", num: true }, { t: "" }],
        all.map(function (r) {
          var used = (S.MEMBERS || []).filter(function (m) { return m.role === r.id; }).length;
          return "<tr><td><b>" + esc(r.name) + '</b></td><td>' + (r.custom ? "নিজের তৈরি" : "প্রস্তুত") + '</td><td class="num">' + fmt(used) + "</td><td>" +
            (r.custom ? '<button type="button" class="btn ghost sm" data-role-edit="' + esc(r.id) + '">✎ বদলান</button><button type="button" class="btn ghost sm" data-role-del="' + esc(r.id) + '">🗑 মুছুন</button>' : "") + "</td></tr>";
        })) +
        '<button type="button" class="btn ghost sm" id="uRoleAdd">＋ নতুন রোল তৈরি</button>' +
        '<p class="small muted">রোল বাছলেই সেই রোলের অধিকার বসে; পরে প্রতিটা ব্যবহারকারীর জন্য আলাদা করে বদলানো যায়। যেই রোলে ব্যবহারকারী আছে, সেই রোল মোছা যাবে না।</p>';
      $all("[data-role-edit]", box).forEach(function (b) { b.onclick = function () { openRoleEditor(b.getAttribute("data-role-edit")); }; });
      $all("[data-role-del]", box).forEach(function (b) {
        b.onclick = function () {
          var rid = b.getAttribute("data-role-del");
          U.confirmDlg('"' + H.roleLabel(D(), rid) + '" রোল মুছে ফেলবেন?').then(function (ok) {
            if (!ok) return;
            S.deleteCustomRole(rid).then(function (res) {
              if (res.ok) { toast("রোল মোছা হয়েছে"); drawRoles(); drawCreateBox(); }
              else toast((res.errors || []).map(function (x) { return x.msg; }).join(" ") || t("failed"), true);
            });
          });
        };
      });
      $("#uRoleAdd", box).onclick = function () { openRoleEditor(null); };
    }
    function openRoleEditor(roleId) {
      var cur = roleId ? H.customRoles(D()).find(function (r) { return r.id === roleId; }) : null;
      var base = cur || { label: "", p: {}, f: {} };
      U.openModal("<h3>" + (cur ? "রোল বদলান" : "নতুন রোল") + "</h3>" +
        '<label>রোলের নাম<input id="rName" value="' + esc(base.label || base.name || "") + '" placeholder="যেমন: ডেলিভারি ম্যানেজার"></label>' +
        permEditor(base.p || {}, base.f || {}, "r") +
        '<div class="acts"><button class="btn ghost" id="rC" type="button">' + t("cancel") + '</button><button class="btn" id="rGo" type="button">' + t("save") + "</button></div>",
        function (mm) {
          $("#rC", mm).onclick = U.closeModal;
          $("#rGo", mm).onclick = function () {
            var name = val(mm, "#rName").trim();
            if (!name) { toast("রোলের নাম দিন", true); return; }
            var pf = readPerms(mm);
            var doRole = function () { return S.saveCustomRole({ id: cur ? cur.id : undefined, name: name, p: pf.p, f: pf.f }); };
            (pf.f && pf.f.cfg && !(base.f && base.f.cfg)
              ? U.confirmDlg("⚠ এই রোলে cfg (সেটিংসের প্রায় মালিক-ক্ষমতা) আছে — এই রোলের সবাই ফিচার, মাস-লক ও সংস্করণ-গেট বদলাতে পারবেন। নিশ্চিত?")
              : Promise.resolve(true)).then(function (ok) {
              if (!ok) return;
              doRole().then(function (res) {
              if (res.ok) { U.closeModal(); toast("রোল সংরক্ষিত হয়েছে ✔"); drawRoles(); drawCreateBox(); }
              else toast((res.errors || []).map(function (x) { return x.msg; }).join(" ") || t("failed"), true);
              });
            });
          };
        });
    }
    el.innerHTML =
      '<div class="card"><h3>নতুন ব্যবহারকারী</h3><div id="uCreateBox"></div></div>' +
      '<div class="card"><h3>ব্যবহারকারীরা</h3><div id="uList"></div></div>' +
      '<div class="card"><h3>রোলসমূহ</h3><div id="uRoles"></div></div>';
    drawCreateBox(); drawUsers(); drawRoles();
    /* v1.0.5 (#12): পেজে ঢুকলে ক্লাউড থেকে তাজা তালিকা; সদস্য বদলালে
     * শুধু তালিকা আবার আঁকা হয় (ফর্মের লেখা মুছে যায় না)। */
    S.refreshMembers().then(function () { if (document.body.contains(el)) { drawUsers(); drawCreateBox(); } });
    S.onChange(function (d, ev) {
      if (ev !== "members" || !document.body.contains(el)) return;
      drawUsers();
    });
  });
  /* ================= খাতা এন্ট্রি (দিলাম/পেলাম) ================= */
  function compressPhoto(dataUrl) {
    return new Promise(function (resolve) {
      try {
        var img = new Image();
        img.onload = function () {
          try {
            var max = 900, w = img.width, h = img.height;
            var sc = Math.min(1, max / Math.max(w, h));
            var c = document.createElement("canvas");
            c.width = Math.round(w * sc); c.height = Math.round(h * sc);
            c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
            var out = c.toDataURL("image/jpeg", 0.8);
            if (out.length > 700000) out = c.toDataURL("image/jpeg", 0.55);
            resolve(out.length > 900000 ? "" : out);
          } catch (e) { resolve(""); }
        };
        img.onerror = function () { resolve(""); };
        img.src = dataUrl;
      } catch (e) { resolve(""); }
    });
  }
  screen("khataForm", "khataEntry", function (el, params) {
    params = params || {};
    var editing = params.editId ? (D().khata || []).find(function (x) { return x.id === params.editId; }) : null;
    var kind = editing ? editing.k : (params.k === "p" ? "p" : "s");
    var dir = editing ? editing.dir : "give";
    var photo = editing ? (editing.photo || "") : "";
    var cur = editing ? { who: editing.who, ph: editing.ph || "", ad: "" } : { who: params.name || "", ph: params.ph || "", ad: "" };
    function dirLabels() {
      return kind === "s"
        ? [["give", t("giveSell")], ["receive", t("gotIt")]]
        : [["receive", t("gotIt")], ["give", "দিলাম"]];
    }
    function balanceOf(name) {
      if (!name) return null;
      var led = H.partyLedger(D(), kind, name, "", "", U.branchId());
      return led ? led.balance : 0;
    }
    function drawBalance() {
      var name = val(el, "#khWho").trim();
      var box = $("#khBal", el);
      if (!box) return;
      if (!name) { box.innerHTML = ""; return; }
      var bal = balanceOf(name);
      var lbl = kind === "s" ? (bal >= 0 ? t("totalPabo") : "অগ্রিম জমা") : (bal >= 0 ? t("totalDebo") : "অগ্রিম জমা");
      box.innerHTML = '<div class="kv"><span>' + esc(name) + " — " + lbl + '</span><b>' + money(Math.abs(bal)) + "</b></div>" +
        '<button type="button" class="btn ghost sm" id="khLedgerBtn">' + t("ledger") + " দেখুন</button>";
      $("#khLedgerBtn", box).onclick = function () { go("ledger", { kind: kind, name: name }); };
    }
    function drawDir() {
      $("#khDir", el).innerHTML = dirLabels().map(function (d) {
        return '<button type="button" data-dir="' + d[0] + '" class="' + (dir === d[0] ? "on" : "") + '">' + esc(d[1]) + "</button>";
      }).join("");
      $all("[data-dir]", el).forEach(function (b) { b.onclick = function () { dir = b.getAttribute("data-dir"); drawDir(); }; });
      var cash = H.khataCashMoves(kind, dir);
      $("#khMedWrap", el).style.display = cash ? "" : "none";
    }
    function drawPhoto() {
      $("#khPhotoBox", el).innerHTML = photo
        ? '<img class="thumb" style="width:110px;height:110px" src="' + esc(photo) + '" alt=""> <button type="button" class="btn ghost sm" id="khPhotoRm">ছবি সরান</button>'
        : '<span class="small muted">ছবি নেই</span>';
      var rm = $("#khPhotoRm", el);
      if (rm) rm.onclick = function () { photo = ""; drawPhoto(); };
    }
    el.innerHTML =
      '<div class="card"><div class="seg">' +
      '<button type="button" data-kk="s" class="' + (kind === "s" ? "on" : "") + '">ক্রেতা</button>' +
      '<button type="button" data-kk="p" class="' + (kind === "p" ? "on" : "") + '">সরবরাহকারী</button></div>' +
      U.partyPickerHTML("kh", cur) +
      '<div id="khBal"></div>' +
      '<div class="seg khata-dir" id="khDir"></div>' +
      '<label>' + t("amount") + '<input id="khA" type="number" min="0" step="any" inputmode="decimal" value="' + (editing ? esc(editing.a) : "") + '"></label>' +
      '<div id="khMedWrap"><label>' + t("medium") + '<select id="khM">' + U.mediumOptions(editing ? editing.m : "নগদ") + "</select></label></div>" +
      '<label>' + t("note") + '<input id="khN" value="' + esc(editing ? editing.n || "" : "") + '" placeholder="যেমন: বাকি মাল / নগদ পেলাম"></label>' +
      '<div class="row"><label>' + t("date") + '<input id="khD" type="date" value="' + esc(editing ? editing.d : U.today()) + '"></label>' +
      /* v1.0.26: খাতা এন্ট্রি কোন শাখার তা এখানেই বাছা হয় */
      U.branchFieldHTML("khBr", editing ? H.branchOf(editing) : U.writeBranch()) + "</div>" +
      '<div class="acts"><button type="button" class="btn ghost sm" id="khImg">🖼 ছবি বাছুন</button><button type="button" class="btn ghost sm" id="khCam">📷 ছবি তুলুন</button></div>' +
      '<div id="khPhotoBox"></div>' +
      '<div class="switch-row"><div class="grow">সংরক্ষণের পর WhatsApp মেসেজ পাঠান</div><label class="switch"><input type="checkbox" id="khMsg" checked><span class="tr"></span></label></div>' +
      '<button class="btn block accent" id="khSave" type="button">✔ ' + t("confirm") + "</button>" +
      (editing ? '<button class="btn block danger" id="khDel" type="button">🗑 এন্ট্রি মুছুন</button>' : "") +
      "</div>";
    U.bindPartyPicker(el, "kh", kind);
    if (editing) { var whoInp = $("#khWho", el); whoInp.readOnly = true; }
    $("#khWho", el).addEventListener("input", drawBalance);
    $("#khWho", el).addEventListener("change", drawBalance);
    $all("[data-kk]", el).forEach(function (b) {
      b.onclick = function () { if (!editing) go("khataForm", { k: b.getAttribute("data-kk"), name: val(el, "#khWho") }, true); };
    });
    drawDir(); drawPhoto(); drawBalance();
    function pick(cam) {
      if (N.pickImage2) {
        N.pickImage2(cam).then(function (r) {
          if (r && r.ok) { photo = r.dataUrl; drawPhoto(); }
          else if (r && r.error) toast(r.error, true);
        });
        return;
      }
      N.pickImage(cam).then(function (dataUrl) {
        if (!dataUrl) return;
        compressPhoto(dataUrl).then(function (small) {
          if (!small) { toast("ছবি যোগ হয়নি — ছোট ছবি দিন", true); return; }
          photo = small; drawPhoto();
        });
      });
    }
    $("#khImg", el).onclick = function () { pick(false); };
    $("#khCam", el).onclick = function () { pick(true); };
    var del = $("#khDel", el);
    if (del) del.onclick = function () {
      U.confirmDlg(t("confirmDelete")).then(function (ok) {
        if (!ok) return;
        S.deleteKhataEntry(editing.id).then(function (res) {
          if (showResult(res, "মুছে ফেলা হয়েছে")) go("ledger", { kind: kind, name: editing.who }, true);
        });
      });
    };
    $("#khSave", el).onclick = function () {
      var input = {
        k: kind, who: val(el, "#khWho").trim(), ph: val(el, "#khPh").trim(), dir: dir,
        a: numVal(el, "#khA"), d: val(el, "#khD") || U.today(), n: val(el, "#khN").trim(),
        m: val(el, "#khM"), photo: photo, branchId: U.branchVal(el, "#khBr", editing ? H.branchOf(editing) : U.writeBranch())
      };
      var sendMsg = $("#khMsg", el).checked;
      confirmFuture(input.d).then(function (fok) {
        if (!fok) return;
        var p = editing ? S.editKhataEntry(editing.id, input) : S.addKhataEntry(input);
        p.then(function (res) {
          if (!showResult(res)) return;
          var entry = res.entry;
          if (sendMsg && entry.ph) {
            root.open(H.whatsappLink(entry.ph, H.khataMessage(D(), entry, res.balance)), "_blank");
          }
          go("ledger", { kind: kind, name: entry.who }, true);
        });
      });
    };
  });

  /* ================= ব্যবসার নোট ================= */
  screen("notes", "bizNotes", function (el) {
    var canW = can("ledger", 2);
    function draw() {
      var list = (D().notes || []).slice().sort(function (a, b) {
        return String(b.d).localeCompare(String(a.d)) || String(b.ts || "").localeCompare(String(a.ts || ""));
      });
      $("#ntList", el).innerHTML = list.length ? list.map(function (n) {
        return '<div class="list-item stack"><div class="grow"><div class="t1">' + esc(n.title || "নোট") + '</div><div class="t2">' + esc(n.d) + "</div><div>" + esc(n.text || "") + "</div></div>" +
          (canW ? '<div class="row-acts"><button type="button" class="btn ghost sm" data-nedit="' + n.id + '">' + t("edit") + "</button>" + delBtn("notes", n.id) + "</div>" : "") + "</div>";
      }).join("") : '<p class="empty">কোনো নোট নেই।</p>';
      bindDeletes(el, draw);
      $all("[data-nedit]", el).forEach(function (b) {
        b.onclick = function () {
          var n = (D().notes || []).find(function (x) { return x.id === b.getAttribute("data-nedit"); });
          if (n) noteModal(n);
        };
      });
    }
    function noteModal(n) {
      U.openModal("<h3>" + t("bizNotes") + "</h3>" +
        '<label>শিরোনাম<input id="ntT" value="' + esc(n ? n.title || "" : "") + '"></label>' +
        '<label>নোট<textarea id="ntX" rows="4">' + esc(n ? n.text || "" : "") + "</textarea></label>" +
        '<label>' + t("date") + '<input id="ntD" type="date" value="' + esc(n ? n.d : U.today()) + '"></label>' +
        /* v1.0.26: নোট কোন শাখার তা এখানেই বাছা হয় */
        U.branchFieldHTML("ntBr", n ? H.branchOf(n) : U.writeBranch()) +
        '<div class="acts"><button class="btn ghost" id="ntC" type="button">' + t("cancel") + '</button><button class="btn" id="ntGo" type="button">' + t("save") + "</button></div>",
        function (m) {
          $("#ntC", m).onclick = U.closeModal;
          $("#ntGo", m).onclick = function () {
            S.saveNote({ id: n ? n.id : "", title: val(m, "#ntT"), text: val(m, "#ntX"), d: val(m, "#ntD"), branchId: U.branchVal(m, "#ntBr", n ? H.branchOf(n) : U.writeBranch()) }).then(function (res) {
              if (showResult(res)) { U.closeModal(); draw(); }
            });
          };
        });
    }
    el.innerHTML = '<div class="card"><h3>' + t("bizNotes") + "</h3>" +
      (canW ? '<button class="btn block" id="ntAdd" type="button">＋ নতুন নোট</button>' : "") +
      '<div id="ntList"></div></div>';
    var add = $("#ntAdd", el);
    if (add) add.onclick = function () { noteModal(null); };
    draw();
  });

  /* ================= গ্রুপ তাগাদা ================= */
  screen("groupTagada", "groupTagada", function (el) {
    var rows = H.partySummary(D(), null, U.branchId()).filter(function (r) { return Math.abs(r.due) > H.EPS.due; });
    var selected = {};
    rows.forEach(function (r, i) { if (r.ph) selected[i] = true; });
    var queue = [], qi = 0;
    function msgFor(r) { return H.dueMessage(D(), { k: r.k, n: r.n, ph: r.ph, due: r.due }, { branchId: typeof U.branchId() === "string" ? U.branchId() : null }); }
    function drawList() {
      $("#gtBody", el).innerHTML =
        '<div class="card"><h3>' + t("groupTagada") + "</h3>" +
        '<p class="small muted">যাদের তাগাদা দেবেন তাদের বাছুন। মেসেজ এক এক করে পাঠাতে হবে — আপনি নিজে প্রতিটা পাঠাবেন।</p>' +
        (rows.length ? rows.map(function (r, i) {
          return '<div class="list-item"><label class="grow" style="display:flex;gap:8px;align-items:center">' +
            '<input type="checkbox" data-gt="' + i + '"' + (selected[i] ? " checked" : "") + (r.ph ? "" : " disabled") + ' style="width:22px;height:22px">' +
            '<span><span class="t1">' + esc(r.n) + '</span><br><span class="t2">' + (r.k === "s" ? "ক্রেতা" : "সরবরাহকারী") + " • " + esc(r.ph || "নম্বর নেই") + "</span></span></label>" +
            '<div class="amt">' + money(Math.abs(r.due)) + "</div></div>";
        }).join("") : '<p class="empty">কোনো বকেয়া নেই ✔</p>') +
        (rows.length ? '<button class="btn block accent" id="gtStart" type="button">পাঠানো শুরু করুন</button>' : "") + "</div>";
      $all("[data-gt]", el).forEach(function (c) {
        c.onchange = function () { selected[num(c.getAttribute("data-gt"))] = c.checked; };
      });
      var st = $("#gtStart", el);
      if (st) st.onclick = function () {
        queue = rows.filter(function (r, i) { return selected[i] && r.ph; });
        qi = 0;
        if (!queue.length) { toast("নম্বরসহ কাউকে বাছুন", true); return; }
        drawQueue();
      };
    }
    function drawQueue() {
      if (qi >= queue.length) {
        $("#gtBody", el).innerHTML = '<div class="card"><h3>✔ শেষ</h3><p>' + fmt(queue.length) + ' জনের তাগাদা শেষ হয়েছে।</p>' +
          '<button class="btn block" id="gtAgain" type="button">আবার তালিকা দেখুন</button></div>';
        $("#gtAgain", el).onclick = drawList;
        return;
      }
      var r = queue[qi];
      $("#gtBody", el).innerHTML = '<div class="card"><h3>' + fmt(qi + 1) + " / " + fmt(queue.length) + " — " + esc(r.n) + "</h3>" +
        kv(r.k === "s" ? t("totalPabo") : t("totalDebo"), money(Math.abs(r.due))) +
        kv(t("mobile"), esc(r.ph)) +
        '<div class="paper"><p style="white-space:pre-line">' + esc(msgFor(r)) + "</p></div>" +
        '<div class="acts">' +
        (feat("whatsappDue") ? '<button class="btn" id="gtWa" type="button">WhatsApp পাঠান</button>' : "") +
        (feat("sms") ? '<button class="btn ghost" id="gtSms" type="button">SMS পাঠান</button>' : "") +
        "</div>" +
        '<div class="acts"><button class="btn ghost" id="gtSkip" type="button">বাদ দিন</button>' +
        '<button class="btn accent" id="gtNext" type="button">পাঠানো হয়েছে — পরেরজন</button></div>' +
        '<button class="btn ghost sm" id="gtStop" type="button">থামুন</button></div>';
      var wa = $("#gtWa", el);
      if (wa) wa.onclick = function () { root.open(H.whatsappLink(r.ph, msgFor(r)), "_blank"); };
      var sms = $("#gtSms", el);
      if (sms) sms.onclick = function () { root.location.href = "sms:" + H.phoneIntl(r.ph) + "?body=" + encodeURIComponent(msgFor(r)); };
      $("#gtNext", el).onclick = function () { qi++; drawQueue(); };
      $("#gtSkip", el).onclick = function () { qi++; drawQueue(); };
      $("#gtStop", el).onclick = drawList;
    }
    el.innerHTML = '<div id="gtBody"></div>';
    drawList();
  });

  /* ================= পেমেন্ট QR ================= */
  screen("payQR", "payQR", function (el) {
    var shop = H.shopInfo(D());
    var cfg = (U.settings().payQR || {});
    var which = cfg.bkash ? "bkash" : (cfg.nagad ? "nagad" : "bkash");
    function numberOf(w) { return String((w === "bkash" ? cfg.bkash : cfg.nagad) || "").replace(/\D/g, ""); }
    function draw() {
      var numStr = numberOf(which);
      var lbl = which === "bkash" ? "bKash" : "Nagad";
      $("#qrBox", el).innerHTML = numStr
        ? '<div class="qr-wrap"><canvas id="qrCanvas" width="290" height="290"></canvas></div>' +
          '<p class="qr-num">' + esc(lbl) + ": " + esc(numStr) + "</p>" +
          '<p class="small muted">ক্রেতা স্ক্যান করলে নম্বরটি পাবেন। ' + esc(shop.name) + "</p>" +
          '<div class="acts"><button class="btn ghost" id="qrShare" type="button">নম্বর শেয়ার করুন</button></div>'
        : '<p class="empty">' + esc(lbl) + " নম্বর বসানো নেই — নিচে নম্বর লিখে সংরক্ষণ করুন।</p>";
      if (numStr) {
        var ok = root.QR && root.QR.draw($("#qrCanvas", el), numStr, { scale: 7, border: 4 });
        if (!ok) $("#qrBox", el).innerHTML = '<p class="empty">QR তৈরি হয়নি।</p>';
        var sh = $("#qrShare", el);
        if (sh) sh.onclick = function () { N.shareText(shop.name + " — " + lbl, lbl + " নম্বর: " + numStr + "\n" + shop.name); };
      }
    }
    el.innerHTML = '<div class="card"><h3>' + t("payQR") + "</h3>" +
      '<div class="seg"><button type="button" data-qr="bkash" class="' + (which === "bkash" ? "on" : "") + '">bKash</button>' +
      '<button type="button" data-qr="nagad" class="' + (which === "nagad" ? "on" : "") + '">Nagad</button></div>' +
      '<div id="qrBox"></div></div>' +
      (isOwner() ? '<div class="card"><h3>নম্বর বসান</h3>' +
        '<label>bKash নম্বর<input id="qrBk" type="tel" inputmode="tel" value="' + esc(cfg.bkash || "") + '" placeholder="01XXXXXXXXX"></label>' +
        '<label>Nagad নম্বর<input id="qrNg" type="tel" inputmode="tel" value="' + esc(cfg.nagad || "") + '" placeholder="01XXXXXXXXX"></label>' +
        '<button class="btn block" id="qrSave" type="button">' + t("save") + "</button></div>" : "");
    $all("[data-qr]", el).forEach(function (b) {
      b.onclick = function () {
        which = b.getAttribute("data-qr");
        $all("[data-qr]", el).forEach(function (x) { x.className = x.getAttribute("data-qr") === which ? "on" : ""; });
        draw();
      };
    });
    var sv = $("#qrSave", el);
    if (sv) sv.onclick = function () {
      cfg = { bkash: val(el, "#qrBk").trim(), nagad: val(el, "#qrNg").trim() };
      S.updateSettings({ payQR: cfg }).then(function () { toast(t("saved")); draw(); });
    };
    draw();
  });
})(typeof self !== "undefined" ? self : this);
