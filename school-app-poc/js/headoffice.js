/* Staff dashboards (one script, two pages):
   - headoffice.html (data-mode="headoffice"): appeal cases only, from all districts
   - admin.html (data-mode="admin"): all applications from all districts, and the district > taluka > village master */
(function ($) {
  "use strict";
  var T = DPE.t, E = DPE.esc;

  var MODE = $("body").data("mode") === "admin" ? "admin" : "headoffice";

  DPE.ready({ role: MODE }, function () {
    var view = "dash", card = "total", fDistrict = "", fType = "", q = "";
    var selD = "", selT = ""; // selected district / taluka in the master screen (English names)

    /* ---------------- dashboard ---------------- */
    var CARDS = MODE === "admin" ? [
      // final outcome of every application: total = under process + approved + rejected
      { k: "total", icon: "bi-inboxes", color: "primary", test: function () { return true; } },
      { k: "process", icon: "bi-hourglass-split", color: "warning", test: function (a) { return a.status === "submitted" || a.status === "appeal_submitted"; } },
      { k: "approved", icon: "bi-patch-check", color: "success", test: function (a) { return a.status === "approved" || a.status === "appeal_approved"; } },
      { k: "rejected", icon: "bi-x-octagon", color: "danger", test: function (a) { return a.status === "rejected" || a.status === "appeal_rejected"; } }
    ] : [
      { k: "appealTotal", icon: "bi-megaphone", color: "primary", test: function () { return true; } },
      { k: "appealProcess", icon: "bi-hourglass-split", color: "warning", test: function (a) { return a.status === "appeal_submitted"; } },
      { k: "appealApproved", icon: "bi-patch-check", color: "success", test: function (a) { return a.status === "appeal_approved"; } },
      { k: "appealRejected", icon: "bi-x-octagon", color: "danger", test: function (a) { return a.status === "appeal_rejected"; } }
    ];
    card = CARDS[0].k;
    function cardOf(k) { return $.grep(CARDS, function (c) { return c.k === k; })[0]; }
    function submitted() {
      return $.grep(DPE.store.db.applications, function (a) {
        if (a.status === "draft" || a.status === "payment_pending") return false;
        return MODE === "admin" || !!a.appeal; // the head office sees appeal cases only
      });
    }
    function districtsInUse(apps) {
      var list = $.map(DPE.loc.districts(), function (d) { return d.en; });
      $.each(apps, function (_, a) { if (a.data.district && list.indexOf(a.data.district) < 0) list.push(a.data.district); });
      return list;
    }

    function filtered(apps) {
      return $.grep(apps, function (a) {
        if (fDistrict && a.data.district !== fDistrict) return false;
        if (fType && a.type !== fType) return false;
        if (q && [a.appNo, a.appeal ? a.appeal.no : "", a.data.school_name, a.data.trust_name, a.data.village, a.data.taluka].join(" ").toLowerCase().indexOf(q) < 0) return false;
        return true;
      });
    }
    function renderDash() {
      var apps = submitted(), base = filtered(apps); // the cards count what the filters show
      $("#stats").html('<div class="ho-cards">' + $.map(CARDS, function (c) {
        var n = $.grep(base, c.test).length;
        return '<button type="button" class="card stat-card ho-card accent-' + c.color + ' border-0 text-start' + (c.k === card ? " active" : "") + '" data-card="' + c.k + '">' +
          '<div class="card-body"><div class="d-flex justify-content-between align-items-start"><div class="stat-num">' + E(DPE.num(n)) + "</div>" +
          '<div class="stat-icon text-' + c.color + '"><i class="bi ' + c.icon + '"></i></div></div>' +
          '<div class="small fw-semibold ho-card-label">' + E(T("hc." + c.k)) + "</div></div></button>";
      }).join("") + "</div>");

      $("#fDistrict").html('<option value="">' + E(T("off.allDistricts")) + "</option>" + $.map(districtsInUse(apps), function (d) {
        return '<option value="' + E(d) + '"' + (d === fDistrict ? " selected" : "") + ">" + E(DPE.loc.dName(d)) + "</option>";
      }).join(""));
      $("#fType").html('<option value="">' + E(T("off.all")) + "</option>" + $.map(["new_1_5", "new_6_8", "add_std", "seq_std"], function (t) {
        return '<option value="' + t + '"' + (t === fType ? " selected" : "") + ">" + E(T("type." + t)) + "</option>";
      }).join(""));

      var c = cardOf(card) || CARDS[0];
      var list = $.grep(base, c.test).sort(function (x, y) {
        if ((x.status === "appeal_submitted") !== (y.status === "appeal_submitted")) return x.status === "appeal_submitted" ? -1 : 1;
        return (y.submittedAt || "").localeCompare(x.submittedAt || "");
      });
      $("#listTitle").html('<i class="bi ' + c.icon + ' me-1"></i>' + E(T("hc." + c.k)));
      $("#listCount").text(T("hc.count", { n: DPE.num(list.length) }));
      if (!list.length) { $("#appTable").html('<p class="text-muted mb-0">' + E(T(MODE === "admin" ? "ho.noneApps" : "ho.none")) + "</p>"); }
      else {
        var cols = MODE === "admin" ? ["col.appNo", "col.type", "col.school", "col.applicant", "col.district", "col.submitted", "col.status"]
          : ["col.appNo", "col.appealNo", "col.school", "col.applicant", "col.district", "col.filed", "col.status"];
        var h = '<div class="table-responsive"><table class="table table-hover align-middle mb-0 app-list"><thead><tr>' +
          $.map(cols, function (k) { return "<th>" + E(T(k)) + "</th>"; }).join("") + "</tr></thead><tbody>";
        $.each(list, function (_, a) {
          var href = "application.html?id=" + encodeURIComponent(a.id);
          h += '<tr><td class="text-nowrap"><a class="app-link" href="' + href + '">' + E(a.appNo) + '<i class="bi bi-box-arrow-up-right ms-1 small"></i></a>' +
            (MODE === "admin" && a.appeal ? "<div class='small text-muted'>" + E(T("appeal.no")) + " " + E(a.appeal.no) + "</div>" : "") + "</td>" +
            (MODE === "admin" ? "<td>" + E(T("type." + a.type)) + "</td>" : "<td class='text-nowrap'>" + E(a.appeal.no) + "</td>") +
            "<td>" + E(a.data.school_name || "—") + "</td><td>" + E(a.data.trust_name || "—") + "</td>" +
            "<td>" + E(DPE.loc.dName(a.data.district) || "—") + (a.data.taluka ? "<div class='small text-muted'>" + E(DPE.loc.tName(a.data.district, a.data.taluka)) + "</div>" : "") + "</td>" +
            "<td class='text-nowrap'>" + E(DPE.fmtDate(MODE === "admin" ? a.submittedAt : a.appeal.at) || "—") + "</td><td>" + DPE.statusBadge(a.status) + "</td></tr>";
        });
        $("#appTable").html(h + "</tbody></table></div>");
      }

    }

    /* ---------------- masters ---------------- */
    function usage(d, t, v) {
      return $.grep(DPE.store.db.applications, function (a) {
        return a.data.district === d && (!t || a.data.taluka === t) && (!v || a.data.village === v);
      }).length;
    }
    function listCol(level, title, items, selected, emptyKey, sub) {
      var h = '<div class="col-lg-4"><div class="master-col h-100"><div class="d-flex justify-content-between align-items-center mb-2"><h3 class="h6 fw-bold mb-0">' + E(title) + "</h3>" +
        '<span class="badge rounded-pill text-bg-light border">' + E(DPE.num(items ? items.length : 0)) + "</span></div>";
      if (!items) return h + '<p class="small text-muted mb-0">' + E(T(emptyKey)) + "</p></div></div>";
      h += '<ul class="list-group master-list mb-3">';
      if (!items.length) h += '<li class="list-group-item small text-muted">' + E(T("m.empty")) + "</li>";
      $.each(items, function (_, x) {
        var clickable = level !== "village";
        h += '<li class="list-group-item d-flex justify-content-between align-items-center gap-2' + (x.en === selected ? " active" : "") + '" data-level="' + level + '" data-en="' + E(x.en) + '">' +
          '<div class="flex-grow-1 ' + (clickable ? "m-pick" : "") + '"' + (clickable ? ' role="button"' : "") + '><div class="fw-semibold">' + E(x.gu) + '</div><div class="small ' + (x.en === selected ? "" : "text-muted") + '">' + E(x.en) +
          (sub ? " · " + E(sub(x)) : "") + "</div></div>" +
          '<div class="btn-group btn-group-sm flex-shrink-0"><button type="button" class="btn ' + (x.en === selected ? "btn-light" : "btn-outline-secondary") + ' m-edit" title="' + E(T("m.edit")) + '"><i class="bi bi-pencil"></i></button>' +
          '<button type="button" class="btn ' + (x.en === selected ? "btn-light" : "btn-outline-danger") + ' m-del" title="' + E(T("m.delete")) + '"><i class="bi bi-trash"></i></button></div></li>';
      });
      h += "</ul>" +
        '<form class="m-add" data-level="' + level + '" novalidate><div class="small fw-semibold mb-1">' + E(T("m.addNew")) + "</div>" +
        '<input class="form-control form-control-sm mb-2" name="en" placeholder="' + E(T("m.nameEn")) + '">' +
        '<input class="form-control form-control-sm mb-2" name="gu" placeholder="' + E(T("m.nameGu")) + '">' +
        '<button class="btn btn-sm btn-primary w-100" type="submit"><i class="bi bi-plus-lg me-1"></i>' + E(T("m.add")) + "</button></form>";
      return h + "</div></div>";
    }
    function renderMasters() {
      var ds = DPE.loc.districts();
      if (selD && !DPE.loc.district(selD)) selD = "";
      if (!selD && ds.length) selD = ds[0].en;
      if (selT && !DPE.loc.taluka(selD, selT)) selT = "";
      if (!selT && selD && DPE.loc.talukas(selD).length) selT = DPE.loc.talukas(selD)[0].en;
      $("#masterArea").html(
        listCol("district", T("m.districts"), ds, selD, "", function (x) { return T("m.tcount", { n: DPE.num((x.talukas || []).length) }); }) +
        listCol("taluka", T("m.talukas") + (selD ? " – " + DPE.loc.dName(selD) : ""), selD ? DPE.loc.talukas(selD) : null, selT, "m.selectDistrict", function (x) { return T("m.vcount", { n: DPE.num((x.villages || []).length) }); }) +
        listCol("village", T("m.villages") + (selT ? " – " + DPE.loc.tName(selD, selT) : ""), selT ? DPE.loc.villages(selD, selT) : null, "", "m.selectTaluka"));
    }
    /* the list (array) for a level inside a db copy */
    function listIn(db, level) {
      var ds = db.masters.locations;
      if (level === "district") return ds;
      var d = $.grep(ds, function (x) { return x.en === selD; })[0];
      if (!d) return null;
      d.talukas = d.talukas || [];
      if (level === "taluka") return d.talukas;
      var t = $.grep(d.talukas, function (x) { return x.en === selT; })[0];
      if (!t) return null;
      t.villages = t.villages || [];
      return t.villages;
    }
    function names($scope) { return { en: $.trim($scope.find("[name=en]").val() || ""), gu: $.trim($scope.find("[name=gu]").val() || "") }; }
    function checkNames(n, list, except) {
      if (!n.en || !n.gu) return T("m.need");
      if ($.grep(list, function (x) { return x.en.toLowerCase() === n.en.toLowerCase() && x.en !== except; }).length) return T("m.dup", { name: n.en });
      return "";
    }
    function saveMaster(fn) {
      return DPE.store.update(function (db) {
        db.masters = db.masters || { locations: [] };
        var r = fn(db);
        db.masters.updatedAt = DPE.now();
        return r;
      }).fail(function (m) { DPE.notify("danger", E(m && m.message ? m.message : T("err.storage", { msg: m }))); });
    }

    /* ---------------- page ---------------- */
    function render() {
      $(".ho-tabs .nav-link").each(function () { $(this).toggleClass("active", $(this).data("view") === view); });
      $("#viewDash").toggleClass("d-none", view !== "dash");
      $("#viewMasters").toggleClass("d-none", view !== "masters" || MODE !== "admin");
      $("#storeNote").html(DPE.storageNote());
      if (view === "dash") renderDash(); else renderMasters();
    }

    $(".ho-tabs").on("click", ".nav-link", function () { view = $(this).data("view"); render(); });
    $("#stats").on("click", ".ho-card", function () {
      card = $(this).data("card"); render();
      $("html, body").animate({ scrollTop: $("#listTitle").offset().top - 100 }, 200);
    });
    $("#fDistrict").on("change", function () { fDistrict = this.value; render(); });
    $("#fType").on("change", function () { fType = this.value; render(); });
    $("#fSearch").on("input", function () { q = $.trim(this.value).toLowerCase(); render(); });
    $("#exportBtn").on("click", function () { DPE.store.exportJson(); });

    // masters: select, add, edit, delete
    $("#masterArea").on("click", ".m-pick", function () {
      var $li = $(this).closest("li"), en = String($li.data("en"));
      if ($li.data("level") === "district") { selD = en; selT = ""; } else selT = en;
      renderMasters();
    });
    $("#masterArea").on("submit", ".m-add", function (e) {
      e.preventDefault();
      var level = $(this).data("level"), n = names($(this));
      var err = checkNames(n, listIn(DPE.store.db, level) || []);
      if (err) { DPE.notify("warning", E(err)); return; }
      saveMaster(function (db) {
        var list = listIn(db, level);
        if (!list) throw new Error(T("m.need"));
        var item = { en: n.en, gu: n.gu };
        if (level === "district") item.talukas = []; else if (level === "taluka") item.villages = [];
        list.push(item);
      }).done(function () {
        if (level === "district") { selD = n.en; selT = ""; } else if (level === "taluka") selT = n.en;
        render();
        var msg = E(T("m.added", { name: n.en + " / " + n.gu }));
        if (level === "district") {
          DPE.store.load().done(function () { // creates the district officer login
            DPE.notify("success", msg + '<div class="small text-muted mt-2">' + E(T("m.officerNote", { email: "deo." + n.en.toLowerCase().replace(/[^a-z]/g, "") + "@demo.in", dpeo: "dpeo." + n.en.toLowerCase().replace(/[^a-z]/g, "") + "@demo.in" })) + "</div>");
          });
        } else DPE.notify("success", msg, null, 1500);
      });
    });
    $("#masterArea").on("click", ".m-edit", function () {
      var $li = $(this).closest("li"), level = $li.data("level"), en = String($li.data("en"));
      var cur = $.grep(listIn(DPE.store.db, level) || [], function (x) { return x.en === en; })[0];
      if (!cur) return;
      DPE.dialog({
        type: "primary", title: T("m.editTitle"), cancel: T("dlg.cancel"), ok: T("m.save"),
        body: '<label class="form-label fw-semibold">' + E(T("m.nameEn")) + '</label><input class="form-control mb-3" name="en" value="' + E(cur.en) + '">' +
          '<label class="form-label fw-semibold">' + E(T("m.nameGu")) + '</label><input class="form-control" name="gu" value="' + E(cur.gu) + '">' +
          '<div class="small text-muted mt-2">' + E(T("m.renameNote")) + '</div><div class="small text-danger mt-2 m-err"></div>',
        validate: function ($m) {
          var err = checkNames(names($m), listIn(DPE.store.db, level) || [], en);
          $m.find(".m-err").text(err);
          return !err;
        }
      }).done(function ($m) {
        var n = names($m);
        saveMaster(function (db) {
          var item = $.grep(listIn(db, level) || [], function (x) { return x.en === en; })[0];
          if (!item) throw new Error(T("view.notFound"));
          item.en = n.en; item.gu = n.gu;
          if (n.en !== en) { // keep applications and users pointing at the renamed place
            $.each(db.applications, function (_, a) {
              if (level === "district" && a.data.district === en) a.data.district = n.en;
              if (level === "taluka" && a.data.district === selD && a.data.taluka === en) a.data.taluka = n.en;
              if (level === "village" && a.data.district === selD && a.data.taluka === selT && a.data.village === en) a.data.village = n.en;
            });
            if (level === "district") $.each(db.users, function (_, u) { if (u.district === en) u.district = n.en; });
          }
        }).done(function () {
          if (level === "district" && selD === en) selD = n.en;
          if (level === "taluka" && selT === en) selT = n.en;
          render(); DPE.notify("success", E(T("m.saved")), null, 1500);
        });
      });
    });
    $("#masterArea").on("click", ".m-del", function () {
      var $li = $(this).closest("li"), level = $li.data("level"), en = String($li.data("en"));
      var used = level === "district" ? usage(en) : level === "taluka" ? usage(selD, en) : usage(selD, selT, en);
      if (used) { DPE.notify("warning", E(T("m.inUse", { name: en, n: DPE.num(used) }))); return; }
      DPE.confirm({ type: "danger", title: T("m.confirmDelete", { name: en }), html: E(T("m.confirmDeleteMsg")), ok: T("m.delete"), okClass: "btn-danger" }).done(function () {
        saveMaster(function (db) {
          var list = listIn(db, level) || [];
          for (var i = list.length - 1; i >= 0; i--) if (list[i].en === en) list.splice(i, 1);
        }).done(function () { render(); DPE.notify("success", E(T("m.deleted", { name: en })), null, 1500); });
      });
    });

    $(document).on("dpe:lang", render);
    render();
  });
})(jQuery);
