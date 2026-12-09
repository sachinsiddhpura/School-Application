/*
 * Shared code for every page: data store (one JSON document), language toggle,
 * login session, navbar/footer and small helpers.
 *
 * Data store
 *   - When the site is opened through `node server.js`, the whole portal data lives in
 *     data/data.json on the server (GET/PUT /api/db).
 *   - When the HTML files are opened directly (file://) the same JSON document is kept in
 *     the browser's localStorage, and the officer can download it as data.json.
 */
var DPE = (function ($) {
  "use strict";

  var LS_DB = "dpe_db", LS_LANG = "dpe_lang", SESSION_KEY = "dpe_session";
  var I18N = window.DPE_I18N;
  var lang = "en";
  try { lang = localStorage.getItem(LS_LANG) || "en"; } catch (e) { /* ignore */ }
  if (!I18N[lang]) lang = "en";

  /* ---------------- helpers ---------------- */
  function esc(s) { return $("<div>").text(s == null ? "" : String(s)).html(); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function now() { return new Date().toISOString(); }
  function qs(name) { return new URLSearchParams(window.location.search).get(name); }
  function toGuDigits(s) {
    return String(s).replace(/[0-9]/g, function (d) { return "૦૧૨૩૪૫૬૭૮૯"[d]; });
  }
  function num(n) {
    if (n === "" || n == null || isNaN(n)) return "";
    var s = Number(n).toLocaleString("en-IN");
    return lang === "gu" ? toGuDigits(s) : s;
  }
  function fmtDate(iso, withTime) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d)) return iso;
    var opts = { day: "2-digit", month: "short", year: "numeric" };
    if (withTime) { opts.hour = "2-digit"; opts.minute = "2-digit"; }
    return d.toLocaleString(lang === "gu" ? "gu-IN" : "en-IN", opts);
  }

  /* ---------------- i18n ---------------- */
  function t(key, vars) {
    var s = (I18N[lang] && I18N[lang][key]) || I18N.en[key] || key;
    if (vars) { $.each(vars, function (k, v) { s = s.split("{" + k + "}").join(v); }); }
    return s;
  }
  function L(obj) { // pick {en, gu} text
    if (obj == null) return "";
    if (typeof obj === "string") return obj;
    return obj[lang] || obj.en || "";
  }
  function applyI18n(root) {
    var $r = $(root || document);
    $r.find("[data-i18n]").each(function () { $(this).text(t($(this).data("i18n"))); });
    $r.find("[data-i18n-html]").each(function () { $(this).html(t($(this).data("i18n-html"))); });
    $r.find("[data-i18n-ph]").each(function () { $(this).attr("placeholder", t($(this).data("i18n-ph"))); });
    document.documentElement.lang = lang === "gu" ? "gu" : "en";
    $("body").toggleClass("lang-gu", lang === "gu");
    var titleKey = $("body").data("title");
    if (titleKey) document.title = t(titleKey) + " | " + t("brand.title");
  }
  /* use a language on this page only, without changing the saved choice (orders and certificates are always in Gujarati) */
  function useLang(l) { lang = I18N[l] ? l : lang; applyI18n(); }
  /* build some HTML in another language without touching the page (the order preview is always in Gujarati) */
  function inLang(l, fn) { var keep = lang; lang = I18N[l] ? l : lang; try { return fn(); } finally { lang = keep; } }
  function setLang(l) {
    lang = I18N[l] ? l : "en";
    try { localStorage.setItem(LS_LANG, lang); } catch (e) { /* ignore */ }
    renderChrome();
    applyI18n();
    $(document).trigger("dpe:lang", [lang]);
  }

  /* District > taluka > village master (sample: Ahmedabad and Gandhinagar only). Copied into data.json on first run;
     the head office manages it from the Masters screen. Values stored in applications are the English names. */
  var LOC_SEED = [{"en":"Ahmedabad","gu":"અમદાવાદ","talukas":[{"en":"Ahmedabad City","gu":"અમદાવાદ શહેર","villages":[{"en":"Vastrapur","gu":"વસ્ત્રાપુર"},{"en":"Naranpura","gu":"નારણપુરા"},{"en":"Maninagar","gu":"મણિનગર"},{"en":"Chandkheda","gu":"ચાંદખેડા"}]},{"en":"Bavla","gu":"બાવળા","villages":[{"en":"Bavla","gu":"બાવળા"},{"en":"Kerala","gu":"કેરાલા"},{"en":"Rajoda","gu":"રાજોડા"}]},{"en":"Daskroi","gu":"દસ્ક્રોઈ","villages":[{"en":"Aslali","gu":"અસલાલી"},{"en":"Kuha","gu":"કુહા"},{"en":"Bareja","gu":"બારેજા"},{"en":"Hathijan","gu":"હાથીજણ"}]},{"en":"Detroj-Rampura","gu":"દેત્રોજ-રામપુરા","villages":[{"en":"Detroj","gu":"દેત્રોજ"},{"en":"Rampura","gu":"રામપુરા"}]},{"en":"Dhandhuka","gu":"ધંધુકા","villages":[{"en":"Dhandhuka","gu":"ધંધુકા"},{"en":"Fedra","gu":"ફેદરા"},{"en":"Pachham","gu":"પચ્છમ"}]},{"en":"Dholera","gu":"ધોલેરા","villages":[{"en":"Dholera","gu":"ધોલેરા"},{"en":"Bavaliyari","gu":"બાવળીયારી"}]},{"en":"Dholka","gu":"ધોળકા","villages":[{"en":"Dholka","gu":"ધોળકા"},{"en":"Koth","gu":"કોઠ"},{"en":"Saroda","gu":"સરોડા"}]},{"en":"Mandal","gu":"માંડલ","villages":[{"en":"Mandal","gu":"માંડલ"},{"en":"Vithalapur","gu":"વિઠ્ઠલાપુર"}]},{"en":"Sanand","gu":"સાણંદ","villages":[{"en":"Sanand","gu":"સાણંદ"},{"en":"Changodar","gu":"ચાંગોદર"},{"en":"Moraiya","gu":"મોરૈયા"}]},{"en":"Viramgam","gu":"વિરમગામ","villages":[{"en":"Viramgam","gu":"વિરમગામ"},{"en":"Jakhwada","gu":"જખવાડા"},{"en":"Kumarkhan","gu":"કુમારખાણ"}]}]},{"en":"Ahmedabad Corporation","gu":"અમદાવાદ કોર્પોરેશન","corp":true,"talukas":[{"en":"Central Zone","gu":"મધ્ય ઝોન","villages":[]},{"en":"East Zone","gu":"પૂર્વ ઝોન","villages":[]},{"en":"West Zone","gu":"પશ્ચિમ ઝોન","villages":[]},{"en":"New West Zone","gu":"નવો પશ્ચિમ ઝોન","villages":[]},{"en":"North Zone","gu":"ઉત્તર ઝોન","villages":[]},{"en":"South Zone","gu":"દક્ષિણ ઝોન","villages":[]},{"en":"North West Zone","gu":"ઉત્તર પશ્ચિમ ઝોન","villages":[]},{"en":"South West Zone","gu":"દક્ષિણ પશ્ચિમ ઝોન","villages":[]}]},{"en":"Gandhinagar","gu":"ગાંધીનગર","talukas":[{"en":"Gandhinagar","gu":"ગાંધીનગર","villages":[{"en":"Adalaj","gu":"અડાલજ"},{"en":"Pethapur","gu":"પેથાપુર"},{"en":"Uvarsad","gu":"ઉવારસદ"},{"en":"Randesan","gu":"રાંદેસણ"}]},{"en":"Dehgam","gu":"દહેગામ","villages":[{"en":"Dehgam","gu":"દહેગામ"},{"en":"Bahiyal","gu":"બહિયલ"},{"en":"Rakhiyal","gu":"રખિયાલ"},{"en":"Zak","gu":"ઝાક"}]},{"en":"Kalol","gu":"કલોલ","villages":[{"en":"Kalol","gu":"કલોલ"},{"en":"Saij","gu":"સઈજ"},{"en":"Chhatral","gu":"છત્રાલ"},{"en":"Dingucha","gu":"ડીંગુચા"}]},{"en":"Mansa","gu":"માણસા","villages":[{"en":"Mansa","gu":"માણસા"},{"en":"Itadra","gu":"ઈટાદરા"},{"en":"Lodra","gu":"લોદરા"},{"en":"Charada","gu":"ચરાડા"}]}]},{"en":"Gandhinagar Corporation","gu":"ગાંધીનગર કોર્પોરેશન","corp":true,"talukas":[{"en":"North Zone","gu":"ઉત્તર ઝોન","villages":[]},{"en":"South Zone","gu":"દક્ષિણ ઝોન","villages":[]}]},{"en":"Rajkot","gu":"રાજકોટ","talukas":[{"en":"Rajkot","gu":"રાજકોટ","villages":[{"en":"Kuvadva","gu":"કુવાડવા"},{"en":"Sardhar","gu":"સરધાર"},{"en":"Trambha","gu":"ત્રંબા"}]},{"en":"Gondal","gu":"ગોંડલ","villages":[{"en":"Gondal","gu":"ગોંડલ"},{"en":"Moviya","gu":"મોવિયા"},{"en":"Sultanpur","gu":"સુલતાનપુર"}]},{"en":"Jasdan","gu":"જસદણ","villages":[{"en":"Jasdan","gu":"જસદણ"},{"en":"Atkot","gu":"આટકોટ"}]},{"en":"Jetpur","gu":"જેતપુર","villages":[{"en":"Jetpur","gu":"જેતપુર"},{"en":"Virpur","gu":"વીરપુર"}]},{"en":"Dhoraji","gu":"ધોરાજી","villages":[{"en":"Dhoraji","gu":"ધોરાજી"},{"en":"Patanvav","gu":"પાટણવાવ"}]},{"en":"Upleta","gu":"ઉપલેટા","villages":[{"en":"Upleta","gu":"ઉપલેટા"},{"en":"Moti Paneli","gu":"મોટી પાનેલી"}]},{"en":"Kotda Sangani","gu":"કોટડા સાંગાણી","villages":[{"en":"Kotda Sangani","gu":"કોટડા સાંગાણી"},{"en":"Ramod","gu":"રામોદ"}]},{"en":"Lodhika","gu":"લોધિકા","villages":[{"en":"Lodhika","gu":"લોધિકા"},{"en":"Metoda","gu":"મેટોડા"}]},{"en":"Paddhari","gu":"પડધરી","villages":[{"en":"Paddhari","gu":"પડધરી"}]},{"en":"Vinchhiya","gu":"વિંછીયા","villages":[{"en":"Vinchhiya","gu":"વિંછીયા"}]},{"en":"Jamkandorna","gu":"જામકંડોરણા","villages":[{"en":"Jamkandorna","gu":"જામકંડોરણા"}]}]},{"en":"Rajkot Corporation","gu":"રાજકોટ કોર્પોરેશન","corp":true,"talukas":[{"en":"Central Zone","gu":"મધ્ય ઝોન","villages":[]},{"en":"East Zone","gu":"પૂર્વ ઝોન","villages":[]},{"en":"West Zone","gu":"પશ્ચિમ ઝોન","villages":[]}]}];

  /* location master helpers: DPE.loc */
  function locList() { return (store.db && store.db.masters && store.db.masters.locations) || LOC_SEED; }
  function byEn(list, v) { return $.grep(list || [], function (x) { return x.en === v; })[0] || null; }
  var loc = {
    districts: function () { return locList(); },
    district: function (d) { return byEn(locList(), d); },
    talukas: function (d) { var x = byEn(locList(), d); return x ? x.talukas || [] : []; },
    taluka: function (d, t) { return byEn(loc.talukas(d), t); },
    villages: function (d, t) { var x = loc.taluka(d, t); return x ? x.villages || [] : []; },
    village: function (d, t, v) { return byEn(loc.villages(d, t), v); },
    /* names in the current language (falls back to the stored value or the old district list) */
    dName: function (d) {
      var x = byEn(locList(), d); if (x) return L(x);
      var o = $.grep(window.DPE_DISTRICTS || [], function (z) { return z[0] === d; })[0];
      return o ? (lang === "gu" ? o[1] : o[0]) : (d || "");
    },
    /* a municipal corporation district: its schools are always in an urban area */
    isCorp: function (d) { var x = byEn(locList(), d); return !!(x && x.corp); },
    tName: function (d, t) { var x = loc.taluka(d, t); return x ? L(x) : (t || ""); },
    vName: function (d, t, v) { var x = loc.village(d, t, v); return x ? L(x) : (v || ""); }
  };

  /* ---------------- store (single JSON document) ---------------- */
  /* Two approving offices in every district: the DEO decides schools in a corporation area, the DPEO decides rural schools. */
  var OFFICES = {
    deo: { en: "DEO", gu: "જિલ્લા શિક્ષણાધિકારી", designation: "District Education Officer", area: "urban" },
    dpeo: { en: "DPEO", gu: "જિલ્લા પ્રાથમિક શિક્ષણાધિકારી", designation: "District Primary Education Officer", area: "rural" }
  };
  function officeFor(a) { return a && a.data && a.data.school_area === "rural" ? "dpeo" : "deo"; }
  /* the officer an application is routed to: same district and the office for its area type (officer@demo.in sees all) */
  /* where the application sits now: the school's district and area office, unless an officer transferred it to another office */
  function routeOf(a) { return a.routeTo || { district: a.data.district, office: officeFor(a) }; }
  function officerSees(me, a) {
    if (!me || me.district === "ALL") return true;
    var r = routeOf(a);
    return me.district === r.district && (me.office || "deo") === r.office;
  }
  function districtOfficers(dist, i, t) {
    var slug = dist.toLowerCase().replace(/[^a-z]/g, "");
    return $.map(["deo", "dpeo"], function (k, j) {
      return { id: k + "-" + slug, role: "officer", office: k, district: dist, fullName: OFFICES[k].en + " " + dist + " (Demo)", designation: OFFICES[k].designation,
        email: k + "." + slug + "@demo.in", mobile: "90" + j + ("0000000" + (i + 10)).slice(-7), password: "Officer@123", createdAt: t };
    });
  }
  /* Demo staff accounts: one officer per district, a state-wide demo officer and the head office. */
  function seedUsers() {
    var t = "2026-01-01T00:00:00.000Z";
    var list = [
      { id: "officer-1", role: "officer", district: "ALL", fullName: "District Education Officer (Demo, all districts)", designation: "District Primary Education Officer",
        email: "officer@demo.in", mobile: "9000000000", password: "Officer@123", createdAt: t },
      { id: "admin-1", role: "admin", fullName: "Portal Administrator (Demo)", designation: "Administrator",
        email: "admin@demo.in", mobile: "9000000002", password: "Admin@123", createdAt: t },
      { id: "head-1", role: "headoffice", fullName: "Director of Primary Education (Demo)", designation: "Director of Primary Education, Gandhinagar",
        email: "headoffice@demo.in", mobile: "9000000001", password: "Head@123", createdAt: t }
    ];
    $.each(window.DPE_DISTRICTS, function (i, d) { list = list.concat(districtOfficers(d[0], i, t)); });
    return list;
  }
  function seed() {
    return { meta: { version: 2, createdAt: now(), counters: {} }, users: seedUsers(), applications: [] };
  }
  /* Add any missing demo staff accounts to an existing data file (older versions had only one officer). */
  function migrate(db) {
    var changed = false;
    db.meta = db.meta || {};
    db.meta.counters = db.meta.counters || {};
    if (!db.masters || !db.masters.locations) { db.masters = { locations: JSON.parse(JSON.stringify(LOC_SEED)), updatedAt: now() }; changed = true; }
    // districts added to the sample master later (Rajkot and the three corporations) are added to older data files in the same order
    if (db.meta.locSeed !== 2) $.each(LOC_SEED, function (i, sd) { // once, so a district the head office removes stays removed
      var have = $.grep(db.masters.locations, function (x) { return x.en === sd.en; })[0];
      if (!have) { db.masters.locations.splice(Math.min(i, db.masters.locations.length), 0, JSON.parse(JSON.stringify(sd))); changed = true; }
      else if (sd.corp && !have.corp) { have.corp = true; changed = true; }
      db.meta.locSeed = 2; changed = true;
    });
    // a DEO and a DPEO login for every district in the master (deo.<name>@demo.in and dpeo.<name>@demo.in / Officer@123)
    $.each(db.masters.locations, function (i, d) {
      if (!d.en.replace(/[^A-Za-z]/g, "")) return;
      $.each(districtOfficers(d.en, i, now()), function (_, o) {
        var u = $.grep(db.users, function (x) { return x.email === o.email; })[0];
        if (!u) { db.users.push(o); changed = true; }
        else if (u.office !== o.office) { // older data: deo.<name> was set up as the district's only officer
          u.office = o.office; u.designation = o.designation; u.fullName = o.fullName; changed = true;
        }
      });
    });
    $.each(seedUsers(), function (_, su) {
      var u = $.grep(db.users, function (x) { return x.email === su.email; })[0];
      if (!u) { db.users.push(su); changed = true; }
      else if (u.role !== "applicant" && (!u.district && su.district || !u.designation)) {
        u.district = u.district || su.district; u.designation = u.designation || su.designation; changed = true;
      }
    });
    // demo applicant and 4 processed applications (js/demo-data.js), added once to a new data file
    var demo = window.DPE_DEMO;
    var demoVer = demo && (demo.version || 1);
    if (demo && db.meta.demoSeeded !== demoVer && !(db.meta.demoSeeded === true && demoVer === 1)) {
      // a newer demo set replaces the demo applications added earlier (marked demo: true)
      db.applications = $.grep(db.applications || [], function (x) { return !x.demo; });
      var idMap = {};
      $.each(demo.users || [], function (_, du) {
        var u = $.grep(db.users, function (x) { return x.email === du.email; })[0];
        if (!u) db.users.push(JSON.parse(JSON.stringify(du))); else idMap[du.id] = u.id;
      });
      $.each(demo.apps || [], function (_, da) {
        if ($.grep(db.applications, function (x) { return x.appNo === da.appNo || x.id === da.id; }).length) return;
        var a = JSON.parse(JSON.stringify(da));
        if (idMap[a.userId]) a.userId = idMap[a.userId];
        db.applications.push(a);
      });
      $.each(demo.counters || {}, function (k, v) { if (!(db.meta.counters[k] >= v)) db.meta.counters[k] = v; });
      db.meta.demoSeeded = demoVer; changed = true;
    }
    return changed;
  }

  function isQuota(e) { return e && (e.name === "QuotaExceededError" || e.name === "NS_ERROR_DOM_QUOTA_REACHED" || e.code === 22 || e.code === 1014); }
  /* remove uploaded file contents (keep name, size, type) from every application and appeal */
  function stripDocContents(db) {
    var n = 0;
    function strip(docs) { $.each(docs || {}, function (k, f) { if (f && f.data) { delete f.data; f.notStored = true; n++; } }); }
    $.each(db.applications || [], function (i, a) { strip(a.docs); if (a.appeal) strip(a.appeal.docs); });
    return n;
  }

  var store = {
    mode: null, // "server" | "local"
    db: null,

    load: function () {
      var d = $.Deferred();
      function local() {
        store.mode = "local";
        var db = null;
        try { db = JSON.parse(localStorage.getItem(LS_DB) || "null"); } catch (e) { db = null; }
        if (!db || !db.users) db = seed();
        if (migrate(db) || !localStorage.getItem(LS_DB)) { try { localStorage.setItem(LS_DB, JSON.stringify(db)); } catch (e) { /* ignore */ } }
        store.db = db;
        d.resolve(db);
      }
      if (/^https?:/.test(window.location.protocol) && store.mode !== "local") {
        $.ajax({ url: "api/db", dataType: "json", cache: false, timeout: 8000 })
          .done(function (db) {
            store.mode = "server"; store.db = db;
            if (migrate(db)) store.save().always(function () { d.resolve(db); }); else d.resolve(db);
          })
          .fail(local);
      } else { local(); }
      return d.promise();
    },

    save: function () {
      var d = $.Deferred();
      store.db.meta = store.db.meta || {};
      store.db.meta.updatedAt = now();
      if (store.mode === "server") {
        $.ajax({ url: "api/db", method: "PUT", contentType: "application/json", data: JSON.stringify(store.db) })
          .done(function () { d.resolve(); })
          .fail(function (x) { d.reject((x.responseJSON && x.responseJSON.error) || x.statusText || "server error"); });
      } else {
        try { localStorage.setItem(LS_DB, JSON.stringify(store.db)); d.resolve(); }
        catch (e) {
          if (!isQuota(e)) { d.reject(e.message); return d.promise(); }
          // Browser storage is small (about 5 MB). Keep every record and each document's name and size,
          // but drop the file contents so the save always succeeds. Full files are kept with node server.js.
          var n = stripDocContents(store.db);
          try {
            localStorage.setItem(LS_DB, JSON.stringify(store.db));
            if (n) notify("warning", esc(t("store.docsTrimmed")));
            d.resolve();
          } catch (e2) { d.reject(t("store.full")); }
        }
      }
      return d.promise();
    },

    /* Re-read the latest data, apply a change and save it. Reduces overwriting other users' changes. */
    update: function (fn) {
      return store.load().then(function (db) {
        var result = fn(db);
        return store.save().then(function () { return result; });
      });
    },

    findUser: function (email) {
      email = (email || "").trim().toLowerCase();
      return $.grep(store.db.users, function (u) { return u.email === email; })[0] || null;
    },
    /* next number of a running counter kept in the data file (order numbers, appeal numbers) */
    next: function (db, key, start) {
      db.meta = db.meta || {}; db.meta.counters = db.meta.counters || {};
      db.meta.counters[key] = (db.meta.counters[key] || start) + 1;
      return db.meta.counters[key];
    },
    getUser: function (id) {
      return $.grep(store.db.users, function (u) { return u.id === id; })[0] || null;
    },
    getApp: function (id) {
      return $.grep(store.db.applications, function (a) { return a.id === id; })[0] || null;
    },

    exportJson: function () {
      var blob = new Blob([JSON.stringify(store.db, null, 2)], { type: "application/json" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "data.json";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    }
  };

  /* ---------------- session ---------------- */
  var session = {
    get: function () {
      try {
        var raw = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (e) { return null; }
    },
    set: function (user, remember) {
      var data = JSON.stringify({ id: user.id, name: user.fullName, email: user.email, role: user.role, district: user.district || "" });
      try { (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, data); } catch (e) { /* ignore */ }
    },
    clear: function () {
      try { localStorage.removeItem(SESSION_KEY); sessionStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ }
    }
  };

  function homeFor(role) { return role === "officer" ? "officer.html" : role === "headoffice" ? "headoffice.html" : role === "admin" ? "admin.html" : "dashboard.html"; }
  var HOME_LABEL = { officer: "nav.officer", headoffice: "nav.headoffice", admin: "nav.admin", applicant: "nav.dashboard" };

  /* ---------------- navbar / footer ---------------- */
  function renderChrome() {
    var s = session.get();
    var page = (window.location.pathname.split("/").pop() || "index.html");
    var onHome = page === "index.html" || page === "";
    var links = ""; // the home page is a single screen (login and registration), so no section links
    if (s) {
      links += '<li class="nav-item"><a class="nav-link fw-semibold" href="' + homeFor(s.role) + '" data-i18n="' + HOME_LABEL[s.role] + '"></a></li>';
    }
    var auth = s
      ? '<span class="navbar-text text-white me-2 small"><i class="bi bi-person-circle me-1"></i>' + esc(s.name) +
        ' <span class="badge bg-light text-primary ms-1" data-i18n="role.' + esc(s.role) + '"></span></span>' +
        '<button id="logoutBtn" class="btn btn-sm btn-light text-primary fw-semibold" data-i18n="nav.logout"></button>'
      : '<a href="index.html#login" class="btn btn-sm btn-outline-light me-2" data-i18n="nav.login"></a>' +
        '<a href="index.html#register" class="btn btn-sm btn-light text-primary fw-semibold" data-i18n="nav.register"></a>';

    $("#siteNav").html(
      '<nav class="navbar navbar-expand-lg navbar-dark navbar-school sticky-top">' +
      '<div class="container">' +
      '<a class="navbar-brand d-flex align-items-center" href="index.html">' +
      '<img src="img/emblem-white.png" alt="State emblem" class="brand-emblem me-2">' +
      '<span class="brand-text"><span class="brand-title" data-i18n="brand.title"></span>' +
      '<span class="brand-sub" data-i18n="brand.sub"></span></span></a>' +
      '<button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#mainNav" aria-controls="mainNav" aria-expanded="false" aria-label="Toggle navigation"><span class="navbar-toggler-icon"></span></button>' +
      '<div class="collapse navbar-collapse" id="mainNav">' +
      '<ul class="navbar-nav ms-auto me-lg-3 mb-2 mb-lg-0">' + links + '</ul>' +
      '<div class="d-flex flex-wrap align-items-center gap-2">' +
      '<button id="langToggle" class="btn btn-sm btn-warning fw-semibold lang-btn" type="button" title="Language / ભાષા">' +
      '<i class="bi bi-translate me-1"></i><span data-i18n="lang.toggle"></span></button>' + auth +
      '</div></div></div></nav>'
    );

    $("#siteFooter").html(
      '<footer class="site-footer py-2 mt-auto"><div class="container d-flex flex-column flex-md-row justify-content-between align-items-center gap-2 small">' +
      '<span>&copy; ' + new Date().getFullYear() + ' <span data-i18n="footer.copy"></span></span>' +
      '<span class="opacity-75" data-i18n="footer.demo"></span></div></footer>'
    );
  }

  /* ---------------- UI helpers ---------------- */
  /* Dialog box (Bootstrap modal). opts: type success|danger|warning|info|primary, title, html, ok, cancel (text; shows a
     Cancel button), okClass, body (extra html such as a form), validate($modal) -> false keeps it open, autoClose (ms).
     Returns a promise: resolved with the modal when OK is pressed, rejected when cancelled or closed. */
  var DLG_ICON = { success: "bi-check-circle-fill", danger: "bi-x-circle-fill", warning: "bi-exclamation-triangle-fill", info: "bi-info-circle-fill", primary: "bi-question-circle-fill" };
  function dialog(opts) {
    opts = opts || {};
    var type = opts.type || "info", d = $.Deferred(), okd = false;
    var title = opts.title || t("dlg." + type);
    var $m = $('<div class="modal fade dpe-dialog" tabindex="-1" aria-modal="true" role="dialog"><div class="modal-dialog modal-dialog-centered' + (opts.size ? " modal-" + opts.size : "") + '"><div class="modal-content">' +
      '<div class="modal-header border-0 pb-0"><h5 class="modal-title d-flex align-items-center gap-2"><i class="bi ' + (DLG_ICON[type] || DLG_ICON.info) + " text-" + (type === "primary" ? "primary" : type) + ' fs-4"></i><span></span></h5>' +
      '<button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>' +
      '<div class="modal-body"><div class="dlg-msg"></div>' + (opts.body || "") + "</div>" +
      '<div class="modal-footer border-0 pt-0">' + (opts.cancel ? '<button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">' + esc(opts.cancel) + "</button>" : "") +
      '<button type="button" class="btn ' + (opts.okClass || "btn-" + (type === "info" ? "primary" : type === "warning" ? "warning" : type)) + ' dlg-ok">' + esc(opts.ok || t("dlg.ok")) + "</button></div></div></div></div>");
    $m.find(".modal-title span").text(title);
    $m.find(".dlg-msg").html(opts.html || "");
    $("body").append($m);
    var modal = new bootstrap.Modal($m[0], { backdrop: opts.cancel ? "static" : true });
    $m.on("input change", ":input", function () { $(this).removeClass("is-invalid"); });
    var isShown = false, wantHide = false;
    function hide() { if (isShown) modal.hide(); else wantHide = true; } // Bootstrap ignores hide() while the modal is still opening
    $m.on("click", ".dlg-ok", function () {
      if (okd || (opts.validate && opts.validate($m) === false)) return;
      okd = true; d.resolve($m); hide();
    });
    $m.on("shown.bs.modal", function () { isShown = true; if (wantHide) modal.hide(); });
    $m.on("shown.bs.modal", function () { var $f = $m.find(".modal-body :input:visible").first(); ($f.length ? $f : $m.find(".dlg-ok")).trigger("focus"); });
    var closed = $.Deferred();
    $m.on("hidden.bs.modal", function () { modal.dispose(); $m.remove(); closed.resolve(); if (!okd) d.reject(); });
    // one dialog at a time: a second message waits until the first is closed
    var prev = dlgQueue;
    dlgQueue = closed.promise();
    prev.always(function () {
      modal.show();
      if (opts.autoClose) setTimeout(function () { if (!okd) { okd = true; d.resolve($m); hide(); } }, opts.autoClose);
    });
    return d.promise();
  }
  var dlgQueue = $.Deferred().resolve().promise();
  function notify(type, html, title, autoClose) { return dialog({ type: type, html: html, title: title, autoClose: autoClose }); }
  function confirmBox(opts) { return dialog($.extend({ type: "primary", cancel: t("dlg.cancel"), ok: t("dlg.yes") }, opts)); }
  /* kept for older calls: messages are now shown in a dialog box */
  function alertBox($container, type, html) {
    if ($container && $container.length) $container.empty();
    return notify(type, html);
  }
  function toast(msg, type) {
    var $t = $('<div class="toast align-items-center text-bg-' + (type || "success") + ' border-0" role="status" aria-live="polite">' +
      '<div class="d-flex"><div class="toast-body">' + msg + '</div>' +
      '<button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button></div></div>');
    var $wrap = $("#toastWrap");
    if (!$wrap.length) $wrap = $('<div id="toastWrap" class="toast-container position-fixed bottom-0 end-0 p-3"></div>').appendTo("body");
    $wrap.append($t);
    new bootstrap.Toast($t[0], { delay: 3000 }).show();
    $t.on("hidden.bs.toast", function () { $t.remove(); });
  }
  var STATUS_CLASS = { draft: "secondary", payment_pending: "warning text-dark", submitted: "info text-dark", approved: "success", rejected: "danger",
    appeal_submitted: "primary", appeal_approved: "success", appeal_rejected: "dark" };
  function statusBadge(st) {
    return '<span class="badge rounded-pill bg-' + (STATUS_CLASS[st] || "secondary") + '">' + esc(t("status." + st)) + "</span>";
  }
  function storageNote() { return ""; } // the "running without the server" notice was removed at the user's request

  function openDataUrl(dataUrl) { // open an uploaded document in a new tab
    if (!dataUrl) { notify("warning", esc(t("doc.notStored"))); return; }
    var parts = dataUrl.split(","), mime = (parts[0].match(/:(.*?);/) || [])[1] || "application/octet-stream";
    var bin = atob(parts[1]), arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    window.open(URL.createObjectURL(new Blob([arr], { type: mime })), "_blank");
  }

  /* ---------------- page bootstrap ---------------- */
  var readyFns = [];
  function ready(opts, fn) {
    if (typeof opts === "function") { fn = opts; opts = {}; }
    readyFns.push({ opts: opts || {}, fn: fn });
  }

  $(function () {
    renderChrome();
    applyI18n();

    $(document).on("click", "#langToggle", function () { setLang(lang === "en" ? "gu" : "en"); });
    $(document).on("click", "#logoutBtn", function () { session.clear(); window.location.href = "index.html"; });
    $(document).on("click", ".password-toggle", function () {
      var $input = $("#" + $(this).data("target"));
      var show = $input.attr("type") === "password";
      $input.attr("type", show ? "text" : "password");
      $(this).find("i").toggleClass("bi-eye bi-eye-slash");
    });
    $(document).on("click", ".navbar-school a.nav-link[href^='#']", function (e) {
      var $target = $($(this).attr("href"));
      if ($target.length) {
        e.preventDefault();
        $("html, body").animate({ scrollTop: $target.offset().top - 70 }, 400);
        $(".navbar-collapse").removeClass("show");
      }
    });

    store.load().always(function () {
      $.each(readyFns, function (_, r) {
        var s = session.get();
        if (r.opts.role && (!s || s.role !== r.opts.role)) {
          window.location.href = s ? homeFor(s.role) : "index.html?tab=login&next=" + encodeURIComponent(window.location.pathname.split("/").pop() + window.location.search);
          return;
        }
        r.fn(s);
      });
      applyI18n();
    });
  });

  return {
    t: t, L: L, lang: function () { return lang; }, setLang: setLang, applyI18n: applyI18n,
    store: store, session: session, homeFor: homeFor, homeLabel: function (r) { return HOME_LABEL[r]; }, ready: ready,
    esc: esc, uid: uid, now: now, qs: qs, num: num, fmtDate: fmtDate,
    loc: loc, alertBox: alertBox, toast: toast, dialog: dialog, notify: notify, confirm: confirmBox, statusBadge: statusBadge, storageNote: storageNote, useLang: useLang, inLang: inLang, openDataUrl: openDataUrl,
    OFFICES: OFFICES, officeFor: officeFor, routeOf: routeOf, officerSees: officerSees
  };
})(jQuery);
