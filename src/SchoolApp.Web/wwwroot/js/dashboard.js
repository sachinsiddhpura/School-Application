/* The one "applications list" page, shared by all four roles (served at /dashboard, /officer,
   /headoffice, /admin - see PortalController). Applicants also get the "start a new application"
   cards; which applications are listed is decided entirely server-side by ApplicationsController. */
(function ($) {
  "use strict";
  var T = function (k, v) { return DPE.t(k, v); };

  var TYPE_KEY = { New1To5: "type.new_1_5", New6To8: "type.new_6_8", AddStd: "type.add_std", SeqStd: "type.seq_std" };
  var role = null;

  DPE.ready(function (s) {
    if (!s) { window.location.href = "/?tab=login&next=" + encodeURIComponent(window.location.pathname); return; }
    var home = DPE.homeFor(s.role);
    if (window.location.pathname !== home) { window.location.href = home; return; }
    role = s.role;

    $("#pageWelcome").text(T("dash.welcome", { name: s.name }));

    if (role === "Applicant") {
      $("#listTitle").removeAttr("data-i18n").text(T("dash.myApps"));
      renderNewAppCards();
      loadApplications("/api/applications/mine", false);
    } else {
      $("#pageSub").addClass("d-none");
      var titleKey = role === "Officer" ? "nav.officer" : role === "HeadOffice" ? "nav.headoffice" : "nav.admin";
      $("#listTitle").removeAttr("data-i18n").text(T(titleKey));
      loadApplications("/api/applications", true);
    }
    $(document).on("dpe:lang", function () {
      if (!controlsWired) return;
      renderHead();
      if (role === "Officer" || role === "HeadOffice") {
        renderStats(allApps);
        $("#fStatus").html($.map(STATUS_OPTIONS[role], function (o) { return '<option value="' + DPE.esc(o[0]) + '">' + DPE.esc(T(o[1])) + "</option>"; }).join("")).val(fStatus);
        $("#fType").html($.map(TYPE_OPTIONS, function (o) { return '<option value="' + DPE.esc(o[0]) + '">' + DPE.esc(T(o[1])) + "</option>"; }).join("")).val(fType);
      }
      drawApps();
    });
  });

  function renderNewAppCards() {
    var cards = [
      { type: "new", icon: "bi-building-add", title: "dash.newApp", sub: "dash.newSub" },
      { type: "add", icon: "bi-plus-square", title: "dash.addClass", sub: "dash.addSub" },
      { type: "seq", icon: "bi-arrow-up-right-square", title: "dash.seqClass", sub: "dash.seqSub" }
    ];
    var $wrap = $("#newAppCards").removeClass("d-none").empty();
    $.each(cards, function (_, c) {
      $('<div class="col-md-4">' +
        '<button type="button" class="card h-100 w-100 text-start border-0 shadow-sm new-app-card" data-kind="' + c.type + '">' +
        '<div class="card-body"><i class="bi ' + c.icon + ' fs-2 text-primary mb-2 d-block"></i>' +
        '<div class="fw-semibold" data-i18n="' + c.title + '"></div>' +
        '<div class="small text-muted" data-i18n="' + c.sub + '"></div></div></button></div>'
      ).appendTo($wrap);
    });
    DPE.applyI18n($wrap);
    $wrap.on("click", ".new-app-card", function () { openNewAppDialog($(this).data("kind")); });
  }

  /* Additional (AddStd) and Progressive (SeqStd) class applications are for an existing school, so
     they skip the new-school-std picker but otherwise create exactly like a new application - the
     rest of each form (standards currently run, classes requested, etc.) is filled in the wizard. */
  var TYPE_FOR_KIND = { add: "AddStd", seq: "SeqStd" };
  function openNewAppDialog(kind) {
    var isNew = kind === "new";
    var districts = DPE.loc.districts();
    var districtOptions = $.map(districts, function (d) { return '<option value="' + DPE.esc(d.id) + '">' + DPE.esc(DPE.L(d)) + "</option>"; }).join("");
    var mediums = DPE.masters.get("Medium");
    var categories = DPE.masters.get("Category");

    var body =
      (isNew ? '<div class="mb-3"><label class="form-label fw-semibold">' + DPE.esc(T("dash.pickStd")) + '</label>' +
        '<select class="form-select" id="napStd"><option value="New1To5">' + DPE.esc(T("dash.std15")) + '</option><option value="New6To8">' + DPE.esc(T("dash.std68")) + '</option></select></div>' : "") +
      '<div class="mb-3"><label class="form-label fw-semibold">' + DPE.esc(T("dash.schoolName")) + ' <span class="text-danger">*</span></label><input class="form-control" id="napSchoolName"></div>' +
      '<div class="mb-3"><label class="form-label fw-semibold">' + DPE.esc(T("dash.pickMedium")) + '</label><select class="form-select" id="napMedium">' +
      $.map(mediums, function (m) { return '<option value="' + DPE.esc(m.v) + '">' + DPE.esc(DPE.L(m)) + "</option>"; }).join("") + '</select></div>' +
      '<div class="mb-3"><label class="form-label fw-semibold">' + DPE.esc(T("dash.pickCategory")) + '</label><select class="form-select" id="napCategory">' +
      $.map(categories, function (c) { return '<option value="' + DPE.esc(c.v) + '">' + DPE.esc(DPE.L(c)) + "</option>"; }).join("") + '</select></div>' +
      '<div class="mb-3"><label class="form-label fw-semibold">' + DPE.esc(T("f.district")) + ' <span class="text-danger">*</span></label><select class="form-select" id="napDistrict"><option value="">' + DPE.esc(T("choose")) + "</option>" + districtOptions + '</select></div>';

    DPE.dialog({
      type: "primary",
      title: isNew ? T("dash.newTitle") : kind === "add" ? T("dash.addTitle") : T("dash.seqTitle"),
      html: DPE.esc(isNew ? T("dash.newIntro") : kind === "add" ? T("dash.addIntro") : T("dash.seqIntro")),
      body: body, ok: T("dash.go"), cancel: T("dlg.cancel"),
      validate: function ($m) {
        var ok = true;
        if (!$.trim($m.find("#napSchoolName").val())) { $m.find("#napSchoolName").addClass("is-invalid"); ok = false; }
        if (!$m.find("#napDistrict").val()) { $m.find("#napDistrict").addClass("is-invalid"); ok = false; }
        return ok;
      }
    }).done(function ($m) {
      var districtId = $m.find("#napDistrict").val();
      var district = DPE.loc.district(districtId);
      DPE.api.post("/api/applications", {
        type: isNew ? $m.find("#napStd").val() : TYPE_FOR_KIND[kind],
        schoolName: $.trim($m.find("#napSchoolName").val()),
        medium: $m.find("#napMedium").val(),
        schoolType: $m.find("#napCategory").val(),
        areaType: district && district.corp ? "Urban" : "Rural",
        districtId: districtId,
        talukaId: null,
        villageId: null
      }).then(function (app) {
        window.location.href = "/apply?id=" + encodeURIComponent(app.id);
      }).catch(function (err) {
        DPE.notify("danger", DPE.esc(err.message));
      });
    });
  }

  /* ---------------- officer / head office: stat cards + status/type filters ----------------
     Ported from the POC's officer.html/headoffice.js inline scripts: each stat card is itself a
     clickable status filter (fStatus), kept in sync with the #fStatus dropdown; a #fType dropdown
     and the search box filter further. isTransferred(a)/sourceBadge(a) below mirror the POC's
     own helpers of the same name. */
  function isTransferred(a) { return !!a.isTransferred; }
  var STAT_CARDS = {
    Officer: [
      { st: "", key: "off.total", icon: "bi-inbox", cls: "primary", test: function () { return true; } },
      { st: "Submitted", key: "off.pending", icon: "bi-hourglass-split", cls: "warning", test: function (a) { return a.status === "Submitted"; } },
      { st: "Approved", key: "off.approved", icon: "bi-check-circle", cls: "success", test: function (a) { return a.status === "Approved"; } },
      { st: "Rejected", key: "off.rejected", icon: "bi-x-circle", cls: "danger", test: function (a) { return a.status === "Rejected"; } },
      { st: "transferred", key: "off.transferred", icon: "bi-arrow-left-right", cls: "info", test: isTransferred }
    ],
    HeadOffice: [
      { st: "", key: "off.total", icon: "bi-inbox", cls: "primary", test: function () { return true; } },
      { st: "AppealSubmitted", key: "off.pending", icon: "bi-hourglass-split", cls: "warning", test: function (a) { return a.status === "AppealSubmitted"; } },
      { st: "AppealApproved", key: "off.approved", icon: "bi-check-circle", cls: "success", test: function (a) { return a.status === "AppealApproved"; } },
      { st: "AppealRejected", key: "off.rejected", icon: "bi-x-circle", cls: "danger", test: function (a) { return a.status === "AppealRejected"; } }
    ]
  };
  var STATUS_OPTIONS = {
    Officer: [["", "off.all"], ["Submitted", "status.submitted"], ["Approved", "status.approved"], ["Rejected", "status.rejected"], ["transferred", "off.transferred"]],
    HeadOffice: [["", "off.all"], ["AppealSubmitted", "status.submitted"], ["AppealApproved", "status.approved"], ["AppealRejected", "status.rejected"]]
  };
  var TYPE_OPTIONS = [["", "off.all"], ["New1To5", "type.new_1_5"], ["New6To8", "type.new_6_8"], ["AddStd", "type.add_std"], ["SeqStd", "type.seq_std"]];

  function renderStats(list) {
    var cards = STAT_CARDS[role];
    var $wrap = $("#dashStats").removeClass("d-none").empty();
    $.each(cards, function (_, c) {
      var n = $.grep(list, c.test).length;
      $('<div class="col-6 col-lg">' +
        '<button type="button" class="card stat-card ho-card accent-' + c.cls + ' w-100 h-100 text-start' + (c.st === fStatus ? " active" : "") + '" data-st="' + DPE.esc(c.st) + '">' +
        '<div class="card-body d-flex align-items-center gap-3"><div class="stat-icon text-' + c.cls + '"><i class="bi ' + c.icon + '"></i></div>' +
        '<div><div class="stat-num">' + DPE.num(n) + '</div><div class="small fw-semibold ho-card-label">' + DPE.esc(T(c.key)) + "</div></div></div></button></div>"
      ).appendTo($wrap);
    });
  }

  function sourceBadge(a) {
    if (!isTransferred(a)) return '<span class="badge rounded-pill text-bg-light border mt-1"><i class="bi bi-inbox me-1"></i>' + DPE.esc(T("off.fromApplicant")) + "</span>";
    return '<span class="badge rounded-pill text-bg-warning mt-1" title="' + DPE.esc(a.transferReason || "") + '"><i class="bi bi-arrow-left-right me-1"></i>' +
      DPE.esc(T("off.transferredFrom", { office: officeLabel(a.fromOfficeCode), district: a.fromDistrictNameEn || "—" })) + "</span>";
  }
  function officeLabel(code) {
    if (!code) return code || "";
    var m = $.grep(DPE.masters.get("Office") || [], function (o) { return o.v === code; })[0];
    return m ? DPE.L(m) : code;
  }

  function loadingRow(cols) {
    return '<tr><td colspan="' + cols + '" class="text-center text-muted py-4"><span class="spinner-border spinner-border-sm me-2" role="status"></span>' + DPE.esc(T("dash.loading")) + "</td></tr>";
  }

  /* all applications are fetched once into allApps; search/pagination/filters are client-side,
     same pattern as the admin console's lists (see admin.js's wireListControls). */
  var allApps = [], appQ = "", appPage = 1, PER_PAGE = 10, fStatus = "", fType = "", controlsWired = false;
  var STAFF_COLS = ["col.appNo", "col.type", "col.school", "col.applicant", "col.district", "col.submitted", "col.amount", "col.status"];
  var APPLICANT_COLS = ["col.appNo", "col.school", "col.type", "col.district", "col.status", "col.submitted"];

  function renderHead() {
    var cols = role === "Applicant" ? APPLICANT_COLS : STAFF_COLS;
    $("#appHead").html("<tr>" + $.map(cols, function (k) { return "<th>" + DPE.esc(T(k)) + "</th>"; }).join("") + "<th></th></tr>");
  }

  function wireAppControls() {
    if (controlsWired) return;
    controlsWired = true;
    var staff = role === "Officer" || role === "HeadOffice";
    var $row = $("#dashFilterRow").empty();
    if (staff) {
      $row.append('<div class="col-md-3"><select id="fStatus" class="form-select"></select></div>');
      $row.append('<div class="col-md-3"><select id="fType" class="form-select"></select></div>');
      $row.append('<div class="col-md-6" id="appSearch"></div>');
    } else {
      $row.append('<div class="col-12" id="appSearch"></div>');
    }
    $("#appSearch").html(DPE.searchBox(staff ? T("off.search") : null));
    $("#appSearch").on("input", ".dpe-search", function () { appQ = $(this).val(); appPage = 1; drawApps(); });
    $("#appPager").on("click", ".dpe-page", function () { appPage = Number($(this).data("page")); drawApps(); });
    if (staff) {
      $("#fStatus").html($.map(STATUS_OPTIONS[role], function (o) { return '<option value="' + DPE.esc(o[0]) + '">' + DPE.esc(T(o[1])) + "</option>"; }).join(""));
      $("#fType").html($.map(TYPE_OPTIONS, function (o) { return '<option value="' + DPE.esc(o[0]) + '">' + DPE.esc(T(o[1])) + "</option>"; }).join(""));
      $("#fStatus").val(fStatus).on("change", function () { fStatus = $(this).val(); appPage = 1; renderStats(allApps); drawApps(); });
      $("#fType").val(fType).on("change", function () { fType = $(this).val(); appPage = 1; drawApps(); });
      $("#dashStats").on("click", "[data-st]", function () {
        fStatus = String($(this).data("st") || ""); appPage = 1;
        $("#fStatus").val(fStatus); renderStats(allApps); drawApps();
        $("html, body").animate({ scrollTop: $("#dashFilterRow").offset().top - 100 }, 200);
      });
    }
  }

  function drawApps() {
    var staff = role === "Officer" || role === "HeadOffice";
    var byFilter = $.grep(allApps, function (a) {
      if (staff) {
        if (fStatus === "transferred" ? !isTransferred(a) : fStatus && a.status !== fStatus) return false;
        if (fType && a.type !== fType) return false;
      }
      return true;
    });
    var filtered = DPE.filterText(byFilter, appQ, function (a) {
      return [a.appNo, a.schoolName, a.trustName, a.districtNameEn, T(TYPE_KEY[a.type] || a.type), a.status];
    });
    var page = DPE.paginate(filtered, appPage, PER_PAGE);
    appPage = page.page;
    var $rows = $("#appRows").empty();
    $("#emptyState").toggleClass("d-none", filtered.length > 0);
    $.each(page.items, function (_, a) {
      var $action = $("<td>");
      if (a.status === "Draft") $action.append('<a class="btn btn-sm btn-primary" href="/apply?id=' + encodeURIComponent(a.id) + '">' + DPE.esc(T("btn.continue")) + "</a>");
      else if (a.status === "PaymentPending") $action.append('<a class="btn btn-sm btn-success" href="/payment?id=' + encodeURIComponent(a.id) + '">' + DPE.esc(T("btn.pay")) + "</a>");
      else $action.append('<a class="btn btn-sm btn-outline-primary" href="/application?id=' + encodeURIComponent(a.id) + '">' + DPE.esc(T("btn.view")) + "</a>");
      var $tr = $("<tr>");
      if (staff) {
        $tr.append(
          $("<td>").text(a.appNo || "—"),
          $("<td>").text(T(TYPE_KEY[a.type] || a.type)),
          $("<td>").text(a.schoolName || "—"),
          $("<td>").text(a.trustName || "—"),
          $("<td>").text(a.districtNameEn || ""),
          $("<td>").text(a.submittedAt ? DPE.fmtDate(a.submittedAt) : "—"),
          $("<td>").text(DPE.num(a.feeAmount)),
          $("<td>").html(DPE.statusBadge(a.status) + "<br>" + sourceBadge(a))
        );
      } else {
        $tr.append(
          $("<td>").text(a.appNo || "—"),
          $("<td>").text(a.schoolName),
          $("<td>").text(T(TYPE_KEY[a.type] || a.type)),
          $("<td>").text(a.districtNameEn || ""),
          $("<td>").html(DPE.statusBadge(a.status)),
          $("<td>").text(a.submittedAt ? DPE.fmtDate(a.submittedAt) : "—")
        );
      }
      $tr.append($action).appendTo($rows);
    });
    $("#appPager").html(DPE.pager(page.page, page.totalPages));
  }

  function loadApplications(path, showStats) {
    renderHead();
    $("#emptyState").addClass("d-none");
    $("#appRows").html(loadingRow(role === "Applicant" ? 7 : 9));
    DPE.api.get(path).then(function (list) {
      allApps = list || [];
      if (showStats) renderStats(allApps);
      wireAppControls();
      appQ = ""; appPage = 1; fStatus = ""; fType = "";
      if (showStats) { $("#fStatus").val(""); $("#fType").val(""); }
      drawApps();
    }).catch(function (err) {
      $("#appRows").empty();
      DPE.notify("danger", DPE.esc(err.message));
    });
  }
})(jQuery);
