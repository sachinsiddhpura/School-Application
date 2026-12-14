/*
 * Shared code for every page: REST API client, session-cookie auth, language toggle, navbar/footer
 * and small helpers. This replaces the POC's js/core.js data-store layer (a single JSON blob
 * synced via /api/db) with calls to the real REST API; the chrome/dialog/i18n utilities below are
 * kept close to the original so pages ported from the POC need minimal changes.
 */
var DPE = (function ($) {
  "use strict";

  var LS_LANG = "dpe_lang", SESSION_KEY = "dpe_session";
  var I18N = window.DPE_I18N;
  var lang = "en";
  try { lang = localStorage.getItem(LS_LANG) || "en"; } catch (e) { /* ignore */ }
  if (!I18N[lang]) lang = "en";

  /* ---------------- helpers ---------------- */
  function esc(s) { return $("<div>").text(s == null ? "" : String(s)).html(); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function now() { return new Date().toISOString(); }
  function qs(name) { return new URLSearchParams(window.location.search).get(name); }
  function toGuDigits(s) { return String(s).replace(/[0-9]/g, function (d) { return "૦૧૨૩૪૫૬૭૮૯"[d]; }); }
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
  function L(obj) {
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
  function useLang(l) { lang = I18N[l] ? l : lang; applyI18n(); }
  function inLang(l, fn) { var keep = lang; lang = I18N[l] ? l : lang; try { return fn(); } finally { lang = keep; } }
  function setLang(l) {
    lang = I18N[l] ? l : "en";
    try { localStorage.setItem(LS_LANG, lang); } catch (e) { /* ignore */ }
    renderChrome();
    applyI18n();
    $(document).trigger("dpe:lang", [lang]);
  }

  /* ---------------- session ----------------
     The actual authority is a server-side session cookie now (see AuthController), sent
     automatically on every same-origin fetch; what's cached here is just the profile the UI shows
     (name/role/district/office) and a flag that a login happened, so the api() helper below can
     tell a real "your session expired" 401 apart from a login endpoint's own "wrong password" 401. */
  var session = {
    get: function () {
      try {
        var raw = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (e) { return null; }
    },
    set: function (auth, remember) {
      var data = JSON.stringify({
        id: auth.userId, name: auth.fullName, email: auth.email,
        role: auth.role, districtId: auth.districtId || null, office: auth.office || null
      });
      try { (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, data); } catch (e) { /* ignore */ }
    },
    clear: function () {
      try { localStorage.removeItem(SESSION_KEY); sessionStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ }
    }
  };

  function homeFor(role) {
    return role === "Officer" ? "/officer" : role === "HeadOffice" ? "/headoffice" : role === "Admin" ? "/admin" : "/dashboard";
  }
  var HOME_LABEL = { Officer: "nav.officer", HeadOffice: "nav.headoffice", Admin: "nav.admin", Applicant: "nav.dashboard" };
  var ROLE_I18N_KEY = { Applicant: "role.applicant", Officer: "role.officer", HeadOffice: "role.headoffice", Admin: "role.admin" };

  /* ---------------- global loading indicator ---------------- */
  /* a thin bar under the navbar, shown while any DPE.api.* call is in flight - every page gets it
     for free since every page's AJAX goes through api() below, with no per-page wiring needed. */
  var pendingRequests = 0;
  function loadingBar() {
    var $b = $("#dpeLoadingBar");
    if (!$b.length) $b = $('<div id="dpeLoadingBar" class="dpe-loading-bar"><div class="dpe-loading-bar-fill"></div></div>').appendTo("body");
    return $b;
  }
  function loadingStart() { pendingRequests++; loadingBar().addClass("active"); }
  function loadingEnd() { pendingRequests = Math.max(0, pendingRequests - 1); if (!pendingRequests) loadingBar().removeClass("active"); }

  /* ---------------- REST API client ---------------- */
  function api(method, path, body) {
    var wasLoggedIn = !!session.get();
    var headers = { "Content-Type": "application/json" };
    loadingStart();
    return fetch(path, { method: method, headers: headers, credentials: "same-origin", body: body !== undefined ? JSON.stringify(body) : undefined })
      .then(function (res) {
        // A 401 while the client believed it was logged in means the session cookie is no longer
        // valid (expired/cleared server-side) - bounce to login. A 401 while it didn't was never a
        // session check in the first place (e.g. a wrong password on /api/auth/login): that is a
        // normal business error and must flow to the caller's .catch(), not silently redirect.
        if (res.status === 401 && wasLoggedIn) { session.clear(); window.location.href = "/?tab=login"; return new Promise(function () {}); }
        if (!res.ok) {
          return res.json().catch(function () { return {}; }).then(function (e) {
            throw new Error(e.error || (e.errors && e.errors.join(", ")) || "Something went wrong. Please try again.");
          });
        }
        if (res.status === 204) return null;
        return res.json().catch(function () { return null; });
      })
      .finally(loadingEnd);
  }
  var API = {
    get: function (path) { return api("GET", path); },
    post: function (path, body) { return api("POST", path, body); },
    put: function (path, body) { return api("PUT", path, body); },
    del: function (path) { return api("DELETE", path); }
  };

  /* ---------------- location master (district > taluka > village) ---------------- */
  var locTree = null; // fetched once per page load, shaped like the POC's LOC_SEED for drop-in reuse
  function loadLocations() {
    return API.get("/api/masters/districts").then(function (districts) {
      return $.when.apply($, $.map(districts, function (d) {
        return API.get("/api/masters/districts/" + d.id + "/talukas").then(function (talukas) {
          return $.when.apply($, $.map(talukas, function (tk) {
            return API.get("/api/masters/talukas/" + tk.id + "/villages").then(function (villages) {
              tk.villages = villages;
            });
          })).then(function () { d.talukas = talukas; });
        });
      })).then(function () {
        locTree = $.map(districts, function (d) {
          return { id: d.id, en: d.nameEn, gu: d.nameGu, corp: d.isCorporation, talukas: $.map(d.talukas, function (tk) {
            return { id: tk.id, en: tk.nameEn, gu: tk.nameGu, villages: $.map(tk.villages, function (v) { return { id: v.id, en: v.nameEn, gu: v.nameGu }; }) };
          }) };
        });
      });
    });
  }
  function byEn(list, v) { return $.grep(list || [], function (x) { return x.en === v || x.id === v; })[0] || null; }

  /* ---------------- form dropdown options (medium, category, act, document rejection reasons) ---------------- */
  /* admin-editable via the Masters panel; fetched once per page load like the location tree above */
  var optMasters = {};
  function loadOptionMasters() {
    return API.get("/api/masters/options").then(function (opts) {
      optMasters = {};
      $.each(opts, function (_, o) {
        (optMasters[o.type] = optMasters[o.type] || []).push({ v: o.code, en: o.nameEn, gu: o.nameGu });
      });
    });
  }
  var masters = { get: function (type) { return optMasters[type] || []; } };
  var loc = {
    districts: function () { return locTree || []; },
    district: function (d) { return byEn(locTree, d); },
    talukas: function (d) { var x = byEn(locTree, d); return x ? x.talukas || [] : []; },
    taluka: function (d, t) { return byEn(loc.talukas(d), t); },
    villages: function (d, t) { var x = loc.taluka(d, t); return x ? x.villages || [] : []; },
    village: function (d, t, v) { return byEn(loc.villages(d, t), v); },
    dName: function (d) { var x = byEn(locTree, d); return x ? L(x) : (d || ""); },
    tName: function (d, t) { var x = loc.taluka(d, t); return x ? L(x) : (t || ""); },
    vName: function (d, t, v) { var x = loc.village(d, t, v); return x ? L(x) : (v || ""); },
    isCorporation: function (d) { var x = byEn(locTree, d); return !!(x && x.corp); },
    isCorp: function (d) { return loc.isCorporation(d); }
  };

  /* ---------------- navbar / footer ---------------- */
  function renderChrome() {
    var s = session.get();
    var links = "";
    if (s) links += '<li class="nav-item"><a class="nav-link fw-semibold" href="' + homeFor(s.role) + '" data-i18n="' + HOME_LABEL[s.role] + '"></a></li>';
    var auth = s
      ? '<span class="navbar-text text-white me-2 small"><i class="bi bi-person-circle me-1"></i>' + esc(s.name) +
        ' <span class="badge bg-light text-primary ms-1" data-i18n="' + ROLE_I18N_KEY[s.role] + '"></span></span>' +
        '<button id="logoutBtn" class="btn btn-sm btn-light text-primary fw-semibold" data-i18n="nav.logout"></button>'
      : '<a href="/?tab=login" class="btn btn-sm btn-outline-light me-2" data-i18n="nav.login"></a>' +
        '<a href="/?tab=register" class="btn btn-sm btn-light text-primary fw-semibold" data-i18n="nav.register"></a>';

    $("#siteNav").html(
      '<nav class="navbar navbar-expand-lg navbar-dark navbar-school sticky-top">' +
      '<div class="container">' +
      '<a class="navbar-brand d-flex align-items-center" href="/">' +
      '<img src="/img/emblem-white.png" alt="State emblem" class="brand-emblem me-2">' +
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

  /* ---------------- dialogs (unchanged from the POC: pure Bootstrap-modal UI, no data layer) ---------------- */
  /* "primary" (plain forms/confirmations - add/edit district, transfer, reset password, confirm
     approve/reject, etc.) gets no icon: the question-mark it used to show there read as "are you
     confused?" rather than meaning anything, and it was on nearly every dialog in the app since
     confirmBox() defaults to this type. success/danger/warning/info keep their icon since those do
     convey something. */
  var DLG_ICON = { success: "bi-check-circle-fill", danger: "bi-x-circle-fill", warning: "bi-exclamation-triangle-fill", info: "bi-info-circle-fill" };
  function dialog(opts) {
    opts = opts || {};
    var type = opts.type || "info", d = $.Deferred(), okd = false;
    var title = opts.title || t("dlg." + type);
    var icon = DLG_ICON[type] ? '<i class="bi ' + DLG_ICON[type] + " text-" + type + ' fs-4"></i>' : "";
    var $m = $('<div class="modal fade dpe-dialog" tabindex="-1" aria-modal="true" role="dialog"><div class="modal-dialog modal-dialog-centered' + (opts.size ? " modal-" + opts.size : "") + '"><div class="modal-content">' +
      '<div class="modal-header border-0 pb-0"><h5 class="modal-title d-flex align-items-center gap-2">' + icon + '<span></span></h5>' +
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
    function hide() { if (isShown) modal.hide(); else wantHide = true; }
    $m.on("click", ".dlg-ok", function () {
      if (okd || (opts.validate && opts.validate($m) === false)) return;
      okd = true; d.resolve($m); hide();
    });
    $m.on("shown.bs.modal", function () { isShown = true; if (wantHide) modal.hide(); });
    $m.on("shown.bs.modal", function () { var $f = $m.find(".modal-body :input:visible").first(); ($f.length ? $f : $m.find(".dlg-ok")).trigger("focus"); });
    var closed = $.Deferred();
    $m.on("hidden.bs.modal", function () { modal.dispose(); $m.remove(); closed.resolve(); if (!okd) d.reject(); });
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
  var STATUS_CLASS = {
    Draft: "secondary", PaymentPending: "warning text-dark", Submitted: "info text-dark", Approved: "success", Rejected: "danger",
    AppealSubmitted: "primary", AppealApproved: "success", AppealRejected: "dark"
  };
  function statusBadge(st) {
    return '<span class="badge rounded-pill bg-' + (STATUS_CLASS[st] || "secondary") + '">' + esc(t("status." + statusKey(st))) + "</span>";
  }
  function statusKey(st) { return (st || "").replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase(); }

  /* ---------------- list search + pagination ---------------- */
  /* shared by every admin list and the applications dashboard: filter the already-fetched array
     client-side (these lists are small - no server paging needed), then slice a page out of it. */
  function searchBox(ph) {
    return '<div class="mb-2 no-print"><div class="input-group input-group-sm"><span class="input-group-text"><i class="bi bi-search"></i></span>' +
      '<input type="search" class="form-control dpe-search" placeholder="' + esc(ph || t("search.ph")) + '"></div></div>';
  }
  function filterText(list, q, fields) {
    q = $.trim(q || "").toLowerCase();
    if (!q) return list;
    return $.grep(list, function (item) {
      return $.grep(fields(item), function (v) { return String(v == null ? "" : v).toLowerCase().indexOf(q) >= 0; }).length > 0;
    });
  }
  function paginate(list, page, perPage) {
    var totalPages = Math.max(1, Math.ceil(list.length / perPage));
    page = Math.max(1, Math.min(page || 1, totalPages));
    return { items: list.slice((page - 1) * perPage, page * perPage), page: page, totalPages: totalPages, total: list.length };
  }
  function pager(page, totalPages) {
    if (totalPages <= 1) return "";
    var from = Math.max(1, page - 2), to = Math.min(totalPages, from + 4);
    from = Math.max(1, to - 4);
    var h = '<nav class="dpe-pager mt-2 no-print"><ul class="pagination pagination-sm justify-content-center mb-0">' +
      '<li class="page-item' + (page <= 1 ? " disabled" : "") + '"><button type="button" class="page-link dpe-page" data-page="' + (page - 1) + '">&laquo;</button></li>';
    for (var i = from; i <= to; i++) h += '<li class="page-item' + (i === page ? " active" : "") + '"><button type="button" class="page-link dpe-page" data-page="' + i + '">' + i + "</button></li>";
    h += '<li class="page-item' + (page >= totalPages ? " disabled" : "") + '"><button type="button" class="page-link dpe-page" data-page="' + (page + 1) + '">&raquo;</button></li></ul></nav>';
    return h;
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
    $(document).on("click", "#logoutBtn", function () {
      // Actually ends the server-side session (see AuthController.Logout) - clearing the local
      // cache alone would leave the session cookie valid, since the browser sends it on its own.
      API.post("/api/auth/logout").catch(function () {}).then(function () { session.clear(); window.location.href = "/"; });
    });
    $(document).on("click", ".password-toggle", function () {
      var $input = $("#" + $(this).data("target"));
      var show = $input.attr("type") === "password";
      $input.attr("type", show ? "text" : "password");
      $(this).find("i").toggleClass("bi-eye bi-eye-slash");
    });

    $.when(loadLocations(), loadOptionMasters()).catch(function () { /* page still boots if a master fails to load */ }).then(function () {
      $.each(readyFns, function (_, r) {
        var s = session.get();
        if (r.opts.role && (!s || s.role !== r.opts.role)) {
          window.location.href = s ? homeFor(s.role) : "/?tab=login&next=" + encodeURIComponent(window.location.pathname + window.location.search);
          return;
        }
        r.fn(s);
      });
      applyI18n();
      hidePageLoader();
    });
  });

  /* the full-page loader (logo + spinner) markup is in every page, shown by default so it covers the
     brief gap between first paint and this boot sequence finishing - removed once ready, or on a
     redirect above (which navigates away anyway). */
  function hidePageLoader() {
    $("#dpePageLoader").addClass("dpe-loader-hide");
    setTimeout(function () { $("#dpePageLoader").remove(); }, 250);
  }

  return {
    t: t, L: L, lang: function () { return lang; }, setLang: setLang, applyI18n: applyI18n,
    api: API, session: session, homeFor: homeFor, ready: ready,
    esc: esc, uid: uid, now: now, qs: qs, num: num, fmtDate: fmtDate,
    loc: loc, masters: masters, alertBox: alertBox, toast: toast, dialog: dialog, notify: notify, confirm: confirmBox,
    statusBadge: statusBadge, useLang: useLang, inLang: inLang,
    searchBox: searchBox, filterText: filterText, paginate: paginate, pager: pager
  };
})(jQuery);
