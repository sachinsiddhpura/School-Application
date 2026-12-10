/* The /admin page: district/taluka/village master management, form-option masters, and staff account
   (Officer/HeadOffice/Admin) management, including an officer's district + office assignment - which
   is what grants them approve/reject rights for that district, enforced server-side by
   ApplicationsController's routing checks. Only ever loaded on /admin, so it runs for every visitor
   there (DPE.ready's role option below sends anyone else back to their own home page instead of
   leaving them on a blank screen).

   Every list here follows the same shape: fetch once into an array, cache it, then filter (search)
   and slice (pagination) that cached array client-side on every redraw - these lists are small, so
   there is no need to re-fetch from the server for a search keystroke or a page click. */
(function ($) {
  "use strict";

  DPE.ready({ role: "Admin" }, function (s) {
    $("#pageWelcome").text("Welcome, " + s.name);

    $("#adminNav button").on("click", function () {
      var panel = $(this).data("panel");
      $("#adminNav button").removeClass("active");
      $(this).addClass("active");
      $("#panelDistricts, #panelTalukas, #panelVillages, #panelOptions, #panelUsers, #panelRoles").addClass("d-none");
      $("#" + panel).removeClass("d-none");
      if (panel === "panelDistricts") renderDistricts();
      if (panel === "panelTalukas" && $("#talukaDistrictSelect").find("option").length <= 1) loadDistrictsInto($("#talukaDistrictSelect"));
      if (panel === "panelVillages" && $("#villageDistrictSelect").find("option").length <= 1) loadDistrictsInto($("#villageDistrictSelect"));
      if (panel === "panelOptions") renderOptions();
      if (panel === "panelUsers") renderUsers();
      if (panel === "panelRoles") renderOfficeRouting();
    });
    renderDistricts();

    function goToPanel(panel) {
      $("#adminNav button[data-panel='" + panel + "']").trigger("click");
    }
    $("#goToStaffBtn").on("click", function () { goToPanel("panelUsers"); });

    function loadingItem() { return '<div class="list-group-item text-muted"><span class="spinner-border spinner-border-sm me-2" role="status"></span>Loading…</div>'; }
    function loadingRow(cols) { return '<tr><td colspan="' + cols + '" class="text-center text-muted py-4"><span class="spinner-border spinner-border-sm me-2" role="status"></span>Loading…</td></tr>'; }

    /* a labelled field with a required-field asterisk and the Bootstrap markup an is-invalid class
       needs to make its .invalid-feedback line show up, used by every admin dialog below */
    function field(id, label, html, required) {
      return '<div class="mb-3"><label class="form-label fw-semibold" for="' + id + '">' + DPE.esc(label) + (required ? ' <span class="text-danger">*</span>' : "") + "</label>" +
        html + '<div class="invalid-feedback">' + DPE.esc(DPE.t("err.required")) + "</div></div>";
    }
    function markRequired($m, id) {
      var $el = $m.find("#" + id), ok = !!$.trim($el.val());
      $el.toggleClass("is-invalid", !ok);
      return ok;
    }

    /* one search box + one pager per list, wired once; redraw is driven by the list's own state */
    function wireListControls(searchSel, pagerSel, onQuery, onPage, placeholder) {
      $(searchSel).html(DPE.searchBox(placeholder));
      $(searchSel).on("input", ".dpe-search", function () { onQuery($(this).val()); });
      $(pagerSel).on("click", ".dpe-page", function () { onPage(Number($(this).data("page"))); });
    }

    /* ---------------- masters: district > taluka > village ---------------- */
    function loadDistrictsInto($select, selectedId) {
      return DPE.api.get("/api/masters/districts").then(function (districts) {
        $select.empty().append('<option value="">Choose a district…</option>');
        $.each(districts, function (_, d) {
          $select.append('<option value="' + d.id + '">' + DPE.esc(d.nameEn + (d.isCorporation ? " (corp.)" : "")) + "</option>");
        });
        if (selectedId) $select.val(selectedId);
        return districts;
      });
    }

    function nameDialog(title, item) {
      var body = field("napEn", "English name", '<input class="form-control" id="napEn" value="' + DPE.esc(item ? item.nameEn : "") + '">', true) +
        field("napGu", "Gujarati name", '<input class="form-control" id="napGu" value="' + DPE.esc(item ? item.nameGu : "") + '">', true);
      var isCorp = '<div class="form-check mb-2"><input type="checkbox" class="form-check-input" id="napCorp"' + (item && item.isCorporation ? " checked" : "") + '><label class="form-check-label" for="napCorp">Corporation (always Urban)</label></div>';
      return DPE.dialog({
        type: "primary", title: title, body: title.indexOf("District") >= 0 ? body + isCorp : body, ok: "Save", cancel: "Cancel",
        validate: function ($m) {
          var a = markRequired($m, "napEn"), b = markRequired($m, "napGu");
          return a && b;
        }
      }).then(function ($m) {
        return { nameEn: $.trim($m.find("#napEn").val()), nameGu: $.trim($m.find("#napGu").val()), isCorporation: $m.find("#napCorp").is(":checked") };
      });
    }

    function row(id, label, onEdit, onDelete) {
      return $('<div class="list-group-item d-flex justify-content-between align-items-center">' +
        '<a href="#" class="flex-grow-1 text-decoration-none text-reset">' + DPE.esc(label) + "</a>" +
        '<span><button type="button" class="btn btn-sm btn-link edit-btn"><i class="bi bi-pencil"></i></button>' +
        '<button type="button" class="btn btn-sm btn-link text-danger del-btn"><i class="bi bi-trash"></i></button></span></div>')
        .data("id", id)
        .on("click", "a", function (e) { e.preventDefault(); onEdit && onEdit.open(); })
        .on("click", ".edit-btn", function () { onEdit && onEdit.edit(); })
        .on("click", ".del-btn", function () { onDelete && onDelete(); });
    }

    var allDistricts = [], districtQ = "", districtPage = 1;
    wireListControls("#districtSearch", "#districtPager",
      function (q) { districtQ = q; districtPage = 1; drawDistricts(); },
      function (p) { districtPage = p; drawDistricts(); },
      "Search districts…");

    function renderDistricts() {
      $("#districtList").html(loadingItem());
      DPE.api.get("/api/masters/districts").then(function (districts) {
        allDistricts = districts;
        districtPage = 1;
        drawDistricts();
      });
    }
    function drawDistricts() {
      var filtered = DPE.filterText(allDistricts, districtQ, function (d) { return [d.nameEn, d.nameGu]; });
      var pg = DPE.paginate(filtered, districtPage, 10);
      var $list = $("#districtList").empty();
      if (!pg.items.length) { $list.append('<div class="list-group-item text-muted">No districts found.</div>'); }
      $.each(pg.items, function (_, d) {
        var $row = row(d.id, d.nameEn + (d.isCorporation ? " (corp.)" : ""), {
          open: function () { goToPanel("panelTalukas"); loadDistrictsInto($("#talukaDistrictSelect"), d.id).then(function () { $("#talukaDistrictSelect").trigger("change"); }); },
          edit: function () {
            nameDialog("Edit District", d).then(function (v) {
              return DPE.api.put("/api/masters/districts/" + d.id, v);
            }).then(renderDistricts).catch(function (e) { if (e && e.message) DPE.notify("danger", DPE.esc(e.message)); });
          }
        }, function () {
          DPE.confirm({ html: "Delete district " + DPE.esc(d.nameEn) + "?" }).then(function () {
            return DPE.api.del("/api/masters/districts/" + d.id);
          }).then(renderDistricts).catch(function (e) { if (e && e.message) DPE.notify("danger", DPE.esc(e.message)); });
        });
        $list.append($row);
      });
      $("#districtPager").html(DPE.pager(pg.page, pg.totalPages));
    }

    $("#addDistrictBtn").on("click", function () {
      nameDialog("Add District").then(function (v) {
        return DPE.api.post("/api/masters/districts", v);
      }).then(function () {
        renderDistricts();
        DPE.notify("success", DPE.esc("District added. A DEO login (and a DPEO login, unless it's a corporation) was created automatically at Officer@123."));
      }).catch(function (e) { if (e && e.message) DPE.notify("danger", DPE.esc(e.message)); });
    });

    var allTalukas = [], talukaQ = "", talukaPage = 1;
    wireListControls("#talukaSearch", "#talukaPager",
      function (q) { talukaQ = q; talukaPage = 1; drawTalukas(); },
      function (p) { talukaPage = p; drawTalukas(); },
      "Search talukas…");

    function renderTalukas(districtId) {
      $("#talukaList").html(loadingItem());
      DPE.api.get("/api/masters/districts/" + districtId + "/talukas").then(function (talukas) {
        allTalukas = talukas;
        talukaPage = 1;
        drawTalukas(districtId);
      });
    }
    function drawTalukas(districtId) {
      districtId = districtId || $("#talukaDistrictSelect").val();
      var filtered = DPE.filterText(allTalukas, talukaQ, function (t) { return [t.nameEn, t.nameGu]; });
      var pg = DPE.paginate(filtered, talukaPage, 10);
      var $list = $("#talukaList").empty();
      if (!pg.items.length) { $list.append('<div class="list-group-item text-muted">No talukas found.</div>'); }
      $.each(pg.items, function (_, t) {
        var $row = row(t.id, t.nameEn, {
          open: function () { goToPanel("panelVillages"); loadDistrictsInto($("#villageDistrictSelect"), districtId).then(function () {
            $("#villageDistrictSelect").trigger("change");
            loadTalukasInto($("#villageTalukaSelect"), districtId, t.id).then(function () { $("#villageTalukaSelect").trigger("change"); });
          }); },
          edit: function () {
            nameDialog("Edit Taluka", t).then(function (v) {
              return DPE.api.put("/api/masters/talukas/" + t.id, v);
            }).then(function () { renderTalukas(districtId); }).catch(function (e) { if (e && e.message) DPE.notify("danger", DPE.esc(e.message)); });
          }
        }, function () {
          DPE.confirm({ html: "Delete taluka " + DPE.esc(t.nameEn) + "?" }).then(function () {
            return DPE.api.del("/api/masters/talukas/" + t.id);
          }).then(function () { renderTalukas(districtId); }).catch(function (e) { if (e && e.message) DPE.notify("danger", DPE.esc(e.message)); });
        });
        $list.append($row);
      });
      $("#talukaPager").html(DPE.pager(pg.page, pg.totalPages));
    }

    $("#talukaDistrictSelect").on("change", function () {
      var id = $(this).val();
      $("#addTalukaBtn").toggleClass("d-none", !id).off("click");
      talukaQ = ""; talukaPage = 1;
      $("#talukaSearch input").val("");
      $("#talukaList").empty();
      $("#talukaPager").empty();
      if (!id) return;
      $("#addTalukaBtn").on("click", function () {
        nameDialog("Add Taluka").then(function (v) {
          return DPE.api.post("/api/masters/districts/" + id + "/talukas", v);
        }).then(function () { renderTalukas(id); }).catch(function (e) { if (e && e.message) DPE.notify("danger", DPE.esc(e.message)); });
      });
      renderTalukas(id);
    });

    function loadTalukasInto($select, districtId, selectedId) {
      return DPE.api.get("/api/masters/districts/" + districtId + "/talukas").then(function (talukas) {
        $select.empty().append('<option value="">Choose a taluka…</option>');
        $.each(talukas, function (_, t) { $select.append('<option value="' + t.id + '">' + DPE.esc(t.nameEn) + "</option>"); });
        $select.prop("disabled", !talukas.length);
        if (selectedId) $select.val(selectedId);
        return talukas;
      });
    }

    var allVillages = [], villageQ = "", villagePage = 1;
    wireListControls("#villageSearch", "#villagePager",
      function (q) { villageQ = q; villagePage = 1; drawVillages(); },
      function (p) { villagePage = p; drawVillages(); },
      "Search villages…");

    function renderVillages(talukaId) {
      $("#villageList").html(loadingItem());
      DPE.api.get("/api/masters/talukas/" + talukaId + "/villages").then(function (villages) {
        allVillages = villages;
        villagePage = 1;
        drawVillages(talukaId);
      });
    }
    function drawVillages(talukaId) {
      talukaId = talukaId || $("#villageTalukaSelect").val();
      var filtered = DPE.filterText(allVillages, villageQ, function (v) { return [v.nameEn, v.nameGu]; });
      var pg = DPE.paginate(filtered, villagePage, 10);
      var $list = $("#villageList").empty();
      if (!pg.items.length) { $list.append('<div class="list-group-item text-muted">No villages found.</div>'); }
      $.each(pg.items, function (_, v) {
        var $row = row(v.id, v.nameEn, {
          open: function () { },
          edit: function () {
            nameDialog("Edit Village", v).then(function (val) {
              return DPE.api.put("/api/masters/villages/" + v.id, val);
            }).then(function () { renderVillages(talukaId); }).catch(function (e) { if (e && e.message) DPE.notify("danger", DPE.esc(e.message)); });
          }
        }, function () {
          DPE.confirm({ html: "Delete village " + DPE.esc(v.nameEn) + "?" }).then(function () {
            return DPE.api.del("/api/masters/villages/" + v.id);
          }).then(function () { renderVillages(talukaId); }).catch(function (e) { if (e && e.message) DPE.notify("danger", DPE.esc(e.message)); });
        });
        $list.append($row);
      });
      $("#villagePager").html(DPE.pager(pg.page, pg.totalPages));
    }

    $("#villageDistrictSelect").on("change", function () {
      var id = $(this).val();
      $("#villageTalukaSelect").empty().append('<option value="">Choose a taluka…</option>').prop("disabled", true);
      villageQ = ""; villagePage = 1;
      $("#villageSearch input").val("");
      $("#villageList").empty();
      $("#villagePager").empty();
      $("#addVillageBtn").addClass("d-none").off("click");
      if (!id) return;
      loadTalukasInto($("#villageTalukaSelect"), id);
    });

    $("#villageTalukaSelect").on("change", function () {
      var id = $(this).val();
      villageQ = ""; villagePage = 1;
      $("#villageSearch input").val("");
      $("#villageList").empty();
      $("#villagePager").empty();
      $("#addVillageBtn").toggleClass("d-none", !id).off("click");
      if (!id) return;
      $("#addVillageBtn").on("click", function () {
        nameDialog("Add Village").then(function (v) {
          return DPE.api.post("/api/masters/talukas/" + id + "/villages", v);
        }).then(function () { renderVillages(id); }).catch(function (e) { if (e && e.message) DPE.notify("danger", DPE.esc(e.message)); });
      });
      renderVillages(id);
    });

    /* ---------------- form options: medium / category / act / document rejection reasons ---------------- */
    function optionDialog(title, opt) {
      var body =
        field("opEn", "English label", '<input class="form-control" id="opEn" value="' + DPE.esc(opt ? opt.nameEn : "") + '">', true) +
        field("opGu", "Gujarati label", '<input class="form-control" id="opGu" value="' + DPE.esc(opt ? opt.nameGu : "") + '">', true) +
        '<div class="mb-3"><label class="form-label fw-semibold">Sort order</label><input type="number" class="form-control" id="opSort" value="' + (opt ? opt.sortOrder : 0) + '"></div>' +
        (opt ? '<div class="form-check"><input type="checkbox" class="form-check-input" id="opActive"' + (opt.isActive ? " checked" : "") + '><label class="form-check-label" for="opActive">Active (shown on the application form)</label></div>' : "");
      return DPE.dialog({
        type: "primary", title: title, body: body, ok: "Save", cancel: "Cancel",
        validate: function ($m) {
          var a = markRequired($m, "opEn"), b = markRequired($m, "opGu");
          return a && b;
        }
      }).then(function ($m) {
        return {
          nameEn: $.trim($m.find("#opEn").val()), nameGu: $.trim($m.find("#opGu").val()),
          sortOrder: Number($m.find("#opSort").val()) || 0,
          isActive: opt ? $m.find("#opActive").is(":checked") : true
        };
      });
    }

    var allOptions = [], optionQ = "", optionPage = 1;
    wireListControls("#optionSearch", "#optionPager",
      function (q) { optionQ = q; optionPage = 1; drawOptions(); },
      function (p) { optionPage = p; drawOptions(); },
      "Search options…");

    function renderOptions() {
      $("#optionList").html(loadingItem());
      DPE.api.get("/api/masters/options/all").then(function (opts) {
        allOptions = opts;
        optionPage = 1;
        drawOptions();
      });
    }
    function drawOptions() {
      var type = $("#optionTypeSelect").val();
      var ofType = $.grep(allOptions, function (o) { return o.type === type; });
      var filtered = DPE.filterText(ofType, optionQ, function (o) { return [o.nameEn, o.nameGu]; });
      var pg = DPE.paginate(filtered, optionPage, 10);
      var $list = $("#optionList").empty();
      if (!pg.items.length) { $list.append('<div class="list-group-item text-muted">No options found.</div>'); }
      $.each(pg.items, function (_, o) {
        var label = o.nameEn + (o.isActive ? "" : " (inactive)");
        var $row = $('<div class="list-group-item d-flex justify-content-between align-items-center' + (o.isActive ? "" : " text-muted") + '">' +
          '<span>' + DPE.esc(label) + "</span>" +
          '<span><button type="button" class="btn btn-sm btn-link edit-btn"><i class="bi bi-pencil"></i></button>' +
          '<button type="button" class="btn btn-sm btn-link del-btn text-danger"><i class="bi bi-trash"></i></button></span></div>');
        $row.find(".edit-btn").on("click", function () {
          optionDialog("Edit option", o).then(function (v) {
            return DPE.api.put("/api/masters/options/" + o.id, v);
          }).then(renderOptions).catch(function (e) { if (e && e.message) DPE.notify("danger", DPE.esc(e.message)); });
        });
        $row.find(".del-btn").on("click", function () {
          DPE.confirm({ html: "Delete option " + DPE.esc(o.nameEn) + "? Applications already using it keep showing this label from their stored history." }).then(function () {
            return DPE.api.del("/api/masters/options/" + o.id);
          }).then(renderOptions).catch(function (e) { if (e && e.message) DPE.notify("danger", DPE.esc(e.message)); });
        });
        $list.append($row);
      });
      $("#optionPager").html(DPE.pager(pg.page, pg.totalPages));
    }

    $("#optionTypeSelect").on("change", function () { optionQ = ""; optionPage = 1; $("#optionSearch input").val(""); drawOptions(); });
    $("#addOptionBtn").on("click", function () {
      optionDialog("Add option").then(function (v) {
        v.type = $("#optionTypeSelect").val();
        return DPE.api.post("/api/masters/options", v);
      }).then(renderOptions).catch(function (e) { if (e && e.message) DPE.notify("danger", DPE.esc(e.message)); });
    });

    /* ---------------- staff users ---------------- */
    var ROLE_OPTIONS = ["Officer", "HeadOffice", "Admin"];

    function userFormDialog(title, user) {
      var offices = DPE.masters.get("Office");
      var body =
        field("ufName", "Full name", '<input class="form-control" id="ufName" value="' + DPE.esc(user ? user.fullName : "") + '">', true) +
        (user ? "" :
          field("ufEmail", "Email", '<input type="email" class="form-control" id="ufEmail">', true) +
          field("ufPassword", "Password", '<input type="password" class="form-control" id="ufPassword" placeholder="At least 8 characters">', true)) +
        '<div class="mb-3"><label class="form-label fw-semibold">Role</label><select class="form-select" id="ufRole">' +
        $.map(ROLE_OPTIONS, function (r) { return '<option value="' + r + '"' + (user && user.role === r ? " selected" : "") + ">" + r + "</option>"; }).join("") + "</select></div>" +
        '<div id="ufOfficerFields">' +
        field("ufDistrict", "District", '<select class="form-select" id="ufDistrict"><option value="">Choose…</option></select>', true) +
        field("ufOffice", "Office", '<select class="form-select" id="ufOffice"><option value="">Choose…</option>' +
          $.map(offices, function (o) { return '<option value="' + DPE.esc(o.v) + '"' + (user && user.office === o.v ? " selected" : "") + ">" + DPE.esc(DPE.L(o)) + "</option>"; }).join("") +
          "</select>", true) + "</div>";

      var d = DPE.dialog({
        type: "primary", title: title, body: body, ok: "Save", cancel: "Cancel",
        validate: function ($m) {
          var ok = markRequired($m, "ufName");
          if (!user) { ok = markRequired($m, "ufEmail") && ok; ok = ($m.find("#ufPassword").val().length >= 8) && ok; $m.find("#ufPassword").toggleClass("is-invalid", $m.find("#ufPassword").val().length < 8); }
          if ($m.find("#ufRole").val() === "Officer") { ok = markRequired($m, "ufDistrict") && ok; ok = markRequired($m, "ufOffice") && ok; }
          return ok;
        }
      });
      // fill the district list, then toggle district/office visibility with the role select
      setTimeout(function () {
        var $dlg = $(".dpe-dialog:last");
        loadDistrictsInto($dlg.find("#ufDistrict")).then(function () {
          if (user && user.districtId) $dlg.find("#ufDistrict").val(user.districtId);
        });
        var $role = $dlg.find("#ufRole");
        function toggle() { $dlg.find("#ufOfficerFields").toggleClass("d-none", $role.val() !== "Officer"); }
        $role.on("change", toggle); toggle();
      }, 0);
      return d.then(function ($m) {
        return {
          fullName: $.trim($m.find("#ufName").val()),
          email: user ? undefined : $.trim($m.find("#ufEmail").val()).toLowerCase(),
          password: user ? undefined : $m.find("#ufPassword").val(),
          role: $m.find("#ufRole").val(),
          districtId: $m.find("#ufRole").val() === "Officer" ? $m.find("#ufDistrict").val() : null,
          office: $m.find("#ufRole").val() === "Officer" ? $m.find("#ufOffice").val() : null
        };
      });
    }

    var allUsers = [], userQ = "", userPage = 1;
    wireListControls("#userSearch", "#userPager",
      function (q) { userQ = q; userPage = 1; drawUsers(); },
      function (p) { userPage = p; drawUsers(); },
      "Search staff by name, email or district…");

    function renderUsers() {
      $("#userRows").html(loadingRow(7));
      DPE.api.get("/api/admin/users").then(function (users) {
        allUsers = users;
        userPage = 1;
        drawUsers();
      });
    }
    function officeLabel(code) {
      if (!code) return "";
      var m = $.grep(DPE.masters.get("Office"), function (o) { return o.v === code; })[0];
      return m ? DPE.L(m) : code;
    }
    function drawUsers() {
      var filtered = DPE.filterText(allUsers, userQ, function (u) { return [u.fullName, u.email, u.role, u.districtNameEn, officeLabel(u.office)]; });
      var pg = DPE.paginate(filtered, userPage, 10);
      var $rows = $("#userRows").empty();
      if (!pg.items.length) { $rows.append('<tr><td colspan="7" class="text-center text-muted py-4">No staff accounts found.</td></tr>'); }
      $.each(pg.items, function (_, u) {
        var $tr = $("<tr>").append(
          $("<td>").text(u.fullName),
          $("<td>").text(u.email),
          $("<td>").append('<span class="badge bg-secondary">' + DPE.esc(u.role) + "</span>"),
          $("<td>").text(u.districtNameEn || "—"),
          $("<td>").text(officeLabel(u.office) || "—"),
          $("<td>").append(u.locked ? '<span class="badge bg-danger">Disabled</span>' : '<span class="badge bg-success">Active</span>')
        );
        var $actions = $("<td class='text-end'>");
        if (u.role !== "Applicant") {
          $('<button type="button" class="btn btn-sm btn-link">Edit</button>').on("click", function () {
            userFormDialog("Edit staff account", u).then(function (v) {
              return DPE.api.put("/api/admin/users/" + u.id, v);
            }).then(renderUsers).catch(function (e) { if (e && e.message) DPE.notify("danger", DPE.esc(e.message)); });
          }).appendTo($actions);
          $('<button type="button" class="btn btn-sm btn-link">Reset password</button>').on("click", function () {
            DPE.dialog({
              type: "primary", title: "Reset password", ok: "Save",
              body: field("ufNewPw", "New password", '<input type="password" class="form-control" id="ufNewPw" placeholder="At least 8 characters">', true),
              validate: function ($m) { var ok = $m.find("#ufNewPw").val().length >= 8; $m.find("#ufNewPw").toggleClass("is-invalid", !ok); return ok; }
            }).then(function ($m) {
              return DPE.api.post("/api/admin/users/" + u.id + "/reset-password", { newPassword: $m.find("#ufNewPw").val() });
            }).then(function () { DPE.notify("success", "Password reset."); }).catch(function (e) { if (e && e.message) DPE.notify("danger", DPE.esc(e.message)); });
          }).appendTo($actions);
          $('<button type="button" class="btn btn-sm btn-link ' + (u.locked ? "text-success" : "text-danger") + '">' + (u.locked ? "Enable" : "Disable") + "</button>").on("click", function () {
            DPE.api.post("/api/admin/users/" + u.id + "/toggle-lock").then(renderUsers).catch(function (e) { if (e && e.message) DPE.notify("danger", DPE.esc(e.message)); });
          }).appendTo($actions);
          $('<button type="button" class="btn btn-sm btn-link text-danger">Delete</button>').on("click", function () {
            DPE.confirm({
              type: "danger", title: "Delete this account?",
              html: DPE.esc(u.fullName) + " (" + DPE.esc(u.email) + ") will be permanently removed. This only succeeds if the account has never submitted or decided an application - disable it instead if it has a history.",
              ok: "Delete", okClass: "btn-danger"
            }).then(function () {
              return DPE.api.del("/api/admin/users/" + u.id);
            }).then(renderUsers).catch(function (e) { if (e && e.message) DPE.notify("danger", DPE.esc(e.message)); });
          }).appendTo($actions);
        }
        $tr.append($actions);
        $rows.append($tr);
      });
      $("#userPager").html(DPE.pager(pg.page, pg.totalPages));
    }

    $("#addUserBtn").on("click", function () {
      userFormDialog("Add staff account").then(function (v) {
        return DPE.api.post("/api/admin/users", v);
      }).then(renderUsers).catch(function (e) { if (e && e.message) DPE.notify("danger", DPE.esc(e.message)); });
    });

    /* ---------------- office routing: which office handles Urban vs. Rural applications ---------------- */
    function renderOfficeRouting() {
      var offices = DPE.masters.get("Office");
      var opts = $.map(offices, function (o) { return '<option value="' + DPE.esc(o.v) + '">' + DPE.esc(DPE.L(o)) + "</option>"; }).join("");
      $("#routeUrban, #routeRural").html(opts);
      DPE.api.get("/api/masters/office-routing").then(function (r) {
        $("#routeUrban").val(r.urban);
        $("#routeRural").val(r.rural);
      });
    }
    $("#saveRoutingBtn").on("click", function () {
      DPE.api.put("/api/masters/office-routing", { urban: $("#routeUrban").val(), rural: $("#routeRural").val() })
        .then(function () { DPE.notify("success", "Office routing saved."); })
        .catch(function (e) { if (e && e.message) DPE.notify("danger", DPE.esc(e.message)); });
    });
  });
})(jQuery);
