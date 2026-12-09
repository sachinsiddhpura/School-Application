/*
 * Application details page (/application?id=...): read-only view of a submitted application for
 * the applicant, plus the officer's document review + district decision + transfer, and the head
 * office's appeal decision. Ported from the POC's js/view.js, simplified from its tab-wise stepper
 * into one scrollable page (status, orders, the role's action panel, the full form read-only, then
 * payment/history/transfers) - same information, less navigation state to keep in sync with the API.
 */
(function ($) {
  "use strict";
  var T = DPE.t, E = DPE.esc;

  DPE.ready(function (s) {
    if (!s) { window.location.href = "/?tab=login&next=" + encodeURIComponent(window.location.pathname + window.location.search); return; }
    var id = DPE.qs("id");
    if (!id) { window.location.href = DPE.homeFor(s.role); return; }
    var role = s.role, app = null;

    function today() { return DPE_FORMS.today(); }
    function fail(err) { DPE.notify("danger", E(err && err.message ? err.message : T("err.storage", { msg: "" }))); }
    function reload() { load(); }

    /* ---------------- load + model ---------------- */
    function parseDecision(d) {
      var details = {};
      try { details = JSON.parse(d.detailsJson || "{}"); } catch (e) { /* ignore */ }
      return $.extend({ id: d.id, kind: d.kind, outcome: d.outcome, by: d.decidedByName, office: d.office,
        orderNo: d.orderNo, outwardDate: d.outwardDate, decidedAt: d.decidedAt }, details);
    }
    function toModel(a) {
      var docs = {};
      $.each(a.documents, function (_, d) {
        docs[d.docKey] = { id: d.id, name: d.fileName, type: d.contentType, size: d.sizeBytes, uploadedAt: d.uploadedAt,
          reviewStatus: d.reviewStatus, rejectReason: d.rejectReason, rejectRemarks: d.rejectRemarks };
      });
      var decision = null;
      $.each(a.decisions, function (_, d) { if (d.kind === "District") decision = parseDecision(d); });
      var appeal = a.appeal ? $.extend({}, a.appeal, { decision: a.appeal.decision ? parseDecision(a.appeal.decision) : null }) : null;
      return {
        id: a.id, appNo: a.appNo, type: a.type, status: a.status, fee: a.feeAmount,
        districtId: a.districtId, talukaId: a.talukaId, villageId: a.villageId,
        routeDistrictId: a.routeDistrictId, routeOffice: a.routeOffice,
        createdAt: a.createdAt, submittedAt: a.submittedAt,
        data: $.extend({
          school_name: a.schoolName, medium: a.medium, category: a.schoolType,
          district: a.districtId, taluka: a.talukaId || "", village: a.villageId || "", school_area: a.areaType
        }, JSON.parse(a.formDataJson || "{}")),
        docs: docs, decision: decision, appeal: appeal,
        payment: a.payments.length ? a.payments[a.payments.length - 1] : null,
        transfers: a.transfers, history: a.history
      };
    }
    function load() {
      DPE.api.get("/api/applications/" + id).then(function (a) {
        app = toModel(a);
        render();
      }).catch(function (err) {
        $("#viewArea").html('<div class="alert alert-danger">' + E(err && err.message ? err.message : T("view.notFound")) + "</div>");
      });
    }

    /* ---------------- status stepper ---------------- */
    function statusStages() {
      var st = app.status, dec = app.decision, ap = app.appeal;
      var list = [
        { label: T("st.filled"), state: "done" },
        { label: T("st.paid"), state: app.payment ? "done" : "active" },
        { label: T("st.process"), state: dec ? "done" : st === "Submitted" ? "active" : "" },
        dec ? { label: T(dec.outcome === "Approved" ? "st.approved" : "st.rejected"), state: dec.outcome === "Approved" ? "done" : "rejected" }
          : { label: T("st.decision"), state: "" }
      ];
      if (dec && dec.outcome === "Rejected") {
        list.push({ label: T("st.appealFiled"), state: ap ? "done" : "" });
        list.push({ label: T("st.appealHearing"), state: ap && ap.decision ? "done" : st === "AppealSubmitted" ? "active" : "" });
        list.push(ap && ap.decision
          ? { label: T(ap.decision.outcome === "Approved" ? "st.appealApproved" : "st.appealRejected"), state: ap.decision.outcome === "Approved" ? "done" : "rejected" }
          : { label: T("st.appealDecision"), state: "" });
      }
      return '<ol class="stepper status-stepper mt-3">' + $.map(list, function (x, i) {
        var icon = x.state === "rejected" ? "bi-x-lg" : x.state === "done" ? "bi-check-lg" : "bi-circle";
        return '<li class="stepper-item ' + x.state + '"><div class="step-pill"><span class="stepper-dot"><i class="bi ' + icon + '"></i></span>' +
          '<span class="stepper-label">' + E(x.label) + "</span></div></li>";
      }).join("") + "</ol>";
    }

    /* ---------------- summary + orders ---------------- */
    function summaryCard() {
      return '<div class="card page-card mb-4"><div class="card-body p-3 p-md-4">' +
        '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2"><div>' +
        '<div class="small text-muted">' + E(T("type." + { New1To5: "new_1_5", New6To8: "new_6_8", AddStd: "add_std", SeqStd: "seq_std" }[app.type])) +
        " · " + E(T("col.appNo")) + ": <strong>" + E(app.appNo || "—") + "</strong></div>" +
        '<div class="h5 fw-semibold mb-0 mt-1">' + E(app.data.school_name || "") + "</div></div>" + DPE.statusBadge(app.status) + "</div>" +
        '<div class="status-track">' + statusStages() + "</div>" +
        (app.status === "PaymentPending" ? '<div class="mt-3"><a class="btn btn-sm btn-warning" href="/payment?id=' + encodeURIComponent(app.id) + '">' + E(T("btn.pay") || "Pay now") + "</a></div>" : "") +
        "</div></div>";
    }
    function decisionRow(k, v) { return v ? '<tr><th class="view-label">' + E(T(k)) + "</th><td>" + E(v) + "</td></tr>" : ""; }
    function decisionCard(title, dec) {
      var ok = dec.outcome === "Approved";
      var rej = $.map(dec.docRejections || [], function (r) {
        return "<li>" + E(docLabel(r.k)) + " – <strong>" + E(DPE.L(DPE_FORMS.DOC_REJECT_REASONS[r.reason] || {})) + "</strong>" + (r.remarks ? ": " + E(r.remarks) : "") + "</li>";
      }).join("");
      return '<div class="card view-section mb-4"><div class="card-header fw-bold">' + E(title) + '</div><div class="card-body">' +
        '<div class="alert ' + (ok ? "alert-success" : "alert-danger") + ' d-flex align-items-center gap-2 mb-3"><i class="bi ' + (ok ? "bi-patch-check-fill" : "bi-x-circle-fill") + ' fs-4"></i><div>' +
        '<div class="fw-bold">' + E(T(ok ? "dec.opinionApprove" : "dec.opinionReject")) + "</div>" +
        '<div class="small">' + E(DPE.fmtDate(dec.decidedAt, true)) + " · " + E(dec.by || "") + "</div></div></div>" +
        '<table class="table table-sm mb-0 view-table"><tbody>' +
        decisionRow("dec.outward", dec.orderNo) + decisionRow("dec.outDate", dec.outwardDate ? DPE.fmtDate(dec.outwardDate) : "") +
        decisionRow("dec.inspName", dec.inspectorName) + decisionRow("dec.inspDesig", dec.inspectorDesig) + decisionRow("dec.inspDate", dec.inspectionDate ? DPE.fmtDate(dec.inspectionDate) : "") +
        decisionRow("dec.opinion", dec.opinion) + decisionRow("dec.other", dec.otherReason) +
        decisionRow("ho.hearingDate", dec.hearingDate ? DPE.fmtDate(dec.hearingDate) : "") + decisionRow("ho.trustRep", dec.trustRep) + decisionRow("ho.distRep", dec.distRep) +
        decisionRow("ho.trustSub", dec.trustSubmission) + decisionRow("ho.distSub", dec.distSubmission) + decisionRow("ho.findings", dec.findings) +
        "</tbody></table>" +
        (rej ? '<div class="alert alert-light border small mt-2"><div class="fw-semibold mb-1">' + E(T("view.rejectedDocs") || "Rejected documents") + '</div><ul class="mb-0 ps-3">' + rej + "</ul></div>" : "") +
        "</div></div>";
    }
    function ordersCard() {
      var h = "";
      if (app.decision) h += decisionCard(T("view.decision"), app.decision);
      if (app.appeal && app.appeal.decision) h += decisionCard(T("ho.panel"), app.appeal.decision);
      return h;
    }

    /* ---------------- document review ---------------- */
    function docLabel(k) { var d = $.grep(DPE_FORMS.documents(app.type), function (x) { return x.k === k; })[0]; return d ? DPE.L(d) : k; }
    function reviewBadge(up) {
      if (!up || up.reviewStatus === "Pending") return '<span class="badge text-bg-light border text-muted">' + E(T("rev.pending")) + "</span>";
      return up.reviewStatus === "Approved"
        ? '<span class="badge text-bg-success"><i class="bi bi-check-lg me-1"></i>' + E(T("rev.approved")) + "</span>"
        : '<span class="badge text-bg-danger"><i class="bi bi-x-lg me-1"></i>' + E(T("rev.rejected")) + "</span>";
    }
    function reviewDocsRenderer(list) {
      list = $.grep(list || [], function (d) { return d.s !== "pay"; });
      if (!list.length) return "";
      var canReview = role === "Officer" && app.status === "Submitted";
      return '<div class="review-docs"><div class="fgroup-docs-title"><i class="bi bi-paperclip me-1"></i>' + E(T("view.docs") || T("view.documents")) + '</div><div class="rev-grid">' +
        $.map(list, function (d) {
          var up = app.docs[d.k];
          var h = '<div class="rev-item' + (up && up.reviewStatus !== "Pending" ? " rev-" + up.reviewStatus.toLowerCase() : "") + '" data-doc="' + d.k + '">' +
            '<div class="small fw-semibold">' + E(DPE.L(d)) + "</div>";
          if (!up) {
            h += '<div class="small text-muted mt-1"><i class="bi bi-file-earmark me-1"></i>' + E(T("doc.none")) + "</div>";
            return h + "</div>";
          }
          h += '<div class="d-flex flex-wrap align-items-center gap-2 mt-1">' +
            '<button type="button" class="btn btn-link btn-sm p-0 doc-open" data-k="' + E(d.k) + '"><i class="bi bi-file-earmark-text me-1"></i>' + E(T("doc.view")) + "</button>" + reviewBadge(up) + "</div>";
          if (up.reviewStatus === "Rejected") {
            h += '<div class="rev-note"><strong>' + E(DPE.L(DPE_FORMS.DOC_REJECT_REASONS[Number(up.rejectReason)] || {})) + "</strong>" + (up.rejectRemarks ? ": " + E(up.rejectRemarks) : "") + "</div>";
          }
          if (canReview) {
            h += '<div class="rev-actions d-flex gap-2 mt-2">' +
              '<button type="button" class="btn btn-sm ' + (up.reviewStatus === "Approved" ? "btn-success" : "btn-outline-success") + ' doc-approve"><i class="bi bi-check-lg me-1"></i>' + E(T("rev.approve")) + "</button>" +
              '<button type="button" class="btn btn-sm ' + (up.reviewStatus === "Rejected" ? "btn-danger" : "btn-outline-danger") + ' doc-reject"><i class="bi bi-x-lg me-1"></i>' + E(T("rev.reject")) + "</button></div>";
          }
          return h + "</div>";
        }).join("") + "</div></div>";
    }

    /* ---------------- officer: district decision + transfer ---------------- */
    function mustReject() {
      var rejected = false;
      $.each(app.docs, function (_, up) { if (up.reviewStatus === "Rejected") rejected = true; });
      return rejected || !!$.trim($("#dOther").val() || "");
    }
    function rejectedDocs() {
      return $.map(app.docs, function (up, k) { return up.reviewStatus === "Rejected" ? { k: k, reason: Number(up.rejectReason), remarks: up.rejectRemarks } : null; });
    }
    function transferNote() {
      var t = (app.transfers || []).slice(-1)[0];
      if (!t) return "";
      return '<div class="alert alert-warning small py-2 mb-3"><i class="bi bi-arrow-left-right me-1"></i>' +
        E(T("tr.from", { office: t.fromOffice, district: DPE.loc.dName(t.fromDistrictId), date: DPE.fmtDate(t.transferredAt, true) })) +
        (t.reason ? ": " + E(t.reason) : "") + "</div>";
    }
    function districtPanel() {
      var rejected = rejectedDocs();
      var reasons = rejected.length
        ? '<ul class="list-unstyled rej-docs mb-3">' + $.map(rejected, function (x) {
            return '<li><i class="bi bi-file-earmark-x text-danger me-1"></i><strong>' + E(docLabel(x.k)) + "</strong> – " + E(DPE.L(DPE_FORMS.DOC_REJECT_REASONS[x.reason] || {})) + (x.remarks ? ": " + E(x.remarks) : "") + "</li>";
          }).join("") + "</ul>"
        : '<p class="small text-muted mb-3"><i class="bi bi-check2-circle me-1"></i>' + E(T("dec.noRejectedDocs") || "No documents rejected yet.") + "</p>";
      return '<div class="card border-primary mb-4 no-print"><div class="card-header bg-primary text-white fw-semibold d-flex flex-wrap justify-content-between align-items-center gap-2">' +
        '<span><i class="bi bi-clipboard-check me-1"></i>' + E(T("view.officerPanel")) + "</span>" +
        '<button type="button" class="btn btn-sm btn-light transfer-btn"><i class="bi bi-arrow-left-right me-1"></i>' + E(T("tr.btn")) + "</button></div>" +
        '<div class="card-body">' + transferNote() +
        '<div class="fgroup"><div class="fgroup-head"><div><div class="fgroup-title">' + E(T("dec.grpInspect")) + "</div></div></div>" +
        '<div class="row g-3">' +
        '<div class="col-md-4"><label class="form-label">' + E(T("dec.inspName")) + ' <span class="text-danger">*</span></label><input id="dInspector" class="form-control"></div>' +
        '<div class="col-md-4"><label class="form-label">' + E(T("dec.inspDesig")) + ' <span class="text-danger">*</span></label><input id="dInspDesig" class="form-control"></div>' +
        '<div class="col-md-4"><label class="form-label">' + E(T("dec.inspDate")) + ' <span class="text-danger">*</span></label><input id="dInspDate" type="date" class="form-control" value="' + today() + '"></div>' +
        '<div class="col-12"><label class="form-label">' + E(T("dec.opinion")) + "</label><input id=\"dOpinion\" class=\"form-control\"></div>" +
        "</div></div>" +
        '<div class="fgroup"><div class="fgroup-head"><div><div class="fgroup-title">' + E(T("dec.reasons") || "Reasons for rejection") + "</div></div></div>" + reasons +
        '<label class="form-label">' + E(T("dec.other")) + '</label><textarea id="dOther" class="form-control" rows="2"></textarea></div>' +
        '<div class="fgroup"><div class="fgroup-head"><div><div class="fgroup-title">' + E(T("dec.grpOrder") || "Outward order") + "</div></div></div>" +
        '<div class="row g-3"><div class="col-md-6"><label class="form-label">' + E(T("dec.outward")) + ' <span class="text-danger">*</span></label><input id="dOutward" class="form-control"></div>' +
        '<div class="col-md-6"><label class="form-label">' + E(T("dec.outDate")) + ' <span class="text-danger">*</span></label><input id="dOutDate" type="date" class="form-control" value="' + today() + '"></div></div>' +
        '<div id="blockNote" class="alert alert-danger small py-2 mt-2 d-none"><i class="bi bi-slash-circle me-1"></i>' + E(T("dec.onlyReject") || "A rejected document means this application can only be rejected.") + "</div>" +
        '<div class="d-flex flex-wrap gap-2 align-items-center mt-3"><button class="btn btn-success decide" data-d="Approved"><i class="bi bi-check-lg me-1"></i>' + E(T("rev.approve")) + "</button>" +
        '<button class="btn btn-danger decide" data-d="Rejected"><i class="bi bi-x-lg me-1"></i>' + E(T("rev.reject")) + "</button></div></div></div></div>";
    }

    /* ---------------- head office: appeal decision ---------------- */
    function headPanel() {
      var ap = app.appeal;
      return '<div class="card border-primary mb-4 no-print"><div class="card-header bg-primary text-white fw-semibold"><i class="bi bi-bank me-1"></i>' + E(T("ho.panel")) + "</div>" +
        '<div class="card-body"><div class="row g-3">' +
        '<div class="col-md-4"><label class="form-label">' + E(T("ho.hearingDate")) + ' <span class="text-danger">*</span></label><input id="hDate" type="date" class="form-control" value="' + today() + '"></div>' +
        '<div class="col-md-8"><label class="form-label">' + E(T("ho.trustRep")) + ' <span class="text-danger">*</span></label><input id="hTrustRep" class="form-control" value="' + E(ap.representative || "") + '"></div>' +
        '<div class="col-12"><label class="form-label">' + E(T("ho.distRep")) + ' <span class="text-danger">*</span></label><input id="hDistRep" class="form-control"></div>' +
        '<div class="col-12"><label class="form-label">' + E(T("ho.trustSub")) + ' <span class="text-danger">*</span></label><textarea id="hTrustSub" class="form-control" rows="3">' + E(ap.grounds || "") + "</textarea></div>" +
        '<div class="col-12"><label class="form-label">' + E(T("ho.distSub")) + ' <span class="text-danger">*</span></label><textarea id="hDistSub" class="form-control" rows="3"></textarea></div>' +
        '<div class="col-12"><label class="form-label">' + E(T("ho.findings")) + ' <span class="text-danger">*</span></label><textarea id="hFindings" class="form-control" rows="4"></textarea></div></div>' +
        '<div class="d-flex gap-2 mt-3"><button class="btn btn-success ho-decide" data-d="Approved"><i class="bi bi-check-lg me-1"></i>' + E(T("ho.approve")) + "</button>" +
        '<button class="btn btn-danger ho-decide" data-d="Rejected"><i class="bi bi-x-lg me-1"></i>' + E(T("ho.reject")) + "</button></div></div></div>";
    }

    /* ---------------- applicant: appeal filing ---------------- */
    function appealPanel() {
      return '<div class="card border-warning mb-4 no-print"><div class="card-header bg-warning-subtle fw-semibold"><i class="bi bi-megaphone me-1"></i>' + E(T("appeal.title")) + '</div><div class="card-body">' +
        '<p class="mb-3">' + E(T("appeal.intro", { date: "" })) + '</p>' +
        '<div class="mb-3"><label class="form-label">' + E(T("appeal.rep")) + ' <span class="text-danger">*</span></label><input id="aRep" class="form-control" value="' +
        E((app.data.president_name || "") + (app.data.president_name ? ", " + DPE.L({ en: "Managing trustee", gu: "મેનેજીંગ ટ્રસ્ટી" }) : "")) + '"></div>' +
        '<div class="mb-3"><label class="form-label">' + E(T("appeal.grounds")) + ' <span class="text-danger">*</span></label><textarea id="aGrounds" class="form-control" rows="5"></textarea></div>' +
        '<button class="btn btn-warning fw-semibold" id="submitAppeal"><i class="bi bi-send me-1"></i>' + E(T("appeal.submit")) + "</button></div></div>";
    }

    /* ---------------- supplementary info: payment / history / transfers ---------------- */
    function infoCard() {
      var pay = app.payment
        ? '<dl class="row small mb-0"><dt class="col-5">' + E(T("pay.amount") || "Amount") + '</dt><dd class="col-7">₹ ' + E(DPE.num(app.payment.amount)) + "</dd>" +
          '<dt class="col-5">' + E(T("pay.txn") || "Transaction") + '</dt><dd class="col-7 text-break">' + E(app.payment.transactionNo) + "</dd>" +
          '<dt class="col-5">' + E(T("pay.method") || "Method") + '</dt><dd class="col-7">' + E(app.payment.method) + "</dd>" +
          '<dt class="col-5">' + E(T("view.paidOn")) + '</dt><dd class="col-7">' + E(DPE.fmtDate(app.payment.paidAt, true)) + "</dd></dl>"
        : '<p class="small text-muted mb-0">' + E(T("view.notPaid")) + "</p>";
      var hist = '<ul class="list-unstyled small mb-0 timeline">' + $.map(app.history || [], function (ev) {
        return "<li><strong>" + E(ev.event) + "</strong><br><span class='text-muted'>" + E(DPE.fmtDate(ev.at, true)) + " · " + E(ev.byName || "") + "</span>" +
          (ev.note ? "<br><span class='text-break'>" + E(ev.note) + "</span>" : "") + "</li>";
      }).join("") + "</ul>";
      var tr = (app.transfers || []).length
        ? '<ul class="list-unstyled small mb-0 timeline">' + $.map(app.transfers, function (t) {
            return "<li><strong>" + E(t.fromOffice) + ", " + E(DPE.loc.dName(t.fromDistrictId)) + " → " + E(t.toOffice) + ", " + E(DPE.loc.dName(t.toDistrictId)) + "</strong><br>" +
              "<span class='text-muted'>" + E(DPE.fmtDate(t.transferredAt, true)) + " · " + E(t.transferredByName) + "</span>" + (t.reason ? "<br>" + E(t.reason) : "") + "</li>";
          }).join("") + "</ul>"
        : "";
      return '<div class="row g-3 no-print"><div class="col-md-4"><div class="card view-section h-100"><div class="card-header fw-bold">' + E(T("side.payment")) + "</div><div class=\"card-body\">" + pay + "</div></div></div>" +
        '<div class="col-md-4"><div class="card view-section h-100"><div class="card-header fw-bold">' + E(T("side.history")) + "</div><div class=\"card-body\">" + hist + "</div></div></div>" +
        (tr ? '<div class="col-md-4"><div class="card view-section h-100"><div class="card-header fw-bold">' + E(T("tr.tab") || "Transfers") + "</div><div class=\"card-body\">" + tr + "</div></div></div>" : "") +
        "</div>";
    }

    /* ---------------- page render ---------------- */
    function render() {
      var back = DPE.homeFor(role);
      var h = '<div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3 no-print">' +
        '<a href="' + back + '" class="btn btn-sm btn-outline-primary"><i class="bi bi-arrow-left me-1"></i>' + E(T("view.back")) + "</a>" +
        '<button class="btn btn-sm btn-outline-secondary" onclick="window.print()"><i class="bi bi-printer me-1"></i>' + E(T("view.print")) + "</button></div>";
      h += summaryCard();
      h += ordersCard();
      if (role === "Applicant" && app.status === "Rejected" && !app.appeal) h += appealPanel();
      if (role === "Officer" && app.status === "Submitted") h += districtPanel();
      if (role === "HeadOffice" && app.status === "AppealSubmitted") h += headPanel();
      h += '<h2 class="h5 fw-bold text-primary mb-3"><i class="bi bi-ui-checks me-1"></i>' + E(T("view.formTitle")) + "</h2>";
      h += DPE_FORMS.renderReadonly(app, { decl: true, docs: reviewDocsRenderer });
      h += infoCard();
      $("#viewArea").html(h);
      DPE.applyI18n($("#viewArea"));
    }

    /* ---------------- events: document review ---------------- */
    $("#viewArea").on("click", ".doc-open", function () {
      var doc = app.docs[$(this).data("k")];
      if (!doc) return;
      DPE.api.get("/api/applications/" + id + "/documents/" + doc.id + "/download-url").then(function (res) { window.open(res.url, "_blank"); }).catch(fail);
    });
    $("#viewArea").on("click", ".doc-approve", function () {
      var k = $(this).closest(".rev-item").data("doc"), doc = app.docs[k];
      DPE.api.post("/api/applications/" + id + "/documents/" + doc.id + "/review", { status: "Approved", rejectReason: null, rejectRemarks: null })
        .then(function () { reload(); DPE.notify("success", E(T("rev.docApproved", { doc: docLabel(k) })), T("rev.approvedTitle"), 1500); }).catch(fail);
    });
    $("#viewArea").on("click", ".doc-reject", function () {
      var k = $(this).closest(".rev-item").data("doc"), doc = app.docs[k];
      var opts = $.map(DPE_FORMS.DOC_REJECT_REASONS, function (r, i) { return '<option value="' + i + '">' + E(DPE.L(r)) + "</option>"; }).join("");
      DPE.dialog({
        type: "danger", title: T("rev.rejectTitle"), cancel: T("dlg.cancel"), ok: T("rev.rejectOk"),
        html: '<p class="small text-muted mb-3"><i class="bi bi-file-earmark-text me-1"></i>' + E(docLabel(k)) + "</p>",
        body: '<div class="mb-3"><label class="form-label fw-semibold" for="rvReason">' + E(T("rev.reason")) + ' <span class="text-danger">*</span></label>' +
          '<select id="rvReason" class="form-select"><option value="">' + E(T("choose")) + "</option>" + opts + '</select><div class="invalid-feedback">' + E(T("err.required")) + "</div></div>" +
          '<div><label class="form-label fw-semibold" for="rvRemarks">' + E(T("rev.remarks")) + ' <span class="text-danger">*</span></label>' +
          '<textarea id="rvRemarks" class="form-control" rows="3"></textarea><div class="invalid-feedback">' + E(T("err.required")) + "</div></div>",
        validate: function ($m) {
          var ok = true;
          $m.find("#rvReason").toggleClass("is-invalid", !$m.find("#rvReason").val()); if (!$m.find("#rvReason").val()) ok = false;
          var rm = $.trim($m.find("#rvRemarks").val());
          $m.find("#rvRemarks").toggleClass("is-invalid", !rm); if (!rm) ok = false;
          return ok;
        }
      }).done(function ($m) {
        var reason = $m.find("#rvReason").val(), remarks = $.trim($m.find("#rvRemarks").val());
        DPE.api.post("/api/applications/" + id + "/documents/" + doc.id + "/review", { status: "Rejected", rejectReason: reason, rejectRemarks: remarks })
          .then(function () { reload(); DPE.notify("danger", E(T("rev.docRejected", { doc: docLabel(k) })), T("rev.rejectedTitle")); }).catch(fail);
      });
    });

    /* ---------------- events: district decision ---------------- */
    $("#viewArea").on("change input", "#dOther", function () {
      $("#blockNote").toggleClass("d-none", !mustReject());
      $(".decide[data-d=Approved]").prop("disabled", mustReject());
    });
    $("#viewArea").on("click", ".decide", function () {
      var outcome = $(this).data("d"), ok = true;
      function req($i) { if (!$.trim($i.val())) { $i.addClass("is-invalid"); ok = false; } else $i.removeClass("is-invalid"); }
      req($("#dInspector")); req($("#dInspDesig")); req($("#dInspDate")); req($("#dOutward")); req($("#dOutDate"));
      if (outcome === "Approved" && mustReject()) { DPE.notify("danger", E(T("dec.onlyReject") || "A rejected document means this application can only be rejected.")); return; }
      if (outcome === "Rejected" && !mustReject()) { DPE.notify("danger", E(T("dec.needReason") || "Reject at least one document, or give another reason, before rejecting.")); return; }
      if (!ok) return;
      var details = {
        inspectorName: $.trim($("#dInspector").val()), inspectorDesig: $.trim($("#dInspDesig").val()), inspectionDate: $("#dInspDate").val(),
        opinion: $.trim($("#dOpinion").val() || ""), otherReason: outcome === "Rejected" ? $.trim($("#dOther").val() || "") : "",
        docRejections: outcome === "Rejected" ? rejectedDocs() : []
      };
      DPE.confirm({
        type: outcome === "Approved" ? "success" : "danger", title: T(outcome === "Approved" ? "dec.previewApproveTitle" : "dec.previewRejectTitle") || T("dlg." + (outcome === "Approved" ? "success" : "danger")),
        html: E(T(outcome === "Approved" ? "dec.confirmApprove" : "dec.confirmReject", { school: app.data.school_name || app.appNo || "" }) || ""),
        ok: T(outcome === "Approved" ? "dec.approveOk" : "dec.rejectOk") || T("dlg.yes"), okClass: outcome === "Approved" ? "btn-success" : "btn-danger"
      }).done(function () {
        DPE.api.post("/api/applications/" + id + "/decision", { outcome: outcome, orderNo: $.trim($("#dOutward").val()), outwardDate: $("#dOutDate").val(), detailsJson: JSON.stringify(details) })
          .then(function () { reload(); DPE.notify(outcome === "Approved" ? "success" : "danger", E(T(outcome === "Approved" ? "dec.approvedMsg" : "dec.rejectedMsg") || T("view.done"))); }).catch(fail);
      });
    });

    /* ---------------- events: transfer ---------------- */
    $("#viewArea").on("click", ".transfer-btn", function () {
      var districts = $.map(DPE.loc.districts(), function (d) { return '<option value="' + E(d.id) + '"' + (d.id === app.routeDistrictId ? " selected" : "") + ">" + E(DPE.L(d)) + "</option>"; }).join("");
      DPE.dialog({
        type: "primary", title: T("tr.title"), cancel: T("dlg.cancel"), ok: T("tr.ok"),
        body: '<div class="row g-3"><div class="col-sm-6"><label class="form-label">' + E(T("tr.district")) + ' <span class="text-danger">*</span></label><select id="trDist" class="form-select">' + districts + "</select></div>" +
          '<div class="col-sm-6"><label class="form-label">' + E(T("tr.office")) + ' <span class="text-danger">*</span></label><select id="trOffice" class="form-select">' +
          $.map(["Deo", "Dpeo"], function (o) { return '<option value="' + o + '"' + (o === app.routeOffice ? " selected" : "") + ">" + o.toUpperCase() + "</option>"; }).join("") + "</select></div>" +
          '<div class="col-12"><label class="form-label">' + E(T("tr.remarks")) + ' <span class="text-danger">*</span></label><textarea id="trRemarks" class="form-control" rows="3"></textarea><div class="invalid-feedback" id="trErr">' + E(T("err.required")) + "</div></div></div>",
        validate: function ($m) {
          var same = $m.find("#trDist").val() === app.routeDistrictId && $m.find("#trOffice").val() === app.routeOffice;
          if (same) { $m.find("#trOffice").addClass("is-invalid"); $m.find("#trErr").text(T("tr.same")); return false; }
          if (!$.trim($m.find("#trRemarks").val())) { $m.find("#trRemarks").addClass("is-invalid"); $m.find("#trErr").text(T("err.required")); return false; }
          return true;
        }
      }).done(function ($m) {
        DPE.api.post("/api/applications/" + id + "/transfer", { toDistrictId: $m.find("#trDist").val(), toOffice: $m.find("#trOffice").val(), reason: $.trim($m.find("#trRemarks").val()) })
          .then(function () { reload(); DPE.notify("success", E(T("tr.done", { office: $m.find("#trOffice").val(), district: DPE.loc.dName($m.find("#trDist").val()) })), T("tr.doneTitle")); }).catch(fail);
      });
    });

    /* ---------------- events: head office decision ---------------- */
    $("#viewArea").on("click", ".ho-decide", function () {
      var outcome = $(this).data("d"), ok = true;
      $.each(["hDate", "hTrustRep", "hDistRep", "hTrustSub", "hDistSub", "hFindings"], function (_, k) {
        var $i = $("#" + k);
        if (!$.trim($i.val())) { $i.addClass("is-invalid"); ok = false; } else $i.removeClass("is-invalid");
      });
      if (!ok) return;
      var details = {
        hearingDate: $("#hDate").val(), trustRep: $.trim($("#hTrustRep").val()), distRep: $.trim($("#hDistRep").val()),
        trustSubmission: $.trim($("#hTrustSub").val()), distSubmission: $.trim($("#hDistSub").val()), findings: $.trim($("#hFindings").val())
      };
      DPE.confirm({
        type: outcome === "Approved" ? "success" : "danger", title: T(outcome === "Approved" ? "ho.confirmApproveTitle" : "ho.confirmRejectTitle") || T("dlg.yes"),
        ok: T(outcome === "Approved" ? "ho.approve" : "ho.reject"), okClass: outcome === "Approved" ? "btn-success" : "btn-danger"
      }).done(function () {
        var seq = Date.now() % 1000;
        var orderNo = "નં/પ્રા.શિ./ખાનગી/૨૦૨૬/F-" + seq;
        DPE.api.post("/api/applications/" + id + "/decision", { outcome: outcome, orderNo: orderNo, outwardDate: today(), detailsJson: JSON.stringify(details) })
          .then(function () { reload(); DPE.notify(outcome === "Approved" ? "success" : "danger", E(T(outcome === "Approved" ? "ho.approvedMsg" : "ho.rejectedMsg") || T("view.done"))); }).catch(fail);
      });
    });

    /* ---------------- events: applicant appeal ---------------- */
    $("#viewArea").on("click", "#submitAppeal", function () {
      var rep = $.trim($("#aRep").val()), grounds = $.trim($("#aGrounds").val()), ok = true;
      if (!rep) { $("#aRep").addClass("is-invalid"); ok = false; } else $("#aRep").removeClass("is-invalid");
      if (grounds.length < 10) { $("#aGrounds").addClass("is-invalid"); ok = false; } else $("#aGrounds").removeClass("is-invalid");
      if (!ok) return;
      DPE.confirm({ type: "warning", title: T("appeal.confirmTitle") || T("dlg.yes"), html: E(T("appeal.confirm") || ""), ok: T("appeal.submit"), okClass: "btn-warning" }).done(function () {
        DPE.api.post("/api/applications/" + id + "/appeal", { representative: rep, grounds: grounds })
          .then(function () { reload(); DPE.notify("success", E(T("appeal.submitted")), T("appeal.submittedTitle") || ""); }).catch(fail);
      });
    });

    $(document).on("dpe:lang", render);
    load();
  });
})(jQuery);
