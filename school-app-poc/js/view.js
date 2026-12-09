/* Application details page: status, details with each section's documents (officer reviews each one), district decision, orders, appeal and head office decision. */
(function ($) {
  "use strict";
  var T = DPE.t, E = DPE.esc;
  var MAX_FILE = 2 * 1024 * 1024;

  DPE.ready(function (s) {
    var id = DPE.qs("id");
    if (!s) { window.location.href = "index.html?tab=login&next=" + encodeURIComponent("application.html?id=" + id); return; }
    var role = s.role, me = DPE.store.getUser(s.id) || {};
    var appealDocs = {}; // files picked in the appeal form, kept while the page is open
    var formState = {};  // keeps typed values across language switches
    var vStep = 0, vReached = 0; // current tab of the tab-wise view and the furthest tab opened

    function canSee(a) {
      if (!a) return false;
      if (role === "applicant") return a.userId === s.id;
      if (a.status === "draft" || a.status === "payment_pending") return false;
      if (role === "officer") return DPE.officerSees(me, a);
      if (role === "headoffice") return !!a.appeal;
      if (role === "admin") return true;
      return false;
    }
    function districtName(v) {
      return DPE.loc.dName(v) || "—";
    }
    function field(id, label, html, req) {
      return '<div class="field mb-3" data-f="' + id + '"><label class="form-label fw-semibold" for="' + id + '">' + E(label) + (req ? ' <span class="text-danger">*</span>' : "") + "</label>" +
        html + '<div class="invalid-feedback"></div></div>';
    }
    function val(id, def) { return formState[id] !== undefined ? formState[id] : (def || ""); }
    function input(id, def, type) { return '<input type="' + (type || "text") + '" id="' + id + '" class="form-control" value="' + E(val(id, def)) + '">'; }
    function area(id, def, rows) { return '<textarea id="' + id + '" class="form-control" rows="' + (rows || 3) + '">' + E(val(id, def)) + "</textarea>"; }
    function err(id, key) {
      var $f = $(".field[data-f='" + id + "']");
      $f.find("input, textarea").addClass("is-invalid");
      $f.find(".invalid-feedback").addClass("d-block").text(T(key));
      return false;
    }
    function today() { return new Date().toISOString().slice(0, 10); }

    /* ---------- document review ---------- */
    function reviewCounts(a) {
      var c = { a: 0, r: 0, p: 0 };
      $.each(DPE_FORMS.documents(a.type), function (_, d) {
        if (d.s === "pay" || !(a.docs && a.docs[d.k])) return; // the payment receipt is not reviewed
        var rv = (a.docReview || {})[d.k];
        if (rv && rv.status === "approved") c.a++; else if (rv && rv.status === "rejected") c.r++; else c.p++;
      });
      return c;
    }
    function reviewBadge(rv) {
      if (!rv) return '<span class="badge text-bg-light border text-muted">' + E(T("rev.pending")) + "</span>";
      return rv.status === "approved"
        ? '<span class="badge text-bg-success"><i class="bi bi-check-lg me-1"></i>' + E(T("rev.approved")) + "</span>"
        : '<span class="badge text-bg-danger"><i class="bi bi-x-lg me-1"></i>' + E(T("rev.rejected")) + "</span>";
    }
    /* a group's documents right under its details: view, review status and (for the district officer) approve / reject */
    function reviewDocs(a) {
      var canReview = role === "officer" && a.status === "submitted";
      return function (list) {
        list = $.grep(list || [], function (d) { return d.s !== "pay"; });
        if (!list.length) return "";
        return '<div class="review-docs"><div class="fgroup-docs-title"><i class="bi bi-paperclip me-1"></i>' + E(T("view.docs")) + '</div><div class="rev-grid">' +
          $.map(list, function (d) {
            var up = a.docs && a.docs[d.k], rv = (a.docReview || {})[d.k];
            var h = '<div class="rev-item' + (rv ? " rev-" + rv.status : "") + '" data-doc="' + d.k + '">' +
              '<div class="small fw-semibold">' + E(DPE.L(d)) + "</div>";
            if (!up) {
              h += '<div class="small text-muted mt-1"><i class="bi bi-file-earmark me-1"></i>' + E(T("doc.none")) + "</div>";
              if (canReview) h += '<div class="rev-actions d-flex gap-2 mt-2"><button type="button" class="btn btn-sm btn-outline-secondary" disabled title="' + E(T("doc.none")) + '"><i class="bi bi-check-lg me-1"></i>' + E(T("rev.approve")) + "</button>" +
                '<button type="button" class="btn btn-sm btn-outline-secondary" disabled title="' + E(T("doc.none")) + '"><i class="bi bi-x-lg me-1"></i>' + E(T("rev.reject")) + "</button></div>";
              return h + "</div>";
            }
            h += '<div class="d-flex flex-wrap align-items-center gap-2 mt-1">' +
              '<button type="button" class="btn btn-link btn-sm p-0 open-doc" data-k="' + E(d.k) + '"><i class="bi bi-file-earmark-text me-1"></i>' + E(T("doc.view")) + "</button>" + reviewBadge(rv) + "</div>";
            if (rv && rv.status === "rejected") {
              h += '<div class="rev-note"><strong>' + E(DPE.L(DPE_FORMS.DOC_REJECT_REASONS[rv.reason] || {})) + "</strong>" + (rv.remarks ? ": " + E(rv.remarks) : "") + "</div>";
            }
            if (rv) h += '<div class="small text-muted">' + E(T("rev.by", { name: rv.by, date: DPE.fmtDate(rv.at, true) })) + "</div>";
            if (canReview) {
              h += '<div class="rev-actions d-flex gap-2 mt-2">' +
                '<button type="button" class="btn btn-sm ' + (rv && rv.status === "approved" ? "btn-success" : "btn-outline-success") + ' doc-approve"><i class="bi bi-check-lg me-1"></i>' + E(T("rev.approve")) + "</button>" +
                '<button type="button" class="btn btn-sm ' + (rv && rv.status === "rejected" ? "btn-danger" : "btn-outline-danger") + ' doc-reject"><i class="bi bi-x-lg me-1"></i>' + E(T("rev.reject")) + "</button></div>";
            }
            return h + "</div>";
          }).join("") + "</div></div>";
      };
    }

    /* ---------- panels ---------- */
    /* any document rejected or any rejection reason given: the application can only be rejected */
    function mustReject(a) {
      return reviewCounts(a).r > 0 || !!$.trim(formState.dOther || "");
    }
    function districtPanel(a) {
      // the reasons for rejection are the documents rejected in the review (with their reason), plus any other reason typed here
      var rejected = $.map(a.docReview || {}, function (rv, k) { return rv.status === "rejected" && a.docs && a.docs[k] ? { k: k, rv: rv } : null; });
      var reasons = rejected.length
        ? '<ul class="list-unstyled rej-docs mb-3">' + $.map(rejected, function (x) {
            return '<li><i class="bi bi-file-earmark-x text-danger me-1"></i><strong>' + E(docLabel(a, x.k)) + "</strong> – " + E(DPE.L(DPE_FORMS.DOC_REJECT_REASONS[x.rv.reason] || {})) + (x.rv.remarks ? ": " + E(x.rv.remarks) : "") + "</li>";
          }).join("") + "</ul>"
        : '<p class="small text-muted mb-3"><i class="bi bi-check2-circle me-1"></i>' + E(T("dec.noRejectedDocs")) + "</p>";
      var c = reviewCounts(a), block = mustReject(a), r = DPE.routeOf(a);
      return '<div class="card border-primary mb-4 no-print"><div class="card-header bg-primary text-white fw-semibold d-flex flex-wrap justify-content-between align-items-center gap-2"><span><i class="bi bi-clipboard-check me-1"></i>' + E(T("view.officerPanel")) + "</span>" +
        '<button type="button" class="btn btn-sm btn-light transfer-btn"><i class="bi bi-arrow-left-right me-1"></i>' + E(T("tr.btn")) + "</button></div>" +
        '<div class="card-body"><div id="decisionAlert"></div>' +
        '<div class="alert alert-light border small py-2 mb-3"><i class="bi bi-clipboard2-check me-1"></i>' + E(T("rev.summary", { a: DPE.num(c.a), r: DPE.num(c.r), p: DPE.num(c.p) })) +
        '<span class="ms-2 text-muted">· ' + E(T("tr.now", { office: DPE.L(DPE.OFFICES[r.office]), district: districtName(r.district) })) + "</span></div>" + transferNote(a) +
        '<div class="fgroup"><div class="fgroup-head"><span class="fgroup-num">' + DPE_FORMS.numLabel(1) + '</span><div><div class="fgroup-title">' + E(T("dec.grpInspect")) + "</div></div></div>" +
        '<div class="row">' +
        '<div class="col-md-4">' + field("dInspector", T("dec.inspName"), input("dInspector", ""), true) + "</div>" +
        '<div class="col-md-4">' + field("dInspDesig", T("dec.inspDesig"), input("dInspDesig", ""), true) + "</div>" +
        '<div class="col-md-4">' + field("dInspDate", T("dec.inspDate"), input("dInspDate", today(), "date"), true) + "</div>" +
        '<div class="col-12">' + field("dOpinion", T("dec.opinion"), input("dOpinion", ""), false) + "</div>" +
        "</div></div>" +
        '<div class="fgroup"><div class="fgroup-head"><span class="fgroup-num">' + DPE_FORMS.numLabel(2) + '</span><div><div class="fgroup-title">' + E(T("dec.reasonsDocs")) + '</div><div class="fgroup-sub">' + E(T("dec.reasonsDocsSub")) + "</div></div></div>" + reasons +
        field("dOther", T("dec.other"), area("dOther", "", 2), false) + '<div class="small text-danger d-none" id="reasonErr"></div></div>' +
        '<div class="fgroup"><div class="fgroup-head"><span class="fgroup-num">' + DPE_FORMS.numLabel(3) + '</span><div><div class="fgroup-title">' + E(T("dec.grpOrder")) + '</div><div class="fgroup-sub">' + E(T("dec.outwardSub")) + "</div></div></div>" +
        '<div class="row"><div class="col-md-6">' + field("dOutward", T("dec.outward"), input("dOutward", ""), true) + "</div>" +
        '<div class="col-md-6">' + field("dOutDate", T("dec.outDate"), input("dOutDate", today(), "date"), true) + "</div></div>" +
        '<div id="blockNote" class="alert alert-danger small py-2' + (block ? "" : " d-none") + '"><i class="bi bi-slash-circle me-1"></i>' + E(T("dec.onlyReject")) + "</div>" +
        '<div class="d-flex flex-wrap gap-2 align-items-center"><button class="btn btn-success decide" data-d="approved"' + (block ? " disabled" : "") + '><i class="bi bi-eye me-1"></i>' + E(T("dec.previewApprove")) + "</button>" +
        '<button class="btn btn-danger decide" data-d="rejected"><i class="bi bi-eye me-1"></i>' + E(T("dec.previewReject")) + "</button>" +
        '<span class="small text-muted ms-md-2">' + E(T("dec.previewHint")) + "</span></div></div></div></div>";
    }

    function appealPanel(a) {
      var w = DPE_CERTS.appealWindow(a);
      var limitTxt = DPE_CERTS.d((w.closesOn || w.opensOn).toISOString());
      var h = '<div class="card border-warning mb-4 no-print"><div class="card-header bg-warning-subtle fw-semibold"><i class="bi bi-megaphone me-1"></i>' + E(T("appeal.title")) + '</div><div class="card-body">';
      if (!w.allowed) {
        h += '<p class="mb-2">' + E(T(w.rule === "after" ? "appeal.notYet" : "appeal.closed", { date: limitTxt })) + "</p>" +
          '<button class="btn btn-sm btn-outline-secondary" id="demoUnlock"><i class="bi bi-unlock me-1"></i>' + E(T("appeal.demoUnlock")) + "</button></div></div>";
        return h;
      }
      var docsList = $.map(appealDocs, function (f, k) { return '<li class="small"><i class="bi bi-paperclip me-1"></i>' + E(f.name) + ' <button type="button" class="btn btn-link btn-sm p-0 text-danger rm-appeal-doc" data-k="' + E(k) + '">' + E(T("doc.remove")) + "</button></li>"; }).join("");
      h += '<p class="mb-3">' + E(T(w.rule === "after" ? "appeal.introAfter" : "appeal.intro", { date: limitTxt })) + '</p><div id="appealAlert"></div>' +
        field("aRep", T("appeal.rep"), input("aRep", (a.data.president_name || "") + (a.data.president_name ? ", " + DPE.L({ en: "Managing trustee", gu: "મેનેજીંગ ટ્રસ્ટી" }) : "")), true) +
        field("aGrounds", T("appeal.grounds"), area("aGrounds", "", 5), true) +
        '<div class="mb-3"><label class="form-label fw-semibold">' + E(T("appeal.docs")) + '</label><ul class="list-unstyled mb-2" id="appealDocList">' + docsList + "</ul>" +
        '<label class="btn btn-sm btn-outline-primary mb-0"><i class="bi bi-upload me-1"></i>' + E(T("doc.upload")) +
        '<input type="file" class="d-none" id="appealFile" accept=".pdf,.jpg,.jpeg,.png"></label><div class="small text-danger" id="appealFileErr"></div></div>' +
        '<button class="btn btn-warning fw-semibold" id="submitAppeal"><i class="bi bi-send me-1"></i>' + E(T("appeal.submit")) + "</button></div></div>";
      return h;
    }

    function headPanel(a) {
      return '<div class="card border-primary mb-4 no-print"><div class="card-header bg-primary text-white fw-semibold"><i class="bi bi-bank me-1"></i>' + E(T("ho.panel")) + "</div>" +
        '<div class="card-body"><div id="hoAlert"></div><div class="row">' +
        '<div class="col-md-4">' + field("hDate", T("ho.hearingDate"), input("hDate", today(), "date"), true) + "</div>" +
        '<div class="col-md-8">' + field("hTrustRep", T("ho.trustRep"), input("hTrustRep", a.appeal.rep), true) + "</div>" +
        '<div class="col-12">' + field("hDistRep", T("ho.distRep"), input("hDistRep", ""), true) + "</div>" +
        '<div class="col-12">' + field("hTrustSub", T("ho.trustSub"), area("hTrustSub", a.appeal.grounds, 3), true) + "</div>" +
        '<div class="col-12">' + field("hDistSub", T("ho.distSub"), area("hDistSub", "", 3), true) + "</div>" +
        '<div class="col-12">' + field("hFindings", T("ho.findings"), area("hFindings", "", 4), true) + "</div></div>" +
        '<div class="d-flex gap-2"><button class="btn btn-success ho-decide" data-d="approved"><i class="bi bi-check-lg me-1"></i>' + E(T("ho.approve")) + "</button>" +
        '<button class="btn btn-danger ho-decide" data-d="rejected"><i class="bi bi-x-lg me-1"></i>' + E(T("ho.reject")) + "</button></div></div></div>";
    }

    function certCard(a) {
      var items = [];
      if (a.decision) items.push({ kind: "district", title: DPE_CERTS.docTitle(a, "district"), no: a.decision.orderNo, at: a.decision.at, ok: a.decision.status === "approved" });
      if (a.appeal && a.appeal.decision) items.push({ kind: "appeal", title: DPE_CERTS.docTitle(a, "appeal"), no: a.appeal.decision.orderNo, at: a.appeal.decision.at, ok: a.appeal.decision.status === "approved" });
      var h = "";
      if (!items.length) return '<p class="small text-muted mb-0">' + E(T("cert.none")) + "</p>";
      $.each(items, function (_, it) {
        h += '<div class="d-flex justify-content-between align-items-center gap-2 mb-2"><div><i class="bi ' + (it.ok ? "bi-patch-check text-success" : "bi-file-earmark-x text-danger") + ' me-1"></i>' +
          '<span class="fw-semibold">' + E(it.title) + '</span><div class="small text-muted">' + E(it.no) + " · " + E(DPE_CERTS.d(it.at)) + "</div></div>" +
          '<a class="btn btn-sm btn-primary flex-shrink-0" href="certificate.html?id=' + encodeURIComponent(a.id) + "&doc=" + it.kind + '"><i class="bi bi-printer me-1"></i>' + E(T("cert.view")) + "</a></div>";
      });
      return h;
    }

    function appealInfo(a) {
      if (!a.appeal) return "";
      var ap = a.appeal;
      var docs = $.map(ap.docs || {}, function (f, k) { return '<li><button class="btn btn-link btn-sm p-0 open-appeal-doc" data-k="' + E(k) + '"><i class="bi bi-paperclip me-1"></i>' + E(f.name) + "</button></li>"; }).join("");
      return '<div class="small"><dl class="row mb-0"><dt class="col-5">' + E(T("appeal.no")) + '</dt><dd class="col-7">' + E(ap.no) + "</dd>" +
        '<dt class="col-5">' + E(T("appeal.filedOn")) + '</dt><dd class="col-7">' + E(DPE.fmtDate(ap.at, true)) + "</dd>" +
        '<dt class="col-5">' + E(T("ho.trustRep")) + '</dt><dd class="col-7">' + E(ap.rep) + "</dd></dl>" +
        '<div class="fw-semibold mt-2">' + E(T("appeal.grounds")) + '</div><p class="mb-1" style="white-space:pre-wrap">' + E(ap.grounds) + "</p>" +
        (docs ? '<ul class="list-unstyled mb-0">' + docs + "</ul>" : "") + "</div>";
    }
    function appealCard(a) {
      return a.appeal ? '<div class="card view-section mb-4"><div class="card-header fw-semibold">' + E(T("appeal.section")) + '</div><div class="card-body">' + appealInfo(a) + "</div></div>" : "";
    }

    /* right-hand panel with tabs: application details, orders, payment, history (and the appeal when there is one) */
    var sideTab = null; // tabs always show; a tab's content opens on click and closes on a second click (hidden by default)
    function sidePanelParts(a) { sidePanel(a); return lastParts; }
    var lastParts = {};
    function sidePanel(a) {
      var pay = a.payment
        ? '<dl class="row small mb-0"><dt class="col-5">' + E(T("pay.amount")) + '</dt><dd class="col-7">₹ ' + E(DPE.num(a.payment.amount)) + "</dd>" +
          '<dt class="col-5">' + E(T("pay.txn")) + '</dt><dd class="col-7 text-break">' + E(a.payment.txnId) + "</dd>" +
          '<dt class="col-5">' + E(T("pay.method")) + '</dt><dd class="col-7">' + E(T("pay." + a.payment.method)) + "</dd>" +
          '<dt class="col-5">' + E(T("view.paidOn")) + '</dt><dd class="col-7">' + E(DPE.fmtDate(a.payment.paidAt, true)) + "</dd></dl>" +
          '<a class="btn btn-sm btn-outline-primary mt-2" href="receipt.html?id=' + encodeURIComponent(a.id) + '"><i class="bi bi-receipt me-1"></i>' + E(T("rc.view")) + "</a>"
        : '<p class="small text-muted mb-0">' + E(T("view.notPaid")) + " (₹ " + E(DPE.num(a.fee || 0)) + ")</p>";
      var hist = '<ul class="list-unstyled small mb-0 timeline">' + $.map(a.history || [], function (ev) {
        return "<li><strong>" + E(T("hist." + ev.event)) + "</strong><br><span class='text-muted'>" + E(DPE.fmtDate(ev.at, true)) + " · " + E(ev.by || "") + "</span>" +
          (ev.note ? "<br><span class='text-break'>" + E(ev.note) + "</span>" : "") + "</li>";
      }).join("") + "</ul>";
      var details = '<dl class="row small mb-0 side-dl">' +
        '<dt class="col-5">' + E(T("col.appNo")) + '</dt><dd class="col-7 text-break">' + E(a.appNo) + "</dd>" +
        '<dt class="col-5">' + E(T("col.type")) + '</dt><dd class="col-7">' + E(T("type." + a.type)) + "</dd>" +
        '<dt class="col-5">' + E(T("col.school")) + '</dt><dd class="col-7">' + E(a.data.school_name || "—") + "</dd>" +
        '<dt class="col-5">' + E(T("col.applicant")) + '</dt><dd class="col-7">' + E(a.data.trust_name || "—") + "</dd>" +
        '<dt class="col-5">' + E(T("col.district")) + '</dt><dd class="col-7">' + E(districtName(a.data.district)) + "</dd>" +
        '<dt class="col-5">' + E(T("col.submitted")) + '</dt><dd class="col-7">' + E(DPE.fmtDate(a.submittedAt, true) || "—") + "</dd>" +
        '<dt class="col-5">' + E(T("col.status")) + '</dt><dd class="col-7">' + DPE.statusBadge(a.status) + "</dd></dl>";
      lastParts = { pay: pay, hist: hist };
      var nOrders = (a.decision ? 1 : 0) + (a.appeal && a.appeal.decision ? 1 : 0);
      var tabs = [
        { k: "details", icon: "bi-info-circle", label: T("side.details"), body: details },
        { k: "orders", icon: "bi-award", label: T("side.orders"), body: certCard(a), badge: nOrders },
        { k: "payment", icon: "bi-credit-card", label: T("side.payment"), body: pay },
        { k: "history", icon: "bi-clock-history", label: T("side.history"), body: hist }
      ];
      if (role === "officer" && a.status === "submitted" || (a.transfers || []).length) tabs.push({ k: "transfer", icon: "bi-arrow-left-right", label: T("tr.tab"), body: transferTab(a), badge: (a.transfers || []).length });
      var showAppeal = a.appeal && !(role === "headoffice" && a.status === "appeal_submitted");
      if (showAppeal) tabs.splice(2, 0, { k: "appeal", icon: "bi-megaphone", label: T("side.appeal"), body: appealInfo(a) });
      if (sideTab && !$.grep(tabs, function (x) { return x.k === sideTab; }).length) sideTab = null;
      var cur = sideTab ? $.grep(tabs, function (x) { return x.k === sideTab; })[0] : null;
      return '<div class="side-panel' + (cur ? " is-open" : "") + '"><ul class="nav info-tabs" role="tablist">' + $.map(tabs, function (x) {
          var on = x.k === sideTab;
          return '<li class="nav-item"><button type="button" class="nav-link' + (on ? " active" : "") + '" data-side="' + x.k + '" aria-expanded="' + on + '" title="' + E(T(on ? "info.hideTab" : "info.showTab")) + '">' +
            '<i class="bi ' + x.icon + '"></i><span class="side-tab-label">' + E(x.label) + "</span>" + (x.badge ? '<span class="badge rounded-pill text-bg-success ms-1">' + E(DPE.num(x.badge)) + "</span>" : "") +
            '<i class="bi ' + (on ? "bi-chevron-up" : "bi-chevron-down") + ' tab-chev"></i></button></li>';
        }).join("") + "</ul>" +
        (cur ? '<div class="info-tab-body">' + cur.body + "</div>" : "") + "</div>";
    }

    /* where the file is now, and every transfer so far */
    function transferNote(a) {
      var t = (a.transfers || []).slice(-1)[0];
      return t ? '<div class="alert alert-warning small py-2 mb-3"><i class="bi bi-arrow-left-right me-1"></i>' + E(T("tr.from", { office: DPE.L(DPE.OFFICES[t.from.office]), district: districtName(t.from.district), date: DPE.fmtDate(t.at, true) })) + (t.remarks ? ": " + E(t.remarks) : "") + "</div>" : "";
    }
    function transferTab(a) {
      var r = DPE.routeOf(a);
      var list = $.map(a.transfers || [], function (t) {
        return "<li class='mb-2'><strong>" + E(DPE.L(DPE.OFFICES[t.from.office])) + ", " + E(districtName(t.from.district)) + " → " + E(DPE.L(DPE.OFFICES[t.to.office])) + ", " + E(districtName(t.to.district)) + "</strong><br><span class='text-muted'>" +
          E(DPE.fmtDate(t.at, true)) + " · " + E(t.by) + "</span>" + (t.remarks ? "<br>" + E(t.remarks) : "") + "</li>";
      }).join("");
      return '<p class="small mb-2"><i class="bi bi-geo-alt me-1"></i>' + E(T("tr.now", { office: DPE.L(DPE.OFFICES[r.office]), district: districtName(r.district) })) + "</p>" +
        (list ? '<ul class="list-unstyled small mb-3 timeline">' + list + "</ul>" : '<p class="small text-muted">' + E(T("tr.none")) + "</p>") +
        (role === "officer" && a.status === "submitted" ? '<button type="button" class="btn btn-primary btn-sm transfer-btn"><i class="bi bi-arrow-left-right me-1"></i>' + E(T("tr.title")) + "</button>" : "");
    }
    /* in-place bar above the form tabs: hint, document counts and the details/orders/payment/history tabs; shown or hidden on click */
    function infoBar(a) {
      // application details, orders, payment, history and transfer: the tabs always show, each tab's content opens on click
      return '<div class="card page-card mb-4 info-bar no-print">' + sidePanel(a) + "</div>";
    }

    /* ---------- status progress bar: where the application is now ---------- */
    function statusStages(a) {
      var st = a.status, dec = a.decision, ap = a.appeal;
      var list = [
        { label: T("st.filled"), icon: "bi-file-earmark-text", state: "done" },
        { label: T("st.paid"), icon: "bi-credit-card", state: a.payment ? "done" : "active" },
        { label: T("st.process"), icon: "bi-hourglass-split", state: dec ? "done" : st === "submitted" ? "active" : "" },
        dec ? { label: T(dec.status === "approved" ? "st.approved" : "st.rejected"), icon: dec.status === "approved" ? "bi-patch-check" : "bi-x-lg", state: dec.status === "approved" ? "done" : "rejected" }
          : { label: T("st.decision"), icon: "bi-award", state: "" }
      ];
      if (dec && dec.status === "rejected") {
        list.push({ label: T("st.appealFiled"), icon: "bi-megaphone", state: ap ? "done" : "" });
        list.push({ label: T("st.appealHearing"), icon: "bi-people", state: ap && ap.decision ? "done" : st === "appeal_submitted" ? "active" : "" });
        list.push(ap && ap.decision
          ? { label: T(ap.decision.status === "approved" ? "st.appealApproved" : "st.appealRejected"), icon: ap.decision.status === "approved" ? "bi-patch-check" : "bi-x-lg", state: ap.decision.status === "approved" ? "done" : "rejected" }
          : { label: T("st.appealDecision"), icon: "bi-award", state: "" });
      }
      var now = null;
      $.each(list, function (_, x) { if (x.state) now = x; });
      return '<ol class="stepper status-stepper mt-3">' + $.map(list, function (x, i) {
        var dot = x.state === "done" ? '<i class="bi ' + (x.icon === "bi-patch-check" ? "bi-patch-check" : "bi-check-lg") + '"></i>' : x.state === "rejected" ? '<i class="bi bi-x-lg"></i>' : '<i class="bi ' + x.icon + '"></i>';
        return '<li class="stepper-item ' + x.state + (x.state === "done" && i < list.length - 1 && list[i + 1].state === "rejected" ? " line-red" : "") + '"><div class="step-pill" aria-current="' + (x.state === "active" ? "step" : "false") + '"><span class="stepper-dot">' + dot + "</span>" +
          '<span class="stepper-label">' + E(x.label) + "</span></div></li>";
      }).join("") + "</ol>" + (now ? '<div class="d-md-none small fw-semibold mt-2 status-now status-' + now.state + '">' + E(T("st.now")) + ": " + E(now.label) + "</div>" : "");
    }

    /* ---------- tab-wise view: same tabs as the form, then the full application, then (for the decision maker) the final decision ---------- */
    function viewSteps(a) {
      var list = $.map(DPE_FORMS.sections(a.type), function (sec) { return { kind: "section", section: sec }; });
      list.push({ kind: "decl" }, { kind: "preview" });
      if ((role === "officer" && a.status === "submitted") || (role === "headoffice" && a.status === "appeal_submitted")) list.push({ kind: "decision" });
      else if (a.decision) list.push({ kind: "result" }); // decided: the last step shows Approved or Rejected
      return list;
    }
    function resultKey(a) { return a.status === "appeal_approved" ? "st.appealApproved" : a.status === "appeal_rejected" ? "st.appealRejected" : a.decision && a.decision.status === "approved" ? "st.approved" : "st.rejected"; }
    function vLabel(x) {
      if (x.kind === "section") return DPE.L(x.section);
      if (x.kind === "result") return T(resultKey(DPE.store.getApp(id)));
      return T(x.kind === "decl" ? "decl.title" : x.kind === "preview" ? "view.previewTab" : "view.decisionTab");
    }
    function previewIndex(steps) { for (var i = 0; i < steps.length; i++) if (steps[i].kind === "preview") return i; return 0; }
    function tabsCard(a) {
      var steps = viewSteps(a);
      vStep = Math.min(vStep, steps.length - 1);
      vReached = Math.max(vReached, vStep);
      // once decided, every step is done (green), with the decision as the last step
      var decided = steps[steps.length - 1].kind === "result";
      var st = $.map(steps, function (x, i) { return decided ? (i === vStep ? "done current" : "done") : i === vStep ? "active" : i <= vReached && x.kind !== "decision" ? "done" : "todo"; });
      var pills = $.map(steps, function (x, i) {
        var done = /^done/.test(st[i]);
        var cls = " " + st[i] + (done && /^done/.test(st[i + 1] || "") ? " line-done" : "") + (st[i + 1] === "active" ? " line-active" : "");
        return '<li class="stepper-item' + cls + (x.kind === "decision" ? " decision-step" : "") + '"><button type="button" class="step-pill v-pill" data-step="' + i + '" title="' + E(vLabel(x)) + '"' + (i === vStep ? ' aria-current="step"' : "") + ">" +
          '<span class="stepper-dot">' + (x.kind === "decision" ? '<i class="bi bi-hammer"></i>' : x.kind === "result" ? '<i class="bi ' + (/rejected/.test(resultKey(a)) ? "bi-x-lg" : "bi-patch-check") + '"></i>' : done ? '<i class="bi bi-check-lg"></i>' : DPE_FORMS.numLabel(i + 1)) + "</span>" +
          '<span class="stepper-label">' + E(vLabel(x)) + "</span></button></li>";
      }).join("");
      var cur = steps[vStep], body = "";
      if (cur.kind === "section") {
        body = DPE_FORMS.renderReadonly(a, { only: cur.section.id, docs: reviewDocs(a) });
      } else if (cur.kind === "decl") {
        body = DPE_FORMS.declReadonly(a, reviewDocs(a)) || '<p class="text-muted mb-0">' + E(T("view.noDecl")) + "</p>";
      } else if (cur.kind === "result") {
        body = resultBody(a);
      } else if (cur.kind === "preview") {
        body = '<p class="small text-muted mb-3"><i class="bi bi-eye me-1"></i>' + E(T(steps[steps.length - 1].kind === "decision" ? "view.fullAppIntroDecide" : "view.fullAppIntro")) + "</p>" +
          DPE_FORMS.renderReadonly(a, { decl: true, docs: reviewDocs(a), head: function (sec, si) { return '<button type="button" class="btn btn-sm btn-outline-primary v-pill" data-step="' + si + '"><i class="bi bi-box-arrow-up-right me-1"></i>' + E(T("view.openTab")) + "</button>"; } });
      } else {
        body = (role === "officer" ? districtPanel(a) : appealCard(a) + headPanel(a));
      }
      var last = vStep === steps.length - 1, next = steps[vStep + 1];
      var nextLabel = next ? (next.kind === "decision" ? T("view.goDecision") : next.kind === "preview" ? T("view.previewTab") : next.kind === "decl" ? T("decl.title") : next.kind === "result" ? vLabel(next) : T("btn.next")) : "";
      return '<div class="card page-card mb-4" id="viewTabs"><div class="card-body p-4">' +
        '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2"><div><h2 class="h5 fw-bold text-primary mb-0"><i class="bi bi-ui-checks me-1"></i>' + E(T("view.formTitle")) + "</h2>" +
        '<div class="small text-muted mt-1">' + E(T("type." + a.type)) + " · " + E(T("col.appNo")) + ": <strong>" + E(a.appNo) + "</strong> · " + E(a.data.school_name || "") + "</div></div>" +
        '<div class="text-end">' + DPE.statusBadge(a.status) + '<div class="small text-muted mt-1">' + E(T("apply.step", { n: vStep + 1, total: steps.length })) + "</div></div></div>" +
        '<nav aria-label="Tabs"><ol class="stepper form-steps">' + pills + "</ol></nav>" +
        '<div class="stepper-meta mt-2"><span class="fw-semibold text-primary small" id="stepCurrent">' + E(vLabel(cur)) + "</span></div>" +
        '<hr class="my-3"><div class="view-tab-body">' + body + "</div>" +
        '<div class="d-flex flex-wrap gap-2 justify-content-between mt-3 no-print">' +
        '<button type="button" class="btn btn-outline-primary v-prev"' + (vStep === 0 ? " disabled" : "") + '><i class="bi bi-arrow-left me-1"></i>' + E(T("btn.prev")) + "</button>" +
        (last ? "" : '<button type="button" class="btn ' + (next.kind === "decision" ? "btn-success" : "btn-primary") + ' px-4 v-next">' + E(nextLabel) + '<i class="bi bi-arrow-right ms-1"></i></button>') +
        "</div></div></div>";
    }
    /* the last step of a decided application: who decided, the outward number, the inspection and the reasons */
    function resultBody(a) {
      var dec = a.decision, ok = dec.status === "approved";
      function row(k, v) { return v ? '<tr><th class="view-label">' + E(T(k)) + "</th><td>" + E(v) + "</td></tr>" : ""; }
      var rej = $.map(dec.docRejections || [], function (r) { return "<li>" + E(docLabel(a, r.k)) + " – <strong>" + E(DPE.L(DPE_FORMS.DOC_REJECT_REASONS[r.reason] || {})) + "</strong>" + (r.remarks ? ": " + E(r.remarks) : "") + "</li>"; }).join("");
      return '<div class="alert ' + (ok ? "alert-success" : "alert-danger") + ' d-flex align-items-center gap-2"><i class="bi ' + (ok ? "bi-patch-check-fill" : "bi-x-circle-fill") + ' fs-4"></i><div><div class="fw-bold">' + E(T(resultKey(a))) + "</div>" +
        '<div class="small">' + E(DPE.fmtDate(dec.at, true)) + " · " + E(dec.by) + "</div></div></div>" +
        '<div class="card view-section mb-3"><div class="card-body p-0"><table class="table table-sm mb-0 view-table"><tbody>' +
        row("dec.outward", dec.orderNo) + row("dec.outDate", dec.outwardDate ? DPE.fmtDate(dec.outwardDate) : "") +
        row("dec.inspName", dec.inspectorName || dec.inspector) + row("dec.inspDesig", dec.inspectorDesig) + row("dec.inspDate", DPE.fmtDate(dec.inspectionDate)) +
        row("dec.opinion", dec.opinion) + row("dec.other", dec.otherReason) + "</tbody></table></div></div>" +
        (rej ? '<div class="alert alert-light border small"><div class="fw-semibold mb-1">' + E(T("view.rejectedDocs")) + '</div><ul class="mb-0 ps-3">' + rej + "</ul></div>" : "") +
        '<div class="card view-section"><div class="card-body">' + certCard(a) + "</div></div>";
    }
    function decisionSummary(a) {
      var rejected = $.map(a.docReview || {}, function (rv, k) { return rv.status === "rejected" && a.docs && a.docs[k] ? { k: k, rv: rv } : null; });
      if (!rejected.length) return "";
      return '<div class="alert alert-danger small"><div class="fw-semibold mb-1"><i class="bi bi-file-earmark-x me-1"></i>' + E(T("view.rejectedDocs")) + '</div><ul class="mb-0 ps-3">' +
        $.map(rejected, function (x) { return "<li>" + E(docLabel(a, x.k)) + " – <strong>" + E(DPE.L(DPE_FORMS.DOC_REJECT_REASONS[x.rv.reason] || {})) + "</strong>" + (x.rv.remarks ? ": " + E(x.rv.remarks) : "") + "</li>"; }).join("") + "</ul></div>";
    }
    function goTab(i) {
      var a = DPE.store.getApp(id), steps = viewSteps(a);
      i = Math.max(0, Math.min(steps.length - 1, i));
      if (steps[i].kind === "decision" && vReached < previewIndex(steps)) {
        DPE.notify("warning", E(T("view.previewFirst")));
        return;
      }
      keepState();
      vStep = i; render();
      $("html, body").animate({ scrollTop: $("#viewTabs").offset().top - 80 }, 200);
    }

    /* orders and certificates, always in view once there is a decision */
    function ordersCard(a) {
      if (!a.decision) return "";
      var last = a.appeal && a.appeal.decision ? a.appeal.decision : a.decision, ok = last.status === "approved";
      return '<div class="card page-card mb-4 orders-card ' + (ok ? "is-ok" : "is-rej") + '"><div class="card-body p-3 p-md-4">' +
        '<h2 class="h6 fw-bold mb-3"><i class="bi bi-award me-1"></i>' + E(T("view.ordersTitle")) + ' <span class="ms-1">' + DPE.statusBadge(a.status) + "</span></h2>" + certCard(a) + "</div></div>";
    }
    /* a card that opens and closes on click (applicant view) */
    var openSecs = null;
    function collCard(key, icon, title, body) {
      var isOpen = !!openSecs[key];
      return '<div class="card view-section collapsible mb-4' + (isOpen ? " is-open" : "") + '" data-sec="' + key + '"><button type="button" class="card-header sec-toggle fw-bold d-flex justify-content-between align-items-center gap-2 w-100 text-start border-0" aria-expanded="' + isOpen + '">' +
        '<span><i class="bi ' + icon + ' me-2"></i>' + E(title) + '</span><i class="bi ' + (isOpen ? "bi-chevron-up" : "bi-chevron-down") + '"></i></button>' +
        (isOpen ? '<div class="card-body">' + body + "</div>" : "") + "</div>";
    }
    function allSecKeys(a) {
      var keys = $.map(DPE_FORMS.sections(a.type), function (x) { return x.id; });
      if (a.appeal) keys.push("x-appeal");
      keys.push("x-payment", "x-history");
      return keys;
    }
    /* applicant: status bar, orders, then every section of the application as a card that opens and closes */
    function applicantView(a) {
      if (!openSecs) { openSecs = {}; openSecs[DPE_FORMS.sections(a.type)[0].id] = true; }
      var h = '<div class="card page-card mb-4"><div class="card-body p-3 p-md-4">' +
        '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2"><div class="small text-muted">' + E(T("type." + a.type)) + " · " + E(T("col.appNo")) + ": <strong>" + E(a.appNo) + "</strong>" + (a.data.school_name ? " · " + E(a.data.school_name) : "") + "</div>" + DPE.statusBadge(a.status) + "</div>" +
        '<div class="status-track mt-2">' + statusStages(a) + "</div>" +
        (a.status === "payment_pending" ? '<div class="mt-3"><a class="btn btn-sm btn-warning" href="payment.html?id=' + encodeURIComponent(a.id) + '">' + E(T("btn.pay")) + "</a></div>" : "") +
        "</div></div>";
      h += ordersCard(a);
      if (a.status === "rejected" && !a.appeal) h += appealPanel(a);
      var keys = allSecKeys(a), nOpen = $.grep(keys, function (k) { return openSecs[k]; }).length;
      h += '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3"><h2 class="h5 fw-bold text-primary mb-0"><i class="bi bi-ui-checks me-1"></i>' + E(T("view.formTitle")) + "</h2>" +
        '<button type="button" class="btn btn-sm btn-outline-primary sec-all" data-open="' + (nOpen < keys.length ? 1 : 0) + '"><i class="bi ' + (nOpen < keys.length ? "bi-arrows-expand" : "bi-arrows-collapse") + ' me-1"></i>' + E(T(nOpen < keys.length ? "view.expandAll" : "view.collapseAll")) + "</button></div>";
      h += DPE_FORMS.renderReadonly(a, { decl: true, docs: reviewDocs(a), open: function (sec) { return !!openSecs[sec.id]; } });
      var side = sidePanelParts(a);
      if (a.appeal) h += collCard("x-appeal", "bi-megaphone", T("side.appeal"), appealInfo(a));
      h += collCard("x-payment", "bi-credit-card", T("side.payment"), side.pay);
      h += collCard("x-history", "bi-clock-history", T("side.history"), side.hist);
      return h;
    }

    /* ---------- page ---------- */
    function render() {
      var a = DPE.store.getApp(id);
      if (!canSee(a)) { $("#viewArea").html('<div class="alert alert-danger">' + E(T("view.notFound")) + "</div>"); return; }
      var back = DPE.homeFor(role);

      var h = '<div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3 no-print">' +
        '<a href="' + back + '" class="btn btn-sm btn-outline-primary"><i class="bi bi-arrow-left me-1"></i>' + E(T("view.back")) + "</a>" +
        '<button class="btn btn-sm btn-outline-secondary" onclick="window.print()"><i class="bi bi-printer me-1"></i>' + E(T("view.print")) + "</button></div>";
      if (role === "applicant") h += applicantView(a);
      else h += infoBar(a) + tabsCard(a);
      $("#viewArea").html(h);
    }

    function keepState() {
      $("#viewArea").find("input[id], textarea[id]").not("[type=file], .reason-cb").each(function () { formState[this.id] = $(this).val(); });
      if ($("#viewArea .reason-cb").length) formState.reasons = $("#viewArea .reason-cb:checked").map(function () { return Number(this.value); }).get();
    }
    function fail() { return function (m) { $("button").prop("disabled", false); DPE.notify("danger", E(m && m.message ? m.message : T("err.storage", { msg: m }))); }; }
    function docLabel(a, k) { var d = $.grep(DPE_FORMS.documents(a.type), function (x) { return x.k === k; })[0]; return d ? DPE.L(d) : k; }
    function saveReview(k, rv) {
      return DPE.store.update(function (db) {
        var a = $.grep(db.applications, function (x) { return x.id === id; })[0];
        if (!a || a.status !== "submitted") throw new Error(T("view.notFound"));
        a.docReview = a.docReview || {};
        a.docReview[k] = $.extend({ at: DPE.now(), by: s.name, byId: s.id }, rv);
      });
    }

    /* ---------- events ---------- */
    $("#viewArea").on("input change", "input, textarea", function () {
      $(this).removeClass("is-invalid").closest(".field").find(".invalid-feedback").removeClass("d-block");
    });
    $("#viewArea").on("click", ".sec-toggle", function () { var k = $(this).closest(".view-section").data("sec"); keepState(); openSecs[k] = !openSecs[k]; render(); });
    $("#viewArea").on("click", ".sec-all", function () { var o = $(this).data("open") === 1; keepState(); $.each(allSecKeys(DPE.store.getApp(id)), function (_, k) { openSecs[k] = o; }); render(); });
    $("#viewArea").on("click", ".open-doc", function () { DPE.openDataUrl(DPE.store.getApp(id).docs[$(this).data("k")].data); });
    $("#viewArea").on("click", ".open-appeal-doc", function () { DPE.openDataUrl(DPE.store.getApp(id).appeal.docs[$(this).data("k")].data); });

    $("#viewArea").on("click", "[data-side]", function () { keepState(); var k = $(this).data("side"); sideTab = sideTab === k ? null : k; render(); });
    $("#viewArea").on("click", ".v-pill", function () { goTab(Number($(this).data("step"))); });
    $("#viewArea").on("click", ".v-prev", function () { goTab(vStep - 1); });
    $("#viewArea").on("click", ".v-next", function () { goTab(vStep + 1); });

    // District officer: approve or reject a single document
    $("#viewArea").on("click", ".sig-view", function () { var a = DPE.store.getApp(id), f = a && a.docs && a.docs[$(this).data("k")]; if (f && f.data) DPE.openDataUrl(f.data); });
    $("#viewArea").on("click", ".doc-approve", function () {
      keepState();
      var k = $(this).closest(".rev-item").data("doc"), a = DPE.store.getApp(id);
      saveReview(k, { status: "approved", reason: null, remarks: "" }).done(function () {
        render();
        DPE.notify("success", E(T("rev.docApproved", { doc: docLabel(a, k) })), T("rev.approvedTitle"), 1500);
      }).fail(fail());
    });
    $("#viewArea").on("click", ".doc-reject", function () {
      keepState();
      var k = $(this).closest(".rev-item").data("doc"), a = DPE.store.getApp(id), cur = (a.docReview || {})[k] || {};
      var opts = $.map(DPE_FORMS.DOC_REJECT_REASONS, function (r, i) { return '<option value="' + i + '"' + (cur.status === "rejected" && cur.reason === i ? " selected" : "") + ">" + E(DPE.L(r)) + "</option>"; }).join("");
      DPE.dialog({
        type: "danger", title: T("rev.rejectTitle"), cancel: T("dlg.cancel"), ok: T("rev.rejectOk"),
        html: '<p class="small text-muted mb-3"><i class="bi bi-file-earmark-text me-1"></i>' + E(docLabel(a, k)) + "</p>",
        body: '<div class="mb-3"><label class="form-label fw-semibold" for="rvReason">' + E(T("rev.reason")) + ' <span class="text-danger">*</span></label>' +
          '<select id="rvReason" class="form-select"><option value="">' + E(T("choose")) + "</option>" + opts + '</select><div class="invalid-feedback">' + E(T("err.required")) + "</div></div>" +
          '<div><label class="form-label fw-semibold" for="rvRemarks">' + E(T("rev.remarks")) + ' <span class="text-danger">*</span></label>' +
          '<textarea id="rvRemarks" class="form-control" rows="3" placeholder="' + E(T("rev.remarksPh")) + '">' + E(cur.status === "rejected" ? cur.remarks || "" : "") + '</textarea><div class="invalid-feedback">' + E(T("err.required")) + "</div></div>",
        validate: function ($m) {
          var ok = true;
          $m.find("#rvReason").toggleClass("is-invalid", !$m.find("#rvReason").val()); if (!$m.find("#rvReason").val()) ok = false;
          var rm = $.trim($m.find("#rvRemarks").val());
          $m.find("#rvRemarks").toggleClass("is-invalid", !rm); if (!rm) ok = false;
          return ok;
        }
      }).done(function ($m) {
        var reason = Number($m.find("#rvReason").val()), remarks = $.trim($m.find("#rvRemarks").val());
        saveReview(k, { status: "rejected", reason: reason, remarks: remarks }).done(function () {
          render();
          DPE.notify("danger", E(T("rev.docRejected", { doc: docLabel(a, k) })), T("rev.rejectedTitle"));
        }).fail(fail());
      });
    });

    // District officer decision: outward number, then a preview of the order, then approve / reject
    function refreshBlock() {
      keepState();
      var block = mustReject(DPE.store.getApp(id));
      $(".decide[data-d=approved]").prop("disabled", block);
      $("#blockNote").toggleClass("d-none", !block);
    }
    $("#viewArea").on("change input", "#dOther", refreshBlock);
    function buildDecision(a, decision, seq) {
      return {
        status: decision, at: DPE.now(), by: s.name, byId: s.id, office: me.office || DPE.routeOf(a).office,
        inspector: $.trim(formState.dInspector) + ($.trim(formState.dInspDesig || "") ? ", " + $.trim(formState.dInspDesig) : ""),
        inspectorName: $.trim(formState.dInspector), inspectorDesig: $.trim(formState.dInspDesig || ""), inspectionDate: formState.dInspDate,
        opinion: $.trim(formState.dOpinion || ""), // empty = standard wording, shown in the reader's language
        reasons: [], otherReason: decision === "rejected" ? $.trim(formState.dOther || "") : "",
        orderNo: $.trim(formState.dOutward), outwardDate: formState.dOutDate,
        certNo: decision === "approved" ? "નં/શિક્ષણ/ખાનગી/પ્રમાણપત્ર/વશીર૬/" + seq : "",
        // documents the officer rejected, listed in the rejection order
        docRejections: decision === "rejected" ? $.map(a.docReview || {}, function (rv, k) {
          return rv.status === "rejected" && a.docs && a.docs[k] ? { k: k, reason: rv.reason, remarks: rv.remarks } : null;
        }) : []
      };
    }
    $("#viewArea").on("click", ".decide", function () {
      keepState();
      var decision = $(this).data("d"), ok = true;
      if (!$.trim(formState.dInspector)) ok = err("dInspector", "err.required");
      if (!$.trim(formState.dInspDesig)) ok = err("dInspDesig", "err.required");
      if (!formState.dInspDate) ok = err("dInspDate", "err.required");
      if (!$.trim(formState.dOutward)) ok = err("dOutward", "err.required");
      if (!formState.dOutDate) ok = err("dOutDate", "err.required");
      var cur = DPE.store.getApp(id), counts = reviewCounts(cur);
      if (decision === "approved" && mustReject(cur)) { refreshBlock(); DPE.notify("danger", E(T("dec.onlyReject"))); return; }
      if (decision === "rejected" && !$.trim(formState.dOther) && !counts.r) {
        $("#reasonErr").removeClass("d-none").text(T("dec.needReason"));
        ok = false;
      }
      if (!ok) { var $bad = $("#viewArea .is-invalid, #reasonErr:visible").first(); if ($bad.length) $("html, body").animate({ scrollTop: $bad.offset().top - 120 }, 200); return; }
      var approve = decision === "approved";
      var warn = counts.p ? '<div class="alert alert-warning small py-2 mb-2"><i class="bi bi-hourglass-split me-1"></i>' + E(T("dec.warnPending", { n: DPE.num(counts.p) })) + "</div>" : "";
      // the order exactly as it will be issued, before anything is saved
      var temp = $.extend(true, {}, cur);
      temp.decision = buildDecision(cur, decision, "…");
      temp.status = decision;
      var orderHtml = DPE.inLang("gu", function () { return DPE_CERTS.render(temp, "district", DPE.store.db.users || []); });
      DPE.dialog({
        type: approve ? "success" : "danger", size: "xl", cancel: T("dec.backEdit"),
        title: T(approve ? "dec.previewApproveTitle" : "dec.previewRejectTitle"),
        html: '<p class="small mb-2">' + E(T(approve ? "dec.confirmApprove" : "dec.confirmReject", { school: cur.data.school_name || cur.appNo })) + "</p>" + warn,
        body: '<div class="order-preview lang-gu">' + orderHtml + "</div>",
        ok: T(approve ? "dec.approveOk" : "dec.rejectOk"), okClass: approve ? "btn-success" : "btn-danger"
      }).done(function () { saveDecision(decision); });
    });
    function saveDecision(decision) {
      $(".decide").prop("disabled", true);
      DPE.store.update(function (db) {
        var a = $.grep(db.applications, function (x) { return x.id === id; })[0];
        if (!a || a.status !== "submitted") throw new Error(T("view.notFound"));
        var seq = DPE.store.next(db, "order", 100);
        a.status = decision;
        a.decision = buildDecision(a, decision, seq);
        var at = a.decision.at;
        a.updatedAt = at;
        a.history = a.history || [];
        a.history.push({ at: at, event: decision, by: s.name, note: T("dec.outward") + ": " + a.decision.orderNo });
      }).done(function () {
        formState = {}; render();
        var ok = decision === "approved";
        DPE.notify(ok ? "success" : "danger", E(T(ok ? "dec.approvedMsg" : "dec.rejectedMsg")), T(ok ? "dec.approvedTitle" : "dec.rejectedTitle"));
      }).fail(fail());
    }

    // District officer: transfer the application to another DEO / DPEO office
    $("#viewArea").on("click", ".transfer-btn", function () {
      keepState();
      var a = DPE.store.getApp(id), r = DPE.routeOf(a);
      // districts in the location master (with the corporations) first, then the other districts of Gujarat
      var names = $.map(DPE.loc.districts(), function (x) { return x.en; });
      $.each(window.DPE_DISTRICTS || [], function (_, z) { if (names.indexOf(z[0]) < 0) names.push(z[0]); });
      var dists = $.map(names, function (n) { return '<option value="' + E(n) + '"' + (n === r.district ? " selected" : "") + ">" + E(districtName(n)) + "</option>"; }).join("");
      var offices = $.map(DPE.OFFICES, function (o, k) { return '<option value="' + k + '"' + (k !== r.office ? " selected" : "") + ">" + E(DPE.L(o)) + " (" + E(T("tr.area_" + o.area)) + ")</option>"; }).join("");
      DPE.dialog({
        type: "primary", title: T("tr.title"), cancel: T("dlg.cancel"), ok: T("tr.ok"),
        html: '<p class="small text-muted mb-3">' + E(T("tr.intro", { office: DPE.L(DPE.OFFICES[r.office]), district: districtName(r.district) })) + "</p>",
        body: '<div class="row g-3"><div class="col-sm-6"><label class="form-label fw-semibold" for="trDist">' + E(T("tr.district")) + ' <span class="text-danger">*</span></label><select id="trDist" class="form-select">' + dists + "</select></div>" +
          '<div class="col-sm-6"><label class="form-label fw-semibold" for="trOffice">' + E(T("tr.office")) + ' <span class="text-danger">*</span></label><select id="trOffice" class="form-select">' + offices + "</select></div>" +
          '<div class="col-12"><label class="form-label fw-semibold" for="trRemarks">' + E(T("tr.remarks")) + ' <span class="text-danger">*</span></label><textarea id="trRemarks" class="form-control" rows="3"></textarea><div class="invalid-feedback" id="trErr">' + E(T("err.required")) + "</div></div></div>",
        validate: function ($m) {
          var ok = true, same = $m.find("#trDist").val() === r.district && $m.find("#trOffice").val() === r.office;
          if (same) { $m.find("#trOffice").addClass("is-invalid"); $m.find("#trErr").text(T("tr.same")); $m.find("#trRemarks").addClass("is-invalid"); ok = false; }
          else if (!$.trim($m.find("#trRemarks").val())) { $m.find("#trErr").text(T("err.required")); $m.find("#trRemarks").addClass("is-invalid"); ok = false; }
          return ok;
        }
      }).done(function ($m) {
        var to = { district: $m.find("#trDist").val(), office: $m.find("#trOffice").val() }, remarks = $.trim($m.find("#trRemarks").val());
        DPE.store.update(function (db) {
          var x = $.grep(db.applications, function (y) { return y.id === id; })[0];
          if (!x || x.status !== "submitted") throw new Error(T("view.notFound"));
          var from = DPE.routeOf(x), at = DPE.now();
          x.routeTo = to;
          x.transfers = (x.transfers || []).concat([{ at: at, by: s.name, byId: s.id, from: from, to: to, remarks: remarks }]);
          x.updatedAt = at;
          x.history = x.history || [];
          x.history.push({ at: at, event: "transferred", by: s.name, note: DPE.OFFICES[from.office].en + " " + from.district + " → " + DPE.OFFICES[to.office].en + " " + to.district + ": " + remarks });
        }).done(function () {
          var stillMine = DPE.officerSees(me, DPE.store.getApp(id));
          DPE.notify("success", E(T("tr.done", { office: DPE.L(DPE.OFFICES[to.office]), district: districtName(to.district) })), T("tr.doneTitle")).always(function () {
            if (stillMine) render(); else window.location.href = DPE.homeFor(role);
          });
        }).fail(fail());
      });
    });

    // Applicant appeal
    $("#viewArea").on("click", "#demoUnlock", function () {
      DPE.store.update(function (db) {
        var a = $.grep(db.applications, function (x) { return x.id === id; })[0];
        a.decision.demoAppealUnlocked = true;
      }).done(render);
    });
    $("#viewArea").on("change", "#appealFile", function () {
      var file = this.files && this.files[0];
      if (!file) return;
      if (!/\.(pdf|jpe?g|png)$/i.test(file.name)) { this.value = ""; DPE.notify("warning", E(T("doc.badType"))); return; }
      if (file.size > MAX_FILE) { this.value = ""; DPE.notify("warning", E(T("doc.tooBig"))); return; }
      var r = new FileReader();
      r.onload = function () { keepState(); appealDocs["d" + Date.now()] = { name: file.name, type: file.type, size: file.size, data: r.result }; render(); };
      r.readAsDataURL(file);
    });
    $("#viewArea").on("click", ".rm-appeal-doc", function () { keepState(); delete appealDocs[$(this).data("k")]; render(); });
    $("#viewArea").on("click", "#submitAppeal", function () {
      keepState();
      var ok = true;
      if (!$.trim(formState.aRep)) ok = err("aRep", "err.required");
      if ($.trim(formState.aGrounds).length < 10) ok = err("aGrounds", "err.required");
      if (!ok) return;
      var $btn = $(this);
      DPE.confirm({ type: "warning", title: T("appeal.confirmTitle"), html: E(T("appeal.confirm")), ok: T("appeal.submit"), okClass: "btn-warning" }).done(function () {
      $btn.prop("disabled", true);
      DPE.store.update(function (db) {
        var a = $.grep(db.applications, function (x) { return x.id === id; })[0];
        if (!a || a.status !== "rejected" || a.appeal || !DPE_CERTS.appealWindow(a).allowed) throw new Error(T("view.notFound"));
        var at = DPE.now(), seq = DPE.store.next(db, "appeal", 100000);
        var code = (a.data.district || "GUJ").replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase();
        a.appeal = { no: code + "/26/2/" + seq, seq: seq, at: at, rep: $.trim(formState.aRep), grounds: $.trim(formState.aGrounds), docs: appealDocs, status: "submitted" };
        a.status = "appeal_submitted";
        a.updatedAt = at;
        a.history.push({ at: at, event: "appeal_submitted", by: s.name, note: a.appeal.no });
      }).done(function () { formState = {}; appealDocs = {}; render(); DPE.notify("success", E(T("appeal.submitted")), T("appeal.submittedTitle")); }).fail(fail());
      });
    });

    // Head office decision
    $("#viewArea").on("click", ".ho-decide", function () {
      keepState();
      var decision = $(this).data("d"), ok = true;
      $.each(["hDate", "hTrustRep", "hDistRep", "hTrustSub", "hDistSub", "hFindings"], function (_, k) { if (!$.trim(formState[k] || "")) ok = err(k, "err.required"); });
      if (!ok) return;
      var approve = decision === "approved";
      DPE.confirm({
        type: approve ? "success" : "danger", title: T(approve ? "ho.confirmApproveTitle" : "ho.confirmRejectTitle"),
        html: E(T(approve ? "ho.confirmApprove" : "ho.confirmReject")), ok: T(approve ? "dec.approveOk" : "dec.rejectOk"), okClass: approve ? "btn-success" : "btn-danger"
      }).done(function () {
      $(".ho-decide").prop("disabled", true);
      DPE.store.update(function (db) {
        var a = $.grep(db.applications, function (x) { return x.id === id; })[0];
        if (!a || a.status !== "appeal_submitted") throw new Error(T("view.notFound"));
        var at = DPE.now(), n = DPE.store.next(db, "appealOrder", 400);
        a.appeal.status = decision;
        a.appeal.decision = {
          status: decision, at: at, by: s.name, byId: s.id,
          hearingDate: formState.hDate, trustRep: $.trim(formState.hTrustRep), distRep: $.trim(formState.hDistRep),
          trustSubmission: $.trim(formState.hTrustSub), distSubmission: $.trim(formState.hDistSub), findings: $.trim(formState.hFindings),
          orderNo: "નં/પ્રા.શિ./ખાનગી/૨૦૨૬/F-" + n + "/" + (3000 + n * 3) + "-" + (3002 + n * 3)
        };
        a.status = decision === "approved" ? "appeal_approved" : "appeal_rejected";
        a.updatedAt = at;
        a.history.push({ at: at, event: a.status, by: s.name, note: a.appeal.decision.orderNo });
      }).done(function () {
        formState = {}; render();
        DPE.notify(approve ? "success" : "danger", E(T(approve ? "ho.approvedMsg" : "ho.rejectedMsg")), T(approve ? "ho.approvedTitle" : "ho.rejectedTitle"));
      }).fail(fail());
      });
    });

    $(document).on("dpe:lang", function () { keepState(); render(); });
    render();
  });
})(jQuery);
