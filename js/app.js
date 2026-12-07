/* ব্যবসার হিসাব — UI মূল (app.js): রাউটার, শেল, গেট, ড্যাশবোর্ড, ক্রয়, বিক্রয়, রিপোর্ট, আরো, সেটিংস, ইনভয়েস, PDF */
(function (root) {
  "use strict";
  var H = root.H, S = root.S, N = root.Native || {};
  if (!H || !S) { document.body.innerHTML = "<p style='padding:20px'>ইঞ্জিন লোড হয়নি। অ্যাপ আবার খুলুন।</p>"; return; }

  /* ================= i18n ================= */
  var STR = {
    bn: {
      appName: "Confidence Hisab", dashboard: "ড্যাশবোর্ড", purchase: "ক্রয়", sale: "বিক্রয়", reports: "রিপোর্ট", more: "আরো",
      back: "পেছনে", search: "খুঁজুন…", today: "আজ", thisWeek: "এই সপ্তাহ", thisMonth: "এই মাস", lastMonth: "গত মাস", allTime: "সব সময়",
      from: "শুরুর তারিখ", to: "শেষ তারিখ", date: "তারিখ", save: "সংরক্ষণ", cancel: "বাতিল", del: "মুছুন", edit: "এডিট",
      add: "যোগ করুন", name: "নাম", mobile: "মোবাইল নম্বর", address: "ঠিকানা", amount: "টাকা (৳)", note: "বিবরণ",
      total: "মোট", due: "বকেয়া", paid: "পরিশোধিত", print: "প্রিন্ট", pdf: "PDF", share: "শেয়ার", download: "ডাউনলোড",
      newSale: "নতুন বিক্রয়", newPurchase: "নতুন ক্রয়", barcode: "বারকোড স্ক্যান",
      todaySales: "আজকের বিক্রি", todayProfit: "আজকের লাভ", receivable: "পাওনা বকেয়া", cashNow: "ক্যাশ ব্যালেন্স",
      alerts: "সতর্কতা", recent: "সাম্প্রতিক লেনদেন", last7: "শেষ ৭ দিনের বিক্রি ও লাভ",
      products: "পণ্য", stockReport: "স্টক রিপোর্ট", stockAdjust: "স্টক সমন্বয়", expenses: "খরচ", fixed: "স্থায়ী খরচ",
      returns: "রিটার্ন", money: "টাকার হিসাব", cashbook: "ক্যাশ বুক", ledger: "লেজার", expenseLedger: "খরচের লেজার",
      fund: "ঋণ-বিনিয়োগ", assets: "স্থায়ী সম্পদ", shopInfo: "দোকানের তথ্য", backup: "ব্যাকআপ ও ক্লাউড",
      settings: "সেটিংস", history: "পরিবর্তনের ইতিহাস", quotations: "কোটেশন", challans: "ডেলিভারি চালান",
      purchaseOrders: "ক্রয় অর্ডার", webOrders: "ওয়েবসাইটের অর্ডার", stockCount: "স্টক গণনা", bankRecon: "ব্যাংক মিলকরণ",
      wallets: "মোবাইল ব্যাংকিং খাতা", dueReminders: "বকেয়া রিমাইন্ডার", installments: "কিস্তি", cheques: "চেক",
      payroll: "বেতন", employees: "কর্মচারী", branches: "শাখা", transfers: "শাখায় পাঠানো",
      yearClose: "বছর শেষের হিসাব", monthLock: "মাস লক", users: "ব্যবহারকারী ও রোল", importProducts: "Excel/CSV থেকে পণ্য আনুন",
      profitLoss: "লাভ-ক্ষতি", position: "ব্যবসার অবস্থা", cashflow: "ক্যাশ ফ্লো", productProfit: "পণ্যভিত্তিক লাভ ও সেরা বিক্রিত",
      salesReport: "বিক্রয় রিপোর্ট", purchaseReport: "ক্রয় রিপোর্ট", rangeReport: "তারিখ-পরিসর রিপোর্ট",
      loading: "লোড হচ্ছে…", login: "লগইন", email: "ইমেইল", password: "পাসওয়ার্ড", logout: "লগআউট",
      saved: "সংরক্ষিত হয়েছে ✔", failed: "হয়নি", confirmDelete: "সত্যিই মুছবেন?", yes: "হ্যাঁ", no: "না",
      noData: "কোনো তথ্য নেই", view: "দেখুন", invoice: "ইনভয়েস", receiveMoney: "টাকা নিন", payMoney: "টাকা দিন",
      returnBtn: "রিটার্ন", fullPay: "পুরো টাকা", addProduct: "+ পণ্য যোগ", addCost: "+ খরচ যোগ",
      discount: "ডিসকাউন্ট", discountType: "ডিসকাউন্টের ধরন", taka: "টাকা (৳)", percent: "শতাংশ (%)",
      deliveryCharge: "ডেলিভারি চার্জ (ক্রেতা দেবেন) (৳)", dueDate: "বকেয়া পরিশোধের তারিখ (ঐচ্ছিক)",
      supplier: "সরবরাহকারীর নাম", customer: "ক্রেতার নাম", medium: "মাধ্যম",
      saleCosts: "এই বিক্রির খরচ (ডেলিভারি, প্যাকেজিং, কমিশন ইত্যাদি)",
      purchaseCosts: "ক্রয় সংক্রান্ত খরচ (গাড়িভাড়া, লোডিং, কমিশন ইত্যাদি)",
      productsHead: "পণ্য", qty: "পরিমাণ", unitPrice: "একক দাম (৳)", lineTotal: "মোট",
      branch: "শাখা", allBranches: "সব শাখা মিলিয়ে", mainBranch: "প্রধান শাখা",
      warnings: "সতর্কতা", errors: "ত্রুটি", ok: "ঠিক আছে",
      lowStock: "কম স্টক", expirySoon: "মেয়াদ শেষের কাছাকাছি", chequeDue: "চেকের তারিখ",
      pinTitle: "অ্যাপ লক", pinEnter: "PIN দিন", pinWrong: "PIN ভুল হয়েছে",
      featureToggles: "ফিচার অন/অফ", language: "ভাষা", numStyle: "সংখ্যার ধরন", theme: "থিম",
      light: "হালকা", dark: "গাঢ়", system: "সিস্টেম অনুযায়ী",
      receiptType: "রসিদের ধরন", smallReceipt: "ছোট রসিদ", bigInvoice: "বড় ইনভয়েস (A4)",
      exitConfirm: "অ্যাপ থেকে বের হবেন?", all: "সব", close: "বন্ধ করুন",
      khataEntry: "খাতা এন্ট্রি (দিলাম/পেলাম)", bizNotes: "ব্যবসার নোট", groupTagada: "গ্রুপ তাগাদা",
      payQR: "পেমেন্ট QR", totalPabo: "মোট পাবো", totalDebo: "মোট দেবো", tagada: "তাগাদা",
      reportShare: "রিপোর্ট শেয়ার", giveSell: "দিলাম/বেচা", gotIt: "পেলাম", confirm: "নিশ্চিত",
      multiBiz: "মাল্টি ব্যবসা", cashbox: "ক্যাশবক্স", msg: "মেসেজ", pulling: "ছেড়ে দিন — রিলোড হবে",
      refreshing: "রিলোড হচ্ছে…", refreshed: "রিলোড হয়েছে ✔", version: "সংস্করণ"
    },
    en: {
      appName: "Confidence Hisab", dashboard: "Dashboard", purchase: "Purchase", sale: "Sale", reports: "Reports", more: "More",
      back: "Back", search: "Search…", today: "Today", thisWeek: "This week", thisMonth: "This month", lastMonth: "Last month", allTime: "All time",
      from: "From date", to: "To date", date: "Date", save: "Save", cancel: "Cancel", del: "Delete", edit: "Edit",
      add: "Add", name: "Name", mobile: "Mobile number", address: "Address", amount: "Amount (৳)", note: "Description",
      total: "Total", due: "Due", paid: "Paid", print: "Print", pdf: "PDF", share: "Share", download: "Download",
      newSale: "New sale", newPurchase: "New purchase", barcode: "Scan barcode",
      todaySales: "Today's sales", todayProfit: "Today's profit", receivable: "Receivable due", cashNow: "Cash balance",
      alerts: "Alerts", recent: "Recent transactions", last7: "Sales & profit, last 7 days",
      products: "Products", stockReport: "Stock report", stockAdjust: "Stock adjustment", expenses: "Expenses", fixed: "Fixed expenses",
      returns: "Returns", money: "Money", cashbook: "Cash book", ledger: "Ledger", expenseLedger: "Expense ledger",
      fund: "Loan & investment", assets: "Fixed assets", shopInfo: "Shop info", backup: "Backup & cloud",
      settings: "Settings", history: "Change history", quotations: "Quotations", challans: "Delivery challans",
      purchaseOrders: "Purchase orders", webOrders: "Website orders", stockCount: "Stock count", bankRecon: "Bank reconciliation",
      wallets: "Mobile banking accounts", dueReminders: "Due reminders", installments: "Installments", cheques: "Cheques",
      payroll: "Payroll", employees: "Employees", branches: "Branches", transfers: "Branch transfers",
      yearClose: "Year-end closing", monthLock: "Month lock", users: "Users & roles", importProducts: "Import products (Excel/CSV)",
      profitLoss: "Profit & loss", position: "Business position", cashflow: "Cash flow", productProfit: "Product profit & top sellers",
      salesReport: "Sales report", purchaseReport: "Purchase report", rangeReport: "Date-range report",
      loading: "Loading…", login: "Login", email: "Email", password: "Password", logout: "Logout",
      saved: "Saved ✔", failed: "Failed", confirmDelete: "Really delete?", yes: "Yes", no: "No",
      noData: "No data", view: "View", invoice: "Invoice", receiveMoney: "Receive", payMoney: "Pay",
      returnBtn: "Return", fullPay: "Full amount", addProduct: "+ Add product", addCost: "+ Add cost",
      discount: "Discount", discountType: "Discount type", taka: "Taka (৳)", percent: "Percent (%)",
      deliveryCharge: "Delivery charge (paid by customer) (৳)", dueDate: "Due payment date (optional)",
      supplier: "Supplier name", customer: "Customer name", medium: "Medium",
      saleCosts: "Costs of this sale (delivery, packaging, commission…)",
      purchaseCosts: "Purchase costs (transport, loading, commission…)",
      productsHead: "Products", qty: "Quantity", unitPrice: "Unit price (৳)", lineTotal: "Total",
      branch: "Branch", allBranches: "All branches combined", mainBranch: "Main branch",
      warnings: "Warnings", errors: "Errors", ok: "OK",
      lowStock: "Low stock", expirySoon: "Expiring soon", chequeDue: "Cheque date",
      pinTitle: "App lock", pinEnter: "Enter PIN", pinWrong: "Wrong PIN",
      featureToggles: "Feature on/off", language: "Language", numStyle: "Number style", theme: "Theme",
      light: "Light", dark: "Dark", system: "System",
      receiptType: "Receipt type", smallReceipt: "Small receipt", bigInvoice: "Big invoice (A4)",
      exitConfirm: "Exit the app?", all: "All", close: "Close",
      khataEntry: "Khata entry (gave/received)", bizNotes: "Business notes", groupTagada: "Group reminders",
      payQR: "Payment QR", totalPabo: "Total receivable", totalDebo: "Total payable", tagada: "Remind",
      reportShare: "Share report", giveSell: "Gave/Sold", gotIt: "Received", confirm: "Confirm",
      multiBiz: "Multi business", cashbox: "Cashbox", msg: "Message", pulling: "Release to refresh",
      refreshing: "Refreshing…", refreshed: "Refreshed ✔", version: "Version"
    }
  };
  function lang() { return (S.D.settings && S.D.settings.lang) || "bn"; }
  function t(k) { var L = STR[lang()] || STR.bn; return L[k] || STR.bn[k] || k; }

  /* ================= সাহায্যকারী ================= */
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function D() { return S.D; }
  function settings() { return S.D.settings || {}; }
  function fmt(n) { return H.fmtNum(n, settings()); }
  function money(n) { return H.fmtMoney(n, settings()); }
  function num(v) { return H.num(v); }
  function today() { return H.todayStr(); }
  function can(area, level) { try { return S.can(area, level); } catch (e) { return false; } }
  function flag(f) { try { return S.flag(f); } catch (e) { return false; } }
  function feat(k) { try { return S.featureOn(k); } catch (e) { return true; } }
  function isOwner() { try { return S.isOwner(); } catch (e) { return false; } }
  function branchId() { return App.branchFilter === "all" ? null : (App.branchFilter || S.activeBranch()); }
  function writeBranch() { return S.activeBranch(); }
  function mediumOptions(sel) {
    return H.mediums(D()).map(function (m) {
      return '<option value="' + esc(m.label) + '"' + (m.label === sel ? " selected" : "") + ">" + esc(m.label) + "</option>";
    }).join("");
  }
  function branchOptions(sel, withAll) {
    var out = withAll ? '<option value="all"' + (sel === "all" ? " selected" : "") + ">" + t("allBranches") + "</option>" : "";
    return out + H.branchesOf(D()).map(function (b) {
      return '<option value="' + esc(b.id) + '"' + (b.id === sel ? " selected" : "") + ">" + esc(b.name) + "</option>";
    }).join("");
  }
  function headOptions(sel) {
    return H.heads(D()).map(function (h) {
      return '<option value="' + esc(h) + '"' + (h === sel ? " selected" : "") + ">" + esc(h) + "</option>";
    }).join("");
  }
  function $(sel, el) { return (el || document).querySelector(sel); }
  function $all(sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); }
  function val(el, sel) { var n = $(sel, el); return n ? n.value : ""; }
  function numVal(el, sel) { return num(val(el, sel)); }

  var toastTimer = null;
  function toast(msg, bad) {
    var el = $("#toast");
    el.textContent = msg;
    el.className = "toast" + (bad ? " bad" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.className = "toast hide"; }, 3600);
  }
  function showResult(res, okMsg) {
    if (res && res.ok) {
      var w = (res.warnings || []).map(function (x) { return x.msg; }).join("\n");
      toast((okMsg || t("saved")) + (w ? "\n⚠ " + w : ""));
      return true;
    }
    var msgs = ((res && res.errors) || []).map(function (x) { return x.msg; });
    if (res && res.error) msgs.push(res.error);
    toast(msgs.join("\n") || t("failed"), true);
    return false;
  }
  function confirmDlg(msg) {
    return new Promise(function (resolve) {
      openModal('<h3>' + esc(msg) + '</h3><div class="acts"><button class="btn ghost" id="cfNo" type="button">' + t("no") +
        '</button><button class="btn danger" id="cfYes" type="button">' + t("yes") + "</button></div>", function (m) {
        $("#cfYes", m).onclick = function () { closeModal(); resolve(true); };
        $("#cfNo", m).onclick = function () { closeModal(); resolve(false); };
      });
    });
  }
  function openModal(html, bind) {
    var rootEl = $("#modalRoot");
    rootEl.innerHTML = '<div class="modal-back"><div class="modal" role="dialog">' + html + "</div></div>";
    var back = $(".modal-back", rootEl), modal = $(".modal", rootEl);
    back.addEventListener("click", function (e) { if (e.target === back) closeModal(); });
    if (bind) bind(modal);
    return modal;
  }
  function closeModal() { $("#modalRoot").innerHTML = ""; }
  function modalOpen() { return !!$("#modalRoot").innerHTML; }

  function rangeBar(idPrefix, r) {
    r = r || App.range;
    return '<div class="card noprint"><div class="row">' +
      '<label>' + t("from") + '<input type="date" id="' + idPrefix + 'From" value="' + esc(r.from || "") + '"></label>' +
      '<label>' + t("to") + '<input type="date" id="' + idPrefix + 'To" value="' + esc(r.to || "") + '"></label></div>' +
      '<div class="seg">' +
      ["today", "week", "month", "lastMonth", "all"].map(function (k) {
        var lb = k === "today" ? t("today") : k === "week" ? t("thisWeek") : k === "month" ? t("thisMonth") : k === "lastMonth" ? t("lastMonth") : t("allTime");
        return '<button type="button" data-range="' + k + '">' + lb + "</button>";
      }).join("") + "</div></div>";
  }
  function bindRange(el, idPrefix, onChange) {
    function apply(r) {
      App.range = r;
      var f = $("#" + idPrefix + "From", el), to = $("#" + idPrefix + "To", el);
      if (f) f.value = r.from || ""; if (to) to.value = r.to || "";
      onChange(r);
    }
    $all("[data-range]", el).forEach(function (b) {
      b.onclick = function () {
        var k = b.getAttribute("data-range");
        apply(k === "all" ? { from: "", to: "" } : H.dateRange(k === "week" ? "week" : k));
      };
    });
    var f = $("#" + idPrefix + "From", el), to = $("#" + idPrefix + "To", el);
    function manual() { apply({ from: f ? f.value : "", to: to ? to.value : "" }); }
    if (f) f.onchange = manual; if (to) to.onchange = manual;
  }
  function tableHTML(head, rows, foot) {
    if (!rows.length) return '<p class="empty">' + t("noData") + "</p>";
    return '<div class="scroll"><table><thead><tr>' + head.map(function (h) {
      return '<th' + (h.num ? ' class="num"' : "") + ">" + esc(h.t) + "</th>";
    }).join("") + "</tr></thead><tbody>" + rows.join("") + (foot || "") + "</tbody></table></div>";
  }
  function kv(k, v, cls) { return '<div class="kv"><span>' + esc(k) + '</span><b' + (cls ? ' class="' + cls + '"' : "") + ">" + v + "</b></div>"; }

  /* ================= রাউটার ================= */
  var App = {
    screens: {}, stack: [], current: null, range: { from: "", to: "" },
    branchFilter: "all", unlocked: false, gateState: "loading", ready: false
  };
  /* ডিফল্ট পরিসর সব-সময় (পুরনো অ্যাপের খালি from/to-এর মতো) — নইলে পুরনো
   * লেনদেন রিপোর্ট/লেজারে নীরবে লুকিয়ে যায়। পরিসর বার থেকে বদলানো যায়। */
  App.range = { from: "", to: "" };
  function screen(id, titleKey, fn, opts) { App.screens[id] = { titleKey: titleKey, fn: fn, opts: opts || {} }; }
  function navTabOf(id) {
    if (id === "dashboard") return "dashboard";
    if (id.indexOf("purchase") === 0 || id === "poForm" || id === "importProducts") return "purchase";
    if (id.indexOf("sale") === 0 || id === "quoteForm" || id === "challanForm" || id === "quotations" || id === "challans" || id === "webOrders") return "sale";
    if (id.indexOf("report") === 0 || id === "reports") return "reports";
    return "more";
  }
  /* ---- ব্যাক-পুনরুদ্ধার: স্ক্রিন ছাড়ার আগে স্ক্রল + ঘরের মান স্ন্যাপশট ---- */
  function fieldKey(el, seen) {
    if (el.id) return "id:" + el.id;
    var base = el.tagName + ":" + (el.getAttribute("data-f") || el.getAttribute("data-sci") || el.getAttribute("data-sca") || el.name || el.type || "");
    seen[base] = (seen[base] || 0) + 1;
    return base + "#" + seen[base];
  }
  function snapshotEntry(entry) {
    if (!entry) return;
    try {
      var view = $("#view");
      if (!view) return;
      var seen = {}, fields = [];
      $all("input,select,textarea", view).forEach(function (el) {
        if (el.type === "file") return;
        fields.push({ k: fieldKey(el, seen), v: el.value, c: !!el.checked });
      });
      var hscrolls = $all(".scroll", view).map(function (n) { return n.scrollLeft; });
      entry._snap = { scroll: view.scrollTop, fields: fields, hscrolls: hscrolls };
    } catch (e) { /* স্ন্যাপশট ব্যর্থ হলে সাধারণ রেন্ডারই চলবে */ }
  }
  function restoreEntry(entry) {
    if (!entry || !entry._snap) return;
    try {
      var view = $("#view"), snap = entry._snap;
      var seen = {}, byKey = {};
      $all("input,select,textarea", view).forEach(function (el) { if (el.type !== "file") byKey[fieldKey(el, seen)] = el; });
      (snap.fields || []).forEach(function (f) {
        var el = byKey[f.k];
        if (!el) return;
        if (el.type === "checkbox" || el.type === "radio") { if (el.checked !== f.c) el.checked = f.c; }
        else if (el.value !== f.v) el.value = f.v;
        try { el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); } catch (e) {}
      });
      $all(".scroll", view).forEach(function (n, i) { if (snap.hscrolls && snap.hscrolls[i] != null) n.scrollLeft = snap.hscrolls[i]; });
      view.scrollTop = snap.scroll || 0;
      var again = function () { view.scrollTop = snap.scroll || 0; };
      if (root.requestAnimationFrame) root.requestAnimationFrame(again);
      setTimeout(again, 60);
    } catch (e) { /* পুনরুদ্ধার ব্যর্থ হলেও স্ক্রিন দেখা যাবে */ }
  }
  /* PC ওয়েব: ব্রাউজারের ব্যাক/ফরওয়ার্ড বোতাম অ্যাপের স্ট্যাকের সাথে মিলিয়ে
   * চলবে। go() pushState করে, ব্যাক চাপলে popstate স্ট্যাক পপ করে আগের
   * জায়গা (স্ক্রল+ঘরের মানসহ) ফিরিয়ে আনে। */
  var histReady = false;
  function histPush(id) { try { history.pushState({ hisab: 1, sid: id }, "", "#" + id); } catch (e) {} }
  function histReplace(id) { try { history.replaceState({ hisab: 1, sid: id }, "", "#" + id); } catch (e) {} }
  function go(id, params, replace) {
    if (!App.screens[id]) id = "dashboard";
    snapshotEntry(App.current);
    var entry = { id: id, params: params || {} };
    if (replace && App.stack.length) App.stack[App.stack.length - 1] = entry;
    else App.stack.push(entry);
    render(entry);
    if (histReady) { if (replace) histReplace(id); else histPush(id); }
  }
  function popStackTo(target) {
    for (var i = App.stack.length - 1; i >= 0; i--) {
      if (App.stack[i].id === target) {
        if (i === App.stack.length - 1) return;
        App.stack.length = i + 1;
        render(App.stack[i], { restore: true });
        return;
      }
    }
    App.stack = [{ id: target, params: {} }];
    render(App.stack[0]);
  }
  function onPopState() {
    if (!App.ready) return;
    if (modalOpen()) { closeModal(); histPush(App.current ? App.current.id : "dashboard"); return; }
    var target = String(location.hash || "").replace(/^#/, "");
    if (!App.screens[target]) target = "dashboard";
    popStackTo(target);
  }
  function back() {
    if (modalOpen()) { closeModal(); return true; }
    if (App.stack.length > 1) {
      if (histReady) { try { history.back(); return true; } catch (e) {} }
      App.stack.pop(); render(App.stack[App.stack.length - 1], { restore: true }); return true;
    }
    return false;
  }
  function rerender() { if (App.current) render(App.current, { keepScroll: true }); }
  function render(entry, opts) {
    if (opts === true) opts = { keepScroll: true };
    opts = opts || {};
    App.current = entry;
    var scr = App.screens[entry.id];
    var view = $("#view");
    var scroll = opts.keepScroll ? view.scrollTop : 0;
    $("#screenTitle").textContent = scr.titleKey ? (typeof scr.titleKey === "function" ? scr.titleKey(entry.params) : t(scr.titleKey)) : "";
    $("#shopName").textContent = (H.shopInfo(D()).name || t("appName"));
    renderNav(); renderBranchBar();
    try { scr.fn(view, entry.params || {}); }
    catch (e) { view.innerHTML = '<div class="alert bad">' + esc(String(e && e.message || e)) + "</div>"; }
    if (opts.restore) restoreEntry(entry);
    else view.scrollTop = scroll;
  }
  function renderNav() {
    var nav = $("#bottomNav");
    var tab = App.current ? navTabOf(App.current.id) : "dashboard";
    var items = [
      ["dashboard", "▦", t("dashboard"), true],
      ["purchase", "🛒", t("purchase"), can("purchase", 1)],
      ["sale", "🧾", t("sale"), can("sale", 1)],
      ["reports", "📊", t("reports"), can("report", 1)],
      ["more", "☰", t("more"), true]
    ];
    nav.innerHTML = items.map(function (it) {
      return '<button type="button" data-nav="' + it[0] + '" class="' + (tab === it[0] ? "on" : "") + '"' + (it[3] ? "" : " disabled") +
        '><span class="ic">' + it[1] + "</span>" + esc(it[2]) + "</button>";
    }).join("");
    $all("[data-nav]", nav).forEach(function (b) {
      b.onclick = function () {
        /* ট্যাবে চাপ দিলে সেই ট্যাবের মূল পেইজ একদম উপর থেকে নতুন করে খোলে
         * (মালিকের নির্দেশ 2026-12-04)। ব্যাক বাটনের আচরণ আলাদা: প্রবাহের
         * ভিতরে ব্যাক চাপলে আগের জায়গাতেই ফেরে (back() → restore)। */
        tabRoot(b.getAttribute("data-nav"));
      };
    });
    renderSidebar();
  }
  function tabRoot(id) {
    App.stack = [{ id: id, params: {} }];
    render(App.stack[0]);
    if (histReady) histPush(id);
  }
  /* PC ওয়েব: বাম পাশের সাইডবার মেনু (বড় স্ক্রিনে CSS দেখায়, ছোট স্ক্রিনে লুকানো) */
  function renderSidebar() {
    var sb = $("#sidebar");
    if (!sb) return;
    var cur = App.current ? App.current.id : "dashboard";
    var tab = navTabOf(cur);
    var tabs = [
      ["dashboard", "▦", t("dashboard"), true],
      ["sale", "🧾", t("sale"), can("sale", 1)],
      ["purchase", "🛒", t("purchase"), can("purchase", 1)],
      ["reports", "📊", t("reports"), can("report", 1)]
    ];
    var html = '<div class="side-sec">' + esc(t("dashboard")) + " / " + esc(t("more")) + "</div>" + tabs.map(function (it) {
      return '<button type="button" class="side-item' + (tab === it[0] ? " on" : "") + '" data-tab="' + it[0] + '"' + (it[3] ? "" : " disabled") +
        '><span class="ic">' + it[1] + "</span>" + esc(it[2]) + "</button>";
    }).join("");
    moreGroups().forEach(function (g) {
      var items = g[1].filter(function (it) { return it[4]; });
      if (!items.length) return;
      html += '<div class="side-sec">' + esc(g[0]) + "</div>" + items.map(function (it) {
        return '<button type="button" class="side-item' + (cur === it[0] ? " on" : "") + '" data-side="' + it[0] + '">' +
          '<span class="ic">' + it[1] + "</span>" + esc(it[2]) + "</button>";
      }).join("");
    });
    html += '<div class="side-foot">' + esc(t("appName")) + " v1.0.5 (PC)<br>ফোন অ্যাপের সাথে একই ডাটা সিঙ্ক হয়</div>";
    sb.innerHTML = html;
    $all("[data-tab]", sb).forEach(function (b) { b.onclick = function () { tabRoot(b.getAttribute("data-tab")); }; });
    $all("[data-side]", sb).forEach(function (b) { b.onclick = function () { go(b.getAttribute("data-side"), {}); }; });
  }
  function renderBranchBar() {
    var bar = $("#branchBar");
    if (!H.hasBranches(D()) || !feat("branches")) { bar.className = "branch-bar hide"; bar.innerHTML = ""; return; }
    bar.className = "branch-bar noprint";
    bar.innerHTML = "<span>🏬 " + t("branch") + ":</span><select id=\"branchSel\" style=\"flex:1;min-height:40px\">" +
      branchOptions(App.branchFilter, true) + "</select>";
    $("#branchSel", bar).onchange = function (e) {
      App.branchFilter = e.target.value;
      if (App.branchFilter !== "all") S.setBranch(App.branchFilter);
      rerender();
    };
  }

  /* থিম */
  function applyTheme() {
    var th = settings().theme || "system";
    var dark = th === "dark" || (th === "system" && root.matchMedia && root.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    document.documentElement.lang = lang() === "en" ? "en" : "bn";
  }

  /* ================= গেট ================= */
  function showGate(html, bind) {
    var g = $("#gate");
    g.className = "gate";
    $("#gateBox").innerHTML = html;
    if (bind) bind($("#gateBox"));
  }
  function hideGate() { $("#gate").className = "gate hide"; $("#gateBox").innerHTML = ""; }
  function gateLoading() {
    showGate('<h1>' + t("appName") + '</h1><p class="muted">' + t("loading") + "</p>");
  }
  function gateLogin(extra) {
    showGate(
      "<h1>" + t("appName") + "</h1>" +
      (extra ? '<div class="alert">' + esc(extra) + "</div>" : "") +
      '<label>' + t("email") + '<input id="gEmail" type="email" autocomplete="username"></label>' +
      '<label>' + t("password") + '<input id="gPw" type="password" autocomplete="current-password"></label>' +
      '<div id="gMsg" class="bad small"></div>' +
      '<button class="btn block" id="gLogin" type="button">' + t("login") + "</button>" +
      '<div class="acts"><button class="btn ghost sm" id="gReset" type="button">পাসওয়ার্ড ভুলে গেছি</button></div>' +
      "<hr><h3>নতুন সেটআপ</h3>" +
      '<div class="acts"><button class="btn ghost" id="gOwner" type="button">মালিক হিসেবে সেটআপ</button>' +
      '<button class="btn ghost" id="gStaff" type="button">স্টাফ সংযোগ কোড</button></div>' +
      '<div class="acts"><button class="btn ghost sm" id="gLocal" type="button">ক্লাউড ছাড়া এই ডিভাইসেই ব্যবহার করুন</button></div>',
      function (b) {
        $("#gLogin", b).onclick = function () {
          $("#gMsg", b).textContent = t("loading");
          S.signIn(val(b, "#gEmail"), val(b, "#gPw")).then(function (r) {
            if (!r.ok) $("#gMsg", b).textContent = r.error || t("failed");
          });
        };
        $("#gReset", b).onclick = function () {
          var em = val(b, "#gEmail");
          if (!em) { $("#gMsg", b).textContent = "আগে ইমেইল লিখুন।"; return; }
          S.sendPasswordReset(em).then(function (r) {
            $("#gMsg", b).textContent = r.ok ? "পাসওয়ার্ড বদলানোর ইমেইল পাঠানো হয়েছে।" : (r.error || t("failed"));
          });
        };
        $("#gOwner", b).onclick = gateOwnerSetup;
        $("#gStaff", b).onclick = gateStaff;
        $("#gLocal", b).onclick = function () {
          confirmDlg("ক্লাউড সিঙ্ক বন্ধ হয়ে যাবে; ডাটা শুধু এই ডিভাইসে থাকবে। চলবে?").then(function (ok) {
            if (!ok) return;
            S.leaveMulti();
            try { location.reload(); } catch (e) { startLocal(); }
          });
        };
      });
  }
  function gateOwnerSetup() {
    showGate(
      "<h1>মালিক সেটআপ</h1><p class=\"muted small\">Firebase প্রজেক্টের কনফিগারেশন পেস্ট করুন (apiKey, projectId ইত্যাদি)।</p>" +
      '<label>আপনার নাম<input id="oName"></label>' +
      '<label>' + t("email") + '<input id="oEmail" type="email"></label>' +
      '<label>' + t("password") + ' (কমপক্ষে ৬ অক্ষর)<input id="oPw" type="password"></label>' +
      '<label>Firebase কনফিগারেশন<textarea id="oCfg" placeholder="apiKey: \'...\', projectId: \'...\'"></textarea></label>' +
      '<div id="oMsg" class="bad small"></div>' +
      '<button class="btn block" id="oGo" type="button">সেটআপ শুরু করুন</button>' +
      '<div class="acts"><button class="btn ghost" id="oBack" type="button">' + t("back") + "</button></div>",
      function (b) {
        $("#oBack", b).onclick = function () { gateLogin(); };
        $("#oGo", b).onclick = function () {
          $("#oMsg", b).textContent = t("loading");
          S.ownerSetup({ name: val(b, "#oName"), email: val(b, "#oEmail"), pw: val(b, "#oPw"), cfgText: val(b, "#oCfg") })
            .then(function (r) { if (!r.ok) $("#oMsg", b).textContent = r.error || t("failed"); });
        };
      });
  }
  function gateStaff() {
    showGate(
      "<h1>স্টাফ সংযোগ</h1><p class=\"muted small\">মালিকের দেওয়া সংযোগ কোডটি এখানে পেস্ট করুন।</p>" +
      '<label>সংযোগ কোড<textarea id="sCode"></textarea></label>' +
      '<div id="sMsg" class="bad small"></div>' +
      '<button class="btn block" id="sGo" type="button">সংযোগ করুন</button>' +
      '<div class="acts"><button class="btn ghost" id="sBack" type="button">' + t("back") + "</button></div>",
      function (b) {
        $("#sBack", b).onclick = function () { gateLogin(); };
        $("#sGo", b).onclick = function () {
          var r = S.staffConnect(val(b, "#sCode"));
          if (r && r.then) r.then(function (x) { if (!x.ok) $("#sMsg", b).textContent = x.error || t("failed"); });
          else if (r && !r.ok) $("#sMsg", b).textContent = r.error || t("failed");
        };
      });
  }
  function gateRules(uid) {
    var rules = "";
    try { rules = S.rulesText(uid); } catch (e) { rules = ""; }
    showGate(
      "<h1>শেষ ধাপ: নিরাপত্তা নিয়ম বসান</h1>" +
      '<p class="small">Firebase Console → Firestore Database → Rules-এ গিয়ে নিচের নিয়মটি বসিয়ে <b>Publish</b> করুন। তারপর নিচের বোতাম চাপুন।</p>' +
      '<code class="rules">' + esc(rules) + "</code>" +
      '<div class="acts"><button class="btn ghost" id="rCopy" type="button">নিয়ম কপি করুন</button></div>' +
      '<div id="rMsg" class="bad small"></div>' +
      '<button class="btn block" id="rDone" type="button">নিয়ম বসানো হয়েছে — শেষ করুন</button>' +
      '<div class="acts"><button class="btn ghost sm" id="rOut" type="button">' + t("logout") + "</button></div>",
      function (b) {
        $("#rCopy", b).onclick = function () {
          (N.copyText ? N.copyText(rules) : Promise.resolve(false)).then(function (ok) {
            toast(ok ? "কপি হয়েছে ✔" : "কপি হয়নি — লেখাটি সিলেক্ট করে কপি করুন", !ok);
          });
        };
        $("#rDone", b).onclick = function () {
          $("#rMsg", b).textContent = t("loading");
          S.completeOwnerSetup().then(function (r) {
            if (!r.ok) $("#rMsg", b).textContent = r.error || t("failed");
          });
        };
        $("#rOut", b).onclick = function () { S.signOut(); };
      });
  }
  function gateSimple(title, msg, showOut) {
    showGate("<h1>" + esc(title) + '</h1><p>' + esc(msg) + "</p>" +
      (showOut ? '<div class="acts"><button class="btn ghost" id="gsOut" type="button">' + t("logout") + "</button></div>" : "") +
      '<div class="acts"><button class="btn ghost sm" id="gsLocal" type="button">ক্লাউড ছাড়া এই ডিভাইসেই ব্যবহার করুন</button></div>',
      function (b) {
        var o = $("#gsOut", b); if (o) o.onclick = function () { S.signOut(); };
        $("#gsLocal", b).onclick = function () {
          S.leaveMulti(); try { location.reload(); } catch (e) { startLocal(); }
        };
      });
  }
  function onGate(state, extra) {
    App.gateState = state;
    if (state === "loading") gateLoading();
    else if (state === "login") gateLogin();
    else if (state === "rules") gateRules(extra);
    else if (state === "nomember") gateSimple("অনুমতি পাওয়া যায়নি", "এই ইমেইলটি দোকানের সদস্য তালিকায় নেই। মালিককে বলুন আপনাকে যোগ করতে।", true);
    else if (state === "disabled") gateSimple("অ্যাকাউন্ট বন্ধ", "আপনার অ্যাকাউন্টটি মালিক বন্ধ করে দিয়েছেন।", true);
    else if (state === "denied") gateSimple("অনুমতি অস্বীকার", "সার্ভার অনুমতি দিচ্ছে না। মালিককে জানান।", true);
    else if (state === "offline") gateSimple("সংযোগ হচ্ছে না", "ইন্টারনেট সংযোগ পরীক্ষা করে আবার খুলুন। আপনার ডাটা নিরাপদ আছে।", false);
    else if (state === "ready") { App.ready = true; maybePinThenStart(); }
  }

  /* ================= PIN লক ================= */
  function pinEnabled() {
    var l = settings().appLock || {};
    return !!l.enabled && !!l.pinHash;
  }
  function maybePinThenStart() {
    if (pinEnabled() && !App.unlocked) { showPin(); return; }
    hideGate(); startApp();
  }
  function showPin() {
    var pin = "";
    showGate('<h1 style="text-align:center">🔒 ' + t("pinTitle") + '</h1><p class="muted" style="text-align:center">' + t("pinEnter") + "</p>" +
      '<div class="pin-dots" id="pinDots"></div><div id="pinMsg" class="bad small" style="text-align:center"></div>' +
      '<div class="pin-pad" id="pinPad"></div>', function (b) {
      function draw() {
        $("#pinDots", b).innerHTML = [0, 1, 2, 3].map(function (i) {
          return '<span class="' + (pin.length > i ? "on" : "") + '"></span>';
        }).join("");
      }
      var pad = $("#pinPad", b);
      pad.innerHTML = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"].map(function (k) {
        return '<button type="button" data-k="' + k + '"' + (k === "" ? " disabled" : "") + ">" + k + "</button>";
      }).join("");
      draw();
      $all("[data-k]", pad).forEach(function (btn) {
        btn.onclick = function () {
          var k = btn.getAttribute("data-k");
          if (k === "⌫") pin = pin.slice(0, -1);
          else if (pin.length < 8) pin += k;
          draw();
          if (pin.length >= 4) {
            S.verifyPin(pin).then(function (ok) {
              if (ok) { App.unlocked = true; hideGate(); startApp(); }
              else if (pin.length >= 4) {
                /* ৪ অঙ্কে মেলেনি — আরো অঙ্কের সুযোগ; ৮ হলে ভুল */
                if (pin.length >= 8) { $("#pinMsg", b).textContent = t("pinWrong"); pin = ""; draw(); }
              }
            }).catch(function () { $("#pinMsg", b).textContent = t("pinWrong"); pin = ""; draw(); });
          }
        };
      });
    });
  }

  function startLocal() { App.ready = true; maybePinThenStart(); }
  /* টেনে রিলোড (pull-to-refresh): পেজের একদম উপর থেকে নিচে টানলে
   * ক্লাউড/ফোনের সর্বশেষ ডাটা এসে বর্তমান পেজ নতুন করে দেখায়।
   * ব্যাক-পুনরুদ্ধার ও ট্যাব আচরণ অপরিবর্তিত (rerender স্ক্রল রাখে)। */
  var ptrBound = false;
  function initPullRefresh() {
    if (ptrBound) return; ptrBound = true;
    var view = $("#view"), bar = $("#ptrBar");
    if (!view || !bar) return;
    var startY = 0, pulling = false, refreshing = false, dist = 0;
    var THRESH = 70;
    function setBar(txt, h) {
      bar.textContent = txt;
      bar.style.height = h + "px";
      bar.style.opacity = h > 4 ? "1" : "0";
    }
    view.addEventListener("touchstart", function (e) {
      if (refreshing || modalOpen() || !App.ready) return;
      if (view.scrollTop > 0) return;
      startY = e.touches[0].clientY; pulling = true; dist = 0;
    }, { passive: true });
    view.addEventListener("touchmove", function (e) {
      if (!pulling || refreshing) return;
      dist = e.touches[0].clientY - startY;
      if (dist <= 0) { setBar("", 0); return; }
      if (view.scrollTop > 0) { pulling = false; setBar("", 0); return; }
      setBar(dist >= THRESH ? "↻ " + t("pulling") : "↓", Math.min(48, dist * 0.5));
    }, { passive: true });
    function endPull() {
      if (!pulling) return;
      pulling = false;
      if (dist >= THRESH && !refreshing) {
        refreshing = true;
        setBar("↻ " + t("refreshing"), 36);
        S.refreshFromCloud().then(function (r) {
          refreshing = false;
          setBar("", 0);
          if (r && r.ok) { rerender(); toast(t("refreshed")); }
          else toast((r && r.error) || t("failed"), true);
        }).catch(function () { refreshing = false; setBar("", 0); toast(t("failed"), true); });
      } else setBar("", 0);
      dist = 0;
    }
    view.addEventListener("touchend", endPull, { passive: true });
    view.addEventListener("touchcancel", endPull, { passive: true });
  }

  function startApp() {
    applyTheme();
    initPullRefresh();
    App.stack = [{ id: "dashboard", params: {} }];
    render(App.stack[0]);
    histReady = true;
    histReplace("dashboard");
    scheduleReminders();
    try {
      S.checkAutoBackup(function (data, name) {
        return N.saveFile ? N.saveFile(name, data, "application/json") : Promise.resolve({ ok: false });
      }).catch(function () {});
    } catch (e) {}
  }

  /* নোটিফিকেশন: বকেয়া রিমাইন্ডার + দিনের সারসংক্ষেপ */
  function scheduleReminders() {
    if (!N.scheduleNotifications) return;
    try {
      var list = [];
      var now = new Date();
      if (feat("dueReminder")) {
        var dr = H.dueReminders(D(), { branchId: branchId() });
        (dr.items || []).slice(0, 5).forEach(function (it, i) {
          list.push({
            title: "বকেয়া রিমাইন্ডার",
            body: (it.who || "") + " — " + (it.label || money(it.absDue)) + " (" + it.no + ")",
            at: new Date(now.getTime() + (i + 1) * 60000)
          });
        });
      }
      var dsCfg = settings().daySummary || {};
      if (feat("daySummary") && dsCfg.on !== false) {
        var hhmm = String(dsCfg.time || "21:00").split(":");
        var at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), num(hhmm[0]) || 21, num(hhmm[1]) || 0, 0);
        if (at <= now) at = new Date(at.getTime() + 86400000);
        var ds = H.daySummary(D(), today(), { branchId: branchId() });
        list.push({
          title: "আজকের সারসংক্ষেপ",
          body: "বিক্রি " + money(ds.sales) + " • লাভ " + money(ds.net) + " • পাওনা " + money(ds.receivable),
          at: at
        });
      }
      if (list.length) N.scheduleNotifications(list).catch(function () {});
    } catch (e) { /* নীরবে বাদ */ }
  }

  /* ================= ড্যাশবোর্ড ================= */
  function drawChart(canvas, days) {
    try {
      var dpr = root.devicePixelRatio || 1;
      var w = canvas.clientWidth || 320, h = 180;
      canvas.width = w * dpr; canvas.height = h * dpr;
      var ctx = canvas.getContext("2d");
      ctx.scale(dpr, dpr);
      var dark = document.documentElement.getAttribute("data-theme") === "dark";
      var max = 1;
      days.forEach(function (d) { max = Math.max(max, Math.abs(d.rev), Math.abs(d.net)); });
      var padL = 8, padB = 22, padT = 14;
      var cw = (w - padL * 2) / Math.max(days.length, 1);
      ctx.strokeStyle = dark ? "#22365F" : "#D9E3F5";
      ctx.beginPath(); ctx.moveTo(padL, h - padB); ctx.lineTo(w - padL, h - padB); ctx.stroke();
      days.forEach(function (d, i) {
        var x = padL + i * cw;
        var bh = Math.max(2, (Math.abs(d.rev) / max) * (h - padB - padT));
        ctx.fillStyle = d.rev >= 0 ? "#1447C8" : "#C62828";
        ctx.fillRect(x + 3, h - padB - bh, Math.max(4, cw / 2 - 4), bh);
        var nh = Math.max(2, (Math.abs(d.net) / max) * (h - padB - padT));
        ctx.fillStyle = d.net >= 0 ? "#EA6A00" : "#C62828";
        ctx.fillRect(x + cw / 2, h - padB - nh, Math.max(4, cw / 2 - 4), nh);
        ctx.fillStyle = dark ? "#9DB2D8" : "#5B6B8C";
        ctx.font = "10px sans-serif"; ctx.textAlign = "center";
        ctx.fillText(d.label, x + cw / 2, h - 8);
      });
      ctx.font = "11px sans-serif"; ctx.textAlign = "left";
      ctx.fillStyle = "#1447C8"; ctx.fillText("■ বিক্রি", padL, 12);
      ctx.fillStyle = "#EA6A00"; ctx.fillText("■ লাভ", padL + 62, 12);
    } catch (e) { /* চার্ট ব্যর্থ হলেও অ্যাপ চলবে */ }
  }
  screen("dashboard", "dashboard", function (el) {
    var td = today();
    var ds = H.daySummary(D(), td, { branchId: branchId() });
    var bal = H.allBalances(D(), branchId());
    var al = H.alerts(D(), { branchId: branchId(), expiryWithinDays: num(settings().expiryWarnDays) || 30 });
    var canCost = flag("cost") || isOwner();
    var days = [];
    for (var i = 6; i >= 0; i--) {
      var dstr = H.addDays(td, -i);
      var pl = H.profitLoss(D(), dstr, dstr, { branchId: branchId() });
      days.push({ d: dstr, rev: pl.revN, net: pl.net, label: dstr.slice(8) + "/" + dstr.slice(5, 7) });
    }
    var recent = (D().t || []).slice().sort(function (a, b) { return String(b.d).localeCompare(String(a.d)); }).slice(0, 8);
    var alertHtml = "";
    (al.lowStock || []).slice(0, 5).forEach(function (x) {
      alertHtml += '<div class="alert">⚠ ' + t("lowStock") + ": <b>" + esc(x.name) + "</b> — " + fmt(x.left) + " " + esc(x.unit || "") + "</div>";
    });
    (al.expiry || []).slice(0, 5).forEach(function (x) {
      alertHtml += '<div class="alert">⏰ ' + t("expirySoon") + ": <b>" + esc(x.name) + "</b> — " + esc(x.expiryDate) + "</div>";
    });
    (al.fxOverdue || []).slice(0, 3).forEach(function (x) {
      alertHtml += '<div class="alert">📌 স্থায়ী খরচ বাকি: <b>' + esc(x.c) + "</b> — " + money(x.amount) + " (" + esc(x.dueDate) + ")</div>";
    });
    ((al.dues && al.dues.items) || []).slice(0, 5).forEach(function (x) {
      alertHtml += '<div class="alert">💰 ' + esc(x.label || "") + " — " + esc(x.who || "") + " (" + esc(x.no) + ")</div>";
    });
    ((al.cheques && al.cheques.overdue) || []).slice(0, 3).forEach(function (x) {
      alertHtml += '<div class="alert">🧾 ' + t("chequeDue") + ": <b>" + esc(x.party || x.no || "") + "</b> — " + money(x.amount) + " (" + esc(x.dueDate) + ")</div>";
    });
    /* v1.0.4: হোমের উপরে v1.0.2 ড্যাশবোর্ডই (খাতা কার্ড/শর্টকাট গ্রিড/
     * খাতা এন্ট্রি বোতাম সরানো — ওগুলো অন্য অ্যাপের জন্য ছিল)। */
    el.innerHTML =
      '<div class="fab-row">' +
      (can("sale", 2) ? '<button class="btn accent" id="dSale" type="button">🧾 ' + t("newSale") + "</button>" : "") +
      (can("purchase", 2) ? '<button class="btn" id="dPur" type="button">🛒 ' + t("newPurchase") + "</button>" : "") +
      (feat("barcode") && can("sale", 2) ? '<button class="btn ghost" id="dScan" type="button">▦ ' + t("barcode") + "</button>" : "") +
      "</div>" +
      '<div class="grid2">' +
      '<div class="stat"><div class="lb">' + t("todaySales") + '</div><div class="vl">' + money(ds.sales) + '</div><div class="sub">ক্রয় ' + money(ds.purchases) + "</div></div>" +
      (canCost ? '<div class="stat accent"><div class="lb">' + t("todayProfit") + '</div><div class="vl">' + money(ds.net) + '</div><div class="sub">খরচ ' + money(ds.expenses) + "</div></div>"
        : '<div class="stat"><div class="lb">আজকের জমা</div><div class="vl">' + money(ds.cashIn) + "</div></div>") +
      '<div class="stat"><div class="lb">' + t("receivable") + '</div><div class="vl">' + money(ds.receivable) + '</div><div class="sub">দেনা ' + money(ds.payable) + "</div></div>" +
      '<div class="stat"><div class="lb">' + t("cashNow") + '</div><div class="vl">' + money(bal._total) + '</div><div class="sub">স্টক মূল্য ' + money(H.stockValTotal(D(), branchId())) + "</div></div>" +
      "</div>" +
      (feat("charts") ? '<div class="card"><h3>' + t("last7") + '</h3><canvas class="chart" id="dashChart"></canvas></div>' : "") +
      (alertHtml ? '<div class="card"><h3>' + t("alerts") + "</h3>" + alertHtml + "</div>" : "") +
      '<div class="card"><h3>' + t("recent") + "</h3>" +
      (recent.length ? recent.map(function (x) {
        return '<div class="list-item"><div class="grow"><div class="t1">' + esc(x.n || "") + '</div><div class="t2">' + esc(x.d) + " • " + esc(x.m) + '</div></div><div class="amt ' + (x.k === "in" ? "ok" : "bad") + '">' + (x.k === "in" ? "+" : "−") + money(x.a) + "</div></div>";
      }).join("") : '<p class="empty">' + t("noData") + "</p>") + "</div>";
    var bs = $("#dSale", el); if (bs) bs.onclick = function () { go("saleForm", {}); };
    var bp = $("#dPur", el); if (bp) bp.onclick = function () { go("purchaseForm", {}); };
    var bc = $("#dScan", el); if (bc) bc.onclick = function () { scanBarcode(function (code) { openProductByBarcode(code, true); }); };
    var ch = $("#dashChart", el); if (ch) drawChart(ch, days);
  });

  function openProductByBarcode(code, toSale) {
    var p = H.findProductByBarcode(D(), code);
    if (!p) { toast("এই বারকোডের পণ্য পাওয়া যায়নি: " + code, true); return; }
    if (toSale) go("saleForm", { barcodeProduct: p.n });
    else go("products", { q: p.n });
  }

  /* ================= বারকোড স্ক্যান ================= */
  function scanBarcode(onCode) {
    if (!("BarcodeDetector" in root) || !root.navigator || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      openModal("<h3>" + t("barcode") + '</h3><p class="small muted">এই ডিভাইসে ক্যামেরা স্ক্যান চালু নেই। বারকোড নম্বরটি লিখুন, বা ফোন অ্যাপে স্ক্যান করুন।</p>' +
        '<label>বারকোড<input id="bcManual" inputmode="numeric"></label>' +
        '<div class="acts"><button class="btn ghost" id="bcCancel" type="button">' + t("cancel") + '</button><button class="btn" id="bcGo" type="button">খুঁজুন</button></div>',
        function (m) {
          $("#bcCancel", m).onclick = closeModal;
          $("#bcGo", m).onclick = function () { var c = val(m, "#bcManual").trim(); closeModal(); if (c) onCode(c); };
        });
      return;
    }
    var stream = null, stopped = false;
    openModal("<h3>" + t("barcode") + '</h3><div class="cam-wrap"><video id="bcVideo" playsinline muted></video></div>' +
      '<p class="small muted">বারকোডটি ক্যামেরার সামনে ধরুন…</p>' +
      '<div class="acts"><button class="btn ghost" id="bcStop" type="button">' + t("cancel") + "</button></div>",
      function (m) {
        var video = $("#bcVideo", m);
        function stop() {
          stopped = true;
          if (stream) stream.getTracks().forEach(function (tr) { try { tr.stop(); } catch (e) {} });
          closeModal();
        }
        $("#bcStop", m).onclick = stop;
        navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }).then(function (st) {
          stream = st; video.srcObject = st;
          return video.play();
        }).then(function () {
          var det = new root.BarcodeDetector();
          (function loop() {
            if (stopped) return;
            det.detect(video).then(function (codes) {
              if (codes && codes.length && codes[0].rawValue) { var c = codes[0].rawValue; stop(); onCode(c); return; }
              setTimeout(loop, 250);
            }).catch(function () { setTimeout(loop, 400); });
          })();
        }).catch(function () {
          stop();
          toast("ক্যামেরা চালু হয়নি — অনুমতি দিন বা নম্বর লিখুন", true);
          scanBarcodeFallback(onCode);
        });
      });
  }
  function scanBarcodeFallback(onCode) {
    openModal("<h3>" + t("barcode") + '</h3><label>বারকোড<input id="bcManual2" inputmode="numeric"></label>' +
      '<div class="acts"><button class="btn ghost" id="bcC2" type="button">' + t("cancel") + '</button><button class="btn" id="bcG2" type="button">খুঁজুন</button></div>',
      function (m) {
        $("#bcC2", m).onclick = closeModal;
        $("#bcG2", m).onclick = function () { var c = val(m, "#bcManual2").trim(); closeModal(); if (c) onCode(c); };
      });
  }

  /* ================= PDF (canvas → JPEG → ছবি-ভিত্তিক PDF) ================= */
  function makePdfFromCanvas(canvas) {
    var jpeg = canvas.toDataURL("image/jpeg", 0.92);
    var b64 = jpeg.split(",")[1];
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    var W = 595, Hh = Math.max(200, Math.round(595 * canvas.height / canvas.width));
    var objs = [];
    function obj(n, body) { objs[n] = body; }
    obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
    obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
    obj(3, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + W + " " + Hh + "] /Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>");
    obj(5, "<< /Length 44 >>\nstream\nq\n" + W + " 0 0 " + Hh + " 0 0 cm\n/Im1 Do\nQ\nendstream");
    var enc = new TextEncoder();
    var parts = [], offsets = [0], pos = 0;
    function pushBytes(b) { parts.push(b); pos += b.length; }
    function pushStr(s) { pushBytes(enc.encode(s)); }
    pushStr("%PDF-1.4\n");
    [1, 2, 3].forEach(function (n) { offsets[n] = pos; pushStr(n + " 0 obj\n" + objs[n] + "\nendobj\n"); });
    offsets[4] = pos;
    pushStr("4 0 obj\n<< /Type /XObject /Subtype /Image /Width " + canvas.width + " /Height " + canvas.height +
      " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + bytes.length + " >>\nstream\n");
    pushBytes(bytes);
    pushStr("\nendstream\nendobj\n");
    offsets[5] = pos;
    pushStr("5 0 obj\n" + objs[5] + "\nendobj\n");
    var xrefPos = pos;
    var xref = "xref\n0 6\n0000000000 65535 f \n";
    for (var n = 1; n <= 5; n++) xref += String(offsets[n]).padStart(10, "0") + " 00000 n \n";
    pushStr(xref + "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" + xrefPos + "\n%%EOF");
    var total = parts.reduce(function (a, b) { return a + b.length; }, 0);
    var out = new Uint8Array(total), off = 0;
    parts.forEach(function (p) { out.set(p, off); off += p.length; });
    return new Blob([out], { type: "application/pdf" });
  }
  function drawLinesCanvas(title, lines, width) {
    width = width || 1240;
    var scale = 2, lineH = 34, pad = 44;
    var height = pad * 2 + 60 + lines.length * lineH + 40;
    var canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#0B2A5B"; ctx.fillRect(0, 0, width, 10);
    ctx.fillStyle = "#EA6A00"; ctx.fillRect(0, 10, width, 4);
    ctx.fillStyle = "#0B2A5B"; ctx.font = "700 34px 'Hind Siliguri', sans-serif"; ctx.textAlign = "left";
    ctx.fillText(title, pad, pad + 34);
    ctx.font = "400 24px 'Hind Siliguri', sans-serif";
    var y = pad + 84;
    lines.forEach(function (ln) {
      if (typeof ln === "string") { ctx.fillStyle = "#14213D"; ctx.fillText(ln, pad, y); }
      else if (ln.sep) { ctx.strokeStyle = "#D9E3F5"; ctx.beginPath(); ctx.moveTo(pad, y - 18); ctx.lineTo(width - pad, y - 18); ctx.stroke(); y -= 8; return; }
      else {
        ctx.fillStyle = ln.bold ? "#0B2A5B" : "#14213D";
        ctx.font = (ln.bold ? "700 " : "400 ") + "24px 'Hind Siliguri', sans-serif";
        ctx.textAlign = "left"; ctx.fillText(String(ln.l || ""), pad, y);
        if (ln.r != null) { ctx.textAlign = "right"; ctx.fillText(String(ln.r), width - pad, y); }
        ctx.font = "400 24px 'Hind Siliguri', sans-serif";
      }
      y += lineH;
    });
    ctx.fillStyle = "#5B6B8C"; ctx.font = "400 19px 'Hind Siliguri', sans-serif"; ctx.textAlign = "left";
    ctx.fillText(t("appName") + " • " + today(), pad, height - 24);
    return canvas;
  }
  function pdfDownload(title, lines, filename) {
    try {
      var blob = makePdfFromCanvas(drawLinesCanvas(title, lines));
      return N.saveFile(filename || (title + ".pdf"), blob, "application/pdf").then(function (r) {
        toast(r.ok ? "PDF সেভ হয়েছে: " + r.name : "PDF সেভ হয়নি", !r.ok);
        return r;
      });
    } catch (e) { toast("PDF তৈরি হয়নি: " + (e && e.message || e), true); return Promise.resolve({ ok: false }); }
  }
  function pdfShare(title, lines, filename, text) {
    try {
      var blob = makePdfFromCanvas(drawLinesCanvas(title, lines));
      return N.shareFile(filename || (title + ".pdf"), blob, "application/pdf", title, text || "").then(function (r) {
        if (!r.ok) toast("শেয়ার হয়নি", true);
        return r;
      });
    } catch (e) { toast("PDF তৈরি হয়নি", true); return Promise.resolve({ ok: false }); }
  }
  function printHTML(html) {
    var pa = $("#printArea");
    pa.innerHTML = html;
    document.body.classList.add("printing");
    setTimeout(function () {
      try { root.print(); } catch (e) {}
      setTimeout(function () { document.body.classList.remove("printing"); }, 600);
    }, 60);
  }
  function reportActions(title, linesFn, htmlFn, filename) {
    return '<div class="acts noprint">' +
      '<button class="btn sm" data-act="pdf" type="button">⬇ ' + t("pdf") + "</button>" +
      '<button class="btn sm ghost" data-act="print" type="button">🖨 ' + t("print") + "</button>" +
      (feat("pdfShare") ? '<button class="btn sm accent" data-act="share" type="button">↗ ' + t("share") + "</button>" : "") + "</div>";
  }
  function bindReportActions(el, title, linesFn, htmlFn, filename) {
    $all("[data-act]", el).forEach(function (b) {
      b.onclick = function () {
        var a = b.getAttribute("data-act");
        if (a === "pdf") pdfDownload(title, linesFn(), filename);
        else if (a === "share") pdfShare(title, linesFn(), filename, title);
        else if (a === "print") printHTML(htmlFn());
      };
    });
  }

  /* ================= ইনভয়েস তালিকা (ক্রয়/বিক্রয়) ================= */
  function invoiceListHTML(kind, list, q) {
    q = (q || "").trim();
    var rows = list.slice().sort(function (a, b) { return String(b.d).localeCompare(String(a.d)) || String(b.no).localeCompare(String(a.no)); });
    if (q) {
      var bills = H.searchBills(D(), q, { kind: kind });
      var ids = {};
      bills.forEach(function (b) { ids[b.id] = 1; });
      rows = rows.filter(function (o) { return ids[o.id]; });
    }
    if (!rows.length) return '<p class="empty">' + t("noData") + "</p>";
    var canCost = flag("cost") || isOwner();
    return rows.map(function (o) {
      var due = H.dueOfInvoice(D(), kind, o);
      var tot = kind === "s" ? H.st(o) + H.dlv(o) : H.st(o) + H.tc(o);
      var profit = kind === "s" && canCost ? H.invoiceProfit(D(), o) : null;
      return '<div class="list-item" data-inv="' + o.id + '"><div class="grow">' +
        '<div class="t1">' + esc(o.no) + " — " + esc(o.who || "—") + "</div>" +
        '<div class="t2">' + esc(o.d) + (o.ph ? " • " + esc(o.ph) : "") + " • মোট " + money(tot) +
        (profit != null ? ' • <span class="' + (profit >= 0 ? "ok" : "bad") + '">লাভ ' + money(profit) + "</span>" : "") + "</div></div>" +
        (Math.abs(due) > 0.004 ? '<span class="badge warn">' + t("due") + " " + money(Math.abs(due)) + "</span>" : '<span class="badge ok">পরিশোধিত</span>') +
        "</div>";
    }).join("");
  }
  function invoiceDetail(kind, id) {
    var o = (kind === "s" ? D().s : D().p).find(function (x) { return x.id === id; });
    if (!o) { toast("ইনভয়েজ পাওয়া যায়নি", true); return; }
    var due = H.dueOfInvoice(D(), kind, o);
    var canW = can(kind === "s" ? "sale" : "purchase", 2);
    var canE = canW && (flag("edit") || isOwner());
    var canD = canW && (flag("del") || isOwner());
    var rd = H.receiptData(D(), kind, o, { internal: kind === "s" && (flag("cost") || isOwner()) });
    var html = "<h3>" + esc(o.no) + " — " + esc(o.who || "") + "</h3>" +
      '<p class="small muted">' + esc(o.d) + (o.ph ? " • " + esc(o.ph) : "") + (o.ad ? " • " + esc(o.ad) : "") + "</p>" +
      tableHTML([{ t: t("productsHead") }, { t: t("qty"), num: true }, { t: t("unitPrice"), num: true }, { t: t("lineTotal"), num: true }],
        rd.lines.map(function (l) {
          return "<tr><td>" + esc(l.name) + '</td><td class="num">' + fmt(l.q) + '</td><td class="num">' + money(l.u) + '</td><td class="num">' + money(l.total) + "</td></tr>";
        })) +
      kv("পণ্যের মোট", money(rd.subtotal)) +
      (rd.discount ? kv(t("discount"), "−" + money(rd.discount)) : "") +
      (rd.dlv ? kv("ডেলিভারি চার্জ", money(rd.dlv)) : "") +
      (kind === "p" && rd.costsTotal ? kv("ক্রয় খরচ", money(rd.costsTotal)) : "") +
      (rd.retV ? kv("রিটার্ন", "−" + money(rd.retV)) : "") +
      (rd.payment ? kv("প্রদেয়", money(rd.payment.total - rd.payment.retV)) + kv("পরিশোধিত", money(rd.payment.paid)) +
        kv(t("due"), money(Math.abs(rd.payment.due)), Math.abs(rd.payment.due) > 0.004 ? "warn-t" : "ok") : "") +
      (rd.internal ? kv("লাভ/ক্ষতি", money(rd.internal.profit), rd.internal.profit >= 0 ? "ok" : "bad") : "") +
      '<div class="acts">' +
      '<button class="btn sm" id="ivView" type="button">🧾 ' + t("invoice") + "</button>" +
      (canW && Math.abs(due) > 0.004 ? '<button class="btn sm accent" id="ivPay" type="button">' + (kind === "s" ? t("receiveMoney") : t("payMoney")) + "</button>" : "") +
      (can("ret", 2) ? '<button class="btn sm ghost" id="ivRet" type="button">↩ ' + t("returnBtn") + "</button>" : "") +
      (canE ? '<button class="btn sm ghost" id="ivEdit" type="button">✎ ' + t("edit") + "</button>" : "") +
      (canD ? '<button class="btn sm danger" id="ivDel" type="button">🗑 ' + t("del") + "</button>" : "") +
      "</div>";
    openModal(html, function (m) {
      $("#ivView", m).onclick = function () { closeModal(); go("invoice", { kind: kind, id: id }); };
      var p = $("#ivPay", m); if (p) p.onclick = function () { closeModal(); paymentDialog(kind, o); };
      var r = $("#ivRet", m); if (r) r.onclick = function () { closeModal(); returnDialog(kind, o); };
      var e = $("#ivEdit", m); if (e) e.onclick = function () { closeModal(); go(kind === "s" ? "saleForm" : "purchaseForm", { editId: id }); };
      var d = $("#ivDel", m); if (d) d.onclick = function () {
        confirmDlg(o.no + " মুছবেন? এর লেনদেন ও রিটার্নও মুছে যাবে।").then(function (ok) {
          if (!ok) return;
          S.del(kind, id).then(function (res) { if (showResult(res, "মুছে ফেলা হয়েছে")) { closeModal(); rerender(); } });
        });
      };
    });
  }
  function paymentDialog(kind, o) {
    var due = H.dueOfInvoice(D(), kind, o);
    var built = H.buildPayment(D(), kind, o, { amount: Math.abs(due) });
    openModal("<h3>" + esc(built.title || (kind === "s" ? t("receiveMoney") : t("payMoney"))) + " — " + esc(o.no) + "</h3>" +
      kv(t("due"), money(Math.abs(due))) +
      '<label>' + t("date") + '<input type="date" id="payD" value="' + today() + '"></label>' +
      '<label>' + t("amount") + '<input type="number" id="payA" min="0" step="any" value="' + Math.abs(due) + '"></label>' +
      '<label>' + t("medium") + '<select id="payM">' + mediumOptions("নগদ") + "</select></label>" +
      '<div class="acts"><button class="btn ghost" id="payCancel" type="button">' + t("cancel") + '</button><button class="btn" id="payGo" type="button">' + t("save") + "</button></div>",
      function (m) {
        $("#payCancel", m).onclick = closeModal;
        $("#payGo", m).onclick = function () {
          S.addPayment(kind, o.id, { d: val(m, "#payD"), amount: numVal(m, "#payA"), medium: val(m, "#payM") })
            .then(function (res) { if (showResult(res)) { closeModal(); rerender(); scheduleReminders(); } });
        };
      });
  }
  function returnDialog(kind, o, editRet) {
    var rows = H.returnRows(D(), kind, o, editRet || null);
    if (!rows.length) { toast("ফেরত দেওয়ার মতো পণ্য নেই", true); return; }
    var cashInfo = editRet ? null : H.returnCash(D(), kind, o, 0);
    openModal("<h3>" + (editRet ? "রিটার্ন এডিট" : t("returnBtn")) + " — " + esc(o.no) + "</h3>" +
      '<label>' + t("date") + '<input type="date" id="retD" value="' + (editRet ? editRet.d : today()) + '"></label>' +
      rows.map(function (r, i) {
        var cur = editRet ? ((editRet.items.find(function (x) { return x.i === r.i; }) || {}).q || 0) : 0;
        return '<div class="item-row"><b>' + esc(r.i) + '</b><div class="small muted">সর্বোচ্চ ' + fmt(r.mx) + " • একক মূল্য " + money(r.u) + "</div>" +
          '<label>ফেরত পরিমাণ<input type="number" min="0" step="any" max="' + r.mx + '" data-ret-q="' + i + '" value="' + cur + '"></label></div>';
      }).join("") +
      '<label>কারণ / বিবরণ<input id="retNote" value="' + esc(editRet ? (editRet.note || "") : "") + '"></label>' +
      (editRet ? '<div class="alert info">এডিটে নগদ ফেরতের লেনদেন বদলাবে না।</div>' :
        '<label>নগদে ফেরত (৳)<input type="number" id="retCash" min="0" step="any" value="0"></label>' +
        '<label>' + t("medium") + '<select id="retM">' + mediumOptions("নগদ") + "</select></label>" +
        '<div class="sumbox" id="retSum"></div>') +
      '<div class="acts"><button class="btn ghost" id="retCancel" type="button">' + t("cancel") + '</button><button class="btn accent" id="retGo" type="button">' + t("save") + "</button></div>",
      function (m) {
        function refresh() {
          if (editRet) return;
          var V = 0;
          $all("[data-ret-q]", m).forEach(function (inp) {
            var r = rows[num(inp.getAttribute("data-ret-q"))];
            V += Math.min(r.mx, Math.max(0, num(inp.value))) * r.u;
          });
          V = H.round2(V);
          var c = H.returnCash(D(), kind, o, V);
          var cashInp = $("#retCash", m);
          if (document.activeElement !== cashInp) cashInp.value = c.need;
          $("#retSum", m).innerHTML =
            '<div class="line"><span>রিটার্নের মোট মূল্য</span><b>' + money(V) + "</b></div>" +
            '<div class="line"><span>বকেয়া থেকে কাটা যাবে</span><b>' + money(c.credit) + "</b></div>" +
            '<div class="line grand"><span>নগদে ফেরত</span><b>' + money(c.need) + "</b></div>";
        }
        $all("[data-ret-q]", m).forEach(function (inp) { inp.oninput = refresh; });
        refresh();
        $("#retCancel", m).onclick = closeModal;
        $("#retGo", m).onclick = function () {
          var items = $all("[data-ret-q]", m).map(function (inp) {
            return { i: rows[num(inp.getAttribute("data-ret-q"))].i, q: num(inp.value) };
          }).filter(function (x) { return x.q > 0; });
          var input = { d: val(m, "#retD"), note: val(m, "#retNote"), items: items };
          if (!editRet) { input.cash = numVal(m, "#retCash"); input.medium = val(m, "#retM"); }
          var p = editRet ? S.editReturn(editRet.id, input) : S.addReturn(kind, o.id, input);
          p.then(function (res) { if (showResult(res)) { closeModal(); rerender(); } });
        };
      });
  }

  /* ================= সাজেশন ড্রপডাউন (ছোট, ইনপুটের নিচে) =================
   * নেটিভ datalist-এর বদলে: সর্বোচ্চ ৮টি, ভিতরে স্ক্রল, বাইরে চাপ দিলে বন্ধ।
   * opts: {getItems(q)->[{label,meta,value,...}], onPick(item)} */
  var suggestDocBound = false;
  function hideAllSuggests(exceptWrap) {
    $all(".prod-suggest").forEach(function (box) {
      if (exceptWrap && exceptWrap.contains(box)) return;
      box.className = "prod-suggest hide";
    });
  }
  function bindSuggest(input, opts) {
    if (!input || input._sgBound) return;
    input._sgBound = true;
    opts = opts || {};
    var wrap = input.parentNode;
    if (!wrap || !wrap.classList || !wrap.classList.contains("prod-wrap")) {
      wrap = document.createElement("span");
      wrap.className = "prod-wrap";
      input.parentNode.insertBefore(wrap, input);
      wrap.appendChild(input);
    }
    var box = document.createElement("span");
    box.className = "prod-suggest hide";
    box.setAttribute("role", "listbox");
    wrap.appendChild(box);
    var items = [], hi = -1;
    function hide() { box.className = "prod-suggest hide"; hi = -1; }
    function pick(it) {
      if (!it) return;
      input.value = it.value != null ? it.value : it.label;
      hide();
      try { input.dispatchEvent(new Event("input", { bubbles: true })); input.dispatchEvent(new Event("change", { bubbles: true })); } catch (e) {}
      if (opts.onPick) opts.onPick(it);
    }
    function open() {
      var q = input.value || "";
      items = (opts.getItems ? opts.getItems(q) : []).slice(0, 8);
      hi = items.length ? 0 : -1;
      if (!items.length) {
        box.innerHTML = '<div class="sg-empty">' + (q ? "কিছু পাওয়া যায়নি" : "কোনো সাজেশন নেই") + "</div>";
      } else {
        box.innerHTML = items.map(function (it, i) {
          return '<button type="button" data-sg="' + i + '" class="' + (i === hi ? "on" : "") + '"><span class="sg-lb">' + esc(it.label) + "</span>" +
            (it.meta ? '<span class="sg-meta">' + esc(it.meta) + "</span>" : "") + "</button>";
        }).join("");
      }
      box.className = "prod-suggest";
    }
    function paintHi() {
      $all("[data-sg]", box).forEach(function (b, i) { b.className = i === hi ? "on" : ""; });
    }
    input.addEventListener("focus", open);
    input.addEventListener("input", open);
    input.addEventListener("keydown", function (e) {
      if (box.className.indexOf("hide") >= 0) return;
      if (e.key === "ArrowDown") { e.preventDefault(); hi = Math.min(items.length - 1, hi + 1); paintHi(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); hi = Math.max(0, hi - 1); paintHi(); }
      else if (e.key === "Enter" && hi >= 0 && items[hi]) { e.preventDefault(); pick(items[hi]); }
      else if (e.key === "Escape") hide();
    });
    box.addEventListener("pointerdown", function (e) {
      var b = e.target && e.target.closest ? e.target.closest("[data-sg]") : null;
      if (!b) return;
      e.preventDefault();
      pick(items[num(b.getAttribute("data-sg"))]);
    });
    input.addEventListener("blur", function () { setTimeout(hide, 150); });
    if (!suggestDocBound) {
      suggestDocBound = true;
      document.addEventListener("pointerdown", function (e) {
        $all(".prod-wrap").forEach(function (w) { if (!w.contains(e.target)) { var bx = w.querySelector(".prod-suggest"); if (bx) bx.className = "prod-suggest hide"; } });
      }, true);
    }
  }
  /* পণ্যের সাজেশন: নামের পাশে স্টক ও দাম */
  function bindProductSuggest(input, opts) {
    opts = opts || {};
    bindSuggest(input, {
      getItems: function (q) {
        var names = H.prodNames(D());
        var qk = H.nk(q || "");
        var m = H.calc(D(), { branchId: writeBranch() });
        var bc = q ? H.findProductByBarcode(D(), String(q).trim()) : null;
        var matched = names.filter(function (n) { return !qk || H.nk(n).indexOf(qk) >= 0; });
        if (bc && matched.indexOf(bc.n) < 0) matched.unshift(bc.n);
        return matched.slice(0, 8).map(function (n) {
          var e = H.calcEntry(m, n);
          var pr = H.prod(D(), n) || (D().k || []).find(function (x) { return H.nk(x.n) === H.nk(n); }) || null;
          var left = e ? e.left : 0;
          var price = pr && num(pr.sp) > 0 ? money(pr.sp) : (e && e.avg ? money(e.avg) : "");
          var meta = "স্টক: " + fmt(left) + (pr && pr.unit ? " " + pr.unit : "") + (price ? " • দাম: " + price : "");
          return { label: n, meta: meta, value: n, product: pr };
        });
      },
      onPick: function (it) { if (opts.onPick) opts.onPick(it); }
    });
  }

  /* ================= ক্রয়/বিক্রয় ফর্ম ================= */
  function partyPickerHTML(prefix, kind, cur) {
    cur = cur || {};
    return '<label>' + (kind === "s" ? t("customer") : t("supplier")) +
      '<input id="' + prefix + 'Who" value="' + esc(cur.who || "") + '" placeholder="নাম লিখুন বা মোবাইল দিয়ে খুঁজুন" autocomplete="off"></label>' +
      '<div id="' + prefix + 'PartyHits" class="small"></div>' +
      '<div class="row"><label>' + t("mobile") + '<input id="' + prefix + 'Ph" type="tel" inputmode="tel" value="' + esc(cur.ph || "") + '"></label>' +
      '<label>' + t("address") + '<input id="' + prefix + 'Ad" value="' + esc(cur.ad || "") + '"></label></div>';
  }
  function bindPartyPicker(el, prefix, kind) {
    var who = $("#" + prefix + "Who", el), ph = $("#" + prefix + "Ph", el), ad = $("#" + prefix + "Ad", el);
    var hits = $("#" + prefix + "PartyHits", el);
    bindSuggest(who, {
      getItems: function (q) {
        return H.searchParties(D(), q || "", { kind: kind, limit: 8 }).map(function (p) {
          return { label: p.name, meta: (p.ph || "") + (p.due ? " • বকেয়া " + money(Math.abs(p.due)) : ""), value: p.name, party: p };
        });
      },
      onPick: function (it) { if (it.party) { ph.value = it.party.ph || ""; ad.value = it.party.ad || ""; } }
    });
    function refreshHits(q) {
      var parties = H.searchParties(D(), q || "", { kind: kind, limit: 12 });
      if (q && H.normPhone(q).length >= 3) {
        hits.innerHTML = parties.length ? parties.map(function (p, i) {
          return '<button type="button" class="btn ghost sm" data-party="' + i + '" style="margin:2px">' + esc(p.name) + " • " + esc(p.ph) + "</button>";
        }).join("") : '<span class="muted">এই নম্বরে কেউ নেই — নতুন নাম লিখুন</span>';
        $all("[data-party]", hits).forEach(function (b) {
          b.onclick = function () {
            var p = parties[num(b.getAttribute("data-party"))];
            who.value = p.name; ph.value = p.ph || ""; ad.value = p.ad || ""; hits.innerHTML = "";
          };
        });
      } else hits.innerHTML = "";
    }
    who.addEventListener("input", function () { refreshHits(who.value); });
    who.addEventListener("change", function () {
      var p = H.searchParties(D(), who.value, { kind: kind }).find(function (x) { return H.nk(x.name) === H.nk(who.value); });
      if (p) { if (!ph.value) ph.value = p.ph || ""; if (!ad.value) ad.value = p.ad || ""; }
    });
    ph.addEventListener("input", function () { if (H.normPhone(ph.value).length >= 4) refreshHits(ph.value); });
  }
  function itemRowHTML(kind, it, idx) {
    it = it || { i: "", q: "", u: "", d: 0 };
    var stock = it.i ? H.stockOf(D(), it.i, writeBranch()) : null;
    return '<div class="item-row" data-item="' + idx + '">' +
      '<div class="row"><label style="flex:2 1 180px">পণ্য<input data-f="i" value="' + esc(it.i) + '" placeholder="পণ্যের নাম" autocomplete="off"></label>' +
      (feat("barcode") ? '<button type="button" class="btn ghost sm rm" data-scan="1" title="' + t("barcode") + '">▦</button>' : "") +
      '<button type="button" class="btn ghost sm rm" data-rm="1">✕</button></div>' +
      '<div class="row"><label>' + t("qty") + '<input data-f="q" type="number" min="0" step="any" value="' + esc(it.q) + '"></label>' +
      '<label>' + t("unitPrice") + '<input data-f="u" type="number" min="0" step="any" value="' + esc(it.u) + '"></label>' +
      '<label>' + t("discount") + '<input data-f="dv" type="number" min="0" step="any" value="' + esc(it.dv != null ? it.dv : (it.d || "")) + '"></label>' +
      '<label>ধরন<select data-f="du"><option value="৳"' + (it.du === "%" ? "" : " selected") + ">৳</option><option value=\"%\"" + (it.du === "%" ? " selected" : "") + ">%</option></select></label></div>" +
      '<div class="small" data-meta="1">' + (stock != null ? "স্টক: " + fmt(stock) : "") + '</div><div class="small bad" data-warn="1"></div></div>';
  }
  function costRowHTML(c, idx) {
    c = c || { n: "", a: "" };
    return '<div class="item-row" data-cost="' + idx + '"><div class="row">' +
      '<label style="flex:2 1 160px">খাত<select data-f="n"><option value="">— খাত বাছুন —</option>' + headOptions(c.n) + "</select></label>" +
      '<label>' + t("amount") + '<input data-f="a" type="number" min="0" step="any" value="' + esc(c.a) + '"></label>' +
      '<button type="button" class="btn ghost sm rm" data-rm="1">✕</button></div></div>';
  }
  function readItems(el) {
    return $all("[data-item]", el).map(function (row) {
      var g = function (f) { var n = row.querySelector('[data-f="' + f + '"]'); return n ? n.value : ""; };
      return H.makeLineItem(H.nm(g("i")), num(g("q")), num(g("u")), num(g("dv")), g("du") === "%");
    }).filter(function (x) { return x.i && x.q > 0; });
  }
  function readCosts(el) {
    return $all("[data-cost]", el).map(function (row) {
      var n = row.querySelector('[data-f="n"]'), a = row.querySelector('[data-f="a"]');
      return { n: n ? n.value : "", a: num(a ? a.value : 0) };
    }).filter(function (x) { return x.a > 0; });
  }
  function invoiceForm(kind, editId, prefill) {
    var isS = kind === "s";
    var editing = editId ? (isS ? D().s : D().p).find(function (x) { return x.id === editId; }) : null;
    var cur = editing || prefill || {};
    var items = (cur.items && cur.items.length ? cur.items : [{ i: "", q: "", u: "", d: 0 }]);
    if (prefill && prefill.barcodeProduct) items = [{ i: prefill.barcodeProduct, q: 1, u: (H.prod(D(), prefill.barcodeProduct) || {}).sp || "", d: 0 }];
    if (prefill && prefill.items) items = prefill.items;
    var costs = (cur.costs && cur.costs.length ? cur.costs : []);
    var prefix = isS ? "s" : "p";
    return { editing: editing, cur: cur, items: items, costs: costs, prefix: prefix };
  }
  function invoiceFormHTML(kind, st) {
    var isS = kind === "s", cur = st.cur, prefix = st.prefix;
    var branchSel = H.hasBranches(D()) && feat("branches")
      ? '<label>' + t("branch") + '<select id="' + prefix + 'Branch">' + branchOptions(H.branchOf(cur) || writeBranch(), false) + "</select></label>" : "";
    return (st.editing ? '<div class="alert info">এডিট হচ্ছে: <b>' + esc(st.editing.no) + "</b></div>" : "") +
      '<div class="row"><label>' + t("date") + '<input type="date" id="' + prefix + 'D" value="' + esc(cur.d || today()) + '"></label>' + branchSel + "</div>" +
      partyPickerHTML(prefix, kind, cur) +
      "<h3>" + t("productsHead") + '</h3><div id="' + prefix + 'Items">' +
      st.items.map(function (it, i) { return itemRowHTML(kind, it, i); }).join("") + "</div>" +
      '<button type="button" class="btn ghost sm" id="' + prefix + 'AddItem">' + t("addProduct") + "</button>" +
      "<h3>" + (isS ? t("saleCosts") : t("purchaseCosts")) + '</h3><div id="' + prefix + 'Costs">' +
      st.costs.map(function (c, i) { return costRowHTML(c, i); }).join("") + "</div>" +
      '<button type="button" class="btn ghost sm" id="' + prefix + 'AddCost">' + t("addCost") + "</button>" +
      '<div class="row"><label>' + t("discount") + '<input type="number" id="' + prefix + 'Dv" min="0" step="any" value="' + esc(cur.dc != null ? cur.dc : "") + '"></label>' +
      '<label>' + t("discountType") + '<select id="' + prefix + 'Du"><option value="৳">' + t("taka") + '</option><option value="%">' + t("percent") + "</option></select></label></div>" +
      (isS && feat("deliveryCharge") ? '<label>' + t("deliveryCharge") + '<input type="number" id="sDlv" min="0" step="any" value="' + esc(cur.dlv || "") + '"></label>' : "") +
      '<label>' + t("dueDate") + '<input type="date" id="' + prefix + 'Due" value="' + esc(cur.dueDate || "") + '"></label>' +
      (st.editing ? "" :
        '<div class="row"><label>' + (isS ? "প্রাপ্ত টাকা (৳)" : "পরিশোধ করেছেন (৳)") + '<input type="number" id="' + prefix + 'Paid" min="0" step="any" value="' + esc(cur.paid != null ? cur.paid : "") + '"></label>' +
        '<label>' + (isS ? "কোন মাধ্যমে পেলেন" : "কোন মাধ্যমে দিলেন") + '<select id="' + prefix + 'Pm">' + mediumOptions("নগদ") + "</select></label>" +
        (isS ? '<label>বিক্রির খরচ কোথা থেকে দিলেন<select id="sCm">' + mediumOptions("নগদ") + "</select></label>" : "") +
        '<label>&nbsp;<button type="button" class="btn ghost sm" id="' + prefix + 'Full">' + t("fullPay") + "</button></label></div>") +
      '<div class="sumbox" id="' + prefix + 'Sum"></div>' +
      '<div id="' + prefix + 'Msg" class="bad small"></div>' +
      '<button type="button" class="btn block accent" id="' + prefix + 'Save">' + (isS ? "বিক্রয় ইনভয়েজ সংরক্ষণ" : "ক্রয় ইনভয়েজ সংরক্ষণ") + "</button>" +
      (st.editing ? '<div class="acts"><button type="button" class="btn ghost" id="' + prefix + 'CancelEdit">' + t("cancel") + "</button></div>" : "");
  }
  function bindInvoiceForm(el, kind, st, onDone) {
    var isS = kind === "s", prefix = st.prefix;
    bindPartyPicker(el, prefix, kind);
    var itemsBox = $("#" + prefix + "Items", el), costsBox = $("#" + prefix + "Costs", el);
    function draft() {
      var items = readItems(el), costs = readCosts(el);
      var dc = H.invoiceDiscount(numVal(el, "#" + prefix + "Dv"), val(el, "#" + prefix + "Du") === "%", H.tv({ items: items }));
      return { items: items, costs: costs, dc: dc, dlv: isS ? numVal(el, "#sDlv") : 0 };
    }
    function refresh() {
      var d = draft();
      var tot = H.invoiceTotals(d);
      var html = '<div class="line"><span>পণ্যের মোট</span><b>' + money(tot.tv) + "</b></div>" +
        (tot.tdc ? '<div class="line"><span>মোট ডিসকাউন্ট</span><b>−' + money(tot.tdc) + "</b></div>" : "");
      if (isS) {
        html += (tot.dlv ? '<div class="line"><span>ডেলিভারি চার্জ</span><b>' + money(tot.dlv) + "</b></div>" : "") +
          '<div class="line grand"><span>ক্রেতার প্রদেয়</span><b>' + money(tot.salePayable) + "</b></div>";
        if (flag("cost") || isOwner()) {
          var cg = H.saleCogs({ items: d.items }, H.calc(D()));
          var profit = tot.st + tot.dlv - cg - tot.tc;
          html += '<div class="line"><span>ক্রয়মূল্য</span><b>' + money(cg) + '</b></div><div class="line"><span>বিক্রির খরচ</span><b>' + money(tot.tc) +
            '</b></div><div class="line"><span>লাভ/ক্ষতি</span><b class="' + (profit >= 0 ? "ok" : "bad") + '">' + money(profit) + "</b></div>";
        }
        if (feat("belowCostWarn")) {
          var warns = H.belowCostWarnings(D(), d);
          if (warns.length) html += warns.map(function (w) { return '<div class="line"><span class="warn-t">⚠ ' + esc(w.msg) + "</span></div>"; }).join("");
        }
      } else {
        html += '<div class="line"><span>ক্রয় খরচ</span><b>' + money(tot.tc) + '</b></div><div class="line grand"><span>মোট ব্যয় (প্রদেয়)</span><b>' + money(tot.purchasePayable) + "</b></div>";
      }
      if (!st.editing) {
        var paid = numVal(el, "#" + prefix + "Paid");
        var payable = isS ? tot.salePayable : tot.purchasePayable;
        html += '<div class="line"><span>বাকি থাকবে</span><b>' + money(Math.max(0, payable - paid)) + "</b></div>";
      }
      $("#" + prefix + "Sum", el).innerHTML = html;
      $all("[data-item]", el).forEach(function (row) {
        var nameInp = row.querySelector('[data-f="i"]');
        var meta = row.querySelector("[data-meta]"), warn = row.querySelector("[data-warn]");
        var name = H.canon(nameInp.value, H.prodNames(D()));
        var known = H.prodNames(D()).some(function (n) { return H.nk(n) === H.nk(nameInp.value); });
        if (name && known) {
          var left = H.stockOf(D(), name, writeBranch());
          var pr = H.prod(D(), name);
          meta.textContent = "স্টক: " + fmt(left) + (pr && pr.unit ? " " + pr.unit : "") + (pr && pr.altUnit ? " • বিকল্প একক: " + pr.altUnit + " (১ " + (pr.unit || "") + " = " + fmt(pr.conversion) + " " + pr.altUnit + ")" : "");
          var q = num(row.querySelector('[data-f="q"]').value);
          warn.textContent = isS && q > left ? "⚠ স্টক কম: আছে " + fmt(left) : "";
        } else { meta.textContent = ""; warn.textContent = ""; }
      });
    }
    function bindRow(row) {
      $all("input,select", row).forEach(function (inp) { inp.addEventListener("input", refresh); inp.addEventListener("change", refresh); });
      var rm = row.querySelector("[data-rm]");
      if (rm) rm.onclick = function () { row.remove(); refresh(); };
      var sc = row.querySelector("[data-scan]");
      if (sc) sc.onclick = function () {
        scanBarcode(function (code) {
          var p = H.findProductByBarcode(D(), code);
          if (!p) { toast("এই বারকোডের পণ্য পাওয়া যায়নি", true); return; }
          row.querySelector('[data-f="i"]').value = p.n;
          var u = row.querySelector('[data-f="u"]');
          if (!num(u.value) && p.sp) u.value = p.sp;
          var q = row.querySelector('[data-f="q"]');
          if (!num(q.value)) q.value = 1;
          refresh();
        });
      };
      var nameInp = row.querySelector('[data-f="i"]');
      if (nameInp) {
        bindProductSuggest(nameInp);
        nameInp.addEventListener("change", function () {
          var pr = H.prod(D(), H.canon(nameInp.value, H.prodNames(D()))) || (D().k || []).find(function (x) { return H.nk(x.n) === H.nk(nameInp.value); });
          var u = row.querySelector('[data-f="u"]');
          if (pr && isS && !num(u.value) && pr.sp) u.value = pr.sp;
          refresh();
        });
      }
    }
    $all("[data-item]", el).forEach(bindRow);
    $all("[data-cost]", el).forEach(bindRow);
    $("#" + prefix + "AddItem", el).onclick = function () {
      var div = document.createElement("div");
      div.innerHTML = itemRowHTML(kind, {}, $all("[data-item]", el).length);
      var row = div.firstChild; itemsBox.appendChild(row); bindRow(row); refresh();
      var inp = row.querySelector('[data-f="i"]'); if (inp) inp.focus();
    };
    $("#" + prefix + "AddCost", el).onclick = function () {
      var div = document.createElement("div");
      div.innerHTML = costRowHTML({}, $all("[data-cost]", el).length);
      var row = div.firstChild; costsBox.appendChild(row); bindRow(row); refresh();
    };
    ["Dv", "Du", "Paid", "Dlv"].forEach(function (suf) {
      var n = $("#" + prefix + suf, el) || $("#s" + suf, el);
      if (n) { n.addEventListener("input", refresh); n.addEventListener("change", refresh); }
    });
    var full = $("#" + prefix + "Full", el);
    if (full) full.onclick = function () {
      var tot = H.invoiceTotals(draft());
      $("#" + prefix + "Paid", el).value = isS ? tot.salePayable : tot.purchasePayable;
      refresh();
    };
    var cancel = $("#" + prefix + "CancelEdit", el);
    if (cancel) cancel.onclick = function () { back(); };
    $("#" + prefix + "Save", el).onclick = function () {
      var d = draft();
      var input = {
        d: val(el, "#" + prefix + "D") || today(),
        who: val(el, "#" + prefix + "Who"), ph: val(el, "#" + prefix + "Ph"), ad: val(el, "#" + prefix + "Ad"),
        items: d.items, costs: d.costs,
        dv: numVal(el, "#" + prefix + "Dv"), du: val(el, "#" + prefix + "Du"),
        dueDate: val(el, "#" + prefix + "Due") || "",
        branchId: val(el, "#" + prefix + "Branch") || writeBranch()
      };
      if (isS) input.dlv = d.dlv;
      var btn = $("#" + prefix + "Save", el); btn.disabled = true;
      var p;
      if (st.editing) {
        if (isS) input.scm = "নগদ";
        p = isS ? S.editSale(st.editing.id, input) : S.editPurchase(st.editing.id, input);
      } else {
        input.paid = numVal(el, "#" + prefix + "Paid");
        if (isS) { input.spm = val(el, "#sPm"); input.scm = val(el, "#sCm"); }
        else input.pm = val(el, "#pPm");
        if (st.cur && st.cur.src) input.src = st.cur.src;
        if (st.cur && st.cur.webOrderId) input.webOrderId = st.cur.webOrderId;
        p = isS ? S.addSale(input) : S.addPurchase(input);
      }
      p.then(function (res) {
        btn.disabled = false;
        if (showResult(res)) {
          scheduleReminders();
          if (onDone) onDone(res);
          else if (res.invoice) { go("invoice", { kind: kind, id: res.invoice.id }, true); }
          else back();
        } else {
          $("#" + prefix + "Msg", el).textContent = ((res.errors || []).map(function (x) { return x.msg; }).join(" "));
        }
      }).catch(function (e) { btn.disabled = false; toast(String(e && e.message || e), true); });
    };
    refresh();
  }

  screen("purchase", "purchase", function (el) {
    el.innerHTML =
      '<div class="fab-row">' + (can("purchase", 2) ? '<button class="btn" id="pNew" type="button">＋ ' + t("newPurchase") + "</button>" : "") +
      (feat("purchaseOrders") && can("orders", 1) ? '<button class="btn ghost" id="pPO" type="button">📋 ' + t("purchaseOrders") + "</button>" : "") +
      (can("stock", 2) ? '<button class="btn ghost" id="pImport" type="button">⬆ Excel/CSV</button>' : "") + "</div>" +
      '<label>বিল নম্বর / নাম / মোবাইল দিয়ে খুঁজুন<input id="pQ" type="search" placeholder="P-0001 / নাম / 017…"></label>' +
      '<div class="card"><h3>ক্রয় ইনভয়েজের তালিকা</h3><div id="pList">' + invoiceListHTML("p", D().p) + "</div></div>";
    var n = $("#pNew", el); if (n) n.onclick = function () { go("purchaseForm", {}); };
    var po = $("#pPO", el); if (po) po.onclick = function () { go("purchaseOrders", {}); };
    var im = $("#pImport", el); if (im) im.onclick = function () { go("importProducts", {}); };
    $("#pQ", el).addEventListener("input", function (e) {
      $("#pList", el).innerHTML = invoiceListHTML("p", D().p, e.target.value);
      bindInvList(el, "p");
    });
    bindInvList(el, "p");
  });
  function bindInvList(el, kind) {
    $all("[data-inv]", el).forEach(function (n) {
      n.onclick = function () { invoiceDetail(kind, n.getAttribute("data-inv")); };
    });
  }
  screen("purchaseForm", function (p) { return p && p.editId ? "ক্রয় এডিট" : t("newPurchase"); }, function (el, params) {
    if (!can("purchase", 2)) { el.innerHTML = '<div class="alert bad">ক্রয় করার অনুমতি নেই।</div>'; return; }
    var st = invoiceForm("p", params.editId, params.prefill);
    el.innerHTML = '<div class="card"><h2>' + (st.editing ? "ক্রয় এডিট" : t("newPurchase")) + "</h2>" + invoiceFormHTML("p", st) + "</div>";
    bindInvoiceForm(el, "p", st, params.onDone || null);
  });
  screen("sale", "sale", function (el) {
    el.innerHTML =
      '<div class="fab-row">' + (can("sale", 2) ? '<button class="btn accent" id="sNew" type="button">＋ ' + t("newSale") + "</button>" : "") +
      (feat("quotations") && can("orders", 1) ? '<button class="btn ghost" id="sQ" type="button">📄 ' + t("quotations") + "</button>" : "") +
      (feat("challans") && can("orders", 1) ? '<button class="btn ghost" id="sCh" type="button">🚚 ' + t("challans") + "</button>" : "") +
      (feat("webOrders") && can("orders", 1) ? '<button class="btn ghost" id="sWeb" type="button">🌐 ' + t("webOrders") + "</button>" : "") + "</div>" +
      '<label>বিল নম্বর / নাম / মোবাইল দিয়ে খুঁজুন<input id="sQ2" type="search" placeholder="S-0001 / নাম / 018…"></label>' +
      '<div class="card"><h3>বিক্রয় ইনভয়েজের তালিকা</h3><div id="sList">' + invoiceListHTML("s", D().s) + "</div></div>";
    var n = $("#sNew", el); if (n) n.onclick = function () { go("saleForm", {}); };
    var q = $("#sQ", el); if (q) q.onclick = function () { go("quotations", {}); };
    var ch = $("#sCh", el); if (ch) ch.onclick = function () { go("challans", {}); };
    var w = $("#sWeb", el); if (w) w.onclick = function () { go("webOrders", {}); };
    $("#sQ2", el).addEventListener("input", function (e) {
      $("#sList", el).innerHTML = invoiceListHTML("s", D().s, e.target.value);
      bindInvList(el, "s");
    });
    bindInvList(el, "s");
  });
  screen("saleForm", function (p) { return p && p.editId ? "বিক্রয় এডিট" : t("newSale"); }, function (el, params) {
    if (!can("sale", 2)) { el.innerHTML = '<div class="alert bad">বিক্রয় করার অনুমতি নেই।</div>'; return; }
    var st = invoiceForm("s", params.editId, params.prefill || params);
    el.innerHTML = '<div class="card"><h2>' + (st.editing ? "বিক্রয় এডিট" : t("newSale")) + "</h2>" + invoiceFormHTML("s", st) + "</div>";
    bindInvoiceForm(el, "s", st, params.onDone || null);
  });

  /* ================= ইনভয়েস প্রিভিউ ================= */
  function invoiceLines(kind, o) {
    var rd = H.receiptData(D(), kind, o, {});
    var lines = [{ l: rd.shop.name, r: rd.title, bold: true }];
    if (rd.shop.addr) lines.push(rd.shop.addr);
    if (rd.shop.ph) lines.push("মোবাইল: " + rd.shop.ph);
    lines.push({ sep: true });
    lines.push({ l: "নম্বর: " + rd.no, r: "তারিখ: " + rd.d });
    lines.push({ l: (kind === "s" ? "ক্রেতা" : "সরবরাহকারী") + ": " + rd.who, r: rd.ph });
    if (rd.ad && rd.ad !== "—") lines.push("ঠিকানা: " + rd.ad);
    lines.push({ sep: true });
    rd.lines.forEach(function (l) {
      lines.push({ l: l.name + "  ×" + fmt(l.q) + (l.unit ? " " + l.unit : "") + "  @" + money(l.u), r: money(l.total) });
    });
    lines.push({ sep: true });
    lines.push({ l: "পণ্যের মোট", r: money(rd.subtotal) });
    if (rd.discount) lines.push({ l: t("discount"), r: "−" + money(rd.discount) });
    if (rd.dlv) lines.push({ l: "ডেলিভারি চার্জ", r: money(rd.dlv) });
    if (kind === "p") rd.costs.forEach(function (c) { lines.push({ l: c.n, r: money(c.a) }); });
    if (rd.retV) lines.push({ l: "রিটার্ন", r: "−" + money(rd.retV) });
    lines.push({ l: "সর্বমোট", r: money(rd.grandTotal), bold: true });
    if (rd.payment) {
      lines.push({ l: "পরিশোধিত", r: money(rd.payment.paid) });
      lines.push({ l: t("due"), r: money(Math.abs(rd.payment.due)), bold: Math.abs(rd.payment.due) > 0.004 });
    }
    var foot = (settings().receipt || {}).footerText;
    if (foot) lines.push(foot);
    return lines;
  }
  function invoicePaperHTML(kind, o) {
    var rd = H.receiptData(D(), kind, o, {});
    var small = rd.receiptType === "small" || (settings().receipt || {}).type === "small";
    return '<div class="paper' + (small ? " small" : "") + '">' +
      "<h2>" + esc(rd.shop.name) + "</h2>" +
      (rd.shop.addr ? "<p>" + esc(rd.shop.addr) + "</p>" : "") +
      (rd.shop.ph ? "<p>মোবাইল: " + esc(rd.shop.ph) + "</p>" : "") +
      "<h3>" + esc(rd.title) + "</h3>" +
      kv("নম্বর", esc(rd.no)) + kv(t("date"), esc(rd.d)) +
      kv(kind === "s" ? "ক্রেতা" : "সরবরাহকারী", esc(rd.who)) + kv(t("mobile"), esc(rd.ph)) +
      (rd.ad && rd.ad !== "—" ? kv(t("address"), esc(rd.ad)) : "") +
      tableHTML([{ t: t("productsHead") }, { t: t("qty"), num: true }, { t: t("unitPrice"), num: true }, { t: t("lineTotal"), num: true }],
        rd.lines.map(function (l) {
          return "<tr><td>" + esc(l.name) + '</td><td class="num">' + fmt(l.q) + (l.unit ? " " + esc(l.unit) : "") + '</td><td class="num">' + money(l.u) + '</td><td class="num">' + money(l.total) + "</td></tr>";
        })) +
      kv("পণ্যের মোট", money(rd.subtotal)) +
      (rd.discount ? kv(t("discount"), "−" + money(rd.discount)) : "") +
      (rd.dlv ? kv("ডেলিভারি চার্জ", money(rd.dlv)) : "") +
      (kind === "p" ? rd.costs.map(function (c) { return kv(c.n, money(c.a)); }).join("") : "") +
      (rd.retV ? kv("রিটার্ন", "−" + money(rd.retV)) : "") +
      '<div class="kv"><span><b>সর্বমোট</b></span><b>' + money(rd.grandTotal) + "</b></div>" +
      (rd.payment ? kv("পরিশোধিত", money(rd.payment.paid)) + kv(t("due"), money(Math.abs(rd.payment.due))) : "") +
      ((settings().receipt || {}).footerText ? "<p>" + esc(settings().receipt.footerText) + "</p>" : "") +
      "</div>";
  }
  screen("invoice", "invoice", function (el, params) {
    var kind = params.kind || "s";
    var o = (kind === "s" ? D().s : D().p).find(function (x) { return x.id === params.id; });
    if (!o) { el.innerHTML = '<div class="alert bad">ইনভয়েজ পাওয়া যায়নি</div>'; return; }
    var due = H.dueOfInvoice(D(), kind, o);
    var canW = can(kind === "s" ? "sale" : "purchase", 2);
    el.innerHTML = invoicePaperHTML(kind, o) +
      '<div class="acts noprint">' +
      '<button class="btn" id="invPdf" type="button">⬇ ' + t("pdf") + "</button>" +
      '<button class="btn ghost" id="invPrint" type="button">🖨 ' + t("print") + "</button>" +
      (feat("pdfShare") ? '<button class="btn accent" id="invShare" type="button">↗ ' + t("share") + "</button>" : "") +
      (o.ph ? '<button class="btn ghost" id="invWa" type="button">WhatsApp</button>' : "") +
      (o.ph && feat("sms") ? '<button class="btn ghost" id="invSms" type="button">SMS</button>' : "") +
      "</div>" +
      '<div class="acts noprint">' +
      (canW && Math.abs(due) > 0.004 ? '<button class="btn accent" id="invPay" type="button">' + (kind === "s" ? t("receiveMoney") : t("payMoney")) + "</button>" : "") +
      (can("ret", 2) ? '<button class="btn ghost" id="invRet" type="button">↩ ' + t("returnBtn") + "</button>" : "") +
      '<button class="btn ghost" id="invBack" type="button">' + t("back") + "</button></div>";
    $("#invPdf", el).onclick = function () { pdfDownload(o.no, invoiceLines(kind, o), o.no + ".pdf"); };
    $("#invPrint", el).onclick = function () { printHTML(invoicePaperHTML(kind, o)); };
    var sh = $("#invShare", el);
    if (sh) sh.onclick = function () { pdfShare(o.no, invoiceLines(kind, o), o.no + ".pdf", o.no + " — " + (o.who || "")); };
    var wa = $("#invWa", el);
    if (wa) wa.onclick = function () {
      var rd = H.receiptData(D(), kind, o, {});
      var txt = rd.shop.name + "\n" + rd.title + " " + rd.no + "\nসর্বমোট: " + money(rd.grandTotal) +
        (rd.payment ? "\nপরিশোধিত: " + money(rd.payment.paid) + "\nবকেয়া: " + money(Math.abs(rd.payment.due)) : "");
      root.open(H.whatsappLink(o.ph, txt), "_blank");
    };
    var sms = $("#invSms", el);
    if (sms) sms.onclick = function () {
      var rd = H.receiptData(D(), kind, o, {});
      var txt = rd.shop.name + " " + rd.no + " সর্বমোট " + money(rd.grandTotal) + (rd.payment ? " বকেয়া " + money(Math.abs(rd.payment.due)) : "");
      root.location.href = "sms:" + H.phoneIntl(o.ph) + "?body=" + encodeURIComponent(txt);
    };
    var pay = $("#invPay", el); if (pay) pay.onclick = function () { paymentDialog(kind, o); };
    var ret = $("#invRet", el); if (ret) ret.onclick = function () { returnDialog(kind, o); };
    $("#invBack", el).onclick = function () { back(); };
  });

  /* ================= রিপোর্ট ================= */
  screen("reports", "reports", function (el) {
    if (!can("report", 1)) { el.innerHTML = '<div class="alert bad">রিপোর্ট দেখার অনুমতি নেই।</div>'; return; }
    var items = [
      ["reportRange", "🗓", t("rangeReport"), "তারিখ বেছে লাভ-ক্ষতি"],
      ["reportPL", "📈", t("profitLoss"), "আয়, ব্যয় ও নিট লাভ"],
      ["reportPosition", "🏦", t("position"), "সম্পদ, দেনা ও নিট সম্পদ"],
      ["reportSales", "🧾", t("salesReport"), "ইনভয়েজভিত্তিক আয়-ব্যয়"],
      ["reportPurchases", "🛒", t("purchaseReport"), "ক্রয়ের ইনভয়েজ ও বকেয়া"],
      ["reportProducts", "🏆", t("productProfit"), "কোন পণ্যে কত লাভ"],
      ["reportStock", "📦", t("stockReport"), "স্টক ও মূল্যায়ন"]
    ];
    if (feat("cashflow")) items.splice(3, 0, ["reportCashflow", "💸", t("cashflow"), "টাকার আসা-যাওয়া"]);
    el.innerHTML = '<div class="menu-grid">' + items.map(function (it) {
      return '<button type="button" class="menu-item" data-go="' + it[0] + '"><span class="ic">' + it[1] + '</span><span class="lb">' + esc(it[2]) + '</span><div class="ds">' + esc(it[3]) + "</div></button>";
    }).join("") + "</div>";
    $all("[data-go]", el).forEach(function (b) { b.onclick = function () { go(b.getAttribute("data-go"), {}); }; });
  });
  function plLines(pl) {
    var lines = [{ l: "সময়কাল", r: (pl.from || "শুরু") + " → " + (pl.to || "আজ"), bold: true }, { sep: true }];
    lines.push({ l: "মোট বিক্রয়", r: money(pl.rev) });
    if (pl.sdc) lines.push({ l: "দেওয়া ডিসকাউন্ট (তথ্য)", r: money(pl.sdc) });
    if (pl.srv) lines.push({ l: "বিক্রয় রিটার্ন", r: "−" + money(pl.srv) });
    lines.push({ l: "নিট বিক্রয়", r: money(pl.revN) });
    if (pl.dlvIncome) lines.push({ l: "ডেলিভারি চার্জ আয়", r: money(pl.dlvIncome) });
    lines.push({ l: "বিক্রিত পণ্যের ক্রয়মূল্য", r: "−" + money(pl.cogsN) });
    lines.push({ l: "গ্রস মুনাফা", r: money(pl.gp), bold: true });
    if (pl.loss) lines.push({ l: "স্টক ক্ষতি (সমন্বয়)", r: "−" + money(pl.loss) });
    if (pl.dep > 0.004) lines.push({ l: "অবচয়", r: "−" + money(pl.dep) });
    if (Math.abs(pl.dg) > 0.004) lines.push({ l: "সম্পদ বিক্রি/বাতিল লাভ-ক্ষতি", r: money(pl.dg) });
    lines.push({ l: "বিক্রয় ইনভয়েজের খরচ", r: "−" + money(pl.sc) });
    Object.keys(pl.byCat || {}).forEach(function (c) { lines.push({ l: c, r: "−" + money(pl.byCat[c]) }); });
    lines.push({ l: "মোট অন্যান্য খরচ", r: "−" + money(pl.exTot) });
    lines.push({ sep: true });
    lines.push({ l: "নিট লাভ/ক্ষতি", r: money(pl.net), bold: true });
    lines.push({ sep: true });
    lines.push({ l: "এই সময়ে ক্রয় (তথ্য)", r: money(pl.purchasesTotal) });
    lines.push({ l: "বর্তমান স্টকের মূল্য (তথ্য)", r: money(pl.stockVal) });
    return lines;
  }
  function plHTML(pl) {
    var rows = plLines(pl).filter(function (l) { return typeof l === "object" && !l.sep; }).map(function (l) {
      return "<tr" + (l.bold ? ' class="total"' : "") + "><td>" + esc(l.l) + '</td><td class="num">' + esc(l.r) + "</td></tr>";
    });
    return '<div class="paper"><h2>' + t("profitLoss") + "</h2><p>" + esc(H.shopInfo(D()).name) + "</p>" +
      tableHTML([{ t: "খাত" }, { t: t("amount"), num: true }], rows) + "</div>";
  }
  function renderPLInto(el, title) {
    var pl = H.profitLoss(D(), App.range.from, App.range.to, { branchId: branchId() });
    var mc = H.monthlyComparison(D(), App.range.from, App.range.to, { branchId: branchId() });
    el.querySelector("#repBody").innerHTML =
      '<div class="card">' + plHTML(pl).replace('class="paper"', 'class="paper" style="border:0;padding:0"') + "</div>" +
      '<div class="card"><h3>মাসভিত্তিক তুলনা</h3>' +
      tableHTML([{ t: "মাস" }, { t: "বিক্রি", num: true }, { t: "লাভ", num: true }, { t: "আগের মাস থেকে", num: true }],
        mc.map(function (m) {
          return "<tr><td>" + esc(m.month) + '</td><td class="num">' + money(m.rev) + '</td><td class="num">' + money(m.net) +
            '</td><td class="num">' + (m.delta == null ? "—" : (m.delta >= 0 ? "▲ " : "▼ ") + money(Math.abs(m.delta))) + "</td></tr>";
        })) + "</div>";
    return pl;
  }
  screen("reportRange", "rangeReport", function (el) {
    el.innerHTML = rangeBar("rr") + '<div id="repBody"></div>' + reportActions(t("rangeReport"));
    var pl = renderPLInto(el);
    bindRange(el, "rr", function () { pl = renderPLInto(el); });
    bindReportActions(el, t("rangeReport"), function () { return plLines(pl); }, function () { return plHTML(pl); }, "range-report.pdf");
  });
  screen("reportPL", "profitLoss", function (el) {
    el.innerHTML = rangeBar("pl") + '<div id="repBody"></div>' + reportActions(t("profitLoss"));
    var pl = renderPLInto(el);
    bindRange(el, "pl", function () { pl = renderPLInto(el); });
    bindReportActions(el, t("profitLoss"), function () { return plLines(pl); }, function () { return plHTML(pl); }, "profit-loss.pdf");
  });
  screen("reportPosition", "position", function (el) {
    var pos = H.businessPosition(D(), null, { branchId: branchId() });
    var balRows = Object.keys(pos.balances || {}).filter(function (k) { return k !== "_total"; }).map(function (k) {
      return { l: k, r: money(pos.balances[k]) };
    });
    var lines = [{ l: "তারিখ", r: pos.asOf, bold: true }, { sep: true }]
      .concat(balRows)
      .concat([
        { l: "মোট ক্যাশ", r: money(pos.cashTotal), bold: true },
        { l: "স্টকের মূল্য", r: money(pos.stockVal) },
        { l: "স্থায়ী সম্পদের বইমূল্য", r: money(pos.assetVal) },
        { l: "পাওনা (ক্রেতা)", r: money(pos.receivable) },
        { l: "দেনা (সরবরাহকারী)", r: "−" + money(pos.payable) },
        { l: "ঋণের বাকি", r: "−" + money(pos.loanOutstanding) },
        { sep: true },
        { l: "নিট সম্পদ", r: money(pos.netAssets), bold: true },
        { l: "নিট বিনিয়োগ", r: money(pos.netInvestment) },
        { l: "সঞ্চিত লাভ/ক্ষতি", r: money(pos.result), bold: true }
      ]);
    function html() {
      return '<div class="paper"><h2>' + t("position") + "</h2><p>" + esc(H.shopInfo(D()).name) + " • " + esc(pos.asOf) + "</p>" +
        tableHTML([{ t: "খাত" }, { t: t("amount"), num: true }], lines.filter(function (l) { return !l.sep; }).map(function (l) {
          return "<tr" + (l.bold ? ' class="total"' : "") + "><td>" + esc(l.l) + '</td><td class="num">' + esc(l.r) + "</td></tr>";
        })) + "</div>";
    }
    el.innerHTML = '<div class="card">' + html().replace('class="paper"', 'class="paper" style="border:0;padding:0"') + "</div>" + reportActions(t("position"));
    bindReportActions(el, t("position"), function () { return lines; }, html, "business-position.pdf");
  });
  screen("reportCashflow", "cashflow", function (el) {
    el.innerHTML = rangeBar("cf") + '<div id="repBody"></div>' + reportActions(t("cashflow"));
    var cf = null;
    function draw() {
      cf = H.cashFlow(D(), App.range.from, App.range.to, { branchId: branchId() });
      el.querySelector("#repBody").innerHTML =
        '<div class="grid2"><div class="stat"><div class="lb">মোট জমা</div><div class="vl">' + money(cf.totalIn) + '</div></div>' +
        '<div class="stat"><div class="lb">মোট খরচ</div><div class="vl">' + money(cf.totalOut) + '</div></div>' +
        '<div class="stat"><div class="lb">শুরুর জের</div><div class="vl">' + money(cf.opening) + '</div></div>' +
        '<div class="stat accent"><div class="lb">শেষ জের</div><div class="vl">' + money(cf.closing) + "</div></div></div>" +
        '<div class="card"><h3>ধরন অনুযায়ী</h3>' +
        tableHTML([{ t: "ধরন" }, { t: "জমা", num: true }, { t: "খরচ", num: true }, { t: "নিট", num: true }],
          (cf.byKind || []).map(function (k) {
            return "<tr><td>" + esc(k.label) + '</td><td class="num">' + money(k.in) + '</td><td class="num">' + money(k.out) + '</td><td class="num">' + money(k.net) + "</td></tr>";
          })) + "</div>" +
        '<div class="card"><h3>মাধ্যম অনুযায়ী</h3>' +
        tableHTML([{ t: t("medium") }, { t: "শুরু", num: true }, { t: "জমা", num: true }, { t: "খরচ", num: true }, { t: "শেষ", num: true }],
          (cf.byMedium || []).map(function (m) {
            return "<tr><td>" + esc(m.medium) + '</td><td class="num">' + money(m.opening) + '</td><td class="num">' + money(m.in) + '</td><td class="num">' + money(m.out) + '</td><td class="num">' + money(m.closing) + "</td></tr>";
          })) + "</div>" +
        '<div class="card"><h3>কার্যক্রম অনুযায়ী</h3>' +
        kv("পরিচালন (বিক্রি/ক্রয়/খরচ)", money(cf.operating.net)) +
        kv("বিনিয়োগ (সম্পদ)", money(cf.investing.net)) +
        kv("অর্থায়ন (ঋণ/বিনিয়োগ)", money(cf.financing.net)) + "</div>";
    }
    draw();
    bindRange(el, "cf", draw);
    bindReportActions(el, t("cashflow"), function () {
      var lines = [{ l: "মোট জমা", r: money(cf.totalIn) }, { l: "মোট খরচ", r: money(cf.totalOut) }, { l: "নিট", r: money(cf.net), bold: true }, { l: "শেষ জের", r: money(cf.closing), bold: true }, { sep: true }];
      (cf.byKind || []).forEach(function (k) { lines.push({ l: k.label, r: money(k.net) }); });
      return lines;
    }, function () { return '<div class="paper"><h2>' + t("cashflow") + "</h2>" + kv("মোট জমা", money(cf.totalIn)) + kv("মোট খরচ", money(cf.totalOut)) + kv("শেষ জের", money(cf.closing)) + "</div>"; }, "cashflow.pdf");
  });
  screen("reportProducts", "productProfit", function (el) {
    el.innerHTML = rangeBar("pp") + '<div id="repBody"></div>' + reportActions(t("productProfit"));
    var rows = [];
    function draw() {
      rows = H.productProfit(D(), App.range.from, App.range.to, { branchId: branchId() });
      var top = H.topProducts(D(), App.range.from, App.range.to, { by: "rq", limit: 10, branchId: branchId() });
      el.querySelector("#repBody").innerHTML =
        '<div class="card"><h3>পণ্যভিত্তিক লাভ</h3>' +
        tableHTML([{ t: t("productsHead") }, { t: "বিক্রি", num: true }, { t: "আয়", num: true }, { t: "ক্রয়মূল্য", num: true }, { t: "লাভ", num: true }, { t: "মার্জিন", num: true }],
          rows.map(function (r) {
            return "<tr><td>" + esc(r.name) + '</td><td class="num">' + fmt(r.rq) + '</td><td class="num">' + money(r.rv) + '</td><td class="num">' + money(r.cogs) + '</td><td class="num">' + money(r.gp) + '</td><td class="num">' + fmt(r.margin) + "%</td></tr>";
          })) + "</div>" +
        '<div class="card"><h3>সবচেয়ে বেশি বিক্রিত</h3>' +
        tableHTML([{ t: "#" }, { t: t("productsHead") }, { t: "বিক্রি", num: true }, { t: "লাভ", num: true }],
          top.map(function (r, i) {
            return "<tr><td>" + fmt(i + 1) + "</td><td>" + esc(r.name) + '</td><td class="num">' + fmt(r.rq) + '</td><td class="num">' + money(r.gp) + "</td></tr>";
          })) + "</div>";
    }
    draw();
    bindRange(el, "pp", draw);
    bindReportActions(el, t("productProfit"), function () {
      return rows.map(function (r) { return { l: r.name + " ×" + fmt(r.rq), r: money(r.gp) }; });
    }, function () { return '<div class="paper"><h2>' + t("productProfit") + "</h2>" + rows.map(function (r) { return kv(r.name, money(r.gp)); }).join("") + "</div>"; }, "product-profit.pdf");
  });
  screen("reportSales", "salesReport", function (el) {
    el.innerHTML = rangeBar("sr") + '<div id="repBody"></div>' + reportActions(t("salesReport"));
    var sr = null, pl = null;
    function draw() {
      sr = H.saleReport(D(), App.range.from, App.range.to, { branchId: branchId() });
      pl = H.profitLoss(D(), App.range.from, App.range.to, { branchId: branchId() });
      var srets = (pl.returns || []).filter(function (r) { return r.k === "s"; });
      el.querySelector("#repBody").innerHTML =
        '<div class="card"><h3>বিক্রয় ইনভয়েজভিত্তিক আয়-ব্যয়</h3>' +
        tableHTML([{ t: "নম্বর" }, { t: t("date") }, { t: "ক্রেতা" }, { t: "আয়", num: true }, { t: "ব্যয়", num: true }, { t: "লাভ", num: true }],
          (sr.rows || []).map(function (r) {
            return '<tr data-inv="' + r.id + '"><td>' + esc(r.no) + "</td><td>" + esc(r.d) + "</td><td>" + esc(r.who) + '</td><td class="num">' + money(r.income + (r.dlv || 0)) + '</td><td class="num">' + money(r.totalCost) + '</td><td class="num">' + money(r.profit) + "</td></tr>";
          }),
          '<tr class="total"><td colspan="3">' + t("total") + '</td><td class="num">' + money(sr.rev) + '</td><td class="num">' + money(sr.cogs + sr.sc) + '</td><td class="num">' + money(sr.profit) + "</td></tr>") + "</div>" +
        (srets.length ? '<div class="card"><h3>বিক্রয় রিটার্ন রিপোর্ট</h3>' +
          tableHTML([{ t: "নম্বর" }, { t: t("date") }, { t: "ক্রেতা" }, { t: "মূল্য", num: true }],
            srets.map(function (r) {
              return "<tr><td>" + esc(r.no) + "</td><td>" + esc(r.d) + "</td><td>" + esc(r.who || "") + '</td><td class="num">' + money(r.value != null ? r.value : (r.items || []).reduce(function (a, x) { return a + num(x.v); }, 0)) + "</td></tr>";
            })) + "</div>" : "");
      bindInvList(el, "s");
    }
    draw();
    bindRange(el, "sr", draw);
    bindReportActions(el, t("salesReport"), function () {
      return (sr.rows || []).map(function (r) { return { l: r.no + " " + r.who, r: money(r.profit) }; });
    }, function () { return '<div class="paper"><h2>' + t("salesReport") + "</h2>" + (sr.rows || []).map(function (r) { return kv(r.no + " " + r.who, money(r.profit)); }).join("") + "</div>"; }, "sales-report.pdf");
  });
  screen("reportPurchases", "purchaseReport", function (el) {
    el.innerHTML = rangeBar("pr") + '<div id="repBody"></div>' + reportActions(t("purchaseReport"));
    var pr = null;
    function draw() {
      pr = H.purchaseReport(D(), App.range.from, App.range.to, { branchId: branchId() });
      el.querySelector("#repBody").innerHTML =
        '<div class="grid2"><div class="stat"><div class="lb">মোট ক্রয়</div><div class="vl">' + money(pr.total) + '</div><div class="sub">' + fmt(pr.count) + 'টি ইনভয়েজ</div></div>' +
        '<div class="stat"><div class="lb">পরিশোধিত</div><div class="vl">' + money(pr.paid) + '</div></div>' +
        '<div class="stat accent"><div class="lb">বকেয়া (দেনা)</div><div class="vl">' + money(pr.due) + '</div></div>' +
        '<div class="stat"><div class="lb">ক্রয় রিটার্ন</div><div class="vl">' + money(pr.returnsTotal) + "</div></div></div>" +
        '<div class="card"><h3>ক্রয় ইনভয়েজ রিপোর্ট</h3>' +
        tableHTML([{ t: "নম্বর" }, { t: t("date") }, { t: "সরবরাহকারী" }, { t: "পণ্য", num: true }, { t: "খরচ", num: true }, { t: t("total"), num: true }, { t: t("paid"), num: true }, { t: t("due"), num: true }],
          (pr.rows || []).map(function (r) {
            return '<tr data-inv="' + r.id + '"><td>' + esc(r.no) + "</td><td>" + esc(r.d) + "</td><td>" + esc(r.who) + (r.ph ? ' <span class="small muted">' + esc(r.ph) + "</span>" : "") + '</td><td class="num">' + money(r.items) + '</td><td class="num">' + money(r.costs) + '</td><td class="num">' + money(r.total) + '</td><td class="num">' + money(r.paid) + '</td><td class="num">' + money(r.due) + "</td></tr>";
          }),
          '<tr class="total"><td colspan="3">' + t("total") + '</td><td class="num">' + money(pr.items) + '</td><td class="num">' + money(pr.costs) + '</td><td class="num">' + money(pr.total) + '</td><td class="num">' + money(pr.paid) + '</td><td class="num">' + money(pr.due) + "</td></tr>") + "</div>" +
        ((pr.returns || []).length ? '<div class="card"><h3>ক্রয় রিটার্ন রিপোর্ট</h3>' +
          tableHTML([{ t: "নম্বর" }, { t: t("date") }, { t: "সরবরাহকারী" }, { t: "মূল ইনভয়েজ" }, { t: "মূল্য", num: true }],
            pr.returns.map(function (r) {
              return "<tr><td>" + esc(r.no) + "</td><td>" + esc(r.d) + "</td><td>" + esc(r.who) + "</td><td>" + esc(r.refno || "") + '</td><td class="num">' + money(r.value) + "</td></tr>";
            })) + "</div>" : "");
      bindInvList(el, "p");
    }
    draw();
    bindRange(el, "pr", draw);
    bindReportActions(el, t("purchaseReport"), function () {
      var lines = [{ l: "মোট ক্রয়", r: money(pr.total), bold: true }, { l: "পরিশোধিত", r: money(pr.paid) }, { l: "বকেয়া", r: money(pr.due), bold: true }, { sep: true }];
      (pr.rows || []).forEach(function (r) { lines.push({ l: r.no + " " + r.who, r: money(r.total) }); });
      return lines;
    }, function () {
      return '<div class="paper"><h2>' + t("purchaseReport") + "</h2><p>" + esc(H.shopInfo(D()).name) + "</p>" +
        tableHTML([{ t: "নম্বর" }, { t: t("date") }, { t: "সরবরাহকারী" }, { t: t("total"), num: true }, { t: t("paid"), num: true }, { t: t("due"), num: true }],
          (pr.rows || []).map(function (r) { return "<tr><td>" + esc(r.no) + "</td><td>" + esc(r.d) + "</td><td>" + esc(r.who) + '</td><td class="num">' + money(r.total) + '</td><td class="num">' + money(r.paid) + '</td><td class="num">' + money(r.due) + "</td></tr>"; })) + "</div>";
    }, "purchase-report.pdf");
  });
  screen("reportStock", "stockReport", function (el) { go("stock", {}, true); });

  /* ================= আরো ================= */
  function moreGroups() {
    return [
      ["পণ্য ও স্টক", [
        ["products", "📦", t("products"), "ছবি, বারকোড, মেয়াদসহ", can("stock", 1)],
        ["stock", "📊", t("stockReport"), "স্টক ও মূল্যায়ন", can("stock", 1)],
        ["adjust", "⚖", t("stockAdjust"), "নষ্ট / হারানো / নমুনা", can("stock", 1)],
        ["stockCount", "🔢", t("stockCount"), "আসল স্টক মেলানো", feat("stockCount") && can("stock", 1)]
      ]],
      ["টাকা ও খরচ", [
        ["expenses", "💸", t("expenses"), "সাধারণ খরচ ও খাত", can("expense", 1)],
        ["fixed", "📌", t("fixed"), "মাসিক নির্ধারিত খরচ", can("expense", 1)],
        ["returns", "↩", t("returns"), "ক্রয়/বিক্রয় রিটার্ন", can("ret", 1)],
        ["money", "💰", t("money"), "জমা, উত্তোলন, পাওনা-দেনা", can("money", 1)],
        ["cashbook", "📖", t("cashbook"), "দিনের টাকার হিসাব", can("money", 1)],
        ["wallets", "📱", t("wallets"), "bKash / Nagad / ব্যাংক", can("money", 1)],
        ["bankRecon", "🏦", t("bankRecon"), "স্টেটমেন্ট মেলানো", feat("bankRecon") && can("money", 1)],
        ["cheques", "🧾", t("cheques"), "পাওয়া/দেওয়া চেক", feat("cheques") && can("money", 1)]
      ]],
      ["লেজার ও বকেয়া", [
        ["ledger", "👥", t("ledger"), "ক্রেতা/সরবরাহকারীর হিসাব", can("ledger", 1)],
        ["khataForm", "✍", t("khataEntry"), "ইনভয়েস ছাড়া দিলাম/পেলাম", feat("khataEntry") && can("ledger", 2)],
        ["dueReminders", "⏰", t("dueReminders"), "কার বকেয়া কবে", feat("dueReminder") && can("ledger", 1)],
        ["groupTagada", "📣", t("groupTagada"), "একসঙ্গে অনেকজনকে তাগাদা", feat("groupTagada") && can("ledger", 1)],
        ["expenseLedger", "🧮", t("expenseLedger"), "খাতভিত্তিক খরচ", can("report", 1)]
      ]],
      ["ঋণ, সম্পদ ও বেতন", [
        ["fund", "🤝", t("fund"), "ঋণ ও বিনিয়োগ", can("fund", 1)],
        ["installments", "🗓", t("installments"), "কিস্তির সময়সূচি", feat("installments") && can("fund", 1)],
        ["assets", "🏭", t("assets"), "অবচয়সহ সম্পদ", can("asset", 1)],
        ["payroll", "👷", t("payroll"), "বেতন ও অগ্রিম", feat("payroll") && can("hr", 1)]
      ]],
      ["শাখা ও বছর", [
        ["branches", "🏬", t("branches"), "শাখার তালিকা", can("branch", 1)],
        ["transfers", "🚚", t("transfers"), "পণ্য/টাকা পাঠানো", feat("transfers") && H.hasBranches(D()) && can("branch", 1)],
        ["monthLock", "🔒", t("monthLock"), "পুরনো মাস বন্ধ", feat("monthLock")],
        ["yearClose", "📅", t("yearClose"), "বছর বন্ধ ও ব্যালেন্স", feat("yearClose")]
      ]],
      ["অন্যান্য", [
        ["notes", "📝", t("bizNotes"), "দোকানের নোট লিখে রাখুন", feat("bizNotes")],
        ["payQR", "▦", t("payQR"), "bKash/Nagad QR দেখান", feat("payQR")],
        ["history", "🕘", t("history"), "কে কী বদলালো", flag("hist") || isOwner()],
        ["shopInfo", "🏪", t("shopInfo"), "নাম, মোবাইল, ঠিকানা", true],
        ["backup", "☁", t("backup"), "ব্যাকআপ, ক্লাউড, সংযোগ", true],
        ["settings", "⚙", t("settings"), "ফিচার, ভাষা, লক, রোল", true]
      ]]
    ];
  }
  screen("more", "more", function (el) {
    var groups = moreGroups();
    el.innerHTML = groups.map(function (g) {
      var items = g[1].filter(function (it) { return it[4]; });
      if (!items.length) return "";
      return "<h3>" + esc(g[0]) + '</h3><div class="menu-grid">' + items.map(function (it) {
        return '<button type="button" class="menu-item" data-go="' + it[0] + '"><span class="ic">' + it[1] + '</span><span class="lb">' + esc(it[2]) + '</span><div class="ds">' + esc(it[3]) + "</div></button>";
      }).join("") + "</div>";
    }).join("");
    $all("[data-go]", el).forEach(function (b) { b.onclick = function () { go(b.getAttribute("data-go"), {}); }; });
  });

  /* ================= সেটিংস ================= */
  var FEATURE_LABELS = {
    branches: "শাখা ব্যবস্থা", transfers: "শাখায় পাঠানো", payroll: "বেতনের হিসাব", cheques: "চেকের হিসাব",
    installments: "কিস্তির হিসাব", quotations: "কোটেশন", challans: "ডেলিভারি চালান", purchaseOrders: "ক্রয় অর্ডার",
    stockCount: "স্টক গণনা", expiry: "মেয়াদ শেষের সতর্কতা", barcode: "বারকোড স্ক্যান", productImage: "পণ্যের ছবি",
    webOrders: "ওয়েবসাইটের অর্ডার", monthLock: "মাস লক", yearClose: "বছর শেষের হিসাব", cashflow: "ক্যাশ ফ্লো রিপোর্ট",
    charts: "ড্যাশবোর্ড চার্ট", appLock: "অ্যাপ লক (PIN)", bankRecon: "ব্যাংক মিলকরণ", whatsappDue: "WhatsApp বকেয়া বার্তা",
    sms: "SMS বার্তা", pdfShare: "PDF শেয়ার", daySummary: "দিনের সারসংক্ষেপ নোটিফিকেশন", unitConversion: "একক রূপান্তর",
    deliveryCharge: "ডেলিভারি চার্জ", multiUser: "একাধিক ব্যবহারকারী", dueReminder: "বকেয়া রিমাইন্ডার", belowCostWarn: "কেনা দামের নিচে বিক্রির সতর্কতা",
    khataEntry: "খাতা এন্ট্রি (দিলাম/পেলাম)", bizNotes: "ব্যবসার নোট", groupTagada: "গ্রুপ তাগাদা", payQR: "পেমেন্ট QR"
  };
  screen("settings", "settings", function (el) {
    var st = settings();
    var feats = st.features || {};
    var owner = isOwner();
    var ds = st.daySummary || { on: true, time: "21:00" };
    var ab = st.autoBackup || {};
    var wa = st.webApi || {};
    var lock = st.appLock || {};
    el.innerHTML =
      '<div class="card"><h3>' + t("featureToggles") + "</h3>" +
      (owner ? "" : '<p class="small muted">ফিচার বদলাতে মালিকের অনুমতি লাগবে।</p>') +
      Object.keys(FEATURE_LABELS).map(function (k) {
        var on = feats[k] !== false;
        if (k === "appLock") on = !!lock.enabled;
        return '<div class="switch-row"><div class="grow">' + esc(FEATURE_LABELS[k]) + '</div>' +
          '<label class="switch"><input type="checkbox" data-feat="' + k + '"' + (on ? " checked" : "") + (owner ? "" : " disabled") + '><span class="tr"></span></label></div>';
      }).join("") + "</div>" +
      '<div class="card"><h3>' + t("language") + " / " + t("theme") + "</h3>" +
      '<label>' + t("language") + '<select id="setLang"><option value="bn"' + (lang() === "bn" ? " selected" : "") + '>বাংলা</option><option value="en"' + (lang() === "en" ? " selected" : "") + ">English</option></select></label>" +
      '<label>' + t("numStyle") + '<select id="setNum"><option value="en-IN"' + (st.numLocale !== "bn-BD" ? " selected" : "") + '>ইংরেজি (1, 2, 3)</option><option value="bn-BD"' + (st.numLocale === "bn-BD" ? " selected" : "") + ">বাংলা (১, ২, ৩)</option></select></label>" +
      '<label>' + t("theme") + '<select id="setTheme"><option value="light"' + (st.theme === "light" ? " selected" : "") + ">" + t("light") + '</option><option value="dark"' + (st.theme === "dark" ? " selected" : "") + ">" + t("dark") + '</option><option value="system"' + (st.theme === "system" || !st.theme ? " selected" : "") + ">" + t("system") + "</option></select></label>" +
      '<label>' + t("receiptType") + '<select id="setReceipt"><option value="a4"' + ((st.receipt || {}).type !== "small" ? " selected" : "") + ">" + t("bigInvoice") + '</option><option value="small"' + ((st.receipt || {}).type === "small" ? " selected" : "") + ">" + t("smallReceipt") + "</option></select></label>" +
      '<label>রসিদের নিচের লেখা<input id="setReceiptFoot" value="' + esc((st.receipt || {}).footerText || "") + '"></label>' +
      '<button class="btn block" id="setSave1" type="button">' + t("save") + "</button></div>" +
      '<div class="card"><h3>🔒 ' + t("pinTitle") + "</h3>" +
      '<p class="small muted">' + (lock.enabled ? "PIN লক চালু আছে।" : "PIN লক বন্ধ আছে। ফিঙ্গারপ্রিন্ট প্লাগইন এই বিল্ডে নেই — PIN-ই লক।") + "</p>" +
      '<label>নতুন PIN (৪–৮ অঙ্ক)<input id="setPin" inputmode="numeric" type="password"></label>' +
      '<div class="acts"><button class="btn" id="setPinGo" type="button">PIN বসান</button>' +
      (lock.enabled ? '<button class="btn danger" id="setPinOff" type="button">PIN বন্ধ করুন</button>' : "") + "</div></div>" +
      '<div class="card"><h3>🔔 নোটিফিকেশন ও ব্যাকআপ</h3>' +
      '<div class="switch-row"><div class="grow">দিনের সারসংক্ষেপ নোটিফিকেশন</div><label class="switch"><input type="checkbox" id="setDsOn"' + (ds.on !== false ? " checked" : "") + '><span class="tr"></span></label></div>' +
      '<label>সারসংক্ষেপের সময়<input type="time" id="setDsTime" value="' + esc(ds.time || "21:00") + '"></label>' +
      '<div class="switch-row"><div class="grow">প্রতিদিন অটো ব্যাকআপ</div><label class="switch"><input type="checkbox" id="setAbOn"' + (ab.on ? " checked" : "") + '><span class="tr"></span></label></div>' +
      '<label>মেয়াদ সতর্কতা (দিন আগে)<input type="number" id="setExpDays" min="1" value="' + esc(st.expiryWarnDays || 30) + '"></label>' +
      '<button class="btn block" id="setSave2" type="button">' + t("save") + "</button></div>" +
      (N.isNative && N.isNative() ? "" : '<div class="alert info">💻 আপনি ওয়েবসাইট (PC) থেকে ব্যবহার করছেন। নোটিফিকেশন (বকেয়া রিমাইন্ডার ও দিনের সারসংক্ষেপ) শুধু ফোন অ্যাপে আসে — ওয়েবসাইটে বকেয়া রিমাইন্ডার পেজে তালিকা দেখা যাবে। অটো ব্যাকআপ চালু থাকলে ফাইলটি ডাউনলোড হবে। বারকোড স্ক্যানে ওয়েবক্যামেরা থাকলে চলবে; না থাকলে নম্বর হাতে লিখুন। বাকি সব কাজ এখানেই হবে, ডাটা ফোনের সাথে সিঙ্ক হয়।</div>') +
      '<div class="card"><h3>🌐 ওয়েবসাইট অর্ডার সেটিংস</h3>' +
      '<label>সাইটের অর্ডার API ঠিকানা (URL)<input id="setWebUrl" value="' + esc(wa.url || "") + '" placeholder="https://confidencehaat.com/wp-json/wc/store/v1/orders"></label>' +
      '<label>API key (থাকলে)<input id="setWebKey" value="' + esc(wa.key || "") + '"></label>' +
      '<button class="btn block" id="setSave3" type="button">' + t("save") + "</button></div>" +
      (feat("multiUser") ? '<div class="card"><h3>👥 ' + t("users") + '</h3><button class="btn block ghost" id="setUsers" type="button">' + t("users") + "</button></div>" : "") +
      '<div class="card"><h3>🏪 ' + t("shopInfo") + '</h3><button class="btn block ghost" id="setShop" type="button">' + t("shopInfo") + "</button>" +
      (S.MULTI ? '<div class="acts"><button class="btn danger" id="setOut" type="button">' + t("logout") + "</button></div>" : "") + "</div>" +
      '<p class="small muted" style="text-align:center">' + t("appName") + " • " + t("version") + (N.isNative && N.isNative() ? " 1.0.5</p>" : " 1.0.5 (PC ওয়েব)</p>");
    $all("[data-feat]", el).forEach(function (inp) {
      inp.onchange = function () {
        var k = inp.getAttribute("data-feat");
        if (k === "appLock") {
          if (inp.checked) { toast("নিচে PIN বসালে লক চালু হবে"); inp.checked = !!lock.enabled; }
          else S.clearPin().then(function () { toast("PIN বন্ধ হয়েছে"); rerender(); });
          return;
        }
        S.setFeature(k, inp.checked).then(function () { toast(t("saved")); renderNav(); });
      };
    });
    $("#setSave1", el).onclick = function () {
      S.updateSettings({
        lang: val(el, "#setLang"), numLocale: val(el, "#setNum"), theme: val(el, "#setTheme"),
        receipt: { type: val(el, "#setReceipt"), footerText: val(el, "#setReceiptFoot") }
      }).then(function () { applyTheme(); toast(t("saved")); rerender(); });
    };
    $("#setPinGo", el).onclick = function () {
      var pin = val(el, "#setPin").trim();
      if (!/^\d{4,8}$/.test(pin)) { toast("PIN ৪–৮ অঙ্কের সংখ্যা দিন", true); return; }
      S.setPin(pin).then(function () { return S.setFeature("appLock", true); }).then(function () { App.unlocked = true; toast("PIN বসানো হয়েছে ✔"); rerender(); })
        .catch(function () { toast("PIN বসানো হয়নি", true); });
    };
    var off = $("#setPinOff", el);
    if (off) off.onclick = function () { S.clearPin().then(function () { toast("PIN বন্ধ হয়েছে"); rerender(); }); };
    $("#setSave2", el).onclick = function () {
      S.updateSettings({
        daySummary: { on: $("#setDsOn", el).checked, time: val(el, "#setDsTime") || "21:00" },
        autoBackup: { on: $("#setAbOn", el).checked },
        expiryWarnDays: numVal(el, "#setExpDays") || 30
      }).then(function () { toast(t("saved")); scheduleReminders(); });
    };
    $("#setSave3", el).onclick = function () {
      S.updateSettings({ webApi: { url: val(el, "#setWebUrl").trim(), key: val(el, "#setWebKey").trim() } })
        .then(function () { toast(t("saved")); });
    };
    var u = $("#setUsers", el); if (u) u.onclick = function () { go("users", {}); };
    $("#setShop", el).onclick = function () { go("shopInfo", {}); };
    var out = $("#setOut", el);
    if (out) out.onclick = function () { S.signOut().then(function () { App.unlocked = false; }); };
  });

  /* ================= Excel/CSV ইমপোর্ট ================= */
  function parseCSV(text) {
    var rows = [], row = [], cell = "", inQ = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (inQ) {
        if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else inQ = false; }
        else cell += c;
      } else if (c === '"') inQ = true;
      else if (c === ",") { row.push(cell); cell = ""; }
      else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
      else if (c !== "\r") cell += c;
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return String(x).trim() !== ""; }); });
  }
  function unzipEntry(buf, wanted) {
    var dv = new DataView(buf);
    var u8 = new Uint8Array(buf);
    function u16(o) { return dv.getUint16(o, true); }
    function u32(o) { return dv.getUint32(o, true); }
    var eocd = -1;
    for (var i = u8.length - 22; i >= 0 && i > u8.length - 66000; i--) {
      if (u32(i) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) return Promise.reject(new Error("zip নয়"));
    var cdOff = u32(eocd + 16), count = u16(eocd + 10);
    var p = cdOff;
    for (var n = 0; n < count; n++) {
      if (u32(p) !== 0x02014b50) break;
      var method = u16(p + 10), csize = u32(p + 20), nlen = u16(p + 28), elen = u16(p + 30), clen = u16(p + 32);
      var lho = u32(p + 42);
      var name = new TextDecoder().decode(u8.slice(p + 46, p + 46 + nlen));
      if (wanted(name)) {
        var lnlen = u16(lho + 26), lelen = u16(lho + 28);
        var dataOff = lho + 30 + lnlen + lelen;
        var comp = u8.slice(dataOff, dataOff + csize);
        if (method === 0) return Promise.resolve(comp);
        if (method === 8) {
          if (typeof DecompressionStream === "undefined") return Promise.reject(new Error("DecompressionStream নেই"));
          var ds = new DecompressionStream("deflate-raw");
          return new Response(new Blob([comp]).stream().pipeThrough(ds)).arrayBuffer()
            .then(function (ab) { return new Uint8Array(ab); });
        }
        return Promise.reject(new Error("অসমর্থিত zip পদ্ধতি"));
      }
      p += 46 + nlen + elen + clen;
    }
    return Promise.resolve(null);
  }
  function parseXLSX(buf) {
    function txt(u8) { return u8 ? new TextDecoder().decode(u8) : ""; }
    return Promise.all([
      unzipEntry(buf, function (n) { return n === "xl/sharedStrings.xml"; }),
      unzipEntry(buf, function (n) { return /^xl\/worksheets\/sheet\d+\.xml$/.test(n); })
    ]).then(function (parts) {
      var shared = [];
      if (parts[0]) {
        var sdoc = new DOMParser().parseFromString(txt(parts[0]), "application/xml");
        $all("si", sdoc).forEach(function (si) { shared.push(si.textContent || ""); });
      }
      if (!parts[1]) throw new Error("শিট পাওয়া যায়নি");
      var doc = new DOMParser().parseFromString(txt(parts[1]), "application/xml");
      var rows = [];
      $all("row", doc).forEach(function (r) {
        var cells = [];
        $all("c", r).forEach(function (c) {
          var ref = c.getAttribute("r") || "";
          var colLetters = (ref.match(/^[A-Z]+/) || ["A"])[0];
          var col = 0;
          for (var i = 0; i < colLetters.length; i++) col = col * 26 + (colLetters.charCodeAt(i) - 64);
          var vEl = c.querySelector("v"), isEl = c.querySelector("is");
          var v = "";
          if (c.getAttribute("t") === "s" && vEl) v = shared[num(vEl.textContent)] || "";
          else if (isEl) v = isEl.textContent || "";
          else if (vEl) v = vEl.textContent || "";
          cells[col - 1] = v;
        });
        rows.push(cells.map(function (x) { return x == null ? "" : x; }));
      });
      return rows;
    });
  }
  screen("importProducts", "importProducts", function (el) {
    el.innerHTML = '<div class="card"><h3>' + t("importProducts") + "</h3>" +
      '<p class="small muted">কলাম: পণ্যের নাম, একক, বিক্রয় মূল্য, কম স্টকের সীমা, বারকোড। CSV বা .xlsx ফাইল দিন।</p>' +
      '<label>ফাইল<input type="file" id="impFile" accept=".csv,.xlsx,text/csv"></label>' +
      '<div class="switch-row"><div class="grow">আগে থাকা পণ্যের তথ্য হালনাগাদ করুন</div><label class="switch"><input type="checkbox" id="impUpd"><span class="tr"></span></label></div>' +
      '<div class="acts"><button class="btn ghost" id="impTpl" type="button">নমুনা CSV নামান</button></div>' +
      '<div id="impOut"></div></div>';
    $("#impTpl", el).onclick = function () {
      N.saveFile("products-template.csv", "পণ্যের নাম,একক,বিক্রয় মূল্য,কম স্টকের সীমা,বারকোড\nউদাহরণ পণ্য,পিস,100,5,123456\n", "text/csv");
    };
    $("#impFile", el).addEventListener("change", function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      var upd = $("#impUpd", el).checked;
      var out = $("#impOut", el);
      out.innerHTML = '<p class="muted">' + t("loading") + "</p>";
      function finish(rows) {
        var parsed = H.parseProductRows(rows);
        if (!parsed.products.length) { out.innerHTML = '<div class="alert bad">কোনো পণ্য পাওয়া যায়নি। কলামের ক্রম ঠিক আছে কিনা দেখুন।</div>'; return; }
        var res = H.importProducts(D(), rows, { updateExisting: upd });
        var jobs = res.added.concat(res.updated).map(function (p) { return S.put("k", p); });
        Promise.all(jobs).then(function () {
          S.save();
          out.innerHTML = '<div class="alert info">যোগ হয়েছে: ' + fmt(res.added.length) + " • হালনাগাদ: " + fmt(res.updated.length) +
            " • বাদ: " + fmt(res.skipped.length) + (res.errors.length ? " • ত্রুটি: " + fmt(res.errors.length) : "") + "</div>" +
            '<button class="btn block" id="impDone" type="button">' + t("products") + "</button>";
          $("#impDone", out).onclick = function () { go("products", {}); };
          toast(t("saved"));
        }).catch(function (err) { out.innerHTML = '<div class="alert bad">' + esc(String(err && err.message || err)) + "</div>"; });
      }
      if (/\.xlsx$/i.test(f.name)) {
        f.arrayBuffer().then(parseXLSX).then(finish).catch(function (err) {
          out.innerHTML = '<div class="alert bad">Excel ফাইল পড়া যায়নি (' + esc(String(err && err.message || err)) + ")। CSV হিসেবে সেভ করে আবার দিন।</div>";
        });
      } else {
        f.text().then(function (txt) { finish(parseCSV(txt)); }).catch(function () {
          out.innerHTML = '<div class="alert bad">ফাইল পড়া যায়নি</div>';
        });
      }
    });
  });

  /* ================= শুরু ================= */
  var lastBackAt = 0;
  function handleBack() {
    if (back()) return;
    if (!(N.isNative && N.isNative())) return; /* ওয়েবে মূল পেজে ব্যাক = কিছু নয় */
    var now = Date.now();
    if (now - lastBackAt < 2500) { if (N.exitApp) N.exitApp(); return; }
    lastBackAt = now;
    toast(t("exitConfirm") + " আবার চাপুন");
  }
  function init() {
    applyTheme();
    S.load();
    applyTheme();
    try { root.addEventListener("popstate", onPopState); } catch (e) {}
    try {
      if (root.navigator && "serviceWorker" in root.navigator && /^https?:$/.test(location.protocol)) {
        root.navigator.serviceWorker.register("sw.js").catch(function () {});
      }
    } catch (e) {}
    $("#backBtn").onclick = handleBack;
    var rb = $("#refreshBtn");
    if (rb) rb.onclick = function () {
      rb.disabled = true;
      S.refreshFromCloud().then(function (r) {
        rb.disabled = false;
        if (r && r.ok) { rerender(); toast(t("refreshed")); }
        else toast((r && r.error) || t("failed"), true);
      }).catch(function () { rb.disabled = false; toast(t("failed"), true); });
    };
    $("#themeBtn").onclick = function () {
      var cur = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      S.updateSettings({ theme: cur }).then(function () { applyTheme(); rerender(); });
    };
    $("#searchBtn").onclick = function () {
      var bar = $("#searchBar");
      var open = bar.className.indexOf("hide") >= 0;
      bar.className = "search-bar noprint" + (open ? "" : " hide");
      if (open) { var inp = $("#globalSearch"); inp.placeholder = "🔍 বিল / নাম / মোবাইল / পণ্য খুঁজুন…"; inp.focus(); }
    };
    $("#globalSearch").addEventListener("input", function (e) {
      var q = e.target.value.trim();
      var box = $("#searchResults");
      if (!q) { box.innerHTML = ""; return; }
      var list = H.searchAll(D(), q, { limit: 15 }) || [];
      box.innerHTML = list.length ? list.map(function (r, i) {
        return '<div class="list-item" data-sr="' + i + '"><div class="grow"><div class="t1">' + esc(r.l || "") + " — " + esc(r.t || "") +
          '</div><div class="t2">' + esc(r.s || "") + "</div></div></div>";
      }).join("") : '<p class="empty">' + t("noData") + "</p>";
      $all("[data-sr]", box).forEach(function (n) {
        n.onclick = function () {
          var r = list[num(n.getAttribute("data-sr"))];
          $("#searchBar").className = "search-bar noprint hide";
          if (r.k === "s" || r.k === "p") go("invoice", { kind: r.k, id: r.id });
          else if (r.k === "k") go("products", { q: r.l });
          else if (r.k === "r") go("returns", {});
          else if (r.k === "e") go("expenses", {});
          else if (r.k === "x") go("assets", {});
          else if (r.k === "n") go("fund", {});
          else go("dashboard", {});
        };
      });
    });
    S.onStatus(function (txt, bad) {
      var el = $("#syncStatus");
      el.textContent = txt || "";
      el.className = "sync-status" + (bad ? " bad" : "");
      /* v1.0.5 (#9): না-যাওয়া এন্ট্রি থাকলে স্ট্যাটাসে চাপ দিলে আবার পাঠায় */
      var pending = S.unsentCount ? S.unsentCount() : 0;
      el.style.cursor = pending > 0 ? "pointer" : "";
      el.title = pending > 0 ? "চাপ দিয়ে আবার পাঠান" : "";
      el.onclick = pending > 0 ? function () {
        toast("আবার পাঠানো হচ্ছে…");
        S.retryUnsent().then(function (r) {
          toast(r.remaining === 0 ? "সব এন্ট্রি ক্লাউডে গেছে ✔" : "এখনো " + r.remaining + "টি এন্ট্রি যায়নি — ইন্টারনেট দেখুন", r.remaining !== 0);
          rerender();
        });
      } : null;
    });
    S.onChange(function () {
      applyTheme();
      var formScreens = { purchaseForm: 1, saleForm: 1, poForm: 1, quoteForm: 1, challanForm: 1, stockCount: 1, importProducts: 1, settings: 1, shopInfo: 1, bankRecon: 1, products: 1, purchase: 1, sale: 1, expenses: 1, fixed: 1, adjust: 1, fund: 1, assets: 1, money: 1, cheques: 1, payroll: 1, branches: 1, transfers: 1, ledger: 1 };
      var ae = document.activeElement;
      var typing = ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA" || ae.tagName === "SELECT");
      if (App.ready && !modalOpen() && !typing && !(App.current && formScreens[App.current.id])) rerender();
      scheduleReminders();
    });
    S.onError(function (err, ctx) {
      if (ctx && ctx.type === "permission-denied") toast("এই কাজের অনুমতি নেই। সার্ভার আটকে দিয়েছে।", true);
    });
    S.onGate(onGate);
    if (N.onBackButton) N.onBackButton(handleBack);
    if (root.matchMedia) {
      try { root.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme); } catch (e) {}
    }
    if (S.MULTI) {
      gateLoading();
      S.initFirebase({ onOfferMigrate: function (offer) {
        confirmDlg("এই ডিভাইসে আগের " + fmt(offer.count) + "টি রেকর্ড আছে। ক্লাউডে তুলবেন?").then(function (ok) {
          if (ok) S.migrateLocal(offer.data).then(function (r) { toast(r.ok ? "তোলা হয়েছে ✔" : "তোলা হয়নি", !r.ok); });
        });
      } }).then(function (r) {
        if (!r.ok && r.reason === "no-config") startLocal();
      }).catch(function () { startLocal(); });
    } else {
      startLocal();
    }
  }
  root.App = App;
  root.UI = {
    t: t, esc: esc, fmt: fmt, money: money, num: num, today: today, D: D, settings: settings,
    can: can, flag: flag, feat: feat, isOwner: isOwner, branchId: branchId, writeBranch: writeBranch,
    $: $, $all: $all, val: val, numVal: numVal, toast: toast, showResult: showResult,
    confirmDlg: confirmDlg, openModal: openModal, closeModal: closeModal,
    rangeBar: rangeBar, bindRange: bindRange, tableHTML: tableHTML, kv: kv,
    go: go, back: back, rerender: rerender, screen: screen,
    mediumOptions: mediumOptions, branchOptions: branchOptions, headOptions: headOptions,
    invoiceDetail: invoiceDetail, paymentDialog: paymentDialog, returnDialog: returnDialog,
    invoiceListHTML: invoiceListHTML, bindInvList: bindInvList,
    pdfDownload: pdfDownload, pdfShare: pdfShare, printHTML: printHTML,
    reportActions: reportActions, bindReportActions: bindReportActions,
    scanBarcode: scanBarcode, openProductByBarcode: openProductByBarcode,
    partyPickerHTML: partyPickerHTML, bindPartyPicker: bindPartyPicker,
    bindSuggest: bindSuggest, bindProductSuggest: bindProductSuggest, hideAllSuggests: hideAllSuggests,
    scheduleReminders: scheduleReminders, STR: STR, FEATURE_LABELS: FEATURE_LABELS, App: App
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})(typeof self !== "undefined" ? self : this);
