/* The /admin page: district/taluka/village master management and staff account (Officer/HeadOffice/
   Admin) management, including an officer's district + office assignment - which is what grants them
   approve/reject rights for that district, enforced server-side by ApplicationsController's routing
   checks. Only ever loaded on /admin, so it runs for every visitor there (DPE.ready's role option
   below sends anyone else back to their own home page instead of leaving them on a blank screen). */
(function ($) {
  "use strict";

  DPE.ready({ role: "Admin" }, function (s) {
    $("#pageWelcome").text("Welcome, " + s.name);

    $("#adminNav button").on("click", function () {
      var panel = $(this).data("panel");
      $("#adminNav button").removeClass("active");
      $(this).addClass("active");
      $("#panelDistricts, #panelTalukas, #panelVillages, #panelUsers, #panelRoles").addClass("d-none");
      $("#" + panel).removeClass("d-none");
      if (panel === "panelDistricts") renderDistricts();
      if (panel === "panelTalukas" && $("#talukaDistrictSelect").find("option").length <= 1) loadDistrictsInto($("#talukaDistrictSelect"));
      if (panel === "panelVillages" && $("#villageDistrictSelect").find("option").length <= 1) loadDistrictsInto($("#villageDistrictSelect"));
      if (panel === "panelUsers") renderUsers();
    });
    renderDistricts();

    function goToPanel(panel) {
      $("#adminNav button[data-panel='" + panel + "']").trigger("click");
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
      var body = '<div class="mb-3"><label class="form-label fw-semibold">English name</label><input class="form-control" id="napEn" value="' + DPE.esc(item ? item.nameEn : "") + '"></div>' +
        '<div class="mb-3"><label class="form-label fw-semibold">Gujarati name</label><input class="form-control" id="napGu" value="' + DPE.esc(item ? item.nameGu : "") + '"></div>';
      var isCorp = '<div class="form-check mb-2"><input type="checkbox" class="form-check-input" id="napCorp"' + (item && item.isCorporation ? " checked" : "") + '><label class="form-check-label" for="napCorp">Corporation (always Urban)</label></div>';
      return DPE.dialog({
        type: "primary", title: title, body: title.indexOf("District") >= 0 ? body + isCorp : body, ok: "Save", cancel: "Cancel",
        validate: function ($m) {
          var ok = $.trim($m.find("#napEn").val()) && $.trim($m.find("#napGu").val());
          if (!ok) { $m.find("#napEn, #napGu").addClass("is-invalid"); }
          return !!ok;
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

    function renderDistricts() {
      DPE.api.get("/api/masters/districts").then(function (districts) {
        var $list = $("#districtList").empty();
        if (!districts.length) { $list.append('<div class="list-group-item text-muted">No districts yet.</div>'); return; }
        $.each(districts, function (_, d) {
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
      });
    }

    $("#addDistrictBtn").on("click", function () {
      nameDialog("Add District").then(function (v) {
        return DPE.api.post("/api/masters/districts", v);
      }).then(function () {
        renderDistricts();
        DPE.notify("success", DPE.esc("District added. A DEO login (and a DPEO login, unless it's a corporation) was created automatically at Officer@123."));
      }).catch(function (e) { if (e && e.message) DPE.notify("danger", DPE.esc(e.message)); });
    });

    function renderTalukas(districtId) {
      DPE.api.get("/api/masters/districts/" + districtId + "/talukas").then(function (talukas) {
        var $list = $("#talukaList").empty();
        if (!talukas.length) { $list.append('<div class="list-group-item text-muted">No talukas yet.</div>'); }
        $.each(talukas, function (_, t) {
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
      });
    }

    $("#talukaDistrictSelect").on("change", function () {
      var id = $(this).val();
      $("#addTalukaBtn").toggleClass("d-none", !id).off("click");
      $("#talukaList").empty();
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

    function renderVillages(talukaId) {
      DPE.api.get("/api/masters/talukas/" + talukaId + "/villages").then(function (villages) {
        var $list = $("#villageList").empty();
        if (!villages.length) { $list.append('<div class="list-group-item text-muted">No villages yet.</div>'); }
        $.each(villages, function (_, v) {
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
      });
    }

    $("#villageDistrictSelect").on("change", function () {
      var id = $(this).val();
      $("#villageTalukaSelect").empty().append('<option value="">Choose a taluka…</option>').prop("disabled", true);
      $("#villageList").empty();
      $("#addVillageBtn").addClass("d-none").off("click");
      if (!id) return;
      loadTalukasInto($("#villageTalukaSelect"), id);
    });

    $("#villageTalukaSelect").on("change", function () {
      var id = $(this).val();
      $("#villageList").empty();
      $("#addVillageBtn").toggleClass("d-none", !id).off("click");
      if (!id) return;
      $("#addVillageBtn").on("click", function () {
        nameDialog("Add Village").then(function (v) {
          return DPE.api.post("/api/masters/talukas/" + id + "/villages", v);
        }).then(function () { renderVillages(id); }).catch(function (e) { if (e && e.message) DPE.notify("danger", DPE.esc(e.message)); });
      });
      renderVillages(id);
    });

    /* ---------------- staff users ---------------- */
    var ROLE_OPTIONS = ["Officer", "HeadOffice", "Admin"];

    function userFormDialog(title, user) {
      var districtOptions = "";
      var body =
        '<div class="mb-3"><label class="form-label fw-semibold">Full name</label><input class="form-control" id="ufName" value="' + DPE.esc(user ? user.fullName : "") + '"></div>' +
        (user ? "" : '<div class="mb-3"><label class="form-label fw-semibold">Email</label><input type="email" class="form-control" id="ufEmail"></div>' +
          '<div class="mb-3"><label class="form-label fw-semibold">Password</label><input type="password" class="form-control" id="ufPassword" placeholder="At least 8 characters"></div>') +
        '<div class="mb-3"><label class="form-label fw-semibold">Role</label><select class="form-select" id="ufRole">' +
        $.map(ROLE_OPTIONS, function (r) { return '<option value="' + r + '"' + (user && user.role === r ? " selected" : "") + ">" + r + "</option>"; }).join("") + "</select></div>" +
        '<div id="ufOfficerFields">' +
        '<div class="mb-3"><label class="form-label fw-semibold">District</label><select class="form-select" id="ufDistrict"><option value="">Choose…</option>' + districtOptions + "</select></div>" +
        '<div class="mb-3"><label class="form-label fw-semibold">Office</label><select class="form-select" id="ufOffice">' +
        '<option value="Deo"' + (user && user.office === "Deo" ? " selected" : "") + ">DEO</option>" +
        '<option value="Dpeo"' + (user && user.office === "Dpeo" ? " selected" : "") + ">DPEO</option></select></div></div>';

      var d = DPE.dialog({
        type: "primary", title: title, body: body, ok: "Save", cancel: "Cancel",
        validate: function ($m) {
          var ok = $.trim($m.find("#ufName").val());
          if (!user) ok = ok && $.trim($m.find("#ufEmail").val()) && $m.find("#ufPassword").val().length >= 8;
          if ($m.find("#ufRole").val() === "Officer") ok = ok && $m.find("#ufDistrict").val();
          return !!ok;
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

    function renderUsers() {
      DPE.api.get("/api/admin/users").then(function (users) {
        var $rows = $("#userRows").empty();
        $.each(users, function (_, u) {
          var $tr = $("<tr>").append(
            $("<td>").text(u.fullName),
            $("<td>").text(u.email),
            $("<td>").append('<span class="badge bg-secondary">' + DPE.esc(u.role) + "</span>"),
            $("<td>").text(u.districtNameEn || "—"),
            $("<td>").text(u.office || "—"),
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
                body: '<input type="password" class="form-control" id="ufNewPw" placeholder="At least 8 characters">',
                validate: function ($m) { return $m.find("#ufNewPw").val().length >= 8; }
              }).then(function ($m) {
                return DPE.api.post("/api/admin/users/" + u.id + "/reset-password", { newPassword: $m.find("#ufNewPw").val() });
              }).then(function () { DPE.notify("success", "Password reset."); }).catch(function (e) { if (e && e.message) DPE.notify("danger", DPE.esc(e.message)); });
            }).appendTo($actions);
            $('<button type="button" class="btn btn-sm btn-link ' + (u.locked ? "text-success" : "text-danger") + '">' + (u.locked ? "Enable" : "Disable") + "</button>").on("click", function () {
              DPE.api.post("/api/admin/users/" + u.id + "/toggle-lock").then(renderUsers).catch(function (e) { if (e && e.message) DPE.notify("danger", DPE.esc(e.message)); });
            }).appendTo($actions);
          }
          $tr.append($actions);
          $rows.append($tr);
        });
      });
    }

    $("#addUserBtn").on("click", function () {
      userFormDialog("Add staff account").then(function (v) {
        return DPE.api.post("/api/admin/users", v);
      }).then(renderUsers).catch(function (e) { if (e && e.message) DPE.notify("danger", DPE.esc(e.message)); });
    });
  });
})(jQuery);
