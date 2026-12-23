/* ব্যবসার হিসাব — UI মূল (app.js): রাউটার, শেল, গেট, ড্যাশবোর্ড, ক্রয়, বিক্রয়, রিপোর্ট, আরো, সেটিংস, ইনভয়েস, PDF */
(function (root) {
  "use strict";
  var H = root.H, S = root.S, N = root.Native || {};
  /* v1.0.19: সংস্করণের একটাই উৎস — সব লেবেল (সেটিংস, PC সাইডবার)
   * এখান থেকে আসে; পুরনো হার্ডকোড লেবেল আর থাকে না। */
  var APP_VERSION = "1.0.37";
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
      fund: "ঋণ-বিনিয়োগ", assets: "স্থায়ী সম্পদ", shopInfo: "দোকানের তথ্য", backup: "ব্যাকআপ ও ক্লাউড", unsent: "ক্লাউডে যায়নি", syncChoices: "সিঙ্ক বাছাই বাকি",
      settings: "সেটিংস", history: "পরিবর্তনের ইতিহাস", quotations: "কোটেশন", challans: "ডেলিভারি চালান",
      purchaseOrders: "ক্রয় অর্ডার", webOrders: "ওয়েবসাইটের অর্ডার", stockCount: "স্টক গণনা", bankRecon: "ব্যাংক মিলকরণ",
      wallets: "মোবাইল ব্যাংকিং খাতা", dueReminders: "বকেয়া রিমাইন্ডার", installments: "কিস্তি", cheques: "চেক",
      payroll: "বেতন", employees: "কর্মচারী", branches: "শাখা", transfers: "শাখায় পাঠানো",
      yearClose: "বছর শেষের হিসাব", monthLock: "মাস লক", users: "ব্যবহারকারী ও রোল", importProducts: "Excel/CSV থেকে পণ্য আনুন",
      profitLoss: "লাভ-ক্ষতি", position: "ব্যবসার অবস্থা", cashflow: "ক্যাশ ফ্লো", productProfit: "পণ্যভিত্তিক লাভ ও সেরা বিক্রিত",
      salesReport: "বিক্রয় রিপোর্ট", purchaseReport: "ক্রয় রিপোর্ট", rangeReport: "তারিখ-পরিসর রিপোর্ট", deliveryAccounts: "ডেলিভারি হিসাব",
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
      refreshing: "রিলোড হচ্ছে…", refreshed: "রিলোড হয়েছে ✔", version: "সংস্করণ",
      profile: "প্রোফাইল", designation: "পদবি", loginEmail: "লগইন ইমেইল", changePhoto: "ছবি বদলান", removePhoto: "ছবি সরান",
      changePassword: "পাসওয়ার্ড বদল", currentPassword: "বর্তমান পাসওয়ার্ড", newPassword: "নতুন পাসওয়ার্ড", confirmPassword: "নতুন পাসওয়ার্ড আবার লিখুন",
      myInfo: "আমার তথ্য", roleLabel: "ভূমিকা", branchScope: "শাখা", profileChoice: "প্রোফাইলে বাছাই বাকি", keepMine: "আমারটা রাখুন", keepTheirs: "অন্য ডিভাইসেরটা রাখুন"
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
      fund: "Loan & investment", assets: "Fixed assets", shopInfo: "Shop info", backup: "Backup & cloud", unsent: "Not sent to cloud", syncChoices: "Sync choices pending",
      settings: "Settings", history: "Change history", quotations: "Quotations", challans: "Delivery challans",
      purchaseOrders: "Purchase orders", webOrders: "Website orders", stockCount: "Stock count", bankRecon: "Bank reconciliation",
      wallets: "Mobile banking accounts", dueReminders: "Due reminders", installments: "Installments", cheques: "Cheques",
      payroll: "Payroll", employees: "Employees", branches: "Branches", transfers: "Branch transfers",
      yearClose: "Year-end closing", monthLock: "Month lock", users: "Users & roles", importProducts: "Import products (Excel/CSV)",
      profitLoss: "Profit & loss", position: "Business position", cashflow: "Cash flow", productProfit: "Product profit & top sellers",
      salesReport: "Sales report", purchaseReport: "Purchase report", rangeReport: "Date-range report", deliveryAccounts: "Delivery accounts",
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
      refreshing: "Refreshing…", refreshed: "Refreshed ✔", version: "Version",
      profile: "Profile", designation: "Designation", loginEmail: "Login email", changePhoto: "Change photo", removePhoto: "Remove photo",
      changePassword: "Change password", currentPassword: "Current password", newPassword: "New password", confirmPassword: "Repeat new password",
      myInfo: "My information", roleLabel: "Role", branchScope: "Branch", profileChoice: "Profile choice pending", keepMine: "Keep mine", keepTheirs: "Keep other device's"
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
  /* v1.0.30: বহু-লাইন এন্ট্রিতে সিরিয়াল + লাইন মোটের মাথা (শুধু দেখানো;
   * টাকার হিসাব ইঞ্জিনেরই — lv()/round2 দিয়ে মিলিয়ে দেখানো হয়) */
  function lineHeadHTML(idx, totalText) {
    return '<div class="item-head"><span class="item-serial" data-serial="1">' + fmt(idx + 1) + '.</span>' +
      '<span class="item-linetotal" data-linetotal="1">' + (totalText || "") + "</span></div>";
  }
  /* v1.0.17 (#5): দেখানো সারির (2dp) যোগফল — রিপোর্টের মোট যেন
   * দেখানো লাইনগুলোর যোগফলের সঙ্গে হুবহু মেলে। */
  function dsum(rows, f) { return H.round2((rows || []).reduce(function (a, r) { return a + H.round2(f(r)); }, 0)); }
  function num(v) { return H.num(v); }
  function today() { return H.todayStr(); }
  function can(area, level) { try { return S.can(area, level); } catch (e) { return false; } }
  function flag(f) { try { return S.flag(f); } catch (e) { return false; } }
  function feat(k) { try { return S.featureOn(k); } catch (e) { return true; } }
  function isOwner() { try { return S.isOwner(); } catch (e) { return false; } }
  /* v1.0.12: সীমাবদ্ধ সদস্যের দৃশ্য-পরিধি — "সব শাখা মিলিয়ে" মানে তার
   * অনুমোদিত শাখাগুলোই (array scope); এক শাখার সদস্য সবসময় ওই শাখায়। */
  function allowedBranchIds() { try { return S.allowedBranchIds(); } catch (e) { return null; } }
  function branchId() {
    var allowed = allowedBranchIds();
    if (allowed) {
      if (App.branchFilter && App.branchFilter !== "all" && allowed.indexOf(App.branchFilter) >= 0) return App.branchFilter;
      return allowed.length > 1 ? allowed.slice() : allowed[0];
    }
    return App.branchFilter === "all" ? null : (App.branchFilter || S.activeBranch());
  }
  function writeBranch() { return S.activeBranch(); }
  /* v1.0.32 (CEO বাগ): নতুন এন্ট্রি ফর্মের ডিফল্ট শাখা — সব-শাখা
   * অনুমতির ব্যবহারকারীর ক্ষেত্রে প্রধান শাখা (আগে শেষ দেখা শাখা,
   * যেমন Shop, নিজে থেকে বসত); সীমাবদ্ধ সদস্যের ক্ষেত্রে প্রধান
   * শাখা অনুমোদিত হলে সেটাই, নইলে প্রথম অনুমোদিত শাখা। এডিটে
   * রেকর্ডের নিজের শাখাই বসে (এই ফাংশন শুধু নতুন ফর্মে)। */
  /* "প্রধান শাখা শাখায়" নয় — নামে শাখা থাকলে আবার নয় */
  function branchIn(id) { var n = H.branchName(D(), id); return (/শাখা$/.test(n) ? n : n + " শাখা") + "য়"; }
  function defaultBranch() {
    var primary = H.primaryBranchId(D());
    var allowed = allowedBranchIds();
    if (!allowed) return primary;
    return allowed.indexOf(primary) >= 0 ? primary : allowed[0];
  }
  function mediumOptions(sel) {
    return H.mediums(D()).map(function (m) {
      return '<option value="' + esc(m.label) + '"' + (m.label === sel ? " selected" : "") + ">" + esc(m.label) + "</option>";
    }).join("");
  }
  function branchOptions(sel, withAll, includeAllBranches) {
    /* v1.0.12: সীমাবদ্ধ সদস্যের তালিকায় শুধু অনুমোদিত শাখা
     * (includeAllBranches=true হলে সব — যেমন পাঠানোর গন্তব্য শাখা)। */
    var allowed = includeAllBranches ? null : allowedBranchIds();
    var list = H.branchesOf(D()).filter(function (b) { return !allowed || allowed.indexOf(b.id) >= 0; });
    var showAll = withAll && (!allowed || allowed.length > 1);
    var out = showAll ? '<option value="all"' + (sel === "all" ? " selected" : "") + ">" + t("allBranches") + "</option>" : "";
    return out + list.map(function (b) {
      return '<option value="' + esc(b.id) + '"' + (b.id === sel ? " selected" : "") + ">" + esc(b.name) + "</option>";
    }).join("");
  }
  /* v1.0.26: সব এন্ট্রি ফর্মের শাখা-ঘর — শাখা থাকলেই দেখা যায়; তৈরির
   * সময় সক্রিয় শাখা-দৃশ্য আগে থেকে বসে (বদলানো যায়), এডিটে রেকর্ডের
   * নিজের শাখা বসে। অপশন শুধু অনুমোদিত শাখা (branchOptions)। */
  function branchFieldHTML(id, sel) {
    if (!H.hasBranches(D())) return "";
    return '<label>' + t("branch") + '<select id="' + id + '">' + branchOptions(sel || writeBranch(), false) + "</select></label>";
  }
  function branchVal(el, id, fallback) {
    var n = $(id, el);
    return n ? n.value : (fallback !== undefined ? fallback : writeBranch());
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
  /* ================= v1.0.7 বিশুদ্ধ সাহায্যকারী (DOM ছাড়া টেস্টযোগ্য) ================= */
  function modalStackPush(stack, entry) { stack.push(entry); return stack.length; }
  function modalStackPop(stack) {
    var popped = stack.length ? stack.pop() : null;
    return { popped: popped, top: stack.length ? stack[stack.length - 1] : null, depth: stack.length };
  }
  function defaultRangeFor(key, todayStr) {
    return key === "cash" ? { from: todayStr, to: todayStr } : { from: "", to: "" };
  }
  function getRangeFrom(map, key, todayStr) {
    var r = map && map[key];
    if (r && (r.from != null || r.to != null)) return { from: r.from || "", to: r.to || "" };
    return defaultRangeFor(key, todayStr);
  }
  function setRangeIn(map, key, r) {
    map[key] = { from: (r && r.from) || "", to: (r && r.to) || "" };
    return map[key];
  }
  function rangeIsAllTime(r) { return !r || (!r.from && !r.to); }
  function presetOfRange(r, todayStr, dateRangeFn) {
    if (rangeIsAllTime(r)) return "all";
    var kinds = ["today", "week", "month", "lastMonth"];
    for (var i = 0; i < kinds.length; i++) {
      var p = dateRangeFn(kinds[i], todayStr);
      if (p && p.from === r.from && p.to === r.to) return kinds[i];
    }
    return "custom";
  }
  function chartGeom(maxV, minV, plotH) {
    var mx = Math.max(0, maxV || 0), mn = Math.min(0, minV || 0);
    var span = mx - mn;
    if (!(span > 0)) span = 1;
    var scale = plotH / span;
    return { max: mx, min: mn, span: span, scale: scale, zeroY: mx * scale };
  }
  function pdfPageSlices(totalH, pageH, headerH) {
    totalH = Math.max(0, Math.round(totalH || 0));
    pageH = Math.max(1, Math.round(pageH || 1));
    headerH = Math.max(0, Math.min(Math.round(headerH || 0), pageH - 1));
    if (totalH <= pageH) return [{ y: 0, h: totalH, header: false }];
    var slices = [], y = 0, first = true;
    while (y < totalH) {
      var avail = first ? pageH : pageH - headerH;
      var h = Math.min(avail, totalH - y);
      slices.push({ y: y, h: h, header: !first && headerH > 0 });
      y += h; first = false;
    }
    return slices;
  }
  function printRoute(isNativePlatform) { return isNativePlatform ? "native" : "web"; }
  function truncateToWidth(text, maxW, measureFn) {
    var s = String(text == null ? "" : text);
    if (!(maxW > 0)) return "";
    if (measureFn(s) <= maxW) return s;
    var ell = "…", lo = 0, hi = s.length;
    while (lo < hi) {
      var mid = Math.ceil((lo + hi) / 2);
      if (measureFn(s.slice(0, mid) + ell) <= maxW) lo = mid; else hi = mid - 1;
    }
    return s.slice(0, lo) + ell;
  }
  function stockStateFallback(stock, lowAt) {
    var s = Number(stock) || 0, lo = Number(lowAt) || 0;
    if (s <= 0) return "out";
    if (lo > 0 && s <= lo) return "low";
    return "ok";
  }
  /* স্টকের অবস্থা: ইঞ্জিনের H.stockState থাকলে সেটাই, নইলে একই নিয়মের স্থানীয় রূপ */
  function stockStateOf(stock, lowAt) {
    try {
      if (H && typeof H.stockState === "function") return H.stockState(stock, lowAt);
    } catch (e) {}
    return stockStateFallback(stock, lowAt);
  }
  function stockBadgeHTML(stock, lowAt) {
    var st = stockStateOf(stock, lowAt);
    if (st === "out") return '<span class="badge badge-out">স্টক নেই</span>';
    if (st === "low") return '<span class="badge badge-low">' + t("lowStock") + "</span>";
    return "";
  }

  /* ================= মোডাল স্ট্যাক (v1.0.7, অডিট #6) =================
   * প্রতিটি openModal নতুন স্তর যোগ করে; আগের স্তরের DOM নোড জীবিত থাকে
   * (লুকানো), তাই ফর্মের লেখা মান ও বাইন্ডিং অক্ষত ফিরে আসে। closeModal
   * এক স্তর নামায়। confirmDlg "না" বললে নিচের ফর্ম হুবহু ফিরে পায়। */
  var modalStack = [];
  /* v1.0.29: opts.beforeClose(done) — Escape/বাইরে চাপ/Back-এ বন্ধের আগে
   * ডাকা হয়; done() ডাকলেই বন্ধ হবে (যেমন স্ক্যান-গণনায় ক্যামেরা বন্ধ +
   * গোনা তথ্যের নিশ্চিতকরণ)। closeModal(true) জোর করে বন্ধ করে। */
  function openModal(html, bind, opts) {
    var rootEl = $("#modalRoot");
    var back = document.createElement("div");
    back.className = "modal-back";
    back.innerHTML = '<div class="modal" role="dialog">' + html + "</div>";
    var modal = back.querySelector(".modal");
    var entry = { back: back, modal: modal, scroll: 0, beforeClose: opts && opts.beforeClose };
    back.addEventListener("click", function (e) { if (e.target === back) closeModal(); });
    if (modalStack.length) {
      var prev = modalStack[modalStack.length - 1];
      prev.scroll = prev.modal.scrollTop;
      prev.back.style.display = "none";
    }
    rootEl.appendChild(back);
    modalStackPush(modalStack, entry);
    /* v1.0.11: bind-এর ভেতরের ভুলে মোডাল নীরবে মরা থাকবে না —
     * ভুলটা ধরে বার্তা দেখানো হয় (মোডাল বন্ধ করা যায়)। */
    if (bind) { try { bind(modal); } catch (e) { try { toast("কিছু একটা সমস্যা হয়েছে: " + String(e && e.message || e), true); } catch (e2) {} if (root.console) console.error(e); } }
    return modal;
  }
  function closeModal(force) {
    var top = modalStack.length ? modalStack[modalStack.length - 1] : null;
    if (!force && top && top.beforeClose && !top._closing) {
      top._closing = true;
      try {
        /* done() = বন্ধ করুন; done(false) = খোলা থাকুক */
        top.beforeClose(function (ok) { top._closing = false; if (ok !== false) closeModal(true); });
      } catch (e) { top._closing = false; closeModal(true); }
      return;
    }
    var res = modalStackPop(modalStack);
    if (!res.popped) { $("#modalRoot").innerHTML = ""; return; }
    if (res.popped.back.parentNode) res.popped.back.parentNode.removeChild(res.popped.back);
    if (res.top) { res.top.back.style.display = ""; res.top.modal.scrollTop = res.top.scroll || 0; }
  }
  function closeAllModals() { while (modalStack.length) closeModal(true); }
  function modalOpen() { return modalStack.length > 0; }
  function modalDepth() { return modalStack.length; }
  try {
    document.addEventListener("keydown", function (e) {
      if ((e.key === "Escape" || e.keyCode === 27) && modalOpen()) closeModal();
    });
  } catch (e) {}

  /* ================= প্রতি-স্ক্রিন তারিখ-পরিসর (v1.0.7, অডিট #3) =================
   * প্রতিটি স্ক্রিনের নিজের key (pl, led, stk, cash…) — এক জায়গার বদল
   * অন্য জায়গায় ছড়ায় না। ডিফল্ট সব-সময়; শুধু ক্যাশবুক ("cash") আজ। */
  var ranges = {};
  function getRange(key) { return getRangeFrom(ranges, key || "all", today()); }
  function setRange(key, r) {
    var v = setRangeIn(ranges, key, r);
    App.range = { from: v.from, to: v.to };
    App._rangeKey = key;
    return v;
  }
  function rangeBar(key, legacyR) {
    key = key || "all";
    if (legacyR) setRange(key, legacyR);
    var r = getRange(key);
    var preset = presetOfRange(r, today(), H.dateRange);
    var warn = rangeIsAllTime(r) ? " hide" : "";
    return '<div class="card noprint range-bar" data-range-key="' + esc(key) + '"><div class="row">' +
      '<label>' + t("from") + '<input type="date" id="' + key + 'From" value="' + esc(r.from || "") + '"></label>' +
      '<label>' + t("to") + '<input type="date" id="' + key + 'To" value="' + esc(r.to || "") + '"></label></div>' +
      '<div class="seg">' +
      ["today", "week", "month", "lastMonth", "all"].map(function (k) {
        var lb = k === "today" ? t("today") : k === "week" ? t("thisWeek") : k === "month" ? t("thisMonth") : k === "lastMonth" ? t("lastMonth") : t("allTime");
        return '<button type="button" data-range="' + k + '"' + (preset === k ? ' class="on"' : "") + ">" + lb + "</button>";
      }).join("") + "</div>" +
      '<div class="range-warn' + warn + '" data-range-warn>⚠ সব লেনদেন দেখাচ্ছে না — পরিসর চালু আছে ' +
      '<button type="button" class="btn ghost sm" data-range-reset>' + t("allTime") + "</button></div></div>";
  }
  function bindRange(el, key, onChange) {
    key = key || "all";
    var bar = el.querySelector('[data-range-key="' + key + '"]') || el;
    function refreshBar() {
      var r = getRange(key);
      var preset = presetOfRange(r, today(), H.dateRange);
      $all("[data-range]", bar).forEach(function (b) {
        b.className = b.getAttribute("data-range") === preset ? "on" : "";
      });
      var w = bar.querySelector("[data-range-warn]");
      if (w) w.className = "range-warn" + (rangeIsAllTime(r) ? " hide" : "");
    }
    function apply(r) {
      setRange(key, r);
      var v = getRange(key);
      var f = $("#" + key + "From", el), to = $("#" + key + "To", el);
      if (f) f.value = v.from || ""; if (to) to.value = v.to || "";
      refreshBar();
      onChange(v);
    }
    $all("[data-range]", bar).forEach(function (b) {
      b.onclick = function () {
        var k = b.getAttribute("data-range");
        apply(k === "all" ? { from: "", to: "" } : H.dateRange(k));
      };
    });
    var reset = bar.querySelector("[data-range-reset]");
    if (reset) reset.onclick = function () { apply({ from: "", to: "" }); };
    var f = $("#" + key + "From", el), to = $("#" + key + "To", el);
    function manual() { apply({ from: f ? f.value : "", to: to ? to.value : "" }); }
    if (f) f.onchange = manual; if (to) to.onchange = manual;
    refreshBar();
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
    if (id.indexOf("sale") === 0 || id === "quoteForm" || id === "challanForm" || id === "quotations" || id === "challans" || id === "billChallan" || id === "invoice" || id === "webOrders") return "sale";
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
  /* v1.0.18: ভারী স্ক্রিন-স্ক্রিপ্ট প্রথম পেইন্টের পরে লোড হয় — বুট
   * হালকা থাকে। স্ক্রিন তৈরি না হলে নেভিগেশন সারিতে থাকে। */
  App.screensReady = false;
  App.goQueue = [];
  function loadLazyScripts() {
    if (App.lazyStarted) return;
    App.lazyStarted = true;
    var files = ["js/qr.js", "js/barcode.js", "js/xlsx.js", "js/screens-core.js", "js/screens-new.js"];
    var chain = Promise.resolve();
    files.forEach(function (src) {
      chain = chain.then(function () {
        return new Promise(function (res) {
          var s = document.createElement("script");
          s.src = src; s.onload = res; s.onerror = res;
          document.body.appendChild(s);
        });
      });
    });
    chain.then(function () {
      App.screensReady = true;
      var q = App.goQueue; App.goQueue = [];
      q.forEach(function (g) { go(g.id, g.params, g.replace); });
      if (!q.length) rerender();
    });
  }
  function go(id, params, replace) {
    if (!App.screens[id] && !App.screensReady) { App.goQueue.push({ id: id, params: params, replace: replace }); return; }
    if (!App.screens[id]) id = "dashboard";
    snapshotEntry(App.current);
    var entry = { id: id, params: params || {} };
    if (replace && App.stack.length) App.stack[App.stack.length - 1] = entry;
    else App.stack.push(entry);
    render(entry);
    if (replace) { try { history.replaceState({ hisab: id }, "", "#" + id); } catch (e) {} }
    else histPush(id);
  }
  function back() {
    if (modalOpen()) { closeModal(); return true; }
    if (App.stack.length > 1) { App.stack.pop(); render(App.stack[App.stack.length - 1], { restore: true }); return true; }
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
    renderNav(); renderBranchBar(); renderProfileChip();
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
    renderSidebar();
    $all("[data-nav]", nav).forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute("data-nav");
        /* ট্যাবে চাপ দিলে সেই ট্যাবের মূল পেইজ একদম উপর থেকে নতুন করে খোলে
         * (মালিকের নির্দেশ 2026-12-04)। ব্যাক বাটনের আচরণ আলাদা: প্রবাহের
         * ভিতরে ব্যাক চাপলে আগের জায়গাতেই ফেরে (back() → restore)। */
        tabRoot(id);
      };
    });
  }

  /* ট্যাবের মূল পেজ একদম উপর থেকে নতুন করে খোলে (নিচের নেভ + PC সাইডবার) */
  function tabRoot(id) {
    App.stack = [{ id: id, params: {} }];
    render(App.stack[0]);
    histPush(id);
  }
  /* PC সাইডবার (বড় স্ক্রিনে CSS দেখায়; ছোট স্ক্রিনে লুকানো থাকে) */
  function renderSidebar() {
    var bar = $("#sidebar");
    if (!bar) return;
    var cur = App.current ? App.current.id : "dashboard";
    var tab = navTabOf(cur);
    var main = [
      ["dashboard", "▦", t("dashboard"), true],
      ["sale", "🧾", t("sale"), can("sale", 1)],
      ["purchase", "🛒", t("purchase"), can("purchase", 1)],
      ["reports", "📊", t("reports"), can("report", 1)]
    ];
    function item(it, isMain) {
      var on = isMain ? (tab === it[0] && (cur === it[0] || navTabOf(cur) === it[0])) : (cur === it[0]);
      if (isMain && it[0] !== "dashboard" && cur !== it[0]) on = tab === it[0];
      return '<button type="button" class="side-item' + (on ? " on" : "") + '" data-side="' + it[0] + '"' +
        (isMain ? ' data-main="1"' : "") + (it[3] ? "" : " disabled") +
        '><span class="ic">' + it[1] + '</span><span class="lb">' + esc(it[2]) + "</span></button>";
    }
    var html = '<div class="side-group">ড্যাশবোর্ড / আরো</div>' +
      main.map(function (it) { return item(it, true); }).join("");
    moreGroups().forEach(function (g) {
      var items = g[1].filter(function (it) { return it[4]; });
      if (!items.length) return;
      html += '<div class="side-group">' + esc(g[0]) + "</div>" +
        items.map(function (it) { return item([it[0], it[1], it[2], true], false); }).join("");
    });
    html += '<div class="side-foot">Confidence Hisab v' + APP_VERSION + " (PC)</div>";
    bar.innerHTML = html;
    $all("[data-side]", bar).forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute("data-side");
        if (b.getAttribute("data-main")) tabRoot(id);
        else go(id, {});
      };
    });
  }
  /* PC ব্রাউজার-ইতিহাস: ব্যাক বাটনে আগের পেজে ফেরে */
  var histGuard = false;
  function histPush(id) {
    if (histGuard) return;
    try { history.pushState({ hisab: id }, "", "#" + id); } catch (e) {}
  }
  function onPopState() {
    histGuard = true;
    try { if (!back()) { App.stack = [{ id: "dashboard", params: {} }]; render(App.stack[0]); } }
    finally { histGuard = false; }
  }
  function renderBranchBar() {
    var bar = $("#branchBar");
    if (!H.hasBranches(D()) || !feat("branches")) { bar.className = "branch-bar hide"; bar.innerHTML = ""; return; }
    bar.className = "branch-bar noprint";
    var allowed = allowedBranchIds();
    /* v1.0.12: এক শাখার সদস্য — সিলেক্টর লাগে না, শাখার নামই দেখায় */
    if (allowed && allowed.length === 1) {
      App.branchFilter = allowed[0];
      bar.innerHTML = "<span>🏬 " + t("branch") + ": <b>" + esc(H.branchName(D(), allowed[0])) + "</b></span>";
      return;
    }
    if (allowed && App.branchFilter && App.branchFilter !== "all" && allowed.indexOf(App.branchFilter) < 0) App.branchFilter = "all";
    bar.innerHTML = "<span>🏬 " + t("branch") + ":</span><select id=\"branchSel\" style=\"flex:1;min-height:40px\">" +
      branchOptions(App.branchFilter, true) + "</select>";
    $("#branchSel", bar).onchange = function (e) {
      App.branchFilter = e.target.value;
      if (App.branchFilter !== "all") S.setBranch(App.branchFilter);
      rerender();
    };
  }

  /* থিম (v1.0.22: ডিভাইস-স্থানীয় — এক ফোনের থিম অন্য ফোনে যায় না) */
  function applyTheme() {
    var th = S.getTheme ? S.getTheme() : (settings().theme || "system");
    var dark = th === "dark" || (th === "system" && root.matchMedia && root.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    document.documentElement.lang = lang() === "en" ? "en" : "bn";
  }

  /* ================= গেট ================= */
  function showGate(html, bind, kind) {
    var g = $("#gate");
    g.className = "gate";
    App.gateKind = kind || "";
    $("#gateBox").innerHTML = html;
    if (bind) bind($("#gateBox"));
  }
  function hideGate() { $("#gate").className = "gate hide"; $("#gateBox").innerHTML = ""; App.gateKind = ""; }
  function gateLoading() {
    showGate('<h1>' + t("appName") + '</h1><p class="muted">' + t("loading") + "</p>");
  }
  /* v1.0.21: লগইন পেজে শুধু লগইন — মালিক/কর্মী বাছাই লগইনের আগে
   * নয়; ভূমিকা অ্যাকাউন্ট থেকে আসে। নতুন সেটআপ আলাদা পেজে। */
  function gateLogin(extra) {
    if (App.gateKind === "login" && !extra) return; /* v1.0.33: snapshot-এ লেখা ঘর মুছবে না */
    showGate(
      "<h1>" + t("appName") + "</h1>" +
      (extra ? '<div class="alert">' + esc(extra) + "</div>" : "") +
      '<label>' + t("email") + '<input id="gEmail" type="email" autocomplete="username"></label>' +
      '<label>' + t("password") + '<input id="gPw" type="password" autocomplete="current-password"></label>' +
      '<div id="gMsg" class="bad small"></div>' +
      '<button class="btn block" id="gLogin" type="button">' + t("login") + "</button>" +
      '<p class="small muted" style="text-align:center">লগইন করলেই আপনার ভূমিকা (মালিক/কর্মী) ও শাখা অ্যাকাউন্ট থেকে আসবে।</p>' +
      '<div class="acts"><button class="btn ghost sm" id="gReset" type="button">পাসওয়ার্ড ভুলে গেছি</button></div>' +
      '<div class="acts"><button class="btn ghost sm" id="gSetup" type="button">নতুন দোকান? সেটআপ করুন</button></div>',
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
        $("#gSetup", b).onclick = gateSetupChoice;
      });
  }
  function gateSetupChoice() {
    showGate(
      "<h1>নতুন সেটআপ</h1>" +
      '<p class="muted small">একবারই লাগে। সেটআপের পর সবাই একই লগইন পেজ দিয়ে ঢুকবে — ভূমিকা অ্যাকাউন্ট থেকে আসবে।</p>' +
      '<button class="btn block" id="gOwner" type="button">নতুন দোকান তৈরি করুন</button>' +
      '<button class="btn ghost block" id="gStaff" type="button">সংযোগ কোড দিয়ে যোগ দিন</button>' +
      '<div class="acts"><button class="btn ghost sm" id="gLocal" type="button">ক্লাউড ছাড়া এই ফোনেই ব্যবহার করুন</button></div>' +
      '<div class="acts"><button class="btn ghost sm" id="gBack" type="button">' + t("back") + "</button></div>",
      function (b) {
        $("#gOwner", b).onclick = gateOwnerSetup;
        $("#gStaff", b).onclick = gateStaff;
        $("#gBack", b).onclick = function () { gateLogin(); };
        $("#gLocal", b).onclick = function () {
          confirmDlg("ক্লাউড সিঙ্ক বন্ধ হয়ে যাবে; ডাটা শুধু এই ফোনে থাকবে। চলবে?").then(function (ok) {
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
        $("#oBack", b).onclick = function () { gateSetupChoice(); };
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
        $("#sBack", b).onclick = function () { gateSetupChoice(); };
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
      '<div class="alert"><b>⚠ এই নিয়মে মালিক হবেন uid: ' + esc(uid || "") + "</b><br>শুধু মালিকের নিজের অ্যাকাউন্টের এই পেজ থেকেই কপি করে বসান — অন্য কারো পাঠানো কপি বসাবেন না।</div>" +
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
      '<div class="acts"><button class="btn ghost sm" id="gsLocal" type="button">ক্লাউড ছাড়া এই ফোনেই ব্যবহার করুন</button></div>',
      function (b) {
        var o = $("#gsOut", b); if (o) o.onclick = function () { S.signOut(); };
        $("#gsLocal", b).onclick = function () {
          S.leaveMulti(); try { location.reload(); } catch (e) { startLocal(); }
        };
      });
  }
  /* v1.0.27 (F-14): প্রথম লগইনে পাসওয়ার্ড বদল বাধ্যতামূলক — বদল না
   * করে অ্যাপে ঢোকা যাবে না (লগআউট করা যাবে)। */
  function gateMustChangePw() {
    if (App.gateKind === "mustChangePw") return; /* v1.0.33: snapshot এলে লেখা পাসওয়ার্ড মুছবে না */
    var p = S.myProfile ? S.myProfile() : null;
    showGate('<h1>পাসওয়ার্ড বদলান</h1>' +
      '<p>নিরাপত্তার জন্য প্রথম লগইনে নিজের পাসওয়ার্ড বসাতে হবে। মালিকের দেওয়া পাসওয়ার্ড আর চলবে না।</p>' +
      (p ? '<p class="muted">' + esc(p.name || "") + (p.email ? " • " + esc(p.email) : "") + "</p>" : "") +
      '<label>বর্তমান পাসওয়ার্ড<input id="mcCur" type="password"></label>' +
      '<label>নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)<input id="mcNew" type="password"></label>' +
      '<label>নতুন পাসওয়ার্ড আবার<input id="mcNew2" type="password"></label>' +
      '<div id="mcMsg" class="bad small"></div>' +
      '<button class="btn block" id="mcGo" type="button">পাসওয়ার্ড বদলান</button>' +
      '<div class="acts"><button class="btn ghost" id="mcOut" type="button">' + t("logout") + "</button></div>",
      function (b) {
        $("#mcOut", b).onclick = function () { S.signOut(); };
        $("#mcGo", b).onclick = function () {
          var cur = val(b, "#mcCur"), nw = val(b, "#mcNew"), nw2 = val(b, "#mcNew2");
          var msg = $("#mcMsg", b);
          if (!cur) { msg.textContent = "বর্তমান পাসওয়ার্ড দিন।"; return; }
          if (nw.length < 8) { msg.textContent = "নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের দিন।"; return; }
          if (nw !== nw2) { msg.textContent = "দুই জায়গায় নতুন পাসওয়ার্ড মেলেনি।"; return; }
          if (nw === cur) { msg.textContent = "নতুন পাসওয়ার্ড আগেরটার থেকে আলাদা দিন।"; return; }
          if (S.weakPassword && S.weakPassword(nw, p && p.email)) { msg.textContent = "পাসওয়ার্ডটি দুর্বল — অক্ষর ও সংখ্যা মিশিয়ে শক্ত পাসওয়ার্ড দিন।"; return; }
          msg.textContent = t("loading");
          S.changeMyPassword(cur, nw).then(function (r) {
            if (r.ok) { toast("পাসওয়ার্ড বদলানো হয়েছে ✔"); App.ready = true; maybePinThenStart(); maybeAccessNotice(); }
            else if (r.passwordChanged) { toast(r.error, true); App.ready = true; maybePinThenStart(); maybeAccessNotice(); }
            else msg.textContent = r.error || t("failed");
          });
        };
      });
  }
  /* v1.0.27 (F-15): লিংকের দোকান-কনফিগ নিশ্চিতকরণ */
  function gateFbHashConfirm() {
    var pend = S.pendingFbHash ? S.pendingFbHash() : null;
    if (!pend) { startLocal(); return; }
    showGate('<h1>দোকানে যোগ দেবেন?</h1>' +
      '<p>এই লিংকে একটি দোকানের ক্লাউড সংযোগ আছে।</p>' +
      '<div class="alert"><b>প্রকল্প (project): ' + esc(pend.projectId || "—") + "</b><br>দোকান: " + esc(pend.shop || "main") + "</div>" +
      '<p class="small muted">শুধু মালিকের দেওয়া লিংক হলেই যোগ দিন। অচেনা লিংক হলে "না" চাপুন — আপনার তথ্য আগের মতোই থাকবে।</p>' +
      '<button class="btn block" id="fhYes" type="button">হ্যাঁ, এই দোকানে যোগ দিন</button>' +
      '<div class="acts"><button class="btn ghost" id="fhNo" type="button">না, বাতিল করুন</button></div>',
      function (b) {
        $("#fhYes", b).onclick = function () {
          S.acceptFbHash();
          try { location.reload(); } catch (e) { gateLoading(); S.initFirebase({}).catch(function () {}); }
        };
        $("#fhNo", b).onclick = function () { S.rejectFbHash(); startLocal(); };
      });
  }
  /* v1.0.24: সংস্করণ-গেটের আটকানো পেজ — আপডেট ছাড়া ঢোকা যাবে না */
  function gateVersionBlocked() {
    var info = (S.versionBlockedInfo && S.versionBlockedInfo()) || {};
    var unsent = 0;
    try { unsent = S.unsentCount(); } catch (e) {}
    var native = N.isNative && N.isNative();
    showGate('<h1>নতুন সংস্করণ দরকার</h1>' +
      '<p>এই ডিভাইসের সংস্করণ পুরনো। হিসাবের তথ্য নিরাপদ রাখতে <b>আপডেট করে তবেই</b> ঢুকতে হবে — পুরনো সংস্করণ দিয়ে আর কাজ করা যাবে না।</p>' +
      '<p class="muted">এই ডিভাইসে আছে: <b>v' + esc(info.ownName || APP_VERSION) + '</b> · দরকার: <b>v' + esc(info.requiredName || "") + '</b> বা নতুন' +
      (info.by ? ' · আপডেট করেছেন: ' + esc(info.by) : "") + '</p>' +
      (native
        ? '<p>করণীয়: নতুন APK ফাইলটি ইনস্টল করুন (আগেরটার উপরেই বসবে, তথ্য থাকবে), তারপর অ্যাপ আবার খুলুন।</p>'
        : '<p>করণীয়: নতুন PC ফাইল (zip) আপলোড করে পেজ আবার লোড করুন। ফোনে হলে নতুন APK ইনস্টল করুন।</p>') +
      (unsent > 0
        ? '<p class="alert ok">তোমার ' + fmt(unsent) + 'টি না-পাঠানো এন্ট্রি নিরাপদে আছে — আপডেটের পর সেগুলো ক্লাউডে পাঠানো হবে।</p>'
        : '<p class="muted">সব তথ্য ক্লাউডে সংরক্ষিত আছে।</p>') +
      '<div class="acts"><button class="btn ghost" id="vbOut" type="button">' + t("logout") + '</button></div>' +
      '<p class="small muted" style="text-align:center">' + t("appName") + " • " + t("version") + " " + APP_VERSION + "</p>",
      function (b) {
        var out = $("#vbOut", b);
        if (out) out.onclick = function () { S.signOut(); };
      });
  }
  /* v1.0.33: অ্যাক্সেস নোটিশ — শুধু যাঁর ডকে আছে তিনিই দেখেন */
  var accessNoticeShowing = "";
  function maybeAccessNotice() {
    if (!App.ready || !S.myAccessNotices) return;
    var list = S.myAccessNotices();
    if (!list.length) return;
    var key = list.map(function (n) { return n.id; }).join(",");
    if (accessNoticeShowing === key || modalOpen()) return;
    accessNoticeShowing = key;
    if (N.notifyNow) N.notifyNow("Confidence Hisab — অ্যাক্সেস বদলেছে", list[list.length - 1].text).catch(function () {});
    openModal("<h3>🔔 আপনার অ্যাক্সেস বদলেছে</h3>" +
      list.map(function (n) { return '<p class="small">' + esc(n.text) + "</p>"; }).join("") +
      '<div class="acts"><button class="btn block" id="anOk" type="button">বুঝেছি</button></div>',
      function (m) {
        $("#anOk", m).onclick = function () {
          S.dismissAccessNotices(list.map(function (n) { return n.id; })).then(function () {
            accessNoticeShowing = ""; closeModal();
          });
        };
      });
  }
  function onGate(state, extra) {
    App.gateState = state;
    if (state === "ready" && S.versionBlockedInfo && S.versionBlockedInfo()) { gateVersionBlocked(); return; }
    if (state === "loading") gateLoading();
    else if (state === "login") { gateLogin(); App.gateKind = "login"; }
    else if (state === "rules") gateRules(extra);
    else if (state === "nomember") gateSimple("অনুমতি পাওয়া যায়নি", "এই ইমেইলটি দোকানের সদস্য তালিকায় নেই। মালিককে বলুন আপনাকে যোগ করতে।", true);
    else if (state === "disabled") gateSimple("অ্যাকাউন্ট বন্ধ", "আপনার অ্যাকাউন্টটি মালিক বন্ধ করে দিয়েছেন।", true);
    else if (state === "denied") gateSimple("অনুমতি অস্বীকার", "সার্ভার অনুমতি দিচ্ছে না। মালিককে জানান।", true);
    else if (state === "offline") gateSimple("সংযোগ হচ্ছে না", "ইন্টারনেট সংযোগ পরীক্ষা করে আবার খুলুন। আপনার ফোনের ডাটা নিরাপদ আছে।", false);
    else if (state === "ready") {
      if (S.mustChangePassword && S.mustChangePassword()) { gateMustChangePw(); App.gateKind = "mustChangePw"; return; }
      App.ready = true; maybePinThenStart(); maybeAccessNotice();
    }
  }

  /* ================= PIN লক ================= */
  function pinEnabled() {
    /* v1.0.27 (F-06): PIN ডিভাইস-স্থানীয় */
    return !!(S.pinState && S.pinState().enabled);
  }
  function maybePinThenStart() {
    if (pinEnabled() && !App.unlocked) { if (!App.pinShowing) { App.pinShowing = true; showPin(); } return; }
    App.pinShowing = false;
    hideGate(); startApp();
  }
  function showPin() {
    var pin = "";
    var bioOn = !!(S.pinState && S.pinState().biometric);
    showGate('<h1 style="text-align:center">🔒 ' + t("pinTitle") + '</h1><p class="muted" style="text-align:center">' + t("pinEnter") + "</p>" +
      '<div class="pin-dots" id="pinDots"></div><div id="pinMsg" class="bad small" style="text-align:center"></div>' +
      (bioOn ? '<div style="text-align:center;margin:8px 0"><button type="button" class="btn" id="pinBio">👆 ফিঙ্গারপ্রিন্ট দিয়ে খুলুন</button></div>' : "") +
      '<div class="pin-pad" id="pinPad"></div>', function (b) {
      function bioUnlock() {
        N.biometricAuth("Confidence Hisab খুলুন").then(function (r) {
          if (r.ok) { App.unlocked = true; hideGate(); startApp(); }
          else { var m = $("#pinMsg", b); if (m) m.textContent = "ফিঙ্গারপ্রিন্ট মেলেনি — PIN দিন"; }
        });
      }
      var bioBtn = $("#pinBio", b);
      if (bioBtn) {
        bioBtn.onclick = bioUnlock;
        N.biometricAvailable().then(function (av) { if (av) bioUnlock(); else bioBtn.style.display = "none"; });
      }
      function draw() {
        $("#pinDots", b).innerHTML = [0, 1, 2, 3, 4, 5].map(function (i) {
          return '<span class="' + (pin.length > i ? "on" : "") + '"></span>';
        }).join("");
        var li = S.pinLockInfo ? S.pinLockInfo() : { locked: false };
        if (li.locked) $("#pinMsg", b).textContent = "অনেকবার ভুল হয়েছে — " + li.waitSec + " সেকেন্ড পরে আবার চেষ্টা করুন।";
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
              else {
                var li2 = S.pinLockInfo ? S.pinLockInfo() : { locked: false };
                if (li2.locked) { pin = ""; draw(); }
                else if (pin.length >= 8) { $("#pinMsg", b).textContent = t("pinWrong"); pin = ""; draw(); }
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
    /* v1.0.18: ক্যাশ-সদস্য দিয়ে আগেই শুরু হলে আসল সদস্য ডক এলে
     * আবার "ready" আসে — তখন স্ক্রিন/নেভিগেশন রিসেট নয়, শুধু
     * বর্তমান পেজ নতুন করে দেখানো। */
    if (App.started) { rerender(); return; }
    App.started = true;
    applyTheme();
    initPullRefresh();
    App.stack = [{ id: "dashboard", params: {} }];
    render(App.stack[0]);
    loadLazyScripts();
    scheduleReminders();
    maybeAutoAssignBarcodes(); maybeMigratePhotos();
    try {
      S.checkAutoBackup(function (data, name) {
        return N.saveFile ? N.saveFile(name, data, "application/json") : Promise.resolve({ ok: false });
      }).catch(function () {});
    } catch (e) {}
  }

  /* v1.0.9: আপডেটের পর প্রথমবার খুললেই বারকোড-ছাড়া সব পণ্যে ক্রমিক
   * অনুযায়ী 894 বারকোড বসে (শুধু স্টক লেখার অধিকার থাকলে; প্যাকেটের
   * নিজের কোড ছোঁয়া হয় না)। একবারের সারাংশ দেখায়। পণ্য তালিকায়
   * "সব পণ্যে বারকোড বসান" বোতামও আছে। */
  var bcAutoRan = false;
  function showBarcodeAssignSummary(res, repRes) {
    var list = (res && res.list) || [];
    var repairs = (repRes && repRes.list) || [];
    var invalid = (repRes && repRes.invalidPacket) || [];
    if (!list.length && !repairs.length && !invalid.length) return;
    openModal("<h3>🏷 বারকোড ঠিক করা হয়েছে</h3>" +
      (repairs.length ? '<p class="small"><b>' + fmt(repairs.length) + "টি ভুল বারকোড মেরামত করা হয়েছে</b> (ক্রমিক একই, চেক অঙ্ক ঠিক করা)।</p>" +
        tableHTML([{ t: "পণ্য" }, { t: "আগের কোড" }, { t: "নতুন কোড" }], repairs.slice(0, 50).map(function (x) {
          return "<tr><td>" + esc(x.n || "") + "</td><td>" + esc(x.oldCode || "") + "</td><td>" + esc(x.newCode || "") + "</td></tr>";
        })) + (repairs.length > 50 ? '<p class="small muted">আরো ' + fmt(repairs.length - 50) + "টি…</p>" : "") : "") +
      (list.length ? '<p class="small">' + fmt(list.length) + "টি পণ্যে নতুন 894 বারকোড বসানো হয়েছে। প্যাকেটের নিজের বারকোড থাকা পণ্য বদলানো হয়নি। নতুন পণ্য যোগ করলেই পরের ক্রমিকের বারকোড নিজে নিজে বসবে।</p>" +
        tableHTML([{ t: "পণ্য" }, { t: "বারকোড" }], list.slice(0, 50).map(function (x) {
          return "<tr><td>" + esc(x.n || "") + "</td><td>" + esc(x.newCode || "") + "</td></tr>";
        })) + (list.length > 50 ? '<p class="small muted">আরো ' + fmt(list.length - 50) + "টি পণ্য…</p>" : "") : "") +
      (invalid.length ? '<p class="small warn-t">⚠ ' + fmt(invalid.length) + "টি পণ্যের বারকোড ঠিক নয় (প্যাকেটের কোড) — ওগুলোর লেবেলে বার আসবে না। পণ্য এডিট থেকে সঠিক বারকোড স্ক্যান করে বসান:</p>" +
        '<p class="small">' + invalid.slice(0, 10).map(function (x) { return esc(x.n || "") + " (" + esc(x.code || "") + ")"; }).join("<br>") + (invalid.length > 10 ? "<br>আরো " + fmt(invalid.length - 10) + "টি…" : "") + "</p>" : "") +
      '<div class="acts"><button class="btn" id="bcSumOk" type="button">ঠিক আছে</button></div>',
      function (m) { $("#bcSumOk", m).onclick = closeModal; });
  }
  /* v1.0.16 (#2): একবারের ছবি-মাইগ্রেশন + স্টোরেজ সতর্কতা */
  var photoMigStarted = false;
    function maybeMigratePhotos() {
      if (photoMigStarted || !S.migratePhotos) return;
      photoMigStarted = true;
      var lastPct = -1;
      S.migratePhotos(function (pr) {
        var pct = pr.total ? Math.round(pr.done * 100 / pr.total) : 100;
        if (pct !== lastPct && pct % 25 === 0) { lastPct = pct; toast("পুরনো ছবি ছোট করা হচ্ছে… " + bnNum(pct) + "%"); }
      }).then(function (r) {
        if (r && r.count) toast("ছবি ছোট করা শেষ — " + bnNum(r.count) + "টি ছবি হালকা হয়েছে ✔");
        checkStorageSoon();
      }).catch(function () {});
    }
    function checkStorageSoon() {
      if (!S.storageUsageAsync) return;
      S.storageUsageAsync().then(function (u) {
        if (u && (u.bytes >= 4 * 1024 * 1024 || u.pct >= 0.8)) {
          toast("স্টোরেজ প্রায় ভরে গেছে (" + bnNum(Math.round(u.bytes / 1024 / 1024 * 10) / 10) + " MB) — ব্যাকআপ নিয়ে অপ্রয়োজনীয় ছবি সরান।", true);
        }
      }).catch(function () {});
    }
    function maybeAutoAssignBarcodes() {
    if (bcAutoRan) return;
    bcAutoRan = true;
    try {
      if (!feat("barcode")) return;
      if (!can("stock", 2)) return; /* পড়ার অধিকার মাত্র — মালিকের ফোনে বসবে */
      var needRepair = !settings().barcodeFixV110;
      var needAssign = !settings().barcodeAutoV109;
      if (!needRepair && !needAssign) return;
      var repP = needRepair && S.repairBarcodes ? S.repairBarcodes().catch(function () { return null; }) : Promise.resolve(null);
      repP.then(function (repRes) {
        if (needRepair) S.updateSettings({ barcodeFixV110: true }).catch(function () {});
        var missing = H.missingBarcodeCount ? H.missingBarcodeCount(D()) : 0;
        if (!needAssign || !missing) {
          if (needAssign) S.updateSettings({ barcodeAutoV109: true }).catch(function () {});
          if (repRes && (repRes.count || (repRes.invalidPacket || []).length)) showBarcodeAssignSummary(null, repRes);
          if (repRes && repRes.count) rerender();
          return;
        }
        S.assignMissingBarcodes().then(function (res) {
          S.updateSettings({ barcodeAutoV109: true }).catch(function () {});
          showBarcodeAssignSummary(res, repRes);
          rerender();
        }).catch(function () {});
      });
    } catch (e) {}
  }

  /* v1.0.33 মালিকের সিদ্ধান্ত: বকেয়া নোটিফিকেশন শুধু যাঁকে ওই
   * এলাকার অ্যাক্সেস দেওয়া হয়েছে তাঁর কাছে যাবে — সবার ফোনে নয়।
   * বকেয়া/খাতা (ledger) দেখার অধিকার + ওই শাখার অনুমতি থাকলেই
   * এই ডিভাইসে রিমাইন্ডার বসবে। */
  function duesReminderItems() {
    if (!feat("dueReminder") || !can("ledger", 1)) return [];
    var branches = H.hasBranches(D())
      ? H.branchesOf(D()).filter(function (b) { return !S.canBranch || S.canBranch(b.id); }).map(function (b) { return b.id; })
      : [branchId()];
    var seen = {}, out = [];
    branches.forEach(function (bid) {
      var dr = H.dueReminders(D(), { branchId: bid });
      (dr.items || []).forEach(function (it) {
        var key = it.k + "|" + it.id;
        if (seen[key]) return;
        seen[key] = 1;
        out.push(it);
      });
    });
    return out.slice(0, 5);
  }
  /* নোটিফিকেশন: বকেয়া রিমাইন্ডার + দিনের সারসংক্ষেপ */
  function scheduleReminders() {
    if (!N.scheduleNotifications) return;
    try {
      var list = [];
      var now = new Date();
      duesReminderItems().forEach(function (it, i) {
        list.push({
          title: "বকেয়া রিমাইন্ডার",
          body: (it.who || "") + " — " + (it.label || money(it.absDue)) + " (" + it.no + ")",
          at: new Date(now.getTime() + (i + 1) * 60000)
        });
      });
      var dsCfg = settings().daySummary || {};
      if (feat("daySummary") && dsCfg.on !== false) {
        var hhmm = String(dsCfg.time || "21:00").split(":");
        var at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), num(hhmm[0]) || 21, num(hhmm[1]) || 0, 0);
        if (at <= now) at = new Date(at.getTime() + 86400000);
        /* v1.0.13: শাখা থাকলে সারসংক্ষেপে শাখাভিত্তিক লাইনও যায় */
        list.push({
          title: "আজকের সারসংক্ষেপ",
          body: H.daySummaryText(D(), today(), { branchId: branchId() }),
          at: at
        });
      }
      if (list.length) N.scheduleNotifications(list).catch(function () {});
    } catch (e) { /* নীরবে বাদ */ }
  }

  /* ================= ড্যাশবোর্ড ================= */
  /* চার্ট (v1.0.7): ঋণাত্মক মান শূন্য-রেখার নিচে, সত্যিকারের অনুপাতে।
   * স্কেল দুই সিরিজের সর্বোচ্চ/সর্বনিম্ন থেকে (chartGeom); লেজেন্ড HTML-এ
   * চার্টের উপরে (বারের গায়ে লাগে না); প্রতিটি বারে ছোট মান-লেবেল। */
  function drawChart(canvas, days) {
    try {
      var dpr = root.devicePixelRatio || 1;
      var w = canvas.clientWidth || 320, h = 170;
      canvas.width = w * dpr; canvas.height = h * dpr;
      var ctx = canvas.getContext("2d");
      ctx.scale(dpr, dpr);
      var dark = document.documentElement.getAttribute("data-theme") === "dark";
      var maxV = 0, minV = 0;
      days.forEach(function (d) {
        maxV = Math.max(maxV, d.rev, d.net);
        minV = Math.min(minV, d.rev, d.net);
      });
      if (maxV > 0) maxV *= 1.1;
      if (minV < 0) minV *= 1.1;
      var padL = 8, padB = 20, padT = 16;
      var plotH = h - padB - padT;
      var g = chartGeom(maxV, minV, plotH);
      var zeroY = padT + g.zeroY;
      var cw = (w - padL * 2) / Math.max(days.length, 1);
      /* শূন্য-রেখা */
      ctx.strokeStyle = dark ? "#5B8CFF" : "#1447C8";
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(padL, zeroY); ctx.lineTo(w - padL, zeroY); ctx.stroke();
      ctx.lineWidth = 1;
      ctx.strokeStyle = dark ? "#22365F" : "#D9E3F5";
      ctx.beginPath(); ctx.moveTo(padL, h - padB); ctx.lineTo(w - padL, h - padB); ctx.stroke();
      function bar(x, bw, v, colorPos) {
        var bh = Math.abs(v) * g.scale;
        ctx.fillStyle = v < 0 ? (dark ? "#F87171" : "#C62828") : colorPos;
        if (bh > 0.4) ctx.fillRect(x, v >= 0 ? zeroY - bh : zeroY, bw, bh);
        ctx.fillStyle = dark ? "#EAF0FF" : "#14213D";
        ctx.font = (dark ? "10px" : "9px") + " sans-serif"; ctx.textAlign = "center";
        var lb = fmt(Math.round(v));
        var ly = v >= 0 ? Math.max(9, zeroY - bh - 3) : Math.min(h - padB - 2, zeroY + bh + 10);
        ctx.fillText(lb, x + bw / 2, ly);
      }
      days.forEach(function (d, i) {
        var x = padL + i * cw;
        var bw = Math.max(4, cw / 2 - 4);
        bar(x + 3, bw, d.rev, "#1447C8");
        bar(x + cw / 2, bw, d.net, "#EA6A00");
        ctx.fillStyle = dark ? "#BCCEF2" : "#5B6B8C";
        ctx.font = "10px sans-serif"; ctx.textAlign = "center";
        ctx.fillText(d.label, x + cw / 2, h - 7);
      });
    } catch (e) { /* চার্ট ব্যর্থ হলেও অ্যাপ চলবে */ }
  }
  /* ব্যাকআপ অবস্থা (v1.0.7): শেষ ব্যাকআপের তারিখ + ৭ দিনের বেশি হলে স্মরণ */
  function backupStatus() {
    var iso = "";
    try { iso = localStorage.getItem("hisab-lastbk-iso") || ""; } catch (e) {}
    if (!iso) iso = (settings().autoBackup || {}).lastAt || "";
    var txt = "";
    try { txt = localStorage.getItem("hisab-lastbk") || ""; } catch (e) {}
    var d = iso ? new Date(iso) : null;
    if (d && isNaN(d.getTime())) d = null;
    if (!d && txt) { var p = Date.parse(txt); if (!isNaN(p)) d = new Date(p); }
    var age = d ? Math.floor((Date.now() - d.getTime()) / 86400000) : null;
    var snoozed = false;
    try { snoozed = (localStorage.getItem("hisab-bk-snooze") || "") >= today(); } catch (e) {}
    return {
      date: d, text: d ? d.toISOString().slice(0, 10) : txt, ageDays: age,
      due: (!d && !txt) ? true : (age != null ? age > 7 : true), snoozed: snoozed
    };
  }
  function markBackupDone() {
    try {
      localStorage.setItem("hisab-lastbk-iso", new Date().toISOString());
      localStorage.setItem("hisab-lastbk", new Date().toLocaleString("bn-BD"));
    } catch (e) {}
  }
  screen("dashboard", "dashboard", function (el) {
    var td = today();
    var ds = H.daySummary(D(), td, { branchId: branchId(), cacheKey: S.dataVersion ? S.dataVersion() : null });
    var bal = H.allBalances(D(), branchId());
    var al = H.alerts(D(), { branchId: branchId(), expiryWithinDays: num(settings().expiryWarnDays) || 30 });
    var canCost = flag("cost") || isOwner();
    var days = [];
    for (var i = 6; i >= 0; i--) {
      var dstr = H.addDays(td, -i);
      var pl = H.profitLoss(D(), dstr, dstr, { branchId: branchId(), cacheKey: S.dataVersion ? S.dataVersion() : null });
      days.push({ d: dstr, rev: pl.revN, net: pl.net, label: dstr.slice(8) + "/" + dstr.slice(5, 7) });
    }
    var recent = (D().t || []).slice().sort(function (a, b) { return String(b.d).localeCompare(String(a.d)); }).slice(0, 8);
    /* সতর্কতা (v1.0.7): স্টক নেই (লাল) বনাম কম স্টক (হলুদ) আলাদা; প্রথম ৩টা,
     * বাকিগুলো "আরো দেখুন" ভাঁজে — লম্বা তালিকায় পেজ বড় হয় না। */
    var alertItems = [];
    (al.lowStock || []).forEach(function (x) {
      var st = stockStateOf(x.left, x.min);
      if (st === "out") alertItems.push('<div class="alert bad">⛔ <b>স্টক নেই</b>: <b>' + esc(x.name) + "</b> — " + fmt(x.left) + " " + esc(x.unit || "") + "</div>");
      else alertItems.push('<div class="alert">⚠ ' + t("lowStock") + ": <b>" + esc(x.name) + "</b> — " + fmt(x.left) + " " + esc(x.unit || "") + "</div>");
    });
    (al.expiry || []).forEach(function (x) {
      alertItems.push('<div class="alert">⏰ ' + t("expirySoon") + ": <b>" + esc(x.name) + "</b> — " + esc(x.expiryDate) + "</div>");
    });
    (al.fxOverdue || []).forEach(function (x) {
      alertItems.push('<div class="alert">📌 স্থায়ী খরচ বাকি: <b>' + esc(x.c) + "</b> — " + money(x.amount) + " (" + esc(x.dueDate) + ")</div>");
    });
    ((al.dues && al.dues.items) || []).forEach(function (x) {
      alertItems.push('<div class="alert">💰 ' + esc(x.label || "") + " — " + esc(x.who || "") + " (" + esc(x.no) + ")</div>");
    });
    ((al.cheques && al.cheques.overdue) || []).forEach(function (x) {
      alertItems.push('<div class="alert">🧾 ' + t("chequeDue") + ": <b>" + esc(x.party || x.no || "") + "</b> — " + money(x.amount) + " (" + esc(x.dueDate) + ")</div>");
    });
    var alertHtml = "";
    if (alertItems.length) {
      alertHtml = alertItems.slice(0, 3).join("");
      if (alertItems.length > 3) {
        alertHtml += '<div id="alertMore" class="hide">' + alertItems.slice(3).join("") + "</div>" +
          '<button type="button" class="btn ghost sm block" id="alertToggle">আরো দেখুন (' + fmt(alertItems.length - 3) + ")</button>";
      }
    }
    /* ড্যাশবোর্ড ব্যানার (v1.0.7): ক্লাউডে না-যাওয়া এন্ট্রি + ব্যাকআপ স্মরণ */
    var bannerHtml = "";
    var unsentN = 0;
    try { unsentN = S.unsentCount ? S.unsentCount() : 0; } catch (e) {}
    if (unsentN > 0) {
      bannerHtml += '<button type="button" class="dash-banner bad" id="unsentBanner">' + esc(S.unsentStatusText ? S.unsentStatusText() : ("⚠ " + fmt(unsentN) + "টি এন্ট্রি ক্লাউডে যায়নি — দেখতে চাপ দিন")) + "</button>";
    }
    /* v1.0.22: সিঙ্ক-বাছাই বাকি থাকলে ড্যাশবোর্ড ব্যানার */
    var choiceN = 0;
    try { choiceN = S.syncChoiceCount ? S.syncChoiceCount() : 0; } catch (e) {}
    if (choiceN > 0) {
      bannerHtml += '<button type="button" class="dash-banner bad" id="choiceBanner">⚠ ' + fmt(choiceN) + "টি সিঙ্ক বাছাই বাকি — দুই ডিভাইসে একই ঘরে আলাদা বদল হয়েছে, বাছতে চাপ দিন</button>";
    }
    /* v1.0.34: আটকানো এন্ট্রির ড্যাশবোর্ড ব্যানার (শুধু মালিক) */
    var blockedN = 0;
    try { blockedN = S.ownerBlockedCount ? S.ownerBlockedCount() : 0; } catch (e) {}
    if (blockedN > 0) {
      bannerHtml += '<button type="button" class="dash-banner bad" id="blockedBanner">⛔ মালিকের সিদ্ধান্ত বাকি: ' + fmt(blockedN) + "টি আটকানো এন্ট্রি — কার এন্ট্রি, দেখতে চাপ দিন</button>";
    }
    /* v1.0.20: সুরক্ষা ব্যানার — আটকানো মোছা / মোছা-ছড়ানো সিদ্ধান্ত /
     * শাখায় না-মেলা রেকর্ড / খালি অবস্থায় ফেরত আনার পথ */
    try {
      var heldInfo = S.heldDelInfo ? S.heldDelInfo() : null;
      if (heldInfo && heldInfo.held) {
        bannerHtml += '<button type="button" class="dash-banner bad" id="heldBanner">⛔ অস্বাভাবিক মোছা আটকানো হয়েছে (' + fmt(heldInfo.count) + 'টি) — তথ্য নিরাপদ আছে, যাচাই করতে চাপ দিন</button>';
      }
      var wgInfo = S.wipeGuardInfo ? S.wipeGuardInfo() : null;
      if (wgInfo) {
        bannerHtml += '<div class="dash-banner bad"><span>⚠ ক্লাউড থেকে তথ্য কমে যাচ্ছে (' + fmt(wgInfo.localBiz) + ' → ' + fmt(wgInfo.newBiz) + 'টি রেকর্ড) — সিদ্ধান্ত বাকি আছে</span></div>';
      }
      var orph = H.branchOrphans ? H.branchOrphans(D()) : { count: 0 };
      if (orph.count > 0 && S.healBranches && !App._branchHealed) {
        /* v1.0.21: অনাথ রেকর্ড নিজে থেকে প্রধান শাখায় মিলিয়ে নেওয়া */
        App._branchHealed = 1;
        try { S.healBranches(); } catch (e) {}
        setTimeout(function () { try { rerender(); } catch (e) {} }, 50);
      }
      if (orph.count === 0) App._branchHealed = 0;
      if (orph.count > 0) {
        bannerHtml += '<div class="dash-banner warn"><span>⚠ ' + fmt(orph.count) + 'টি রেকর্ড কোনো শাখায় মিলছে না — শাখা মিলিয়ে নেওয়া হচ্ছে</span></div>';
      }
      /* v1.0.21: রেকর্ড আছে অথচ সব মোট শূন্য — নীরব শূন্য নয়, সতর্কতা */
      try {
        var _bizN = S.businessCount ? S.businessCount(D()) : 0;
        if (_bizN > 0 && !ds.receivable && !ds.payable && !bal._total && !H.stockValTotal(D(), branchId())) {
          bannerHtml += '<button type="button" class="dash-banner bad" id="zeroBanner">⚠ ' + fmt(_bizN) + 'টি ব্যবসার রেকর্ড আছে, কিন্তু হিসাব শূন্য দেখাচ্ছে — ব্যাকআপ পেজে স্ন্যাপশটের মোট যাচাই করতে চাপ দিন</button>';
        }
      } catch (e) {}
      if (S.MULTI && S.businessCount && S.businessCount(D()) === 0 && S.listSnapshots && S.listSnapshots().length) {
        bannerHtml += '<button type="button" class="dash-banner bad" id="recoverBanner">🛡 তথ্য খালি দেখাচ্ছে — স্ন্যাপশট থেকে ফিরিয়ে আনতে চাপ দিন</button>';
      }
    } catch (e) {}
    var bk = backupStatus();
    if (bk.due && !bk.snoozed) {
      bannerHtml += '<div class="dash-banner warn"><span>শেষ ব্যাকআপ: ' + esc(bk.text || "কখনো নয়") + " — ব্যাকআপ নিন</span>" +
        '<span class="dash-banner-acts"><button type="button" class="btn sm" id="bkGo">ব্যাকআপ নিন</button>' +
        '<button type="button" class="btn ghost sm" id="bkSnooze">পরে</button></span></div>';
    }
    /* v1.0.4: হোমের উপরে v1.0.2 ড্যাশবোর্ডই (খাতা কার্ড/শর্টকাট গ্রিড/
     * খাতা এন্ট্রি বোতাম সরানো — ওগুলো অন্য অ্যাপের জন্য ছিল)। */
    el.innerHTML = bannerHtml +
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
      /* v1.0.13: শাখার কার্ড — চাপ দিলে ওই শাখায় চলে যায় */
      (H.hasBranches(D()) ? '<div class="grid2">' + H.branchesOf(D()).filter(function (b) { var al2 = allowedBranchIds(); return !al2 || al2.indexOf(b.id) >= 0; }).map(function (b) {
        var bd = H.daySummary(D(), td, { branchId: b.id });
        var bb = H.allBalances(D(), b.id);
        return '<button type="button" class="stat branch-stat" data-branchcard="' + b.id + '" style="text-align:left;cursor:pointer"><div class="lb">🏬 ' + esc(b.name) + (App.branchFilter === b.id ? ' <span class="badge ok">চলছে</span>' : "") + '</div><div class="vl">' + money(bd.sales) + '</div><div class="sub">আজকের বিক্রি' + (canCost ? " • লাভ " + money(bd.net) : "") + "<br>ক্যাশ " + money(bb._total) + " • স্টক " + money(H.stockValTotal(D(), b.id)) + "</div></button>";
      }).join("") + "</div>" : "") +
      /* v1.0.13: কম-স্টকের পাঠানোর পরামর্শ */
      (function () {
        var sg = H.transferSuggestions(D());
        if (!sg.length) return "";
        return '<div class="card"><h3>📦 শাখায় পাঠানোর পরামর্শ</h3>' + sg.slice(0, 5).map(function (s, i) {
          return '<div class="list-item"><div class="grow"><div class="t1">' + esc(s.product) + '</div><div class="t2">' + esc(s.toName) + " শাখায় কম (" + fmt(s.toQty) + ") — " + esc(s.fromName) + " থেকে " + fmt(s.qty) + ' পাঠানোর পরামর্শ</div></div><button type="button" class="btn sm" data-dsuggest="' + i + '">পাঠান</button></div>';
        }).join("") + "</div>";
      })() +
      (canViewDelivery() ? (function () {
        var da = H.deliveryAccounts(D(), { branchId: branchId() });
        return '<button type="button" class="card" id="dashDelivery" style="width:100%;text-align:left;cursor:pointer">' +
          '<div class="t1">🚚 ডেলিভারিতে আটকে আছে: <b>' + money(da.totalStuck) + "</b></div>" +
          '<div class="small muted">' + fmt(da.totalPendingCount) + "টি বিল • কুরিয়ার/ডেলিভারি ম্যানের হিসাব দেখতে চাপ দিন ›</div></button>";
      })() : "") +
      (feat("charts") ? '<div class="card chart-card"><h3>' + t("last7") + '</h3><div class="chart-legend"><span class="lg-sale">■ বিক্রি</span><span class="lg-profit">■ লাভ</span></div><canvas class="chart" id="dashChart"></canvas></div>' : "") +
      (alertHtml ? '<div class="card"><h3>' + t("alerts") + "</h3>" + alertHtml + "</div>" : "") +
      (function () {
        try {
          var roN = H.reorderList(D(), branchId()).rows.length;
          return roN ? '<button type="button" class="dash-banner" id="reorderCard">🛎 অর্ডারের তালিকা: ' + fmt(roN) + 'টি পণ্য অর্ডার করা দরকার — দেখতে চাপ দিন</button>' : "";
        } catch (e) { return ""; }
      })() +
      '<div class="card"><h3>' + t("recent") + "</h3>" +
      (recent.length ? recent.map(function (x) {
        return '<div class="list-item"><div class="grow"><div class="t1">' + esc(x.n || "") + '</div><div class="t2">' + esc(x.d) + " • " + esc(x.m) + '</div></div><div class="amt ' + (x.k === "in" ? "ok" : "bad") + '">' + (x.k === "in" ? "+" : "−") + money(x.a) + "</div></div>";
      }).join("") : '<p class="empty">' + t("noData") + "</p>") + "</div>";
    var hb = $("#heldBanner", el);
    if (hb) hb.onclick = function () { go("unsent", {}); };
    var rb = $("#recoverBanner", el);
    if (rb) rb.onclick = function () { go("backup", {}); };
    var zb = $("#zeroBanner", el);
    if (zb) zb.onclick = function () { go("backup", {}); };
    var ub = $("#unsentBanner", el);
    if (ub) ub.onclick = function () { go("unsent", {}); };
    var cb = $("#choiceBanner", el);
    if (cb) cb.onclick = function () { go("syncChoices", {}); };
    var bb = $("#blockedBanner", el);
    if (bb) bb.onclick = function () { go("unsent", {}); };
    var bg = $("#bkGo", el); if (bg) bg.onclick = function () { go("backup", {}); };
    var bz = $("#bkSnooze", el);
    if (bz) bz.onclick = function () {
      try { localStorage.setItem("hisab-bk-snooze", today()); } catch (e) {}
      rerender();
    };
    var at = $("#alertToggle", el);
    if (at) at.onclick = function () {
      var more = $("#alertMore", el);
      var open = more.className.indexOf("hide") >= 0;
      more.className = open ? "" : "hide";
      at.textContent = open ? "কম দেখুন" : "আরো দেখুন (" + fmt(alertItems.length - 3) + ")";
    };
    $all("[data-branchcard]", el).forEach(function (b) {
      b.onclick = function () {
        App.branchFilter = b.getAttribute("data-branchcard");
        S.setBranch(App.branchFilter);
        rerender();
      };
    });
    $all("[data-dsuggest]", el).forEach(function (b) {
      b.onclick = function () {
        var s = H.transferSuggestions(D())[+b.getAttribute("data-dsuggest")];
        go("transfers", { prefill: { from: s.fromBranch, to: s.toBranch, product: s.product, qty: s.qty } });
      };
    });
    var bs = $("#dSale", el); if (bs) bs.onclick = function () { go("saleForm", {}); };
    var dd = $("#dashDelivery", el); if (dd) dd.onclick = function () { go("deliveryAccounts", {}); };
    var rc = $("#reorderCard", el); if (rc) rc.onclick = function () { go("reportReorder", {}); };
    var bp = $("#dPur", el); if (bp) bp.onclick = function () { go("purchaseForm", {}); };
    var bc = $("#dScan", el); if (bc) bc.onclick = function () { scanBarcode(function (code) { openProductByBarcode(code, true); }); };
    var ch = $("#dashChart", el); if (ch) drawChart(ch, days);
  });

  function openProductByBarcode(code, toSale) {
    var p = H.findProductByBarcode(D(), code);
    if (!p) { toast("এই বারকোড/কোডের পণ্য পাওয়া যায়নি: " + code, true); return; }
    if (toSale) go("saleForm", { barcodeProduct: p.n });
    else go("products", { q: p.n });
  }

  /* ================= বারকোড স্ক্যান ================= */
  function scanBarcode(onCode) {
    if (!("BarcodeDetector" in root) || !root.navigator || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      openModal("<h3>" + t("barcode") + '</h3><p class="small muted">এই ফোনে ক্যামেরা স্ক্যান চালু নেই। বারকোড নম্বরটি লিখুন বা পণ্য খুঁজুন।</p>' +
        '<label>বারকোড / CH কোড<input id="bcManual" autocomplete="off" placeholder="যেমন: 894… বা CH0007"></label>' +
        '<div class="acts"><button class="btn ghost" id="bcCancel" type="button">' + t("cancel") + '</button><button class="btn" id="bcGo" type="button">খুঁজুন</button></div>',
        function (m) {
          $("#bcCancel", m).onclick = closeModal;
          $("#bcGo", m).onclick = function () { var c = val(m, "#bcManual").trim(); closeModal(); if (c) onCode(c); };
        });
      return;
    }
    var stream = null, stopped = false;
    openModal("<h3>" + t("barcode") + '</h3><div class="cam-wrap"><video id="bcVideo" playsinline muted></video>' +
      '<div class="scan-frame" aria-hidden="true"></div></div>' +
      '<p class="small scan-guide">বারকোড ফ্রেমের ভেতরে সোজা করে ধরুন</p>' +
      '<p class="small muted" id="bcHint">বারকোডটি ক্যামেরার সামনে ধরুন…</p>' +
      '<div class="acts"><button class="btn ghost" id="bcStop" type="button">' + t("cancel") + "</button></div>",
      function (m) {
        var video = $("#bcVideo", m);
        var hintEl = $("#bcHint", m);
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
          /* v1.0.7: BC.scanAccept দিয়ে যাচাই — চেক-ডিজিট + একই মান দুবার
           * মিললেই গ্রহণ; প্রথম পাঠের পর নিশ্চিতকরণের নির্দেশনা দেখায়। */
          var scanState = null;
          (function loop() {
            if (stopped) return;
            det.detect(video).then(function (codes) {
              if (codes && codes.length && codes[0].rawValue) {
                var code = codes[0].rawValue, format = codes[0].format || "";
                var verdict = null;
                try {
                  if (root.BC && typeof root.BC.scanAccept === "function") verdict = root.BC.scanAccept(scanState, code, format);
                } catch (e) { verdict = null; }
                if (verdict) {
                  scanState = verdict.state;
                  if (verdict.accept) { stop(); onCode(verdict.code || code); return; }
                  if (hintEl) hintEl.textContent = verdict.reason === "confirm"
                    ? "আবার ধরুন — নিশ্চিত হতে একই বারকোড আবার ধরুন"
                    : (verdict.hint || "আবার ধরুন — নিশ্চিত হতে একই বারকোড আবার ধরুন");
                } else {
                  /* BC.scanAccept না থাকলে স্থানীয় দ্বি-পাঠ যাচাই */
                  if (scanState && scanState.code === code) { stop(); onCode(code); return; }
                  scanState = { code: code };
                  if (hintEl) hintEl.textContent = "আবার ধরুন — নিশ্চিত হতে একই বারকোড আবার ধরুন";
                }
              }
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
    openModal("<h3>" + t("barcode") + '</h3><label>বারকোড / CH কোড<input id="bcManual2" autocomplete="off" placeholder="যেমন: 894… বা CH0007"></label>' +
      '<div class="acts"><button class="btn ghost" id="bcC2" type="button">' + t("cancel") + '</button><button class="btn" id="bcG2" type="button">খুঁজুন</button></div>',
      function (m) {
        $("#bcC2", m).onclick = closeModal;
        $("#bcG2", m).onclick = function () { var c = val(m, "#bcManual2").trim(); closeModal(); if (c) onCode(c); };
      });
  }

  /* ---- একটানা স্ক্যান (v1.0.27 M): ক্যামেরা খোলা থাকে; প্রতিটা গ্রহণযোগ্য
   * কোডে onCode ডাকা হয়, তারপর পরের পণ্যের জন্য যাচাই নতুন করে শুরু।
   * BarcodeDetector না থাকলে null ফেরত (ডাককারী হাতে-লেখা পথ দেখাবে)। */
  function startContinuousScan(video, hintEl, onCode) {
    if (!("BarcodeDetector" in root) || !root.navigator || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !video) return null;
    var stream = null, stopped = false;
    function stop() {
      stopped = true;
      if (stream) stream.getTracks().forEach(function (tr) { try { tr.stop(); } catch (e) {} });
    }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }).then(function (st) {
      stream = st; video.srcObject = st;
      return video.play();
    }).then(function () {
      var det = new root.BarcodeDetector();
      var scanState = null;
      (function loop() {
        if (stopped) return;
        det.detect(video).then(function (codes) {
          if (codes && codes.length && codes[0].rawValue) {
            var code = codes[0].rawValue, format = codes[0].format || "";
            var verdict = null;
            try { if (root.BC && typeof root.BC.scanAccept === "function") verdict = root.BC.scanAccept(scanState, code, format); } catch (e) { verdict = null; }
            if (verdict) {
              scanState = verdict.state;
              if (verdict.accept) { scanState = null; onCode(verdict.code || code); }
              else if (hintEl) hintEl.textContent = "আবার ধরুন — নিশ্চিত হতে একই বারকোড আবার ধরুন";
            } else {
              if (scanState && scanState.code === code) { scanState = null; onCode(code); }
              else { scanState = { code: code }; if (hintEl) hintEl.textContent = "আবার ধরুন — নিশ্চিত হতে একই বারকোড আবার ধরুন"; }
            }
          }
          setTimeout(loop, 200);
        }).catch(function () { setTimeout(loop, 350); });
      })();
    }).catch(function () {
      if (hintEl) hintEl.textContent = "ক্যামেরা চালু হয়নি — অনুমতি দিন, বা নিচে বারকোড নম্বর লিখে গুনুন।";
    });
    return stop;
  }
  var scanAudioCtx = null;
  function scanFeedback(ok) {
    try {
      if (root.navigator && navigator.vibrate) navigator.vibrate(ok ? 60 : [40, 40, 40]);
    } catch (e) {}
    try {
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return;
      if (!scanAudioCtx) scanAudioCtx = new AC();
      var o = scanAudioCtx.createOscillator(), g = scanAudioCtx.createGain();
      o.frequency.value = ok ? 880 : 220;
      g.gain.value = 0.08;
      o.connect(g); g.connect(scanAudioCtx.destination);
      o.start(); o.stop(scanAudioCtx.currentTime + (ok ? 0.09 : 0.16));
    } catch (e) {}
  }

  /* ---- ভয়েস এন্ট্রি (v1.0.27 N): ফোনে HisabSpeech (bn-BD), PC-তে
   * Web Speech API থাকলে সেটা; না থাকলে সৎ বার্তা। শোনা পাঠ্য শুধু
   * ফর্মের সারি ভরে — ইনভয়েজ কখনো নিজে থেকে সেভ হয় না। */
  function voiceListen(onPartial) {
    /* v1.0.29 (ক৬): শোনা/বন্ধ voice.js-এর Voice.listen/stop দিয়ে —
     * ওয়েবে rec.stop(), ফোনে HisabSpeech stop (প্লাগইনে থাকলে)। */
    if (root.Voice && Voice.listen) return Voice.listen(onPartial);
    if (root.Native && Native.isNative && Native.isNative()) {
      return Native.speechListen("bn-BD", onPartial);
    }
    return Promise.reject(new Error("NOT_AVAILABLE"));
  }
  function voiceStop() {
    if (root.Voice && Voice.stop) return Voice.stop();
    if (root.Native && Native.speechStop) { Native.speechStop(); return true; }
    return false;
  }
  function voiceErrorText(e) {
    var c = String((e && e.message) || e || "");
    if (c.indexOf("PERMISSION") >= 0) return "মাইক্রোফোনের অনুমতি লাগবে — অনুমতি দিয়ে আবার চেষ্টা করুন।";
    if (c.indexOf("LANGUAGE") >= 0) return "এই ফোনে বাংলা ভয়েস চেনার সুবিধা নেই (Google-এর বাংলা ভাষা-প্যাক লাগতে পারে) — হাতে লিখুন।";
    if (c.indexOf("NOT_AVAILABLE") >= 0 || c.indexOf("NOT-ALLOWED") >= 0) return "এই ডিভাইসে ভয়েস এন্ট্রি চালু নেই — ফোনের অ্যাপে মাইক বোতাম কাজ করবে; এখানে হাতে লিখুন।";
    if (c.indexOf("NETWORK") >= 0) return "ভয়েস চেনার জন্য ইন্টারনেট লাগছে — সংযোগ দেখে আবার চেষ্টা করুন, বা হাতে লিখুন।";
    if (c.indexOf("STOPPED") >= 0) return "শোনা বন্ধ করা হয়েছে — আবার বলতে 🎙 চাপুন, বা হাতে লিখুন।";
    if (c.indexOf("NO_MATCH") >= 0 || c.indexOf("SPEECH_TIMEOUT") >= 0 || c.indexOf("NO-SPEECH") >= 0) return "কিছু শোনা যায়নি — আবার বলুন, বা হাতে লিখুন।";
    return "ভয়েস চেনা যায়নি — আবার চেষ্টা করুন, বা হাতে লিখুন।";
  }

  /* ================= PDF (canvas → JPEG → ছবি-ভিত্তিক PDF) =================
   * v1.0.7 (অডিট #7): A4 পেজে ভাগ (595×842pt)। লম্বা canvas পেজ-উচ্চতার
   * টুকরোয় কাটা হয়; ২য় পেজ থেকে উপরে ১ম পেজের হেডার-ব্যান্ড (শিরোনাম +
   * টেবিলের হেডার সারি) আবার বসে — drawLinesCanvas canvas._headerPx-এ
   * হেডারের নিচের সীমা জানিয়ে দেয়। পেজ-গণনার গণিত pdfPageSlices-এ। */
  function canvasJpegBytes(cv) {
    var b64 = cv.toDataURL("image/jpeg", 0.92).split(",")[1];
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }
  function makePdfFromCanvas(canvas, opts) {
    opts = opts || {};
    var W = 595, PH = 842;
    var pagePx = Math.round(canvas.width * PH / W);
    var headerPx = opts.headerPx != null ? opts.headerPx : (canvas._headerPx || 0);
    var slices = pdfPageSlices(canvas.height, pagePx, headerPx);
    var pageImgs = slices.map(function (sl) {
      var hPx = sl.h + (sl.header ? headerPx : 0);
      var c = document.createElement("canvas");
      c.width = canvas.width; c.height = hPx;
      var cx = c.getContext("2d");
      cx.fillStyle = "#FFFFFF"; cx.fillRect(0, 0, c.width, c.height);
      var dy = 0;
      if (sl.header) { cx.drawImage(canvas, 0, 0, canvas.width, headerPx, 0, 0, canvas.width, headerPx); dy = headerPx; }
      cx.drawImage(canvas, 0, sl.y, canvas.width, sl.h, 0, dy, canvas.width, sl.h);
      return { bytes: canvasJpegBytes(c), w: c.width, h: c.height, hPt: Math.round(W * c.height / c.width) };
    });
    /* অবজেক্ট: 1=Catalog, 2=Pages, তারপর প্রতি পেজে Page+Image+Contents */
    var enc = new TextEncoder();
    var parts = [], offsets = [0], pos = 0;
    function pushBytes(b) { parts.push(b); pos += b.length; }
    function pushStr(s) { pushBytes(enc.encode(s)); }
    function pageObj(i) { return 3 + i * 3; }
    function imgObj(i) { return 4 + i * 3; }
    function contObj(i) { return 5 + i * 3; }
    var totalObjs = 2 + pageImgs.length * 3;
    pushStr("%PDF-1.4\n");
    offsets[1] = pos; pushStr("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
    offsets[2] = pos;
    pushStr("2 0 obj\n<< /Type /Pages /Kids [" + pageImgs.map(function (_, i) { return pageObj(i) + " 0 R"; }).join(" ") + "] /Count " + pageImgs.length + " >>\nendobj\n");
    pageImgs.forEach(function (im, i) {
      var yOff = PH - im.hPt;
      var content = "q\n" + W + " 0 0 " + im.hPt + " 0 " + yOff + " cm\n/Im1 Do\nQ\n";
      offsets[pageObj(i)] = pos;
      pushStr(pageObj(i) + " 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + W + " " + PH + "] /Resources << /XObject << /Im1 " + imgObj(i) + " 0 R >> >> /Contents " + contObj(i) + " 0 R >>\nendobj\n");
      offsets[imgObj(i)] = pos;
      pushStr(imgObj(i) + " 0 obj\n<< /Type /XObject /Subtype /Image /Width " + im.w + " /Height " + im.h +
        " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + im.bytes.length + " >>\nstream\n");
      pushBytes(im.bytes);
      pushStr("\nendstream\nendobj\n");
      offsets[contObj(i)] = pos;
      pushStr(contObj(i) + " 0 obj\n<< /Length " + content.length + " >>\nstream\n" + content + "endstream\nendobj\n");
    });
    var xrefPos = pos;
    var xref = "xref\n0 " + (totalObjs + 1) + "\n0000000000 65535 f \n";
    for (var n = 1; n <= totalObjs; n++) xref += String(offsets[n]).padStart(10, "0") + " 00000 n \n";
    pushStr(xref + "trailer\n<< /Size " + (totalObjs + 1) + " /Root 1 0 R >>\nstartxref\n" + xrefPos + "\n%%EOF");
    var total = parts.reduce(function (a, b) { return a + b.length; }, 0);
    var out = new Uint8Array(total), off = 0;
    parts.forEach(function (p) { out.set(p, off); off += p.length; });
    return new Blob([out], { type: "application/pdf" });
  }
  function drawLinesCanvas(title, lines, width, noLogo) {
    width = width || 1240;
    var scale = 2, lineH = 34, pad = 44;
    var height = pad * 2 + 96 + lines.length * lineH + 40;
    var canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#0B2A5B"; ctx.fillRect(0, 0, width, 10);
    ctx.fillStyle = "#EA6A00"; ctx.fillRect(0, 10, width, 4);
    ctx.fillStyle = "#0B2A5B"; ctx.font = "700 34px 'Hind Siliguri', sans-serif"; ctx.textAlign = "left";
    var titleX = pad;
    if (!noLogo && LOGO_IMG && LOGO_IMG.complete && LOGO_IMG.naturalWidth > 0) {
      var lh = 64, lw = Math.round(lh * LOGO_IMG.naturalWidth / LOGO_IMG.naturalHeight);
      ctx.drawImage(LOGO_IMG, pad, pad - 14, lw, lh);
      titleX = pad + lw + 18;
    }
    /* লম্বা লেখা কলামে উপচে পড়বে না — মেপে "…" দিয়ে কাটা (অডিট #7) */
    function fit(text, maxW) { return truncateToWidth(text, maxW, function (s) { return ctx.measureText(s).width; }); }
    ctx.fillText(fit(title, width - titleX - pad), titleX, pad + 34);
    ctx.font = "400 20px 'Hind Siliguri', sans-serif"; ctx.fillStyle = "#5B6B8C";
    var shop = H.shopInfo(D());
    ctx.fillText(fit((shop.name || "") + (shop.ph ? " • " + shop.ph : ""), width - titleX - pad), titleX, pad + 62);
    ctx.font = "400 24px 'Hind Siliguri', sans-serif";
    var y = pad + 96;
    var headerBottom = y - 6, linesSeen = 0;
    lines.forEach(function (ln) {
      linesSeen++;
      if (typeof ln === "string") { ctx.fillStyle = "#14213D"; ctx.textAlign = "left"; ctx.fillText(fit(ln, width - pad * 2), pad, y); }
      else if (ln.sep) { ctx.strokeStyle = "#D9E3F5"; ctx.beginPath(); ctx.moveTo(pad, y - 18); ctx.lineTo(width - pad, y - 18); ctx.stroke(); y -= 8; return; }
      else if (ln.cols) {
        ctx.font = (ln.bold ? "700 " : "400 ") + "22px 'Hind Siliguri', sans-serif";
        ctx.fillStyle = ln.bold ? "#0B2A5B" : "#14213D";
        var cx = pad, avail = width - pad * 2;
        ln.cols.forEach(function (c) {
          var cw = Math.round(avail * (c.w || 0.2));
          ctx.textAlign = c.align === "right" ? "right" : "left";
          ctx.fillText(fit(String(c.t == null ? "" : c.t), cw - 10), c.align === "right" ? cx + cw - 6 : cx, y);
          cx += cw;
        });
        ctx.font = "400 24px 'Hind Siliguri', sans-serif";
        if (ln.bold) {
          ctx.strokeStyle = "#D9E3F5"; ctx.beginPath(); ctx.moveTo(pad, y + 8); ctx.lineTo(width - pad, y + 8); ctx.stroke();
          if (linesSeen <= 3) headerBottom = y + 12;
        }
      }
      else {
        ctx.fillStyle = ln.bold ? "#0B2A5B" : "#14213D";
        ctx.font = (ln.bold ? "700 " : "400 ") + "24px 'Hind Siliguri', sans-serif";
        var avail2 = width - pad * 2;
        var rTxt = ln.r != null ? fit(String(ln.r), avail2 * 0.45) : "";
        var rW = rTxt ? ctx.measureText(rTxt).width : 0;
        ctx.textAlign = "left"; ctx.fillText(fit(String(ln.l || ""), avail2 - rW - 14), pad, y);
        if (ln.r != null) { ctx.textAlign = "right"; ctx.fillText(rTxt, width - pad, y); }
        ctx.font = "400 24px 'Hind Siliguri', sans-serif";
      }
      y += lineH;
    });
    canvas._headerPx = headerBottom;
    ctx.fillStyle = "#5B6B8C"; ctx.font = "400 19px 'Hind Siliguri', sans-serif"; ctx.textAlign = "left";
    ctx.fillText(t("appName") + " • " + today(), pad, height - 24);
    return canvas;
  }
  /* v1.0.11: লোগোর ছবি canvas "tainted" করলে (অদ্ভুত origin-এ) PDF
   * পুরোপুরি ব্যর্থ না হয়ে লোগো ছাড়া আবার চেষ্টা হয়। */
  function makePdfBlob(title, lines) {
    try { return makePdfFromCanvas(drawLinesCanvas(title, lines)); }
    catch (e) { return makePdfFromCanvas(drawLinesCanvas(title, lines, 1240, true)); }
  }
  function pdfDownload(title, lines, filename) {
    try {
      var blob = makePdfBlob(title, lines);
      return N.saveFile(filename || (title + ".pdf"), blob, "application/pdf").then(function (r) {
        toast(r.ok ? "PDF সেভ হয়েছে: " + r.name : "PDF সেভ হয়নি", !r.ok);
        return r;
      });
    } catch (e) { toast("PDF তৈরি হয়নি: " + (e && e.message || e), true); return Promise.resolve({ ok: false }); }
  }
  function pdfShare(title, lines, filename, text) {
    try {
      var blob = makePdfBlob(title, lines);
      return N.shareFile(filename || (title + ".pdf"), blob, "application/pdf", title, text || "").then(function (r) {
        if (!r.ok) toast("শেয়ার হয়নি", true);
        return r;
      });
    } catch (e) { toast("PDF তৈরি হয়নি", true); return Promise.resolve({ ok: false }); }
  }
  /* v1.0.6: সব প্রিন্ট/PDF-এ একই হেডার — ফুল লোগো + দোকানের নাম/ঠিকানা/মোবাইল */
  var LOGO_IMG = null;
  try { LOGO_IMG = new Image(); LOGO_IMG.src = "img/logo.png"; } catch (e) {}
  function paperHeaderHTML(title, sub, branch) {
    var shop = H.shopInfo(D());
    var showLogo = !settings().receipt || settings().receipt.showLogo !== false;
    return '<div class="paper-head">' +
      (showLogo ? '<img class="paper-logo" src="img/logo.png" alt="">' : "") +
      '<div class="paper-shop"><div class="paper-shop-name">' + esc(shop.name || t("appName")) + "</div>" +
      /* v1.0.13: শাখা থাকলে দোকানের তথ্যের নিচে শাখার নাম (ঠিকানা/মোবাইল থাকলে তাও) */
      (branch ? "<div>শাখা: " + esc(branch.name) + (branch.addr ? " • " + esc(branch.addr) : "") + (branch.ph ? " • মোবাইল: " + esc(branch.ph) : "") + "</div>" : "") +
      (shop.addr ? "<div>" + esc(shop.addr) + "</div>" : "") +
      (shop.ph ? "<div>মোবাইল: " + esc(shop.ph) + "</div>" : "") + "</div>" +
      '<div class="paper-meta">' + (title ? '<div class="paper-title">' + esc(title) + "</div>" : "") +
      (sub ? "<div>" + esc(sub) + "</div>" : "") + "<div>" + esc(today()) + "</div></div></div>";
  }
  function paperWrap(title, sub, inner) {
    return '<div class="paper">' + paperHeaderHTML(title, sub) + inner + "</div>";
  }
  /* v1.0.37: বিলের হেডারে কল ও WhatsApp আলাদা লাইনে */
  function shopPhonesHTML(ph) {
    var parts = String(ph || "").split(/[,;]/).map(function (x) { return x.trim(); }).filter(Boolean);
    if (!parts.length) return "";
    if (parts.length === 1) return "<div>মোবাইল: " + esc(parts[0]) + "</div>";
    return "<div>কল: " + esc(parts[0]) + "</div><div>WhatsApp: " + esc(parts[1]) + "</div>" +
      parts.slice(2).map(function (p) { return "<div>মোবাইল: " + esc(p) + "</div>"; }).join("");
  }
  function billHeaderHTML(title, branch) {
    var shop = H.shopInfo(D());
    var showLogo = !settings().receipt || settings().receipt.showLogo !== false;
    return '<div class="paper-head">' +
      (showLogo ? '<img class="paper-logo" src="img/logo.png" alt="">' : "") +
      '<div class="paper-shop"><div class="paper-shop-name">' + esc(shop.name || t("appName")) + "</div>" +
      (branch ? "<div>শাখা: " + esc(branch.name) + (branch.addr ? " • " + esc(branch.addr) : "") + "</div>" : "") +
      (shop.addr ? "<div>" + esc(shop.addr) + "</div>" : "") +
      shopPhonesHTML(branch && branch.ph ? branch.ph : shop.ph) + "</div>" +
      '<div class="paper-meta"><div class="paper-title">' + esc(title || "") + "</div></div></div>";
  }
  /* হিসাবের সব লাইন সবসময় (০ হলেও): সাবটোটাল/ডিসকাউন্ট/ডেলিভারি/
   * সর্বমোট/অ্যাডভান্স/পরিশোধযোগ্য। কাস্টমার কপিতে কুরিয়ারের ভেতরের
   * হিসাব (আটকে আছে/কুরিয়ার থেকে প্রাপ্তি) কখনো নয়। */
  function billTotalsHTML(rows, payable) {
    return '<div class="bill-totals">' + rows.map(function (r) {
      return '<div class="kv' + (r.grand ? " grand" : "") + '"><span>' + esc(r.l) + "</span><span>" + esc(r.r) + "</span></div>";
    }).join("") +
      '<div class="bill-payable"><span>পরিশোধযোগ্য</span><span>' + esc(money(payable)) + "</span></div></div>";
  }
  function billDesignSelectHTML(id, design) {
    return '<label class="noprint">বিলের ডিজাইন<select id="' + id + '">' +
      '<option value="bw"' + (design !== "orange" ? " selected" : "") + ">সাদা-কালো (সাধারণ প্রিন্টার)</option>" +
      '<option value="orange"' + (design === "orange" ? " selected" : "") + ">কমলা (কালার প্রিন্টার)</option></select></label>";
  }
  function saveBillDesign(design) {
    try {
      var rc = Object.assign({}, settings().receipt || {}, { design: design });
      if (S.updateSettings) S.updateSettings({ receipt: rc }).catch(function () {});
    } catch (e) {}
  }
  function rangeSub(key) {
    var r = key ? getRange(key) : App.range;
    return "সময়কাল: " + (r.from || "শুরু") + " → " + (r.to || "আজ");
  }
  /* পণ্যের ছোট ছবি (না থাকলে 📦) */
  function thumbHTML(image, cls) {
    if (!feat("productImage")) return "";
    /* v1.0.33: ph: রেফারেন্স আসল ছবিতে মেলানো — নাহলে সাজেশনে
     * ছবি দেখালেও বাছার পর লাইনে ভাঙা ছবি/খালি থাকত */
    if (image && String(image).indexOf("ph:") === 0 && S.resolvePhotoVal) image = S.resolvePhotoVal(image);
    if (image && String(image).indexOf("ph:") === 0) image = "";
    return image ? '<img class="' + (cls || "thumb-sm") + '" src="' + esc(image) + '" alt="">'
      : '<span class="' + (cls || "thumb-sm") + ' thumb-ph">📦</span>';
  }
  function prodThumbHTML(name, cls) {
    var pr = H.prod(D(), name) || (D().k || []).find(function (x) { return H.nk(x.n) === H.nk(name); }) || null;
    return thumbHTML(pr ? pr.image : "", cls);
  }
  /* v1.0.13: পণ্যের ছবি বড় করে দেখা — যেকোনো ছোট ছবিতে চাপ দিলে পুরো
   * পর্দাজুড়ে খোলে; চিমটি/ডাবল-ট্যাপে জুম, টেনে সরানো, PC-তে চাকা/বোতাম।
   * বন্ধ করলে আগের জায়গা (স্ক্রলসহ) হুবহু থাকে। */
  function openPhotoViewer(src, title) {
    if (!src) return;
    closePhotoViewer();
    var ov = document.createElement("div");
    ov.id = "photoViewer"; ov.className = "photo-viewer";
    ov.innerHTML = '<div class="pv-top"><span class="pv-title">' + esc(title || "") + '</span><span class="pv-acts">' +
      '<button type="button" class="pv-btn" id="pvOut" aria-label="ছোট করুন">−</button>' +
      '<button type="button" class="pv-btn" id="pvIn" aria-label="বড় করুন">＋</button>' +
      '<button type="button" class="pv-btn" id="pvClose" aria-label="বন্ধ করুন">✕</button></span></div>' +
      '<div class="pv-stage"><img id="pvImg" src="' + esc(src) + '" alt="" draggable="false"></div>' +
      '<div class="pv-hint">চিমটি দিয়ে বা দুবার চাপ দিয়ে বড় করুন • টেনে সরান</div>';
    document.body.appendChild(ov);
    var img = ov.querySelector("#pvImg"), stage = ov.querySelector(".pv-stage");
    var scale = 1, tx = 0, ty = 0;
    function apply() { img.style.transform = "translate(" + tx + "px," + ty + "px) scale(" + scale + ")"; }
    function setScale(ns, cx, cy) {
      ns = Math.max(1, Math.min(5, ns));
      if (ns === 1) { tx = 0; ty = 0; }
      else if (cx != null) { var r = stage.getBoundingClientRect(); var px = cx - r.left - r.width / 2, py = cy - r.top - r.height / 2; tx = px - (px - tx) * (ns / scale); ty = py - (py - ty) * (ns / scale); }
      scale = ns; apply();
    }
    ov.querySelector("#pvClose").onclick = closePhotoViewer;
    ov.querySelector("#pvIn").onclick = function () { setScale(scale * 1.4); };
    ov.querySelector("#pvOut").onclick = function () { setScale(scale / 1.4); };
    ov.addEventListener("click", function (e) { if (e.target === ov || e.target === stage) closePhotoViewer(); });
    ov.addEventListener("wheel", function (e) { e.preventDefault(); setScale(scale * (e.deltaY < 0 ? 1.15 : 0.87), e.clientX, e.clientY); }, { passive: false });
    var pointers = {}, pinchD = 0, lastTap = 0, panStart = null;
    stage.addEventListener("pointerdown", function (e) {
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      try { stage.setPointerCapture(e.pointerId); } catch (err) {}
      var ids = Object.keys(pointers);
      if (ids.length === 2) { var a = pointers[ids[0]], b = pointers[ids[1]]; pinchD = Math.hypot(a.x - b.x, a.y - b.y); }
      else if (ids.length === 1) {
        var now = Date.now();
        if (now - lastTap < 320) { setScale(scale > 1 ? 1 : 2.5, e.clientX, e.clientY); lastTap = 0; }
        else lastTap = now;
        panStart = { x: e.clientX, y: e.clientY, tx: tx, ty: ty };
      }
    });
    stage.addEventListener("pointermove", function (e) {
      if (!pointers[e.pointerId]) return;
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = Object.keys(pointers);
      if (ids.length === 2) {
        var a = pointers[ids[0]], b = pointers[ids[1]];
        var d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinchD > 0) setScale(scale * (d / pinchD), (a.x + b.x) / 2, (a.y + b.y) / 2);
        pinchD = d;
      } else if (ids.length === 1 && panStart && scale > 1) {
        tx = panStart.tx + (e.clientX - panStart.x); ty = panStart.ty + (e.clientY - panStart.y); apply();
      }
    });
    function upPtr(e) { delete pointers[e.pointerId]; if (Object.keys(pointers).length < 2) pinchD = 0; if (!Object.keys(pointers).length) panStart = null; }
    stage.addEventListener("pointerup", upPtr);
    stage.addEventListener("pointercancel", upPtr);
    stage.addEventListener("dblclick", function (e) { setScale(scale > 1 ? 1 : 2.5, e.clientX, e.clientY); });
    apply();
  }
  function closePhotoViewer() { var ov = document.getElementById("photoViewer"); if (ov) ov.remove(); }
  /* ছোট ছবিতে চাপ → বড় ছবি (সারির নিজের কাজ আটকে) */
  document.addEventListener("click", function (e) {
    var img = e.target && e.target.closest ? e.target.closest("img.thumb, img.thumb-sm, img.thumb-xs, img.sg-img, #pfImgBox img") : null;
    if (!img || !img.src) return;
    e.preventDefault(); e.stopPropagation();
    var row = img.closest("[data-item], tr, .list-item, .suggest-item");
    var title = "";
    if (row) { var ni = row.querySelector('[data-f="i"]'); title = ni ? ni.value : (row.innerText || "").split("\n")[0].slice(0, 60); }
    openPhotoViewer(img.src, title);
  }, true);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closePhotoViewer(); });
  /* ব্যাচের লাইন: "মেয়াদ 2027-03-01: ১২ পিস" */
  function batchLinesHTML(batches, unit) {
    var live = (batches || []).filter(function (b) { return Math.abs(b.qty) > 0.0001; });
    if (!live.length) return "";
    return live.map(function (b) {
      var lb = b.expiryDate ? "মেয়াদ " + b.expiryDate : "তারিখ ছাড়া";
      if (b.batch) lb += " (" + esc(b.batch) + ")";
      return '<div class="small muted batch-line">' + esc(lb) + ": " + fmt(b.qty) + (unit ? " " + esc(unit) : "") + "</div>";
    }).join("");
  }
  function xlsxDownload(filename, sheets) {
    try {
      var blob = root.XLSXW.makeXlsx(sheets);
      return N.saveFile(filename, blob, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet").then(function (r) {
        toast(r.ok ? "Excel সেভ হয়েছে: " + r.name : "Excel সেভ হয়নি", !r.ok);
        return r;
      });
    } catch (e) { toast("Excel তৈরি হয়নি: " + (e && e.message || e), true); return Promise.resolve({ ok: false }); }
  }
  /* ================= প্রিন্ট (v1.0.7, অডিট #1/#8) =================
   * ফোনে (native) HisabPrint প্লাগইন দিয়ে আসল Android প্রিন্ট; ওয়েবে
   * window.print। প্লাগইন ব্যর্থ হলে PDF ফ্লোতে ফেরত (lines জানা থাকলে)।
   * v1.0.8: লেবেল ছাপায় লেবেলের নিজের মাপের পেজ (native PrintAttributes
   * media size + CSS @page) — আগে A4/Letter পেজে লেবেল ছোট হয়ে যেত। */
  var LABEL_CSS_BASE = [
    "*{box-sizing:border-box}body{margin:0;font-family:'Hind Siliguri',system-ui,sans-serif;color:#111;background:#fff}",
    ".bc-label{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:1.2mm;overflow:hidden;break-inside:avoid;background:#fff}",
    ".bc-label .bc-shop{font-size:2.1mm;color:#444;line-height:1.15;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".bc-label .bc-name{font-weight:700;font-size:2.9mm;line-height:1.1;max-height:6.4mm;overflow:hidden;max-width:100%}",
    ".bc-label .bc-price{font-weight:800;font-size:3.8mm;line-height:1.1}",
    ".bc-label .bc-code{font-size:3mm;font-family:monospace}",
    ".bc-label .bc-warn{font-size:2.4mm;font-weight:700;color:#b00020;line-height:1.15}",
    ".bc-label svg{display:block;margin:0 auto}",
    ".bc-label img.bc-img{display:block;margin:0 auto;image-rendering:pixelated}",
    ".lbl-40x30 .bc-label{width:40mm;height:30mm}.lbl-50x30 .bc-label{width:50mm;height:30mm}.lbl-38x25 .bc-label{width:38mm;height:25mm}",
    ".lbl-38x25 .bc-label .bc-name{font-size:2.5mm;max-height:5.5mm}.lbl-38x25 .bc-label .bc-price{font-size:3.3mm}.lbl-38x25 .bc-label .bc-shop{font-size:1.8mm}"
  ].join("\n");
  function labelCssFor(sizeKey, mode) {
    var s = labelSizeOf(sizeKey);
    if (mode === "a4") {
      return "@page{size:A4;margin:10mm}\n" + LABEL_CSS_BASE + "\n" +
        ".lbl-a4page{page-break-after:always}\n" +
        ".lbl-a4page:last-child{page-break-after:auto}\n" +
        ".lbl-a4table{border-collapse:separate;border-spacing:2mm;margin:0 auto}\n" +
        ".lbl-a4table td.lbl-cell{padding:0;vertical-align:top}\n" +
        ".lbl-mode-a4 .bc-label{border:0.25mm dashed #999;page-break-inside:avoid}\n" +
        ".lbl-mode-a4 .bc-label svg,.lbl-mode-a4 .bc-label img.bc-img{width:" + (s.w - 4) + "mm;height:auto}";
    }
    return "@page{size:" + s.w + "mm " + s.h + "mm;margin:0}\n" + LABEL_CSS_BASE + "\n" +
      "html,body{width:" + s.w + "mm}\n" +
      ".lbl-page{width:" + s.w + "mm;height:" + s.h + "mm;page-break-after:always;overflow:hidden}\n" +
      ".lbl-page:last-child{page-break-after:auto}\n" +
      ".lbl-mode-printer .bc-label{width:" + s.w + "mm;height:" + s.h + "mm}\n" +
      ".lbl-mode-printer .bc-label svg,.lbl-mode-printer .bc-label img.bc-img{width:" + (s.w - 4) + "mm;height:auto}";
  }
  function labelSizeOf(key) {
    if (root.BC && root.BC.labelSizeOf) return root.BC.labelSizeOf(key);
    var map = { "40x30": { w: 40, h: 30 }, "50x30": { w: 50, h: 30 }, "38x25": { w: 38, h: 25 } };
    var k = String(key || "50x30");
    return map[k] ? { key: k, w: map[k].w, h: map[k].h } : { key: "50x30", w: 50, h: 30 };
  }
  function labelPrintOpts(sizeKey, mode) {
    var s = labelSizeOf(sizeKey);
    if (mode === "a4") return { mediaWidthMils: 8268, mediaHeightMils: 11693, mediaName: "A4", margins: "default", monochrome: true, dpi: 203, labelSize: s.key, labelMode: "a4" };
    var media = (root.BC && root.BC.labelMedia) ? root.BC.labelMedia(s.key) : { widthMils: Math.round(s.w * 1000 / 25.4), heightMils: Math.round(s.h * 1000 / 25.4), name: "Label " + s.w + "x" + s.h + "mm" };
    return { mediaWidthMils: media.widthMils, mediaHeightMils: media.heightMils, mediaName: media.name, margins: "none", monochrome: true, dpi: 203, labelSize: s.key, labelMode: "printer" };
  }
  function labelPageInfo(count, sizeKey, mode) {
    var s = labelSizeOf(sizeKey);
    var pages = (root.BC && root.BC.labelPageCount) ? root.BC.labelPageCount(count, s.key, mode) : (mode === "a4" ? Math.ceil(count / 24) : count);
    return { count: count, pages: pages, size: s.key, mode: mode === "a4" ? "a4" : "printer" };
  }
  /* v1.0.37: A4 বিল/রিপোর্ট pt/mm এককে, লাইন-গ্যাপসহ — ফোনের WebView
   * যেন A4 মাপেই লেআউট করে (আগে px + viewport ছাড়া ছোট-ঘন হতো)।
   * বিল হাফ-পেজ ডিফল্ট: আইটেম বাড়লে নিচে বেড়ে পুরো পেজ, তারপর
   * ২য় পেজে টেবিল-হেডার আবার (thead) — কাটা/সঙ্কোচন নয়। */
  var PRINT_CSS = [
    "@page{size:A4;margin:10mm}",
    "*{box-sizing:border-box}body{margin:0;font-family:'Hind Siliguri',system-ui,sans-serif;color:#111;background:#fff;font-size:11pt;line-height:1.55}",
    ".paper{background:#fff;color:#111;padding:0;font-size:10.5pt;line-height:1.55}",
    ".paper h2{color:#0B2A5B}.paper h3{margin:4mm 0 2mm}",
    ".paper-head{display:flex;gap:4mm;align-items:center;border-bottom:0.6mm solid #1b3fae;padding-bottom:2.5mm;margin-bottom:3.5mm}",
    ".paper-logo{height:13mm;width:auto;max-width:38mm;object-fit:contain;flex:0 0 auto}",
    ".paper-shop-name{font-weight:800;font-size:15pt;color:#122a7a;line-height:1.3}",
    ".paper-meta{font-size:9.5pt;color:#444;line-height:1.5;margin-left:auto;text-align:right}.paper-title{font-weight:800;font-size:12.5pt;color:#111}",
    ".paper.small{margin:0 auto;font-size:10pt}.paper.small.pw-58{width:58mm;padding:2mm 5mm}.paper.small.pw-80{width:80mm;padding:2mm 4mm}",
    "table{width:100%;border-collapse:collapse;font-size:10pt;line-height:1.45}th,td{padding:1.6mm 2mm;border-bottom:0.25mm solid #D9E3F5;text-align:left;vertical-align:top;word-break:break-word}",
    "th{background:#EEF3FD;color:#333;font-size:10pt}td.num,th.num{text-align:right;white-space:nowrap}tr.total td{font-weight:700;background:#EEF3FD}",
    "thead{display:table-header-group}tfoot{display:table-footer-group}tr{break-inside:avoid}.scroll{overflow:visible}",
    ".kv{display:flex;justify-content:space-between;gap:4mm;padding:1.4mm 0;border-bottom:0.25mm dashed #D9E3F5}",
    ".sign-row{display:flex;justify-content:space-between;gap:10mm;margin-top:7mm;break-inside:avoid}.sign-box{flex:1;text-align:center;font-size:10pt}.sign-line{border-top:0.4mm solid #555;padding-top:1.5mm;margin-top:6mm}",
    ".totals-bar{display:flex;flex-wrap:wrap;gap:2mm 5mm;justify-content:space-between;background:#eef1f8;border:0.25mm solid #d7def2;color:#14213D;border-radius:2mm;padding:2mm 3.5mm;margin-top:3mm;font-size:10.5pt}",
    ".cell-flex{display:flex;align-items:center;gap:2mm}.thumb-xs,.thumb-sm{display:none}",
    /* বিল (হাফ-পেজ ডিফল্ট, বাড়লে পুরো A4) — দুই ডিজাইন: সাদা-কালো / কমলা */
    ".bill{font-size:10pt;line-height:1.4}.bill .paper-head{margin-bottom:2mm;padding-bottom:1.6mm}.bill .paper-logo{height:11mm}.bill .paper-shop-name{font-size:14pt}",
    ".bill-meta{display:flex;gap:6mm;margin-bottom:2mm}.bill-meta .bm-l{flex:1.2}.bill-meta .bm-r{flex:1;text-align:right}",
    ".bill-meta .bm-row{padding:0.6mm 0}.bill-meta b{font-weight:700}",
    ".bill-items{font-size:9pt;line-height:1.3}.bill-items th{font-size:9pt;padding:1.1mm 2mm}",
    ".bill-items td{padding:0.9mm 2mm}.bill-items td.it-name{max-width:88mm;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:9pt}",
    ".bill-totals{margin-left:auto;width:78mm;margin-top:2mm;break-inside:avoid}",
    ".bill-totals .kv{padding:0.8mm 0}.bill-totals .kv.grand{font-weight:800;font-size:11.5pt;border-bottom:0.4mm solid #999}",
    ".bill-payable{display:flex;justify-content:space-between;gap:4mm;margin-top:2.5mm;padding:1.8mm 3.5mm;border:0.5mm solid #111;border-radius:2mm;font-weight:800;font-size:12.5pt;break-inside:avoid}",
    ".bill-foot{margin-top:3mm;font-size:9.5pt;color:#444;text-align:center}",
    ".bill-bw .paper-head{border-bottom-color:#111}.bill-bw .paper-shop-name{color:#111}.bill-bw .paper-title{color:#111}",
    ".bill-bw th{background:#eee;color:#111}.bill-bw tr.total td{background:#eee}.bill-bw .kv{border-bottom-color:#bbb}.bill-bw th,.bill-bw td{border-bottom-color:#ccc}",
    ".bill-orange .paper-head{border-bottom-color:#EA6A00}.bill-orange .paper-shop-name{color:#0B2A5B}.bill-orange .paper-title{color:#EA6A00}",
    ".bill-orange th{background:#FFF1E3;color:#7A3A00}.bill-orange tr.total td{background:#FFF1E3}",
    ".bill-orange .bill-payable{border-color:#EA6A00;background:#FFF7EE;color:#7A3A00}",
    ".bill-orange .kv{border-bottom-color:#F3D9BE}.bill-orange th,.bill-orange td{border-bottom-color:#F3D9BE}",
    LABEL_CSS_BASE,
    ".lbl-a4page{page-break-after:always}.lbl-a4page:last-child{page-break-after:auto}",
    ".lbl-a4table{border-collapse:separate;border-spacing:2mm;margin:0 auto}.lbl-a4table td.lbl-cell{padding:0;vertical-align:top}",
    ".lbl-mode-a4 .bc-label{border:0.25mm dashed #999;page-break-inside:avoid}",
    ".lbl-page{page-break-after:always;overflow:hidden}.lbl-page:last-child{page-break-after:auto}",
    ".muted{color:#5B6B8C}.small{font-size:12px}.empty{text-align:center;color:#5B6B8C;padding:16px}"
  ].join("\n");
  function logoDataUri() {
    try {
      if (LOGO_IMG && LOGO_IMG.complete && LOGO_IMG.naturalWidth > 0) {
        /* v1.0.37: লোগো ছোট মাপে (সর্বোচ্চ 360px) — প্রিন্ট জব হালকা */
        var sc = Math.min(1, 360 / LOGO_IMG.naturalWidth);
        var c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(LOGO_IMG.naturalWidth * sc));
        c.height = Math.max(1, Math.round(LOGO_IMG.naturalHeight * sc));
        c.getContext("2d").drawImage(LOGO_IMG, 0, 0, c.width, c.height);
        return c.toDataURL("image/png");
      }
    } catch (e) {}
    /* v1.0.37: canvas ব্যর্থ হলেও ছোট লোগো সরাসরি বসে — প্রিন্টে লোগো থাকবেই */
    return LOGO_SMALL_DATA_URI;
  }
  var LOGO_SMALL_DATA_URI = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCADIAMgDASIAAhEBAxEB/8QAHQAAAQQDAQEAAAAAAAAAAAAAAAEFBgcCAwQICf/EAEIQAAEDAwIDBgMFBQUIAwAAAAECAwQABREGIQcSMRMiQVFhcRSBoTJCUpGxCBUjcsEWstHh8CVDU2KCkpOio8LS/8QAGwEAAQUBAQAAAAAAAAAAAAAAAAEDBAUGAgf/xAA0EQABAwIEAggGAgIDAAAAAAABAAIDBBEFEiExQVEGE2FxgZGh8BQiscHR4TLxFUIWYpL/2gAMAwEAAhEDEQA/APU1FBooQilpKWhCKKKKEIooooQiiiihCKKKKEIooooQiiiihCKKr29a9uTWq5FlsWm5lwVEQlUl5ZSyhJUFEHKyO5hJ7+4J2qZ2K5NXi0RZ8fZD7YXy5zynxHyO1Ouhc1gk4d49eSZEzS8x8fey76KKKaTyKKKKEIooooQiiiihCSiiihCKWkpaEIopKM0IRRSZrFSglJUogJAySdsUtkl1nmtMqUxEZU7KebZaHVbigkfmahOpdcLaLsewMCQ4g8rkpwHsmz6fiNVhcb3JlSi7PlLkvj7y1ZA/lHQfKrijweWoGZ2g9Vm8T6SwUhMUIzv9B4/hXFN1tbGciOHpJ/EkciP+5WPoKaXtfDcj4VkeWFvH6co+tVE9clrBPMcDqT4U0Sb/AA21EOTmQfIK5v0q6jwKEb+/fcswekGKVDrtsByA9n1VzO8QVg92QD7RAP1XQzxFWCAtxlQ/5o5H6LqjF6igk4RMSo+gNa5V8bYjKfUXOzHjykA/OpP+Ep7ahK2uxUnR59fuvSUDXMZ5vmeEflH2ih7lI+SwP1qS2a6RLzbm51vd7SM5kBWMbg4P1FeatI6VuWoC3O1Gp6Bald5qGnZ+QPPB+wn1NXSxdERYLMSOhDcdlIShtO6UgeeeprzrpJjWF4U7qonFz+Q9+/pv8FosTmjz1dtdtNVy8SrPDkJcuSQwmW9GMMvBIDpbyVDkUeuCc4qqdG6y1Rpa9OodhTLzaWwFPritKUlKdu8fwkDerGvlxt+oIr9quDrUhtYwtokH2I9actHQbdbo7UOC88wG90IcdK8nxPMd8+9Z3AelcTKqSOUEMl/1I0vbcG9we7dXdfhOeJjy2z2bO425doUyst3g3qEmXbJKJDCgCFJz4+YNOFc8FlthgIZQ22nJJShISMk5JwPHO9dFawua43Zsq9oIFnboooopEqKKKKEIooooQkopaShCKKM0GhCSkNKTWJNKELXIfbjsOPPuJbZbSVrWs4CQNySfKq8kX1zUzL0xTy4Gl2slLhPI5Mx94fhR69T4b7hh4g6gGp9SuacjukWO3LBua0qx8S8NwwD+FPVXrt4VXeu9b/vNYgQVhEBjujl2CiNs+w6CtJhuEvks46E69w/J4ch6Z/E8Qykwx6809ap1aiYfhLY2I8BvuoSkYJHr/r3qv7nqJDBLccB57pn7oP8AWo5Pu7r6ixHVhJ6knGR4knwFWRw14XO3ZLc+9IWmKrCkMqBSp0ea/EJ8k9T1PlWimmp6CO39lUdLhDp355NSVFrNY7tqtXM4t9bOcDl2bHz6fIA1OLRwdaUEqmLcX6J2H13q8LTYI8JhDTDKEIQMAAYAHpTw3CSkdKztRj8hNoRYeZWlgwxke/6VNxOEdoA3iJUfNS1H+tdR0bYdPyW5KITLsxk9wuFS0NK9icFXp4eOKtt5rsmypA7w6VTl6sc/mU7OvqGmEqISVrSlKRnOMlVZjFqvFKqIx0riSdzfbwWgw6KiikzVBDQOzddcu8IZSt193Gd1LUd1f6/KtVuiXPUywlpaoUE78ytluD0HgPU076Y0O2tLci4PfGb8zZIBTjwPU5rdqT4i1X1YixZTjbjLeCy0VjI5vL3rAvwN9FGaqZvWPvt47ndaoV0Mjuqpd7bn7LmunDaA3FQqG8WJyRlLiVZUr+bzFRQXa4WSeIN8QppzP8N7wX7H/RqUzJ86K9EkPxZgL7JCU9kcjCz1Hh1pz/czOqNPuKuDCyHFEDtBhQwAAR4j3px0JxObqXwZPlBB7bA227UkVS+nbedwe0nx8Fs03rLDrbU13KDslzr+fpVix325CAptQORnY528/avM9xt9w0zcEw5ZU7DcOGXz4n8J8j+tSbS+uHrW4liQsqZB7pO5T/l6U9Q1s+FvMFRctRXYGyqZ19Gb9iveim+y3Vi7RUusKTzYBUkHPXoR5g+f9RThWzjkbK0PYbgrHvY6Nxa4WIRRRRXa5RRRRQhJRS0hoQikpaQ0ISGodxV1V/ZHRsyeyUmcvEeGk+Ly9kn2G6j/AC1L1HavMv7TGofiNX2uzIX/AAbex8S4B07VzYZ9kD/2qywqlFVVMjdtue4KPUy9VE5w3ULm3c2uwot8Z1Sn3sl10nvKJOVqJ8yahVwmFKeRJ96WVLLzqnFHbw9hXFBiSLtcmYkVJW+8tKEjzKiAPqRXoMz2xNIas1TU/wDs/f7q1OA+hTqK4Ku9xb5rfHWA2hQ2ecG+/mlOx9Tjyr1ZChIZQAlPSmfQ2nY+nNPQbbGSA3HaCM4+0fFR9Scn51w8V9VyNHaWTcYbKVrVIQypatw0lWe8R7gD515/UzPrqizeOgWkY1sEd1NAgBOTsPOmO96tsVl7s6e323gy0C44fZKcmqY1VqqV/GZl3Sa45050kBA36hAIyCOmVHqDg9Kq69X+VJCLbb1SFuSHQAAoc7pOEhOEBIx6Y6mp9PgT3fNKbN56W/Poq7/Kh5yx78tb/j1K9c2q+QNQWcz7Q8XmOZTZykoUhadlJUk7gjyNeZ9RwXGtVXOVG09NcttrktoTb0IcVHl4USpR2PXO+M9KnvB2e5p7t4E+4w5D9waRJQyypTnKpolpxfNjBykN9M5KSdxvV3x5gUwFjlxjIwdqrafEIqWZ7YTmG25H996sZ6R8zGl+h0OyZLY3ZNK2VJUINoiOLLhSVBpHOrc4B2HsKhuurhIF8bl2pL0uK5HQQ9FSXUHBV95O3jUN19qtdz4hutFSVRLMgstpxkds4AVn3CQB/wBVJDshm3Nm42e+TrI4QntW4YSGnQPEo2HMR4/SlrejjMRpB17iM2vNLTY18DU/wDgBbVOdztjl/VbHr1CeXBWwvtA6yorUe0OAkdUn18vDerA4YW1yBpl6M62EJTLc7PlRyJKMJAKUnoNjTXF1HOsd9iRL5co8yzPtLWuVKShp2OR9kHB/ic3okVO7TdrbdGua2TGJCR/w1dPlVU3BRQhpbcgC1+HLlvp7upzsbbWXYCB2X29Uw6nsUa6wXY8poLaWMEf19DVB3/Tt2tVxdjlp6Q11ZdSgq50+RI6KH1r1DIaCkmo/cba2/nmTmodXQsqf5bq3wzGZaAnLqDwVS8OLhqKBc4kFuE6Q48ns1LyEoST3wdvskb48CAR6+hc1FLLam48ntUp3SNqlCDtTtHSimaWg3UXFK8V0vWZA09nFbKKSlqWqxFFFFCEUlLSGhCKxNLSGhC1PHCT514X4rXU3PiXqSSVZHxi2Ufyt4QP7te5JKsAe4r56aqWoakuS19XJTyz83VVoMBOSR7+Q+qh1YzNDVqed/h7GrK/Zytzdy15HU4kK7BXbewQlR/vFFVK67lI96uz9kwZ17K5hsYTnL78yM/SrmunLon25FQ4o7Ed69Vy7pbrYWmp06NGWsZQl1wJKh571GdeRYOqtNzra1LivpkNFA5HUrwr7pwD54qu+L+jNW3PV8q4abnkRpDTIVHU8W++2CNvTfPuTVYXC9a30VcIzV/QpIcJ7NT6UPtuY6jJB9PHNUtFQwy5XMlAfyPNP1M0zcwyXamK6XN/91xTKKkyWOaHISrqlbWwz7p5fyNS7h9w0u10uUC8u3GHGZLHxTae8twJUghCsAAAgkHGfCmXiatq92dV9itJbcm4VICOgcAJQT6915GfHCM71buhrk3EjW5rPdagMMn/xf5VW9Ncdq6CkZTw2BcSDpfS37UzAMLjqnvnA2F/G6x09oCDYJ0K4uz5b0qNFajISOVDakto5ObAyRzAZIzUhc1Uu2BhpyQl1gIPMlps5Gx2xjJI8hTDdrwlBXyEYznam6x3iHOgT25tsEtxp8ZdKM8iSnYA5Hka8ljxOulk+IkedLf1YWBB7VvI8JYyK723B4d/eoyqwQU8lxOo2HIcoLmyZymFJwpSjkcnXm6JCeu1Nd61grTLEgRHA8ptI+HKkEcxUO7zA9PPBq0HXrSrSiXf3GlQEwqGUffyRn7XXHjVf6we05GmWztLE00VrceV3SnteVO2Tk9FKBr1Ho90rlrqllFKCcwIGgtzudtQAQbaG40FljMawJlPSvqQD8p14dhA33uO0KQ8OuErF3hs3ziKqdcblNQH/AIcvLbSwlW4CsYJVjBxkAdN669Y6fTwtudpv2mpkpNnkyRFkxHXS4WlEEhSFHcjY7HOMdcHFQ/hFxgk2q26kRf31yUoUhcFDhKiFKUQoZPgBvj09abNf6pnagsRjzb4qUyp9MjsXmE80Ve/KhtSQCTynKvujYe+ogp6kzF5ddmx3sR3e9VQzSQhgic2x4W4eK9bafubV7sUG4sYLcloODH1+ua3utAmuTSVsiWfTNst9u7QxI8dCGi59opxnJ9TnNOpFZaXLnOXa+iuGXDRfdaGWgkbCt6RQBWQFcLpFKKMUtCEUUUUIRRRRQhJWKqyNYmhC4p+zKiOvWvEnEvS0lWoi1bG/iZRkSkustd5bf8ZRRzAdMpUCK9fXDUyzIdj2+zXGWptRSpxTJbbBHkT1pheud3kuKTFtLTTqjgqVgH6dfnmmWY8KHM2KMyE8gbedrKScKkmyl5De8j6XuvNGmuCupbmpLlySzbI53JfVleP5Bv8Anir94a6Q07oHlfacdlTwCC8pRA3GDhIOOnnXZJtl4Wf9pXCPFT+BIJP5bVyobssN0GbKkSyOoUsJSfkMms9iPSPF5ri7Ym8r3PvwVrT4NSgbl57AT+lJbvqNmWSltxxA6YQrB+m/1qEcTLCvVmgrr2Ta1vQFokxVElRyEnnSCdz3c/nipArVVjYa5I0NpOOmED9T/hWyDrESHWojUbtA64hAQDnIJAIO2OhNVWE4jJS1zaiacvPIA2+30T9Rhr3wFjIiBzK816WvUVqw3OJdYnxsVLSnOx5iNxjByCD3VpQrY9ArzpyicXZEYdmzbLQEbYSllZ6bD71N2vLV/Y/iPPhcmIhcLjQHRTSv8jj3FWPdtQ6NYsNmfvsJsTZbJBW1EQUlaDyqydtzsrHkoV7pUR0taxk8sLZM3MXtx9fsvO2vmpnuiY4juJH9/tRNfFhx5sh/T9rWD49g6P0VXIzxGLQdEayQGg6QVpS29hRGcff9TTZNi6dla3i3OBcISLUCgusvBSegIV3Akjpg+9Ouq5WjpFlmRbW+wZbiOVpaWeQA5G+cZHjTAw+jboKNmv8A1T/xk5FviH/+nflI5xNk/D/Dqt8FLXNzchbdxnrndVM9w1hGuSmlTLVa3i0CEFaHO7nr9/0FdejJ+k7XZUR72hL0sLWpS0sB0EE7bq3psXK02viGLo40BY0Y5WUNDJwjAJR0+1609DT08EmaKka0jiAB5FcvkklaWPmcQeBJt9Vr/e1sUCEWKyDmPMQEOZJ/8lSTh9Kg3LWFqt7ml7bJEiSkEM9ohSckZUSVkEAZyCK1a+1RpCdpxmFpm3dnMU+lbz7kVDZShIyAkgk7nGfQVYn7M2mD/E1BKbIWvKGCodB4kfL9fSnqqtZHTOe5mU7DdNRUuZ4F16RQABgdPCssVigbVz3B8tthts4dcyAfwjxV8v1xXns8zYWGR2wWha0uNguQ3AuXlmM2e53s48eUbn8yB+dO1RbTmJN3mSkDDLKRHa/U/wBKk4NVeCzSVEBnkP8AIkju2H0T9SwRuDBwCyorGlFXKjJaKKKEIooooQkNanDtW01rUKEJslhSgU5NM86O642iOy8/GQTlao6ghah5ZwdqkbjeabZrXcUR1rh0TXjK5OMlLDcKuZETRs2Y9GTqBHbNLLbrbk9RKVg4IJxjOQRXY3pDTLcdTyOa4Ef7uO8XVK/9sVU3HDRkkly7W8LCUqLjqUZBQT1WMb4OBzD0CvOqqsGpbvbX0pE15aB1Q4Qv8ubNToejVHUsBisCewGxXT8frIdC4kDhchemZcqz2hzKtLvNAfZL7RVn+lbIWu7XHfQ5Ht7aHE/gbSk/oTUP0TxD7Vv4ae4hlxYw1JTzFKFf86M4KT0OACPCrXhRId4axIjsfEpSFONlKVbHopKvvIPgofPB2qlxDonWUjszZO4gAfT36KZRdKaKtvHPG7N2uP3VQ/tExE3/AEnbNXxGChcWQuG/3cdwnuq+StvdVMfB2+Wp+0XWBqCGmc0yyZbDfw4eWCjAXyJPiUEE48EV6E1LpuNdtFTrCpCUR346mkgDAQTuCB6Kwa8ZxI+qtD34gQ5UeewSnKWisEeY2wQeoIrX4JKfhPhZnXI4/fzVBicbJJTJELDgE9cTpmmriqA9p2G9FUy4rtW3I3YBSTggbbE7H5Gn/U2otGzdKT4sCyvNTHmsNPfAJQlCsjfn8PHcVFpWub7Oa7K6RG5bXNzckqIFjm8+9404q4haietxgLt6HIXKEGOYAKOUdBjGMdNqt/h4jb5hp2n8KuMkw0yeqeeG9+0Za9PQ2L7Z35MpClKccEEPBQKsjvH0pv4eXbSEC/aguWorW9JYkPExmWoYeQ2nmJIwdk/dFckbiNqO3xfhYkRMSMEqHZNwQhAB67Yxvmue3a51DGiuR7TFaYjPbraiwkpQ5tg5CRg7bUGnjOazhr2n8aIzzE/x9VxXMMa74luN6et7cG3ynktsMNtJbCGxsCoJ2ydyfc+Ve1NG2dmz2eLDjpw2ygIHr6/M71TfAXTAmSZGpJ1mYt8lQSywGEFttSeXvqDfRJOwJG3XHjV/9o1CYCnTjJ5UpAyVHyA8TWbxWpa09WD8rVbUsZIzEalbnnUR2StzOOgA3JPgB61Er5cl5Uy2cyXe6rlOeUfhHoPqax1DqBEbmKlp7YDACTkNA+APio+J8Ogpv0qw5Mf+NfBwfsA+VeZYlWSYvUCipv48T9ffhubDQ01L1EfXy+HapbYYYhW5pn732lnzUetOornYGAK6Aa2VNC2CNsbdgLKrleXuLjxSilFApakJpFFFFCEUUUlCEGkNFYPOtstqceWhttPVSyAB8zSgXSE21KFDauV9vmBrkd1BbUJKkv8AaJ/E2klP57CtCNTW11XKFPZ9Ec390mnhTyEXylRDX0wNjIPMJvvFsS+hQKa868S+FT7D7tx061zJyVOREjceZb//AD+XlXqNt+LNChGeQ4pIypI2Un3Sdx+VN06AFg93NSKaofTOuF28NmbpqvDLMuRBcAcSUnON+hI/rViaP4lyrWGGXlrdYaOW8K5XGSepQryPik5SfEVbmrtA227rceXHQiUr7TgQCHP509Fe+x8jVJ614cS7epb1thyEoG5DCi+j8jhxPt3vetTBiUM7cj9RyP2KppqG7rkWPML0PpPibZ740lmTIbbkEfaA5Qf5k9Un2yPWpK7CbfR2zLgU2ropCsj6V4VhpuipiY8Vh91/OyUIUSP6iru4e2rXzLZSbom2oWnlCX3EuFIPiE5z+dV1XRUYu6OTKeR/X4U+nbV2ALcw57fr6KFXjXEq38RLnc7nbm5rLbrsWKxNRztNpQrlPKk7Z238d6sn9nK5z7/DvTE0OfDx3UOxj4IS5zdwf8o5dh4A0/as4RWDUUwSZt0cYkKwp5Ud1CUurwApZRuAo46j61PdD6csWi7CIlsCgznmW4oFSnFYxlSjjJ+gqurcVpeoEQIBFlMioZGv6wjdUP8AtEXmbA1JbLY2h1y2MsiZJbweR4lfKAvzSMYx071cnCzVFw1DxStwt9uah2uUj4WSxEb5GchClBZSNuYY6jw61aPEyPpbUoSm5JPO3sl1qRh0AkZThGRg4GxOKj1uuVj07DMbTdojRc5Cn1991Q8ifL0qqm6VUEFIYQC59jsOPeran6N1tRM2RosPfBXO7c4VqjFLCm3Vp2KyrDaD6q8T6JyfaofedWKdWv4da1uKBSXSMKI/ChP3R9T4moZHfud8dBbQ66kbcx2QkeQPQewqZWDSfKpLk0hxX4QO7/n+npWLkdX4scoGRi0JoqTDReY5n8lwWOzybxKS/MymMk5SgH7X+vP8vOrPt8VLDSUJAAAxgVhBhpaSAkYpzbRgVoMPw2KiZljHeVRV1c6pdc6AbBZoGBWYpAKzFWdlWEoFLRRQhFFFFCEVjSmopxK1UjSWlpE8FHxSv4cdKuhWR1I8QBv67DxpyGJ0zxGwalcPeGNLnbBaNYa0btM1NptLSZ18cTzdkVYbjp/G6rwHkOpqrNVa2hQCV3Cab1ch1W53YzJ8m2x1x5mq3VqVxqBLeU8tTj6i7LfUrvvrP3c1t0ToWbrGWZk1SkQQcKKepP4E+22T4dOvTYigp8NZmlNz9f12DxWVmlmxOQxjRvv32cFjcNfrnP8AfU64fAJAAHsK1M6sbS6lK1uMuHoHE8ua9Aae0RbrPHS3CiMtbblKe8fdR3NO8zTES5RVRpsVqQwsYKHUBYP51FGPhpsGCy7/AONQFvaqX0vqS9X26x7Ra3lqeyFqldTFQDuoK8D4Y6GvSIb52xzbnG586reDC0pwzRIS3ysuOEPupK+ZSUnZOSd8bEJTuTg+prmhcbrI7MDLsV1pnmx2hV9fSo1ZHNiJ6yni+UKVRNp8MBic7U95/pWJJhBedqaZdmS71SKXVusoGnrTGnqQZTb6ylKULCcAJKlEnfoABjzIqJtcY7IpCFSIjrAWrCVKcCklONzsObrt0+dV8NDVStzxsJCspayCM2e7tTq/pGFJVmTHQ56qG4+fWuSVY9O29wwmFXFVyI5uzhuKWpoHoVZ2SPc1jM4saeRapUtgLfUw622EA8vOlecKBI6DlIIxnOPMGqNe1bNd+N7C4mNImPqddlJBKt1Z29cbDyp+Ho18cXOqWWt2ak/VdzdIJqWNrKV+/fYBWa/DdduS7fD1Jc2ZaVYVFeSAtGQDzKIUEhOCN8+NbmtCyLlH7f8AtI7I7ykKPZ82FJOFJ3V1BFVQgQ5CGZab9OjvKKi9KkYcU8knbYDwSkbn8VXPpzUtn0po+3sjtHFLZEtz4h0Ao7XKx2isbrV1CUgnG+w3qJWdEqRrG9UwlxO2v57lZUvS6uY93WOaGgbhovfyTY/oC3W9oP3e7zC0VpbASkJKlqOEpAGSSSakdj0vptElUeJEKpjSA6oSkqUvlJICsK2xkEdPCq/4g8RoN/ixG7Y0tsRpSJCypYHMEg426/aI8/lT7wnvzLMC83+6LUe3fbhsITgqc7NHMQM4AAKySSQABkmux0VjpqfrnMs69gPL9riXpdV1cwiD/ktcnb8K0I1rbaxyoG3TanRiMEjpVbI4z2ATTFWgBYP20r5kfnjPzxipDdOItog2KLdWgqS09I+GKUqALagkqJUd9sAHbOeYYrl2FVMZDTGddlDGKQyBxzbb7qZoQB4VtAqtneLtiaGV7JyMOFWUkEAnAxzEgnHQD1p40nxDsmpBcjHe7FMBPaOOO91Bb/GCfAdDnp65pJMOqY253RkALiOvgldlY65UzFKKrW8cXLLbHw2ttwpO4zsvHgSn7ufJRB9BXdZOJtmululS0pdSGXUsoSMZeWU8+E5xjCRlROwG+aV2G1TWB5YbJG10D3lgdqO9Tylqr0cZbCZ/wq1oQvfvc+U/njPzAqcaY1DA1JbzKtroWlCuzcTndCuvzBBBB8QabnoainbmlYQEtPXQVDi2N1z5fVPFFFFRFLWKjtXmP9q67yFX61Wpsq+HZi/Erx0ypZT/APUV6bXVN8bNK/v2Sl+G0yua5DVFWHiQlSOcKHKR9lYJJBOQQSD4Gp2G1cNHUNlnNm8+V9EzPC+aMsjFzy7l5WeeckpZjtE4Kunqdq9uaI04zZNPwILKe6yykE+Zxkn5kk15IicOtXx5nMi0OOJbVsSpIB+temtLasvMO2Rk6kjwInZICSkvFby8DbYDHz3P61adIcQpXRNl65thv8w8Lc1HoKOcSZBGdexTO7Sv3amPyx1OB1fISkZ5PI48R+lNc28czLiG1kKUOQKzjBJwMY9TUXu+r3LgtQSeRrcDw2/oP9GuDTr0y5XWMl2OtEQvpcbcx9pKO9v5ZIGPOvH6zEavE6oR0hcI7i/nZbGLCxTxZ5wAQvPupL1cNX6pdaMlfaSZZQFKP2OZYRn5JCR8qk/F7SVr0ZGs7Vua5JOFpfXzEqWMDBXnbJOT+fhXVr/hFdGdTzLhp11AivuqeSznlW0pRyQkkgFOSfHbNNkHhfrLUs2O1fpoZiNnHMt3tVgePKBsD6k17lHiMAZHK19g0fxWFfSvzOZa9zuo+9qWU5pZuJJcUUOOrcZBP3SG0E//ABEV0vaeai8NmNTTSsyZssNxgVEcqAT0HQ5CVVYF94GTbvdP9k3GJFtsZlEaMgoWskIGDzEDrzcxJ36088UNAzLro7TNh0/Ki9naAWpHPzJHaBCRnGPVX51Gb0gpZXMjikF7km3n+k4MOczMS3h+lUFhtrU/RuqbrOCjHhNsNMnmI/jKX6eh6etdXCzTDetdTuRJQUqJHYU8tKVFOSSEpGR7k/KrOg8J7i5wr/s3FnxPjX7j8VKd5VlIAT3U9NyNjUi4McPJOhot/MqXHk3B4oSktggICUqKQc+ZOdqal6QQSNlZHIC8mwF+XsrttC5paSNAvPN+LTmqZNptiSIwlmEwgHJ5QoNjfx6VsYmP6q1FCt65HZNSZQb5gcBCVKAJH/SEj0AHlU/0FwivcTXNvud2eiLjx3zJWlClElQBI6jfvEVxXrgjfmdSOuaenRkRlulxpTqy2WATkjbc48MeFTxisLSGZtm2umTSki9uN1HuKligaU1K1CtaezbMdJcAWVAL5j4knfGM+4rguN8mwLLb7R2ikMqiokKTnr2pLh/PKP8AtFSW7cF9UyJ6kLusWYcBIfcUsc2R4DBwAc+/lU14o8HX7wbfJsklpiXGitRVJdBCHUoSEg5HQiuWYtDH1bS69r+fNDqQvBuFVKodylWeOlnSckIR/GblISe0WSPtFXVQOelbJMy42zSZh3JtyP8AEyA6y04RzcqU8pXgeGcj5GpdbuEmvOzair1BBiQRjvKfKuU+QSBk/SuvXPBu9yDbWoFyhuIiRG46S6FpU6vdS19D1UpR6mlGN0zJAzON7/hcuoHvbchQ+4aeZa4XQtRyOcTJU4JaVzkYbClDAHTflJpptF6m260zJEZSkx3XWo6z4EjLgB+aEn5VdvErh9cpHDrSmm7a6wDbkDtlqJAUsIxkbdCVKNMlp4Qyl8LZdruEhtFxem/GNOtZUlHKgISCNjuObPvRHjDCy7ze7vS+iV1GL2A2CaeDOlrdq5y5XC9ck1yOsJSw64cbjJWRnvEnbfy9ai2tlM6Y1JdLLZ1lEHCO6Hecd7Cl4OehISMeSAK3ROHOtbU8BbnEIdOyltvhKffrn6VLdXcG7hJsloeiymReGWAmYpZPI+skqJ5sZzlWNxvjwp742Jk/WmS4Ow5Lj4cuZlsq/MK4TbXGKNIy3EoPbIltNqC1nzKsbg+XtV8fsu228xI18lXSK/Ghv9ihgO4HOpJWVEDPhzAVVrOheICWWrfGnIEYAJHO8OVI8tsnFenuGen3NMaLtlqkPiRIZQS86AQFrUoqUd9+px8qgYxWNEJhY4HMdbefNP0kPzB5GyldFFFZRWa1r8ajOpbeJrKkqyCRsR1FSZVcshoLBriRge0tcLgpyJ5Y4OG6pK52i+wUrbiTH1t/dSlRH0zt9ajH7p1JIkYERYJO7jpx+pr0C9ASs7pBrBu2tg7IH5VRnAafNcXstNF0jmjbbKCedvwq30rox/nS5dHA4OvZj7J9z4+3T3qzIsFDQHIkAgV1sRgjG1daWwKtaakipm5YxZUlZXS1b88humt+Glw95IPvSoiNxmHHeUAISVbegzTpyDypk1pNFu0zMdzgqAbT7qOP0zTlRL1MTpOQJ8lHgjM0jYxxICicaf2TaUp+1jJx1yd6e9MR0fuFtyQoBbqlPLCtiCT4/LFVM9fewSXSpWx25dznO2Kc16hvEdgLdbnJbOO8SfHz3rzXBnzYfK+obHmJ/srY1mEue0RggXKlrU0NFZzgrWpeD6n/AAxTpp24x49tU9JWA7MccdSCcZSkhOc1WTt3ccUolZU4rzOSSalV9tUVMaEiTdFRmIscMFKOq1jdWMbnc7+HrXeEtkhlmrQQHnidruNz6XTVXh7GhsT9M3LXYfmymDN7tqCRzJ5j4gHH6V2NuxJAWsKSORPOd8jl8wfEbGqXP7ujye0t1ykrKQQppzcL9epxUl0nMdlyJjAcIT8KpAPXvLIA/uk1c0WNVnxIjlcHtPG1raKHU4GxkRkbcW5qbputsQUOc6eUgKG+SQfTw+dbzdoEgZStPL4+aR548vaqoucO0x8plXiU68Nipo4SD6HIH5VzRrj8Cyjs5SpIaGQ8oYKsb9Kjy45XxuDs7XdgB+qdZgMUg+TN4iysS9TYfxiOxXyOQ3VbH/eK5cAjHgMmtUK8sruDT85/LbSVAIVk7nG/0qH33lhvIytztlMNFSFLyEqIJOPLwrZpuxPX5K5BkPtNBzsx2asDbGT09aiujrKvEzKwjO3bkLbeV06aGnhpc8hOXbz5K1kBu4w48lKClDqAtIV1ANbDESG+XAxXZEZS1GaaQMIQkJSPQDFbigV6KwuDQHHVY99sxtsmRNub7TPInPniul2GFJwUginEN79Ky5BTmYrmyaWICEuAhAHyp3aTypAoCAK2AYrkm6VLRRRSIWBrEjNZmsTQhay2DQGwPCtmKMGhLdYhNLilxRQkWJqsuON0TEscaOXEpK1l0gnGcYSPqr6VZigajOqbLGu5Z+KjsulrPKXGwopz1xmo1XCZ4nRg2up+G1LKapZM8XDVQugmxfNUwI5IW0hztFgHP2QT/hVk8TGmbXpwrHIhS1gZJA2AKj+gHzqTae0zDtssyY8Vht3l5ApDYScHqNhXVqW0MXWMhmUw08lKucBxAVg+YzUGHDeqgdEDq5XVXjraitjny2a22nqqB0cpy76ghx2XEZDgWST4J739K3SbsZmUzVuBSQW1gnBSRnP1yfnVx2fScGFNTJaiR0OoBCVJaAIzsd8VlO0jbJcsvyYUd1eckrRnPv51XSYFdlg7W6sz0lhfNnLNLeN9VU0u42R8Ni0Rgx2aAlazgAk+A8+h8a1onP29n4hK1JjyVqY50nbISDj5gmral6Vt8haVrhRiUjlT/CTgDyG21dA0zCFs+D+Ga7DJUUcgxk+lJ/g3Oc573XuEyMfha0Maw2vxN1UEK5WRgyHbu0p5RRyoxg488A/4UQ0tTZ8eExyp7R5DXZgglIKgCPkKtNjSNtYbcS1CjJ5wQohsEkHwJNbrVpWDEmtSGocdC2jlBS0kEHz6UjMCecgc/RpSydIIGlzmNNyOaqviNcjF1jOad7qDyqaz0KeUDb8jUh4a6zUubbbFDjt5df76yQdjuo+fQVOb3p2JclhUuMy9jp2iArFLpbSlttNw+MiwY7TwBSFobAIz13qa3CnMqTMx1rnXz2UV+NU0tEKeWO7gNNdL2sCpskbVlisE9KzFXqyZQBS0tFCRFLRRQhFFFFCFiaSiihCKWiihCWkxRRQhIRWhxkKO9FFCEJaA6CsXGQrqKKKEJEsgeFIWAfCiihdApewT5UKYGOlFFJZFysfhk+VZpYA8KKKEErFbAPhWbTQQNhRRSpLrekVlRRQkSiloooQiiiihCKKKKEL/2Q==";
  function labelSizeClass() {
    return "lbl-" + labelSizeOf(settings().labelSize).key;
  }
  function wrapLabelHTML(html) {
    if (String(html).indexOf("bc-label") < 0) return html;
    if (String(html).indexOf("lbl-wrap") >= 0) return html;
    return '<div class="lbl-sheet ' + labelSizeClass() + '">' + html + "</div>";
  }
  function buildPrintDoc(html, title, opts) {
    opts = opts || {};
    var body = wrapLabelHTML(String(html || ""));
    /* v1.0.37: প্রিন্টে পণ্যের ছবি নয় — ভারী data URI জব আটকায় */
    body = body.replace(/<img[^>]*class="thumb-(?:xs|sm)"[^>]*>/g, "");
    var uri = logoDataUri();
    if (uri) body = body.split("img/logo.png").join(uri);
    var css = opts.labelSize ? labelCssFor(opts.labelSize, opts.labelMode) : PRINT_CSS;
    return "<!DOCTYPE html><html lang=\"bn\"><head><meta charset=\"utf-8\">" +
      "<meta name=\"viewport\" content=\"width=794\"><title>" + esc(title || t("appName")) +
      "</title><style>" + css + "</style></head><body>" + body + "</body></html>";
  }
  /* v1.0.37: লেবেল ছাড়া সব প্রিন্ট (বিল/চালান/রিপোর্ট) A4 মাপ স্পষ্টভাবে,
   * 300 dpi, সাদা-কালো ডিজাইনে monochrome — যেকোনো প্রিন্টারে (কেবল/
   * Bluetooth/Wi-Fi, মোবাইল থেকে) হালকা জব। কমলা ডিজাইনে রঙিন।
   * 300 dpi-তেও আটকালে PDF বানিয়ে ছাপা (ফলব্যাক আগের মতোই)। */
  function a4PrintOpts(opts) {
    opts = Object.assign({}, opts || {});
    if (!opts.labelSize && !opts.mediaWidthMils) {
      opts.mediaWidthMils = 8268; opts.mediaHeightMils = 11693; opts.mediaName = "A4";
      opts.margins = opts.margins || "default";
      opts.dpi = opts.dpi || 300;
      if (opts.monochrome === undefined) opts.monochrome = opts.design !== "orange";
    }
    return opts;
  }
  function billDesign() {
    var d = (settings().receipt || {}).design;
    return d === "orange" ? "orange" : "bw";
  }
  function printHTML(html, opts) {
    opts = a4PrintOpts(opts);
    var title = opts.title || t("appName");
    if (printRoute(N.isNative ? N.isNative() : false) === "native" && N.printHTML) {
      return N.printHTML(buildPrintDoc(html, title, opts), title, opts).then(function () { return { ok: true }; })
        .catch(function () {
          toast("প্রিন্ট হয়নি — PDF বানিয়ে দেওয়া হচ্ছে", true);
          if (opts.linesFn) return pdfDownload(title, opts.linesFn(), opts.filename);
          return printHTMLWeb(html, opts);
        });
    }
    return printHTMLWeb(html, opts);
  }
  function printHTMLWeb(html, opts) {
    opts = opts || {};
    var pa = $("#printArea");
    pa.innerHTML = wrapLabelHTML(html);
    /* ওয়েবে লেবেলের @page মাপ সাময়িক স্টাইলে বসে (প্রিন্ট শেষে সরিয়ে ফেলা হয়) */
    var st = document.getElementById("printPageStyle");
    if (st) st.remove();
    st = document.createElement("style");
    st.id = "printPageStyle";
    st.textContent = opts.labelSize ? labelCssFor(opts.labelSize, opts.labelMode) : PRINT_CSS;
    document.head.appendChild(st);
    document.body.classList.add("printing");
    setTimeout(function () {
      try { root.print(); } catch (e) {}
      setTimeout(function () {
        document.body.classList.remove("printing");
        var s2 = document.getElementById("printPageStyle");
        if (s2) s2.remove();
      }, 600);
    }, 60);
    return Promise.resolve({ ok: true });
  }
  /* লেবেল ছাপার পছন্দ (v1.0.8): মাপ + লেবেল প্রিন্টার/A4 + কপি সংখ্যা।
   * items: [{n, barcode, sp, priceText?}] — বারকোড ছাড়া আইটেম বাদ যায়। */
  function printLabels(items, opts) {
    opts = opts || {};
    var list = (items || []).filter(function (x) { return x && String(x.barcode || "").trim(); });
    if (!list.length) { toast("ছাপার মতো বারকোডওয়ালা পণ্য নেই", true); return Promise.resolve({ ok: false }); }
    if (!root.BC || !root.BC.labelSheetHTML) { toast("বারকোড তৈরি হয়নি", true); return Promise.resolve({ ok: false }); }
    /* v1.0.10: ছাপার আগে অবৈধ অটো বারকোড মেরামত (ক্রমিক রেখে নতুন
     * চেক অঙ্ক) — বার ছাড়া লেবেল কখনো নীরবে ছাপা হবে না। মেরামতের
     * পর পণ্যের তাজা কোড নেওয়া হয়; সেভ-না-করা কোডও (পণ্য এডিটের
     * ঘর থেকে) ছাপার জন্য ঠিক করে নেওয়া হয়। */
    /* v1.0.11: প্রস্তুতি (মেরামত) যেভাবেই ব্যর্থ হোক — সমলয় ছোঁড়া
     * (sync throw) সহ — লেবেল ডায়ালগ খুলবেই। আগে repairBarcodes()
     * সরাসরি ডাকা হতো; ভেতরের sync throw .catch-এ ধরা পড়ত না,
     * ক্লিক নীরবে মরে যেত। এখন Promise.resolve().then দিয়ে ডাকা
     * হয়, ব্যর্থতায় বার্তা দিয়ে অমেরামত কোডেই ডায়ালগ খোলে। */
    var prep = Promise.resolve().then(function () {
      return (can("stock", 2) && S.repairBarcodes) ? S.repairBarcodes() : null;
    }).catch(function (err) {
      toast("বারকোড মেরামত হয়নি — তবু লেবেল খুলছে: " + String(err && err.message || err), true);
      return null;
    });
    return prep.then(function (repRes) {
      try {
        var repairedCount = repRes && repRes.count ? repRes.count : 0;
        list = list.map(function (x) {
          var prod = null;
          if (x.id) prod = (D().k || []).find(function (p) { return p.id === x.id; });
          if (!prod && x.n) prod = (D().k || []).find(function (p) { return H.nk(p.n) === H.nk(x.n); });
          var code = prod ? (prod.barcode || "") : x.barcode;
          var fixed = H.repairAutoBarcode ? H.repairAutoBarcode(code) : null;
          /* v1.0.35: লেবেলে বারকোডের নিচে CH কোড — তাজা রেকর্ড থেকে */
          return Object.assign({}, x, { barcode: fixed || code, code: (prod && H.productCodeOf(prod)) || x.code || "" });
        }).filter(function (x) { return String(x.barcode || "").trim(); });
        if (!list.length) { toast("ছাপার মতো বারকোডওয়ালা পণ্য নেই", true); return { ok: false }; }
        var invalid = list.filter(function (x) { return !(root.BC && typeof root.BC.ean13Valid === "function" && root.BC.ean13Valid(x.barcode)); });
        return printLabelsDialog(list, opts, repairedCount, invalid);
      } catch (err) {
        toast("লেবেলের প্রস্তুতিতে সমস্যা — তবু খুলছে: " + String(err && err.message || err), true);
        return printLabelsDialog(list, opts, 0, []);
      }
    });
  }
  function printLabelsDialog(list, opts, repairedCount, invalid) {
    opts = opts || {};
    var st = settings();
    var size = labelSizeOf(opts.size || st.labelSize).key;
    var mode = (opts.mode || st.labelMode) === "a4" ? "a4" : "printer";
    var shop = "";
    try { shop = H.shopInfo(D()).name || ""; } catch (e) {}
    function infoHTML(copies) {
      var info = labelPageInfo(list.length * copies, size, mode);
      return "মোট <b>" + fmt(info.count) + "</b>টি লেবেল — " +
        (mode === "a4" ? "A4-তে <b>" + fmt(info.pages) + "</b> পেজ (কেটে লাগাতে হবে)" : "লেবেল প্রিন্টারে <b>" + fmt(info.pages) + "</b> পেজ (প্রতি পেজে ১টা)");
    }
    return new Promise(function (resolve) {
      openModal("<h3>🏷 লেবেল ছাপুন</h3>" +
        '<p class="small muted">' + fmt(list.length) + "টি পণ্যের লেবেল ছাপা হবে।</p>" +
        (repairedCount ? '<p class="small ok">✔ ' + fmt(repairedCount) + "টি ভুল বারকোড ছাপার আগে ঠিক করা হয়েছে।</p>" : "") +
        (invalid.length ? '<p class="small warn-t">⚠ ' + fmt(invalid.length) + "টি পণ্যের বারকোড ঠিক নয় — ওই লেবেলগুলোতে বার আসবে না, সতর্ক লেখা থাকবে:</p>" +
          '<p class="small">' + invalid.slice(0, 10).map(function (x) { return esc(x.n || "") + " (" + esc(x.barcode) + ")"; }).join("<br>") + (invalid.length > 10 ? "<br>আরো " + fmt(invalid.length - 10) + "টি…" : "") + "</p>" : "") +
        '<label>লেবেলের মাপ<select id="lpSize">' +
        [["50x30", "50×30 mm"], ["40x30", "40×30 mm"], ["38x25", "38×25 mm"]].map(function (o) {
          return '<option value="' + o[0] + '"' + (size === o[0] ? " selected" : "") + ">" + o[1] + "</option>";
        }).join("") + "</select></label>" +
        '<label>কিসে ছাপবেন<select id="lpMode">' +
        '<option value="printer"' + (mode === "printer" ? " selected" : "") + ">লেবেল প্রিন্টার (প্রতি পেজে ১টা লেবেল)</option>" +
        '<option value="a4"' + (mode === "a4" ? " selected" : "") + ">A4 কাগজে (সারি সাজানো, কেটে লাগানো)</option>" +
        "</select></label>" +
        '<label>প্রতিটা পণ্যের কপি<input id="lpCopies" type="number" min="1" max="50" value="1"></label>' +
        '<p class="small" id="lpInfo">' + infoHTML(1) + "</p>" +
        '<div id="lpPreview" style="border:1px solid var(--border);border-radius:8px;padding:8px;overflow:auto;max-height:220px;background:#fff"></div>' +
        '<div class="acts"><button class="btn" id="lpGo" type="button">🖨 ছাপুন</button>' +
        '<button class="btn ghost" id="lpCancel" type="button">' + t("cancel") + "</button></div>",
        function (m) {
          function copies() { var c = Math.floor(numVal(m, "#lpCopies")); return c >= 1 && c <= 50 ? c : 1; }
          function drawPreview() {
            /* v1.0.11: পূর্বরূপের ভুলে ডায়ালগ মরবে না। */
            try {
              size = labelSizeOf(val(m, "#lpSize")).key;
              mode = val(m, "#lpMode") === "a4" ? "a4" : "printer";
              $("#lpInfo", m).innerHTML = infoHTML(copies());
              var s = labelSizeOf(size);
              $("#lpPreview", m).innerHTML = root.BC.labelHTML(list[0], { esc: esc, shopName: shop, priceText: list[0].priceText, size: s.key }) +
                '<p class="small muted" style="text-align:center">পূর্বরূপ: প্রথম লেবেল (' + s.w + "×" + s.h + "mm)</p>";
            } catch (e) { try { $("#lpPreview", m).innerHTML = '<p class="small warn-t">পূর্বরূপ দেখানো যায়নি — ছাপা চলবে।</p>'; } catch (e2) {} }
          }
          drawPreview();
          $("#lpSize", m).onchange = drawPreview;
          $("#lpMode", m).onchange = drawPreview;
          $("#lpCopies", m).addEventListener("input", drawPreview);
          $("#lpCancel", m).onclick = function () { closeModal(); resolve({ ok: false }); };
          $("#lpGo", m).onclick = function () {
            try {
              var c = copies(), expanded = [];
              list.forEach(function (p) { for (var i = 0; i < c; i++) expanded.push(p); });
              var html = root.BC.labelSheetHTML(expanded, { esc: esc, shopName: shop, size: size, mode: mode });
              var popts = labelPrintOpts(size, mode);
              popts.title = "বারকোড লেবেল";
              closeModal();
              var save = (S.updateSettings) ? S.updateSettings({ labelSize: size, labelMode: mode }).catch(function () {}) : Promise.resolve();
              save.then(function () { return printHTML(html, popts); }).then(function (r) { resolve(r); })
                .catch(function (err) { toast("ছাপায় সমস্যা: " + String(err && err.message || err), true); resolve({ ok: false }); });
            } catch (err) { toast("ছাপায় সমস্যা: " + String(err && err.message || err), true); }
          };
        });
    });
  }
  function reportActions(title, linesFn, htmlFn, filename, xlsxFn) {
    return '<div class="acts noprint">' +
      '<button class="btn sm" data-act="pdf" type="button">⬇ ' + t("pdf") + "</button>" +
      '<button class="btn sm ghost" data-act="print" type="button">🖨 ' + t("print") + "</button>" +
      (xlsxFn ? '<button class="btn sm ghost" data-act="xlsx" type="button">⬇ Excel</button>' : "") +
      (feat("pdfShare") ? '<button class="btn sm accent" data-act="share" type="button">↗ ' + t("share") + "</button>" : "") + "</div>";
  }
  function bindReportActions(el, title, linesFn, htmlFn, filename, xlsxFn) {
    $all("[data-act]", el).forEach(function (b) {
      b.onclick = function () {
        var a = b.getAttribute("data-act");
        if (a === "pdf") pdfDownload(title, linesFn(), filename);
        else if (a === "share") pdfShare(title, linesFn(), filename, title);
        else if (a === "print") printHTML(htmlFn(), { title: title, linesFn: linesFn, filename: filename });
        else if (a === "xlsx" && xlsxFn) { var x = xlsxFn(); xlsxDownload(x.filename || "report.xlsx", x.sheets); }
      };
    });
  }

  /* ================= ইনভয়েস তালিকা (ক্রয়/বিক্রয়) ================= */
  function invoiceListRows(kind, list, q) {
    q = (q || "").trim();
    /* v1.0.16 (#1): সীমাবদ্ধ সদস্যের তালিকা/মোট/এক্সপোর্টে শুধু নিজের শাখা */
    var rows = list.filter(function (o) { return S.canBranch(H.branchOf(o)); })
      .slice().sort(function (a, b) { return String(b.d).localeCompare(String(a.d)) || String(b.no).localeCompare(String(a.no)); });
    if (q) {
      var bills = H.searchBills(D(), q, { kind: kind, branchScope: S.allowedBranchIds() });
      var ids = {};
      bills.forEach(function (b) { ids[b.id] = 1; });
      rows = rows.filter(function (o) { return ids[o.id]; });
    }
    return rows;
  }
  function invoiceListTotals(kind, rows) {
    var tot = 0, due = 0;
    rows.forEach(function (o) {
      tot += kind === "s" ? H.st(o) + H.dlv(o) : H.st(o) + H.tc(o);
      due += Math.abs(H.dueOfInvoice(D(), kind, o));
    });
    return { count: rows.length, total: tot, due: due, paid: tot - due };
  }
  function invoiceListTotalsHTML(kind, rows) {
    var tt = invoiceListTotals(kind, rows);
    return '<div class="totals-bar"><span>মোট ' + fmt(tt.count) + 'টি ইনভয়েজ</span><span>মোট: <b>' + money(tt.total) + '</b></span><span>পরিশোধিত: <b>' + money(tt.paid) + '</b></span><span>বকেয়া: <b>' + money(tt.due) + "</b></span></div>";
  }
  function invoiceListPaper(kind, rows) {
    var tt = invoiceListTotals(kind, rows);
    var title = kind === "s" ? "বিক্রয় ইনভয়েজের তালিকা" : "ক্রয় ইনভয়েজের তালিকা";
    var head = [{ t: "নম্বর" }, { t: t("date") }, { t: kind === "s" ? "ক্রেতা" : "সরবরাহকারী" }];
    if (kind === "s") head.push({ t: "ডেলিভারি" });
    head.push({ t: t("total"), num: true }, { t: t("due"), num: true });
    return paperWrap(title, "", tableHTML(head,
      rows.map(function (o) {
        var tot = kind === "s" ? H.st(o) + H.dlv(o) : H.st(o) + H.tc(o);
        return "<tr><td>" + esc(o.no) + "</td><td>" + esc(o.d) + "</td><td>" + esc(o.who || "—") + "</td>" +
          (kind === "s" ? "<td>" + esc(H.deliveryTextOf(D(), o)) + "</td>" : "") +
          '<td class="num">' + money(tot) + '</td><td class="num">' + money(Math.abs(H.dueOfInvoice(D(), kind, o))) + "</td></tr>";
      }),
      '<tr class="total"><td colspan="' + (kind === "s" ? 4 : 3) + '">মোট (' + fmt(tt.count) + 'টি)</td><td class="num">' + money(tt.total) + '</td><td class="num">' + money(tt.due) + "</td></tr>"));
  }
  function invoiceListLines(kind, rows) {
    var tt = invoiceListTotals(kind, rows);
    var cols = kind === "s"
      ? [{ t: "নম্বর", w: 0.15 }, { t: "তারিখ", w: 0.13 }, { t: "ক্রেতা", w: 0.24 }, { t: "ডেলিভারি", w: 0.18 }, { t: "মোট", w: 0.15, align: "right" }, { t: "বকেয়া", w: 0.15, align: "right" }]
      : [{ t: "নম্বর", w: 0.18 }, { t: "তারিখ", w: 0.16 }, { t: "সরবরাহকারী", w: 0.3 }, { t: "মোট", w: 0.18, align: "right" }, { t: "বকেয়া", w: 0.18, align: "right" }];
    var lines = [{ cols: cols, bold: true }];
    rows.forEach(function (o) {
      var tot = kind === "s" ? H.st(o) + H.dlv(o) : H.st(o) + H.tc(o);
      var c = kind === "s"
        ? [{ t: o.no, w: 0.15 }, { t: o.d, w: 0.13 }, { t: o.who || "—", w: 0.24 }, { t: H.deliveryTextOf(D(), o), w: 0.18 }, { t: money(tot), w: 0.15, align: "right" }, { t: money(Math.abs(H.dueOfInvoice(D(), kind, o))), w: 0.15, align: "right" }]
        : [{ t: o.no, w: 0.18 }, { t: o.d, w: 0.16 }, { t: o.who || "—", w: 0.3 }, { t: money(tot), w: 0.18, align: "right" }, { t: money(Math.abs(H.dueOfInvoice(D(), kind, o))), w: 0.18, align: "right" }];
      lines.push({ cols: c });
    });
    lines.push({ sep: true });
    lines.push({ l: "মোট (" + fmt(tt.count) + "টি) — পরিশোধিত " + money(tt.paid), r: money(tt.total), bold: true });
    lines.push({ l: "মোট বকেয়া", r: money(tt.due), bold: true });
    return lines;
  }
  function invoiceListXlsx(kind, rows) {
    var tt = invoiceListTotals(kind, rows);
    var head = [{ v: "নম্বর", bold: true }, { v: "তারিখ", bold: true }, { v: kind === "s" ? "ক্রেতা" : "সরবরাহকারী", bold: true }, { v: "মোবাইল", bold: true }];
    if (kind === "s") head.push({ v: "ডেলিভারির ধরন", bold: true }, { v: "কুরিয়ারে আটকে", bold: true });
    head.push({ v: "মোট", bold: true }, { v: "পরিশোধিত", bold: true }, { v: "বকেয়া", bold: true });
    var out = [[{ v: kind === "s" ? "বিক্রয় ইনভয়েজের তালিকা" : "ক্রয় ইনভয়েজের তালিকা", bold: true }], [], head];
    rows.forEach(function (o) {
      var tot = kind === "s" ? H.st(o) + H.dlv(o) : H.st(o) + H.tc(o);
      var due = Math.abs(H.dueOfInvoice(D(), kind, o));
      var row = [o.no, o.d, o.who || "", o.ph || ""];
      if (kind === "s") row.push(H.deliveryTextOf(D(), o), H.deliveryBillState(D(), o).outstanding);
      row.push(tot, tot - due, due);
      out.push(row);
    });
    var totRow = [{ v: "মোট (" + tt.count + "টি)", bold: true }, "", "", ""];
    if (kind === "s") totRow.push("", { v: rows.reduce(function (a, o) { return a + H.deliveryBillState(D(), o).outstanding; }, 0), bold: true });
    totRow.push({ v: tt.total, bold: true }, { v: tt.paid, bold: true }, { v: tt.due, bold: true });
    out.push(totRow);
    return { filename: kind === "s" ? "sales-list.xlsx" : "purchase-list.xlsx", sheets: [{ name: kind === "s" ? "বিক্রয়" : "ক্রয়", rows: out, widths: kind === "s" ? [16, 14, 26, 16, 22, 14, 14, 14, 14] : [16, 14, 26, 16, 14, 14, 14] }] };
  }
  /* বড় তালিকা ধাপে ধাপে (v1.0.7, অডিট ঙ): প্রথম ৫০, তারপর "আরো দেখুন";
   * মোটের হিসাব সবসময় সব সারির উপর (invoiceListTotalsHTML আলাদা)। */
  var INV_PAGE = 50;
  var invShown = { p: INV_PAGE, s: INV_PAGE };
  var invLastQ = { p: null, s: null };
  function invoiceListHTML(kind, list, q) {
    q = q || "";
    if (invLastQ[kind] !== q) { invLastQ[kind] = q; invShown[kind] = INV_PAGE; }
    var rows = invoiceListRows(kind, list, q);
    if (!rows.length) return '<p class="empty">' + t("noData") + "</p>";
    var canCost = flag("cost") || isOwner();
    var shown = rows.slice(0, invShown[kind] || INV_PAGE);
    /* v1.0.16 (#7): পেছনের তারিখের চিহ্ন — প্রথম ক্রয়ের ম্যাপ একবারই হিসাব */
    var fpMap = {};
    if (kind === "s") {
      (D().p || []).forEach(function (pp) {
        (pp.items || []).forEach(function (x) {
          var kk = H.nk(x.i);
          if (!fpMap[kk] || String(pp.d) < fpMap[kk]) fpMap[kk] = String(pp.d || "");
        });
      });
    }
    function backdated(o) {
      return kind === "s" && (o.items || []).some(function (x) { var fp = fpMap[H.nk(x.i)]; return fp && String(o.d) < fp; });
    }
    return shown.map(function (o) {
      var due = H.dueOfInvoice(D(), kind, o);
      var tot = kind === "s" ? H.st(o) + H.dlv(o) : H.st(o) + H.tc(o);
      var profit = kind === "s" && canCost ? H.invoiceProfit(D(), o) : null;
      var dst = kind === "s" ? H.deliveryBillState(D(), o) : null;
      var badge = Math.abs(due) > 0.004
        ? (dst && dst.account && dst.outstanding > 0.004
          ? '<span class="badge warn">🚚 আটকে ' + money(dst.outstanding) + "</span>"
          : '<span class="badge warn">' + t("due") + " " + money(Math.abs(due)) + "</span>")
        : '<span class="badge ok">পরিশোধিত</span>';
      return '<div class="list-item" data-inv="' + o.id + '"><div class="grow">' +
        '<div class="t1">' + esc(o.no) + " — " + esc(o.who || "—") + "</div>" +
        '<div class="t2">' + esc(o.d) + (o.ph ? " • " + esc(o.ph) : "") + " • মোট " + money(tot) +
        (kind === "s" ? " • 🚚 " + esc(H.deliveryTextOf(D(), o)) : "") +
        (profit != null ? ' • <span class="' + (profit >= 0 ? "ok" : "bad") + '">লাভ ' + money(profit) + "</span>" : "") +
        (backdated(o) ? ' <span class="badge warn">পেছনের তারিখ</span>' : "") + "</div></div>" +
        badge +
        "</div>";
    }).join("") + (rows.length > shown.length
      ? '<button type="button" class="btn ghost block" data-inv-more="' + kind + '">আরো দেখুন (' + fmt(rows.length - shown.length) + "টি বাকি)</button>"
      : "");
  }
  function invoiceDetail(kind, id) {
    var o = (kind === "s" ? D().s : D().p).find(function (x) { return x.id === id; });
    if (!o) { toast("ইনভয়েজ পাওয়া যায়নি", true); return; }
    /* v1.0.16 (#1): অন্য শাখার বিল খোলা যাবে না */
    if (!S.canBranch(H.branchOf(o))) { toast("এই বিল অন্য শাখার — এই শাখায় কাজের অনুমতি নেই।", true); return; }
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
      (kind === "s" ? kv("ডেলিভারির ধরন", esc(H.deliveryTextOf(D(), o))) +
        (rd.payment && rd.payment.stuck > 0.004 ? kv("কুরিয়ারের কাছে আটকে আছে", money(rd.payment.stuck), "warn-t") : "") +
        (rd.payment && rd.payment.courierSettled > 0.004 ? kv("কুরিয়ার থেকে পেয়েছি", money(rd.payment.courierSettled), "ok") : "") : "") +
      (rd.internal ? kv("লাভ/ক্ষতি", money(rd.internal.profit), rd.internal.profit >= 0 ? "ok" : "bad") : "") +
      (kind === "p" ? purchaseExtraHTML(o) : "") +
      '<div class="acts">' +
      '<button class="btn sm" id="ivView" type="button">🧾 ' + t("invoice") + "</button>" +
      (kind === "s" ? '<button class="btn sm ghost" id="ivChallan" type="button">🚚 চালান প্রিন্ট</button>' : "") +
      (kind === "s" && canSettleDelivery() && H.deliveryBillState(D(), o).outstanding > 0.004 ? '<button class="btn sm accent" id="ivSettle" type="button">🚚 টাকা পেলাম</button>' : "") +
      (canW && Math.abs(due) > 0.004 ? '<button class="btn sm accent" id="ivPay" type="button">' + (kind === "s" ? t("receiveMoney") : t("payMoney")) + "</button>" : "") +
      (can("ret", 2) ? '<button class="btn sm ghost" id="ivRet" type="button">↩ ' + t("returnBtn") + "</button>" : "") +
      (canE ? '<button class="btn sm ghost" id="ivEdit" type="button">✎ ' + t("edit") + "</button>" : "") +
      (canD ? '<button class="btn sm danger" id="ivDel" type="button">🗑 ' + t("del") + "</button>" : "") +
      "</div>";
    openModal(html, function (m) {
      $("#ivView", m).onclick = function () { closeModal(); go("invoice", { kind: kind, id: id }); };
      var ivch = $("#ivChallan", m); if (ivch) ivch.onclick = function () { closeModal(); go("billChallan", { id: id }); };
      var stl = $("#ivSettle", m); if (stl) stl.onclick = function () { closeModal(); deliverySettleDialog(o); };
      var p = $("#ivPay", m); if (p) p.onclick = function () { closeModal(); paymentDialog(kind, o); };
      var r = $("#ivRet", m); if (r) r.onclick = function () { closeModal(); returnDialog(kind, o); };
      var e = $("#ivEdit", m); if (e) e.onclick = function () { closeModal(); go(kind === "s" ? "saleForm" : "purchaseForm", { editId: id }); };
      bindPurchaseExtra(m, o);
      var d = $("#ivDel", m); if (d) d.onclick = function () {
        confirmDlg(o.no + " মুছবেন? এর লেনদেন ও রিটার্নও মুছে যাবে।").then(function (ok) {
          if (!ok) return;
          S.del(kind, id).then(function (res) { if (showResult(res, "মুছে ফেলা হয়েছে")) { closeModal(); rerender(); } });
        });
      };
    });
  }
  function paymentDialog(kind, o) {
    if (!S.canBranch(H.branchOf(o))) { toast("এই বিল অন্য শাখার — এই শাখায় কাজের অনুমতি নেই।", true); return; }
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
        function doPay(extra) {
          var input = { d: val(m, "#payD"), amount: numVal(m, "#payA"), medium: val(m, "#payM") };
          Object.assign(input, extra || {});
          S.addPayment(kind, o.id, input)
            .then(function (res) {
              if (res && res.needsConfirm && res.confirmCode === "overpay") { overpayDlg(res, input); return; }
              if (showResult(res, res && res.advance ? "সেভ হয়েছে — অতিরিক্ত " + money(res.advance) + " অগ্রিম হিসেবে রাখা হয়েছে" : undefined)) { closeModal(); rerender(); scheduleReminders(); }
            });
        }
        /* v1.0.16 (#5): বকেয়ার বেশি টাকায় স্পষ্ট পছন্দ — নীরবে কাটা নয় */
        function overpayDlg(res, input) {
          openModal("<h3>⚠ বকেয়ার চেয়ে বেশি টাকা</h3>" +
            kv("বকেয়া", money(res.due)) + kv("লিখেছেন", money(res.entered)) + kv("অতিরিক্ত", money(res.excess), "warn-t") +
            '<p class="small muted">অতিরিক্ত টাকা কিভাবে রাখবেন বাছুন। বাতিল করলে কোনো টাকাই সেভ হবে না।</p>' +
            '<div class="acts"><button class="btn" id="ovCap" type="button">বকেয়া পর্যন্ত নিন (' + money(res.due) + ')</button>' +
            '<button class="btn accent" id="ovAdv" type="button">অতিরিক্ত অগ্রিম হিসেবে রাখুন</button>' +
            '<button class="btn ghost" id="ovCancel" type="button">' + t("cancel") + "</button></div>",
            function (m2) {
              $("#ovCancel", m2).onclick = closeModal;
              $("#ovCap", m2).onclick = function () { closeModal(); doPay({ confirmOverpay: true, keepAdvance: false }); };
              $("#ovAdv", m2).onclick = function () { closeModal(); doPay({ confirmOverpay: true, keepAdvance: true }); };
            });
        }
        $("#payGo", m).onclick = function () {
          var amt = numVal(m, "#payA");
          if (amt > Math.abs(due) + 0.004) {
            overpayDlg({ due: Math.abs(due), entered: amt, excess: H.round2(amt - Math.abs(due)) }, null);
            return;
          }
          doPay({});
        };
      });
  }
  /* v1.0.10: ডেলিভারি হিসাব — কুরিয়ার/ডেলিভারি ম্যান থেকে টাকা প্রাপ্তি।
   * প্রাপ্তি বিলের প্রাপ্তি হিসেবে বসে: ক্রেতার বকেয়া মেলে, ক্যাশ বাড়ে। */
  function canViewDelivery() { return can("ledger", 1) || can("report", 1) || can("money", 1) || can("sale", 1); }
  function canSettleDelivery() { return can("money", 2) || can("ledger", 2) || can("sale", 2); }
  function deliverySettleDialog(sale) {
    var dst = H.deliveryBillState(D(), sale);
    if (!dst.account) { toast("এই বিল কুরিয়ার হিসাবের আওতায় নেই", true); return; }
    if (dst.outstanding <= 0.004) { toast("এই বিলে আটকে থাকা টাকা নেই", true); return; }
    openModal("<h3>🚚 টাকা পেলাম — " + esc(sale.no) + "</h3>" +
      /* v1.0.26: প্রাপ্তির শাখা বিলের শাখাই (বিল সরলে প্রাপ্তিও সরে) */
      (H.hasBranches(D()) ? kv(t("branch"), esc(H.branchName(D(), H.branchOf(sale)))) : "") +
      kv("কুরিয়ার/ডেলিভারি ম্যান", esc(dst.account.label)) +
      kv("ক্রেতা", esc(sale.who || "—")) +
      kv("বিলের মোট", money(dst.total)) +
      (dst.courierSettled > 0.004 ? kv("আগে পেয়েছি", money(dst.courierSettled)) : "") +
      kv("আটকে আছে", money(dst.outstanding), "warn-t") +
      '<label>' + t("date") + '<input type="date" id="dsD" value="' + today() + '"></label>' +
      '<label>কত টাকা পেলেন (৳)<input type="number" id="dsA" min="0" step="any" value="' + dst.outstanding + '"></label>' +
      '<label>কোথায় পেলেন<select id="dsM">' + mediumOptions("নগদ") + "</select></label>" +
      '<label>বিবরণ (ঐচ্ছিক)<input id="dsNote" placeholder="যেমন: কুরিয়ার অফিস থেকে"></label>' +
      '<div class="acts"><button class="btn ghost" id="dsCancel" type="button">' + t("cancel") + '</button><button class="btn accent" id="dsGo" type="button">টাকা পেলাম ✔</button></div>',
      function (m) {
        $("#dsCancel", m).onclick = closeModal;
        $("#dsGo", m).onclick = function () {
          var amt = numVal(m, "#dsA");
          if (!(amt > 0)) { toast("টাকার অঙ্ক দিন", true); return; }
          if (amt > dst.outstanding + 0.004) { toast("আটকে থাকা টাকার (" + money(dst.outstanding) + ") বেশি নেওয়া যাবে না", true); return; }
          S.addDeliverySettlement({ saleId: sale.id, d: val(m, "#dsD") || today(), amount: amt, medium: val(m, "#dsM"), note: val(m, "#dsNote") })
            .then(function (res) {
              if (showResult(res, "টাকা পাওয়া গেছে ✔ বিলের বকেয়া মিলেছে")) { closeModal(); rerender(); scheduleReminders(); }
            });
        };
      });
  }
  function deliveryLumpDialog(account) {
    openModal("<h3>🚚 একসাথে টাকা পেলাম — " + esc(account.label) + "</h3>" +
      kv("আটকে থাকা বিল", fmt(account.pendingCount) + "টি") +
      kv("মোট আটকে আছে", money(account.pendingAmount), "warn-t") +
      '<p class="small muted">টাকা পুরনো বিল থেকে আগে মেলানো হবে (বিল ধরে ধরে হিসাব থাকবে)।</p>' +
      '<label>' + t("date") + '<input type="date" id="dlD" value="' + today() + '"></label>' +
      '<label>কত টাকা পেলেন (৳)<input type="number" id="dlA" min="0" step="any" value="' + account.pendingAmount + '"></label>' +
      '<label>কোথায় পেলেন<select id="dlM">' + mediumOptions("নগদ") + "</select></label>" +
      '<label>বিবরণ (ঐচ্ছিক)<input id="dlNote"></label>' +
      '<div class="acts"><button class="btn ghost" id="dlCancel" type="button">' + t("cancel") + '</button><button class="btn accent" id="dlGo" type="button">টাকা পেলাম ✔</button></div>',
      function (m) {
        $("#dlCancel", m).onclick = closeModal;
        $("#dlGo", m).onclick = function () {
          var amt = numVal(m, "#dlA");
          if (!(amt > 0)) { toast("টাকার অঙ্ক দিন", true); return; }
          if (amt > account.pendingAmount + 0.004) { toast("আটকে থাকা মোটের (" + money(account.pendingAmount) + ") বেশি নেওয়া যাবে না", true); return; }
          S.addDeliveryLumpSettlement({ accountKey: account.key, d: val(m, "#dlD") || today(), amount: amt, medium: val(m, "#dlM"), note: val(m, "#dlNote") })
            .then(function (res) {
              if (showResult(res, "টাকা পাওয়া গেছে ✔ " + fmt((res.allocations || []).length) + "টি বিলে মেলানো হয়েছে")) { closeModal(); rerender(); scheduleReminders(); }
            });
        };
      });
  }
  function returnDialog(kind, o, editRet) {
    if (!S.canBranch(H.branchOf(o))) { toast("এই বিল অন্য শাখার — এই শাখায় কাজের অনুমতি নেই।", true); return; }
    var rows = H.returnRows(D(), kind, o, editRet || null);
    if (!rows.length) { toast("ফেরত দেওয়ার মতো পণ্য নেই", true); return; }
    var cashInfo = editRet ? null : H.returnCash(D(), kind, o, 0);
    openModal("<h3>" + (editRet ? "রিটার্ন এডিট" : t("returnBtn")) + " — " + esc(o.no) + "</h3>" +
      /* v1.0.26: রিটার্নের শাখা বিলের শাখাই (আলাদা বাছাই নেই — বিলের
       * শাখা বদলালে রিটার্নও সঙ্গে সরে) */
      (H.hasBranches(D()) ? kv(t("branch"), esc(H.branchName(D(), H.branchOf(o)))) : "") +
      '<label>' + t("date") + '<input type="date" id="retD" value="' + (editRet ? editRet.d : today()) + '"></label>' +
      rows.map(function (r, i) {
        var cur = editRet ? ((editRet.items.find(function (x) { return x.i === r.i; }) || {}).q || 0) : 0;
        /* v1.0.32: বিলের শাখায় বর্তমান স্টকও লাইনে দেখা যায় */
        return '<div class="item-row">' + lineHeadHTML(i, "লাইন মোট: " + money(H.round2(Math.min(r.mx, Math.max(0, num(cur))) * r.u))) + '<b>' + esc(r.i) + '</b><div class="small muted">সর্বোচ্চ ' + fmt(r.mx) + " • একক মূল্য " + money(r.u) + (H.hasBranches(D()) ?  " • " + esc(branchIn(H.branchOf(o))) + " স্টক: " + fmt(H.stockOf(D(), r.i, H.branchOf(o))) : " • স্টক: " + fmt(H.stockOf(D(), r.i, H.branchOf(o)))) + "</div>" +
          '<label>ফেরত পরিমাণ<input type="number" min="0" step="any" max="' + r.mx + '" data-ret-q="' + i + '" value="' + cur + '"></label><div class="small bad" data-ret-warn="' + i + '"></div></div>';
      }).join("") +
      '<label>কারণ / বিবরণ<input id="retNote" value="' + esc(editRet ? (editRet.note || "") : "") + '"></label>' +
      (editRet ? '<div class="alert info">এডিটে নগদ ফেরতের লেনদেন বদলাবে না।</div>' :
        '<label>নগদে ফেরত (৳)<input type="number" id="retCash" min="0" step="any" value="0"></label>' +
        '<label>' + t("medium") + '<select id="retM">' + mediumOptions("নগদ") + "</select></label>" +
        '<div class="sumbox" id="retSum"></div>') +
      '<div class="acts"><button class="btn ghost" id="retCancel" type="button">' + t("cancel") + '</button><button class="btn accent" id="retGo" type="button">' + t("save") + "</button></div>",
      function (m) {
        function refresh() {
          var V = 0;
          $all("[data-ret-q]", m).forEach(function (inp) {
            var r = rows[num(inp.getAttribute("data-ret-q"))];
            var lv2 = Math.min(r.mx, Math.max(0, num(inp.value))) * r.u;
            V += lv2;
            var lt = inp.closest(".item-row") && inp.closest(".item-row").querySelector("[data-linetotal]");
            if (lt) lt.textContent = "লাইন মোট: " + money(H.round2(lv2));
            var rw = inp.closest(".item-row") && inp.closest(".item-row").querySelector("[data-ret-warn]");
            if (rw) rw.textContent = num(inp.value) > r.mx ? "⚠ সর্বোচ্চ " + fmt(r.mx) + " ফেরত দেওয়া যাবে — পরিমাণ কমান" : "";
          });
          if (editRet) return;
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
  /* v1.0.33: সাজেশনের ছোট থাম্বনেইল — পুরো ছবি (গড়ে ~৮৩KB data-URL)
   * প্রতি অক্ষরে HTML-এ বসত (~১MB)। এখন প্রতি পণ্যে একবার ৯৬px-এ
   * ছোট করে ক্যাশে থাকে; তৈরি না হওয়া পর্যন্ত 📦 জায়গা-ধারক।
   * ছবি বদলালে (দৈর্ঘ্য/শুরু বদলালে) নতুন থাম্বনেইল তৈরি হয়। */
  var sgThumbCache = {};
  function sgThumbFor(pr) {
    if (!pr || !pr.image) return { src: "", pendingId: "" };
    var img = String(pr.image);
    if (img.indexOf("ph:") === 0 && S.resolvePhotoVal) img = String(S.resolvePhotoVal(img) || "");
    if (!img || img.indexOf("ph:") === 0) return { src: "", pendingId: "" };
    if (img.indexOf("data:") !== 0) return { src: img, pendingId: "" };
    if (img.length <= 24000) return { src: img, pendingId: "" };
    var key = String(pr.id || pr.n || "") + "|" + img.length + "|" + img.slice(0, 64);
    var hit = sgThumbCache[key];
    if (hit) return hit.src ? { src: hit.src, pendingId: "" } : { src: "", pendingId: key };
    var entry = { src: "", pending: true };
    sgThumbCache[key] = entry;
    var down = (N && N.downscaleImage) || (root.Native && root.Native.downscaleImage);
    if (down) {
      try {
        down(img, 96, 0.7).then(function (small) {
          entry.src = small || ""; entry.pending = false;
          /* খোলা তালিকায় জায়গা-ধারক থাকলে সরাসরি বদলে দেওয়া হয়
           * (পুরো তালিকা আবার বানানো/স্ক্রল নষ্ট নয়) */
          if (entry.src) {
            $all("[data-sg-thumb]").forEach(function (ph) {
              if (ph.getAttribute("data-sg-thumb") !== key) return;
              var im = document.createElement("img");
              im.className = "sg-img"; im.alt = ""; im.src = entry.src;
              if (ph.parentNode) ph.parentNode.replaceChild(im, ph);
            });
          }
        }).catch(function () { entry.pending = false; });
      } catch (e) { entry.pending = false; }
    } else entry.pending = false;
    return { src: "", pendingId: key };
  }
  /* v1.0.33 (পথ ক — সাজেশন স্মুথ):
   * 1) বাছলে তালিকা বন্ধ থাকে — pick-এর ছাড়া input ইভেন্ট আবার খোলে
   *    না (suppress), ফোকাস পরিমাণের ঘরে যায় (থাকলে)।
   * 2) বাছাই আঙুল তোলার সময় (pointerup + নড়াচড়া যাচাই) — তালিকা
   *    টেনে স্ক্রল করা যায়, ছোঁয়ালেই বাছা হয় না।
   * 3) একই ফলে আবার বানানো হয় না; বানালেও স্ক্রল অবস্থান থাকে;
   *    লেখায় হালকা debounce (50ms)।
   * 4) থাম্বনেইল ক্যাশ (উপরে) + খোঁজ/calc ক্যাশ (engine, ডাটা-ভার্সন)। */

  /* ===== v1.0.33: পাসওয়ার্ড/PIN ঘরে দেখার চোখ (মালিকের চাওয়া) =====
   * সব type=password ঘরে নিজে থেকে চোখ বসে (লগইন, সেটআপ, পাসওয়ার্ড
   * বদল, PIN বসানো, কর্মীর পাসওয়ার্ড, API key) — MutationObserver
   * দিয়ে, তাই কোনো পর্দা বাদ পড়ে না। ডিফল্ট লুকানো; চোখে চাপ দিলে
   * দেখা/লুকানো বদলায়। বোতাম type=button — সাবমিটে বাধা নেই;
   * autocomplete অপরিবর্তিত — অটোফিল আগের মতোই। PIN-প্যাডের
   * গেটে ঘর নেই (বিন্দু-প্যাড), সেখানে চোখের দরকার পড়ে না। */
  function bindPasswordEyes(scope) {
    var rootEl = scope && scope.querySelectorAll ? scope : document;
    var inputs = [];
    if (rootEl.nodeType === 1 && rootEl.matches && rootEl.matches('input[type="password"]')) inputs.push(rootEl);
    rootEl.querySelectorAll('input[type="password"]').forEach(function (i) { inputs.push(i); });
    inputs.forEach(function (inp) {
      if (inp.getAttribute("data-pw-eye") === "1" || !inp.parentNode) return;
      inp.setAttribute("data-pw-eye", "1");
      var wrap = document.createElement("span");
      wrap.className = "pw-wrap";
      inp.parentNode.insertBefore(wrap, inp);
      wrap.appendChild(inp);
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pw-eye";
      btn.textContent = "\u{1F441}";
      btn.setAttribute("aria-label", "পাসওয়ার্ড দেখান");
      btn.setAttribute("aria-pressed", "false");
      btn.title = "পাসওয়ার্ড দেখান/লুকান";
      btn.addEventListener("pointerdown", function (e) { e.preventDefault(); });
      btn.addEventListener("click", function (e) {
        e.preventDefault(); e.stopPropagation();
        var show = inp.type === "password";
        inp.type = show ? "text" : "password";
        btn.classList.toggle("on", show);
        btn.setAttribute("aria-pressed", show ? "true" : "false");
        btn.setAttribute("aria-label", show ? "পাসওয়ার্ড লুকান" : "পাসওয়ার্ড দেখান");
        try { inp.focus({ preventScroll: true }); } catch (err) { inp.focus(); }
      });
      wrap.appendChild(btn);
    });
  }
  var pwEyeObserver = null;
  function startPasswordEyes() {
    bindPasswordEyes(document);
    if (pwEyeObserver || typeof MutationObserver === "undefined" || !document.body) return;
    pwEyeObserver = new MutationObserver(function (muts) {
      muts.forEach(function (m) {
        m.addedNodes.forEach(function (n) { if (n.nodeType === 1) bindPasswordEyes(n); });
      });
    });
    pwEyeObserver.observe(document.body, { childList: true, subtree: true });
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
    var items = [], hi = -1, lastSig = null, suppressOpen = false;
    var debounceTimer = null, press = null, lastPickAt = 0;
    function isOpen() { return box.className.indexOf("hide") < 0; }
    function hide() {
      box.className = "prod-suggest hide"; hi = -1; press = null;
      if (debounceTimer) { clearTimeout(debounceTimer); debounceTimer = null; }
    }
    function focusNextField() {
      var target = null;
      if (opts.focusNext) {
        target = typeof opts.focusNext === "function" ? opts.focusNext() :
          typeof opts.focusNext === "string" ? document.querySelector(opts.focusNext) : opts.focusNext;
      } else if (opts.focusQty !== false && input.closest) {
        var row = input.closest(".item-row");
        if (row) target = row.querySelector('[data-f="q"]') || row.querySelector("[data-sca]");
      }
      if (target && target.focus) {
        try { target.focus(); if (target.select) target.select(); } catch (e) {}
        return true;
      }
      return false;
    }
    function pick(it) {
      if (!it) return;
      lastPickAt = Date.now();
      input.value = it.value != null ? it.value : it.label;
      hide();
      /* নিজের ছাড়া input ইভেন্টে তালিকা আবার খুলবে না; অন্য
       * হ্যান্ডলার (লাইন-হিসাব ইত্যাদি) আগের মতোই পায় */
      suppressOpen = true;
      try { input.dispatchEvent(new Event("input", { bubbles: true })); input.dispatchEvent(new Event("change", { bubbles: true })); } catch (e) {}
      suppressOpen = false;
      hide();
      if (opts.onPick) opts.onPick(it);
      hide();
      focusNextField();
    }
    function signature(list, q) {
      if (!list.length) return "empty|" + (q ? "q" : "");
      return list.map(function (it) {
        return [it.label, it.code || "", it.meta || "", it.badge || "",
          it.img ? "i" + it.img.length : (it.imgPendingId ? "p" + it.imgPendingId : "")].join("~");
      }).join("|");
    }
    function open() {
      if (suppressOpen) return;
      var q = input.value || "";
      items = (opts.getItems ? opts.getItems(q) : []).slice(0, opts.limit || 8);
      var sig = signature(items, q);
      if (sig === lastSig && box.innerHTML) {
        /* একই ফল — আবার বানানো নয় (স্ক্রল/হাইলাইট অক্ষত) */
        box.className = "prod-suggest";
        return;
      }
      lastSig = sig;
      hi = items.length ? 0 : -1;
      var scrollTop = box.scrollTop || 0;
      if (!items.length) {
        box.innerHTML = '<div class="sg-empty">' + (q ? "কিছু পাওয়া যায়নি" : "কোনো সাজেশন নেই") + "</div>";
      } else {
        box.innerHTML = items.map(function (it, i) {
          return '<button type="button" tabindex="-1" data-sg="' + i + '" class="' + (i === hi ? "on" : "") + '">' +
            (it.imgSlot ? (it.img ? '<img class="sg-img" src="' + esc(it.img) + '" alt="">' :
              '<span class="sg-img thumb-ph"' + (it.imgPendingId ? ' data-sg-thumb="' + esc(it.imgPendingId) + '"' : "") + '>📦</span>') : "") +
            (it.code ? '<span class="sg-code">' + esc(it.code) + "</span>" : "") +
            '<span class="sg-lb">' + esc(it.label) + "</span>" +
            (it.meta ? '<span class="sg-meta">' + esc(it.meta) + "</span>" : "") +
            (it.badge ? it.badge : "") + "</button>";
        }).join("");
      }
      box.className = "prod-suggest";
      if (scrollTop) box.scrollTop = scrollTop;
    }
    function paintHi() {
      $all("[data-sg]", box).forEach(function (b, i) { b.className = i === hi ? "on" : ""; });
      var cur = box.querySelectorAll("[data-sg]")[hi];
      if (cur && cur.scrollIntoView) { try { cur.scrollIntoView({ block: "nearest" }); } catch (e) {} }
    }
    input.addEventListener("focus", function () { if (!suppressOpen) open(); });
    input.addEventListener("input", function () {
      if (suppressOpen) return;
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(function () { debounceTimer = null; open(); }, 50);
    });
    input.addEventListener("keydown", function (e) {
      if (!isOpen()) return;
      if (e.key === "ArrowDown") { e.preventDefault(); hi = Math.min(items.length - 1, hi + 1); paintHi(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); hi = Math.max(0, hi - 1); paintHi(); }
      else if (e.key === "Enter" && hi >= 0 && items[hi]) { e.preventDefault(); pick(items[hi]); }
      else if (e.key === "Escape") hide();
    });
    /* ট্যাপ শেষে বাছাই: ছোঁয়া (pointerdown) শুধু অবস্থান মনে রাখে;
     * টেনে সরালে (স্ক্রল) বাছাই বাতিল। */
    box.addEventListener("pointerdown", function (e) {
      var b = e.target && e.target.closest ? e.target.closest("[data-sg]") : null;
      press = b ? { x: e.clientX || 0, y: e.clientY || 0, idx: num(b.getAttribute("data-sg")), moved: false, id: e.pointerId } : null;
    });
    box.addEventListener("pointermove", function (e) {
      if (!press) return;
      if (Math.abs((e.clientX || 0) - press.x) > 10 || Math.abs((e.clientY || 0) - press.y) > 10) press.moved = true;
    });
    box.addEventListener("pointercancel", function () { press = null; });
    box.addEventListener("pointerup", function (e) {
      if (!press) return;
      var p = press; press = null;
      if (p.moved) return;
      var b = e.target && e.target.closest ? e.target.closest("[data-sg]") : null;
      if (!b || num(b.getAttribute("data-sg")) !== p.idx) return;
      e.preventDefault();
      pick(items[p.idx]);
    });
    /* কীবোর্ড/সহায়ক ক্লিক (pointer ছাড়া): pointerup-এর পরের click
     * দ্বিগুণ বাছাই করবে না */
    box.addEventListener("click", function (e) {
      if (Date.now() - lastPickAt < 500) return;
      var b = e.target && e.target.closest ? e.target.closest("[data-sg]") : null;
      if (b) pick(items[num(b.getAttribute("data-sg"))]);
    });
    input.addEventListener("blur", function () {
      setTimeout(function () {
        if (press) return; /* তালিকায় আঙুল আছে — ছাড়লে বাছাই হবে */
        if (document.activeElement && wrap.contains(document.activeElement)) return;
        hide();
      }, 150);
    });
    if (!suggestDocBound) {
      suggestDocBound = true;
      document.addEventListener("pointerdown", function (e) {
        $all(".prod-wrap").forEach(function (w) { if (!w.contains(e.target)) { var bx = w.querySelector(".prod-suggest"); if (bx) bx.className = "prod-suggest hide"; } });
      }, true);
    }
  }
  /* পণ্যের সাজেশন: কোড (CH0007) + পুরো নাম + স্টক; ক্রয়ে গড় ক্রয়
   * দাম, বিক্রয়ে বিক্রয় দাম। খোঁজা engine-এর searchProducts দিয়ে —
   * নাম/শব্দ/বারকোড/কোড সবই মেলে; ক্যাশ ডাটা-ভার্সন ধরে। */
  function bindProductSuggest(input, opts) {
    opts = opts || {};
    var kind = opts.kind || "";
    bindSuggest(input, {
      limit: 12,
      focusNext: opts.focusNext, focusQty: opts.focusQty,
      getItems: function (q) {
        var bc = q ? H.findProductByBarcode(D(), String(q).trim()) : null;
        /* সাজেশনের স্টক ফর্মে বাছা শাখার (branchIdFn) */
        var sgBranch = opts.branchIdFn ? opts.branchIdFn() : writeBranch();
        var ver = S.dataVersion ? S.dataVersion() : null;
        /* v1.0.33: অন্য লাইনে বসানো পণ্য সাজেশনে আর নয় (শাখায়
         * পাঠানো/স্টক গণনা — মালিকের চাওয়া)। বিক্রয়/ক্রয় বিলে
         * একই পণ্য দুই লাইনে ইচ্ছা করে হতে পারে (দাম/ব্যাচ আলাদা),
         * সেখানে বাদ দেওয়া হয় না। */
        var exclude = {};
        if (opts.excludeNamesFn) {
          (opts.excludeNamesFn(input) || []).forEach(function (n) { if (n) exclude[H.nk(n)] = 1; });
        }
        /* v1.0.36: ট্রান্সফারে উৎস শাখায় স্টক-আউট পণ্য সাজেশনে নয়
         * (মালিকের চাওয়া)। বারকোড/CH কোডে মিললে দেখাবে সতর্কতাসহ,
         * বাছলে বসবে না — স্টক ঋণাত্মক হবে না। */
        var found = H.searchProducts(D(), q || "", { branchId: sgBranch, limit: opts.hideStockOut ? 60 : 12 + Object.keys(exclude).length, cacheKey: ver })
          .filter(function (x) { return !exclude[H.nk(x.n)] && (!opts.hideStockOut || x.left > 0); }).slice(0, 12);
        if (bc && exclude[H.nk(bc.n)]) bc = null;
        if (bc && !found.some(function (x) { return H.nk(x.n) === H.nk(bc.n); })) {
          var e0 = H.calcEntry(H.calc(D(), { branchId: sgBranch, cacheKey: ver }), bc.n);
          found.unshift({ n: bc.n, product: bc, code: H.productCodeOf(bc), left: e0 ? e0.left : 0, avg: e0 ? e0.avg : 0, sp: num(bc.sp), unit: bc.unit || "", purchased: !!(e0 && e0.bq > 0) });
        }
        return found.map(function (x) {
          var pr = x.product;
          var meta = "স্টক: " + fmt(x.left) + (x.unit ? " " + x.unit : "");
          if (kind === "p") meta += x.avg > 0 ? " • গড় ক্রয়: " + money(x.avg) : " • এখনো ক্রয় হয়নি";
          else if (kind === "s") { var bp = H.sellPriceFor(D(), x.n, sgBranch); meta += bp > 0 ? " • বিক্রয় দাম: " + money(bp) : ""; }
          var th = feat("productImage") ? sgThumbFor(pr) : { src: "", pendingId: "" };
          return { label: x.n, code: x.code || (pr ? H.productCodeOf(pr) : ""), meta: meta, badge: stockBadgeHTML(x.left, pr ? pr.min : 0), value: x.n, n: x.n, product: pr, left: x.left, img: th.src, imgPendingId: th.pendingId, imgSlot: feat("productImage") };
        });
      },
      onPick: function (it) {
        if (opts.hideStockOut && it && !(it.left > 0)) {
          input.value = "";
          toast("⚠ এই শাখায় স্টক নেই: " + it.n + " — পাঠানো যাবে না", true);
          return;
        }
        if (opts.onPick) opts.onPick(it);
      }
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
  /* v1.0.12: লাইনের নিচের তথ্য — স্টক সবসময়; ক্রয়ে গড় ক্রয় দামও
   * (বিক্রয় দাম ক্রয়ে কখনো নয়)। */
  function itemMetaText(kind, name, branch) {
    var ver = S.dataVersion ? S.dataVersion() : null;
    var left = H.stockOf(D(), name, branch, ver);
    var pr = H.prod(D(), name);
    var txt = (pr && H.productCodeOf(pr) ? H.productCodeOf(pr) + " • " : "") +
      "স্টক: " + fmt(left) + (pr && pr.unit ? " " + pr.unit : "");
    if (kind === "p") {
      var e = H.calcEntry(H.calc(D(), { branchId: branch, cacheKey: ver }), name);
      txt += e && e.avg > 0 ? " • গড় ক্রয় দাম: " + money(e.avg) : " • গড় ক্রয় দাম: এখনো ক্রয় হয়নি";
    }
    if (pr && pr.altUnit) txt += " • বিকল্প একক: " + pr.altUnit + " (১ " + (pr.unit || "") + " = " + fmt(pr.conversion) + " " + pr.altUnit + ")";
    return txt;
  }
  function itemRowHTML(kind, it, idx, branch) {
    it = it || { i: "", q: "", u: "", d: 0 };
    /* v1.0.32: লাইনের স্টক ফর্মে বাছা শাখার */
    var rowBranch = branch || defaultBranch();
    var stock = it.i ? H.stockOf(D(), it.i, rowBranch) : null;
    var isP = kind === "p";
    return '<div class="item-row" data-item="' + idx + '">' +
      lineHeadHTML(idx, "লাইন মোট: " + money(H.lv(H.makeLineItem(it.i || "", num(it.q), num(it.u), num(it.dv != null ? it.dv : (it.d || 0)), it.du === "%")))) +
      '<div class="row"><span data-thumb="1">' + (it.i ? prodThumbHTML(it.i, "thumb-sm") : "") + '</span><label style="flex:2 1 180px">পণ্য<input data-f="i" value="' + esc(it.i) + '" placeholder="পণ্যের নাম" autocomplete="off"></label>' +
      (feat("barcode") ? '<button type="button" class="btn ghost sm rm" data-scan="1" title="' + t("barcode") + '">▦</button>' : "") +
      '<button type="button" class="btn ghost sm rm" data-voice="1" title="ভয়েসে বলুন (পণ্য ও পরিমাণ)">🎙</button>' +
      '<button type="button" class="btn ghost sm rm" data-rm="1">✕</button></div>' +
      '<div class="small" data-voicenote="1"></div>' +
      '<div class="row"><label>' + t("qty") + '<input data-f="q" type="number" min="0" step="any" value="' + esc(it.q) + '"></label>' +
      '<label>' + t("unitPrice") + '<input data-f="u" type="number" min="0" step="any" value="' + esc(it.u) + '"></label>' +
      '<label>' + t("discount") + '<input data-f="dv" type="number" min="0" step="any" value="' + esc(it.dv != null ? it.dv : (it.d || "")) + '"></label>' +
      '<label>ধরন<select data-f="du"><option value="৳"' + (it.du === "%" ? "" : " selected") + ">৳</option><option value=\"%\"" + (it.du === "%" ? " selected" : "") + ">%</option></select></label>" +
      (isP ? '<label>পেয়েছি (কম পেলে)<input data-f="rq" type="number" min="0" step="any" value="' + esc(it.rq != null ? it.rq : "") + '" placeholder="পরিমাণের সমান"></label>' : "") + "</div>" +
      (isP && feat("expiry") ? '<div class="row"><label>মেয়াদ শেষের তারিখ *<input data-f="exp" type="date" value="' + esc(it.exp || "") + '"></label>' +
        '<label>ব্যাচ নম্বর (ঐচ্ছিক)<input data-f="bt" value="' + esc(it.bt || "") + '" placeholder="যেমন: B-12"></label></div>' : "") +
      '<div class="small" data-meta="1">' + (stock != null ? esc(itemMetaText(kind, it.i, rowBranch)) : "") + '</div><div class="small bad" data-warn="1"></div></div>';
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
      return H.makeLineItem(H.nm(g("i")), num(g("q")), num(g("u")), num(g("dv")), g("du") === "%", { exp: g("exp"), bt: g("bt"), rq: g("rq") === "" ? null : num(g("rq")) });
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
    /* v1.0.16 (#1): অন্য শাখার বিল এডিট ফর্মেও খুলবে না */
    if (st.editing && !S.canBranch(H.branchOf(cur))) return '<div class="alert bad">এই বিল অন্য শাখার — এই শাখায় কাজের অনুমতি নেই।</div>';
    var branchSel = H.hasBranches(D()) && feat("branches")
      /* v1.0.13 সারানো: আগাম-ভরা (ওয়েব অর্ডার/কোটেশন) শাখা ফর্মে বসে */
      ? '<label>' + t("branch") + '<select id="' + prefix + 'Branch">' + branchOptions(st.editing ? H.branchOf(cur) : (cur.branchId || defaultBranch()), false) + "</select></label>" : "";
    return (st.editing ? '<div class="alert info">এডিট হচ্ছে: <b>' + esc(st.editing.no) + "</b></div>" : "") +
      '<div class="row"><label>' + t("date") + '<input type="date" id="' + prefix + 'D" value="' + esc(cur.d || today()) + '"></label>' + branchSel + "</div>" +
      partyPickerHTML(prefix, kind, cur) +
      "<h3>" + t("productsHead") + '</h3><div id="' + prefix + 'Items">' +
      st.items.map(function (it, i) { return itemRowHTML(kind, it, i, st.editing ? H.branchOf(cur) : (cur.branchId || defaultBranch())); }).join("") + "</div>" +
      '<button type="button" class="btn ghost sm" id="' + prefix + 'AddItem">' + t("addProduct") + "</button>" +
      "<h3>" + (isS ? t("saleCosts") : t("purchaseCosts")) + '</h3><div id="' + prefix + 'Costs">' +
      st.costs.map(function (c, i) { return costRowHTML(c, i); }).join("") + "</div>" +
      '<button type="button" class="btn ghost sm" id="' + prefix + 'AddCost">' + t("addCost") + "</button>" +
      '<div class="row"><label>' + t("discount") + '<input type="number" id="' + prefix + 'Dv" min="0" step="any" value="' + esc(cur.dc != null ? cur.dc : "") + '"></label>' +
      '<label>' + t("discountType") + '<select id="' + prefix + 'Du"><option value="৳">' + t("taka") + '</option><option value="%">' + t("percent") + "</option></select></label></div>" +
      (isS && feat("deliveryCharge") ? '<label>' + t("deliveryCharge") + '<input type="number" id="sDlv" min="0" step="any" value="' + esc(cur.dlv || "") + '"></label>' : "") +
      (isS ? deliveryFieldHTML(cur) : "") +
      '<label>' + t("dueDate") + '<input type="date" id="' + prefix + 'Due" value="' + esc(cur.dueDate || "") + '"></label>' +
      (!isS ? '<label id="pClaimWrap">ঘাটতির দাবি-নোট (কম পেলে নিজে থেকে বসে — বদলানো যায়)<input id="pClaimNote" value="' + esc(cur.claimNote || "") + '" placeholder="যেমন: ঘাটতি: Me-O Tuna 450gm ১টি (বিল ৫, পেয়েছি ৪) — দাবি বাকি"></label>' : "") +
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
  /* v1.0.10: বিক্রয় ফর্মে ডেলিভারির ধরন (বাধ্যতামূলক)। অপশন সেটিংস
   * থেকে; ডেলিভারি ম্যান বাছলে নামের ঘর আসে; মুছে ফেলা অপশনের পুরনো
   * ইনভয়েজে স্ন্যাপশট লেবেল অপশন হিসেবে থেকে যায়। */
  function deliveryFieldHTML(cur) {
    cur = cur || {};
    var opts = H.deliveryOptionsOf(D());
    var selId = cur.deliveryMethod ? String(cur.deliveryMethod) : "";
    var snap = cur.deliveryMethodLabel ? String(cur.deliveryMethodLabel) : "";
    var hasSel = opts.some(function (o) { return o.id === selId; });
    var selOpt = opts.find(function (o) { return o.id === selId; });
    var needsName = selOpt ? selOpt.needsName : (!hasSel && snap ? !!(cur.deliveryNeedsName || cur.deliveryMan) : false);
    var options = '<option value="">— ডেলিভারির ধরন বাছুন —</option>' +
      (!hasSel && snap ? '<option value="__snapshot" selected data-cod="' + (cur.deliveryCod ? "1" : "") + '">' + esc(snap) + "</option>" : "") +
      opts.map(function (o) {
        return '<option value="' + esc(o.id) + '" data-needs-name="' + (o.needsName ? "1" : "") + '" data-cod="' + (o.cod ? "1" : "") + '"' + (o.id === selId ? " selected" : "") + ">" + esc(o.label) + "</option>";
      }).join("");
    return '<div class="row"><label>ডেলিভারির ধরন *<select id="sDelivery">' + options + "</select></label>" +
      '<label id="sDeliveryManWrap"' + (needsName ? "" : ' style="display:none"') + '>ডেলিভারি ম্যানের নাম<input id="sDeliveryMan" value="' + esc(cur.deliveryMan || "") + '" placeholder="নাম লিখুন"></label>' +
      (isOwner() ? '<label>&nbsp;<button type="button" class="btn ghost sm" id="sDeliveryAdd">＋ নতুন ধরন</button></label>' : "") + "</div>" +
      '<p class="small muted" id="sDeliveryHint"></p>';
  }
  function bindDeliveryField(el, st, onChange) {
    var sel = $("#sDelivery", el); if (!sel) return;
    var wrap = $("#sDeliveryManWrap", el);
    function syncMan() {
      var opt = sel.options[sel.selectedIndex];
      var needs = opt && (opt.getAttribute("data-needs-name") === "1" ||
        (opt.value === "__snapshot" && st.cur && (st.cur.deliveryNeedsName || st.cur.deliveryMan)));
      if (wrap) wrap.style.display = needs ? "" : "none";
      var hint = $("#sDeliveryHint", el);
      if (hint) {
        if (!opt || !opt.value) hint.textContent = "ডেলিভারি কিভাবে হয়েছে বাছুন — না বাছলে সেভ হবে না।";
        else if (opt.getAttribute("data-cod") === "1") hint.textContent = "বাকি টাকা ক্রেতার বকেয়াতেই থাকবে; কুরিয়ার/ডেলিভারি ম্যানের হিসাবেও আটকে থাকা হিসেবে দেখা যাবে। টাকা পেলে ডেলিভারি হিসাব থেকে বিল ধরে মেলাবেন।";
        else hint.textContent = "দোকান থেকে সরাসরি বিক্রি — বাকি থাকলে ক্রেতার বকেয়া হিসেবেই থাকবে।";
      }
      if (onChange) onChange();
    }
    sel.addEventListener("change", syncMan); syncMan();
    var add = $("#sDeliveryAdd", el);
    if (add) add.onclick = function () {
      openModal("<h3>নতুন ডেলিভারির ধরন</h3>" +
        '<label>ধরনের নাম<input id="ndLabel" placeholder="যেমন: পাঠাও কুরিয়ার"></label>' +
        '<div class="switch-row"><div class="grow">নাম লিখতে হবে (ডেলিভারি ম্যানের মতো)</div><label class="switch"><input type="checkbox" id="ndNeedsName"><span class="tr"></span></label></div>' +
        '<div class="switch-row"><div class="grow">COD টাকা কুরিয়ারের কাছে আটকে থাকবে</div><label class="switch"><input type="checkbox" id="ndCod" checked><span class="tr"></span></label></div>' +
        '<div class="acts"><button class="btn" id="ndSave" type="button">যোগ করুন</button><button class="btn ghost" id="ndCancel" type="button">বাতিল</button></div>',
        function (m) {
          $("#ndCancel", m).onclick = closeModal;
          $("#ndSave", m).onclick = function () {
            var label = val(m, "#ndLabel").trim();
            if (!label) { toast("ধরনের নাম দিন", true); return; }
            var opts = H.deliveryOptionsOf(D());
            opts.push({ id: "", label: label, needsName: $("#ndNeedsName", m).checked, cod: $("#ndCod", m).checked });
            S.saveDeliveryOptions(opts).then(function (res) {
              if (!res.ok) { toast((res.errors || []).map(function (x) { return x.msg; }).join(" "), true); return; }
              closeModal();
              var newOpt = res.options[res.options.length - 1];
              var o = document.createElement("option");
              o.value = newOpt.id; o.textContent = newOpt.label;
              if (newOpt.needsName) o.setAttribute("data-needs-name", "1");
              if (newOpt.cod) o.setAttribute("data-cod", "1");
              sel.appendChild(o); sel.value = newOpt.id; syncMan();
              toast("ডেলিভারির ধরন যোগ হয়েছে ✔");
            }).catch(function (e) { toast(String(e && e.message || e), true); });
          };
        });
    };
  }
  function bindInvoiceForm(el, kind, st, onDone) {
    var isS = kind === "s", prefix = st.prefix;
    if (st.editing && !S.canBranch(H.branchOf(st.cur))) return;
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
      /* v1.0.16 (#6): ১০০%-এর বেশি ছাড়ে সারাংশেই সতর্কতা */
      if (val(el, "#" + prefix + "Du") === "%" && numVal(el, "#" + prefix + "Dv") > 100) {
        html += '<div class="line"><span class="warn-t">⚠ ছাড় ১০০%-এর বেশি দেওয়া যাবে না — শতাংশ ঠিক করুন</span></div>';
      }
      /* v1.0.7: দাম ০ হলে সারাংশে সতর্ক লাইন (কেনা দাম জানা না থাকলেও) */
      var zwarns = H.zeroPriceWarnings(D(), d, kind);
      if (zwarns.length) html += zwarns.map(function (w) { return '<div class="line"><span class="warn-t">⚠ ' + esc(w.msg) + "</span></div>"; }).join("");
      if (!st.editing) {
        var paid = numVal(el, "#" + prefix + "Paid");
        var payable = isS ? tot.salePayable : tot.purchasePayable;
        var remLabel = "বাকি থাকবে";
        if (isS) {
          var dsel = $("#sDelivery", el);
          var dopt = dsel && dsel.options[dsel.selectedIndex];
          if (dopt && dopt.getAttribute("data-cod") === "1") remLabel = "কুরিয়ারের কাছে আটকে থাকবে (ক্রেতার বকেয়া)";
        }
        html += '<div class="line"><span>' + remLabel + '</span><b>' + money(Math.max(0, payable - paid)) + "</b></div>";
      } else if (isS) {
        var curDue = H.dueOfInvoice(D(), "s", st.editing);
        var dst = H.deliveryBillState(D(), st.editing);
        html += '<div class="line"><span>বর্তমান বকেয়া</span><b>' + money(Math.abs(curDue)) + "</b></div>" +
          (dst.account && dst.outstanding > 0.004 ? '<div class="line"><span>কুরিয়ারের কাছে আটকে আছে (' + esc(dst.account.label) + ')</span><b>' + money(dst.outstanding) + "</b></div>" : "");
      }
      $("#" + prefix + "Sum", el).innerHTML = html;
      /* v1.0.27 (G): ঘাটতি থাকলে দাবি-নোট নিজে থেকে বসে (খালি থাকলে) */
      if (!isS) {
        var cnInp = $("#pClaimNote", el);
        if (cnInp && !cnInp.value) {
          var autoN = H.shortageClaimNote({ items: d.items });
          if (autoN) cnInp.value = autoN;
        }
      }
      $all("[data-item]", el).forEach(function (row, rowIdx) {
        var ser = row.querySelector("[data-serial]");
        if (ser) ser.textContent = fmt(rowIdx + 1) + ".";
        var ltEl = row.querySelector("[data-linetotal]");
        if (ltEl) {
          var gv = function (f) { var n2 = row.querySelector('[data-f="' + f + '"]'); return n2 ? n2.value : ""; };
          ltEl.textContent = "লাইন মোট: " + money(H.lv(H.makeLineItem(gv("i"), num(gv("q")), num(gv("u")), num(gv("dv")), gv("du") === "%")));
        }
        var nameInp = row.querySelector('[data-f="i"]');
        var meta = row.querySelector("[data-meta]"), warn = row.querySelector("[data-warn]");
        var name = H.canon(nameInp.value, H.prodNames(D()));
        var known = H.prodNames(D()).some(function (n) { return H.nk(n) === H.nk(nameInp.value); });
        var th = row.querySelector("[data-thumb]");
        if (th) th.innerHTML = name && known ? prodThumbHTML(name, "thumb-sm") : "";
        if (name && known) {
          /* v1.0.12: স্টক ফর্মে বাছা শাখার হিসেবে; ক্রয়ে গড় ক্রয় দামসহ */
          var fBranch = val(el, "#" + prefix + "Branch") || defaultBranch();
          var left = H.stockOf(D(), name, fBranch, S.dataVersion ? S.dataVersion() : null);
          meta.textContent = itemMetaText(kind, name, fBranch);
          var q = num(row.querySelector('[data-f="q"]').value);
          warn.textContent = isS && q > left ? "⚠ স্টক কম: আছে " + fmt(left) : "";
          /* v1.0.27 (F): ক্রয়ে দাম বদলালে লাইনেই নোট (আটকায় না) */
          if (!isS) {
            var uNow = num(row.querySelector('[data-f="u"]').value);
            var lastR = uNow > 0 ? H.lastPurchaseRate(D(), name, { excludeId: st.editing ? st.editing.id : "" }) : null;
            if (lastR && Math.abs(uNow - lastR.rate) > 0.004) warn.textContent = "দাম বদলেছে: আগের বার " + money(lastR.rate) + ", এবার " + money(uNow);
            var rqInp = row.querySelector('[data-f="rq"]');
            if (rqInp && rqInp.value !== "" && num(rqInp.value) < q) warn.textContent = (warn.textContent ? warn.textContent + " • " : "") + "ঘাটতি: বিল " + fmt(q) + ", পেয়েছি " + fmt(num(rqInp.value)) + " — স্টকে পেয়েছিই ঢুকবে, টাকা পুরো বিলের";
          }
        } else { meta.textContent = ""; warn.textContent = ""; }
      });
    }
    if (isS) bindDeliveryField(el, st, refresh);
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
          var scanPrice = isS ? H.sellPriceFor(D(), p.n, formBranch()) : num(p.sp);
          if (!num(u.value) && scanPrice) u.value = scanPrice;
          var q = row.querySelector('[data-f="q"]');
          if (!num(q.value)) q.value = 1;
          refresh();
        });
      };
      /* v1.0.27 (N): ভয়েসে সারি ভরা — শোনা পাঠ্য সারিতেই দেখা যায়;
       * মিললে পণ্য+পরিমাণ বসে, না মিললে সারি চিহ্নিত হয়ে পণ্য-বাছাই খোলে।
       * সেভ কখনো নিজে থেকে হয় না। */
      var vc = row.querySelector("[data-voice]");
      if (vc) vc.onclick = function () {
        var note = row.querySelector("[data-voicenote]");
        var nameInpV = row.querySelector('[data-f="i"]'), qInpV = row.querySelector('[data-f="q"]'), uInpV = row.querySelector('[data-f="u"]');
        /* v1.0.29 (ক৬): শোনার সময় বাটনটাই "⏹ বন্ধ" — আবার চাপলেই থামে */
        if (row._voiceListening) { voiceStop(); return; }
        row._voiceListening = true;
        vc.textContent = "⏹ বন্ধ";
        if (note) note.textContent = "🎙 শুনছি… বলুন (যেমন: মি-ও টুনা পাঁচটা) — থামাতে ⏹ বন্ধ চাপুন";
        function voiceDone() { row._voiceListening = false; vc.textContent = "🎙"; vc.disabled = false; }
        /* v1.0.29 (খ২): শোনা লেখা বদলানোর ঘর + "আবার মেলান" — একই
         * পার্সার আবার চলে সারি ভরে; সেভ কখনো নিজে থেকে হয় না। */
        function showVoiceEdit(text, msg) {
          if (!note) return;
          note.innerHTML = '<div>' + esc(msg) + '</div>' +
            '<div class="row"><label style="flex:2 1 160px">শোনা লেখা (বদলানো যায়)<input data-voiceedit="1" value="' + esc(text) + '" autocomplete="off"></label>' +
            '<label>&nbsp;<button type="button" class="btn ghost sm" data-voicerematch="1">আবার মেলান</button></label></div>';
          var rb = note.querySelector("[data-voicerematch]");
          if (rb) rb.onclick = function () {
            var ed = note.querySelector("[data-voiceedit]");
            var t2 = ed ? H.nm(ed.value) : "";
            if (!t2) { toast("শোনা লেখাটা খালি — কিছু লিখে আবার মেলান", true); return; }
            applyVoiceText(t2);
          };
        }
        function applyVoiceText(text) {
          var products = (D().k || []).map(function (p) { return { id: p.id || "", n: p.n, brand: p.brand || "" }; });
          var whoInp = el.querySelector("#" + prefix + "Who");
          var supKey = (!isS && root.BillScan && whoInp && whoInp.value) ? BillScan.supplierKeyOf(whoInp.value) : "";
          var parsed = root.Voice ? Voice.parseVoiceUtterance(text, products, { aliases: D().aliases || [], supplierKey: supKey }) : null;
          if (!parsed) { showVoiceEdit(text, "🎙 শুনেছি: «" + text + "» — হাতে বসান।"); return; }
          function openPicker() {
            if (nameInpV) { nameInpV.focus(); nameInpV.dispatchEvent(new Event("input", { bubbles: true })); }
          }
          if (parsed.status === "ok") {
            nameInpV.value = parsed.match.productName;
            qInpV.value = parsed.qty;
            nameInpV.dispatchEvent(new Event("change", { bubbles: true }));
            if (!isS && !num(uInpV.value)) {
              var lr = H.lastPurchaseRate(D(), parsed.match.productName, {});
              var prc = H.prod(D(), parsed.match.productName);
              if (lr && lr.rate > 0) uInpV.value = lr.rate;
              else if (prc && num(prc.cp) > 0) uInpV.value = prc.cp;
            }
            row.style.outline = "";
            showVoiceEdit(text, "🎙 শুনেছি: «" + text + "» — বসেছে: " + parsed.match.productName + " × " + fmt(parsed.qty) + " (ঠিক আছে কিনা দেখে নিন)");
          } else if (parsed.status === "uncertain") {
            row.style.outline = "2px solid #e8a13a";
            if (parsed.match && parsed.match.status === "matched") {
              nameInpV.value = parsed.match.productName;
              nameInpV.dispatchEvent(new Event("change", { bubbles: true }));
              showVoiceEdit(text, "🎙 শুনেছি: «" + text + "» — পণ্য মিলেছে (" + parsed.match.productName + "), পরিমাণটা হাতে বসান।");
              if (qInpV) qInpV.focus();
            } else {
              nameInpV.value = parsed.productPhrase || text;
              var sug = (parsed.match && parsed.match.suggestions || []).map(function (s) { return s.productName; }).join(", ");
              showVoiceEdit(text, "🎙 শুনেছি: «" + text + "» — নিশ্চিত মেলেনি" + (sug ? "; কাছাকাছি: " + sug : "") + " — পণ্য বেছে নিন।" + (parsed.qtyFound ? " পরিমাণ শুনেছি: " + fmt(parsed.qty) : ""));
              if (parsed.qtyFound) qInpV.value = parsed.qty;
              openPicker();
            }
          } else {
            row.style.outline = "2px solid #d9534f";
            nameInpV.value = parsed.productPhrase || text;
            if (parsed.qtyFound) qInpV.value = parsed.qty;
            showVoiceEdit(text, "🎙 শুনেছি: «" + text + "» — মেলেনি, হাতে ঠিক করুন।");
            openPicker();
          }
          refresh();
        }
        voiceListen(function (partial) { if (note) note.textContent = "🎙 শুনছি: " + partial + " — থামাতে ⏹ বন্ধ চাপুন"; }).then(function (r) {
          voiceDone();
          var text = (r && r.text) || "";
          if (!text) { if (note) note.textContent = "কিছু শোনা যায়নি — আবার বলুন, বা হাতে লিখুন।"; return; }
          applyVoiceText(text);
        }).catch(function (e) {
          voiceDone();
          if (note) note.textContent = voiceErrorText(e);
        });
      };
      var nameInp = row.querySelector('[data-f="i"]');
      if (nameInp) {
        bindProductSuggest(nameInp, { kind: kind, branchIdFn: formBranch });
        nameInp.addEventListener("change", function () {
          var pr = H.prod(D(), H.canon(nameInp.value, H.prodNames(D()))) || (D().k || []).find(function (x) { return H.nk(x.n) === H.nk(nameInp.value); });
          var u = row.querySelector('[data-f="u"]');
          /* v1.0.13: শাখার দাম থাকলে সেটাই বসে */
          var bp2 = pr ? H.sellPriceFor(D(), pr.n, formBranch()) : 0;
          if (pr && isS && !num(u.value) && bp2) u.value = bp2;
          var expInp = row.querySelector('[data-f="exp"]');
          if (expInp && pr && pr.expiryDate && !expInp.value) expInp.value = pr.expiryDate;
          var btInp = row.querySelector('[data-f="bt"]');
          if (btInp && pr && pr.batch && !btInp.value) btInp.value = pr.batch;
          refresh();
        });
      }
    }
    $all("[data-item]", el).forEach(bindRow);
    $all("[data-cost]", el).forEach(bindRow);
    $("#" + prefix + "AddItem", el).onclick = function () {
      var div = document.createElement("div");
      div.innerHTML = itemRowHTML(kind, {}, $all("[data-item]", el).length, formBranch());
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
    /* v1.0.13: ফর্মের শাখা; শাখা বদলালে আগের শাখার দামে থাকা লাইনগুলো নতুন শাখার দামে বদলায় */
    function formBranch() { var s2 = $("#" + prefix + "Branch", el); return s2 ? s2.value : (st.editing ? H.branchOf(st.cur) : (st.cur.branchId || defaultBranch())); }
    var brSel = $("#" + prefix + "Branch", el);
    var prevBranch = brSel ? brSel.value : formBranch();
    if (brSel) brSel.addEventListener("change", function () {
      if (isS) {
        $all("[data-item]", el).forEach(function (row) {
          var ni = row.querySelector('[data-f="i"]'), ui = row.querySelector('[data-f="u"]');
          if (!ni || !ui || !ni.value) return;
          var oldP = H.sellPriceFor(D(), ni.value, prevBranch), newP = H.sellPriceFor(D(), ni.value, brSel.value);
          if (newP > 0 && (num(ui.value) === oldP || !num(ui.value))) ui.value = newP;
        });
      }
      prevBranch = brSel.value;
      refresh();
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
        branchId: val(el, "#" + prefix + "Branch") || formBranch()
      };
      if (isS) input.dlv = d.dlv;
      if (!isS) input.claimNote = val(el, "#pClaimNote");
      /* v1.0.10: ডেলিভারির ধরন বাধ্যতামূলক — না বাছলে সেভ আটকায় */
      if (isS) {
        var dsel2 = $("#sDelivery", el);
        var dval = dsel2 ? dsel2.value : "";
        var msgEl = $("#" + prefix + "Msg", el);
        if (!dval) {
          msgEl.textContent = "ডেলিভারির ধরন বাছুন — বিক্রয় ইনভয়েজে ডেলিভারি কিভাবে হয়েছে তা দেওয়া বাধ্যতামূলক।";
          toast("ডেলিভারির ধরন বাছুন", true);
          if (dsel2) dsel2.focus();
          return;
        }
        if (dval === "__snapshot") {
          input.deliveryMethod = st.cur.deliveryMethod || "";
          input.deliveryMethodLabel = st.cur.deliveryMethodLabel || "";
          input.deliveryNeedsName = !!(st.cur.deliveryNeedsName || st.cur.deliveryMan);
          input.deliveryCod = !!st.cur.deliveryCod;
        } else {
          input.deliveryMethod = dval;
          var dopt2 = H.deliveryOptionById(D(), dval);
          input.deliveryMethodLabel = dopt2 ? dopt2.label : "";
          input.deliveryNeedsName = dopt2 ? dopt2.needsName : false;
          input.deliveryCod = dopt2 ? dopt2.cod : false;
        }
        input.deliveryMan = val(el, "#sDeliveryMan").trim();
        if (input.deliveryNeedsName && !input.deliveryMan) {
          msgEl.textContent = "ডেলিভারি ম্যানের নাম লিখুন।";
          toast("ডেলিভারি ম্যানের নাম লিখুন", true);
          var manInp = $("#sDeliveryMan", el); if (manInp) manInp.focus();
          return;
        }
      }
      /* v1.0.7 সুরক্ষা: ভবিষ্যৎ তারিখ ও দাম ০ হলে নিশ্চিতকরণ (নীরবে নয়) */
      var guards = Promise.resolve(true);
      if (input.d > today()) {
        guards = guards.then(function (ok) { return ok ? confirmDlg("তারিখ ভবিষ্যতের (" + input.d + ") — ঠিক আছে?") : false; });
      }
      var zw = H.zeroPriceWarnings(D(), d, kind);
      var bcw = isS && feat("belowCostWarn") ? H.belowCostWarnings(D(), d) : [];
      if (zw.length && !bcw.length) {
        guards = guards.then(function (ok) {
          return ok ? confirmDlg("দাম ০ টাকা — নিশ্চিত?\n" + zw.map(function (w) { return w.msg; }).join("\n")) : false;
        });
      }
      guards.then(function (ok) { if (ok) doSaveInvoice(input); });
    };
    function doSaveInvoice(input) {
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
        /* v1.0.16 (#6/#7): ফ্রি বিল / পেছনের তারিখে নিশ্চিতকরণ */
        if (res && res.needsConfirm) {
          var flagMap = { "discount-full": "confirmFullDiscount", "backdated-sale": "confirmBackdated" };
          confirmDlg(res.msg + "\nতবুও সেভ করবেন?").then(function (ok) {
            if (!ok) return;
            input[flagMap[res.confirmCode] || "confirmBackdated"] = true;
            doSaveInvoice(input);
          });
          return;
        }
        if (showResult(res)) {
          /* v1.0.27 (F): সেভের পর দাম বদলের সারাংশ */
          if (!isS) {
            var pa = H.priceChangeAlerts(D(), input.items || [], { excludeId: res.invoice ? res.invoice.id : "" });
            if (pa.length) setTimeout(function () { toast("দাম বদলেছে: " + pa.map(function (x) { return x.i + " (" + x.msg + ")"; }).join("; ")); }, 400);
          }
          scheduleReminders();
          if (onDone) onDone(res);
          else if (res.invoice) { go("invoice", { kind: kind, id: res.invoice.id }, true); }
          else back();
        } else {
          $("#" + prefix + "Msg", el).textContent = ((res.errors || []).map(function (x) { return x.msg; }).join(" "));
        }
      }).catch(function (e) { btn.disabled = false; toast(String(e && e.message || e), true); });
    }
    refresh();
  }

  /* ================= ক্রয়ের বাড়তি অংশ =================
   * ঘাটতিতে স্টক=পেয়েছি, প্রদেয়=বিল (engine-এর মডেল)। */
  /* v1.0.29 (গ৩/খ৮): বিলের ছবি যোগ/বদল/মোছা + দাবি-নোট বদল —
   * ইনভয়েজ পর্দা ও ক্রয়-বিবরণ মোডাল দুই জায়গাতেই একই নিয়ন্ত্রণ।
   * যার ক্রয় বদলের অনুমতি আছে শুধু সে-ই দেখবে/পারবে। */
  function purchaseExtraHTML(o, pfx) {
    pfx = pfx || "iv";
    var canEditP = can("purchase", 2);
    var html = "";
    var sh = H.purchaseShortages(o);
    if (sh.length) {
      html += '<div class="alert">⚠ ঘাটতি: ' + sh.map(function (x) {
        return esc(x.i) + " — বিল " + fmt(x.q) + ", পেয়েছি " + fmt(x.rq) + " (ঘাটতি " + fmt(x.short) + ", " + money(x.amount) + ")";
      }).join("; ") + "</div>" +
        kv("দাবি-নোট", esc(o.claimNote || H.shortageClaimNote(o))) +
        kv("দাবির অবস্থা", o.claimSettled ? "মিটেছে ✔" : "বাকি আছে", o.claimSettled ? "ok" : "warn-t") +
        (canEditP ? '<div class="acts"><button class="btn ghost sm" id="' + pfx + 'ClaimToggle" type="button">' + (o.claimSettled ? "আবার বাকি করুন" : "দাবি মিটেছে") + "</button>" +
          '<button class="btn ghost sm" id="' + pfx + 'ClaimEdit" type="button">✎ দাবি-নোট বদলান</button></div>' +
          '<div id="' + pfx + 'ClaimEditBox" style="display:none">' +
          '<label>দাবি-নোট<input id="' + pfx + 'ClaimNoteInp" value="' + esc(o.claimNote || "") + '"></label>' +
          '<p class="small muted">নোট খালি করে সেভ করলে ঘাটতির হিসাব থেকে তৈরি নোট আবার দেখাতে পারে। টাকার হিসাব বদলাবে না।</p>' +
          '<div class="acts"><button class="btn sm" id="' + pfx + 'ClaimSave" type="button">নোট সেভ করুন</button>' +
          '<button class="btn ghost sm" id="' + pfx + 'ClaimCancel" type="button">' + t("cancel") + "</button></div></div>" : "");
    } else if (canEditP && o.claimNote) {
      html += kv("দাবি-নোট", esc(o.claimNote)) +
        '<div class="acts"><button class="btn ghost sm" id="' + pfx + 'ClaimEdit" type="button">✎ দাবি-নোট বদলান</button></div>' +
        '<div id="' + pfx + 'ClaimEditBox" style="display:none">' +
        '<label>দাবি-নোট<input id="' + pfx + 'ClaimNoteInp" value="' + esc(o.claimNote || "") + '"></label>' +
        '<p class="small muted">নোট খালি করে সেভ করলে ঘাটতির হিসাব থেকে তৈরি নোট আবার দেখাতে পারে। টাকার হিসাব বদলাবে না।</p>' +
        '<div class="acts"><button class="btn sm" id="' + pfx + 'ClaimSave" type="button">নোট সেভ করুন</button>' +
        '<button class="btn ghost sm" id="' + pfx + 'ClaimCancel" type="button">' + t("cancel") + "</button></div></div>";
    }
    if (o.billPhoto && String(o.billPhoto).indexOf("data:") === 0) {
      html += '<div><div class="small muted">বিলের ছবি</div><img class="thumb" id="' + pfx + 'BillPhoto" style="width:120px;height:120px;cursor:pointer" src="' + esc(o.billPhoto) + '" alt="বিলের ছবি"></div>';
    } else if (o.billPhoto) {
      html += '<p class="small muted">বিলের ছবি এই ডিভাইসে এখনো আসেনি (সিঙ্ক হলে দেখা যাবে)।</p>';
    }
    if (canEditP) {
      html += '<div class="acts noprint">' +
        (o.billPhoto
          ? '<button class="btn ghost sm" id="' + pfx + 'PhotoChange" type="button">ছবি বদলান</button>' +
            '<button class="btn ghost sm" id="' + pfx + 'PhotoDel" type="button">✕ ছবি মুছুন</button>'
          : '<button class="btn ghost sm" id="' + pfx + 'PhotoAdd" type="button">📷 ছবি যোগ করুন</button>') +
        "</div>";
    }
    return html;
  }
  function bindPurchaseExtra(m, o, pfx, afterChange) {
    pfx = pfx || "iv";
    afterChange = afterChange || function () { closeModal(); invoiceDetail("p", o.id); };
    var img = $("#" + pfx + "BillPhoto", m);
    if (img) img.onclick = function () { openPhotoViewer(o.billPhoto, "বিলের ছবি — " + (o.no || "")); };
    var tg = $("#" + pfx + "ClaimToggle", m);
    if (tg) tg.onclick = function () {
      S.setClaimSettled(o.id, !o.claimSettled).then(function (res) {
        if (showResult(res, o.claimSettled ? "দাবি আবার বাকি করা হয়েছে" : "দাবি মিটেছে ✔")) afterChange();
      });
    };
    var ce = $("#" + pfx + "ClaimEdit", m);
    if (ce) ce.onclick = function () {
      var box = $("#" + pfx + "ClaimEditBox", m);
      if (box) { box.style.display = ""; var inp = $("#" + pfx + "ClaimNoteInp", m); if (inp) inp.focus(); }
    };
    var cc = $("#" + pfx + "ClaimCancel", m);
    if (cc) cc.onclick = function () { var box = $("#" + pfx + "ClaimEditBox", m); if (box) box.style.display = "none"; };
    var cs = $("#" + pfx + "ClaimSave", m);
    if (cs) cs.onclick = function () {
      cs.disabled = true;
      S.updateClaimNote(o.id, val(m, "#" + pfx + "ClaimNoteInp")).then(function (res) {
        cs.disabled = false;
        if (showResult(res, "দাবি-নোট সেভ হয়েছে ✔")) afterChange();
      }).catch(function (e) { cs.disabled = false; toast(String(e && e.message || e), true); });
    };
    function pickBillPhoto() {
      openModal("<h3>📷 বিলের ছবি</h3>" +
        '<div class="acts"><button class="btn" id="bpCam" type="button">📷 ছবি তুলুন</button>' +
        '<button class="btn ghost" id="bpGal" type="button">🖼 গ্যালারি থেকে</button>' +
        '<button class="btn ghost" id="bpCancel" type="button">' + t("cancel") + "</button></div>",
        function (mm) {
          $("#bpCancel", mm).onclick = closeModal;
          function goPick(useCamera) {
            closeModal();
            N.pickImageForScan(useCamera).then(function (r) {
              if (!r || !r.ok) { if (r && r.error) toast(r.error, true); return; }
              S.setBillPhoto(o.id, r.dataUrl).then(function (res) {
                if (showResult(res, "বিলের ছবি সেভ হয়েছে ✔")) afterChange();
              }).catch(function (e) { toast(String(e && e.message || e), true); });
            });
          }
          $("#bpCam", mm).onclick = function () { goPick(true); };
          $("#bpGal", mm).onclick = function () { goPick(false); };
        });
    }
    var pa = $("#" + pfx + "PhotoAdd", m);
    if (pa) pa.onclick = pickBillPhoto;
    var pc = $("#" + pfx + "PhotoChange", m);
    if (pc) pc.onclick = pickBillPhoto;
    var pd = $("#" + pfx + "PhotoDel", m);
    if (pd) pd.onclick = function () {
      confirmDlg("বিলের ছবি মুছবেন? ছবিটা প্রমাণ — মুছলে ফেরত আসবে না, সব ডিভাইস থেকে মুছে যাবে।").then(function (ok) {
        if (!ok) return;
        S.setBillPhoto(o.id, null).then(function (res) {
          if (showResult(res, "বিলের ছবি মুছে ফেলা হয়েছে")) afterChange();
        }).catch(function (e) { toast(String(e && e.message || e), true); });
      });
    };
  }
  /* v1.0.35: বিল স্ক্যান + প্যাকেট স্ক্যান (OCR) মালিকের সিদ্ধান্তে বাদ —
   * অ্যাপ হালকা (~২.৩ MB)। বারকোড স্ক্যানার অক্ষত। billscan.js-এর
   * নাম-মেলানো অংশ ভয়েস এন্ট্রিতে ব্যবহৃত হয় বলে ফাইলটি থাকে। */

  /* সরবরাহকারীর তালিকা (অর্ডারের তালিকায় হাতে যোগে লাগে) */
  function scanSuppliers() {
    var seen = {}, out = [];
    H.partyNames(D().p).forEach(function (n) { if (!seen[H.nk(n)]) { seen[H.nk(n)] = 1; out.push({ name: n, id: "" }); } });
    (D().parties || []).forEach(function (p) {
      if ((p.kind === "supplier" || p.kind === "both") && p.name && !seen[H.nk(p.name)]) { seen[H.nk(p.name)] = 1; out.push({ name: p.name, id: p.id }); }
    });
    return out;
  }
  screen("purchase", "purchase", function (el) {
    el.innerHTML =
      '<div class="fab-row">' + (can("purchase", 2) ? '<button class="btn" id="pNew" type="button">＋ ' + t("newPurchase") + "</button>" : "") +
      (feat("purchaseOrders") && can("orders", 1) ? '<button class="btn ghost" id="pPO" type="button">📋 ' + t("purchaseOrders") + "</button>" : "") +
      (can("stock", 2) ? '<button class="btn ghost" id="pImport" type="button">⬆ Excel/CSV</button>' : "") + "</div>" +
      '<label>বিল নম্বর / নাম / মোবাইল দিয়ে খুঁজুন<input id="pQ" type="search" placeholder="P-0001 / নাম / 017…"></label>' +
      '<div class="card"><h3>ক্রয় ইনভয়েজের তালিকা</h3><div id="pList">' + invoiceListHTML("p", D().p) + "</div>" +
      '<div id="pTotals">' + invoiceListTotalsHTML("p", invoiceListRows("p", D().p, "")) + "</div></div>" +
      reportActions("ক্রয় ইনভয়েজের তালিকা", null, null, null, true);
    var n = $("#pNew", el); if (n) n.onclick = function () { go("purchaseForm", {}); };
    var po = $("#pPO", el); if (po) po.onclick = function () { go("purchaseOrders", {}); };
    var im = $("#pImport", el); if (im) im.onclick = function () { go("importProducts", {}); };
    function pRows() { return invoiceListRows("p", D().p, val(el, "#pQ")); }
    bindReportActions(el, "ক্রয় ইনভয়েজের তালিকা", function () { return invoiceListLines("p", pRows()); },
      function () { return invoiceListPaper("p", pRows()); }, "purchase-list.pdf",
      function () { return invoiceListXlsx("p", pRows()); });
    $("#pQ", el).addEventListener("input", function (e) {
      $("#pList", el).innerHTML = invoiceListHTML("p", D().p, e.target.value);
      $("#pTotals", el).innerHTML = invoiceListTotalsHTML("p", pRows());
      bindInvList(el, "p");
    });
    bindInvList(el, "p");
  });
  function bindInvList(el, kind) {
    $all("[data-inv]", el).forEach(function (n) {
      n.onclick = function () { invoiceDetail(kind, n.getAttribute("data-inv")); };
    });
    var more = el.querySelector('[data-inv-more="' + kind + '"]');
    if (more) more.onclick = function () {
      invShown[kind] = (invShown[kind] || INV_PAGE) + INV_PAGE;
      var listEl = kind === "s" ? $("#sList", el) : $("#pList", el);
      var qEl = kind === "s" ? $("#sQ2", el) : $("#pQ", el);
      if (listEl) {
        listEl.innerHTML = invoiceListHTML(kind, kind === "s" ? D().s : D().p, qEl ? qEl.value : "");
        bindInvList(el, kind);
      }
    };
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
      '<div class="card"><h3>বিক্রয় ইনভয়েজের তালিকা</h3><div id="sList">' + invoiceListHTML("s", D().s) + "</div>" +
      '<div id="sTotals">' + invoiceListTotalsHTML("s", invoiceListRows("s", D().s, "")) + "</div></div>" +
      reportActions("বিক্রয় ইনভয়েজের তালিকা", null, null, null, true);
    var n = $("#sNew", el); if (n) n.onclick = function () { go("saleForm", {}); };
    var q = $("#sQ", el); if (q) q.onclick = function () { go("quotations", {}); };
    var ch = $("#sCh", el); if (ch) ch.onclick = function () { go("challans", {}); };
    var w = $("#sWeb", el); if (w) w.onclick = function () { go("webOrders", {}); };
    function sRows() { return invoiceListRows("s", D().s, val(el, "#sQ2")); }
    bindReportActions(el, "বিক্রয় ইনভয়েজের তালিকা", function () { return invoiceListLines("s", sRows()); },
      function () { return invoiceListPaper("s", sRows()); }, "sales-list.pdf",
      function () { return invoiceListXlsx("s", sRows()); });
    $("#sQ2", el).addEventListener("input", function (e) {
      $("#sList", el).innerHTML = invoiceListHTML("s", D().s, e.target.value);
      $("#sTotals", el).innerHTML = invoiceListTotalsHTML("s", sRows());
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
    if (rd.branch) lines.push("শাখা: " + rd.branch.name + (rd.branch.addr ? " • " + rd.branch.addr : "") + (rd.branch.ph ? " • মোবাইল: " + rd.branch.ph : ""));
    if (rd.shop.addr) lines.push(rd.shop.addr);
    if (rd.shop.ph) lines.push("মোবাইল: " + rd.shop.ph);
    lines.push({ sep: true });
    lines.push({ l: "নম্বর: " + rd.no, r: "তারিখ: " + rd.d });
    lines.push({ l: (kind === "s" ? "ক্রেতা" : "সরবরাহকারী") + ": " + rd.who, r: rd.ph });
    if (rd.ad && rd.ad !== "—") lines.push("ঠিকানা: " + rd.ad);
    if (kind === "s" && rd.deliveryText) lines.push({ l: "ডেলিভারির ধরন", r: rd.deliveryText });
    lines.push({ sep: true });
    rd.lines.forEach(function (l) {
      lines.push({ l: l.name + "  ×" + fmt(l.q) + (l.unit ? " " + l.unit : "") + "  @" + money(l.u), r: money(l.total) });
    });
    lines.push({ sep: true });
    /* v1.0.37: সব লাইন সবসময়; কাস্টমার কপিতে শুধু পরিশোধযোগ্য —
     * কুরিয়ারের ভেতরের হিসাব PDF/প্রিন্টে নয়। */
    lines.push({ l: "সাবটোটাল (পণ্যের মোট)", r: money(rd.subtotal) });
    lines.push({ l: t("discount"), r: "−" + money(rd.discount) });
    if (kind === "p") {
      rd.costs.forEach(function (c) { lines.push({ l: c.n, r: money(c.a) }); });
      if (!rd.costs.length) lines.push({ l: "ক্রয় খরচ", r: money(0) });
    } else lines.push({ l: "ডেলিভারি চার্জ", r: money(rd.dlv) });
    if (rd.retV) lines.push({ l: "রিটার্ন", r: "−" + money(rd.retV) });
    lines.push({ l: "সর্বমোট", r: money(rd.grandTotal), bold: true });
    lines.push({ l: "অ্যাডভান্স/পরিশোধিত", r: "−" + money(rd.payment ? rd.payment.paid : Math.max(0, rd.grandTotal - rd.retV)) });
    lines.push({ l: "পরিশোধযোগ্য", r: money(rd.payment ? Math.max(0, rd.payment.due) : 0), bold: true });
    var foot = (settings().receipt || {}).footerText;
    if (foot) lines.push(foot);
    return lines;
  }
  /* v1.0.37: A4 বিল হাফ-পেজ ডিফল্ট (আইটেম বাড়লে পুরো পেজ, তারপর
   * ২য় পেজে হেডার আবার), আইটেমের নাম ছোট এক লাইনে, পণ্যের ছবি নেই,
   * সব হিসাবের লাইন সবসময়, কাস্টমার কপিতে শুধু পরিশোধযোগ্য।
   * design: "bw" সাদা-কালো / "orange" কমলা। ছোট রসিদ আগের মাপেই। */
  function invoicePaperHTML(kind, o, design) {
    var rd = H.receiptData(D(), kind, o, {});
    design = design === "orange" ? "orange" : "bw";
    var small = rd.receiptType === "small" || (settings().receipt || {}).type === "small";
    var pw = String((settings().receipt || {}).paperWidth || "80") === "58" ? " pw-58" : " pw-80";
    var paid = rd.payment ? rd.payment.paid : Math.max(0, rd.grandTotal - rd.retV);
    var payable = rd.payment ? Math.max(0, rd.payment.due) : 0;
    var totRows = [{ l: "সাবটোটাল (পণ্যের মোট)", r: money(rd.subtotal) },
      { l: t("discount"), r: "−" + money(rd.discount) }];
    if (kind === "p") {
      if (rd.costs.length) rd.costs.forEach(function (c) { totRows.push({ l: c.n, r: money(c.a) }); });
      else totRows.push({ l: "ক্রয় খরচ", r: money(0) });
    } else totRows.push({ l: "ডেলিভারি চার্জ", r: money(rd.dlv) });
    if (rd.retV) totRows.push({ l: "রিটার্ন", r: "−" + money(rd.retV) });
    totRows.push({ l: "সর্বমোট", r: money(rd.grandTotal), grand: true });
    totRows.push({ l: "অ্যাডভান্স/পরিশোধিত", r: "−" + money(paid) });
    var itemsTable = '<table class="bill-items"><thead><tr><th>' + esc(t("productsHead")) +
      '</th><th class="num">' + esc(t("qty")) + '</th><th class="num">' + esc(t("unitPrice")) +
      '</th><th class="num">' + esc(t("lineTotal")) + "</th></tr></thead><tbody>" +
      rd.lines.map(function (l) {
        return '<tr><td class="it-name" title="' + esc(l.name) + '">' + esc(l.name) + '</td><td class="num">' +
          fmt(l.q) + (l.unit ? " " + esc(l.unit) : "") + '</td><td class="num">' + money(l.u) +
          '</td><td class="num">' + money(l.total) + "</td></tr>";
      }).join("") + "</tbody></table>";
    if (small) {
      return '<div class="paper small' + pw + " bill bill-" + design + '">' +
        paperHeaderHTML(rd.title, "", rd.branch) +
        kv("নম্বর", esc(rd.no)) + kv(t("date"), esc(rd.d)) +
        kv(kind === "s" ? "ক্রেতা" : "সরবরাহকারী", esc(rd.who)) + kv(t("mobile"), esc(rd.ph)) +
        (rd.ad && rd.ad !== "—" ? kv(t("address"), esc(rd.ad)) : "") +
        itemsTable + billTotalsHTML(totRows, payable) +
        ((settings().receipt || {}).footerText ? '<p class="bill-foot">' + esc(settings().receipt.footerText) + "</p>" : "") +
        "</div>";
    }
    return '<div class="paper bill bill-' + design + '">' +
      billHeaderHTML(rd.title, rd.branch) +
      '<div class="bill-meta"><div class="bm-l">' +
      '<div class="bm-row"><b>' + (kind === "s" ? "ক্রেতা" : "সরবরাহকারী") + ":</b> " + esc(rd.who) + "</div>" +
      '<div class="bm-row"><b>মোবাইল:</b> ' + esc(rd.ph) + "</div>" +
      (rd.ad && rd.ad !== "—" ? '<div class="bm-row"><b>ঠিকানা:</b> ' + esc(rd.ad) + "</div>" : "") +
      '</div><div class="bm-r">' +
      '<div class="bm-row"><b>বিল নং:</b> ' + esc(rd.no) + "</div>" +
      '<div class="bm-row"><b>তারিখ:</b> ' + esc(rd.d) + "</div>" +
      (kind === "s" && rd.deliveryText ? '<div class="bm-row"><b>ডেলিভারি:</b> ' + esc(rd.deliveryText) + "</div>" : "") +
      "</div></div>" +
      itemsTable + billTotalsHTML(totRows, payable) +
      '<div class="sign-row"><div class="sign-box"><div class="sign-line">গ্রহণকারীর স্বাক্ষর</div></div>' +
      '<div class="sign-box"><div class="sign-line">বিক্রেতার স্বাক্ষর</div></div></div>' +
      ((settings().receipt || {}).footerText ? '<p class="bill-foot">' + esc(settings().receipt.footerText) + "</p>" : "") +
      "</div>";
  }
  /* v1.0.15: বিক্রয় বিল থেকে ডেলিভারি চালান — বিলটাই চালান হিসেবে ছাপা যায়,
   * আলাদা চালান বানাতে হয় না। ডিফল্ট দাম ছাড়া (শুধু পণ্য+পরিমাণ),
   * "দামসহ" সুইচে দামও আসে। */
  function challanLines(o, withPrice) {
    var cd = H.challanDataFromSale(D(), o);
    var lines = [{ l: cd.shop.name, r: cd.title, bold: true }];
    if (cd.branch) lines.push("শাখা: " + cd.branch.name + (cd.branch.addr ? " • " + cd.branch.addr : "") + (cd.branch.ph ? " • মোবাইল: " + cd.branch.ph : ""));
    if (cd.shop.addr) lines.push(cd.shop.addr);
    if (cd.shop.ph) lines.push("মোবাইল: " + cd.shop.ph);
    lines.push({ sep: true });
    lines.push({ l: "চালান নং: " + cd.no, r: "তারিখ: " + cd.d });
    lines.push({ l: "গ্রহীতা: " + cd.who, r: cd.ph });
    if (cd.ad && cd.ad !== "—") lines.push("ঠিকানা: " + cd.ad);
    if (cd.deliveryText) lines.push({ l: "ডেলিভারির ধরন", r: cd.deliveryText });
    lines.push({ sep: true });
    cd.lines.forEach(function (l) {
      lines.push(withPrice
        ? { l: l.name + "  ×" + fmt(l.q) + (l.unit ? " " + l.unit : "") + "  @" + money(l.u), r: money(l.total) }
        : { l: l.name, r: "×" + fmt(l.q) + (l.unit ? " " + l.unit : "") });
    });
    lines.push({ sep: true });
    lines.push({ l: "মোট পরিমাণ", r: fmt(cd.totalQty), bold: true });
    if (withPrice) {
      lines.push({ l: "সাবটোটাল (পণ্যের মোট)", r: money(cd.subtotal) });
      lines.push({ l: t("discount"), r: "−" + money(cd.discount) });
      lines.push({ l: "ডেলিভারি চার্জ", r: money(cd.dlv) });
      if (cd.retV) lines.push({ l: "রিটার্ন", r: "−" + money(cd.retV) });
      lines.push({ l: "সর্বমোট", r: money(cd.grandTotal), bold: true });
      lines.push({ l: "অ্যাডভান্স/পরিশোধিত", r: "−" + money(cd.paid || 0) });
      lines.push({ l: "পরিশোধযোগ্য", r: money(cd.payable || 0), bold: true });
    }
    lines.push({ sep: true });
    lines.push({ l: "গ্রহণকারীর স্বাক্ষর", r: "পৌঁছে দিলেন" });
    lines.push("______________________          ______________________");
    return lines;
  }
  function challanPaperHTML(o, withPrice, design) {
    var cd = H.challanDataFromSale(D(), o);
    design = design === "orange" ? "orange" : "bw";
    var head = "<tr><th>" + esc(t("productsHead")) + '</th><th class="num">' + esc(t("qty")) + "</th>" +
      (withPrice ? '<th class="num">' + esc(t("unitPrice")) + '</th><th class="num">' + esc(t("lineTotal")) + "</th>" : "") + "</tr>";
    var foot = '<tr class="total"><td>মোট পরিমাণ</td><td class="num">' + fmt(cd.totalQty) + "</td>" +
      (withPrice ? '<td class="num"></td><td class="num">' + money(cd.subtotal) + "</td>" : "") + "</tr>";
    var totRows = [{ l: "সাবটোটাল (পণ্যের মোট)", r: money(cd.subtotal) },
      { l: t("discount"), r: "−" + money(cd.discount) },
      { l: "ডেলিভারি চার্জ", r: money(cd.dlv) }];
    if (cd.retV) totRows.push({ l: "রিটার্ন", r: "−" + money(cd.retV) });
    totRows.push({ l: "সর্বমোট", r: money(cd.grandTotal), grand: true });
    totRows.push({ l: "অ্যাডভান্স/পরিশোধিত", r: "−" + money(cd.paid || 0) });
    return '<div class="paper bill bill-' + design + '">' +
      billHeaderHTML(cd.title, cd.branch) +
      '<div class="bill-meta"><div class="bm-l">' +
      '<div class="bm-row"><b>গ্রহীতা:</b> ' + esc(cd.who) + "</div>" +
      '<div class="bm-row"><b>মোবাইল:</b> ' + esc(cd.ph) + "</div>" +
      (cd.ad && cd.ad !== "—" ? '<div class="bm-row"><b>ঠিকানা:</b> ' + esc(cd.ad) + "</div>" : "") +
      '</div><div class="bm-r">' +
      '<div class="bm-row"><b>চালান নং:</b> ' + esc(cd.no) + "</div>" +
      '<div class="bm-row"><b>তারিখ:</b> ' + esc(cd.d) + "</div>" +
      (cd.deliveryText ? '<div class="bm-row"><b>ডেলিভারি:</b> ' + esc(cd.deliveryText) + "</div>" : "") +
      "</div></div>" +
      '<table class="bill-items"><thead>' + head + "</thead><tbody>" +
      cd.lines.map(function (l) {
        return '<tr><td class="it-name" title="' + esc(l.name) + '">' + esc(l.name) + '</td><td class="num">' +
          fmt(l.q) + (l.unit ? " " + esc(l.unit) : "") + "</td>" +
          (withPrice ? '<td class="num">' + money(l.u) + '</td><td class="num">' + money(l.total) + "</td>" : "") + "</tr>";
      }).join("") + "</tbody><tfoot>" + foot + "</tfoot></table>" +
      (withPrice ? billTotalsHTML(totRows, cd.payable || 0) : "") +
      '<div class="sign-row"><div class="sign-box"><div class="sign-line">গ্রহণকারীর স্বাক্ষর</div></div>' +
      '<div class="sign-box"><div class="sign-line">পৌঁছে দিলেন</div></div></div>' +
      "</div>";
  }
  screen("billChallan", "challans", function (el, params) {
    var o = (D().s || []).find(function (x) { return x.id === params.id; });
    if (!o) { el.innerHTML = '<div class="alert bad">বিল পাওয়া যায়নি</div>'; return; }
    if (!S.canBranch(H.branchOf(o))) { el.innerHTML = '<div class="alert bad">এই বিল অন্য শাখার — এই শাখায় কাজের অনুমতি নেই।</div>'; return; }
    var withPrice = false;
    var design = billDesign();
    function render() {
      el.innerHTML = challanPaperHTML(o, withPrice, design) + billDesignSelectHTML("chDesign", design) +
        '<div class="switch-row noprint"><span class="grow"><b>দামসহ</b><div class="small muted">বন্ধ থাকলে চালানে শুধু পণ্য ও পরিমাণ থাকবে</div></span>' +
        '<label class="switch"><input type="checkbox" id="chPrice"' + (withPrice ? " checked" : "") + '><span class="tr"></span></label></div>' +
        '<div class="acts noprint">' +
        '<button class="btn" id="chPdf" type="button">⬇ ' + t("pdf") + "</button>" +
        '<button class="btn ghost" id="chPrint" type="button">🖨 ' + t("print") + "</button>" +
        (feat("pdfShare") ? '<button class="btn accent" id="chShare" type="button">↗ ' + t("share") + "</button>" : "") +
        '<button class="btn ghost" id="chBack" type="button">' + t("back") + "</button></div>";
      $("#chPrice", el).onchange = function (ev) { withPrice = !!ev.target.checked; render(); };
      $("#chDesign", el).onchange = function (ev) { design = ev.target.value === "orange" ? "orange" : "bw"; saveBillDesign(design); render(); };
      $("#chPdf", el).onclick = function () { pdfDownload(o.no + " — ডেলিভারি চালান", challanLines(o, withPrice), o.no + "-challan.pdf"); };
      $("#chPrint", el).onclick = function () { printHTML(challanPaperHTML(o, withPrice, design), { title: o.no + " — ডেলিভারি চালান", design: design, linesFn: function () { return challanLines(o, withPrice); }, filename: o.no + "-challan.pdf" }); };
      var sh = $("#chShare", el);
      if (sh) sh.onclick = function () { pdfShare(o.no + " — ডেলিভারি চালান", challanLines(o, withPrice), o.no + "-challan.pdf", o.no + " — ডেলিভারি চালান (" + (o.who || "") + ")"); };
      $("#chBack", el).onclick = function () { back(); };
    }
    render();
  });
  screen("invoice", "invoice", function (el, params) {
    var kind = params.kind || "s";
    var o = (kind === "s" ? D().s : D().p).find(function (x) { return x.id === params.id; });
    if (!o) { el.innerHTML = '<div class="alert bad">ইনভয়েজ পাওয়া যায়নি</div>'; return; }
    if (!S.canBranch(H.branchOf(o))) { el.innerHTML = '<div class="alert bad">এই বিল অন্য শাখার — এই শাখায় কাজের অনুমতি নেই।</div>'; return; }
    var due = H.dueOfInvoice(D(), kind, o);
    var canW = can(kind === "s" ? "sale" : "purchase", 2);
    var purchaseExtra = kind === "p" ? purchaseExtraHTML(o, "inv") : "";
    var design = billDesign();
    el.innerHTML = '<div id="invPaper">' + invoicePaperHTML(kind, o, design) + "</div>" + billDesignSelectHTML("invDesign", design) +
      (purchaseExtra ? '<div class="card noprint" id="invPurchaseExtra">' + purchaseExtra + "</div>" : "") +
      '<div class="acts noprint">' +
      '<button class="btn" id="invPdf" type="button">⬇ ' + t("pdf") + "</button>" +
      '<button class="btn ghost" id="invPrint" type="button">🖨 ' + t("print") + "</button>" +
      (feat("pdfShare") ? '<button class="btn accent" id="invShare" type="button">↗ ' + t("share") + "</button>" : "") +
      (kind === "s" ? '<button class="btn ghost" id="invChallan" type="button">🚚 চালান প্রিন্ট</button>' : "") +
      (o.ph ? '<button class="btn ghost" id="invWa" type="button">WhatsApp</button>' : "") +
      (o.ph && feat("sms") ? '<button class="btn ghost" id="invSms" type="button">SMS</button>' : "") +
      "</div>" +
      '<div class="acts noprint">' +
      (kind === "s" && canSettleDelivery() && H.deliveryBillState(D(), o).outstanding > 0.004 ? '<button class="btn accent" id="invSettle" type="button">🚚 টাকা পেলাম</button>' : "") +
      (canW && Math.abs(due) > 0.004 ? '<button class="btn accent" id="invPay" type="button">' + (kind === "s" ? t("receiveMoney") : t("payMoney")) + "</button>" : "") +
      (can("ret", 2) ? '<button class="btn ghost" id="invRet" type="button">↩ ' + t("returnBtn") + "</button>" : "") +
      '<button class="btn ghost" id="invBack" type="button">' + t("back") + "</button></div>";
    $("#invDesign", el).onchange = function (ev) {
      design = ev.target.value === "orange" ? "orange" : "bw"; saveBillDesign(design);
      $("#invPaper", el).innerHTML = invoicePaperHTML(kind, o, design);
    };
    $("#invPdf", el).onclick = function () { pdfDownload(o.no, invoiceLines(kind, o), o.no + ".pdf"); };
    $("#invPrint", el).onclick = function () { printHTML(invoicePaperHTML(kind, o, design), { title: o.no, design: design, linesFn: function () { return invoiceLines(kind, o); }, filename: o.no + ".pdf" }); };
    var sh = $("#invShare", el);
    if (sh) sh.onclick = function () { pdfShare(o.no, invoiceLines(kind, o), o.no + ".pdf", o.no + " — " + (o.who || "")); };
    var ich = $("#invChallan", el); if (ich) ich.onclick = function () { go("billChallan", { id: o.id }); };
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
    var stl2 = $("#invSettle", el); if (stl2) stl2.onclick = function () { deliverySettleDialog(o); };
    var ret = $("#invRet", el); if (ret) ret.onclick = function () { returnDialog(kind, o); };
    if (kind === "p") bindPurchaseExtra(el, o, "inv", function () { rerender(); });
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
      ["deliveryAccounts", "🚚", "ডেলিভারি হিসাব", "কুরিয়ারে আটকে থাকা টাকা"],
      ["reportPurchases", "🛒", t("purchaseReport"), "ক্রয়ের ইনভয়েজ ও বকেয়া"],
      ["reportProducts", "🏆", t("productProfit"), "কোন পণ্যে কত লাভ"],
      ["reportStock", "📦", t("stockReport"), "স্টক ও মূল্যায়ন"],
      ["reportReorder", "🛎", "অর্ডারের তালিকা", "কম স্টকের পণ্য সরবরাহকারী অনুযায়ী"],
      ["reportVelocity", "🐢", "দ্রুত/ধীর বিক্রি", "কোন পণ্য কত দ্রুত বিক্রি হয়"],
      ["reportBranches", "🏬", "শাখা তুলনা রিপোর্ট", "শাখাভিত্তিক বিক্রি, লাভ, বকেয়া"],
      ["reportEmployees", "👥", "কর্মীভিত্তিক বিক্রয়", "কে কত বিক্রি করলেন"]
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
    if (pl.commonExTot > 0.004) lines.push({ l: "এর মধ্যে সাধারণ খরচ (শাখা বাছা নেই)", r: "−" + money(pl.commonExTot) });
    lines.push({ l: "মোট অন্যান্য খরচ", r: "−" + money(pl.exTot) });
    lines.push({ sep: true });
    lines.push({ l: "নিট লাভ/ক্ষতি", r: money(pl.net), bold: true });
    lines.push({ sep: true });
    lines.push({ l: "এই সময়ে ক্রয় (তথ্য)", r: money(pl.purchasesTotal) });
    lines.push({ l: "বর্তমান স্টকের মূল্য (তথ্য)", r: money(pl.stockVal) });
    return lines;
  }
  function plHTML(pl, key) {
    var rows = plLines(pl).filter(function (l) { return typeof l === "object" && !l.sep; }).map(function (l) {
      return "<tr" + (l.bold ? ' class="total"' : "") + "><td>" + esc(l.l) + '</td><td class="num">' + esc(l.r) + "</td></tr>";
    });
    return paperWrap(t("profitLoss"), rangeSub(key),
      tableHTML([{ t: "খাত" }, { t: t("amount"), num: true }], rows));
  }
  function linesXlsx(title, lines, filename, key) {
    var out = [[{ v: title, bold: true }], [{ v: rangeSub(key) }], []];
    (lines || []).forEach(function (l) {
      if (typeof l === "string") { out.push([l]); return; }
      if (l.sep) { out.push([]); return; }
      if (l.cols) { out.push(l.cols.map(function (c) { return l.bold ? { v: c.t, bold: true } : c.t; })); return; }
      out.push([l.bold ? { v: l.l, bold: true } : l.l, l.bold ? { v: l.r, bold: true } : l.r]);
    });
    return { filename: filename, sheets: [{ name: title.slice(0, 28), rows: out, widths: [42, 20, 20, 20, 20] }] };
  }
  function renderPLInto(el, key) {
    var r = getRange(key);
    var pl = H.profitLoss(D(), r.from, r.to, { branchId: branchId() });
    var mc = H.monthlyComparison(D(), r.from, r.to, { branchId: branchId() });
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
    el.innerHTML = rangeBar("rr") + '<div id="repBody"></div>' + reportActions(t("rangeReport"), null, null, null, true);
    var pl = renderPLInto(el, "rr");
    bindRange(el, "rr", function () { pl = renderPLInto(el, "rr"); });
    bindReportActions(el, t("rangeReport"), function () { return plLines(pl); }, function () { return plHTML(pl, "rr"); }, "range-report.pdf",
      function () { return linesXlsx(t("rangeReport"), plLines(pl), "range-report.xlsx", "rr"); });
  });
  screen("reportPL", "profitLoss", function (el) {
    el.innerHTML = rangeBar("pl") + '<div id="repBody"></div>' + reportActions(t("profitLoss"), null, null, null, true);
    var pl = renderPLInto(el, "pl");
    bindRange(el, "pl", function () { pl = renderPLInto(el, "pl"); });
    bindReportActions(el, t("profitLoss"), function () { return plLines(pl); }, function () { return plHTML(pl, "pl"); }, "profit-loss.pdf",
      function () { return linesXlsx(t("profitLoss"), plLines(pl), "profit-loss.xlsx", "pl"); });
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
      return paperWrap(t("position"), "তারিখ: " + pos.asOf,
        tableHTML([{ t: "খাত" }, { t: t("amount"), num: true }], lines.filter(function (l) { return !l.sep; }).map(function (l) {
          return "<tr" + (l.bold ? ' class="total"' : "") + "><td>" + esc(l.l) + '</td><td class="num">' + esc(l.r) + "</td></tr>";
        })));
    }
    var capHTML = "";
    if (isOwner()) {
      var cap = H.ownerCapital(D());
      capHTML = '<div class="card"><h3>মালিকের মূলধন (শুধু মালিকের জন্য)</h3>' +
        kv("আমি কোম্পানিকে দিয়েছি (মূলধন)", money(cap.capital)) +
        (cap.inferred > 0 ? '<p class="small muted">এর মধ্যে ' + money(cap.inferred) + ' এন্ট্রি ছাড়া নগদ ঘাটতি থেকে হিসাব করা।</p>' : "") +
        kv("মালিকের উত্তোলন", "−" + money(cap.withdrawals)) +
        kv(cap.result >= 0 ? "সঞ্চিত লাভ (আলাদা খাতা)" : "সঞ্চিত লস (আলাদা খাতা)", money(cap.result), cap.result >= 0 ? "ok" : "bad") +
        kv("আজ মিটালে প্রাপ্য (আনুমানিক)", money(cap.due)) +
        '<p class="small muted">মোট খরচ/চার্জ ' + money(cap.charges) + ' (খরচ ' + money(cap.expenses) + ' + বিক্রির খরচ ' + money(cap.saleCosts) + ' + অবচয় ' + money(cap.depreciation) + '), বিক্রির লাভে পূরণ ' + money(cap.covered) + '। খরচ মূলধনের সঙ্গে আবার যোগ হয় না। স্টক বইমূল্যে ধরা।</p></div>';
    }
    el.innerHTML = capHTML + '<div class="card">' + html().replace('class="paper"', 'class="paper" style="border:0;padding:0"') + "</div>" + reportActions(t("position"), null, null, null, true);
    bindReportActions(el, t("position"), function () { return lines; }, html, "business-position.pdf",
      function () { return linesXlsx(t("position"), lines, "business-position.xlsx"); });
  });
  screen("reportCashflow", "cashflow", function (el) {
    el.innerHTML = rangeBar("cf") + '<div id="repBody"></div>' + reportActions(t("cashflow"), null, null, null, true);
    var cf = null;
    function draw() {
      var rCf = getRange("cf"); cf = H.cashFlow(D(), rCf.from, rCf.to, { branchId: branchId() });
      el.querySelector("#repBody").innerHTML =
        '<div class="grid2"><div class="stat"><div class="lb">মোট জমা</div><div class="vl">' + money(cf.totalIn) + '</div></div>' +
        '<div class="stat"><div class="lb">মোট খরচ</div><div class="vl">' + money(cf.totalOut) + '</div></div>' +
        '<div class="stat"><div class="lb">শুরুর জের</div><div class="vl">' + money(cf.opening) + '</div></div>' +
        '<div class="stat accent"><div class="lb">শেষ জের</div><div class="vl">' + money(cf.closing) + "</div></div></div>" +
        '<div class="card"><h3>ধরন অনুযায়ী</h3>' +
        tableHTML([{ t: "ধরন" }, { t: "জমা", num: true }, { t: "খরচ", num: true }, { t: "নিট", num: true }],
          (cf.byKind || []).map(function (k) {
            return "<tr><td>" + esc(k.label) + '</td><td class="num">' + money(k.in) + '</td><td class="num">' + money(k.out) + '</td><td class="num">' + money(k.net) + "</td></tr>";
          }), '<tr class="total"><td>মোট</td><td class="num">' + money(cf.totalIn) + '</td><td class="num">' + money(cf.totalOut) + '</td><td class="num">' + money(cf.net) + "</td></tr>") + "</div>" +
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
    function cfLines() {
      var lines = [{ l: "শুরুর জের", r: money(cf.opening) }, { l: "মোট জমা", r: money(cf.totalIn) }, { l: "মোট খরচ", r: money(cf.totalOut) }, { l: "নিট", r: money(cf.net), bold: true }, { l: "শেষ জের", r: money(cf.closing), bold: true }, { sep: true },
        { cols: [{ t: "ধরন", w: 0.4 }, { t: "জমা", w: 0.2, align: "right" }, { t: "খরচ", w: 0.2, align: "right" }, { t: "নিট", w: 0.2, align: "right" }], bold: true }];
      (cf.byKind || []).forEach(function (k) { lines.push({ cols: [{ t: k.label, w: 0.4 }, { t: money(k.in), w: 0.2, align: "right" }, { t: money(k.out), w: 0.2, align: "right" }, { t: money(k.net), w: 0.2, align: "right" }] }); });
      lines.push({ sep: true });
      lines.push({ cols: [{ t: "মাধ্যম", w: 0.28 }, { t: "শুরু", w: 0.18, align: "right" }, { t: "জমা", w: 0.18, align: "right" }, { t: "খরচ", w: 0.18, align: "right" }, { t: "শেষ", w: 0.18, align: "right" }], bold: true });
      (cf.byMedium || []).forEach(function (m) { lines.push({ cols: [{ t: m.medium, w: 0.28 }, { t: money(m.opening), w: 0.18, align: "right" }, { t: money(m.in), w: 0.18, align: "right" }, { t: money(m.out), w: 0.18, align: "right" }, { t: money(m.closing), w: 0.18, align: "right" }] }); });
      return lines;
    }
    function cfPaper() {
      return paperWrap(t("cashflow"), rangeSub("cf"),
        tableHTML([{ t: "খাত" }, { t: t("amount"), num: true }], [
          "<tr><td>শুরুর জের</td><td class=\"num\">" + money(cf.opening) + "</td></tr>",
          "<tr><td>মোট জমা</td><td class=\"num\">" + money(cf.totalIn) + "</td></tr>",
          "<tr><td>মোট খরচ</td><td class=\"num\">" + money(cf.totalOut) + "</td></tr>",
          "<tr class=\"total\"><td>নিট</td><td class=\"num\">" + money(cf.net) + "</td></tr>",
          "<tr class=\"total\"><td>শেষ জের</td><td class=\"num\">" + money(cf.closing) + "</td></tr>"
        ]) +
        "<h3>ধরন অনুযায়ী</h3>" +
        tableHTML([{ t: "ধরন" }, { t: "জমা", num: true }, { t: "খরচ", num: true }, { t: "নিট", num: true }],
          (cf.byKind || []).map(function (k) { return "<tr><td>" + esc(k.label) + '</td><td class="num">' + money(k.in) + '</td><td class="num">' + money(k.out) + '</td><td class="num">' + money(k.net) + "</td></tr>"; }),
          '<tr class="total"><td>মোট</td><td class="num">' + money(cf.totalIn) + '</td><td class="num">' + money(cf.totalOut) + '</td><td class="num">' + money(cf.net) + "</td></tr>") +
        "<h3>মাধ্যম অনুযায়ী</h3>" +
        tableHTML([{ t: t("medium") }, { t: "শুরু", num: true }, { t: "জমা", num: true }, { t: "খরচ", num: true }, { t: "শেষ", num: true }],
          (cf.byMedium || []).map(function (m) { return "<tr><td>" + esc(m.medium) + '</td><td class="num">' + money(m.opening) + '</td><td class="num">' + money(m.in) + '</td><td class="num">' + money(m.out) + '</td><td class="num">' + money(m.closing) + "</td></tr>"; })) +
        "<h3>কার্যক্রম অনুযায়ী</h3>" +
        kv("পরিচালন (বিক্রি/ক্রয়/খরচ)", money(cf.operating.net)) + kv("বিনিয়োগ (সম্পদ)", money(cf.investing.net)) + kv("অর্থায়ন (ঋণ/বিনিয়োগ)", money(cf.financing.net)));
    }
    bindReportActions(el, t("cashflow"), cfLines, cfPaper, "cashflow.pdf",
      function () { return linesXlsx(t("cashflow"), cfLines(), "cashflow.xlsx", "cf"); });
  });
  screen("reportProducts", "productProfit", function (el) {
    el.innerHTML = rangeBar("pp") + '<div id="repBody"></div>' + reportActions(t("productProfit"), null, null, null, true);
    var rows = [];
    function draw() {
      var rPp = getRange("pp"); rows = H.productProfit(D(), rPp.from, rPp.to, { branchId: branchId() });
      var top = H.topProducts(D(), rPp.from, rPp.to, { by: "rq", limit: 10, branchId: branchId() });
      el.querySelector("#repBody").innerHTML =
        '<div class="card"><h3>পণ্যভিত্তিক লাভ</h3>' +
        tableHTML([{ t: t("productsHead") }, { t: "বিক্রি", num: true }, { t: "আয়", num: true }, { t: "ক্রয়মূল্য", num: true }, { t: "লাভ", num: true }, { t: "মার্জিন", num: true }],
          rows.map(function (r) {
            return '<tr><td><span class="cell-flex">' + prodThumbHTML(r.name, "thumb-xs") + "<span>" + esc(r.name) + '</span></span></td><td class="num">' + fmt(r.rq) + '</td><td class="num">' + money(r.rv) + '</td><td class="num">' + money(r.cogs) + '</td><td class="num">' + money(r.gp) + '</td><td class="num">' + fmt(r.margin) + "%</td></tr>";
          }),
          '<tr class="total"><td>মোট</td><td class="num">' + fmt(rows.reduce(function (a, r) { return a + num(r.rq); }, 0)) + '</td><td class="num">' + money(dsum(rows, function (r) { return r.rv; })) + '</td><td class="num">' + money(dsum(rows, function (r) { return r.cogs; })) + '</td><td class="num">' + money(dsum(rows, function (r) { return r.gp; })) + '</td><td class="num"></td></tr>') + "</div>" +
        '<div class="card"><h3>সবচেয়ে বেশি বিক্রিত</h3>' +
        tableHTML([{ t: "#" }, { t: t("productsHead") }, { t: "বিক্রি", num: true }, { t: "লাভ", num: true }],
          top.map(function (r, i) {
            return "<tr><td>" + fmt(i + 1) + "</td><td>" + esc(r.name) + '</td><td class="num">' + fmt(r.rq) + '</td><td class="num">' + money(r.gp) + "</td></tr>";
          })) + "</div>";
    }
    draw();
    bindRange(el, "pp", draw);
    function ppLines() {
      var lines = [{ cols: [{ t: "পণ্য", w: 0.34 }, { t: "বিক্রি", w: 0.12, align: "right" }, { t: "আয়", w: 0.18, align: "right" }, { t: "ক্রয়মূল্য", w: 0.18, align: "right" }, { t: "লাভ", w: 0.18, align: "right" }], bold: true }];
      rows.forEach(function (r) { lines.push({ cols: [{ t: r.name, w: 0.34 }, { t: fmt(r.rq), w: 0.12, align: "right" }, { t: money(r.rv), w: 0.18, align: "right" }, { t: money(r.cogs), w: 0.18, align: "right" }, { t: money(r.gp), w: 0.18, align: "right" }] }); });
      lines.push({ sep: true });
      lines.push({ l: "মোট লাভ", r: money(dsum(rows, function (r) { return r.gp; })), bold: true });
      return lines;
    }
    function ppPaper() {
      return paperWrap(t("productProfit"), rangeSub("pp"),
        tableHTML([{ t: t("productsHead") }, { t: "বিক্রি", num: true }, { t: "আয়", num: true }, { t: "ক্রয়মূল্য", num: true }, { t: "লাভ", num: true }, { t: "মার্জিন", num: true }],
          rows.map(function (r) { return '<tr><td><span class="cell-flex">' + prodThumbHTML(r.name, "thumb-xs") + "<span>" + esc(r.name) + '</span></span></td><td class="num">' + fmt(r.rq) + '</td><td class="num">' + money(r.rv) + '</td><td class="num">' + money(r.cogs) + '</td><td class="num">' + money(r.gp) + '</td><td class="num">' + fmt(r.margin) + "%</td></tr>"; }),
          '<tr class="total"><td>মোট</td><td class="num">' + fmt(rows.reduce(function (a, r) { return a + num(r.rq); }, 0)) + '</td><td class="num">' + money(dsum(rows, function (r) { return r.rv; })) + '</td><td class="num">' + money(dsum(rows, function (r) { return r.cogs; })) + '</td><td class="num">' + money(dsum(rows, function (r) { return r.gp; })) + '</td><td class="num"></td></tr>'));
    }
    bindReportActions(el, t("productProfit"), ppLines, ppPaper, "product-profit.pdf", function () {
      var out = [[{ v: t("productProfit"), bold: true }], [{ v: rangeSub("pp") }], [],
        [{ v: "পণ্য", bold: true }, { v: "বিক্রি", bold: true }, { v: "আয়", bold: true }, { v: "ক্রয়মূল্য", bold: true }, { v: "লাভ", bold: true }, { v: "মার্জিন %", bold: true }]];
      rows.forEach(function (r) { out.push([r.name, num(r.rq), num(r.rv), num(r.cogs), num(r.gp), num(r.margin)]); });
      out.push([{ v: "মোট", bold: true }, { v: rows.reduce(function (a, r) { return a + num(r.rq); }, 0), bold: true }, { v: rows.reduce(function (a, r) { return a + num(r.rv); }, 0), bold: true }, { v: rows.reduce(function (a, r) { return a + num(r.cogs); }, 0), bold: true }, { v: rows.reduce(function (a, r) { return a + num(r.gp); }, 0), bold: true }, ""]);
      return { filename: "product-profit.xlsx", sheets: [{ name: "পণ্যভিত্তিক লাভ", rows: out, widths: [34, 12, 16, 16, 16, 12] }] };
    });
  });
  screen("reportSales", "salesReport", function (el) {
    el.innerHTML = rangeBar("sr") +
      '<label>ডেলিভারির ধরন<select id="srDelivery"><option value="">সব ধরন</option>' +
      H.deliveryOptionsOf(D()).map(function (o) { return '<option value="' + esc(o.id) + '">' + esc(o.label) + "</option>"; }).join("") +
      '<option value="__none">ধরন ছাড়া (পুরনো)</option></select></label>' +
      '<div id="repBody"></div>' + reportActions(t("salesReport"), null, null, null, true);
    var sr = null, pl = null;
    function draw() {
      var rSr = getRange("sr");
      var dsel = val(el, "#srDelivery");
      sr = H.saleReport(D(), rSr.from, rSr.to, { branchId: branchId(), deliveryMethod: dsel || undefined });
      pl = H.profitLoss(D(), rSr.from, rSr.to, { branchId: branchId() });
      var srets = (pl.returns || []).filter(function (r) { return r.k === "s"; });
      el.querySelector("#repBody").innerHTML =
        '<div class="card"><h3>বিক্রয় ইনভয়েজভিত্তিক আয়-ব্যয়</h3>' +
        tableHTML([{ t: "নম্বর" }, { t: t("date") }, { t: "ক্রেতা" }, { t: "ডেলিভারি" }, { t: "আয়", num: true }, { t: "ব্যয়", num: true }, { t: "লাভ", num: true }],
          (sr.rows || []).map(function (r) {
            return '<tr data-inv="' + r.id + '"><td>' + esc(r.no) + "</td><td>" + esc(r.d) + "</td><td>" + esc(r.who) + "</td><td>" + esc(r.deliveryText) + '</td><td class="num">' + money(r.income + (r.dlv || 0)) + '</td><td class="num">' + money(r.totalCost) + '</td><td class="num">' + money(r.profit) + "</td></tr>";
          }),
          '<tr class="total"><td colspan="4">' + t("total") + '</td><td class="num">' + money(sr.rev) + '</td><td class="num">' + money(dsum(sr.rows, function (r) { return r.totalCost; })) + '</td><td class="num">' + money(dsum(sr.rows, function (r) { return r.profit; })) + "</td></tr>") + "</div>" +
        '<div class="card"><h3>ডেলিভারি অনুযায়ী মোট</h3>' +
        tableHTML([{ t: "কুরিয়ার/ডেলিভারি ম্যান" }, { t: "বিল", num: true }, { t: "মোট বিক্রি", num: true }, { t: "ডেলিভারি চার্জ", num: true }, { t: "লাভ", num: true }, { t: "আটকে আছে", num: true }, { t: "পেয়েছি", num: true }],
          (sr.byDelivery || []).map(function (g) {
            return "<tr><td>" + esc(g.label) + '</td><td class="num">' + fmt(g.count) + '</td><td class="num">' + money(g.amount) + '</td><td class="num">' + money(g.dlv) + '</td><td class="num">' + money(g.profit) + '</td><td class="num">' + money(g.stuck) + '</td><td class="num">' + money(g.settled) + "</td></tr>";
          }),
          '<tr class="total"><td>মোট</td><td class="num">' + fmt((sr.byDelivery || []).reduce(function (a, g) { return a + g.count; }, 0)) + '</td><td class="num">' + money((sr.byDelivery || []).reduce(function (a, g) { return a + g.amount; }, 0)) + '</td><td class="num">' + money((sr.byDelivery || []).reduce(function (a, g) { return a + g.dlv; }, 0)) + '</td><td class="num">' + money(dsum(sr.byDelivery, function (g) { return g.profit; })) + '</td><td class="num">' + money((sr.byDelivery || []).reduce(function (a, g) { return a + g.stuck; }, 0)) + '</td><td class="num">' + money((sr.byDelivery || []).reduce(function (a, g) { return a + g.settled; }, 0)) + "</td></tr>") + "</div>" +
        (srets.length ? '<div class="card"><h3>বিক্রয় রিটার্ন রিপোর্ট</h3>' +
          tableHTML([{ t: "নম্বর" }, { t: t("date") }, { t: "ক্রেতা" }, { t: "মূল্য", num: true }],
            srets.map(function (r) {
              return "<tr><td>" + esc(r.no) + "</td><td>" + esc(r.d) + "</td><td>" + esc(r.who || "") + '</td><td class="num">' + money(r.value != null ? r.value : (r.items || []).reduce(function (a, x) { return a + num(x.v); }, 0)) + "</td></tr>";
            })) + "</div>" : "");
      bindInvList(el, "s");
    }
    draw();
    bindRange(el, "sr", draw);
    $("#srDelivery", el).addEventListener("change", draw);
    function srLines() {
      var lines = [{ cols: [{ t: "নম্বর", w: 0.14 }, { t: "তারিখ", w: 0.12 }, { t: "ক্রেতা", w: 0.22 }, { t: "ডেলিভারি", w: 0.18 }, { t: "আয়", w: 0.12, align: "right" }, { t: "ব্যয়", w: 0.11, align: "right" }, { t: "লাভ", w: 0.11, align: "right" }], bold: true }];
      (sr.rows || []).forEach(function (r) { lines.push({ cols: [{ t: r.no, w: 0.14 }, { t: r.d, w: 0.12 }, { t: r.who, w: 0.22 }, { t: r.deliveryText, w: 0.18 }, { t: money(r.income + (r.dlv || 0)), w: 0.12, align: "right" }, { t: money(r.totalCost), w: 0.11, align: "right" }, { t: money(r.profit), w: 0.11, align: "right" }] }); });
      lines.push({ sep: true });
      lines.push({ l: "মোট — আয় " + money(sr.rev) + " • ব্যয় " + money(dsum(sr.rows, function (r) { return r.totalCost; })), r: money(dsum(sr.rows, function (r) { return r.profit; })), bold: true });
      lines.push({ sep: true });
      lines.push({ l: "ডেলিভারি অনুযায়ী মোট", r: "", bold: true });
      (sr.byDelivery || []).forEach(function (g) {
        lines.push({ l: g.label + " (" + fmt(g.count) + "টি বিল)", r: money(g.amount) });
        lines.push({ l: "  আটকে আছে / পেয়েছি", r: money(g.stuck) + " / " + money(g.settled) });
      });
      return lines;
    }
    function srPaper() {
      return paperWrap(t("salesReport"), rangeSub("sr"),
        tableHTML([{ t: "নম্বর" }, { t: t("date") }, { t: "ক্রেতা" }, { t: "ডেলিভারি" }, { t: "আয়", num: true }, { t: "ব্যয়", num: true }, { t: "লাভ", num: true }],
          (sr.rows || []).map(function (r) { return "<tr><td>" + esc(r.no) + "</td><td>" + esc(r.d) + "</td><td>" + esc(r.who) + "</td><td>" + esc(r.deliveryText) + '</td><td class="num">' + money(r.income + (r.dlv || 0)) + '</td><td class="num">' + money(r.totalCost) + '</td><td class="num">' + money(r.profit) + "</td></tr>"; }),
          '<tr class="total"><td colspan="4">' + t("total") + '</td><td class="num">' + money(sr.rev) + '</td><td class="num">' + money(dsum(sr.rows, function (r) { return r.totalCost; })) + '</td><td class="num">' + money(dsum(sr.rows, function (r) { return r.profit; })) + "</td></tr>") +
        "<h3>ডেলিভারি অনুযায়ী মোট</h3>" +
        tableHTML([{ t: "কুরিয়ার/ডেলিভারি ম্যান" }, { t: "বিল", num: true }, { t: "মোট বিক্রি", num: true }, { t: "ডেলিভারি চার্জ", num: true }, { t: "লাভ", num: true }, { t: "আটকে আছে", num: true }, { t: "পেয়েছি", num: true }],
          (sr.byDelivery || []).map(function (g) { return "<tr><td>" + esc(g.label) + '</td><td class="num">' + fmt(g.count) + '</td><td class="num">' + money(g.amount) + '</td><td class="num">' + money(g.dlv) + '</td><td class="num">' + money(g.profit) + '</td><td class="num">' + money(g.stuck) + '</td><td class="num">' + money(g.settled) + "</td></tr>"; })));
    }
    bindReportActions(el, t("salesReport"), srLines, srPaper, "sales-report.pdf", function () {
      var out = [[{ v: t("salesReport"), bold: true }], [{ v: rangeSub("sr") }], [],
        [{ v: "নম্বর", bold: true }, { v: "তারিখ", bold: true }, { v: "ক্রেতা", bold: true }, { v: "ডেলিভারির ধরন", bold: true }, { v: "আয়", bold: true }, { v: "ব্যয়", bold: true }, { v: "লাভ", bold: true }, { v: "আটকে আছে", bold: true }, { v: "কুরিয়ার থেকে পেয়েছি", bold: true }]];
      (sr.rows || []).forEach(function (r) { out.push([r.no, r.d, r.who, r.deliveryText, num(r.income) + num(r.dlv), num(r.totalCost), num(r.profit), num(r.stuck), num(r.courierSettled)]); });
      out.push([{ v: "মোট", bold: true }, "", "", "", { v: num(sr.rev), bold: true }, { v: num(sr.cogs) + num(sr.sc), bold: true }, { v: num(sr.profit), bold: true }, { v: (sr.byDelivery || []).reduce(function (a, g) { return a + g.stuck; }, 0), bold: true }, { v: (sr.byDelivery || []).reduce(function (a, g) { return a + g.settled; }, 0), bold: true }]);
      out.push([], [{ v: "ডেলিভারি অনুযায়ী মোট", bold: true }], [{ v: "কুরিয়ার/ডেলিভারি ম্যান", bold: true }, { v: "বিল", bold: true }, { v: "মোট বিক্রি", bold: true }, { v: "ডেলিভারি চার্জ", bold: true }, { v: "লাভ", bold: true }, { v: "আটকে আছে", bold: true }, { v: "পেয়েছি", bold: true }]);
      (sr.byDelivery || []).forEach(function (g) { out.push([g.label, g.count, num(g.amount), num(g.dlv), num(g.profit), num(g.stuck), num(g.settled)]); });
      return { filename: "sales-report.xlsx", sheets: [{ name: "বিক্রয় রিপোর্ট", rows: out, widths: [16, 14, 26, 22, 16, 16, 16, 14, 16] }] };
    });
  });
  screen("reportPurchases", "purchaseReport", function (el) {
    el.innerHTML = rangeBar("pr") + '<div id="repBody"></div>' + reportActions(t("purchaseReport"), null, null, null, true);
    var pr = null;
    function draw() {
      var rPr = getRange("pr"); pr = H.purchaseReport(D(), rPr.from, rPr.to, { branchId: branchId() });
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
    function prLines() {
      var lines = [{ l: "মোট ক্রয় (" + fmt(pr.count) + "টি)", r: money(pr.total), bold: true }, { l: "পরিশোধিত", r: money(pr.paid) }, { l: "বকেয়া", r: money(pr.due), bold: true }, { l: "ক্রয় রিটার্ন", r: money(pr.returnsTotal) }, { sep: true },
        { cols: [{ t: "নম্বর", w: 0.15 }, { t: "তারিখ", w: 0.13 }, { t: "সরবরাহকারী", w: 0.24 }, { t: "মোট", w: 0.16, align: "right" }, { t: "পরিশোধিত", w: 0.16, align: "right" }, { t: "বকেয়া", w: 0.16, align: "right" }], bold: true }];
      (pr.rows || []).forEach(function (r) { lines.push({ cols: [{ t: r.no, w: 0.15 }, { t: r.d, w: 0.13 }, { t: r.who, w: 0.24 }, { t: money(r.total), w: 0.16, align: "right" }, { t: money(r.paid), w: 0.16, align: "right" }, { t: money(r.due), w: 0.16, align: "right" }] }); });
      return lines;
    }
    function prPaper() {
      return paperWrap(t("purchaseReport"), rangeSub("pr"),
        tableHTML([{ t: "নম্বর" }, { t: t("date") }, { t: "সরবরাহকারী" }, { t: "পণ্য", num: true }, { t: "খরচ", num: true }, { t: t("total"), num: true }, { t: t("paid"), num: true }, { t: t("due"), num: true }],
          (pr.rows || []).map(function (r) { return "<tr><td>" + esc(r.no) + "</td><td>" + esc(r.d) + "</td><td>" + esc(r.who) + '</td><td class="num">' + money(r.items) + '</td><td class="num">' + money(r.costs) + '</td><td class="num">' + money(r.total) + '</td><td class="num">' + money(r.paid) + '</td><td class="num">' + money(r.due) + "</td></tr>"; }),
          '<tr class="total"><td colspan="3">' + t("total") + '</td><td class="num">' + money(pr.items) + '</td><td class="num">' + money(pr.costs) + '</td><td class="num">' + money(pr.total) + '</td><td class="num">' + money(pr.paid) + '</td><td class="num">' + money(pr.due) + "</td></tr>"));
    }
    bindReportActions(el, t("purchaseReport"), prLines, prPaper, "purchase-report.pdf", function () {
      var out = [[{ v: t("purchaseReport"), bold: true }], [{ v: rangeSub("pr") }], [],
        [{ v: "নম্বর", bold: true }, { v: "তারিখ", bold: true }, { v: "সরবরাহকারী", bold: true }, { v: "পণ্য", bold: true }, { v: "খরচ", bold: true }, { v: "মোট", bold: true }, { v: "পরিশোধিত", bold: true }, { v: "বকেয়া", bold: true }]];
      (pr.rows || []).forEach(function (r) { out.push([r.no, r.d, r.who, num(r.items), num(r.costs), num(r.total), num(r.paid), num(r.due)]); });
      out.push([{ v: "মোট", bold: true }, "", "", { v: num(pr.items), bold: true }, { v: num(pr.costs), bold: true }, { v: num(pr.total), bold: true }, { v: num(pr.paid), bold: true }, { v: num(pr.due), bold: true }]);
      return { filename: "purchase-report.xlsx", sheets: [{ name: "ক্রয় রিপোর্ট", rows: out, widths: [16, 14, 26, 14, 14, 14, 14, 14] }] };
    });
  });
  /* v1.0.13: শাখা তুলনা রিপোর্ট */
  screen("reportBranches", "শাখা তুলনা রিপোর্ট", function (el) {
    if (!can("report", 1)) { el.innerHTML = '<div class="alert bad">রিপোর্ট দেখার অনুমতি নেই।</div>'; return; }
    if (!H.hasBranches(D())) { el.innerHTML = '<div class="card"><p class="empty">শাখা নেই — এই রিপোর্ট শাখা থাকলেই কাজ করে।</p></div>'; return; }
    el.innerHTML = rangeBar("bc") + '<div id="repBody"></div>' + reportActions("শাখা তুলনা রিপোর্ট", null, null, null, true);
    var cmp = null;
    function metrics() { return [["বিক্রি", "sales"], ["বিল", "salesCount"], ["লাভ", "profit"], ["খরচ", "expenses"], ["পাওনা বকেয়া", "receivable"], ["দেনা বকেয়া", "payable"], ["স্টক মূল্য", "stockVal"]]; }
    function draw() {
      var r = getRange("bc");
      cmp = H.branchComparison(D(), r.from, r.to, { branchScope: S.allowedBranchIds() });
      var cols = cmp.rows.concat(cmp.branchScope ? [cmp.total] : [cmp.common, cmp.total]);
      el.querySelector("#repBody").innerHTML = '<div class="card"><h3>শাখা তুলনা</h3>' +
        tableHTML([{ t: "বিষয়" }].concat(cols.map(function (c) { return { t: c.name, num: true }; })),
          metrics().map(function (mm) {
            return "<tr><td>" + mm[0] + "</td>" + cols.map(function (c) { return '<td class="num">' + (mm[1] === "salesCount" ? fmt(c[mm[1]]) : money(c[mm[1]])) + "</td>"; }).join("") + "</tr>";
          })) +
        '<p class="small muted">শাখা বাছা না-থাকা খরচ "সাধারণ খরচ" কলামে আলাদা থাকে — কোনো শাখার লাভে ঢোকে না। শাখার লাভের যোগ থেকে সাধারণ খরচ বাদ দিলেই মিলিত লাভ মেলে।</p></div>';
    }
    draw();
    bindRange(el, "bc", draw);
    function bcLines() {
      var cols = cmp.rows.concat(cmp.branchScope ? [cmp.total] : [cmp.common, cmp.total]);
      var lines = [{ l: "শাখা তুলনা", r: rangeSub("bc"), bold: true }, { sep: true }];
      metrics().forEach(function (mm) {
        lines.push({ l: mm[0], r: cols.map(function (c) { return c.name + ": " + (mm[1] === "salesCount" ? fmt(c[mm[1]]) : money(c[mm[1]])); }).join(" • ") });
      });
      return lines;
    }
    function bcPaper() {
      var cols = cmp.rows.concat(cmp.branchScope ? [cmp.total] : [cmp.common, cmp.total]);
      return paperWrap("শাখা তুলনা রিপোর্ট", rangeSub("bc"),
        tableHTML([{ t: "বিষয়" }].concat(cols.map(function (c) { return { t: c.name, num: true }; })),
          metrics().map(function (mm) { return "<tr><td>" + mm[0] + "</td>" + cols.map(function (c) { return '<td class="num">' + (mm[1] === "salesCount" ? fmt(c[mm[1]]) : money(c[mm[1]])) + "</td>"; }).join("") + "</tr>"; })));
    }
    bindReportActions(el, "শাখা তুলনা রিপোর্ট", bcLines, bcPaper, "branch-comparison.pdf", function () {
      var cols = cmp.rows.concat(cmp.branchScope ? [cmp.total] : [cmp.common, cmp.total]);
      var out = [[{ v: "শাখা তুলনা রিপোর্ট", bold: true }], [{ v: rangeSub("bc") }], [], [{ v: "বিষয়", bold: true }].concat(cols.map(function (c) { return { v: c.name, bold: true }; }))];
      metrics().forEach(function (mm) { out.push([mm[0]].concat(cols.map(function (c) { return num(c[mm[1]]); }))); });
      return { filename: "branch-comparison.xlsx", sheets: [{ name: "শাখা তুলনা", rows: out, widths: [22].concat(cols.map(function () { return 18; })) }] };
    });
  });
  /* v1.0.13: কর্মীভিত্তিক বিক্রয় রিপোর্ট */
  screen("reportEmployees", "কর্মীভিত্তিক বিক্রয়", function (el) {
    if (!can("report", 1)) { el.innerHTML = '<div class="alert bad">রিপোর্ট দেখার অনুমতি নেই।</div>'; return; }
    el.innerHTML = rangeBar("es") + '<div id="repBody"></div>' + reportActions("কর্মীভিত্তিক বিক্রয়", null, null, null, true);
    var es = null;
    function draw() {
      var r = getRange("es");
      es = H.employeeSales(D(), r.from, r.to, { branchId: branchId() });
      el.querySelector("#repBody").innerHTML = '<div class="card"><h3>কর্মীভিত্তিক বিক্রয়</h3>' +
        tableHTML([{ t: "কর্মী" }, { t: "শাখা" }, { t: "বিল", num: true }, { t: "বিক্রি", num: true }, { t: "লাভ", num: true }],
          es.rows.map(function (x) { return "<tr><td>" + esc(x.name) + "</td><td>" + esc(x.branch) + '</td><td class="num">' + fmt(x.count) + '</td><td class="num">' + money(x.total) + '</td><td class="num">' + money(x.profit) + "</td></tr>"; }),
          '<tr class="total"><td colspan="2">মোট</td><td class="num">' + fmt(es.total.count) + '</td><td class="num">' + money(es.total.total) + '</td><td class="num">' + money(es.total.profit) + "</td></tr>") +
        '<p class="small muted">"—" মানে ওই ইনভয়েজে কে বানিয়েছেন তার রেকর্ড নেই (v1.0.13-এর আগের ইনভয়েজ)।</p></div>';
    }
    draw();
    bindRange(el, "es", draw);
    function esLines() {
      var lines = [{ cols: [{ t: "কর্মী", w: 0.28 }, { t: "শাখা", w: 0.22 }, { t: "বিল", w: 0.12, align: "right" }, { t: "বিক্রি", w: 0.19, align: "right" }, { t: "লাভ", w: 0.19, align: "right" }], bold: true }];
      es.rows.forEach(function (x) { lines.push({ cols: [{ t: x.name, w: 0.28 }, { t: x.branch, w: 0.22 }, { t: fmt(x.count), w: 0.12, align: "right" }, { t: money(x.total), w: 0.19, align: "right" }, { t: money(x.profit), w: 0.19, align: "right" }] }); });
      lines.push({ sep: true });
      lines.push({ l: "মোট", r: money(es.total.total), bold: true });
      return lines;
    }
    function esPaper() {
      return paperWrap("কর্মীভিত্তিক বিক্রয়", rangeSub("es"),
        tableHTML([{ t: "কর্মী" }, { t: "শাখা" }, { t: "বিল", num: true }, { t: "বিক্রি", num: true }, { t: "লাভ", num: true }],
          es.rows.map(function (x) { return "<tr><td>" + esc(x.name) + "</td><td>" + esc(x.branch) + '</td><td class="num">' + fmt(x.count) + '</td><td class="num">' + money(x.total) + '</td><td class="num">' + money(x.profit) + "</td></tr>"; }),
          '<tr class="total"><td colspan="2">মোট</td><td class="num">' + fmt(es.total.count) + '</td><td class="num">' + money(es.total.total) + '</td><td class="num">' + money(es.total.profit) + "</td></tr>"));
    }
    bindReportActions(el, "কর্মীভিত্তিক বিক্রয়", esLines, esPaper, "employee-sales.pdf", function () {
      var out = [[{ v: "কর্মীভিত্তিক বিক্রয়", bold: true }], [{ v: rangeSub("es") }], [], [{ v: "কর্মী", bold: true }, { v: "শাখা", bold: true }, { v: "বিল", bold: true }, { v: "বিক্রি", bold: true }, { v: "লাভ", bold: true }]];
      es.rows.forEach(function (x) { out.push([x.name, x.branch, x.count, num(x.total), num(x.profit)]); });
      out.push([{ v: "মোট", bold: true }, "", { v: es.total.count, bold: true }, { v: num(es.total.total), bold: true }, { v: num(es.total.profit), bold: true }]);
      return { filename: "employee-sales.xlsx", sheets: [{ name: "কর্মী বিক্রয়", rows: out, widths: [28, 22, 12, 16, 16] }] };
    });
  });
  screen("reportStock", "stockReport", function (el) { go("stock", {}, true); });

  /* ================= অর্ডারের তালিকা (v1.0.27 K) =================
   * কম স্টক / শূন্য-স্টক-কিন্তু-সাম্প্রতিক-বিক্রি পণ্য, শেষ সরবরাহকারী
   * অনুযায়ী দলবদ্ধ। WhatsApp লিংক শুধু খোলে — পাঠানো মালিকের হাতে। */
  var reorderSel = {}, reorderCombined = false;
  /* v1.0.29 (খ৩): হাতে যোগ করা অর্ডার-লাইন (শুধু এই পর্দার তালিকার
   * জন্য — পণ্যের আসল তথ্য বদলায় না)। */
  var reorderManual = [], reorderManualSeq = 0;
  function reorderScope() { return reorderCombined ? S.allowedBranchIds() : branchId(); }
  function reorderSelOf(r) {
    var key = r._key || r.name;
    if (!reorderSel[key]) reorderSel[key] = { include: true, qty: r.suggested };
    return reorderSel[key];
  }
  screen("reportReorder", "অর্ডারের তালিকা", function (el) {
    if (!can("report", 1)) { el.innerHTML = '<div class="alert bad">রিপোর্ট দেখার অনুমতি নেই।</div>'; return; }
    var rl = H.reorderList(D(), reorderScope());
    el.innerHTML =
      '<p class="small muted">যেসব পণ্যের স্টক কমের সীমায় নেমেছে, আর যেগুলোর স্টক শেষ কিন্তু শেষ ৯০ দিনে বিক্রি হয়েছে — সেগুলোর অর্ডারের তালিকা। পরিমাণ বদলানো যায়, টিক তুলে বাদও দেওয়া যায়।</p>' +
      (H.hasBranches(D()) ? '<div class="switch-row"><div class="grow">সব শাখা মিলিয়ে স্টক ধরুন</div><label class="switch"><input type="checkbox" id="roCombined"' + (reorderCombined ? " checked" : "") + '><span class="tr"></span></label></div>' : "") +
      '<div class="acts"><button type="button" class="btn ghost sm" id="roAll">সব নিন</button>' +
      '<button type="button" class="btn ghost sm" id="roNone">সব বাদ</button>' +
      '<button type="button" class="btn ghost sm" id="roReset">আগের মতো করুন</button></div>' +
      '<div class="card"><h3>হাতে পণ্য যোগ করুন</h3>' +
      '<div class="row"><label style="flex:2 1 180px">পণ্য<input id="roAddName" list="roProducts" placeholder="পণ্যের নাম" autocomplete="off"></label>' +
      '<label>পরিমাণ<input id="roAddQty" type="number" min="0" step="any" value="1"></label>' +
      '<label>সরবরাহকারী<select id="roAddSup"><option value="">সরবরাহকারী ঠিক হয়নি</option>' +
      scanSuppliers().map(function (sp) { return '<option value="' + esc(sp.name) + '">' + esc(sp.name) + "</option>"; }).join("") +
      "</select></label></div>" +
      '<datalist id="roProducts">' + (D().k || []).filter(function (p) { return p && p.n && !p.archived; }).map(function (p) { return '<option value="' + esc(p.n) + '">'; }).join("") + "</datalist>" +
      '<div class="acts"><button type="button" class="btn ghost sm" id="roAdd">＋ তালিকায় যোগ করুন</button></div></div>' +
      '<div id="roBody"></div>' +
      reportActions("অর্ডারের তালিকা", null, null, null, true);
    function groupSel(g) {
      /* reorderText নাম ধরে sel খোঁজে — হাতে যোগ সারির tick/পরিমাণও
       * যাতে লেখা/WhatsApp-এ ঠিক যায়, দল অনুযায়ী নাম-ম্যাপ বানানো হয় */
      var m = {};
      g.rows.forEach(function (r) { m[r.name] = reorderSelOf(r); });
      return m;
    }
    function injectManual() {
      reorderManual.forEach(function (m) {
        var pr = H.prod(D(), m.name) || {};
        var lr = H.lastPurchaseRate(D(), m.name, {});
        var row = {
          name: m.name, _key: "manual:" + m.id, manual: true, manualId: m.id,
          category: pr.category || "", brand: pr.brand || "", unit: pr.unit || "",
          stock: H.stockOf(D(), m.name, reorderScope()), min: num(pr.min),
          suggested: m.qty, lastRate: lr && lr.rate > 0 ? lr.rate : num(pr.cp),
          supplier: m.supplier || "", reason: "manual"
        };
        var g = rl.groups.find(function (x) { return (x.supplier || "") === (m.supplier || ""); });
        if (!g) {
          var party = (D().parties || []).find(function (p) { return H.nk(p.name || "") === H.nk(m.supplier || ""); });
          g = { supplier: m.supplier || "", label: m.supplier || "সরবরাহকারী ঠিক হয়নি", ph: party ? (party.ph || "") : "", rows: [] };
          rl.groups.push(g);
        }
        g.rows.push(row);
        rl.rows.push(row);
      });
    }
    function draw() {
      rl = H.reorderList(D(), reorderScope());
      injectManual();
      var body = $("#roBody", el);
      if (!rl.rows.length) {
        body.innerHTML = '<div class="card"><p class="empty">অর্ডার করার মতো পণ্য নেই — সব পণ্যের স্টক ঠিক আছে। দরকার হলে উপরে “হাতে পণ্য যোগ করুন” দিয়ে যোগ করুন।</p></div>';
        return;
      }
      body.innerHTML = rl.groups.map(function (g, gi) {
        var txt = H.reorderText(D(), g, groupSel(g));
        var wa = g.ph ? '<a class="btn sm accent" data-ro-wa="' + gi + '" href="' + esc(H.whatsappLink(g.ph, txt)) + '" target="_blank" rel="noopener">WhatsApp-এ পাঠান</a>'
          : '<button type="button" class="btn sm" disabled>WhatsApp</button> <span class="small muted">সরবরাহকারীর মোবাইল নম্বর নেই — পক্ষের তথ্যে নম্বর যোগ করুন</span>';
        return '<div class="card"><h3>' + esc(g.label) + (g.ph ? ' <span class="small muted">' + esc(g.ph) + "</span>" : "") + "</h3>" +
          tableHTML([{ t: "ক্রমিক" }, { t: "নিন" }, { t: "পণ্য" }, { t: "স্টক", num: true }, { t: "সীমা", num: true }, { t: "অর্ডার পরিমাণ", num: true }, { t: "শেষ দাম", num: true }, { t: "লাইন মোট", num: true }],
            g.rows.map(function (r, ri) {
              var s = reorderSelOf(r);
              var key = r._key || r.name;
              return '<tr><td class="num">' + fmt(ri + 1) + '</td><td><input type="checkbox" data-ro-inc="' + esc(key) + '"' + (s.include ? " checked" : "") + '></td>' +
                "<td><b>" + esc(r.name) + "</b>" + (r.manual ? ' <span class="badge">হাতে যোগ</span>' : "") + ((r.category || r.brand) ? '<div class="small muted">' + esc([r.category, r.brand].filter(Boolean).join(" • ")) + "</div>" : "") +
                (r.reason === "zero-recent" ? '<div class="small bad">স্টক শেষ — শেষ বিক্রি ' + esc(r.lastSaleDate) + "</div>" : "") + "</td>" +
                '<td class="num">' + fmt(r.stock) + (r.unit ? " " + esc(r.unit) : "") + '</td><td class="num">' + (r.min > 0 ? fmt(r.min) : "—") + "</td>" +
                '<td class="num"><input type="number" min="0" step="any" style="width:84px" data-ro-qty="' + esc(key) + '" value="' + esc(s.qty) + '"></td>' +
                '<td class="num">' + (r.lastRate > 0 ? money(r.lastRate) : "—") +
                (r.manual ? ' <button type="button" class="btn ghost sm" data-ro-del="' + esc(r.manualId) + '">✕</button>' : "") + "</td>" +
                '<td class="num"><b>' + (r.lastRate > 0 ? money(H.round2(num(s.qty) * r.lastRate)) : "—") + "</b></td></tr>";
            })) +
          '<div class="acts" style="margin-top:8px">' + wa +
          '<button type="button" class="btn ghost sm" data-ro-copy="' + gi + '">লেখা কপি করুন</button>' +
          '<button type="button" class="btn ghost sm" data-ro-pdf="' + gi + '">এই দলের PDF</button></div>' +
          '<p class="small muted">WhatsApp বোতামে চাপ দিলে লেখা বসানো অবস্থায় WhatsApp খুলবে — পাঠানো আপনার হাতে, অ্যাপ নিজে পাঠায় না।</p></div>';
      }).join("");
      $all("[data-ro-inc]", body).forEach(function (cb) {
        cb.onchange = function () { reorderSel[cb.getAttribute("data-ro-inc")].include = cb.checked; draw(); };
      });
      $all("[data-ro-qty]", body).forEach(function (inp) {
        inp.onchange = function () { reorderSel[inp.getAttribute("data-ro-qty")].qty = num(inp.value); draw(); };
      });
      $all("[data-ro-del]", body).forEach(function (b) {
        b.onclick = function () {
          var id = b.getAttribute("data-ro-del");
          reorderManual = reorderManual.filter(function (m) { return String(m.id) !== String(id); });
          delete reorderSel["manual:" + id];
          draw();
        };
      });
      $all("[data-ro-copy]", body).forEach(function (b) {
        b.onclick = function () {
          var g = rl.groups[num(b.getAttribute("data-ro-copy"))];
          var txt = H.reorderText(D(), g, groupSel(g));
          if (root.Native && Native.copyText) Native.copyText(txt).then(function () { toast("অর্ডারের লেখা কপি হয়েছে ✔"); }).catch(function () { toast("কপি হয়নি", true); });
          else toast("কপি হয়নি", true);
        };
      });
      $all("[data-ro-pdf]", body).forEach(function (b) {
        b.onclick = function () {
          var g = rl.groups[num(b.getAttribute("data-ro-pdf"))];
          pdfDownload("অর্ডারের তালিকা — " + g.label, reorderGroupLines(g), "reorder-" + (g.supplier || "supplier") + ".pdf");
        };
      });
    }
    function reorderGroupLines(g) {
      var lines = [{ l: "সরবরাহকারী", r: g.label, bold: true }, { l: "তারিখ", r: today() }, { sep: true }];
      g.rows.forEach(function (r) {
        var s = reorderSelOf(r);
        if (!s.include || !(num(s.qty) > 0)) return;
        lines.push({ l: r.name, r: fmt(s.qty) + (r.unit ? " " + r.unit : "") });
      });
      return lines;
    }
    function roLines() {
      var lines = [{ l: "তারিখ", r: today(), bold: true }];
      rl.groups.forEach(function (g) {
        lines.push({ sep: true }); lines.push({ l: g.label, r: g.ph || "", bold: true });
        g.rows.forEach(function (r) {
          var s = reorderSelOf(r);
          if (!s.include || !(num(s.qty) > 0)) return;
          lines.push({ l: r.name + (r.lastRate > 0 ? " (শেষ দাম " + money(r.lastRate) + ")" : ""), r: fmt(s.qty) + (r.unit ? " " + r.unit : "") });
        });
      });
      return lines;
    }
    function roPaper() {
      return paperWrap("অর্ডারের তালিকা", "তারিখ: " + today() + (reorderCombined ? " • সব শাখা মিলিয়ে" : ""),
        rl.groups.map(function (g) {
          return "<h3>" + esc(g.label) + (g.ph ? " (" + esc(g.ph) + ")" : "") + "</h3>" +
            tableHTML([{ t: "পণ্য" }, { t: "স্টক", num: true }, { t: "অর্ডার পরিমাণ", num: true }, { t: "শেষ দাম", num: true }],
              g.rows.filter(function (r) { var s = reorderSelOf(r); return s.include && num(s.qty) > 0; }).map(function (r) {
                return "<tr><td>" + esc(r.name) + '</td><td class="num">' + fmt(r.stock) + '</td><td class="num">' + fmt(reorderSelOf(r).qty) + (r.unit ? " " + esc(r.unit) : "") + '</td><td class="num">' + (r.lastRate > 0 ? money(r.lastRate) : "—") + "</td></tr>";
              }));
        }).join(""));
    }
    draw();
    /* ক৭: সব নিন / সব বাদ / আগের মতো করুন (tick+পরিমাণ হিসাবের ডিফল্টে) */
    $("#roAll", el).onclick = function () {
      rl.rows.forEach(function (r) { reorderSelOf(r).include = true; });
      draw();
    };
    $("#roNone", el).onclick = function () {
      rl.rows.forEach(function (r) { reorderSelOf(r).include = false; });
      draw();
    };
    $("#roReset", el).onclick = function () {
      reorderSel = {};
      draw();
      toast("টিক ও পরিমাণ আগের মতো করা হয়েছে");
    };
    /* খ৩: হাতে পণ্য যোগ — সরবরাহকারীর দলে (বা ঠিক-হয়নি দলে) ঢোকে;
     * কপি/WhatsApp/PDF/Excel সব আউটপুটেই থাকে। */
    $("#roAdd", el).onclick = function () {
      var name = H.nm(val(el, "#roAddName"));
      var qty = numVal(el, "#roAddQty");
      var sup = val(el, "#roAddSup");
      if (!name) { toast("পণ্যের নাম দিন", true); return; }
      if (!(qty > 0)) { toast("পরিমাণ দিন (০-এর বেশি)", true); return; }
      name = H.canon(name, H.prodNames(D())) || name;
      var same = reorderManual.find(function (m) { return H.nk(m.name) === H.nk(name) && (m.supplier || "") === sup; });
      if (same) {
        same.qty = H.round2(same.qty + qty);
        var s0 = reorderSel["manual:" + same.id];
        if (s0) { s0.qty = same.qty; s0.include = true; }
      } else {
        reorderManual.push({ id: ++reorderManualSeq, name: name, qty: qty, supplier: sup });
      }
      $("#roAddName", el).value = "";
      draw();
      toast("তালিকায় যোগ হয়েছে: " + name);
    };
    var comb = $("#roCombined", el);
    if (comb) comb.onchange = function () { reorderCombined = comb.checked; draw(); };
    bindReportActions(el, "অর্ডারের তালিকা", roLines, roPaper, "reorder-list.pdf", function () {
      var out = [[{ v: "অর্ডারের তালিকা", bold: true }], [{ v: "তারিখ: " + today() }], []];
      rl.groups.forEach(function (g) {
        out.push([{ v: g.label, bold: true }, { v: g.ph || "" }]);
        out.push([{ v: "পণ্য", bold: true }, { v: "ক্যাটাগরি", bold: true }, { v: "ব্র্যান্ড", bold: true }, { v: "স্টক", bold: true }, { v: "সীমা", bold: true }, { v: "অর্ডার পরিমাণ", bold: true }, { v: "শেষ দাম", bold: true }]);
        g.rows.forEach(function (r) {
          var s = reorderSelOf(r);
          if (!s.include || !(num(s.qty) > 0)) return;
          out.push([r.name, r.category || "", r.brand || "", num(r.stock), num(r.min), num(s.qty), num(r.lastRate)]);
        });
        out.push([]);
      });
      return { filename: "reorder-list.xlsx", sheets: [{ name: "অর্ডারের তালিকা", rows: out, widths: [30, 16, 16, 12, 12, 14, 14] }] };
    });
  });

  /* ================= দ্রুত/ধীর বিক্রি (v1.0.27 L) ================= */
  var velState = { days: 30, cat: "", brand: "" };
  screen("reportVelocity", "দ্রুত/ধীর বিক্রি", function (el) {
    if (!can("report", 1)) { el.innerHTML = '<div class="alert bad">রিপোর্ট দেখার অনুমতি নেই।</div>'; return; }
    var cats = {}, brands = {};
    (D().k || []).forEach(function (p) { if (p.category) cats[p.category] = 1; if (p.brand) brands[p.brand] = 1; });
    el.innerHTML =
      '<div class="row"><label>সময়কাল<select id="velDays"><option value="30"' + (velState.days === 30 ? " selected" : "") + '>৩০ দিন</option><option value="90"' + (velState.days === 90 ? " selected" : "") + ">৯০ দিন</option></select></label>" +
      '<label>ক্যাটাগরি<select id="velCat"><option value="">সব ক্যাটাগরি</option>' + Object.keys(cats).sort().map(function (c) { return '<option value="' + esc(c) + '"' + (velState.cat === c ? " selected" : "") + ">" + esc(c) + "</option>"; }).join("") + "</select></label>" +
      '<label>ব্র্যান্ড<select id="velBrand"><option value="">সব ব্র্যান্ড</option>' + Object.keys(brands).sort().map(function (b) { return '<option value="' + esc(b) + '"' + (velState.brand === b ? " selected" : "") + ">" + esc(b) + "</option>"; }).join("") + "</select></label></div>" +
      '<div class="acts" id="velClearWrap"></div>' +
      '<div id="velBody"></div>' +
      reportActions("দ্রুত/ধীর বিক্রি", null, null, null, true);
    var vel = null;
    function filtered() {
      return vel.rows.filter(function (r) {
        return (!velState.cat || r.category === velState.cat) && (!velState.brand || r.brand === velState.brand);
      });
    }
    function velFilterActive() { return !!(velState.cat || velState.brand); }
    function clearVelFilter() {
      velState.cat = ""; velState.brand = "";
      var c = $("#velCat", el), b = $("#velBrand", el);
      if (c) c.value = ""; if (b) b.value = "";
      draw();
    }
    function draw() {
      vel = H.productVelocity(D(), branchId(), velState.days);
      var rows = filtered();
      /* ক৩: ফিল্টার চালু থাকলে এক চাপে মোছার বাটন */
      $("#velClearWrap", el).innerHTML = velFilterActive()
        ? '<span class="small muted">ফিল্টার চালু: ' + esc([velState.cat ? "ক্যাটাগরি: " + velState.cat : "", velState.brand ? "ব্র্যান্ড: " + velState.brand : ""].filter(Boolean).join(" • ")) + '</span>' +
          '<button type="button" class="btn ghost sm" id="velClear">ফিল্টার মুছুন</button>'
        : "";
      var vcBtn = $("#velClear", el);
      if (vcBtn) vcBtn.onclick = clearVelFilter;
      if (!rows.length) {
        $("#velBody", el).innerHTML = '<div class="card"><p class="empty">' +
          (velFilterActive()
            ? "এই ফিল্টারে কোনো পণ্য মেলেনি — ক্যাটাগরি/ব্র্যান্ড বদলে দেখুন, বা ফিল্টার মুছে সব পণ্য দেখুন।"
            : "কোনো পণ্য নেই।") + "</p>" +
          (velFilterActive() ? '<div class="acts"><button type="button" class="btn ghost sm" id="velClear2">ফিল্টার মুছুন</button></div>' : "") +
          "</div>";
        var vc2 = $("#velClear2", el);
        if (vc2) vc2.onclick = clearVelFilter;
        return;
      }
      $("#velBody", el).innerHTML = '<div class="card"><h3>দ্রুত/ধীর বিক্রি — শেষ ' + fmt(vel.days) + " দিন (" + esc(vel.from) + " → " + esc(vel.to) + ")</h3>" +
        tableHTML([{ t: "পণ্য" }, { t: "বিক্রি (পরিমাণ)", num: true }, { t: "আয়", num: true }, { t: "শেষ বিক্রি", num: true }, { t: "স্টক", num: true }, { t: "স্টক চলবে (দিন)", num: true }],
          rows.map(function (r) {
            return '<tr data-vel-prod="' + esc(r.name) + '" style="cursor:pointer"><td><b>' + esc(r.name) + "</b>" + ((r.category || r.brand) ? '<div class="small muted">' + esc([r.category, r.brand].filter(Boolean).join(" • ")) + "</div>" : "") +
              (r.zeroSale ? ' <span class="badge warn">বিক্রি হয়নি</span>' : "") + "</td>" +
              '<td class="num">' + fmt(r.qty) + (r.unit ? " " + esc(r.unit) : "") + '</td><td class="num">' + money(r.revenue) + '</td><td class="num">' + esc(r.lastSaleDate || "—") + '</td><td class="num">' + fmt(r.stock) + '</td><td class="num">' + (r.daysOfStock == null ? "—" : fmt(r.daysOfStock)) + "</td></tr>";
          })) +
        '<p class="small muted">বিক্রি না-হওয়া পণ্যও তালিকার নিচে থাকে — কোনো সারি লুকানো হয় না। "স্টক চলবে" = বর্তমান স্টক ÷ দৈনিক বিক্রির গতি। সারিতে চাপ দিলে ওই পণ্যের স্টক বিবরণ খুলবে।</p></div>';
      /* খ৫: সারিতে চাপ → স্টক বিবরণ */
      $all("[data-vel-prod]", el).forEach(function (tr) {
        tr.onclick = function () { go("stockDetail", { name: tr.getAttribute("data-vel-prod") }); };
      });
    }
    function velLines() {
      var lines = [{ l: "সময়কাল", r: "শেষ " + vel.days + " দিন (" + vel.from + " → " + vel.to + ")", bold: true }, { sep: true }];
      filtered().forEach(function (r) {
        lines.push({ l: r.name + (r.zeroSale ? " (বিক্রি হয়নি)" : ""), r: fmt(r.qty) + " • " + money(r.revenue) + " • স্টক " + fmt(r.stock) + (r.daysOfStock == null ? "" : " • চলবে " + fmt(r.daysOfStock) + " দিন") });
      });
      return lines;
    }
    function velPaper() {
      return paperWrap("দ্রুত/ধীর বিক্রি", "শেষ " + vel.days + " দিন (" + vel.from + " → " + vel.to + ")",
        tableHTML([{ t: "পণ্য" }, { t: "বিক্রি", num: true }, { t: "আয়", num: true }, { t: "শেষ বিক্রি", num: true }, { t: "স্টক", num: true }, { t: "স্টক চলবে", num: true }],
          filtered().map(function (r) {
            return "<tr><td>" + esc(r.name) + (r.zeroSale ? " (বিক্রি হয়নি)" : "") + '</td><td class="num">' + fmt(r.qty) + '</td><td class="num">' + money(r.revenue) + '</td><td class="num">' + esc(r.lastSaleDate || "—") + '</td><td class="num">' + fmt(r.stock) + '</td><td class="num">' + (r.daysOfStock == null ? "—" : fmt(r.daysOfStock) + " দিন") + "</td></tr>";
          })));
    }
    draw();
    $("#velDays", el).onchange = function () { velState.days = num(this.value) || 30; draw(); };
    $("#velCat", el).onchange = function () { velState.cat = this.value; draw(); };
    $("#velBrand", el).onchange = function () { velState.brand = this.value; draw(); };
    bindReportActions(el, "দ্রুত/ধীর বিক্রি", velLines, velPaper, "velocity-report.pdf", function () {
      var out = [[{ v: "দ্রুত/ধীর বিক্রি", bold: true }], [{ v: "শেষ " + vel.days + " দিন (" + vel.from + " → " + vel.to + ")" }], [],
        [{ v: "পণ্য", bold: true }, { v: "ক্যাটাগরি", bold: true }, { v: "ব্র্যান্ড", bold: true }, { v: "বিক্রি (পরিমাণ)", bold: true }, { v: "আয়", bold: true }, { v: "শেষ বিক্রি", bold: true }, { v: "স্টক", bold: true }, { v: "স্টক চলবে (দিন)", bold: true }]];
      filtered().forEach(function (r) { out.push([r.name, r.category || "", r.brand || "", num(r.qty), num(r.revenue), r.lastSaleDate || "", num(r.stock), r.daysOfStock == null ? "" : num(r.daysOfStock)]); });
      return { filename: "velocity-report.xlsx", sheets: [{ name: "দ্রুত-ধীর বিক্রি", rows: out, widths: [30, 16, 16, 14, 14, 14, 12, 14] }] };
    });
  });

  /* ================= ডেলিভারি হিসাব (v1.0.10) =================
   * ক্রেতার বকেয়া ক্রেতার কাছেই থাকে; এই পেজ একই বকেয়ার কুরিয়ারভিত্তিক
   * দৃশ্য (দ্বিগুণ গণনা নেই)। "টাকা পেলাম" বিল ধরে ধরে মেলে। */
  screen("deliveryAccounts", "deliveryAccounts", function (el) {
    if (!canViewDelivery()) { el.innerHTML = '<div class="alert bad">ডেলিভারি হিসাব দেখার অনুমতি নেই।</div>'; return; }
    var da = H.deliveryAccounts(D(), { branchId: branchId() });
    el.innerHTML =
      '<div class="grid2"><div class="stat accent"><div class="lb">মোট আটকে আছে</div><div class="vl">' + money(da.totalStuck) + '</div><div class="sub">' + fmt(da.totalPendingCount) + 'টি বিল</div></div>' +
      '<div class="stat"><div class="lb">মোট পেয়েছি</div><div class="vl">' + money(da.totalSettled) + '</div><div class="sub">কুরিয়ার/ডেলিভারি ম্যান থেকে</div></div></div>' +
      '<p class="small muted">ক্রেতার বকেয়া ক্রেতার হিসাবেই আছে — এখানে শুধু দেখা যাচ্ছে কোন কুরিয়ার/ডেলিভারি ম্যানের কাছে কত টাকা আটকে আছে। টাকা পেলে বিল ধরে "টাকা পেলাম" দিলে ওই বিলের বকেয়া মিলবে।</p>' +
      (da.accounts.length ? da.accounts.map(function (a) {
        return '<div class="list-item" data-dacct="' + esc(a.key) + '"><div class="grow">' +
          '<div class="t1">🚚 ' + esc(a.label) + '</div>' +
          '<div class="t2">' + esc(a.subtitle || "") + " • আটকে থাকা বিল " + fmt(a.pendingCount) + "টি • পেয়েছি " + money(a.settledAmount) + "</div></div>" +
          (a.pendingAmount > 0.004 ? '<span class="badge warn">আটকে ' + money(a.pendingAmount) + "</span>" : '<span class="badge ok">মেলানো</span>') +
          "</div>";
      }).join("") : '<p class="empty">কুরিয়ারের কোনো বিল নেই। বিক্রয় ইনভয়েজে ডেলিভারির ধরন বাছলেই বিল এখানে আসবে।</p>');
    $all("[data-dacct]", el).forEach(function (n) {
      n.onclick = function () { go("deliveryAccount", { key: n.getAttribute("data-dacct") }); };
    });
  });
  screen("deliveryAccount", function (p) {
    var a = p && p.key ? H.deliveryAccountDetail(D(), p.key, { branchId: branchId() }) : null;
    return a ? "🚚 " + a.label : "ডেলিভারি হিসাব";
  }, function (el, params) {
    if (!canViewDelivery()) { el.innerHTML = '<div class="alert bad">ডেলিভারি হিসাব দেখার অনুমতি নেই।</div>'; return; }
    var acct = H.deliveryAccountDetail(D(), params.key, { branchId: branchId() });
    if (!acct) { el.innerHTML = '<div class="alert bad">ডেলিভারি হিসাব পাওয়া যায়নি।</div>'; return; }
    var canSettle = canSettleDelivery();
    var canDelSettle = canSettle && (flag("del") || isOwner());
    function settleMini(list) {
      if (!list || !list.length) return "";
      return '<div class="small muted">' + list.map(function (x) {
        return "পেয়েছি " + money(x.amount) + " (" + esc(x.d) + ", " + esc(x.medium) + ")";
      }).join("<br>") + "</div>";
    }
    el.innerHTML =
      '<div class="grid2"><div class="stat accent"><div class="lb">আটকে আছে</div><div class="vl">' + money(acct.pendingAmount) + '</div><div class="sub">' + fmt(acct.pendingCount) + 'টি বিল</div></div>' +
      '<div class="stat"><div class="lb">মোট পেয়েছি</div><div class="vl">' + money(acct.settledAmount) + '</div><div class="sub">' + esc(acct.subtitle || "") + "</div></div></div>" +
      (canSettle && acct.pendingAmount > 0.004 ? '<button class="btn block accent" id="daLump" type="button">🚚 একসাথে টাকা পেলাম</button>' : "") +
      '<div class="card"><h3>আটকে থাকা বিল</h3>' +
      (acct.pending.length ? acct.pending.map(function (b) {
        return '<div class="list-item" data-dbill="' + esc(b.saleId) + '"><div class="grow">' +
          '<div class="t1">' + esc(b.no) + " — " + esc(b.who || "—") + "</div>" +
          '<div class="t2">' + esc(b.d) + (b.ph ? " • " + esc(b.ph) : "") + " • বিলের মোট " + money(b.total) +
          (b.courierSettled > 0.004 ? " • পেয়েছি " + money(b.courierSettled) : "") + "</div>" + settleMini(b.settlements) + "</div>" +
          '<span class="badge warn">বাকি ' + money(b.outstanding) + "</span>" +
          (canSettle ? '<button type="button" class="btn sm accent" data-dsettle="' + esc(b.saleId) + '">টাকা পেলাম</button>' : "") +
          "</div>";
      }).join("") : '<p class="empty">আটকে থাকা বিল নেই 🎉</p>') + "</div>" +
      '<div class="card"><h3>মেলানো বিল</h3>' +
      (acct.settledBills.length ? acct.settledBills.map(function (b) {
        return '<div class="list-item" data-dbill="' + esc(b.saleId) + '"><div class="grow">' +
          '<div class="t1">' + esc(b.no) + " — " + esc(b.who || "—") + "</div>" +
          '<div class="t2">বিল ' + esc(b.d) + " • পেয়েছি " + money(b.settledAmount) + " (" + esc(b.lastDate) + ", " + esc(b.lastMedium) + ")" +
          (b.refundDue > 0.004 ? ' • <span class="bad">ফেরত দিতে হবে ' + money(b.refundDue) + "</span>" : "") + "</div>" + settleMini(b.settlements) + "</div>" +
          '<span class="badge ok">মেলানো ✔</span></div>';
      }).join("") : '<p class="empty">মেলানো বিল নেই।</p>') + "</div>" +
      '<div class="card"><h3>প্রাপ্তির ইতিহাস</h3>' +
      (acct.settlements.length ? acct.settlements.map(function (x) {
        return '<div class="list-item"><div class="grow"><div class="t1">' + esc(x.no || "") + " — " + money(x.amount) + "</div>" +
          '<div class="t2">' + esc(x.d) + " • " + esc(x.medium) + (x.note ? " • " + esc(x.note) : "") + "</div></div>" +
          (canDelSettle ? '<button type="button" class="btn sm danger" data-dsettle-del="' + esc(x.id) + '">মুছুন</button>' : "") + "</div>";
      }).join("") : '<p class="empty">প্রাপ্তির এন্ট্রি নেই।</p>') + "</div>" +
      reportActions("ডেলিভারি হিসাব — " + acct.label, null, null, null, true);
    var lump = $("#daLump", el);
    if (lump) lump.onclick = function () { deliveryLumpDialog(acct); };
    $all("[data-dbill]", el).forEach(function (n) {
      n.onclick = function () { invoiceDetail("s", n.getAttribute("data-dbill")); };
    });
    $all("[data-dsettle]", el).forEach(function (b) {
      b.onclick = function (e) {
        e.stopPropagation();
        var sale = (D().s || []).find(function (s) { return s.id === b.getAttribute("data-dsettle"); });
        if (sale) deliverySettleDialog(sale);
      };
    });
    $all("[data-dsettle-del]", el).forEach(function (b) {
      b.onclick = function () {
        confirmDlg("এই প্রাপ্তির এন্ট্রি মুছবেন? বিলের বকেয়া আবার ফিরে আসবে এবং ক্যাশ থেকে টাকা কমবে।").then(function (ok) {
          if (!ok) return;
          S.del("dsettle", b.getAttribute("data-dsettle-del")).then(function (res) {
            if (showResult(res, "প্রাপ্তি মুছে ফেলা হয়েছে")) rerender();
          });
        });
      };
    });
    function daLines() {
      var lines = [
        { l: "কুরিয়ার/ডেলিভারি ম্যান", r: acct.label, bold: true },
        { l: "মোট আটকে আছে (" + fmt(acct.pendingCount) + "টি বিল)", r: money(acct.pendingAmount), bold: true },
        { l: "মোট পেয়েছি", r: money(acct.settledAmount) },
        { sep: true },
        { l: "আটকে থাকা বিল", r: "", bold: true },
        { cols: [{ t: "বিল", w: 0.16 }, { t: "তারিখ", w: 0.14 }, { t: "ক্রেতা", w: 0.28 }, { t: "মোট", w: 0.14, align: "right" }, { t: "পেয়েছি", w: 0.14, align: "right" }, { t: "বাকি", w: 0.14, align: "right" }], bold: true }
      ];
      acct.pending.forEach(function (b) {
        lines.push({ cols: [{ t: b.no, w: 0.16 }, { t: b.d, w: 0.14 }, { t: b.who || "—", w: 0.28 }, { t: money(b.total), w: 0.14, align: "right" }, { t: money(b.courierSettled), w: 0.14, align: "right" }, { t: money(b.outstanding), w: 0.14, align: "right" }] });
      });
      lines.push({ sep: true });
      lines.push({ l: "মেলানো বিল", r: "", bold: true });
      acct.settledBills.forEach(function (b) {
        lines.push({ cols: [{ t: b.no, w: 0.16 }, { t: b.lastDate, w: 0.14 }, { t: b.who || "—", w: 0.28 }, { t: money(b.total), w: 0.14, align: "right" }, { t: money(b.settledAmount), w: 0.14, align: "right" }, { t: b.lastMedium, w: 0.14, align: "right" }] });
      });
      lines.push({ sep: true });
      lines.push({ l: "প্রাপ্তির ইতিহাস", r: "", bold: true });
      acct.settlements.forEach(function (x) {
        lines.push({ l: (x.no || "") + " — " + x.d + " (" + x.medium + ")", r: money(x.amount) });
      });
      return lines;
    }
    function daPaper() {
      return paperWrap("ডেলিভারি হিসাব — " + acct.label, "তারিখ: " + today(),
        kv("মোট আটকে আছে", money(acct.pendingAmount)) + kv("মোট পেয়েছি", money(acct.settledAmount)) +
        "<h3>আটকে থাকা বিল</h3>" +
        tableHTML([{ t: "বিল" }, { t: t("date") }, { t: "ক্রেতা" }, { t: t("total"), num: true }, { t: "পেয়েছি", num: true }, { t: "বাকি", num: true }],
          acct.pending.map(function (b) { return "<tr><td>" + esc(b.no) + "</td><td>" + esc(b.d) + "</td><td>" + esc(b.who || "—") + '</td><td class="num">' + money(b.total) + '</td><td class="num">' + money(b.courierSettled) + '</td><td class="num">' + money(b.outstanding) + "</td></tr>"; }),
          '<tr class="total"><td colspan="5">মোট আটকে আছে</td><td class="num">' + money(acct.pendingAmount) + "</td></tr>") +
        "<h3>মেলানো বিল</h3>" +
        tableHTML([{ t: "বিল" }, { t: "প্রাপ্তির তারিখ" }, { t: "ক্রেতা" }, { t: t("total"), num: true }, { t: "পেয়েছি", num: true }, { t: t("medium") }],
          acct.settledBills.map(function (b) { return "<tr><td>" + esc(b.no) + "</td><td>" + esc(b.lastDate) + "</td><td>" + esc(b.who || "—") + '</td><td class="num">' + money(b.total) + '</td><td class="num">' + money(b.settledAmount) + "</td><td>" + esc(b.lastMedium) + "</td></tr>"; })) +
        "<h3>প্রাপ্তির ইতিহাস</h3>" +
        tableHTML([{ t: "বিল" }, { t: t("date") }, { t: t("medium") }, { t: t("amount"), num: true }],
          acct.settlements.map(function (x) { return "<tr><td>" + esc(x.no || "") + "</td><td>" + esc(x.d) + "</td><td>" + esc(x.medium) + '</td><td class="num">' + money(x.amount) + "</td></tr>"; }),
          '<tr class="total"><td colspan="3">মোট পেয়েছি</td><td class="num">' + money(acct.settledAmount) + "</td></tr>"));
    }
    bindReportActions(el, "ডেলিভারি হিসাব — " + acct.label, daLines, daPaper, "delivery-statement.pdf", function () {
      var out = [[{ v: "ডেলিভারি হিসাব — " + acct.label, bold: true }], [{ v: "তারিখ: " + today() }], [],
        [{ v: "আটকে থাকা বিল", bold: true }], [{ v: "বিল", bold: true }, { v: "তারিখ", bold: true }, { v: "ক্রেতা", bold: true }, { v: "মোট", bold: true }, { v: "পেয়েছি", bold: true }, { v: "বাকি", bold: true }]];
      acct.pending.forEach(function (b) { out.push([b.no, b.d, b.who || "", num(b.total), num(b.courierSettled), num(b.outstanding)]); });
      out.push([{ v: "মোট আটকে আছে", bold: true }, "", "", "", "", { v: num(acct.pendingAmount), bold: true }]);
      out.push([], [{ v: "মেলানো বিল", bold: true }], [{ v: "বিল", bold: true }, { v: "প্রাপ্তির তারিখ", bold: true }, { v: "ক্রেতা", bold: true }, { v: "মোট", bold: true }, { v: "পেয়েছি", bold: true }, { v: "মাধ্যম", bold: true }]);
      acct.settledBills.forEach(function (b) { out.push([b.no, b.lastDate, b.who || "", num(b.total), num(b.settledAmount), b.lastMedium]); });
      out.push([], [{ v: "প্রাপ্তির ইতিহাস", bold: true }], [{ v: "বিল", bold: true }, { v: "তারিখ", bold: true }, { v: "মাধ্যম", bold: true }, { v: "টাকা", bold: true }]);
      acct.settlements.forEach(function (x) { out.push([x.no || "", x.d, x.medium, num(x.amount)]); });
      out.push([{ v: "মোট পেয়েছি", bold: true }, "", "", { v: num(acct.settledAmount), bold: true }]);
      return { filename: "delivery-statement.xlsx", sheets: [{ name: "ডেলিভারি হিসাব", rows: out, widths: [16, 14, 26, 14, 14, 14] }] };
    });
  });

  /* ================= আরো ================= */
  /* PC সাইডবার ও "আরো" পেজ — একই মেনু-তালিকা (moreGroups) */
  function moreGroups() {
    return [
      ["পণ্য ও স্টক", [
        ["products", "📦", t("products"), "ছবি, বারকোড, মেয়াদসহ", can("stock", 1)],
        ["stock", "📊", t("stockReport"), "স্টক ও মূল্যায়ন", can("stock", 1)],
        ["adjust", "⚖", t("stockAdjust"), "নষ্ট / হারানো / নমুনা", can("stock", 1)],
        ["stockCount", "🔢", t("stockCount"), "আসল স্টক মেলানো", feat("stockCount") && can("stock", 1)],
        ["catBrand", "🏷", "ক্যাটাগরি ও ব্র্যান্ড", "নাম বদল, মেলানো, মোছা", can("stock", 1)],
        ["reportReorder", "🛎", "অর্ডারের তালিকা", "কম স্টকের পণ্য সরবরাহকারী অনুযায়ী", can("report", 1)],
        ["reportVelocity", "🐢", "দ্রুত/ধীর বিক্রি", "কোন পণ্য কত দ্রুত বিক্রি হয়", can("report", 1)]
      ]],
      ["টাকা ও খরচ", [
        ["expenses", "💸", t("expenses"), "সাধারণ খরচ ও খাত", can("expense", 1)],
        ["fixed", "📌", t("fixed"), "মাসিক নির্ধারিত খরচ", can("expense", 1)],
        ["returns", "↩", t("returns"), "ক্রয়/বিক্রয় রিটার্ন", can("ret", 1)],
        ["money", "💰", t("money"), "জমা, উত্তোলন, পাওনা-দেনা", can("money", 1)],
        ["deliveryAccounts", "🚚", "ডেলিভারি হিসাব", "কুরিয়ারে আটকে থাকা টাকা", canViewDelivery()],
        ["cashbook", "📖", t("cashbook"), "দিনের টাকার হিসাব", can("money", 1)],
        ["cashClose", "🧮", "দিনের ক্যাশ মেলানো", "গোনা নগদ বনাম হিসাব", can("money", 1)],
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
  /* ================= প্রোফাইল (v1.0.23) =================
   * হেডারের ডান কর্নারে ছবি+নাম; চাপ দিলে প্রোফাইল পেজ — ছবি, নাম,
   * পদবি, লগইন ইমেইল, শাখা। নিজের ছবি/নাম নিজে বদলানো যায়;
   * পদবি শুধু মালিক বসান (খালি থাকলে রোলের নাম দেখায়)। */
  var AVATAR_COLORS = ["#F97316", "#2563EB", "#059669", "#7C3AED", "#DB2777", "#0891B2", "#65A30D", "#B45309"];
  function avatarColor(name) {
    var s = String(name || "?"), h = 0;
    for (var i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
  }
  function avatarInitial(name) {
    var s = String(name || "").trim();
    return s ? s.charAt(0).toUpperCase() : "?";
  }
  function avatarHTML(p, big) {
    var cls = big ? "profile-avatar big" : "profile-avatar";
    /* v1.0.27 (F-01): ছবির ঠিকানা escape + শুধু data:image/… গ্রহণ */
    var ph = (p && S.safePhotoVal) ? S.safePhotoVal(p.photo) : "";
    if (ph) return '<span class="' + cls + ' has-photo"><img src="' + esc(ph) + '" alt=""></span>';
    return '<span class="' + cls + '" style="background:' + avatarColor(p && p.name) + '">' + esc(avatarInitial(p && p.name)) + "</span>";
  }
  function renderProfileChip() {
    var btn = $("#profileBtn");
    if (!btn) return;
    var p = S.myProfile ? S.myProfile() : null;
    if (!p) { btn.className = "profile-chip hide"; btn.innerHTML = ""; return; }
    var short = String(p.name || "").trim().split(/\s+/)[0] || "";
    if (short.length > 12) short = short.slice(0, 12);
    btn.className = "profile-chip" + ((S.memberChoices && S.memberChoices().length) ? " has-choice" : "");
    btn.innerHTML = avatarHTML(p, false) + '<span class="profile-name">' + esc(short) + "</span>";
    btn.title = p.name || "";
  }
  screen("profile", "profile", function (el) {
    var p = S.myProfile ? S.myProfile() : null;
    if (!p) { el.innerHTML = '<div class="card"><p>' + t("noData") + "</p></div>"; return; }
    var choices = S.memberChoices ? S.memberChoices() : [];
    var choiceHtml = choices.map(function (c) {
      var lbl = c.field === "photo" ? t("changePhoto") : t("name");
      var mineTxt = c.field === "photo" ? (c.mine ? "ছবি বসানো" : "ছবি সরানো") : esc(c.mine || "");
      var theirTxt = c.field === "photo" ? (c.theirs ? "ছবি বসানো" : "ছবি সরানো") : esc(c.theirs || "");
      return '<div class="alert">⚠ ' + t("profileChoice") + " — " + esc(lbl) + ": " + t("keepMine") + " (" + mineTxt + ") / " + t("keepTheirs") + " (" + theirTxt + ")" +
        '<div class="acts"><button class="btn sm" type="button" data-pchoice-mine="' + esc(c.field) + '">' + t("keepMine") + '</button>' +
        '<button class="btn ghost sm" type="button" data-pchoice-theirs="' + esc(c.field) + '">' + t("keepTheirs") + "</button></div></div>";
    }).join("");
    el.innerHTML =
      '<div class="card profile-head">' + avatarHTML(p, true) +
      '<div class="profile-head-info"><div class="profile-fullname">' + esc(p.name || "") + "</div>" +
      '<div class="profile-desig">' + esc(p.designation || "") + " · " + esc(p.branchText || "") + "</div>" +
      (p.email ? '<div class="small muted">' + esc(p.email) + "</div>" : "") + "</div></div>" +
      choiceHtml +
      '<div class="card"><h3>' + t("myInfo") + "</h3>" +
      kv(t("designation"), esc(p.designation || "")) +
      kv(t("roleLabel"), esc(p.roleLabel || "")) +
      kv(t("branchScope"), esc(p.branchText || "")) +
      (p.multi ? kv(t("loginEmail"), '<span class="pf-email">' + esc(p.email || "") + "</span>") : "") +
      '<label>' + t("name") + '<input id="pfName" value="' + esc(p.name || "") + '"></label>' +
      '<div class="acts"><button class="btn" id="pfSaveName" type="button">' + t("save") + "</button>" +
      '<button class="btn ghost" id="pfPhoto" type="button">' + t("changePhoto") + "</button>" +
      (p.photo ? '<button class="btn ghost" id="pfPhotoDel" type="button">' + t("removePhoto") + "</button>" : "") + "</div>" +
      (p.isOwner
        ? '<label>' + t("designation") + '<input id="pfDesig" value="' + esc(p.designationRaw || "") + '" placeholder="যেমন: মালিক / ম্যানেজার"></label>' +
          '<button class="btn block ghost" id="pfSaveDesig" type="button">' + t("designation") + " " + t("save") + "</button>"
        : '<p class="small muted">' + t("designation") + " মালিক বসান — নিজে বদলানো যায় না।</p>") +
      "</div>" +
      '<div class="card"><h3>' + t("profile") + "</h3>" +
      (p.multi ? '<button class="btn block ghost" id="pfPw" type="button">' + t("changePassword") + "</button>" : "") +
      '<button class="btn block ghost" id="pfLock" type="button">🔒 ' + t("pinTitle") + "</button>" +
      '<label>' + t("theme") + '<select id="pfTheme"><option value="light"' + ((S.getTheme ? S.getTheme() : "system") === "light" ? " selected" : "") + ">" + t("light") + '</option><option value="dark"' + ((S.getTheme ? S.getTheme() : "system") === "dark" ? " selected" : "") + ">" + t("dark") + '</option><option value="system"' + ((S.getTheme ? S.getTheme() : "system") === "system" ? " selected" : "") + ">" + t("system") + "</select></label>" +
      (p.multi ? '<div class="acts"><button class="btn danger" id="pfOut" type="button">' + t("logout") + "</button></div>" : "") +
      "</div>";
    $all("[data-pchoice-mine]", el).forEach(function (b) {
      b.onclick = function () { S.resolveMemberChoice(b.getAttribute("data-pchoice-mine"), true).then(function (r) { toast(r.ok ? t("saved") : (r.error || t("failed")), !r.ok); renderProfileChip(); rerender(); }); };
    });
    $all("[data-pchoice-theirs]", el).forEach(function (b) {
      b.onclick = function () { S.resolveMemberChoice(b.getAttribute("data-pchoice-theirs"), false).then(function (r) { toast(r.ok ? t("saved") : (r.error || t("failed")), !r.ok); renderProfileChip(); rerender(); }); };
    });
    $("#pfSaveName", el).onclick = function () {
      S.updateMyProfile({ name: val(el, "#pfName") }).then(function (r) {
        toast(r.ok ? t("saved") : (r.error || t("failed")), !r.ok);
        if (r.ok) { renderProfileChip(); rerender(); }
      });
    };
    $("#pfPhoto", el).onclick = function () {
      N.pickImage2(false).then(function (r) {
        if (!r || !r.ok) { if (r && r.error) toast(r.error, true); return; }
        return N.downscaleImage(r.dataUrl, 256, 0.85).then(function (small) {
          return S.updateMyProfile({ photo: small });
        }).then(function (res) {
          toast(res && res.ok ? t("saved") : ((res && res.error) || t("failed")), !(res && res.ok));
          if (res && res.ok) { renderProfileChip(); rerender(); }
        });
      }).catch(function () { toast("ছবি পড়া যায়নি — অন্য ছবি বাছুন।", true); });
    };
    var pd = $("#pfPhotoDel", el);
    if (pd) pd.onclick = function () {
      confirmDlg(t("removePhoto") + "?").then(function (ok) {
        if (!ok) return;
        S.updateMyProfile({ photo: "" }).then(function (r) {
          toast(r.ok ? t("saved") : (r.error || t("failed")), !r.ok);
          if (r.ok) { renderProfileChip(); rerender(); }
        });
      });
    };
    var sd = $("#pfSaveDesig", el);
    if (sd) sd.onclick = function () {
      S.setMemberDesignation(p.uid, val(el, "#pfDesig")).then(function (r) {
        toast(r.ok ? t("saved") : (r.error || t("failed")), !r.ok);
        if (r.ok) rerender();
      });
    };
    var pw = $("#pfPw", el);
    if (pw) pw.onclick = function () {
      openModal("<h3>" + t("changePassword") + "</h3>" +
        '<label>' + t("currentPassword") + '<input id="pwCur" type="password" autocomplete="current-password"></label>' +
        '<label>' + t("newPassword") + '<input id="pwNew" type="password" autocomplete="new-password"></label>' +
        '<label>' + t("confirmPassword") + '<input id="pwNew2" type="password" autocomplete="new-password"></label>' +
        '<div id="pwMsg" class="bad small"></div>' +
        '<div class="acts"><button class="btn" id="pwGo" type="button">' + t("changePassword") + '</button><button class="btn ghost" id="pwClose" type="button">' + t("close") + "</button></div>",
        function (m) {
          $("#pwClose", m).onclick = closeModal;
          $("#pwGo", m).onclick = function () {
            var n1 = val(m, "#pwNew"), n2 = val(m, "#pwNew2");
            if (n1 !== n2) { $("#pwMsg", m).textContent = "দুইবার লেখা নতুন পাসওয়ার্ড মিলছে না।"; return; }
            $("#pwMsg", m).textContent = t("loading");
            S.changeMyPassword(val(m, "#pwCur"), n1).then(function (r) {
              if (r.ok) { closeModal(); toast("পাসওয়ার্ড বদল হয়েছে ✔"); }
              else $("#pwMsg", m).textContent = r.error || t("failed");
            });
          };
        });
    };
    $("#pfLock", el).onclick = function () { go("settings", { focus: "lock" }); };
    $("#pfTheme", el).onchange = function () {
      if (S.setTheme) S.setTheme(val(el, "#pfTheme"));
      applyTheme(); rerender();
    };
    var out = $("#pfOut", el);
    if (out) out.onclick = function () {
      confirmDlg(t("logout") + "?").then(function (ok) { if (ok) S.signOut(); });
    };
  });
  screen("settings", "settings", function (el, params) {
    var st = settings();
    var feats = st.features || {};
    var owner = isOwner();
    var canCfg = S.canWriteCfg ? S.canWriteCfg() : owner; /* v1.0.31 */
    var ds = st.daySummary || { on: true, time: "21:00" };
    var ab = st.autoBackup || {};
    var wa = st.webApi || {};
    var lock = S.pinState ? S.pinState() : (st.appLock || {}); /* v1.0.27: PIN ডিভাইস-স্থানীয় */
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
      (owner ? "" : '<p class="small muted">ভাষা/রসিদের সেটিংস মালিক বদলাতে পারেন। থিম শুধু এই ডিভাইসের — নিচে বদলানো যাবে।</p>') +
      '<label>' + t("language") + '<select id="setLang"' + (owner ? "" : " disabled") + '><option value="bn"' + (lang() === "bn" ? " selected" : "") + '>বাংলা</option><option value="en"' + (lang() === "en" ? " selected" : "") + ">English</option></select></label>" +
      '<label>' + t("numStyle") + '<select id="setNum"' + (owner ? "" : " disabled") + '><option value="en-IN"' + (st.numLocale !== "bn-BD" ? " selected" : "") + '>ইংরেজি (1, 2, 3)</option><option value="bn-BD"' + (st.numLocale === "bn-BD" ? " selected" : "") + ">বাংলা (১, ২, ৩)</option></select></label>" +
      '<label>' + t("theme") + '<select id="setTheme"><option value="light"' + ((S.getTheme ? S.getTheme() : st.theme) === "light" ? " selected" : "") + ">" + t("light") + '</option><option value="dark"' + ((S.getTheme ? S.getTheme() : st.theme) === "dark" ? " selected" : "") + ">" + t("dark") + '</option><option value="system"' + ((S.getTheme ? S.getTheme() : st.theme) === "system" ? " selected" : "") + ">" + t("system") + "</option></select></label>" +
      '<label>' + t("receiptType") + '<select id="setReceipt"' + (owner ? "" : " disabled") + '><option value="a4"' + ((st.receipt || {}).type !== "small" ? " selected" : "") + ">" + t("bigInvoice") + '</option><option value="small"' + ((st.receipt || {}).type === "small" ? " selected" : "") + ">" + t("smallReceipt") + "</option></select></label>" +
      '<label>বিলের ডিজাইন<select id="setBillDesign"' + (owner ? "" : " disabled") + '><option value="bw"' + ((st.receipt || {}).design !== "orange" ? " selected" : "") + ">সাদা-কালো (সাধারণ প্রিন্টার)</option>" +
      '<option value="orange"' + ((st.receipt || {}).design === "orange" ? " selected" : "") + ">কমলা (কালার প্রিন্টার)</option></select></label>" +
      '<label>ছোট রসিদের কাগজ<select id="setPaperWidth"' + (owner ? "" : " disabled") + '><option value="80"' + (String((st.receipt || {}).paperWidth || "80") !== "58" ? " selected" : "") + '>80mm প্রিন্টার</option><option value="58"' + (String((st.receipt || {}).paperWidth || "80") === "58" ? " selected" : "") + ">58mm প্রিন্টার</option></select></label>" +
      '<label>বারকোড লেবেলের মাপ<select id="setLabelSize"' + (canCfg ? "" : " disabled") + '>' +
      [["50x30", "50×30 mm"], ["40x30", "40×30 mm"], ["38x25", "38×25 mm"]].map(function (o) {
        return '<option value="' + o[0] + '"' + (String(st.labelSize || "50x30") === o[0] ? " selected" : "") + ">" + o[1] + "</option>";
      }).join("") + "</select></label>" +
      '<label>লেবেল ছাপার ধরন<select id="setLabelMode"' + (canCfg ? "" : " disabled") + '>' +
      '<option value="printer"' + (String(st.labelMode || "printer") !== "a4" ? " selected" : "") + ">লেবেল প্রিন্টার (প্রতি পেজে ১টা)</option>" +
      '<option value="a4"' + (String(st.labelMode || "printer") === "a4" ? " selected" : "") + ">A4 কাগজে (কেটে লাগানো)</option>" +
      "</select></label>" +
      '<label>রসিদের নিচের লেখা<input id="setReceiptFoot" value="' + esc((st.receipt || {}).footerText || "") + '"' + (owner ? "" : " disabled") + "></label>" +
      '<button class="btn block" id="setSave1" type="button">' + t("save") + "</button></div>" +
      (owner
        ? '<div class="card" id="lockCard"><h3>🔒 ' + t("pinTitle") + "</h3>" +
          '<p class="small muted">' + (lock.enabled ? "PIN লক চালু আছে (শুধু এই ডিভাইসে)।" : "PIN লক বন্ধ আছে।") + " PIN শুধু এই ডিভাইসেই থাকে — ক্লাউডে যায় না।</p>" +
          '<label>নতুন PIN (৬–৮ অঙ্ক)<input id="setPin" inputmode="numeric" type="password"></label>' +
          '<div class="acts"><button class="btn" id="setPinGo" type="button">PIN বসান</button>' +
          (lock.enabled ? '<button class="btn danger" id="setPinOff" type="button">PIN বন্ধ করুন</button>' : "") + "</div>" +
          (lock.enabled ? '<div class="switch-row"><div class="grow">ফিঙ্গারপ্রিন্ট দিয়ে খুলুন</div><label class="switch"><input type="checkbox" id="setBio"' + (lock.biometric ? " checked" : "") + '><span class="tr"></span></label></div><p class="small muted" id="setBioNote"></p>' : "") + "</div>"
        : '<div class="card" id="lockCard"><h3>🔒 ' + t("pinTitle") + '</h3><p class="small muted">PIN লক মালিক বসান।</p></div>') +
      '<div class="card"><h3>🔔 নোটিফিকেশন ও ব্যাকআপ</h3>' +
      (canCfg ? "" : '<p class="small warn-t">এই সেটিংস শুধু মালিক বদলাতে পারবেন।</p>') +
      '<div class="switch-row"><div class="grow">দিনের সারসংক্ষেপ নোটিফিকেশন</div><label class="switch"><input type="checkbox" id="setDsOn"' + (ds.on !== false ? " checked" : "") + (canCfg ? "" : " disabled") + '><span class="tr"></span></label></div>' +
      '<label>সারসংক্ষেপের সময়<input type="time" id="setDsTime" value="' + esc(ds.time || "21:00") + '"' + (canCfg ? "" : " disabled") + '></label>' +
      '<div class="switch-row"><div class="grow">প্রতিদিন অটো ব্যাকআপ (ফোনে সেভ)</div><label class="switch"><input type="checkbox" id="setAbOn"' + (ab.on ? " checked" : "") + (canCfg ? "" : " disabled") + '><span class="tr"></span></label></div>' +
      '<label>মেয়াদ সতর্কতা (দিন আগে)<input type="number" id="setExpDays" min="1" value="' + esc(st.expiryWarnDays || 30) + '"' + (canCfg ? "" : " disabled") + '></label>' +
      (canCfg ? '<button class="btn block" id="setSave2" type="button">' + t("save") + "</button>" : "") + "</div>" +
      (owner
        ? '<div class="card"><h3>🌐 ওয়েবসাইট অর্ডার সেটিংস</h3>' +
          '<label>সাইটের অর্ডার API ঠিকানা (URL)<input id="setWebUrl" value="' + esc(wa.url || "") + '" placeholder="https://confidencehaat.com/wp-json/wc/store/v1/orders"></label>' +
          '<label>API key (থাকলে)<input id="setWebKey" type="password" value="' + esc(wa.key || "") + '"></label>' +
          '<button class="btn block" id="setSave3" type="button">' + t("save") + "</button></div>"
        : '<div class="card"><h3>🌐 ওয়েবসাইট অর্ডার সেটিংস</h3><p class="small muted">এই সেটিংস মালিক বদলাতে পারেন।</p></div>') +
      (feat("multiUser") ? '<div class="card"><h3>👥 ' + t("users") + '</h3><button class="btn block ghost" id="setUsers" type="button">' + t("users") + "</button></div>" : "") +
      '<div class="card"><h3>🚚 ডেলিভারির ধরন</h3>' +
      '<p class="small muted">বিক্রয় ইনভয়েজে কোন কোন ধরনে ডেলিভারি হয় তা এখান থেকে বদলান। "COD আটকে থাকবে" চালু থাকলে ওই ধরনের বিলের বকেয়া ডেলিভারি হিসাবে আটকে থাকা হিসেবে দেখা যাবে। কোনো ধরন মুছলেও পুরনো ইনভয়েজে নাম ঠিকই থাকবে।</p>' +
      '<div id="dlvOptList"></div>' +
      (owner ? '<button class="btn block" id="addDlvOpt" type="button">＋ নতুন ধরন</button>' +
        '<button class="btn block accent" id="svDlvOpt" type="button">ডেলিভারির ধরন সংরক্ষণ করুন</button>' : '<p class="small muted">শুধু মালিক ডেলিভারির ধরন বদলাতে পারেন।</p>') + "</div>" +
      '<div class="card"><h3>🏦 শাখায় টাকা পাঠানোর অনুমোদন</h3>' +
      '<p class="small muted">এই পরিমাণের বেশি টাকা কর্মী অন্য শাখায় পাঠালে মালিকের অনুমোদন লাগবে (অনুমোদন না দিলে টাকা সরবে না)। ০ দিলে অনুমোদন লাগবে না। মালিক নিজে পাঠালে কখনো আটকায় না।</p>' +
      '<label>অনুমোদনের সীমা (৳)<input type="number" id="setTrThreshold" min="0" step="any" value="' + esc(st.transferApprovalThreshold || 0) + '"' + (owner ? "" : " disabled") + "></label>" +
      (owner ? '<button class="btn block" id="setSave4" type="button">' + t("save") + "</button>" : '<p class="small muted">শুধু মালিক এই সীমা বদলাতে পারেন।</p>') + "</div>" +
      ((S.syncChoiceCount && S.syncChoiceCount() > 0) ? '<div class="card"><h3>⚠ ' + t("syncChoices") + " (" + fmt(S.syncChoiceCount()) + 'টি)</h3><p class="small muted">দুই ডিভাইসে একই ঘরে আলাদা বদল হয়েছে। কোন মানটা থাকবে বাছুন — বাছা মান সব ডিভাইসে যাবে।</p><button class="btn block" id="setChoices" type="button">বাছাই করুন</button></div>' : "") +
      (S.MULTI && owner ? '<div class="card"><h3>🔄 সংস্করণ-গেট</h3>' +
        '<p class="small muted">সব ডিভাইসে একই সংস্করণ থাকতে হবে। নতুন সংস্করণ কোনো ডিভাইসে উঠলে বাকি ডিভাইসগুলো আপডেট না করে ঢুকতে পারবে না। এখন ন্যূনতম দরকারি সংস্করণ: <b>' +
        esc((S.currentMarker && S.currentMarker().vc > 0) ? ("v" + (S.currentMarker().name || S.currentMarker().vc)) : "গেট এখনো ওঠেনি") + '</b> · এই ডিভাইসে: <b>v' + APP_VERSION + '</b></p>' +
        '<p class="small muted">ভুল করে গেট উঠে গেলে (যেমন পরীক্ষার ফোনে নতুন বিল্ড উঠে গেলে) এখান থেকে নামাতে পারবেন। নামালে পুরনো ডিভাইস আবার ঢুকতে পারবে।</p>' +
        '<div class="acts"><button class="btn" id="gateResetOwn" type="button">ন্যূনতম এই সংস্করণে নামান</button>' +
        '<button class="btn danger" id="gateResetOff" type="button">গেট বন্ধ করুন</button></div></div>' : "") +
      '<div class="card"><h3>🏪 ' + t("shopInfo") + '</h3><button class="btn block ghost" id="setShop" type="button">' + t("shopInfo") + "</button>" +
      (S.MULTI ? '<div class="acts"><button class="btn danger" id="setOut" type="button">' + t("logout") + "</button></div>" : "") + "</div>" +
      '<p class="small muted" style="text-align:center">' + t("appName") + " • " + t("version") + " " + APP_VERSION + " (PC ওয়েব)</p>" +
      '<p class="small muted" style="text-align:center">ওয়েবসাইট (PC) থেকে ব্যবহার করছেন — ফোন অ্যাপের সাথে একই ডাটা সিঙ্ক হয়। বারকোড স্ক্যানে সমস্যা হলে ফোন অ্যাপে স্ক্যান করুন।</p>';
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
      if (S.setTheme) S.setTheme(val(el, "#setTheme")); /* v1.0.22: থিম শুধু এই ডিভাইসে */
      var patch = canCfg ? { labelSize: val(el, "#setLabelSize") || "50x30", labelMode: val(el, "#setLabelMode") || "printer" } : {};
      if (owner) {
        patch.lang = val(el, "#setLang"); patch.numLocale = val(el, "#setNum");
        patch.receipt = Object.assign({}, settings().receipt || {}, { type: val(el, "#setReceipt"), footerText: val(el, "#setReceiptFoot"), paperWidth: val(el, "#setPaperWidth") || "80", design: val(el, "#setBillDesign") === "orange" ? "orange" : "bw" });
      }
      S.updateSettings(patch).then(function () { applyTheme(); toast(t("saved")); rerender(); });
    };
    var pinGo = $("#setPinGo", el);
    if (pinGo) pinGo.onclick = function () {
      var pin = val(el, "#setPin").trim();
      if (!/^\d{6,8}$/.test(pin)) { toast("PIN ৬–৮ অঙ্কের সংখ্যা দিন", true); return; }
      S.setPin(pin).then(function (r) {
        if (r && r.ok) { App.unlocked = true; toast("PIN বসানো হয়েছে ✔"); rerender(); }
        else toast((r && r.error) || "PIN বসানো হয়নি", true);
      }).catch(function () { toast("PIN বসানো হয়নি", true); });
    };
    var off = $("#setPinOff", el);
    if (off) off.onclick = function () { S.clearPin().then(function () { toast("PIN বন্ধ হয়েছে"); rerender(); }); };
    var bio = $("#setBio", el);
    if (bio) {
      N.biometricAvailable().then(function (av) {
        var note = $("#setBioNote", el);
        if (!av && note) note.textContent = "এই ফোনে ফিঙ্গারপ্রিন্ট পাওয়া যাচ্ছে না (ফোনের সেটিংসে ফিঙ্গারপ্রিন্ট যোগ করা থাকতে হবে)।";
        if (!av) bio.disabled = true;
      });
      bio.onchange = function () {
        if (bio.checked) {
          N.biometricAuth("ফিঙ্গারপ্রিন্ট চালু করতে নিশ্চিত করুন").then(function (r) {
            if (r.ok) S.setPinBiometric(true).then(function () { toast("ফিঙ্গারপ্রিন্ট চালু হয়েছে ✔"); });
            else { bio.checked = false; toast("ফিঙ্গারপ্রিন্ট মেলেনি — চালু হয়নি", true); }
          });
        } else {
          S.setPinBiometric(false).then(function () { toast("ফিঙ্গারপ্রিন্ট বন্ধ হয়েছে"); });
        }
      };
    }
    if ($("#setSave2", el)) $("#setSave2", el).onclick = function () {
      S.updateSettings({
        daySummary: { on: $("#setDsOn", el).checked, time: val(el, "#setDsTime") || "21:00" },
        autoBackup: { on: $("#setAbOn", el).checked },
        expiryWarnDays: numVal(el, "#setExpDays") || 30
      }).then(function () { toast(t("saved")); scheduleReminders(); });
    };
    var save3 = $("#setSave3", el);
    if (save3) save3.onclick = function () {
      S.updateSettings({ webApi: { url: val(el, "#setWebUrl").trim(), key: val(el, "#setWebKey").trim() } })
        .then(function () { toast(t("saved")); });
    };
    var sv4 = $("#setSave4", el);
    if (sv4) sv4.onclick = function () {
      S.updateSettings({ transferApprovalThreshold: Math.max(0, numVal(el, "#setTrThreshold")) })
        .then(function () { toast(t("saved")); });
    };
    var u = $("#setUsers", el); if (u) u.onclick = function () { go("users", {}); };
    /* ডেলিভারির ধরনের তালিকা (v1.0.10) */
    var dlvState = H.deliveryOptionsOf(D()).map(function (o) { return { id: o.id, label: o.label, needsName: !!o.needsName, cod: o.cod !== false }; });
    function drawDlvOpts() {
      var host = $("#dlvOptList", el);
      if (!host) return;
      host.innerHTML = dlvState.map(function (o, i) {
        return '<div class="card" style="margin:8px 0;padding:10px">' +
          '<label>ধরনের নাম<input data-dlv-label="' + i + '" value="' + esc(o.label) + '"' + (owner ? "" : " disabled") + "></label>" +
          '<div class="switch-row"><div class="grow">নাম লিখতে হবে (ডেলিভারি ম্যানের মতো)</div><label class="switch"><input type="checkbox" data-dlv-name="' + i + '"' + (o.needsName ? " checked" : "") + (owner ? "" : " disabled") + '><span class="tr"></span></label></div>' +
          '<div class="switch-row"><div class="grow">COD টাকা আটকে থাকবে (ডেলিভারি হিসাবে)</div><label class="switch"><input type="checkbox" data-dlv-cod="' + i + '"' + (o.cod ? " checked" : "") + (owner ? "" : " disabled") + '><span class="tr"></span></label></div>' +
          (owner ? '<button type="button" class="btn sm danger" data-dlv-del="' + i + '">মুছুন</button>' : "") +
          "</div>";
      }).join("") || '<p class="empty">কোনো ধরন নেই — অন্তত একটা ধরন থাকতেই হবে।</p>';
      $all("[data-dlv-label]", host).forEach(function (inp) { inp.oninput = function () { dlvState[Number(inp.getAttribute("data-dlv-label"))].label = inp.value; }; });
      $all("[data-dlv-name]", host).forEach(function (inp) { inp.onchange = function () { dlvState[Number(inp.getAttribute("data-dlv-name"))].needsName = inp.checked; }; });
      $all("[data-dlv-cod]", host).forEach(function (inp) { inp.onchange = function () { dlvState[Number(inp.getAttribute("data-dlv-cod"))].cod = inp.checked; }; });
      $all("[data-dlv-del]", host).forEach(function (b) {
        b.onclick = function () {
          if (dlvState.length <= 1) { toast("অন্তত একটা ধরন থাকতেই হবে", true); return; }
          dlvState.splice(Number(b.getAttribute("data-dlv-del")), 1);
          drawDlvOpts();
        };
      });
    }
    drawDlvOpts();
    /* v1.0.23: প্রোফাইল থেকে এলে অ্যাপ লকের কার্ডে স্ক্রল */
    if (params && params.focus === "lock") {
      var lc = $("#lockCard", el);
      if (lc && lc.scrollIntoView) setTimeout(function () { try { lc.scrollIntoView({ block: "start" }); } catch (e) { lc.scrollIntoView(); } }, 60);
    }
    var addDlv = $("#addDlvOpt", el);
    if (addDlv) addDlv.onclick = function () { dlvState.push({ id: "", label: "", needsName: false, cod: true }); drawDlvOpts(); };
    var svDlv = $("#svDlvOpt", el);
    if (svDlv) svDlv.onclick = function () {
      S.saveDeliveryOptions(dlvState).then(function (res) {
        if (showResult(res, "ডেলিভারির ধরন সংরক্ষিত হয়েছে ✔")) {
          dlvState = H.deliveryOptionsOf(D()).map(function (o) { return { id: o.id, label: o.label, needsName: !!o.needsName, cod: o.cod !== false }; });
          drawDlvOpts();
        }
      });
    };
    $("#setShop", el).onclick = function () { go("shopInfo", {}); };
    var scb = $("#setChoices", el);
    if (scb) scb.onclick = function () { go("syncChoices", {}); };
    var grOwn = $("#gateResetOwn", el), grOff = $("#gateResetOff", el);
    if (grOwn) grOwn.onclick = function () {
      confirmDlg("ন্যূনতম সংস্করণ এই ডিভাইসের সংস্করণে (v" + APP_VERSION + ") নামাবেন? পুরনো ডিভাইস আবার ঢুকতে পারবে।").then(function (ok) {
        if (!ok) return;
        S.resetVersionGate(S.appVersionCode()).then(function (r) { toast(r.ok ? "গেট নামানো হয়েছে ✔" : (r.error || "হয়নি"), !r.ok); if (r.ok) rerender(); });
      });
    };
    if (grOff) grOff.onclick = function () {
      confirmDlg("সংস্করণ-গেট পুরোপুরি বন্ধ করবেন? সব সংস্করণের ডিভাইস ঢুকতে পারবে।").then(function (ok) {
        if (!ok) return;
        S.resetVersionGate(0).then(function (r) { toast(r.ok ? "গেট বন্ধ হয়েছে ✔" : (r.error || "হয়নি"), !r.ok); if (r.ok) rerender(); });
      });
    };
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
    /* v1.0.27: নতুন ৯-কলাম (ক্যাটাগরি/ব্র্যান্ড/ক্রয়মূল্য/প্রাথমিক স্টকসহ)
     * ও পুরনো ৫-কলাম দুটোই চলবে। প্রাথমিক স্টক কোন শাখায় যাবে তা
     * স্পষ্ট বাছতে হয় (শুধু অনুমোদিত শাখা)। */
    el.innerHTML = '<div class="card"><h3>' + t("importProducts") + "</h3>" +
      '<p class="small muted">কলাম: পণ্যের নাম, পণ্য কোড, ক্যাটাগরি, ব্র্যান্ড, একক, বিক্রয় মূল্য, ক্রয় মূল্য, প্রাথমিক স্টক, কম স্টকের সীমা, বারকোড। CSV বা .xlsx ফাইল দিন। পুরনো ফাইল (কোড-কলাম ছাড়া/৫-কলাম)ও চলবে — কোড নিজে থেকে বসবে। ফাইলের কোড অন্য পণ্যে থাকলে পরের ফাঁকা কোড বসে রিপোর্ট আসবে; আগে থাকা পণ্যের কোড বদলায় না।</p>' +
      '<p class="small muted">প্রাথমিক স্টক দিলে ওই পরিমাণ স্টকে ঢুকবে (ক্রয় মূল্যে মূল্যায়ন হবে) — কোনো ক্রয় বিল বা দেনা তৈরি হবে না।</p>' +
      branchFieldHTML("impBr", defaultBranch()) +
      '<label>ফাইল<input type="file" id="impFile" accept=".csv,.xlsx,text/csv"></label>' +
      '<div class="switch-row"><div class="grow">আগে থাকা পণ্যের তথ্য হালনাগাদ করুন</div><label class="switch"><input type="checkbox" id="impUpd"><span class="tr"></span></label></div>' +
      '<div class="acts"><button class="btn ghost" id="impTpl" type="button">নমুনা CSV নামান</button>' +
      '<button class="btn ghost" id="impTplX" type="button">নমুনা Excel নামান</button></div>' +
      '<div id="impOut"></div></div>';
    var TPL_HEAD = ["পণ্যের নাম", "পণ্য কোড", "ক্যাটাগরি", "ব্র্যান্ড", "একক", "বিক্রয় মূল্য", "ক্রয় মূল্য", "প্রাথমিক স্টক", "কম স্টকের সীমা", "বারকোড"];
    var TPL_ROW = ["উদাহরণ পণ্য", "", "ক্যাট ফুড", "Wanpy", "পিস", 100, 80, 10, 5, ""];
    $("#impTpl", el).onclick = function () {
      N.saveFile("products-template.csv", TPL_HEAD.join(",") + "\n" + TPL_ROW.join(",") + "\n", "text/csv");
    };
    $("#impTplX", el).onclick = function () {
      xlsxDownload("products-template.xlsx", [{ name: "পণ্য", rows: [TPL_HEAD.map(function (h) { return { v: h, bold: true }; }), TPL_ROW], widths: [28, 12, 16, 16, 10, 14, 14, 14, 16, 18] }]);
    };
    /* v1.0.29 (ক১/খ১০): ফাইল বাছলেই বসে না — আগে পূর্বরূপ (নতুন/
     * হালনাগাদ/বাদ/ত্রুটি + প্রথম ৩০ সারি), তারপর "ইমপোর্ট করুন"।
     * শাখা/হালনাগাদ সুইচ বদলালে পূর্বরূপ আবার হিসাব হয়। বাতিলে
     * কিছুই বসে না, ফাইলের ঘর পরিষ্কার হয় (একই ফাইল আবার বাছা যায়)। */
    var impRows = null, impPreview = null, impFileName = "";
    function impOpts() {
      return { updateExisting: $("#impUpd", el).checked, branchId: branchVal(el, "#impBr", defaultBranch()) };
    }
    function errorsCsv(errors) {
      var esc2 = function (v) { return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"'; };
      return "সারি,ত্রুটি\n" + (errors || []).map(function (x) { return esc2(x && x.row ? x.row : "") + "," + esc2(x && (x.msg || x.error) ? (x.msg || x.error) : x); }).join("\n") + "\n";
    }
    function bindErrorsCsv(box, errors) {
      var b = $("#impErrCsv", box);
      if (b) b.onclick = function () { N.saveFile("import-errors.csv", errorsCsv(errors), "text/csv"); };
    }
    function drawPreview() {
      var out = $("#impOut", el);
      if (!impRows) { out.innerHTML = ""; return; }
      var opts = impOpts();
      impPreview = H.previewImport(D(), impRows, opts);
      var pv = impPreview, c = pv.counts;
      var openByName = {};
      (pv.openings || []).forEach(function (o) { openByName[H.nk(o.name)] = o; });
      var impSub = function (x) {
        var parts = [];
        if (x.code) parts.push("কোড " + x.code);
        if (num(x.sp) > 0) parts.push("বিক্রয় মূল্য " + money(x.sp));
        if (num(x.cp) > 0) parts.push("ক্রয় মূল্য " + money(x.cp));
        var op = openByName[H.nk(x.n)];
        if (op) parts.push("প্রাথমিক স্টক " + fmt(op.q) + " × " + money(op.u) + " = " + money(op.value));
        return parts.join(" • ");
      };
      var statusRows = []
        .concat(pv.added.map(function (x) { return { n: x.n, s: "নতুন", cls: "ok", sub: impSub(x) }; }))
        .concat(pv.updated.map(function (x) { return { n: x.n, s: "হালনাগাদ", cls: "warn-t", sub: impSub(x) }; }))
        .concat(pv.skipped.map(function (x) { return { n: x.n, s: "বাদ", cls: "bad", sub: impSub(x) }; }));
      out.innerHTML =
        '<div class="card"><h3>পূর্বরূপ — এখনো কিছু বসেনি</h3>' +
        '<p class="small muted">ফাইল: ' + esc(impFileName) + " • শাখা: " + esc(H.branchName(D(), opts.branchId)) +
        " • আগে থাকা পণ্য হালনাগাদ: " + (opts.updateExisting ? "হ্যাঁ" : "না") + "</p>" +
        '<div class="sumbox">' +
        '<div class="line"><span>নতুন যোগ হবে</span><b>' + fmt(c.added) + "</b></div>" +
        '<div class="line"><span>হালনাগাদ হবে</span><b>' + fmt(c.updated) + "</b></div>" +
        '<div class="line"><span>বাদ যাবে</span><b>' + fmt(c.skipped) + "</b></div>" +
        '<div class="line"><span>ত্রুটি</span><b>' + fmt(c.errors) + "</b></div>" +
        (pv.openingTotals && pv.openingTotals.count
          ? '<div class="line"><span>প্রাথমিক স্টক (' + esc(H.branchName(D(), opts.branchId)) + ")</span><b>" + fmt(pv.openingTotals.count) + "টি পণ্য, পরিমাণ " + fmt(pv.openingTotals.qty) + ", মূল্য " + money(pv.openingTotals.value) + "</b></div>" : "") +
        (c.addedMasters ? '<div class="line"><span>নতুন ক্যাটাগরি/ব্র্যান্ড নাম যোগ হবে</span><b>' + fmt(c.addedMasters) + "</b></div>" : "") +
        (c.codeConflicts ? '<div class="line"><span>পণ্য কোড সংঘর্ষ (পরের ফাঁকা কোড/আগের কোড থাকবে)</span><b>' + fmt(c.codeConflicts) + "</b></div>" : "") +
        "</div>" +
        (statusRows.length
          ? "<h4>সারি (প্রথম " + fmt(Math.min(30, statusRows.length)) + "টি" + (statusRows.length > 30 ? ", মোট " + fmt(statusRows.length) + "টি" : "") + ")</h4>" +
            statusRows.slice(0, 30).map(function (r, ri) {
              return '<div class="list-item"><span class="item-serial">' + fmt(ri + 1) + '.</span><div class="grow"><div class="t1">' + esc(r.n) + "</div>" +
                (r.sub ? '<div class="t2">' + esc(r.sub) + "</div>" : "") + '</div><span class="badge ' + r.cls + '">' + r.s + "</span></div>";
            }).join("")
          : '<p class="empty">যোগ/হালনাগাদ/বাদ — কোনো সারি নেই।</p>') +
        (pv.errors.length ? '<div class="alert bad">' + pv.errors.map(function (x) { return esc((x && x.row ? "সারি " + x.row + ": " : "") + (x && (x.msg || x.error) ? (x.msg || x.error) : x)); }).join("<br>") + "</div>" +
          '<div class="acts"><button class="btn ghost sm" id="impErrCsv" type="button">ত্রুটির তালিকা নামান (CSV)</button></div>' : "") +
        '<div class="acts"><button class="btn" id="impGo" type="button">ইমপোর্ট করুন</button>' +
        '<button class="btn ghost" id="impCancel" type="button">বাতিল — কিছু বসাবেন না</button></div></div>';
      bindErrorsCsv(out, pv.errors);
      $("#impCancel", out).onclick = function () {
        impRows = null; impPreview = null; impFileName = "";
        var fi = $("#impFile", el); if (fi) fi.value = "";
        out.innerHTML = '<p class="muted">বাতিল হয়েছে — কিছুই বসেনি। একই ফাইল আবার বাছতে পারবেন।</p>';
      };
      $("#impGo", out).onclick = function () {
        var btn = $("#impGo", out); btn.disabled = true;
        S.importProductsStore(impRows, impOpts()).then(function (res) {
          if (!res.ok) { btn.disabled = false; out.innerHTML = '<div class="alert bad">' + esc(res.error || "ইমপোর্ট হয়নি") + "</div>"; return; }
          impRows = null; impPreview = null;
          var fi = $("#impFile", el); if (fi) fi.value = "";
          out.innerHTML = '<div class="alert info">যোগ হয়েছে: ' + fmt(res.added.length) + " • হালনাগাদ: " + fmt(res.updated.length) +
            " • বাদ: " + fmt(res.skipped.length) +
            (res.openingTotals && res.openingTotals.count ? " • প্রাথমিক স্টক: " + fmt(res.openingTotals.count) + "টি পণ্য, পরিমাণ " + fmt(res.openingTotals.qty) + ", মূল্য " + money(res.openingTotals.value) + " (" + esc(H.branchName(D(), res.openingBranchId)) + ")" : "") +
            (res.errors.length ? " • ত্রুটি: " + fmt(res.errors.length) : "") + "</div>" +
            (res.errors.length ? '<div class="alert bad">' + res.errors.map(function (x) { return esc(x.msg || x.error || x); }).join("<br>") + "</div>" +
              '<div class="acts"><button class="btn ghost sm" id="impErrCsv" type="button">ত্রুটির তালিকা নামান (CSV)</button></div>' : "") +
            '<button class="btn block" id="impDone" type="button">' + t("products") + "</button>";
          bindErrorsCsv(out, res.errors);
          $("#impDone", out).onclick = function () { go("products", {}); };
          toast(t("saved"));
        }).catch(function (err) { btn.disabled = false; out.innerHTML = '<div class="alert bad">' + esc(String(err && err.message || err)) + "</div>"; });
      };
    }
    $("#impUpd", el).addEventListener("change", drawPreview);
    var impBrSel = $("#impBr", el);
    if (impBrSel) impBrSel.addEventListener("change", drawPreview);
    $("#impFile", el).addEventListener("change", function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      impFileName = f.name;
      var out = $("#impOut", el);
      out.innerHTML = '<p class="muted">' + t("loading") + "</p>";
      function finish(rows) {
        var parsed = H.parseProductRows(rows);
        if (!parsed.products.length && !parsed.errors.length) {
          impRows = null;
          out.innerHTML = '<div class="alert bad">কোনো পণ্য পাওয়া যায়নি। কলামের ক্রম ঠিক আছে কিনা দেখুন।</div>';
          e.target.value = "";
          return;
        }
        impRows = rows;
        drawPreview();
      }
      if (/\.xlsx$/i.test(f.name)) {
        f.arrayBuffer().then(parseXLSX).then(finish).catch(function (err) {
          out.innerHTML = '<div class="alert bad">Excel ফাইল পড়া যায়নি (' + esc(String(err && err.message || err)) + ")। CSV হিসেবে সেভ করে আবার দিন।</div>";
          e.target.value = "";
        });
      } else {
        f.text().then(function (txt) { finish(parseCSV(txt)); }).catch(function () {
          out.innerHTML = '<div class="alert bad">ফাইল পড়া যায়নি</div>';
          e.target.value = "";
        });
      }
    });
  });

  /* ================= শুরু ================= */
  var lastBackAt = 0;
  function handleBack() {
    if (back()) return;
    var now = Date.now();
    if (now - lastBackAt < 2500) { if (N.exitApp) N.exitApp(); return; }
    lastBackAt = now;
    toast(t("exitConfirm") + " আবার চাপুন");
  }
  function init() {
    applyTheme();
    S.load();
    applyTheme();
    $("#backBtn").onclick = handleBack;
    $("#themeBtn").onclick = function () {
      var cur = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      if (S.setTheme) S.setTheme(cur); /* v1.0.22: থিম শুধু এই ডিভাইসে বদলায় */
      applyTheme(); rerender();
    };
    var pbtn = $("#profileBtn");
    if (pbtn) pbtn.onclick = function () { go("profile", {}); };
    renderProfileChip();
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
      var list = H.searchAll(D(), q, { limit: 15, branchScope: S.allowedBranchIds() }) || [];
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
      /* v1.0.14: না-যাওয়া এন্ট্রি থাকলে স্ট্যাটাসে চাপ দিলে তালিকা খোলে;
       * v1.0.22: সিঙ্ক-বাছাই বাকি থাকলে বাছাইয়ের পেজ খোলে */
      var pending = S.unsentCount ? S.unsentCount() : 0;
      var choices = S.syncChoiceCount ? S.syncChoiceCount() : 0;
      /* v1.0.34: শুধু আটকানো এন্ট্রি থাকলেও চাপে রিপোর্ট খোলে */
      var blockedN = 0;
      try { blockedN = S.ownerBlockedCount ? S.ownerBlockedCount() : 0; } catch (e) {}
      el.style.cursor = (pending > 0 || choices > 0 || blockedN > 0) ? "pointer" : "";
      el.title = pending > 0 ? "কোন এন্ট্রি যায়নি দেখুন" : (blockedN > 0 ? "আটকানো এন্ট্রির সিদ্ধান্ত দিন" : (choices > 0 ? "সিঙ্ক বাছাই করুন" : ""));
      el.onclick = pending > 0 ? function () { go("unsent", {}); } : (blockedN > 0 ? function () { go("unsent", {}); } : (choices > 0 ? function () { go("syncChoices", {}); } : null));
    });
    var conflictToasted = false;
    S.onChange(function (DD, ev, detail) {
      /* v1.0.23: প্রোফাইল বদলালে হেডারের কর্নার হালনাগাদ */
      if (ev === "members" || ev === "member" || ev === "user") {
        renderProfileChip();
        if (App.current && App.current.id === "profile") rerender();
      }
      if (ev === "memberChoice") {
        renderProfileChip();
        toast("প্রোফাইলের একই তথ্যে দুই ডিভাইসে বদল হয়েছে — প্রোফাইলে গিয়ে বাছাই করুন।", true);
      }
      /* v1.0.19: ফোনের তথ্য মুছে গেলে ক্লাউড থেকে ফেরত আনার নোটিশ */
      if (ev === "snapshot" && detail && detail.restored) toast("ক্লাউড থেকে তথ্য ফিরিয়ে আনা হয়েছে ✔");
      /* v1.0.20: মোছা-ছড়ানো বাধা — ক্লাউড থেকে তথ্য অনেক কমে গেলে
       * মালিকের সিদ্ধান্ত ছাড়া প্রয়োগ হয় না। */
      if (ev === "wipeGuard" && detail) {
        openModal("<h3>⚠ ক্লাউড থেকে অনেক তথ্য কমে যাচ্ছে</h3>" +
          "<p>ক্লাউডের বর্তমান অবস্থায় রেকর্ড " + fmt(detail.localBiz) + "টি থেকে " + fmt(detail.newBiz) + "টি হয়ে যাচ্ছে। প্রয়োগ করলে এই ডিভাইসের তথ্যও কমে যাবে। আপনার বর্তমান তথ্যের স্ন্যাপশট রাখা হয়েছে।</p>" +
          '<div class="acts"><button type="button" class="btn danger" id="wgApply">তবুও প্রয়োগ করুন</button>' +
          '<button type="button" class="btn" id="wgKeep">আমার তথ্য রাখুন — ক্লাউডে ফেরত পাঠান</button></div>',
          function (m) {
            $("#wgApply", m).onclick = function () { S.acceptWipeGuard().then(function () { closeModal(); toast("ক্লাউডের অবস্থা প্রয়োগ হয়েছে"); rerender(); }); };
            $("#wgKeep", m).onclick = function () { S.rejectWipeGuard().then(function () { closeModal(); toast("আপনার তথ্য ক্লাউডে ফেরত পাঠানো হচ্ছে…"); rerender(); }); };
          });
      }
      /* v1.0.22: ঘরভিত্তিক মিল — বাছাই বাকি থাকলে জানানো হয়;
       * সাধারণ মিলে একবারের নোটিশ (আলাদা ঘরের বদল নিজে মিলে যায়) */
      if (ev === "syncConflict") {
        if (detail && detail.choices > 0) {
          toast("দুই ডিভাইসে একই ঘরে আলাদা বদল হয়েছে — " + fmt(detail.choices) + "টি বাছাই বাকি। উপরের স্ট্যাটাসে চাপ দিয়ে বাছুন।", true);
        } else if (!conflictToasted) {
          conflictToasted = true;
          toast("অন্য ডিভাইস থেকে বদল এসেছে — ঘর ধরে মিলিয়ে নেওয়া হয়েছে। ইতিহাসে বিস্তারিত আছে।");
        }
      }
      applyTheme();
      var formScreens = { purchaseForm: 1, saleForm: 1, poForm: 1, quoteForm: 1, challanForm: 1, stockCount: 1, importProducts: 1, settings: 1, shopInfo: 1, bankRecon: 1, products: 1, purchase: 1, sale: 1, expenses: 1, fixed: 1, adjust: 1, fund: 1, assets: 1, money: 1, cheques: 1, payroll: 1, branches: 1, transfers: 1, ledger: 1, users: 1 };
      var ae = document.activeElement;
      var typing = ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA" || ae.tagName === "SELECT");
      if (App.ready && !modalOpen() && !typing && !(App.current && formScreens[App.current.id])) rerender();
      scheduleReminders();
    });
    var lastPermToast = 0;
    S.onError(function (err, ctx) {
      if (ctx && ctx.type === "permission-denied") {
        /* v1.0.14: কারণ + করণীয় সহজ বাংলায়; একই বার্তা বারবার নয় */
        var now = Date.now();
        if (now - lastPermToast < 5000) return;
        lastPermToast = now;
        toast(isOwner()
          ? "এই কাজের অনুমতি নেই। সার্ভার আটকে দিয়েছে। ব্যাকআপ পেজ → নিরাপত্তা নিয়ম আপডেট করে আবার পাঠান।"
          : "এই কাজের অনুমতি নেই। মালিককে জানান — সার্ভারের নিয়ম আপডেট লাগতে পারে।", true);
      }
    });
    S.onGate(onGate);
    S.onChange(function (D2, ev) { if (ev === "versionBlocked") gateVersionBlocked(); });
    S.onChange(function (D2, ev) { if (ev === "versionUnblocked" && App.ready) { hideGate(); startApp(); } });
    S.onChange(function (D2, ev) { if (ev === "member" || ev === "members") maybeAccessNotice(); });
    if (N.onBackButton) N.onBackButton(handleBack);
    if (root.matchMedia) {
      try { root.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme); } catch (e) {}
    }
    if (S.pendingFbHash && S.pendingFbHash()) {
      gateFbHashConfirm();
    } else if (S.MULTI) {
      gateLoading();
      /* v1.0.18 বুট ওয়াচডগ: ৪ সেকেন্ডেও লোডিং থাকলে ব্যবহারকারীকে
       * জানানো হয় সংযোগ ধীর — ফাঁকা ঝুলে থাকা নয়। ক্যাশ-সদস্য
       * থাকলে store সাথে সাথেই ready দেয়, এই পথে আসে না। */
      setTimeout(function () {
        if (App.gateState === "loading") {
          showGate('<h1>' + t("appName") + '</h1><p class="muted">সংযোগ ধীর হচ্ছে… আপনার ফোনের ডাটা নিরাপদ আছে, একটু অপেক্ষা করুন।</p>');
        }
      }, 4000);
      S.initFirebase({ onOfferMigrate: function (offer) {
        confirmDlg("এই ফোনে আগের " + fmt(offer.count) + "টি রেকর্ড আছে। ক্লাউডে তুলবেন?").then(function (ok) {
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
    can: can, flag: flag, feat: feat, isOwner: isOwner, branchId: branchId, writeBranch: writeBranch, defaultBranch: defaultBranch,
    $: $, $all: $all, val: val, numVal: numVal, toast: toast, showResult: showResult,
    confirmDlg: confirmDlg, openModal: openModal, closeModal: closeModal,
    closeAllModals: closeAllModals, modalOpen: modalOpen, modalDepth: modalDepth,
    rangeBar: rangeBar, bindRange: bindRange, getRange: getRange, setRange: setRange,
    tableHTML: tableHTML, kv: kv, lineHeadHTML: lineHeadHTML,
    stockStateOf: stockStateOf, stockBadgeHTML: stockBadgeHTML,
    backupStatus: backupStatus, markBackupDone: markBackupDone,
    wrapLabelHTML: wrapLabelHTML, buildPrintDoc: buildPrintDoc,
    a4PrintOpts: a4PrintOpts, billDesign: billDesign, invoicePaperHTML: invoicePaperHTML,
    challanPaperHTML: challanPaperHTML, invoiceLines: invoiceLines, challanLines: challanLines,
    printLabels: printLabels, labelPrintOpts: labelPrintOpts, labelCssFor: labelCssFor, labelPageInfo: labelPageInfo, labelSizeOf: labelSizeOf,
    showBarcodeAssignSummary: showBarcodeAssignSummary,
    go: go, back: back, rerender: rerender, screen: screen,
    mediumOptions: mediumOptions, branchOptions: branchOptions, branchFieldHTML: branchFieldHTML, branchVal: branchVal, headOptions: headOptions,
    invoiceDetail: invoiceDetail, paymentDialog: paymentDialog, returnDialog: returnDialog,
    invoiceListHTML: invoiceListHTML, bindInvList: bindInvList,
    pdfDownload: pdfDownload, pdfShare: pdfShare, printHTML: printHTML,
    reportActions: reportActions, bindReportActions: bindReportActions,
    paperHeaderHTML: paperHeaderHTML, paperWrap: paperWrap, rangeSub: rangeSub,
    thumbHTML: thumbHTML, prodThumbHTML: prodThumbHTML, batchLinesHTML: batchLinesHTML, openPhotoViewer: openPhotoViewer, closePhotoViewer: closePhotoViewer,
    xlsxDownload: xlsxDownload, linesXlsx: linesXlsx,
    scanBarcode: scanBarcode, openProductByBarcode: openProductByBarcode,
    startContinuousScan: startContinuousScan, scanFeedback: scanFeedback, voiceListen: voiceListen, voiceStop: voiceStop,
    partyPickerHTML: partyPickerHTML, bindPartyPicker: bindPartyPicker,
    bindSuggest: bindSuggest, bindProductSuggest: bindProductSuggest, hideAllSuggests: hideAllSuggests,
    bindPasswordEyes: bindPasswordEyes, startPasswordEyes: startPasswordEyes,
    scheduleReminders: scheduleReminders, duesReminderItems: duesReminderItems, STR: STR, FEATURE_LABELS: FEATURE_LABELS, App: App
  };
  try { root.addEventListener("popstate", onPopState); } catch (e) {}
  /* PC ওয়েব: সার্ভিস ওয়ার্কার (অফলাইন শেল + নতুন সংস্করণে ক্যাশ বদল) */
  try {
    if (root.navigator && "serviceWorker" in root.navigator && /^https?:$/.test(root.location.protocol)) {
      root.navigator.serviceWorker.register("sw.js").catch(function () {});
    }
  } catch (e) {}
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { startPasswordEyes(); init(); });
  else { startPasswordEyes(); init(); }
})(typeof self !== "undefined" ? self : this);
