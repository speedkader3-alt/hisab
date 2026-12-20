/* ============================================================================
 * ব্যবসার হিসাব — ডাটা স্তর (store.js)
 * ----------------------------------------------------------------------------
 * পুরনো অ্যাপের ডাটা-আচরণ হুবহু: localStorage কী `business-hisab-v2`
 * (MULTI মোডে `business-hisab-mu-<projectId>-<shop>`), প্রতিটা মিউটেশনে
 * সিঙ্ক্রোনাস লোকাল সেভ + Firestore write-through (`shops/<shop>/docs/
 * <k>_<id>` ডকে {j:JSON}), snapshot এলে D পুনর্গঠন, owner-pending
 * বুটস্ট্র্যাপ, ব্যাকআপ = কাঁচা JSON.stringify(D), ইমপোর্ট = merge।
 *
 * নতুন কালেকশনের Firestore ডক: `zz_<kind>_<id>` — পুরনো ওয়েব অ্যাপ
 * এগুলো উপেক্ষা করে (প্রথম অক্ষর 'z' তার বালতিতে নেই), তাই একই
 * Firebase প্রজেক্টে ওয়েব ও Android একসঙ্গে চলতে পারে। সেটিংস ডক
 * `zz_settings_main`, মাস-লক ডক `zz_lockedMonths_main`।
 *
 * লোডের ক্রম: engine.js আগে, তারপর store.js (ব্রাউজারে)। Node-এ
 * require('./engine.js') নিজে থেকে হয়।
 * ========================================================================== */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) module.exports = factory(root);
  else root.S = factory(root);
})(typeof self !== "undefined" ? self : this, function (root) {
  "use strict";
  var H = root.H || (typeof require !== "undefined" ? require("./engine.js") : null);
  if (!H) throw new Error("engine.js আগে লোড করুন (H পাওয়া যায়নি)");
  /* v1.0.24: সংস্করণ-গেটের জন্য নিজের সংস্করণ (gradle versionCode-এর সঙ্গে মিলিয়ে) */
  var APP_VC = 37, APP_VN = "1.0.36";

  /* ---------------- storage (localStorage বা মেমরি fallback) ---------------- */
  var memStore = {};
  var storage = null;
  function defaultStorage() {
    try {
      if (typeof localStorage !== "undefined") {
        var t = "__hisab_test__"; localStorage.setItem(t, "1"); localStorage.removeItem(t);
        return localStorage;
      }
    } catch (e) { /* fallback */ }
    return {
      getItem: function (k) { return k in memStore ? memStore[k] : null; },
      setItem: function (k, v) { memStore[k] = String(v); },
      removeItem: function (k) { delete memStore[k]; }
    };
  }
  storage = defaultStorage();
  function sget(k) { try { return storage.getItem(k); } catch (e) { return null; } }
  /* v1.0.16 (#2): সেভ ব্যর্থ হলে আর নীরব নয় — ফল ফেরত যায়, উপরের স্তর
   * স্পষ্ট বার্তা দেখায়। ব্যর্থ সেভ কখনো "সেভ হয়েছে" বলবে না। */
  function sset(k, v) { try { storage.setItem(k, v); return true; } catch (e) { return false; } }
  function sdel(k) { try { storage.removeItem(k); } catch (e) { /* উপেক্ষা */ } }
  var LAST_LSAVE_OK = true, PHOTO_SAVE_OK = true, STORAGE_ERR_MSG = "";
  function storageFail() {
    if (LAST_LSAVE_OK) return null;
    return { ok: false, storageFull: true, errors: [{ code: "storage-full", msg: "ফোনের স্টোরেজ ভরে গেছে — এই সেভ ফোনে সংরক্ষণ হয়নি। এখনই ব্যাকআপ নিন, তারপর অপ্রয়োজনীয় ছবি/ডাটা কমিয়ে আবার সেভ করুন।" }], warnings: [] };
  }
  function storageError() { return { failed: !LAST_LSAVE_OK, photoFailed: !PHOTO_SAVE_OK, msg: STORAGE_ERR_MSG }; }
  /* v1.0.16 (#2): ছবি মূল ডাটা থেকে আলাদা কী-তে থাকে — ছবির জায়গা ভরলেও
   * বিল/এন্ট্রির সেভ আটকায় না। মূল ডাটায় ছবির বদলে "ph:<id>" রেফারেন্স;
   * ক্লাউডে আগের মতোই পুরো ছবিসহ রেকর্ড যায় (cput মেমরির রেকর্ড পাঠায়)। */
  var PHOTOS = {}; var LAST_PHOTOS_JSON = null;
  function photoKey() { return KEY + "-photos"; }
  function collectPhotos() {
    var map = {};
    (D.k || []).forEach(function (p) { if (p && p.id && typeof p.image === "string" && p.image.indexOf("data:") === 0) map[p.id] = p.image; });
    (D.khata || []).forEach(function (e) { if (e && e.id && typeof e.photo === "string" && e.photo.indexOf("data:") === 0) map["kh_" + e.id] = e.photo; });
    /* v1.0.27 (Phase 2, E/I): ক্রয়ের বিলের ছবি একই ছবি-পাইপলাইনে (bp_<id>) */
    (D.p || []).forEach(function (o) { if (o && o.id && typeof o.billPhoto === "string" && o.billPhoto.indexOf("data:") === 0) map["bp_" + o.id] = o.billPhoto; });
    return map;
  }
  function persistedData() {
    var copy = Object.assign({}, D);
    /* v1.0.27 (F-06): PIN হ্যাশ মূল ডাটা/স্ন্যাপশটে থাকে না — ডিভাইসের
     * আলাদা কীতে থাকে (hisab-pin-local)। */
    if (copy.settings) { copy.settings = Object.assign({}, copy.settings); delete copy.settings.appLock; }
    copy.k = (D.k || []).map(function (p) {
      return (p && typeof p.image === "string" && p.image.indexOf("data:") === 0) ? Object.assign({}, p, { image: "ph:" + p.id }) : p;
    });
    copy.khata = (D.khata || []).map(function (e) {
      return (e && typeof e.photo === "string" && e.photo.indexOf("data:") === 0) ? Object.assign({}, e, { photo: "ph:kh_" + e.id }) : e;
    });
    copy.p = (D.p || []).map(function (o) {
      return (o && typeof o.billPhoto === "string" && o.billPhoto.indexOf("data:") === 0) ? Object.assign({}, o, { billPhoto: "ph:bp_" + o.id }) : o;
    });
    return copy;
  }
  function rehydratePhotos() {
    /* v1.0.22: ছবি এখনো হাতে না এলে (IDB লোড বাকি) রেফারেন্স
     * মুছে ফেলা হয় না — নাহলে বুটের পরের সেভেই ছবি হারাত। */
    (D.k || []).forEach(function (p) {
      if (p && typeof p.image === "string" && p.image.indexOf("ph:") === 0 && PHOTOS[p.image.slice(3)]) p.image = PHOTOS[p.image.slice(3)];
    });
    (D.khata || []).forEach(function (e) {
      if (e && typeof e.photo === "string" && e.photo.indexOf("ph:") === 0 && PHOTOS[e.photo.slice(3)]) e.photo = PHOTOS[e.photo.slice(3)];
    });
    (D.p || []).forEach(function (o) {
      if (o && typeof o.billPhoto === "string" && o.billPhoto.indexOf("ph:") === 0 && PHOTOS[o.billPhoto.slice(3)]) o.billPhoto = PHOTOS[o.billPhoto.slice(3)];
    });
  }
  /* "ph:<id>" রেফারেন্সকে আসল ছবিতে মেলানো (হ্যাশ/আপলোডের জন্য) */
  function resolvePhotoVal(v) {
    if (typeof v === "string" && v.indexOf("ph:") === 0) {
      var pid = v.slice(3);
      return PHOTOS[pid] || BLOBS[PHOTO_BLOBKEY[pid]] || v;
    }
    return v;
  }
  /* v1.0.24: ছবির রেফারেন্স (ph:<id>) আর আসল ছবি (data:) একই মানের
   * দুই রূপ। যে ডিভাইসে ছবির ভান্ডার নেই (জায়গা ভরা/ছবি হারানো) তার
   * রেকর্ডে ph: রেফারেন্স থাকে; ক্লাউডে আসল ছবি থাকলে সেটাই নীরবে
   * নেওয়া হয় ও ভান্ডার সারিয়ে তোলা হয় — নাহলে দুই ডিভাইস পালাক্রমে
   * একে অপরের রূপ বদলে সিঙ্ক-মিলের ঘুরপাক তৈরি করে (2026-12-10-এর
   * ঘটনা)। উল্টোটা হলে (ক্লাউডে ph:, এখানে আসল ছবি) আসল ছবি একবার
   * ক্লাউডে ফেরত যায়, ঘটনা/ইতিহাস ছাড়াই। */
  function isPhRef(v) { return typeof v === "string" && v.indexOf("ph:") === 0; }
  function isDataUrl(v) { return typeof v === "string" && v.indexOf("data:") === 0; }
  function healPhotoField(local, cloud, f) {
    if (!local || !cloud) return false;
    if (isPhRef(local[f]) && isDataUrl(cloud[f])) {
      PHOTOS[local[f].slice(3)] = cloud[f];
      local[f] = cloud[f];
      return true;
    }
    return false;
  }
  function healPhotoRefs(local, cloud) {
    var healed = healPhotoField(local, cloud, "image") | healPhotoField(local, cloud, "photo") | healPhotoField(local, cloud, "billPhoto");
    return !!healed;
  }
  /* v1.0.27 (F-04 আংশিক): ক্লাউড ডকে j-এর পাশাপাশি সার্ভার-যাচাইযোগ্য
   * ঘর — m (মাস YYYY-MM, রেকর্ডের তারিখ থেকে), br (শাখা), l_ ডকে
   * actorUid (লেখক)। পুরনো ডকে এগুলো নেই — নিয়ম শুধু থাকলেই যাচাই
   * করে, তাই মিশ্র-সংস্করণে ভাঙে না (সংস্করণ-গেট আপডেট বাধ্য করবে)। */
  function cloudDocBody(kind, record) {
    if (kind === "settings") return { j: JSON.stringify(settingsForSync()) };
    if (kind === "lockedMonths") return { j: JSON.stringify(D.lockedMonths || []), months: (D.lockedMonths || []).slice() };
    var body = { j: JSON.stringify(recordForCloud(record)) };
    if (record && typeof record === "object") {
      if (kind !== "l" && typeof record.d === "string" && /^\d{4}-\d{2}/.test(record.d)) body.m = record.d.slice(0, 7);
      if (kind !== "l" && record.branchId) body.br = String(record.branchId);
      if (kind === "l") {
        var au = ME_UID || (currentUser() && currentUser().id) || "";
        if (au) body.actorUid = String(au);
      }
    }
    return body;
  }
  function recordForCloud(record) {
    if (!record || typeof record !== "object") return record;
    var need = (typeof record.image === "string" && record.image.indexOf("ph:") === 0) ||
      (typeof record.photo === "string" && record.photo.indexOf("ph:") === 0) ||
      (typeof record.billPhoto === "string" && record.billPhoto.indexOf("ph:") === 0);
    if (!need) return record;
    var c = Object.assign({}, record);
    if (typeof c.image === "string") c.image = resolvePhotoVal(c.image);
    if (typeof c.photo === "string") c.photo = resolvePhotoVal(c.photo);
    if (typeof c.billPhoto === "string") c.billPhoto = resolvePhotoVal(c.billPhoto);
    return c;
  }
  function loadPhotos() {
    PHOTOS = {};
    try { var o = JSON.parse(sget(photoKey()) || "null"); if (o && typeof o === "object" && !Array.isArray(o)) PHOTOS = o; } catch (e) { PHOTOS = {}; }
  }
  /* v1.0.22: IndexedDB স্তর — ছবি (content-addressed blob) ও স্ন্যাপশট
   * বড় জায়গায় থাকে; মূল হিসাব ও unsent আগের মতোই localStorage-এ
   * (বুট সিঙ্ক্রোনাস ও নিরাপদ)। IDB না থাকলে বা ব্যর্থ হলে পুরনো
   * localStorage পথই চলে — তথ্য হারায় না, বুট আটকায় না। স্ন্যাপশট
   * ছবির কপি নয়, blob-এর রেফারেন্স রাখে (একই ছবি একবারই থাকে)। */
  var IDB = { ok: false, db: null, ready: null };
  var IDB_MIGRATED = false;
  var BLOBS = {};          /* blobKey -> dataUrl */
  var BLOBS_WRITTEN = {};  /* blobKey -> 1 (IDB-তে লেখা হয়ে গেছে) */
  var PHOTO_BLOBKEY = {};  /* photoId -> blobKey (বর্তমান ছবি) */
  var SNAP_PAYLOADS = {};  /* snapId -> payload string (মেমরি ক্যাশ) */
  function blobKeyFor(dataUrl) {
    var h1 = 5381, h2 = 52711;
    for (var i = 0; i < dataUrl.length; i++) { var c = dataUrl.charCodeAt(i); h1 = ((h1 << 5) + h1 + c) | 0; h2 = ((h2 << 5) + h2 + c) | 0; }
    return "b" + (h1 >>> 0).toString(36) + "." + (h2 >>> 0).toString(36) + ":" + dataUrl.length;
  }
  function idbFactory() {
    try { if (root && root.indexedDB) return root.indexedDB; } catch (e) {}
    try { if (typeof indexedDB !== "undefined" && indexedDB) return indexedDB; } catch (e) {}
    return null;
  }
  function idbAvailable() { return !!idbFactory(); }
  function idbOpen() {
    if (IDB.ready) return IDB.ready;
    IDB.ready = new Promise(function (res) {
      var factory = idbFactory();
      if (!factory) { res(false); return; }
      try {
        var rq = factory.open("confidence-hisab-v1", 1);
        rq.onupgradeneeded = function () {
          var db = rq.result;
          if (!db.objectStoreNames.contains("blobs")) db.createObjectStore("blobs");
          if (!db.objectStoreNames.contains("snaps")) db.createObjectStore("snaps");
        };
        rq.onsuccess = function () { IDB.db = rq.result; IDB.ok = true; res(true); };
        rq.onerror = function () { res(false); };
        rq.onblocked = function () { res(false); };
      } catch (e) { res(false); }
    });
    return IDB.ready;
  }
  function idbReq(store, mode, fn) {
    return idbOpen().then(function (ok) {
      if (!ok) return null;
      return new Promise(function (res) {
        try {
          var tx = IDB.db.transaction(store, mode);
          var rq = fn(tx.objectStore(store));
          var out;
          if (rq) rq.onsuccess = function () { out = rq.result; };
          tx.oncomplete = function () { res(out === undefined ? true : out); };
          tx.onerror = function () { res(null); };
          tx.onabort = function () { res(null); };
        } catch (e) { res(null); }
      });
    });
  }
  function idbPut(store, key, val) { return idbReq(store, "readwrite", function (os) { os.put(val, key); }).then(function (r) { return r !== null; }); }
  function idbGet(store, key) { return idbReq(store, "readonly", function (os) { return os.get(key); }); }
  function idbDel(store, key) { return idbReq(store, "readwrite", function (os) { os.delete(key); }).then(function (r) { return r !== null; }); }
  function idbGetAll(store) {
    return idbOpen().then(function (ok) {
      if (!ok) return null;
      return new Promise(function (res) {
        try {
          var tx = IDB.db.transaction(store, "readonly"), os = tx.objectStore(store);
          var keys = null, vals = null;
          var kr = os.getAllKeys(); kr.onsuccess = function () { keys = kr.result; };
          var vr = os.getAll(); vr.onsuccess = function () { vals = vr.result; };
          tx.oncomplete = function () {
            if (!keys || !vals) { res(null); return; }
            var m = {}; keys.forEach(function (k, i) { m[k] = vals[i]; }); res(m);
          };
          tx.onerror = function () { res(null); };
        } catch (e) { res(null); }
      });
    });
  }
  function idbKey(k) { return KEY + "|" + k; }
  function idbPutBlob(bk, dataUrl) {
    BLOBS[bk] = dataUrl;
    if (BLOBS_WRITTEN[bk]) return Promise.resolve(true);
    return idbPut("blobs", idbKey(bk), dataUrl).then(function (ok) { if (ok) BLOBS_WRITTEN[bk] = 1; return ok; });
  }
  function persistPhotoIndex() { return idbPut("blobs", idbKey("photoindex"), JSON.stringify(PHOTO_BLOBKEY)); }
  /* ছবি সংরক্ষণ: IDB মোডে blob+index (async; ব্যর্থতা স্পষ্ট বার্তায়),
   * নাহলে আগের localStorage পথ (sync ফল ফেরত)। */
  function persistPhotos() {
    if (!IDB_MIGRATED) {
      /* v1.0.36: ছবি না বদলালে আবার লেখা নয় (আটকানো কমাতে) */
      var pj = JSON.stringify(PHOTOS);
      if (pj === LAST_PHOTOS_JSON) { PHOTO_SAVE_OK = true; return true; }
      var ok = sset(photoKey(), pj);
      if (ok) LAST_PHOTOS_JSON = pj;
      PHOTO_SAVE_OK = ok;
      return ok;
    }
    var jobs = [], changed = false;
    Object.keys(PHOTOS).forEach(function (id) {
      var bk = blobKeyFor(PHOTOS[id]);
      if (PHOTO_BLOBKEY[id] !== bk) { PHOTO_BLOBKEY[id] = bk; changed = true; }
      if (!BLOBS_WRITTEN[bk]) jobs.push(idbPutBlob(bk, PHOTOS[id]));
    });
    Object.keys(PHOTO_BLOBKEY).forEach(function (id) { if (!(id in PHOTOS)) { delete PHOTO_BLOBKEY[id]; changed = true; } });
    PHOTO_SAVE_OK = true;
    Promise.all(jobs).then(function (rs) {
      if (!rs.every(function (r) { return r; })) {
        PHOTO_SAVE_OK = false;
        STORAGE_ERR_MSG = "ছবি সংরক্ষণ হয়নি — জায়গা/ডাটাবেস সমস্যা। ব্যাকআপ নিন।";
        setStatus("⚠ ছবি সংরক্ষণ হয়নি — ব্যাকআপ নিন", 1);
        emitError(new Error("photo-idb-full"), { type: "photo-storage-full", msg: STORAGE_ERR_MSG });
        return;
      }
      if (changed) persistPhotoIndex();
    });
    return true;
  }
  function getSnapPayload(id) {
    if (SNAP_PAYLOADS[id] != null) return SNAP_PAYLOADS[id];
    var raw = sget(KEY + "-snap-" + id);
    if (raw != null) SNAP_PAYLOADS[id] = raw;
    return raw;
  }
  /* স্ন্যাপশটের ছবি: পুরনো payload-এ সরাসরি, নতুনে blob রেফারেন্সে */
  function snapPayloadPhotos(snap) {
    if (snap && snap.photos && typeof snap.photos === "object") return Promise.resolve({ photos: snap.photos, missing: 0, refs: null });
    var refs = (snap && snap.photoRefs) || {};
    var out = {}, missing = 0, jobs = [];
    Object.keys(refs).forEach(function (pid) {
      var bk = refs[pid];
      if (BLOBS[bk]) { out[pid] = BLOBS[bk]; return; }
      jobs.push(idbGet("blobs", idbKey(bk)).then(function (v) {
        if (typeof v === "string") { BLOBS[bk] = v; BLOBS_WRITTEN[bk] = 1; out[pid] = v; } else missing++;
      }));
    });
    return Promise.all(jobs).then(function () { return { photos: out, missing: missing, refs: refs }; });
  }
  /* অপ্রয়োজনীয় blob সরানো — বর্তমান ছবি, রাখা স্ন্যাপশট ও বাকি
   * সিঙ্ক-বাছাইয়ের ছবি কখনো মোছা হয় না। */
  function gcBlobs() {
    if (!IDB_MIGRATED) return Promise.resolve(false);
    var keep = {};
    Object.keys(PHOTO_BLOBKEY).forEach(function (id) { keep[PHOTO_BLOBKEY[id]] = 1; });
    loadSnapIndex().forEach(function (x) {
      var raw = getSnapPayload(x.id); if (!raw) return;
      try { var s = JSON.parse(raw); Object.keys(s.photoRefs || {}).forEach(function (pid) { keep[s.photoRefs[pid]] = 1; }); } catch (e) {}
    });
    loadChoices(); SYNC_CHOICES.forEach(function (c) { [c.l, c.c].forEach(function (v) { if (v && v.blob) keep[v.blob] = 1; }); });
    var jobs = [];
    Object.keys(BLOBS).forEach(function (bk) {
      if (!keep[bk]) { delete BLOBS[bk]; delete BLOBS_WRITTEN[bk]; jobs.push(idbDel("blobs", idbKey(bk))); }
    });
    return Promise.all(jobs).then(function () { return true; });
  }
  function idbMigKey() { return KEY + "-idbmig-v1"; }
  /* বুটে IDB চালু + একবারের মাইগ্রেশন: localStorage-এর ছবি ও
   * স্ন্যাপশট IDB-তে তুলে যাচাইয়ের পরই localStorage কপি মোছা।
   * মূল ডাটা ও unsent ছোঁয়া হয় না; ব্যর্থ হলে localStorage পথই থাকে। */
  function initIdbStorage() {
    return idbOpen().then(function (ok) {
      if (!ok) return { ok: false, reason: "no-idb" };
      return Promise.all([idbGetAll("blobs"), idbGetAll("snaps")]).then(function (rs) {
        var blobs = rs[0], snaps = rs[1];
        if (!blobs || !snaps) return { ok: false, reason: "idb-read" };
        var prefix = KEY + "|";
        Object.keys(blobs).forEach(function (k) {
          if (k.indexOf(prefix) === 0 && k !== prefix + "photoindex") { BLOBS[k.slice(prefix.length)] = blobs[k]; BLOBS_WRITTEN[k.slice(prefix.length)] = 1; }
        });
        Object.keys(snaps).forEach(function (k) { if (k.indexOf(prefix) === 0) SNAP_PAYLOADS[k.slice(prefix.length)] = snaps[k]; });
        if (sget(idbMigKey()) === "1") {
          IDB_MIGRATED = true;
          try { var ix = JSON.parse(blobs[prefix + "photoindex"] || "null"); if (ix && typeof ix === "object") PHOTO_BLOBKEY = ix; } catch (e) {}
          var loaded = {};
          Object.keys(PHOTO_BLOBKEY).forEach(function (id) { if (BLOBS[PHOTO_BLOBKEY[id]]) loaded[id] = BLOBS[PHOTO_BLOBKEY[id]]; });
          PHOTOS = loaded; rehydratePhotos();
          emit("change", { op: "idbLoad" });
          return { ok: true, migrated: true };
        }
        var jobs = [];
        PHOTOS = collectPhotos();
        Object.keys(PHOTOS).forEach(function (id) {
          var bk = blobKeyFor(PHOTOS[id]); PHOTO_BLOBKEY[id] = bk;
          jobs.push(idbPutBlob(bk, PHOTOS[id]));
        });
        var converted = {};
        loadSnapIndex().forEach(function (x) {
          var raw = sget(KEY + "-snap-" + x.id);
          if (!raw) return;
          try {
            var snap = JSON.parse(raw);
            if (snap && snap.data) {
              var refs = {};
              Object.keys(snap.photos || {}).forEach(function (pid) {
                var bk = blobKeyFor(snap.photos[pid]); refs[pid] = bk;
                if (!BLOBS_WRITTEN[bk]) jobs.push(idbPutBlob(bk, snap.photos[pid]));
              });
              converted[x.id] = JSON.stringify({ data: snap.data, photoRefs: refs });
            }
          } catch (e) {}
        });
        Object.keys(converted).forEach(function (sid) { jobs.push(idbPut("snaps", idbKey(sid), converted[sid])); });
        jobs.push(persistPhotoIndex());
        return Promise.all(jobs).then(function (res) {
          if (!res.every(function (r) { return r; })) return { ok: false, reason: "idb-write" };
          return idbGetAll("snaps").then(function (check) {
            var allThere = Object.keys(converted).every(function (sid) { return check && check[prefix + sid] === converted[sid]; });
            if (!allThere) return { ok: false, reason: "verify" };
            Object.keys(converted).forEach(function (sid) { SNAP_PAYLOADS[sid] = converted[sid]; sdel(KEY + "-snap-" + sid); });
            sdel(photoKey());
            sset(idbMigKey(), "1");
            IDB_MIGRATED = true;
            persistPhotos(); /* মাইগ্রেশনের মাঝে যোগ হওয়া ছবিও IDB-তে */
            emit("change", { op: "idbMigrated" });
            return { ok: true, migrated: true, snaps: Object.keys(converted).length };
          });
        });
      });
    }).catch(function () { return { ok: false, reason: "error" }; });
  }
  function storageUsage() {
    var main = (sget(KEY) || "").length, ph = 0, snapB = 0;
    if (IDB_MIGRATED) {
      Object.keys(BLOBS).forEach(function (bk) { ph += (BLOBS[bk] || "").length; });
      loadSnapIndex().forEach(function (x) { snapB += x.bytes || 0; });
      var quota = 50 * 1024 * 1024;
      return { bytes: main + ph + snapB, mainBytes: main, photoBytes: ph, snapBytes: snapB, quota: quota, pct: (main + ph + snapB) / quota, idb: true };
    }
    ph = (sget(photoKey()) || "").length;
    loadSnapIndex().forEach(function (x) { snapB += (sget(KEY + "-snap-" + x.id) || "").length; });
    var quota2 = 5 * 1024 * 1024;
    return { bytes: main + ph + snapB, mainBytes: main, photoBytes: ph, snapBytes: snapB, quota: quota2, pct: (main + ph + snapB) / quota2, idb: false };
  }
  function storageUsageAsync() {
    var base = storageUsage();
    try {
      if (typeof navigator !== "undefined" && navigator.storage && navigator.storage.estimate) {
        return navigator.storage.estimate().then(function (est) {
          if (est && est.quota) { base.quota = est.quota; base.pct = base.bytes / est.quota; }
          return base;
        }).catch(function () { return base; });
      }
    } catch (e) {}
    return Promise.resolve(base);
  }
  /* ছবি ছোট করার যন্ত্র: ব্রাউজারে Native.downscaleImage; টেস্টে বসানো যায় */
  var downscalerForTest = null;
  function imageDownscaler() {
    if (downscalerForTest) return downscalerForTest;
    try { if (root.Native && typeof root.Native.downscaleImage === "function") return root.Native.downscaleImage; } catch (e) {}
    return null;
  }
  function photoTooBig(dataUrl) { return typeof dataUrl === "string" && dataUrl.length > 350000; }
  function maybeDownscale(dataUrl) {
    if (!photoTooBig(dataUrl)) return Promise.resolve({ ok: true, dataUrl: dataUrl, changed: false });
    var ds = imageDownscaler();
    if (!ds) return Promise.resolve({ ok: true, dataUrl: dataUrl, changed: false, noDownscaler: true });
    return Promise.resolve(ds(dataUrl)).then(function (out) {
      if (out && typeof out === "string" && out.indexOf("data:") === 0) return { ok: true, dataUrl: out, changed: out !== dataUrl };
      return { ok: false, error: "ছবি পড়া যায়নি — অন্য ছবি বাছুন।" };
    }).catch(function () { return { ok: false, error: "ছবি পড়া যায়নি — অন্য ছবি বাছুন।" }; });
  }
  /* v1.0.16 (#2): পুরনো বড় ছবি একবারে ছোট করা (অগ্রগতিসহ)
   * v1.0.18: স্থায়ী পতাকা — পূর্ণ পাস শেষ হলে আর প্রতি বুটে নয়;
   * idle-তে খণ্ডে খণ্ডে, স্ক্রিন আটকায় না। নতুন বড় ছবি যোগ হলে
   * পতাকা সত্ত্বেও আবার পাস হয় (লক্ষ্য থাকলেই)। */
  function migratePhotos(onProgress) {
    var targets = (D.k || []).filter(function (p) { return photoTooBig(p.image); });
    var khTargets = (D.khata || []).filter(function (e) { return photoTooBig(e.photo); });
    var total = targets.length + khTargets.length;
    if (!total) { sset(KEY + "-photomig-v1", "1"); return Promise.resolve({ ok: true, count: 0, failed: 0, total: 0 }); }
    if (!imageDownscaler()) return Promise.resolve({ ok: true, count: 0, failed: 0, total: total, noDownscaler: true });
    var done = 0, changed = 0, failed = 0, jobs = [];
    function step(rec, field, kind) {
      return maybeDownscale(rec[field]).then(function (r) {
        done++;
        if (onProgress) { try { onProgress(done, total); } catch (e) {} }
        if (r.ok && r.changed) { rec[field] = r.dataUrl; changed++; jobs.push(cput(kind, rec, { skipLocalSave: true, quiet: true })); }
        else if (!r.ok) failed++;
        if (done % 5 === 0) return yieldIdle();
      });
    }
    var chain = Promise.resolve();
    targets.forEach(function (p) { chain = chain.then(function () { return step(p, "image", "k"); }); });
    khTargets.forEach(function (e) { chain = chain.then(function () { return step(e, "photo", "khata"); }); });
    return chain.then(function () { sset(KEY + "-photomig-v1", "1"); lsave(); return Promise.all(jobs); })
      .then(function () { emit("change", { op: "migratePhotos" }); return { ok: true, count: changed, failed: failed, total: total }; });
  }

  /* ---------------- অবস্থা ---------------- */
  var D = H.emptyData();
  var FBS = null, MULTI = false, KEY = "business-hisab-v2";
  var col = null, fbAuth = null, fbFs = null, fbReady = false;
  var ME = null, ME_UID = null, MEMBERS = [], memUnsub = null, dataUnsub = null;
  var PEND = null;
  /* v1.0.5 রিফ্রেশ সুরক্ষা (#9): ক্লাউডে না-যাওয়া লেখার তালিকা।
   * UNSENT[docId] = {k, id, op:"put"|"del"} — cput/cdel শুরুতে বসে,
   * সফল হলে মুছে যায়, ব্যর্থ হলে থেকে যায়। পুনর্গঠনে শুধু এই
   * তালিকার রেকর্ডই স্থানীয় কপি থেকে ফেরে — অন্য ডিভাইসে বৈধভাবে
   * মোছা রেকর্ড (তালিকায় নেই) ফেরে না। localStorage-এ থাকে,
   * তাই অ্যাপ বন্ধ-খুললেও তালিকা টিকে। */
  var UNSENT = {}, unsentRetrying = false;
  /* v1.0.18: সিঙ্ক কখনো বুট/স্ক্রিন আটকাবে না — সব ভারী সিঙ্ক কাজ
   * idle সময়ে, ব্যাচে ব্যাচে; permission-denied হলে অটো-রিট্রাই থামে। */
  var unsentPersistDeferred = false, unsentPersistDirty = false;
  var retryHalt = null; /* {at, reason} — permission-denied-এ অটো-রিট্রাই বন্ধ */
  var retryFailRounds = 0, retryTimer = null, retryPromise = null;
  var syncBusy = false;
  function idle(fn, timeout) {
    if (typeof requestIdleCallback !== "undefined") return requestIdleCallback(fn, { timeout: timeout || 1000 });
    return setTimeout(fn, 0);
  }
  function yieldIdle() { return new Promise(function (res) { idle(res, 500); }); }
  function haltKey() { return KEY + "-retryhalt"; }
  function loadRetryHalt() {
    try { var o = JSON.parse(sget(haltKey()) || "null"); retryHalt = (o && o.at) ? o : null; } catch (e) { retryHalt = null; }
  }
  function setRetryHalt(reason) {
    retryHalt = { at: Date.now(), reason: reason || "permission-denied" };
    sset(haltKey(), JSON.stringify(retryHalt));
  }
  function clearRetryHalt() { retryHalt = null; sdel(haltKey()); }
  function retryHalted() {
    if (!retryHalt) return false;
    if (Date.now() - retryHalt.at > 6 * 3600 * 1000) { clearRetryHalt(); return false; }
    return true;
  }
  function retryHaltState() { return retryHalted() ? { halted: true, reason: retryHalt.reason, at: retryHalt.at } : { halted: false }; }
  function setSyncBusy(b) {
    syncBusy = !!b;
    if (syncBusy) setStatus("সিঙ্ক হচ্ছে…");
    else updateSyncStatus();
  }
  var fbFactoryForTest = null;
  var subscribers = [], statusCbs = [], gateCbs = [], errorCbs = [];
  var fbOpts = {};
  var OKT = "✔ ক্লাউডে সংরক্ষিত", BADT = "⚠ ক্লাউডে সেভ হয়নি — এখনই ব্যাকআপ নিন";
  /* v1.0.27 (F-12): Firebase SDK অ্যাপের ভেতরে বান্ডল (js/vendor/) —
   * CDN আক্রান্ত হলেও অ্যাপে বাইরের স্ক্রিপ্ট চলবে না। স্থানীয় ফাইল
   * না পেলে (পুরনো PC ফাইল) CDN-এ ফেরত যায়। */
  var FB_URLS = ["js/vendor/firebase-app-compat.min.js", "js/vendor/firebase-auth-compat.min.js", "js/vendor/firebase-firestore-compat.min.js"];
  var FB_CDN_URLS = ["https://cdnjs.cloudflare.com/ajax/libs/firebase/11.9.0/firebase-app-compat.min.js", "https://cdnjs.cloudflare.com/ajax/libs/firebase/11.9.0/firebase-auth-compat.min.js", "https://cdnjs.cloudflare.com/ajax/libs/firebase/11.9.0/firebase-firestore-compat.min.js"];

  /* v1.0.33: ডাটা-ভার্সন — প্রতিটা emit-এ বাড়ে; calc/search ক্যাশের
   * চাবি (একই ভার্সনে সাজেশনের হিসাব আবার হয় না) */
  var DATA_VER = 1;
  function dataVersion() { return DATA_VER; }
  function emit(event, detail) { DATA_VER++; subscribers.slice().forEach(function (cb) { try { cb(D, event, detail); } catch (e) { /* UI ত্রুটি সিঙ্ক থামাবে না */ } }); }
  function onChange(cb) { subscribers.push(cb); return function () { subscribers = subscribers.filter(function (x) { return x !== cb; }); }; }
  function setStatus(t, bad) { statusCbs.slice().forEach(function (cb) { try { cb(t, !!bad); } catch (e) {} }); }
  function onStatus(cb) { statusCbs.push(cb); return function () { statusCbs = statusCbs.filter(function (x) { return x !== cb; }); }; }
  function gate(state, extra) { gateCbs.slice().forEach(function (cb) { try { cb(state, extra); } catch (e) {} }); if (fbOpts.onGate) { try { fbOpts.onGate(state, extra); } catch (e) {} } }
  function onGate(cb) { gateCbs.push(cb); return function () { gateCbs = gateCbs.filter(function (x) { return x !== cb; }); }; }
  function emitError(err, ctx) { errorCbs.slice().forEach(function (cb) { try { cb(err, ctx); } catch (e) {} }); }
  function onError(cb) { errorCbs.push(cb); return function () { errorCbs = errorCbs.filter(function (x) { return x !== cb; }); }; }

  /* ---------------- না-যাওয়া লেখা (unsent) ---------------- */
  function unsentStoreKey() { return KEY + "-unsent"; }
  function persistUnsent() {
    if (unsentPersistDeferred) { unsentPersistDirty = true; return; }
    sset(unsentStoreKey(), JSON.stringify(UNSENT));
  }
  function flushUnsentPersist() {
    if (unsentPersistDirty) { unsentPersistDirty = false; sset(unsentStoreKey(), JSON.stringify(UNSENT)); }
  }
  function loadUnsent() {
    UNSENT = {};
    try { var o = JSON.parse(sget(unsentStoreKey()) || "null"); if (o && typeof o === "object" && !Array.isArray(o)) UNSENT = o; } catch (e) { UNSENT = {}; }
  }
  function unsentCount() { return Object.keys(UNSENT).length; }
  function unsentList() { return Object.keys(UNSENT).map(function (k) { return UNSENT[k]; }); }
  function unsentStatusText() {
    var held = heldDelInfo();
    if (held.held) return "⚠ অস্বাভাবিক মোছা আটকানো হয়েছে (" + held.count + "টি) — যাচাই করতে চাপ দিন";
    if (retryHalted()) return "⚠ " + unsentCount() + "টি এন্ট্রি ক্লাউডে যায়নি — নিরাপত্তা নিয়ম আপডেট দরকার";
    return "⚠ " + unsentCount() + "টি এন্ট্রি ক্লাউডে যায়নি — দেখতে চাপ দিন";
  }
  function updateSyncStatus() {
    if (unsentCount() > 0) setStatus(unsentStatusText(), 1);
    else if (isOwner() && ownerBlockedCount() > 0) setStatus("⚠ মালিকের সিদ্ধান্ত বাকি: " + ownerBlockedCount() + "টি আটকানো এন্ট্রি — দেখতে চাপ দিন", 1);
    else if (syncChoiceCount() > 0) setStatus("⚠ " + syncChoiceCount() + "টি সিঙ্ক বাছাই বাকি — দেখতে চাপ দিন", 1);
    else setStatus(OKT);
  }
  /* v1.0.20: প্রতিটা না-যাওয়া এন্ট্রিতে উৎস (src) ও কারণ থাকে —
   * "user" = মালিক/কর্মীর নিজের কাজ (মোছা/এডিট), "restore" = স্ন্যাপশট
   * ফেরত আনা থেকে তৈরি, "restore-ok" = মালিকের নিশ্চিত করা ফেরত,
   * "sync" = সিঙ্ক-মার্জ থেকে। উৎসহীন পুরনো এন্ট্রি "user" ধরা হয় না। */
  function unsentDefaultReason(op, src) {
    if (op === "del") {
      if (src === "restore" || src === "restore-ok") return "স্ন্যাপশট ফেরত আনার কারণে তৈরি মোছা";
      if (src === "user") return "মোছা হয়েছে — ক্লাউডে পাঠানো বাকি";
      return "মোছার এন্ট্রি — উৎস যাচাই করুন";
    }
    return "ক্লাউডে পাঠানো বাকি";
  }
  function markUnsent(kind, id, op, src) {
    /* v1.0.31: মালিক/cfg ছাড়া সেটিংস/মাস-লক সার্ভার নেবেই না —
     * সারিতে জমিয়ে কর্মীকে বিরক্ত করা নয় (prevention)। */
    if ((kind === "settings" || kind === "lockedMonths") && MULTI && !canWriteCfg()) return;
    var docId = docIdFor(kind, id);
    /* v1.0.31: আটকানো (blocked) এন্ট্রি একই বিষয়বস্তুতে আবার সারিতে
     * উঠবে না; রেকর্ড আবার বদলালে (hash আলাদা) নতুন চেষ্টা চলবে। */
    if (op === "put" && BLOCKED[docId] && kind !== "settings" && kind !== "lockedMonths") {
      var _rec = (D[kind] || []).find(function (x) { return x.id === id; });
      if (_rec && BLOCKED[docId].hash === stableContent(_rec)) return;
    }
    var prev = UNSENT[docId];
    var s = src || (prev && prev.src) || "sync";
    /* v1.0.34: কার এন্ট্রি যায়নি বোঝা যাবে — নাম/ডিভাইস/সময় গায়ে থাকে
     * (আগের এন্ট্রি থাকলে প্রথমবারের তথ্যই থাকে)। */
    UNSENT[docId] = { k: kind, id: kind === "settings" || kind === "lockedMonths" ? "" : (id || ""), op: op, src: s, reason: (prev && prev.reason) || unsentDefaultReason(op, s),
      at: (prev && prev.at) || Date.now(), by: (prev && prev.by) || currentUserName(), dev: (prev && prev.dev) || deviceLabel() };
    persistUnsent();
  }
  /* v1.0.20: গণ-মোছা সুরক্ষা — নিজের কাজ নয় এমন মোছা ৫০টির বেশি
   * হলে সেগুলো পাঠানো আটকে থাকে; মালিক যাচাই করে পাঠাতে বা বাদ
   * দিতে পারবেন (বাদ দিলে ক্লাউডের অবস্থা ফিরে আসে)। */
  var HELD_DEL_LIMIT = 50;
  function isHeldDel(en) { return en && en.op === "del" && en.src !== "user" && en.src !== "restore-ok"; }
  function heldDels() { return unsentList().filter(isHeldDel); }
  function heldDelInfo() {
    var list = heldDels(), byKind = {};
    list.forEach(function (e) { byKind[e.k] = (byKind[e.k] || 0) + 1; });
    return { count: list.length, byKind: byKind, held: list.length > HELD_DEL_LIMIT };
  }
  function confirmHeldDels() {
    var n = 0;
    Object.keys(UNSENT).forEach(function (docId) {
      if (isHeldDel(UNSENT[docId])) { UNSENT[docId].src = "user"; UNSENT[docId].reason = "মালিক যাচাই করে পাঠানোর অনুমতি দিয়েছেন"; n++; }
    });
    persistUnsent();
    emit("unsent", { remaining: unsentCount() });
    return retryUnsent({ manual: true }).then(function (r) { return { ok: true, confirmed: n, remaining: r.remaining }; });
  }
  function discardHeldDels() {
    var n = heldDels().length;
    if (!n) return Promise.resolve({ ok: true, discarded: 0 });
    takeSnapshot("prerestore"); /* বাদ দেওয়ার আগের অবস্থাও থাকে */
    Object.keys(UNSENT).forEach(function (docId) { if (isHeldDel(UNSENT[docId])) delete UNSENT[docId]; });
    persistUnsent();
    emit("unsent", { remaining: unsentCount() });
    if (col) {
      /* ক্লাউডের অবস্থা আবার পড়া — আটকানো মোছার রেকর্ডগুলো ফিরে আসে */
      return refreshFromCloud().then(function (r) { return { ok: !!(r && r.ok), discarded: n, remaining: unsentCount() }; });
    }
    lsave(); updateSyncStatus();
    return Promise.resolve({ ok: true, discarded: n, remaining: unsentCount() });
  }
  /* v1.0.14: ব্যর্থতার কারণ সহজ বাংলায় এন্ট্রির গায়ে লিখে রাখা হয়,
   * যাতে না-যাওয়া তালিকায় কারণসহ দেখা যায়। */
  function unsentReasonText(e) {
    var c = (e && e.code) || "";
    if (c === "permission-denied") return "সার্ভারের অনুমতি নেই — নিরাপত্তা নিয়ম আপডেট করে আবার পাঠান";
    if (c === "unavailable" || c === "auth/network-request-failed") return "সার্ভারে পৌঁছানো যায়নি — ইন্টারনেট দেখুন";
    if (c.indexOf("auth/") === 0) return "লগইনের সমস্যা — আবার লগইন করে চেষ্টা করুন";
    return fbErr(e);
  }
  function setUnsentReason(kind, id, e) {
    var docId = docIdFor(kind, id);
    if (UNSENT[docId]) { UNSENT[docId].reason = unsentReasonText(e); persistUnsent(); }
  }
  function clearUnsent(kind, id) {
    var docId = docIdFor(kind, id);
    if (UNSENT[docId]) {
      /* v1.0.22: base শুধু সিঙ্ক-ডাউনে মিল নিশ্চিত হলেই এগোয় —
       * নিজের আপলোডে নয় (অন্য ডিভাইসের একই সময়ের বদল ক্লাউডে
       * তার পরে উঠতে পারে; তখন নিজের আপলোডকে "মিলিত" ধরলে
       * অন্যের পুরনো মান ভুল করে বদল মনে হতো)। মোছায় base মুছে যায়। */
      var en = UNSENT[docId];
      loadSyncBase();
      if (en.op === "del") { delete SYNCBASE[docId]; baseDirty = true; }
      delete UNSENT[docId]; persistUnsent();
      if (unsentCount() === 0) flushSyncBase(); else scheduleBaseFlush();
    }
  }


  /* ================= আটকানো এন্ট্রি (blocked, v1.0.31) =================
   * মালিকের নকশা (2026-12-13): সার্ভার যেসব এন্ট্রি কখনো নেবে না
   * (permission-denied — যেমন মালিক ছাড়া কারো সেটিংস/মাস-লক)
   * সেগুলো পাঠানোর সারিতে আটকে কর্মী/COO-কে বিরক্ত করবে না।
   * এন্ট্রি মোছা হয় না — BLOCKED তালিকায় বিবরণসহ থাকে, সারি
   * এগিয়ে যায় (ইতিহাস ওঠে), কর্মীর পর্দায় "ক্লাউডে সংরক্ষিত"।
   * রিপোর্ট মালিকের কাছে যায় shops/{shop}/blocked কালেকশনে
   * (কর্মী শুধু যোগ করতে পারেন, পড়া/সিদ্ধান্ত শুধু মালিকের —
   * নিয়ম Publish লাগবে একবার)। নিয়ম Publish না হওয়া পর্যন্ত
   * রিপোর্ট এই ডিভাইসেই থাকে ও পরে নিজে পাঠানোর চেষ্টা হয় —
   * কর্মীর পর্দা তবু পরিষ্কার থাকে। মালিক সিদ্ধান্ত নেন:
   * বাদ দিন, অথবা নিজে প্রয়োগ করুন (মালিকের অ্যাকাউন্ট থেকে)। */
  var BLOCKED = {}; /* docId -> {bid,k,id,op,reason,at,by,byId,dev,summary,hash,attempt,synced} */
  var OWNER_BLOCKED = []; /* মালিকের ডিভাইসে ক্লাউড থেকে পড়া রিপোর্ট */
  function blockedStoreKey() { return KEY + "-blocked"; }
  function persistBlocked() { sset(blockedStoreKey(), JSON.stringify(BLOCKED)); }
  function loadBlocked() {
    BLOCKED = {};
    try { var o = JSON.parse(sget(blockedStoreKey()) || "null"); if (o && typeof o === "object" && !Array.isArray(o)) BLOCKED = o; } catch (e) { BLOCKED = {}; }
  }
  function blockedList() { return Object.keys(BLOCKED).map(function (k) { return BLOCKED[k]; }); }
  function ownerBlockedList() {
    var seen = {}, out = [];
    OWNER_BLOCKED.concat(isOwner() ? blockedList() : []).forEach(function (b) {
      if (!b || !b.bid || seen[b.bid]) return; seen[b.bid] = 1; out.push(b);
    });
    return out.sort(function (a, b) { return (a.at || 0) - (b.at || 0); });
  }
  function ownerBlockedCount() { return ownerBlockedList().length; }
  /* সেটিংস/মাস-লক লিখতে পারে: মালিক (role owner) অথবা cfg+edit
   * অধিকারী — সার্ভারের নিয়মের (kindOk + canEdit) হুবহু প্রতিচ্ছবি। */
  function canWriteCfg() { return !MULTI || isOwner() || (flag("cfg") && flag("edit")); }
  function blockedAttempt(kind, id, op) {
    if (kind === "settings") return { settings: settingsForSync() };
    if (kind === "lockedMonths") return { months: (D.lockedMonths || []).slice() };
    if (op === "del") return { del: true };
    var rec = (D[kind] || []).find(function (x) { return x.id === id; });
    return rec ? { record: H.clone(rec) } : {};
  }
  function blockedSummary(kind, id, op) {
    var ent = kind === "settings" ? "সেটিংস" : kind === "lockedMonths" ? "মাস লক" : (H.ENT[kind] || kind);
    var bits = [ent + (op === "del" ? " (মোছা)" : "")];
    if (kind === "lockedMonths") bits.push("লক করা মাস: " + ((D.lockedMonths || []).join(", ") || "নেই"));
    else if (kind !== "settings") {
      var rec = (D[kind] || []).find(function (x) { return x.id === id; });
      if (rec) bits.push(H.refOf(kind, rec));
      else if (id) bits.push(id);
    }
    return bits.filter(Boolean).join(" — ");
  }
  function blockedCol() {
    if (!fbFs || !FBS) return null;
    try { return fbFs.collection("shops/" + FBS.shop + "/blocked"); } catch (e) { return null; }
  }
  function syncBlockedEntry(b) {
    var bc = blockedCol();
    if (!bc || !b || b.synced) return Promise.resolve(false);
    var doc = { k: b.k, id: b.id || "", op: b.op, reason: b.reason || "", at: b.at || 0,
      by: b.by || "", byId: b.byId || "", dev: b.dev || "", summary: b.summary || "",
      actorUid: ME_UID || b.byId || "", j: JSON.stringify(b.attempt || {}) };
    var ref; try { ref = bc.doc(b.bid); } catch (e) { return Promise.resolve(false); }
    return ref.set(doc).then(function () {
      b.synced = true; persistBlocked(); return true;
    }).catch(function () { return false; /* নিয়ম Publish না হলে ডিভাইসেই থাকে */ });
  }
  function syncBlockedPending() {
    return Promise.all(blockedList().filter(function (b) { return !b.synced; }).map(syncBlockedEntry));
  }
  /* এন্ট্রি সারি থেকে সরিয়ে blocked-এ — বিবরণসহ, মোছা নয়। */
  function moveToBlocked(kind, id, op, err) {
    var docId = docIdFor(kind, id);
    var rec = (kind !== "settings" && kind !== "lockedMonths") ? (D[kind] || []).find(function (x) { return x.id === id; }) : null;
    var u = currentUser();
    var b = {
      bid: "b_" + H.uid(), k: kind, id: id || "", op: op || "put",
      reason: err ? unsentReasonText(err) : "সার্ভারের অনুমতি নেই",
      at: Date.now(), by: currentUserName(), byId: (u && u.id) || ME_UID || "",
      dev: deviceLabel(), summary: blockedSummary(kind, id, op),
      hash: rec ? stableContent(rec) : "", attempt: blockedAttempt(kind, id, op), synced: false
    };
    BLOCKED[docId] = b; persistBlocked();
    if (UNSENT[docId]) { delete UNSENT[docId]; persistUnsent(); }
    if (kind === "settings" && LAST_SYNCED_SETTINGS) {
      D.settings = H.clone(LAST_SYNCED_SETTINGS); lsave(); emit("settings");
    }
    if (retryHalt && unsentCount() === 0) clearRetryHalt();
    emit("blocked", { count: blockedList().length });
    updateSyncStatus();
    syncBlockedEntry(b);
    return b;
  }
  /* permission-denied সামলানো: ইতিহাস হলে আগে দেখা হয় ক্লাউডে
   * ইতিমধ্যে আছে কিনা (আপডেট-অস্বীকার = আগেই উঠেছে, সারি থেকে
   * সরলেই হলো — ইতিহাস হারায় না); নাহলে blocked রিপোর্টে। */
  function handleDenied(kind, id, op, err) {
    if (kind === "l" && op !== "del" && col) {
      var href; try { href = col.doc(docIdFor(kind, id)); } catch (e) { href = null; }
      if (!href || typeof href.get !== "function") { moveToBlocked(kind, id, op, err); return Promise.resolve({ blocked: true }); }
      return href.get().then(function (snap) {
        if (snap && snap.exists) {
          clearUnsent(kind, id);
          var hm = histFailMap(); if (hm[id]) { delete hm[id]; histFailSave(hm); }
          updateSyncStatus();
          return { blocked: false, already: true };
        }
        moveToBlocked(kind, id, op, err);
        return { blocked: true };
      }).catch(function () { moveToBlocked(kind, id, op, err); return { blocked: true }; });
    }
    moveToBlocked(kind, id, op, err);
    return Promise.resolve({ blocked: true });
  }
  /* পুরনো আটকে থাকা সেটিংস/মাস-লক (মালিক ছাড়া) সারি থেকে
   * blocked রিপোর্টে সরানো — আপডেটের পর COO ফোন নিজে পরিষ্কার। */
  function sweepCfgUnsent() {
    if (!MULTI || canWriteCfg()) return 0;
    var n = 0;
    ["settings", "lockedMonths"].forEach(function (kind) {
      var docId = docIdFor(kind, "");
      if (UNSENT[docId]) { moveToBlocked(kind, "", "put", { code: "permission-denied" }); n++; }
    });
    return n;
  }
  /* মালিকের ডিভাইসে রিপোর্ট পড়া (শুধু মালিক পড়তে পারেন)। */
  function fetchBlocked() {
    var bc = blockedCol();
    if (!bc || !isOwner()) return Promise.resolve({ ok: false, list: ownerBlockedList() });
    return bc.get().then(function (snap) {
      OWNER_BLOCKED = snap.docs.map(function (d) {
        var v = d.data() || {}, att = {};
        try { att = v.j ? JSON.parse(v.j) : {}; } catch (e) { att = {}; }
        return { bid: d.id, k: v.k, id: v.id || "", op: v.op || "put", reason: v.reason || "",
          at: v.at || 0, by: v.by || "", byId: v.byId || "", dev: v.dev || "",
          summary: v.summary || "", attempt: att, synced: true, cloud: true };
      });
      updateSyncStatus();
      emit("blocked", { count: ownerBlockedCount() });
      return { ok: true, list: ownerBlockedList() };
    }).catch(function () { return { ok: false, list: ownerBlockedList() }; });
  }
  /* মালিকের সিদ্ধান্ত: discard = বাদ দিন; apply = নিজে প্রয়োগ করুন। */
  function resolveBlocked(bid, action) {
    var b = ownerBlockedList().find(function (x) { return x.bid === bid; });
    if (!b) return Promise.resolve({ ok: false, error: "রিপোর্টটি পাওয়া যায়নি।" });
    if (!isOwner()) return Promise.resolve({ ok: false, error: "সিদ্ধান্ত শুধু মালিক নিতে পারবেন।" });
    var att = b.attempt || {};
    var applyJob = Promise.resolve(true);
    if (action === "apply") {
      if (b.k === "settings" && att.settings) {
        var patch = H.clone(att.settings); delete patch.minVc; delete patch.minVcAt; delete patch.minVcBy; delete patch.minVcName;
        applyJob = updateSettings(patch);
      } else if (b.k === "lockedMonths" && Array.isArray(att.months)) {
        D.lockedMonths = att.months.slice(); applyJob = saveSettings();
      } else if (b.op === "del") {
        if (Array.isArray(D[b.k])) D[b.k] = D[b.k].filter(function (x) { return x.id !== b.id; });
        lsave(); applyJob = cdel(b.k, b.id);
      } else if (att.record) {
        if (!Array.isArray(D[b.k])) D[b.k] = [];
        var ix = D[b.k].findIndex(function (x) { return x.id === b.id; });
        if (ix >= 0) D[b.k][ix] = H.clone(att.record); else D[b.k].push(H.clone(att.record));
        lsave(); applyJob = cput(b.k, D[b.k].find(function (x) { return x.id === b.id; }));
      }
    }
    return applyJob.then(function () {
      var bc = blockedCol();
      var delJob = Promise.resolve();
      if (bc && b.cloud) { try { delJob = bc.doc(bid).delete().catch(function () {}); } catch (e) {} }
      return delJob.then(function () {
        OWNER_BLOCKED = OWNER_BLOCKED.filter(function (x) { return x.bid !== bid; });
        Object.keys(BLOCKED).forEach(function (docId) { if (BLOCKED[docId].bid === bid) delete BLOCKED[docId]; });
        persistBlocked();
        return logHistory(action === "apply" ? "আটকানো এন্ট্রি প্রয়োগ" : "আটকানো এন্ট্রি বাদ",
          { k: "", ent: "আটকানো এন্ট্রি", ref: b.summary || b.k, branchId: "" }).catch(function () {});
      }).then(function () {
        updateSyncStatus(); emit("blocked", { count: ownerBlockedCount() });
        return { ok: true, remaining: ownerBlockedCount() };
      });
    });
  }

  /* ---------------- Firebase কনফিগ পড়া (পুরনো FBS হুবহু) ---------------- */
  function b64e(o) {
    var s = JSON.stringify(o);
    if (typeof btoa !== "undefined") return btoa(unescape(encodeURIComponent(s)));
    return Buffer.from(s, "utf8").toString("base64");
  }
  function b64d(s) {
    s = String(s).trim();
    if (typeof atob !== "undefined") return JSON.parse(decodeURIComponent(escape(atob(s))));
    return JSON.parse(Buffer.from(s, "base64").toString("utf8"));
  }
  function parseCfg(txt) { var o = {}; String(txt).replace(/["']?(\w+)["']?\s*:\s*["']([^"']+)["']/g, function (m, k, v) { o[k] = v; return m; }); return o; }
  /* v1.0.27 (F-15): লিংকের #fb= কনফিগ — আগের কনফিগ থাকলে উপেক্ষা;
   * নতুন হলে প্রকল্পের নাম দেখিয়ে মালিকের নিশ্চিতকরণের পরেই বসে
   * (অন্যের লিংক চাপলেই দোকান বদলে যাবে না)। */
  var FB_HASH_PENDING = null;
  function stripFbHash() {
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
  }
  function readFbConfig() {
    try {
      if (typeof location !== "undefined" && location.hash) {
        var m = location.hash.match(/#fb=([A-Za-z0-9+\/=_-]+)/);
        if (m) {
          if (sget("hisab-fb")) {
            stripFbHash(); /* আগের কনফিগ আছে — লিংকেরটা উপেক্ষা */
          } else {
            var o = b64d(m[1]);
            if (o && o.c && o.c.apiKey) {
              FB_HASH_PENDING = { cfg: o.c, shop: o.s || "main" };
              sset("hisab-fb-hash-pending", JSON.stringify(FB_HASH_PENDING));
              stripFbHash();
            }
          }
        }
      }
    } catch (e) { /* উপেক্ষা */ }
    if (!FB_HASH_PENDING) {
      try { var pend = JSON.parse(sget("hisab-fb-hash-pending") || "null"); if (pend && pend.cfg && pend.cfg.apiKey && !sget("hisab-fb")) FB_HASH_PENDING = pend; } catch (e) {}
    }
    try { return JSON.parse(sget("hisab-fb") || "null"); } catch (e) { return null; }
  }
  function pendingFbHash() {
    if (!FB_HASH_PENDING || sget("hisab-fb")) return null;
    return { projectId: FB_HASH_PENDING.cfg.projectId || "", shop: FB_HASH_PENDING.shop || "main" };
  }
  function acceptFbHash() {
    if (!FB_HASH_PENDING) return { ok: false };
    sset("hisab-fb", JSON.stringify(FB_HASH_PENDING));
    sdel("hisab-fb-hash-pending");
    FB_HASH_PENDING = null;
    return { ok: true };
  }
  function rejectFbHash() {
    sdel("hisab-fb-hash-pending");
    FB_HASH_PENDING = null;
    return { ok: true };
  }
  function readPending() { try { return JSON.parse(sget("hisab-owner-pending") || "null"); } catch (e) { return null; } }

  /* ---------------- লোড/সেভ ---------------- */
  function lsave() {
    PHOTOS = collectPhotos();
    /* v1.0.22: মূল হিসাবের সেভ আগে; জায়গা ভরলে পুরনো স্ন্যাপশট
     * ছেঁটে আবার চেষ্টা — হিসাবের সেভ ছবি/স্ন্যাপশটের আগে। */
    var ok = sset(KEY, JSON.stringify(persistedData()));
    if (!ok) {
      saveSnapIndex(pruneSnapshots(loadSnapIndex(), { aggressive: true }));
      ok = sset(KEY, JSON.stringify(persistedData()));
    }
    LAST_LSAVE_OK = ok;
    var photoOk = persistPhotos();
    if (!ok) {
      STORAGE_ERR_MSG = "ফোনের স্টোরেজ ভরে গেছে — সেভ হয়নি। ব্যাকআপ নিন।";
      setStatus("⚠ ফোনে সেভ হয়নি — স্টোরেজ ভরে গেছে। এখনই ব্যাকআপ নিন", 1);
      emitError(new Error("storage-full"), { type: "storage-full", msg: STORAGE_ERR_MSG });
    } else if (!photoOk) {
      STORAGE_ERR_MSG = "ছবি সংরক্ষণের জায়গা ভরে গেছে — এন্ট্রি সেভ হয়েছে, কিন্তু ছবি ফোনে থাকবে না। ব্যাকআপ নিন।";
      setStatus("⚠ ছবি সংরক্ষণ হয়নি — স্টোরেজ ভরে গেছে", 1);
      emitError(new Error("photo-storage-full"), { type: "photo-storage-full", msg: STORAGE_ERR_MSG });
    } else STORAGE_ERR_MSG = "";
    if (baseDirty) flushSyncBase();
    return ok;
  }
  function save() {
    lsave();
    if (D.settings && D.settings.numLocale) sset("hisab-num", D.settings.numLocale);
    emit("save");
  }
  /* v1.0.19: শেষ সফল ক্লাউড সিঙ্কের সময় — সিঙ্ক-ডাউনে কোন স্থানীয়
   * রেকর্ড "নতুন তৈরি" (সিঙ্কের পরের) আর কোনটা অন্য ডিভাইসের বৈধ
   * মোছা, তা আলাদা করতে লাগে। */
  function lastSyncKey() { return KEY + "-lastsync"; }
  function lastSyncAt() { var v = parseInt(sget(lastSyncKey()) || "0", 10); return isNaN(v) ? 0 : v; }
  function markSynced() { sset(lastSyncKey(), String(Date.now())); }
  /* v1.0.19: তথ্য-সুরক্ষা স্ন্যাপশট — সিঙ্ক-ডাউন পুনর্গঠনের আগে (presync),
   * প্রতিদিন একবার (daily), ফেরত আনার আগে (prerestore) ও হাতে নেওয়া
   * (manual)। আলাদা কী-তে থাকে; মূল ডাটা মুছলেও (ক্যাশ ক্লিয়ার) স্ন্যাপশট
   * আলাদা কী বলে বাঁচার সুযোগ থাকে, আর ক্লাউড তো আছেই। */
  function snapIndexKey() { return KEY + "-snaps"; }
  function countRecords(data) {
    var n = 0;
    Object.keys(data || {}).forEach(function (k) { if (Array.isArray(data[k])) n += data[k].length; });
    return n;
  }
  /* ব্যবসার রেকর্ড (বীজ-হেড/ব্যবহারকারী/ইতিহাস বাদে) — ক্যাশ-মোছা শনাক্তে।
   * v1.0.21: ইতিহাস (l/history) ব্যবসার রেকর্ড নয় — আগে ইতিহাস গোনায়
   * মোছা-ছড়ানো বাধা দুর্বল হয়ে যেত (ব্যবসার রেকর্ড মুছলেও ইতিহাসের
   * সংখ্যায় ২০%-এর কম কমা দেখাত, বাধা ট্রিগার হতো না)। */
  function businessCount(data) {
    /* v1.0.29: categories/brands ডিরাইভড রেজিস্ট্রি — মোছা-বাধার গোনায় নয় */
    var skip = { g: 1, h: 1, users: 1, c: 1, branches: 1, l: 1, history: 1, categories: 1, brands: 1 };
    var n = 0;
    Object.keys(data || {}).forEach(function (k) { if (!skip[k] && Array.isArray(data[k])) n += data[k].length; });
    return n;
  }
  function loadSnapIndex() {
    try { var o = JSON.parse(sget(snapIndexKey()) || "null"); return Array.isArray(o) ? o : []; } catch (e) { return []; }
  }
  function saveSnapIndex(ix) { sset(snapIndexKey(), JSON.stringify(ix)); }
  /* v1.0.21: স্ন্যাপশটের মোটের পূর্বরূপ — কোন স্ন্যাপশটে আসল তথ্য আছে
   * তা মালিক সংখ্যা দেখেই বুঝতে পারবেন (শুধু রেকর্ড-সংখ্যা নয়)। */
  function snapshotTotals(data) {
    try {
      var ds = H.daySummary(data, H.todayStr(), { branchId: null });
      return {
        biz: businessCount(data),
        recv: H.round2(ds.receivable || 0), pay: H.round2(ds.payable || 0),
        stock: H.round2(H.stockValTotal(data, null) || 0),
        cash: H.round2(H.allBalances(data, null)._total || 0)
      };
    } catch (e) { return { biz: businessCount(data), recv: 0, pay: 0, stock: 0, cash: 0 }; }
  }
  function snapEntryBiz(x) {
    if (x && x.biz != null) return x.biz;
    try {
      var raw = getSnapPayload(x.id);
      if (!raw) return 0;
      var snap = JSON.parse(raw);
      return snap && snap.data ? businessCount(snap.data) : 0;
    } catch (e) { return 0; }
  }
  function pruneSnapshots(ix, opts) {
    opts = opts || {};
    var keep = { daily: 3, presync: 1, manual: 2, prerestore: 1 };
    var out = [], pruned = [];
    Object.keys(keep).forEach(function (reason) {
      var list = ix.filter(function (x) { return x.reason === reason; }).sort(function (a, b) { return b.ts - a.ts; });
      if (reason === "daily") {
        var seenDay = {};
        list = list.filter(function (x) { if (seenDay[x.day]) return false; seenDay[x.day] = 1; return true; });
      }
      out = out.concat(list.slice(0, keep[reason]));
      pruned = pruned.concat(list.slice(keep[reason]));
    });
    /* v1.0.21: তথ্যসহ স্ন্যাপশট সুরক্ষা — রাখা স্ন্যাপশটগুলোর একটাতেও
     * ব্যবসার তথ্য না থাকলে, বাদ-পড়াদের মধ্যে সবচেয়ে নতুন তথ্যসহটা
     * রেখে দেওয়া হয় (শেষ ভালো কপি কখনো ছাঁটা হয় না)। */
    if (!out.some(function (x) { return snapEntryBiz(x) > 0; })) {
      var rescue = pruned.filter(function (x) { return snapEntryBiz(x) > 0; }).sort(function (a, b) { return b.ts - a.ts; })[0];
      if (rescue) { out.push(rescue); pruned = pruned.filter(function (x) { return x !== rescue; }); }
    }
    /* v1.0.22: আকার-ভিত্তিক ছাঁটাই — সংখ্যার পাশাপাশি মোট আকারের
     * সীমা; সেভ ব্যর্থতায় aggressive মোডে অর্ধেক পর্যন্ত ছাঁটা হয়।
     * সবচেয়ে নতুন ও একমাত্র তথ্যসহ কপি কখনো ছাঁটা হয় না। */
    out.sort(function (a, b) { return b.ts - a.ts; });
    function totalBytes(list) { return list.reduce(function (s, x) { return s + (x.bytes || 0); }, 0); }
    var budget = IDB_MIGRATED ? 24 * 1024 * 1024 : 1200 * 1024;
    if (opts.aggressive) budget = Math.min(budget, Math.floor(totalBytes(out) / 2));
    while (out.length > 1 && totalBytes(out) > budget) {
      var victim = out[out.length - 1];
      var bizLeft = out.filter(function (x) { return x !== victim && snapEntryBiz(x) > 0; }).length;
      if (snapEntryBiz(victim) > 0 && bizLeft === 0) break;
      out.pop(); pruned.push(victim);
    }
    pruned.forEach(function (x) {
      sdel(KEY + "-snap-" + x.id); delete SNAP_PAYLOADS[x.id];
      if (IDB_MIGRATED) idbDel("snaps", idbKey(x.id));
    });
    if (IDB_MIGRATED && pruned.length) gcBlobs();
    return out.sort(function (a, b) { return b.ts - a.ts; });
  }
  function takeSnapshot(reason) {
    if (!countRecords(D)) return null;
    var now = Date.now();
    var day = new Date(now).toISOString().slice(0, 10);
    /* v1.0.21: খালি অবস্থার দৈনিক স্ন্যাপশট তথ্যসহ দৈনিককে সরাবে না —
     * মোছার পরের শূন্য অবস্থা যেন দিনের ভালো কপিটা নষ্ট না করে। */
    if (reason === "daily" && businessCount(D) === 0) {
      var goodDaily = loadSnapIndex().some(function (x) { return x.reason === "daily" && x.day === day && snapEntryBiz(x) > 0; });
      if (goodDaily) return null;
    }
    var id = "sn" + now.toString(36) + Math.floor(Math.random() * 1e6).toString(36);
    PHOTOS = collectPhotos();
    var payload;
    if (IDB_MIGRATED) {
      /* v1.0.22: স্ন্যাপশটে ছবির কপি নয় — blob রেফারেন্স */
      var refs = {};
      Object.keys(PHOTOS).forEach(function (pid) {
        var bk = blobKeyFor(PHOTOS[pid]); refs[pid] = bk; PHOTO_BLOBKEY[pid] = bk;
        if (!BLOBS_WRITTEN[bk]) idbPutBlob(bk, PHOTOS[pid]);
      });
      payload = JSON.stringify({ data: persistedData(), photoRefs: refs });
      SNAP_PAYLOADS[id] = payload;
      idbPut("snaps", idbKey(id), payload).then(function (ok) {
        if (!ok) sset(KEY + "-snap-" + id, JSON.stringify({ data: persistedData(), photos: PHOTOS })); /* IDB ব্যর্থ: পুরনো ধাঁচে localStorage-এ */
        persistPhotoIndex();
      });
    } else {
      payload = JSON.stringify({ data: persistedData(), photos: PHOTOS });
      if (!sset(KEY + "-snap-" + id, payload)) {
        /* জায়গা ভরা: পুরনো স্ন্যাপশট ছেঁটে আবার চেষ্টা */
        saveSnapIndex(pruneSnapshots(loadSnapIndex(), { aggressive: true }));
        if (!sset(KEY + "-snap-" + id, payload)) return null; /* তবু না হলে স্ন্যাপশট নয় — মূল সেভ আটকায় না */
      }
      SNAP_PAYLOADS[id] = payload;
    }
    var tot = snapshotTotals(D);
    var ix = loadSnapIndex().filter(function (x) { return !(reason === "daily" && x.reason === "daily" && x.day === day); });
    ix.push({ id: id, ts: now, reason: reason || "manual", day: day, bytes: payload.length, records: countRecords(D), biz: tot.biz, recv: tot.recv, pay: tot.pay, stock: tot.stock, cash: tot.cash });
    saveSnapIndex(pruneSnapshots(ix));
    return id;
  }
  function maybeDailySnapshot() {
    var day = new Date().toISOString().slice(0, 10);
    var has = loadSnapIndex().some(function (x) { return x.reason === "daily" && x.day === day; });
    if (!has) idle(function () { takeSnapshot("daily"); }, 3000);
  }
  /* v1.0.21: শাখা সারানো — অনাথ branchId প্রধান শাখায়, ডুপ্লিকেট
   * শাখা এক; ড্যাশবোর্ডে অনাথ ধরা পড়লে নিজে থেকে চলে। */
  function healBranches() {
    var r = H.reconcileBranches(D, []);
    if (r && (r.remapped || r.orphans)) { lsave(); emit("branchHeal", r); }
    return r;
  }
  function listSnapshots() {
    return loadSnapIndex().slice().sort(function (a, b) { return b.ts - a.ts; }).map(function (x) {
      if (x.biz == null) { var t = null; try { var raw = getSnapPayload(x.id); var snap = raw ? JSON.parse(raw) : null; if (snap && snap.data) t = snapshotTotals(snap.data); } catch (e) {} if (t) { x = Object.assign({}, x, t); } }
      return x;
    });
  }
  /* v1.0.21: ফেরত-তালা (restore lock) — ফেরত আনা রেকর্ড ক্লাউডে
   * পৌঁছানো নিশ্চিত না হওয়া পর্যন্ত কোনো সিঙ্ক-ডাউন সেগুলো ফেলতে
   * পারবে না (unsent তালিকা হারালেও নয়)। ক্লাউডে রেকর্ড দেখা
   * গেলেই তালা থেকে বাদ যায়। */
  function restoreLockKey() { return KEY + "-restorelock"; }
  function loadRestoreLock() {
    try { var o = JSON.parse(sget(restoreLockKey()) || "null"); return (o && Array.isArray(o.ids)) ? o : { at: 0, ids: [] }; } catch (e) { return { at: 0, ids: [] }; }
  }
  function saveRestoreLock(lock) { sset(restoreLockKey(), JSON.stringify(lock)); }
  function setRestoreLock(docIds) {
    var lock = loadRestoreLock(), seen = {};
    lock.ids.forEach(function (d) { seen[d] = 1; });
    (docIds || []).forEach(function (d) { if (!seen[d]) { lock.ids.push(d); seen[d] = 1; } });
    lock.at = Date.now();
    saveRestoreLock(lock);
    return lock;
  }
  /* ফেরত আনা রেকর্ডে তাজা ছাপ — পুরনো ছাপে সুরক্ষা-মার্জ সেগুলোকে
   * "অন্য ডিভাইসের মোছা" ভেবে ফেলে দিতে পারে; তাজা ছাপে থাকে। */
  function stampRestored(data, kinds) {
    var now = Date.now(), dev = deviceId(), docIds = [];
    (kinds || Object.keys(data || {})).forEach(function (k) {
      if (!Array.isArray(data[k])) return;
      data[k].forEach(function (r) {
        if (r && r.id) { r._u = now; r._dev = dev; delete r._bf; delete r._fs; docIds.push(docIdFor(k, r.id)); }
      });
    });
    return docIds;
  }
  function restoreSnapshot(id, opts) {
    opts = opts || {};
    /* v1.0.27 (F-05): স্ন্যাপশট ফেরত শুধু মালিক (স্থানীয় মোডে মালিকই) */
    if (!isOwner()) return Promise.resolve({ ok: false, code: "owner-only", error: "স্ন্যাপশট ফেরত আনা শুধু মালিক করতে পারেন।" });
    var raw0 = getSnapPayload(id);
    var getRaw = raw0 != null ? Promise.resolve(raw0) : (IDB_MIGRATED ? idbGet("snaps", idbKey(id)) : Promise.resolve(null));
    return getRaw.then(function (raw) {
      if (raw != null) SNAP_PAYLOADS[id] = raw;
      if (!raw) return { ok: false, error: "স্ন্যাপশট পাওয়া যায়নি।" };
      var snap;
      try { snap = JSON.parse(raw); } catch (e) { return { ok: false, error: "স্ন্যাপশট পড়া যায়নি।" }; }
      if (!snap || !snap.data) return { ok: false, error: "স্ন্যাপশট পড়া যায়নি।" };
      return snapPayloadPhotos(snap).then(function (photoRes) { return doRestoreSnapshot(id, opts, snap, photoRes); });
    });
  }
  function doRestoreSnapshot(id, opts, snap, photoRes) {
    var restored = Object.assign(H.emptyData(), snap.data);
    /* v1.0.21: আগে migrate (শাখা-ছাপ বসে), তারপর শাখা মিলকরণ —
     * উল্টো ক্রমে migrate ডুপ্লিকেট প্রধান শাখা বসিয়ে দিত। */
    H.migrateData(restored, { numLocale: sget("hisab-num") || undefined });
    if (restored.settings) delete restored.settings.appLock; /* PIN ডিভাইস-স্থানীয় */
    H.reconcileBranches(restored, (D.branches || []).slice());
    var snapTotals = snapshotTotals(restored);
    /* আগে হিসাব: কয়টা মোছা তৈরি হবে (কিছু না বদলে) */
    var delList = [], putCount = 0, byKind = {};
    Object.keys(D).forEach(function (k) {
      if (!Array.isArray(D[k])) return;
      var keepIds = {};
      (restored[k] || []).forEach(function (r) { if (r && r.id) keepIds[r.id] = 1; });
      D[k].forEach(function (r) { if (r && r.id && !keepIds[r.id]) { delList.push({ k: k, id: r.id }); byKind[k] = (byKind[k] || 0) + 1; } });
    });
    Object.keys(restored).forEach(function (k) {
      if (!Array.isArray(restored[k])) return;
      restored[k].forEach(function (r) { if (r && r.id) putCount++; });
    });
    /* v1.0.20: গণ-মোছা বাধা — ৫০টির বেশি মোছা তৈরি হলে মালিকের
     * স্পষ্ট নিশ্চিতকরণ ছাড়া ফেরত আনা হবে না (সংখ্যাসহ জানানো হয়)। */
    if (delList.length > HELD_DEL_LIMIT && !opts.confirmed) {
      return Promise.resolve({
        ok: false, needsConfirm: true, code: "mass-delete",
        delCount: delList.length, putCount: putCount, byKind: byKind, totals: snapTotals,
        error: "এই স্ন্যাপশটে ফেরত গেলে " + delList.length + "টি রেকর্ড ক্লাউড থেকে মুছে যাবে। নিশ্চিত হয়ে আবার চাপ দিন।"
      });
    }
    takeSnapshot("prerestore"); /* ফেরত আনার আগের অবস্থাও থাকে */
    /* v1.0.33: কোড counter/মোছা-তালিকা স্ন্যাপশট ফেরতেও পেছায় না */
    var keepCodeNext = Math.floor(H.num(D.settings && D.settings.productCodeNext)) || 0;
    var keepDeleted = (D.settings && Array.isArray(D.settings.deletedProductCodes)) ? D.settings.deletedProductCodes.slice() : [];
    var src = opts.confirmed ? "restore-ok" : "restore";
    /* বর্তমানে আছে কিন্তু স্ন্যাপশটে নেই — ক্লাউডেও মোছা যাবে (সত্যিকারের ফেরত) */
    delList.forEach(function (d) { markUnsent(d.k, d.id, "del", src); });
    D = restored;
    if (!D.settings || typeof D.settings !== "object") D.settings = {};
    if (keepCodeNext > (Math.floor(H.num(D.settings.productCodeNext)) || 0)) D.settings.productCodeNext = keepCodeNext;
    if (keepDeleted.length) {
      var delSet2 = {};
      keepDeleted.concat(Array.isArray(D.settings.deletedProductCodes) ? D.settings.deletedProductCodes : [])
        .forEach(function (x) { var dn3 = H.productCodeNum(x) || Math.floor(H.num(x)); if (dn3 > 0) delSet2[dn3] = 1; });
      D.settings.deletedProductCodes = Object.keys(delSet2).map(Number).sort(function (a, b) { return a - b; });
    }
    H.ensureProductCodes(D); /* ফেরত আনা পণ্যের কোড/ডুপ্লিকেট মেটানো — নিচে সবই unsent put যায় */
    PHOTOS = (photoRes && photoRes.photos && typeof photoRes.photos === "object") ? photoRes.photos : {};
    if (photoRes && photoRes.refs) PHOTO_BLOBKEY = Object.assign({}, photoRes.refs);
    rehydratePhotos();
    /* v1.0.21: তাজা ছাপ + ফেরত-তালা — সিঙ্ক-ডাউন ফেরত আনা রেকর্ড
     * ফেলতে পারবে না, ক্লাউডে পৌঁছানো পর্যন্ত। */
    var lockIds = stampRestored(D);
    setRestoreLock(lockIds);
    Object.keys(D).forEach(function (k) {
      if (!Array.isArray(D[k])) return;
      D[k].forEach(function (r) { if (r && r.id) markUnsent(k, r.id, "put", src); });
    });
    markUnsent("settings", "", "put", src); markUnsent("lockedMonths", "", "put", src);
    var persistOk = lsave();
    if (!persistOk) {
      /* জায়গা ভরে গেলে পুরনো স্ন্যাপশট ছেঁটে আবার সেভ — ফেরত আনা
       * তথ্য ফোনে টেকানোই আগে। */
      saveSnapIndex(pruneSnapshots(loadSnapIndex()));
      persistOk = lsave();
    }
    var finalTotals = snapshotTotals(D);
    emit("snapshotRestored", { id: id, totals: finalTotals, persistOk: persistOk });
    scheduleRetryUnsent(0);
    return Promise.resolve({ ok: true, records: countRecords(D), delCount: delList.length, putCount: putCount, totals: finalTotals, persistOk: persistOk, photosMissing: (photoRes && photoRes.missing) || 0 });
  }
  function load() {
    FBS = readFbConfig();
    PEND = readPending();
    MULTI = !!FBS;
    KEY = MULTI ? "business-hisab-mu-" + FBS.cfg.projectId + "-" + FBS.shop : "business-hisab-v2";
    loadUnsent();
    loadBlocked();
    loadPhotos();
    var parsed = null;
    try { var r = sget(KEY); if (r) parsed = JSON.parse(r); } catch (e) { parsed = null; }
    D = Object.assign(H.emptyData(), parsed || {});
    rehydratePhotos(); /* v1.0.16 (#2) */
    H.migrateData(D, { numLocale: sget("hisab-num") || undefined });
    /* v1.0.22: থিম ডিভাইস-স্থানীয় — প্রথমবার পুরনো সিঙ্ক-হওয়া থিমটা
     * এই ডিভাইসে নেওয়া হয়, তারপর settings থেকে থিম সরিয়ে দেওয়া হয়
     * (আর ক্লাউডে যাবে না)। */
    if (sget(THEME_KEY) == null && D.settings && D.settings.theme) setTheme(D.settings.theme);
    if (D.settings) delete D.settings.theme;
    /* v1.0.27 (F-06): পুরনো সিঙ্ক-হওয়া PIN প্রথমবার এই ডিভাইসে নেওয়া
     * হয়, তারপর settings থেকে সরিয়ে দেওয়া হয় (আর ক্লাউডে যাবে না)। */
    migrateLegacyPin(D.settings && D.settings.appLock);
    if (D.settings) delete D.settings.appLock;
    loadSyncBase(); loadChoices(); loadResolved();
    noteSyncedSettings(); /* F-07: ফেরতের ভিত্তি */
    checkVersionGate(null); /* v1.0.24: শেষ জানা চিহ্নে অফলাইনেও গেট */
    /* v1.0.33: বুটেই পণ্য কোড বসে (প্রথমবার CH0001 থেকে ক্রমিক);
     * সিঙ্কের লেখা unsent সারিতে যায়, ক্লাউড এলে মিলে যায় */
    ensureProductCodesStore("boot").catch(function () {});
    initIdbStorage(); /* v1.0.22: ছবি/স্ন্যাপশট IDB-তে (async; ব্যর্থ হলে localStorage পথই থাকে) */
    var recBoot = H.reconcileBranches(D, []); /* v1.0.20: অনাথ branchId main-এ, ডুপ্লিকেট শাখা এক */
    if (recBoot && (recBoot.remapped || recBoot.orphans)) lsave(); /* v1.0.21: বুটে মেলানো শাখা সংরক্ষিত থাকে */
    loadRetryHalt();
    /* v1.0.17 (#7) + v1.0.18: পুরনো রেকর্ডে ভিত্তি-স্ট্যাম্প — একবারই,
     * idle-তে খণ্ডে খণ্ডে; বুট আটকায় না, প্রতি বুটে আবার হয় না। */
    scheduleStampBackfill();
    if (!MULTI) {
      var added = H.seedHeads(D);
      var created = H.runAuto(D);
      if (added.length || created.length) lsave();
      /* v1.0.29 (গ১): একক-ডিভাইসে মালিকই — রেজিস্ট্রি মাইগ্রেশন এখানেই */
      migrateMasterLists().catch(function () {});
    }
    emit("load");
    return D;
  }
  function migrate(d) {
    var target = d || D;
    H.migrateData(target, { numLocale: sget("hisab-num") || undefined });
    if (target === D) { lsave(); emit("migrate"); }
    return target;
  }
  function resetForTest(newStorage) {
    if (newStorage) storage = newStorage;
    D = H.emptyData(); FBS = null; MULTI = false; KEY = "business-hisab-v2";
    col = null; fbAuth = null; fbFs = null; fbReady = false; ME = null; ME_UID = null; MEMBERS = []; PEND = null;
    UNSENT = {}; BLOCKED = {}; OWNER_BLOCKED = []; unsentRetrying = false; fbFactoryForTest = null;
    unsentPersistDeferred = false; unsentPersistDirty = false; retryHalt = null; retryFailRounds = 0; retryPromise = null; syncBusy = false;
    if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
    if (snapTimer) { clearTimeout(snapTimer); snapTimer = null; }
    HISTQ = []; if (histTimer) { clearTimeout(histTimer); histTimer = null; } histFlushing = false;
    lastDocsFp = null; snapPending = null; snapFirst = true; stampBfRunning = false; pendingWipe = null;
    LAST_LSAVE_OK = true; PHOTO_SAVE_OK = true; STORAGE_ERR_MSG = ""; PHOTOS = {}; PENDING_CONFLICTS = []; CONVERTING = {};
    IDB_MIGRATED = false; BLOBS = {}; BLOBS_WRITTEN = {}; PHOTO_BLOBKEY = {}; SNAP_PAYLOADS = {};
    SYNCBASE = {}; SYNCBASE_LOADED = false; BASE_UPDATES = {}; baseDirty = false; baseFlushAt = 0;
    if (baseFlushTimer) { clearTimeout(baseFlushTimer); baseFlushTimer = null; }
    SYNC_CHOICES = []; CHOICES_LOADED = false; RESOLVED = {}; RESOLVED_LOADED = false; PENDING_MERGE_EVENTS = [];
    VERSION_BLOCKED = null; MERGE_STREAK = null; MERGE_FROZEN_NOTE = false;
    if (startMembers.on) startMembers.on = 0;
    return load();
  }

  /* ---------------- Firestore ডক আইডি ---------------- */
  function docIdFor(kind, id) {
    if (kind === "settings") return "zz_settings_main";
    if (kind === "lockedMonths") return "zz_lockedMonths_main";
    if (H.OLD_KEYS.indexOf(kind) >= 0) return kind + "_" + id;
    return "zz_" + kind + "_" + id;
  }
  function parseDocId(id) {
    if (id === "zz_settings_main") return { kind: "settings" };
    if (id === "zz_lockedMonths_main") return { kind: "lockedMonths" };
    if (id.indexOf("zz_") === 0) {
      var rest = id.slice(3), i = rest.indexOf("_");
      return { kind: i > 0 ? rest.slice(0, i) : rest };
    }
    var k = id.charAt(0);
    if (H.OLD_KEYS.indexOf(k) >= 0 && id.charAt(1) === "_") return { kind: k };
    return { kind: null };
  }
  function myCode() { return MULTI && ME && ME.role !== "owner" ? (ME.code || "") : ""; }
  function isOwner() { return !MULTI || !!(ME && ME.role === "owner"); }

  /* ---------------- write-through (পুরনো cput/cdel হুবহু) ---------------- */
  /* v1.0.16 (#12): প্রতিটা ক্লাউড লেখায় সময় + ডিভাইসের ছাপ — অন্য
   * ডিভাইসের বদলে নিজের বদল বাতিল হলে তা ধরা ও জানানো যায়। */
  function deviceId() {
    var id = sget("hisab-device-id");
    if (!id) { id = "dev_" + H.uid(); sset("hisab-device-id", id); }
    return id;
  }
  var PENDING_CONFLICTS = [];
  /* v1.0.22: ঘরভিত্তিক সিঙ্ক-মিল — প্রতিটা ঘরের বদলের ছাপ (_fs)
   * ও শেষ মিলিত অবস্থার ঘর-hash (sync base)। দুই ডিভাইসে একই
   * রেকর্ডের আলাদা ঘরে বদল হলে দুটোই থাকে; একই ঘরে বদল হলে
   * বাছাই সারিতে যায় (নীরবে বাতিল নয়)। base না থাকলে (পুরনো
   * রেকর্ড) আগের পুরো-রেকর্ড আচরণই থাকে — তথ্য হারায় না। */
  var SYNCBASE = {};       /* docId -> {field: hash} */
  var SYNCBASE_LOADED = false;
  var BASE_UPDATES = {};   /* rebuild-এ জমা base বদল (flush পর্যন্ত অপেক্ষা) */
  var BASE_FROM_CLOUD = {}; /* v1.0.33: base না থাকলে ক্লাউড-সংস্করণই ভিত্তি (merged দিয়ে বদলানো নয়) */
  var baseDirty = false;
  var PENDING_MERGE_EVENTS = [];
  var SYNC_CHOICES = [];   /* বাছাই বাকি: একই ঘরে দুই বদল */
  var CHOICES_LOADED = false;
  var RESOLVED = {};       /* cid -> {hash, t} (বাছাই হয়ে গেছে, আপলোড বাকি) */
  var RESOLVED_LOADED = false;
  function syncBaseKey() { return KEY + "-syncbase"; }
  function loadSyncBase() {
    if (SYNCBASE_LOADED) return;
    SYNCBASE_LOADED = true;
    try { var o = JSON.parse(sget(syncBaseKey()) || "null"); if (o && typeof o === "object" && !Array.isArray(o)) SYNCBASE = o; } catch (e) { SYNCBASE = {}; }
  }
  var baseFlushAt = 0, baseFlushTimer = null;
  function flushSyncBase() {
    if (!baseDirty) return;
    baseDirty = false;
    baseFlushAt = Date.now();
    sset(syncBaseKey(), JSON.stringify(SYNCBASE));
  }
  /* base দ্রুত স্থায়ী করা (রিস্টার্টে হারালে ঘরভিত্তিক মিল পিছিয়ে
   * যায়) — তবে বাল্ক সিঙ্কে প্রতি রেকর্ডে পুরো ফাইল লেখা নয়। */
  function scheduleBaseFlush() {
    if (!baseDirty) return;
    if (Date.now() - baseFlushAt >= 200) { flushSyncBase(); return; }
    if (baseFlushTimer) return;
    baseFlushTimer = setTimeout(function () { baseFlushTimer = null; flushSyncBase(); }, 250);
  }
  function flushBaseUpdates() {
    loadSyncBase();
    Object.keys(BASE_UPDATES).forEach(function (docId) {
      if (BASE_UPDATES[docId] === null) delete SYNCBASE[docId];
      else SYNCBASE[docId] = BASE_UPDATES[docId];
    });
    BASE_UPDATES = {};
    baseDirty = true;
    flushSyncBase();
  }
  function getBase(kind, id) { loadSyncBase(); return SYNCBASE[docIdFor(kind, id)] || null; }
  function fieldHash(v) {
    v = resolvePhotoVal(v); /* ph: রেফারেন্স আর আসল ছবি একই মান */
    if (v === undefined) return "∅";
    var s;
    try { s = JSON.stringify(v); } catch (e) { s = String(v); }
    if (s === undefined) return "∅";
    var h1 = 5381, h2 = 52711;
    for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); h1 = ((h1 << 5) + h1 + c) | 0; h2 = ((h2 << 5) + h2 + c) | 0; }
    return (h1 >>> 0).toString(36) + "." + (h2 >>> 0).toString(36) + ":" + s.length;
  }
  var STAMP_SKIP = { _u: 1, _dev: 1, _bf: 1, _fs: 1, id: 1 };
  function recordFields(rec) {
    var f = {};
    Object.keys(rec || {}).forEach(function (k) { if (!STAMP_SKIP[k]) f[k] = 1; });
    return f;
  }
  function hashesOf(rec) {
    var out = {};
    Object.keys(recordFields(rec)).forEach(function (f) { out[f] = fieldHash(rec[f]); });
    return out;
  }
  function hashesOfSettings(s) {
    var out = {};
    Object.keys(s || {}).forEach(function (f) { if (f !== "_fs" && f !== "theme" && f !== "appLock") out[f] = fieldHash(s[f]); });
    return out;
  }
  /* base-এ ঘরপ্রতি [hash, ছাপের সময়, ডিভাইস] থাকে — শুধু hash
   * থাকলে পুরনো (base-এর আগের) কপির মানকে "বদল" ভুল ধরা হতো। */
  function baseOf(rec) {
    var out = {};
    Object.keys(recordFields(rec)).forEach(function (f) {
      var fs = rec._fs && rec._fs[f];
      out[f] = [fieldHash(rec[f]), fs ? fs[0] : H.num(rec._u), fs ? fs[1] : (rec._dev || "")];
    });
    return out;
  }
  function baseOfSettings(s) {
    var out = {};
    Object.keys(s || {}).forEach(function (f) {
      if (f === "_fs" || f === "theme" || f === "appLock") return;
      var fs = s._fs && s._fs[f];
      out[f] = [fieldHash(s[f]), fs ? fs[0] : 0, fs ? fs[1] : ""];
    });
    return out;
  }
  function baseHashOf(baseEntry) { return Array.isArray(baseEntry) ? baseEntry[0] : baseEntry; }
  function baseTimeOf(baseEntry) { return Array.isArray(baseEntry) ? H.num(baseEntry[1]) : 0; }
  function deviceLabel() {
    var l = sget("hisab-device-label");
    if (l) return l;
    var isNative = false;
    try { isNative = !!(root.Capacitor && root.Capacitor.isNativePlatform && root.Capacitor.isNativePlatform()); } catch (e) {}
    return isNative ? "ফোন" : "কম্পিউটার";
  }
  function stampFields(rec, fields, t, resolvedFlag) {
    if (!rec || typeof rec !== "object") return;
    rec._fs = rec._fs || {};
    var dev = deviceId(), lab = deviceLabel();
    /* ৪র্থ উপাদান 1 = মালিকের বাছাইয়ের ছাপ (৫ম: বাছা মানের hash) —
     * অন্য ডিভাইসে বাছাই নিজে থেকে মুছে যেতে এই চিহ্ন লাগে। মান
     * আবার বদলালে চিহ্ন থাকে না (নতুন বদল নতুন বাছাই পেতে পারে)। */
    fields.forEach(function (f) {
      var prev = rec._fs[f];
      var keepMark = resolvedFlag || (prev && prev[3] === 1 && prev[4] === fieldHash(rec[f]));
      rec._fs[f] = keepMark ? [t, dev, lab, 1, fieldHash(rec[f])] : [t, dev, lab];
    });
  }
  function diffFields(a, b) {
    var fields = {}, out = [];
    [a, b].forEach(function (r) { Object.keys(recordFields(r)).forEach(function (f) { fields[f] = 1; }); });
    Object.keys(fields).forEach(function (f) { if (fieldHash(a ? a[f] : undefined) !== fieldHash(b ? b[f] : undefined)) out.push(f); });
    return out;
  }
  function changedFieldsVsBase(kind, rec) {
    var base = getBase(kind, rec && rec.id);
    var fields = Object.keys(recordFields(rec));
    if (!base) return fields;
    /* মোছা ঘরও বদল — base-এ থাকা কিন্তু রেকর্ডে নেই এমন ঘরেও ছাপ পড়ে */
    Object.keys(base).forEach(function (f) { if (fields.indexOf(f) < 0) fields.push(f); });
    return fields.filter(function (f) { return fieldHash(rec[f]) !== baseHashOf(base[f]); });
  }
  function stampRecord(record, kind, changed) {
    if (!record || typeof record !== "object") return;
    record._u = Date.now(); record._dev = deviceId(); delete record._bf;
    var fields = changed || (kind ? changedFieldsVsBase(kind, record) : Object.keys(recordFields(record)));
    stampFields(record, fields, record._u);
  }
  /* সেটিংসের ঘর-ছাপ: শুধু আসল বদলানো ঘরে ছাপ — সব ঘরে ছাপ দিলে
   * অন্য ডিভাইসের আসল বদল পুরনো মানের ছাপে হারিয়ে যেত। base
   * না থাকলে ডিফল্ট সেটিংসের সাথে মিলিয়ে বদল ধরা হয়। */
  function stampSettings(changed, t, resolvedFlag) {
    if (!D.settings || typeof D.settings !== "object") return;
    t = t || Date.now();
    var fields = changed;
    if (!fields) {
      var base = getBase("settings", "") || baseOfSettings(H.emptyData().settings);
      fields = Object.keys(hashesOfSettings(D.settings)).filter(function (f) { return fieldHash(D.settings[f]) !== baseHashOf(base[f]); });
    }
    stampFields(D.settings, fields, t, resolvedFlag);
  }
  function settingsForSync() {
    var s = H.clone(D.settings || {});
    delete s.theme; /* v1.0.22: থিম ডিভাইস-স্থানীয়, ক্লাউডে যায় না */
    delete s.appLock; /* v1.0.27 (F-06): PIN ডিভাইস-স্থানীয়, ক্লাউডে যায় না */
    return s;
  }
  /* v1.0.22: থিম ডিভাইস-স্থানীয় — সিঙ্ক ও ব্যাকআপ থেকে বাদ */
  var THEME_KEY = "hisab-theme-local";
  function getTheme() {
    var v = sget(THEME_KEY);
    return (v === "light" || v === "dark" || v === "system") ? v : "system";
  }
  function setTheme(v) {
    if (["light", "dark", "system"].indexOf(v) < 0) v = "system";
    sset(THEME_KEY, v);
    return v;
  }
  /* ঘরের কার্যকর ছাপ: _fs থাকলে সেটাই; পুরনো সংস্করণের এডিটে
   * (_fs নেই/পুরনো) রেকর্ডের ছাপই ঘরের ছাপ ধরা হয়। */
  function effStamp(rec, f, baseHash) {
    var fs = rec && rec._fs && rec._fs[f];
    var changed = baseHash === undefined ? true : fieldHash(rec ? rec[f] : undefined) !== baseHash;
    /* ছাপ বিশ্বাসযোগ্য: মান বদলায়নি, অথবা ছাপ রেকর্ডের ছাপের
     * চেয়ে পুরনো নয় (সেটিংসে রেকর্ড-ছাপ নেই — ঘরের ছাপই সত্য),
     * অথবা ছাপের ডিভাইসই রেকর্ডের শেষ লেখক। পুরনো সংস্করণের
     * এডিটে (_fs পুরনো, _dev নতুন) রেকর্ডের ছাপই ঘরের ছাপ। */
    if (fs && (!changed || fs[0] >= H.num(rec && rec._u) || fs[1] === (rec && rec._dev))) return fs;
    return [H.num(rec && rec._u), (rec && rec._dev) || "", ""];
  }
  var FIELD_LABELS = {
    n: "নাম", sp: "বিক্রয় মূল্য", cp: "ক্রয়মূল্য", pp: "ক্রয়মূল্য", unit: "একক", u: "একক", min: "কম স্টকের সীমা", category: "ক্যাটাগরি", brand: "ব্র্যান্ড", open: "প্রাথমিক স্টক",
    image: "ছবি", photo: "ছবি", billPhoto: "বিলের ছবি", claimNote: "ঘাটতির দাবি", claimSettled: "দাবি মিটেছে", barcode: "বারকোড", d: "তারিখ", who: "পক্ষ", ph: "মোবাইল", ad: "ঠিকানা",
    items: "পণ্য", costs: "খরচ", dc: "ইনভয়েজ ডিসকাউন্ট", dv: "ডেলিভারি চার্জ", pm: "পরিশোধ", a: "টাকা",
    m: "মাধ্যম", c: "খাত", branchId: "শাখা", no: "নম্বর", amount: "টাকা", name: "নাম", addr: "ঠিকানা",
    note: "বিবরণ", title: "শিরোনাম", text: "নোট", stock: "স্টক", q: "পরিমাণ", day: "দিন", auto: "অটো",
    lang: "ভাষা", numLocale: "সংখ্যার ধরন", receipt: "রসিদ", features: "ফিচার অন/অফ", deliveryOptions: "ডেলিভারির ধরন",
    expiryWarnDays: "মেয়াদ সতর্কতা (দিন)", dueWarnDays: "বকেয়া সতর্কতা (দিন)", belowCostWarn: "ক্রয়মূল্যের কমে বিক্রির সতর্কতা",
    transferApprovalThreshold: "শাখায় পাঠানোর অনুমোদনের সীমা", labelSize: "লেবেলের মাপ", labelMode: "লেবেল ছাপার ধরন"
  };
  function fieldLabel(k, f) { return FIELD_LABELS[f] || f; }
  function fmtVal(v) {
    if (v === undefined) return "(মুছে ফেলা)";
    if (v === null) return "—";
    if (typeof v === "string" && v.indexOf("data:") === 0) return "ছবি";
    if (typeof v === "boolean") return v ? "হ্যাঁ" : "না";
    if (typeof v === "number") return String(v);
    if (Array.isArray(v)) {
      if (v.length && v[0] && typeof v[0] === "object" && "i" in v[0]) return v.map(function (x) { return x.i + "×" + x.q + "@" + x.u; }).join("; ");
      var s = JSON.stringify(v); return s.length > 60 ? s.slice(0, 60) + "…" : s;
    }
    if (typeof v === "object") { var s2 = JSON.stringify(v); return s2.length > 60 ? s2.slice(0, 60) + "…" : s2; }
    var str = String(v); return str.length > 60 ? str.slice(0, 60) + "…" : str;
  }
  /* ---- সিঙ্ক-বাছাই সারি (একই ঘরে দুই বদল) ---- */
  function choicesKey() { return KEY + "-syncchoices"; }
  function loadChoices() {
    if (CHOICES_LOADED) return;
    CHOICES_LOADED = true;
    try { var o = JSON.parse(sget(choicesKey()) || "null"); if (Array.isArray(o)) SYNC_CHOICES = o; } catch (e) {}
  }
  function saveChoices() { sset(choicesKey(), JSON.stringify(SYNC_CHOICES)); }
  function resolvedKey() { return KEY + "-syncresolved"; }
  function loadResolved() {
    if (RESOLVED_LOADED) return;
    RESOLVED_LOADED = true;
    try { var o = JSON.parse(sget(resolvedKey()) || "null"); if (o && typeof o === "object" && !Array.isArray(o)) RESOLVED = o; } catch (e) {}
  }
  function saveResolved() { sset(resolvedKey(), JSON.stringify(RESOLVED)); }
  function choiceVal(v) {
    if (v === undefined) return { del: true, hash: fieldHash(undefined) };
    if (typeof v === "string" && v.indexOf("data:") === 0 && v.length > 4000) {
      var bk = blobKeyFor(v); BLOBS[bk] = v; idbPutBlob(bk, v);
      return { blob: bk, hash: fieldHash(v) };
    }
    return { v: H.clone(v), hash: fieldHash(v) };
  }
  function queueChoice(kind, id, ref, field, lv, cv, ls, cs, provisional) {
    loadChoices();
    var cid = kind + "|" + id + "|" + field;
    var entry = {
      cid: cid, k: kind, id: id, field: field, ref: ref || "",
      l: choiceVal(lv), c: choiceVal(cv),
      lt: ls[0], ld: ls[1], llab: ls[2] || "", ct: cs[0], cd: cs[1], clab: cs[2] || "",
      prov: provisional, at: Date.now()
    };
    var ex = SYNC_CHOICES.find(function (c) { return c.cid === cid; });
    if (ex) Object.assign(ex, entry); else SYNC_CHOICES.push(entry);
    saveChoices();
  }
  function syncChoiceCount() { loadChoices(); return SYNC_CHOICES.length; }
  /* v1.0.27 (F-01): ছবির মান শুধু data:image/… হলেই দেখানো হয় —
   * অন্য data: মান (স্ক্রিপ্ট-ঢোকানো) ছবি হিসেবে কখনো বসে না। */
  function safePhotoVal(v) {
    return (typeof v === "string" && /^data:image\/[A-Za-z0-9.+-]+(;base64)?,/i.test(v) && v.indexOf('"') < 0 && v.indexOf("<") < 0) ? v : "";
  }
  function choiceDisplay(cv) {
    if (!cv) return { text: "—" };
    if (cv.del) return { text: "(মুছে ফেলা)" };
    if (cv.blob) return { text: "ছবি", photo: safePhotoVal(BLOBS[cv.blob] || "") };
    if (typeof cv.v === "string" && cv.v.indexOf("data:") === 0) return { text: "ছবি", photo: safePhotoVal(cv.v) };
    return { text: fmtVal(cv.v) };
  }
  function syncChoices() {
    loadChoices();
    var my = deviceId();
    return SYNC_CHOICES.map(function (c) {
      return {
        cid: c.cid, k: c.k, id: c.id, field: c.field, label: fieldLabel(c.k, c.field), ref: c.ref,
        l: choiceDisplay(c.l), c: choiceDisplay(c.c),
        lt: c.lt, ct: c.ct,
        ldev: c.ld === my ? ((c.llab || deviceLabel()) + " (এই ডিভাইস)") : (c.llab ? "অন্য ডিভাইস (" + c.llab + ")" : "অন্য ডিভাইস"),
        cdev: c.cd === my ? ((c.clab || deviceLabel()) + " (এই ডিভাইস)") : (c.clab ? "অন্য ডিভাইস (" + c.clab + ")" : "অন্য ডিভাইস"),
        prov: c.prov, at: c.at
      };
    });
  }
  function resolveChoiceValue(cv) {
    if (!cv || cv.del) return Promise.resolve(undefined);
    if (cv.blob) {
      if (BLOBS[cv.blob]) return Promise.resolve(BLOBS[cv.blob]);
      return idbGet("blobs", idbKey(cv.blob)).then(function (v) { return typeof v === "string" ? v : undefined; });
    }
    return Promise.resolve(H.clone(cv.v));
  }
  /* মালিকের বাছাই: বাছা মান তাজা ছাপসহ লেখা হয়, ক্লাউডে যায়;
   * অন্য ডিভাইসে নতুন ছাপ দেখে তাদের বাছাই নিজে থেকে মুছে যায়। */
  function resolveSyncChoice(cid, side) {
    loadChoices(); loadResolved();
    var c = SYNC_CHOICES.find(function (x) { return x.cid === cid; });
    if (!c) return Promise.resolve({ ok: false, error: "বাছাইটি আর নেই।" });
    var chosenCv = side === "l" ? c.l : c.c;
    var otherCv = side === "l" ? c.c : c.l;
    return resolveChoiceValue(chosenCv).then(function (val) {
      return resolveChoiceValue(otherCv).then(function (otherVal) {
        var t = Date.now();
        var job;
        if (c.k === "settings") {
          if (val === undefined) delete D.settings[c.field]; else D.settings[c.field] = val;
          stampSettings([c.field], t, true);
          job = saveSettings();
        } else {
          var rec = (D[c.k] || []).find(function (x) { return x.id === c.id; });
          if (!rec) {
            SYNC_CHOICES = SYNC_CHOICES.filter(function (x) { return x.cid !== cid; }); saveChoices();
            return { ok: false, error: "রেকর্ডটি আর নেই — বাছাই বাদ দেওয়া হয়েছে।" };
          }
          if (val === undefined) delete rec[c.field]; else rec[c.field] = val;
          stampFields(rec, [c.field], t, true);
          rec._u = t; rec._dev = deviceId(); delete rec._bf;
          job = cput(c.k, rec);
        }
        RESOLVED[cid] = { hash: fieldHash(val), t: t }; saveResolved();
        SYNC_CHOICES = SYNC_CHOICES.filter(function (x) { return x.cid !== cid; }); saveChoices();
        return Promise.resolve(job).then(function () {
          return logHistory("সিঙ্ক-বাছাই", {
            k: c.k === "settings" ? "" : c.k, ent: c.k === "settings" ? "সেটিংস" : (H.ENT[c.k] || c.k), ref: c.ref,
            ch: [[fieldLabel(c.k, c.field), fmtVal(otherVal), fmtVal(val)]]
          }).then(function () {
            lsave(); emit("syncChoices", { count: syncChoiceCount() }); updateSyncStatus();
            return { ok: true, remaining: syncChoiceCount() };
          });
        });
      });
    });
  }
  /* ---- v1.0.24: সংস্করণ-গেটের চিহ্ন ---- */
  function markerOf(s) {
    s = s || {};
    return { vc: H.num(s.minVc) || 0, at: H.num(s.minVcAt) || 0, by: s.minVcBy || "", name: s.minVcName || "" };
  }
  function markerWins(a, b) { /* a জেতে কিনা b-এর উপর */
    return a.at > b.at || (a.at === b.at && a.vc > b.vc);
  }
  var VERSION_BLOCKED = null; /* {requiredVc, requiredName, ownVc, ownName} */
  function storedMarker() {
    try { var o = JSON.parse(sget(KEY + "-minvc") || "null"); if (o && o.vc) return { vc: H.num(o.vc), at: H.num(o.at) || 0, by: o.by || "", name: o.name || "" }; } catch (e) {}
    return { vc: 0, at: 0, by: "", name: "" };
  }
  function persistMarker(m) { if (m && m.vc > 0) sset(KEY + "-minvc", JSON.stringify(m)); }
  function currentMarker() {
    var m = storedMarker();
    var sm = markerOf(D.settings);
    if (markerWins(sm, m)) m = sm;
    return m;
  }
  function versionBlockedInfo() { return VERSION_BLOCKED; }
  function checkVersionGate(incomingSettings) {
    if (!MULTI) { VERSION_BLOCKED = null; return null; }
    var m = currentMarker();
    if (incomingSettings) { var im = markerOf(incomingSettings); if (markerWins(im, m)) m = im; }
    persistMarker(m);
    if (m.vc > APP_VC) {
      VERSION_BLOCKED = { requiredVc: m.vc, requiredName: m.name || ("v" + m.vc), ownVc: APP_VC, ownName: APP_VN, by: m.by || "" };
      setStatus("⚠ নতুন সংস্করণ দরকার — আপডেট করে আবার ঢুকুন", 1);
      emit("versionBlocked", VERSION_BLOCKED);
      return VERSION_BLOCKED;
    }
    if (VERSION_BLOCKED) { VERSION_BLOCKED = null; emit("versionUnblocked", {}); }
    return null;
  }
  /* পরিষ্কার সিঙ্ক-চক্রের পর নিজের সংস্করণ চিহ্নের চেয়ে নতুন হলে চিহ্ন ওঠে */
  function raiseVersionMarker() {
    if (!MULTI || VERSION_BLOCKED || !col) return;
    var m = currentMarker();
    if (APP_VC <= m.vc) return;
    D.settings = D.settings || {};
    D.settings.minVc = APP_VC; D.settings.minVcAt = Date.now();
    D.settings.minVcBy = currentUserName(); D.settings.minVcName = APP_VN;
    persistMarker(markerOf(D.settings));
    saveSettings();
  }
  /* মালিকের পুনরুদ্ধার-ভালভ: চলমান (আটকানো নয়) ডিভাইস থেকে চিহ্ন নামানো */
  function resetVersionGate(vc) {
    if (!isOwner()) return Promise.resolve({ ok: false, error: "শুধু মালিক এই কাজ করতে পারবেন।" });
    if (VERSION_BLOCKED) return Promise.resolve({ ok: false, error: "এই ডিভাইস আটকানো আছে — আগে আপডেট করুন।" });
    vc = Math.max(0, Math.min(H.num(vc) || 0, APP_VC));
    D.settings = D.settings || {};
    if (vc > 0) { D.settings.minVc = vc; D.settings.minVcName = vc === APP_VC ? APP_VN : ("v" + vc); }
    else { delete D.settings.minVc; delete D.settings.minVcName; }
    D.settings.minVcAt = Date.now(); D.settings.minVcBy = currentUserName();
    persistMarker(markerOf(D.settings));
    return Promise.resolve(saveSettings()).then(function () {
      return logHistory("সংস্করণ-গেট বদল", { k: "", ent: "সেটিংস", ref: "ন্যূনতম সংস্করণ", ch: [["ন্যূনতম সংস্করণ", "", vc > 0 ? ("v" + vc) : "গেট বন্ধ"]] }).then(function () {
        emit("versionGateReset", { vc: vc });
        return { ok: true, vc: vc };
      });
    });
  }
  /* ---- v1.0.24: সিঙ্ক-মিলের ঘুরপাক-ব্রেকার ----
   * একই রেকর্ড পরপর ৩ চক্রে মিল-ঘটনা দিলে (মাঝে ব্যবহারকারীর এডিট
   * ছাড়া) রেকর্ডটি এই ডিভাইসে স্থির থাকে: আর আপলোড/ইতিহাস নয়,
   * base স্থানীয় মানেই বসে। আসল এডিট (put/del) স্থিরতা ভাঙে। */
  var MERGE_STREAK = null;
  function streakKey() { return KEY + "-mergestreak"; }
  function loadStreak() {
    if (MERGE_STREAK) return MERGE_STREAK;
    try { var o = JSON.parse(sget(streakKey()) || "null"); MERGE_STREAK = (o && typeof o === "object") ? o : {}; } catch (e) { MERGE_STREAK = {}; }
    return MERGE_STREAK;
  }
  function saveStreak() { sset(streakKey(), JSON.stringify(loadStreak())); }
  function streakFrozen(docId) { var s = loadStreak()[docId]; return !!(s && s.frozen); }
  function clearStreak(docId) { var m = loadStreak(); if (m[docId]) { delete m[docId]; saveStreak(); } }
  var STREAK_COUNTING = false; /* শুধু apply-রিবিল্ডে গোনা হয় (probe-এ নয়) */
  function noteMergeCycle(docId, hadEvents) {
    if (!STREAK_COUNTING) return streakFrozen(docId);
    var m = loadStreak();
    if (!hadEvents) { if (m[docId] && !m[docId].frozen) { delete m[docId]; saveStreak(); } return false; }
    var s = m[docId] || { n: 0 };
    s.n = (s.n || 0) + 1; s.at = Date.now();
    if (s.n >= 3) s.frozen = 1;
    m[docId] = s; saveStreak();
    return !!s.frozen;
  }
  var MERGE_FROZEN_NOTE = false;
  /* ঘরভিত্তিক মিল: base থাকলে তিন-পক্ষের মিল; না থাকলে পুরনো
   * পুরো-রেকর্ড আচরণ (ঘর ধরে প্রয়োগ, ফল একই)। */
  function mergeFields(kind, id, ref, local, cloud, events) {
    var base = kind === "settings" ? getBase("settings", "") : getBase(kind, id);
    var merged = H.clone(cloud);
    var fields = {};
    [local, cloud].forEach(function (r) {
      Object.keys(r || {}).forEach(function (f) { if (!STAMP_SKIP[f] && f !== "theme") fields[f] = 1; });
    });
    if (base) Object.keys(base).forEach(function (f) { fields[f] = 1; });
    merged._fs = Object.assign({}, (cloud && cloud._fs) || {});
    var localWon = false, clash = false;
    /* v1.0.24: সংস্করণ-গেটের চিহ্ন (minVc/minVcAt/minVcBy/minVcName) একসঙ্গে
     * মেলে — সর্বশেষ সিদ্ধান্ত (বড় minVcAt) জেতে, সমান হলে বড় সংস্করণ;
     * নীরবে (ঘটনা/বাছাই নয়)। পুরনো ডিভাইস চিহ্ন নামাতে পারে না কারণ
     * গেট তাকে লিখতেই দেয় না। */
    if (kind === "settings") {
      var lm = markerOf(local), cm = markerOf(cloud);
      var win = (cm.at > lm.at || (cm.at === lm.at && cm.vc > lm.vc)) ? cm : lm;
      if (win.vc > 0) { merged.minVc = win.vc; merged.minVcAt = win.at; merged.minVcBy = win.by; merged.minVcName = win.name; }
      else { delete merged.minVc; delete merged.minVcAt; delete merged.minVcBy; delete merged.minVcName; }
      delete fields.minVc; delete fields.minVcAt; delete fields.minVcBy; delete fields.minVcName;
      /* v1.0.33: পণ্য কোডের counter/মোছা-তালিকা একসঙ্গে মেলে — বড়
       * counter জেতে, মোছা তালিকা মিলিত (union) হয়; নীরবে, বাছাই
       * নয়। নাহলে দুই ডিভাইসে counter এগোলে ভুয়া সংঘর্ষ হতো আর
       * মোছা কোড আবার ব্যবহৃত হওয়ার ঝুঁকি থাকত। */
      var lNext = Math.floor(H.num(local && local.productCodeNext)) || 0;
      var cNext = Math.floor(H.num(cloud && cloud.productCodeNext)) || 0;
      if (Math.max(lNext, cNext) > 0) merged.productCodeNext = Math.max(lNext, cNext);
      else delete merged.productCodeNext;
      var delSet = {};
      [local && local.deletedProductCodes, cloud && cloud.deletedProductCodes].forEach(function (list) {
        (Array.isArray(list) ? list : []).forEach(function (x) { var dn = H.productCodeNum(x) || Math.floor(H.num(x)); if (dn > 0) delSet[dn] = 1; });
      });
      var delList = Object.keys(delSet).map(Number).sort(function (a, b) { return a - b; });
      if (delList.length) merged.deletedProductCodes = delList; else delete merged.deletedProductCodes;
      delete fields.productCodeNext; delete fields.deletedProductCodes;
    }
    Object.keys(fields).forEach(function (f) {
      var lv = local ? local[f] : undefined, cv = cloud ? cloud[f] : undefined;
      /* v1.0.24: ছবির দুই রূপ (ph: রেফারেন্স বনাম আসল ছবি) একই মান —
       * আসল ছবিই থাকে, ঘটনা ছাড়া; স্থানীয় ভান্ডারও সারিয়ে ওঠে। */
      if (isPhRef(lv) && isDataUrl(cv)) {
        merged[f] = cv; merged._fs[f] = effStamp(cloud, f, undefined);
        PHOTOS[lv.slice(3)] = cv;
        return;
      }
      if (isDataUrl(lv) && isPhRef(cv)) {
        merged[f] = lv; merged._fs[f] = effStamp(local, f, undefined); localWon = true;
        return;
      }
      var lh = fieldHash(lv), ch = fieldHash(cv);
      var bh = base ? baseHashOf(base[f]) : undefined;
      var bt = base ? baseTimeOf(base[f]) : 0;
      var ls = effStamp(local, f, bh), cs = effStamp(cloud, f, bh);
      function applyLocal(src) {
        if (lv === undefined) delete merged[f]; else merged[f] = H.clone(lv);
        merged._fs[f] = ls; localWon = true;
        events.push({ k: kind, id: id, ref: ref, field: f, from: cv, to: lv, src: src || "local" });
      }
      function applyCloud(src) {
        if (cv === undefined) delete merged[f]; else merged[f] = H.clone(cv);
        merged._fs[f] = cs;
        events.push({ k: kind, id: id, ref: ref, field: f, from: lv, to: cv, src: src || "cloud" });
      }
      if (lh === ch) {
        if (lv === undefined) delete merged[f]; else merged[f] = H.clone(lv);
        merged._fs[f] = ls[0] > cs[0] ? ls : cs;
        return;
      }
      if (!base) {
        /* পুরনো আচরণ: পুরো রেকর্ডের ছাপে জয় */
        var localNewer = local && !local._bf && H.num(local._u) > H.num(cloud && cloud._u);
        if (localNewer) applyLocal("local"); else applyCloud("cloud");
        return;
      }
      /* base-এ ঘরটাই নেই (নতুন ঘর/migrate-ডিফল্ট): যেদিকে মান আছে
       * সেদিকই জেতে — অনুপস্থিতিকে "বদল" ধরা হয় না। */
      if (bh === undefined) {
        if (lv === undefined) { applyCloud("cloud"); return; }
        if (cv === undefined) { applyLocal("local"); return; }
      }
      /* বদল = মান base থেকে আলাদা + ছাপ base-এর ছাপের চেয়ে পুরনো নয়
       * (base-এর আগের পুরনো কপির মান বদল নয়)। ছাপ ছাড়া অনুপস্থিত
       * ঘর মোছা নয় — পুরনো সংস্করণের রেকর্ডে ঘরটা ছিলই না। আসল
       * মোছায় ঘরের ছাপ থাকে। */
      var lDel = lv === undefined && !(local && local._fs && local._fs[f]);
      var cDel = cv === undefined && !(cloud && cloud._fs && cloud._fs[f]);
      var lChanged = lh !== bh && ls[0] >= bt && !lDel, cChanged = ch !== bh && cs[0] >= bt && !cDel;
      if (lChanged && !cChanged) { applyLocal("local"); return; }
      if (cChanged && !lChanged) { applyCloud("cloud"); return; }
      if (!lChanged && !cChanged) {
        /* কারো বদল নেই: যার মান base-এর সমান সেটাই থাকে (নীরবে —
         * এটা সংঘর্ষ নয়)। দুটোই base থেকে আলাদা কিন্তু ছাপ পুরনো
         * হলে নতুন ছাপের মান জেতে। */
        if (lh === bh) { if (lv === undefined) delete merged[f]; else merged[f] = H.clone(lv); merged._fs[f] = ls.slice(); return; }
        if (ch === bh) { if (cv === undefined) delete merged[f]; else merged[f] = H.clone(cv); merged._fs[f] = cs.slice(); return; }
        if (ls[0] > cs[0]) applyLocal("local"); else applyCloud("cloud");
        return;
      }
      /* দুই পক্ষেই বদল — বাছাই হয়ে থাকলে সেটাই জেতে */
      loadResolved();
      var cid = kind + "|" + id + "|" + f;
      var rz = RESOLVED[cid];
      if (rz && (lh === rz.hash || ch === rz.hash) && Math.max(ls[0], cs[0]) <= rz.t) {
        if (lh === rz.hash) applyLocal("resolved"); else applyCloud("resolved");
        return;
      }
      if (rz && Math.max(ls[0], cs[0]) > rz.t) { delete RESOLVED[cid]; saveResolved(); }
      /* অন্য ডিভাইসে বাছাই হয়ে গেছে (বাছাইয়ের ছাপ) — আবার বাছাই নয় */
      if (cs[3] === 1 && cs[4] === ch && cs[0] >= ls[0]) { applyCloud("resolved"); return; }
      if (ls[3] === 1 && ls[4] === lh && ls[0] >= cs[0]) { applyLocal("resolved"); return; }
      clash = true;
      var winLocal = ls[0] > cs[0] || (ls[0] === cs[0] && H.num(local && local._u) > H.num(cloud && cloud._u));
      queueChoice(kind, id, ref, f, lv, cv, ls, cs, winLocal ? "l" : "c");
      if (winLocal) applyLocal("local"); else applyCloud("cloud");
      events[events.length - 1].clash = true;
    });
    if (kind !== "settings") {
      merged._u = Math.max(H.num(local && local._u), H.num(cloud && cloud._u));
      merged._dev = H.num(local && local._u) >= H.num(cloud && cloud._u) ? (local && local._dev) : (cloud && cloud._dev);
      if (local && local._bf && cloud && cloud._bf) merged._bf = 1; else delete merged._bf;
    }
    return { merged: merged, localWon: localWon, clash: clash };
  }
  /* v1.0.17 (#7): v1.0.16-এর আগের রেকর্ডে ডিভাইস-স্ট্যাম্প নেই — আপডেটের
   * পর প্রথম সিঙ্কে (ও লোডে) স্ট্যাম্প-ছাড়া রেকর্ডে বর্তমান ডিভাইস/সময়ের
   * ছাপ বসে (_bf = ভিত্তি-ছাপ, রেকর্ডের বিষয়বস্তু/তারিখ বদলায় না), যাতে
   * প্রথম সংঘর্ষ থেকেই নোটিশ কাজ করে। আসল এডিটে stampRecord _bf মুছে
   * নতুন ছাপ বসায়। */
  function backfillStampsIn(data, now) {
    var count = 0, dev = deviceId();
    Object.keys(data || {}).forEach(function (k) {
      if (!Array.isArray(data[k])) return;
      data[k].forEach(function (rec) {
        if (rec && typeof rec === "object" && rec.id && !rec._u) { rec._u = now; rec._dev = dev; rec._bf = 1; count++; }
      });
    });
    return count;
  }
  function backfillStamps() {
    var c = backfillStampsIn(D, Date.now());
    if (c) lsave();
    return c;
  }
  /* v1.0.18: স্ট্যাম্প ব্যাকফিল একবারই (স্থায়ী পতাকা), idle-তে ১০০টি
   * করে খণ্ডে; মাঝপথে বন্ধ হলে পরের বুটে বাকিটা হয় (ছাপ-ছাড়া
   * রেকর্ড খুঁজেই এগোয়)। ব্যাকফিল কোনো রেকর্ডকে unsent করে না —
   * ছাপ পরের আসল এডিটে ক্লাউডে পৌঁছায়। */
  function stampBfKey() { return KEY + "-stampbf-v1"; }
  var stampBfRunning = false;
  function scheduleStampBackfill() {
    if (sget(stampBfKey()) === "1" || stampBfRunning) return;
    stampBfRunning = true;
    var now = Date.now(), dev = deviceId(), keys = Object.keys(D || {}), ki = 0, ii = 0, changed = 0;
    function slice() {
      var budget = 100;
      while (ki < keys.length && budget > 0) {
        var arr = D[keys[ki]];
        if (!Array.isArray(arr)) { ki++; ii = 0; continue; }
        while (ii < arr.length && budget > 0) {
          var rec = arr[ii++];
          if (rec && typeof rec === "object" && rec.id && !rec._u) { rec._u = now; rec._dev = dev; rec._bf = 1; changed++; budget--; }
        }
        if (ii >= arr.length) { ki++; ii = 0; }
      }
      if (ki < keys.length) { idle(slice, 2000); return; }
      stampBfRunning = false;
      sset(stampBfKey(), "1");
      if (changed) lsave();
    }
    idle(slice, 2000);
  }
  /* স্ট্যাম্প বাদে রেকর্ডের বিষয়বস্তু (কী-ক্রম স্থিতিশীল) — সংঘর্ষ যাচাইয়ে */
  function stableContent(rec) {
    function norm(v) {
      if (Array.isArray(v)) return v.map(norm);
      if (v && typeof v === "object") {
        var o = {};
        Object.keys(v).sort().forEach(function (k) { if (k !== "_u" && k !== "_dev" && k !== "_bf" && k !== "_fs") o[k] = norm(v[k]); });
        return o;
      }
      return v;
    }
    return JSON.stringify(norm(rec || {}));
  }
  /* v1.0.27 (F-07): সার্ভারে গৃহীত শেষ সেটিংস — অনুমতি-অস্বীকারে
   * স্থানীয় সেটিংস এখানেই ফিরে যায় (updateMyProfile-এর ধাঁচে), যাতে
   * কর্মীর ডিভাইসের সেটিংস সার্ভারের থেকে আলাদা হয়ে না থাকে। */
  var LAST_SYNCED_SETTINGS = null;
  function noteSyncedSettings() { LAST_SYNCED_SETTINGS = H.clone(D.settings || {}); }
  function cput(kind, record, opts) {
    opts = opts || {};
    if (VERSION_BLOCKED) return Promise.resolve(false); /* v1.0.24: আটকানো ডিভাইস লেখে না */
    if (kind === "settings") stampSettings();
    else if (kind !== "lockedMonths") stampRecord(record, kind, opts.changedFields);
    if (!opts.skipLocalSave) lsave();
    if (!col) return Promise.resolve(true);
    if (!opts.quiet) setStatus("সেভ হচ্ছে…");
    markUnsent(kind, record && record.id, "put");
    var body = cloudDocBody(kind, record);
    return col.doc(docIdFor(kind, record && record.id)).set(body).then(function () {
      clearUnsent(kind, record && record.id);
      if (kind === "settings") noteSyncedSettings();
      if (!opts.quiet) updateSyncStatus(); return true;
    }).catch(function (e) {
      /* v1.0.31: সার্ভার কখনো নেবে না এমন লেখা সারিতে আটকে থাকে না —
       * blocked রিপোর্টে যায়, মালিক সিদ্ধান্ত নেন। */
      if (e && e.code === "permission-denied") {
        return handleDenied(kind, record && record.id, "put", e).then(function () {
          if (!opts.quiet) updateSyncStatus();
          return false;
        });
      }
      setUnsentReason(kind, record && record.id, e);
      if (opts.quiet) { if (opts.onError) { try { opts.onError(e); } catch (x) {} } return false; }
      updateSyncStatus();
      if (e && e.code === "permission-denied") emitError(e, { type: "permission-denied", kind: kind, msg: "এই কাজের অনুমতি নেই। সার্ভার আটকে দিয়েছে।" });
      else emitError(e, { type: "cput", kind: kind });
      return false;
    });
  }
  function cdel(kind, id, opts) {
    opts = opts || {};
    if (VERSION_BLOCKED) return Promise.resolve(false);
    if (!opts.skipLocalSave) lsave();
    if (!col) return Promise.resolve(true);
    markUnsent(kind, id, "del", "user");
    return col.doc(docIdFor(kind, id)).delete().then(function () {
      clearUnsent(kind, id);
      if (!opts.quiet) updateSyncStatus(); return true;
    }).catch(function (e) {
      if (e && e.code === "permission-denied") {
        return handleDenied(kind, id, "del", e).then(function () {
          if (!opts.quiet) updateSyncStatus();
          return false;
        });
      }
      setUnsentReason(kind, id, e);
      if (opts.quiet) { if (opts.onError) { try { opts.onError(e); } catch (x) {} } return false; }
      updateSyncStatus();
      emitError(e, { type: "cdel", kind: kind });
      return false;
    });
  }
  /* v1.0.19: ক্লাউড লেখা ব্যাচে — Firestore writeBatch-এ একসাথে
   * ৫০০টি পর্যন্ত; ৫৩০টি এন্ট্রি ~২ ব্যাচেই যায়। ব্যাচ ব্যর্থ হলে
   * ওই খণ্ড একটা একটা করে চেষ্টা হয় (কোনটা আটকেছে আলাদা হয়);
   * permission-denied পেলে সাথে সাথে থামে (v1.0.18-এর halt নিয়ম
   * অপরিবর্তিত)। ব্যাচ না থাকলে (টেস্ট মক) একটা একটা করে, মাঝে
   * মাঝে yield — UI আটকায় না, অগ্রগতি সংরক্ষিত থাকে। */
  function cloudBatchAvailable() { return !!(fbFs && typeof fbFs.batch === "function" && col); }
  function opBody(kind, record) { return cloudDocBody(kind, record); }
  function commitOneOp(op) {
    var ref = col.doc(op.docId);
    var pr = op.op === "del" ? ref.delete() : ref.set(op.body);
    return pr.then(function () { return { ok: true }; }, function (e) { return { ok: false, err: e }; });
  }
  /* ops: [{op:"set"|"del", kind, id, docId, body}] — ফল: প্রতি op-এ
   * {ok, err} (চেষ্টা না-হওয়া op-এ skipped:true)। hooks.onDone(n)
   * অগ্রগতিতে ডাকা হয় (persist ফ্লাশের জন্য)। */
  function commitOps(ops, hooks) {
    hooks = hooks || {};
    var results = ops.map(function () { return { ok: false, skipped: true }; });
    /* v1.0.27 (F-11): আটকানো ডিভাইস কোনো পথেই লেখে না */
    if (VERSION_BLOCKED) return Promise.resolve(results);
    if (!col || !ops.length) return Promise.resolve(results);
    var done = 0;
    function note(i, r) { results[i] = r; done++; if (hooks.onOp) { try { hooks.onOp(ops[i], r); } catch (e) {} } if (hooks.onDone) { try { hooks.onDone(done); } catch (e) {} } }
    function denied(r) { return r && r.err && r.err.code === "permission-denied"; }
    function sequential(from, to) {
      var i = from, consecDenied = 0;
      function step() {
        if (i >= to) return Promise.resolve();
        var idx = i++;
        return commitOneOp(ops[idx]).then(function (r) {
          note(idx, r);
          /* একটা ডক আটকালে বাকিগুলো এগোয়; পরপর ৩টা আটকালে
           * নিয়ম-স্তরের বাধা ধরে থামে (ঝড় নয়) */
          if (denied(r)) { consecDenied++; if (consecDenied >= 3) return; }
          else if (r.ok) consecDenied = 0;
          if ((idx - from) % 25 === 24) return yieldIdle().then(step);
          return step();
        });
      }
      return step();
    }
    function chunk(from) {
      if (from >= ops.length) return Promise.resolve();
      var to = Math.min(ops.length, from + 500);
      if (!cloudBatchAvailable()) return sequential(from, to).then(function () {
        if (results.slice(from, to).some(function (r) { return r.skipped; })) return; /* নিয়ম-বাধায় থেমেছে */
        return yieldIdle().then(function () { return chunk(to); });
      });
      var batch;
      try { batch = fbFs.batch(); } catch (e) { return sequential(from, to).then(function () { return chunk(to); }); }
      for (var i = from; i < to; i++) {
        if (ops[i].op === "del") batch.delete(col.doc(ops[i].docId));
        else batch.set(col.doc(ops[i].docId), ops[i].body);
      }
      return batch.commit().then(function () {
        for (var j = from; j < to; j++) note(j, { ok: true });
        return yieldIdle().then(function () { return chunk(to); });
      }, function () {
        /* ব্যাচ আটকেছে — খণ্ডটা একটা একটা করে আলাদা করা হয় */
        return sequential(from, to).then(function () {
          if (results.slice(from, to).some(function (r) { return r.skipped; })) return; /* নিয়ম-বাধায় থেমেছে */
          return yieldIdle().then(function () { return chunk(to); });
        });
      });
    }
    return chunk(0).then(function () { return results; });
  }
  function opsFromUnsent(entries) {
    var ops = [];
    /* v1.0.20: গণ-মোছা আটকানো — নিজের কাজ নয় এমন মোছা ৫০টির
     * বেশি হলে সেগুলো পাঠানো হয় না (মালিকের যাচাই পর্যন্ত)। */
    var hold = heldDelInfo().held;
    entries.forEach(function (en) {
      if (en.op === "del") {
        if (hold && isHeldDel(en)) return;
        ops.push({ op: "del", kind: en.k, id: en.id, docId: docIdFor(en.k, en.id) }); return;
      }
      if (en.k === "settings" || en.k === "lockedMonths") { ops.push({ op: "set", kind: en.k, id: "", docId: docIdFor(en.k, ""), body: opBody(en.k, null) }); return; }
      var rec = (D[en.k] || []).find(function (x) { return x.id === en.id; });
      if (!rec) { clearUnsent(en.k, en.id); return; } /* পরে মোছা হয়েছে — তালিকা থেকে বাদ */
      ops.push({ op: "set", kind: en.k, id: en.id, docId: docIdFor(en.k, en.id), body: opBody(en.k, rec) });
    });
    return ops;
  }
  /* v1.0.24: ইতিহাসের আপলোড ব্যর্থ হলে সীমিত চেষ্টা — ৫ রাউন্ড ব্যর্থ
   * হলে এন্ট্রি এই ডিভাইসেই থাকে (একবার সৎ বার্তা), সিঙ্ক ঘুরপাক খায় না।
   * "আবার পাঠান" চাপলে আবার চেষ্টা হয়। */
  function histFailMap() {
    try { var o = JSON.parse(sget(KEY + "-histfail") || "null"); return (o && typeof o === "object") ? o : {}; } catch (e) { return {}; }
  }
  function histFailSave(m) { sset(KEY + "-histfail", JSON.stringify(m)); }
  function applyOpResults(ops, results) {
    var denied = false, firstErr = null, blockedN = 0;
    ops.forEach(function (op, i) {
      var r = results[i];
      if (!r || r.skipped) return;
      if (r.ok) {
        clearUnsent(op.kind, op.id);
        if (op.kind === "l") { var hm = histFailMap(); if (hm[op.id]) { delete hm[op.id]; histFailSave(hm); } }
      } else if (r.err && r.err.code === "permission-denied") {
        /* v1.0.31: আটকানো এন্ট্রি blocked রিপোর্টে — সারি এগিয়ে যায়,
         * halt নয়। ইতিহাস ক্লাউডে আগেই থাকলে সারি থেকে সরেই যায়। */
        blockedN++;
        handleDenied(op.kind, op.id, op.op === "del" ? "del" : "put", r.err);
      } else {
        setUnsentReason(op.kind, op.id, r.err);
        if (!firstErr) firstErr = r.err;
        if (op.kind === "l") {
          var hm2 = histFailMap();
          hm2[op.id] = (hm2[op.id] || 0) + 1;
          if (hm2[op.id] >= 5) {
            clearUnsent("l", op.id);
            setStatus("⚠ ইতিহাসের একটি এন্ট্রি ক্লাউডে পাঠানো যায়নি — এই ডিভাইসেই সংরক্ষিত আছে", 1);
          }
          histFailSave(hm2);
        }
      }
    });
    return { denied: denied, firstErr: firstErr, blocked: blockedN };
  }
  /* না-যাওয়া লেখা আবার পাঠানো: বর্তমান D থেকে রেকর্ড নিয়ে ব্যাচে
   * পাঠানো হয়। রেকর্ড আর D-তে না থাকলে (পরে মোছা হয়েছে)
   * তালিকা থেকে বাদ। v1.0.19: writeBatch (৫০০/ব্যাচ)। */
  function retryOneUnsent(en, batchCtx) {
    var opts = batchCtx ? { skipLocalSave: true, quiet: true, onError: batchCtx.onError } : undefined;
    if (en.op === "del") return cdel(en.k, en.id, opts);
    if (en.k === "settings" || en.k === "lockedMonths") return cput(en.k, null, opts);
    var rec = (D[en.k] || []).find(function (x) { return x.id === en.id; });
    if (!rec) { clearUnsent(en.k, en.id); return Promise.resolve(true); }
    return cput(en.k, rec, opts);
  }
  /* v1.0.14: তালিকা থেকে একটা এন্ট্রি আলাদা করে আবার পাঠানো */
  function retryUnsentEntry(en) {
    if (!col || !en) return Promise.resolve({ ok: false, remaining: unsentCount() });
    if (en.k === "l") { var hm3 = histFailMap(); if (hm3[en.id]) { delete hm3[en.id]; histFailSave(hm3); } markUnsent("l", en.id, "put"); }
    /* v1.0.20: আটকানো গণ-মোছা একটা একটা করেও পাঠানো যাবে না */
    if (isHeldDel(en) && heldDelInfo().held) return Promise.resolve({ ok: false, held: true, remaining: unsentCount() });
    return retryOneUnsent(en).then(function () {
      var ok = !UNSENT[docIdFor(en.k, en.id)];
      if (ok && retryHalt) { clearRetryHalt(); scheduleRetryUnsent(0); }
      updateSyncStatus();
      emit("unsent", { remaining: unsentCount() });
      return { ok: ok, remaining: unsentCount() };
    });
  }
  /* v1.0.18-এর সুরক্ষা অপরিবর্তিত: permission-denied হলে অটো-রিট্রাই
   * থামে (নিয়ম আপডেট দরকার) — ম্যানুয়াল "আবার পাঠান" বা ৬ ঘণ্টা পর
   * আবার চেষ্টা; অন্য ব্যর্থতায় exponential backoff; সবই idle-তে। */
  function retryUnsent(opts) {
    opts = opts || {};
    if (VERSION_BLOCKED) return Promise.resolve({ ok: false, retried: 0, remaining: unsentCount(), versionBlocked: true });
    sweepCfgUnsent(); /* v1.0.31: পুরনো আটকানো সেটিংস/মাস-লক রিপোর্টে */
    syncBlockedPending(); /* রিপোর্ট মালিকের কাছে পাঠানোর চেষ্টা */
    if (!col || !unsentCount()) return Promise.resolve({ ok: true, retried: 0, remaining: unsentCount() });
    /* v1.0.20: খালি স্থানীয় অবস্থা ভরা ক্লাউডের উপরে উঠবে না —
     * শুধু ক্লাউড থেকে ফেরত আনা চলবে (মোছা-ছড়ানো বন্ধ)। */
    if (emptyUpwardBlocked()) {
      setStatus("⚠ এই ডিভাইসের তথ্য খালি — ক্লাউড থেকে ফিরিয়ে আনা হচ্ছে, উপরে পাঠানো বন্ধ আছে", 1);
      return Promise.resolve({ ok: false, retried: 0, remaining: unsentCount(), emptyBlocked: true });
    }
    if (unsentRetrying) return retryPromise || Promise.resolve({ ok: false, retried: 0, remaining: unsentCount(), busy: true });
    if (opts.manual) clearRetryHalt();
    else if (retryHalted()) return Promise.resolve({ ok: false, retried: 0, remaining: unsentCount(), halted: true });
    unsentRetrying = true;
    unsentPersistDeferred = true;
    setSyncBusy(true);
    retryPromise = flushHistoryQueue().then(function () {
      var ops = opsFromUnsent(unsentList());
      flushUnsentPersist();
      return commitOps(ops, {
        onOp: function (op, r) { if (r.ok) clearUnsent(op.kind, op.id); else setUnsentReason(op.kind, op.id, r.err); },
        onDone: function (n) { if (n % 5 === 0) flushUnsentPersist(); }
      }).then(function (results) {
        var ap = applyOpResults(ops, results);
        return { retried: ops.filter(function (o, i) { return results[i] && !results[i].skipped; }).length, denied: ap.denied, firstErr: ap.firstErr, blocked: ap.blocked };
      });
    }).then(function (out) {
      unsentRetrying = false; unsentPersistDeferred = false; flushUnsentPersist();
      setSyncBusy(false);
      var remaining = unsentCount();
      var remainingNonHist = unsentList().filter(function (en) { return en.k !== "l"; }).length;
      if (out.denied && remainingNonHist > 0) {
        setRetryHalt("permission-denied");
        if (out.firstErr) emitError(out.firstErr, { type: "permission-denied", msg: "এই কাজের অনুমতি নেই। সার্ভার আটকে দিয়েছে।" });
      } else if (remaining > 0 && remaining === heldDels().length && heldDelInfo().held) {
        /* শুধু আটকানো মোছাই বাকি — মালিকের যাচাই পর্যন্ত আর চেষ্টা নয় */
        retryFailRounds = 0;
      } else if (remaining > 0 && out.blocked > 0) {
        /* আটকানো এন্ট্রি সরে গেছে — পেছনের এন্ট্রি এখনই আবার চেষ্টা */
        retryFailRounds = 0;
        scheduleRetryUnsent(0);
      } else if (remaining > 0) {
        retryFailRounds++;
        scheduleRetryUnsent(Math.min(60000, Math.pow(2, retryFailRounds) * 2000));
      } else { retryFailRounds = 0; markSynced(); }
      updateSyncStatus();
      emit("unsent", { remaining: remaining });
      return { ok: remaining === 0, retried: out.retried, remaining: remaining, halted: out.denied && remaining > 0 };
    }).catch(function () {
      unsentRetrying = false; unsentPersistDeferred = false; flushUnsentPersist();
      setSyncBusy(false);
      updateSyncStatus();
      return { ok: false, retried: 0, remaining: unsentCount() };
    });
    return retryPromise;
  }
  function scheduleRetryUnsent(delayMs) {
    if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
    retryTimer = setTimeout(function () { retryTimer = null; idle(function () { retryUnsent(); }); }, delayMs || 0);
  }
  /* v1.0.19: ইতিহাস লেখা একত্রে — প্রতিটা ইতিহাস এন্ট্রির জন্য আলাদা
   * ক্লাউড যাওয়া-আসা নয়; ছোট জানালায় জমিয়ে এক ব্যাচে যায়।
   * unsent চিহ্ন সাথে সাথেই বসে (সুরক্ষা অপরিবর্তিত)। */
  var HISTQ = [], histTimer = null, histFlushing = false, histWaiters = [];
  function queueHistoryWrite(entry) {
    markUnsent("l", entry.id, "put");
    HISTQ.push(entry);
    return new Promise(function (res) {
      histWaiters.push(res);
      if (HISTQ.length >= 100) flushHistoryQueue();
      else if (!histTimer) histTimer = setTimeout(function () { histTimer = null; flushHistoryQueue(); }, 30);
    });
  }
  function flushHistoryQueue() {
    if (histTimer) { clearTimeout(histTimer); histTimer = null; }
    if (!HISTQ.length) return Promise.resolve();
    if (histFlushing) return new Promise(function (res) { histWaiters.push(res); });
    if (!col) {
      var w0 = histWaiters; histWaiters = []; HISTQ = [];
      w0.forEach(function (r) { r(true); });
      return Promise.resolve();
    }
    histFlushing = true;
    var entries = HISTQ; HISTQ = [];
    var waiters = histWaiters; histWaiters = [];
    var ops = entries.map(function (e) { return { op: "set", kind: "l", id: e.id, docId: docIdFor("l", e.id), body: opBody("l", e) }; });
    return commitOps(ops).then(function (results) {
      var ap = applyOpResults(ops, results);
      histFlushing = false;
      /* v1.0.24: শুধু ইতিহাস আটকালে পুরো সিঙ্ক থামে না — সীমিত
       * রাউন্ডে আবার চেষ্টা হয় (histFail সীমা পর্যন্ত) */
      if (ap.denied && unsentCount() > 0) scheduleRetryUnsent(2000);
      waiters.forEach(function (r) { r(true); });
      updateSyncStatus();
      if (HISTQ.length) return flushHistoryQueue();
    }).catch(function () {
      histFlushing = false;
      waiters.forEach(function (r) { r(false); });
    });
  }
  function put(kind, record) {
    if (record && record.id) clearStreak(docIdFor(kind, record.id)); /* v1.0.24: আসল এডিট স্থিরতা ভাঙে */
    if (kind === "settings") { D.settings = record; if (D.settings) { delete D.settings.theme; delete D.settings.appLock; } save(); return cput("settings").then(function () { emit("put", { k: kind }); return record; }); }
    if (kind === "lockedMonths") { D.lockedMonths = record; save(); return cput("lockedMonths").then(function () { emit("put", { k: kind }); return record; }); }
    if (!Array.isArray(D[kind])) D[kind] = [];
    var i = D[kind].findIndex(function (x) { return x.id === record.id; });
    var prev = i >= 0 ? D[kind][i] : null;
    var changed = prev && prev !== record ? diffFields(prev, record) : undefined;
    if (i < 0) D[kind].push(record); else D[kind][i] = record;
    lsave();
    return cput(kind, record, { changedFields: changed }).then(function () {
      /* নতুন রেকর্ডের জন্ম-অবস্থাই তার প্রথম মিলিত ভিত্তি */
      if (i < 0 && record.id && !getBase(kind, record.id)) { loadSyncBase(); SYNCBASE[docIdFor(kind, record.id)] = baseOf(record); baseDirty = true; scheduleBaseFlush(); }
      emit("put", { k: kind, id: record.id }); return record;
    });
  }
  function putLocal(kind, record) {
    if (kind === "settings") { D.settings = record; if (D.settings) { delete D.settings.theme; delete D.settings.appLock; } return; }
    if (kind === "lockedMonths") { D.lockedMonths = record; return; }
    if (!Array.isArray(D[kind])) D[kind] = [];
    var i = D[kind].findIndex(function (x) { return x.id === record.id; });
    var prev = i >= 0 ? D[kind][i] : null;
    stampRecord(record, kind, prev && prev !== record ? diffFields(prev, record) : undefined);
    if (i < 0) {
      D[kind].push(record);
      if (record.id && !getBase(kind, record.id)) { loadSyncBase(); SYNCBASE[docIdFor(kind, record.id)] = baseOf(record); baseDirty = true; scheduleBaseFlush(); }
    } else D[kind][i] = record;
  }
  /* v1.0.19: বাল্ক লেখা এক ব্যাচে — প্রতি রেকর্ডে আলাদা যাওয়া-আসা নয় */
  function syncRecords(list) {
    list = list || [];
    if (!list.length) return Promise.resolve();
    list.forEach(function (it) { putLocal(it.k, it.record); markUnsent(it.k, it.record && it.record.id, "put"); });
    lsave();
    if (!col) { emit("put", {}); return Promise.resolve(); }
    var ops = list.map(function (it) { return { op: "set", kind: it.k, id: it.record && it.record.id, docId: docIdFor(it.k, it.record && it.record.id), body: opBody(it.k, it.record) }; });
    return commitOps(ops).then(function (results) {
      var ap = applyOpResults(ops, results);
      if (ap.denied) setRetryHalt("permission-denied");
      updateSyncStatus();
      emit("put", {});
    });
  }
  function syncRemoved(list) {
    list = list || [];
    if (!list.length) return Promise.resolve();
    list.forEach(function (it) { markUnsent(it.k, it.id, "del", "user"); });
    lsave();
    if (!col) return Promise.resolve();
    var ops = list.map(function (it) { return { op: "del", kind: it.k, id: it.id, docId: docIdFor(it.k, it.id) }; });
    return commitOps(ops).then(function (results) {
      var ap = applyOpResults(ops, results);
      if (ap.denied) setRetryHalt("permission-denied");
      updateSyncStatus();
    });
  }
  function saveSettings() {
    save();
    /* v1.0.31: মালিক/cfg ছাড়া সেটিংস/মাস-লক ক্লাউডে পাঠানোই হয় না
     * (সার্ভার নেবে না, সারিতে জমবে না)। বদল এই ডিভাইসেই থাকে;
     * পর্দায় নিয়ন্ত্রণও বন্ধ থাকে ("শুধু মালিক বদলাতে পারবেন")। */
    if (MULTI && !canWriteCfg()) { emit("settings"); return Promise.resolve(); }
    return Promise.all([cput("settings"), cput("lockedMonths")]).then(function () { emit("settings"); });
  }

  /* ---------------- ইতিহাস (পুরনো l + নতুন history একসঙ্গে) ---------------- */
  function currentUserName() {
    var u = currentUser();
    return u ? u.name : "মালিক";
  }
  function logHistory(action, detail) {
    detail = detail || {};
    var entry = {
      id: H.uid(), ts: new Date().toISOString(), by: currentUserName(), _u: Date.now(), _dev: deviceId(),
      byId: (currentUser() && currentUser().id) || "",
      k: detail.k || "", ent: detail.ent || H.ENT[detail.k] || detail.k || "",
      ref: detail.ref || "", act: action, branchId: detail.branchId !== undefined ? detail.branchId : activeBranch() /* v1.0.17 (#3): "" = সাধারণ, প্রধান শাখা নয় */
    };
    if (detail.ch) entry.ch = detail.ch;
    if (detail.snap) entry.snap = detail.snap;
    D.l.push(entry);
    D.history.push(H.historyFromLog(entry));
    lsave();
    return queueHistoryWrite(entry).then(function () { emit("history", entry); return entry; });
  }
  /* v1.0.17 (#3): সাধারণ (শাখাহীন) রেকর্ডের ইতিহাসে branchId "" থাকে —
   * প্রধান শাখা ধরা হয় না, তাই সীমাবদ্ধ সদস্যের ইতিহাসে অঙ্ক আসে না। */
  function histBranchId(record) { return record && record.branchId === "" ? "" : H.branchOf(record); }
  function logEdit(k, before, after) {
    var ch = H.diffSnap(D, k, before, after);
    if (!ch.length) return Promise.resolve(null);
    return logHistory("এডিট", { k: k, ref: H.refOf(k, after), ch: ch, branchId: histBranchId(after) });
  }
  function logDel(k, record) {
    return logHistory("মোছা", { k: k, ref: H.refOf(k, record), snap: Object.entries(H.snapOf(D, k, record)), branchId: histBranchId(record) });
  }
  function logCreate(k, record) {
    return logHistory("তৈরি", { k: k, ref: H.refOf(k, record), snap: Object.entries(H.snapOf(D, k, record)), branchId: histBranchId(record) });
  }
  function logRaw(ent, ref, act, ch) { return logHistory(act, { k: "", ent: ent, ref: ref, ch: ch }); }
  function history() {
    return (D.history || []).slice().sort(function (a, b) { return String(b.ts || "").localeCompare(String(a.ts || "")); });
  }

  /* ---------------- মোছা (cascadeসহ) ----------------
   * v1.0.7: মাস লক H.deleteRecord-এ যাচাই হয় — মূল রেকর্ড বা cascade-এর
   * (পরিশোধ/রিটার্ন) যেকোনোটি লক করা মাসে পড়লে {ok:false, code:"month-locked",
   * error} ফেরত আসে, কিছুই মোছা হয় না। */
  function del(kind, id, opts) {
    opts = opts || {};
    clearStreak(docIdFor(kind, id));
    var record = (D[kind] || []).find(function (x) { return x.id === id; });
    /* v1.0.16 (#1): অন্য শাখার রেকর্ড মোছা যাবে না।
     * v1.0.17 (#1/#2/#3): ঋণ-বিনিয়োগ (n)/সম্পদ (x)সহ সব শাখা-রেকর্ডে
     * একই বাধা (branchId না থাকলে প্রধান শাখা); সাধারণ খরচ/লেনদেন ("")
     * ও শাখা-বসানো-হয়নি ওয়েব অর্ডার সীমাবদ্ধ সদস্য মুছতে পারবেন না। */
    if (record && kind !== "k" && kind !== "branches" && kind !== "employees" && kind !== "parties") {
      var branchKinds = ["s", "p", "r", "e", "t", "a", "f", "n", "x", "quotations", "challans", "purchaseOrders", "stockCounts", "cheques", "payroll", "khata", "dsettle"];
      var recBranch;
      if (kind === "transfers") recBranch = record.fromBranch || H.MAIN_BRANCH;
      else if (kind === "webOrders") recBranch = record.branchId ? record.branchId : "__unassigned__";
      else if (record.branchId === "") recBranch = "__common__";
      else if (record.branchId !== undefined) recBranch = record.branchId;
      else if (branchKinds.indexOf(kind) >= 0) recBranch = H.branchOf(record);
      else recBranch = null;
      if (recBranch && !canBranch(recBranch)) {
        return Promise.resolve({ ok: false, code: "branch-denied", error: "এই রেকর্ড অন্য শাখার — এই শাখায় কাজের অনুমতি নেই।" });
      }
    }
    /* v1.0.5 (#14b): কর্মী মুছলে তার সংযুক্ত অ্যাক্সেসও বন্ধ হবে
     * (সদস্য ডক মোছা হয় না — enabled=false, ইতিহাস/ডাটা থাকে)। */
    var linkedMember = kind === "employees" ? memberForEmployee(id) : null;
    var result = H.deleteRecord(D, kind, id);
    if (!result.ok) return Promise.resolve(result);
    /* v1.0.33: মোছা পণ্যের কোড চিরতরে অবসর — আর কখনো ব্যবহৃত হবে না */
    var retiredCode = kind === "k" && record && record.code ? H.retireProductCode(D, record.code) : false;
    var jobs = [];
    if (retiredCode) jobs.push(saveSettings());
    if (record && opts.log !== false) jobs.push(logDel(kind, record));
    result.removed.forEach(function (r) { jobs.push(cdel(r.k, r.id)); });
    lsave();
    return Promise.all(jobs).then(function () {
      if (linkedMember && linkedMember.role !== "owner" && linkedMember.enabled !== false) {
        return setMemberEnabled(linkedMember.uid, false).then(function () {
          result.accessDisabled = true;
          emit("del", { k: kind, id: id });
          return result;
        });
      }
      emit("del", { k: kind, id: id });
      var sf = storageFail(); if (sf) return sf;
      return result;
    });
  }

  /* v1.0.27: পণ্য ইমপোর্ট (স্টোর স্তর) — প্রাথমিক স্টকের শাখা বাছাই
   * (শুধু অনুমোদিত শাখা), পণ্য + প্রাথমিক স্টক এন্ট্রি ক্লাউডে যায়,
   * ইতিহাসে সারসংক্ষেপ থাকে। টাকার হিসাব ইঞ্জিনেই (কোনো দেনা নয়)। */
  function importProductsStore(rows, opts) {
    opts = opts || {};
    if (!can("stock", 2)) return Promise.resolve({ ok: false, error: "পণ্য ইমপোর্টের অনুমতি নেই।" });
    var branchId = opts.branchId || activeBranch();
    if (!canBranch(branchId)) return Promise.resolve({ ok: false, error: "এই শাখায় প্রাথমিক স্টক বসানোর অনুমতি নেই।" });
    var beforeCodeNext = Math.floor(H.num(D.settings && D.settings.productCodeNext)) || 0;
    var res = H.importProducts(D, rows, { updateExisting: !!opts.updateExisting, branchId: branchId, date: H.todayStr() });
    var jobs = res.added.concat(res.updated).map(function (p) { return put("k", p); });
    /* v1.0.33: আমদানির আগে কোড-নিশ্চিতে বদলানো পুরনো পণ্যও সিঙ্ক হয়;
     * counter এগোলে সেটিংসও যায় */
    var syncedIds = {};
    res.added.concat(res.updated).forEach(function (p) { syncedIds[p.id] = 1; });
    (res.codeEnsureChanged || []).forEach(function (c) {
      if (syncedIds[c.id]) return;
      var rec = (D.k || []).find(function (x) { return x.id === c.id; });
      if (rec) jobs.push(put("k", rec));
    });
    if ((Math.floor(H.num(D.settings && D.settings.productCodeNext)) || 0) !== beforeCodeNext) jobs.push(saveSettings());
    (res.openings || []).forEach(function (o) { jobs.push(put("a", o.record)); });
    /* v1.0.29 (গ১): নতুন ক্যাটাগরি/ব্র্যান্ডের রেজিস্ট্রি রেকর্ডও সিঙ্ক হয় */
    (res.addedMasters || []).forEach(function (m) { jobs.push(put(m.kind, m.record)); });
    return Promise.all(jobs).then(function () {
      save();
      var histJobs = (res.openings || []).map(function (o) {
        return o.isNew ? logCreate("a", o.record) : logRaw("প্রাথমিক স্টক", o.name, "এডিট", [["পরিমাণ", "", String(o.q)], ["ক্রয়মূল্য", "", String(o.u)], ["শাখা", "", H.branchName(D, branchId)]]);
      });
      return Promise.all(histJobs).then(function () {
        return logRaw("পণ্য ইমপোর্ট", H.branchName(D, branchId), "তৈরি", [
          ["যোগ", "", String(res.added.length)], ["হালনাগাদ", "", String(res.updated.length)],
          ["প্রাথমিক স্টক", "", res.openingTotals.count + "টি পণ্য, পরিমাণ " + res.openingTotals.qty + ", মূল্য " + res.openingTotals.value],
          ["পণ্য কোড", "", res.codeReport ? (res.codeReport.assigned.length + "টিতে কোড বসেছে" + (res.codeReport.conflicts.length ? ", " + res.codeReport.conflicts.length + "টি সংঘর্ষে পরের ফাঁকা কোড/আগের কোড রাখা হয়েছে" : "")) : ""]
        ]);
      });
    }).then(function () {
      emit("change", { op: "importProducts" });
      return Object.assign({ ok: true }, res);
    }).catch(function (err) { return { ok: false, error: String(err && err.message || err) }; });
  }

  /* ---------------- ব্যাকআপ ---------------- */
  function exportBackup() {
    /* v1.0.27 (F-05): ব্যাকআপ শুধু মালিক; থিম/PIN ব্যাকআপে যায় না */
    if (!isOwner()) return null;
    var copy = H.clone(D);
    if (copy.settings) { delete copy.settings.theme; delete copy.settings.appLock; }
    return JSON.stringify(copy);
  }
  function downloadBackup() {
    var name = "hisab-backup-" + H.todayStr() + ".json", data = exportBackup();
    if (data == null) return { ok: false, code: "owner-only", error: "ব্যাকআপ শুধু মালিক নিতে পারেন।", filename: name };
    try { sset("hisab-lastbk", new Date().toLocaleString("bn-BD")); } catch (e) {}
    if (typeof document === "undefined") return { ok: false, reason: "no-dom", filename: name, data: data };
    try {
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([data], { type: "application/json" }));
      a.download = name; document.body.appendChild(a); a.click(); a.remove();
      return { ok: true, filename: name };
    } catch (e) { return { ok: false, error: String(e && e.message || e), filename: name, data: data }; }
  }
  function importBackup(json) {
    /* v1.0.27 (F-05): ব্যাকআপ ফেরত শুধু মালিক */
    if (!isOwner()) return Promise.resolve({ ok: false, code: "owner-only", error: "ব্যাকআপ ফেরত আনা শুধু মালিক করতে পারেন।" });
    var b;
    try { b = typeof json === "string" ? JSON.parse(json) : json; } catch (e) { return Promise.resolve({ ok: false, error: "ফাইলটি পড়া যায়নি।" }); }
    if (!b || typeof b !== "object" || Array.isArray(b)) return Promise.resolve({ ok: false, error: "ফাইলটি পড়া যায়নি।" });
    var toSync = [];
    H.OLD_KEYS.concat(H.NEW_KEYS).forEach(function (k) {
      (Array.isArray(b[k]) ? b[k] : []).forEach(function (o) { if (o && o.id) toSync.push({ k: k, id: o.id }); });
    });
    takeSnapshot("prerestore"); /* v1.0.21: ফেরত আনার আগের অবস্থাও থাকে */
    var res = H.mergeBackup(D, b);
    /* v1.0.21: ব্যাকআপ ফেরতেও শাখা মিলকরণ + তাজা ছাপ + ফেরত-তালা —
     * অনাথ branchId-ওয়ালা রেকর্ড শাখা কার্ডে শূন্য দেখাবে না, আর
     * সিঙ্ক-ডাউন ফেরত আনা রেকর্ড ফেলতে পারবে না। */
    H.migrateData(D, { numLocale: sget("hisab-num") || undefined });
    if (D.settings) { delete D.settings.theme; delete D.settings.appLock; } /* থিম/PIN ডিভাইস-স্থানীয় — ব্যাকআপ থেকে আসে না */
    H.reconcileBranches(D, []);
    /* v1.0.33: ব্যাকআপের পণ্যে কোড না থাকলে/ডুপ্লিকেট থাকলে মেটানো
     * (counter mergeBackup-এই পেছায় না); বদলানো রেকর্ড নিচের
     * toSync-এ না থাকলেও wrapper নিজে সিঙ্ক করে */
    ensureProductCodesStore("importBackup").catch(function () {});
    var impKinds = {};
    toSync.forEach(function (it) { impKinds[it.k] = 1; });
    setRestoreLock(stampRestored(D, Object.keys(impKinds)));
    var persistOk = lsave();
    if (!persistOk) { saveSnapIndex(pruneSnapshots(loadSnapIndex())); persistOk = lsave(); }
    var impTotals = snapshotTotals(D);
    var jobs = toSync.map(function (it) {
      var rec = (D[it.k] || []).find(function (x) { return x.id === it.id; });
      return rec ? cput(it.k, rec) : Promise.resolve(true);
    });
    if (b.settings) jobs.push(saveSettings());
    return Promise.all(jobs).then(function () {
      return logHistory("ব্যাকআপ ইমপোর্ট", { ent: "ব্যাকআপ", ref: "", ch: [["যোগ", "", String(res.added)], ["বদল", "", String(res.replaced)]] });
    }).then(function () {
      emit("import", res);
      return { ok: true, added: res.added, replaced: res.replaced, skipped: res.skipped, totals: impTotals, persistOk: persistOk };
    });
  }
  function autoBackupDue() {
    var ab = (D.settings && D.settings.autoBackup) || {};
    if (!ab.on) return false;
    if (!ab.lastAt) return true;
    var last = new Date(ab.lastAt);
    if (isNaN(last.getTime())) return true;
    return H.dhakaToday(last) !== H.todayStr();
  }
  function checkAutoBackup(cb) {
    if (!isOwner()) return Promise.resolve(false); /* F-05: অটো ব্যাকআপও মালিকের ডিভাইসে */
    if (!autoBackupDue()) return Promise.resolve(false);
    var data = exportBackup(), name = "hisab-backup-" + H.todayStr() + ".json";
    var done = function () {
      D.settings.autoBackup.lastAt = new Date().toISOString();
      try { sset("hisab-lastbk", new Date().toLocaleString("bn-BD")); } catch (e) {}
      return saveSettings().then(function () { emit("autoBackup", { filename: name }); return true; });
    };
    if (cb) { var r = cb(data, name); return (r && r.then ? r.then(done) : done()); }
    return done();
  }

  /* ---------------- ব্যবহারকারী ও অনুমতি ---------------- */
  function mapMemberToUser(m) {
    return {
      id: m.uid || m.id || "", uid: m.uid || m.id || "", name: m.name || "", email: m.email || "",
      role: m.role || "staff", code: m.code || "", enabled: m.enabled !== false,
      employeeId: m.employeeId || "",
      /* v1.0.23: প্রোফাইল — পদবি (মালিক বসান) ও ছবি (নিজে বদলানো যায়) */
      designation: m.designation || "", photo: m.photo || "",
      mustChangePw: !!m.mustChangePw,
      p: m.p || {}, f: m.f || {}, w: m.w || {}, canEdit: !!m.canEdit, canDel: !!m.canDel,
      branches: m.branches || []
    };
  }
  /* ---------------- কর্মী-সংযুক্ত অ্যাক্সেস (v1.0.5, #14) ----------------
   * মালিকের নিয়ম: আগে কর্মী হিসেবে এন্ট্রি (বেতন তালিকা, D().employees),
   * তারপর অ্যাক্সেস + role। মালিক (owner) এই নিয়মের বাইরে। */
  function employeeById(id) { return (D.employees || []).find(function (e) { return e.id === id; }) || null; }
  function memberForEmployee(empId) {
    if (!empId) return null;
    return MEMBERS.find(function (m) { return m.employeeId === empId; }) || null;
  }
  function employeeAccessInfo(empId) {
    var m = memberForEmployee(empId);
    if (!m) return null;
    return { uid: m.uid, name: m.name || "", email: m.email || "", role: m.role || "staff", enabled: m.enabled !== false };
  }
  /* সদস্যের সংযোগ অবস্থা: owner | linked | emp-inactive | unlinked */
  function memberLinkState(m) {
    if (!m) return "unlinked";
    if (m.role === "owner") return "owner";
    var emp = m.employeeId ? employeeById(m.employeeId) : null;
    if (!emp) return "unlinked";
    if (emp.active === false) return "emp-inactive";
    return "linked";
  }
  function membersNeedingLink() {
    return MEMBERS.filter(function (m) { var s = memberLinkState(m); return s === "unlinked" || s === "emp-inactive"; });
  }
  function employeesWithoutAccess() {
    return (D.employees || []).filter(function (e) { return e.active !== false && !memberForEmployee(e.id); });
  }
  function validateStaffCreate(input) {
    input = input || {};
    if ((input.role || "staff") === "owner") return { ok: true, employee: null };
    if (!(D.employees || []).length) {
      return { ok: false, code: "no-employees", error: "আগে বেতন পেজে কর্মচারী যোগ করুন — কর্মী এন্ট্রি ছাড়া অ্যাক্সেস দেওয়া যাবে না।" };
    }
    if (!input.employeeId) {
      return { ok: false, code: "no-employee", error: "কর্মচারী বাছুন — আগে কর্মী হিসেবে এন্ট্রি থাকতে হবে, তারপর অ্যাক্সেস দেওয়া যাবে।" };
    }
    var emp = employeeById(input.employeeId);
    if (!emp) return { ok: false, code: "employee-not-found", error: "বাছাই করা কর্মচারী তালিকায় পাওয়া যায়নি। বেতন পেজে কর্মচারী যোগ করে আবার চেষ্টা করুন।" };
    if (emp.active === false) return { ok: false, code: "employee-inactive", error: "এই কর্মচারী বন্ধ (inactive) — আগে বেতন পেজ থেকে চালু করুন, তারপর অ্যাক্সেস দিন।" };
    var existing = memberForEmployee(emp.id);
    if (existing) {
      return { ok: false, code: "employee-has-access", error: "এই কর্মচারীর আগেই অ্যাক্সেস আছে (" + (existing.email || existing.name || "") + ")। ব্যবহারকারীর তালিকা থেকে তার অধিকার বদলান বা বন্ধ অ্যাক্সেস চালু করুন।" };
    }
    return { ok: true, employee: emp };
  }
  function currentUser() {
    if (MULTI) {
      if (!ME) return null;
      return mapMemberToUser(Object.assign({ uid: ME_UID }, ME));
    }
    var cid = sget("hisab-current-user");
    var local = (D.users || []).find(function (u) { return u.id === cid && u.enabled !== false; });
    if (local) return local;
    var ownerRec = (D.users || []).find(function (u) { return u.role === "owner"; });
    var base = { id: "owner", name: sget("hisab-user") || "মালিক", email: "", role: "owner", code: "", enabled: true, branches: [] };
    var perms = H.ownerPerms();
    return Object.assign(base, perms, ownerRec ? { name: ownerRec.name || base.name, email: ownerRec.email || "" } : {});
  }
  function setCurrentUser(id) { sset("hisab-current-user", id || ""); emit("user"); }
  /* ---------------- প্রোফাইল (v1.0.23) ----------------
   * হেডারের কর্নারে ছবি+নাম; প্রোফাইলে ছবি, নাম, পদবি, লগইন ইমেইল,
   * শাখা। নিজের ছবি ও নাম নিজে বদলানো যায়; পদবি শুধু মালিক বসান
   * (খালি থাকলে রোলের নাম — CEO/COO/কাস্টমসহ — দেখায়)। সদস্য ডক
   * Firestore-এর members কালেকশনে থাকে; নিজের ঘর (name/photo) শুধু
   * ওই ঘরগুলোতেই update() হয় — আলাদা ঘরের বদল দুই ডিভাইসেই থাকে।
   * একই ঘরে দুই বদল হলে বাতিল নয়, বাছাই জমা হয় (নিচে)। */
  var PROFILE_FIELDS = ["name", "photo"];
  function localProfileKey() { return KEY + "-profile"; }
  function loadLocalProfile() {
    try { var o = JSON.parse(sget(localProfileKey()) || "null"); return (o && typeof o === "object") ? o : {}; } catch (e) { return {}; }
  }
  function saveLocalProfile(p) { sset(localProfileKey(), JSON.stringify(p || {})); }
  function memberStamp(m, f) { return (m && m._fs && m._fs[f]) || 0; }
  function mprofPendKey() { return KEY + "-mprof-pend"; }
  function mprofChoiceKey() { return KEY + "-mprof-choice"; }
  function loadMprofPend() {
    try { var o = JSON.parse(sget(mprofPendKey()) || "null"); return (o && typeof o === "object" && !Array.isArray(o)) ? o : {}; } catch (e) { return {}; }
  }
  function saveMprofPend(o) { sset(mprofPendKey(), JSON.stringify(o || {})); }
  function loadMprofChoices() {
    try { var o = JSON.parse(sget(mprofChoiceKey()) || "null"); return Array.isArray(o) ? o : []; } catch (e) { return []; }
  }
  function saveMprofChoices(list) { sset(mprofChoiceKey(), JSON.stringify(list || [])); }
  /* সদস্যের ছবি স্থানীয় ছবি-ভান্ডারে (IDB blob) রাখা হয় — রিস্টার্টে
   * সাথে সাথে আসে; ক্লাউডে ছবি সদস্য ডকেই থাকে (অন্য ডিভাইস সেখান
   * থেকে পায়), তাই রেফারেন্স আলাদা করে পাঠাতে হয় না। */
  function registerMemberPhoto(uid, dataUrl) {
    if (!uid) return;
    var pid = "mem_" + uid;
    if (safePhotoVal(dataUrl)) {
      if (PHOTOS[pid] !== dataUrl) { PHOTOS[pid] = dataUrl; persistPhotos(); }
    } else if (PHOTOS[pid]) { delete PHOTOS[pid]; persistPhotos(); }
  }
  function memberPhotoOf(m) {
    if (!m) return "";
    var own = safePhotoVal(m.photo);
    if (own) return own;
    var uid = m.uid || m.id || "";
    return safePhotoVal(uid && PHOTOS["mem_" + uid]) || "";
  }
  /* পদবি: মালিকের বসানো লেখা → কর্মীর পদ → রোলের নাম (COO/CEO/কাস্টমসহ) */
  function designationOf(m) {
    if (!m) return "";
    var d = String(m.designation || "").trim();
    if (d) return d;
    var emp = m.employeeId ? employeeById(m.employeeId) : null;
    if (emp && String(emp.role || "").trim()) return String(emp.role).trim();
    return H.roleLabel(D, m.role || "staff");
  }
  function branchScopeText(m) {
    if (!m || m.role === "owner" || !Array.isArray(m.branches) || !m.branches.length) return "সব শাখা";
    return m.branches.map(function (id) { return H.branchName(D, id); }).join(", ");
  }
  function myProfile() {
    if (MULTI) {
      if (!ME || !ME_UID) return null;
      var m = Object.assign({ uid: ME_UID }, ME);
      return {
        uid: ME_UID, multi: true, name: m.name || "", email: m.email || "",
        role: m.role || "staff", roleLabel: H.roleLabel(D, m.role || "staff"),
        designation: designationOf(m), designationRaw: String(m.designation || ""),
        photo: memberPhotoOf(m), branches: m.branches || [], branchText: branchScopeText(m),
        employeeId: m.employeeId || "", isOwner: m.role === "owner"
      };
    }
    var u = currentUser() || {};
    var lp = loadLocalProfile();
    var nm2 = lp.name || u.name || "মালিক";
    return {
      uid: u.id || "owner", multi: false, name: nm2, email: u.email || "",
      role: "owner", roleLabel: H.roleLabel(D, "owner"),
      designation: String(lp.designation || "").trim() || H.roleLabel(D, "owner"),
      designationRaw: String(lp.designation || ""),
      photo: safePhotoVal(lp.photo) || safePhotoVal(PHOTOS["mem_local"]) || "",
      branches: [], branchText: "সব শাখা", employeeId: "", isOwner: true
    };
  }
  /* ক্লাউড থেকে আসা নিজের সদস্য ডক মেলানো: পাঠানো-বাকি নিজের বদল
   * ক্লাউডে পৌঁছালে মিলিয়ে দেওয়া; একই ঘরে অন্য ডিভাইসের নতুন বদল
   * এলে বাছাই জমা (নিজের বদল হারায় না)। */
  function memberMergeCheck(remote) {
    if (!remote) return;
    var pend = loadMprofPend();
    var choices = loadMprofChoices();
    var changed = false, newChoices = 0;
    PROFILE_FIELDS.forEach(function (f) {
      var p = pend[f];
      if (!p) return;
      var rv = remote[f] || "";
      if (rv === p.value) { delete pend[f]; changed = true; return; }
      if (memberStamp(remote, f) > (p.base || 0)) {
        choices = choices.filter(function (c) { return c.field !== f; });
        choices.push({ field: f, mine: p.value, theirs: rv, theirStamp: memberStamp(remote, f) });
        delete pend[f]; changed = true; newChoices++;
      }
    });
    if (changed) { saveMprofPend(pend); saveMprofChoices(choices); }
    registerMemberPhoto(ME_UID, remote.photo || "");
    if (newChoices) emit("memberChoice", { count: choices.length });
  }
  function applyPendingToMe() {
    if (!ME) return;
    var pend = loadMprofPend();
    PROFILE_FIELDS.forEach(function (f) {
      if (pend[f]) {
        ME[f] = pend[f].value;
        ME._fs = ME._fs || {}; ME._fs[f] = pend[f].stamp;
      }
    });
  }
  function memberChoices() { return loadMprofChoices(); }
  function writeMyFields(fields, force) {
    /* fields: {name?, photo?} — শুধু ওই ঘরগুলো update() হয় */
    var stamp = Date.now();
    var pend = loadMprofPend();
    var prev = {};
    var fs = Object.assign({}, (ME && ME._fs) || {});
    Object.keys(fields).forEach(function (f) {
      prev[f] = ME ? (ME[f] || "") : "";
      pend[f] = { value: fields[f], stamp: stamp, base: memberStamp(ME, f) };
      fs[f] = stamp;
      if (ME) ME[f] = fields[f];
    });
    if (ME) { ME._fs = fs; ME._u = stamp; ME._dev = deviceId(); }
    saveMprofPend(pend);
    cacheMe();
    if (fields.photo !== undefined) registerMemberPhoto(ME_UID, fields.photo);
    emit("members");
    var ref = fbFs.doc("shops/" + FBS.shop + "/members/" + ME_UID);
    var payload = Object.assign({}, fields, { _fs: fs, _u: stamp, _dev: deviceId() });
    var write = (ref && typeof ref.update === "function") ? ref.update(payload)
      : ref.set(Object.assign({}, ME, payload));
    return Promise.resolve(write).then(function () {
      /* সার্ভার নিলে pending মিলিয়ে দেওয়া (snapshot-ও মেলাবে) */
      var p2 = loadMprofPend();
      Object.keys(fields).forEach(function (f) { if (p2[f] && p2[f].stamp === stamp) delete p2[f]; });
      saveMprofPend(p2);
      /* লেখা চলাকালীন একই ঘরে অন্য ডিভাইসের বদল এলে বাছাই জমেছে —
       * এই লেখা যেন ওই বদল চুপচাপ মুছে না দেয়: ক্লাউডে অন্য
       * ডিভাইসের মান ফিরিয়ে দেওয়া হয়, নিজের মান বাছাইয়ে থাকে */
      var chs = loadMprofChoices().filter(function (c) { return fields[c.field] !== undefined; });
      if (chs.length && ME) {
        var fix = {}, fsFix = Object.assign({}, ME._fs || {});
        chs.forEach(function (c) { fix[c.field] = c.theirs; fsFix[c.field] = c.theirStamp; ME[c.field] = c.theirs; });
        ME._fs = fsFix; ME._u = Date.now();
        cacheMe();
        if (fix.photo !== undefined) registerMemberPhoto(ME_UID, fix.photo);
        emit("members");
        var ref2 = fbFs.doc("shops/" + FBS.shop + "/members/" + ME_UID);
        var fixPayload = Object.assign({}, fix, { _fs: fsFix, _u: ME._u, _dev: deviceId() });
        var fixWrite = (ref2 && typeof ref2.update === "function") ? ref2.update(fixPayload) : ref2.set(Object.assign({}, ME, fixPayload));
        return Promise.resolve(fixWrite).then(function () { return { ok: true }; }).catch(function () { return { ok: true }; });
      }
      return { ok: true };
    }).catch(function (e) {
      /* অনুমতি না মিললে আগের মানে ফেরত — ভুল তথ্য দেখানো নয় */
      var p3 = loadMprofPend();
      Object.keys(fields).forEach(function (f) {
        if (ME) ME[f] = prev[f];
        if (p3[f] && p3[f].stamp === stamp) delete p3[f];
      });
      saveMprofPend(p3);
      cacheMe();
      if (fields.photo !== undefined) registerMemberPhoto(ME_UID, prev.photo || "");
      emit("members");
      var msg = fbErr(e);
      if (e && (e.code === "permission-denied" || /permission/i.test(String(e.code || "")))) {
        msg = "সার্ভার অনুমতি দিচ্ছে না। মালিককে Firebase নিয়ম হালনাগাদ করতে বলুন — নতুন নিয়ম সেটিংস → ব্যাকআপ ও ক্লাউড অংশে আছে।";
      }
      return { ok: false, error: msg };
    });
  }
  function updateMyProfile(patch) {
    patch = patch || {};
    if (VERSION_BLOCKED) return Promise.resolve({ ok: false, code: "version-blocked", error: "এই ডিভাইস আটকানো আছে — আগে আপডেট করুন।" });
    var fields = {};
    if (patch.name !== undefined) {
      var nmv = H.nm(patch.name || "");
      if (!nmv) return Promise.resolve({ ok: false, code: "no-name", error: "নাম খালি রাখা যাবে না।" });
      fields.name = nmv;
    }
    if (patch.photo !== undefined) {
      var ph = String(patch.photo || "");
      if (ph && !safePhotoVal(ph)) return Promise.resolve({ ok: false, error: "ছবি পড়া যায়নি — অন্য ছবি বাছুন।" });
      fields.photo = ph;
    }
    if (!Object.keys(fields).length) return Promise.resolve({ ok: true });
    if (!MULTI) {
      var lp = loadLocalProfile();
      if (fields.name !== undefined) { lp.name = fields.name; sset("hisab-user", fields.name); }
      if (fields.photo !== undefined) {
        lp.photo = fields.photo;
        if (fields.photo) { PHOTOS["mem_local"] = fields.photo; } else { delete PHOTOS["mem_local"]; }
        persistPhotos();
      }
      saveLocalProfile(lp);
      emit("members");
      return Promise.resolve({ ok: true });
    }
    if (!ME || !ME_UID || !fbFs) return Promise.resolve({ ok: false, error: "লগইন তথ্য পাওয়া যায়নি।" });
    var choices = loadMprofChoices();
    var clash = Object.keys(fields).filter(function (f) { return choices.some(function (c) { return c.field === f; }); });
    if (clash.length) return Promise.resolve({ ok: false, code: "choice", error: "একই তথ্যে অন্য ডিভাইসের বদলও আছে — আগে নিচের বাছাইটা শেষ করুন।" });
    return writeMyFields(fields).then(function (r) {
      if (r.ok && fields.name !== undefined && ME && ME.employeeId) {
        /* কর্মীর নামও এক রাখা হয় — বেতনের পুরনো রেকর্ডে নামের
         * স্ন্যাপশট থাকে, তাই ইতিহাস বদলায় না */
        var emp = employeeById(ME.employeeId);
        if (emp && emp.name !== fields.name) {
          return addEmployee(Object.assign({}, emp, { name: fields.name }))
            .then(function () { return r; }).catch(function () { return r; });
        }
      }
      return r;
    });
  }
  function resolveMemberChoice(field, keepMine) {
    var choices = loadMprofChoices();
    var c = choices.find(function (x) { return x.field === field; });
    if (!c) return Promise.resolve({ ok: false, error: "বাছাই পাওয়া যায়নি।" });
    choices = choices.filter(function (x) { return x.field !== field; });
    saveMprofChoices(choices);
    if (!keepMine) { emit("members"); return Promise.resolve({ ok: true }); }
    var fields = {}; fields[field] = c.mine;
    return writeMyFields(fields, true);
  }
  /* পদবি শুধু মালিক বসান (নিজেরটাও মালিক নিজে বসাতে পারেন) */
  function setMemberDesignation(uid, text) {
    if (!MULTI) {
      var lp = loadLocalProfile();
      lp.designation = String(text || "").trim().slice(0, 60);
      saveLocalProfile(lp);
      emit("members");
      return Promise.resolve({ ok: true });
    }
    if (!isOwner()) return Promise.resolve({ ok: false, code: "owner-only", error: "পদবি শুধু মালিক বসাতে পারেন।" });
    return updateMember(uid, { designation: String(text || "").trim().slice(0, 60) });
  }
  /* v1.0.33 লগইন-লুপ ফিক্স: পাসওয়ার্ড বদল সফল হলেও সার্ভারে
   * mustChangePw চিহ্ন মোছা ব্যর্থ হতে পারে (যেমন photo-ছাড়া পুরনো
   * সদস্য ডকে নিয়মের ভুল)। তখন সাফল্য দাবি নয় — স্পষ্ট ভুল দেখানো
   * হয়, এই সেশনে আর গেট আটকায় না, আর পরের লগইনে চিহ্ন মোছা
   * নিজে আবার চেষ্টা হয় (pending চিহ্ন ফোনে থাকে)। */
  var PW_CHANGED_SESSION_UID = "";
  function pwFlagPendingKey(uid) { return "hisab-pwflag-pending-" + (uid || ""); }
  function pwFlagSuppressed() {
    if (!ME_UID) return false;
    if (PW_CHANGED_SESSION_UID === ME_UID) return true;
    try { return sget(pwFlagPendingKey(ME_UID)) === "1"; } catch (e) { return false; }
  }
  function mustChangePassword() {
    return !!(MULTI && ME && ME.mustChangePw && ME.role !== "owner" && !pwFlagSuppressed());
  }
  function clearMustChangePw() {
    if (!MULTI || !ME || !ME_UID || !fbFs) return Promise.resolve({ ok: false });
    var ref = fbFs.doc("shops/" + FBS.shop + "/members/" + ME_UID);
    var write = (ref && typeof ref.update === "function") ? ref.update({ mustChangePw: false })
      : ref.set(Object.assign({}, ME, { mustChangePw: false }));
    return Promise.resolve(write).then(function () {
      if (ME) ME.mustChangePw = false;
      try { sdel(pwFlagPendingKey(ME_UID)); } catch (e) {}
      cacheMe(); emit("members");
      return { ok: true };
    }).catch(function (e) { return { ok: false, error: fbErr(e) }; });
  }
  /* পরের লগইনে pending চিহ্ন মোছা আবার চেষ্টা (পাসওয়ার্ড আগেই বদলেছে) */
  function retryPendingPwFlag() {
    if (!MULTI || !ME || !ME_UID || !ME.mustChangePw) return;
    var pending = false;
    try { pending = sget(pwFlagPendingKey(ME_UID)) === "1"; } catch (e) {}
    if (!pending) return;
    PW_CHANGED_SESSION_UID = ME_UID;
    clearMustChangePw().catch(function () {});
  }
  function setMustChangePw(uid, on) {
    if (!isOwner()) return Promise.resolve({ ok: false, code: "owner-only", error: "শুধু মালিক এই নির্দেশ দিতে পারেন।" });
    return updateMember(uid, { mustChangePw: !!on });
  }
  function changeMyPassword(curPw, newPw) {
    if (!MULTI || !fbAuth || !fbAuth.currentUser) return Promise.resolve({ ok: false, error: "ক্লাউড লগইন ছাড়া পাসওয়ার্ড বদলানো যাবে না।" });
    newPw = String(newPw || "");
    if (newPw.length < 8) return Promise.resolve({ ok: false, error: "নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের দিন।" });
    var user = fbAuth.currentUser;
    var email = user.email || (ME && ME.email) || "";
    var cred;
    try { cred = root.firebase.auth.EmailAuthProvider.credential(email, String(curPw || "")); }
    catch (e) { return Promise.resolve({ ok: false, error: fbErr(e) }); }
    return user.reauthenticateWithCredential(cred)
      .then(function () { return user.updatePassword(newPw); })
      .then(function () {
        PW_CHANGED_SESSION_UID = ME_UID || (user && user.uid) || "";
        try { sset(pwFlagPendingKey(PW_CHANGED_SESSION_UID), "1"); } catch (e) {}
        return clearMustChangePw();
      })
      .then(function (r) {
        if (r && r.ok) return { ok: true };
        return { ok: false, code: "flag-clear-failed", passwordChanged: true,
          error: "পাসওয়ার্ড বদল হয়েছে, কিন্তু সার্ভারে \"বদল বাকি\" চিহ্ন মোছা যায়নি। মালিককে Firebase নিরাপত্তা নিয়ম Publish করতে বলুন (ব্যাকআপ ও ক্লাউড → নিরাপত্তা নিয়ম)। এই ফোনে আর আটকাবেন না — পরের লগইনে চিহ্ন মোছা নিজে আবার চেষ্টা হবে।" };
      })
      .catch(function (e) { return { ok: false, error: fbErr(e) }; });
  }
  function can(area, level) { return H.userCan(currentUser(), area, level); }
  function flag(f) { return H.userFlag(currentUser(), f); }
  function canBranch(branchId) {
    var u = currentUser();
    if (!u || u.role === "owner") return true;
    if (!u.branches || !u.branches.length) return true;
    return u.branches.indexOf(branchId || H.MAIN_BRANCH) >= 0;
  }
  function featureOn(key) {
    var f = (D.settings && D.settings.features) || {};
    if (key === "branches" || key === "transfers") return H.hasBranches(D) && f[key] !== false;
    return f[key] !== false;
  }
  function setFeature(key, on) {
    D.settings.features = D.settings.features || {};
    D.settings.features[key] = !!on;
    /* মালিক নিজে টগল বদলালে সেটাই চূড়ান্ত — v1.0.4-এর একবারের
     * সংশোধন যেন পরে আবার জোর করে বন্ধ না করে। */
    if (["khataEntry", "bizNotes", "groupTagada", "payQR"].indexOf(key) >= 0) D.settings.v104KhataOffApplied = true;
    return saveSettings();
  }
  function updateSettings(patch) {
    /* v1.0.27 (F-06): appLock patch সিঙ্ক-সেটিংসে যায় না — ফিঙ্গারপ্রিন্ট
     * পছন্দ ডিভাইস-স্থানীয় PIN ভান্ডারে যায়। */
    if (patch && patch.appLock !== undefined) {
      if (patch.appLock && patch.appLock.biometric !== undefined) setPinBiometric(!!patch.appLock.biometric);
      patch = Object.assign({}, patch); delete patch.appLock;
      if (!Object.keys(patch).length) { emit("settings"); return Promise.resolve(); }
    }
    /* v1.0.22: থিম ডিভাইস-স্থানীয় — patch-এ থিম থাকলে শুধু এই
     * ডিভাইসেই বসে, সিঙ্ক হওয়া settings-এ যায় না। */
    if (patch && patch.theme !== undefined) {
      setTheme(patch.theme);
      patch = Object.assign({}, patch); delete patch.theme;
      if (!Object.keys(patch).length) { emit("settings"); return Promise.resolve(); }
    }
    H.deepMergeDefaults(patch || {}, {});
    Object.keys(patch || {}).forEach(function (k) {
      var v = patch[k];
      if (v && typeof v === "object" && !Array.isArray(v) && D.settings[k] && typeof D.settings[k] === "object") Object.assign(D.settings[k], v);
      else D.settings[k] = v;
    });
    stampSettings(Object.keys(patch || {})); /* v1.0.22: শুধু বদলানো ঘরে ছাপ */
    return saveSettings();
  }
  /* v1.0.12: বর্তমান ব্যবহারকারীর অনুমোদিত শাখা (null = সব শাখা) */
  function allowedBranchIds() { return H.allowedBranches(D, currentUser()); }
  function activeBranch() {
    var id = sget("hisab-branch") || H.primaryBranchId(D);
    if (!H.branchesOf(D).some(function (b) { return b.id === id; })) id = H.primaryBranchId(D);
    /* সীমাবদ্ধ সদস্য: সংরক্ষিত শাখা অনুমোদিত না হলে প্রথম অনুমোদিত শাখা */
    var allowed = allowedBranchIds();
    if (allowed && allowed.indexOf(id) < 0) id = allowed[0];
    return id;
  }
  function setBranch(id) {
    var allowed = allowedBranchIds();
    if (allowed && allowed.indexOf(id) < 0) return;
    sset("hisab-branch", id || H.MAIN_BRANCH); emit("branch", { id: activeBranch() });
  }

  /* ======================================================================
   * উচ্চ-স্তরের অপারেশন (validate → engine → sync → history)
   * প্রতিটা {ok, errors, warnings, ...} ফেরত দেয়।
   * ==================================================================== */
  function fail(v) { return { ok: false, errors: v.errors, warnings: v.warnings }; }
  function validateOrFail(entry) {
    var v = H.validateEntry(D, entry, { user: currentUser() });
    return v.ok ? v : fail(v);
  }
  /* v1.0.16 (#1): অন্য শাখার রেকর্ডে কাজের বাধা (স্টোর স্তর) */
  function branchDeny(rec) {
    if (!rec) return null;
    if (canBranch(H.branchOf(rec))) return null;
    return { ok: false, errors: [{ code: "branch-denied", msg: "এই বিল অন্য শাখার (" + H.branchName(D, H.branchOf(rec)) + ") — এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] };
  }
  /* v1.0.17 (#1): বিল-ছাড়া রেকর্ডের (ঋণ/সম্পদ/ওয়েব অর্ডার) শাখা-বাধা */
  function branchDenyMsg(branchId, msg) {
    if (canBranch(branchId)) return null;
    return { ok: false, errors: [{ code: "branch-denied", msg: msg }], warnings: [] };
  }
  /* v1.0.16 (#6/#7/#11): নিশ্চিতকরণ-লাগা সতর্কতা থাকলে সেভ থামে —
   * UI নিশ্চিত করে আবার পাঠালে তবেই সেভ হয়। */
  var CONFIRM_FLAGS = { "discount-full": "confirmFullDiscount", "backdated-sale": "confirmBackdated", "duplicate-payroll": "confirmDuplicatePayroll" };
  function confirmNeeded(v, input) {
    var w = (v.warnings || []).find(function (x) { return x.needsConfirm && CONFIRM_FLAGS[x.confirmCode] && !(input && input[CONFIRM_FLAGS[x.confirmCode]]); });
    if (!w) return null;
    return { ok: false, needsConfirm: true, confirmCode: w.confirmCode, msg: w.msg, existing: w.existing || null, errors: [], warnings: v.warnings };
  }
  /* v1.0.7: একই মোবাইলে অন্য নামে পক্ষ তৈরি আটকানো — মোবাইল আগের পক্ষের সঙ্গে
   * মিললে (নাম আলাদা) হিসাব আগের পক্ষেই যোগ হয় (বকেয়া দুই লেজারে ভাগ হয় না);
   * ফলাফলে dup-mobile সতর্কতা যায় যাতে UI জানাতে পারে। আলাদা পক্ষই চাইলে
   * input.forceParty=true পাঠাতে হবে। */
  function dupMobileReuse(kind, who, ph, force) {
    if (force || !ph || !H.nm(who || "")) return null;
    var ex = H.partyByMobile(D, ph, kind);
    if (!ex || H.nk(ex.name) === H.nk(who)) return null;
    /* এই নামের পক্ষই যদি ওই মোবাইলে আগে থেকে থাকে (force করে তৈরি আলাদা পক্ষ),
     * তাহলে সেটাই উদ্দিষ্ট পক্ষ — অন্য পক্ষে সরানো হবে না */
    var target = H.normPhone(ph), nkWho = H.nk(who);
    var sameNameExists =
      (D.parties || []).some(function (p) { return H.nk(p.name) === nkWho && H.normPhone(p.ph) === target; }) ||
      (D[kind] || []).some(function (o) { return H.nk(o.who || "") === nkWho && H.normPhone(o.ph) === target; }) ||
      (D.khata || []).some(function (e) { return e.k === kind && H.nk(e.who || "") === nkWho && H.normPhone(e.ph) === target; });
    return sameNameExists ? null : ex;
  }
  function dupMobileWarning(kind, ex) {
    return { code: "dup-mobile", msg: "এই মোবাইল নম্বরে আগের " + (kind === "p" ? "সরবরাহকারী" : "ক্রেতা") + " «" + ex.name + "» আছেন — হিসাব সেই পক্ষেই যোগ হয়েছে।", existing: ex };
  }
  function withPartyWarning(warnings, warn) { return warn ? (warnings || []).concat([warn]) : (warnings || []); }
  function addPurchase(input) {
    if (!input.branchId) input = Object.assign({}, input, { branchId: activeBranch() });
    var dupEx = dupMobileReuse("p", input.who, input.ph, input.forceParty);
    if (dupEx) input = Object.assign({}, input, { who: dupEx.name });
    var v = validateOrFail(Object.assign({ kind: "p" }, input));
    if (!v.ok) return Promise.resolve(v);
    var cn = confirmNeeded(v, input); if (cn) return Promise.resolve(cn);
    var built = H.buildPurchase(D, input, { code: myCode(), byId: (currentUser() && currentUser().id) || "", by: currentUserName() });
    return syncRecords([{ k: "p", record: built.invoice }].concat(built.txs.map(function (t) { return { k: "t", record: t }; })))
      .then(function () { return logCreate("p", built.invoice); })
      .then(function () { return input.src === "scan" ? logHistory("বিল স্ক্যান থেকে ক্রয়", { k: "p", ref: built.invoice.no, branchId: histBranchId(built.invoice) }) : null; })
      .then(function () { emit("change", { op: "addPurchase" }); return storageFail() || { ok: true, warnings: withPartyWarning(v.warnings, dupEx ? dupMobileWarning("p", dupEx) : null), partyReused: dupEx || undefined, invoice: built.invoice, txs: built.txs }; });
  }
  /* v1.0.25: ইনভয়েজের শাখা বদলালে সংযুক্ত রেকর্ডও (পরিশোধ/প্রাপ্তি/
   * খরচের লেনদেন, রিটার্ন, ডেলিভারি প্রাপ্তি) একই শাখায় যায় —
   * নাহলে বকেয়া এক শাখায় আর ক্যাশ অন্য শাখায় আটকে থাকত। */
  function invoiceBranchMoveJobs(o, newBranch) {
    var jobs = [];
    (D.t || []).forEach(function (t) { if (t && t.ref === o.id && H.branchOf(t) !== newBranch) { t.branchId = newBranch; jobs.push(put("t", t)); } });
    (D.r || []).forEach(function (r) { if (r && r.ref === o.id && H.branchOf(r) !== newBranch) { r.branchId = newBranch; jobs.push(put("r", r)); } });
    (D.dsettle || []).forEach(function (x) { if (x && x.saleId === o.id && H.branchOf(x) !== newBranch) { x.branchId = newBranch; jobs.push(put("dsettle", x)); } });
    return jobs;
  }
  function editPurchase(id, input) {
    var o = (D.p || []).find(function (x) { return x.id === id; });
    if (!o) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "ইনভয়েজ পাওয়া যায়নি।" }], warnings: [] });
    var bd = branchDeny(o); if (bd) return Promise.resolve(bd);
    /* v1.0.25: এডিটে শাখা বদল — আগে input.branchId ফর্ম থেকে এলেও
     * বসানোই হতো না, সেভ সফল দেখিয়ে শাখা পুরনোটাই থেকে যেত। */
    var newBranchP = input.branchId || "";
    if (newBranchP && !canBranch(newBranchP)) return Promise.resolve(branchDenyMsg(newBranchP, "যে শাখায় নিতে চাইছেন (" + H.branchName(D, newBranchP) + ") সেখানে কাজের অনুমতি নেই।"));
    var v = validateOrFail(Object.assign({ kind: "p", editingId: id }, input));
    if (!v.ok) return Promise.resolve(v);
    var cn = confirmNeeded(v, input); if (cn) return Promise.resolve(cn);
    var before = H.clone(o);
    var items = H.cleanItems(input.items, D), costs = H.cleanCosts(input.costs);
    var dupExP = dupMobileReuse("p", input.who, input.ph, input.forceParty);
    o.d = input.d || o.d; o.who = dupExP ? dupExP.name : H.canon(input.who || "", H.partyNames(D.p)); o.ph = H.nm(input.ph || ""); o.ad = H.nm(input.ad || "");
    o.items = items; o.costs = costs;
    o.dc = H.round2(input.dc != null ? H.num(input.dc) : H.invoiceDiscount(input.dv, input.du === "%", H.tv(o))); /* v1.0.17 (#5) */
    if (input.dueDate !== undefined) o.dueDate = input.dueDate;
    /* v1.0.27 (Phase 2, G/I): ঘাটতির দাবি ও বিলের ছবি এডিটে থাকে/বদলায় */
    if (input.claimNote !== undefined) { if (H.nm(input.claimNote)) o.claimNote = H.nm(input.claimNote); else delete o.claimNote; }
    if (input.claimSettled !== undefined) { if (input.claimSettled) o.claimSettled = 1; else delete o.claimSettled; }
    if (input.billPhoto !== undefined) { if (input.billPhoto) o.billPhoto = input.billPhoto; else delete o.billPhoto; }
    var movedP = !!(newBranchP && H.branchOf(o) !== newBranchP);
    if (newBranchP) o.branchId = newBranchP;
    var jobsP = [put("p", o)];
    if (movedP) jobsP = jobsP.concat(invoiceBranchMoveJobs(o, newBranchP));
    return Promise.all(jobsP).then(function () { return logEdit("p", before, o); })
      .then(function () { emit("change", { op: "editPurchase" }); return { ok: true, warnings: withPartyWarning(v.warnings, dupExP ? dupMobileWarning("p", dupExP) : null), partyReused: dupExP || undefined, invoice: o }; });
  }
  /* v1.0.27 (Phase 2, E): বিল-স্ক্যানের শেখা মিল (alias) — zz_aliases_ ডক,
   * ঘরভিত্তিক মিলে নিরাপদ (put → _fs ছাপ)। একই সরবরাহকারী+নামে আগের
   * alias থাকলে সেটাই হালনাগাদ হয় (দ্বিতীয় রেকর্ড জমে না)। */
  function learnAliases(list) {
    var jobs = [];
    (list || []).forEach(function (a) {
      if (!a || !a.rawName || !a.productName) return;
      var ex = (D.aliases || []).find(function (x) { return x.supplierKey === a.supplierKey && x.rawName === a.rawName; });
      var rec = ex ? Object.assign({}, ex, { productId: a.productId || ex.productId || "", productName: a.productName, rawText: a.rawText || ex.rawText || "", by: currentUserName(), byId: (currentUser() && currentUser().id) || "", at: new Date().toISOString() })
        : { id: H.uid(), supplierKey: a.supplierKey, rawName: a.rawName, rawText: a.rawText || "", productId: a.productId || "", productName: a.productName, by: currentUserName(), byId: (currentUser() && currentUser().id) || "", at: new Date().toISOString() };
      jobs.push(put("aliases", rec));
    });
    return Promise.all(jobs).then(function () { return { ok: true, count: jobs.length }; });
  }
  /* v1.0.27 (Phase 2, G): ঘাটতির দাবি মেটানো/আবার বাকি করা (মালিকের হাতে) */
  function setClaimSettled(purchaseId, settled) {
    var o = (D.p || []).find(function (x) { return x.id === purchaseId; });
    if (!o) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "ইনভয়েজ পাওয়া যায়নি।" }], warnings: [] });
    var bd = branchDeny(o); if (bd) return Promise.resolve(bd);
    var before = H.clone(o);
    if (settled) o.claimSettled = 1; else delete o.claimSettled;
    return put("p", o).then(function () { return logEdit("p", before, o); })
      .then(function () { emit("change", { op: "setClaimSettled" }); return { ok: true, invoice: o }; });
  }
  /* v1.0.29 (খ৮): দাবি-নোট শুধু বদলানো — টাকার হিসাব ছোঁয়া হয় না।
   * খালি নোট দিলে claimNote মুছে যায়; ঘাটতি থাকলে পর্দায় হিসাব থেকে
   * তৈরি নোট আবার দেখাতে পারে (shortageClaimNote) — পর্দায় জানাতে হবে।
   * ক্লোনে put হয় বলে _fs ছাপ শুধু claimNote ঘরেই পড়ে। */
  function updateClaimNote(purchaseId, note) {
    var o = (D.p || []).find(function (x) { return x.id === purchaseId; });
    if (!o) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "ইনভয়েজ পাওয়া যায়নি।" }], warnings: [] });
    var bd = branchDeny(o); if (bd) return Promise.resolve(bd);
    if (!can("purchase", 2)) return Promise.resolve({ ok: false, errors: [{ code: "no-perm", msg: "ক্রয় বদলের অনুমতি নেই।" }], warnings: [] });
    var before = H.clone(o);
    var rec = Object.assign({}, o);
    var v = H.nm(note || "");
    if (v) rec.claimNote = v; else delete rec.claimNote;
    return put("p", rec).then(function () { return logEdit("p", before, rec); })
      .then(function () { emit("change", { op: "updateClaimNote" }); return { ok: true, invoice: rec }; });
  }
  /* v1.0.29 (গ৩): বিলের ছবি যোগ/বদল/মোছা — ক্রয় সেভের একই পথ
   * (রেকর্ডে data URL; লোকালে ph:bp_<id> রেফারেন্স + IndexedDB,
   * ক্লাউডে আসল ছবি)। dataUrlOrNull খালি/null হলে ছবি মোছে।
   * টাকার হিসাব বদলায় না; _fs ছাপ শুধু billPhoto ঘরে। */
  function setBillPhoto(purchaseId, dataUrlOrNull) {
    var o = (D.p || []).find(function (x) { return x.id === purchaseId; });
    if (!o) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "ইনভয়েজ পাওয়া যায়নি।" }], warnings: [] });
    var bd = branchDeny(o); if (bd) return Promise.resolve(bd);
    if (!can("purchase", 2)) return Promise.resolve({ ok: false, errors: [{ code: "no-perm", msg: "ক্রয় বদলের অনুমতি নেই।" }], warnings: [] });
    var apply = function (dataUrl) {
      var before = H.clone(o);
      var rec = Object.assign({}, o);
      if (dataUrl) rec.billPhoto = dataUrl; else delete rec.billPhoto;
      return put("p", rec).then(function () { return logEdit("p", before, rec); })
        .then(function () { emit("change", { op: "setBillPhoto" }); return storageFail() || { ok: true, invoice: rec }; });
    };
    if (!dataUrlOrNull) return apply("");
    if (!safePhotoVal(dataUrlOrNull)) return Promise.resolve({ ok: false, errors: [{ code: "image-unreadable", msg: "ছবি পড়া যায়নি — অন্য ছবি বাছুন।" }], warnings: [] });
    if (photoTooBig(dataUrlOrNull)) {
      return maybeDownscale(dataUrlOrNull).then(function (r) {
        if (!r.ok) return { ok: false, errors: [{ code: "image-unreadable", msg: r.error }], warnings: [] };
        return apply(r.dataUrl);
      });
    }
    return apply(dataUrlOrNull);
  }
  /* v1.0.29 (খ৯): পণ্যের ছবি মোছা (ফর্মে মোছার বাটন ছিল না)।
   * ছবি না থাকলে changed:false সহ ok। _fs ছাপ শুধু image ঘরে। */
  function deleteProductPhoto(productId) {
    var p = (D.k || []).find(function (x) { return x.id === productId; });
    if (!p) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "পণ্য পাওয়া যায়নি।" }], warnings: [] });
    if (!can("stock", 2)) return Promise.resolve({ ok: false, errors: [{ code: "no-perm", msg: "পণ্য বদলের অনুমতি নেই।" }], warnings: [] });
    if (!p.image) return Promise.resolve({ ok: true, product: p, changed: false });
    var rec = Object.assign({}, p, { image: "" });
    return put("k", rec)
      .then(function () { return logRaw("পণ্য", p.n, "এডিট", [["ছবি", "আছে", "মুছে ফেলা হয়েছে"]]); })
      .then(function () { emit("change", { op: "deleteProductPhoto" }); return storageFail() || { ok: true, product: rec, changed: true }; });
  }

  /* ===== v1.0.29 (গ১): ক্যাটাগরি/ব্র্যান্ড মাস্টার তালিকা (স্টোর স্তর) =====
   * kind: "categories" | "brands"। পণ্যের category/brand নাম-স্ট্রিংই
   * থাকে; রেজিস্ট্রি রেকর্ড {id, name} zz_ ডকে সিঙ্ক হয়। স্টক-লেখার
   * অধিকার থাকলেই যোগ/নাম-বদল; মোছায় মালিক বা del অধিকার (সার্ভারের
   * delete নিয়মও canDel চায় — নাহলে লেখা unsent-এ আটকে থাকত)। */
  function masterPermFail() {
    return { ok: false, errors: [{ code: "no-perm", msg: "ক্যাটাগরি/ব্র্যান্ড বদলের অনুমতি নেই (স্টক লেখার অধিকার লাগবে)।" }], warnings: [] };
  }
  function addMaster(kind, name) {
    var info = H.MASTER_KINDS[kind];
    if (!info) return Promise.resolve({ ok: false, errors: [{ code: "bad-kind", msg: "অজানা তালিকা।" }], warnings: [] });
    if (!can("stock", 2)) return Promise.resolve(masterPermFail());
    var v = H.nm(name || "");
    if (!v) return Promise.resolve({ ok: false, errors: [{ code: "no-name", msg: info.label + "র নাম দিন।" }], warnings: [] });
    var canon = H.masterList(D, kind).find(function (x) { return H.nk(x) === H.nk(v); });
    if (canon) {
      var ex = (D[kind] || []).find(function (r) { return H.nk(r.name || "") === H.nk(canon); });
      if (ex) return Promise.resolve({ ok: true, created: false, record: ex, name: canon });
      /* নাম পণ্যে আছে কিন্তু রেজিস্ট্রিতে নেই — রেকর্ড তৈরি হয় */
      v = canon;
    }
    var rec = { id: H.masterIdFor(D, kind, v), name: v };
    return put(kind, rec)
      .then(function () { return logRaw(info.label, v, "তৈরি", [["নাম", "", v]]); })
      .then(function () { emit("change", { op: "addMaster" }); return { ok: true, created: true, record: rec, name: v }; });
  }
  /* নাম বদল: সব আক্রান্ত পণ্যে নতুন নাম (প্রতিটা ক্লোনে put — _fs ছাপ
   * শুধু category/brand ঘরে, অন্য ডিভাইসের দাম-বদল হারায় না),
   * রেজিস্ট্রি হালনাগাদ/মোছা/তৈরি, ইতিহাসে এক লাইন। অন্য বিদ্যমান
   * নামে বদল = merge (planRenameMaster দেখুন)। */
  function renameMaster(kind, oldName, newName) {
    var plan = H.planRenameMaster(D, kind, oldName, newName);
    if (!plan.ok) return Promise.resolve({ ok: false, errors: [{ code: "rename", msg: plan.error }], warnings: [] });
    if (!can("stock", 2)) return Promise.resolve(masterPermFail());
    var jobs = [];
    plan.affected.forEach(function (a) {
      var p = (D.k || []).find(function (x) { return x.id === a.id; });
      if (!p) return;
      var rec = Object.assign({}, p);
      rec[plan.field] = plan.newName;
      jobs.push(put("k", rec));
    });
    plan.registryUpdate.forEach(function (id) {
      var r = (D[kind] || []).find(function (x) { return x.id === id; });
      if (r) jobs.push(put(kind, Object.assign({}, r, { name: plan.newName })));
    });
    plan.registryRemove.forEach(function (id) {
      H.deleteRecord(D, kind, id);
      jobs.push(cdel(kind, id));
    });
    if (plan.registryCreate) {
      jobs.push(put(kind, { id: H.masterIdFor(D, kind, plan.newName), name: plan.newName }));
    }
    lsave();
    return Promise.all(jobs)
      .then(function () {
        return logRaw(plan.label, plan.oldName, "নাম বদল", [
          ["নাম", plan.oldName, plan.newName],
          ["পণ্য", "", plan.affectedCount + "টি পণ্যে বদলেছে" + (plan.merge ? " (মিলিয়ে দেওয়া হয়েছে)" : "")]
        ]);
      })
      .then(function () {
        emit("change", { op: "renameMaster" });
        return storageFail() || { ok: true, kind: kind, oldName: plan.oldName, newName: plan.newName, merge: plan.merge, affectedCount: plan.affectedCount, affected: plan.affected };
      });
  }
  function deleteMaster(kind, name) {
    var plan = H.planDeleteMaster(D, kind, name);
    if (!plan.ok) {
      return Promise.resolve({
        ok: false, blocked: !!plan.blocked, count: plan.count || 0, products: plan.products || [],
        errors: [{ code: plan.blocked ? "in-use" : "not-found", msg: plan.error }], warnings: []
      });
    }
    if (!isOwner() && !flag("del")) {
      return Promise.resolve({ ok: false, errors: [{ code: "no-perm", msg: plan.label + " মোছার অনুমতি নেই।" }], warnings: [] });
    }
    var jobs = plan.registryRemove.map(function (id) {
      H.deleteRecord(D, kind, id);
      return cdel(kind, id);
    });
    lsave();
    return Promise.all(jobs)
      .then(function () { return logRaw(plan.label, plan.name, "মোছা", [["নাম", plan.name, "মুছে ফেলা হয়েছে"]]); })
      .then(function () { emit("change", { op: "deleteMaster" }); return { ok: true, kind: kind, name: plan.name }; });
  }
  /* মাইগ্রেশন: পণ্যের category/brand মান থেকে অনুপস্থিত রেজিস্ট্রি
   * রেকর্ড তৈরি (নির্ণেয় id — একাধিক ডিভাইসে হলেও ডুপ্লিকেট নয়)।
   * শুধু মালিকের ডিভাইসে চলে: নিয়ম Publish-এর আগে কর্মীর রেজিস্ট্রি-
   * লেখা সার্ভারে আটকে unsent সারি জমাত; কর্মীর পর্দায় তালিকা পণ্য
   * থেকেই ডিরাইভ হয় (H.masterList), তাই কিছু হারায় না। */
  var masterMigRunning = false;
  /* v1.0.33: পণ্যের নিজস্ব কোড (CH0001…) নিশ্চিত করা — বুটে, সিঙ্ক
   * মেলার পর, ব্যাকআপ/স্ন্যাপশট ফেরতের পর। বদলানো রেকর্ড এক ব্যাচে
   * সিঙ্ক হয়; ডুপ্লিকেট মেটানো হলে ইতিহাসে স্পষ্ট লেখা থাকে (নীরব
   * renumber নয়)। idempotent — বদল না থাকলে কিছুই হয় না। */
  var codeEnsureRunning = false;
  function ensureProductCodesStore(reason) {
    if (codeEnsureRunning || VERSION_BLOCKED) return Promise.resolve({ ok: true, skipped: true, changed: [], conflicts: [] });
    if (!D || !Array.isArray(D.k) || !D.k.length) {
      /* পণ্য না থাকলেও counter ঠিক রাখা (মোছা কোডের পরের নম্বর) */
      if (D && D.k) H.ensureProductCodes(D);
      return Promise.resolve({ ok: true, skipped: false, changed: [], conflicts: [] });
    }
    var beforeNext = Math.floor(H.num(D.settings && D.settings.productCodeNext)) || 0;
    var res = H.ensureProductCodes(D);
    var afterNext = Math.floor(H.num(D.settings && D.settings.productCodeNext)) || 0;
    if (!res.changed.length && beforeNext === afterNext) {
      return Promise.resolve({ ok: true, skipped: false, changed: [], conflicts: [] });
    }
    codeEnsureRunning = true;
    var canSync = !MULTI || can("stock", 2);
    var jobs = [];
    if (canSync && res.changed.length) {
      var recs = res.changed.map(function (c) {
        var rec = (D.k || []).find(function (x) { return x.id === c.id; });
        return rec ? { k: "k", record: rec } : null;
      }).filter(Boolean);
      if (recs.length) jobs.push(syncRecords(recs));
    }
    if (beforeNext !== afterNext) jobs.push(saveSettings());
    lsave();
    return Promise.all(jobs).then(function () {
      codeEnsureRunning = false;
      var ch = [];
      res.conflicts.slice(0, 10).forEach(function (c) {
        ch.push(["কোড সংঘর্ষ: «" + c.n + "» (" + c.from + " আগেই «" + (c.keptBy || "") + "» পণ্যে ছিল)", c.from, c.to]);
      });
      var assigned = res.changed.filter(function (c) { return c.reason === "assigned" || c.reason === "invalid"; });
      if (assigned.length) {
        ch.push(["নতুন কোড বসেছে", "", assigned.length + "টি পণ্যে (" + assigned[0].to + (assigned.length > 1 ? " – " + assigned[assigned.length - 1].to : "") + ")"]);
      }
      var hist = ch.length
        ? logHistory(res.conflicts.length ? "পণ্য কোড সংঘর্ষ মেটানো" : "পণ্য কোড বসানো", { k: "k", ent: "পণ্য", ref: res.conflicts.length ? res.conflicts[0].n : "", ch: ch })
        : Promise.resolve(null);
      return hist.then(function () {
        emit("change", { op: "ensureProductCodes", reason: reason || "", conflicts: res.conflicts });
        return { ok: true, skipped: false, changed: res.changed, conflicts: res.conflicts };
      });
    }).catch(function (err) {
      codeEnsureRunning = false;
      return { ok: false, changed: res.changed, conflicts: res.conflicts, error: String(err && err.message || err) };
    });
  }
  function migrateMasterLists() {
    if (masterMigRunning || VERSION_BLOCKED) return Promise.resolve({ ok: true, skipped: true, count: 0 });
    if (MULTI && !isOwner()) return Promise.resolve({ ok: true, skipped: true, count: 0 });
    var missing = H.ensureMasterLists(D);
    if (!missing.length) return Promise.resolve({ ok: true, skipped: false, count: 0 });
    masterMigRunning = true;
    return Promise.all(missing.map(function (m) { return put(m.kind, m.record); }))
      .then(function () {
        masterMigRunning = false;
        emit("change", { op: "migrateMasterLists" });
        return { ok: true, skipped: false, count: missing.length };
      })
      .catch(function (err) {
        masterMigRunning = false;
        return { ok: false, count: 0, error: String(err && err.message || err) };
      });
  }
  function addSale(input) {
    if (!input.branchId) input = Object.assign({}, input, { branchId: activeBranch() });
    var dupEx = dupMobileReuse("s", input.who, input.ph, input.forceParty);
    if (dupEx) input = Object.assign({}, input, { who: dupEx.name });
    var v = validateOrFail(Object.assign({ kind: "s" }, input));
    if (!v.ok) return Promise.resolve(v);
    var cn = confirmNeeded(v, input); if (cn) return Promise.resolve(cn);
    var built = H.buildSale(D, input, { code: myCode(), byId: (currentUser() && currentUser().id) || "", by: currentUserName() }); /* buildSale লাইনে ব্যাচ-বরাদ্দ (ba) বসায় */
    return syncRecords([{ k: "s", record: built.invoice }].concat(built.txs.map(function (t) { return { k: "t", record: t }; })))
      .then(function () { return logCreate("s", built.invoice); })
      .then(function () { emit("change", { op: "addSale" }); return storageFail() || { ok: true, warnings: withPartyWarning(v.warnings, dupEx ? dupMobileWarning("s", dupEx) : null), partyReused: dupEx || undefined, invoice: built.invoice, txs: built.txs }; });
  }
  function editSale(id, input) {
    var o = (D.s || []).find(function (x) { return x.id === id; });
    if (!o) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "ইনভয়েজ পাওয়া যায়নি।" }], warnings: [] });
    var bd = branchDeny(o); if (bd) return Promise.resolve(bd);
    /* v1.0.25: এডিটে শাখা বদল (ক্রয়ের মতোই — আগে বসানো হতো না) */
    var newBranchS = input.branchId || "";
    if (newBranchS && !canBranch(newBranchS)) return Promise.resolve(branchDenyMsg(newBranchS, "যে শাখায় নিতে চাইছেন (" + H.branchName(D, newBranchS) + ") সেখানে কাজের অনুমতি নেই।"));
    var v = validateOrFail(Object.assign({ kind: "s", editingId: id }, input));
    if (!v.ok) return Promise.resolve(v);
    var cn = confirmNeeded(v, input); if (cn) return Promise.resolve(cn);
    var before = H.clone(o);
    var items = H.cleanItems(input.items, D), costs = H.cleanCosts(input.costs);
    var dupExS = dupMobileReuse("s", input.who, input.ph, input.forceParty);
    o.d = input.d || o.d; o.who = dupExS ? dupExS.name : H.canon(input.who || "", H.partyNames(D.s)); o.ph = H.nm(input.ph || ""); o.ad = H.nm(input.ad || "");
    o.items = items; o.costs = costs;
    o.dc = H.round2(input.dc != null ? H.num(input.dc) : H.invoiceDiscount(input.dv, input.du === "%", H.tv(o))); /* v1.0.17 (#5) */
    if (input.dlv !== undefined) { if (H.num(input.dlv) > 0) o.dlv = H.round2(H.num(input.dlv)); else delete o.dlv; }
    if (input.dueDate !== undefined) o.dueDate = input.dueDate;
    var movedS = !!(newBranchS && H.branchOf(o) !== newBranchS);
    if (newBranchS) o.branchId = newBranchS; /* খরচ-লেনদেন পুনঃতৈরির আগেই — নতুন শাখাতেই তৈরি হবে */
    /* v1.0.10: ডেলিভারির ধরন (বাধ্যতামূলক — validateEntry যাচাই করেছে) */
    H.applyDeliveryToSale(D, o, input);
    H.attachSaleAllocations(D, o); /* v1.0.7: এডিটের পর ব্যাচ-বরাদ্দ নতুন অবস্থান অনুযায়ী */
    var costRes = H.rebuildSaleCostTx(D, o, input.scm);
    var jobs = [put("s", o)];
    if (movedS) jobs = jobs.concat(invoiceBranchMoveJobs(o, newBranchS));
    costRes.removed.forEach(function (t) { jobs.push(cdel("t", t.id)); });
    if (costRes.tx) jobs.push(cput("t", costRes.tx));
    return Promise.all(jobs).then(function () { return logEdit("s", before, o); })
      .then(function () { emit("change", { op: "editSale" }); return { ok: true, warnings: withPartyWarning(v.warnings, dupExS ? dupMobileWarning("s", dupExS) : null), partyReused: dupExS || undefined, invoice: o }; });
  }
  function addReturn(k, invoiceId, input) {
    var inv = (k === "s" ? D.s : D.p).find(function (x) { return x.id === invoiceId; });
    if (!inv) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "ইনভয়েজ পাওয়া যায়নি।" }], warnings: [] });
    var bd = branchDeny(inv); if (bd) return Promise.resolve(bd);
    var v = validateOrFail({ kind: "r", refKind: k, ref: invoiceId, invoice: inv, d: input.d, items: input.items });
    if (!v.ok) return Promise.resolve(v);
    var built = H.buildReturn(D, k, inv, input, { code: myCode() });
    if (!built.ok) return Promise.resolve({ ok: false, errors: [{ code: "return", msg: built.error }], warnings: [] });
    D.r.push(built.ret);
    var jobs = [put("r", built.ret)];
    if (built.tx) jobs.push(put("t", built.tx));
    return Promise.all(jobs).then(function () { return logCreate("r", built.ret); })
      .then(function () { emit("change", { op: "addReturn" }); return { ok: true, warnings: v.warnings, ret: built.ret, tx: built.tx, V: built.V, credit: built.credit, need: built.need }; });
  }
  function editReturn(id, input) {
    var r = (D.r || []).find(function (x) { return x.id === id; });
    if (!r) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "রিটার্ন পাওয়া যায়নি।" }], warnings: [] });
    var inv = (r.k === "s" ? D.s : D.p).find(function (x) { return x.id === r.ref; });
    if (!inv) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "মূল ইনভয়েজ পাওয়া যায়নি।" }], warnings: [] });
    var bd = branchDeny(inv); if (bd) return Promise.resolve(bd);
    var v = validateOrFail({ kind: "r", refKind: r.k, ref: r.ref, invoice: inv, d: input.d || r.d, items: input.items, editingId: id });
    if (!v.ok) return Promise.resolve(v);
    var built = H.buildReturn(D, r.k, inv, Object.assign({}, input, { editingReturn: r }), { code: myCode() });
    if (!built.ok) return Promise.resolve({ ok: false, errors: [{ code: "return", msg: built.error }], warnings: [] });
    return put("r", r).then(function () { return logEdit("r", built.before, r); })
      .then(function () { emit("change", { op: "editReturn" }); return { ok: true, warnings: v.warnings, ret: r, V: built.V }; });
  }
  function addPayment(k, invoiceId, input) {
    var inv = (k === "s" ? D.s : D.p).find(function (x) { return x.id === invoiceId; });
    if (!inv) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "ইনভয়েজ পাওয়া যায়নি।" }], warnings: [] });
    var bd = branchDeny(inv); if (bd) return Promise.resolve(bd);
    if (input.d && H.isMonthLocked(D, input.d)) return Promise.resolve({ ok: false, errors: [{ code: "month-locked", msg: H.monthOf(input.d) + " মাস লক করা আছে।" }], warnings: [] });
    var built = H.buildPayment(D, k, inv, input);
    /* v1.0.16 (#5): বকেয়ার বেশি টাকা — নিশ্চিতকরণ ছাড়া সেভ নয় */
    if (built.overpay && !input.confirmOverpay) {
      return Promise.resolve({
        ok: false, needsConfirm: true, confirmCode: "overpay", errors: [], warnings: [],
        due: Math.abs(built.due), entered: built.entered, excess: built.excess,
        msg: "বকেয়া " + H.fmtMoney(Math.abs(built.due), D.settings) + ", কিন্তু লিখেছেন " + H.fmtMoney(built.entered, D.settings) + " — অতিরিক্ত " + H.fmtMoney(built.excess, D.settings) + "।"
      });
    }
    if (!built.tx) return Promise.resolve({ ok: false, errors: [{ code: "bad-amount", msg: "টাকার অঙ্ক দিন।" }], warnings: [] });
    var jobs = [put("t", built.tx)];
    var advanceEntry = null;
    /* v1.0.16 (#5): অতিরিক্ত অগ্রিম হিসেবে রাখা — খাতা এন্ট্রিতে পক্ষের
     * হিসাবে অগ্রিম থাকে, নগদও মেলে (ক্রেতা: পেলাম, সরবরাহকারী: দিলাম)। */
    if (built.overpay && input.keepAdvance && built.excess > 0) {
      var adv = H.buildKhataEntry(D, {
        k: k, who: inv.who || "", ph: inv.ph || "", dir: k === "s" ? "receive" : "give",
        a: built.excess, d: input.d || H.todayStr(), m: input.medium || "নগদ",
        n: "অগ্রিম — বিল " + (inv.no || "") + " এর অতিরিক্ত", branchId: H.branchOf(inv)
      });
      advanceEntry = adv.entry;
      jobs.push(put("khata", adv.entry));
      if (adv.tx) jobs.push(put("t", adv.tx));
    }
    return Promise.all(jobs).then(function () { return logCreate("t", built.tx); })
      .then(function () {
        emit("change", { op: "addPayment" });
        return storageFail() || { ok: true, warnings: [], tx: built.tx, due: H.dueOfInvoice(D, k, inv), excess: built.excess || 0, advance: advanceEntry ? built.excess : 0, advanceEntry: advanceEntry || undefined };
      });
  }
  function addExpense(input) {
    /* v1.0.16 (#1): সাধারণ খরচ ("") বা অন্য শাখার খরচ সীমাবদ্ধ সদস্য দিতে পারবেন না।
     * v1.0.17 (#3): সাধারণ খরচ শুধু মালিক/সব-শাখা সদস্যের (প্রধান-শাখার
     * সীমাবদ্ধ সদস্যও নয় — canBranch("") প্রধান শাখা ধরে নিত)। */
    if (input.branchId === undefined) input.branchId = activeBranch();
    if (input.branchId === "" && allowedBranchIds() !== null) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "সাধারণ খরচ শুধু মালিক/সব-শাখা সদস্য দিতে পারবেন।" }], warnings: [] });
    if (!canBranch(input.branchId)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    var v = validateOrFail(Object.assign({ kind: "e" }, input));
    if (!v.ok) return Promise.resolve(v);
    var built = H.buildExpense(D, input);
    return syncRecords([{ k: "e", record: built.expense }].concat(built.tx ? [{ k: "t", record: built.tx }] : []))
      .then(function () { return logCreate("e", built.expense); })
      .then(function () { emit("change", { op: "addExpense" }); return { ok: true, warnings: v.warnings, expense: built.expense, tx: built.tx }; });
  }
  function editExpenseOp(id, input) {
    var e = (D.e || []).find(function (x) { return x.id === id; });
    if (!e) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "খরচ পাওয়া যায়নি।" }], warnings: [] });
    /* v1.0.17 (#3): সাধারণ খরচ এডিটও শুধু মালিক/সব-শাখা সদস্যের */
    if ((e.branchId === "" || input.branchId === "") && allowedBranchIds() !== null) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "সাধারণ খরচ শুধু মালিক/সব-শাখা সদস্য বদলাতে পারবেন।" }], warnings: [] });
    if (!canBranch(e.branchId) || (input.branchId !== undefined && !canBranch(input.branchId))) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই খরচ অন্য শাখার — এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    var v = validateOrFail(Object.assign({ kind: "e", editingId: id }, input));
    if (!v.ok) return Promise.resolve(v);
    var res = H.editExpense(D, e, input);
    if (!res.ok) return Promise.resolve({ ok: false, errors: [{ code: "edit", msg: res.error }], warnings: [] });
    var jobs = [put("e", e)]; if (res.tx) jobs.push(cput("t", res.tx));
    return Promise.all(jobs).then(function () { return logEdit("e", res.before, e); })
      .then(function () { emit("change", { op: "editExpense" }); return { ok: true, warnings: v.warnings, expense: e }; });
  }
  function editTxOp(id, input) {
    var t = (D.t || []).find(function (x) { return x.id === id; });
    if (!t) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "লেনদেন পাওয়া যায়নি।" }], warnings: [] });
    if (!canBranch(t.branchId)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই লেনদেন অন্য শাখার — এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    /* v1.0.26: শাখা বদলালে গন্তব্য শাখায়ও অনুমতি লাগবে */
    if (input.branchId !== undefined && !canBranch(input.branchId)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    if (!H.txEditable(t)) return Promise.resolve({ ok: false, errors: [{ code: "not-editable", msg: "মূল এন্ট্রি থেকে বদলান।" }], warnings: [] });
    if ((input.d && H.isMonthLocked(D, input.d)) || H.isMonthLocked(D, t.d)) return Promise.resolve({ ok: false, errors: [{ code: "month-locked", msg: "লক করা মাসের লেনদেন বদলানো যাবে না।" }], warnings: [] });
    var res = H.editTx(D, t, input);
    if (!res.ok) return Promise.resolve({ ok: false, errors: [{ code: "edit", msg: res.error }], warnings: [] });
    var jobs = [put("t", t)];
    /* v1.0.26: ট্রান্সফারের জোড়া লেনদেন — শাখা বদলালে দুটোই একসঙ্গে সরে,
     * নাহলে এক শাখা থেকে টাকা বেরিয়ে অন্য শাখায় ঢুকত (মাধ্যম-ট্রান্সফার
     * একই শাখার ভিতরেই হয়)। জোড়া: একই তারিখ/অঙ্ক/আগের শাখা, উল্টো
     * দিক, মাধ্যম বদলানো, বিবরণে "ট্রান্সফার"। */
    if (input.branchId !== undefined && res.before.branchId !== t.branchId && /^ট্রান্সফার/.test(String(t.n || ""))) {
      var pair = (D.t || []).find(function (x) {
        return x.id !== t.id && x.rk === "o" && !x.ref && x.k !== t.k && x.d === res.before.d &&
          Math.abs(H.num(x.a) - H.num(res.before.a)) < 0.005 && x.branchId === res.before.branchId &&
          /^ট্রান্সফার/.test(String(x.n || ""));
      });
      if (pair) { pair.branchId = t.branchId; jobs.push(put("t", pair)); }
    }
    return Promise.all(jobs).then(function () { return logEdit("t", res.before, t); })
      .then(function () { emit("change", { op: "editTx" }); return { ok: true, warnings: [], tx: t }; });
  }
  function addManualTx(input) {
    if (input.branchId === undefined) input.branchId = activeBranch();
    if (!canBranch(input.branchId)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    var built = H.buildManualTx(D, input);
    if (built.error) return Promise.resolve({ ok: false, errors: [{ code: "tx", msg: built.error }], warnings: [] });
    if (input.d && H.isMonthLocked(D, input.d)) return Promise.resolve({ ok: false, errors: [{ code: "month-locked", msg: H.monthOf(input.d) + " মাস লক করা আছে।" }], warnings: [] });
    return syncRecords(built.txs.map(function (t) { return { k: "t", record: t }; }))
      .then(function () { emit("change", { op: "addManualTx" }); return { ok: true, warnings: built.warning ? [{ code: "low-balance", msg: built.warning }] : [], txs: built.txs }; });
  }
  function addAdjustment(input) {
    if (input.branchId === undefined) input.branchId = activeBranch();
    if (!canBranch(input.branchId)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    var v = validateOrFail(Object.assign({ kind: "a" }, input));
    if (!v.ok) return Promise.resolve(v);
    var a = H.buildAdjustment(D, input);
    return put("a", a).then(function () { return logCreate("a", a); })
      .then(function () { emit("change", { op: "addAdjustment" }); return { ok: true, warnings: v.warnings, adjustment: a }; });
  }
  /* v1.0.26: স্টক সমন্বয় এডিট — শাখা বদলসহ। আগে UI সরাসরি put করত আর
   * গার্ড-ডাক ভুল আর্গুমেন্টে যেত (এডিট কার্যত আটকে থাকত)। গার্ড এখন
   * গন্তব্য শাখার স্টকে মেলে; দুই শাখাতেই অনুমতি লাগবে। */
  function editAdjustment(id, input) {
    input = input || {};
    var a = (D.a || []).find(function (x) { return x.id === id; });
    if (!a) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "সমন্বয় পাওয়া যায়নি।" }], warnings: [] });
    if (!canBranch(H.branchOf(a))) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই সমন্বয় অন্য শাখার — এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    var newBranch = input.branchId !== undefined ? input.branchId : H.branchOf(a);
    if (!canBranch(newBranch)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    var newD = input.d || a.d;
    if (H.isMonthLocked(D, newD) || H.isMonthLocked(D, a.d)) return Promise.resolve({ ok: false, errors: [{ code: "month-locked", msg: "লক করা মাসের সমন্বয় বদলানো যাবে না।" }], warnings: [] });
    var newI = H.canon(input.i !== undefined ? input.i : a.i, H.prodNames(D));
    var newQ = input.q !== undefined ? H.num(input.q) : H.num(a.q);
    if (!(newQ > 0)) return Promise.resolve({ ok: false, errors: [{ code: "bad-qty", msg: "পরিমাণ দিন।" }], warnings: [] });
    var g = H.adjustmentGuard(D, newI, newQ, a, newBranch);
    if (g) return Promise.resolve({ ok: false, errors: [{ code: "stock", msg: g }], warnings: [] });
    var before = H.clone(a);
    a.d = newD; a.i = newI; a.q = newQ; a.n = H.nm(input.n !== undefined ? input.n : (a.n || "")); a.branchId = newBranch;
    return put("a", a).then(function () { return logEdit("a", before, a); })
      .then(function () { emit("change", { op: "editAdjustment" }); return { ok: true, warnings: [], adjustment: a }; });
  }
  /* v1.0.9: ব্যবহৃত ক্রমিকের পরেরটা সেটিংসে সংরক্ষণ — সর্বোচ্চ পণ্য
   * মুছে ফেললেও ক্রমিক পুনরায় ব্যবহৃত হবে না। */
  function noteBarcodeSerialUsed(code) {
    var s = H.barcodeSerial ? H.barcodeSerial(code || "") : null;
    if (!s) return Promise.resolve();
    var next = (+s) + 1;
    if ((Math.floor(H.num(D.settings.barcodeSerialNext)) || 0) >= next) return Promise.resolve();
    D.settings.barcodeSerialNext = next;
    return saveSettings();
  }
  function noteMaxBarcodeSerial(codes) {
    var best = "";
    (codes || []).forEach(function (c) {
      var s = H.barcodeSerial ? H.barcodeSerial(c || "") : null;
      if (s && (!best || +s > +(H.barcodeSerial(best) || 0))) best = c;
    });
    return best ? noteBarcodeSerialUsed(best) : Promise.resolve();
  }
  function saveProduct(input) {
    var n = H.nm(input.n || "");
    if (!n) return Promise.resolve({ ok: false, errors: [{ code: "no-name", msg: "পণ্যের নাম দিন।" }], warnings: [] });
    /* v1.0.16 (#2): বড় ছবি সেভের আগেই ছোট হয়; পড়া না গেলে স্পষ্ট বার্তা */
    if (photoTooBig(input.image)) {
      return maybeDownscale(input.image).then(function (r) {
        if (!r.ok) return { ok: false, errors: [{ code: "image-unreadable", msg: r.error }], warnings: [] };
        return saveProductInner(Object.assign({}, input, { image: r.dataUrl }));
      });
    }
    return saveProductInner(input);
  }
  function saveProductInner(input) {
    var n = H.nm(input.n || "");
    var dup = (D.k || []).find(function (x) { return H.nk(x.n) === H.nk(n) && x.id !== input.id; });
    if (dup && !input.id) return Promise.resolve({ ok: false, errors: [{ code: "duplicate", msg: "এই পণ্য আগে থেকেই আছে: " + dup.n }], warnings: [] });
    var fields = {
      unit: H.nm(input.unit || ""), sp: H.num(input.sp), min: H.num(input.min),
      /* v1.0.27: ক্যাটাগরি/ব্র্যান্ড/ক্রয়মূল্য-রেফারেন্স (cp শুধু তথ্য —
       * গড় দাম ক্রয় বিল থেকেই আসে, cp দিয়ে হিসাব বদলায় না) */
      category: H.nm(input.category || ""), brand: H.nm(input.brand || ""), cp: H.num(input.cp),
      /* v1.0.13: শাখাভিত্তিক বিক্রয়মূল্য (খালি = সাধারণ দাম) */
      branchPrices: (function () { var o = {}; var bp = input.branchPrices || {}; Object.keys(bp).forEach(function (k) { var v = H.num(bp[k]); if (v > 0) o[k] = v; }); return o; })(),
      barcode: H.nm(input.barcode || ""), image: input.image || "", expiryDate: input.expiryDate || "",
      batch: H.nm(input.batch || ""), batches: input.batches || [], altUnit: H.nm(input.altUnit || ""), conversion: H.num(input.conversion),
      batchSplits: Array.isArray(input.batchSplits) ? input.batchSplits : null
    };
    /* v1.0.9: বারকোড খালি থাকলে পরের ক্রমিকের 894 বারকোড নিজে বসে
     * (নতুন পণ্য ও এডিট দুটোতেই; প্যাকেটের কোড থাকলে ছোঁয়া হয় না)।
     * v1.0.10: ভুল চেক অঙ্কের অটো কোড সেভের সময়ই মেরামত হয়। */
    var autoBarcode = "";
    var repairedBc = H.repairAutoBarcode ? H.repairAutoBarcode(fields.barcode) : null;
    if (repairedBc) fields.barcode = repairedBc;
    if (!H.normBarcode(fields.barcode)) {
      autoBarcode = H.genBarcode(D);
      if (autoBarcode) fields.barcode = autoBarcode;
    }
    /* v1.0.16 (#10): একই বারকোড দুই পণ্যে নয় */
    var bcOwner = H.barcodeOwner ? H.barcodeOwner(D, fields.barcode, input.id || "") : null;
    if (bcOwner) {
      return Promise.resolve({ ok: false, errors: [{ code: "duplicate-barcode", msg: "বারকোড " + fields.barcode + " আগেই «" + bcOwner.n + "» পণ্যে আছে — অন্য বারকোড দিন বা স্ক্যান করে ঠিক করুন।" }], warnings: [] });
    }
    if (input.archived !== undefined) fields.archived = !!input.archived;
    if (input.id) {
      var q = (D.k || []).find(function (x) { return x.id === input.id; });
      if (!q) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "পণ্য পাওয়া যায়নি।" }], warnings: [] });
      var before = H.clone(q), jobs = [];
      if (q.n !== n) {
        var ren = H.renameProduct(D, q.n, n, { confirmMerge: !!input.confirmMerge });
        if (!ren.ok) return Promise.resolve({ ok: false, errors: [{ code: "rename", msg: ren.error }], warnings: [], needsConfirm: true, target: ren.target });
        q.n = ren.target;
        ren.changed.forEach(function (c) { jobs.push(cput(c.k, c.record)); });
        jobs.push(logRaw("পণ্য", before.n, "নাম বদল", [["নাম", before.n, ren.target]]));
      }
      if (fields.batchSplits == null) fields.batchSplits = q.batchSplits || [];
      Object.assign(q, fields);
      /* v1.0.33: কোড বদলানো যায় না (fields-এ কোডই নেই); কোড না
       * থাকলে পরের ফাঁকা কোড বসে */
      var codeJobs = [];
      if (!(H.productCodeNum(q.code) > 0)) {
        var asg = H.assignNextProductCode(D, q);
        asg.ensure.changed.forEach(function (c) {
          if (c.id === q.id) return;
          var r2 = (D.k || []).find(function (x) { return x.id === c.id; });
          if (r2) codeJobs.push(put("k", r2));
        });
        codeJobs.push(saveSettings());
      }
      jobs = jobs.concat(codeJobs);
      jobs.push(put("k", q));
      return Promise.all(jobs).then(function () { return logEdit("k", before, q); })
        .then(function () { return noteBarcodeSerialUsed(autoBarcode); })
        .then(function () { emit("change", { op: "saveProduct" }); return storageFail() || { ok: true, warnings: storageUsage().pct >= 0.8 ? [{ code: "storage-near-full", msg: "স্টোরেজ প্রায় ভরে গেছে — ব্যাকআপ নিয়ে অপ্রয়োজনীয় ছবি কমান।" }] : [], product: q, autoBarcode: autoBarcode }; });
    }
    if (fields.batchSplits == null) fields.batchSplits = [];
    var rec = Object.assign({ id: H.uid(), n: H.canon(n, H.prodNames(D)), createdAt: new Date().toISOString() }, fields);
    /* v1.0.33: নতুন পণ্যে পরের ফাঁকা CH কোড (মোছা কোড আর নয়) */
    var asgNew = H.assignNextProductCode(D, rec);
    var extraJobs = asgNew.ensure.changed.map(function (c) {
      var r3 = (D.k || []).find(function (x) { return x.id === c.id; });
      return r3 ? put("k", r3) : Promise.resolve();
    });
    extraJobs.push(saveSettings());
    return Promise.all(extraJobs).then(function () { return put("k", rec); }).then(function () { return logCreate("k", rec); })
      .then(function () { return noteBarcodeSerialUsed(autoBarcode); })
      .then(function () { emit("change", { op: "saveProduct" }); return storageFail() || { ok: true, warnings: storageUsage().pct >= 0.8 ? [{ code: "storage-near-full", msg: "স্টোরেজ প্রায় ভরে গেছে — ব্যাকআপ নিয়ে অপ্রয়োজনীয় ছবি কমান।" }] : [], product: rec, autoBarcode: autoBarcode }; });
  }
  /* v1.0.16 (#9): পণ্য লুকানো/ফেরানো — ইতিহাস ও স্টক রিপোর্ট অপরিবর্তিত */
  function archiveProduct(id, archived) {
    var p = (D.k || []).find(function (x) { return x.id === id; });
    if (!p) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "পণ্য পাওয়া যায়নি।" }], warnings: [] });
    var before = H.clone(p);
    p.archived = archived !== false;
    return put("k", p).then(function () { return logEdit("k", before, p); })
      .then(function () { emit("change", { op: "archiveProduct" }); return storageFail() || { ok: true, warnings: [], product: p }; });
  }
  /* v1.0.7: পুরনো 880 বারকোড এক চাপে 894-এ বদল (ক্রমিক একই, চেক অঙ্ক নতুন)।
   * ফেরত: {ok, count, list:[{id, oldCode, newCode}]} */
  /* v1.0.10: পুরনো বারকোডের alias সংরক্ষণ — কোড বদলালেও (মেরামত/
   * সিরিয়ালে সাজানো) আগের ছাপা লেবেল স্ক্যানে সঠিক পণ্য খুলবে। */
  function mergeBarcodeAliases(pairs) {
    var cur = Object.assign({}, H.barcodeAliasesOf ? H.barcodeAliasesOf(D) : (D.settings.barcodeAliases || {}));
    var n = 0;
    (pairs || []).forEach(function (pr) {
      if (!pr || !pr.oldCode || !pr.id) return;
      var oc = H.normBarcode(pr.oldCode);
      if (oc && cur[oc] !== pr.id) { cur[oc] = pr.id; n++; }
      var info = H.autoBarcodeInfo ? H.autoBarcodeInfo(oc) : null;
      if (info && cur["ser:" + info.serial] !== pr.id) { cur["ser:" + info.serial] = pr.id; n++; }
    });
    if (!n) return Promise.resolve();
    D.settings.barcodeAliases = cur;
    return saveSettings();
  }
  /* v1.0.10: সব অটো বারকোড সিরিয়ালে সাজানো (১, ২, ৩…)। প্যাকেটের
   * কোড বদলায় না; পুরনো→নতুন ম্যাপ ইতিহাসে থাকে (প্রতি পণ্যের এডিট
   * লগ); ক্রমিক কাউন্টার N+1-এ রিসেট হয়। */
  function renumberBarcodes() {
    var plan = H.planBarcodeRenumber(D);
    if (!plan.count) return Promise.resolve({ ok: true, count: 0, changedCount: 0, list: [], nextSerial: 1 });
    var jobs = [];
    plan.changed.forEach(function (it) {
      var p = (D.k || []).find(function (x) { return x.id === it.id; });
      if (!p) return;
      var before = H.clone(p);
      p.barcode = it.newCode;
      jobs.push(put("k", p).then(function () { return logEdit ? logEdit("k", before, p) : null; }));
    });
    return Promise.all(jobs).then(function () {
      return mergeBarcodeAliases(plan.changed.map(function (x) { return { oldCode: x.oldCode, id: x.id }; }));
    }).then(function () {
      D.settings.barcodeSerialNext = plan.nextSerial;
      return saveSettings();
    }).then(function () {
      /* পুরনো→নতুন ম্যাপ ইতিহাসে (প্রতি পণ্যের সারি) */
      var ch = plan.changed.map(function (x) { return [x.n || x.id, x.oldCode, x.newCode]; });
      ch.push(["সব কোড সিরিয়ালে সাজানো", "", String(plan.count) + "টি পণ্য (বদলেছে " + plan.changedCount + "টি), পরের ক্রমিক " + plan.nextSerial]);
      return logRaw("পণ্য", "বারকোড", "এডিট", ch);
    }).then(function () {
      emit("change", { op: "renumberBarcodes" });
      return { ok: true, count: plan.count, changedCount: plan.changedCount, list: plan.list, changed: plan.changed, nextSerial: plan.nextSerial };
    });
  }
  function regenerateBarcodes894() {
    var list = H.regenerateBarcodes894(D);
    if (!list.length) return Promise.resolve({ ok: true, count: 0, list: [] });
    var jobs = [];
    list.forEach(function (it) {
      var p = (D.k || []).find(function (x) { return x.id === it.id; });
      if (!p) return;
      p.barcode = it.newCode;
      jobs.push(put("k", p));
    });
    return Promise.all(jobs).then(function () {
      return mergeBarcodeAliases(list.map(function (x) { return { oldCode: x.oldCode, id: x.id }; }));
    }).then(function () {
      return logRaw("পণ্য", "বারকোড", "এডিট", [["880 → 894", "", String(list.length) + "টি পণ্য"]]);
    }).then(function () { return noteMaxBarcodeSerial(list.map(function (x) { return x.newCode; })); })
      .then(function () { emit("change", { op: "regenerateBarcodes894" }); return { ok: true, count: list.length, list: list }; });
  }
  /* v1.0.10: অবৈধ অটো বারকোড মেরামত (ক্রমিক রেখে 894 + নতুন চেক অঙ্ক)।
   * প্যাকেটের কোড ছোঁয়া হয় না — বার ছাপা যাবে না এমন প্যাকেট কোডের
   * তালিকা invalidPacket-এ ফেরত যায় (মালিককে সতর্ক করার জন্য)।
   * ফেরত: {ok, count, list:[{id,n,oldCode,newCode,reason}], invalidPacket} */
  function repairBarcodes() {
    /* v1.0.11: sync throw নয় — ব্যর্থতা rejected promise হিসেবে যাবে
     * যাতে ডাকার জায়গার .catch বার্তা দেখাতে পারে। */
    var plan;
    try { plan = H.planBarcodeRepairs(D); } catch (e) { return Promise.reject(e); }
    if (!plan.repairs.length) return Promise.resolve({ ok: true, count: 0, list: [], repairs: [], invalidPacket: plan.invalidPacket });
    /* v1.0.16 (#3): মেরামতও একবারে সেভ */
    var changedR = [];
    plan.repairs.forEach(function (it) {
      var p = (D.k || []).find(function (x) { return x.id === it.id; });
      if (!p) return;
      p.barcode = it.newCode;
      changedR.push(p);
    });
    lsave();
    var jobs = changedR.map(function (p) { return cput("k", p, { skipLocalSave: true }); });
    return Promise.all(jobs).then(function () {
      return mergeBarcodeAliases(plan.repairs.map(function (x) { return { oldCode: x.oldCode, id: x.id }; }));
    }).then(function () {
      return logRaw("পণ্য", "বারকোড", "এডিট", [["বারকোড মেরামত", "", String(plan.repairs.length) + "টি পণ্য"]]);
    }).then(function () { return noteMaxBarcodeSerial(plan.repairs.map(function (x) { return x.newCode; })); })
      .then(function () { emit("change", { op: "repairBarcodes" }); return { ok: true, count: plan.repairs.length, list: plan.repairs, repairs: plan.repairs, invalidPacket: plan.invalidPacket }; });
  }
  /* v1.0.10: ডেলিভারির ধরনের অপশন সংরক্ষণ (মালিক যোগ/এডিট/মুছতে পারে)।
   * লেবেল খালি বা একই নাম দুইবার হলে বাতিল। মুছে ফেলা অপশনের পুরনো
   * ইনভয়েজে লেবেল স্ন্যাপশট থেকে যায় (ইনভয়েজের ক্ষেত্র বদলায় না)। */
  function saveDeliveryOptions(list) {
    if (!Array.isArray(list) || !list.length) return Promise.resolve({ ok: false, errors: [{ code: "no-options", msg: "কমপক্ষে একটি ডেলিভারির ধরন থাকতে হবে।" }], warnings: [] });
    var seen = {}, seenId = {}, out = [];
    for (var i = 0; i < list.length; i++) {
      var o = list[i] || {};
      var label = H.nm(o.label || "");
      if (!label) return Promise.resolve({ ok: false, errors: [{ code: "no-label", msg: "ডেলিভারির ধরনের নাম দিন।" }], warnings: [] });
      var key = H.nk(label);
      if (seen[key]) return Promise.resolve({ ok: false, errors: [{ code: "duplicate", msg: "«" + label + "» ধরনটি দুইবার আছে।" }], warnings: [] });
      seen[key] = 1;
      var id = String(o.id || "").trim();
      if (!id || seenId[id]) id = "d" + Date.now().toString(36) + i;
      seenId[id] = 1;
      var cod = o.cod !== undefined ? !!o.cod : !(id === "shop" || H.nk(label) === "শপসেল");
      out.push({ id: id, label: label, needsName: !!o.needsName, cod: cod });
    }
    return updateSettings({ deliveryOptions: out }).then(function () {
      emit("change", { op: "saveDeliveryOptions" });
      return { ok: true, options: out };
    });
  }
  /* v1.0.10: কুরিয়ার/ডেলিভারি ম্যান থেকে টাকা প্রাপ্তি (বিল ধরে ধরে)।
   * প্রাপ্তি বিলের প্রাপ্তি লেনদেন হিসেবে বসে — ক্রেতার বকেয়া কমে,
   * ক্যাশ/ব্যাংক বাড়ে; D.dsettle-এ ইতিহাস থাকে। */
  function addDeliverySettlement(input) {
    /* v1.0.16 (#1): অন্য শাখার বিলের ডেলিভারি প্রাপ্তি নেওয়া যাবে না */
    var _sale = (D.s || []).find(function (x) { return x.id === (input && input.saleId); });
    if (_sale) { var _bd = branchDeny(_sale); if (_bd) return Promise.resolve(_bd); }
    input = input || {};
    if (input.d && H.isMonthLocked(D, input.d)) return Promise.resolve({ ok: false, errors: [{ code: "month-locked", msg: H.monthOf(input.d) + " মাস লক করা আছে।" }], warnings: [] });
    var built = H.buildDeliverySettlement(D, input);
    if (!built.ok) return Promise.resolve({ ok: false, errors: [{ code: "delivery-settlement", msg: built.error }], warnings: [] });
    return syncRecords([{ k: "dsettle", record: built.settlement }, { k: "t", record: built.tx }])
      .then(function () { return logCreate("dsettle", built.settlement); })
      .then(function () { emit("change", { op: "addDeliverySettlement" }); return { ok: true, warnings: [], settlement: built.settlement, tx: built.tx, due: built.dueAfter }; });
  }
  function addDeliveryLumpSettlement(input) {
    input = input || {};
    if (input.d && H.isMonthLocked(D, input.d)) return Promise.resolve({ ok: false, errors: [{ code: "month-locked", msg: H.monthOf(input.d) + " মাস লক করা আছে।" }], warnings: [] });
    var built = H.planDeliveryLumpSettlement(D, input.accountKey, input);
    if (!built.ok) return Promise.resolve({ ok: false, errors: [{ code: "delivery-settlement", msg: built.error }], warnings: [] });
    var recs = built.settlements.map(function (s) { return { k: "dsettle", record: s }; })
      .concat(built.txs.map(function (t) { return { k: "t", record: t }; }));
    return syncRecords(recs)
      .then(function () { return logRaw("ডেলিভারি প্রাপ্তি", built.allocations.map(function (a) { return a.no; }).join(", "), "যোগ", [["একসাথে প্রাপ্তি", "", String(built.allocations.length) + "টি বিল"]]); })
      .then(function () { emit("change", { op: "addDeliveryLumpSettlement" }); return { ok: true, warnings: [], settlements: built.settlements, txs: built.txs, allocations: built.allocations, total: built.total }; });
  }
  /* v1.0.8: বারকোড-ছাড়া পণ্যে 894 বারকোড বসানো (সব লেবেল ছাপার আগে)।
   * ids দিলে শুধু ওই পণ্যগুলো। ফেরত: {ok, count, list:[{id, n, newCode}]} */
  function assignMissingBarcodes(ids) {
    var list = H.planBulkBarcodes(D, ids);
    if (!list.length) return Promise.resolve({ ok: true, count: 0, list: [] });
    /* v1.0.16 (#3): সব বারকোড একবারে বসিয়ে একবারই লোকাল সেভ —
     * আগে প্রতি পণ্যে পুরো ডাটা সেভ হতো বলে অ্যাপ খুলতে দেরি হতো। */
    var changed = [];
    list.forEach(function (it) {
      var p = (D.k || []).find(function (x) { return x.id === it.id; });
      if (!p || H.normBarcode(p.barcode || "")) return;
      p.barcode = it.newCode;
      changed.push(p);
    });
    lsave();
    var jobs = changed.map(function (p) { return cput("k", p, { skipLocalSave: true }); });
    return Promise.all(jobs).then(function () {
      return logRaw("পণ্য", "বারকোড", "এডিট", [["নতুন 894 বারকোড", "", String(list.length) + "টি পণ্য"]]);
    }).then(function () { return noteMaxBarcodeSerial(list.map(function (x) { return x.newCode; })); })
      .then(function () { emit("change", { op: "assignMissingBarcodes" }); return { ok: true, count: list.length, list: list }; });
  }
  /* v1.0.7: পক্ষ (ক্রেতা/সরবরাহকারী) সংরক্ষণ — লেজার থেকে সরাসরি যোগের জন্য।
   * input: {id?, name|n, ph, ad, kind:"customer"|"supplier"|"s"|"p", dueDate?,
   *         opening? (শুরুর বকেয়া), openingDate?, branchId?, force?}
   * মোবাইল আগের পক্ষের সঙ্গে মিললে (নাম আলাদা) {ok:false, warn:"dup-mobile",
   * existing} ফেরত — UI নিশ্চিত করলে force:true দিয়ে আবার পাঠাবে।
   * opening > 0 হলে শুরুর জেরের খাতা এন্ট্রিও তৈরি হয়, যাতে পক্ষ লেজারে দেখা যায়। */
  function saveParty(input) {
    input = input || {};
    var name = H.nm(input.name || input.n || "");
    if (!name) return Promise.resolve({ ok: false, errors: [{ code: "no-name", msg: "পক্ষের নাম দিন।" }], warnings: [] });
    var kind = (input.kind === "p" || input.kind === "supplier") ? "supplier" : "customer";
    var k = kind === "supplier" ? "p" : "s";
    var ph = H.nm(input.ph || ""), ad = H.nm(input.ad || "");
    var existingRec = input.id
      ? (D.parties || []).find(function (x) { return x.id === input.id; })
      : (D.parties || []).find(function (x) { return H.nk(x.name) === H.nk(name) && (x.kind || "customer") === kind; });
    if (input.id && !existingRec) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "পক্ষ পাওয়া যায়নি।" }], warnings: [] });
    if (!existingRec && ph && !input.force) {
      var ex = H.partyByMobile(D, ph, k);
      if (ex && H.nk(ex.name) !== H.nk(name)) {
        return Promise.resolve({
          ok: false, warn: "dup-mobile", existing: ex,
          errors: [{ code: "dup-mobile", msg: "এই মোবাইল নম্বরে আগের পক্ষ «" + ex.name + "» আছেন। একই পক্ষ হলে তাকে বাছুন; আলাদা পক্ষ হলে নিশ্চিত করে আবার সংরক্ষণ করুন।" }],
          warnings: []
        });
      }
    }
    var isNew = !existingRec;
    var rec = existingRec || { id: H.uid() };
    var before = existingRec ? H.clone(rec) : null;
    rec.name = name; rec.ph = ph; rec.ad = ad; rec.kind = kind;
    if (input.dueDate !== undefined) rec.dueDate = input.dueDate;
    return put("parties", rec).then(function () {
      return before ? logEdit("parties", before, rec) : logCreate("parties", rec);
    }).then(function () {
      var opening = H.num(input.opening);
      if (isNew && opening > 0) {
        return addKhataEntry({
          k: k, who: name, ph: ph, dir: kind === "customer" ? "give" : "receive",
          a: opening, d: input.openingDate || H.todayStr(), n: "শুরুর জের",
          branchId: input.branchId || activeBranch(), forceParty: true
        }).then(function (r) { return r && r.ok ? r.entry : null; });
      }
      return null;
    }).then(function (openingEntry) {
      emit("change", { op: "saveParty" });
      return { ok: true, warnings: [], party: rec, reused: !isNew, openingEntry: openingEntry || undefined };
    });
  }
  function addHead(name) {
    var v = H.nm(name || ""); if (!v) return Promise.resolve({ ok: false, errors: [{ code: "no-name", msg: "খাতের নাম দিন।" }], warnings: [] });
    var ex = H.heads(D).find(function (x) { return H.nk(x) === H.nk(v); });
    if (ex) return Promise.resolve({ ok: false, errors: [{ code: "duplicate", msg: "এই খাত আগে থেকেই আছে: " + ex }], warnings: [], head: ex });
    var rec = { id: H.uid(), n: v };
    return put("h", rec).then(function () { return logCreate("h", rec); })
      .then(function () { emit("change", { op: "addHead" }); return { ok: true, warnings: [], head: rec }; });
  }
  function renameHeadOp(old, nw, confirmMerge) {
    var ren = H.renameHead(D, old, nw, { confirmMerge: !!confirmMerge });
    if (!ren.ok) return Promise.resolve({ ok: false, errors: [{ code: "rename", msg: ren.error }], warnings: [], needsConfirm: true, target: ren.target });
    var jobs = ren.changed.map(function (c) { return cput(c.k, c.record); });
    ren.removedHeads.forEach(function (r) { jobs.push(cdel("h", r.id)); });
    lsave();
    return Promise.all(jobs).then(function () { return logRaw("খরচের খাত", old, "নাম বদল", [["নাম", old, ren.target]]); })
      .then(function () { emit("change", { op: "renameHead" }); return { ok: true, warnings: [], target: ren.target }; });
  }
  function saveFixed(input) {
    /* v1.0.17 (#3): স্থায়ী খরচেও শাখা-বাধা — অন্য শাখার/সাধারণ স্থায়ী
     * খরচ সীমাবদ্ধ সদস্য বানাতে/বদলাতে পারবেন না। */
    var existingFx = input.id ? (D.f || []).find(function (x) { return x.id === input.id; }) : null;
    if (input.id && !existingFx) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "স্থায়ী খরচ পাওয়া যায়নি।" }], warnings: [] });
    if (existingFx && ((existingFx.branchId === "" && allowedBranchIds() !== null) || (existingFx.branchId && !canBranch(existingFx.branchId)))) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই স্থায়ী খরচ অন্য শাখার — এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    var fxBranch = input.branchId == null ? activeBranch() : input.branchId;
    if (fxBranch === "" && allowedBranchIds() !== null) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "সাধারণ খরচ শুধু মালিক/সব-শাখা সদস্য দিতে পারবেন।" }], warnings: [] });
    if (fxBranch && !canBranch(fxBranch)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    var v = validateOrFail(Object.assign({ kind: "f", editingId: input.id }, input));
    if (!v.ok) return Promise.resolve(v);
    /* v1.0.13: branchId "" = শাখা বাছা নেই (সাধারণ খরচ — শুধু মিলিয়ে দৃশ্যে) */
    var fields = { c: input.c, a: H.round2(H.num(input.a)), day: Math.min(31, Math.max(1, H.num(input.day) || 1)), m: H.mediumKey(D, input.m || "নগদ"), n: H.nm(input.n || ""), auto: !!input.auto, branchId: input.branchId == null ? activeBranch() : input.branchId };
    if (input.id) {
      var t = (D.f || []).find(function (x) { return x.id === input.id; });
      if (!t) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "স্থায়ী খরচ পাওয়া যায়নি।" }], warnings: [] });
      var before = H.clone(t);
      Object.assign(t, fields);
      if (input.on !== undefined) t.on = !!input.on;
      return put("f", t).then(function () { return logEdit("f", before, t); }).then(function () { return runAutoNow(); })
        .then(function () { emit("change", { op: "saveFixed" }); return { ok: true, warnings: v.warnings, fixed: t }; });
    }
    var rec = Object.assign({ id: H.uid(), on: true, from: H.todayStr().slice(0, 7) }, fields);
    return put("f", rec).then(function () { return logCreate("f", rec); }).then(function () { return runAutoNow(); })
      .then(function () { emit("change", { op: "saveFixed" }); return { ok: true, warnings: v.warnings, fixed: rec }; });
  }
  function fxPayMonth(fxId, mon, input) {
    input = input || {};
    var fx = (D.f || []).find(function (x) { return x.id === fxId; });
    if (!fx) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "স্থায়ী খরচ পাওয়া যায়নি।" }], warnings: [] });
    /* v1.0.17 (#3): অন্য শাখার/সাধারণ স্থায়ী খরচ সীমাবদ্ধ সদস্য দিতে পারবেন না */
    if ((fx.branchId === "" && allowedBranchIds() !== null) || (fx.branchId && !canBranch(fx.branchId))) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই স্থায়ী খরচ অন্য শাখার — এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    var due = H.dueDate(fx, mon), today = H.todayStr();
    var date = input.d || (due <= today ? due : today);
    if (H.isMonthLocked(D, date)) return Promise.resolve({ ok: false, errors: [{ code: "month-locked", msg: H.monthOf(date) + " মাস লক করা আছে।" }], warnings: [] });
    var r = H.fxPay(D, fx, mon, input.amount != null ? H.num(input.amount) : fx.a, input.medium || fx.m, date);
    if (!r) return Promise.resolve({ ok: false, errors: [{ code: "already-paid", msg: "এই মাসের খরচ আগেই দেওয়া হয়েছে।" }], warnings: [] });
    return syncRecords([{ k: "e", record: r.expense }].concat(r.tx ? [{ k: "t", record: r.tx }] : []))
      .then(function () { emit("change", { op: "fxPayMonth" }); return { ok: true, warnings: [], expense: r.expense, tx: r.tx }; });
  }
  function runAutoNow(today) {
    var created = H.runAuto(D, today);
    var jobs = [];
    created.forEach(function (r) {
      jobs.push(cput("e", r.expense));
      if (r.tx) jobs.push(cput("t", r.tx));
    });
    lsave();
    return Promise.all(jobs).then(function () { if (created.length) emit("change", { op: "runAuto" }); return created; });
  }
  function saveFund(input) {
    /* v1.0.17 (#1): ঋণ-বিনিয়োগে স্টোর-স্তরের শাখা-বাধা — অন্য শাখার
     * এন্ট্রি এডিট/নতুন এন্ট্রি অন্য শাখায় সীমাবদ্ধ সদস্য পারবেন না;
     * এডিটে শাখা নীরবে বদলায়ও না (input.branchId না দিলে আগের শাখা)। */
    var existingFund = input.id ? (D.n || []).find(function (x) { return x.id === input.id; }) : null;
    if (input.id && !existingFund) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "এন্ট্রি পাওয়া যায়নি।" }], warnings: [] });
    if (existingFund) { var bdF = branchDenyMsg(H.branchOf(existingFund), "এই ঋণ-বিনিয়োগের এন্ট্রি অন্য শাখার (" + H.branchName(D, H.branchOf(existingFund)) + ") — এই শাখায় কাজের অনুমতি নেই।"); if (bdF) return Promise.resolve(bdF); }
    var fundBranch = input.branchId || (existingFund ? H.branchOf(existingFund) : activeBranch());
    var bdF2 = branchDenyMsg(fundBranch, "এই শাখায় কাজের অনুমতি নেই।"); if (bdF2) return Promise.resolve(bdF2);
    var v = validateOrFail(Object.assign({ kind: "n", editingId: input.id }, input));
    if (!v.ok) return Promise.resolve(v);
    var pt = input.pt || "";
    var jobs = [];
    var fundDupWarn = null;
    if (input.newParty && H.nm(input.newParty.n || "")) {
      var pn = H.nm(input.newParty.n);
      var u = (D.u || []).find(function (x) { return H.nk(x.n) === H.nk(pn); });
      /* v1.0.7: নাম না মিললেও মোবাইল মিললে আগের পক্ষই (আলাদা পক্ষ হলে forceParty) */
      if (!u && input.newParty.ph && !input.forceParty) {
        var target = H.normPhone(input.newParty.ph);
        if (target && target.length >= 10) {
          var byMobile = (D.u || []).find(function (x) { return H.normPhone(x.ph) === target; });
          if (byMobile) { u = byMobile; fundDupWarn = { code: "dup-mobile", msg: "এই মোবাইল নম্বরে আগের পক্ষ «" + byMobile.n + "» আছেন — সেই পক্ষই ধরা হয়েছে।", existing: { name: byMobile.n, ph: byMobile.ph || "", ad: byMobile.ad || "", kind: "u", source: "fund", id: byMobile.id } }; }
        }
      }
      if (!u) { u = { id: H.uid(), n: pn, ph: H.nm(input.newParty.ph || ""), ad: H.nm(input.newParty.ad || "") }; jobs.push(put("u", u)); }
      pt = u.id;
    }
    var rep = String(input.ty || "").endsWith("r");
    var fields = { d: input.d || H.todayStr(), pt: pt, ty: input.ty, m: H.mediumKey(D, input.m || "নগদ"), a: H.round2(H.num(input.a)), int: rep ? H.round2(H.num(input.int)) : 0, n: H.nm(input.n || ""), branchId: fundBranch };
    if (input.inst !== undefined) fields.inst = input.inst;
    var f, before = null;
    if (input.id) {
      f = (D.n || []).find(function (x) { return x.id === input.id; });
      if (!f) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "এন্ট্রি পাওয়া যায়নি।" }], warnings: [] });
      before = H.clone(f);
      Object.assign(f, fields);
    } else {
      f = Object.assign({ id: H.uid() }, fields);
      D.n.push(f);
    }
    var applied = H.applyFund(D, f);
    jobs.push(put("n", f));
    applied.removedTx.forEach(function (t) { jobs.push(cdel("t", t.id)); });
    if (applied.removedExpense) jobs.push(cdel("e", applied.removedExpense.id));
    if (applied.expense) jobs.push(cput("e", applied.expense));
    applied.txs.forEach(function (t) { jobs.push(cput("t", t)); });
    lsave();
    return Promise.all(jobs).then(function () { return before ? logEdit("n", before, f) : logCreate("n", f); })
      .then(function () { emit("change", { op: "saveFund" }); return { ok: true, warnings: withPartyWarning(v.warnings, fundDupWarn), fund: f }; });
  }
  function saveAsset(input) {
    /* v1.0.17 (#1): স্থায়ী সম্পদে স্টোর-স্তরের শাখা-বাধা (saveFund-এর মতো) */
    var existingAsset = input.id ? (D.x || []).find(function (x) { return x.id === input.id; }) : null;
    if (input.id && !existingAsset) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "সম্পদ পাওয়া যায়নি।" }], warnings: [] });
    if (existingAsset) { var bdA = branchDenyMsg(H.branchOf(existingAsset), "এই সম্পদ অন্য শাখার (" + H.branchName(D, H.branchOf(existingAsset)) + ") — এই শাখায় কাজের অনুমতি নেই।"); if (bdA) return Promise.resolve(bdA); }
    var assetBranch = input.branchId || (existingAsset ? H.branchOf(existingAsset) : activeBranch());
    var bdA2 = branchDenyMsg(assetBranch, "এই শাখায় কাজের অনুমতি নেই।"); if (bdA2) return Promise.resolve(bdA2);
    var v = validateOrFail(Object.assign({ kind: "x", editingId: input.id }, input));
    if (!v.ok) return Promise.resolve(v);
    var cost = H.round2(H.num(input.cost));
    var fields = { n: H.nm(input.n || ""), d: input.d || H.todayStr(), cost: cost, life: H.num(input.life), salv: Math.min(cost, H.round2(H.num(input.salv) || 0)), m: H.mediumKey(D, input.m || "নগদ"), note: H.nm(input.note || ""), branchId: assetBranch };
    var a, before = null;
    if (input.id) {
      a = (D.x || []).find(function (x) { return x.id === input.id; });
      if (!a) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "সম্পদ পাওয়া যায়নি।" }], warnings: [] });
      before = H.clone(a);
      Object.assign(a, fields);
    } else {
      a = Object.assign({ id: H.uid(), st: "on" }, fields);
      D.x.push(a);
    }
    var applied = H.applyAssetTx(D, a);
    var jobs = [put("x", a)];
    applied.removed.forEach(function (t) { jobs.push(cdel("t", t.id)); });
    applied.txs.forEach(function (t) { jobs.push(cput("t", t)); });
    lsave();
    return Promise.all(jobs).then(function () { return before ? logEdit("x", before, a) : logCreate("x", a); })
      .then(function () { emit("change", { op: "saveAsset" }); return { ok: true, warnings: v.warnings, asset: a }; });
  }
  function assetDispose(id, mode, input) {
    input = input || {};
    var a = (D.x || []).find(function (x) { return x.id === id; });
    if (!a) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "সম্পদ পাওয়া যায়নি।" }], warnings: [] });
    /* v1.0.17 (#1): অন্য শাখার সম্পদ বিক্রি/বাতিল/চালু করা যাবে না */
    var bdD = branchDenyMsg(H.branchOf(a), "এই সম্পদ অন্য শাখার (" + H.branchName(D, H.branchOf(a)) + ") — এই শাখায় কাজের অনুমতি নেই।"); if (bdD) return Promise.resolve(bdD);
    var before = H.clone(a);
    if (mode === "sold") {
      var ed = input.ed || H.todayStr();
      if (ed < a.d) return Promise.resolve({ ok: false, errors: [{ code: "bad-date", msg: "বিক্রির তারিখ কেনার আগে হতে পারে না।" }], warnings: [] });
      if (H.isMonthLocked(D, ed)) return Promise.resolve({ ok: false, errors: [{ code: "month-locked", msg: H.monthOf(ed) + " মাস লক করা আছে।" }], warnings: [] });
      a.st = "sold"; a.ed = ed; a.sp = H.round2(H.num(input.sp)); a.sm = H.mediumKey(D, input.sm || a.m);
    } else if (mode === "off") {
      var ed2 = input.ed || H.todayStr();
      if (ed2 < a.d) return Promise.resolve({ ok: false, errors: [{ code: "bad-date", msg: "বাতিলের তারিখ কেনার আগে হতে পারে না।" }], warnings: [] });
      a.st = "off"; a.ed = ed2; a.sp = 0; delete a.sm;
    } else if (mode === "re") {
      a.st = "on"; delete a.ed; delete a.sp; delete a.sm;
    }
    var applied = H.applyAssetTx(D, a);
    var jobs = [put("x", a)];
    applied.removed.forEach(function (t) { jobs.push(cdel("t", t.id)); });
    applied.txs.forEach(function (t) { jobs.push(cput("t", t)); });
    lsave();
    return Promise.all(jobs).then(function () { return logHistory(mode === "sold" ? "বিক্রি" : "এডিট", { k: "x", ref: a.n, ch: H.diffSnap(D, "x", before, a) }); })
      .then(function () { emit("change", { op: "assetDispose" }); return { ok: true, warnings: [], asset: a, gainLoss: H.dispGL(a) }; });
  }

  /* ---------------- নতুন ফিচারের অপারেশন ---------------- */
  function addBranch(input) {
    var name = H.nm((input && input.name) || "");
    if (!name) return Promise.resolve({ ok: false, errors: [{ code: "no-name", msg: "শাখার নাম দিন।" }], warnings: [] });
    if ((D.branches || []).some(function (b) { return H.nk(b.name) === H.nk(name); })) return Promise.resolve({ ok: false, errors: [{ code: "duplicate", msg: "এই নামে শাখা আছে।" }], warnings: [] });
    var rec = { id: H.uid(), name: name, addr: H.nm(input.addr || ""), ph: H.nm(input.ph || ""), main: false, active: true };
    return put("branches", rec).then(function () { return logCreate("branches", rec); })
      .then(function () { emit("change", { op: "addBranch" }); return { ok: true, warnings: [], branch: rec }; });
  }
  function updateBranch(id, patch) {
    var b = (D.branches || []).find(function (x) { return x.id === id; });
    if (!b) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "শাখা পাওয়া যায়নি।" }], warnings: [] });
    Object.assign(b, patch || {});
    return put("branches", b).then(function () { emit("change", { op: "updateBranch" }); return { ok: true, warnings: [], branch: b }; });
  }
  function addTransfer(input) {
    var v = validateOrFail(Object.assign({ kind: "transfer", transferKind: input.kind || "product" }, input));
    if (!v.ok) return Promise.resolve(v);
    /* v1.0.13: সীমার বেশি টাকা পাঠালে মালিকের অনুমোদন লাগবে (মালিক নিজে পাঠালে নয়) */
    var threshold = H.num((D.settings || {}).transferApprovalThreshold);
    var requireApproval = (input.kind === "money") && threshold > 0 && H.num(input.amount) > threshold && !isOwner();
    var built = H.buildTransfer(D, input, { code: myCode(), requireApproval: requireApproval, by: currentUserName() });
    return syncRecords([{ k: "transfers", record: built.transfer }].concat(built.txs.map(function (t) { return { k: "t", record: t }; })))
      .then(function () { return logCreate("transfers", built.transfer); })
      .then(function () { emit("change", { op: "addTransfer" }); return { ok: true, warnings: v.warnings, transfer: built.transfer, txs: built.txs, pendingApproval: requireApproval }; });
  }
  function canApproveTransfer() { return isOwner() || flag("cfg"); }
  function approveTransfer(id) {
    var tr = (D.transfers || []).find(function (x) { return x.id === id; });
    if (!tr) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "পাঠানোর রেকর্ড পাওয়া যায়নি।" }], warnings: [] });
    if (!canApproveTransfer()) return Promise.resolve({ ok: false, errors: [{ code: "no-permission", msg: "অনুমোদন দেওয়ার অধিকার নেই।" }], warnings: [] });
    if (tr.status !== "pending-approval") return Promise.resolve({ ok: false, errors: [{ code: "not-pending", msg: "এই পাঠানো অনুমোদনের অপেক্ষায় নেই।" }], warnings: [] });
    var txs = H.executeMoneyTransfer(D, tr);
    tr.status = "received"; tr.receivedDate = H.todayStr(); tr.approvedBy = currentUserName();
    return syncRecords([{ k: "transfers", record: tr }].concat(txs.map(function (t) { return { k: "t", record: t }; })))
      .then(function () { return logHistory("অনুমোদন", { k: "transfers", ent: "শাখায় পাঠানো", ref: tr.no, ch: [["অবস্থা", "অনুমোদনের অপেক্ষায়", "অনুমোদিত"]] }); })
      .then(function () { emit("change", { op: "approveTransfer" }); return { ok: true, warnings: [], transfer: tr, txs: txs }; });
  }
  function rejectTransfer(id) {
    var tr = (D.transfers || []).find(function (x) { return x.id === id; });
    if (!tr) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "পাঠানোর রেকর্ড পাওয়া যায়নি।" }], warnings: [] });
    if (!canApproveTransfer()) return Promise.resolve({ ok: false, errors: [{ code: "no-permission", msg: "অনুমোদন দেওয়ার অধিকার নেই।" }], warnings: [] });
    if (tr.status !== "pending-approval") return Promise.resolve({ ok: false, errors: [{ code: "not-pending", msg: "এই পাঠানো অনুমোদনের অপেক্ষায় নেই।" }], warnings: [] });
    tr.status = "rejected"; tr.rejectedBy = currentUserName();
    return put("transfers", tr)
      .then(function () { return logHistory("বাতিল", { k: "transfers", ent: "শাখায় পাঠানো", ref: tr.no, ch: [["অবস্থা", "অনুমোদনের অপেক্ষায়", "বাতিল"]] }); })
      .then(function () { emit("change", { op: "rejectTransfer" }); return { ok: true, warnings: [], transfer: tr }; });
  }
  /* v1.0.13: দিনের ক্যাশ মেলানো — প্রত্যাশিত বনাম গোনা নগদ; পার্থক্য নিজে থেকে
   * ক্যাশ বদলায় না, মালিক চাইলে সমন্বয় এন্ট্রি দেন। */
  function addCashClosing(input) {
    input = input || {};
    var branchId = input.branchId || activeBranch();
    var d = input.d || H.todayStr();
    if (H.isMonthLocked(D, d)) return Promise.resolve({ ok: false, errors: [{ code: "month-locked", msg: H.monthOf(d) + " মাস লক করা আছে।" }], warnings: [] });
    var exp = H.expectedCash(D, branchId, d);
    var counted = H.num(input.counted);
    var rec = {
      id: input.id || H.uid(), d: d, branchId: branchId, medium: "নগদ",
      expected: exp.expected, counted: counted, diff: Math.round((counted - exp.expected) * 100) / 100,
      note: H.nm(input.note || ""), by: currentUserName()
    };
    return put("cashClosings", rec)
      .then(function () { return logCreate("cashClosings", rec); })
      .then(function () { emit("change", { op: "addCashClosing" }); return { ok: true, warnings: [], closing: rec }; });
  }
  function cashClosingAdjustment(id) {
    var rec = (D.cashClosings || []).find(function (x) { return x.id === id; });
    if (!rec) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "মেলানোর রেকর্ড পাওয়া যায়নি।" }], warnings: [] });
    if (!rec.diff) return Promise.resolve({ ok: false, errors: [{ code: "no-diff", msg: "পার্থক্য নেই — সমন্বয় লাগবে না।" }], warnings: [] });
    if (rec.adjustedTxId) return Promise.resolve({ ok: false, errors: [{ code: "already", msg: "এই মেলানোর সমন্বয় আগেই দেওয়া হয়েছে।" }], warnings: [] });
    if (H.isMonthLocked(D, rec.d)) return Promise.resolve({ ok: false, errors: [{ code: "month-locked", msg: H.monthOf(rec.d) + " মাস লক করা আছে।" }], warnings: [] });
    var tx = H.buildTx(rec.diff > 0 ? "in" : "out", H.mediumKey(D, "নগদ"), Math.abs(rec.diff), rec.d, "o", rec.id,
      "ক্যাশ মেলানো সমন্বয় — " + H.branchName(D, rec.branchId) + " (" + rec.d + ")", { branchId: rec.branchId });
    rec.adjustedTxId = tx.id;
    return syncRecords([{ k: "t", record: tx }, { k: "cashClosings", record: rec }])
      .then(function () { return logHistory("যোগ", { k: "cashClosings", ent: "ক্যাশ মেলানো", ref: rec.d, ch: [["সমন্বয়", "", String(rec.diff)]] }); })
      .then(function () { emit("change", { op: "cashClosingAdjustment" }); return { ok: true, warnings: [], closing: rec, tx: tx }; });
  }
  /* v1.0.26: ক্যাশ মেলানো এডিট — শাখা/তারিখ/গোনা টাকা বদলালে
   * প্রত্যাশিত নগদ নতুন শাখা-তারিখে আবার হিসাব হয়; সমন্বয় লেনদেন
   * থাকলে সেটাও নতুন পার্থক্য ও শাখা অনুযায়ী বদলায় (পার্থক্য শূন্য
   * হলে লেনদেন মুছে যায়)। */
  function editCashClosing(id, input) {
    input = input || {};
    var rec = (D.cashClosings || []).find(function (x) { return x.id === id; });
    if (!rec) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "মেলানোর রেকর্ড পাওয়া যায়নি।" }], warnings: [] });
    if (!canBranch(rec.branchId)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই মেলানো অন্য শাখার — এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    var newBranch = input.branchId !== undefined && input.branchId ? input.branchId : rec.branchId;
    if (!canBranch(newBranch)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    var newD = input.d || rec.d;
    if (H.isMonthLocked(D, newD) || H.isMonthLocked(D, rec.d)) return Promise.resolve({ ok: false, errors: [{ code: "month-locked", msg: "লক করা মাসের মেলানো বদলানো যাবে না।" }], warnings: [] });
    var before = H.clone(rec);
    var counted = input.counted !== undefined ? H.num(input.counted) : H.num(rec.counted);
    /* সমন্বয় লেনদেন প্রত্যাশিত হিসাবকে প্রভাবিত করে — পুরনো সমন্বয় বাদ
     * দিয়ে প্রত্যাশিত বের করতে লেনদেনটি সাময়িকভাবে সরিয়ে হিসাব করা হয় */
    var oldTx = rec.adjustedTxId ? (D.t || []).find(function (x) { return x.id === rec.adjustedTxId; }) : null;
    var ti = oldTx ? D.t.indexOf(oldTx) : -1;
    if (ti >= 0) D.t.splice(ti, 1);
    var exp = H.expectedCash(D, newBranch, newD);
    if (ti >= 0) D.t.splice(ti, 0, oldTx);
    rec.d = newD; rec.branchId = newBranch; rec.counted = counted;
    rec.expected = exp.expected;
    rec.diff = Math.round((counted - exp.expected) * 100) / 100;
    if (input.note !== undefined) rec.note = H.nm(input.note || "");
    var jobs = [put("cashClosings", rec)];
    if (oldTx) {
      if (!rec.diff) {
        var di = D.t.indexOf(oldTx);
        if (di >= 0) D.t.splice(di, 1);
        rec.adjustedTxId = "";
        jobs.push(cdel("t", oldTx.id));
        jobs[0] = put("cashClosings", rec);
      } else {
        oldTx.k = rec.diff > 0 ? "in" : "out";
        oldTx.a = Math.abs(rec.diff);
        oldTx.d = rec.d;
        oldTx.branchId = newBranch;
        oldTx.n = "ক্যাশ মেলানো সমন্বয় — " + H.branchName(D, newBranch) + " (" + rec.d + ")";
        jobs.push(put("t", oldTx));
      }
    }
    return Promise.all(jobs).then(function () { return logEdit("cashClosings", before, rec); })
      .then(function () { emit("change", { op: "editCashClosing" }); return { ok: true, warnings: [], closing: rec }; });
  }
  /* v1.0.26: ব্যাংক মিলকরণ সংরক্ষণ/শাখা বদল — আগে UI সরাসরি put
   * করত (শাখা সক্রিয় দৃশ্য থেকে নীরবে বসত)। branchId "" = সব শাখা
   * মিলিয়ে (শুধু মালিক/সব-শাখা সদস্য)। */
  function saveBankRecon(rec) {
    rec = rec || {};
    var branchId = rec.branchId || "";
    if (branchId) {
      if (!canBranch(branchId)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    } else if (allowedBranchIds() !== null) {
      return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "সব শাখা মিলিয়ে মিলকরণ শুধু মালিক/সব-শাখা সদস্য করতে পারবেন।" }], warnings: [] });
    }
    var out = {
      id: rec.id || H.uid(), d: rec.d || H.todayStr(), medium: rec.medium || "", from: rec.from || "", to: rec.to || "",
      bookBalance: H.round2(H.num(rec.bookBalance)), statementBalance: rec.statementBalance == null ? null : H.round2(H.num(rec.statementBalance)),
      difference: H.round2(H.num(rec.difference)), matched: H.num(rec.matched),
      unmatchedStatement: H.num(rec.unmatchedStatement), unmatchedTx: H.num(rec.unmatchedTx),
      branchId: branchId, by: currentUserName()
    };
    return put("bankRecons", out).then(function () { return logCreate("bankRecons", out); })
      .then(function () { emit("change", { op: "saveBankRecon" }); return { ok: true, warnings: [], recon: out }; });
  }
  function moveBankReconBranch(id, branchId) {
    var rec = (D.bankRecons || []).find(function (x) { return x.id === id; });
    if (!rec) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "মিলকরণ পাওয়া যায়নি।" }], warnings: [] });
    if (rec.branchId ? !canBranch(rec.branchId) : allowedBranchIds() !== null) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই মিলকরণে কাজের অনুমতি নেই।" }], warnings: [] });
    if (branchId) {
      if (!H.branchesOf(D).some(function (b) { return b.id === branchId; })) return Promise.resolve({ ok: false, errors: [{ code: "bad-branch", msg: "সঠিক শাখা বাছুন।" }], warnings: [] });
      if (!canBranch(branchId)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    } else if (allowedBranchIds() !== null) {
      return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "সব শাখা মিলিয়ে মিলকরণ শুধু মালিক/সব-শাখা সদস্য করতে পারবেন।" }], warnings: [] });
    }
    var before = H.clone(rec);
    rec.branchId = branchId || "";
    return put("bankRecons", rec).then(function () { return logEdit("bankRecons", before, rec); })
      .then(function () { emit("change", { op: "moveBankReconBranch" }); return { ok: true, warnings: [], recon: rec }; });
  }
  function receiveTransfer(id, date, items) {
    var tr = (D.transfers || []).find(function (x) { return x.id === id; });
    if (!tr) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "পাঠানোর রেকর্ড পাওয়া যায়নি।" }], warnings: [] });
    /* v1.0.12: পাওয়া-গেছে শুধু গন্তব্য শাখায় অনুমতি থাকলেই */
    if (!canBranch(tr.toBranch || H.MAIN_BRANCH)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    if (tr.status === "received") return Promise.resolve({ ok: false, errors: [{ code: "already", msg: "এই পাঠানো আগেই পুরোপুরি পাওয়া গেছে।" }], warnings: [] });
    /* v1.0.16 (#15): আংশিক পাওয়া — items দিলে ওই পরিমাণই পাওয়া ধরা হয়,
     * বাকিটা পথে থাকে; items না দিলে বাকি সব পাওয়া (আগের আচরণ)। */
    var remaining = H.transferRemaining(tr);
    var recvNow = {};
    if (Array.isArray(items) && items.length) {
      for (var i = 0; i < items.length; i++) {
        var it = items[i], rem = remaining.find(function (r) { return H.nk(r.i) === H.nk(it.i); });
        if (!rem) return Promise.resolve({ ok: false, errors: [{ code: "bad-item", msg: "«" + it.i + "» এই চালানে নেই।" }], warnings: [] });
        var q = H.num(it.q);
        if (q < 0 || q > rem.remaining + 0.0001) return Promise.resolve({ ok: false, errors: [{ code: "bad-qty", msg: "«" + rem.i + "» পাঠানো হয়েছে " + rem.sent + ", বাকি আছে " + rem.remaining + " — এর বেশি পাওয়া যাবে না।" }], warnings: [] });
        recvNow[rem.i] = q;
      }
    } else {
      remaining.forEach(function (r) { recvNow[r.i] = r.remaining; });
    }
    if (!Object.keys(recvNow).some(function (k2) { return recvNow[k2] > 0; })) {
      return Promise.resolve({ ok: false, errors: [{ code: "bad-qty", msg: "পাওয়া পরিমাণ দিন।" }], warnings: [] });
    }
    var got = {};
    remaining.forEach(function (r) { got[r.i] = r.received + (recvNow[r.i] || 0); });
    tr.receivedItems = Object.keys(got).filter(function (k2) { return got[k2] > 0; }).map(function (k2) { return { i: k2, q: got[k2] }; });
    var state = H.transferState(tr);
    tr.status = state === "received" ? "received" : "partial";
    if (tr.status === "received") tr.receivedDate = date || H.todayStr();
    else tr.partialDate = date || H.todayStr();
    return put("transfers", tr).then(function () {
      return logHistory("প্রাপ্তি", { k: "transfers", ent: "শাখায় পাঠানো", ref: tr.no, ch: [[tr.status === "received" ? "পুরোপুরি পাওয়া গেছে" : "আংশিক পাওয়া গেছে", "", tr.receivedItems.map(function (x) { return x.i + " ×" + x.q; }).join(", ")]] });
    }).then(function () { emit("change", { op: "receiveTransfer" }); return storageFail() || { ok: true, warnings: [], transfer: tr, partial: tr.status === "partial" }; });
  }
  function addEmployee(input) {
    var name = H.nm((input && input.name) || "");
    if (!name) return Promise.resolve({ ok: false, errors: [{ code: "no-name", msg: "কর্মচারীর নাম দিন।" }], warnings: [] });
    var ex = (D.employees || []).find(function (e) { return e.id === ((input && input.id) || ""); });
    /* v1.0.5: ঐচ্ছিক ইমেইল ক্ষেত্র (পুরনো রেকর্ডে না থাকলেও চলবে) —
     * অ্যাক্সেস তৈরির সময় লগইন ইমেইল এখান থেকে আগে-বসে। */
    var email = input.email !== undefined ? H.nm(input.email || "") : (ex ? (ex.email || "") : "");
    /* v1.0.26: branchId না দিলে আগের শাখাই থাকে — আগে এডিটে সক্রিয়
     * শাখা-দৃশ্য বসে যেত (কর্মী নীরবে শাখা বদলে যেত)। দুই শাখাতেই
     * অনুমতি লাগবে। */
    var empBranch = (input && input.branchId !== undefined && input.branchId !== null && input.branchId !== "") ? input.branchId : (ex ? H.branchOf(ex) : activeBranch());
    if (ex && !canBranch(H.branchOf(ex))) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই কর্মচারী অন্য শাখার — এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    if (!canBranch(empBranch)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    var rec = { id: (input && input.id) || H.uid(), name: name, ph: H.nm(input.ph || ""), email: email, role: input.role || "", salary: H.num(input.salary), joinDate: input.joinDate || "", active: input.active !== false, branchId: empBranch };
    var before = ex ? H.clone(ex) : null;
    var wasActive = before ? before.active !== false : true;
    return put("employees", rec).then(function () { return before ? logEdit("employees", before, rec) : logCreate("employees", rec); })
      .then(function () {
        /* v1.0.5 (#14b): কর্মী বন্ধ (inactive) হলে সংযুক্ত অ্যাক্সেসও বন্ধ। */
        if (wasActive && rec.active === false) {
          var m = memberForEmployee(rec.id);
          if (m && m.role !== "owner" && m.enabled !== false) {
            return setMemberEnabled(m.uid, false).then(function () {
              emit("change", { op: "addEmployee" });
              return { ok: true, warnings: [], employee: rec, accessDisabled: true };
            });
          }
        }
        emit("change", { op: "addEmployee" });
        return { ok: true, warnings: [], employee: rec };
      });
  }
  function setEmployeeActive(id, active) {
    var e = employeeById(id);
    if (!e) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "কর্মচারী পাওয়া যায়নি।" }], warnings: [] });
    return addEmployee({ id: e.id, name: e.name, ph: e.ph || "", email: e.email || "", role: e.role || "", salary: e.salary, joinDate: e.joinDate || "", active: !!active, branchId: e.branchId });
  }
  function addPayroll(input) {
    var _emp = (D.employees || []).find(function (x) { return x.id === input.employeeId; });
    if (_emp && !canBranch(H.branchOf(_emp))) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই কর্মচারী অন্য শাখার — এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    /* v1.0.26: বেতন যে শাখায় যাবে, সেখানেও অনুমতি লাগবে */
    if (input.branchId !== undefined && input.branchId && !canBranch(input.branchId)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    var v = validateOrFail(Object.assign({ kind: "payroll" }, input));
    if (!v.ok) return Promise.resolve(v);
    /* v1.0.16 (#11): একই মাসে দ্বিতীয় বেতন — শক্ত নিশ্চিতকরণ ছাড়া নয় */
    var cn = confirmNeeded(v, input); if (cn) return Promise.resolve(cn);
    var built = H.buildPayroll(D, input);
    if (!(built.payroll.amount > 0)) return Promise.resolve({ ok: false, errors: [{ code: "bad-amount", msg: "বেতনের অঙ্ক দিন।" }], warnings: [] });
    return syncRecords([{ k: "payroll", record: built.payroll }, { k: "e", record: built.expense }].concat(built.tx ? [{ k: "t", record: built.tx }] : []))
      .then(function () { return logCreate("payroll", built.payroll); })
      .then(function () { emit("change", { op: "addPayroll" }); return storageFail() || { ok: true, warnings: v.warnings, payroll: built.payroll }; });
  }
  /* v1.0.26: বেতন এডিট — শাখা বদলসহ; সংযুক্ত খরচ ও লেনদেন একই
   * (নির্ধারিত) আইডিতে নতুন করে বসে, তাই টাকার হিসাব মিলে থাকে। */
  function editPayroll(id, input) {
    input = input || {};
    var pr = (D.payroll || []).find(function (x) { return x.id === id; });
    if (!pr) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "বেতনের রেকর্ড পাওয়া যায়নি।" }], warnings: [] });
    if (!canBranch(H.branchOf(pr))) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই বেতন অন্য শাখার — এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    var newBranch = input.branchId !== undefined && input.branchId ? input.branchId : H.branchOf(pr);
    if (!canBranch(newBranch)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    var newD = input.d || pr.d;
    if (H.isMonthLocked(D, newD) || H.isMonthLocked(D, pr.d)) return Promise.resolve({ ok: false, errors: [{ code: "month-locked", msg: "লক করা মাসের বেতন বদলানো যাবে না।" }], warnings: [] });
    var before = H.clone(pr);
    var baseAmt = input.amount !== undefined ? H.num(input.amount) : (H.num(pr.amount) - H.num(pr.bonus) + H.num(pr.deduction));
    var built = H.buildPayroll(D, {
      id: pr.id, employeeId: pr.employeeId, employeeName: pr.employeeName,
      month: input.month || pr.month, d: newD, amount: baseAmt,
      bonus: input.bonus !== undefined ? H.num(input.bonus) : H.num(pr.bonus),
      deduction: input.deduction !== undefined ? H.num(input.deduction) : H.num(pr.deduction),
      medium: input.medium || pr.medium, note: input.note !== undefined ? input.note : pr.note, branchId: newBranch
    });
    if (!(built.payroll.amount > 0)) return Promise.resolve({ ok: false, errors: [{ code: "bad-amount", msg: "বেতনের অঙ্ক দিন।" }], warnings: [] });
    var jobs = [put("payroll", built.payroll), put("e", built.expense)];
    if (built.tx) jobs.push(put("t", built.tx));
    return Promise.all(jobs).then(function () { return logEdit("payroll", before, built.payroll); })
      .then(function () { emit("change", { op: "editPayroll" }); return storageFail() || { ok: true, warnings: [], payroll: built.payroll }; });
  }
  function addCheque(input) {
    /* v1.0.26: চেকের শাখায় অনুমতি লাগবে */
    if (!canBranch(input.branchId || activeBranch())) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    var v = validateOrFail(Object.assign({ kind: "cheque" }, input));
    if (!v.ok) return Promise.resolve(v);
    var rec = {
      id: input.id || H.uid(), d: input.d || H.todayStr(), dueDate: input.dueDate || "", amount: H.round2(H.num(input.amount)),
      dir: input.dir === "out" ? "out" : "in", party: H.nm(input.party || ""), ph: H.nm(input.ph || ""),
      bank: H.nm(input.bank || ""), no: H.nm(input.no || ""), status: "pending",
      refKind: input.refKind || "", refId: input.refId || "", branchId: input.branchId || activeBranch(), note: H.nm(input.note || "")
    };
    return put("cheques", rec).then(function () { return logCreate("cheques", rec); })
      .then(function () { emit("change", { op: "addCheque" }); return { ok: true, warnings: v.warnings, cheque: rec }; });
  }
  function clearCheque(id, input) {
    input = input || {};
    var c = (D.cheques || []).find(function (x) { return x.id === id; });
    if (!c) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "চেক পাওয়া যায়নি।" }], warnings: [] });
    if (!canBranch(c.branchId)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই চেক অন্য শাখার — এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    if (c.status === "cleared") return Promise.resolve({ ok: false, errors: [{ code: "already", msg: "চেকটি আগেই ক্লিয়ার হয়েছে।" }], warnings: [] });
    var date = input.d || c.dueDate || H.todayStr();
    if (H.isMonthLocked(D, date)) return Promise.resolve({ ok: false, errors: [{ code: "month-locked", msg: H.monthOf(date) + " মাস লক করা আছে।" }], warnings: [] });
    var tx = H.buildChequeClearTx(D, c, input);
    c.status = "cleared"; c.clearedDate = date; if (tx) c.txId = tx.id;
    var jobs = [put("cheques", c)]; if (tx) jobs.push(put("t", tx));
    return Promise.all(jobs).then(function () { return logHistory("এডিট", { k: "cheques", ent: "চেক", ref: c.no || c.party, ch: [["অবস্থা", "বাকি", "ক্লিয়ার"]] }); })
      .then(function () { emit("change", { op: "clearCheque" }); return { ok: true, warnings: [], cheque: c, tx: tx }; });
  }
  function bounceCheque(id) {
    var c = (D.cheques || []).find(function (x) { return x.id === id; });
    if (!c) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "চেক পাওয়া যায়নি।" }], warnings: [] });
    if (!canBranch(c.branchId)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই চেক অন্য শাখার — এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    /* ক্লিয়ার হওয়ার পর বাউন্স হলে ক্লিয়ারিং লেনদেন ফেরত নেওয়া হয় — নাহলে বকেয়া/ব্যালেন্স ভুল থেকে যাবে */
    var jobs = [];
    if (c.txId) {
      var ti = D.t.findIndex(function (x) { return x.id === c.txId; });
      if (ti >= 0) { var tx = D.t[ti]; D.t.splice(ti, 1); jobs.push(cdel("t", tx.id)); }
      c.txId = "";
    }
    c.status = "bounced";
    jobs.push(put("cheques", c));
    return Promise.all(jobs).then(function () { return logHistory("এডিট", { k: "cheques", ent: "চেক", ref: c.no || c.party, ch: [["অবস্থা", "ক্লিয়ার/বাকি", "বাউন্স"]] }); })
      .then(function () { emit("change", { op: "bounceCheque" }); return { ok: true, warnings: [], cheque: c }; });
  }
  /* v1.0.26: চেক এডিট — শাখা বদলসহ। ক্লিয়ার হওয়া চেকের শাখা/অঙ্ক/
   * দিক বদলালে ক্লিয়ারিং লেনদেনও সঙ্গে সরে (একই আইডিতে নতুন করে
   * বসে); লক করা মাসে ক্লিয়ারিং লেনদেন বদলানো যাবে না। */
  function editCheque(id, input) {
    input = input || {};
    var c = (D.cheques || []).find(function (x) { return x.id === id; });
    if (!c) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "চেক পাওয়া যায়নি।" }], warnings: [] });
    if (!canBranch(c.branchId)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই চেক অন্য শাখার — এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    var newBranch = input.branchId !== undefined && input.branchId ? input.branchId : c.branchId;
    if (!canBranch(newBranch)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    var before = H.clone(c);
    if (input.d !== undefined) c.d = input.d || c.d;
    if (input.dueDate !== undefined) c.dueDate = input.dueDate || "";
    if (input.amount !== undefined) c.amount = H.round2(H.num(input.amount));
    if (input.dir !== undefined) c.dir = input.dir === "out" ? "out" : "in";
    if (input.party !== undefined) c.party = H.nm(input.party || "");
    if (input.ph !== undefined) c.ph = H.nm(input.ph || "");
    if (input.bank !== undefined) c.bank = H.nm(input.bank || "");
    if (input.no !== undefined) c.no = H.nm(input.no || "");
    if (input.note !== undefined) c.note = H.nm(input.note || "");
    c.branchId = newBranch;
    if (!(c.amount > 0)) { Object.assign(c, before); return Promise.resolve({ ok: false, errors: [{ code: "bad-amount", msg: "চেকের টাকার অঙ্ক দিন।" }], warnings: [] }); }
    var jobs = [put("cheques", c)];
    if (c.status === "cleared" && c.txId) {
      var oldTx = (D.t || []).find(function (x) { return x.id === c.txId; });
      if (oldTx) {
        if (H.isMonthLocked(D, oldTx.d)) { Object.assign(c, before); return Promise.resolve({ ok: false, errors: [{ code: "month-locked", msg: "লক করা মাসের ক্লিয়ারিং লেনদেন বদলানো যাবে না।" }], warnings: [] }); }
        var newTx = H.buildChequeClearTx(D, c, { d: oldTx.d, medium: oldTx.m });
        newTx.id = oldTx.id;
        jobs.push(put("t", newTx));
      }
    }
    return Promise.all(jobs).then(function () { return logEdit("cheques", before, c); })
      .then(function () { emit("change", { op: "editCheque" }); return { ok: true, warnings: [], cheque: c }; });
  }
  function addQuotation(input) {
    /* v1.0.26: কোটেশনের শাখায় অনুমতি লাগবে */
    if (input.branchId && !canBranch(input.branchId)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    var v = validateOrFail(Object.assign({ kind: "quotation" }, input));
    if (!v.ok) return Promise.resolve(v);
    var q = H.buildQuotation(D, input, { code: myCode() });
    return put("quotations", q).then(function () { return logCreate("quotations", q); })
      .then(function () { emit("change", { op: "addQuotation" }); return { ok: true, warnings: v.warnings, quotation: q }; });
  }
  var CONVERTING = {};
  function convertQuotation(id, saleInput) {
    var q = (D.quotations || []).find(function (x) { return x.id === id; });
    if (!q) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "কোটেশন পাওয়া যায়নি।" }], warnings: [] });
    var bd = branchDeny(q); if (bd) return Promise.resolve(bd);
    /* v1.0.16 (#16): আগেই রূপান্তরিত কোটেশন আবার বিক্রি হবে না */
    if (q.status === "converted" || q.convertedSaleId || CONVERTING[id]) {
      return Promise.resolve({ ok: false, errors: [{ code: "already-converted", msg: "এই কোটেশন আগেই বিক্রয়ে রূপান্তরিত হয়েছে — আবার রূপান্তর করা যাবে না।" }], warnings: [] });
    }
    CONVERTING[id] = 1;
    var input = Object.assign(H.quotationToSaleInput(q), saleInput || {});
    return addSale(input).then(function (res) {
      delete CONVERTING[id];
      if (!res.ok) return res;
      q.status = "converted"; q.convertedSaleId = res.invoice.id;
      return put("quotations", q).then(function () { return { ok: true, warnings: res.warnings, invoice: res.invoice, quotation: q }; });
    }).catch(function (e) { delete CONVERTING[id]; throw e; });
  }
  /* v1.0.26: কোটেশন এডিট — শাখা বদলসহ। বিক্রয়ে রূপান্তরিত কোটেশন
   * এডিট হবে না (বিক্রয় বিল থেকে শাখা বদলাতে হবে)। */
  function editQuotation(id, input) {
    input = input || {};
    var q = (D.quotations || []).find(function (x) { return x.id === id; });
    if (!q) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "কোটেশন পাওয়া যায়নি।" }], warnings: [] });
    var bd = branchDeny(q); if (bd) return Promise.resolve(bd);
    if (q.status === "converted" || q.convertedSaleId) return Promise.resolve({ ok: false, errors: [{ code: "already-converted", msg: "এই কোটেশন বিক্রয়ে রূপান্তরিত হয়েছে — শাখা বদলাতে বিক্রয় বিল এডিট করুন।" }], warnings: [] });
    var newBranch = input.branchId !== undefined && input.branchId ? input.branchId : H.branchOf(q);
    if (!canBranch(newBranch)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    var merged = {
      id: q.id, no: q.no, d: input.d || q.d, who: input.who !== undefined ? input.who : q.who,
      ph: input.ph !== undefined ? input.ph : q.ph, ad: input.ad !== undefined ? input.ad : q.ad,
      items: input.items !== undefined ? input.items : q.items, costs: q.costs,
      dc: input.dc !== undefined ? input.dc : (input.dv !== undefined ? undefined : q.dc),
      dv: input.dv, du: input.du, dlv: input.dlv !== undefined ? input.dlv : q.dlv,
      validTill: input.validTill !== undefined ? input.validTill : q.validTill,
      note: input.note !== undefined ? input.note : q.note, branchId: newBranch
    };
    var v = validateOrFail(Object.assign({ kind: "quotation" }, merged));
    if (!v.ok) return Promise.resolve(v);
    var before = H.clone(q);
    var built = H.buildQuotation(D, merged, { code: myCode() });
    built.status = q.status || "open";
    Object.assign(q, built);
    return put("quotations", q).then(function () { return logEdit("quotations", before, q); })
      .then(function () { emit("change", { op: "editQuotation" }); return { ok: true, warnings: v.warnings, quotation: q }; });
  }
  function addChallan(input) {
    /* v1.0.26: চালানের শাখায় অনুমতি লাগবে */
    if (input.branchId && !canBranch(input.branchId)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    var v = validateOrFail(Object.assign({ kind: "challan" }, input));
    if (!v.ok) return Promise.resolve(v);
    var c = H.buildChallan(D, input, { code: myCode() });
    return put("challans", c).then(function () { return logCreate("challans", c); })
      .then(function () { emit("change", { op: "addChallan" }); return { ok: true, warnings: v.warnings, challan: c }; });
  }
  /* v1.0.26: চালান এডিট — শাখা বদলসহ */
  function editChallan(id, input) {
    input = input || {};
    var c = (D.challans || []).find(function (x) { return x.id === id; });
    if (!c) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "চালান পাওয়া যায়নি।" }], warnings: [] });
    var bd = branchDeny(c); if (bd) return Promise.resolve(bd);
    var newBranch = input.branchId !== undefined && input.branchId ? input.branchId : H.branchOf(c);
    if (!canBranch(newBranch)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    var merged = {
      id: c.id, no: c.no, d: input.d || c.d, who: input.who !== undefined ? input.who : c.who,
      ph: input.ph !== undefined ? input.ph : c.ph, ad: input.ad !== undefined ? input.ad : c.ad,
      items: input.items !== undefined ? input.items : c.items,
      refSaleId: input.refSaleId !== undefined ? input.refSaleId : c.refSaleId,
      refNo: input.refNo !== undefined ? input.refNo : c.refNo,
      status: input.status !== undefined ? input.status : c.status,
      note: input.note !== undefined ? input.note : c.note, branchId: newBranch
    };
    var v = validateOrFail(Object.assign({ kind: "challan" }, merged));
    if (!v.ok) return Promise.resolve(v);
    var before = H.clone(c);
    Object.assign(c, H.buildChallan(D, merged, { code: myCode() }));
    return put("challans", c).then(function () { return logEdit("challans", before, c); })
      .then(function () { emit("change", { op: "editChallan" }); return { ok: true, warnings: v.warnings, challan: c }; });
  }
  function addPurchaseOrder(input) {
    /* v1.0.26: ক্রয় অর্ডারের শাখায় অনুমতি লাগবে */
    if (input.branchId && !canBranch(input.branchId)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    var v = validateOrFail(Object.assign({ kind: "purchaseOrder" }, input));
    if (!v.ok) return Promise.resolve(v);
    var po = H.buildPurchaseOrder(D, input, { code: myCode() });
    return put("purchaseOrders", po).then(function () { return logCreate("purchaseOrders", po); })
      .then(function () { emit("change", { op: "addPurchaseOrder" }); return { ok: true, warnings: v.warnings, purchaseOrder: po }; });
  }
  /* v1.0.26: ক্রয় অর্ডার এডিট — শাখা বদলসহ। আগেই পাওয়া মালের ক্রয়
   * বিল আগের শাখাতেই থাকে; শাখা বদল পরের প্রাপ্তিতে প্রযোজ্য। */
  function editPurchaseOrder(id, input) {
    input = input || {};
    var po = (D.purchaseOrders || []).find(function (x) { return x.id === id; });
    if (!po) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "ক্রয় অর্ডার পাওয়া যায়নি।" }], warnings: [] });
    var bd = branchDeny(po); if (bd) return Promise.resolve(bd);
    var newBranch = input.branchId !== undefined && input.branchId ? input.branchId : H.branchOf(po);
    if (!canBranch(newBranch)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    var merged = {
      id: po.id, no: po.no, d: input.d || po.d, who: input.who !== undefined ? input.who : po.who,
      ph: input.ph !== undefined ? input.ph : po.ph, ad: input.ad !== undefined ? input.ad : po.ad,
      items: input.items !== undefined ? input.items : po.items,
      expectedDate: input.expectedDate !== undefined ? input.expectedDate : po.expectedDate,
      note: input.note !== undefined ? input.note : po.note, branchId: newBranch
    };
    var v = validateOrFail(Object.assign({ kind: "purchaseOrder" }, merged));
    if (!v.ok) return Promise.resolve(v);
    var before = H.clone(po);
    var built = H.buildPurchaseOrder(D, merged, { code: myCode() });
    built.received = po.received || [];
    built.status = po.status === "cancelled" ? "cancelled" : H.poStatus(built);
    Object.assign(po, built);
    return put("purchaseOrders", po).then(function () { return logEdit("purchaseOrders", before, po); })
      .then(function () { emit("change", { op: "editPurchaseOrder" }); return { ok: true, warnings: v.warnings, purchaseOrder: po }; });
  }
  function receivePurchaseOrder(poId, purchaseInput) {
    var po = (D.purchaseOrders || []).find(function (x) { return x.id === poId; });
    if (!po) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "ক্রয় অর্ডার পাওয়া যায়নি।" }], warnings: [] });
    var input = Object.assign({ who: po.who, ph: po.ph, ad: po.ad, branchId: H.branchOf(po) }, purchaseInput || {});
    /* v1.0.6: মাল পাওয়ার লাইনে মেয়াদ না থাকলে PO লাইন/পণ্যের মেয়াদ থেকে বসে */
    input.items = (input.items || []).map(function (x) {
      if (x.exp) return x;
      var pol = (po.items || []).find(function (y) { return H.nk(y.i) === H.nk(x.i); });
      var pr = H.prod(D, x.i);
      var exp = (pol && pol.exp) || (pr && pr.expiryDate) || "";
      return exp ? Object.assign({}, x, { exp: exp, bt: x.bt || (pol && pol.bt) || "" }) : x;
    });
    return addPurchase(input).then(function (res) {
      if (!res.ok) return res;
      po.received = po.received || [];
      po.received.push({ purchaseId: res.invoice.id, d: res.invoice.d, items: (res.invoice.items || []).map(function (x) { return { i: x.i, q: x.q }; }) });
      po.status = H.poStatus(po);
      return put("purchaseOrders", po).then(function () { return { ok: true, warnings: res.warnings, invoice: res.invoice, purchaseOrder: po }; });
    });
  }
  function addStockCount(input) {
    /* v1.0.26: গণনার শাখায় অনুমতি লাগবে */
    if (!canBranch(input.branchId || activeBranch())) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    var rec = {
      id: input.id || H.uid(), no: input.no || H.nextNo(D, "sc", myCode()), d: input.d || H.todayStr(),
      branchId: input.branchId || activeBranch(), status: "draft", note: H.nm(input.note || ""),
      lines: (input.lines || []).map(function (l) { return { i: H.canon(l.i, H.prodNames(D)), actual: H.num(l.actual) }; }).filter(function (l) { return l.i; }),
      by: currentUserName()
    };
    return put("stockCounts", rec).then(function () { return logCreate("stockCounts", rec); })
      .then(function () { emit("change", { op: "addStockCount" }); return { ok: true, warnings: [], stockCount: rec, diff: H.stockCountDiff(D, rec) }; });
  }
  function applyStockCountOp(id) {
    var sc = (D.stockCounts || []).find(function (x) { return x.id === id; });
    if (!sc) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "স্টক গণনা পাওয়া যায়নি।" }], warnings: [] });
    if (!canBranch(sc.branchId)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই গণনা অন্য শাখার — এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    if (sc.status === "applied") return Promise.resolve({ ok: false, errors: [{ code: "already", msg: "এই গণনা আগেই প্রয়োগ করা হয়েছে।" }], warnings: [] });
    if (H.isMonthLocked(D, sc.d)) return Promise.resolve({ ok: false, errors: [{ code: "month-locked", msg: H.monthOf(sc.d) + " মাস লক করা আছে।" }], warnings: [] });
    var res = H.applyStockCount(D, sc);
    var jobs = [put("stockCounts", sc)];
    res.adjustments.forEach(function (a) { jobs.push(cput("a", a)); });
    lsave();
    return Promise.all(jobs).then(function () { return logHistory("এডিট", { k: "stockCounts", ent: "স্টক গণনা", ref: sc.no, ch: [["অবস্থা", "খসড়া", "প্রয়োগ করা"]] }); })
      .then(function () { emit("change", { op: "applyStockCount" }); return { ok: true, warnings: [], stockCount: sc, adjustments: res.adjustments, diff: res.diff }; });
  }
  /* v1.0.26: স্টক গণনার শাখা বদল — খসড়া হলে শুধু গণনা সরে (পার্থক্য
   * নতুন শাখার স্টকে আবার হিসাব হয়); প্রয়োগ করা হলে এই গণনা থেকে
   * তৈরি সমন্বয়গুলোও (sc লিংক) সঙ্গে সরে। */
  function moveStockCountBranch(id, branchId) {
    var sc = (D.stockCounts || []).find(function (x) { return x.id === id; });
    if (!sc) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "স্টক গণনা পাওয়া যায়নি।" }], warnings: [] });
    if (!canBranch(sc.branchId)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই গণনা অন্য শাখার — এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    if (!branchId || !H.branchesOf(D).some(function (b) { return b.id === branchId; })) return Promise.resolve({ ok: false, errors: [{ code: "bad-branch", msg: "সঠিক শাখা বাছুন।" }], warnings: [] });
    if (!canBranch(branchId)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    if (H.isMonthLocked(D, sc.d)) return Promise.resolve({ ok: false, errors: [{ code: "month-locked", msg: H.monthOf(sc.d) + " মাস লক করা আছে।" }], warnings: [] });
    var before = H.clone(sc);
    sc.branchId = branchId;
    var jobs = [put("stockCounts", sc)];
    var moved = 0;
    if (sc.status === "applied") {
      (D.a || []).forEach(function (a) {
        if (a.sc === sc.id && a.branchId !== branchId) { a.branchId = branchId; moved++; jobs.push(put("a", a)); }
      });
    }
    return Promise.all(jobs).then(function () { return logEdit("stockCounts", before, sc); })
      .then(function () { emit("change", { op: "moveStockCountBranch" }); return { ok: true, warnings: [], stockCount: sc, movedAdjustments: moved }; });
  }
  function convertWebOrder(id, saleInput) {
    var wo = (D.webOrders || []).find(function (x) { return x.id === id; });
    if (!wo) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "ওয়েবসাইট অর্ডার পাওয়া যায়নি।" }], warnings: [] });
    if (wo.status === "converted") return Promise.resolve({ ok: false, errors: [{ code: "already", msg: "এই অর্ডার আগেই বিক্রয়ে রূপান্তরিত হয়েছে।" }], warnings: [] });
    /* v1.0.17 (#2): সীমাবদ্ধ সদস্য শুধু নিজের শাখার অর্ডার রূপান্তর
     * করতে পারবেন; শাখা-বসানো-হয়নি অর্ডার মালিক/সব-শাখা সদস্যের। */
    if (!H.webOrderInScope(wo, allowedBranchIds())) {
      return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: H.webOrderBranch(wo) ? "এই ওয়েবসাইট অর্ডার অন্য শাখার (" + H.branchName(D, H.webOrderBranch(wo)) + ") — এই শাখায় কাজের অনুমতি নেই।" : "এই ওয়েবসাইট অর্ডারে এখনো শাখা বসানো হয়নি — মালিক শাখা বসালে তারপর রূপান্তর করা যাবে।" }], warnings: [] });
    }
    if (saleInput && saleInput.branchId && !canBranch(saleInput.branchId)) {
      return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    }
    var input = Object.assign(H.webOrderSaleInput(wo), saleInput || {});
    return addSale(input).then(function (res) {
      if (!res.ok) return res;
      wo.status = "converted"; wo.saleId = res.invoice.id; wo.branchId = res.invoice.branchId;
      return put("webOrders", wo).then(function () { return { ok: true, warnings: res.warnings, invoice: res.invoice, webOrder: wo }; });
    });
  }
  /* v1.0.17 (#2): ওয়েব অর্ডারে শাখা বসানো — মালিক/সব-শাখা সদস্যের কাজ
   * (আমদানি/বসানোর প্রবাহ মালিকের জন্য আগের মতোই)। শাখা বসালে ওই
   * শাখার সীমাবদ্ধ সদস্য অর্ডারটি দেখতে ও রূপান্তর করতে পারবেন। */
  function assignWebOrderBranch(id, branchId) {
    var wo = (D.webOrders || []).find(function (x) { return x.id === id; });
    if (!wo) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "ওয়েবসাইট অর্ডার পাওয়া যায়নি।" }], warnings: [] });
    if (allowedBranchIds() !== null) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "শাখা বসানোর অনুমতি শুধু মালিক/সব-শাখা সদস্যের।" }], warnings: [] });
    if (!branchId || !H.branchesOf(D).some(function (b) { return b.id === branchId; })) return Promise.resolve({ ok: false, errors: [{ code: "bad-branch", msg: "সঠিক শাখা বাছুন।" }], warnings: [] });
    var oldBranch = H.webOrderBranch(wo);
    wo.branchId = branchId;
    return put("webOrders", wo).then(function () {
      return logHistory("এডিট", { k: "webOrders", ref: String(wo.extId || wo.id), ch: [["শাখা", oldBranch ? H.branchName(D, oldBranch) : "বসানো হয়নি", H.branchName(D, branchId)]], branchId: branchId });
    }).then(function () { emit("change", { op: "assignWebOrderBranch" }); return { ok: true, warnings: [], webOrder: wo }; });
  }
  function lockMonth(month) {
    if (!/^\d{4}-\d{2}$/.test(month || "")) return Promise.resolve({ ok: false, errors: [{ code: "bad-month", msg: "মাস সঠিক নয় (YYYY-MM)।" }], warnings: [] });
    if (!canWriteCfg()) return Promise.resolve({ ok: false, errors: [{ code: "no-permission", msg: "মাস লক শুধু মালিক বদলাতে পারবেন।" }], warnings: [] });
    if (H.lockedMonthSet(D)[month]) return Promise.resolve({ ok: true, warnings: [], already: true });
    D.lockedMonths.push(month); D.lockedMonths.sort();
    return saveSettings().then(function () { return logHistory("লক", { ent: "মাস লক", ref: month }); })
      .then(function () { emit("change", { op: "lockMonth" }); return { ok: true, warnings: [] }; });
  }
  function unlockMonth(month) {
    if (!canWriteCfg()) return Promise.resolve({ ok: false, errors: [{ code: "no-permission", msg: "মাস লক শুধু মালিক বদলাতে পারবেন।" }], warnings: [] });
    if (H.isYearClosed(D, +String(month).slice(0, 4))) return Promise.resolve({ ok: false, errors: [{ code: "year-closed", msg: "বছর বন্ধ করা আছে; আগে বছর খুলতে হবে।" }], warnings: [] });
    D.lockedMonths = (D.lockedMonths || []).filter(function (x) { return (typeof x === "string" ? x : x.m) !== month; });
    return saveSettings().then(function () { return logHistory("আনলক", { ent: "মাস লক", ref: month }); })
      .then(function () { emit("change", { op: "unlockMonth" }); return { ok: true, warnings: [] }; });
  }
  function closeYear(year, opts) {
    opts = opts || {};
    year = +year;
    if (!canWriteCfg()) return Promise.resolve({ ok: false, errors: [{ code: "no-permission", msg: "বছর বন্ধ শুধু মালিক করতে পারবেন।" }], warnings: [] });
    if (H.isYearClosed(D, year)) return Promise.resolve({ ok: false, errors: [{ code: "already", msg: "এই বছর আগেই বন্ধ করা হয়েছে।" }], warnings: [] });
    var curYear = +H.todayStr().slice(0, 4);
    if (year >= curYear && !opts.force) return Promise.resolve({ ok: false, errors: [{ code: "future-year", msg: "চলতি বা ভবিষ্যৎ বছর বন্ধ করা যাবে না।" }], warnings: [] });
    var closing = H.buildYearClosing(D, year, currentUserName(), opts);
    for (var m = 1; m <= 12; m++) {
      var mon = year + "-" + String(m).padStart(2, "0");
      if (!H.lockedMonthSet(D)[mon]) D.lockedMonths.push(mon);
    }
    D.lockedMonths.sort();
    return put("yearClosings", closing).then(function () { return saveSettings(); })
      .then(function () { return logHistory("বছর বন্ধ", { ent: "বছর শেষের হিসাব", ref: String(year) }); })
      .then(function () { emit("change", { op: "closeYear" }); return { ok: true, warnings: [], closing: closing }; });
  }
  function recordInstallmentPayment(fundId, payment) {
    var f = (D.n || []).find(function (x) { return x.id === fundId; });
    if (!f) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "ঋণের এন্ট্রি পাওয়া যায়নি।" }], warnings: [] });
    /* v1.0.17 (#1): অন্য শাখার ঋণে কিস্তি লেখা যাবে না (বদলের আগেই বাধা) */
    var bdI = branchDenyMsg(H.branchOf(f), "এই ঋণ-বিনিয়োগের এন্ট্রি অন্য শাখার (" + H.branchName(D, H.branchOf(f)) + ") — এই শাখায় কাজের অনুমতি নেই।"); if (bdI) return Promise.resolve(bdI);
    f.inst = f.inst || { count: 0, paid: [] };
    f.inst.paid = f.inst.paid || [];
    var pay = { d: payment.d || H.todayStr(), a: H.round2(H.num(payment.a)), m: H.mediumKey(D, payment.m || f.m) };
    f.inst.paid.push(pay);
    var isLoan = f.ty === "loan";
    var repayment = { d: pay.d, pt: f.pt || "", ty: isLoan ? "loanr" : "invr", m: pay.m, a: pay.a, int: H.round2(H.num(payment.int)), n: payment.n || "কিস্তি পরিশোধ", branchId: H.branchOf(f) };
    return put("n", f).then(function () { return saveFund(repayment); })
      .then(function (res) { emit("change", { op: "installmentPayment" }); return { ok: res.ok, warnings: res.warnings || [], schedule: H.installmentSchedule(f), repayment: res.fund }; });
  }

  /* ======================================================================
   * Firebase সিঙ্ক (MULTI মোড — পুরনো startMulti/startData হুবহু)
   * ==================================================================== */
  function fbErr(e) {
    var c = (e && e.code) || "";
    var map = { "auth/wrong-password": "পাসওয়ার্ড ভুল।", "auth/invalid-credential": "ইমেইল বা পাসওয়ার্ড ভুল।", "auth/invalid-login-credentials": "ইমেইল বা পাসওয়ার্ড ভুল।", "auth/user-disabled": "এই অ্যাকাউন্টটি বন্ধ করা হয়েছে।", "auth/user-not-found": "এই ইমেইলে কোনো অ্যাকাউন্ট নেই।", "auth/invalid-email": "ইমেইলটি সঠিক নয়।", "auth/email-already-in-use": "এই ইমেইল আগে থেকেই ব্যবহার হচ্ছে।", "auth/weak-password": "পাসওয়ার্ড অন্তত ৬ অক্ষরের দিন।", "auth/network-request-failed": "ইন্টারনেট সংযোগ নেই।", "auth/too-many-requests": "অনেকবার ভুল হয়েছে। কিছুক্ষণ পরে চেষ্টা করুন।", "auth/operation-not-allowed": "Firebase-এ Email/Password লগইন চালু করা হয়নি।", "auth/requires-recent-login": "নিরাপত্তার জন্য লগআউট করে আবার লগইন করে চেষ্টা করুন।", "permission-denied": "অনুমতি নেই (সার্ভারের নিয়মে আটকে গেছে)।" };
    return map[c] || ("ত্রুটি: " + (c || (e && e.message) || "অজানা"));
  }
  /* v1.0.27 নিরাপত্তা নিয়ম (F-03/F-04 আংশিক/F-08):
   * - l_ (ইতিহাস) ডক update শুধু uid-মালিক; create-এ actorUid থাকলে
   *   তা লগইন করা ব্যবহারকারীর uid-এর সঙ্গে মিলতে হবে (জাল ইতিহাস নয়)।
   * - zz_settings_main / zz_lockedMonths_main মোছা সবার জন্য বন্ধ।
   * - ডকে m (মাস) থাকলে লক-করা মাসে লেখা বন্ধ (মালিক/cfg ছাড়া);
   *   br (শাখা) থাকলে শাখা-সীমার বাইরে লেখা বন্ধ (মালিক ছাড়া)।
   *   m/br না থাকা পুরনো ডক আগের মতোই চলে (মিশ্র-সংস্করণ নিরাপদ)।
   * v1.0.29 (গ১): zz_categories_/zz_brands_ ডকের লেখা স্টক-অধিকারে
   * (me().w.get('stock')) — মালিককে এই নিয়ম একবার Publish করতে হবে;
   * তার আগে মালিকের রেজিস্ট্রি-লেখা চলবে, কর্মীরটা আটকাবে।
   * - F-02 (পড়া এলাকা/শাখা অনুযায়ী ভাগ করা) এই ধাপে করা হয়নি:
   *   সিঙ্কের কাঠামো সব ডক নামায় — ভাগ করতে হলে সিঙ্ক নতুন করে
   *   সাজাতে হবে (আলাদা বড় কাজ)। তার বদলে সেটিংস ডক থেকে গোপন
   *   তথ্য (PIN হ্যাশ) সরানো হয়েছে (F-06), তাই পড়া খোলা থাকলেও
   *   PIN আর ফাঁস হয় না। */
  function rulesText(uid) {
    var oldKinds = [["s", "s"], ["p", "p"], ["r", "r"], ["e", "e"], ["t", "t"], ["a", "a"], ["h", "h"], ["k", "k"], ["f", "f"], ["g", "g"], ["n", "n"], ["u", "u"], ["x", "x"], ["l", "l"]];
    /* v1.0.14: zz_ ডকে রাখা kind-এর তালিকা engine-এর NEW_KEYS থেকে সরাসরি
     * (একটাই সত্যের উৎস) — হাতে-লেখা তালিকায় dsettle/cashClosings বাদ পড়ায়
     * অন্য লগইন থেকে ওই লেখা সার্ভারে আটকে যেত। বাদ: lockedMonths (একক ডক
     * zz_lockedMonths_main, নিচে আলাদা ধারা), users (members কালেকশন),
     * history (l_ ডকে থাকে, oldKinds-এ আছে)। */
    var zzSkip = { lockedMonths: 1, users: 1, history: 1 };
    var newKinds = H.NEW_KEYS.filter(function (k) { return !zzSkip[k]; });
    var okOld = oldKinds.map(function (pair) { return "(id.matches('" + pair[0] + "_.*') && me().w.get('" + pair[1] + "', false))"; });
    /* v1.0.29 (গ১): categories/brands-এর লেখার অধিকার স্টক-লেখা থেকে
     * (w-তে "stock" চাবি থাকে, AREA_W দেখুন) — স্টক লিখতে পারা কর্মী
     * পণ্য যোগের সময় নতুন ক্যাটাগরি/ব্র্যান্ডও যোগ করতে পারবেন।
     * মালিক/owner-রোল আগের মতোই সব পারে। এই নিয়ম Publish না করা
     * পর্যন্ত কর্মীর রেজিস্ট্রি-লেখা সার্ভারে আটকাবে (মালিকের চলবে)। */
    var okNew = newKinds.map(function (k) {
      var wkey = (k === "categories" || k === "brands") ? "stock" : k;
      return "(id.matches('zz_" + k + "_.*') && me().w.get('" + wkey + "', false))";
    });
    var ok = okOld.concat(okNew).join(" ||\n          ");
    return "rules_version = '2';\n" +
      "// Confidence Hisab নিরাপত্তা নিয়ম v1.0.33\n" +
      "// v1.0.31: blocked কালেকশন — কর্মীর আটকানো এন্ট্রির রিপোর্ট;\n" +
      "// কর্মী শুধু যোগ করতে পারেন, পড়া/সিদ্ধান্ত শুধু মালিকের।\n" +
      "// নোট: পড়া সব সদস্যের জন্য খোলা (সিঙ্কের কাঠামো সব ডক নামায় —\n" +
      "// এলাকা/শাখা অনুযায়ী পড়া ভাগ করা আলাদা বড় কাজ, পরে হবে)।\n" +
      "// সেটিংস ডকে আর PIN হ্যাশ থাকে না (PIN ডিভাইস-স্থানীয়)।\n" +
      "service cloud.firestore {\n" +
      "  match /databases/{database}/documents {\n" +
      "    match /shops/{shop} {\n" +
      "      function isOwner() { return request.auth != null && request.auth.uid == '" + uid + "'; }\n" +
      "      function mref() { return /databases/$(database)/documents/shops/$(shop)/members/$(request.auth.uid); }\n" +
      "      function me() { return get(mref()).data; }\n" +
      "      function isMember() { return request.auth != null && (isOwner() || (exists(mref()) && me().enabled == true)); }\n" +
      "      function isRoleOwner() { return exists(mref()) && me().get('enabled', false) == true && me().get('role', '') == 'owner'; }\n" +
      "      function hasCfg() { return exists(mref()) && me().get('f', {}).get('cfg', false) == true; }\n" +
      "      function kindOk(id) {\n" +
      "        return isOwner() || isRoleOwner() || (\n          " + ok + " ||\n          ((id == 'zz_settings_main' || id == 'zz_lockedMonths_main') && me().get('f', {}).get('cfg', false))\n        );\n" +
      "      }\n" +
      "      function lref() { return /databases/$(database)/documents/shops/$(shop)/docs/zz_lockedMonths_main; }\n" +
      "      function lockedList() { return exists(lref()) ? get(lref()).data.get('months', []) : []; }\n" +
      "      function monthOk() {\n" +
      "        return !('m' in request.resource.data) || isOwner() || isRoleOwner() || hasCfg() || !(request.resource.data.m in lockedList());\n" +
      "      }\n" +
      "      function branchOk() {\n" +
      "        return !('br' in request.resource.data) || request.resource.data.br == '' || isOwner() || isRoleOwner() ||\n" +
      "          me().get('branches', []).size() == 0 || request.resource.data.br in me().get('branches', []);\n" +
      "      }\n" +
      "      function actorOk(id) {\n" +
      "        return !id.matches('l_.*') || !('actorUid' in request.resource.data) || request.resource.data.actorUid == request.auth.uid;\n" +
      "      }\n" +
      "      match /members/{uid} {\n" +
      "        allow read: if request.auth != null && (request.auth.uid == uid || isOwner() || isRoleOwner());\n" +
      "        allow write: if isOwner() || isRoleOwner();\n" +
      "        allow update: if request.auth != null && request.auth.uid == uid && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['name', 'photo', '_fs', '_u', '_dev', 'mustChangePw', 'accessNotices']) && (!('photo' in request.resource.data) || request.resource.data.photo == '' || request.resource.data.photo.matches('^data:image/[A-Za-z0-9.+-]+;base64,[A-Za-z0-9+/=]+$'));\n" +
      "      }\n" +
      "      match /blocked/{id} {\n" +
      "        allow create: if isMember() && request.resource.data.actorUid == request.auth.uid;\n" +
      "        allow read, update, delete: if isOwner() || isRoleOwner();\n" +
      "      }\n" +
      "      match /docs/{id} {\n" +
      "        allow read: if isMember();\n" +
      "        allow create: if isMember() && (kindOk(id) || id.matches('l_.*')) && monthOk() && branchOk() && actorOk(id);\n" +
      "        allow update: if isMember() && kindOk(id) && (isOwner() || me().canEdit == true) && monthOk() && branchOk() && actorOk(id) && (!id.matches('l_.*') || isOwner());\n" +
      "        allow delete: if isMember() && kindOk(id) && id != 'zz_settings_main' && id != 'zz_lockedMonths_main' && (isOwner() || (!id.matches('l_.*') && (me().canDel == true || (id.matches('t_.*') && me().canEdit == true))));\n" +
      "      }\n" +
      "    }\n" +
      "  }\n" +
      "}";
  }
  function loadFirebase() {
    if (typeof window === "undefined" || typeof document === "undefined") return Promise.reject(new Error("no-dom"));
    if (window.firebase && window.firebase.firestore) return Promise.resolve();
    function loadOne(u) {
      return new Promise(function (res, rej) {
        var s = document.createElement("script"); s.src = u; s.onload = res; s.onerror = function () { rej(new Error("load " + u)); }; document.head.appendChild(s);
      });
    }
    /* v1.0.18: app আগে, তারপর auth+firestore একসাথে — বুটের পথে নয়,
     * initFirebase-এর পেছনে চলে। v1.0.27: স্থানীয় বান্ডল আগে;
     * ব্যর্থ হলে CDN (পুরনো PC ফাইলের জন্য)। */
    return loadOne(FB_URLS[0]).catch(function () { return loadOne(FB_CDN_URLS[0]); }).then(function () {
      return Promise.all([
        loadOne(FB_URLS[1]).catch(function () { return loadOne(FB_CDN_URLS[1]); }),
        loadOne(FB_URLS[2]).catch(function () { return loadOne(FB_CDN_URLS[2]); })
      ]);
    });
  }
  /* v1.0.18: সংঘর্ষ একই ক্লাউড-সংস্করণের জন্য একবারই জানানো হয় —
   * জানানো সংস্করণের ছাপ (fingerprint) ফোনে থাকে, তাই প্রতি
   * স্ন্যাপশটে একই সংঘর্ষ আবার ফায়ার করে ঝড় তৈরি হয় না। */
  function conflictSeenKey() { return KEY + "-conflicts-seen"; }
  function loadConflictSeen() {
    try { var o = JSON.parse(sget(conflictSeenKey()) || "null"); return (o && typeof o === "object" && !Array.isArray(o)) ? o : {}; } catch (e) { return {}; }
  }
  function conflictFingerprint(o) {
    if (o && o._u) return "u" + o._u + ":" + (o._dev || "");
    var s = stableContent(o), h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return "c" + h + ":" + s.length;
  }
  function rebuildFromDocs(docs, forApply) {
    STREAK_COUNTING = !!forApply;
    /* v1.0.16 (#12): অন্য ডিভাইসের লেখা স্থানীয় বদলকে বাতিল করলে ধরা হয় —
     * স্থানীয় রেকর্ড UNSENT-এ নেই (আগে সিঙ্ক হয়েছিল), ক্লাউডের সংস্করণ
     * আলাদা ও অন্য ডিভাইসের নতুন ছাপসহ।
     * v1.0.17 (#7): তুলনা স্ট্যাম্প বাদে বিষয়বস্তুতে হয় (শুধু ছাপ
     * বদলালে সংঘর্ষ নয়); ভিত্তি-ছাপওয়ালা স্থানীয় রেকর্ডের বিষয়বস্তু
     * ক্লাউডে আলাদা হলে তা সংঘর্ষ (আপডেটের আগের অন্য-ডিভাইসের বদলও
     * প্রথম সিঙ্কেই ধরা পড়ে); ক্লাউড রেকর্ডে ছাপ না থাকলেও একই নিয়ম।
     * v1.0.18: একই ক্লাউড-সংস্করণের সংঘর্ষ একবারই (fingerprint মনে
     * থাকে) — প্রতি স্ন্যাপশটে পুনরাবৃত্তি নয়। */
    /* v1.0.22: ঘরভিত্তিক মিল — সংঘর্ষ শনাক্তকরণ এখন মিলের ভেতরেই
     * হয় (mergeFields); base থাকলে একই ক্লাউড-সংস্করণ বারবার
     * সংঘর্ষ তৈরি করে না (মিলের পর base হালনাগাদ হয়)। */
    PENDING_CONFLICTS = [];
    PENDING_MERGE_EVENTS = [];
    BASE_UPDATES = {};
    BASE_FROM_CLOUD = {};
    var events = PENDING_MERGE_EVENTS;
    var n = H.emptyData();
    H.OLD_KEYS.forEach(function (k) { n[k] = []; });
    H.NEW_KEYS.forEach(function (k) { n[k] = []; });
    n.branches = [];
    var settingsDoc = null, lockedDoc = null;
    var stampNow = Date.now(), stampDev = deviceId();
    (docs || []).forEach(function (d) {
      var v = d.data || {}, o;
      try { o = v.j ? JSON.parse(v.j) : v; } catch (e) { return; }
      var parsed = parseDocId(d.id);
      if (parsed.kind === "settings") { settingsDoc = o; return; }
      if (parsed.kind === "lockedMonths") { lockedDoc = o; return; }
      /* v1.0.18: ছাপ-ছাড়া আগত রেকর্ডে পার্সের সময়ই ভিত্তি-ছাপ —
       * পুরো ডাটা আবার স্ক্যান নয়, ক্লাউডে লেখাও হয় না (ছাপ পরের
       * আসল এডিটে নিজে পৌঁছায়)। */
      if (o && typeof o === "object" && o.id && !o._u) { o._u = stampNow; o._dev = stampDev; o._bf = 1; }
      if (parsed.kind && Array.isArray(n[parsed.kind])) n[parsed.kind].push(o);
      else if (parsed.kind) { n[parsed.kind] = [o]; }
    });
    /* v1.0.22: সেটিংসও ঘর ধরে মেলে (থিম বাদে — থিম ডিভাইস-স্থানীয়) */
    if (settingsDoc && typeof settingsDoc === "object") {
      var sDocId = docIdFor("settings", "");
      if (streakFrozen(sDocId)) {
        /* v1.0.24: ঘুরপাক-ব্রেকার — সেটিংস স্থির; শুধু গেটের চিহ্ন হালনাগাদ হয় */
        n.settings = H.clone(D.settings || {});
        var fm = markerOf(settingsDoc), lm2 = markerOf(n.settings);
        if (markerWins(fm, lm2)) { n.settings.minVc = fm.vc; n.settings.minVcAt = fm.at; n.settings.minVcBy = fm.by; n.settings.minVcName = fm.name; }
        delete n.settings.theme; delete n.settings.appLock;
        BASE_UPDATES[sDocId] = baseOfSettings(n.settings);
        LAST_SYNCED_SETTINGS = H.clone(n.settings);
        clearUnsent("settings", "");
      } else {
        var evB = events.length;
        var sm = mergeFields("settings", "", "সেটিংস", D.settings || {}, settingsDoc, events);
        n.settings = sm.merged;
        delete n.settings.theme;
        migrateLegacyPin(settingsDoc.appLock); /* পুরনো ডিভাইসের সিঙ্ক PIN → এই ডিভাইসে (একবার) */
        delete n.settings.appLock;
        var sFrozen = noteMergeCycle(sDocId, events.length > evB || stableContent(n.settings) !== stableContent(settingsDoc));
        if (sFrozen) {
          events.splice(evB, events.length - evB);
          BASE_UPDATES[sDocId] = baseOfSettings(n.settings);
          clearUnsent("settings", "");
          MERGE_FROZEN_NOTE = true;
        } else if (stableContent(n.settings) !== stableContent(settingsDoc)) markUnsent("settings", "", "put");
        else BASE_UPDATES[sDocId] = baseOfSettings(n.settings);
        if (sm.clash || stableContent(n.settings) !== stableContent(D.settings || {})) {
          PENDING_CONFLICTS.push({ k: "settings", id: "", ref: "সেটিংস", docId: sDocId, fp: conflictFingerprint(settingsDoc) });
        }
      }
    } else if (D.settings) {
      n.settings = H.clone(D.settings);
      delete n.settings.theme; delete n.settings.appLock;
      /* ক্লাউডে সেটিংস ডক না থাকলে স্থানীয় সেটিংসই প্রথম মিলিত
       * ভিত্তি — পরের ঘরভিত্তিক মিল এখান থেকেই শুরু হয়। */
      if (!getBase("settings", "")) BASE_UPDATES[docIdFor("settings", "")] = baseOfSettings(n.settings);
    }
    if (Array.isArray(lockedDoc)) n.lockedMonths = lockedDoc;
    /* v1.0.5 রিফ্রেশ সুরক্ষা (#9): শুধু UNSENT তালিকার রেকর্ড স্থানীয়
     * D থেকে ফেরে (ক্লাউড সেভ ব্যর্থ/চলমান ছিল)। তালিকায় নেই এমন
     * রেকর্ড ক্লাউডে না থাকলে ফেরে না — অন্য ডিভাইসের বৈধ মোছা
     * বহাল থাকে। put: স্থানীয় সংস্করণ জেতে (নতুন এডিট হতে পারে);
     * del: ক্লাউডে থাকলেও বাদ যায় (মোছা এখনো পৌঁছায়নি)। */
    unsentList().forEach(function (en) {
      if (en.k === "settings") {
        /* ক্লাউড সেটিংস থাকলে উপরের ঘরভিত্তিক মিলেই সামলানো হয়েছে;
         * না-যাওয়া স্থানীয় বদল মিলে সুরক্ষিত থাকে। */
        if (!settingsDoc && en.op === "put" && D.settings) { n.settings = H.clone(D.settings); delete n.settings.theme; }
        return;
      }
      if (en.k === "lockedMonths") { if (en.op === "put" && Array.isArray(D.lockedMonths)) n.lockedMonths = D.lockedMonths.slice(); return; }
      if (!Array.isArray(n[en.k])) n[en.k] = [];
      if (en.op === "del") {
        n[en.k] = n[en.k].filter(function (x) { return x.id !== en.id; });
        return;
      }
      var local = (D[en.k] || []).find(function (x) { return x.id === en.id; });
      if (!local) return;
      var ix = n[en.k].findIndex(function (x) { return x.id === en.id; });
      if (ix >= 0 && getBase(en.k, en.id)) {
        /* v1.0.22: না-যাওয়া স্থানীয় বদলও ঘর ধরে মেলে — নিজের
         * বদলানো ঘর সুরক্ষিত, অন্য ডিভাইসের আলাদা ঘরের বদলও থাকে। */
        var cloudRec = n[en.k][ix];
        var uDocId = docIdFor(en.k, en.id);
        healPhotoRefs(local, cloudRec); /* v1.0.24: ছবির রূপের পার্থক্য বদল নয় */
        if (en.k === "l" || en.k === "history") {
          /* v1.0.24: ইতিহাস মিল-ঘটনা তৈরি করে না — ক্লাউডেরটাই থাকে */
          BASE_UPDATES[uDocId] = baseOf(cloudRec);
          clearUnsent(en.k, en.id);
        } else if (streakFrozen(uDocId)) {
          n[en.k][ix] = H.clone(local);
          BASE_UPDATES[uDocId] = baseOf(local);
          clearUnsent(en.k, en.id);
        } else if (stableContent(local) === stableContent(cloudRec)) {
          BASE_UPDATES[uDocId] = baseOf(cloudRec);
          clearUnsent(en.k, en.id); /* ক্লাউডে ইতিমধ্যে একই মান */
          noteMergeCycle(uDocId, false);
        } else {
          var evB2 = events.length;
          var mr2 = mergeFields(en.k, en.id, H.refOf(en.k, local), local, cloudRec, events);
          n[en.k][ix] = mr2.merged;
          var uFrozen = noteMergeCycle(uDocId, events.length > evB2 || stableContent(mr2.merged) !== stableContent(cloudRec));
          if (uFrozen) {
            events.splice(evB2, events.length - evB2);
            BASE_UPDATES[uDocId] = baseOf(mr2.merged);
            clearUnsent(en.k, en.id);
            MERGE_FROZEN_NOTE = true;
          } else if (stableContent(mr2.merged) === stableContent(cloudRec)) {
            BASE_UPDATES[uDocId] = baseOf(mr2.merged);
            clearUnsent(en.k, en.id);
          } else if (!getBase(en.k, en.id)) {
            /* v1.0.33: base ছিল না (যেমন কোড-বসানোর আপলোডে ছাপ বদলে
             * merged≠cloud) — ক্লাউড-সংস্করণই ভিত্তি ধরা হয়, নাহলে
             * পরের মিলে পুরো-রেকর্ড জয়ে আলাদা ঘরের বদল হারাত। */
            BASE_UPDATES[uDocId] = baseOf(cloudRec);
            BASE_FROM_CLOUD[uDocId] = 1;
          }
          if (stableContent(mr2.merged) !== stableContent(local) || mr2.clash) {
            PENDING_CONFLICTS.push({ k: en.k, id: en.id, ref: H.refOf(en.k, cloudRec), docId: uDocId, fp: conflictFingerprint(cloudRec) });
          }
        }
      } else if (ix >= 0) {
        /* base না থাকলেও আপলোড-ঘটানো পার্থক্য ঘুরপাকের হিসাবে যায় */
        var uDocId2 = docIdFor(en.k, en.id);
        healPhotoRefs(local, n[en.k][ix]);
        /* v1.0.33: base ছিল না — ক্লাউড-সংস্করণই ভিত্তি (নাহলে পরের
         * মিলে পুরো-রেকর্ড জয়ে আলাদা ঘরের বদল হারাত; কোড-বসানোর
         * আপলোড pending থাকলেই এই পথে পড়ত) */
        if (en.k !== "l" && en.k !== "history") { BASE_UPDATES[uDocId2] = baseOf(n[en.k][ix]); BASE_FROM_CLOUD[uDocId2] = 1; }
        if (en.k !== "l" && en.k !== "history" && stableContent(local) !== stableContent(n[en.k][ix])) {
          if (noteMergeCycle(uDocId2, true)) {
            BASE_UPDATES[uDocId2] = baseOf(local);
            clearUnsent(en.k, en.id);
            MERGE_FROZEN_NOTE = true;
          }
        } else if (en.k !== "l" && en.k !== "history") noteMergeCycle(uDocId2, false);
        n[en.k][ix] = H.clone(local);
      } else n[en.k].push(H.clone(local));
    });
    /* v1.0.19: সুরক্ষা-মার্জ — ক্লাউড স্ন্যাপশট স্থানীয় নতুন রেকর্ডকে
     * কখনো পেছনে ফেলবে না। স্থানীয় রেকর্ডের আসল এডিট-ছাপ (_bf নয়)
     * ক্লাউডের চেয়ে নতুন ও বিষয়বস্তু আলাদা হলে স্থানীয়টাই থাকে এবং
     * ক্লাউডে আবার পাঠানো হয়। ক্লাউডে অনুপস্থিত স্থানীয় রেকর্ড:
     * শেষ সিঙ্কের পরে তৈরি (বা এই ডিভাইসে তৈরি, সিঙ্ক-ইতিহাস না
     * থাকলে) হলে থাকে; নাহলে অন্য ডিভাইসের বৈধ মোছা ধরা হয়। */
    var lastSync = lastSyncAt(), myDev = deviceId();
    /* v1.0.21: ফেরত-তালা — ফেরত আনা রেকর্ড ক্লাউডে না দেখা পর্যন্ত
     * সিঙ্ক-ডাউনে থাকে; ক্লাউডে দেখা গেলে তালা থেকে বাদ। */
    var rLock = loadRestoreLock(), lockSet = {}, lockChanged = false;
    rLock.ids.forEach(function (d) { lockSet[d] = 1; });
    H.OLD_KEYS.concat(H.NEW_KEYS).forEach(function (kind) {
      if (!Array.isArray(n[kind])) n[kind] = [];
      (D[kind] || []).forEach(function (local) {
        if (!local || !local.id) return;
        var docId = docIdFor(kind, local.id);
        if (UNSENT[docId]) return; /* উপরের unsent-মার্জেই সামলানো */
        var ix = n[kind].findIndex(function (x) { return x.id === local.id; });
        if (ix >= 0) {
          if (lockSet[docId]) { delete lockSet[docId]; lockChanged = true; }
          var cloud = n[kind][ix];
          healPhotoRefs(local, cloud); /* v1.0.24: ছবির রূপের পার্থক্য বদল নয় */
          if (kind === "l" || kind === "history") {
            /* v1.0.24: ইতিহাস কখনো মিল-ঘটনা/ইতিহাস তৈরি করে না */
            BASE_UPDATES[docId] = baseOf(cloud);
          } else if (streakFrozen(docId)) {
            /* v1.0.24: ঘুরপাক-ব্রেকার — রেকর্ড স্থির, ক্লাউডের পার্থক্য উপেক্ষা */
            n[kind][ix] = H.clone(local);
            BASE_UPDATES[docId] = baseOf(local);
            clearUnsent(kind, local.id);
          } else if (stableContent(local) === stableContent(cloud)) {
            BASE_UPDATES[docId] = baseOf(cloud);
            noteMergeCycle(docId, false);
          } else {
            /* v1.0.22: ঘরভিত্তিক মিল — আলাদা ঘরের বদল দুটোই থাকে,
             * একই ঘরের বদল বাছাই সারিতে যায়। base না থাকলে
             * আগের পুরো-রেকর্ড সুরক্ষা-মার্জের ফলই আসে। */
            var evB3 = events.length;
            var mr = mergeFields(kind, local.id, H.refOf(kind, local), local, cloud, events);
            n[kind][ix] = mr.merged;
            /* আপলোড-ঘটানো মিলও ঘুরপাকের লক্ষণ (ঘটনা ছাড়া ছবি-মেরামতসহ) */
            var pFrozen = noteMergeCycle(docId, events.length > evB3 || stableContent(mr.merged) !== stableContent(cloud));
            if (pFrozen) {
              events.splice(evB3, events.length - evB3);
              BASE_UPDATES[docId] = baseOf(mr.merged);
              clearUnsent(kind, local.id);
              MERGE_FROZEN_NOTE = true;
            } else if (stableContent(mr.merged) !== stableContent(cloud)) {
              markUnsent(kind, local.id, "put");
              if (!getBase(kind, local.id)) { BASE_UPDATES[docId] = baseOf(cloud); BASE_FROM_CLOUD[docId] = 1; }
            } else BASE_UPDATES[docId] = baseOf(mr.merged);
            if (stableContent(mr.merged) !== stableContent(local) || mr.clash) {
              PENDING_CONFLICTS.push({ k: kind, id: local.id, ref: H.refOf(kind, cloud), docId: docId, fp: conflictFingerprint(cloud) });
            }
          }
        } else if (kind === "l") {
          /* v1.0.24: ইতিহাস (l) append-only — ক্লাউডে না থাকলে স্থানীয়
           * এন্ট্রি থাকে (আপলোড বাকি বা সীমা-শেষে ডিভাইসেই); হারায় না।
           * "history" তালিকা l থেকেই তৈরি হয়, আলাদা সিঙ্ক নয়। */
          n[kind].push(H.clone(local));
          if ((histFailMap()[local.id] || 0) < 5) markUnsent(kind, local.id, "put");
        } else {
          /* শেষ সিঙ্কের পরে এই ডিভাইসে তৈরি রেকর্ডই থাকে; সিঙ্ক-ইতিহাস
           * না থাকলে (lastSync 0) ক্লাউডই সত্য — অন্য ডিভাইসের মোছা
           * রেকর্ড ফিরে আসে না। */
          var afterSync = lastSync > 0 && H.num(local._u) > lastSync && !local._bf && local._dev === myDev;
          if (afterSync || lockSet[docId]) {
            n[kind].push(H.clone(local));
            markUnsent(kind, local.id, "put");
          }
        }
      });
    });
    if (lockChanged) { rLock.ids = Object.keys(lockSet); saveRestoreLock(rLock); }
    /* v1.0.22: শুধু ক্লাউডে থাকা (অন্য ডিভাইসের নতুন) রেকর্ডের
     * base বসে; মুছে যাওয়া রেকর্ডের base পরিষ্কার হয়। */
    var presentDocs = {};
    H.OLD_KEYS.concat(H.NEW_KEYS).forEach(function (kind) {
      (n[kind] || []).forEach(function (r) {
        if (!r || !r.id) return;
        var docId = docIdFor(kind, r.id);
        presentDocs[docId] = 1;
        var wasLocal = (D[kind] || []).some(function (x) { return x.id === r.id; });
        if (!wasLocal && !UNSENT[docId] && BASE_UPDATES[docId] === undefined) BASE_UPDATES[docId] = baseOf(r);
      });
    });
    loadSyncBase();
    Object.keys(SYNCBASE).forEach(function (docId) {
      if (!presentDocs[docId] && !UNSENT[docId] && docId !== docIdFor("settings", "")) BASE_UPDATES[docId] = null;
    });
    /* v1.0.22: অন্য ডিভাইসে বাছাই হয়ে গেলে (নতুন ছাপ এলে) এখানকার
     * বাছাই নিজে থেকে মুছে যায়; রেকর্ড মুছে গেলেও বাছাই থাকে না। */
    loadChoices();
    var choicesBefore = SYNC_CHOICES.length;
    SYNC_CHOICES = SYNC_CHOICES.filter(function (c) {
      var rec = c.k === "settings" ? n.settings : (n[c.k] || []).find(function (x) { return x.id === c.id; });
      if (!rec) return false;
      var fs = rec._fs && rec._fs[c.field];
      var ft = fs ? fs[0] : H.num(rec._u);
      if (fs && fs[3] === 1) return false; /* বাছাই হয়ে গেছে */
      if (ft > Math.max(c.lt || 0, c.ct || 0)) return false;
      return true;
    });
    if (SYNC_CHOICES.length !== choicesBefore) saveChoices();
    n.c = H.seqCounters(n, myCode());
    /* v1.0.21: আগে migrate, তারপর শাখা মিলকরণ (ডুপ্লিকেট প্রধান
     * শাখা এড়াতে)। ক্লাউড-ফেরতে মোছা তৈরি হয় না। */
    H.migrateData(n, { numLocale: sget("hisab-num") || undefined });
    if (n.settings) delete n.settings.theme; /* v1.0.22: থিম ডিভাইস-স্থানীয় */
    /* v1.0.22: migrate-যোগ করা ডিফল্ট ঘরসহ base হালনাগাদ —
     * নাহলে পরের সিঙ্কে ডিফল্ট ঘরগুলো ভুয়া সংঘর্ষ তৈরি করত। */
    Object.keys(BASE_UPDATES).forEach(function (docId) {
      if (BASE_UPDATES[docId] === null) return;
      if (docId === docIdFor("settings", "")) { BASE_UPDATES[docId] = baseOfSettings(n.settings); return; }
      var parsed = parseDocId(docId);
      var rec = parsed.kind && Array.isArray(n[parsed.kind]) ? n[parsed.kind].find(function (x) { return docIdFor(parsed.kind, x.id) === docId; }) : null;
      if (rec && BASE_FROM_CLOUD[docId]) {
        /* ক্লাউড-ভিত্তি অক্ষত; migrate-ডিফল্ট নতুন ঘর শুধু যোগ হয় */
        var cb = BASE_UPDATES[docId], rb = baseOf(rec);
        Object.keys(rb).forEach(function (f) { if (!(f in cb)) cb[f] = rb[f]; });
      } else if (rec) BASE_UPDATES[docId] = baseOf(rec);
    });
    H.reconcileBranches(n, (D.branches || []).slice());
    if (MEMBERS.length) n.users = MEMBERS.map(mapMemberToUser);
    return n;
  }
  function reportSyncConflicts() {
    /* v1.0.22: মিলের ফল ইতিহাসে ঘরভিত্তিক পুরনো → নতুনসহ যায়;
     * একটাই সারসংক্ষেপ এন্ট্রি (ঝড় বন্ধ)। base এখানেই স্থায়ী হয়
     * (probe-পুনর্গঠনে নয়, যাতে দ্বিতীয় পুনর্গঠন একই ফল দেয়)। */
    flushBaseUpdates();
    var events = PENDING_MERGE_EVENTS.slice(); PENDING_MERGE_EVENTS = [];
    var conflicts = PENDING_CONFLICTS.slice(); PENDING_CONFLICTS = [];
    if (!events.length && !conflicts.length) return 0;
    var byRec = {};
    events.forEach(function (e) { var key = e.k + "|" + e.id; (byRec[key] = byRec[key] || []).push(e); });
    var recKeys = Object.keys(byRec);
    var ch = [];
    recKeys.slice(0, 6).forEach(function (key) {
      byRec[key].slice(0, 4).forEach(function (e) {
        var srcTxt = e.clash ? "দুই ডিভাইসে বদল — বাছাই বাকি" :
          e.src === "cloud" ? "অন্য ডিভাইস থেকে" :
          e.src === "resolved" ? "বাছাই অনুযায়ী" : "এই ডিভাইসের বদল টিকেছে";
        ch.push([fieldLabel(e.k, e.field) + (e.ref ? " (" + e.ref + ")" : "") + " — " + srcTxt, fmtVal(e.from), fmtVal(e.to)]);
      });
    });
    if (recKeys.length > 6) ch.push(["আরো " + (recKeys.length - 6) + "টি রেকর্ডে বদল মিলেছে", "", ""]);
    var refs = recKeys.slice(0, 5).map(function (key) { return byRec[key][0].ref; }).filter(Boolean).join(", ");
    var hasClash = events.some(function (e) { return e.clash; });
    /* v1.0.24: একই মিলের ইতিহাস বারবার নয় — একই ঘটনার ছাপ এক
     * মিনিটের মধ্যে আবার এলে বাদ (নতুন বদল হলে ছাপ বদলায়, লেখা হয়)।
     * বাছাই থাকলে সবসময় লেখা হয়। */
    var evFp = events.map(function (e) { return e.k + "|" + e.id + "|" + e.field + "|" + fieldHash(e.to); }).sort().join(";");
    var lastFp = sget(KEY + "-synchistfp") || "";
    var lastHistAt = H.num(sget(KEY + "-synchistat")) || 0;
    if (hasClash || evFp !== lastFp || Date.now() - lastHistAt >= 60000) {
      sset(KEY + "-synchistfp", evFp);
      sset(KEY + "-synchistat", String(Date.now()));
      logHistory(hasClash ? "সিঙ্ক-বাছাই দরকার" : "সিঙ্ক-মিল", { k: "", ent: "সিঙ্ক", ref: refs, ch: ch }).catch(function () {});
    }
    if (MERGE_FROZEN_NOTE) {
      MERGE_FROZEN_NOTE = false;
      setStatus("⚠ একটি রেকর্ড বারবার সিঙ্ক-মিল হচ্ছিল — এই ডিভাইসে স্থির রাখা হয়েছে", 1);
    }
    emit("syncConflict", { count: conflicts.length, items: conflicts, choices: syncChoiceCount(), merges: recKeys.length });
    if (syncChoiceCount() > 0) setStatus("⚠ " + syncChoiceCount() + "টি সিঙ্ক বাছাই বাকি — দেখতে চাপ দিন", 1);
    else if (conflicts.length) setStatus("অন্য ডিভাইস থেকে বদল এসেছে — ইতিহাসে বিস্তারিত আছে", 1);
    return conflicts.length;
  }
  /* v1.0.18: স্ন্যাপশটের সস্তা ছাপ — বিষয়বস্তু না বদলালে (শুধু নিজের
   * লেখার প্রতিধ্বনি/স্ট্যাম্প বদল) পুনর্গঠন বাদ। */
  function docsFingerprint(docs) {
    var h = 5381, total = 0;
    (docs || []).forEach(function (d) {
      var j = (d.data && d.data.j) || "";
      var s = d.id + "|" + j.replace(/"_u":\d+/g, '"_u":0').replace(/"_dev":"[^"]*"/g, '"_dev":""').replace(/"_bf":1/g, '"_bf":0').replace(/"_fs":\{[^{}]*\}/g, '"_fs":{}');
      total += s.length;
      for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    });
    return h + ":" + total + ":" + (docs || []).length;
  }
  var lastDocsFp = null, snapPending = null, snapTimer = null, snapFirst = true;
  /* v1.0.20: মোছা-ছড়ানো বাধা — ক্লাউড স্ন্যাপশট স্থানীয় রেকর্ডের
   * ২০%-এর বেশি কমিয়ে দিলে বা শূন্য করে দিলে তা সরাসরি প্রয়োগ হয়
   * না; আগে স্ন্যাপশট থাকে, মালিকের সিদ্ধান্ত লাগে। খালি স্থানীয়
   * অবস্থা কখনো ভরা ক্লাউডের উপরে ওঠে না (শুধু ফেরত-আনা চলে)। */
  var pendingWipe = null;
  function cloudCountKey() { return KEY + "-cloudcount"; }
  function lastCloudCount() { var v = parseInt(sget(cloudCountKey()) || "0", 10); return isNaN(v) ? 0 : v; }
  function wipeGuardKey() { return KEY + "-wipeguard"; }
  function wipeGuardDecided() {
    try { var o = JSON.parse(sget(wipeGuardKey()) || "null"); return (o && typeof o === "object") ? o : {}; } catch (e) { return {}; }
  }
  function wipeGuardInfo() {
    if (!pendingWipe) return null;
    return { localBiz: pendingWipe.localBiz, newBiz: pendingWipe.newBiz, localCount: pendingWipe.localCount, newCount: pendingWipe.newCount };
  }
  function emptyUpwardBlocked() {
    return !!(MULTI && col && businessCount(D) === 0 && lastCloudCount() > 0);
  }
  function applySnapshotData(docs, empty) {
    var localCount = countRecords(D);
    var newD = rebuildFromDocs(docs, true);
    if (localCount > 0 && countRecords(newD) !== localCount) takeSnapshot("presync");
    var restored = businessCount(D) === 0 && (docs || []).length > 0;
    D = newD;
    rehydratePhotos(); /* v1.0.22: ph: রেফারেন্স আসল ছবিতে */
    flushBaseUpdates(); /* v1.0.22: মিলের base প্রয়োগের পরই স্থায়ী */
    lsave();
    markSynced();
    sset(cloudCountKey(), String(businessCount(newD)));
    return restored;
  }
  function acceptWipeGuard() {
    if (!pendingWipe) return Promise.resolve({ ok: false });
    var p = pendingWipe; pendingWipe = null;
    var decided = wipeGuardDecided(); decided[p.fp] = "accepted"; sset(wipeGuardKey(), JSON.stringify(decided));
    setSyncBusy(true);
    try {
      var restored = applySnapshotData(p.docs, p.empty);
      maybeDailySnapshot();
      reportSyncConflicts();
      ensureProductCodesStore("wipeGuard").catch(function () {});
      updateSyncStatus();
      emit("snapshot", { empty: p.empty, restored: restored, wipeAccepted: true });
    } finally { setSyncBusy(false); }
    if (unsentCount() > 0) scheduleRetryUnsent(0);
    return Promise.resolve({ ok: true });
  }
  function rejectWipeGuard() {
    if (!pendingWipe) return Promise.resolve({ ok: false });
    var p = pendingWipe; pendingWipe = null;
    var decided = wipeGuardDecided(); decided[p.fp] = "rejected"; sset(wipeGuardKey(), JSON.stringify(decided));
    /* স্থানীয় তথ্যই সত্য — সব রেকর্ড ক্লাউডে ফেরত পাঠানো হয় */
    takeSnapshot("manual");
    Object.keys(D).forEach(function (k) {
      if (!Array.isArray(D[k])) return;
      D[k].forEach(function (r) { if (r && r.id) markUnsent(k, r.id, "put", "sync"); });
    });
    markUnsent("settings", "", "put", "sync"); markUnsent("lockedMonths", "", "put", "sync");
    lsave();
    setStatus("আপনার তথ্য ক্লাউডে ফেরত পাঠানো হচ্ছে…");
    emit("wipeGuardRejected", { localBiz: p.localBiz, newBiz: p.newBiz });
    scheduleRetryUnsent(0);
    return Promise.resolve({ ok: true });
  }
  function processSnapshot(docs, empty) {
    /* v1.0.24: সংস্করণ-গেট — মিল/আপলোডের আগেই যাচাই; আটকালে শূন্য লেখা */
    var gateSettings = null;
    (docs || []).forEach(function (d) {
      if (parseDocId(d.id).kind === "settings") { try { gateSettings = d.data && d.data.j ? JSON.parse(d.data.j) : d.data; } catch (e) {} }
    });
    if (checkVersionGate(gateSettings)) { setSyncBusy(false); return; }
    setSyncBusy(true);
    var restored = false;
    try {
      var localBiz = businessCount(D);
      var probe = rebuildFromDocs(docs);
      var newBiz = businessCount(probe);
      var fp = docsFingerprint(docs);
      var decided = wipeGuardDecided();
      /* মোছা-ছড়ানো বাধা: ২০%-এর বেশি কমা বা শূন্য হওয়া সরাসরি নয় */
      if (localBiz > 0 && (newBiz === 0 || newBiz < localBiz * 0.8) && !decided[fp]) {
        takeSnapshot("presync");
        pendingWipe = { docs: docs, empty: empty, localBiz: localBiz, newBiz: newBiz, localCount: countRecords(D), newCount: countRecords(probe), fp: fp };
        setStatus("⚠ ক্লাউড থেকে অনেক তথ্য কমে যাচ্ছে — সিদ্ধান্ত দরকার", 1);
        emit("wipeGuard", wipeGuardInfo());
        return;
      }
      restored = applySnapshotData(docs, empty);
      if (restored) setStatus("ক্লাউড থেকে তথ্য ফিরিয়ে আনা হয়েছে");
      maybeDailySnapshot();
      reportSyncConflicts();
      if (restored) setStatus("ক্লাউড থেকে তথ্য ফিরিয়ে আনা হয়েছে");
      if (snapFirst) {
        snapFirst = false;
        if (empty && isOwner()) {
          var offer = offerMigrateCheck();
          if (offer && fbOpts.onOfferMigrate) { try { fbOpts.onOfferMigrate(offer); } catch (e) {} }
          if (!docs.some(function (d) { return d.id === "zz_settings_main"; })) saveSettings();
        }
      }
      if (isOwner()) {
        var added = H.seedHeads(D);
        added.forEach(function (h) { cput("h", h); });
        if (added.length) { cput("g", D.g[0]); lsave(); }
        /* v1.0.29 (গ১): সিঙ্ক মেলার পর রেজিস্ট্রি মাইগ্রেশন (শুধু মালিক;
         * নির্ণেয় id বলে বারবার চললেও ডুপ্লিকেট/জট হয় না) */
        migrateMasterLists().catch(function () {});
      }
      /* v1.0.33: সিঙ্ক মেলার পর কোড যাচাই — দুই ডিভাইসে একই কোড
       * দুই পণ্যে বসলে এখানেই মেটে (আগের তৈরি পণ্য রাখে, পরেরটা
       * পরের ফাঁকা কোড পায়, ইতিহাসে লেখা থাকে) */
      ensureProductCodesStore("snapshot").catch(function () {});
      if (can("expense", 2)) runAutoNow();
      raiseVersionMarker(); /* v1.0.24: পরিষ্কার চক্রের পর গেটের চিহ্ন ওঠে */
      updateSyncStatus();
      emit("snapshot", { empty: empty, restored: restored });
    } finally { setSyncBusy(false); }
    /* v1.0.5 (#9): পুনর্গঠনের পর না-যাওয়া লেখা আবার পাঠানো —
     * v1.0.18: idle-তে, ব্যাচে; স্ক্রিন আটকায় না। */
    if (unsentCount() > 0) scheduleRetryUnsent(0);
  }
  function queueSnapshot(docs, empty) {
    snapPending = { docs: docs, empty: empty };
    if (snapTimer) return;
    snapTimer = setTimeout(function () {
      snapTimer = null;
      var p = snapPending; snapPending = null;
      if (!p) return;
      var fp = docsFingerprint(p.docs);
      if (fp === lastDocsFp && !snapFirst) return; /* বিষয়বস্তু একই — কাজ নেই */
      lastDocsFp = fp;
      idle(function () { processSnapshot(p.docs, p.empty); }, 2000);
    }, 250);
  }
  function startData() {
    if (fbReady) return; fbReady = true;
    col = fbFs.collection("shops/" + FBS.shop + "/docs");
    dataUnsub = col.onSnapshot(function (snap) {
      var docs = snap.docs.map(function (d) { return { id: d.id, data: d.data() }; });
      queueSnapshot(docs, !snap.docs.length);
    }, function (err) { setStatus(BADT, 1); emitError(err, { type: "snapshot" }); });
  }
  function applyMembers(list) {
    MEMBERS = list;
    D.users = MEMBERS.map(mapMemberToUser);
    lsave();
    emit("members");
  }
  function startMembers() {
    if (startMembers.on) return; startMembers.on = 1;
    fbFs.collection("shops/" + FBS.shop + "/members").onSnapshot(function (s) {
      applyMembers(s.docs.map(function (d) { return Object.assign({ uid: d.id }, d.data()); }));
    }, function () {});
  }
  /* v1.0.5 (#12): ব্যবহারকারী পেজে ঢুকলে সদস্য তালিকা ক্লাউড থেকে
   * নতুন করে আনা — snapshot দেরি করলেও তালিকা তাজা থাকে। */
  function refreshMembers() {
    if (!MULTI || !fbFs || !FBS) return Promise.resolve({ ok: false, reason: "no-cloud" });
    return fbFs.collection("shops/" + FBS.shop + "/members").get().then(function (s) {
      applyMembers(s.docs.map(function (d) { return Object.assign({ uid: d.id }, d.data()); }));
      return { ok: true, count: MEMBERS.length };
    }).catch(function (e) { return { ok: false, error: fbErr(e) }; });
  }
  function upsertLocalMember(uid, doc) {
    var entry = Object.assign({ uid: uid }, doc);
    var ix = MEMBERS.findIndex(function (m) { return m.uid === uid; });
    if (ix >= 0) MEMBERS[ix] = entry; else MEMBERS.push(entry);
    D.users = MEMBERS.map(mapMemberToUser);
    lsave();
    emit("members");
  }
  function onMember() {
    retryPendingPwFlag();
    startData();
    gate("ready");
    if (isOwner()) startMembers();
    emit("member", { user: currentUser() });
  }
  /* v1.0.18: শেষ জানা সদস্য-তথ্য ফোনে থাকে — ফিরতি ব্যবহারকারী
   * নেটওয়ার্ক/সার্ভারের অপেক্ষা ছাড়াই সাথে সাথে অ্যাপে ঢোকেন
   * (স্থানীয় ডাটা থেকে স্ক্রিন), সিঙ্ক পেছনে চলে। আসল সদস্য ডক
   * এলে তথ্য হালনাগাদ হয়; লগআউট/বন্ধ হলে গেট আবার আসে। */
  function meCacheKey() { return KEY + "-me"; }
  function cacheMe() {
    if (ME && ME_UID) sset(meCacheKey(), JSON.stringify({ uid: ME_UID, me: ME }));
  }
  function cachedMe() {
    try {
      var o = JSON.parse(sget(meCacheKey()) || "null");
      if (o && o.uid && o.me && o.me.enabled) return o;
    } catch (e) {}
    return null;
  }
  function hasLocalData() {
    try { var r = sget(KEY); return !!r && r.length > 2; } catch (e) { return false; }
  }
  function initFirebase(opts) {
    fbOpts = opts || {};
    if (!FBS) { FBS = readFbConfig(); PEND = readPending(); MULTI = !!FBS; if (FBS) KEY = "business-hisab-mu-" + FBS.cfg.projectId + "-" + FBS.shop; }
    if (!MULTI) return Promise.resolve({ ok: false, reason: "no-config" });
    var cm = cachedMe();
    if (cm && hasLocalData()) {
      ME = cm.me; ME_UID = cm.uid;
      gate("ready");
      setStatus("সিঙ্ক হচ্ছে…");
    } else gate("loading");
    return loadFirebase().then(function () {
      try { if (!root.firebase.apps || !root.firebase.apps.length) root.firebase.initializeApp(FBS.cfg); } catch (e) {}
      fbAuth = root.firebase.auth(); fbFs = root.firebase.firestore();
      return fbFs.enablePersistence({ synchronizeTabs: true }).catch(function () {});
    }).then(function () {
      /* v1.0.5 (#9): ইন্টারনেট ফিরলে না-যাওয়া লেখা নিজে থেকে আবার যায় */
      if (typeof window !== "undefined" && window.addEventListener && !initFirebase.onlineBound) {
        initFirebase.onlineBound = 1;
        window.addEventListener("online", function () { scheduleRetryUnsent(0); });
      }
      fbAuth.onAuthStateChanged(function (u) {
        if (memUnsub) { memUnsub(); memUnsub = null; }
        if (!u) { ME = null; ME_UID = null; fbReady = false; PW_CHANGED_SESSION_UID = ""; sdel(meCacheKey()); gate("login"); return; }
        ME_UID = u.uid;
        memUnsub = fbFs.doc("shops/" + FBS.shop + "/members/" + u.uid).onSnapshot(function (s) {
          if (!s.exists) { ME = null; sdel(meCacheKey()); if (PEND && PEND.uid === u.uid) gate("rules", u.uid); else gate("nomember"); return; }
          /* v1.0.23: নিজের প্রোফাইল বদল মেলানো — pending থাকলে
           * ক্লাউডের মানের সাথে ঘর ধরে তুলনা (বাছাই জমতে পারে) */
          memberMergeCheck(s.data());
          ME = s.data();
          applyPendingToMe();
          if (!ME.enabled) { sdel(meCacheKey()); gate("disabled"); return; }
          cacheMe();
          onMember();
        }, function (err) { if (!ME) { if (PEND && PEND.uid === u.uid) gate("rules", u.uid); else gate("denied"); } });
      });
      return { ok: true };
    }).catch(function (e) {
      /* v1.0.18: ক্যাশ-সদস্য দিয়ে অ্যাপ ইতিমধ্যে চললে সংযোগ ব্যর্থতায়
       * গেট বন্ধ নয় — স্থানীয় ডাটায় কাজ চলবে, সিঙ্ক পরে হবে। */
      if (cm && hasLocalData()) { setStatus(BADT, 1); return { ok: false, reason: "load-failed", error: fbErr(e), localFirst: true }; }
      gate("offline");
      return { ok: false, reason: "load-failed", error: fbErr(e) };
    });
  }
  function signIn(email, pw) { return fbAuth.signInWithEmailAndPassword(String(email || "").trim(), pw).then(function () { return { ok: true }; }).catch(function (e) { return { ok: false, error: fbErr(e) }; }); }
  function signOut() { return fbAuth ? fbAuth.signOut().then(function () { return { ok: true }; }) : Promise.resolve({ ok: true }); }
  function sendPasswordReset(email) { return fbAuth.sendPasswordResetEmail(email).then(function () { return { ok: true }; }).catch(function (e) { return { ok: false, error: fbErr(e) }; }); }
  function completeOwnerSetup() {
    var uid = ME_UID || (fbAuth && fbAuth.currentUser && fbAuth.currentUser.uid);
    if (!uid) return Promise.resolve({ ok: false, error: "লগইন নেই।" });
    var perms = H.ownerPerms();
    var o = { name: (PEND && PEND.name) || "মালিক", email: (fbAuth.currentUser && fbAuth.currentUser.email) || "", role: "owner", enabled: true, code: "", p: perms.p, f: perms.f, canEdit: true, canDel: true, w: perms.w, branches: [], photo: "", accessNotices: [] };
    return fbFs.doc("shops/" + FBS.shop + "/members/" + uid).set(o).then(function () {
      sdel("hisab-owner-pending"); PEND = null;
      return { ok: true };
    }).catch(function (e) { return { ok: false, error: "এখনো নিয়ম প্রকাশ হয়নি, বা কোনো ভুল আছে। (" + fbErr(e) + ")" }; });
  }
  function ownerSetup(input, opts) {
    opts = opts || {};
    var cfg = parseCfg(input.cfgText || input.cfg || "");
    var name = H.nm(input.name || ""), email = String(input.email || "").trim(), pw = input.pw || "";
    if (!cfg.apiKey || !cfg.projectId) return Promise.resolve({ ok: false, error: "Firebase কনফিগারেশন পুরোটা পেস্ট করুন (apiKey ও projectId লাগবে)।" });
    if (!name || !email || pw.length < 8) return Promise.resolve({ ok: false, error: "নাম, ইমেইল ও কমপক্ষে ৮ অক্ষরের পাসওয়ার্ড দিন।" });
    /* v1.0.27 (F-14): দুর্বল পাসওয়ার্ডে সতর্কতা — মালিক নিশ্চিত করলে তবেই */
    if (weakPassword(pw, email) && !input.confirmWeak) return Promise.resolve({ ok: false, code: "weak-pw", needsConfirm: true, error: "পাসওয়ার্ডটি দুর্বল (সহজে অনুমান করা যায়)। শক্ত পাসওয়ার্ড দিন, অথবা নিশ্চিত করে এগোন — কর্মী প্রথম লগইনেই বদলাতে বাধ্য থাকবেন।" });
    return loadFirebase().then(function () {
      try { root.firebase.initializeApp(cfg); } catch (e) {}
      return root.firebase.auth().createUserWithEmailAndPassword(email, pw).catch(function (e) {
        if (e.code === "auth/email-already-in-use") return root.firebase.auth().signInWithEmailAndPassword(email, pw);
        throw e;
      });
    }).then(function (cr) {
      sset("hisab-fb", JSON.stringify({ cfg: cfg, shop: "main" }));
      sset("hisab-owner-pending", JSON.stringify({ uid: cr.user.uid, name: name }));
      FBS = { cfg: cfg, shop: "main" }; PEND = { uid: cr.user.uid, name: name }; MULTI = true;
      KEY = "business-hisab-mu-" + cfg.projectId + "-main";
      if (opts.reload !== false && typeof location !== "undefined") location.reload();
      return { ok: true, uid: cr.user.uid, reload: true };
    }).catch(function (e) {
      return { ok: false, error: e && e.message && e.message.indexOf("load ") === 0 ? "ইন্টারনেট সংযোগ নেই বা Firebase লোড হয়নি।" : fbErr(e) };
    });
  }
  function staffConnect(codeText, opts) {
    opts = opts || {};
    try {
      var t = String(codeText || "").trim();
      var m = t.indexOf("#fb=") >= 0 ? t.split("#fb=")[1] : t;
      var o = b64d(m);
      if (!o.c || !o.c.apiKey) throw new Error("bad");
      sset("hisab-fb", JSON.stringify({ cfg: o.c, shop: o.s || "main" }));
      FBS = { cfg: o.c, shop: o.s || "main" }; MULTI = true;
      KEY = "business-hisab-mu-" + o.c.projectId + "-" + FBS.shop;
      if (opts.reload !== false && typeof location !== "undefined") location.reload();
      return { ok: true, reload: true };
    } catch (e) { return { ok: false, error: "সংযোগ কোডটি সঠিক নয়।" }; }
  }
  function connectionCode() { return FBS ? b64e({ c: FBS.cfg, s: FBS.shop }) : ""; }
  function leaveMulti() { sdel("hisab-fb"); sdel("hisab-fb-hash-pending"); FB_HASH_PENDING = null; sdel("hisab-owner-pending"); sdel(meCacheKey()); FBS = null; MULTI = false; PEND = null; }
  function nextCode() {
    var used = {};
    MEMBERS.forEach(function (m) { if (m.code) used[m.code] = 1; });
    for (var i = 0; i < 26; i++) { var c = String.fromCharCode(65 + i); if (!used[c]) return c; }
    return "Z" + MEMBERS.length;
  }
  /* v1.0.12: শাখা তালিকা পরিষ্কার করা — শুধু বিদ্যমান শাখার id থাকে;
   * সব শাখা বাছা হলে খালি তালিকা (= সব শাখা, ভবিষ্যতের শাখাসহ)। */
  function sanitizeBranches(list) {
    if (!Array.isArray(list)) return [];
    var valid = H.branchesOf(D).map(function (b) { return b.id; });
    var out = [];
    list.forEach(function (id) { if (valid.indexOf(id) >= 0 && out.indexOf(id) < 0) out.push(id); });
    if (out.length >= valid.length) return [];
    return out;
  }
  function weakPassword(pw, email) {
    var p = String(pw || "");
    if (p.length < 8) return true;
    if (/^\d+$/.test(p)) return true;
    if (/^(password|12345678|87654321|qwerty|abc123|11111111|00000000|hisab|confidence)/i.test(p)) return true;
    var local = String(email || "").split("@")[0].toLowerCase();
    if (local && p.toLowerCase() === local) return true;
    if (/^(.)\1+$/.test(p)) return true;
    return false;
  }
  function createStaffUser(input) {
    input = input || {};
    /* v1.0.27 (F-11): আটকানো ডিভাইস সদস্য-লেখাও করে না */
    if (VERSION_BLOCKED) return Promise.resolve({ ok: false, code: "version-blocked", error: "এই ডিভাইস আটকানো আছে — আগে আপডেট করুন।" });
    /* v1.0.5 (#14a): কর্মী এন্ট্রি ছাড়া অ্যাক্সেস নয় (মালিক বাদে) */
    var vc = validateStaffCreate(input);
    if (!vc.ok) return Promise.resolve({ ok: false, code: vc.code, error: vc.error });
    var emp = vc.employee;
    var p = input.p || {}, f = input.f || {};
    var base = { p: p, f: f, w: H.wmap(p), canEdit: !!f.edit, canDel: !!f.del, branches: (input.role || "staff") === "owner" ? [] : sanitizeBranches(input.branches) };
    /* v1.0.13: ছাড়ের সীমা (%) — খালি থাকলে সীমা নেই */
    if (input.discountLimit != null && input.discountLimit !== "") base.discountLimit = Math.max(0, Math.min(100, H.num(input.discountLimit)));
    var name = H.nm(input.name || "") || (emp ? emp.name : "");
    var email = String(input.email || "").trim() || (emp ? String(emp.email || "").trim() : "");
    var pw = input.pw || "";
    if (!name || !email || pw.length < 6) return Promise.resolve({ ok: false, error: "নাম, ইমেইল ও কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন।" });
    if (MEMBERS.some(function (m) { return String(m.email).toLowerCase() === email.toLowerCase(); })) return Promise.resolve({ ok: false, error: "এই ইমেইলে আগেই ব্যবহারকারী আছে।" });
    var app2 = fbFactoryForTest ? fbFactoryForTest(FBS.cfg, "sec" + Date.now()) : root.firebase.initializeApp(FBS.cfg, "sec" + Date.now());
    var uid;
    return app2.auth().createUserWithEmailAndPassword(email, pw).then(function (cr) {
      uid = cr.user.uid;
      return app2.auth().signOut();
    }).then(function () {
      return app2.delete().catch(function () {});
    }).then(function () {
      var doc = Object.assign({ name: name, email: email, role: input.role || "staff", enabled: true, code: nextCode(), employeeId: emp ? emp.id : "", designation: String(input.designation || (emp ? emp.role || "" : "")).trim().slice(0, 60), mustChangePw: true, photo: "", accessNotices: [{ id: "an" + Date.now().toString(36), text: "আপনাকে Confidence Hisab-এ অ্যাক্সেস দেওয়া হয়েছে। রোল: " + H.roleLabel(D, input.role || "staff") + " · শাখা: " + branchNamesText(base.branches) + "। প্রথম লগইনে নিজের পাসওয়ার্ড বসাতে হবে।", at: Date.now() }] }, base);
      return fbFs.doc("shops/" + FBS.shop + "/members/" + uid).set(doc).then(function () { return doc; });
    }).then(function (doc) {
      /* v1.0.5 (#12): snapshot-এর অপেক্ষা না করে তালিকা সঙ্গে সঙ্গে হালনাগাদ */
      upsertLocalMember(uid, doc);
      /* কর্মীর রেকর্ডে ইমেইল না থাকলে লগইন ইমেইলটি সেখানে বসে যায় */
      if (emp && !String(emp.email || "").trim()) {
        return addEmployee({ id: emp.id, name: emp.name, ph: emp.ph || "", email: email, role: emp.role || "", salary: emp.salary, joinDate: emp.joinDate || "", active: emp.active !== false, branchId: emp.branchId })
          .then(function () { return { ok: true, uid: uid, employeeId: emp.id }; })
          .catch(function () { return { ok: true, uid: uid, employeeId: emp.id }; });
      }
      return { ok: true, uid: uid, employeeId: emp ? emp.id : "" };
    }).catch(function (e) {
      return app2.delete().catch(function () {}).then(function () { return { ok: false, error: fbErr(e) }; });
    });
  }

  /* ===== v1.0.33: অ্যাক্সেস নোটিফিকেশন — শুধু যাঁকে দেওয়া হলো তাঁর কাছেই =====
   * মালিকের চাওয়া: "আমি যাকে এক্সেস দিব তার কাছেই যেনো নটিফিকেশন
   * যায়" — সবার কাছে নয়। নোটিশ ওই ব্যক্তির নিজের সদস্য ডকে থাকে
   * (accessNotices); সদস্য ডক পড়তে পারে শুধু তিনি নিজে ও মালিক
   * (নিয়মে তাই) — অন্য কর্মী দেখতেই পাবেন না। তিনি অ্যাপ খুললে
   * নোটিশ দেখেন + ফোনে লোকাল নোটিফিকেশন (সম্ভব হলে); "বুঝেছি"
   * চাপলে শুধু তাঁর ডক থেকে মোছে। সার্ভার পুশ নেই — অ্যাপ বন্ধ
   * থাকলে নোটিশ পরের বার খোলায় আসবে (গাইডে সৎভাবে লেখা)। */
  function accessNoticeText(parts) {
    return "মালিক আপনার অ্যাক্সেস বদলেছেন: " + parts.join(" · ") + "।";
  }
  function appendAccessNotice(doc, text) {
    var list = Array.isArray(doc.accessNotices) ? doc.accessNotices.slice() : [];
    list.push({ id: "an" + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), text: text, at: Date.now() });
    doc.accessNotices = list.slice(-10);
  }
  function branchNamesText(ids) {
    if (!ids || !ids.length) return "সব শাখা";
    return ids.map(function (id) { return H.branchName(D, id); }).join(", ");
  }
  function accessChangeParts(m, doc, patch) {
    var parts = [];
    if (patch.role !== undefined && doc.role !== m.role) parts.push("রোল এখন " + H.roleLabel(D, doc.role));
    if (patch.branches !== undefined && JSON.stringify(doc.branches || []) !== JSON.stringify(m.branches || []))
      parts.push("শাখা অনুমতি: " + branchNamesText(doc.branches));
    if (patch.p !== undefined && JSON.stringify(doc.p || {}) !== JSON.stringify(m.p || {})) parts.push("অধিকার (কোন পেজ দেখবেন/লিখবেন) বদলেছে");
    if (patch.f !== undefined && JSON.stringify(doc.f || {}) !== JSON.stringify(m.f || {})) parts.push("বিশেষ অধিকার বদলেছে");
    if (patch.designation !== undefined && String(doc.designation || "") !== String(m.designation || ""))
      parts.push("পদবি: " + (doc.designation || H.roleLabel(D, doc.role)));
    if (patch.discountLimit !== undefined && String(doc.discountLimit == null ? "" : doc.discountLimit) !== String(m.discountLimit == null ? "" : m.discountLimit))
      parts.push("ছাড়ের সীমা: " + (doc.discountLimit == null ? "সীমা নেই" : doc.discountLimit + "%"));
    if (patch.mustChangePw !== undefined && !!doc.mustChangePw !== !!m.mustChangePw)
      parts.push(doc.mustChangePw ? "পরের লগইনে পাসওয়ার্ড বদলাতে হবে" : "পাসওয়ার্ড বদলের নির্দেশ উঠে গেছে — আগের পাসওয়ার্ডেই ঢুকতে পারবেন");
    if (patch.enabled !== undefined && !!doc.enabled !== !!m.enabled)
      parts.push(doc.enabled ? "আপনার অ্যাক্সেস চালু করা হয়েছে" : "আপনার অ্যাক্সেস বন্ধ করা হয়েছে");
    return parts;
  }
  function myAccessNotices() {
    if (!ME || !Array.isArray(ME.accessNotices)) return [];
    return ME.accessNotices.filter(function (n) { return n && n.text; });
  }
  function dismissAccessNotices(ids) {
    if (!MULTI || !ME || !ME_UID || !fbFs) return Promise.resolve({ ok: false });
    var keep = myAccessNotices().filter(function (n) { return (ids || []).indexOf(n.id) < 0; });
    var ref = fbFs.doc("shops/" + FBS.shop + "/members/" + ME_UID);
    var write = (ref && typeof ref.update === "function") ? ref.update({ accessNotices: keep })
      : ref.set(Object.assign({}, ME, { accessNotices: keep }));
    return Promise.resolve(write).then(function () {
      if (ME) ME.accessNotices = keep;
      cacheMe(); emit("members");
      return { ok: true };
    }).catch(function (e) { return { ok: false, error: fbErr(e) }; });
  }
  function updateMember(uid, patch) {
    patch = patch || {};
    if (VERSION_BLOCKED) return Promise.resolve({ ok: false, code: "version-blocked", error: "এই ডিভাইস আটকানো আছে — আগে আপডেট করুন।" });
    var m = MEMBERS.find(function (x) { return x.uid === uid; });
    if (!m) return Promise.resolve({ ok: false, error: "ব্যবহারকারী পাওয়া যায়নি।" });
    /* v1.0.5 (#11): নাম বদলানো যায় — খালি নাম নয় */
    if (patch.name !== undefined && !H.nm(patch.name || "")) return Promise.resolve({ ok: false, code: "no-name", error: "নাম খালি রাখা যাবে না।" });
    if (patch.employeeId) {
      var emp = employeeById(patch.employeeId);
      if (!emp) return Promise.resolve({ ok: false, code: "employee-not-found", error: "বাছাই করা কর্মচারী তালিকায় পাওয়া যায়নি।" });
      var other = memberForEmployee(emp.id);
      if (other && other.uid !== uid) return Promise.resolve({ ok: false, code: "employee-has-access", error: "এই কর্মচারীর আগেই অন্য অ্যাক্সেসের সঙ্গে সংযোগ আছে।" });
    }
    var p = patch.p || m.p || {}, f = patch.f || m.f || {};
    var doc = Object.assign({}, m, patch, { p: p, f: f, w: H.wmap(p), canEdit: !!f.edit, canDel: !!f.del });
    /* v1.0.12: শাখা অনুমতি — মালিক সবসময় সব শাখায় */
    doc.branches = (doc.role === "owner") ? [] : sanitizeBranches(patch.branches !== undefined ? patch.branches : m.branches);
    /* v1.0.13: ছাড়ের সীমা — খালি দিলে সীমা উঠে যায়; মালিকের সীমা নেই */
    if (doc.role === "owner" || patch.discountLimit === "" || patch.discountLimit === null) delete doc.discountLimit;
    else if (patch.discountLimit !== undefined) doc.discountLimit = Math.max(0, Math.min(100, H.num(patch.discountLimit)));
    if (patch.name !== undefined) doc.name = H.nm(patch.name);
    /* v1.0.23: পদবি (মালিক বসান) + প্রোফাইল ঘরের ছাপ — নিজের
     * ডিভাইসের pending বদলের সাথে মেলাতে ছাপ লাগে */
    if (patch.designation !== undefined) doc.designation = String(patch.designation || "").trim().slice(0, 60);
    doc._fs = Object.assign({}, m._fs || {});
    var stampM = Date.now();
    ["name", "photo", "designation"].forEach(function (f) {
      if (patch[f] !== undefined && String(doc[f] || "") !== String(m[f] || "")) doc._fs[f] = stampM;
    });
    doc._u = stampM; doc._dev = deviceId();
    if (doc.photo === undefined) doc.photo = ""; /* v1.0.33: পুরনো photo-ছাড়া ডক সারানো */
    /* v1.0.33: অ্যাক্সেস বদলালে শুধু ওই ব্যক্তির ডকেই নোটিশ */
    if (uid !== ME_UID) {
      var noticeParts = accessChangeParts(m, doc, patch);
      if (noticeParts.length) appendAccessNotice(doc, accessNoticeText(noticeParts));
    }
    delete doc.uid;
    var refM = fbFs.doc("shops/" + FBS.shop + "/members/" + uid);
    /* v1.0.23: পুরো ডক লেখার আগে সার্ভারের তাজা প্রোফাইল ঘর (নাম/
     * ছবি/পদবি) মিলিয়ে নেওয়া — এই ডিভাইসের তালিকা পুরনো হলে
     * অন্য ডিভাইসের নতুন ছবি/নাম চুপচাপ মুছে যাবে না */
    var fresh = (refM && typeof refM.get === "function") ? refM.get().catch(function () { return null; }) : Promise.resolve(null);
    return fresh.then(function (snap) {
      if (snap && snap.exists) {
        var sd = snap.data() || {};
        ["name", "photo", "designation"].forEach(function (f) {
          if (patch[f] === undefined && sd[f] !== undefined) doc[f] = sd[f];
        });
        if (Array.isArray(sd.accessNotices) && patch.accessNotices === undefined &&
            !(doc.accessNotices && doc.accessNotices.length > sd.accessNotices.length)) doc.accessNotices = sd.accessNotices;
        doc._fs = Object.assign({}, sd._fs || {}, doc._fs);
        ["name", "photo", "designation"].forEach(function (f) {
          if (patch[f] === undefined && sd._fs && sd._fs[f]) doc._fs[f] = sd._fs[f];
        });
      } else if (uid === ME_UID && ME) {
        ["name", "photo", "designation"].forEach(function (f) {
          if (patch[f] === undefined && ME[f] !== undefined) doc[f] = ME[f];
        });
      }
      return refM.set(doc);
    }).then(function () {
      upsertLocalMember(uid, doc);
      return { ok: true };
    }).catch(function (e) { return { ok: false, error: fbErr(e) }; });
  }
  /* v1.0.14: পুরনো সদস্য ডকে w (লেখার kind-তালিকা) পুরনো হতে পারে —
   * নতুন kind (dsettle/cashClosings) যোগ হলে সার্ভারের নিয়ম w দেখে আটকে দেয়।
   * মালিক ব্যবহারকারী পেজ খুললে প্রত্যেক সদস্যের w বর্তমান অধিকার (p) থেকে
   * আবার বানিয়ে বদলে গেলে ডকে লিখে দেওয়া হয়। */
  function wmapStale(m) {
    var want = H.wmap(m.p || {}), have = m.w || {};
    var wk = Object.keys(want).sort(), hk = Object.keys(have).sort();
    if (wk.length !== hk.length) return true;
    for (var i = 0; i < wk.length; i++) if (wk[i] !== hk[i] || !have[wk[i]]) return true;
    return false;
  }
  function refreshMemberWmaps() {
    if (!MULTI || !fbFs) return Promise.resolve({ ok: false, refreshed: 0 });
    /* মালিক-রোলের সদস্য বাদ: নিয়মে isRoleOwner ধারায় তাঁর সব লেখা চলে,
     * w দিয়ে আটকায় না — আর তাঁর w ছোট করে লেখা যাবে না। */
    var stale = MEMBERS.filter(function (m) { return m.role !== "owner" && wmapStale(m); });
    var done = 0;
    return stale.reduce(function (p, m) {
      return p.then(function () {
        return updateMember(m.uid, {}).then(function (r) { if (r && r.ok) done++; });
      });
    }, Promise.resolve()).then(function () {
      if (done) emit("members");
      return { ok: true, refreshed: done };
    }).catch(function () { return { ok: false, refreshed: done }; });
  }
  /* v1.0.5 (#14c): পুরনো সদস্যকে কর্মীর সঙ্গে সংযোগ দেওয়া */
  function linkMemberToEmployee(uid, employeeId) {
    var m = MEMBERS.find(function (x) { return x.uid === uid; });
    if (!m) return Promise.resolve({ ok: false, error: "ব্যবহারকারী পাওয়া যায়নি।" });
    if (m.role === "owner") return Promise.resolve({ ok: false, code: "owner-exempt", error: "মালিকের অ্যাকাউন্টে কর্মী সংযোগ লাগে না।" });
    var emp = employeeById(employeeId);
    if (!emp) return Promise.resolve({ ok: false, code: "employee-not-found", error: "বাছাই করা কর্মচারী তালিকায় পাওয়া যায়নি। আগে বেতন পেজে কর্মচারী যোগ করুন।" });
    var other = memberForEmployee(emp.id);
    if (other && other.uid !== uid) return Promise.resolve({ ok: false, code: "employee-has-access", error: "এই কর্মচারীর আগেই অন্য অ্যাক্সেসের সঙ্গে সংযোগ আছে।" });
    var patch = { employeeId: emp.id };
    /* বন্ধ কর্মীর সঙ্গে সংযোগ দিলে অ্যাক্সেসও বন্ধ থাকে (#14b) */
    if (emp.active === false) patch.enabled = false;
    if (!String(emp.email || "").trim() && m.email) {
      return addEmployee({ id: emp.id, name: emp.name, ph: emp.ph || "", email: m.email, role: emp.role || "", salary: emp.salary, joinDate: emp.joinDate || "", active: emp.active !== false, branchId: emp.branchId })
        .then(function () { return updateMember(uid, patch); });
    }
    return updateMember(uid, patch);
  }
  /* v1.0.5 (#14c): সদস্য থেকে কর্মী রেকর্ড বানিয়ে সংযোগ দেওয়া */
  function createEmployeeForMember(uid, empInput) {
    empInput = empInput || {};
    var m = MEMBERS.find(function (x) { return x.uid === uid; });
    if (!m) return Promise.resolve({ ok: false, error: "ব্যবহারকারী পাওয়া যায়নি।" });
    if (m.role === "owner") return Promise.resolve({ ok: false, code: "owner-exempt", error: "মালিকের অ্যাকাউন্টে কর্মী সংযোগ লাগে না।" });
    return addEmployee({
      name: empInput.name || m.name || "", ph: empInput.ph || "", email: empInput.email || m.email || "",
      role: empInput.role || "", salary: empInput.salary || 0, joinDate: empInput.joinDate || "", branchId: empInput.branchId || activeBranch()
    }).then(function (res) {
      if (!res.ok) return { ok: false, error: (res.errors && res.errors[0] && res.errors[0].msg) || "কর্মচারী যোগ হয়নি।" };
      return linkMemberToEmployee(uid, res.employee.id).then(function (lr) {
        return lr.ok ? { ok: true, employee: res.employee } : lr;
      });
    });
  }
  function setMemberEnabled(uid, enabled) {
    var m = MEMBERS.find(function (x) { return x.uid === uid; });
    if (!m) return Promise.resolve({ ok: false, error: "ব্যবহারকারী পাওয়া যায়নি।" });
    enabled = !!enabled;
    /* v1.0.5 (#10): নিজের অ্যাক্সেস বন্ধ নয়; শেষ চালু মালিক বন্ধ নয়
     * (লকআউট সুরক্ষা); অন্য মালিক-অ্যাকাউন্ট বন্ধ করা যায়। */
    if (!enabled && uid === ME_UID) return Promise.resolve({ ok: false, code: "self-disable", error: "নিজের অ্যাক্সেস বন্ধ করা যাবে না।" });
    if (!enabled && m.role === "owner") {
      var enabledOwners = MEMBERS.filter(function (x) { return x.role === "owner" && x.enabled !== false; }).length;
      if (enabledOwners <= 1) return Promise.resolve({ ok: false, code: "last-owner", error: "শেষ চালু মালিক অ্যাকাউন্ট বন্ধ করা যাবে না — বন্ধ করলে কেউ আর ঢুকতে পারবে না। আগে অন্য মালিক অ্যাকাউন্ট চালু করুন।" });
    }
    /* v1.0.5 (#14): কর্মী সংযোগ ছাড়া বন্ধ অ্যাক্সেস আবার চালু নয় */
    if (enabled && m.role !== "owner") {
      var st = memberLinkState(m);
      if (st === "unlinked") return Promise.resolve({ ok: false, code: "unlinked", error: "এই ব্যবহারকারীর কর্মী এন্ট্রি নেই — আগে কর্মীর সঙ্গে সংযোগ দিন, তারপর চালু করুন।" });
      if (st === "emp-inactive") return Promise.resolve({ ok: false, code: "emp-inactive", error: "এই কর্মী বন্ধ আছেন — আগে বেতন পেজ থেকে কর্মী চালু করুন, তারপর অ্যাক্সেস চালু করুন।" });
    }
    var doc = Object.assign({}, m, { enabled: enabled }); delete doc.uid;
    if (doc.photo === undefined) doc.photo = "";
    if (uid !== ME_UID && !!m.enabled !== enabled)
      appendAccessNotice(doc, accessNoticeText([enabled ? "আপনার অ্যাক্সেস চালু করা হয়েছে" : "আপনার অ্যাক্সেস বন্ধ করা হয়েছে"]));
    return fbFs.doc("shops/" + FBS.shop + "/members/" + uid).set(doc).then(function () {
      upsertLocalMember(uid, doc);
      return { ok: true };
    }).catch(function (e) { return { ok: false, error: fbErr(e) }; });
  }
  function offerMigrateCheck() {
    var old = null;
    try { old = JSON.parse(sget("business-hisab-v2") || "null"); } catch (e) {}
    if (!old || !["p", "s", "e", "t"].some(function (k) { return (old[k] || []).length; })) return null;
    var count = H.OLD_KEYS.reduce(function (a, k) { return a + (old[k] || []).length; }, 0);
    return { count: count, data: old };
  }
  function migrateLocal(old) {
    if (!old) { var chk = offerMigrateCheck(); old = chk && chk.data; }
    if (!old) return Promise.resolve({ ok: false, error: "আগের কোনো ডাটা পাওয়া যায়নি।" });
    setStatus("পুরনো ডাটা ক্লাউডে তোলা হচ্ছে…");
    var jobs = [], c = 0;
    H.OLD_KEYS.forEach(function (k) {
      (old[k] || []).forEach(function (o) {
        if (!o || !o.id) return;
        if (!D[k].some(function (x) { return x.id === o.id; })) D[k].push(o);
        jobs.push(cput(k, o)); c++;
      });
    });
    lsave();
    return Promise.all(jobs).then(function () { setStatus(OKT); emit("migrateLocal", { count: c }); return { ok: true, count: c }; });
  }

  /* ======================================================================
   * ওয়েবসাইট অর্ডার আনা ও PIN লক
   * ==================================================================== */
  function fetchWebOrders() {
    var api = (D.settings && D.settings.webApi) || {};
    if (!api.url) return Promise.resolve({ ok: false, error: "ওয়েবসাইট API-র ঠিকানা সেটিংসে দেওয়া হয়নি।" });
    if (typeof fetch === "undefined") return Promise.resolve({ ok: false, error: "এই পরিবেশে নেটওয়ার্ক অনুরোধ করা যায় না।" });
    var headers = {};
    if (api.key) headers["x-api-key"] = api.key;
    return fetch(api.url, { headers: headers }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (data) {
      var list = Array.isArray(data) ? data : (data.orders || []);
      var existing = {};
      (D.webOrders || []).forEach(function (o) { if (o.extId) existing[o.extId] = 1; });
      var jobs = [], added = 0;
      list.forEach(function (raw) {
        var mapped = H.mapWebOrder(raw);
        if (mapped.extId && existing[mapped.extId]) return;
        var rec = Object.assign({ id: H.uid(), branchId: activeBranch() }, mapped);
        jobs.push(put("webOrders", rec)); added++;
      });
      return Promise.all(jobs).then(function () { emit("change", { op: "fetchWebOrders" }); return { ok: true, added: added, total: list.length }; });
    }).catch(function (e) { return { ok: false, error: String(e && e.message || e) }; });
  }
  function sha256Hex(text) {
    if (typeof require !== "undefined") {
      try { return Promise.resolve(require("crypto").createHash("sha256").update(text, "utf8").digest("hex")); } catch (e) {}
    }
    var subtle = (typeof crypto !== "undefined" && crypto.subtle) || (root.crypto && root.crypto.subtle);
    if (!subtle) return Promise.reject(new Error("crypto unavailable"));
    return subtle.digest("SHA-256", new TextEncoder().encode(text)).then(function (buf) {
      return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
    });
  }
  /* v1.0.27 (F-06/F-23): PIN সম্পূর্ণ ডিভাইস-স্থানীয় — হ্যাশ ক্লাউডে,
   * ব্যাকআপে বা স্ন্যাপশটে যায় না। নতুন হ্যাশ PBKDF2 (১,২০,০০০ বার);
   * পুরনো SHA-256 হ্যাশ মিললে নিজে থেকে PBKDF2-তে উঠে যায়। নতুন
   * PIN কমপক্ষে ৬ অঙ্ক (পুরনো ৪ অঙ্কের PIN বদলানো পর্যন্ত চলবে)।
   * ভুল চেষ্টায় ক্রমবর্ধমান অপেক্ষা (৫ বার → ৩০ সেকেন্ড, দ্বিগুণ করে
   * সর্বোচ্চ ৫ মিনিট) — এই ডিভাইসেই সংরক্ষিত। */
  var PIN_KEY = "hisab-pin-local";
  var PIN_ITER = 120000;
  function loadPin() {
    try { var o = JSON.parse(sget(PIN_KEY) || "null"); return (o && typeof o === "object") ? o : {}; } catch (e) { return {}; }
  }
  function savePin(o) { sset(PIN_KEY, JSON.stringify(o || {})); }
  function migrateLegacyPin(legacy) {
    if (!legacy || !legacy.pinHash) return;
    var cur = loadPin();
    if (cur.pinHash) return; /* এই ডিভাইসে আগেই PIN আছে */
    savePin({ enabled: !!legacy.enabled, pinHash: legacy.pinHash, salt: legacy.salt || "", algo: "sha256", biometric: !!legacy.biometric, fails: 0, lockUntil: 0 });
  }
  function pinState() {
    var p = loadPin();
    return { enabled: !!(p.enabled && p.pinHash), biometric: !!p.biometric };
  }
  function pinLockInfo() {
    var p = loadPin(), now = Date.now();
    var wait = p.lockUntil && p.lockUntil > now ? Math.ceil((p.lockUntil - now) / 1000) : 0;
    return { locked: wait > 0, waitSec: wait, fails: H.num(p.fails) };
  }
  function pbkdf2Hex(pin, salt, iter) {
    if (typeof require !== "undefined") {
      try { return Promise.resolve(require("crypto").pbkdf2Sync(String(pin), String(salt), iter, 32, "sha256").toString("hex")); } catch (e) {}
    }
    var subtle = (typeof crypto !== "undefined" && crypto.subtle) || (root.crypto && root.crypto.subtle);
    if (!subtle) return Promise.reject(new Error("crypto unavailable"));
    var enc = new TextEncoder();
    return subtle.importKey("raw", enc.encode(String(pin)), "PBKDF2", false, ["deriveBits"]).then(function (key) {
      return subtle.deriveBits({ name: "PBKDF2", salt: enc.encode(String(salt)), iterations: iter, hash: "SHA-256" }, key, 256);
    }).then(function (buf) {
      return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
    });
  }
  function pinSalt() {
    try {
      var a = new Uint8Array(16);
      (root.crypto || crypto).getRandomValues(a);
      return Array.from(a).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
    } catch (e) { return H.uid() + H.uid(); }
  }
  function setPin(pin) {
    pin = String(pin || "");
    if (!/^\d{6,8}$/.test(pin)) return Promise.resolve({ ok: false, error: "PIN ৬–৮ অঙ্কের সংখ্যা দিন।" });
    var salt = pinSalt();
    return pbkdf2Hex(pin, salt, PIN_ITER).then(function (hash) {
      var cur = loadPin();
      savePin({ enabled: true, pinHash: hash, salt: salt, algo: "pbkdf2", iter: PIN_ITER, biometric: !!cur.biometric, fails: 0, lockUntil: 0 });
      return { ok: true };
    }).catch(function () { return { ok: false, error: "PIN বসানো হয়নি।" }; });
  }
  function verifyPin(pin) {
    var p = loadPin();
    if (!p.enabled || !p.pinHash) return Promise.resolve(true);
    var info = pinLockInfo();
    if (info.locked) return Promise.resolve(false);
    var check = p.algo === "pbkdf2"
      ? pbkdf2Hex(pin, p.salt || "", H.num(p.iter) || PIN_ITER).then(function (h) { return h === p.pinHash; })
      : sha256Hex((p.salt || "") + ":" + String(pin)).then(function (h) { return h === p.pinHash; });
    return check.then(function (ok) {
      if (ok) {
        if (p.algo !== "pbkdf2") {
          /* পুরনো হ্যাশ → PBKDF2-তে তোলা (মালিক আটকাবেন না) */
          var salt = pinSalt();
          return pbkdf2Hex(pin, salt, PIN_ITER).then(function (hash) {
            savePin({ enabled: true, pinHash: hash, salt: salt, algo: "pbkdf2", iter: PIN_ITER, biometric: !!p.biometric, fails: 0, lockUntil: 0 });
            return true;
          }).catch(function () { savePin(Object.assign({}, p, { fails: 0, lockUntil: 0 })); return true; });
        }
        savePin(Object.assign({}, p, { fails: 0, lockUntil: 0 }));
        return true;
      }
      var fails = H.num(p.fails) + 1;
      var lockUntil = 0;
      if (fails >= 5) lockUntil = Date.now() + Math.min(300, 30 * Math.pow(2, fails - 5)) * 1000;
      savePin(Object.assign({}, p, { fails: fails, lockUntil: lockUntil }));
      return false;
    }).catch(function () { return false; });
  }
  function clearPin() {
    savePin({});
    return Promise.resolve({ ok: true });
  }
  function setPinBiometric(on) {
    var p = loadPin();
    savePin(Object.assign({}, p, { biometric: !!on }));
    return Promise.resolve({ ok: true });
  }

  /* ======================================================================
   * v1.0.3: খাতা এন্ট্রি, ব্যবসার নোট, ব্যবসা প্রোফাইল/প্রাইমারি/ডিলিট,
   * টেনে রিলোডের জন্য ক্লাউড রিফ্রেশ
   * ==================================================================== */
  function khataValidate(input, editing) {
    var errors = [];
    if (!H.nm((input && input.who) || "") && !editing) errors.push({ code: "no-name", msg: "পক্ষের নাম দিন।" });
    if (!(H.num(input && input.a) > 0)) errors.push({ code: "bad-amount", msg: "টাকার অঙ্ক দিন।" });
    var d = (input && input.d) || H.todayStr();
    if (!H.isDateStr(d)) errors.push({ code: "bad-date", msg: "তারিখ ঠিক নেই।" });
    else if (H.isMonthLocked(D, d)) errors.push({ code: "month-locked", msg: H.monthOf(d) + " মাস লক করা আছে।" });
    if (editing && H.isMonthLocked(D, editing.d)) errors.push({ code: "month-locked", msg: H.monthOf(editing.d) + " মাস লক করা আছে — এই এন্ট্রি বদলানো যাবে না।" });
    return errors;
  }
  function addKhataEntry(input) {
    input = input || {};
    /* v1.0.26: খাতা এন্ট্রির শাখায় অনুমতি লাগবে */
    if (!canBranch(input.branchId || activeBranch())) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    var errors = khataValidate(input, null);
    if (errors.length) return Promise.resolve({ ok: false, errors: errors, warnings: [] });
    /* v1.0.7: মোবাইল আগের পক্ষের সঙ্গে মিললে সেই পক্ষেই এন্ট্রি (forceParty হলে নয়) */
    var khataDup = dupMobileReuse(input.k === "p" ? "p" : "s", input.who, input.ph, input.forceParty);
    if (khataDup) input = Object.assign({}, input, { who: khataDup.name });
    var built = H.buildKhataEntry(D, {
      k: input.k, who: input.who, ph: input.ph, dir: input.dir, a: input.a,
      d: input.d || H.todayStr(), n: input.n, m: input.m, photo: input.photo,
      branchId: input.branchId || activeBranch()
    });
    var recs = [{ k: "khata", record: built.entry }];
    if (built.tx) recs.push({ k: "t", record: built.tx });
    return syncRecords(recs)
      .then(function () { return logCreate("khata", built.entry); })
      .then(function () {
        emit("change", { op: "addKhataEntry" });
        return { ok: true, warnings: withPartyWarning([], khataDup ? dupMobileWarning(built.entry.k, khataDup) : null), partyReused: khataDup || undefined, entry: built.entry, tx: built.tx, balance: H.partyLedger(D, built.entry.k, built.entry.who, "", "") ? H.partyLedger(D, built.entry.k, built.entry.who, "", "").balance : H.khataNet(D, built.entry.k, built.entry.who) };
      });
  }
  function editKhataEntry(id, input) {
    input = input || {};
    var entry = (D.khata || []).find(function (x) { return x.id === id; });
    if (!entry) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "খাতা এন্ট্রি পাওয়া যায়নি।" }], warnings: [] });
    /* v1.0.26: দুই শাখাতেই অনুমতি — এন্ট্রির শাখা ও গন্তব্য শাখা */
    if (!canBranch(H.branchOf(entry))) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই এন্ট্রি অন্য শাখার — এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    if (input.branchId !== undefined && input.branchId && !canBranch(input.branchId)) return Promise.resolve({ ok: false, errors: [{ code: "branch-denied", msg: "এই শাখায় কাজের অনুমতি নেই।" }], warnings: [] });
    var errors = khataValidate(Object.assign({}, input, { who: entry.who }), entry);
    if (errors.length) return Promise.resolve({ ok: false, errors: errors, warnings: [] });
    var before = H.clone(entry);
    var res = H.applyKhataEdit(D, entry, input);
    var jobs = [put("khata", entry)];
    if (res.removedTx) jobs.push(cdel("t", res.removedTx.id));
    if (res.tx) jobs.push(cput("t", res.tx));
    lsave();
    return Promise.all(jobs).then(function () { return logEdit("khata", before, entry); })
      .then(function () {
        emit("change", { op: "editKhataEntry" });
        var led = H.partyLedger(D, entry.k, entry.who, "", "");
        return { ok: true, warnings: [], entry: entry, tx: res.tx, balance: led ? led.balance : H.khataNet(D, entry.k, entry.who) };
      });
  }
  function deleteKhataEntry(id) {
    var entry = (D.khata || []).find(function (x) { return x.id === id; });
    if (!entry) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "খাতা এন্ট্রি পাওয়া যায়নি।" }], warnings: [] });
    if (H.isMonthLocked(D, entry.d)) return Promise.resolve({ ok: false, errors: [{ code: "month-locked", msg: H.monthOf(entry.d) + " মাস লক করা আছে — এই এন্ট্রি মোছা যাবে না।" }], warnings: [] });
    return del("khata", id).then(function (res) {
      return { ok: !!(res && res.ok), errors: res && res.ok ? [] : [{ code: "del", msg: (res && res.error) || "মোছা হয়নি।" }], warnings: [] };
    });
  }
  function saveNote(input) {
    input = input || {};
    var text = H.nm(input.text || "");
    if (!text && !H.nm(input.title || "")) return Promise.resolve({ ok: false, errors: [{ code: "empty", msg: "নোট লিখুন।" }], warnings: [] });
    var rec, before = null;
    if (input.id) {
      rec = (D.notes || []).find(function (x) { return x.id === input.id; });
      if (!rec) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "নোট পাওয়া যায়নি।" }], warnings: [] });
      before = H.clone(rec);
      rec.title = H.nm(input.title || ""); rec.text = text;
      /* v1.0.26: নোটের শাখা এডিটে বদলানো যায় */
      if (input.branchId !== undefined && input.branchId) rec.branchId = input.branchId;
      rec.updatedAt = new Date().toISOString();
    } else {
      rec = {
        id: H.uid(), d: input.d || H.todayStr(), title: H.nm(input.title || ""), text: text,
        ts: new Date().toISOString(), updatedAt: "", branchId: input.branchId || activeBranch()
      };
    }
    return put("notes", rec).then(function () { return before ? logEdit("notes", before, rec) : logCreate("notes", rec); })
      .then(function () { emit("change", { op: "saveNote" }); return { ok: true, warnings: [], note: rec }; });
  }
  function saveShopProfile(patch) {
    patch = patch || {};
    var cur = (D.g || [])[0] || { id: "main" };
    var rec = Object.assign({}, cur, {
      id: "main",
      name: patch.name !== undefined ? H.nm(patch.name) : (cur.name || ""),
      ph: patch.ph !== undefined ? H.nm(patch.ph) : (cur.ph || ""),
      addr: patch.addr !== undefined ? H.nm(patch.addr) : (cur.addr || ""),
      type: patch.type !== undefined ? H.nm(patch.type) : (cur.type || ""),
      nid: patch.nid !== undefined ? H.nm(patch.nid) : (cur.nid || ""),
      age: patch.age !== undefined ? H.nm(patch.age) : (cur.age || ""),
      mobile: patch.mobile !== undefined ? H.nm(patch.mobile) : (cur.mobile || "")
    });
    if (!rec.name) return Promise.resolve({ ok: false, errors: [{ code: "no-name", msg: "ব্যবসার নাম দিন।" }], warnings: [] });
    return put("g", rec).then(function () {
      return logRaw("ব্যবসার প্রোফাইল", rec.name, "এডিট", [["নাম", cur.name || "", rec.name]]);
    }).then(function () { emit("change", { op: "saveShopProfile" }); return { ok: true, warnings: [], shop: H.shopInfo(D) }; });
  }
  function setPrimaryBranch(id) {
    var branches = H.branchesOf(D);
    var target = branches.find(function (b) { return b.id === id; });
    if (!target) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "শাখা পাওয়া যায়নি।" }], warnings: [] });
    if (!D.branches || !D.branches.length) D.branches = branches.map(function (b) { return Object.assign({}, b); });
    var jobs = [];
    D.branches.forEach(function (b) {
      var shouldMain = b.id === id;
      if (!!b.main !== shouldMain) { b.main = shouldMain; jobs.push(put("branches", b)); }
    });
    setBranch(id);
    return Promise.all(jobs).then(function () {
      return logRaw("শাখা", target.name, "প্রাইমারি সেট", [["প্রাইমারি শাখা", "", target.name]]);
    }).then(function () { emit("change", { op: "setPrimaryBranch" }); return { ok: true, warnings: [], branch: target }; });
  }
  function deleteBranch(id) {
    var branches = H.branchesOf(D);
    var target = branches.find(function (b) { return b.id === id; });
    if (!target) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "শাখা পাওয়া যায়নি।" }], warnings: [] });
    if (H.primaryBranchId(D) === id) return Promise.resolve({ ok: false, errors: [{ code: "primary", msg: "এটি প্রাইমারি ব্যবসা — আগে অন্য শাখাকে প্রাইমারি করুন, তারপর মুছুন।" }], warnings: [] });
    var counts = H.branchRecordCount(D, id);
    if (counts.total > 0) {
      return Promise.resolve({
        ok: false, recordCount: counts.total,
        errors: [{ code: "has-records", msg: "এই শাখায় " + counts.total + "টি রেকর্ড আছে — ডাটা বাঁচাতে মুছা যাবে না। আগে রেকর্ডগুলো অন্য শাখায় সরান বা ব্যাকআপ নিয়ে রাখুন।" }],
        warnings: []
      });
    }
    D.branches = (D.branches || []).filter(function (b) { return b.id !== id; });
    if (activeBranch() === id) setBranch(H.primaryBranchId(D));
    lsave();
    return cdel("branches", id).then(function () {
      return logRaw("শাখা", target.name, "মোছা", [["শাখা", target.name, "মুছে ফেলা হয়েছে"]]);
    }).then(function () { emit("change", { op: "deleteBranch" }); return { ok: true, warnings: [], branch: target }; });
  }
  /* টেনে রিলোড: ক্লাউড থেকে সর্বশেষ ডাটা আবার পড়া (স্ন্যাপশটের একই পথ);
   * ক্লাউড না থাকলে ফোনের সংরক্ষিত ডাটা আবার পড়ে রেন্ডার হয়। */
  function refreshFromCloud() {
    if (col) {
      setStatus("রিলোড হচ্ছে…");
      return col.get().then(function (snap) {
        var docs = snap.docs.map(function (d) { return { id: d.id, data: d.data() }; });
        /* v1.0.5 (#9): rebuildFromDocs UNSENT রেকর্ড ফিরিয়ে আনে;
         * তারপর সেগুলো আবার পাঠানোর চেষ্টা হয়। */
        /* v1.0.20: রিলোডেও মোছা-ছড়ানো বাধা — ২০%-এর বেশি কমলে
         * মালিকের সিদ্ধান্ত ছাড়া প্রয়োগ নয়। */
        var _lb = businessCount(D); var _nd = rebuildFromDocs(docs); var _nb = businessCount(_nd);
        var _fp = docsFingerprint(docs);
        if (_lb > 0 && (_nb === 0 || _nb < _lb * 0.8) && !wipeGuardDecided()[_fp]) {
          takeSnapshot("presync");
          pendingWipe = { docs: docs, empty: !snap.docs.length, localBiz: _lb, newBiz: _nb, localCount: countRecords(D), newCount: countRecords(_nd), fp: _fp };
          setStatus("⚠ ক্লাউড থেকে অনেক তথ্য কমে যাচ্ছে — সিদ্ধান্ত দরকার", 1);
          emit("wipeGuard", wipeGuardInfo());
          return { ok: false, cloud: true, wipeGuard: true, localBiz: _lb, newBiz: _nb };
        }
        var _lc = countRecords(D); if (_lc > 0 && countRecords(_nd) !== _lc) takeSnapshot("presync"); D = _nd;
        ensureProductCodesStore("refresh").catch(function () {});
        markSynced();
        sset(cloudCountKey(), String(_nb));
        lastDocsFp = docsFingerprint(docs);
        lsave();
        if (isOwner()) fetchBlocked();
        return retryUnsent({ manual: true }).then(function (rr) {
          updateSyncStatus();
          emit("refresh", { cloud: true, unsent: rr.remaining });
          return { ok: true, cloud: true, unsent: rr.remaining };
        });
      }).catch(function (e) {
        setStatus(BADT, 1);
        emitError(e, { type: "refresh" });
        return { ok: false, cloud: true, error: "ক্লাউড থেকে রিলোড হয়নি — ইন্টারনেট দেখুন।" };
      });
    }
    try {
      var parsed = null;
      var r = sget(KEY);
      if (r) parsed = JSON.parse(r);
      D = Object.assign(H.emptyData(), parsed || {});
      H.migrateData(D, { numLocale: sget("hisab-num") || undefined });
      H.seedHeads(D);
      H.runAuto(D);
      lsave();
      emit("refresh", { cloud: false });
      return Promise.resolve({ ok: true, cloud: false });
    } catch (e) {
      return Promise.resolve({ ok: false, cloud: false, error: "রিলোড হয়নি।" });
    }
  }

  /* v1.0.6: ব্যাচ-ভাগ সংরক্ষণ — বিদ্যমান স্টক তারিখ অনুযায়ী ভাগ করা।
   * splits: [{exp, bt, q}] — মোট বর্তমান স্টকের বেশি হতে পারবে না। */
  function saveBatchSplits(productId, splits) {
    var q = (D.k || []).find(function (x) { return x.id === productId; });
    if (!q) return Promise.resolve({ ok: false, errors: [{ code: "not-found", msg: "পণ্য পাওয়া যায়নি।" }], warnings: [] });
    var clean = (splits || []).map(function (sp) {
      return { d: H.todayStr(), exp: String(sp.exp || ""), bt: H.nm(sp.bt || ""), q: H.num(sp.q) };
    }).filter(function (sp) { return sp.q > 0; });
    for (var i = 0; i < clean.length; i++) {
      if (!H.isDateStr(clean[i].exp)) return Promise.resolve({ ok: false, errors: [{ code: "expiry-bad", msg: "প্রতিটা ব্যাচের মেয়াদের তারিখ সঠিকভাবে দিন।" }], warnings: [] });
    }
    var bs = H.batchStock(D, q.n, null);
    var want = clean.reduce(function (a, sp) { return a + sp.q; }, 0);
    if (want > bs.total + 0.0001) {
      return Promise.resolve({ ok: false, errors: [{ code: "split-too-much", msg: "ভাগের মোট (" + want + ") বর্তমান স্টকের (" + bs.total + ") বেশি হতে পারবে না।" }], warnings: [] });
    }
    var before = H.clone(q);
    q.batchSplits = (q.batchSplits || []).concat(clean);
    return put("k", q).then(function () { return logEdit("k", before, q); })
      .then(function () { emit("change", { op: "saveBatchSplits" }); return { ok: true, warnings: [], product: q, batches: H.batchStock(D, q.n, null).batches }; });
  }
  /* v1.0.6: কাস্টম রোল */
  function saveCustomRole(role) {
    var res = H.upsertCustomRole(D, role || {});
    if (!res.ok) return Promise.resolve({ ok: false, errors: [{ code: "role", msg: res.error }], warnings: [] });
    return saveSettings().then(function () { return logHistory("রোল", { ent: "কাস্টম রোল", ref: res.role.label }); })
      .then(function () { emit("change", { op: "saveCustomRole" }); return { ok: true, warnings: [], role: res.role }; });
  }
  function deleteCustomRole(id) {
    var res = H.deleteCustomRole(D, id, MEMBERS);
    if (!res.ok) return Promise.resolve({ ok: false, errors: [{ code: "role", msg: res.error }], warnings: [] });
    return saveSettings().then(function () { emit("change", { op: "deleteCustomRole" }); return { ok: true, warnings: [] }; });
  }

  /* ---------------- S অবজেক্ট (API চুক্তি) ---------------- */
  var S = {
    load: load, save: save, migrate: migrate,
    exportBackup: exportBackup, importBackup: importBackup, downloadBackup: downloadBackup,
    initFirebase: initFirebase, onChange: onChange, onStatus: onStatus, onGate: onGate, onError: onError,
    logHistory: logHistory, logEdit: logEdit, logDel: logDel, logCreate: logCreate, logRaw: logRaw, history: history,
    dataVersion: dataVersion, ensureProductCodes: ensureProductCodesStore,
    currentUser: currentUser, setCurrentUser: setCurrentUser, can: can, flag: flag, isOwner: isOwner, canBranch: canBranch, allowedBranchIds: allowedBranchIds, sanitizeBranches: sanitizeBranches,
    myProfile: myProfile, updateMyProfile: updateMyProfile, memberChoices: memberChoices, resolveMemberChoice: resolveMemberChoice, setMemberDesignation: setMemberDesignation, changeMyPassword: changeMyPassword, designationOf: designationOf,
    featureOn: featureOn, setFeature: setFeature, updateSettings: updateSettings, saveSettings: saveSettings,
    getTheme: getTheme, setTheme: setTheme, deviceId: deviceId, deviceLabel: deviceLabel,
    syncChoices: syncChoices, syncChoiceCount: syncChoiceCount, resolveSyncChoice: resolveSyncChoice,
    activeBranch: activeBranch, setBranch: setBranch,
    put: put, del: del, cput: cput, cdel: cdel, syncRecords: syncRecords, syncRemoved: syncRemoved,
    addPurchase: addPurchase, editPurchase: editPurchase, addSale: addSale, editSale: editSale,
    learnAliases: learnAliases, setClaimSettled: setClaimSettled,
    updateClaimNote: updateClaimNote, setBillPhoto: setBillPhoto, deleteProductPhoto: deleteProductPhoto,
    addMaster: addMaster, renameMaster: renameMaster, deleteMaster: deleteMaster, migrateMasterLists: migrateMasterLists,
    addReturn: addReturn, editReturn: editReturn, addPayment: addPayment,
    addExpense: addExpense, editExpense: editExpenseOp, editTx: editTxOp, addManualTx: addManualTx, editAdjustment: editAdjustment,
    addAdjustment: addAdjustment, saveProduct: saveProduct, archiveProduct: archiveProduct,
    storageUsage: storageUsage, storageUsageAsync: storageUsageAsync, storageError: storageError,
    migratePhotos: migratePhotos, deviceId: deviceId, regenerateBarcodes894: regenerateBarcodes894, assignMissingBarcodes: assignMissingBarcodes, repairBarcodes: repairBarcodes, renumberBarcodes: renumberBarcodes, saveDeliveryOptions: saveDeliveryOptions, addDeliverySettlement: addDeliverySettlement, addDeliveryLumpSettlement: addDeliveryLumpSettlement, saveParty: saveParty, addHead: addHead, renameHead: renameHeadOp,
    saveFixed: saveFixed, fxPayMonth: fxPayMonth, runAutoNow: runAutoNow,
    saveFund: saveFund, saveAsset: saveAsset, assetDispose: assetDispose, assignWebOrderBranch: assignWebOrderBranch, backfillStamps: backfillStamps,
    addBranch: addBranch, updateBranch: updateBranch, addTransfer: addTransfer, receiveTransfer: receiveTransfer,
    approveTransfer: approveTransfer, rejectTransfer: rejectTransfer, canApproveTransfer: canApproveTransfer,
    addCashClosing: addCashClosing, editCashClosing: editCashClosing, saveBankRecon: saveBankRecon, moveBankReconBranch: moveBankReconBranch, cashClosingAdjustment: cashClosingAdjustment,
    addKhataEntry: addKhataEntry, editKhataEntry: editKhataEntry, deleteKhataEntry: deleteKhataEntry,
    saveNote: saveNote, saveShopProfile: saveShopProfile,
    setPrimaryBranch: setPrimaryBranch, deleteBranch: deleteBranch, refreshFromCloud: refreshFromCloud,
    addEmployee: addEmployee, addPayroll: addPayroll, editPayroll: editPayroll, addCheque: addCheque, editCheque: editCheque, clearCheque: clearCheque, bounceCheque: bounceCheque,
    addQuotation: addQuotation, editQuotation: editQuotation, convertQuotation: convertQuotation, addChallan: addChallan, editChallan: editChallan,
    addPurchaseOrder: addPurchaseOrder, editPurchaseOrder: editPurchaseOrder, receivePurchaseOrder: receivePurchaseOrder,
    addStockCount: addStockCount, moveStockCountBranch: moveStockCountBranch, applyStockCount: applyStockCountOp, convertWebOrder: convertWebOrder,
    lockMonth: lockMonth, unlockMonth: unlockMonth, closeYear: closeYear, recordInstallmentPayment: recordInstallmentPayment,
    signIn: signIn, signOut: signOut, sendPasswordReset: sendPasswordReset,
    ownerSetup: ownerSetup, staffConnect: staffConnect, connectionCode: connectionCode,
    completeOwnerSetup: completeOwnerSetup, leaveMulti: leaveMulti,
    createStaffUser: createStaffUser, updateMember: updateMember, setMemberEnabled: setMemberEnabled,
    saveBatchSplits: saveBatchSplits, saveCustomRole: saveCustomRole, deleteCustomRole: deleteCustomRole,
    linkMemberToEmployee: linkMemberToEmployee, createEmployeeForMember: createEmployeeForMember,
    refreshMembers: refreshMembers, setEmployeeActive: setEmployeeActive,
    employeeById: employeeById, memberForEmployee: memberForEmployee, employeeAccessInfo: employeeAccessInfo,
    memberLinkState: memberLinkState, membersNeedingLink: membersNeedingLink, employeesWithoutAccess: employeesWithoutAccess,
    validateStaffCreate: validateStaffCreate, unsentCount: unsentCount, unsentList: unsentList, retryUnsent: retryUnsent, retryHaltState: retryHaltState, unsentStatusText: unsentStatusText,
    retryUnsentEntry: retryUnsentEntry, refreshMemberWmaps: refreshMemberWmaps,
    canWriteCfg: canWriteCfg, blockedList: blockedList, ownerBlockedList: ownerBlockedList, ownerBlockedCount: ownerBlockedCount, fetchBlocked: fetchBlocked, resolveBlocked: resolveBlocked, sweepCfgUnsent: sweepCfgUnsent,
    takeSnapshot: takeSnapshot, listSnapshots: listSnapshots, restoreSnapshot: restoreSnapshot, lastSyncAt: lastSyncAt, countRecords: countRecords, snapshotTotals: snapshotTotals, healBranches: healBranches,
    versionBlockedInfo: versionBlockedInfo, resetVersionGate: resetVersionGate, currentMarker: currentMarker, appVersionCode: function () { return APP_VC; }, appVersionName: function () { return APP_VN; },
    heldDelInfo: heldDelInfo, confirmHeldDels: confirmHeldDels, discardHeldDels: discardHeldDels, isHeldDel: isHeldDel,
    wipeGuardInfo: wipeGuardInfo, acceptWipeGuard: acceptWipeGuard, rejectWipeGuard: rejectWipeGuard, emptyUpwardBlocked: emptyUpwardBlocked, lastCloudCount: lastCloudCount, businessCount: businessCount,
    rulesText: rulesText, fbErr: fbErr, parseCfg: parseCfg, b64e: b64e, b64d: b64d,
    offerMigrateCheck: offerMigrateCheck, migrateLocal: migrateLocal,
    autoBackupDue: autoBackupDue, checkAutoBackup: checkAutoBackup,
    fetchWebOrders: fetchWebOrders, setPin: setPin, verifyPin: verifyPin, clearPin: clearPin, pinState: pinState, pinLockInfo: pinLockInfo, setPinBiometric: setPinBiometric,
    mustChangePassword: mustChangePassword, setMustChangePw: setMustChangePw, myAccessNotices: myAccessNotices, dismissAccessNotices: dismissAccessNotices, resolvePhotoVal: resolvePhotoVal, weakPassword: weakPassword,
    pendingFbHash: pendingFbHash, acceptFbHash: acceptFbHash, rejectFbHash: rejectFbHash,
    importProductsStore: importProductsStore, cloudDocBody: cloudDocBody, safePhotoVal: safePhotoVal,
    configure: function (cfg) { if (cfg && cfg.storage) storage = cfg.storage; if (cfg && cfg.onGate) fbOpts.onGate = cfg.onGate; },
    _resetForTest: resetForTest,
    _internals: {
      docIdFor: docIdFor, parseDocId: parseDocId, rebuildFromDocs: rebuildFromDocs, nextCode: nextCode, myCode: myCode,
      _setDownscalerForTest: function (fn) { downscalerForTest = fn; }, _storageFail: storageFail,
      reportSyncConflicts: reportSyncConflicts, pendingConflicts: function () { return PENDING_CONFLICTS.slice(); }, backfillStampsIn: backfillStampsIn, stableContent: stableContent, docsFingerprint: docsFingerprint, conflictFingerprint: conflictFingerprint, queueSnapshot: queueSnapshot, processSnapshot: processSnapshot, scheduleStampBackfill: scheduleStampBackfill,
      /* টেস্ট হুক (v1.0.5): আসল Firebase ছাড়া মক বসানো */
      setCloudForTest: function (o) {
        o = o || {};
        if (o.col !== undefined) col = o.col;
        if (o.fbFs !== undefined) fbFs = o.fbFs;
        if (o.fbFactory !== undefined) fbFactoryForTest = o.fbFactory;
        if (o.members !== undefined) { MEMBERS = o.members; D.users = MEMBERS.map(mapMemberToUser); }
        if (o.meUid !== undefined) ME_UID = o.meUid;
        if (o.me !== undefined) ME = o.me;
        if (o.multi !== undefined) { MULTI = !!o.multi; if (MULTI && !FBS) FBS = { cfg: { projectId: "test-project" }, shop: "main" }; }
        if (o.fbs !== undefined) FBS = o.fbs;
        if (o.fbAuth !== undefined) fbAuth = o.fbAuth;
        if (o.firebase !== undefined) root.firebase = o.firebase;
        if (o.fbFsDoc !== undefined) fbFs = o.fbFsDoc;
      },
      getUnsent: function () { return H.clone(UNSENT); }, commitOps: commitOps, flushHistoryQueue: flushHistoryQueue, cloudBatchAvailable: cloudBatchAvailable,
      markUnsent: markUnsent, clearUnsent: clearUnsent,
      /* v1.0.22 টেস্ট হুক: ঘরভিত্তিক মিল + IDB */
      mergeFields: mergeFields, getBase: getBase, flushBaseUpdates: flushBaseUpdates, fieldHash: fieldHash,
      /* v1.0.24 টেস্ট হুক: গেট/ব্রেকার/ইতিহাস-সীমা */
      checkVersionGate: checkVersionGate, raiseVersionMarker: raiseVersionMarker, markerOf: markerOf, streakFrozen: streakFrozen, histFailMap: histFailMap,
      setAppVcForTest: function (vc) { APP_VC = vc; },
      /* v1.0.23 টেস্ট হুক: প্রোফাইল মিল/বাছাই */
      memberMergeCheck: memberMergeCheck, applyPendingToMe: applyPendingToMe, loadMprofPend: loadMprofPend, loadMprofChoices: loadMprofChoices, registerMemberPhoto: registerMemberPhoto, memberPhotoOf: memberPhotoOf,
      syncBaseSnapshot: function () { loadSyncBase(); return H.clone(SYNCBASE); },
      initIdbStorage: initIdbStorage, gcBlobs: gcBlobs, blobKeyFor: blobKeyFor,
      idbState: function () { return { ok: IDB.ok, migrated: IDB_MIGRATED, blobs: Object.keys(BLOBS).length, snaps: Object.keys(SNAP_PAYLOADS).length }; },
      setIdbForTest: function (fake) {
        IDB = { ok: false, db: null, ready: null }; IDB_MIGRATED = false;
        BLOBS = {}; BLOBS_WRITTEN = {}; PHOTO_BLOBKEY = {}; SNAP_PAYLOADS = {};
        if (fake) { root.indexedDB = fake; } else { try { delete root.indexedDB; } catch (e) { root.indexedDB = undefined; } }
      },
      getSnapPayload: getSnapPayload, snapPayloadPhotos: snapPayloadPhotos
    }
  };
  Object.defineProperty(S, "D", { get: function () { return D; }, set: function (v) { D = v; } });
  Object.defineProperty(S, "MULTI", { get: function () { return MULTI; } });
  Object.defineProperty(S, "KEY", { get: function () { return KEY; } });
  Object.defineProperty(S, "FBS", { get: function () { return FBS; } });
  Object.defineProperty(S, "MEMBERS", { get: function () { return MEMBERS; } });
  Object.defineProperty(S, "ME", { get: function () { return ME; } });
  Object.defineProperty(S, "ME_UID", { get: function () { return ME_UID; } });
  return S;
});
