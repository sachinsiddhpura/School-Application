/* The one "applications list" page, shared by all four roles (served at /dashboard, /officer,
   /headoffice, /admin - see PortalController). Applicants also get the "start a new application"
   cards; which applications are listed is decided entirely server-side by ApplicationsController. */
(function ($) {
  "use strict";
  var T = function (k, v) { return DPE.t(k, v); };

  var TYPE_KEY = { New1To5: "type.new_1_5", New6To8: "type.new_6_8", AddStd: "type.add_std", SeqStd: "type.seq_std" };

  DPE.ready(function (s) {
    if (!s) { window.location.href = "/?tab=login&next=" + encodeURIComponent(window.location.pathname); return; }
    var home = DPE.homeFor(s.role);
    if (window.location.pathname !== home) { window.location.href = home; return; }

    $("#pageWelcome").text(T("dash.welcome", { name: s.name }));

    if (s.role === "Applicant") {
      $("#listTitle").removeAttr("data-i18n").text(T("dash.myApps"));
      renderNewAppCards();
      loadApplications("/api/applications/mine");
    } else {
      $("#pageSub").addClass("d-none");
      var titleKey = s.role === "Officer" ? "nav.officer" : s.role === "HeadOffice" ? "nav.headoffice" : "nav.admin";
      $("#listTitle").removeAttr("data-i18n").text(T(titleKey));
      loadApplications("/api/applications");
    }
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

  function openNewAppDialog(kind) {
    if (kind !== "new") {
      DPE.notify("info", DPE.esc("The full application wizard for this type is coming soon."));
      return;
    }
    var districts = DPE.loc.districts();
    var districtOptions = $.map(districts, function (d) { return '<option value="' + DPE.esc(d.id) + '">' + DPE.esc(DPE.L(d)) + "</option>"; }).join("");
    var mediums = [["gujarati", "Gujarati"], ["hindi", "Hindi"], ["english", "English"], ["sindhi", "Sindhi"], ["urdu", "Urdu"]];
    var categories = [["boys", "Boys"], ["girls", "Girls"], ["mixed", "Mixed (co-ed)"]];

    var body =
      '<div class="mb-3"><label class="form-label fw-semibold">' + DPE.esc(T("dash.pickStd")) + '</label>' +
      '<select class="form-select" id="napStd"><option value="New1To5">' + DPE.esc(T("dash.std15")) + '</option><option value="New6To8">' + DPE.esc(T("dash.std68")) + '</option></select></div>' +
      '<div class="mb-3"><label class="form-label fw-semibold">School name <span class="text-danger">*</span></label><input class="form-control" id="napSchoolName"></div>' +
      '<div class="mb-3"><label class="form-label fw-semibold">' + DPE.esc(T("dash.pickMedium")) + '</label><select class="form-select" id="napMedium">' +
      $.map(mediums, function (m) { return '<option value="' + m[0] + '">' + m[1] + "</option>"; }).join("") + '</select></div>' +
      '<div class="mb-3"><label class="form-label fw-semibold">' + DPE.esc(T("dash.pickCategory")) + '</label><select class="form-select" id="napCategory">' +
      $.map(categories, function (c) { return '<option value="' + c[0] + '">' + c[1] + "</option>"; }).join("") + '</select></div>' +
      '<div class="mb-3"><label class="form-label fw-semibold">' + DPE.esc(T("f.district")) + ' <span class="text-danger">*</span></label><select class="form-select" id="napDistrict"><option value="">' + DPE.esc(T("choose")) + "</option>" + districtOptions + '</select></div>';

    DPE.dialog({
      type: "primary", title: T("dash.newTitle"), html: DPE.esc(T("dash.newIntro")), body: body,
      ok: T("dash.go"), cancel: T("dlg.cancel"),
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
        type: $m.find("#napStd").val(),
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

  function loadApplications(path) {
    DPE.api.get(path).then(function (list) {
      var $rows = $("#appRows").empty();
      if (!list || !list.length) { $("#emptyState").removeClass("d-none"); return; }
      $("#emptyState").addClass("d-none");
      $.each(list, function (_, a) {
        var $action = $("<td>");
        if (a.status === "Draft") $action.append('<a class="btn btn-sm btn-primary" href="/apply?id=' + encodeURIComponent(a.id) + '">Continue</a>');
        else if (a.status === "PaymentPending") $action.append('<a class="btn btn-sm btn-success" href="/payment?id=' + encodeURIComponent(a.id) + '">Pay now</a>');
        else $action.append('<a class="btn btn-sm btn-outline-primary" href="/application?id=' + encodeURIComponent(a.id) + '">View</a>');
        $("<tr>").append(
          $("<td>").text(a.appNo || "—"),
          $("<td>").text(a.schoolName),
          $("<td>").text(T(TYPE_KEY[a.type] || a.type)),
          $("<td>").text(a.districtNameEn || ""),
          $("<td>").html(DPE.statusBadge(a.status)),
          $("<td>").text(a.submittedAt ? DPE.fmtDate(a.submittedAt) : "—"),
          $action
        ).appendTo($rows);
      });
    }).catch(function (err) {
      DPE.notify("danger", DPE.esc(err.message));
    });
  }
})(jQuery);
