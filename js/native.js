/* ব্যবসার হিসাব — Capacitor সেতু (native.js)
 * সব native call guarded: প্লাগইন না থাকলে ওয়েব fallback, কখনো crash নয়। */
(function (root) {
  "use strict";
  function cap() { try { return root.Capacitor || null; } catch (e) { return null; } }
  function plugin(name) {
    try {
      var c = cap();
      if (!c) return null;
      if (c.Plugins && c.Plugins[name]) return c.Plugins[name];
      if (typeof c.registerPlugin === "function") return c.registerPlugin(name);
      return null;
    } catch (e) { return null; }
  }
  function isNative() {
    try { var c = cap(); return !!(c && typeof c.isNativePlatform === "function" && c.isNativePlatform()); }
    catch (e) { return false; }
  }

  /* ---------- ফিঙ্গারপ্রিন্ট (v1.0.6) ---------- */
  function biometricAvailable() {
    var B = plugin("HisabBiometric");
    if (!B || typeof B.isAvailable !== "function") return Promise.resolve(false);
    return B.isAvailable().then(function (r) { return !!(r && r.available); }).catch(function () { return false; });
  }
  function biometricAuth(title) {
    var B = plugin("HisabBiometric");
    if (!B || typeof B.authenticate !== "function") return Promise.resolve({ ok: false, error: "NOT_AVAILABLE" });
    return B.authenticate({ title: title || "ফিঙ্গারপ্রিন্ট দিয়ে খুলুন" })
      .then(function () { return { ok: true }; })
      .catch(function (e) { return { ok: false, error: String((e && (e.code || e.message)) || e) }; });
  }

  /* ---------- ফাইল সেভ ---------- */
  function blobToBase64(blob) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () { res(String(r.result || "").split(",")[1] || ""); };
      r.onerror = rej;
      r.readAsDataURL(blob);
    });
  }
  function saveFile(name, data, mime) {
    mime = mime || "application/octet-stream";
    var blob = data instanceof Blob ? data : new Blob([data], { type: mime });
    var FS = plugin("Filesystem");
    if (FS && typeof FS.writeFile === "function") {
      return blobToBase64(blob).then(function (b64) {
        return FS.writeFile({ path: name, data: b64, directory: "DOCUMENTS", recursive: true });
      }).then(function (r) {
        return { ok: true, uri: (r && r.uri) || "", name: name, native: true };
      }).catch(function () { return webDownload(name, blob); });
    }
    return Promise.resolve(webDownload(name, blob));
  }
  function webDownload(name, blob) {
    try {
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { try { URL.revokeObjectURL(a.href); } catch (e) {} }, 4000);
      return { ok: true, name: name, native: false };
    } catch (e) { return { ok: false, error: String(e && e.message || e), name: name }; }
  }

  /* ---------- শেয়ার ---------- */
  function shareText(title, text, url) {
    var SH = plugin("Share");
    if (SH && typeof SH.share === "function") {
      return SH.share({ title: title || "", text: text || "", url: url || undefined, dialogTitle: title || "শেয়ার" })
        .then(function () { return { ok: true }; })
        .catch(function (e) { return { ok: false, error: String(e && e.message || e) }; });
    }
    if (root.navigator && typeof root.navigator.share === "function") {
      return root.navigator.share({ title: title || "", text: text || "", url: url || undefined })
        .then(function () { return { ok: true }; })
        .catch(function (e) { return { ok: false, error: String(e && e.message || e) }; });
    }
    return copyText((text || "") + (url ? "\n" + url : "")).then(function (ok) {
      return { ok: ok, copied: ok, error: ok ? "" : "শেয়ার করা যায়নি" };
    });
  }
  function shareFile(name, data, mime, title, text) {
    mime = mime || "application/octet-stream";
    var blob = data instanceof Blob ? data : new Blob([data], { type: mime });
    var SH = plugin("Share"), FS = plugin("Filesystem");
    if (SH && FS && typeof FS.writeFile === "function" && typeof SH.share === "function") {
      return blobToBase64(blob).then(function (b64) {
        return FS.writeFile({ path: name, data: b64, directory: "CACHE", recursive: true });
      }).then(function (r) {
        return SH.share({ title: title || name, text: text || "", files: [r.uri], dialogTitle: title || "শেয়ার" });
      }).then(function () { return { ok: true }; })
        .catch(function () { return saveFile(name, blob, mime); });
    }
    if (root.navigator && typeof root.navigator.share === "function" && typeof File !== "undefined") {
      try {
        var f = new File([blob], name, { type: mime });
        if (!root.navigator.canShare || root.navigator.canShare({ files: [f] })) {
          return root.navigator.share({ title: title || name, text: text || "", files: [f] })
            .then(function () { return { ok: true }; })
            .catch(function () { return saveFile(name, blob, mime); });
        }
      } catch (e) { /* fallback নিচে */ }
    }
    return saveFile(name, blob, mime);
  }
  function copyText(text) {
    try {
      if (root.navigator && root.navigator.clipboard && root.navigator.clipboard.writeText) {
        return root.navigator.clipboard.writeText(String(text || "")).then(function () { return true; }).catch(function () { return false; });
      }
    } catch (e) {}
    try {
      var ta = document.createElement("textarea");
      ta.value = String(text || ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      var ok = document.execCommand && document.execCommand("copy");
      ta.remove();
      return Promise.resolve(!!ok);
    } catch (e) { return Promise.resolve(false); }
  }

  /* ---------- নোটিফিকেশন ---------- */
  function notifPlugin() { return plugin("LocalNotifications"); }
  function requestNotifPermission() {
    var LN = notifPlugin();
    if (!LN) return Promise.resolve(false);
    try {
      if (typeof LN.requestPermissions === "function") {
        return LN.requestPermissions().then(function (r) { return !!(r && r.display === "granted"); }).catch(function () { return false; });
      }
      if (typeof LN.checkPermissions === "function") {
        return LN.checkPermissions().then(function (r) { return !!(r && r.display === "granted"); }).catch(function () { return false; });
      }
    } catch (e) {}
    return Promise.resolve(false);
  }
  function scheduleNotifications(list) {
    var LN = notifPlugin();
    if (!LN || typeof LN.schedule !== "function" || !list || !list.length) return Promise.resolve(false);
    return requestNotifPermission().then(function (granted) {
      if (!granted) return false;
      var notifs = list.map(function (n, i) {
        return {
          id: 1000 + i,
          title: n.title || "Confidence Hisab",
          body: n.body || "",
          schedule: n.at ? { at: new Date(n.at), allowWhileIdle: true } : undefined,
          extra: n.extra || {}
        };
      });
      var cancel = (typeof LN.getPending === "function")
        ? LN.getPending().then(function (p) {
            var ids = ((p && p.notifications) || []).map(function (x) { return { id: x.id }; });
            return ids.length && typeof LN.cancel === "function" ? LN.cancel({ notifications: ids }) : null;
          }).catch(function () { return null; })
        : Promise.resolve(null);
      return cancel.then(function () { return LN.schedule({ notifications: notifs }); })
        .then(function () { return true; }).catch(function () { return false; });
    }).catch(function () { return false; });
  }
  function notifyNow(title, body) {
    return scheduleNotifications([{ title: title, body: body, at: new Date(Date.now() + 1500) }]);
  }

  /* ---------- প্রিন্ট (v1.0.7; v1.0.8: কাগজের মাপ) ----------
   * opts: {mediaWidthMils, mediaHeightMils, mediaName, margins:"none"|"default",
   *        monochrome:true} — লেবেল ছাপায় লেবেলের নিজের মাপের পেজ হয়। */
  function printHTML(html, title, opts) {
    var P = plugin("HisabPrint");
    if (!P || typeof P.print !== "function") return Promise.reject(new Error("PRINT_NOT_AVAILABLE"));
    opts = opts || {};
    return P.print({
      html: String(html || ""), title: title || "Confidence Hisab",
      mediaWidthMils: Number(opts.mediaWidthMils) || 0,
      mediaHeightMils: Number(opts.mediaHeightMils) || 0,
      mediaName: String(opts.mediaName || ""),
      margins: opts.margins === "none" ? "none" : "default",
      monochrome: !!opts.monochrome
    }).then(function () { return { ok: true }; });
  }

  /* ---------- ব্যাক বোতাম ---------- */
  var backHandler = null;
  function onBackButton(fn) {
    backHandler = fn;
    var App = plugin("App");
    if (App && typeof App.addListener === "function") {
      try {
        App.addListener("backButton", function (ev) {
          try { if (backHandler) backHandler(ev || {}); } catch (e) {}
        });
        return true;
      } catch (e) { return false; }
    }
    return false;
  }
  function exitApp() {
    var App = plugin("App");
    if (App && typeof App.exitApp === "function") {
      try { App.exitApp(); return true; } catch (e) { return false; }
    }
    return false;
  }

  /* ---------- ছবি বাছাই (ওয়েব file input; ক্যামেরা capture attribute) ---------- */
  /* v1.0.16 (#2): ছবি সর্বোচ্চ 800px, JPEG ~80% — ফোনের বড় ছবি স্টোরেজ
   * ভরিয়ে সেভ নষ্ট করবে না। পড়া না গেলে স্পষ্ট ত্রুটি। */
  function downscaleImage(dataUrl, maxSide, quality) {
    maxSide = maxSide || 800; quality = quality == null ? 0.8 : quality;
    return new Promise(function (resolve, reject) {
      try {
        var img = new Image();
        img.onload = function () {
          try {
            var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
            if (!w || !h) { reject(new Error("ছবি পড়া যায়নি")); return; }
            var scale = Math.min(1, maxSide / Math.max(w, h));
            var cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
            var cv = document.createElement("canvas"); cv.width = cw; cv.height = ch;
            var ctx = cv.getContext("2d");
            ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, cw, ch);
            ctx.drawImage(img, 0, 0, cw, ch);
            resolve(cv.toDataURL("image/jpeg", quality));
          } catch (e) { reject(e); }
        };
        img.onerror = function () { reject(new Error("ছবি পড়া যায়নি")); };
        img.src = dataUrl;
      } catch (e) { reject(e); }
    });
  }
  function pickImage2(useCamera) {
    return new Promise(function (resolve) {
      try {
        var inp = document.createElement("input");
        inp.type = "file"; inp.accept = "image/*";
        if (useCamera) inp.setAttribute("capture", "environment");
        inp.onchange = function () {
          var f = inp.files && inp.files[0];
          if (!f) { resolve({ ok: false, cancelled: true }); return; }
          var r = new FileReader();
          r.onload = function () {
            downscaleImage(String(r.result || "")).then(function (small) {
              resolve({ ok: true, dataUrl: small });
            }).catch(function () { resolve({ ok: false, error: "ছবি পড়া যায়নি — অন্য ছবি বাছুন।" }); });
          };
          r.onerror = function () { resolve({ ok: false, error: "ছবি পড়া যায়নি — অন্য ছবি বাছুন।" }); };
          r.readAsDataURL(f);
        };
        inp.click();
      } catch (e) { resolve({ ok: false, error: "ছবি বাছা যায়নি।" }); }
    });
  }
  function pickImage(useCamera) {
    return pickImage2(useCamera).then(function (r) { return r && r.ok ? r.dataUrl : null; });
  }
  /* v1.0.27 (Phase 2, E/J): স্ক্যানের জন্য বড় ছবি (≤1600px) — OCR-এ
   * ছোট ছবিতে লেখা পড়া যায় না; এই ছবিটাই বিলের ছবি হিসেবে থাকে। */
  function pickImageForScan(useCamera) {
    return new Promise(function (resolve) {
      try {
        var inp = document.createElement("input");
        inp.type = "file"; inp.accept = "image/*";
        if (useCamera) inp.setAttribute("capture", "environment");
        inp.onchange = function () {
          var f = inp.files && inp.files[0];
          if (!f) { resolve({ ok: false, cancelled: true }); return; }
          var r = new FileReader();
          r.onload = function () {
            downscaleImage(String(r.result || ""), 1600, 0.85).then(function (big) {
              resolve({ ok: true, dataUrl: big });
            }).catch(function () { resolve({ ok: false, error: "ছবি পড়া যায়নি — অন্য ছবি বাছুন।" }); });
          };
          r.onerror = function () { resolve({ ok: false, error: "ছবি পড়া যায়নি — অন্য ছবি বাছুন।" }); };
          r.readAsDataURL(f);
        };
        inp.click();
      } catch (e) { resolve({ ok: false, error: "ছবি বাছা যায়নি।" }); }
    });
  }
  /* ---------- OCR (ML Kit, অফলাইন) ---------- */
  function ocrAvailable() {
    if (!isNative()) return Promise.resolve(false);
    var O = plugin("HisabOcr");
    if (!O || typeof O.isAvailable !== "function") return Promise.resolve(false);
    return O.isAvailable().then(function (r) { return !!(r && r.available); }).catch(function () { return false; });
  }
  function recognizeText(dataUrl) {
    var O = plugin("HisabOcr");
    if (!O || typeof O.recognizeText !== "function") return Promise.reject(new Error("OCR_NOT_AVAILABLE"));
    return O.recognizeText({ image: String(dataUrl || "") }).then(function (r) {
      return { text: (r && r.text) || "", blocks: (r && r.blocks) || [], width: (r && r.width) || 0, height: (r && r.height) || 0 };
    });
  }
  /* v1.0.28: বিলের ছবি ঘোরানো (ল্যান্ডস্কেপ/উল্টো ছবিতে OCR রিট্রাই) */
  function rotateImage(dataUrl, deg) {
    return new Promise(function (resolve, reject) {
      try {
        var img = new Image();
        img.onload = function () {
          try {
            var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
            if (!w || !h) { reject(new Error("ছবি পড়া যায়নি")); return; }
            var swap = Math.abs(deg % 180) === 90;
            var cv = document.createElement("canvas");
            cv.width = swap ? h : w; cv.height = swap ? w : h;
            var ctx = cv.getContext("2d");
            ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, cv.width, cv.height);
            ctx.translate(cv.width / 2, cv.height / 2);
            ctx.rotate(deg * Math.PI / 180);
            ctx.drawImage(img, -w / 2, -h / 2, w, h);
            resolve(cv.toDataURL("image/jpeg", 0.9));
          } catch (e) { reject(e); }
        };
        img.onerror = function () { reject(new Error("ছবি পড়া যায়নি")); };
        img.src = dataUrl;
      } catch (e) { reject(e); }
    });
  }
  /* ---------- ভয়েস এন্ট্রি (SpeechRecognizer, bn-BD) ---------- */
  function speechAvailable() {
    if (!isNative()) return Promise.resolve(false);
    var SP = plugin("HisabSpeech");
    if (!SP || typeof SP.isAvailable !== "function") return Promise.resolve(false);
    return SP.isAvailable().then(function (r) { return !!(r && r.available); }).catch(function () { return false; });
  }
  /* onPartial(text) — মাঝপথের পাঠ্য; ফেরত Promise<{text}> বা কোডসহ reject */
  function speechListen(lang, onPartial) {
    var SP = plugin("HisabSpeech");
    if (!SP || typeof SP.start !== "function") return Promise.reject(new Error("NOT_AVAILABLE"));
    var handle = null;
    if (onPartial && typeof SP.addListener === "function") {
      try { handle = SP.addListener("partial", function (ev) { if (ev && ev.text) onPartial(ev.text); }); } catch (e) {}
    }
    return SP.start({ lang: lang || "bn-BD" }).then(function (r) {
      if (handle && handle.remove) handle.remove();
      return { text: (r && r.text) || "" };
    }).catch(function (e) {
      if (handle && handle.remove) handle.remove();
      throw e;
    });
  }
  function speechStop() {
    var SP = plugin("HisabSpeech");
    if (SP && typeof SP.stop === "function") { try { SP.stop(); } catch (e) {} }
  }
  function pickFile(accept) {
    return new Promise(function (resolve) {
      try {
        var inp = document.createElement("input");
        inp.type = "file"; if (accept) inp.accept = accept;
        inp.onchange = function () { resolve((inp.files && inp.files[0]) || null); };
        inp.click();
      } catch (e) { resolve(null); }
    });
  }

  root.Native = {
    isNative: isNative, plugin: plugin,
    saveFile: saveFile, shareText: shareText, shareFile: shareFile, copyText: copyText,
    requestNotifPermission: requestNotifPermission, scheduleNotifications: scheduleNotifications, notifyNow: notifyNow,
    onBackButton: onBackButton, exitApp: exitApp,
    pickImage: pickImage, pickImage2: pickImage2, downscaleImage: downscaleImage, pickFile: pickFile,
    pickImageForScan: pickImageForScan, ocrAvailable: ocrAvailable, recognizeText: recognizeText, rotateImage: rotateImage,
    speechAvailable: speechAvailable, speechListen: speechListen, speechStop: speechStop,
    biometricAvailable: biometricAvailable, biometricAuth: biometricAuth,
    printHTML: printHTML
  };
})(typeof self !== "undefined" ? self : this);
