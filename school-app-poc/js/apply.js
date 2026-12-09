/* Application wizard: details tabs (the fee is paid at the fee tab), then one Documents tab, the declaration, the preview and the final submit. */
(function ($) {
  "use strict";

  var MAX_FILE = 2 * 1024 * 1024;
  var app = null, type = null, step = 0, steps = [], sess = null, reached = 0;

  function T(k, v) { return DPE.t(k, v); }
  function esc(s) { return DPE.esc(s); }

  /* ---------------- field rendering ---------------- */
  function inputFor(fd, val, data) {
    var name = esc(fd.k), v = val == null ? "" : val;
    switch (fd.type) {
      case "textarea":
        return '<textarea class="form-control" rows="2" name="' + name + '">' + esc(v) + "</textarea>";
      case "select":
        return '<select class="form-select" name="' + name + '"><option value="">' + esc(T("choose")) + "</option>" +
          $.map(fd.options, function (o) { return '<option value="' + esc(o.v) + '"' + (o.v === v ? " selected" : "") + ">" + esc(DPE.L(o)) + "</option>"; }).join("") + "</select>";
      case "yesno":
        return '<div class="pt-1">' + $.map(DPE_FORMS.YESNO, function (o) {
          var id = fd.k + "_" + o.v;
          return '<div class="form-check form-check-inline"><input class="form-check-input" type="radio" name="' + name + '" id="' + id + '" value="' + o.v + '"' + (o.v === v ? " checked" : "") + '>' +
            '<label class="form-check-label" for="' + id + '">' + esc(DPE.L(o)) + "</label></div>";
        }).join("") + "</div>";
      case "loc":
        return '<select class="form-select" name="' + name + '" data-loc="' + fd.level + '">' + locOptions(fd.level, data, v) + "</select>";
      case "readonly":
        return '<input type="text" class="form-control bg-light fw-semibold" readonly data-computed="' + name + '" value="' + esc(computedText(fd, data)) + '">';
      case "grid":
        return DPE_FORMS.renderGridTable(fd, v, function (r, c, cv) {
          if (c.type === "computed") return '<span data-gc="' + name + "|" + r.k + "|" + c.k + '">' + esc(cv === "" ? "" : DPE.num(cv)) + "</span>";
          var locked = fd.rowEnabled && !fd.rowEnabled(r.k, data);
          if (locked) return '<input type="number" class="form-control form-control-sm bg-light text-muted" readonly tabindex="-1" data-grid="' + name + '" data-row="' + r.k + '" data-col="' + c.k + '" value="0" title="' + esc(T("grid.locked")) + '">';
          return '<input type="number" min="0"' + (c.max ? ' max="' + c.max + '"' : "") + ' step="1" inputmode="numeric" class="form-control form-control-sm" data-grid="' + name + '" data-row="' + r.k + '" data-col="' + c.k + '" value="' + esc(cv == null ? "" : cv) + '">';
        }) + (fd.hint ? '<div class="form-text"><i class="bi bi-info-circle me-1"></i>' + esc(DPE.L(fd.hint)) + "</div>" : "");
      case "repeat":
        return repeatTable(fd, v || []);
      case "year":
        // only a year (YYYY) can be picked: a start year looks ahead, every other year looks back
        var now = new Date().getFullYear(), yrs = [];
        if (fd.def) for (var y = now - 1; y <= now + 4; y++) yrs.push(y); else for (var y2 = now; y2 >= 1950; y2--) yrs.push(y2);
        return '<select class="form-select" name="' + name + '"><option value="">' + esc(T("choose")) + "</option>" +
          $.map(yrs, function (y) { return '<option value="' + y + '"' + (String(y) === String(v) ? " selected" : "") + ">" + y + "</option>"; }).join("") + "</select>";
      default:
        var attrs = { text: 'type="text"', email: 'type="email"', mobile: 'type="tel" maxlength="10" inputmode="numeric"', phone: 'type="tel" maxlength="10" inputmode="numeric"', fax: 'type="tel" maxlength="12" inputmode="numeric"',
          pin: 'type="text" maxlength="6" inputmode="numeric"', number: 'type="number" min="0" step="any"', money: 'type="number" min="0" step="any"',
          year: 'type="number" min="1900" max="2100" step="1"', date: 'type="date"' }[fd.type] || 'type="text"';
        if (fd.type === "date" && fd.past) attrs += ' max="' + DPE_FORMS.today() + '"'; // a future date cannot be picked
        return "<input " + attrs + ' class="form-control" name="' + name + '" value="' + esc(v) + '">';
    }
  }

  /* district > taluka > village options from the master */
  function locList(level, data) {
    return level === "district" ? DPE.loc.districts() : level === "taluka" ? DPE.loc.talukas(data.district) : DPE.loc.villages(data.district, data.taluka);
  }
  function locOptions(level, data, v) {
    var list = locList(level, data);
    var ph = level !== "district" && !list.length ? T(level === "taluka" ? "loc.pickDistrict" : "loc.pickTaluka") : T("choose");
    return '<option value="">' + esc(ph) + "</option>" + $.map(list, function (o) {
      return '<option value="' + esc(o.en) + '"' + (o.en === v ? " selected" : "") + ">" + esc(DPE.L(o)) + "</option>";
    }).join("");
  }
  function refreshLoc() {
    if (!$("#stepBody select[data-loc]").length) return;
    if (app.data.taluka && !DPE.loc.taluka(app.data.district, app.data.taluka)) app.data.taluka = "";
    if (app.data.village && !DPE.loc.village(app.data.district, app.data.taluka, app.data.village)) app.data.village = "";
    $("#stepBody select[data-loc='taluka']").html(locOptions("taluka", app.data, app.data.taluka));
    $("#stepBody select[data-loc='village']").html(locOptions("village", app.data, app.data.village));
  }

  function cellInput(c, v) {
    if (c.type === "select") {
      return '<select class="form-select form-select-sm" data-col="' + c.k + '"><option value="">' + esc(T("choose")) + "</option>" +
        $.map(c.options, function (o) { return '<option value="' + esc(o.v) + '"' + (o.v === v ? " selected" : "") + ">" + esc(DPE.L(o)) + "</option>"; }).join("") + "</select>";
    }
    var t = c.type === "date" ? "date" : (c.type === "money" || c.type === "int" ? "number" : "text");
    return '<input type="' + t + '" class="form-control form-control-sm" data-col="' + c.k + '" value="' + esc(v == null ? "" : v) + '"' + (t === "number" ? ' min="0"' : "") + ">";
  }
  function repeatRow(fd, r) {
    return '<tr data-repeat="' + fd.k + '">' + $.map(fd.cols, function (c) { return "<td>" + cellInput(c, r[c.k]) + "</td>"; }).join("") +
      '<td><button type="button" class="btn btn-sm btn-outline-danger remove-row" aria-label="Remove"><i class="bi bi-trash"></i></button></td></tr>';
  }
  function repeatTable(fd, rows) {
    if (!rows.length) rows = [{}];
    return '<div class="table-responsive"><table class="table table-sm table-bordered mb-2 grid-table repeat-table" data-repeat-table="' + fd.k + '">' +
      '<thead class="table-primary"><tr>' + $.map(fd.cols, function (c) { return "<th>" + esc(DPE.L(c)) + "</th>"; }).join("") + "<th></th></tr></thead><tbody>" +
      $.map(rows, function (r) { return repeatRow(fd, r); }).join("") + "</tbody></table></div>" +
      '<button type="button" class="btn btn-sm btn-outline-primary add-row" data-k="' + fd.k + '"><i class="bi bi-plus-lg me-1"></i>' + esc(T("btn.addRow")) + "</button>";
  }

  function computedText(fd, data) {
    var r = fd.compute(data);
    if (r && r.en !== undefined) return DPE.L(r);
    return fd.k === "fee_amount" ? "₹ " + DPE.num(r) : DPE.num(r);
  }

  /* on wide screens fill every row of 12 columns: a field that would leave a gap at the end of a row is widened to fill it */
  function packWidths(fields, data, noTail) {
    var out = {}, row = 0, prev = null;
    $.each(fields, function (_, fd) {
      if (!DPE_FORMS.visible(fd, data)) return;
      if (fd.sub) row = 0; // a heading line (full width) starts a new row; the row before it is not stretched
      if (fd.pairDoc) { out[fd.k] = 4; row = 0; prev = null; return; } // the question, then its upload beside it (8 columns)
      var w = fd.type === "grid" || fd.type === "repeat" ? (fd.half ? 6 : 12) : fd.type === "textarea" ? 6 : 3;
      if (row + w > 12 && prev) { out[prev.k] += 12 - row; row = 0; }
      out[fd.k] = w; prev = fd; row = (row + w) % 12;
    });
    if (row && prev && !noTail) out[prev.k] += 12 - row;
    return out;
  }
  var xlWidths = {};
  /* medium and school type chosen on the dashboard for a new school cannot be changed in the form */
  function isLocked(fd) { return !!(fd.lock && !DPE_FORMS.isExisting(type) && app.data[fd.k]); }
  function lockedHtml(fd) {
    var o = $.grep(fd.options || [], function (x) { return x.v === app.data[fd.k]; })[0];
    return '<input type="text" class="form-control bg-light fw-semibold" readonly data-locked="' + esc(fd.k) + '" value="' + esc(o ? DPE.L(o) : app.data[fd.k]) + '">' +
      "";
  }
  /* a corporation district is always an urban area: the area type is set and cannot be changed */
  function areaRule() {
    var $sel = $("#stepBody select[name='school_area']");
    if (!$sel.length) return;
    var corp = DPE.loc.isCorp(app.data.district);
    if (corp) { app.data.school_area = "urban"; $sel.val("urban"); }
    $sel.prop("disabled", corp);
    $sel.closest(".field").find(".corp-note").toggleClass("d-none", !corp);
  }
  function fieldHtml(fd, data) {
    // tables take the full row; addresses and other long text take half a row so nothing leaves a blank right side
    var wide = fd.type === "grid" || fd.type === "repeat";
    var show = DPE_FORMS.visible(fd, data);
    var reqStar = fd.req && fd.type !== "readonly" && fd.type !== "grid" ? ' <span class="text-danger">*</span>' : "";
    var num = "";
    // a heading line inside the group (for example "Lease details"); hidden with its field
    var head = fd.sub ? '<div class="col-12 field fsub-head' + (show ? "" : " d-none") + '"' + (fd.showIf ? ' data-show-k="' + fd.showIf.k + '" data-show-v="' + fd.showIf.v + '"' : "") + "><span>" + esc(DPE.L(fd.sub)) + "</span></div>" : "";
    return head + '<div class="field ' + (fd.pairDoc ? "pair-q " : "") + (wide ? (fd.half ? "col-12 col-lg-6" : "col-12") : fd.type === "textarea" ? "col-md-6" : "col-sm-6 col-lg-4") + (xlWidths[fd.k] ? " col-xl-" + xlWidths[fd.k] : "") + (show ? "" : " d-none") + '" data-k="' + fd.k + '"' +
      (fd.showIf ? ' data-show-k="' + fd.showIf.k + '" data-show-v="' + fd.showIf.v + '"' : "") + ">" +
      '<label class="form-label">' + num + esc(DPE.L(fd)) + reqStar + "</label>" +
      (isLocked(fd) ? lockedHtml(fd) : inputFor(fd, app.data[fd.k], data)) +
      (fd.corpUrban ? '<div class="form-text small corp-note d-none"><i class="bi bi-lock me-1"></i>' + esc(T("apply.corpUrban")) + "</div>" : "") + (fd.hint && fd.type !== "grid" ? '<div class="form-text small"><i class="bi bi-info-circle me-1"></i>' + esc(DPE.L(fd.hint)) + "</div>" : "") +
      '<div class="invalid-feedback"></div></div>';
  }

  /* ---------------- collect values from the current step ---------------- */
  function feeLocked(sec) { return sec && sec.id === "B" && !!app.payment; }
  function collect() {
    var s = steps[step];
    if (s.kind === "section" && !feeLocked(s.section)) {
      $.each(s.section.fields, function (_, fd) {
        var $f = $("#stepBody .field[data-k='" + fd.k + "']");
        if (fd.type === "readonly" || isLocked(fd)) return;
        if (fd.type === "yesno") { app.data[fd.k] = $f.find("input:checked").val() || ""; return; }
        if (fd.type === "grid") {
          var g = {};
          $f.find("input[data-grid]").each(function () {
            var r = $(this).data("row"), c = $(this).data("col");
            g[r] = g[r] || {}; g[r][c] = $(this).val();
          });
          app.data[fd.k] = g; return;
        }
        if (fd.type === "repeat") {
          var rows = [];
          $f.find("tr[data-repeat]").each(function () {
            var row = {}, any = false;
            $(this).find("[data-col]").each(function () { row[$(this).data("col")] = $(this).val(); if ($(this).val()) any = true; });
            if (any) rows.push(row);
          });
          app.data[fd.k] = rows; return;
        }
        app.data[fd.k] = $.trim($f.find("[name='" + fd.k + "']").val() || "");
      });
      DPE_FORMS.computeAll(type, app.data);
    } else if (s.kind === "preview") {
      app.data.final_confirm = $("#finalConfirm").is(":checked");
    } else if (s.kind === "decl") {
      app.data.decl_agree = $("#declAgree").is(":checked");
      app.data.decl_place = $.trim($("#declPlace").val() || "");
      app.data.decl_date = $("#declDate").val() || "";
      $.each(DPE_FORMS.SIGNATORIES, function (_, sg) { app.data["decl_" + sg.k] = $.trim($("#decl_" + sg.k).val() || ""); });
    }
  }

  /* live update of show/hide rules and computed values */
  function refreshLive() {
    var s = steps[step];
    if (s.kind !== "section") return;
    collect();
    refreshLoc();
    areaRule();
    $("#stepBody .field[data-show-k]").each(function () {
      $(this).toggleClass("d-none", app.data[$(this).data("show-k")] !== String($(this).data("show-v")));
    });
    $("#stepBody .fgroup").each(function () { $(this).toggleClass("d-none", !$(this).find(".field").not(".d-none").length); });
    $.each(s.section.fields, function (_, fd) {
      if (fd.type === "readonly") $("#stepBody [data-computed='" + fd.k + "']").val(computedText(fd, app.data));
      if (fd.type === "grid") {
        $.each(fd.cols, function (_, c) {
          if (c.type !== "computed") return;
          $.each(fd.rows, function (_, r) {
            var cv = c.compute((app.data[fd.k] || {})[r.k] || {});
            $("#stepBody [data-gc='" + fd.k + "|" + r.k + "|" + c.k + "']").text(cv === "" ? "" : DPE.num(cv));
          });
        });
      }
    });
  }

  /* ---------------- validation display ---------------- */
  function showErrors(errors) {
    $("#stepBody .is-invalid").removeClass("is-invalid");
    $("#stepBody .invalid-feedback").removeClass("d-block").text("");
    $.each(errors, function (_, e) {
      var $f = $("#stepBody .field[data-k='" + e.k + "']");
      if (e.row !== undefined) {
        var $cell = typeof e.row === "number"
          ? $f.find("tr[data-repeat]").eq(e.row).find("[data-col='" + e.col + "']")
          : $f.find("[data-row='" + e.row + "'][data-col='" + e.col + "']");
        $cell.addClass("is-invalid");
        $f.find(".invalid-feedback").addClass("d-block").text(T(e.err));
      } else {
        $f.find("input, select, textarea").not("[readonly]").addClass("is-invalid");
        $f.find(".invalid-feedback").addClass("d-block").text(T(e.err));
      }
    });
    var $first = $("#stepBody .is-invalid").first();
    if ($first.length) {
      $("html, body").animate({ scrollTop: $first.offset().top - 120 }, 300);
      $first.trigger("focus");
    }
  }

  function validateStep(i) {
    var s = steps[i];
    if (s.kind === "section") {
      var fe = DPE_FORMS.validateSection(s.section, app.data);
      // required documents of this tab (they are uploaded inside their field group)
      $.each(DPE_FORMS.documentsFor(type, s.section.id), function (_, d) { if (d.req && !(app.docs && app.docs[d.k])) fe.push({ doc: d.k, err: "doc.missing" }); });
      return fe;
    }
    if (s.kind === "decl") {
      var errs = [];
      if (!app.data.decl_agree) errs.push({ decl: "agree", err: "err.terms" });
      if (!app.data.decl_place) errs.push({ decl: "place", err: "err.required" });
      if (!app.data.decl_date) errs.push({ decl: "date", err: "err.required" });
      else if (app.data.decl_date < DPE_FORMS.today() && !(app.status && app.status !== "draft")) errs.push({ decl: "date", err: "err.backDate" });
      $.each(DPE_FORMS.SIGNATORIES, function (_, sg) { if (!app.data["decl_" + sg.k]) errs.push({ decl: sg.k, err: "err.required" }); });
      $.each(DPE_FORMS.documentsFor(type, "decl"), function (_, d) { if (d.req && !(app.docs && app.docs[d.k])) errs.push({ doc: d.k, err: "doc.missing" }); });
      return errs;
    }
    return [];
  }

  /* ---------------- step rendering ---------------- */
  function stepLabel(s) { return s.kind === "section" ? DPE.L(s.section) : T(s.kind === "preview" ? "prev.title" : "decl.title"); }

  /* one document row in the panel beside a section's fields */
  function docItemHtml(d) {
    var up = app.docs && app.docs[d.k];
    return '<li class="doc-item' + (up ? " has-file" : "") + '" data-doc="' + d.k + '">' +
      '<div class="doc-name">' + esc(DPE.L(d)) + (d.req ? ' <span class="text-danger">*</span>' : "") + "</div>" +
      '<div class="doc-status small">' + (up ? '<i class="bi bi-file-earmark-check-fill text-success me-1"></i><span class="text-break">' + esc(up.name) + "</span> <span class='text-muted'>(" + Math.ceil(up.size / 1024) + " KB)</span>" : '<span class="text-muted"><i class="bi bi-file-earmark me-1"></i>' + esc(T("doc.none")) + "</span>") + "</div>" +
      '<div class="invalid-feedback"></div>' +
      '<div class="doc-actions">' +
      (up ? '<button type="button" class="btn btn-sm btn-outline-secondary doc-view"><i class="bi bi-eye me-1"></i>' + esc(T("doc.view")) + "</button>" +
        (up.auto ? "" : '<button type="button" class="btn btn-sm btn-outline-danger doc-remove"><i class="bi bi-trash me-1"></i>' + esc(T("doc.remove")) + "</button>") : "") +
      (up && up.auto ? '<span class="small text-success align-self-center"><i class="bi bi-magic me-1"></i>' + esc(T("doc.auto")) + "</span>" :
      '<label class="btn btn-sm ' + (up ? "btn-outline-primary" : "btn-primary") + ' mb-0"><i class="bi bi-upload me-1"></i>' + esc(T(up ? "doc.replace" : "doc.upload")) +
      '<input type="file" class="d-none doc-input" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"></label>') + "</div></li>";
  }
  /* a group's documents, under its fields (upload, view, replace) */
  function groupDocs(list, gr, inner) {
    var sample = gr && gr.sample ? '<a class="btn btn-sm btn-outline-primary ms-auto" href="' + esc(gr.sample) + '" download><i class="bi bi-download me-1"></i>' + esc(T("apply.sample")) + "</a>" : "";
    return '<div class="fgroup-docs' + (inner ? " inner" : "") + '"><div class="fgroup-docs-title d-flex flex-wrap align-items-center gap-2"><span><i class="bi bi-paperclip me-1"></i>' + esc(T("apply.groupDocs")) + "</span>" + sample + '</div><ul class="list-unstyled doc-list doc-grid mb-0">' + $.map(list, docItemHtml).join("") + "</ul></div>";
  }
  /* read-only list of a group's documents for the preview */
  function previewDocList(list) {
    return '<ul class="list-unstyled small mb-0 preview-docs">' + $.map(list, function (d) {
      var up = app.docs && app.docs[d.k];
      return '<li class="d-flex gap-2 justify-content-between"><span><i class="bi bi-paperclip me-1 text-muted"></i>' + esc(DPE.L(d)) + (d.req ? ' <span class="text-danger">*</span>' : "") + "</span>" +
        (up ? '<button type="button" class="btn btn-link btn-sm p-0 flex-shrink-0 prev-doc" data-k="' + d.k + '"><i class="bi bi-file-earmark-check text-success me-1"></i>' + esc(T("doc.view")) + "</button>" : '<span class="text-muted flex-shrink-0">—</span>') + "</li>";
    }).join("") + "</ul>";
  }
  function renderHeader() {
    $("#formType").text(T("type." + type));
    $("#appNoWrap").toggleClass("d-none", !app.appNo);
    $("#appNo").text(app.appNo || "");
    reached = Math.max(reached, step);
    // a step is filled (green) once it has been opened and passes its checks; the preview is never "filled" before submit
    var states = $.map(steps, function (s, i) {
      if (i === step) return "active";
      return i <= reached && s.kind !== "preview" && validateStep(i).length === 0 ? "done" : i <= reached ? "visited" : "todo";
    });
    var pills = $.map(steps, function (s, i) {
      var label = stepLabel(s);
      var done = states[i] === "done";
      var cls = " " + states[i] + (states[i] === "done" && states[i + 1] === "done" ? " line-done" : "") + (states[i + 1] === "active" ? " line-active" : "");
      return '<li class="stepper-item' + cls + '"><button type="button" class="step-pill" data-step="' + i + '" title="' + esc(label) + '"' + (i === step ? ' aria-current="step"' : "") + ">" +
        '<span class="stepper-dot">' + (done ? '<i class="bi bi-check-lg"></i>' : DPE_FORMS.numLabel(i + 1)) + "</span>" +
        '<span class="stepper-label">' + esc(label) + "</span></button></li>";
    }).join("");
    // the fee is paid on the next page, shown as the last step
    pills += '<li class="stepper-item todo pay-step"><span class="step-pill" title="' + esc(T("st.payment")) + '"><span class="stepper-dot"><i class="bi bi-credit-card"></i></span>' +
      '<span class="stepper-label">' + esc(T("st.payment")) + "</span></span></li>";
    $("#stepPills").html(pills);
    $("#stepCount").text(T("apply.step", { n: step + 1, total: steps.length + 1 }));
    var cur = steps[step];
    $("#stepCurrent").text(stepLabel(cur));
  }

  function renderStep() {
    var s = steps[step], h = "";
    if (s.kind === "section") {
      var locked = feeLocked(s.section);
      h += '<h2 class="h5 fw-bold text-primary mb-1">' + esc(DPE.L(s.section)) + "</h2>";
      if (s.section.note) h += '<p class="text-muted small mb-3">' + esc(DPE.L(s.section.note)) + "</p>";
      // fields are shown in numbered group cards; inside a card a row is packed to 12 columns but the last row is not stretched
      xlWidths = {};
      h += '<fieldset' + (locked ? " disabled" : "") + '>' + $.map(DPE_FORMS.groupsOf(s.section, type), function (gr) {
        $.extend(xlWidths, packWidths(gr.fields, app.data, true));
        var any = gr.docs.length || $.grep(gr.fields, function (fd) { return DPE_FORMS.visible(fd, app.data); }).length;
        // fields, then each part's documents right after that part (photos: the upload beside its question)
        var items = DPE_FORMS.groupItems(gr), body = "", tail = "";
        $.each(items, function (_, it) {
          if (it.field) { body += fieldHtml(it.field, app.data); return; }
          var show = !it.showIf || app.data[it.showIf.k] === it.showIf.v;
          var attrs = it.showIf ? ' data-show-k="' + it.showIf.k + '" data-show-v="' + it.showIf.v + '"' : "";
          if (it.pair) body += '<div class="field col-sm-6 col-lg-8 pair-doc' + (show ? "" : " d-none") + '"' + attrs + '><ul class="list-unstyled doc-list mb-0">' + $.map(it.docs, docItemHtml).join("") + "</ul></div>";
          else if (!gr.fields.length || it === items[items.length - 1] && !it.showIf) tail += groupDocs(it.docs, gr);
          else body += '<div class="field col-12' + (show ? "" : " d-none") + '"' + attrs + ">" + groupDocs(it.docs, gr, true) + "</div>";
        });
        return '<section class="fgroup' + (any ? "" : " d-none") + '">' + DPE_FORMS.groupHead(gr) +
          (body ? '<div class="row g-3">' + body + "</div>" : "") + tail + "</section>";
      }).join("") + "</fieldset>";
    } else if (s.kind === "preview") {
      var fee0 = DPE_FORMS.fee(type, app.data);
      h += '<h2 class="h5 fw-bold text-primary mb-1"><i class="bi bi-eye me-1"></i>' + esc(T("prev.heading")) + "</h2>" +
        '<p class="text-muted small mb-3">' + esc(T("prev.intro")) + "</p>" +
        DPE_FORMS.renderReadonly(app, {
          docs: previewDocList,
          head: function (sec, si) { return '<button type="button" class="btn btn-sm btn-outline-primary prev-edit" data-step="' + si + '"><i class="bi bi-pencil me-1"></i>' + esc(T("prev.edit")) + "</button>"; }
        }) +
        DPE_FORMS.declReadonly($.extend({}, app, { data: $.extend({}, app.data, { decl_agree: app.data.decl_agree || false, decl_place: app.data.decl_place || " " }) }), previewDocList)
          .replace('<div class="card-header fw-bold">' + esc(T("decl.title")) + "</div>", '<div class="card-header fw-semibold d-flex justify-content-between align-items-center"><span>' + esc(T("prev.declaration")) + "</span>" +
            '<button type="button" class="btn btn-sm btn-outline-primary prev-edit" data-step="' + (steps.length - 2) + '"><i class="bi bi-pencil me-1"></i>' + esc(T("prev.edit")) + "</button></div>")
          .replace('<div class="card view-section mb-4">', '<div class="card view-section mb-2">') +
        // the fee is worked out at the end, from what the form says
        '<div class="card border-primary mt-3 fee-final"><div class="card-body d-flex flex-wrap justify-content-between align-items-center gap-2"><div><div class="fw-bold">' + esc(T("decl.feeTitle")) + "</div>" +
        '<div class="small text-muted">' + esc(DPE_FORMS.isExisting(type) ? T("prev.feeClasses", { n: DPE.num(fee0 / DPE_FORMS.FEE_PER_CLASS), rate: DPE.num(DPE_FORMS.FEE_PER_CLASS) }) : T("prev.feeNew")) + "</div></div>" +
        '<div class="fs-4 fw-bold text-primary">₹ ' + esc(DPE.num(fee0)) + "</div></div></div>";
    } else {
      h += '<h2 class="h5 fw-bold text-primary mb-3">' + esc(T("decl.title")) + "</h2>" +
        '<section class="fgroup mt-0"><div class="row g-3"><div class="col-sm-6 col-lg-4 field" data-k="decl_place"><label class="form-label">' + esc(T("decl.place")) + ' <span class="text-danger">*</span></label>' +
        '<input type="text" id="declPlace" class="form-control" value="' + esc(app.data.decl_place || (app.data.village ? DPE.loc.vName(app.data.district, app.data.taluka, app.data.village) : DPE.loc.tName(app.data.district, app.data.taluka)) || "") + '"><div class="invalid-feedback"></div></div>' +
        '<div class="col-sm-6 col-lg-4 field" data-k="decl_date"><label class="form-label">' + esc(T("decl.date")) + ' <span class="text-danger">*</span></label>' +
        '<input type="date" id="declDate" class="form-control" min="' + DPE_FORMS.today() + '" value="' + esc(app.data.decl_date && app.data.decl_date >= DPE_FORMS.today() ? app.data.decl_date : DPE_FORMS.today()) + '"><div class="invalid-feedback"></div></div></div></section>' +
        '<section class="fgroup"><h3 class="fgroup-title mb-3">' + esc(T("decl.sign")) + "</h3>" +
        '<div class="row g-3">' + $.map(DPE_FORMS.SIGNATORIES, function (sg) {
          return '<div class="col-md-6 col-xl-3"><div class="sign-box h-100"><div class="field mb-2" data-k="decl_' + sg.k + '"><label class="form-label" for="decl_' + sg.k + '">' + esc(DPE.L(sg)) + ' <span class="text-danger">*</span></label>' +
            '<input type="text" id="decl_' + sg.k + '" class="form-control" value="' + esc(app.data["decl_" + sg.k] || app.data[sg.name] || "") + '"><div class="invalid-feedback"></div></div>' +
            '<ul class="list-unstyled doc-list mb-0">' + docItemHtml({ k: "sign_" + sg.k, en: sg.sign.en, gu: sg.sign.gu }) + "</ul></div></div>";
        }).join("") +
        // the seal of the school trust, beside the signatures
        $.map(DPE_FORMS.documentsFor(type, "decl"), function (dc) {
          return '<div class="col-md-6 col-xl-3"><div class="sign-box h-100"><div class="form-label">' + esc(T("decl.seal")) + "</div>" +
            '<ul class="list-unstyled doc-list mb-0">' + docItemHtml(dc) + "</ul></div></div>";
        }).join("") + "</div></section>" +
        '<section class="fgroup"><p class="decl-text">' + esc(T("decl.text")) + "</p>" +
        '<div class="field mb-0" data-k="decl_agree"><div class="form-check"><input class="form-check-input" type="checkbox" id="declAgree"' + (app.data.decl_agree ? " checked" : "") + '>' +
        '<label class="form-check-label fw-semibold" for="declAgree">' + esc(T("decl.agree")) + '</label><div class="invalid-feedback"></div></div></div></section>';
    }
    if (s.kind === "preview") {
      h += '<div class="card border-success mt-3 field" data-k="final_confirm"><div class="card-body"><div class="form-check">' +
        '<input class="form-check-input" type="checkbox" id="finalConfirm"' + (app.data.final_confirm ? " checked" : "") + '>' +
        '<label class="form-check-label fw-semibold" for="finalConfirm">' + esc(T("prev.confirm")) + '</label><div class="invalid-feedback"></div></div>' +
        '<div class="small text-muted mt-2"><i class="bi bi-credit-card me-1"></i>' + esc(T("prev.payNext", { fee: DPE.num(DPE_FORMS.fee(type, app.data)) })) + "</div></div></div>";
    }
    $("#stepBody").html(h);
    areaRule();
    $("#prevBtn").prop("disabled", step === 0);
    var last = step === steps.length - 1;
    $("#nextBtn").toggleClass("d-none", last);
    $("#submitBtn").toggleClass("d-none", !last).find("span").attr("data-i18n", "btn.submitPay").text(T("btn.submitPay") + " (₹ " + DPE.num(DPE_FORMS.fee(type, app.data)) + ")");
    $("#fillDemoBtn").toggleClass("d-none", last);
    $("#saveBtn").toggleClass("d-none", last); // no Save draft on the preview
    var nk = steps[step].kind === "decl" ? "btn.preview" : "btn.saveNext";
    $("#nextBtn span").attr("data-i18n", nk).text(T(nk));
    renderHeader();
  }

  function go(i) {
    collect();
    step = Math.max(0, Math.min(steps.length - 1, i));
    renderStep();
    $("#formAlert").empty();
    $("html, body").animate({ scrollTop: $("#wizardTop").offset().top - 80 }, 200);
  }

  /* ---------------- saving ---------------- */
  function newAppNo(db) {
    var no;
    var code = (app.data.district || "GUJ").replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase();
    do { no = code + "/26/2/" + String(Math.floor(100000 + Math.random() * 900000)); }
    while ($.grep(db.applications, function (a) { return a.appNo === no; }).length);
    return no;
  }

  function save(silent) {
    collect();
    app.updatedAt = DPE.now();
    app.fee = DPE_FORMS.fee(type, app.data);
    app.reached = Math.max(app.reached || 0, reached, step);
    return DPE.store.update(function (db) {
      // the number follows the district picked in the form until the fee is paid (the receipt carries it)
      var code = (app.data.district || "GUJ").replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase();
      if (app.appNo && !app.payment && app.appNo.split("/")[0] !== code) app.appNo = code + app.appNo.slice(app.appNo.indexOf("/"));
      if (!app.appNo) {
        app.appNo = newAppNo(db);
        app.createdAt = DPE.now();
        app.history = [{ at: app.createdAt, event: "created", by: sess.name }];
      }
      var idx = -1;
      $.each(db.applications, function (i, a) { if (a.id === app.id) idx = i; });
      if (idx >= 0) {
        if (db.applications[idx].status !== "draft") throw new Error(T("apply.notEditable"));
        db.applications[idx] = app;
      } else db.applications.push(app);
    }).done(function () {
      renderHeader();
      if (!silent) DPE.notify("success", DPE.esc(T("apply.saved")), T("apply.savedTitle"), 1800);
      if (!DPE.qs("id")) history.replaceState(null, "", "apply.html?id=" + encodeURIComponent(app.id));
    }).fail(function (msg) {
      DPE.notify("danger", DPE.esc(T("err.storage", { msg: msg && msg.message ? msg.message : msg })));
    });
  }

  /* ---------------- init ---------------- */
  DPE.ready({ role: "applicant" }, function (s) {
    sess = s;
    var id = DPE.qs("id");
    if (id) {
      app = DPE.store.getApp(id);
      if (!app || app.userId !== s.id) { $("#wizard").html('<div class="alert alert-danger">' + DPE.esc(T("view.notFound")) + "</div>"); return; }
      if (app.status !== "draft") { window.location.replace(app.status === "payment_pending" ? "payment.html?id=" + encodeURIComponent(id) : "application.html?id=" + encodeURIComponent(id)); return; }
      type = app.type;
    } else {
      type = DPE.qs("type");
      if (["new_1_5", "new_6_8", "add_std", "seq_std"].indexOf(type) < 0) { window.location.replace("dashboard.html"); return; }
      var me = DPE.store.findUser(s.email) || {};
      app = { id: DPE.uid(), appNo: "", type: type, userId: s.id, status: "draft", data: {}, docs: {}, history: [] };
      // Pre-fill from the registration details
      app.data.trust_name = me.trustName || "";
      app.data.corr_email = me.email || "";
      app.data.corr_mobile = me.mobile || "";
      app.data.district = DPE.loc.district(me.district) ? me.district : "";
      app.data.start_year = DPE_FORMS.isExisting(type) ? "" : DPE_FORMS.ACADEMIC_YEAR;
      app.data.apply_year = DPE_FORMS.ACADEMIC_YEAR; // the academic year this application is for (used in the orders)
      // chosen on the dashboard when starting a new application
      if (DPE.qs("medium")) app.data.medium = DPE.qs("medium");
      if (DPE.qs("category")) app.data.category = DPE.qs("category");
    }
    app.docs = app.docs || {};
    steps = $.map(DPE_FORMS.sections(type), function (sec) { return { kind: "section", section: sec }; })
      .concat([{ kind: "decl" }, { kind: "preview" }]);
    reached = app.reached || 0; // furthest step opened so far (saved with the draft)
    var qStep = parseInt(DPE.qs("step"), 10);
    $.each(steps, function (i, x) { if ((x.kind === "section" && x.section.id === DPE.qs("step")) || x.kind === DPE.qs("step")) qStep = i; });
    if (qStep >= 0 && qStep < steps.length) step = qStep;
    renderStep();

    $(document).on("dpe:lang", function () { collect(); renderStep(); });

    $("#stepBody").on("input change", "input, select, textarea", function () {
      $(this).removeClass("is-invalid");
      if (!$(this).hasClass("doc-input")) refreshLive();
    });
    $("#stepBody").on("change", "#finalConfirm", function () {
      app.data.final_confirm = this.checked;
      $(this).removeClass("is-invalid").closest(".field").find(".invalid-feedback").removeClass("d-block").text("");
    });
    $("#stepBody").on("click", ".add-row", function () {
      var k = $(this).data("k"), fd = null;
      $.each(steps[step].section.fields, function (_, x) { if (x.k === k) fd = x; });
      $(this).closest(".field").find("tbody").append(repeatRow(fd, {}));
    });
    $("#stepBody").on("click", ".remove-row", function () {
      var $tb = $(this).closest("tbody");
      if ($tb.find("tr").length > 1) $(this).closest("tr").remove();
      else $(this).closest("tr").find("input, select").val("");
    });

    // Documents
    $("#stepBody").on("change", ".doc-input", function () {
      var file = this.files && this.files[0], $item = $(this).closest(".doc-item"), key = $item.data("doc");
      if (!file) return;
      if (!/\.(pdf|jpe?g|png)$/i.test(file.name)) { this.value = ""; DPE.notify("warning", esc(T("doc.badType"))); return; }
      if (file.size > MAX_FILE) { this.value = ""; DPE.notify("warning", esc(T("doc.tooBig"))); return; }
      var reader = new FileReader();
      reader.onload = function () {
        app.docs[key] = { name: file.name, type: file.type, size: file.size, data: reader.result, uploadedAt: DPE.now() };
        collect(); renderStep();
      };
      reader.readAsDataURL(file);
    });
    $("#stepBody").on("click", ".doc-view", function () { DPE.openDataUrl(app.docs[$(this).closest(".doc-item").data("doc")].data); });
    $("#stepBody").on("click", ".doc-remove", function () { delete app.docs[$(this).closest(".doc-item").data("doc")]; collect(); renderStep(); });
    $("#stepBody").on("click", ".prev-doc, .sig-view", function () { DPE.openDataUrl(app.docs[$(this).data("k")].data); });
    $("#stepBody").on("click", ".prev-edit", function () { go(Number($(this).data("step"))); });

    $("#stepPills").on("click", ".step-pill", function () { go(Number($(this).data("step"))); });
    $("#prevBtn").on("click", function () { go(step - 1); });
    $("#saveBtn").on("click", function () { save(false); });

    $("#nextBtn").on("click", function () {
      collect();
      var errs = validateStep(step);
      if (errs.length) { showDocOrFieldErrors(errs); DPE.notify("warning", DPE.esc(T("apply.fixErrors")), T("apply.fixTitle")); return; }
      save(true).done(function () { go(step + 1); });
    });

    $("#fillDemoBtn").on("click", function () {
      var demo = DPE_FORMS.demoData(type, app.data.district);
      app.data = $.extend(demo, {
        trust_name: app.data.trust_name || demo.trust_name,
        medium: app.data.medium || demo.medium,
        category: app.data.category || demo.category,
        apply_year: app.data.apply_year || DPE_FORMS.ACADEMIC_YEAR
      });
      renderStep();
    });

    $("#submitBtn").on("click", function () {
      collect();
      for (var i = 0; i < steps.length - 1; i++) {
        var errs = validateStep(i);
        if (errs.length) {
          go(i);
          showDocOrFieldErrors(errs);
          DPE.notify("warning", DPE.esc(T("apply.fixErrors")), T("apply.fixTitle"));
          return;
        }
      }
      if (!app.data.final_confirm) {
        $("#stepBody .field[data-k='final_confirm'] input").addClass("is-invalid");
        $("#stepBody .field[data-k='final_confirm'] .invalid-feedback").addClass("d-block").text(T("err.terms"));
        DPE.notify("warning", esc(T("prev.confirmFirst")), T("apply.fixTitle"));
        return;
      }
      var $b = $(this);
      DPE.confirm({
        title: T("confirm.submitTitle"), html: DPE.esc(T("confirm.submitPay", { fee: DPE.num(DPE_FORMS.fee(type, app.data)) })),
        ok: T("btn.submitPay"), okClass: "btn-success"
      }).done(function () {
        $b.prop("disabled", true);
        save(true).done(function () {
          // the form is locked while the fee is paid; the payment page submits the application
          DPE.store.update(function (db) {
            var a = $.grep(db.applications, function (x) { return x.id === app.id; })[0];
            a.status = "payment_pending";
            a.updatedAt = DPE.now();
          }).done(function () { window.location.href = "payment.html?id=" + encodeURIComponent(app.id); })
            .fail(function (m) { $b.prop("disabled", false); DPE.notify("danger", DPE.esc(T("err.storage", { msg: m }))); });
        }).fail(function () { $b.prop("disabled", false); });
      });
    });
  });

  function showDocOrFieldErrors(errs) {
    if ($.grep(errs, function (e) { return e.decl; }).length) {
      $.each(errs, function (_, e) {
        if (e.doc) { $("#stepBody .doc-item[data-doc='" + e.doc + "'] .invalid-feedback").addClass("d-block").text(T("err.required")); return; }
        var $f = $("#stepBody .field[data-k='decl_" + e.decl + "']");
        $f.find("input").addClass("is-invalid");
        $f.find(".invalid-feedback").addClass("d-block").text(T(e.err));
      });
      return;
    }
    var fieldErrs = $.grep(errs, function (e) { return !e.doc; });
    showErrors(fieldErrs);
    $.each(errs, function (_, e) {
      if (e.doc) $("#stepBody .doc-item[data-doc='" + e.doc + "'] .invalid-feedback").addClass("d-block").text(T("err.required"));
    });
    if (!fieldErrs.length && $("#stepBody .doc-item .invalid-feedback.d-block").length) {
      $("html, body").animate({ scrollTop: $("#stepBody .doc-item .invalid-feedback.d-block").first().offset().top - 150 }, 300);
    }
  }
})(jQuery);
