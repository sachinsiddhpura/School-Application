/*
 * Shared code for every page: REST API client, JWT session, language toggle, navbar/footer and
 * small helpers. This replaces the POC's js/core.js data-store layer (a single JSON blob synced
 * via /api/db) with calls to the real REST API; the chrome/dialog/i18n utilities below are kept
 * close to the original so pages ported from the POC need minimal changes.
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

  /* ---------------- session (JWT) ---------------- */
  var session = {
    get: function () {
      try {
        var raw = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (e) { return null; }
    },
    set: function (auth, remember) {
      var data = JSON.stringify({
        token: auth.token, id: auth.userId, name: auth.fullName, email: auth.email,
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

  /* ---------------- REST API client ---------------- */
  function api(method, path, body) {
    var s = session.get();
    var headers = { "Content-Type": "application/json" };
    if (s && s.token) headers.Authorization = "Bearer " + s.token;
    return fetch(path, { method: method, headers: headers, body: body !== undefined ? JSON.stringify(body) : undefined })
      .then(function (res) {
        if (res.status === 401) { session.clear(); window.location.href = "/?tab=login"; return $.Deferred().promise(); }
        if (!res.ok) {
          return res.json().catch(function () { return {}; }).then(function (e) {
            throw new Error(e.error || (e.errors && e.errors.join(", ")) || "Something went wrong. Please try again.");
          });
        }
        if (res.status === 204) return null;
        return res.json().catch(function () { return null; });
      });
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
    $(document).on("click", "#logoutBtn", function () { session.clear(); window.location.href = "/"; });
    $(document).on("click", ".password-toggle", function () {
      var $input = $("#" + $(this).data("target"));
      var show = $input.attr("type") === "password";
      $input.attr("type", show ? "text" : "password");
      $(this).find("i").toggleClass("bi-eye bi-eye-slash");
    });

    loadLocations().catch(function () { /* page still boots if the master fails to load */ }).then(function () {
      $.each(readyFns, function (_, r) {
        var s = session.get();
        if (r.opts.role && (!s || s.role !== r.opts.role)) {
          window.location.href = s ? homeFor(s.role) : "/?tab=login&next=" + encodeURIComponent(window.location.pathname + window.location.search);
          return;
        }
        r.fn(s);
      });
      applyI18n();
    });
  });

  return {
    t: t, L: L, lang: function () { return lang; }, setLang: setLang, applyI18n: applyI18n,
    api: API, session: session, homeFor: homeFor, ready: ready,
    esc: esc, uid: uid, now: now, qs: qs, num: num, fmtDate: fmtDate,
    loc: loc, alertBox: alertBox, toast: toast, dialog: dialog, notify: notify, confirm: confirmBox,
    statusBadge: statusBadge, useLang: useLang, inLang: inLang
  };
})(jQuery);
