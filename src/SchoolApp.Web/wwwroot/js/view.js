/*
 * Application details page (/application?id=...): read-only view of a submitted application for
 * the applicant, plus the officer's document review + district decision + transfer, and the head
 * office's appeal decision. Ported from the POC's js/view.js. The applicant gets one scrollable
 * page (status, orders, the full form read-only, then payment/history/transfers). The officer and
 * head office instead get the POC's tab-wise stepper (one section at a time, then Declaration,
 * Preview and finally Decision) so document review happens section by section exactly as in the
 * POC, with the decision/appeal tab gated behind having reached Preview first.
 */
(function ($) {
  "use strict";
  var T = DPE.t, E = DPE.esc;

  DPE.ready(function (s) {
    if (!s) { window.location.href = "/?tab=login&next=" + encodeURIComponent(window.location.pathname + window.location.search); return; }
    var id = DPE.qs("id");
    if (!id) { window.location.href = DPE.homeFor(s.role); return; }
    var role = s.role, app = null;
    var vStep = 0, vReached = 0; // officer/head-office tab-wise view: current tab and the furthest one reached
    var sideTab = null; // infoBar's tabs always show; a tab's content opens on click, closes on a second click

    function officeLabel(code) {
      if (!code) return code || "";
      var m = $.grep(DPE.masters.get("Office") || [], function (o) { return o.v === code; })[0];
      return m ? DPE.L(m) : code;
    }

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
      var docs = {}, appealDocs = [];
      $.each(a.documents, function (_, d) {
        if (d.sectionKey === "Appeal") { appealDocs.push({ id: d.id, docKey: d.docKey, name: d.fileName, type: d.contentType, size: d.sizeBytes, uploadedAt: d.uploadedAt }); return; }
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
        docs: docs, appealDocs: appealDocs, decision: decision, appeal: appeal,
        payment: a.payments.length ? a.payments[a.payments.length - 1] : null,
        transfers: a.transfers, history: a.history
      };
    }
    function load() {
      $("#viewArea").html('<div class="text-center text-muted py-5"><span class="spinner-border text-primary mb-2" role="status"></span><div>' + E(T("view.loading") || "Loading application…") + "</div></div>");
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
    function decisionCard(title, dec, certKind) {
      var ok = dec.outcome === "Approved";
      var rej = $.map(dec.docRejections || [], function (r) {
        return "<li>" + E(docLabel(r.k)) + " – <strong>" + E(DPE.L(DPE_FORMS.docRejectReasonByCode(r.reason))) + "</strong>" + (r.remarks ? ": " + E(r.remarks) : "") + "</li>";
      }).join("");
      return '<div class="card view-section mb-4"><div class="card-header fw-bold d-flex flex-wrap justify-content-between align-items-center gap-2"><span>' + E(title) + "</span>" +
        '<a class="btn btn-sm btn-outline-secondary no-print" href="/certificate?id=' + encodeURIComponent(app.id) + "&doc=" + certKind + '" target="_blank">' +
        '<i class="bi bi-file-earmark-text me-1"></i>' + E(T("view.viewOrder") || "View order") + "</a></div><div class=\"card-body\">" +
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
      if (app.decision) h += decisionCard(T("view.decision"), app.decision, "district");
      if (app.appeal && app.appeal.decision) h += decisionCard(T("ho.panel"), app.appeal.decision, "appeal");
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
            h += '<div class="rev-note"><strong>' + E(DPE.L(DPE_FORMS.docRejectReasonByCode(up.rejectReason))) + "</strong>" + (up.rejectRemarks ? ": " + E(up.rejectRemarks) : "") + "</div>";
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
      return $.map(app.docs, function (up, k) { return up.reviewStatus === "Rejected" ? { k: k, reason: up.rejectReason, remarks: up.rejectRemarks } : null; });
    }
    function transferNote() {
      var t = (app.transfers || []).slice(-1)[0];
      if (!t) return "";
      return '<div class="alert alert-warning small py-2 mb-3"><i class="bi bi-arrow-left-right me-1"></i>' +
        E(T("tr.from", { office: officeLabel(t.fromOffice), district: DPE.loc.dName(t.fromDistrictId), date: DPE.fmtDate(t.transferredAt, true) })) +
        (t.reason ? ": " + E(t.reason) : "") + "</div>";
    }
    function transferTab() {
      var list = $.map(app.transfers || [], function (t) {
        return "<li class='mb-2'><strong>" + E(officeLabel(t.fromOffice)) + ", " + E(DPE.loc.dName(t.fromDistrictId)) + " → " + E(officeLabel(t.toOffice)) + ", " + E(DPE.loc.dName(t.toDistrictId)) + "</strong><br><span class='text-muted'>" +
          E(DPE.fmtDate(t.transferredAt, true)) + " · " + E(t.transferredByName) + "</span>" + (t.reason ? "<br>" + E(t.reason) : "") + "</li>";
      }).join("");
      return '<p class="small mb-2"><i class="bi bi-geo-alt me-1"></i>' + E(T("tr.now", { office: officeLabel(app.routeOffice), district: DPE.loc.dName(app.routeDistrictId) })) + "</p>" +
        (list ? '<ul class="list-unstyled small mb-3 timeline">' + list + "</ul>" : '<p class="small text-muted">' + E(T("tr.none")) + "</p>") +
        (role === "Officer" && app.status === "Submitted" ? '<button type="button" class="btn btn-primary btn-sm transfer-btn"><i class="bi bi-arrow-left-right me-1"></i>' + E(T("tr.title")) + "</button>" : "");
    }
    function appealInfoBody() {
      var ap = app.appeal;
      if (!ap) return "";
      var docs = $.map(app.appealDocs || [], function (f) { return appealDocItem(f, false); }).join("");
      return '<div class="small"><dl class="row mb-0"><dt class="col-5">' + E(T("appeal.no")) + '</dt><dd class="col-7">' + E(ap.no) + "</dd>" +
        '<dt class="col-5">' + E(T("appeal.filedOn")) + '</dt><dd class="col-7">' + E(DPE.fmtDate(ap.filedAt, true)) + "</dd>" +
        '<dt class="col-5">' + E(T("ho.trustRep")) + '</dt><dd class="col-7">' + E(ap.representative) + "</dd></dl>" +
        '<div class="fw-semibold mt-2">' + E(T("appeal.grounds")) + '</div><p class="mb-1" style="white-space:pre-wrap">' + E(ap.grounds) + "</p>" +
        (docs ? '<ul class="list-unstyled mb-0">' + docs + "</ul>" : "") + "</div>";
    }

    /* ---------------- info bar / side panel (ported from the POC's infoBar/sidePanel): a horizontal,
       always-visible tab bar - Details / Orders / Appeal (when filed) / Payment / History / Transfer
       (when applicable) - shown above the tab-wise stepper for officer/head-office. Clicking a tab
       opens its body below the bar; a second click (or picking another tab) closes it. */
    function sidePanel() {
      var details = '<dl class="row small mb-0 side-dl">' +
        '<dt class="col-5">' + E(T("col.appNo")) + '</dt><dd class="col-7 text-break">' + E(app.appNo || "—") + "</dd>" +
        '<dt class="col-5">' + E(T("col.type")) + '</dt><dd class="col-7">' + E(T("type." + { New1To5: "new_1_5", New6To8: "new_6_8", AddStd: "add_std", SeqStd: "seq_std" }[app.type])) + "</dd>" +
        '<dt class="col-5">' + E(T("col.school")) + '</dt><dd class="col-7">' + E(app.data.school_name || "—") + "</dd>" +
        '<dt class="col-5">' + E(T("col.applicant")) + '</dt><dd class="col-7">' + E(app.data.trust_name || "—") + "</dd>" +
        '<dt class="col-5">' + E(T("col.district")) + '</dt><dd class="col-7">' + E(DPE.loc.dName(app.districtId)) + "</dd>" +
        '<dt class="col-5">' + E(T("col.submitted")) + '</dt><dd class="col-7">' + E(DPE.fmtDate(app.submittedAt, true) || "—") + "</dd>" +
        '<dt class="col-5">' + E(T("col.status")) + '</dt><dd class="col-7">' + DPE.statusBadge(app.status) + "</dd></dl>";
      var nOrders = (app.decision ? 1 : 0) + (app.appeal && app.appeal.decision ? 1 : 0);
      var orders = ordersCard() || '<p class="small text-muted mb-0">' + E(T("cert.none")) + "</p>";
      var parts = infoCardParts();
      var tabs = [
        { k: "details", icon: "bi-info-circle", label: T("side.details"), body: details },
        { k: "orders", icon: "bi-award", label: T("side.orders"), body: orders, badge: nOrders },
        { k: "payment", icon: "bi-credit-card", label: T("side.payment"), body: parts.pay },
        { k: "history", icon: "bi-clock-history", label: T("side.history"), body: parts.hist }
      ];
      var showTransfer = (role === "Officer" && app.status === "Submitted") || (app.transfers || []).length;
      if (showTransfer) tabs.push({ k: "transfer", icon: "bi-arrow-left-right", label: T("tr.tab"), body: transferTab(), badge: (app.transfers || []).length });
      var showAppeal = app.appeal && !(role === "HeadOffice" && app.status === "AppealSubmitted");
      if (showAppeal) tabs.splice(2, 0, { k: "appeal", icon: "bi-megaphone", label: T("side.appeal"), body: appealInfoBody() });
      if (sideTab && !$.grep(tabs, function (x) { return x.k === sideTab; }).length) sideTab = null;
      var cur = sideTab ? $.grep(tabs, function (x) { return x.k === sideTab; })[0] : null;
      return '<div class="side-panel' + (cur ? " is-open" : "") + '"><ul class="nav info-tabs" role="tablist">' + $.map(tabs, function (x) {
        var on = x.k === sideTab;
        return '<li class="nav-item"><button type="button" class="nav-link' + (on ? " active" : "") + '" data-side="' + x.k + '" aria-expanded="' + on + '" title="' + E(T(on ? "info.hideTab" : "info.showTab")) + '">' +
          '<i class="bi ' + x.icon + '"></i><span class="side-tab-label">' + E(x.label) + "</span>" + (x.badge ? '<span class="badge rounded-pill text-bg-success ms-1">' + E(DPE.num(x.badge)) + "</span>" : "") +
          '<i class="bi ' + (on ? "bi-chevron-up" : "bi-chevron-down") + ' tab-chev"></i></button></li>';
      }).join("") + "</ul>" + (cur ? '<div class="info-tab-body">' + cur.body + "</div>" : "") + "</div>";
    }
    function infoBar() {
      return '<div class="card page-card mb-4 info-bar no-print">' + sidePanel() + "</div>";
    }
    function districtPanel() {
      var rejected = rejectedDocs();
      var reasons = rejected.length
        ? '<ul class="list-unstyled rej-docs mb-3">' + $.map(rejected, function (x) {
            return '<li><i class="bi bi-file-earmark-x text-danger me-1"></i><strong>' + E(docLabel(x.k)) + "</strong> – " + E(DPE.L(DPE_FORMS.docRejectReasonByCode(x.reason))) + (x.remarks ? ": " + E(x.remarks) : "") + "</li>";
          }).join("") + "</ul>"
        : '<p class="small text-muted mb-3"><i class="bi bi-check2-circle me-1"></i>' + E(T("dec.noRejectedDocs") || "No documents rejected yet.") + "</p>";
      return '<div class="card border-primary mb-4 no-print"><div class="card-header bg-primary text-white fw-semibold d-flex flex-wrap justify-content-between align-items-center gap-2">' +
        '<span><i class="bi bi-clipboard-check me-1"></i>' + E(T("view.officerPanel")) + "</span>" +
        '<button type="button" class="btn btn-sm btn-light transfer-btn"><i class="bi bi-arrow-left-right me-1"></i>' + E(T("tr.btn")) + "</button></div>" +
        '<div class="card-body">' + transferNote() +
        '<div class="fgroup"><div class="fgroup-head"><div><div class="fgroup-title">' + E(T("dec.grpInspect")) + "</div></div></div>" +
        '<div class="row g-3">' +
        '<div class="col-md-4"><label class="form-label">' + E(T("dec.inspName")) + ' <span class="text-danger">*</span></label><input id="dInspector" class="form-control"><div class="invalid-feedback">' + E(T("err.required")) + "</div></div>" +
        '<div class="col-md-4"><label class="form-label">' + E(T("dec.inspDesig")) + ' <span class="text-danger">*</span></label><input id="dInspDesig" class="form-control"><div class="invalid-feedback">' + E(T("err.required")) + "</div></div>" +
        '<div class="col-md-4"><label class="form-label">' + E(T("dec.inspDate")) + ' <span class="text-danger">*</span></label><input id="dInspDate" type="date" class="form-control" value="' + today() + '"><div class="invalid-feedback">' + E(T("err.required")) + "</div></div>" +
        '<div class="col-12"><label class="form-label">' + E(T("dec.opinion")) + "</label><input id=\"dOpinion\" class=\"form-control\"></div>" +
        "</div></div>" +
        '<div class="fgroup"><div class="fgroup-head"><div><div class="fgroup-title">' + E(T("dec.reasons") || "Reasons for rejection") + "</div></div></div>" + reasons +
        '<label class="form-label">' + E(T("dec.other")) + '</label><textarea id="dOther" class="form-control" rows="2"></textarea></div>' +
        '<div class="fgroup"><div class="fgroup-head"><div><div class="fgroup-title">' + E(T("dec.grpOrder") || "Outward order") + "</div></div></div>" +
        '<div class="row g-3"><div class="col-md-6"><label class="form-label">' + E(T("dec.outward")) + ' <span class="text-danger">*</span></label><input id="dOutward" class="form-control"><div class="invalid-feedback">' + E(T("err.required")) + "</div></div>" +
        '<div class="col-md-6"><label class="form-label">' + E(T("dec.outDate")) + ' <span class="text-danger">*</span></label><input id="dOutDate" type="date" class="form-control" value="' + today() + '"><div class="invalid-feedback">' + E(T("err.required")) + "</div></div></div>" +
        '<div id="blockNote" class="alert alert-danger small py-2 mt-2 d-none"><i class="bi bi-slash-circle me-1"></i>' + E(T("dec.onlyReject") || "A rejected document means this application can only be rejected.") + "</div>" +
        '<div class="d-flex flex-wrap gap-2 align-items-center mt-3"><button class="btn btn-success decide" data-d="Approved"><i class="bi bi-check-lg me-1"></i>' + E(T("rev.approve")) + "</button>" +
        '<button class="btn btn-danger decide" data-d="Rejected"><i class="bi bi-x-lg me-1"></i>' + E(T("rev.reject")) + "</button></div></div></div></div>";
    }

    /* ---------------- head office: appeal decision ---------------- */
    function headPanel() {
      var ap = app.appeal;
      return '<div class="card border-primary mb-4 no-print"><div class="card-header bg-primary text-white fw-semibold"><i class="bi bi-bank me-1"></i>' + E(T("ho.panel")) + "</div>" +
        '<div class="card-body"><div class="row g-3">' +
        '<div class="col-md-4"><label class="form-label">' + E(T("ho.hearingDate")) + ' <span class="text-danger">*</span></label><input id="hDate" type="date" class="form-control" value="' + today() + '"><div class="invalid-feedback">' + E(T("err.required")) + "</div></div>" +
        '<div class="col-md-8"><label class="form-label">' + E(T("ho.trustRep")) + ' <span class="text-danger">*</span></label><input id="hTrustRep" class="form-control" value="' + E(ap.representative || "") + '"><div class="invalid-feedback">' + E(T("err.required")) + "</div></div>" +
        '<div class="col-12"><label class="form-label">' + E(T("ho.distRep")) + ' <span class="text-danger">*</span></label><input id="hDistRep" class="form-control"><div class="invalid-feedback">' + E(T("err.required")) + "</div></div>" +
        '<div class="col-12"><label class="form-label">' + E(T("ho.trustSub")) + ' <span class="text-danger">*</span></label><textarea id="hTrustSub" class="form-control" rows="3">' + E(ap.grounds || "") + "</textarea><div class=\"invalid-feedback\">" + E(T("err.required")) + "</div></div>" +
        '<div class="col-12"><label class="form-label">' + E(T("ho.distSub")) + ' <span class="text-danger">*</span></label><textarea id="hDistSub" class="form-control" rows="3"></textarea><div class="invalid-feedback">' + E(T("err.required")) + "</div></div>" +
        '<div class="col-12"><label class="form-label">' + E(T("ho.findings")) + ' <span class="text-danger">*</span></label><textarea id="hFindings" class="form-control" rows="4"></textarea><div class="invalid-feedback">' + E(T("err.required")) + "</div></div></div>" +
        '<div class="d-flex gap-2 mt-3"><button class="btn btn-success ho-decide" data-d="Approved"><i class="bi bi-check-lg me-1"></i>' + E(T("ho.approve")) + "</button>" +
        '<button class="btn btn-danger ho-decide" data-d="Rejected"><i class="bi bi-x-lg me-1"></i>' + E(T("ho.reject")) + "</button></div></div></div>";
    }

    /* ---------------- applicant: appeal filing ---------------- */
    var MAX_APPEAL_FILE = 2 * 1024 * 1024;
    function appealDocItem(f, removable) {
      return '<li class="small d-flex align-items-center gap-2" data-id="' + E(f.id) + '"><i class="bi bi-paperclip"></i>' +
        '<button type="button" class="btn btn-link btn-sm p-0 appeal-doc-open">' + E(f.name) + "</button>" +
        (removable ? '<button type="button" class="btn btn-link btn-sm p-0 text-danger ms-auto appeal-doc-remove"><i class="bi bi-x-lg"></i></button>' : "") + "</li>";
    }
    function appealPanel() {
      var list = $.map(app.appealDocs || [], function (f) { return appealDocItem(f, true); }).join("");
      return '<div class="card border-warning mb-4 no-print"><div class="card-header bg-warning-subtle fw-semibold"><i class="bi bi-megaphone me-1"></i>' + E(T("appeal.title")) + '</div><div class="card-body">' +
        '<p class="mb-3">' + E(T("appeal.intro", { date: "" })) + '</p>' +
        '<div class="mb-3"><label class="form-label">' + E(T("appeal.rep")) + ' <span class="text-danger">*</span></label><input id="aRep" class="form-control" value="' +
        E((app.data.president_name || "") + (app.data.president_name ? ", " + DPE.L({ en: "Managing trustee", gu: "મેનેજીંગ ટ્રસ્ટી" }) : "")) + '"><div class="invalid-feedback">' + E(T("err.required")) + "</div></div>" +
        '<div class="mb-3"><label class="form-label">' + E(T("appeal.grounds")) + ' <span class="text-danger">*</span></label><textarea id="aGrounds" class="form-control" rows="5"></textarea><div class="invalid-feedback">' + E(T("err.minLength10")) + "</div></div>" +
        '<div class="mb-3"><label class="form-label">' + E(T("appeal.docs")) + '</label><ul class="list-unstyled mb-2" id="appealDocList">' + list + "</ul>" +
        '<input type="file" id="aDocInput" class="form-control" accept=".pdf,.jpg,.jpeg,.png" multiple></div>' +
        '<button class="btn btn-warning fw-semibold" id="submitAppeal"><i class="bi bi-send me-1"></i>' + E(T("appeal.submit")) + "</button></div></div>";
    }
    function appealAttachmentsCard() {
      if (!app.appealDocs || !app.appealDocs.length) return "";
      return '<div class="card view-section mb-4"><div class="card-header fw-bold">' + E(T("appeal.docs")) + '</div><div class="card-body">' +
        '<ul class="list-unstyled mb-0">' + $.map(app.appealDocs, function (f) { return appealDocItem(f, false); }).join("") + "</ul></div></div>";
    }

    /* ---------------- officer / head office: tab-wise review (ported from the POC's tabsCard) ---------------- */
    /* same tabs as the application form, then Declaration, then a full-application Preview, then
       (while still pending) the decision/appeal tab - or, once decided, a final Result tab instead. */
    function resultDecision() { return role === "HeadOffice" ? (app.appeal && app.appeal.decision) : app.decision; }
    function viewSteps() {
      var list = $.map(DPE_FORMS.sections(app.type), function (sec) { return { kind: "section", section: sec }; });
      list.push({ kind: "decl" }, { kind: "preview" });
      if ((role === "Officer" && app.status === "Submitted") || (role === "HeadOffice" && app.status === "AppealSubmitted")) list.push({ kind: "decision" });
      else if (resultDecision()) list.push({ kind: "result" });
      return list;
    }
    function resultKey() {
      var dec = resultDecision();
      return role === "HeadOffice" ? (dec.outcome === "Approved" ? "st.appealApproved" : "st.appealRejected") : (dec.outcome === "Approved" ? "st.approved" : "st.rejected");
    }
    function vLabel(x) {
      if (x.kind === "section") return DPE.L(x.section);
      if (x.kind === "result") return T(resultKey());
      return T(x.kind === "decl" ? "decl.title" : x.kind === "preview" ? "view.previewTab" : "view.decisionTab");
    }
    function previewIndex(steps) { for (var i = 0; i < steps.length; i++) if (steps[i].kind === "preview") return i; return 0; }
    function tabsCard() {
      var steps = viewSteps();
      vStep = Math.min(vStep, steps.length - 1);
      vReached = Math.max(vReached, vStep);
      var decided = steps[steps.length - 1].kind === "result";
      var st = $.map(steps, function (x, i) { return decided ? (i === vStep ? "done current" : "done") : i === vStep ? "active" : i <= vReached && x.kind !== "decision" ? "done" : "todo"; });
      var pills = $.map(steps, function (x, i) {
        var done = /^done/.test(st[i]);
        var cls = " " + st[i] + (done && /^done/.test(st[i + 1] || "") ? " line-done" : "") + (st[i + 1] === "active" ? " line-active" : "");
        return '<li class="stepper-item' + cls + (x.kind === "decision" ? " decision-step" : "") + '"><button type="button" class="step-pill v-pill" data-step="' + i + '" title="' + E(vLabel(x)) + '"' + (i === vStep ? ' aria-current="step"' : "") + ">" +
          '<span class="stepper-dot">' + (x.kind === "decision" ? '<i class="bi bi-hammer"></i>' : x.kind === "result" ? '<i class="bi ' + (/Rejected/.test(resultKey()) ? "bi-x-lg" : "bi-patch-check") + '"></i>' : done ? '<i class="bi bi-check-lg"></i>' : DPE_FORMS.numLabel(i + 1)) + "</span>" +
          '<span class="stepper-label">' + E(vLabel(x)) + "</span></button></li>";
      }).join("");
      var cur = steps[vStep], body = "";
      if (cur.kind === "section") {
        body = DPE_FORMS.renderReadonly(app, { only: cur.section.id, docs: reviewDocsRenderer });
      } else if (cur.kind === "decl") {
        body = DPE_FORMS.declReadonly(app, reviewDocsRenderer) || '<p class="text-muted mb-0">' + E(T("view.noDecl")) + "</p>";
      } else if (cur.kind === "result") {
        var dec = resultDecision();
        body = role === "HeadOffice" ? decisionCard(T("ho.panel"), dec, "appeal") : decisionCard(T("view.decision"), dec, "district");
      } else if (cur.kind === "preview") {
        body = '<p class="small text-muted mb-3"><i class="bi bi-eye me-1"></i>' + E(T(steps[steps.length - 1].kind === "decision" ? "view.fullAppIntroDecide" : "view.fullAppIntro")) + "</p>" +
          DPE_FORMS.renderReadonly(app, { decl: true, docs: reviewDocsRenderer, head: function (sec, si) { return '<button type="button" class="btn btn-sm btn-outline-primary v-pill" data-step="' + si + '"><i class="bi bi-box-arrow-up-right me-1"></i>' + E(T("view.openTab")) + "</button>"; } });
      } else {
        body = role === "Officer" ? districtPanel() : headPanel();
      }
      var last = vStep === steps.length - 1, next = steps[vStep + 1];
      var nextLabel = next ? (next.kind === "decision" ? T("view.goDecision") : next.kind === "preview" ? T("view.previewTab") : next.kind === "decl" ? T("decl.title") : next.kind === "result" ? vLabel(next) : T("btn.next")) : "";
      return '<div class="card page-card mb-4" id="viewTabs"><div class="card-body p-4">' +
        '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2"><div><h2 class="h5 fw-bold text-primary mb-0"><i class="bi bi-ui-checks me-1"></i>' + E(T("view.formTitle")) + "</h2>" +
        '<div class="small text-muted mt-1">' + E(T("type." + { New1To5: "new_1_5", New6To8: "new_6_8", AddStd: "add_std", SeqStd: "seq_std" }[app.type])) + " · " + E(T("col.appNo")) + ": <strong>" + E(app.appNo || "—") + "</strong>" + (app.data.school_name ? " · " + E(app.data.school_name) : "") + "</div></div>" +
        '<div class="text-end">' + DPE.statusBadge(app.status) + '<div class="small text-muted mt-1">' + E(T("apply.step", { n: vStep + 1, total: steps.length })) + "</div></div></div>" +
        '<nav aria-label="Tabs"><ol class="stepper form-steps">' + pills + "</ol></nav>" +
        '<div class="stepper-meta mt-2"><span class="fw-semibold text-primary small">' + E(vLabel(cur)) + "</span></div>" +
        '<hr class="my-3"><div class="view-tab-body">' + body + "</div>" +
        '<div class="d-flex flex-wrap gap-2 justify-content-between mt-3 no-print">' +
        '<button type="button" class="btn btn-outline-primary v-prev"' + (vStep === 0 ? " disabled" : "") + '><i class="bi bi-arrow-left me-1"></i>' + E(T("btn.prev")) + "</button>" +
        (last ? "" : '<button type="button" class="btn ' + (next.kind === "decision" ? "btn-success" : "btn-primary") + ' px-4 v-next">' + E(nextLabel) + '<i class="bi bi-arrow-right ms-1"></i></button>') +
        "</div></div></div>";
    }
    function goTab(i) {
      var steps = viewSteps();
      i = Math.max(0, Math.min(steps.length - 1, i));
      if (steps[i].kind === "decision" && vReached < previewIndex(steps)) {
        DPE.notify("warning", E(T("view.previewFirst")));
        return;
      }
      vStep = i;
      render();
      var $t = $("#viewTabs");
      if ($t.length) $("html, body").animate({ scrollTop: $t.offset().top - 80 }, 200);
    }

    /* ---------------- supplementary info: payment / history / transfers ---------------- */
    function infoCardParts() {
      var pay = app.payment
        ? '<dl class="row small mb-0"><dt class="col-5">' + E(T("pay.amount") || "Amount") + '</dt><dd class="col-7">₹ ' + E(DPE.num(app.payment.amount)) + "</dd>" +
          '<dt class="col-5">' + E(T("pay.txn") || "Transaction") + '</dt><dd class="col-7 text-break">' + E(app.payment.transactionNo) + "</dd>" +
          '<dt class="col-5">' + E(T("pay.method") || "Method") + '</dt><dd class="col-7">' + E(app.payment.method) + "</dd>" +
          '<dt class="col-5">' + E(T("view.paidOn")) + '</dt><dd class="col-7">' + E(DPE.fmtDate(app.payment.paidAt, true)) + "</dd></dl>" +
          '<a class="btn btn-sm btn-outline-secondary mt-2" href="/receipt?id=' + encodeURIComponent(app.id) + '" target="_blank"><i class="bi bi-receipt me-1"></i>' + E(T("rc.view") || "View / print fee receipt") + "</a>"
        : '<p class="small text-muted mb-0">' + E(T("view.notPaid")) + "</p>";
      var hist = '<ul class="list-unstyled small mb-0 timeline">' + $.map(app.history || [], function (ev) {
        return "<li><strong>" + E(ev.event) + "</strong><br><span class='text-muted'>" + E(DPE.fmtDate(ev.at, true)) + " · " + E(ev.byName || "") + "</span>" +
          (ev.note ? "<br><span class='text-break'>" + E(ev.note) + "</span>" : "") + "</li>";
      }).join("") + "</ul>";
      var tr = (app.transfers || []).length
        ? '<ul class="list-unstyled small mb-0 timeline">' + $.map(app.transfers, function (t) {
            return "<li><strong>" + E(officeLabel(t.fromOffice)) + ", " + E(DPE.loc.dName(t.fromDistrictId)) + " → " + E(officeLabel(t.toOffice)) + ", " + E(DPE.loc.dName(t.toDistrictId)) + "</strong><br>" +
              "<span class='text-muted'>" + E(DPE.fmtDate(t.transferredAt, true)) + " · " + E(t.transferredByName) + "</span>" + (t.reason ? "<br>" + E(t.reason) : "") + "</li>";
          }).join("") + "</ul>"
        : "";
      return { pay: pay, hist: hist, tr: tr };
    }
    function infoCard() {
      var parts = infoCardParts();
      return '<div class="row g-3 no-print"><div class="col-md-4"><div class="card view-section h-100"><div class="card-header fw-bold">' + E(T("side.payment")) + "</div><div class=\"card-body\">" + parts.pay + "</div></div></div>" +
        '<div class="col-md-4"><div class="card view-section h-100"><div class="card-header fw-bold">' + E(T("side.history")) + "</div><div class=\"card-body\">" + parts.hist + "</div></div></div>" +
        (parts.tr ? '<div class="col-md-4"><div class="card view-section h-100"><div class="card-header fw-bold">' + E(T("tr.tab") || "Transfers") + "</div><div class=\"card-body\">" + parts.tr + "</div></div></div>" : "") +
        "</div>";
    }

    /* ---------------- page render ---------------- */
    function render() {
      var back = DPE.homeFor(role);
      var h = '<div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3 no-print">' +
        '<a href="' + back + '" class="btn btn-sm btn-outline-primary"><i class="bi bi-arrow-left me-1"></i>' + E(T("view.back")) + "</a>" +
        '<button class="btn btn-sm btn-outline-secondary" onclick="window.print()"><i class="bi bi-printer me-1"></i>' + E(T("view.print")) + "</button></div>";
      if (role === "Officer" || role === "HeadOffice") {
        /* the POC's infoBar/sidePanel: an always-visible Details/Orders/Appeal/Payment/History/
           Transfer tab bar, then the tab-wise review - section tabs with inline document
           approve/reject, then Declaration, a full-application Preview, and finally the decision
           (or, once decided, a result tab) - see tabsCard() above. */
        h += infoBar();
        h += tabsCard();
      } else {
        h += summaryCard();
        h += ordersCard();
        if (role === "Applicant" && app.status === "Rejected" && !app.appeal) h += appealPanel();
        else h += appealAttachmentsCard();
        h += '<h2 class="h5 fw-bold text-primary mb-3"><i class="bi bi-ui-checks me-1"></i>' + E(T("view.formTitle")) + "</h2>";
        h += DPE_FORMS.renderReadonly(app, { decl: true, docs: reviewDocsRenderer });
      }
      h += infoCard();
      $("#viewArea").html(h);
      DPE.applyI18n($("#viewArea"));
    }

    /* ---------------- events: info bar tabs ---------------- */
    $("#viewArea").on("click", "[data-side]", function () {
      var k = $(this).data("side");
      sideTab = sideTab === k ? null : k;
      render();
    });

    /* ---------------- events: tab-wise review navigation (officer / head office) ---------------- */
    $("#viewArea").on("click", ".v-pill", function () { goTab(Number($(this).data("step"))); });
    $("#viewArea").on("click", ".v-prev", function () { goTab(vStep - 1); });
    $("#viewArea").on("click", ".v-next", function () { goTab(vStep + 1); });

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
      var opts = $.map(DPE_FORMS.docRejectReasons(), function (r) { return '<option value="' + E(r.v) + '">' + E(DPE.L(r)) + "</option>"; }).join("");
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
      if (!ok) { DPE.notify("danger", E(T("err.fix"))); return; }
      if (outcome === "Approved" && mustReject()) { DPE.notify("danger", E(T("dec.onlyReject") || "A rejected document means this application can only be rejected.")); return; }
      if (outcome === "Rejected" && !mustReject()) { DPE.notify("danger", E(T("dec.needReason") || "Reject at least one document, or give another reason, before rejecting.")); return; }
      var details = {
        inspectorName: $.trim($("#dInspector").val()), inspectorDesig: $.trim($("#dInspDesig").val()), inspectionDate: $("#dInspDate").val(),
        opinion: $.trim($("#dOpinion").val() || ""), otherReason: outcome === "Rejected" ? $.trim($("#dOther").val() || "") : "",
        docRejections: outcome === "Rejected" ? rejectedDocs() : [],
        certNo: outcome === "Approved" ? "નં/શિક્ષણ/ખાનગી/પ્રમાણપત્ર/વશીર૬/" + (100 + Date.now() % 900) : ""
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
          $.map(DPE.masters.get("Office"), function (o) { return '<option value="' + E(o.v) + '"' + (o.v === app.routeOffice ? " selected" : "") + ">" + E(DPE.L(o)) + "</option>"; }).join("") + "</select><div class=\"invalid-feedback\" id=\"trOfficeErr\">" + E(T("tr.same")) + "</div></div>" +
          '<div class="col-12"><label class="form-label">' + E(T("tr.remarks")) + ' <span class="text-danger">*</span></label><textarea id="trRemarks" class="form-control" rows="3"></textarea><div class="invalid-feedback">' + E(T("err.required")) + "</div></div></div>",
        validate: function ($m) {
          var same = $m.find("#trDist").val() === app.routeDistrictId && $m.find("#trOffice").val() === app.routeOffice;
          $m.find("#trOffice").toggleClass("is-invalid", same);
          var noRemarks = !$.trim($m.find("#trRemarks").val());
          $m.find("#trRemarks").toggleClass("is-invalid", noRemarks);
          return !same && !noRemarks;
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
      if (!ok) { DPE.notify("danger", E(T("err.fix"))); return; }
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

    /* ---------------- events: appeal attachments ---------------- */
    $("#viewArea").on("click", ".appeal-doc-open", function () {
      var docId = $(this).closest("li").data("id");
      DPE.api.get("/api/applications/" + id + "/documents/" + docId + "/download-url").then(function (res) { window.open(res.url, "_blank"); }).catch(fail);
    });
    $("#viewArea").on("click", ".appeal-doc-remove", function () {
      var docId = $(this).closest("li").data("id");
      DPE.api.del("/api/applications/" + id + "/documents/" + docId).then(reload).catch(fail);
    });
    $("#viewArea").on("change", "#aDocInput", function () {
      var files = Array.prototype.slice.call(this.files || []), $input = $(this);
      $input.val("");
      $.each(files, function (i, file) {
        if (!/\.(pdf|jpe?g|png)$/i.test(file.name)) { DPE.notify("warning", E(T("doc.badType"))); return; }
        if (file.size > MAX_APPEAL_FILE) { DPE.notify("warning", E(T("doc.tooBig"))); return; }
        var contentType = file.type || "application/octet-stream", key = "appeal_" + Date.now() + "_" + i;
        DPE.api.post("/api/applications/" + id + "/documents/upload-url", { docKey: key, sectionKey: "Appeal", fileName: file.name, contentType: contentType, sizeBytes: file.size })
          .then(function (res) {
            return fetch(res.uploadUrl, { method: "PUT", headers: { "Content-Type": contentType }, body: file }).then(function (r) {
              if (!r.ok) throw new Error(T("err.storage", { msg: "" }));
              reload();
            });
          })
          .catch(fail);
      });
    });

    /* ---------------- events: applicant appeal ---------------- */
    $("#viewArea").on("click", "#submitAppeal", function () {
      var rep = $.trim($("#aRep").val()), grounds = $.trim($("#aGrounds").val()), ok = true;
      if (!rep) { $("#aRep").addClass("is-invalid"); ok = false; } else $("#aRep").removeClass("is-invalid");
      if (grounds.length < 10) { $("#aGrounds").addClass("is-invalid"); ok = false; } else $("#aGrounds").removeClass("is-invalid");
      if (!ok) { DPE.notify("danger", E(T("err.fix"))); return; }
      DPE.confirm({ type: "warning", title: T("appeal.confirmTitle") || T("dlg.yes"), html: E(T("appeal.confirm") || ""), ok: T("appeal.submit"), okClass: "btn-warning" }).done(function () {
        DPE.api.post("/api/applications/" + id + "/appeal", { representative: rep, grounds: grounds })
          .then(function () { reload(); DPE.notify("success", E(T("appeal.submitted")), T("appeal.submittedTitle") || ""); }).catch(fail);
      });
    });

    $(document).on("dpe:lang", render);
    load();
  });
})(jQuery);
